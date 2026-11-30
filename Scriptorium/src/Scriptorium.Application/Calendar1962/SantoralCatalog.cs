using System.Reflection;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Scriptorium.Application.Calendar1962;

/// <summary>Uma festa fixa do santoral de 1962 (universal ou de uma camada própria).</summary>
/// <param name="MonthDay">"MM-DD".</param>
/// <param name="Kind">"festa" (a Missa do dia, se nada a impedir) ou "comemoração" (só comemorada).</param>
/// <param name="Layer">"universal", "brasil" ou "fsspx".</param>
/// <param name="IsMarian">Festa de Nossa Senhora.</param>
public sealed record SantoralEntry(string MonthDay, string Name, string? Title, string Kind, string Layer, bool IsMarian);

/// <summary>
/// Santoral de 1962 em português para as páginas de Santos (por data, índice,
/// Nossa Senhora): as festas fixas do calendário universal com os nomes do
/// Ordo (<c>nomes-pt.json</c>) e as festas fixas das camadas Brasil e FSSPX
/// (<c>camadas.json</c>) — os dois importados uma vez do Ordo e versionados em
/// <c>Scriptorium/data/calendario-1962</c> (ver PROVENIENCIA.md lá).
/// </summary>
public sealed partial class SantoralCatalog
{
    private const string NamesResource = "Scriptorium.Calendario1962.nomes-pt.json";

    public IReadOnlyList<SantoralEntry> Entries { get; }

    public SantoralCatalog(IReadOnlyList<SantoralEntry> entries) => Entries = entries;

    public static SantoralCatalog LoadEmbedded()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(NamesResource)
                           ?? throw new InvalidOperationException($"Recurso {NamesResource} não encontrado no assembly.");
        using var reader = new StreamReader(stream);
        return Parse(reader.ReadToEnd(), LayerFeastCatalog.LoadEmbedded());
    }

    public static SantoralCatalog Parse(string namesJson, LayerFeastCatalog layers)
    {
        using var document = JsonDocument.Parse(namesJson);
        var entries = new List<SantoralEntry>();
        var seen = new HashSet<(string, string)>();

        foreach (var property in document.RootElement.GetProperty("nomes").EnumerateObject())
        {
            // "sancti:MM-DD" mais um sufixo de variante (cc, o, r, t, c, m1); as
            // festas móveis ("sancti:10-DU", Cristo Rei) ficam de fora.
            var match = SanctiKey().Match(property.Name);
            if (!match.Success)
            {
                continue;
            }

            var name = property.Value.GetProperty("nome").GetString() ?? string.Empty;
            var title = property.Value.TryGetProperty("titulo", out var t) && t.ValueKind == JsonValueKind.String ? t.GetString() : null;
            var monthDay = match.Groups[1].Value;
            // Variantes do mesmo dia com o mesmo nome (ex.: a de 1960 e a antiga) aparecem uma vez só.
            if (!seen.Add((monthDay, name)))
            {
                continue;
            }

            var kind = property.Value.GetProperty("origem").GetString() == "comemoracao" ? "comemoração" : "festa";
            entries.Add(new SantoralEntry(monthDay, name, title, kind, CalendarLayers.Universal, IsMarian(name, title)));
        }

        foreach (var layer in CalendarLayers.Proper)
        {
            foreach (var feast in layers.For(layer))
            {
                if (feast.MonthDay is not (int month, int day))
                {
                    continue; // festa móvel (relativa à Páscoa)
                }
                entries.Add(new SantoralEntry($"{month:00}-{day:00}", feast.Name, feast.Title, "festa", layer, IsMarian(feast.Name, feast.Title)));
            }
        }

        return new SantoralCatalog(entries
            .OrderBy(entry => entry.MonthDay, StringComparer.Ordinal)
            .ThenBy(entry => entry.Layer == CalendarLayers.Universal ? 0 : 1)
            .ThenBy(entry => entry.Kind == "festa" ? 0 : 1)
            .ToList());
    }

    /// <summary>
    /// Festa de Nossa Senhora pelo nome — sem pegar quem só a menciona
    /// ("São José, Esposo da Santíssima Virgem", "Santa Ana, Mãe de Nossa
    /// Senhora") nem rainhas santas ("Santa Isabel, Rainha e Viúva").
    /// </summary>
    public static bool IsMarian(string name, string? title)
    {
        var full = string.IsNullOrWhiteSpace(title) ? name : $"{name}, {title}";
        return MarianName().IsMatch(full) && !NotMarian().IsMatch(full);
    }

    [GeneratedRegex(@"^sancti:(\d\d-\d\d)(?:cc|o|r|t|c|m\d)?$")]
    private static partial Regex SanctiKey();

    [GeneratedRegex(@"Nossa Senhora|Virgem Maria|Santíssima Virgem|Bem-aventurada Virgem|Imaculad|Maria Rainha|Coração de Maria|Nome de Maria|Assunção", RegexOptions.IgnoreCase)]
    private static partial Regex MarianName();

    [GeneratedRegex(@"Esposo d|Mãe d[ae] Nossa Senhora|Pai d[ae] Nossa Senhora|Vigília", RegexOptions.IgnoreCase)]
    private static partial Regex NotMarian();
}
