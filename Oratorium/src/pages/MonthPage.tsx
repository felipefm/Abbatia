import { Link, Navigate, useParams } from 'react-router-dom'
import { apiUrl } from '../api/client'
import type { LiturgicalColor, MonthCalendarDayResponse, TraditionalMonthDayResponse } from '../api/types'
import { MissalToggle } from '../components/MissalToggle'
import { useMissal } from '../hooks/useMissal'
import { useMonthCalendar } from '../hooks/useMonthCalendar'
import { useTraditionalMonth } from '../hooks/useTraditional'
import { LAYER_SHORT_LABEL } from '../lib/calendarLayers'
import { todayISO } from '../lib/date'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { parseLiturgicalTitle } from '../lib/liturgicalTitle'
import { findSegment, getLiturgicalYear } from '../lib/liturgicalYear'

/** "O mês" (Fase 5, como a página do Ordo): todos os dias do mês, cada um
 * com a celebração no missal atual e no de 1962 lado a lado — cor, grau ou
 * classe, e a camada própria (Brasil/FSSPX) quando é dela. O missal
 * escolhido vem primeiro e dá a cor da barra. Rota: /mes/AAAA-MM. */

const MONTH_LABEL = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const WEEKDAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })

const YEAR_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/

function shiftMonth(year: number, month: number, delta: number): string {
  const total = year * 12 + (month - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

interface Entry {
  name: string
  detail?: string
  color?: LiturgicalColor
  preview?: boolean
}

function currentEntry(day: MonthCalendarDayResponse | undefined, iso: string): Entry | undefined {
  if (!day) return undefined
  const parsed = parseLiturgicalTitle(day.liturgicalTitle)
  if (parsed.isPlaceholder) {
    // Sem dado real: mostra o tempo calculado localmente, marcado como prévia.
    const segment = findSegment(getLiturgicalYear(iso, 'novo'), iso)
    return { name: segment?.name ?? 'Féria', color: segment?.color, preview: true }
  }
  const isSunday = new Date(`${iso}T00:00:00Z`).getUTCDay() === 0
  return { name: parsed.name, detail: parsed.grade ?? (isSunday ? 'Domingo' : undefined), color: day.liturgicalColor }
}

function traditionalEntry(day: TraditionalMonthDayResponse | undefined): Entry | undefined {
  if (!day) return undefined
  const { celebration } = day
  const layer = celebration.layer === 'universal' ? '' : ` · ${LAYER_SHORT_LABEL[celebration.layer]}`
  return { name: celebration.name, detail: `${celebration.rankLabel}${layer}`, color: celebration.colors[0] }
}

function EntryCell({ heading, entry, loading, failed, primary }: { heading: string; entry?: Entry; loading: boolean; failed: boolean; primary: boolean }) {
  return (
    <div className={primary ? '' : 'text-neutral-500 dark:text-neutral-400'}>
      <p className="text-[10px] font-semibold tracking-widest text-neutral-400 uppercase sm:hidden dark:text-neutral-500">{heading}</p>
      {entry ? (
        <>
          <p className={`flex items-center gap-1.5 leading-snug ${primary ? 'font-serif-reading text-base text-neutral-900 dark:text-neutral-50' : 'text-sm'}`}>
            {entry.color && !primary && (
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: getLiturgicalColorTheme(entry.color).hex }} />
            )}
            {entry.name}
          </p>
          {(entry.detail || entry.preview) && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">{entry.preview ? <em>prévia</em> : entry.detail}</p>
          )}
        </>
      ) : (
        <p className="text-sm text-neutral-400 dark:text-neutral-500">{loading ? '⋯' : failed ? 'indisponível' : '—'}</p>
      )}
    </div>
  )
}

