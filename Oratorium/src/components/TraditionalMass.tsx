import { useState } from 'react'
import type { TraditionalDayResponse } from '../api/types'
import { useShowLatin } from '../hooks/useShowLatin'
import { LAYER_LABEL } from '../lib/calendarLayers'
import { MassHeader, type MassDetail } from './mass/MassLayout'
import { LatinToggle, MassChooser, TraditionalSections } from './mass/TraditionalSections'

/** Missa do dia no Missal de 1962, no mesmo desenho da do missal atual
 * (CurrentMass): quadro do dia (classe, cor, camada própria, comemorações,
 * estação, festas impedidas, partes da Missa) e um card por parte, em
 * português com o latim ao lado.
 *
 * Os textos vêm do Divinum Officium via motor local; seções sem tradução
 * (`latinOnly`) aparecem só em latim, com aviso. Quando uma festa própria
 * (Brasil/FSSPX) prevalece, o motor ainda não tem os textos dela: a API manda
 * `textsNote` e os textos da Missa do universal. Dias com mais de uma Missa
 * (Finados, Natal) ganham um seletor. */

const SHORT_DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return SHORT_DATE.format(new Date(Date.UTC(year, month - 1, day)))
}

const MUTED = 'text-neutral-500 dark:text-neutral-400'

export function TraditionalMass({ day }: { day: TraditionalDayResponse }) {
  const [showLatin, toggleLatin] = useShowLatin()
  const [chosenMass, setChosenMass] = useState(0)
  const { celebration, universal } = day
  const fromLayer = celebration.layer !== 'universal'
  const otherLayerFeasts = day.layerFeasts.filter((feast) => !(feast.prevails && feast.name === celebration.name))

  const masses = [{ title: celebration.name, sections: day.sections }, ...(day.otherMasses ?? [])]
  const shown = masses[Math.min(chosenMass, masses.length - 1)]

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
  if (masses.length > 1) details.push({ label: 'Missa mostrada', value: shown.title })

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
        parts={shown.sections.map((section) => ({ id: `missa-${section.id}`, label: section.label }))}
        action={
          shown.sections.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <MassChooser titles={masses.map((mass) => mass.title)} chosen={chosenMass} onChoose={setChosenMass} />
              <LatinToggle showLatin={showLatin} onToggle={toggleLatin} />
            </div>
          )
        }
      />

      <TraditionalSections sections={shown.sections} showLatin={showLatin} anchorPrefix="missa" />
    </section>
  )
}
