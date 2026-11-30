using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Scriptorium.Application.Interfaces;
using Scriptorium.Application.Papal;

namespace Scriptorium.Infrastructure.Papal;

/// <summary>
/// <see cref="IPapalDocumentsSource"/> sobre a API do Vatican-Scraper:
/// <c>GET /api/documents?date=…&amp;papa=…</c> (textos do dia — só lê o banco)
/// e <c>GET /api/search?q=…</c> (busca semântica — precisa do LM Studio).
/// Textos do dia ficam 1 h em memória (podem chegar novos durante o dia);
/// buscas, 12 h.
/// </summary>
public sealed class VaticanScraperSource(
    IHttpClientFactory httpClientFactory,
    IMemoryCache cache,
    IOptions<VaticanScraperOptions> options,
    ILogger<VaticanScraperSource> logger) : IPapalDocumentsSource
{
    public const string HttpClientName = "VaticanScraper";
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<PapalDocument>?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken)
    {
        var popeSlug = options.Value.PopeSlug;
        var key = $"papa:dia:{popeSlug}:{date:yyyy-MM-dd}";
        if (cache.TryGetValue(key, out IReadOnlyList<PapalDocument>? cached))
        {
            return cached;
        }

        var url = $"api/documents?date={date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}&papa={Uri.EscapeDataString(popeSlug)}";
        var response = await GetAsync<DocumentsDto>(url, cancellationToken);
        if (response is null)
        {
            return null;
        }

        IReadOnlyList<PapalDocument> documents = response.Documents
            .Select(doc => new PapalDocument(doc.Title, doc.Category, doc.SourceUrl, doc.SourceLanguage, doc.AwaitingTranslation, PapalText.ToParagraphs(doc.Text)))
            .ToList();
        cache.Set(key, documents, TimeSpan.FromHours(1));
        return documents;
    }

    public async Task<IReadOnlyList<PapalSearchHit>?> SearchAsync(string query, int top, CancellationToken cancellationToken)
    {
        var key = $"papa:busca:{top}:{query}";
        if (cache.TryGetValue(key, out IReadOnlyList<PapalSearchHit>? cached))
        {
            return cached;
        }

        var response = await GetAsync<SearchDto>($"api/search?q={Uri.EscapeDataString(query)}&top={top}", cancellationToken);
        if (response is null)
        {
            return null;
        }

        // Abaixo do piso de relevância do próprio Vatican-Scraper, os resultados não servem.
        IReadOnlyList<PapalSearchHit> hits = response.AboveThreshold
            ? response.Results.Select(hit => new PapalSearchHit(hit.Title, hit.DocumentDate, hit.PopeSlug, hit.Category, hit.Snippet, hit.Relevance, hit.SourceUrl)).ToList()
            : [];
        cache.Set(key, hits, TimeSpan.FromHours(12));
        return hits;
    }

    private async Task<T?> GetAsync<T>(string url, CancellationToken cancellationToken) where T : class
    {
        try
        {
            var client = httpClientFactory.CreateClient(HttpClientName);
            using var response = await client.GetAsync(url, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("Vatican-Scraper respondeu {Status} para {Url}.", (int)response.StatusCode, url);
                return null;
            }
            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            return await JsonSerializer.DeserializeAsync<T>(stream, Json, cancellationToken);
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Vatican-Scraper não respondeu ({Url}).", url);
            return null;
        }
    }

    private sealed record DocumentsDto(string Date, List<DocumentDto> Documents);

    private sealed record DocumentDto(string Title, string Category, string SourceUrl, string? SourceLanguage, bool AwaitingTranslation, string Text);

    private sealed record SearchDto(string Query, bool AboveThreshold, List<SearchHitDto> Results);

    private sealed record SearchHitDto(double Relevance, string Title, string? DocumentDate, string PopeSlug, string Category, string Snippet, string SourceUrl);
}
