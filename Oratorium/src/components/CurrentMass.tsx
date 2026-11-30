import type { DevotionalResponse } from '../api/types'
import { parseLiturgicalTitle } from '../lib/liturgicalTitle'
import { currentMassParts } from '../lib/massParts'
import { READING_TYPE_LABEL } from '../lib/readingLabels'
import { MassHeader, MassSection, READING_TEXT } from './mass/MassLayout'
import { Paragraphs } from './Paragraphs'

/** Missa do dia no missal atual, no mesmo desenho da de 1962
 * (TraditionalMass): quadro do dia (celebração, cor, grau, partes) e um card
 * por parte — as leituras, a homilia do Papa (quando houve) e o santo do dia. */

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

      {homily && (
        <MassSection id="homily" eyebrow="Homilia do Papa" label={homily.title}>
          {homily.isAwaitingTranslation && (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              Tradução para português ainda pendente — texto exibido no idioma original.
            </p>
          )}
          <Paragraphs text={homily.displayText} className={READING_TEXT} />
          <a
            href={homily.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block text-sm text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400"
          >
            Ver fonte original no vatican.va →
          </a>
        </MassSection>
      )}

      {saint && (
        <MassSection id="saint" eyebrow="Santo do dia" label={saint.name}>
          {saint.imageUrl && <img src={saint.imageUrl} alt={saint.name} loading="lazy" className="mb-4 max-h-72 w-full rounded-xl object-cover" />}
          <Paragraphs text={saint.biography} className={READING_TEXT} />
        </MassSection>
      )}
    </section>
  )
}
