import { useCallback, useEffect, useState } from 'react'
import { getMonthCalendar, getTraditionalMonth } from '../api/client'
import type { MonthCalendarDayResponse, TraditionalMonthDayResponse } from '../api/types'
import { addDays } from '../lib/date'
import type { Missal } from '../lib/liturgicalYear'

/** Um dia da faixa, no formato do missal pedido. */
export type UpcomingDay =
  | { missal: 'novo'; day: MonthCalendarDayResponse }
  | { missal: '1962'; day: TraditionalMonthDayResponse }

interface UseUpcomingDaysResult {
  days: UpcomingDay[] | null
  loading: boolean
  error: Error | null
  retry: () => void
}

async function fetchMonth(missal: Missal, year: number, month: number, signal: AbortSignal): Promise<UpcomingDay[]> {
  if (missal === '1962') {
    const response = await getTraditionalMonth(year, month, signal)
    return response.days.map((day) => ({ missal: '1962', day }))
  }
  const response = await getMonthCalendar(year, month, signal)
  return response.days.map((day) => ({ missal: 'novo', day }))
}

/** Os `count` dias seguintes a `date` (yyyy-MM-dd), com título e cor de cada
 * um, no missal pedido. Reaproveita o endpoint do calendário mensal (o do
 * missal atual ou o de 1962): busca o mês (ou os dois meses, na virada) que
 * cobrem o intervalo, em paralelo. */
export function useUpcomingDays(date: string, missal: Missal = 'novo', count = 7): UseUpcomingDaysResult {
  const [days, setDays] = useState<UpcomingDay[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [retryToken, setRetryToken] = useState(0)

  const retry = useCallback(() => setRetryToken((token) => token + 1), [])

  useEffect(() => {
    const wanted = Array.from({ length: count }, (_, index) => addDays(date, index + 1))
    const months = [...new Set(wanted.map((iso) => iso.slice(0, 7)))]
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    Promise.all(months.map((ym) => fetchMonth(missal, Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), controller.signal)))
      .then((responses) => {
        const byDate = new Map(responses.flat().map((entry) => [entry.day.date, entry]))
        setDays(wanted.map((iso) => byDate.get(iso)).filter((entry): entry is UpcomingDay => entry !== undefined))
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err : new Error('Erro desconhecido ao buscar os próximos dias.'))
        setLoading(false)
      })

    return () => controller.abort()
  }, [date, missal, count, retryToken])

  return { days, loading, error, retry }
}
