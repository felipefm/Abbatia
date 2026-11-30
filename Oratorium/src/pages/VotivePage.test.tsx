/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { VotivePage } from './VotivePage'

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

const section = (id: string, label: string, pt: string, la: string) => ({ id, label, portuguese: pt, latin: la, latinOnly: false })

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/missal/votivas" element={<VotivePage />} />
        <Route path="/missal/votivas/:id" element={<VotivePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('VotivePage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/tradicional/votivas')) {
        return json([
          { id: 'cordis-jesu', title: 'Sagrado Coração de Jesus', tags: ['Votiva', 'Sexta-feira'] },
          { id: 'defuntos', title: 'Missa de Defuntos (Requiem)', tags: ['Comemoração de Todos os Fiéis Defuntos — as três Missas'] },
        ])
      }
      if (url.endsWith('/api/tradicional/votivas/defuntos')) {
        return json({
          id: 'defuntos',
          title: 'Missa de Defuntos (Requiem)',
          tags: [],
          masses: [
            { title: 'Comemoração de Todos os Fiéis Defuntos', colors: ['Preto'], sections: [section('Introitus', 'Intróito', 'Dai-lhes, Senhor, o descanso eterno', 'Réquiem ætérnam')] },
            { title: '… — Segunda Missa', colors: ['Preto'], sections: [section('Introitus', 'Intróito', 'Texto da segunda', 'Textus secundæ')] },
            { title: '… — Terceira Missa', colors: ['Preto'], sections: [section('Introitus', 'Intróito', 'Texto da terceira', 'Textus tertiæ')] },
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

  it('lista as votivas e a de defuntos, com quando se usa cada uma', async () => {
    renderAt('/missal/votivas')

    const link = await screen.findByRole('link', { name: /Sagrado Coração de Jesus/ })
    expect(link).toHaveAttribute('href', '/missal/votivas/cordis-jesu')
    expect(screen.getByText('Votiva · Sexta-feira')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Missa de Defuntos/ })).toHaveAttribute('href', '/missal/votivas/defuntos')
  })

  it('Missa de defuntos: as três Missas com seletor, cor preta e o latim ao lado', async () => {
    renderAt('/missal/votivas/defuntos')

    expect(await screen.findByRole('heading', { name: 'Missa de Defuntos (Requiem)' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Selos da celebração' })).toHaveTextContent('Preto')
    expect(screen.getByText('Dai-lhes, Senhor, o descanso eterno')).toBeInTheDocument()
    expect(screen.getByText('Réquiem ætérnam')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Terceira Missa' }))
    expect(screen.getByText('Texto da terceira')).toBeInTheDocument()
    expect(screen.queryByText('Dai-lhes, Senhor, o descanso eterno')).not.toBeInTheDocument()
  })
})
