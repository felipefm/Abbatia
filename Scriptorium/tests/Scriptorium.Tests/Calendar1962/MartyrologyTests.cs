using Scriptorium.Infrastructure.Calendar1962;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Martirológio extraído da Prima do Divinum Officium (página real capturada em 30/11/2026).</summary>
public class MartyrologyTests
{
    private static string Prima() =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", "divinum-officium-prima-2026-11-29.html"));

    [Fact]
    public void Tira_da_Prima_da_vespera_o_titulo_os_elogios_e_o_versiculo_final()
    {
        var result = DivinumOfficiumMartyrology.Parse(new DateOnly(2026, 11, 30), Prima());

        Assert.NotNull(result);
        Assert.Equal("Na véspera das Calendas de Dezembro. Lua vigésima. Ano do Senhor de 2026", result.Heading);
        Assert.StartsWith("Em Patras, na Acaia, o natalício de Santo André Apóstolo", result.Entries[0]);
        Assert.Equal(7, result.Entries.Count);
        Assert.Equal("Na Palestina, o bem-aventurado Zósimo, Confessor, que, sob o Imperador Justino, foi insigne pela santidade e pelos milagres.", result.Entries[^1]);
        Assert.Equal("℣. E noutros lugares, muitos outros santos Mártires e Confessores, e santas Virgens.", result.Closing[0]);
        Assert.Equal("℟. Graças a Deus.", result.Closing[^1]);
        Assert.DoesNotContain(result.Entries, entry => entry.Contains('<') || entry.Contains("Top"));
    }

    [Fact]
    public void Pagina_sem_Martirologio_devolve_null()
    {
        Assert.Null(DivinumOfficiumMartyrology.Parse(new DateOnly(2026, 11, 30), "<html><table><tr><td>Laudes</td></tr></table></html>"));
    }
}
