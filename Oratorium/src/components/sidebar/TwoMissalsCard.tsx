import type { DevotionalResponse, LiturgicalColor, TraditionalDayResponse } from '../../api/types'
import { LAYER_SHORT_LABEL } from '../../lib/calendarLayers'
import { getLiturgicalColorTheme } from '../../lib/liturgicalColor'
import { parseLiturgicalTitle } from '../../lib/liturgicalTitle'
import type { Missal } from '../../lib/liturgicalYear'
import { Card } from '../Card'
import { sectionReference } from '../../lib/massText'

/** "Os dois missais hoje": a celebração e o Evangelho do dia no missal atual e
 * no de 1962, lado a lado, com um botão para trocar o missal da página.
 * Some quando nenhum dos dois chegou; se só um chegou, mostra o que tem. */

interface Column {
  missal: Missal
  heading: string
  name: string
  detail?: string
  color: LiturgicalColor
  gospel?: string
}

function fromCurrent(devotional: DevotionalResponse): Column {
  const parsed = parseLiturgicalTitle(devotional.liturgicalTitle)
  return {
    missal: 'novo',
    heading: 'Missal atual',
    name: parsed.name,
    detail: parsed.isPlaceholder ? undefined : parsed.grade,
    color: devotional.liturgicalColor,
    gospel: devotional.readings.find((reading) => reading.type === 'Evangelho')?.reference,
  }
}

function from1962(day: TraditionalDayResponse): Column {
  const { celebration } = day
  const layer = celebration.layer === 'universal' ? '' : ` · ${LAYER_SHORT_LABEL[celebration.layer]}`
  return {
    missal: '1962',
    heading: 'Missal de 1962',
    name: celebration.name,
    detail: `${celebration.rankLabel}${layer}`,
    color: celebration.colors[0] ?? 'Branco',
    gospel: sectionReference(day.sections.find((section) => section.id === 'Evangelium')),
  }
}

interface TwoMissalsCardProps {
  devotional: DevotionalResponse | null
  traditional: TraditionalDayResponse | null
  /** Missal que a página está mostrando. */
  missal: Missal
  onChooseMissal: (missal: Missal) => void
}

export function TwoMissalsCard({ devotional, traditional, missal, onChooseMissal }: TwoMissalsCardProps) {
  const columns = [devotional && !parseLiturgicalTitle(devotional.liturgicalTitle).isPlaceholder ? fromCurrent(devotional) : null, traditional ? from1962(traditional) : null].filter(
    (column): column is Column => column !== null,
  )
  if (columns.length === 0) return null

  return (
    <Card eyebrow="Os dois missais hoje">
      <div className="mt-3 flex flex-col divide-y divide-black/5 dark:divide-white/10">
        {columns.map((column) => {
          const theme = getLiturgicalColorTheme(column.color)
          const isShown = column.missal === missal
          return (
            <div key={column.missal} className="py-3 first:pt-0 last:pb-0">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-neutral-500 uppercase dark:text-neutral-400">
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.hex }} />
                {column.heading}
              </p>
              <p className="mt-1 font-serif-reading text-base leading-snug text-neutral-900 dark:text-neutral-50">{column.name}</p>
              {column.detail && <p className="text-xs text-neutral-500 dark:text-neutral-400">{column.detail}</p>}
              {column.gospel && (
                <p className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">
                  <span className="text-neutral-500 dark:text-neutral-400">Evangelho:</span> {column.gospel}
                </p>
              )}
              {!isShown && (
                <button
                  type="button"
                  onClick={() => onChooseMissal(column.missal)}
                  className="mt-2 text-sm font-semibold text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400"
                >
                  Ver no {column.heading.toLowerCase()}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}
