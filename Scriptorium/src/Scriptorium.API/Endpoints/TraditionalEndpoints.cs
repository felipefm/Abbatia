using System.Globalization;
using Scriptorium.API.DTOs;
using Scriptorium.Application.Calendar1962;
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
        app.MapGroup("/api/tradicional")
            .WithTags("Missal de 1962")
            .MapGet("/{date}", GetDayAsync)
            .WithName("GetTraditionalDay")
            .WithSummary("Dia no calendário de 1962 (universal + Brasil + FSSPX) com os textos da Missa em português e latim.")
            .Produces<TraditionalDayResponse>(StatusCodes.Status200OK)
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
                : $"Os textos próprios de \"{prevailing.Name}\" ainda não estão disponíveis; abaixo, a Missa do dia no calendário universal ({day.UniversalName}).");
    }
}
