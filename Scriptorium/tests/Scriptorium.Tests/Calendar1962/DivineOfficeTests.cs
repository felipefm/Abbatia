using Scriptorium.Application.Interfaces;
using Scriptorium.Infrastructure.Calendar1962;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Ofício Divino lido das páginas reais do Divinum Officium (1/12/2026, capturadas em 30/11/2026).</summary>
public class DivineOfficeTests
{
    private static IReadOnlyList<OfficeSection> Load(string hour) => DivinumOfficiumOffice.Parse(
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", $"divinum-officium-{hour}-2026-12-01.html")));

    [Fact]
    public void Laudes_vem_em_partes_com_titulo_e_os_salmos_seguidos_numa_parte_so()
    {
        var sections = Load("laudes");

        Assert.Equal(["Início", "Salmos", "Capítulo Hino Verso", "Cântico: Benedictus", "Oração", "Conclusão"],
            sections.Select(section => section.Heading));

        var psalms = sections[1];
        Assert.NotNull(psalms.Note);
        Assert.Contains(psalms.Lines, line => line is { Kind: "titulo", Text: "Salmo 50" });
        Assert.Contains(psalms.Lines, line => line is { Kind: "titulo", Text: "Salmo 42" }); // célula seguinte, sem título
        Assert.Contains(psalms.Lines, line => line is { Kind: "antifona", Label: "Ant." });
        var verse = psalms.Lines.First(line => line.Kind == "verso");
        Assert.Equal("50:3", verse.Label);
        Assert.StartsWith("Tende piedade de mim, ó Deus", verse.Text);
        Assert.DoesNotContain(psalms.Lines, line => line.Text.Contains("[1]") || line.Text.Contains('<'));
    }

    [Fact]
    public void Inicio_tem_versiculo_e_resposta_marcados()
    {
        var start = Load("laudes")[0];

        Assert.Equal("versiculo", start.Lines[0].Kind);
        Assert.Equal("℣.", start.Lines[0].Label);
        Assert.Contains("vinde em meu auxílio", start.Lines[0].Text);
        Assert.Equal("resposta", start.Lines[1].Kind);
        Assert.Equal("Senhor, apressai-Vos em socorrer-me.", start.Lines[1].Text);
        Assert.Contains(start.Lines, line => line is { Kind: "texto" } && line.Text.StartsWith("Glória ao Pai"));
    }

    [Fact]
    public void Matinas_separa_as_leituras_e_usa_latim_onde_falta_traducao_nunca_ingles()
    {
        var sections = Load("matutinum");

        Assert.Contains(sections, section => section.Heading == "Leitura 1");
        Assert.Contains(sections, section => section.Heading == "Leitura 3");
        var reading = sections.First(section => section.Heading == "Leitura 1");
        Assert.Contains(reading.Lines, line => line.Text.Contains("Isaías"));
        Assert.DoesNotContain(sections.SelectMany(section => section.Lines), line => line.Text.Contains("Lesson from"));
        Assert.Contains(sections.SelectMany(section => section.Lines), line => line is { Kind: "rubrica" } && line.Text.StartsWith("Pule o resto"));
    }

    [Fact]
    public void Completas_terminam_com_a_antifona_de_Nossa_Senhora()
    {
        var sections = Load("completorium");

        Assert.Equal("Antífona final da Bem-Aventurada Virgem Maria", sections[^1].Heading);
        Assert.Contains(sections, section => section.Heading == "Cântico: Nunc dimittis");
    }

    [Theory]
    [InlineData("<FONT COLOR=\"red\"><I>Salmo 66</I></FONT><FONT SIZE='-1' > [3]</FONT>", "titulo", null, "Salmo 66")]
    [InlineData("<FONT SIZE='-1' >Preces Feriais{omitido}</FONT>", "rubrica", null, "Preces Feriais (omitido)")]
    [InlineData("<FONT SIZE='+2' COLOR=\"red\"><B><I>A</I></B></FONT>leluia.", "texto", null, "Aleluia.")]
    [InlineData("<FONT COLOR=\"red\"><I>Ant.</I></FONT> Deus tenha piedade de nós * e nos abençoe. <FONT SIZE='1' COLOR=\"red\">‡</FONT>", "antifona", "Ant.", "Deus tenha piedade de nós * e nos abençoe. ‡")]
    public void Classifica_cada_tipo_de_linha(string html, string kind, string? label, string text)
    {
        var line = DivinumOfficiumOffice.ParseLine(html);

        Assert.NotNull(line);
        Assert.Equal(kind, line.Kind);
        Assert.Equal(label, line.Label);
        Assert.Equal(text, line.Text);
    }

    [Fact]
    public void As_oito_Horas_tem_id_nome_e_comando_do_motor()
    {
        Assert.Equal(["matinas", "laudes", "prima", "terca", "sexta", "noa", "vesperas", "completas"], OfficeHour.All.Select(hour => hour.Id));
        Assert.Equal("Tertia", OfficeHour.Find("terca")!.Command);
        Assert.Null(OfficeHour.Find("xpto"));
    }
}
