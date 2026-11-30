namespace Scriptorium.Application.Interfaces;

/// <summary>Texto do Papa publicado num dia (homilia, Angelus, audiência, discurso…).</summary>
/// <param name="Category">Categoria do vatican.va: homilies, angelus, audiences, outros…</param>
/// <param name="AwaitingTranslation">O original não é em português e ainda não foi traduzido: o texto vem no idioma original.</param>
/// <param name="Paragraphs">Texto já recomposto em parágrafos (ver PapalText).</param>
public sealed record PapalDocument(
    string Title,
    string Category,
    string SourceUrl,
    string? SourceLanguage,
    bool AwaitingTranslation,
    IReadOnlyList<string> Paragraphs);

/// <summary>Trecho do magistério encontrado pela busca semântica.</summary>
/// <param name="Relevance">0 a 100.</param>
public sealed record PapalSearchHit(string Title, string? DocumentDate, string PopeSlug, string Category, string Snippet, double Relevance, string SourceUrl);

/// <summary>
/// Conteúdo do Papa vindo do Vatican-Scraper (projeto à parte no homelab,
/// /DATA/AppData/Vatican-Scraper): os textos de um dia e a busca semântica.
/// Null quando o serviço não respondeu — quem chama mostra o que tiver.
/// </summary>
public interface IPapalDocumentsSource
{
    Task<IReadOnlyList<PapalDocument>?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken);

    Task<IReadOnlyList<PapalSearchHit>?> SearchAsync(string query, int top, CancellationToken cancellationToken);
}
