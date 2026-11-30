/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SaintsPage } from './SaintsPage'
import { nextOccurrence } from '../lib/santoral'

const SANTORAL = [
  { monthDay: '10-12', name: 'Nossa Senhora da Conceição Aparecida', title: null, kind: 'festa', layer: 'brasil', isMarian: true },
  { monthDay: '10-15', name: 'Santa Teresa', title: 'Virgem', kind: 'festa', layer: 'universal', isMarian: false },
  { monthDay: '11-30', name: 'Santo André', title: 'Apóstolo', kind: 'festa', layer: 'universal', isMarian: false },
  { monthDay: '12-08', name: 'Imaculada Conceição', title: null, kind: 'festa', layer: 'universal', isMarian: true },
  { monthDay: '11-30', name: 'São Fulano', title: 'Mártir', kind: 'comemoração', layer: 'universal', isMarian: false },
]

function renderPage(url = '/santos') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <SaintsPage />
    </MemoryRouter>,
  )
}

describe('SaintsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SANTORAL), { status: 200, headers: { 'Content-Type': 'application/json' } })))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('por data: mostra o mês atual, com festas e comemorações, ligando ao dia no missal de 1962', async () => {
    renderPage()

    const andre = await screen.findByRole('link', { name: /Santo André, Apóstolo/ })
    expect(andre).toHaveAttribute('href', '/dia/2026-11-30?rito=1962')
    expect(screen.getByText('comemoração')).toBeInTheDocument()
    expect(screen.queryByText(/Teresa/)).not.toBeInTheDocument()
  })

  it('índice: ordena pelo nome sem o "São/Santo" e procura sem acentos', async () => {
    renderPage('/santos?ver=indice')

    await screen.findByRole('searchbox', { name: 'Procurar santo' })
    fireEvent.change(screen.getByRole('searchbox', { name: 'Procurar santo' }), { target: { value: 'andre' } })
    const list = screen.getByRole('region', { name: 'Índice dos santos' })
    expect(within(list).getAllByRole('link')).toHaveLength(1)
    expect(within(list).getByRole('link')).toHaveTextContent('30 de novembro')
  })

  it('Nossa Senhora: só as festas marianas, com a camada própria identificada', async () => {
    renderPage('/santos?ver=nossa-senhora')

    const links = await screen.findAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      expect.stringContaining('Aparecida'),
      expect.stringContaining('Imaculada Conceição'),
    ])
    expect(links[0]).toHaveTextContent('Próprio do Brasil')
    expect(links[0]).toHaveAttribute('href', '/dia/2027-10-12?rito=1962')
  })

  it('próxima ocorrência: passa para o ano seguinte e respeita 29 de fevereiro', () => {
    expect(nextOccurrence('11-30', '2026-11-30')).toBe('2026-11-30')
    expect(nextOccurrence('01-01', '2026-11-30')).toBe('2027-01-01')
    expect(nextOccurrence('02-29', '2026-11-30')).toBe('2028-02-29')
  })
})
