/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import type { DevotionalResponse } from '../api/types'
import { CurrentMass } from './CurrentMass'

const ANDRE: DevotionalResponse = {
  date: '2026-11-30',
  liturgicalTitle: 'Santo André, Apóstolo - Festa | Segunda-feira',
  liturgicalColor: 'Vermelho',
  saint: { name: 'Santo André', biography: 'Irmão de Pedro.', imageUrl: null },
  readings: [
    { type: 'PrimeiraLeitura', reference: 'Rm 10,9-18', text: 'Se confessares...' },
    { type: 'SalmoResponsorial', reference: 'Sl 18', text: 'Seu som ressoa...' },
    { type: 'Evangelho', reference: 'Mt 4,18-22', text: 'Naquele tempo...' },
  ],
  homily: { title: 'Homilia na festa', displayText: 'Queridos irmãos...', isAwaitingTranslation: false, sourceUrl: 'https://www.vatican.va/x' },
  otherSaints: [],
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

describe('CurrentMass', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      json({
        date: '2026-11-30', papaDoDia: true, papaSobreOEvangelho: false, available: true, related: null,
        documents: [], others: [{ title: 'Aos participantes na plenária', category: 'outros', sourceUrl: 'https://www.vatican.va/x', awaitingTranslation: true }],
      }),
    ))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra o quadro do dia no mesmo desenho do missal de 1962', () => {
    render(<CurrentMass devotional={ANDRE} />)

    expect(screen.getByText('Missal atual')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Santo André, Apóstolo' })).toBeInTheDocument()
    const seals = screen.getByRole('list', { name: 'Selos da celebração' })
    expect(seals).toHaveTextContent('Vermelho')
    expect(seals).toHaveTextContent('Festa')

    const parts = screen.getByRole('navigation', { name: 'Partes da Missa' })
    expect(within(parts).getAllByRole('link').map((link) => link.textContent)).toEqual([
      '1ª Leitura',
      'Salmo Responsorial',
      'Evangelho',
      'O Papa',
      'Santo do dia',
    ])
  })

  it('cada leitura num card com a referência ao lado do título', async () => {
    render(<CurrentMass devotional={ANDRE} />)

    const gospel = screen.getByRole('heading', { name: 'Evangelho' }).closest('section')!
    expect(gospel).toHaveAttribute('id', 'leitura-Evangelho')
    expect(within(gospel).getByText('Mt 4,18-22')).toBeInTheDocument()
    // Sem textos do Vatican-Scraper no dia, aparece a homilia antiga do banco.
    expect(await screen.findByRole('heading', { name: 'Homilia na festa' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Aos participantes na plenária' })).toBeInTheDocument()
  })

  it('dia sem título real usa o nome do tempo e não inventa grau', () => {
    render(<CurrentMass devotional={{ ...ANDRE, liturgicalTitle: 'Feria do dia 04/12/2026', saint: null, homily: null }} seasonName="Advento" />)

    expect(screen.getByRole('heading', { name: 'Advento' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Selos da celebração' })).not.toHaveTextContent('Festa')
  })
})
