import { useState } from 'react'
import type { TraditionalDayResponse } from '../api/types'
import { LAYER_LABEL } from '../lib/calendarLayers'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { REFERENCE_LINE } from '../lib/massText'
import { Card } from './Card'

/** Missa do dia no Missal de 1962: quadro da celebração (classe, cor, camada
 * própria, comemorações, estação, festas impedidas) e o próprio da Missa em
 * português com o latim ao lado.
 *
 * Os textos vêm do Divinum Officium via motor local; seções sem tradução
 * (`latinOnly`) aparecem só em latim, com aviso. Quando uma festa própria
 * (Brasil/FSSPX) prevalece, o motor ainda não tem os textos dela: a API manda
 * `textsNote` e os textos da Missa do universal. */

const LATIN_STORAGE_KEY = 'oratorium:missa-latim'

const SHORT_DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return SHORT_DATE.format(new Date(Date.UTC(year, month - 1, day)))
}

function readShowLatin(): boolean {
  try {
    return window.localStorage.getItem(LATIN_STORAGE_KEY) !== 'nao'
  } catch {
    return true
  }
}

/** Texto de uma seção: uma linha por parágrafo; referências em destaque. */
function MassText({ text, lang }: { text: string; lang: 'pt' | 'la' }) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  return (
    <div lang={lang} className="space-y-2">
      {lines.map((line, index) => {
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

const META_LABEL = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'

export function TraditionalMass({ day }: { day: TraditionalDayResponse }) {
  const [showLatin, setShowLatin] = useState(readShowLatin)
  const { celebration, universal } = day
  const color = celebration.colors[0] ?? 'Branco'
  const colorTheme = getLiturgicalColorTheme(color)
  const fromLayer = celebration.layer !== 'universal'
  const otherLayerFeasts = day.layerFeasts.filter((feast) => !(feast.prevails && feast.name === celebration.name))

  const toggleLatin = () => {
    setShowLatin((value) => {
      try {
        window.localStorage.setItem(LATIN_STORAGE_KEY, value ? 'nao' : 'sim')
      } catch {
        // sem armazenamento: só não lembra
      }
      return !value
    })
  }

  return (
    <section id="missa-1962" aria-labelledby="missa-1962-titulo" className="flex flex-col gap-4">
      <Card>
        <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">Missal de 1962</p>
        <h2 id="missa-1962-titulo" className="mt-1 font-serif-reading text-2xl leading-snug text-neutral-900 dark:text-neutral-50">
          {celebration.name}
        </h2>

        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Selos da celebração">
          <li className={SEAL}>
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10 dark:ring-white/20" style={{ backgroundColor: colorTheme.hex }} />
            <span className="sr-only">Cor litúrgica: </span>
            {colorTheme.label}
          </li>
          <li className={SEAL}>{celebration.rankLabel}</li>
          {fromLayer && <li className={`${SEAL} border-amber-600/40 text-amber-800 dark:text-amber-300`}>{LAYER_LABEL[celebration.layer]}</li>}
        </ul>

        <dl className="mt-4 grid gap-3 text-sm text-neutral-700 dark:text-neutral-300">
          {fromLayer && (
            <div>
              <dt className={META_LABEL}>No calendário universal</dt>
              <dd>
                {universal.name} <span className="text-neutral-500 dark:text-neutral-400">· {universal.rankLabel}</span>
              </dd>
            </div>
          )}
          {otherLayerFeasts.map((feast) => (
            <div key={`${feast.layer}-${feast.name}`}>
              <dt className={META_LABEL}>{LAYER_LABEL[feast.layer]}</dt>
              <dd>
                {feast.name} <span className="text-neutral-500 dark:text-neutral-400">· {feast.rankLabel}</span>
                {!feast.prevails && <span className="text-neutral-500 dark:text-neutral-400"> — impedida neste dia</span>}
                {feast.transferredFrom && (
                  <span className="text-neutral-500 dark:text-neutral-400"> — transferida de {formatIsoDate(feast.transferredFrom)}</span>
                )}
              </dd>
            </div>
          ))}
          {day.commemorations.length > 0 && (
            <div>
              <dt className={META_LABEL}>Comemoração</dt>
              <dd>{day.commemorations.join(' · ')}</dd>
            </div>
          )}
          {day.station && (
            <div>
              <dt className={META_LABEL}>Estação</dt>
              <dd>{day.station.replace(/^Estação\s*(em|:)?\s*/i, '')}</dd>
            </div>
          )}
          {day.impeded.length > 0 && (
            <div>
              <dt className={META_LABEL}>Impedida neste dia</dt>
              <dd>{day.impeded.join(' · ')}</dd>
            </div>
          )}
        </dl>

        {day.textsNote && (
          <p role="note" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            {day.textsNote}
          </p>
        )}

        {day.sections.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4 dark:border-white/10">
            <nav aria-label="Partes da Missa" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {day.sections.map((section) => (
                <a key={section.id} href={`#missa-${section.id}`} className="text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400">
                  {section.label}
                </a>
              ))}
            </nav>
            <button
              type="button"
              aria-pressed={showLatin}
              onClick={toggleLatin}
              className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-neutral-600 transition hover:bg-black/5 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
            >
              {showLatin ? 'Esconder o latim' : 'Mostrar o latim ao lado'}
            </button>
          </div>
        )}
      </Card>

      {day.sections.map((section) => (
        <Card key={section.id} id={`missa-${section.id}`} className="scroll-mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="font-serif-reading text-lg text-neutral-900 dark:text-neutral-50">{section.label}</h3>
            {section.latinOnly && (
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                Ainda sem tradução — em latim
              </span>
            )}
          </div>

          {section.latinOnly ? (
            <div className={`mt-4 ${READING}`}>
              <MassText text={section.latin} lang="la" />
            </div>
          ) : (
            <div className={`mt-4 grid gap-6 ${showLatin ? 'md:grid-cols-2' : ''}`}>
              <div className={READING}>
                <MassText text={section.portuguese} lang="pt" />
              </div>
              {showLatin && (
                <div className={`${READING} border-t border-black/5 pt-4 text-neutral-500 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-white/10 dark:text-neutral-400`}>
                  <p className="sr-only">Em latim:</p>
                  <MassText text={section.latin} lang="la" />
                </div>
              )}
            </div>
          )}
        </Card>
      ))}
    </section>
  )
}

const SEAL =
  'inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1 text-xs font-semibold text-neutral-700 dark:border-white/20 dark:text-neutral-200'

const READING = 'font-serif-reading text-[17px] leading-[1.75] text-neutral-700 dark:text-neutral-300'
