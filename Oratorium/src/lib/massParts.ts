import type { DevotionalResponse } from '../api/types'
import type { MassPart } from '../components/mass/MassLayout'
import { READING_TYPE_LABEL } from './readingLabels'

/** Partes da Missa do dia no missal atual, na ordem da página (também usadas no sumário lateral). */
export function currentMassParts(devotional: DevotionalResponse): MassPart[] {
  return [
    ...devotional.readings.map((reading) => ({ id: `leitura-${reading.type}`, label: READING_TYPE_LABEL[reading.type] })),
    { id: 'papa', label: 'O Papa' },
    ...(devotional.saint ? [{ id: 'saint', label: 'Santo do dia' }] : []),
  ]
}
