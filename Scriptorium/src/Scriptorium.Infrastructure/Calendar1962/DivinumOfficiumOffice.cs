using System.Globalization;
using System.Text.RegularExpressions;
using HtmlAgilityPack;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Scriptorium.Application.Interfaces;

namespace Scriptorium.Infrastructure.Calendar1962;

/// <summary>
/// <see cref="IDivineOfficeSource"/> sobre o motor do Divinum Officium (serviço
/// interno divinum-officium): pede a Hora em português, rubricas de 1960, com
/// o LATIM como idioma reserva (o padrão do motor seria o inglês), e converte
/// a página em partes e linhas classificadas. Resultado 12 h em memória.
///
/// Formato da página: cada parte da Hora é uma célula de tabela; o título da
/// parte vem em vermelho, grande ("Salmos", "Hino"…), às vezes seguido de uma
/// observação entre chaves; as linhas são separadas por &lt;br/&gt;, com
/// marcadores em vermelho no começo (℣., ℟., "Ant.", "Salmo 50", número do
/// versículo). Células sem título continuam a parte anterior; uma célula pode
/// trazer mais de um título (as Leituras das Matinas).
/// </summary>
public sealed partial class DivinumOfficiumOffice(
    IHttpClientFactory httpClientFactory,
    IMemoryCache cache,
    ILogger<DivinumOfficiumOffice> logger) : IDivineOfficeSource
{
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(12);

    /// <summary>Parâmetros comuns: português, rubricas de 1960 e latim onde falta tradução.</summary>
    public static string Query(string command, DateOnly date) =>
        $"cgi-bin/horas/officium.pl?command=pray{command}&lang1=Portugues&lang2=Portugues&langfb=Latin"
        + "&version=" + Uri.EscapeDataString("Rubrics 1960 - 1960")
        + "&date1=" + date.ToString("MM-dd-yyyy", CultureInfo.InvariantCulture);

    public async Task<OfficeHourResult?> GetHourAsync(DateOnly date, OfficeHour hour, CancellationToken cancellationToken)
    {
        var key = $"oficio:{date:yyyy-MM-dd}:{hour.Id}";
        if (cache.TryGetValue(key, out OfficeHourResult? cached))
        {
            return cached;
        }

        try
        {
            var client = httpClientFactory.CreateClient(DivinumOfficiumMartyrology.HttpClientName);
            var html = await client.GetStringAsync(Query(hour.Command, date), cancellationToken);
            var sections = Parse(html);
            if (sections.Count == 0)
            {
                logger.LogWarning("{Hora} de {Data:yyyy-MM-dd} veio sem conteúdo.", hour.Label, date);
                return null;
            }
            var result = new OfficeHourResult(date, hour, sections);
            cache.Set(key, result, CacheDuration);
            return result;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Divinum Officium não respondeu ({Hora} de {Data:yyyy-MM-dd}).", hour.Label, date);
            return null;
        }
    }

    /// <summary>Converte a página de uma Hora em partes e linhas (público para os testes).</summary>
    public static IReadOnlyList<OfficeSection> Parse(string html)
    {
        var sections = new List<(string? Heading, string? Note, List<OfficeLine> Lines)>();

        foreach (Match cell in Cell().Matches(html))
        {
            var content = TopNext().Replace(cell.Groups[1].Value, string.Empty);
            // Célula sem título continua a parte anterior (os Salmos vêm um por
            // célula); só a primeira célula, se não tiver título, abre uma parte.
            if (sections.Count == 0)
            {
                sections.Add((null, null, []));
            }

            foreach (var rawLine in LineBreak().Split(content))
            {
                var heading = Heading().Match(rawLine);
                if (heading.Success)
                {
                    var note = heading.Groups[2].Success ? Clean(heading.Groups[2].Value) : null;
                    sections.Add((Clean(heading.Groups[1].Value), string.IsNullOrWhiteSpace(note) ? null : note, []));
                    continue;
                }

                var line = ParseLine(rawLine);
                if (line is not null)
                {
                    sections[^1].Lines.Add(line);
                }
            }
        }

        return sections
            .Where(section => section.Heading is not null || section.Lines.Count > 0)
            .Select(section => new OfficeSection(section.Heading, section.Note, section.Lines))
            .ToList();
    }

    /// <summary>Classifica uma linha pelo marcador em vermelho do começo.</summary>
    public static OfficeLine? ParseLine(string rawLine)
    {
        var line = SmallBracket().Replace(rawLine.Trim(), string.Empty);
        if (Clean(line).Length == 0)
        {
            return null;
        }

        var verse = VerseNumber().Match(line);
        if (verse.Success)
        {
            return new OfficeLine("verso", Clean(verse.Groups[1].Value), Clean(verse.Groups[2].Value));
        }

        var label = RedLabel().Match(line);
        if (label.Success)
        {
            var mark = Clean(label.Groups[1].Value);
            var rest = Clean(label.Groups[2].Value);
            if (rest.Length == 0)
            {
                // Só o texto em vermelho: título (salmo, cântico, referência) ou instrução.
                return mark.Length > 40 || mark.EndsWith('.') && mark.Contains(' ')
                    ? new OfficeLine("rubrica", null, mark)
                    : new OfficeLine("titulo", null, mark);
            }

            var kind = mark switch
            {
                "℣." => "versiculo",
                "℟." or "℟.br." => "resposta",
                "Ant." => "antifona",
                _ => "texto",
            };
            return new OfficeLine(kind, mark, rest);
        }

        // Observação em letra pequena ("Preces Feriais{omitido}").
        if (SmallNote().IsMatch(line))
        {
            return new OfficeLine("rubrica", null, Clean(line));
        }

        return new OfficeLine("texto", null, Clean(line));
    }

    /// <summary>Tira as marcações, desfaz entidades e troca "{x}" por "(x)".</summary>
    private static string Clean(string html)
    {
        var text = HtmlEntity.DeEntitize(Tags().Replace(html, string.Empty));
        text = Braces().Replace(text, " ($1)");
        return Spaces().Replace(text, " ").Trim();
    }

    [GeneratedRegex(@"<TD VALIGN='TOP'[^>]*>(.*?)</TD>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex Cell();

    [GeneratedRegex(@"<DIV ALIGN='right'>.*?</DIV>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex TopNext();

    /// <summary>Título de parte: a linha INTEIRA é o título (mais a observação entre
    /// chaves, se houver) — a letra capitular usa a mesma fonte, mas vem colada
    /// ao resto da palavra ("<I>A</I></B></FONT>leluia").</summary>
    [GeneratedRegex(@"^\s*<FONT SIZE='\+1' COLOR=""red""><B><I>([^<]{2,})</I></B></FONT>\s*(?:<FONT SIZE='-1'\s*>\{(.*?)\}</FONT>)?\s*$", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex Heading();

    [GeneratedRegex(@"^\s*<FONT SIZE='1' COLOR=""red"">([\d:]+[a-z]?)</FONT>(.*)$", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex VerseNumber();

    [GeneratedRegex(@"^\s*<FONT COLOR=""red""><I>(.*?)</I></FONT>(.*)$", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex RedLabel();

    [GeneratedRegex(@"^\s*<FONT SIZE='-1'\s*>.*</FONT>\s*$", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex SmallNote();

    /// <summary>Os "[1]" em letra pequena depois do nome do salmo (numeração interna do motor).</summary>
    [GeneratedRegex(@"<FONT SIZE='-1'\s*>\s*\[\d+\]\s*</FONT>", RegexOptions.IgnoreCase)]
    private static partial Regex SmallBracket();

    [GeneratedRegex(@"<br\s*/?>", RegexOptions.IgnoreCase)]
    private static partial Regex LineBreak();

    [GeneratedRegex("<[^>]+>")]
    private static partial Regex Tags();

    [GeneratedRegex(@"\s*\{([^}]*)\}")]
    private static partial Regex Braces();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
