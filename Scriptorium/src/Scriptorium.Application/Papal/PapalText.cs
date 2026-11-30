using System.Text;
using System.Text.RegularExpressions;

namespace Scriptorium.Application.Papal;

/// <summary>
/// Recompõe em parágrafos o texto que o Vatican-Scraper guarda: no vatican.va
/// as citações e títulos ficam em itálico, e a extração deixa cada trecho em
/// itálico numa linha própria — "«Vigiai» (" / "Mc" / "13, 33)." ou "Depois do"
/// / "Angelus" / ":". Os parágrafos de verdade terminam em pontuação; uma
/// linha que não termina assim (ou uma que começa em minúscula, número ou
/// pontuação) é continuação.
/// </summary>
public static partial class PapalText
{
    public static IReadOnlyList<string> ToParagraphs(string text)
    {
        var paragraphs = new List<StringBuilder>();
        string? previous = null;

        foreach (var raw in text.Replace("\r\n", "\n").Split('\n'))
        {
            var line = raw.Trim();
            if (line.Length == 0)
            {
                continue;
            }

            if (previous is not null && ShouldJoin(previous, line))
            {
                var current = paragraphs[^1];
                var glue = previous.EndsWith('(') || NoSpaceBefore().IsMatch(line) ? string.Empty : " ";
                current.Append(glue).Append(line);
                previous = current.ToString();
                continue;
            }

            paragraphs.Add(new StringBuilder(line));
            previous = line;
        }

        return paragraphs.Select(paragraph => paragraph.ToString()).ToList();
    }

    private static bool ShouldJoin(string previous, string line)
    {
        // Separador "_____" (antes das notas / do "Depois do Angelus") fica sozinho.
        if (IsSeparator(previous) || IsSeparator(line))
        {
            return false;
        }

        return previous.EndsWith('(')
               || char.IsLetterOrDigit(previous[^1])
               || ContinuationStart().IsMatch(line)
               || line.Length <= 25 && !SentenceEnd().IsMatch(line);
    }

    public static bool IsSeparator(string line) => line.Length >= 3 && line.All(c => c == '_');

    [GeneratedRegex(@"^[a-zà-ú0-9,.;:)»]")]
    private static partial Regex ContinuationStart();

    [GeneratedRegex(@"^[,.;:)]")]
    private static partial Regex NoSpaceBefore();

    /// <summary>Fim de frase — e a vírgula, que fecha vocativos curtos ("Queridos irmãos e irmãs,").</summary>
    [GeneratedRegex(@"[.!?»""”,]$")]
    private static partial Regex SentenceEnd();
}
