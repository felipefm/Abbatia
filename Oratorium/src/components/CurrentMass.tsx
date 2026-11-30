import type { DevotionalResponse } from '../api/types'
import { parseLiturgicalTitle } from '../lib/liturgicalTitle'
import { currentMassParts } from '../lib/massParts'
import { READING_TYPE_LABEL } from '../lib/readingLabels'
import { MassHeader, MassSection, READING_TEXT } from './mass/MassLayout'
import { Paragraphs } from './Paragraphs'
import { PopeSection } from './PopeSection'

/** Missa do dia no missal atual, no mesmo desenho da de 1962
 * (TraditionalMass): quadro do dia (celebração, cor, grau, partes) e um card
 * por parte — as leituras, os textos do Papa no dia (PopeSection) e o santo do dia. */

interface CurrentMassProps {
  devotional: DevotionalResponse
  /** Nome do tempo litúrgico, para dias sem título real ("Feria do dia"). */
  seasonName?: string
}

export function CurrentMass({ devotional, seasonName }: CurrentMassProps) {
  const parsed = parseLiturgicalTitle(devotional.liturgicalTitle)
  const isSunday = new Date(`${devotional.date}T00:00:00Z`).getUTCDay() === 0
  const title = parsed.isPlaceholder ? (seasonName ?? 'Féria') : parsed.name
  const grade = parsed.isPlaceholder ? undefined : (parsed.grade ?? (isSunday ? 'Domingo' : undefined))
  const { homily, saint } = devotional

  return (
    <section id="missa-atual" aria-labelledby="missa-atual-titulo" className="flex flex-col gap-4">
      <MassHeader
        titleId="missa-atual-titulo"
        missalLabel="Missal atual"
        title={title}
        color={devotional.liturgicalColor}
        grade={grade}
        details={saint ? [{ label: 'Santo do dia', value: saint.name }] : []}
        parts={currentMassParts(devotional)}
      />

      <div id="readings" className="flex flex-col gap-4">
        {devotional.readings.map((reading) => (
          <MassSection key={reading.type} id={`leitura-${reading.type}`} label={READING_TYPE_LABEL[reading.type]} reference={reading.reference}>
            <Paragraphs text={reading.text} highlightVerseNumbers className={READING_TEXT} />
          </MassSection>
        ))}
      </div>

      {/* Textos do Papa no dia (Vatican-Scraper); a homilia antiga do banco fica de reserva. */}
      <PopeSection date={devotional.date} fallbackHomily={homily} />


      {saint && (
        <MassSection id="saint" eyebrow="Santo do dia" label={saint.name}>
          {saint.imageUrl && <img src={saint.imageUrl} alt={saint.name} loading="lazy" className="mb-4 max-h-72 w-full rounded-xl object-cover" />}
          <Paragraphs text={saint.biography} className={READING_TEXT} />
        </MassSection>
      )}
    </section>
  )
}
