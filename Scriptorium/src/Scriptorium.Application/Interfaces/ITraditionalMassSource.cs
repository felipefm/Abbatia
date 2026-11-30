using Scriptorium.Application.DTOs;

namespace Scriptorium.Application.Interfaces;

/// <summary>
/// Fonte da missa do dia no calendário universal de 1962. A implementação real
/// consulta o serviço interno Calendario1962 (no próprio homelab — ver
/// Calendario1962/README.md na raiz do repositório); não depende de site externo.
/// </summary>
public interface ITraditionalMassSource
{
    /// <summary>Missa do dia, ou null se o serviço não respondeu.</summary>
    Task<TraditionalMassResult?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken);

    /// <summary>Missas votivas que o motor conhece (id, título, quando se usa), ou null se o serviço não respondeu.</summary>
    Task<IReadOnlyList<TraditionalVotiveInfo>?> GetVotiveListAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Missa(s) por id do motor — uma votiva ("cordis-jesu") ou uma data
    /// ("2026-11-02" para as Missas de defuntos). A primeira traz as demais em
    /// <see cref="TraditionalMassResult.OtherMasses"/>. Null se não existe ou o serviço não respondeu.
    /// </summary>
    Task<TraditionalMassResult?> GetProperAsync(string id, CancellationToken cancellationToken);
}
