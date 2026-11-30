import type { CalendarLayer } from '../api/types'

/** Nome de cada camada do calendário de 1962, para identificar sempre de onde
 * vem uma festa (o universal não leva selo). */
export const LAYER_LABEL: Record<CalendarLayer, string> = {
  universal: 'Calendário universal',
  brasil: 'Próprio do Brasil',
  fsspx: 'Próprio da FSSPX',
}

/** Versão curta, para selos e faixas estreitas. */
export const LAYER_SHORT_LABEL: Record<CalendarLayer, string> = {
  universal: 'Universal',
  brasil: 'Brasil',
  fsspx: 'FSSPX',
}
