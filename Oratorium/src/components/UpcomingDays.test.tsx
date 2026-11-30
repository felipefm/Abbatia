/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { UpcomingDays } from './UpcomingDays'

/** Calendário falso por mês (o componente busca /api/devotional/calendar/{ano}/{mês}). */
const MONTHS: Record<string, Array<[string, string, string]>> = {
  '2026/11': [['2026-11-30', 'Santo André, Apóstolo - Festa | Segunda-feira', 'Vermelho']],
  '2026/12': [
    ['2026-12-01', '1ª Semana do Advento | Terça-feira', 'Roxo'],
    ['2026-12-02', '1ª Semana do Advento | Quarta-feira', 'Roxo'],
    ['2026-12-03', 'São Francisco Xavier, presbítero - Memória | Quinta-feira', 'Branco'],
    ['2026-12-04', 'Feria do dia 04/12/2026', 'Verde'],
    ['2026-12-05', '1ª Semana do Advento | Sábado', 'Roxo'],
    ['2026-12-06', '2º Domingo do Advento', 'Roxo'],
  ],
}

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>
}

function renderStrip(date = '2026-11-29') {
  return render(
    <MemoryRouter initialEntries={[`/dia/${date}`]}>
      <Routes>
        <Route path="*" element={<><UpcomingDays date={date} /><LocationProbe /></>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('UpcomingDays', () => {
  let requested: string[]

  beforeEach(() => {
    requested = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const key = url.match(/calendar\/(\d+\/\d+)$/)?.[1] ?? ''
      requested.push(key)
      const days = (MONTHS[key] ?? []).map(
        ([date, liturgicalTitle, liturgicalColor]) => ({ date, liturgicalTitle, liturgicalColor }),
      )
      return new Response(JSON.stringify({ days }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra os 7 dias seguintes, buscando os dois meses na virada', async () => {
    renderStrip()

    const cards = await screen.findAllByRole('button', { name: /^\d+/ })
    expect(cards).toHaveLength(7)
    expect(requested.sort()).toEqual(['2026/11', '2026/12'])

    expect(within(cards[0]).getByText('Santo André, Apóstolo')).toBeInTheDocument()
    expect(within(cards[0]).getByText('Festa')).toBeInTheDocument()
    expect(within(cards[3]).getByText('Memória')).toBeInTheDocument()
    expect(within(cards[6]).getByText('2º Domingo do Advento')).toBeInTheDocument()
    expect(within(cards[6]).getByText('Domingo')).toBeInTheDocument()
  })

  it('dia sem dado real ("Feria do dia") vira prévia com o tempo litúrgico e a cor do tempo', async () => {
    renderStrip()

    const cards = await screen.findAllByRole('button', { name: /^\d+/ })
    const placeholder = cards[4] // 04/12/2026
    expect(within(placeholder).queryByText(/Feria do dia/)).not.toBeInTheDocument()
    expect(within(placeholder).getByText('Advento')).toBeInTheDocument()
    expect(within(placeholder).getByText('prévia')).toBeInTheDocument()
    // Verde no Advento seria errado: usa o roxo do tempo (#5b2a6e).
    expect(placeholder.querySelector('span[style]')).toHaveStyle({ backgroundColor: '#5b2a6e' })
  })

  it('clicar num card abre aquele dia', async () => {
    renderStrip()

    const cards = await screen.findAllByRole('button', { name: /^\d+/ })
    fireEvent.click(cards[2])
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dia/2026-12-02'))
  })

  it('se a API falhar, mostra aviso com "Tentar novamente"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })))
    renderStrip()

    expect(await screen.findByText(/Não foi possível carregar os próximos dias/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument()
  })
})

describe('UpcomingDays — missal de 1962', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('usa o calendário de 1962: celebração, classe e camada própria', async () => {
    const requested: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      requested.push(url.replace(/^.*\/api/, '/api'))
      const days = Array.from({ length: 31 }, (_, index) => {
        const date = `2027-10-${String(index + 1).padStart(2, '0')}`
        const celebration =
          date === '2027-10-12'
            ? { name: 'Nossa Senhora da Conceição Aparecida', rank: 1, rankLabel: '1.ª classe', colors: ['Branco'], layer: 'brasil' }
            : { name: `Féria ${index + 1}`, rank: 4, rankLabel: '4.ª classe', colors: ['Verde'], layer: 'universal' }
        return { date, celebration, universal: celebration }
      })
      return new Response(JSON.stringify({ year: 2027, month: 10, days }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }))

    render(
      <MemoryRouter>
        <UpcomingDays date="2027-10-10" missal="1962" />
      </MemoryRouter>,
    )

    const cards = await screen.findAllByRole('button', { name: /^\d+/ })
    expect(cards).toHaveLength(7)
    expect(requested).toEqual(['/api/tradicional/calendario/2027/10'])
    expect(within(cards[1]).getByText('Nossa Senhora da Conceição Aparecida')).toBeInTheDocument()
    expect(within(cards[1]).getByText('1.ª classe · Brasil')).toBeInTheDocument()
    expect(within(cards[0]).getByText('4.ª classe')).toBeInTheDocument()
  })
})
