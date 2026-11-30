/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PopeSection } from './PopeSection'

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

const HOMILIA = {
  title: 'I Domingo do Advento – Santa Missa',
  category: 'homilies',
  categoryLabel: 'Homilia',
  sourceUrl: 'https://www.vatican.va/homilia',
  sourceLanguage: 'pt',
  awaitingTranslation: false,
  paragraphs: ['Prezados irmãos e irmãs!', 'Segundo parágrafo.', 'Terceiro parágrafo.', 'Quarto parágrafo escondido.', '___________', 'Nota final.'],
}

function stubPapa(body: Record<string, unknown>) {
  vi.stubGlobal('fetch', vi.fn(async () =>
    json({ date: '2026-11-29', papaDoDia: true, papaSobreOEvangelho: false, available: true, documents: [], others: [], related: null, ...body }),
  ))
}

describe('PopeSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra a homilia do dia recolhida, com "Ler tudo" e o link para o vatican.va', async () => {
    stubPapa({ documents: [HOMILIA] })
    render(<PopeSection date="2026-11-29" fallbackHomily={null} />)

    expect(await screen.findByRole('heading', { name: 'I Domingo do Advento – Santa Missa' })).toBeInTheDocument()
    expect(screen.getByText('Homilia do Papa')).toBeInTheDocument()
    expect(screen.queryByText('Quarto parágrafo escondido.')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ler tudo' }))
    expect(screen.getByText('Quarto parágrafo escondido.')).toBeInTheDocument()
    expect(screen.getByRole('separator')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver no vatican.va →' })).toHaveAttribute('href', 'https://www.vatican.va/homilia')
  })

  it('texto sem tradução avisa o idioma original', async () => {
    stubPapa({ documents: [{ ...HOMILIA, awaitingTranslation: true, sourceLanguage: 'it' }] })
    render(<PopeSection date="2026-11-29" fallbackHomily={null} />)

    expect(await screen.findByText(/Ainda sem tradução — texto no original \(italiano\)/)).toBeInTheDocument()
  })

  it('"O Papa sobre este Evangelho" só aparece com a chave ligada no servidor', async () => {
    const related = [{ title: 'Angelus, 22 de janeiro', documentDate: '2026-01-22', popeSlug: 'leo-xiv', snippet: 'Jesus chama os primeiros discípulos…', relevance: 71, sourceUrl: 'https://www.vatican.va/a' }]

    stubPapa({ papaSobreOEvangelho: false, related })
    render(<PopeSection date="2026-11-29" fallbackHomily={null} />)
    await screen.findByText(/Nenhuma homilia, Angelus ou audiência/)
    expect(screen.queryByText('O Papa sobre este Evangelho')).not.toBeInTheDocument()

    cleanup()
    stubPapa({ papaSobreOEvangelho: true, related })
    render(<PopeSection date="2026-11-29" fallbackHomily={null} />)
    expect(await screen.findByText('O Papa sobre este Evangelho')).toBeInTheDocument()
    expect(screen.getByText(/Experimental/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Angelus, 22 de janeiro' })).toBeInTheDocument()
  })

  it('Vatican-Scraper fora do ar: avisa e usa a homilia antiga, se houver', async () => {
    stubPapa({ available: false })
    render(
      <PopeSection
        date="2026-08-15"
        fallbackHomily={{ title: 'Assunção – Santa Missa', displayText: 'Texto antigo.', isAwaitingTranslation: false, sourceUrl: 'https://www.vatican.va/b' }}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Assunção – Santa Missa' })).toBeInTheDocument()
    expect(screen.getByText('Os textos do Papa estão indisponíveis no momento.')).toBeInTheDocument()
  })
})
