import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MonthCalendarDayResponse, TraditionalMonthDayResponse } from '../api/types'
import { LAYER_SHORT_LABEL } from '../lib/calendarLayers'
import { addDays, todayISO } from '../lib/date'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { parseLiturgicalTitle } from '../lib/liturgicalTitle'
import { findSegment, getLiturgicalYear, type Missal } from '../lib/liturgicalYear'
import { useUpcomingDays, type UpcomingDay } from '../hooks/useUpcomingDays'

/** "Os próximos dias", como no Ordo: uma faixa com os 7 dias seguintes ao
 * dia exibido — número, dia da semana, celebração e grau, com uma barra na
 * cor litúrgica. Clicar num card abre aquele dia.
 *
 * Dias sem dado real na API (placeholder "Feria do dia") não aparecem como
 * se fossem dado: mostram o tempo litúrgico calculado localmente e a
 * etiqueta "prévia"; se a cor vier verde mas o tempo não for verde
 * (Advento, Quaresma, Natal, Páscoa), usa a cor do tempo.
 *
 * No missal de 1962 (`missal="1962"`) os dias vêm do calendário de 1962:
 * celebração, classe e a camada própria (Brasil/FSSPX) quando é dela. */

const WEEKDAY_SHORT = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })

interface DayView {
  date: string
  dayNumber: number
  weekday: string
  name: string
  detail?: string
  colorHex: string
  isPreview: boolean
}

function toView1962(day: TraditionalMonthDayResponse): DayView {
  const [year, month, dayOfMonth] = day.date.split('-').map(Number)
  const dateObj = new Date(Date.UTC(year, month - 1, dayOfMonth))
  const { celebration } = day
  const layer = celebration.layer === 'universal' ? '' : ` · ${LAYER_SHORT_LABEL[celebration.layer]}`
  return {
    date: day.date,
    dayNumber: dayOfMonth,
    weekday: WEEKDAY_SHORT.format(dateObj).replace('.', ''),
    name: celebration.name,
    detail: `${celebration.rankLabel}${layer}`,
    colorHex: getLiturgicalColorTheme(celebration.colors[0] ?? 'Branco').hex,
    isPreview: false,
  }
}

function toView(entry: UpcomingDay): DayView {
  return entry.missal === '1962' ? toView1962(entry.day) : toViewCurrent(entry.day)
}

function toViewCurrent(day: MonthCalendarDayResponse): DayView {
  const [year, month, dayOfMonth] = day.date.split('-').map(Number)
  const dateObj = new Date(Date.UTC(year, month - 1, dayOfMonth))
  const parsed = parseLiturgicalTitle(day.liturgicalTitle)
  const weekday = WEEKDAY_SHORT.format(dateObj).replace('.', '')
  let color = day.liturgicalColor

  if (parsed.isPlaceholder) {
    const segment = findSegment(getLiturgicalYear(day.date, 'novo'), day.date)
    if (segment && color === 'Verde' && segment.color !== 'Verde') color = segment.color
    return {
      date: day.date,
      dayNumber: dayOfMonth,
      weekday,
      name: segment?.name ?? 'Féria',
      colorHex: getLiturgicalColorTheme(color).hex,
      isPreview: true,
    }
  }

  return {
    date: day.date,
    dayNumber: dayOfMonth,
    weekday,
    name: parsed.name,
    detail: parsed.grade ?? (dateObj.getUTCDay() === 0 ? 'Domingo' : undefined),
    colorHex: getLiturgicalColorTheme(color).hex,
    isPreview: false,
  }
}

export function UpcomingDays({ date, missal = 'novo' }: { date: string; missal?: Missal }) {
  const navigate = useNavigate()
  const scroller = useRef<HTMLDivElement>(null)
  const { days, loading, error, retry } = useUpcomingDays(date, missal)
  const tomorrow = addDays(todayISO(), 1)

  const scrollBy = (direction: 1 | -1) =>
    scroller.current?.scrollBy({ left: direction * scroller.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <section aria-labelledby="proximos-dias-titulo" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="proximos-dias-titulo" className="text-xs font-semibold tracking-[0.18em] text-amber-700 uppercase dark:text-amber-400">
          Os próximos dias
        </h2>
        <div className="flex gap-1">
          <button type="button" aria-label="Rolar para trás" onClick={() => scrollBy(-1)} className={NAV_BUTTON}>
            ‹
          </button>
          <button type="button" aria-label="Rolar para frente" onClick={() => scrollBy(1)} className={NAV_BUTTON}>
            ›
          </button>
        </div>
      </div>

      {error && !loading ? (
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Não foi possível carregar os próximos dias.{' '}
          <button type="button" onClick={retry} className="font-semibold text-amber-700 underline decoration-dotted underline-offset-4 dark:text-amber-400">
            Tentar novamente
          </button>
        </p>
      ) : (
        <div
          ref={scroller}
          className="grid snap-x snap-mandatory auto-cols-[minmax(150px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]"
        >
          {loading || !days
            ? Array.from({ length: 7 }, (_, index) => (
                <div key={index} aria-hidden="true" className={`${CARD} h-40 animate-pulse`} />
              ))
            : days.map(toView).map((view) => (
                <button
                  key={view.date}
                  type="button"
                  onClick={() => navigate(`/dia/${view.date}`)}
                  className={`${CARD} snap-start text-left transition hover:border-amber-600/50 hover:bg-black/[0.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-white/[0.03]`}
                >
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: view.colorHex }} />
                  <span className="flex items-baseline gap-1.5">
                    <span className="font-serif-reading text-3xl leading-none text-neutral-900 dark:text-neutral-50">{view.dayNumber}</span>
                    <span className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">{view.weekday}</span>
                    {view.date === tomorrow && (
                      <span className="ml-auto text-[10px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-400">Amanhã</span>
                    )}
                  </span>
                  <span className="mt-2 line-clamp-3 font-serif-reading text-base leading-snug text-neutral-900 dark:text-neutral-50">{view.name}</span>
                  {view.isPreview ? (
                    <span className="mt-auto pt-2 text-xs text-neutral-500 italic dark:text-neutral-400">prévia</span>
                  ) : (
                    view.detail && <span className="mt-auto pt-2 text-xs text-neutral-500 dark:text-neutral-400">{view.detail}</span>
                  )}
                </button>
              ))}
        </div>
      )}
    </section>
  )
}

const CARD =
  'relative flex min-h-40 flex-col overflow-hidden rounded-xl border border-black/5 bg-white px-4 pt-5 pb-3 shadow-sm dark:border-white/10 dark:bg-neutral-900'

const NAV_BUTTON =
  'flex h-8 w-8 items-center justify-center rounded-full text-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-50'
