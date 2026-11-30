/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { OfficePage } from './OfficePage'
import { hourForTime } from '../lib/officeHours'

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

const LAUDES = {
  date: '2026-12-01',
  hour: 'laudes',
  hourLabel: 'Laudes',
  sections: [
    {
      heading: 'Início',
      note: null,
      lines: [
        { kind: 'versiculo', label: '℣.', text: 'Deus, ✠ vinde em meu auxílio.' },
        { kind: 'resposta', label: '℟.', text: 'Senhor, apressai-Vos em socorrer-me.' },
      ],
    },
    {
      heading: 'Salmos',
      note: 'Laudes:2 Salmos e antífonas do Saltério do dia correspondente',
      lines: [
        { kind: 'antifona', label: 'Ant.', text: 'Segundo a multidão de vossas bondades, * apagai a minha iniquidade.' },
        { kind: 'titulo', label: null, text: 'Salmo 50' },
        { kind: 'verso', label: '50:3', text: 'Tende piedade de mim, ó Deus, * segundo a vossa grande misericórdia.' },
        { kind: 'rubrica', label: null, text: 'Preces Feriais (omitido)' },
      ],
    },
  ],
}

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/oficio" element={<><OfficePage /><LocationProbe /></>} />
        <Route path="/oficio/:date" element={<><OfficePage /><LocationProbe /></>} />
        <Route path="/oficio/:date/:hour" element={<><OfficePage /><LocationProbe /></>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OfficePage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/api/tradicional/oficio/2026-12-01/laudes')) return json(LAUDES)
      if (url.includes('/api/tradicional/2026-12-01')) {
        return json({ date: '2026-12-01', celebration: { name: 'Terça-feira depois do 1.º Domingo do Advento', rank: 3, rankLabel: '3.ª classe', colors: ['Roxo'], layer: 'universal' } })
      }
      return new Response('{}', { status: 404 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra a Hora em partes, com versículo, resposta, antífona, salmo e versos numerados', async () => {
    renderAt('/oficio/2026-12-01/laudes')

    expect(await screen.findByRole('heading', { name: 'Salmos' })).toBeInTheDocument()
    expect(screen.getByText('Deus, ✠ vinde em meu auxílio.')).toBeInTheDocument()
    expect(screen.getByText('℣.')).toBeInTheDocument()
    expect(screen.getByText('Salmo 50')).toBeInTheDocument()
    expect(screen.getByText('50:3')).toBeInTheDocument()
    expect(screen.getByText(/do Saltério do dia/)).toBeInTheDocument()
    expect(screen.getByText('Preces Feriais (omitido)')).toHaveClass('italic')
    expect(await screen.findByRole('link', { name: 'Terça-feira depois do 1.º Domingo do Advento' })).toHaveAttribute('href', '/dia/2026-12-01?rito=1962')
  })

  it('tem uma aba por Hora, marcando a atual, e anda dia a dia', async () => {
    renderAt('/oficio/2026-12-01/laudes')

    const hours = screen.getByRole('navigation', { name: 'Horas' })
    expect(within(hours).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Matinas', 'Laudes', 'Prima', 'Terça', 'Sexta', 'Noa', 'Vésperas', 'Completas',
    ])
    expect(within(hours).getByRole('link', { name: 'Laudes' })).toHaveAttribute('aria-current', 'page')
    expect(within(hours).getByRole('link', { name: 'Vésperas' })).toHaveAttribute('href', '/oficio/2026-12-01/vesperas')
    expect(screen.getByRole('link', { name: 'Próximo dia' })).toHaveAttribute('href', '/oficio/2026-12-02/laudes')
    await screen.findByRole('heading', { name: 'Salmos' })
  })

  it('sem data/Hora, vai para hoje e a Hora do momento', () => {
    renderAt('/oficio')

    expect(screen.getByTestId('location').textContent).toMatch(/^\/oficio\/\d{4}-\d{2}-\d{2}\/(matinas|laudes|prima|terca|sexta|noa|vesperas|completas)$/)
  })

  it('a Hora do momento segue o relógio', () => {
    expect(hourForTime(3)).toBe('matinas')
    expect(hourForTime(7)).toBe('laudes')
    expect(hourForTime(10)).toBe('terca')
    expect(hourForTime(13)).toBe('sexta')
    expect(hourForTime(18)).toBe('vesperas')
    expect(hourForTime(22)).toBe('completas')
  })
})
