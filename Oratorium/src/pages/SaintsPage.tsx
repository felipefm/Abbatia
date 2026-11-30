import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { SantoralEntryResponse } from '../api/types'
import { ErrorState, LoadingState } from '../components/StatusStates'
import { useSantoral } from '../hooks/useTraditional'
import { LAYER_LABEL } from '../lib/calendarLayers'
import { todayISO } from '../lib/date'
import { nextOccurrence } from '../lib/santoral'

/** Santos (Fase 5, como no Ordo): o santoral de 1962 em português em três
 * vistas — por data (um mês de cada vez), índice (A–Z, com busca) e Nossa
 * Senhora. Cada festa leva ao dia dela no missal de 1962 (a próxima vez que
 * cai, a partir de hoje). A vista fica na URL (?ver=indice). */

type View = 'data' | 'indice' | 'nossa-senhora'

const VIEWS: Array<{ id: View; label: string }> = [
  { id: 'data', label: 'Por data' },
  { id: 'indice', label: 'Índice' },
  { id: 'nossa-senhora', label: 'Nossa Senhora' },
]

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

function dayLabel(monthDay: string): string {
  const [month, day] = monthDay.split('-').map(Number)
  return `${day} de ${MONTHS[month - 1]}`
}

/** Comparação sem acentos e sem o prefixo "São/Santo/Santa/S." — o índice ordena pelo nome do santo. */
function sortKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^(Sao|Santo|Santa|Santos|Santas|SS?\.|S\. S\.|Beatos?|Beata)\s+/i, '')
    .toLowerCase()
}

function fullName(entry: SantoralEntryResponse): string {
  return entry.title ? `${entry.name}, ${entry.title}` : entry.name
}

function EntryRow({ entry, showDate }: { entry: SantoralEntryResponse; showDate: boolean }) {
  return (
    <li>
      <Link
        to={`/dia/${nextOccurrence(entry.monthDay)}?rito=1962`}
        className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-lg px-3 py-2 transition hover:bg-black/5 dark:hover:bg-white/5"
      >
        {showDate && <span className="w-28 shrink-0 text-sm text-neutral-500 dark:text-neutral-400">{dayLabel(entry.monthDay)}</span>}
        <span className={`font-serif-reading leading-snug ${entry.kind === 'festa' ? 'text-base text-neutral-900 dark:text-neutral-50' : 'text-sm text-neutral-600 dark:text-neutral-400'}`}>
          {fullName(entry)}
        </span>
        {entry.kind === 'comemoração' && <span className="text-xs text-neutral-500 italic dark:text-neutral-400">comemoração</span>}
        {entry.layer !== 'universal' && (
          <span className="rounded-full border border-amber-600/40 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            {LAYER_LABEL[entry.layer]}
          </span>
        )}
      </Link>
    </li>
  )
}

export function SaintsPage() {
  const { data, loading, error, retry } = useSantoral()
  const [params, setParams] = useSearchParams()
  const view = (VIEWS.find((item) => item.id === params.get('ver'))?.id ?? 'data') as View
  const [month, setMonth] = useState(() => Number(todayISO().slice(5, 7)))
  const [query, setQuery] = useState('')

  const indexEntries = useMemo(() => {
    if (!data) return []
    const needle = sortKey(query.trim())
    return [...data]
      .filter((entry) => !needle || sortKey(fullName(entry)).includes(needle) || entry.name.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name), 'pt-BR') || a.monthDay.localeCompare(b.monthDay))
  }, [data, query])

  const chooseView = (next: View) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next === 'data') updated.delete('ver')
        else updated.set('ver', next)
        return updated
      },
      { replace: true },
    )

  const monthPrefix = `${String(month).padStart(2, '0')}-`
  const byMonth = data?.filter((entry) => entry.monthDay.startsWith(monthPrefix)) ?? []
  const days = [...new Set(byMonth.map((entry) => entry.monthDay))]

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">Missal de 1962</p>
      <h1 className="mt-1 font-serif-reading text-2xl text-neutral-900 dark:text-neutral-50">Santos</h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        O santoral do calendário de 1962, com as festas próprias do Brasil e da FSSPX. Clique numa festa para abrir o dia.
      </p>

      <div role="tablist" aria-label="Vista" className="mt-4 flex flex-wrap gap-1 rounded-full border border-black/10 p-0.5 dark:border-white/10 w-fit">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={view === item.id}
            onClick={() => chooseView(item.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              view === item.id
                ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-neutral-950'
                : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/5'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && <LoadingState slow={false} />}
      {error && !loading && <ErrorState error={error} onRetry={retry} />}

      {data && view === 'data' && (
        <section aria-label="Santos por data" className="mt-4">
          <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            Mês
            <select
              value={month}
              onChange={(event) => setMonth(Number(event.target.value))}
              className="rounded-full border border-black/10 bg-transparent px-3 py-1 text-sm dark:border-white/10 dark:[color-scheme:dark]"
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-3 flex flex-col gap-3">
            {days.map((day) => (
              <div key={day} className="rounded-xl border border-black/5 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-neutral-900">
                <h2 className="px-3 text-xs font-semibold tracking-widest text-neutral-500 uppercase dark:text-neutral-400">{dayLabel(day)}</h2>
                <ul>
                  {byMonth
                    .filter((entry) => entry.monthDay === day)
                    .map((entry) => (
                      <EntryRow key={`${entry.layer}-${entry.name}`} entry={entry} showDate={false} />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {data && view === 'indice' && (
        <section aria-label="Índice dos santos" className="mt-4">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Procurar pelo nome (ex.: Teresa, Inácio, mártir)"
            aria-label="Procurar santo"
            className="w-full rounded-full border border-black/10 bg-transparent px-4 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-white/10"
          />
          <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{indexEntries.length} festas</p>
          <ul className="mt-2 rounded-xl border border-black/5 bg-white p-2 shadow-sm dark:border-white/10 dark:bg-neutral-900">
            {indexEntries.map((entry) => (
              <EntryRow key={`${entry.monthDay}-${entry.layer}-${entry.name}`} entry={entry} showDate />
            ))}
          </ul>
        </section>
      )}

      {data && view === 'nossa-senhora' && (
        <section aria-label="Festas de Nossa Senhora" className="mt-4">
          <ul className="rounded-xl border border-black/5 bg-white p-2 shadow-sm dark:border-white/10 dark:bg-neutral-900">
            {data
              .filter((entry) => entry.isMarian)
              .map((entry) => (
                <EntryRow key={`${entry.monthDay}-${entry.layer}-${entry.name}`} entry={entry} showDate />
              ))}
          </ul>
        </section>
      )}
    </div>
  )
}
