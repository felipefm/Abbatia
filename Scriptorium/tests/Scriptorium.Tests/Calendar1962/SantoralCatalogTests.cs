using Scriptorium.Application.Calendar1962;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Santoral de 1962 (páginas de Santos): dados embutidos e o filtro de Nossa Senhora.</summary>
public class SantoralCatalogTests
{
    private static readonly SantoralCatalog Catalog = SantoralCatalog.LoadEmbedded();

    [Fact]
    public void Traz_o_santoral_universal_e_as_festas_proprias_em_ordem_de_data()
    {
        Assert.True(Catalog.Entries.Count > 300);
        Assert.Equal(Catalog.Entries.Select(entry => entry.MonthDay).OrderBy(day => day, StringComparer.Ordinal), Catalog.Entries.Select(entry => entry.MonthDay));
        Assert.Contains(Catalog.Entries, entry => entry.MonthDay == "11-30" && entry.Name.StartsWith("Santo André"));
        Assert.Contains(Catalog.Entries, entry => entry.MonthDay == "10-12" && entry.Layer == CalendarLayers.Brasil && entry.IsMarian);
        Assert.DoesNotContain(Catalog.Entries, entry => entry.MonthDay.Contains("DU"));
    }

    [Theory]
    [InlineData("Imaculada Conceição", null, true)]
    [InlineData("Nossa Senhora do Monte Carmelo", null, true)]
    [InlineData("Festa do Imaculado Coração de Maria", null, true)]
    [InlineData("Assunção da Santíssima Virgem Maria", null, true)]
    [InlineData("São José", "Esposo da Santíssima Virgem Padroeiro da Igreja Universal", false)]
    [InlineData("Santa Ana", "Mãe de Nossa Senhora", false)]
    [InlineData("Santa Isabel de Portugal", "Rainha e Viúva", false)]
    [InlineData("Vigília da Assunção", null, false)]
    public void Reconhece_as_festas_de_Nossa_Senhora(string name, string? title, bool expected)
    {
        Assert.Equal(expected, SantoralCatalog.IsMarian(name, title));
    }
}
