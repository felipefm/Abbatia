using System.Text.Json;
using Scriptorium.Application.Calendar1962;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>
/// A regra de precedência das camadas (Brasil, FSSPX) contra o Ordo FSSPX, dia
/// a dia, de 2026 a 2030 (1826 dias). A fixture
/// (Fixtures/precedencia-ordo-2026-2030.json, gerada por
/// data/calendario-1962/ferramentas/gerar_fixture_precedencia.py) traz, para cada
/// dia, a classe/tipo do universal e qual festa própria o Ordo põe em cada camada.
/// </summary>
public class LayerPrecedenceTests
{
    private static readonly LayerFeastCatalog Catalog = LayerFeastCatalog.LoadEmbedded();

    private sealed record FixtureDay(DateOnly Date, UniversalDay Universal, int? Brasil, int? Fsspx);

    private static readonly Lazy<Dictionary<DateOnly, FixtureDay>> Fixture = new(() =>
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Fixtures", "precedencia-ordo-2026-2030.json");
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var days = new Dictionary<DateOnly, FixtureDay>();
        foreach (var item in document.RootElement.GetProperty("dias").EnumerateArray())
        {
            var date = DateOnly.Parse(item.GetProperty("data").GetString()!);
            var universal = item.GetProperty("universal");
            var rank = universal.GetProperty("classe").GetInt32();
            var kind = universal.GetProperty("tipo").GetString();
            days[date] = new FixtureDay(
                date,
                new UniversalDay(
                    rank,
                    IsSunday: kind == "dominica" || date.DayOfWeek == DayOfWeek.Sunday,
                    // Mesmo critério de produção: féria (exceto as comuns de 4.ª classe), oitava e vigília.
                    IsPrivileged: kind is "feria" or "octava" or "vigilia"),
                item.GetProperty("brasil").ValueKind == JsonValueKind.Number ? item.GetProperty("brasil").GetInt32() : null,
                item.GetProperty("fsspx").ValueKind == JsonValueKind.Number ? item.GetProperty("fsspx").GetInt32() : null);
        }

        return days;
    });

    private static UniversalDay UniversalFor(DateOnly date) =>
        Fixture.Value.TryGetValue(date, out var day) ? day.Universal : new UniversalDay(1, false, true);

    [Theory]
    [InlineData(CalendarLayers.Brasil)]
    [InlineData(CalendarLayers.Fsspx)]
    public void Bate_com_o_Ordo_em_todos_os_dias_de_2026_a_2030(string layer)
    {
        var mismatches = new List<string>();
        foreach (var day in Fixture.Value.Values.OrderBy(day => day.Date))
        {
            var expected = layer == CalendarLayers.Brasil ? day.Brasil : day.Fsspx;
            var outcome = LayerPrecedence.Resolve(Catalog.For(layer), day.Date, UniversalFor);
            var actual = outcome is { Prevails: true } ? outcome.Feast.OrdoId : (int?)null;
            if (actual != expected)
            {
                mismatches.Add($"{day.Date:yyyy-MM-dd}: esperado {expected?.ToString() ?? "universal"}, obtido {actual?.ToString() ?? "universal"}");
            }
        }

        Assert.True(mismatches.Count == 0, $"{mismatches.Count} divergências:\n" + string.Join("\n", mismatches));
    }

    [Fact]
    public void Guadalupe_impedida_pelo_domingo_do_Advento_e_transferida_para_segunda()
    {
        var outcome = LayerPrecedence.Resolve(Catalog.For(CalendarLayers.Brasil), new DateOnly(2027, 12, 13), UniversalFor);

        Assert.NotNull(outcome);
        Assert.True(outcome!.Prevails);
        Assert.StartsWith("Nossa Senhora de Guadalupe", outcome.Feast.Name);
        Assert.Equal(new DateOnly(2027, 12, 12), outcome.TransferredFrom);
        Assert.Null(LayerPrecedence.Resolve(Catalog.For(CalendarLayers.Brasil), new DateOnly(2027, 12, 12), UniversalFor));
    }

    [Fact]
    public void Sete_Dores_da_Paixao_e_movel_e_cede_a_Sao_Jose_em_2027()
    {
        var feasts = Catalog.For(CalendarLayers.Fsspx);
        var paixao = feasts.Single(feast => feast.DaysFromEaster == -9);
        Assert.Equal(new DateOnly(2028, 4, 7), paixao.BaseDate(2028));

        var outcome = LayerPrecedence.Resolve(feasts, new DateOnly(2027, 3, 20), UniversalFor);
        Assert.NotNull(outcome);
        Assert.Equal(new DateOnly(2027, 3, 19), outcome!.TransferredFrom);
    }

    [Theory]
    [InlineData(1, 4, false, false, true)]   // festa de 1.ª classe sobre féria comum
    [InlineData(3, 3, false, false, true)]   // empate com festa universal de 3.ª: vence a própria
    [InlineData(3, 3, false, true, false)]   // empate com féria privilegiada (Quaresma): vence a féria
    [InlineData(1, 1, false, false, false)]  // empate de 1.ª classe: vence o universal
    [InlineData(2, 2, true, false, false)]   // empate com domingo de 2.ª: vence o domingo
    [InlineData(1, 2, true, false, true)]    // 1.ª classe vence domingo de 2.ª (ex.: Aparecida num domingo)
    public void Regra_basica(int feastRank, int universalRank, bool sunday, bool privileged, bool prevails) =>
        Assert.Equal(prevails, LayerPrecedence.Prevails(feastRank, new UniversalDay(universalRank, sunday, privileged)));
}
