namespace Scriptorium.Application.Interfaces;

/// <summary>
/// Martirológio Romano (1962) de um dia, em português: o título (a data no
/// calendário romano, a idade da lua e o ano), os elogios (cada santo/festa
/// anunciado, o primeiro é o principal) e o versículo final.
/// </summary>
/// <param name="Date">O dia cujos santos são anunciados (o texto é lido na Prima da véspera).</param>
public sealed record MartyrologyResult(DateOnly Date, string Heading, IReadOnlyList<string> Entries, IReadOnlyList<string> Closing);

/// <summary>Fonte do Martirológio — hoje o motor do Divinum Officium no próprio homelab (DivinumOfficium/README.md).</summary>
public interface IMartyrologySource
{
    /// <summary>Martirológio dos santos de <paramref name="date"/>, ou null se o serviço não respondeu.</summary>
    Task<MartyrologyResult?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken);
}
