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
}