export function MonthPage() {
  const { yearMonth } = useParams<{ yearMonth: string }>()
  const [missal] = useMissal()
  const match = yearMonth?.match(YEAR_MONTH)
  const year = match ? Number(match[1]) : 0
  const month = match ? Number(match[2]) : 0

  const current = useMonthCalendar(year || 2000, month || 1)
  const traditional = useTraditionalMonth(year, month, match !== null && match !== undefined)

  if (!match) return <Navigate to={`/mes/${todayISO().slice(0, 7)}`} replace />

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const currentByDate = new Map(current.data?.days.map((day) => [day.date, day]))
  const traditionalByDate = new Map(traditional.data?.days.map((day) => [day.date, day]))
  const today = todayISO()
  // "dezembro de 2026" -> "Dezembro de 2026" (o `capitalize` do CSS faria "Dezembro De 2026").
  const monthText = MONTH_LABEL.format(new Date(Date.UTC(year, month - 1, 1)))
  const label = monthText.charAt(0).toUpperCase() + monthText.slice(1)

  const columns = [
    { missal: 'novo' as const, heading: 'Missal atual', state: current },
    { missal: '1962' as const, heading: 'Missal de 1962', state: traditional },
  ]
  if (missal === '1962') columns.reverse()

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link to={`/mes/${shiftMonth(year, month, -1)}`} aria-label="Mês anterior" className={NAV}>
            ‹
          </Link>
          <h1 className="font-serif-reading text-2xl text-neutral-900 dark:text-neutral-50">{label}</h1>
          <Link to={`/mes/${shiftMonth(year, month, 1)}`} aria-label="Próximo mês" className={NAV}>
            ›
          </Link>
        </div>
        <MissalToggle label="Missal em destaque" />
      </header>

      <div className="mt-4 hidden grid-cols-[4rem_1fr_1fr] gap-4 px-4 text-xs font-semibold tracking-widest text-neutral-500 uppercase sm:grid dark:text-neutral-400">
        <span />
        <span>{columns[0].heading}</span>
        <span>{columns[1].heading}</span>
      </div>

      <ol className="mt-2 flex flex-col gap-2" aria-label={`Dias de ${label}`}>
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1
          const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const entries = {
            novo: currentEntry(currentByDate.get(iso), iso),
            '1962': traditionalEntry(traditionalByDate.get(iso)),
          }
          const barColor = entries[columns[0].missal]?.color
          const weekday = WEEKDAY.format(new Date(Date.UTC(year, month - 1, day))).replace('.', '')
          const isSunday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 0

          return (
            <li key={iso}>
              <Link
                to={`/dia/${iso}`}
                className={`relative grid grid-cols-[3rem_1fr] gap-x-3 gap-y-2 overflow-hidden rounded-xl border bg-white py-3 pr-4 pl-5 shadow-sm transition hover:border-amber-600/50 sm:grid-cols-[4rem_1fr_1fr] sm:gap-4 dark:bg-neutral-900 ${
                  iso === today ? 'border-amber-600/60' : 'border-black/5 dark:border-white/10'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: barColor ? getLiturgicalColorTheme(barColor).hex : 'transparent' }}
                />
                <span className="row-span-2 flex flex-col sm:row-span-1">
                  <span className={`font-serif-reading text-2xl leading-none ${isSunday ? 'text-amber-700 dark:text-amber-400' : 'text-neutral-900 dark:text-neutral-50'}`}>
                    {day}
                  </span>
                  <span className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">{weekday}</span>
                  {iso === today && <span className="text-[10px] font-semibold text-amber-700 uppercase dark:text-amber-400">hoje</span>}
                </span>
                {columns.map((column, position) => (
                  <EntryCell
                    key={column.missal}
                    heading={column.heading}
                    entry={entries[column.missal]}
                    loading={column.state.loading}
                    failed={column.state.error !== null}
                    primary={position === 0}
                  />
                ))}
              </Link>
            </li>
          )
        })}
      </ol>

      <CalendarExport />
    </div>
  )
}

/** Exportar / assinar o calendário (iCal), nos dois missais. "Assinar" usa
 * webcal://, que abre o app de calendário do aparelho e mantém a agenda
 * atualizada sozinha; "Baixar" entrega o arquivo .ics. */
function CalendarExport() {
  const feeds = [
    { rito: 'atual', label: 'Missal atual' },
    { rito: '1962', label: 'Missal de 1962' },
  ]
  return (
    <section aria-labelledby="exportar-titulo" className="mt-8 rounded-2xl border border-black/5 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-neutral-900">
      <h2 id="exportar-titulo" className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">
        Exportar / assinar o calendário
      </h2>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        Um evento por dia, do mês passado até um ano à frente, no app de calendário (Google, Apple, Outlook). Assinando, a agenda se atualiza sozinha.
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {feeds.map((feed) => {
          const url = apiUrl(`/api/calendario/${feed.rito}.ics`)
          return (
            <li key={feed.rito} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="w-32 font-semibold text-neutral-800 dark:text-neutral-100">{feed.label}</span>
              <a href={url.replace(/^https?:/, 'webcal:')} className={EXPORT_LINK}>
                Assinar
              </a>
              <a href={url} download className={EXPORT_LINK}>
                Baixar .ics
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const EXPORT_LINK = 'font-semibold text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400'

const NAV =
  'flex h-9 w-9 items-center justify-center rounded-full text-xl text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-50'
