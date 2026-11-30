using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using Scriptorium.Application.Interfaces;
using Scriptorium.Domain.Entities;
using Scriptorium.Domain.Enums;
using Scriptorium.Infrastructure.Papal;

namespace Scriptorium.API.Endpoints;

/// <summary>Texto do Papa do dia, inteiro (homilia, Angelus, audiência).</summary>
public sealed record PapaDocumentResponse(string Title, string Category, string CategoryLabel, string SourceUrl, string? SourceLanguage, bool AwaitingTranslation, IReadOnlyList<string> Paragraphs);

/// <summary>Outro texto do dia (discursos, mensagens…): só título e link.</summary>
public sealed record PapaLinkResponse(string Title, string Category, string SourceUrl, bool AwaitingTranslation);

/// <summary>Trecho do magistério ligado ao Evangelho do dia (busca semântica).</summary>
public sealed record PapaRelatedResponse(string Title, string? DocumentDate, string PopeSlug, string Snippet, double Relevance, string SourceUrl);

/// <summary>
/// O Papa no dia (GET /api/papa/{data}). As duas partes são ligadas por
/// chaves de configuração (Papa__PapaDoDia, Papa__PapaSobreOEvangelho), que
/// vêm na resposta para a página saber o que mostrar. Available = false quando
/// o Vatican-Scraper não respondeu.
/// </summary>
public sealed record PapaDayResponse(
    string Date,
    bool PapaDoDia,
    bool PapaSobreOEvangelho,
    bool Available,
    IReadOnlyList<PapaDocumentResponse> Documents,
    IReadOnlyList<PapaLinkResponse> Others,
    IReadOnlyList<PapaRelatedResponse>? Related);

/// <summary>
/// Conteúdo do Papa vindo do Vatican-Scraper (projeto à parte no homelab).
/// Substitui a busca de homilias que o próprio Scriptorium fazia no vatican.va
/// (desligada em 30/11/2026): o Vatican-Scraper coleta muito mais.
/// </summary>
public static partial class PapaEndpoints
{
    /// <summary>Categorias que aparecem com o texto inteiro, nesta ordem; o resto vira link.</summary>
    public static readonly IReadOnlyList<(string Category, string Label)> MainCategories =
    [
        ("homilies", "Homilia"),
        ("angelus", "Angelus"),
        ("audiences", "Audiência Geral"),
    ];

    public static IEndpointRouteBuilder MapPapaEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/papa/{date}", GetDayAsync)
            .WithTags("Papa")
            .WithName("GetPapaDay")
            .WithSummary("Textos do Papa no dia (homilia, Angelus, audiência) e, se ligado, o magistério sobre o Evangelho do dia — via Vatican-Scraper.")
            .Produces<PapaDayResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status400BadRequest);

        return app;
    }

    private static async Task<IResult> GetDayAsync(
        string date,
        IPapalDocumentsSource source,
        IDevotionalRepository devotionals,
        IOptions<VaticanScraperOptions> options,
        CancellationToken cancellationToken)
    {
        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
        {
            return Results.BadRequest(new { erro = $"Formato de data inválido: '{date}'. Use AAAA-MM-DD." });
        }

        var settings = options.Value;
        var available = true;
        IReadOnlyList<PapalDocument> documents = [];
        if (settings.PapaDoDia)
        {
            var result = await source.GetForDateAsync(day, cancellationToken);
            available = result is not null;
            documents = result ?? [];
        }

        IReadOnlyList<PapaRelatedResponse>? related = null;
        if (settings.PapaSobreOEvangelho)
        {
            var query = GospelQuery(await devotionals.GetByDateAsync(day, cancellationToken));
            if (query is not null)
            {
                var hits = await source.SearchAsync(query, 3, cancellationToken);
                related = hits?.Select(hit => new PapaRelatedResponse(hit.Title, hit.DocumentDate, hit.PopeSlug, hit.Snippet, hit.Relevance, hit.SourceUrl)).ToList();
            }
        }

        return Results.Ok(ToResponse(day, settings, available, documents, related));
    }

    public static PapaDayResponse ToResponse(DateOnly day, VaticanScraperOptions settings, bool available,
        IReadOnlyList<PapalDocument> documents, IReadOnlyList<PapaRelatedResponse>? related)
    {
        int Order(string category) => MainCategories.ToList().FindIndex(item => item.Category == category);

        var main = documents
            .Where(doc => Order(doc.Category) >= 0)
            .OrderBy(doc => Order(doc.Category))
            .Select(doc => new PapaDocumentResponse(doc.Title, doc.Category, MainCategories[Order(doc.Category)].Label,
                doc.SourceUrl, doc.SourceLanguage, doc.AwaitingTranslation, doc.Paragraphs))
            .ToList();
        var others = documents
            .Where(doc => Order(doc.Category) < 0)
            .Select(doc => new PapaLinkResponse(doc.Title, doc.Category, doc.SourceUrl, doc.AwaitingTranslation))
            .ToList();

        return new PapaDayResponse(day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            settings.PapaDoDia, settings.PapaSobreOEvangelho, available, main, others, related);
    }

    /// <summary>
    /// A narrativa do Evangelho do dia (missal atual) como pergunta para a
    /// busca semântica — sem o cabeçalho ("Evangelho (Mt 4,18-22)"), as
    /// aclamações ("- Aleluia…", "— Palavra da Salvação"), a "Proclamação…" e os
    /// números de versículo, que só atrapalhavam a busca. Até 600 caracteres.
    /// </summary>
    public static string? GospelQuery(DailyDevotional? devotional)
    {
        var gospel = devotional?.Readings.FirstOrDefault(reading => reading.Type == ReadingType.Evangelho)?.Text;
        if (string.IsNullOrWhiteSpace(gospel))
        {
            return null;
        }

        var narrative = string.Join(" ", ParagraphBreak().Split(gospel)
            .Select(paragraph => paragraph.Trim())
            .Where(paragraph => paragraph.Length > 0 && !GospelFrame().IsMatch(paragraph)));
        var text = Spaces().Replace(VerseNumber().Replace(narrative, string.Empty), " ").Trim();
        if (text.Length == 0)
        {
            return null;
        }
        return text.Length <= 600 ? text : text[..600];
    }

    [GeneratedRegex(@"\n\s*\n")]
    private static partial Regex ParagraphBreak();

    [GeneratedRegex(@"^(Evangelho\s*\(|[-\u2013\u2014]|Proclama)")]
    private static partial Regex GospelFrame();

    [GeneratedRegex(@"(?<=\s)\d{1,3}\s")]
    private static partial Regex VerseNumber();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
