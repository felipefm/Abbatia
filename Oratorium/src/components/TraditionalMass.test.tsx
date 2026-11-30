/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { DevotionalResponse, TraditionalDayResponse } from '../api/types'
import { TraditionalMass } from './TraditionalMass'
import { sectionReference } from '../lib/massText'
import { TwoMissalsCard } from './sidebar/TwoMissalsCard'

const ANDRE: TraditionalDayResponse = {
  date: '2026-11-30',
  celebration: { name: 'Santo André, Apóstolo', rank: 2, rankLabel: '2.ª classe', colors: ['Vermelho'], layer: 'universal' },
  universal: { name: 'Santo André, Apóstolo', rank: 2, rankLabel: '2.ª classe', colors: ['Vermelho'], layer: 'universal' },
  layerFeasts: [],
  commemorations: [],
  impeded: [],
  station: null,
  sections: [
    {
      id: 'Introitus',
      label: 'Intróito',
      portuguese: '*Sl 138:17*\nVejo, ó Deus, que honrastes largamente os vossos amigos.',
      latin: '*Ps 138:17*\nMihi autem nimis honoráti sunt amíci tui, Deus.',
      latinOnly: false,
    },
    {
      id: 'Evangelium',
      label: 'Evangelho',
      portuguese: 'Continuação do santo Evangelho segundo S. Mateus.\n*Mt 4:18-22*\nNaquele tempo, caminhando Jesus junto ao mar da Galileia…',
      latin: 'Sequéntia sancti Evangélii secúndum Matthǽum.\n*Matt 4:18-22*\nIn illo témpore…',
      latinOnly: false,
    },
    { id: 'Benedictio', label: 'Bênção das velas', portuguese: 'Dómine sancte…', latin: 'Dómine sancte…', latinOnly: true },
  ],
  textsNote: null,
}

const APARECIDA: TraditionalDayResponse = {
  ...ANDRE,
  date: '2027-10-12',
  celebration: { name: 'Nossa Senhora da Conceição Aparecida', rank: 1, rankLabel: '1.ª classe', colors: ['Branco'], layer: 'brasil' },
  universal: {
    name: 'Terça-feira depois do 21.º Domingo depois de Pentecostes',
    rank: 4,
    rankLabel: '4.ª classe',
    colors: ['Verde'],
    layer: 'universal',
  },
  layerFeasts: [
    { layer: 'brasil', name: 'Nossa Senhora da Conceição Aparecida', rank: 1, rankLabel: '1.ª classe', color: 'Branco', prevails: true, transferredFrom: null },
    { layer: 'fsspx', name: 'Festa da FSSPX', rank: 3, rankLabel: '3.ª classe', color: 'Branco', prevails: false, transferredFrom: null },
  ],
  commemorations: ['São Fulano'],
  textsNote: 'Os textos próprios de "Nossa Senhora da Conceição Aparecida" ainda não estão disponíveis.',
}

describe('TraditionalMass', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => cleanup())

  it('mostra a celebração, a classe e cada parte da Missa em português com o latim ao lado', () => {
    render(<TraditionalMass day={ANDRE} />)

    expect(screen.getByRole('heading', { name: 'Santo André, Apóstolo' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Selos da celebração' })).toHaveTextContent('2.ª classe')
    expect(screen.getByRole('heading', { name: 'Intróito' })).toBeInTheDocument()
    expect(screen.getByText(/Vejo, ó Deus/)).toBeInTheDocument()
    expect(screen.getByText(/Mihi autem nimis/)).toBeInTheDocument()
    // Referência bíblica sem os asteriscos do formato do motor.
    expect(screen.getByText('Sl 138:17')).toBeInTheDocument()
    expect(screen.queryByText(/\*/)).not.toBeInTheDocument()
  })

  it('seção sem tradução aparece só em latim, com aviso', () => {
    render(<TraditionalMass day={ANDRE} />)

    const card = screen.getByRole('heading', { name: 'Bênção das velas' }).closest('section')!
    expect(within(card).getByText('Ainda sem tradução — em latim')).toBeInTheDocument()
    expect(within(card).getAllByText('Dómine sancte…')).toHaveLength(1)
  })

  it('"Esconder o latim" tira a coluna latina e lembra a escolha', () => {
    render(<TraditionalMass day={ANDRE} />)

    fireEvent.click(screen.getByRole('button', { name: 'Esconder o latim' }))
    expect(screen.queryByText(/Mihi autem nimis/)).not.toBeInTheDocument()
    expect(window.localStorage.getItem('oratorium:missa-latim')).toBe('nao')
  })

  it('festa própria: identifica a camada, mostra o universal, a festa impedida e o aviso sobre os textos', () => {
    render(<TraditionalMass day={APARECIDA} />)

    expect(screen.getByRole('list', { name: 'Selos da celebração' })).toHaveTextContent('Próprio do Brasil')
    expect(screen.getByText('No calendário universal')).toBeInTheDocument()
    expect(screen.getByText(/Terça-feira depois do 21.º Domingo/)).toBeInTheDocument()
    expect(screen.getByText('Próprio da FSSPX')).toBeInTheDocument()
    expect(screen.getByText(/impedida neste dia/)).toBeInTheDocument()
    expect(screen.getByText('São Fulano')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('ainda não estão disponíveis')
  })

  it('extrai a referência do Evangelho', () => {
    expect(sectionReference(ANDRE.sections[1])).toBe('Mt 4:18-22')
    expect(sectionReference(undefined)).toBeUndefined()
  })
})

describe('TwoMissalsCard', () => {
  afterEach(() => cleanup())

  const devotional: DevotionalResponse = {
    date: '2026-11-30',
    liturgicalTitle: 'Santo André, Apóstolo - Festa | Segunda-feira',
    liturgicalColor: 'Vermelho',
    saint: null,
    readings: [{ type: 'Evangelho', reference: 'Mt 4,18-22', text: '…' }],
    homily: null,
    otherSaints: [],
  }

  it('compara celebração e Evangelho dos dois missais e troca o missal da página', () => {
    const choose = vi.fn()
    render(<TwoMissalsCard devotional={devotional} traditional={ANDRE} missal="novo" onChooseMissal={choose} />)

    expect(screen.getByText('Missal atual')).toBeInTheDocument()
    expect(screen.getByText('Festa')).toBeInTheDocument()
    expect(screen.getByText(/Mt 4,18-22/)).toBeInTheDocument()
    expect(screen.getByText('2.ª classe')).toBeInTheDocument()
    expect(screen.getByText(/Mt 4:18-22/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver no missal de 1962' }))
    expect(choose).toHaveBeenCalledWith('1962')
    expect(screen.queryByRole('button', { name: 'Ver no missal atual' })).not.toBeInTheDocument()
  })

  it('com só um dos missais disponível, mostra o que tem; sem nenhum, some', () => {
    render(<TwoMissalsCard devotional={null} traditional={APARECIDA} missal="1962" onChooseMissal={() => {}} />)
    expect(screen.getByText('1.ª classe · Brasil')).toBeInTheDocument()
    expect(screen.queryByText('Missal atual')).not.toBeInTheDocument()

    cleanup()
    const { container } = render(<TwoMissalsCard devotional={null} traditional={null} missal="novo" onChooseMissal={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })
})
