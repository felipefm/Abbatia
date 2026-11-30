using System.Text.Json;
using Scriptorium.API.Endpoints;
using Scriptorium.Domain.Enums;
using Scriptorium.Infrastructure.Calendar1962;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Dias com mais de uma Missa (Finados, Natal) e as Missas votivas/de defuntos.</summary>
public class MultipleMassesTests
{
    private static string Mass(string id, string title) => $$"""
        {"info": {"id": "{{id}}", "title": "{{title}}", "rank": 1, "colors": ["b"], "tags": []},
         "sections": [{"id": "Introitus", "label": "Intróito", "body": [["Dai-lhes, Senhor, o descanso eterno", "Réquiem ætérnam dona eis, Dómine"]]}]}
        """;

    [Fact]
    public void As_tres_Missas_de_Finados_vem_todas_a_primeira_traz_as_outras()
    {
        var json = $"[{Mass("sancti:11-02m1:1:b", "Comemoração de Todos os Fiéis Defuntos")}, " +
                   $"{Mass("sancti:11-02m2:1:b", "Comemoração de Todos os Fiéis Defuntos — Segunda Missa")}, " +
                   $"{Mass("sancti:11-02m3:1:b", "Comemoração de Todos os Fiéis Defuntos — Terceira Missa")}]";
        using var document = JsonDocument.Parse(json);

        var mass = MissalemeumMassSource.Parse(document.RootElement);

        Assert.Equal("Comemoração de Todos os Fiéis Defuntos", mass.Title);
        Assert.Equal([LiturgicalColor.Preto], mass.Colors);
        Assert.Equal(2, mass.OtherMasses.Count);
        Assert.EndsWith("Terceira Missa", mass.OtherMasses[1].Title);

        var texts = TraditionalEndpoints.ToMassTexts(mass.OtherMasses[0]);
        Assert.Equal(["Preto"], texts.Colors);
        Assert.Equal("Intróito", Assert.Single(texts.Sections).Label);
    }

    [Fact]
    public void Dia_com_uma_Missa_so_nao_tem_outras()
    {
        using var document = JsonDocument.Parse($"[{Mass("sancti:11-30:2:r", "Santo André, Apóstolo")}]");
        Assert.Empty(MissalemeumMassSource.Parse(document.RootElement).OtherMasses);
    }

    [Theory]
    [InlineData(2026, "2026-11-02")] // segunda-feira
    [InlineData(2025, "2025-11-03")] // dia 2 é domingo: passa para o dia 3
    public void Finados_e_2_de_novembro_ou_3_quando_o_2_cai_num_domingo(int year, string expected)
    {
        Assert.Equal(DateOnly.Parse(expected), TraditionalEndpoints.AllSouls(year));
    }
}
