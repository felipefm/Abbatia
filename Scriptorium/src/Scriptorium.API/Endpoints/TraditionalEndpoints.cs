using System.Globalization;
using Scriptorium.API.DTOs;
using Scriptorium.Application.Calendar1962;
using Scriptorium.Application.DTOs;
using Scriptorium.Application.Interfaces;
using Scriptorium.Application.Services;

namespace Scriptorium.API.Endpoints;

/// <summary>
/// Calendário e Missa de 1962 ("missal tradicional"), ao lado do devocional do
/// missal atual. Ver docs/melhorias/05-dois-missais-e-anel-liturgico.md (Fases 2 e 3).
/// </summary>
public static class TraditionalEndpoints
{
    public static IEndpointRouteBuilder MapTraditionalEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/tradicional").WithTags("Missal de 1962");

        group.MapGet("/{date}", GetDayAsync)
            .WithName("GetTraditionalDay")
            .WithSummary("Dia no calendário de 1962 (universal + Brasil + FSSPX) com os textos da Missa em português e latim.")
            .Produces<TraditionalDayResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("/martirologio/{date}", GetMartyrologyAsync)
            .WithName("GetMartyrology")
            .WithSummary("Martirológio Romano (1962) dos santos do dia, em português (lido na Prima da véspera).")
            .Produces<MartyrologyResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("/oficio/horas", () => Results.Ok(OfficeHour.All.Select(hour => new OfficeHourInfoResponse(hour.Id, hour.Label)).ToList()))
            .WithName("GetOfficeHours")
            .WithSummary("As Horas do Ofício Divino (matinas, laudes, prima, terca, sexta, noa, vesperas, completas).")
            .Produces<IReadOnlyList<OfficeHourInfoResponse>>(StatusCodes.Status200OK);

