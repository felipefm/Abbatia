namespace Scriptorium.Application.Interfaces;

/// <summary>Uma Hora do Ofício Divino (Breviário de 1962).</summary>
/// <param name="Id">Id na URL: matinas, laudes, prima, terca, sexta, noa, vesperas, completas.</param>
/// <param name="Label">Nome em português ("Laudes", "Terça"…).</param>
/// <param name="Command">Nome da Hora no Divinum Officium ("Laudes", "Tertia"…).</param>
public sealed record OfficeHour(string Id, string Label, string Command)
{
    public static readonly IReadOnlyList<OfficeHour> All =
    [
        new("matinas", "Matinas", "Matutinum"),
        new("laudes", "Laudes", "Laudes"),
        new("prima", "Prima", "Prima"),
        new("terca", "Terça", "Tertia"),
        new("sexta", "Sexta", "Sexta"),
        new("noa", "Noa", "Nona"),
        new("vesperas", "Vésperas", "Vesperae"),
        new("completas", "Completas", "Completorium"),
    ];

    public static OfficeHour? Find(string id) => All.FirstOrDefault(hour => hour.Id == id);
}

/// <summary>
/// Uma linha do Ofício. <paramref name="Kind"/>: "versiculo", "resposta",
/// "antifona", "titulo" (salmo, cântico, hino, referência), "verso" (versículo
/// numerado de salmo/leitura — o número vai em <paramref name="Label"/>),
/// "rubrica" (instrução em vermelho) ou "texto".
/// </summary>
public sealed record OfficeLine(string Kind, string? Label, string Text);

/// <summary>Uma parte da Hora (Início, Salmos, Hino, Leitura 1, Oração…); Note é a observação do motor ("do Saltério do dia").</summary>
public sealed record OfficeSection(string? Heading, string? Note, IReadOnlyList<OfficeLine> Lines);

public sealed record OfficeHourResult(DateOnly Date, OfficeHour Hour, IReadOnlyList<OfficeSection> Sections);

/// <summary>Fonte do Ofício Divino — o motor do Divinum Officium no próprio homelab (DivinumOfficium/README.md).</summary>
public interface IDivineOfficeSource
{
    /// <summary>A Hora do dia em português (latim onde falta tradução), ou null se o serviço não respondeu.</summary>
    Task<OfficeHourResult?> GetHourAsync(DateOnly date, OfficeHour hour, CancellationToken cancellationToken);
}
