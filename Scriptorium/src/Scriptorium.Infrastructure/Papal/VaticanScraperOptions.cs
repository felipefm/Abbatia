namespace Scriptorium.Infrastructure.Papal;

/// <summary>
/// Conteúdo do Papa vindo do Vatican-Scraper (seção "Papa" da configuração;
/// no compose: Papa__PapaDoDia, Papa__PapaSobreOEvangelho…).
/// </summary>
public sealed class VaticanScraperOptions
{
    public const string SectionName = "Papa";

    /// <summary>API do Vatican-Scraper (outro projeto do homelab, porta 8112).</summary>
    public string BaseUrl { get; set; } = "http://192.168.0.11:8112";

    /// <summary>Homilia, Angelus e audiência publicados no dia. Só lê o banco do Vatican-Scraper.</summary>
    public bool PapaDoDia { get; set; } = true;

    /// <summary>
    /// "O Papa sobre este Evangelho": busca semântica pelo Evangelho do dia.
    /// Desligada por padrão — a busca ainda não está boa o bastante e depende
    /// do LM Studio ligado (para entender a pergunta).
    /// </summary>
    public bool PapaSobreOEvangelho { get; set; }

    /// <summary>Papa cujos textos do dia aparecem (pope_slug do vatican.va).</summary>
    public string PopeSlug { get; set; } = "leo-xiv";

    public int TimeoutSeconds { get; set; } = 20;
}
