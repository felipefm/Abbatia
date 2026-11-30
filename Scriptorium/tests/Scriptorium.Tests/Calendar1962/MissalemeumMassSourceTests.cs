using System.Text.Json;
using Scriptorium.API.Endpoints;
using Scriptorium.Application.Calendar1962;
using Scriptorium.Application.DTOs;
using Scriptorium.Application.Services;
using Scriptorium.Domain.Enums;
using Scriptorium.Infrastructure.Calendar1962;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Leitura da resposta real do serviço Calendario1962 (fixtures capturadas em 30/11/2026).</summary>
public class MissalemeumMassSourceTests
{
    private static TraditionalMassResult Load(string date)
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Fixtures", $"missalemeum-proper-{date}.json");
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        return MissalemeumMassSource.Parse(document.RootElement);
    }

    [Fact]
    public void Le_a_missa_em_portugues_com_o_latim_ao_lado()
    {
        var mass = Load("2026-12-02");

        Assert.Equal("Santa Bibiana, Virgem e Mártir", mass.Title);
        Assert.Equal(3, mass.Rank);
        Assert.Equal([LiturgicalColor.Vermelho], mass.Colors);
        Assert.Equal(["Quarta-feira depois do 1.º Domingo do Advento"], mass.Commemorations);

        var introit = mass.Sections.First(section => section.Id == "Introitus");
        Assert.Equal("Intróito", introit.Label);
        Assert.False(introit.LatinOnly);
        Assert.Contains("Esperaram-me os pecadores", introit.Portuguese);
        Assert.NotEqual(introit.Portuguese, introit.Latin);
        Assert.Contains(mass.Sections, section => section.Label == "Evangelho");
    }

    [Fact]
    public void Feria_do_tempo_do_Natal_e_nomeada_pela_data_e_descarta_paginas_de_missais_ingleses()
    {
        var mass = Load("2027-01-04");

        Assert.Equal("Feria", mass.Title);
        Assert.Equal("4 de janeiro", TraditionalDayNames.DayName(new DateOnly(2027, 1, 4), mass));
        Assert.DoesNotContain(mass.Tags, tag => tag.Contains(" p. "));
        Assert.Contains(mass.Tags, tag => tag.StartsWith("Estação"));
    }

    [Fact]
    public void Feria_do_Temporal_usa_o_nome_que_o_motor_ja_traz()
    {
        var mass = new TraditionalMassResult("tempora:Pasc1-0:1:w", "Feria", "Terça-feira depois do Domingo in Albis", 4,
            [LiturgicalColor.Branco], [], [], [], []);
        Assert.Equal("Terça-feira depois do Domingo in Albis", TraditionalDayNames.DayName(new DateOnly(2027, 4, 6), mass));
    }

    [Fact]
    public void Quando_uma_festa_propria_prevalece_a_resposta_identifica_a_camada_e_avisa_sobre_os_textos()
    {
        var mass = Load("2026-12-02");
        var day = new TraditionalDay(new DateOnly(2027, 10, 12), "Terça-feira depois do 21.º Domingo depois de Pentecostes", mass,
        [
            new TraditionalLayerFeast(CalendarLayers.Brasil, "Nossa Senhora da Conceição Aparecida, Padroeira principal do Brasil", 1,
                LiturgicalColor.Branco, Prevails: true, TransferredFrom: null),
        ]);

        var response = TraditionalEndpoints.ToResponse(day);

        Assert.Equal(CalendarLayers.Brasil, response.Celebration.Layer);
        Assert.Equal("1.ª classe", response.Celebration.RankLabel);
        Assert.Equal(CalendarLayers.Universal, response.Universal.Layer);
        Assert.NotNull(response.TextsNote);
        Assert.Single(response.LayerFeasts);
    }
}
