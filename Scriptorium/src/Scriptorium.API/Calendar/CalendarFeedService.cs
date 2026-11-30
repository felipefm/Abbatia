using System.Text.RegularExpressions;
using Microsoft.Extensions.Caching.Memory;
using Scriptorium.API.DTOs;
using Scriptorium.API.Endpoints;
using Scriptorium.Application.Calendar1962;
using Scriptorium.Application.Interfaces;
using Scriptorium.Application.Services;

namespace Scriptorium.API.Calendar;

/// <summary>
/// Feeds iCal do calendário litúrgico ("Exportar / Assinar", Fase 5): um
/// evento de dia inteiro por dia, do 1º dia do mês passado até 12 meses à
/// frente, no missal atual (<see cref="Atual"/>) ou no de 1962
/// (<see cref="Tradicional"/>, com as camadas Brasil/FSSPX identificadas).
///
/// Montar o feed de 1962 pela primeira vez consulta o motor ~400 vezes (até
/// 1 min); por isso o resultado fica 12 h em memória e o
/// <see cref="CalendarFeedWarmup"/> o prepara ao subir a API e a cada 6 h.
/// </summary>
public sealed partial class CalendarFeedService(
    IDevotionalRepository repository,
    ILiturgicalCalendarScraper calendarScraper,
    TraditionalDayService traditionalDays,
    IMemoryCache cache,
    ILogger<CalendarFeedService> logger)
{
    public const string Atual = "atual";
    public const string Tradicional = "1962";
    public static readonly string[] Ritos = [Atual, Tradicional];

    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(12);

    /// <summary>O feed pronto (do cache, se houver). <paramref name="rito"/> deve estar em <see cref="Ritos"/>.</summary>
    public async Task<string> GetAsync(string rito, CancellationToken cancellationToken)
    {
        var key = $"ical:{rito}";
        if (cache.TryGetValue(key, out string? cached) && cached is not null)
        {
            return cached;
        }

        var ics = await BuildAsync(rito, DateOnly.FromDateTime(DateTime.Today), cancellationToken);
        cache.Set(key, ics, CacheDuration);
        return ics;
    }

    /// <summary>Monta o feed de novo e troca o que está no cache.</summary>
    public async Task RefreshAsync(string rito, CancellationToken cancellationToken)
    {
        var ics = await BuildAsync(rito, DateOnly.FromDateTime(DateTime.Today), cancellationToken);
        cache.Set($"ical:{rito}", ics, CacheDuration);
    }

    public static (DateOnly From, DateOnly ToExclusive) RangeFor(DateOnly today)
    {
        var firstOfMonth = new DateOnly(today.Year, today.Month, 1);
        return (firstOfMonth.AddMonths(-1), firstOfMonth.AddMonths(13));
    }

    private async Task<string> BuildAsync(string rito, DateOnly today, CancellationToken cancellationToken)
    {
        var (from, toExclusive) = RangeFor(today);
        var started = DateTimeOffset.UtcNow;

        IEnumerable<IcsDayEvent> events;
        string name;
        if (rito == Tradicional)
        {
            name = "Calendário litúrgico — Missal de 1962";
            var days = await traditionalDays.GetRangeAsync(from, toExclusive.AddDays(-1), cancellationToken);
            events = days.Select(day => TraditionalEvent(TraditionalEndpoints.ToMonthDay(day)));
        }
        else
        {
            name = "Calendário litúrgico — Missal atual";
            var days = await CalendarEndpoints.BuildDaysAsync(from, toExclusive, repository, calendarScraper, logger, cancellationToken);
            events = days.Select(CurrentEvent).OfType<IcsDayEvent>();
        }

        var ics = IcsWriter.Write(name, rito == Tradicional ? "missal-1962" : "missal-atual", events.ToList(), DateTimeOffset.UtcNow);
        logger.LogInformation("Feed iCal {Rito} montado em {Segundos:0.0}s ({De:yyyy-MM-dd} a {Ate:yyyy-MM-dd}).",
            rito, (DateTimeOffset.UtcNow - started).TotalSeconds, from, toExclusive.AddDays(-1));
        return ics;
    }

    public static IcsDayEvent TraditionalEvent(TraditionalMonthDayResponse day)
    {
        var celebration = day.Celebration;
        var date = DateOnly.ParseExact(day.Date, "yyyy-MM-dd");
        var details = new List<string> { celebration.RankLabel, string.Join("/", celebration.Colors) };
        if (celebration.Layer != CalendarLayers.Universal)
        {
            details.Add(celebration.Layer == CalendarLayers.Brasil ? "Próprio do Brasil" : "Próprio da FSSPX");
            details.Add($"No universal: {day.Universal.Name}");
        }
        details.Add("Missal de 1962");
        return new IcsDayEvent(date, celebration.Name, string.Join(" · ", details));
    }

    /// <summary>Dia do missal atual como evento; null para dia sem dado real ("Feria do dia").</summary>
    public static IcsDayEvent? CurrentEvent(MonthCalendarDayResponse day)
    {
        if (day.LiturgicalTitle.StartsWith("Feria do dia", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var date = DateOnly.ParseExact(day.Date, "yyyy-MM-dd");
        var title = day.LiturgicalTitle.Split(" | ")[0].Trim();
        var details = new List<string>();
        var grade = GradeSuffix().Match(title);
        if (grade.Success && grade.Index > 0)
        {
            details.Add(grade.Groups[1].Value);
            title = title[..grade.Index].Trim();
        }
        details.Add(day.LiturgicalColor);
        details.Add("Missal atual");
        return new IcsDayEvent(date, title, string.Join(" · ", details));
    }

    [GeneratedRegex(@"\s+-\s+(Solenidade|Festa|Memória(?: obrigatória| facultativa)?)\s*$", RegexOptions.IgnoreCase)]
    private static partial Regex GradeSuffix();
}

/// <summary>Prepara os feeds iCal logo depois que a API sobe e a cada 6 h, para quem assina não esperar.</summary>
public sealed class CalendarFeedWarmup(IServiceScopeFactory scopes, ILogger<CalendarFeedWarmup> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            // Deixa a API terminar de subir (migrations, healthcheck) antes.
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
            while (!stoppingToken.IsCancellationRequested)
            {
                foreach (var rito in CalendarFeedService.Ritos)
                {
                    try
                    {
                        using var scope = scopes.CreateScope();
                        await scope.ServiceProvider.GetRequiredService<CalendarFeedService>().RefreshAsync(rito, stoppingToken);
                    }
                    catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                    {
                        logger.LogWarning(ex, "Não foi possível preparar o feed iCal {Rito}.", rito);
                    }
                }
                await Task.Delay(TimeSpan.FromHours(6), stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // API parando.
        }
    }
}
