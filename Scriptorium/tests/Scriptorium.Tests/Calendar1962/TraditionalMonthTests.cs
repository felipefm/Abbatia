using Scriptorium.API.Endpoints;
using Scriptorium.Application.Calendar1962;
using Scriptorium.Application.DTOs;
using Scriptorium.Application.Interfaces;
using Scriptorium.Application.Services;
using Scriptorium.Domain.Enums;
using Xunit;

namespace Scriptorium.Tests.Calendar1962;

/// <summary>Mês/intervalo do calendário de 1962 (GET /api/tradicional/calendario/{ano}/{mes}).</summary>
public class TraditionalMonthTests
{
    /// <summary>Motor falso: devolve uma féria simples, com um atraso que varia
    /// por dia (para a ordem do resultado não depender da ordem de chegada), e
    /// null nos dias de <paramref name="unavailable"/>.</summary>
    private sealed class FakeMassSource(params DateOnly[] unavailable) : ITraditionalMassSource
    {
        public async Task<TraditionalMassResult?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken)
        {
            await Task.Delay((31 - date.Day) % 5, cancellationToken);
            if (unavailable.Contains(date))
            {
                return null;
            }

            return new TraditionalMassResult($"tempora:Adv1-{date.Day}:4:v", $"Dia {date.Day}", null, 3,
                [LiturgicalColor.Roxo], [], [], [], []);
        }

        public Task<IReadOnlyList<TraditionalVotiveInfo>?> GetVotiveListAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<TraditionalVotiveInfo>?>([]);

        public Task<TraditionalMassResult?> GetProperAsync(string id, CancellationToken cancellationToken) =>
            Task.FromResult<TraditionalMassResult?>(null);
    }

    private static readonly LayerFeastCatalog Catalog = LayerFeastCatalog.LoadEmbedded();

    [Fact]
    public async Task Devolve_os_dias_do_intervalo_em_ordem_e_pula_os_que_o_motor_nao_montou()
    {
        var missing = new DateOnly(2026, 12, 10);
        var service = new TraditionalDayService(new FakeMassSource(missing), Catalog);

        var days = await service.GetRangeAsync(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 31), CancellationToken.None);

        Assert.Equal(30, days.Count);
        Assert.DoesNotContain(days, day => day.Date == missing);
        Assert.Equal(days.Select(day => day.Date).OrderBy(date => date), days.Select(day => day.Date));
    }

    [Fact]
    public async Task Festa_propria_do_Brasil_aparece_como_a_celebracao_do_dia_no_mes()
    {
        // 12/10/2027 (terça-feira): Nossa Senhora Aparecida, 1.ª classe no Brasil.
        var service = new TraditionalDayService(new FakeMassSource(), Catalog);

        var days = await service.GetRangeAsync(new DateOnly(2027, 10, 12), new DateOnly(2027, 10, 12), CancellationToken.None);
        var response = TraditionalEndpoints.ToMonthDay(Assert.Single(days));

        Assert.Equal("2027-10-12", response.Date);
        Assert.Equal(CalendarLayers.Brasil, response.Celebration.Layer);
        Assert.Contains("Aparecida", response.Celebration.Name);
        Assert.Equal(CalendarLayers.Universal, response.Universal.Layer);
    }
}
