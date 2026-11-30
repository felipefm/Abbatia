using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Scriptorium.Application.DTOs;
using Scriptorium.Application.Interfaces;
using Scriptorium.Domain.Enums;

namespace Scriptorium.Infrastructure.Calendar1962;

/// <summary>
/// <see cref="ITraditionalMassSource"/> sobre o serviço interno Calendario1962
/// (Missalemeum com o patch em português — ver Calendario1962/README.md):
/// <c>GET /pt/api/v5/proper/{AAAA-MM-DD}</c>.
///
/// Formato da resposta (lista com um item): <c>info</c> (id, title, rank,
/// colors, tempora, commemorations[], displaced[], tags[]) e <c>sections</c>
/// (cada uma com id, label e body = [[texto em português, texto em latim]]).
///
/// O calendário de 1962 é fixo: o resultado de cada dia fica 12 h em memória.
/// Falhas viram null (logadas) — quem chama decide o que mostrar.
/// </summary>
public sealed class MissalemeumMassSource(
    IHttpClientFactory httpClientFactory,
    IMemoryCache cache,
    ILogger<MissalemeumMassSource> logger) : ITraditionalMassSource
{
    public const string HttpClientName = "Calendario1962";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(12);

    public async Task<TraditionalMassResult?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken)
    {
        var key = $"calendario1962:{date:yyyy-MM-dd}";
        if (cache.TryGetValue(key, out TraditionalMassResult? cached))
        {
            return cached;
        }

        try
        {
            var client = httpClientFactory.CreateClient(HttpClientName);
            await using var stream = await client.GetStreamAsync($"pt/api/v5/proper/{date:yyyy-MM-dd}", cancellationToken);
            using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
            var result = Parse(document.RootElement);
            cache.Set(key, result, CacheDuration);
            return result;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Calendario1962 não respondeu para {Data:yyyy-MM-dd}.", date);
            return null;
        }
    }

    /// <summary>Converte a resposta do Missalemeum (público para os testes).</summary>
    public static TraditionalMassResult Parse(JsonElement root)
    {
        var item = root.ValueKind == JsonValueKind.Array ? root[0] : root;
        var info = item.GetProperty("info");

        return new TraditionalMassResult(
            MassId: info.GetProperty("id").GetString() ?? string.Empty,
            Title: info.GetProperty("title").GetString() ?? string.Empty,
            TemporaTitle: info.TryGetProperty("tempora", out var tempora) && tempora.ValueKind == JsonValueKind.String ? tempora.GetString() : null,
            Rank: info.TryGetProperty("rank", out var rank) && rank.ValueKind == JsonValueKind.Number ? rank.GetInt32() : 4,
            Colors: Strings(info, "colors").Select(MapColor).ToList(),
            Commemorations: Titles(info, "commemorations"),
            Impeded: Titles(info, "displaced"),
            // Referências de páginas de missais impressos em inglês ("Angelus Press p. 217") não interessam.
            Tags: Strings(info, "tags").Where(tag => !tag.Contains(" p. ", StringComparison.Ordinal)).ToList(),
            Sections: item.GetProperty("sections").EnumerateArray()
                .Where(section => section.GetProperty("body").GetArrayLength() > 0)
                .Select(section =>
                {
                    var pair = section.GetProperty("body")[0];
                    return new TraditionalProperSection(
                        Id: section.GetProperty("id").GetString() ?? string.Empty,
                        Label: section.GetProperty("label").GetString() ?? string.Empty,
                        Portuguese: pair[0].GetString() ?? string.Empty,
                        Latin: pair.GetArrayLength() > 1 ? pair[1].GetString() ?? string.Empty : string.Empty);
                })
                .ToList());
    }

    private static IEnumerable<string> Strings(JsonElement info, string property) =>
        info.TryGetProperty(property, out var array) && array.ValueKind == JsonValueKind.Array
            ? array.EnumerateArray().Select(value => value.GetString() ?? string.Empty)
            : [];

    private static List<string> Titles(JsonElement info, string property) =>
        info.TryGetProperty(property, out var array) && array.ValueKind == JsonValueKind.Array
            ? array.EnumerateArray().Select(value => value.GetProperty("title").GetString() ?? string.Empty).ToList()
            : [];

    private static LiturgicalColor MapColor(string code) => code switch
    {
        "w" => LiturgicalColor.Branco,
        "r" => LiturgicalColor.Vermelho,
        "v" => LiturgicalColor.Roxo,
        "g" => LiturgicalColor.Verde,
        "p" => LiturgicalColor.Rosa,
        "b" => LiturgicalColor.Preto,
        _ => LiturgicalColor.Branco,
    };
}
