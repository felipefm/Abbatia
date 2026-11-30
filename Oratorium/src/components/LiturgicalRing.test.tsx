/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LiturgicalRing } from './LiturgicalRing'

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>
}

function renderRing(date = '2026-11-29') {
  return render(
    <MemoryRouter initialEntries={[`/dia/${date}`]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <LiturgicalRing date={date} liturgicalTitle="1º Domingo do Advento" liturgicalColor="Roxo" />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LiturgicalRing', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => cleanup())

  it('mostra o ano litúrgico, o dia e o título no centro (missal atual por padrão)', () => {
    renderRing()

    expect(screen.getByText('Ano litúrgico 2026–2027')).toBeInTheDocument()
    expect(screen.getByText('29')).toBeInTheDocument()
    expect(screen.getByText('1º Domingo do Advento')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Missal atual' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: /^Tempo Comum: 11 de jan/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Septuagésima/ })).not.toBeInTheDocument()
  })

  it('alterna para a divisão de 1962, esconde o título do missal atual e lembra a escolha', () => {
    renderRing()

    fireEvent.click(screen.getByRole('button', { name: 'Missal de 1962' }))

    expect(screen.getByRole('link', { name: /^Septuagésima: 24 de jan/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Tempo Comum/ })).not.toBeInTheDocument()
    expect(screen.queryByText('1º Domingo do Advento')).not.toBeInTheDocument()
    expect(window.localStorage.getItem('oratorium:anel-missal')).toBe('1962')

    cleanup()
    renderRing()
    expect(screen.getByRole('button', { name: 'Missal de 1962' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('clicar num tempo navega para o primeiro dia dele', () => {
    renderRing()

    fireEvent.click(screen.getByRole('link', { name: /^Quaresma/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/dia/2027-02-10')
  })

  it('setas e seletor de data navegam entre dias (substituem o antigo DateNav)', () => {
    renderRing()

    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/dia/2026-11-30')

    fireEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/dia/2026-11-28')

    fireEvent.change(screen.getByLabelText('Escolher outra data'), { target: { value: '2027-04-04' } })
    expect(screen.getByTestId('location')).toHaveTextContent('/dia/2027-04-04')
  })

  it('"Voltar para hoje" só aparece fora do dia de hoje e leva para /hoje', () => {
    renderRing('2000-01-01')

    fireEvent.click(screen.getByRole('button', { name: 'Voltar para hoje' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/hoje')
  })

  it('é o cabeçalho do dia: título como h1 e um único selo "Cor litúrgica" (o smoke test depende dele)', () => {
    renderRing()
    expect(screen.getByRole('heading', { level: 1, name: '1º Domingo do Advento' })).toBeInTheDocument()
    expect(screen.getAllByText(/Cor litúrgica/)).toHaveLength(1)
    expect(screen.getByText('Cor litúrgica: Roxo')).toBeInTheDocument()
  })

  it('sem dados da API (carregando/erro) mostra o anel, mas sem título nem selo de cor', () => {
    render(
      <MemoryRouter>
        <LiturgicalRing date="2026-11-29" />
      </MemoryRouter>,
    )
    expect(screen.getByText('Ano litúrgico 2026–2027')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByText(/Cor litúrgica/)).not.toBeInTheDocument()
  })
})
