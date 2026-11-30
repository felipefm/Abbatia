using Scriptorium.Application.Calendar1962;
using Scriptorium.Application.DTOs;
using Scriptorium.Application.Interfaces;
using Scriptorium.Domain.Enums;

namespace Scriptorium.Application.Services;

/// <summary>Festa de uma camada própria no dia, já decidida (prevalece, impedida, transferida).</summary>
public sealed record TraditionalLayerFeast(
    string Layer,
    string Name,
    int Rank,
    LiturgicalColor Color,
    bool Prevails,
    DateOnly? TransferredFrom);

/// <summary>Dia no calendário de 1962: o universal + as camadas próprias (Brasil, FSSPX).</summary>
public sealed record TraditionalDay(
    DateOnly Date,
    string UniversalName,
    TraditionalMassResult Mass,
    IReadOnlyList<TraditionalLayerFeast> LayerFeasts)
{
    /// <summary>A festa própria que prevalece no dia (a de classe mais alta entre as camadas), se houver.</summary>
    public TraditionalLayerFeast? PrevailingLayerFeast =>
        LayerFeasts.Where(feast => feast.Prevails).OrderBy(feast => feast.Rank).FirstOrDefault();
}

/// <summary>
/// Monta o dia do calendário de 1962 em três camadas — universal (motor
/// Calendario1962), Brasil e FSSPX (camadas.json) — aplicando a precedência
/// de <see cref="LayerPrecedence"/>. Tudo local ao homelab: nenhum site externo.
/// </summary>
public sealed class TraditionalDayService(ITraditionalMassSource massSource, LayerFeastCatalog catalog)
{
    public async Task<TraditionalDay?> GetAsync(DateOnly date, CancellationToken cancellationToken)
    {
        var mass = await massSource.GetForDateAsync(date, cancellationToken);
        if (mass is null)
        {
            return null;
        }

        // A precedência pode olhar dias vizinhos (transferência de festas de 1.ª
        // classe): pré-carrega só os dias que podem importar, em paralelo.
        var needed = CalendarLayers.Proper
            .SelectMany(layer => LayerPrecedence.DatesNeeded(catalog.For(layer), date))
            .Where(day => day != date)
            .Distinct()
            .ToList();
        var neighbours = await Task.WhenAll(needed.Select(async day => (day, mass: await massSource.GetForDateAsync(day, cancellationToken))));
        var universal = neighbours
            .Where(pair => pair.mass is not null)
            .ToDictionary(pair => pair.day, pair => ToUniversalDay(pair.day, pair.mass!));
        universal[date] = ToUniversalDay(date, mass);

        // Dia que não conseguimos consultar: tratado como 1.ª classe (nada transfere para ele).
        UniversalDay UniversalFor(DateOnly day) =>
            universal.TryGetValue(day, out var found) ? found : new UniversalDay(1, day.DayOfWeek == DayOfWeek.Sunday, true);

        var layerFeasts = new List<TraditionalLayerFeast>();
        foreach (var layer in CalendarLayers.Proper)
        {
            var outcome = LayerPrecedence.Resolve(catalog.For(layer), date, UniversalFor);
            if (outcome is not null)
            {
                layerFeasts.Add(new TraditionalLayerFeast(
                    layer, outcome.Feast.DisplayName, outcome.Feast.Rank, outcome.Feast.Color, outcome.Prevails, outcome.TransferredFrom));
            }
        }

        return new TraditionalDay(date, TraditionalDayNames.DayName(date, mass), mass, layerFeasts);
    }

    /// <summary>
    /// Os dias de <paramref name="from"/> a <paramref name="to"/> (inclusive), em
    /// ordem — para o calendário do mês e "Os próximos dias". Consulta o motor em
    /// paralelo, com no máximo 4 chamadas ao mesmo tempo (o resultado de cada dia
    /// fica em cache). Dias que o motor não conseguiu montar ficam de fora.
    /// </summary>
    public async Task<IReadOnlyList<TraditionalDay>> GetRangeAsync(DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        var dates = new List<DateOnly>();
        for (var day = from; day <= to; day = day.AddDays(1))
        {
            dates.Add(day);
        }

        var results = new TraditionalDay?[dates.Count];
        await Parallel.ForEachAsync(
            Enumerable.Range(0, dates.Count),
            new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = cancellationToken },
            async (index, token) => results[index] = await GetAsync(dates[index], token));

        return results.Where(day => day is not null).Select(day => day!).ToList();
    }

    /// <summary>
    /// Vigílias do calendário de 1962 que não são do Temporal (as do Temporal já
    /// contam como privilegiadas pelo prefixo "tempora:").
    /// </summary>
    private static readonly string[] PrivilegedSanctoral = ["sancti:12-24", "sancti:06-23", "sancti:06-28", "sancti:08-09", "sancti:08-14"];

    public static UniversalDay ToUniversalDay(DateOnly date, TraditionalMassResult mass)
    {
        var isSunday = date.DayOfWeek == DayOfWeek.Sunday;
        var isPrivileged = !isSunday
                           && (mass.MassId.StartsWith("tempora:", StringComparison.Ordinal)
                               || PrivilegedSanctoral.Any(prefix => mass.MassId.StartsWith(prefix, StringComparison.Ordinal)));
        return new UniversalDay(mass.Rank, isSunday, isPrivileged);
    }
}
