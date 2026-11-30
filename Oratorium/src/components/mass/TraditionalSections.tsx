import type { TraditionalSectionResponse } from '../../api/types'
import { REFERENCE_LINE, sectionReference } from '../../lib/massText'
import { MassSection, READING_TEXT } from './MassLayout'

/** Partes de uma Missa de 1962 (dia, votiva ou de defuntos): um card por
 * parte, em português com o latim ao lado; partes sem tradução só em latim. */

/** Texto de uma seção: uma linha por parágrafo; referências em destaque. A
 * primeira referência já aparece no topo do card, então não se repete. */
function MassText({ text, lang, skipFirstReference }: { text: string; lang: 'pt' | 'la'; skipFirstReference: boolean }) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const firstReference = skipFirstReference ? lines.findIndex((line) => REFERENCE_LINE.test(line)) : -1
  return (
    <div lang={lang} className="space-y-2">
      {lines.map((line, index) => {
        if (index === firstReference) return null
        const reference = line.match(REFERENCE_LINE)
        return reference ? (
          <p key={index} className="text-sm font-semibold text-amber-800 italic dark:text-amber-400">
            {reference[1]}
          </p>
        ) : (
          <p key={index}>{line.replace(/\*/g, '')}</p>
        )
      })}
    </div>
  )
}

interface TraditionalSectionsProps {
  sections: TraditionalSectionResponse[]
  showLatin: boolean
  /** Prefixo das âncoras de cada parte (ex.: "missa" -> "#missa-Introitus"). */
  anchorPrefix: string
}

export function TraditionalSections({ sections, showLatin, anchorPrefix }: TraditionalSectionsProps) {
  return (
    <>
      {sections.map((section) => {
        const reference = sectionReference(section)
        return (
          <MassSection
            key={section.id}
            id={`${anchorPrefix}-${section.id}`}
            label={section.label}
            reference={reference}
            badge={section.latinOnly ? 'Ainda sem tradução — em latim' : undefined}
          >
            {section.latinOnly ? (
              <div className={READING_TEXT}>
                <MassText text={section.latin} lang="la" skipFirstReference={false} />
              </div>
            ) : (
              <div className={`grid gap-6 ${showLatin ? 'md:grid-cols-2' : ''}`}>
                <div className={READING_TEXT}>
                  <MassText text={section.portuguese} lang="pt" skipFirstReference={reference !== undefined} />
                </div>
                {showLatin && (
                  <div className={`${READING_TEXT} border-t border-black/5 pt-4 !text-neutral-500 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-white/10 dark:!text-neutral-400`}>
                    <p className="sr-only">Em latim:</p>
                    <MassText text={section.latin} lang="la" skipFirstReference={reference !== undefined} />
                  </div>
                )}
              </div>
            )}
          </MassSection>
        )
      })}
    </>
  )
}

/** Botão "Esconder o latim / Mostrar o latim ao lado". */
export function LatinToggle({ showLatin, onToggle }: { showLatin: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={showLatin}
      onClick={onToggle}
      className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-neutral-600 transition hover:bg-black/5 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
    >
      {showLatin ? 'Esconder o latim' : 'Mostrar o latim ao lado'}
    </button>
  )
}

/** Seletor entre as Missas de um dia (Finados e Natal têm três). */
export function MassChooser({ titles, chosen, onChoose }: { titles: string[]; chosen: number; onChoose: (index: number) => void }) {
  if (titles.length < 2) return null
  const ordinal = ['Primeira', 'Segunda', 'Terceira', 'Quarta']
  return (
    <div role="group" aria-label="Missas do dia" className="flex flex-wrap gap-1 rounded-full border border-black/10 p-0.5 dark:border-white/10">
      {titles.map((title, index) => (
        <button
          key={index}
          type="button"
          title={title}
          aria-pressed={index === chosen}
          onClick={() => onChoose(index)}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            index === chosen
              ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-neutral-950'
              : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/5'
          }`}
        >
          {ordinal[index] ?? `${index + 1}ª`} Missa
        </button>
      ))}
    </div>
  )
}
