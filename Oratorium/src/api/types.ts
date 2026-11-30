/**
 * Espelha exatamente os DTOs expostos por Scriptorium.API
 * (Scriptorium/src/Scriptorium.API/DTOs/DevotionalResponse.cs).
 * Mudanças no formato da resposta da API devem ser refletidas aqui.
 */

export type ReadingType = 'PrimeiraLeitura' | 'SalmoResponsorial' | 'SegundaLeitura' | 'Evangelho'

export type LiturgicalColor = 'Verde' | 'Branco' | 'Vermelho' | 'Roxo' | 'Rosa' | 'Preto'

export interface SaintResponse {
  name: string
  biography: string
  imageUrl: string | null
}

export interface ReadingResponse {
  type: ReadingType
  reference: string
  text: string
}

export interface HomilyResponse {
  title: string
  displayText: string
  isAwaitingTranslation: boolean
  sourceUrl: string
}

export interface OtherSaintResponse {
  name: string
  shortBiography: string
}

export interface DevotionalResponse {
  date: string // yyyy-MM-dd
  liturgicalTitle: string
  liturgicalColor: LiturgicalColor
  saint: SaintResponse | null
  readings: ReadingResponse[]
  homily: HomilyResponse | null
  otherSaints: OtherSaintResponse[]
}

export interface MonthCalendarDayResponse {
  date: string // yyyy-MM-dd
  liturgicalTitle: string
  liturgicalColor: LiturgicalColor
}

export interface MonthCalendarResponse {
  year: number
  month: number
  days: MonthCalendarDayResponse[]
}

export interface DiaryEntryResponse {
  date: string // yyyy-MM-dd
  text: string
  updatedAtUtc: string
}

export interface ApiErrorBody {
  erro: string
}

// ---------------------------------------------------------------------------
// Missal de 1962 — espelha Scriptorium/src/Scriptorium.API/DTOs/TraditionalDayResponse.cs
// ---------------------------------------------------------------------------

/** Camada do calendário de 1962 de onde vem a celebração. */
export type CalendarLayer = 'universal' | 'brasil' | 'fsspx'

export interface TraditionalCelebrationResponse {
  name: string
  /** 1 a 4 (1.ª a 4.ª classe). */
  rank: number
  rankLabel: string
  colors: LiturgicalColor[]
  layer: CalendarLayer
}

export interface TraditionalLayerFeastResponse {
  layer: CalendarLayer
  name: string
  rank: number
  rankLabel: string
  color: LiturgicalColor
  /** true quando a festa própria vale no dia; false quando foi impedida. */
  prevails: boolean
  /** Data original (yyyy-MM-dd) quando a festa foi transferida para este dia. */
  transferredFrom: string | null
}

export interface TraditionalSectionResponse {
  id: string
  label: string
  portuguese: string
  latin: string
  /** Sem tradução: `portuguese` repete o latim. */
  latinOnly: boolean
}

export interface TraditionalDayResponse {
  date: string // yyyy-MM-dd
  /** A celebração que vale no dia (pode ser de uma camada própria). */
  celebration: TraditionalCelebrationResponse
  universal: TraditionalCelebrationResponse
  layerFeasts: TraditionalLayerFeastResponse[]
  commemorations: string[]
  impeded: string[]
  station: string | null
  sections: TraditionalSectionResponse[]
  /** Aviso quando uma festa própria prevalece mas os textos são os do universal. */
  textsNote: string | null
}

export interface TraditionalMonthDayResponse {
  date: string // yyyy-MM-dd
  celebration: TraditionalCelebrationResponse
  universal: TraditionalCelebrationResponse
}

export interface TraditionalMonthResponse {
  year: number
  month: number
  days: TraditionalMonthDayResponse[]
}