        group.MapGet("/oficio/{date}/{hour}", GetOfficeHourAsync)
            .WithName("GetOfficeHour")
            .WithSummary("Uma Hora do Ofício Divino (Breviário de 1962) em português, com latim onde falta tradução.")
            .Produces<OfficeHourResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status404NotFound)
            .Produces(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("/santoral", (SantoralCatalog catalog) => Results.Ok(catalog.Entries
                .Select(entry => new SantoralEntryResponse(entry.MonthDay, entry.Name, entry.Title, entry.Kind, entry.Layer, entry.IsMarian))
                .ToList()))
            .WithName("GetSantoral")
            .WithSummary("Santoral de 1962 em português: festas fixas do universal e das camadas Brasil/FSSPX, com as de Nossa Senhora marcadas.")
            .Produces<IReadOnlyList<SantoralEntryResponse>>(StatusCodes.Status200OK);

        group.MapGet("/votivas", GetVotiveListAsync)
            .WithName("GetTraditionalVotives")
            .WithSummary("Missas votivas do Missal de 1962 e a Missa de defuntos (Requiem).")
            .Produces<IReadOnlyList<TraditionalVotiveListItemResponse>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("/votivas/{id}", GetVotiveAsync)
            .WithName("GetTraditionalVotive")
            .WithSummary("Textos de uma Missa votiva (ou das três Missas de defuntos), em português e latim.")
            .Produces<TraditionalVotiveResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound)
            .Produces(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("/calendario/{year:int}/{month:int}", GetMonthAsync)
            .WithName("GetTraditionalMonth")
            .WithSummary("Celebração de cada dia do mês no calendário de 1962 (sem os textos da Missa).")
            .Produces<TraditionalMonthResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status503ServiceUnavailable);

        return app;
    }

    private static async Task<IResult> GetDayAsync(string date, TraditionalDayService service, CancellationToken cancellationToken)
    {
        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
        {
            return Results.BadRequest(new { erro = $"Formato de data inválido: '{date}'. Use AAAA-MM-DD." });
        }

        var result = await service.GetAsync(day, cancellationToken);
        if (result is null)
        {
            return Results.Json(new { erro = "O calendário de 1962 está indisponível no momento." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        return Results.Ok(ToResponse(result));
    }

    private static async Task<IResult> GetMonthAsync(int year, int month, TraditionalDayService service, CancellationToken cancellationToken)
    {
        // Faixa de anos limitada: evita pedidos absurdos ao motor (o Missal de 1962 só vale de 1962 em diante, mas o motor calcula antes também).
        if (year is < 1900 or > 2200 || month is < 1 or > 12)
        {
            return Results.BadRequest(new { erro = $"Mês inválido: {year}/{month}." });
        }

        var first = new DateOnly(year, month, 1);
        var days = await service.GetRangeAsync(first, first.AddMonths(1).AddDays(-1), cancellationToken);
        if (days.Count == 0)
        {
            return Results.Json(new { erro = "O calendário de 1962 está indisponível no momento." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        return Results.Ok(new TraditionalMonthResponse(year, month, days.Select(ToMonthDay).ToList()));
    }

    private static async Task<IResult> GetOfficeHourAsync(string date, string hour, IDivineOfficeSource source, CancellationToken cancellationToken)
    {
        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
        {
            return Results.BadRequest(new { erro = $"Formato de data inválido: '{date}'. Use AAAA-MM-DD." });
        }

        var officeHour = OfficeHour.Find(hour);
        if (officeHour is null)
        {
            return Results.NotFound(new { erro = $"Hora desconhecida: '{hour}'. Use {string.Join(", ", OfficeHour.All.Select(h => h.Id))}." });
        }

        var result = await source.GetHourAsync(day, officeHour, cancellationToken);
        if (result is null)
        {
            return Results.Json(new { erro = "O Ofício está indisponível no momento." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        return Results.Ok(new OfficeHourResponse(
            result.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            officeHour.Id,
            officeHour.Label,
            result.Sections.Select(section => new OfficeSectionResponse(
                section.Heading, section.Note,
                section.Lines.Select(line => new OfficeLineResponse(line.Kind, line.Label, line.Text)).ToList())).ToList()));
    }

    private static async Task<IResult> GetMartyrologyAsync(string date, IMartyrologySource source, CancellationToken cancellationToken)
    {
        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
        {
            return Results.BadRequest(new { erro = $"Formato de data inválido: '{date}'. Use AAAA-MM-DD." });
        }

        var result = await source.GetForDateAsync(day, cancellationToken);
        if (result is null)
        {
            return Results.Json(new { erro = "O Martirológio está indisponível no momento." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        return Results.Ok(new MartyrologyResponse(result.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), result.Heading, result.Entries, result.Closing));
    }

    /// <summary>Id da Missa de defuntos na lista de votivas (não é do motor: vem das Missas de Finados).</summary>
    public const string RequiemId = "defuntos";

    private static readonly TraditionalVotiveListItemResponse Requiem = new(
        RequiemId, "Missa de Defuntos (Requiem)", ["Comemoração de Todos os Fiéis Defuntos — as três Missas"]);

    /// <summary>Finados: 2 de novembro, ou 3 quando o dia 2 cai num domingo.</summary>
    public static DateOnly AllSouls(int year)
    {
        var day = new DateOnly(year, 11, 2);
        return day.DayOfWeek == DayOfWeek.Sunday ? day.AddDays(1) : day;
    }

    private static async Task<IResult> GetVotiveListAsync(ITraditionalMassSource source, CancellationToken cancellationToken)
    {
        var list = await source.GetVotiveListAsync(cancellationToken);
        if (list is null)
        {
            return Results.Json(new { erro = "O calendário de 1962 está indisponível no momento." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        return Results.Ok(list.Select(item => new TraditionalVotiveListItemResponse(item.Id, item.Title, item.Tags)).Append(Requiem).ToList());
    }

    private static async Task<IResult> GetVotiveAsync(string id, ITraditionalMassSource source, CancellationToken cancellationToken)
    {
        TraditionalVotiveListItemResponse? entry;
        string engineId;
        if (id == RequiemId)
        {
            entry = Requiem;
            engineId = AllSouls(DateTime.Today.Year).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        }
        else
        {
            var list = await source.GetVotiveListAsync(cancellationToken);
            if (list is null)
            {
                return Results.Json(new { erro = "O calendário de 1962 está indisponível no momento." },
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }
            var found = list.FirstOrDefault(item => item.Id == id);
            if (found is null)
            {
                return Results.NotFound(new { erro = $"Missa votiva desconhecida: '{id}'." });
            }
            entry = new TraditionalVotiveListItemResponse(found.Id, found.Title, found.Tags);
            engineId = found.Id;
        }

        var mass = await source.GetProperAsync(engineId, cancellationToken);
        if (mass is null)
        {
            return Results.Json(new { erro = "O calendário de 1962 está indisponível no momento." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        var masses = new[] { mass }.Concat(mass.OtherMasses).Select(ToMassTexts).ToList();
        return Results.Ok(new TraditionalVotiveResponse(entry.Id, entry.Title, entry.Tags, masses));
    }

    public static TraditionalMassTextsResponse ToMassTexts(TraditionalMassResult mass) => new(
        mass.Title,
        mass.Colors.Select(color => color.ToString()).ToList(),
        mass.Sections.Select(section => new TraditionalSectionResponse(
            section.Id, section.Label, section.Portuguese, section.Latin, section.LatinOnly)).ToList());

    public static TraditionalMonthDayResponse ToMonthDay(TraditionalDay day)
    {
        var response = ToResponse(day);
        return new TraditionalMonthDayResponse(response.Date, response.Celebration, response.Universal);
    }

    public static TraditionalDayResponse ToResponse(TraditionalDay day)
    {
        var mass = day.Mass;
        var universal = new TraditionalCelebrationResponse(
            day.UniversalName, mass.Rank, TraditionalDayNames.RankLabel(mass.Rank),
            mass.Colors.Select(color => color.ToString()).ToList(), CalendarLayers.Universal);

        var prevailing = day.PrevailingLayerFeast;
        var celebration = prevailing is null
            ? universal
            : new TraditionalCelebrationResponse(
                prevailing.Name, prevailing.Rank, TraditionalDayNames.RankLabel(prevailing.Rank),
                [prevailing.Color.ToString()], prevailing.Layer);

        var station = mass.Tags.FirstOrDefault(tag => tag.StartsWith("Estação", StringComparison.OrdinalIgnoreCase));

        return new TraditionalDayResponse(
            Date: day.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            Celebration: celebration,
            Universal: universal,
            LayerFeasts: day.LayerFeasts.Select(feast => new TraditionalLayerFeastResponse(
                feast.Layer, feast.Name, feast.Rank, TraditionalDayNames.RankLabel(feast.Rank), feast.Color.ToString(),
                feast.Prevails, feast.TransferredFrom?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture))).ToList(),
            Commemorations: mass.Commemorations,
            Impeded: mass.Impeded,
            Station: station,
            Sections: mass.Sections.Select(section => new TraditionalSectionResponse(
                section.Id, section.Label, section.Portuguese, section.Latin, section.LatinOnly)).ToList(),
            // Festas próprias não têm textos no motor: avisa que os textos abaixo são da missa do universal.
            TextsNote: prevailing is null
                ? null
                : $"Os textos próprios de \"{prevailing.Name}\" ainda não estão disponíveis; abaixo, a Missa do dia no calendário universal ({day.UniversalName}).",
            OtherMasses: mass.OtherMasses.Select(ToMassTexts).ToList());
    }
}
