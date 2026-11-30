/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MonthPage } from './MonthPage'

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname}</p>
}

function renderMonth(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/mes" element={<MonthPage />} />
        <Route path="/mes/:yearMonth" element={<><MonthPage /><LocationProbe /></>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('MonthPage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/api/tradicional/calendario/2027/10')) {
        const days = Array.from({ length: 31 }, (_, index) => {
          const date = `2027-10-${String(index + 1).padStart(2, '0')}`
          const celebration =
            date === '2027-10-12'
              ? { name: 'Nossa Senhora da Conceição Aparecida', rank: 1, rankLabel: '1.ª classe', colors: ['Branco'], layer: 'brasil' }
              : { name: `Féria de 1962 ${index + 1}`, rank: 4, rankLabel: '4.ª classe', colors: ['Verde'], layer: 'universal' }
          return { date, celebration, universal: celebration }
        })
        return json({ year: 2027, month: 10, days })
      }
      if (url.includes('/api/devotional/calendar/2027/10')) {
        return json({
          year: 2027,
          month: 10,
          days: [
            { date: '2027-10-12', liturgicalTitle: 'Nossa Senhora da Conceição Aparecida - Solenidade | Terça-feira', liturgicalColor: 'Branco' },
            { date: '2027-10-13', liturgicalTitle: 'Feria do dia 13/10/2027', liturgicalColor: 'Verde' },
          ],
        })
      }
      return new Response('{}', { status: 404 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('lista todos os dias do mês com os dois missais', async () => {
    renderMonth('/mes/2027-10')

    expect(screen.getByRole('heading', { name: /outubro de 2027/i })).toBeInTheDocument()
    const days = screen.getByRole('list', { name: /Dias de outubro de 2027/i })
    expect(within(days).getAllByRole('listitem')).toHaveLength(31)

    const aparecida = (await screen.findByText('1.ª classe · Brasil')).closest('a')!
    expect(aparecida).toHaveAttribute('href', '/dia/2027-10-12')
    expect(within(aparecida).getByText('Solenidade')).toBeInTheDocument()
    expect(within(aparecida).getAllByText('Nossa Senhora da Conceição Aparecida')).toHaveLength(2)

    // Dia sem dado real no missal atual: prévia com o tempo calculado.
    const dia13 = screen.getByText('Féria de 1962 13').closest('a')!
    expect(within(dia13).getByText('prévia')).toBeInTheDocument()
  })

  it('o missal escolhido vem primeiro', async () => {
    renderMonth('/mes/2027-10?rito=1962')

    const row = (await screen.findByText('1.ª classe · Brasil')).closest('a')!
    const cells = within(row).getAllByText(/^Missal/)
    expect(cells[0]).toHaveTextContent('Missal de 1962')
  })

  it('oferece assinar e baixar o calendário nos dois missais', () => {
    renderMonth('/mes/2027-10')

    const links = screen.getAllByRole('link', { name: 'Assinar' })
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      expect.stringMatching(/^webcal:\/\/.+\/api\/calendario\/atual\.ics$/),
      expect.stringMatching(/^webcal:\/\/.+\/api\/calendario\/1962\.ics$/),
    ])
    expect(screen.getAllByRole('link', { name: 'Baixar .ics' })[1]).toHaveAttribute('href', expect.stringMatching(/^http.+\/api\/calendario\/1962\.ics$/))
  })

  it('navega para o mês seguinte', () => {
    renderMonth('/mes/2027-12')

    fireEvent.click(screen.getByRole('link', { name: 'Próximo mês' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/mes/2028-01')
  })
})
