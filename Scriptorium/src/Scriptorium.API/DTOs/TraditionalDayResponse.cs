namespace Scriptorium.API.DTOs;

/// <summary>
/// Dia no calendário de 1962 (GET /api/tradicional/{data}): a celebração que
/// vale, a do universal, as festas próprias das camadas (Brasil, FSSPX) — sempre
/// identificadas pela camada — e os textos da Missa em português com o latim ao lado.
/// </summary>
public sealed record TraditionalDayResponse(
    string Date,
    TraditionalCelebrationResponse Celebration,
    TraditionalCelebrationResponse Universal,
    IReadOnlyList<TraditionalLayerFeastResponse> LayerFeasts,
    IReadOnlyList<string> Commemorations,
    IReadOnlyList<string> Impeded,
    string? Station,
    IReadOnlyList<TraditionalSectionResponse> Sections,
    string? TextsNote);

/// <param name="Layer">"universal", "brasil" ou "fsspx".</param>
public sealed record TraditionalCelebrationResponse(
    string Name,
    int Rank,
    string RankLabel,
    IReadOnlyList<string> Colors,
    string Layer);

public sealed record TraditionalLayerFeastResponse(
    string Layer,
    string Name,
    int Rank,
    string RankLabel,
    string Color,
    bool Prevails,
    string? TransferredFrom);

public sealed record TraditionalSectionResponse(
    string Id,
    string Label,
    string Portuguese,
    string Latin,
    bool LatinOnly);

/// <summary>
/// Mês no calendário de 1962 (GET /api/tradicional/calendario/{ano}/{mes}): só
/// a celebração de cada dia, sem os textos da Missa.
/// </summary>
public sealed record TraditionalMonthResponse(
    int Year,
    int Month,
    IReadOnlyList<TraditionalMonthDayResponse> Days);

/// <param name="Celebration">A celebração que vale no dia (pode ser de uma camada própria).</param>
/// <param name="Universal">A celebração no calendário universal.</param>
public sealed record TraditionalMonthDayResponse(
    string Date,
    TraditionalCelebrationResponse Celebration,
    TraditionalCelebrationResponse Universal);
