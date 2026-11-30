import type { ReactNode } from 'react'
import type { LiturgicalColor } from '../../api/types'
import { getLiturgicalColorTheme } from '../../lib/liturgicalColor'
import { Card } from '../Card'

/** Peças comuns da "Missa do dia" nos dois missais — o atual (CurrentMass) e
 * o de 1962 (TraditionalMass) — para as duas páginas terem o mesmo desenho:
 * um quadro do dia (missal, celebração, selos, detalhes, partes da Missa) e
 * um card por parte (rótulo, referência à direita, texto). */

export const READING_TEXT = 'font-serif-reading text-[18px] leading-[1.8] text-neutral-700 dark:text-neutral-300'

const SEAL =
  'inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1 text-xs font-semibold text-neutral-700 dark:border-white/20 dark:text-neutral-200'

export interface MassPart {
  /** Âncora (sem "#"). */
  id: string
  label: string
}

export interface MassDetail {
  label: string
  value: ReactNode
}

interface MassHeaderProps {
  /** "Missal atual" ou "Missal de 1962". */
  missalLabel: string
  title: string
  color?: LiturgicalColor
  /** Grau (missal atual) ou classe (1962). */
  grade?: string
  /** Selo destacado, ex.: "Próprio do Brasil". */
  highlight?: string
  details?: MassDetail[]
  note?: ReactNode
  parts: MassPart[]
  /** Controle extra ao lado das partes (ex.: "Esconder o latim"). */
  action?: ReactNode
  titleId: string
}

export function MassHeader({ missalLabel, title, color, grade, highlight, details = [], note, parts, action, titleId }: MassHeaderProps) {
  const colorTheme = color ? getLiturgicalColorTheme(color) : undefined
  return (
    <Card>
      <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">{missalLabel}</p>
      <h2 id={titleId} className="mt-1 font-serif-reading text-2xl leading-snug text-neutral-900 dark:text-neutral-50">
        {title}
      </h2>

      {(colorTheme || grade || highlight) && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Selos da celebração">
          {colorTheme && (
            <li className={SEAL}>
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10 dark:ring-white/20" style={{ backgroundColor: colorTheme.hex }} />
              <span className="sr-only">Cor litúrgica: </span>
              {colorTheme.label}
            </li>
          )}
          {grade && <li className={SEAL}>{grade}</li>}
          {highlight && <li className={`${SEAL} border-amber-600/40 text-amber-800 dark:text-amber-300`}>{highlight}</li>}
        </ul>
      )}

      {details.length > 0 && (
        <dl className="mt-4 grid gap-3 text-sm text-neutral-700 dark:text-neutral-300">
          {details.map((detail, index) => (
            <div key={`${detail.label}-${index}`}>
              <dt className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">{detail.label}</dt>
              <dd>{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {note && (
        <p role="note" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {note}
        </p>
      )}

      {(parts.length > 0 || action) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4 dark:border-white/10">
          <nav aria-label="Partes da Missa" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {parts.map((part) => (
              <a key={part.id} href={`#${part.id}`} className="text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400">
                {part.label}
              </a>
            ))}
          </nav>
          {action}
        </div>
      )}
    </Card>
  )
}

interface MassSectionProps {
  id: string
  /** Rótulo pequeno acima do título (ex.: "Homilia do Papa"). */
  eyebrow?: string
  label: string
  reference?: string
  badge?: string
  children: ReactNode
}

/** Card de uma parte da Missa (ou do dia): rótulo, referência à direita, texto. */
export function MassSection({ id, eyebrow, label, reference, badge, children }: MassSectionProps) {
  return (
    <Card id={id} className="scroll-mt-6">
      {eyebrow && <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">{eyebrow}</p>}
      <div className={`flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 ${eyebrow ? 'mt-1' : ''}`}>
        <h3 className="font-serif-reading text-lg text-neutral-900 dark:text-neutral-50">{label}</h3>
        {(reference || badge) && (
          <span className="flex flex-wrap items-center gap-2">
            {badge && (
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs text-neutral-600 dark:bg-white/10 dark:text-neutral-300">{badge}</span>
            )}
            {reference && <span className="text-sm text-neutral-500 dark:text-neutral-400">{reference}</span>}
          </span>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </Card>
  )
}
