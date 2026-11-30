using System.Text.Json;
using Scriptorium.API.Endpoints;
using Scriptorium.Application.Interfaces;
using Scriptorium.Application.Papal;
using Scriptorium.Domain.Entities;
using Scriptorium.Domain.Enums;
using Scriptorium.Infrastructure.Papal;
using Xunit;

namespace Scriptorium.Tests.Papal;

/// <summary>Textos do Papa vindos do Vatican-Scraper (Angelus real de 29/11/2026).</summary>
public class PapaTests
{
    private static string AngelusText()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Fixtures", "vatican-scraper-angelus-2026-11-29.json");
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        return document.RootElement.GetProperty("documents")[0].GetProperty("text").GetString()!;
    }

    [Fact]
    public void Junta_as_citacoes_em_italico_que_vieram_partidas_em_linhas()
    {
        var paragraphs = PapalText.ToParagraphs(AngelusText());

        Assert.Equal("Queridos irmãos e irmãs, bom dia!", paragraphs[0]);
        Assert.EndsWith("Por isso, o Evangelho diz-nos: «Vigiai» (Mc 13, 33).", paragraphs[1]);
        Assert.Contains(paragraphs, p => p.Contains("mas bate (cf. Ap 3, 20), sussurrando-nos") && p.Contains("(cf. 1 Rs 19, 11-13)."));
        Assert.Contains("(Confissões, X, 40.65).", paragraphs.First(p => p.Contains("Santo Agostinho")));
        Assert.Contains("Depois do Angelus:", paragraphs);
        Assert.Contains("Queridos irmãos e irmãs,", paragraphs);
        Assert.Contains(paragraphs, p => PapalText.IsSeparator(p));
        Assert.DoesNotContain(paragraphs, p => p is "Mc" or "Ap" or "Angelus" or ":");
    }

    [Fact]
    public void Paragrafo_que_termina_em_virgula_e_o_seguinte_em_maiuscula_ficam_separados()
    {
        var paragraphs = PapalText.ToParagraphs("Queridos irmãos e irmãs,\nOntem, foram beatificados os mártires.\nDou agora as boas-vindas a todos!");

        Assert.Equal(["Queridos irmãos e irmãs,", "Ontem, foram beatificados os mártires.", "Dou agora as boas-vindas a todos!"], paragraphs);
    }

    [Fact]
    public void Homilia_Angelus_e_audiencia_vem_inteiros_na_ordem_e_o_resto_vira_link()
    {
        PapalDocument Doc(string category, string title) => new(title, category, $"https://www.vatican.va/{category}", "pt", false, ["…"]);
        var settings = new VaticanScraperOptions();

        var response = PapaEndpoints.ToResponse(new DateOnly(2026, 11, 29), settings, true,
            [Doc("outros", "Aos participantes"), Doc("angelus", "Angelus, 29 de novembro"), Doc("homilies", "I Domingo do Advento – Santa Missa")], null);

        Assert.Equal(["Homilia", "Angelus"], response.Documents.Select(doc => doc.CategoryLabel));
        Assert.Equal("Aos participantes", Assert.Single(response.Others).Title);
        Assert.True(response.PapaDoDia);
        Assert.False(response.PapaSobreOEvangelho);
        Assert.Null(response.Related);
    }

    [Fact]
    public void A_busca_sobre_o_Evangelho_usa_o_comeco_do_Evangelho_do_missal_atual()
    {
        var devotional = new DailyDevotional
        {
            Date = new DateOnly(2026, 11, 30),
            LiturgicalTitle = "Santo André",
            Color = LiturgicalColor.Vermelho,
            Readings =
            [
                new Reading { Type = ReadingType.PrimeiraLeitura, Reference = "Rm 10", Text = "Primeira leitura" },
                new Reading
                {
                    Type = ReadingType.Evangelho,
                    Reference = "Mt 4,18-22",
                    Text = "Evangelho (Mt 4,18-22)\n\n- Aleluia, Aleluia, Aleluia.\n\n- Vinde após mim, disse o Senhor.\n\n"
                           + "Proclamação do Evangelho de Jesus Cristo segundo Mateus.\n\n- Glória a vós, Senhor.\n\n"
                           + "Naquele tempo, 18 quando Jesus andava à beira do mar da Galileia, viu dois irmãos. 19 Jesus disse a eles: \"Segui-me\". "
                           + new string('x', 700) + "\n\n— Palavra da Salvação.\n\n— Glória a vós, Senhor.",
                },
            ],
        };

        var query = PapaEndpoints.GospelQuery(devotional);

        Assert.NotNull(query);
        Assert.StartsWith("Naquele tempo, quando Jesus andava à beira do mar da Galileia, viu dois irmãos. Jesus disse a eles:", query);
        Assert.DoesNotContain("Aleluia", query);
        Assert.Equal(600, query.Length);
        Assert.Null(PapaEndpoints.GospelQuery(null));
    }
}
