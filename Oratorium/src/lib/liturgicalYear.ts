import type { LiturgicalColor } from '../api/types'
import { computeEasterDate, getAdventSunday1 } from './liturgicalSeasons'

/** Matemática pura do ANO LITÚRGICO inteiro (do 1º Domingo do Advento até a
 * véspera do próximo), dividido em tempos — base do anel gráfico
 * (`LiturgicalRing`). Mesmo espírito de `liturgicalSeasons.ts`: cálculo
 * determinístico, sem rede, sem estado.
 *
 * Dois missais, porque a divisão dos tempos muda:
 *
 * - `novo` (Missal de Paulo VI): Advento, Natal, Tempo Comum, Quaresma,
 *   Tríduo Pascal, Tempo Pascal, Tempo Comum. O Natal termina no Batismo do
 *   Senhor pela regra do BRASIL (Epifania no domingo entre 2 e 8 de janeiro;
 *   se ela cair em 7 ou 8, o Batismo vai para a segunda-feira seguinte), já
 *   que as leituras do Oratorium vêm de fonte brasileira (Canção Nova).
 * - `1962` (rubricas de 1960): Advento, Natal (até 13/jan), Depois da
 *   Epifania, Septuagésima, Quaresma (até o Sábado Santo), Tempo Pascal,
 *   Oitava de Pentecostes, Depois de Pentecostes.
 *
 * Datas sempre como "yyyy-MM-dd" em UTC, igual ao resto de `lib/`. */

export type Missal = 'novo' | '1962'

export interface LiturgicalSegment {
  /** Identificador estável (não muda com o idioma do rótulo). */
  key: string
  /** Nome completo, para leitores de tela e dicas. */
  name: string
  /** Rótulo curto desenhado em volta do anel. */
  shortName: string
  color: LiturgicalColor
  /** Primeiro dia do tempo (inclusivo). */
  start: string
  /** Último dia do tempo (inclusivo). */
  end: string
}

export interface LiturgicalYear {
  missal: Missal
  /** 1º Domingo do Advento que abre o ano. */
  start: string
  /** Véspera do 1º Domingo do Advento seguinte. */
  end: string
  totalDays: number
  segments: LiturgicalSegment[]
}

const DAY_MS = 1000 * 60 * 60 * 24

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function parseIso(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function shift(date: Date, days: number): Date {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + days)
  return result
}

/** Dias corridos de `fromIso` até `toIso` (negativo se `toIso` vier antes). */
export function daysBetween(fromIso: string, toIsoDate: string): number {
  return Math.round((parseIso(toIsoDate).getTime() - parseIso(fromIso).getTime()) / DAY_MS)
}

/** Batismo do Senhor no Brasil, no mês de janeiro de `year`. */
export function getBaptismOfTheLordBrazil(year: number): Date {
  const jan2 = new Date(Date.UTC(year, 0, 2))
  const epiphany = shift(jan2, (7 - jan2.getUTCDay()) % 7) // domingo entre 2 e 8/jan
  return epiphany.getUTCDate() >= 7 ? shift(epiphany, 1) : shift(epiphany, 7)
}

/** 1º Domingo do Advento que abre o ano litúrgico em que `dateIso` cai. */
function getLiturgicalYearStart(dateIso: string): Date {
  const date = parseIso(dateIso)
  const sameYearAdvent = getAdventSunday1(date.getUTCFullYear())
  return date.getTime() >= sameYearAdvent.getTime()
    ? sameYearAdvent
    : getAdventSunday1(date.getUTCFullYear() - 1)
}

type SegmentSpec = Omit<LiturgicalSegment, 'start' | 'end'> & { start: Date }

function buildSegments(specs: SegmentSpec[], yearEnd: Date): LiturgicalSegment[] {
  return specs.map((spec, index) => {
    const next = specs[index + 1]
    const end = next ? shift(next.start, -1) : yearEnd
    return { ...spec, start: toIso(spec.start), end: toIso(end) }
  })
}

export function getLiturgicalYear(dateIso: string, missal: Missal): LiturgicalYear {
  const start = getLiturgicalYearStart(dateIso)
  const startYear = start.getUTCFullYear()
  const nextStart = getAdventSunday1(startYear + 1)
  const end = shift(nextStart, -1)
  const easter = computeEasterDate(startYear + 1)
  const christmas = new Date(Date.UTC(startYear, 11, 25))

  const specs: SegmentSpec[] =
    missal === 'novo'
      ? [
          { key: 'advento', name: 'Advento', shortName: 'Advento', color: 'Roxo', start },
          { key: 'natal', name: 'Tempo do Natal', shortName: 'Natal', color: 'Branco', start: christmas },
          {
            key: 'comum-1',
            name: 'Tempo Comum',
            shortName: 'Tempo Comum',
            color: 'Verde',
            start: shift(getBaptismOfTheLordBrazil(startYear + 1), 1),
          },
          { key: 'quaresma', name: 'Quaresma', shortName: 'Quaresma', color: 'Roxo', start: shift(easter, -46) },
          { key: 'triduo', name: 'Tríduo Pascal', shortName: 'Tríduo', color: 'Vermelho', start: shift(easter, -3) },
          { key: 'pascal', name: 'Tempo Pascal', shortName: 'Tempo Pascal', color: 'Branco', start: easter },
          { key: 'comum-2', name: 'Tempo Comum', shortName: 'Tempo Comum', color: 'Verde', start: shift(easter, 50) },
        ]
      : [
          { key: 'advento', name: 'Advento', shortName: 'Advento', color: 'Roxo', start },
          { key: 'natal', name: 'Tempo do Natal', shortName: 'Natal', color: 'Branco', start: christmas },
          {
            key: 'epifania',
            name: 'Tempo depois da Epifania',
            shortName: 'Epifania',
            color: 'Verde',
            start: new Date(Date.UTC(startYear + 1, 0, 14)),
          },
          {
            key: 'septuagesima',
            name: 'Septuagésima',
            shortName: 'Septuagésima',
            color: 'Roxo',
            start: shift(easter, -63),
          },
          { key: 'quaresma', name: 'Quaresma', shortName: 'Quaresma', color: 'Roxo', start: shift(easter, -46) },
          { key: 'pascal', name: 'Tempo Pascal', shortName: 'Tempo Pascal', color: 'Branco', start: easter },
          {
            key: 'pentecostes',
            name: 'Oitava de Pentecostes',
            shortName: 'Pentecostes',
            color: 'Vermelho',
            start: shift(easter, 49),
          },
          {
            key: 'depois-pentecostes',
            name: 'Tempo depois de Pentecostes',
            shortName: 'Depois de Pentecostes',
            color: 'Verde',
            start: shift(easter, 56),
          },
        ]

  return {
    missal,
    start: toIso(start),
    end: toIso(end),
    totalDays: daysBetween(toIso(start), toIso(end)) + 1,
    segments: buildSegments(specs, end),
  }
}

/** Tempo em que `dateIso` cai, dentro do ano litúrgico já calculado. */
export function findSegment(year: LiturgicalYear, dateIso: string): LiturgicalSegment | undefined {
  return year.segments.find((segment) => segment.start <= dateIso && dateIso <= segment.end)
}
