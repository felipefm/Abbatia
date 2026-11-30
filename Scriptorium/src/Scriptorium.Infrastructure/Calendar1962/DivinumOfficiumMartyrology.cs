using System.Globalization;
using System.Text.RegularExpressions;
using HtmlAgilityPack; // HtmlEntity.DeEntitize
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Scriptorium.Application.Interfaces;

namespace Scriptorium.Infrastructure.Calendar1962;

/// <summary>
/// <see cref="IMartyrologySource"/> sobre o motor do Divinum Officium (serviço
/// interno divinum-officium). O Martirológio de um dia é lido na Prima da
/// VÉSPERA, então pedimos a Prima do dia anterior em português, rubricas de
/// 1960, e tiramos dela só o bloco "Martirológio". O motor já aplica as regras
/// (índice do dia, festas móveis, ano bissexto, idade da lua) e cai para o
/// latim onde falta tradução. Resultado 12 h em memória.
/// </summary>
public sealed partial class DivinumOfficiumMartyrology(
    IHttpClientFactory httpClientFactory,
    IMemoryCache cache,
    ILogger<DivinumOfficiumMartyrology> logger) : IMartyrologySource
{
    public const string HttpClientName = "DivinumOfficium";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(12);

    public async Task<MartyrologyResult?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken)
    {
        var key = $"martirologio:{date:yyyy-MM-dd}";
        if (cache.TryGetValue(key, out MartyrologyResult? cached))
        {
            return cached;
        }

        var eve = date.AddDays(-1);
        var url = "cgi-bin/horas/officium.pl?command=prayPrima&lang1=Portugues&lang2=Portugues"
                  + "&version=" + Uri.EscapeDataString("Rubrics 1960 - 1960")
                  + "&date1=" + eve.ToString("MM-dd-yyyy", CultureInfo.InvariantCulture);
        try
        {
            var client = httpClientFactory.CreateClient(HttpClientName);
            var html = await client.GetStringAsync(url, cancellationToken);
            var result = Parse(date, html);
            if (result is null)
            {
                logger.LogWarning("Prima de {Vespera:yyyy-MM-dd} veio sem o bloco do Martirológio.", eve);
                return null;
            }
            cache.Set(key, result, CacheDuration);
            return result;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Divinum Officium não respondeu (Martirológio de {Data:yyyy-MM-dd}).", date);
            return null;
        }
    }

    /// <summary>Extrai o bloco do Martirológio da página da Prima (público para os testes).</summary>
    public static MartyrologyResult? Parse(DateOnly date, string html)
    {
        // Cada parte da Hora é uma célula da tabela; a do Martirológio começa
        // com o título em vermelho "<I>Martirológio</I>" e vai até o fim da célula.
        var cell = MartyrologyCell().Match(html);
        if (!cell.Success)
        {
            return null;
        }

        var lines = LineBreak().Split(cell.Value)
            .Select(part => HtmlEntity.DeEntitize(Tags().Replace(part, string.Empty)))
            .Select(line => Spaces().Replace(line, " ").Trim())
            .Where(line => line.Length > 0 && !line.StartsWith("Top", StringComparison.Ordinal))
            .ToList();

        // "Martirológio {antecipado}", o título do dia, depois os elogios até o
        // versículo final (que começa com o sinal de versículo ou de resposta).
        var start = lines.FindIndex(line => line.StartsWith("Martirol", StringComparison.OrdinalIgnoreCase));
        if (start < 0 || start + 1 >= lines.Count)
        {
            return null;
        }

        var heading = lines[start + 1];
        var body = lines.Skip(start + 2).ToList();
        var closingAt = body.FindIndex(line => line.StartsWith('℣') || line.StartsWith('℟'));
        var entries = closingAt < 0 ? body : body.Take(closingAt).ToList();
        var closing = closingAt < 0 ? [] : body.Skip(closingAt).ToList();
        return new MartyrologyResult(date, heading, entries, closing);
    }

    [GeneratedRegex(@"<i>\s*Martirol.*?(?=</td>)", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex MartyrologyCell();

    [GeneratedRegex(@"<br\s*/?>", RegexOptions.IgnoreCase)]
    private static partial Regex LineBreak();

    [GeneratedRegex("<[^>]+>")]
    private static partial Regex Tags();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
