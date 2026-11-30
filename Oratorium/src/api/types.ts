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
  /** Outras Missas do dia (Finados e Natal têm três); vazio no caso comum. */
  otherMasses?: TraditionalMassTextsResponse[]
}

/** Uma Missa de 1962: título, cores e partes. */
export interface TraditionalMassTextsResponse {
  title: string
  colors: LiturgicalColor[]
  sections: TraditionalSectionResponse[]
}

/** Texto do Papa do dia, inteiro (homilia, Angelus, audiência). */
export interface PapaDocumentResponse {
  title: string
  category: string
  /** "Homilia", "Angelus", "Audiência Geral". */
  categoryLabel: string
  sourceUrl: string
  sourceLanguage: string | null
  /** O original não é em português e ainda não foi traduzido: o texto vem no idioma original. */
  awaitingTranslation: boolean
  paragraphs: string[]
}

export interface PapaLinkResponse {
  title: string
  category: string
  sourceUrl: string
  awaitingTranslation: boolean
}

export interface PapaRelatedResponse {
  title: string
  documentDate: string | null
  popeSlug: string
  snippet: string
  /** 0 a 100. */
  relevance: number
  sourceUrl: string
}

/** O Papa no dia (via Vatican-Scraper). As chaves dizem o que está ligado no servidor. */
export interface PapaDayResponse {
  date: string
  papaDoDia: boolean
  papaSobreOEvangelho: boolean
  /** false quando o Vatican-Scraper não respondeu. */
  available: boolean
  documents: PapaDocumentResponse[]
  others: PapaLinkResponse[]
  related: PapaRelatedResponse[] | null
}

/** Tipo de linha do Ofício (ver OfficeLine no Scriptorium). */
export type OfficeLineKind = 'versiculo' | 'resposta' | 'antifona' | 'titulo' | 'verso' | 'rubrica' | 'texto'

export interface OfficeLineResponse {
  kind: OfficeLineKind
  /** Marcador (℣., ℟., Ant., Bênção.) ou número do versículo. */
  label: string | null
  text: string
}

export interface OfficeSectionResponse {
  heading: string | null
  note: string | null
  lines: OfficeLineResponse[]
}

/** Uma Hora do Ofício Divino (1962), em português com latim onde falta tradução. */
export interface OfficeHourResponse {
  date: string // yyyy-MM-dd
  hour: string
  hourLabel: string
  sections: OfficeSectionResponse[]
}

/** Martirológio Romano (1962) de um dia: lido na Prima da véspera. */
export interface MartyrologyResponse {
  date: string // yyyy-MM-dd
  /** Data no calendário romano, idade da lua e ano ("Na véspera das Calendas de Dezembro. Lua vigésima…"). */
  heading: string
  /** Elogios; o primeiro é o principal do dia. */
  entries: string[]
  /** Versículo e resposta finais. */
  closing: string[]
}

/** Festa fixa do santoral de 1962. */
export interface SantoralEntryResponse {
  /** "MM-DD" */
  monthDay: string
  name: string
  title: string | null
  kind: 'festa' | 'comemoração'
  layer: CalendarLayer
  isMarian: boolean
}

export interface TraditionalVotiveListItemResponse {
  id: string
  title: string
  /** Quando se usa (ex.: "Advento", "Votiva", "Sexta-feira"). */
  tags: string[]
}

export interface TraditionalVotiveResponse {
  id: string
  title: string
  tags: string[]
  /** Uma Missa (votiva) ou três (defuntos). */
  masses: TraditionalMassTextsResponse[]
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
