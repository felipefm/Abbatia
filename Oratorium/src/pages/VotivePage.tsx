import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MassHeader } from '../components/mass/MassLayout'
import { LatinToggle, MassChooser, TraditionalSections } from '../components/mass/TraditionalSections'
import { ErrorState, LoadingState } from '../components/StatusStates'
import { useShowLatin } from '../hooks/useShowLatin'
import { useTraditionalVotive, useTraditionalVotives } from '../hooks/useTraditional'

/** Missas votivas e de defuntos do Missal de 1962 (Fase 5, como no Ordo).
 * /missal/votivas lista as Missas (com quando se usa cada uma);
 * /missal/votivas/:id mostra os textos no mesmo desenho da Missa do dia —
 * a de defuntos traz as três Missas de Finados, com seletor. */

const LINK_CARD =
  'flex flex-col gap-1 rounded-xl border border-black/5 bg-white px-4 py-3 shadow-sm transition hover:border-amber-600/50 dark:border-white/10 dark:bg-neutral-900'

export function VotivePage() {
  const { id } = useParams<{ id?: string }>()
  return <div className="mx-auto max-w-4xl px-4 py-6">{id ? <VotiveMass id={id} /> : <VotiveList />}</div>
}

function VotiveList() {
  const { data, loading, error, retry } = useTraditionalVotives()

  return (
    <section aria-labelledby="votivas-titulo">
      <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">Missal de 1962</p>
      <h1 id="votivas-titulo" className="mt-1 font-serif-reading text-2xl text-neutral-900 dark:text-neutral-50">
        Missas votivas e de defuntos
      </h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        Missas que se podem celebrar por devoção nos dias permitidos pelas rubricas, e a Missa de Requiem.
      </p>

      {loading && <LoadingState slow={false} />}
      {error && !loading && <ErrorState error={error} onRetry={retry} />}

      {data && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {data.map((votive) => (
            <li key={votive.id}>
              <Link to={`/missal/votivas/${votive.id}`} className={LINK_CARD}>
                <span className="font-serif-reading text-base leading-snug text-neutral-900 dark:text-neutral-50">{votive.title}</span>
                {votive.tags.length > 0 && <span className="text-xs text-neutral-500 dark:text-neutral-400">{votive.tags.join(' · ')}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function VotiveMass({ id }: { id: string }) {
  const { data, loading, error, retry } = useTraditionalVotive(id)
  const [showLatin, toggleLatin] = useShowLatin()
  const [chosen, setChosen] = useState(0)

  if (loading) return <LoadingState slow={false} />
  if (error || !data) return <ErrorState error={error ?? new Error('Missa não encontrada.')} onRetry={retry} />

  const shown = data.masses[Math.min(chosen, data.masses.length - 1)]

  return (
    <section aria-labelledby="votiva-titulo" className="flex flex-col gap-4">
      <Link to="/missal/votivas" className="text-sm text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400">
        ← Missas votivas e de defuntos
      </Link>
      <MassHeader
        titleId="votiva-titulo"
        missalLabel="Missal de 1962 · Missa votiva"
        title={data.title}
        color={shown.colors[0]}
        details={[
          ...(data.tags.length > 0 ? [{ label: 'Quando se usa', value: data.tags.join(' · ') }] : []),
          ...(data.masses.length > 1 ? [{ label: 'Missa mostrada', value: shown.title }] : []),
        ]}
        parts={shown.sections.map((section) => ({ id: `votiva-${section.id}`, label: section.label }))}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <MassChooser titles={data.masses.map((mass) => mass.title)} chosen={chosen} onChoose={setChosen} />
            <LatinToggle showLatin={showLatin} onToggle={toggleLatin} />
          </div>
        }
      />
      <TraditionalSections sections={shown.sections} showLatin={showLatin} anchorPrefix="votiva" />
    </section>
  )
}
