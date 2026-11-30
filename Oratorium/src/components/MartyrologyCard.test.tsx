/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MartyrologyCard } from './MartyrologyCard'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('MartyrologyCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra o título do dia, os elogios (o principal primeiro) e o versículo final', async () => {
    const fetchMock = vi.fn(async () =>
      json({
        date: '2026-11-30',
        heading: 'Na véspera das Calendas de Dezembro. Lua vigésima. Ano do Senhor de 2026',
        entries: ['Em Patras, na Acaia, o natalício de Santo André Apóstolo…', 'Em Roma, a paixão dos santos Cástulo e Euprépite.'],
        closing: ['V. E noutros lugares, muitos outros santos Mártires e Confessores, e santas Virgens.', 'R. Graças a Deus.'],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    render(<MartyrologyCard date="2026-11-30" />)

    expect(await screen.findByRole('heading', { name: /Calendas de Dezembro/ })).toBeInTheDocument()
    expect(screen.getByText(/Santo André Apóstolo/)).toHaveClass('text-neutral-900')
    expect(screen.getByText('R. Graças a Deus.')).toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/tradicional\/martirologio\/2026-11-30$/)
  })

  it('se o serviço falhar, não mostra nada', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ erro: 'indisponível' }, 503)))
    const { container } = render(<MartyrologyCard date="2026-11-30" />)

    await vi.waitFor(() => expect(container).toBeEmptyDOMElement())
  })
})
