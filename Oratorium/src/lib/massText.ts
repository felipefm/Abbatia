import type { TraditionalSectionResponse } from '../api/types'

/** Referência bíblica em linha própria, como o motor escreve: `*Mt 4:18-22*`. */
export const REFERENCE_LINE = /^\*(.+)\*$/

/** Primeira referência bíblica de uma seção (ex.: a do Evangelho). */
export function sectionReference(section: TraditionalSectionResponse | undefined): string | undefined {
  if (!section) return undefined
  for (const line of section.portuguese.split('\n')) {
    const match = line.trim().match(REFERENCE_LINE)
    if (match) return match[1].trim()
  }
  return undefined
}
