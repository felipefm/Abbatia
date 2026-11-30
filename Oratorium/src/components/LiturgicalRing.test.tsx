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

/** jsdom não faz layout: simula o SVG do anel ocupando 440×440 a partir de (0,0),
 * o mesmo tamanho do viewBox, para os cliques caírem nas coordenadas do desenho. */
function mockRingBox(container: HTMLElement) {
  const svg = container.querySelector('svg')!
  svg.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 440, height: 440, right: 440, bottom: 440, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  return svg
}

const location = () => screen.getByTestId('location')

describe('LiturgicalRing', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => cleanup())

  it('mostra o ano litúrgico, o dia e o título no centro (missal atual por padrão)', () => {
    renderRing()

    expect(screen.getByText('Ano litúrgico 2026–2027')).toBeInTheDocument()
    expect(screen.getByText('29')).toBeInTheDocument()
    expect(screen.getByText('1º Domingo do Advento')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Missal atual' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^Tempo Comum: 11 de jan/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Septuagésima/ })).not.toBeInTheDocument()
  })

  it('alterna para a divisão de 1962, esconde o título do missal atual e lembra a escolha', () => {
    renderRing()

    fireEvent.click(screen.getByRole('button', { name: 'Missal de 1962' }))

    expect(screen.getByRole('button', { name: /^Septuagésima: 24 de jan/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Tempo Comum/ })).not.toBeInTheDocument()
    expect(screen.queryByText('1º Domingo do Advento')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Selos do dia' })).not.toBeInTheDocument()
    expect(window.localStorage.getItem('oratorium:anel-missal')).toBe('1962')

    cleanup()
    renderRing()
    expect(screen.getByRole('button', { name: 'Missal de 1962' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('a lista de tempos leva ao primeiro dia de cada tempo', () => {
    renderRing()

    fireEvent.click(screen.getByRole('button', { name: /^Quaresma/ }))
    expect(location()).toHaveTextContent('/dia/2027-02-10')
  })

  it('clicar num ponto do anel vai para o dia exato sob o cursor', () => {
    const { container } = renderRing()
    const svg = mockRingBox(container)

    // Ponto mais baixo do anel = metade do ano: 182 dias depois de 29/11/2026.
    fireEvent.click(svg, { clientX: 220, clientY: 220 + 156 })
    expect(location()).toHaveTextContent('/dia/2027-05-30')
  })

  it('clicar fora da faixa do anel (no centro) não navega', () => {
    const { container } = renderRing()
    const svg = mockRingBox(container)

    fireEvent.click(svg, { clientX: 220, clientY: 220 })
    expect(location()).toHaveTextContent('/dia/2026-11-29')
  })

  it('passar o mouse no anel mostra o dia sob o cursor', () => {
    const { container } = renderRing()
    const svg = mockRingBox(container)

    fireEvent.mouseMove(svg, { clientX: 220, clientY: 220 + 156 })
    expect(screen.getByText(/30 de mai/)).toBeInTheDocument()

    fireEvent.mouseLeave(svg)
    expect(screen.queryByText(/30 de mai/)).not.toBeInTheDocument()
  })

  it('o anel é um slider: setas andam dia a dia, PageDown por semana, Home/End vão ao começo/fim do ano', () => {
    renderRing()
    const slider = screen.getByRole('slider', { name: 'Dia no ano litúrgico' })

    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('29 de novembro de 2026'))

    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(location()).toHaveTextContent('/dia/2026-11-30')

    fireEvent.keyDown(slider, { key: 'PageDown' })
    expect(location()).toHaveTextContent('/dia/2026-12-06')

    fireEvent.keyDown(slider, { key: 'End' })
    expect(location()).toHaveTextContent('/dia/2027-11-27')
  })

  it('setas e seletor de data navegam entre dias (substituem o antigo DateNav)', () => {
    renderRing()

    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }))
    expect(location()).toHaveTextContent('/dia/2026-11-30')

    fireEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))
    expect(location()).toHaveTextContent('/dia/2026-11-28')

    fireEvent.change(screen.getByLabelText('Escolher outra data'), { target: { value: '2027-04-04' } })
    expect(location()).toHaveTextContent('/dia/2027-04-04')
  })

  it('fora de hoje, mostra em destaque a distância até hoje (ex.: "há 26 anos")', () => {
    renderRing('2000-01-01')
    expect(screen.getByText(/^há \d+ anos$/)).toBeInTheDocument()
  })

  it('o campo de data ignora anos parciais enquanto se digita (ex.: 0202)', () => {
    renderRing()
    fireEvent.change(screen.getByLabelText('Escolher outra data'), { target: { value: '0202-11-30' } })
    expect(location()).toHaveTextContent('/dia/2026-11-29')
  })

  it('"Voltar para hoje" só aparece fora do dia de hoje e leva para /hoje', () => {
    renderRing('2000-01-01')

    fireEvent.click(screen.getByRole('button', { name: 'Voltar para hoje' }))
    expect(location()).toHaveTextContent('/hoje')
  })

  it('é o cabeçalho do dia: título como h1 e um único selo "Cor litúrgica" (o smoke test depende dele)', () => {
    renderRing()
    expect(screen.getByRole('heading', { level: 1, name: '1º Domingo do Advento' })).toBeInTheDocument()
    expect(screen.getAllByText(/Cor litúrgica/)).toHaveLength(1)
    const seals = screen.getByRole('list', { name: 'Selos do dia' })
    expect(seals).toHaveTextContent('Cor litúrgica: Roxo')
    expect(seals).toHaveTextContent('Domingo') // 29/11/2026 é domingo e o título não traz grau
  })

  it('limpa o título vindo da API (grau e dia da semana) e mostra o grau como selo', () => {
    render(
      <MemoryRouter>
        <LiturgicalRing date="2026-11-30" liturgicalTitle="Santo André, Apóstolo - Festa | Segunda-feira" liturgicalColor="Vermelho" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Santo André, Apóstolo' })).toBeInTheDocument()
    const seals = screen.getByRole('list', { name: 'Selos do dia' })
    expect(seals).toHaveTextContent('Cor litúrgica: Vermelho')
    expect(seals).toHaveTextContent('Festa')
    expect(seals).not.toHaveTextContent('Domingo')
  })

  it('título placeholder "Feria do dia" não aparece como se fosse o nome do dia', () => {
    render(
      <MemoryRouter>
        <LiturgicalRing date="2026-12-09" liturgicalTitle="Feria do dia 09/12/2026" liturgicalColor="Roxo" />
      </MemoryRouter>,
    )
    expect(screen.queryByText(/Feria do dia/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Advento' })).toBeInTheDocument()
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

describe('LiturgicalRing — missal de 1962', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => cleanup())

  function renderAt(url: string, traditional?: Parameters<typeof LiturgicalRing>[0]['traditional']) {
    return render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route
            path="*"
            element={<LiturgicalRing date="2027-10-12" liturgicalTitle="Terça-feira da 28ª Semana do Tempo Comum" liturgicalColor="Verde" traditional={traditional} />}
          />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('?rito=1962 na URL abre no missal de 1962 e passa a ser a escolha lembrada', () => {
    renderAt('/dia/2027-10-12?rito=1962')

    expect(screen.getByRole('button', { name: 'Missal de 1962' })).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem('oratorium:anel-missal')).toBe('1962')
  })

  it('mostra a celebração, a classe, a cor e a camada própria de 1962 no centro e nos selos', () => {
    renderAt('/dia/2027-10-12?rito=1962', {
      name: 'Nossa Senhora da Conceição Aparecida',
      rank: 1,
      rankLabel: '1.ª classe',
      colors: ['Branco'],
      layer: 'brasil',
    })

    expect(screen.getByRole('heading', { name: 'Nossa Senhora da Conceição Aparecida' })).toBeInTheDocument()
    expect(screen.queryByText(/Tempo Comum/)).not.toBeInTheDocument()
    const seals = screen.getByRole('list', { name: 'Selos do dia' })
    expect(seals).toHaveTextContent('Branco')
    expect(seals).toHaveTextContent('1.ª classe')
    expect(seals).toHaveTextContent('Próprio do Brasil')
  })

  it('no missal atual, ignora a celebração de 1962', () => {
    renderAt('/dia/2027-10-12', { name: 'Feria', rank: 4, rankLabel: '4.ª classe', colors: ['Verde'], layer: 'universal' })

    expect(screen.queryByText('4.ª classe')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Terça-feira da 28ª Semana do Tempo Comum' })).toBeInTheDocument()
  })
})
