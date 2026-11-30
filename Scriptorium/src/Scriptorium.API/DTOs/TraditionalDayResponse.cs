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
    string? TextsNote,
    IReadOnlyList<TraditionalMassTextsResponse> OtherMasses);

/// <summary>Uma Missa (título, cores, partes) — as outras Missas do dia e as votivas.</summary>
public sealed record TraditionalMassTextsResponse(
    string Title,
    IReadOnlyList<string> Colors,
    IReadOnlyList<TraditionalSectionResponse> Sections);

/// <summary>
/// Martirológio Romano de um dia (GET /api/tradicional/martirologio/{data}):
/// título (data romana, lua, ano), elogios (o primeiro é o principal) e o
/// versículo final. Lido na Prima da véspera.
/// </summary>
public sealed record MartyrologyResponse(string Date, string Heading, IReadOnlyList<string> Entries, IReadOnlyList<string> Closing);

/// <summary>
/// Uma Hora do Ofício Divino (GET /api/tradicional/oficio/{data}/{hora}), em
/// português — latim onde falta tradução. Kind de cada linha: versiculo,
/// resposta, antifona, titulo, verso (Label = número), rubrica, texto.
/// </summary>
public sealed record OfficeHourResponse(string Date, string Hour, string HourLabel, IReadOnlyList<OfficeSectionResponse> Sections);

public sealed record OfficeSectionResponse(string? Heading, string? Note, IReadOnlyList<OfficeLineResponse> Lines);

public sealed record OfficeLineResponse(string Kind, string? Label, string Text);

/// <summary>Hora na lista (GET /api/tradicional/oficio/horas).</summary>
public sealed record OfficeHourInfoResponse(string Id, string Label);

/// <summary>Festa fixa do santoral de 1962 (GET /api/tradicional/santoral).</summary>
/// <param name="MonthDay">"MM-DD".</param>
/// <param name="Kind">"festa" ou "comemoração".</param>
/// <param name="Layer">"universal", "brasil" ou "fsspx".</param>
public sealed record SantoralEntryResponse(string MonthDay, string Name, string? Title, string Kind, string Layer, bool IsMarian);

/// <summary>Missa votiva ou de defuntos na lista (GET /api/tradicional/votivas).</summary>
public sealed record TraditionalVotiveListItemResponse(string Id, string Title, IReadOnlyList<string> Tags);

/// <summary>Missa votiva ou de defuntos (GET /api/tradicional/votivas/{id}); a de defuntos traz as três Missas.</summary>
public sealed record TraditionalVotiveResponse(
    string Id,
    string Title,
    IReadOnlyList<string> Tags,
    IReadOnlyList<TraditionalMassTextsResponse> Masses);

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
