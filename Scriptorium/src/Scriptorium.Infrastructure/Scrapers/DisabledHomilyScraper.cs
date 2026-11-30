using Scriptorium.Application.DTOs;
using Scriptorium.Application.Interfaces;

namespace Scriptorium.Infrastructure.Scrapers;

/// <summary>
/// <see cref="IHomilyScraper"/> desligado: nunca busca nada (todo dia fica
/// "sem homilia", que já é o caso mais comum). Usado quando
/// <c>Homilias:BuscarNoVaticano</c> é false — o conteúdo do Papa passa a vir
/// do Vatican-Scraper (/DATA/AppData/Vatican-Scraper), que coleta homilias,
/// Angelus, audiências etc. com mais cobertura. As homilias já gravadas no
/// banco continuam aparecendo.
/// </summary>
public sealed class DisabledHomilyScraper : IHomilyScraper
{
    public Task<HomilyScrapeResult?> GetForDateAsync(DateOnly date, CancellationToken cancellationToken) =>
        Task.FromResult<HomilyScrapeResult?>(null);
}
