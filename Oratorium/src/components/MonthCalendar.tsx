import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMonthCalendar } from '../hooks/useMonthCalendar'
import { useTraditionalMonth } from '../hooks/useTraditional'
import { LAYER_SHORT_LABEL } from '../lib/calendarLayers'
import type { Missal } from '../lib/liturgicalYear'
import { parseLiturgicalTitle } from '../lib/liturgicalTitle'
import { getLiturgicalColorTheme } from '../lib/liturgicalColor'
import { todayISO } from '../lib/date'

interface MonthCalendarProps {
  /** Data atualmente exibida na página (yyyy-MM-dd) — define o mês inicial
   * mostrado e qual dia aparece destacado. */
  currentDate: string
  /** Missal escolhido: decide a cor de cada dia. O título (dica ao passar o
   * mouse) traz os dois missais. */
  missal?: Missal
}

const WEEKDAY_LABELS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MONTH_FORMATTER = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function parseYearMonth(iso: string): { year: number; month: number } {
  const [year, month] = iso.split('-').map(Number)
  return { year, month }
}

/** Calendário mensal colorido pela cor litúrgica de cada dia — fica na
 * barra lateral esquerda, abaixo do sumário. Serve tanto para navegar entre
 * dias (clicar num dia leva pra /dia/{date}) quanto para ver o ritmo do
 * mês. Escondido no mobile (ver `hidden lg:block` abaixo) — nessa largura
 * a navegação do LiturgicalRing (setas, seletor de data, "Voltar para hoje")
 * já cobre a navegação de data sozinha.
 *
 * Busca o mês nos dois missais: a cor segue o missal escolhido e a dica de
 * cada dia mostra a celebração nos dois. Se o de 1962 falhar, o calendário
 * continua com o missal atual (e vice-versa). */
export function MonthCalendar({ currentDate, missal = 'novo' }: MonthCalendarProps) {
  const navigate = useNavigate()
  const [{ year, month }, setViewDate] = useState(() => parseYearMonth(currentDate))

  // Se o usuário navegar para outro mês por fora do calendário (ex: setas ou
  // input de data do LiturgicalRing, ou "Voltar para hoje"), o calendário acompanha.
  useEffect(() => {
    setViewDate(parseYearMonth(currentDate))
  }, [currentDate])

  const current = useMonthCalendar(year, month)
  const traditional = useTraditionalMonth(year, month)
  const today = todayISO()

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const currentByDate = new Map(current.data?.days.map((day) => [day.date, day]))
  const traditionalByDate = new Map(traditional.data?.days.map((day) => [day.date, day]))
  const chosen = missal === '1962' ? traditional : current
  const loading = chosen.loading && !chosen.data
  const error = current.error && traditional.error

  const goToMonth = (deltaMonths: number) => {
    setViewDate(({ year: y, month: m }) => {
      const total = (y * 12 + (m - 1)) + deltaMonths
      return { year: Math.floor(total / 12), month: (total % 12) + 1 }
    })
  }

  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1))
  const leadingBlanks = firstOfMonth.getUTCDay()
  const monthText = MONTH_FORMATTER.format(firstOfMonth)
  const monthLabel = monthText.charAt(0).toUpperCase() + monthText.slice(1)

  return (
    <div className="hidden rounded-2xl border border-black/5 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900 lg:block">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => goToMonth(-1)}
          aria-label="Mês anterior"
          className="rounded-full px-2 py-1 text-neutral-500 hover:bg-black/5 dark:text-neutral-400 dark:hover:bg-white/5"
        >
          ←
        </button>
        <Link
          to={`/mes/${year}-${String(month).padStart(2, '0')}`}
          title="Abrir o mês inteiro, com os dois missais"
          className="text-sm font-medium text-neutral-700 underline decoration-dotted underline-offset-4 hover:text-amber-700 dark:text-neutral-200 dark:hover:text-amber-400"
        >
          {monthLabel}
        </Link>
        <button
          type="button"
          onClick={() => goToMonth(1)}
          aria-label="Próximo mês"
          className="rounded-full px-2 py-1 text-neutral-500 hover:bg-black/5 dark:text-neutral-400 dark:hover:bg-white/5"
        >
          →
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-xs text-neutral-400 dark:text-neutral-500">
        {WEEKDAY_LABELS.map((label, index) => (
          <span key={index}>{label}</span>
        ))}
      </div>

      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">Não foi possível carregar o calendário.</p>}

      <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
        {Array.from({ length: leadingBlanks }).map((_, index) => (
          <span key={`blank-${index}`} />
        ))}

        {!loading && (current.data || traditional.data) && Array.from({ length: daysInMonth }, (_, index) => {
          const dayNumber = index + 1
          const iso = `${year}-${String(month).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`
          const isToday = iso === today
          const isSelected = iso === currentDate
          const currentDay = currentByDate.get(iso)
          const traditionalDay = traditionalByDate.get(iso)
          const color = missal === '1962' ? traditionalDay?.celebration.colors[0] : currentDay?.liturgicalColor
          const titles = [
            currentDay &&
              !parseLiturgicalTitle(currentDay.liturgicalTitle).isPlaceholder &&
              `Missal atual: ${parseLiturgicalTitle(currentDay.liturgicalTitle).name}`,
            traditionalDay &&
              `Missal de 1962: ${traditionalDay.celebration.name}${
                traditionalDay.celebration.layer === 'universal' ? '' : ` (${LAYER_SHORT_LABEL[traditionalDay.celebration.layer]})`
              }`,
          ].filter(Boolean)
          // Ordem dos títulos: o missal escolhido primeiro.
          if (missal === '1962') titles.reverse()

          return (
            <button
              key={iso}
              type="button"
              title={titles.join('\n')}
              onClick={() => navigate(`/dia/${iso}`)}
              className={`flex flex-col items-center gap-0.5 rounded-lg py-1 text-sm transition hover:bg-black/5 dark:hover:bg-white/5 ${
                isSelected
                  ? 'bg-amber-100 font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'text-neutral-700 dark:text-neutral-300'
              } ${isToday && !isSelected ? 'underline decoration-dotted underline-offset-2' : ''}`}
            >
              {dayNumber}
              <span
                className={`h-1.5 w-1.5 rounded-full ${color ? '' : 'bg-neutral-300 dark:bg-neutral-700'}`}
                style={color ? { backgroundColor: getLiturgicalColorTheme(color).hex } : undefined}
              />
            </button>
          )
        })}

        {loading &&
          Array.from({ length: 7 }).map((_, index) => (
            <span key={`skeleton-${index}`} className="py-1 text-sm text-neutral-300 dark:text-neutral-700">
              ⋯
            </span>
          ))}
      </div>
    </div>
  )
}
