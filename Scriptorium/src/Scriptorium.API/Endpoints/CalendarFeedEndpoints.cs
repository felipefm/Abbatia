using Scriptorium.API.Calendar;

namespace Scriptorium.API.Endpoints;

/// <summary>
/// Exportar / assinar o calendário litúrgico (iCal): GET /api/calendario/atual.ics
/// e GET /api/calendario/1962.ics. Ver <see cref="CalendarFeedService"/>.
/// </summary>
public static class CalendarFeedEndpoints
{
    public static IEndpointRouteBuilder MapCalendarFeedEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/calendario/{rito}.ics", GetFeedAsync)
            .WithTags("Calendário (iCal)")
            .WithName("GetCalendarFeed")
            .WithSummary("Calendário litúrgico em iCal (rito = \"atual\" ou \"1962\"), do mês passado até 12 meses à frente.")
            .Produces(StatusCodes.Status200OK, contentType: "text/calendar")
            .Produces(StatusCodes.Status404NotFound);

        return app;
    }

    private static async Task<IResult> GetFeedAsync(string rito, CalendarFeedService feeds, CancellationToken cancellationToken)
    {
        if (!CalendarFeedService.Ritos.Contains(rito))
        {
            return Results.NotFound(new { erro = $"Calendário desconhecido: '{rito}'. Use \"atual\" ou \"1962\"." });
        }

        var ics = await feeds.GetAsync(rito, cancellationToken);
        var fileName = rito == CalendarFeedService.Tradicional ? "calendario-missal-1962.ics" : "calendario-missal-atual.ics";
        return Results.Text(ics, "text/calendar; charset=utf-8", System.Text.Encoding.UTF8)
            .WithHeader("Content-Disposition", $"inline; filename=\"{fileName}\"");
    }
}

internal static class ResultHeaderExtensions
{
    /// <summary>Acrescenta um cabeçalho HTTP a um IResult.</summary>
    public static IResult WithHeader(this IResult result, string name, string value) => new HeaderResult(result, name, value);

    private sealed class HeaderResult(IResult inner, string name, string value) : IResult
    {
        public Task ExecuteAsync(HttpContext httpContext)
        {
            httpContext.Response.Headers[name] = value;
            return inner.ExecuteAsync(httpContext);
        }
    }
}
