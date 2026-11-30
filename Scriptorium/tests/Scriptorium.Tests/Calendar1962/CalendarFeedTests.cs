using System.Text;
using Scriptorium.API.Calendar;
using Scriptorium.API.DTOs;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Feeds iCal (Exportar / Assinar): formato RFC 5545 e conteúdo dos eventos.</summary>
public class CalendarFeedTests
{
    private static readonly DateTimeOffset Stamp = new(2026, 11, 30, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Gera_eventos_de_dia_inteiro_com_CRLF_e_texto_escapado()
    {
        var ics = IcsWriter.Write("Teste", "missal-1962",
            [new IcsDayEvent(new DateOnly(2026, 11, 30), "Santo André, Apóstolo", "2.ª classe; Vermelho")], Stamp);

        Assert.StartsWith("BEGIN:VCALENDAR\r\n", ics);
        Assert.EndsWith("END:VCALENDAR\r\n", ics);
        Assert.DoesNotContain("\n", ics.Replace("\r\n", string.Empty));
        Assert.Contains("UID:20261130-missal-1962@abbatia\r\n", ics);
        Assert.Contains("DTSTART;VALUE=DATE:20261130\r\n", ics);
        Assert.Contains("DTEND;VALUE=DATE:20261201\r\n", ics);
        Assert.Contains("SUMMARY:Santo André\\, Apóstolo\r\n", ics);
        Assert.Contains("DESCRIPTION:2.ª classe\\; Vermelho\r\n", ics);
    }

    [Fact]
    public void Dobra_linhas_longas_em_75_octetos_sem_partir_acentos()
    {
        var longName = string.Concat(Enumerable.Repeat("Nossa Senhora da Conceição Aparecida ", 5));
        var ics = IcsWriter.Write("Teste", "x", [new IcsDayEvent(new DateOnly(2027, 10, 12), longName, null)], Stamp);

        foreach (var line in ics.Split("\r\n"))
        {
            Assert.True(Encoding.UTF8.GetByteCount(line) <= 75, $"linha com mais de 75 octetos: {line}");
        }
        // Desdobrar (tirar CRLF + espaço) devolve o texto original.
        Assert.Contains($"SUMMARY:{longName}", ics.Replace("\r\n ", string.Empty));
    }

    [Fact]
    public void Evento_de_1962_identifica_a_camada_propria_e_o_universal()
    {
        var celebration = new TraditionalCelebrationResponse("Nossa Senhora da Conceição Aparecida", 1, "1.ª classe", ["Branco"], "brasil");
        var universal = new TraditionalCelebrationResponse("Terça-feira depois do 21.º Domingo depois de Pentecostes", 4, "4.ª classe", ["Verde"], "universal");

        var ev = CalendarFeedService.TraditionalEvent(new TraditionalMonthDayResponse("2027-10-12", celebration, universal));

        Assert.Equal("Nossa Senhora da Conceição Aparecida", ev.Summary);
        Assert.Equal("1.ª classe · Branco · Próprio do Brasil · No universal: Terça-feira depois do 21.º Domingo depois de Pentecostes · Missal de 1962", ev.Description);
    }

    [Fact]
    public void Evento_do_missal_atual_separa_o_grau_e_pula_dias_sem_dado()
    {
        var ev = CalendarFeedService.CurrentEvent(new MonthCalendarDayResponse("2026-11-30", "Santo André, Apóstolo - Festa | Segunda-feira", "Vermelho"));

        Assert.NotNull(ev);
        Assert.Equal("Santo André, Apóstolo", ev.Summary);
        Assert.Equal("Festa · Vermelho · Missal atual", ev.Description);
        Assert.Null(CalendarFeedService.CurrentEvent(new MonthCalendarDayResponse("2026-12-04", "Feria do dia 04/12/2026", "Verde")));
    }

    [Fact]
    public void Intervalo_vai_do_mes_passado_ate_12_meses_a_frente()
    {
        var (from, toExclusive) = CalendarFeedService.RangeFor(new DateOnly(2026, 11, 30));

        Assert.Equal(new DateOnly(2026, 10, 1), from);
        Assert.Equal(new DateOnly(2027, 12, 1), toExclusive);
    }
}
