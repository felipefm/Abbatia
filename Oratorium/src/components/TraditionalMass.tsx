import { useState } from 'react'
import type { TraditionalDayResponse } from '../api/types'
import { LAYER_LABEL } from '../lib/calendarLayers'
import { REFERENCE_LINE, sectionReference } from '../lib/massText'
import { MassHeader, MassSection, READING_TEXT, type MassDetail } from './mass/MassLayout'

/** Missa do dia no Missal de 1962, no mesmo desenho da do missal atual
 * (CurrentMass): quadro do dia (classe, cor, camada própria, comemorações,
 * estação, festas impedidas, partes da Missa) e um card por parte, em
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

const MUTED = 'text-neutral-500 dark:text-neutral-400'

export function TraditionalMass({ day }: { day: TraditionalDayResponse }) {
  const [showLatin, setShowLatin] = useState(readShowLatin)
  const { celebration, universal } = day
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

  const details: MassDetail[] = []
  if (fromLayer) {
    details.push({
      label: 'No calendário universal',
      value: (
        <>
          {universal.name} <span className={MUTED}>· {universal.rankLabel}</span>
        </>
      ),
    })
  }
  for (const feast of otherLayerFeasts) {
    details.push({
      label: LAYER_LABEL[feast.layer],
      value: (
        <>
          {feast.name} <span className={MUTED}>· {feast.rankLabel}</span>
          {!feast.prevails && <span className={MUTED}> — impedida neste dia</span>}
          {feast.transferredFrom && <span className={MUTED}> — transferida de {formatIsoDate(feast.transferredFrom)}</span>}
        </>
      ),
    })
  }
  if (day.commemorations.length > 0) details.push({ label: 'Comemoração', value: day.commemorations.join(' · ') })
  if (day.station) details.push({ label: 'Estação', value: day.station.replace(/^Estação\s*(em|:)?\s*/i, '') })
  if (day.impeded.length > 0) details.push({ label: 'Impedida neste dia', value: day.impeded.join(' · ') })

  return (
    <section id="missa-1962" aria-labelledby="missa-1962-titulo" className="flex flex-col gap-4">
      <MassHeader
        titleId="missa-1962-titulo"
        missalLabel="Missal de 1962"
        title={celebration.name}
        color={celebration.colors[0] ?? 'Branco'}
        grade={celebration.rankLabel}
        highlight={fromLayer ? LAYER_LABEL[celebration.layer] : undefined}
        details={details}
        note={day.textsNote ?? undefined}
        parts={day.sections.map((section) => ({ id: `missa-${section.id}`, label: section.label }))}
        action={
          day.sections.length > 0 && (
            <button
              type="button"
              aria-pressed={showLatin}
              onClick={toggleLatin}
              className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-neutral-600 transition hover:bg-black/5 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
            >
              {showLatin ? 'Esconder o latim' : 'Mostrar o latim ao lado'}
            </button>
          )
        }
      />

      {day.sections.map((section) => {
        const reference = sectionReference(section)
        return (
          <MassSection
            key={section.id}
            id={`missa-${section.id}`}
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
    </section>
  )
}
