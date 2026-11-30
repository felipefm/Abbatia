using System.Reflection;
using System.Text.Json;
using Scriptorium.Domain.Enums;

namespace Scriptorium.Application.Calendar1962;

/// <summary>
/// Festas próprias das camadas Brasil e FSSPX, lidas de <c>camadas.json</c>
/// (embutido no assembly — ver Scriptorium.Application.csproj). Sem rede, sem
/// banco: o arquivo é versionado no repositório.
/// </summary>
public sealed class LayerFeastCatalog
{
    private const string ResourceName = "Scriptorium.Calendario1962.camadas.json";

    public IReadOnlyDictionary<string, IReadOnlyList<LayerFeast>> ByLayer { get; }

    public LayerFeastCatalog(IReadOnlyDictionary<string, IReadOnlyList<LayerFeast>> byLayer) => ByLayer = byLayer;

    public IReadOnlyList<LayerFeast> For(string layer) => ByLayer.TryGetValue(layer, out var feasts) ? feasts : [];

    /// <summary>Carrega o camadas.json embutido no assembly.</summary>
    public static LayerFeastCatalog LoadEmbedded()
    {
        using var stream = typeof(LayerFeastCatalog).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Recurso embutido '{ResourceName}' não encontrado.");
        using var reader = new StreamReader(stream);
        return Parse(reader.ReadToEnd());
    }

    public static LayerFeastCatalog Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var result = new Dictionary<string, IReadOnlyList<LayerFeast>>();

        foreach (var layer in CalendarLayers.Proper)
        {
            if (!document.RootElement.TryGetProperty(layer, out var items))
            {
                continue;
            }

            var feasts = new List<LayerFeast>();
            foreach (var item in items.EnumerateArray())
            {
                (int, int)? monthDay = null;
                if (item.TryGetProperty("mmdd", out var mmdd) && mmdd.ValueKind == JsonValueKind.String)
                {
                    var parts = mmdd.GetString()!.Split('-');
                    monthDay = (int.Parse(parts[0]), int.Parse(parts[1]));
                }

                int? daysFromEaster = item.TryGetProperty("diasDaPascoa", out var offset) && offset.ValueKind == JsonValueKind.Number
                    ? offset.GetInt32()
                    : null;

                feasts.Add(new LayerFeast(
                    Layer: layer,
                    OrdoId: item.GetProperty("ordoId").GetInt32(),
                    Name: item.GetProperty("nome").GetString()!,
                    Title: item.TryGetProperty("titulo", out var title) && title.ValueKind == JsonValueKind.String ? title.GetString() : null,
                    Rank: int.Parse(item.GetProperty("classe").GetString()!),
                    Color: Enum.TryParse<LiturgicalColor>(item.GetProperty("cor").GetString(), out var color) ? color : LiturgicalColor.Branco,
                    MonthDay: monthDay,
                    DaysFromEaster: daysFromEaster));
            }

            result[layer] = feasts;
        }

        return new LayerFeastCatalog(result);
    }
}
