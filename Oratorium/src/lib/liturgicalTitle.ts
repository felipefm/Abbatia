/** Separa o título litúrgico que a API devolve nas suas partes.
 *
 * As fontes do Scriptorium (Canção Nova e GCatholic) escrevem o título de
 * jeitos diferentes, e às vezes grudam o GRAU e o DIA DA SEMANA nele:
 *
 *   "Santo André, Apóstolo - Festa | Segunda-feira"
 *   "Todos os Santos, Solenidade | Domingo"
 *   "2ª Semana do Advento | Quarta-feira"
 *   "Quinta-Feira da Semana I do Tempo Comum"
 *   "Santo Ambrósio, bispo e doutor da Igreja"
 *
 * e, quando nenhuma fonte respondeu, o placeholder "Feria do dia dd/mm/aaaa".
 * Daqui sai o nome limpo (para o cabeçalho e os cards), o grau (para os
 * selos) e se é placeholder (para não exibir como se fosse dado real). */

export type LiturgicalGrade = 'Solenidade' | 'Festa' | 'Memória' | 'Memória facultativa'

export interface ParsedLiturgicalTitle {
  name: string
  grade?: LiturgicalGrade
  weekday?: string
  /** "Feria do dia dd/mm/aaaa": a API não tinha dado real para o dia. */
  isPlaceholder: boolean
}

const PLACEHOLDER = /^Feria do dia \d{2}\/\d{2}\/\d{4}$/
const WEEKDAY = /^(domingo|segunda-feira|terça-feira|quarta-feira|quinta-feira|sexta-feira|sábado)$/i
const GRADE_SUFFIX = /\s*[-,–]\s*(solenidade|festa|memória(?:\s+(?:obrigatória|facultativa))?)\s*$/i

function normalizeGrade(raw: string): LiturgicalGrade {
  const lower = raw.toLowerCase()
  if (lower.startsWith('solenidade')) return 'Solenidade'
  if (lower.startsWith('festa')) return 'Festa'
  return lower.includes('facultativa') ? 'Memória facultativa' : 'Memória'
}

export function parseLiturgicalTitle(title: string): ParsedLiturgicalTitle {
  let text = title.trim()
  if (PLACEHOLDER.test(text)) {
    return { name: text, isPlaceholder: true }
  }

  let weekday: string | undefined
  const parts = text.split(' | ')
  if (parts.length > 1 && WEEKDAY.test(parts[parts.length - 1].trim())) {
    weekday = parts.pop()!.trim()
    text = parts.join(' | ').trim()
  }

  let grade: LiturgicalGrade | undefined
  const gradeMatch = text.match(GRADE_SUFFIX)
  if (gradeMatch && gradeMatch.index !== undefined && gradeMatch.index > 0) {
    grade = normalizeGrade(gradeMatch[1])
    text = text.slice(0, gradeMatch.index).trim()
  }

  return { name: text, grade, weekday, isPlaceholder: false }
}
