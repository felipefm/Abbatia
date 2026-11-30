import { Link, Navigate, useParams } from 'react-router-dom'
import type { OfficeLineResponse } from '../api/types'
import { Card } from '../components/Card'
import { ErrorState, LoadingState } from '../components/StatusStates'
import { useOfficeHour, useTraditionalDay } from '../hooks/useTraditional'
import { addDays, formatLongDate, isValidIsoDate, todayISO } from '../lib/date'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { OFFICE_HOURS, hourForTime, isOfficeHour } from '../lib/officeHours'

/** Ofício do dia (Breviário de 1962), Hora por Hora, em português — latim
 * onde falta tradução. Os textos vêm do motor do Divinum Officium no
 * homelab, já montados segundo as rubricas de 1960. Rota: /oficio/AAAA-MM-DD/hora
 * (sem data/hora: hoje e a Hora do momento). */

const RED = 'text-red-700 dark:text-red-400'

function Line({ line }: { line: OfficeLineResponse }) {
  switch (line.kind) {
    case 'titulo':
      return <p className={`pt-2 text-sm font-semibold tracking-wide ${RED}`}>{line.text}</p>
    case 'rubrica':
      return <p className={`text-sm italic ${RED}`}>{line.text}</p>
    case 'verso':
      return (
        <p className="pl-8 -indent-8">
          <span className={`mr-2 inline-block w-6 text-right text-xs align-baseline ${RED}`}>{line.label}</span>
          {line.text}
        </p>
      )
    default:
      return (
        <p>
          {line.label && <span className={`mr-1.5 font-semibold ${RED}`}>{line.label}</span>}
          {line.text}
        </p>
      )
  }
}

export function OfficePage() {
  const { date, hour } = useParams<{ date?: string; hour?: string }>()

  if (!date || !isValidIsoDate(date) || !isOfficeHour(hour)) {
    const day = date && isValidIsoDate(date) ? date : todayISO()
    return <Navigate to={`/oficio/${day}/${hourForTime(new Date().getHours())}`} replace />
  }
  return <OfficeHourView date={date} hour={hour} />
}

function OfficeHourView({ date, hour }: { date: string; hour: string }) {
  const { data, loading, error, retry } = useOfficeHour(date, hour)
  const day = useTraditionalDay(date)
  const color = day.data?.celebration.colors[0]
  const hourLabel = OFFICE_HOURS.find((item) => item.id === hour)?.label ?? hour

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">Ofício do dia · Breviário de 1962</p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Link to={`/oficio/${addDays(date, -1)}/${hour}`} aria-label="Dia anterior" className={NAV}>
          ‹
        </Link>
        <h1 className="font-serif-reading text-2xl text-neutral-900 dark:text-neutral-50">
          {hourLabel} <span className="text-neutral-500 dark:text-neutral-400">· {formatLongDate(date)}</span>
        </h1>
        <Link to={`/oficio/${addDays(date, 1)}/${hour}`} aria-label="Próximo dia" className={NAV}>
          ›
        </Link>
      </div>
      {day.data && (
        <p className="mt-1 flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
          {color && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getLiturgicalColorTheme(color).hex }} />}
          <Link to={`/dia/${date}?rito=1962`} className="underline decoration-dotted underline-offset-4">
            {day.data.celebration.name}
          </Link>
          <span>· {day.data.celebration.rankLabel}</span>
        </p>
      )}

      <nav aria-label="Horas" className="mt-4 flex flex-wrap gap-1">
        {OFFICE_HOURS.map((item) => (
          <Link
            key={item.id}
            to={`/oficio/${date}/${item.id}`}
            aria-current={item.id === hour ? 'page' : undefined}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              item.id === hour
                ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-neutral-950'
                : 'border border-black/10 text-neutral-600 hover:bg-black/5 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {loading && <LoadingState slow={false} />}
      {error && !loading && <ErrorState error={error} onRetry={retry} />}

      {data && !loading && (
        <div className="mt-4 flex flex-col gap-4">
          {data.sections.map((section, index) => (
            <Card key={index}>
              {section.heading && <h2 className={`font-serif-reading text-lg ${RED}`}>{section.heading}</h2>}
              {section.note && <p className="mt-0.5 text-xs text-neutral-500 italic dark:text-neutral-400">{section.note}</p>}
              <div className={`${section.heading ? 'mt-3' : ''} space-y-1.5 font-serif-reading text-[17px] leading-[1.7] text-neutral-800 dark:text-neutral-200`}>
                {section.lines.map((line, lineIndex) => (
                  <Line key={lineIndex} line={line} />
                ))}
              </div>
            </Card>
          ))}
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Textos do Divinum Officium (rubricas de 1960). Onde ainda não há tradução portuguesa, o texto aparece em latim.
          </p>
        </div>
      )}
    </div>
  )
}

const NAV =
  'flex h-9 w-9 items-center justify-center rounded-full text-xl text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-50'
