using Scriptorium.Domain.Enums;

namespace Scriptorium.Application.DTOs;

/// <summary>
/// Missa do dia no calendário UNIVERSAL de 1962, como o serviço Calendario1962
/// (Missalemeum + patch em português) a devolve, já em português.
/// </summary>
/// <param name="MassId">Id da missa no Divinum Officium/Missalemeum (ex.: "sancti:12-02:3:r").</param>
/// <param name="Title">Nome da missa ("Santa Bibiana, Virgem e Mártir"); "Feria" nas férias que usam a missa do domingo.</param>
/// <param name="TemporaTitle">Nome do dia no Temporal, quando a missa é de outro dia ("Terça-feira depois do Domingo in Albis").</param>
/// <param name="Rank">Classe (1 a 4).</param>
public sealed record TraditionalMassResult(
    string MassId,
    string Title,
    string? TemporaTitle,
    int Rank,
    IReadOnlyList<LiturgicalColor> Colors,
    IReadOnlyList<string> Commemorations,
    IReadOnlyList<string> Impeded,
    IReadOnlyList<string> Tags,
    IReadOnlyList<TraditionalProperSection> Sections)
{
    /// <summary>
    /// Outras Missas do mesmo dia, quando há mais de uma (as três de Finados e
    /// as três do Natal); vazio no caso comum.
    /// </summary>
    public IReadOnlyList<TraditionalMassResult> OtherMasses { get; init; } = [];
}

/// <summary>Missa votiva (ou de defuntos) na lista do motor: id para buscar, título e quando se usa.</summary>
public sealed record TraditionalVotiveInfo(string Id, string Title, IReadOnlyList<string> Tags);

/// <summary>Seção do próprio da Missa (Intróito, Coleta, Epístola…), em português e em latim.</summary>
public sealed record TraditionalProperSection(string Id, string Label, string Portuguese, string Latin)
{
    /// <summary>Sem tradução no Divinum Officium: o "português" é o próprio latim.</summary>
    public bool LatinOnly => Portuguese == Latin;
}
