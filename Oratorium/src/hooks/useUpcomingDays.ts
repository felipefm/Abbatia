import { useCallback, useEffect, useState } from 'react'
import { getMonthCalendar } from '../api/client'
import type { MonthCalendarDayResponse } from '../api/types'
import { addDays } from '../lib/date'

interface UseUpcomingDaysResult {
  days: MonthCalendarDayResponse[] | null
  loading: boolean
  error: Error | null
  retry: () => void
}

/** Os `count` dias seguintes a `date` (yyyy-MM-dd), com título e cor de cada
 * um. Reaproveita o endpoint do calendário mensal: busca o mês (ou os dois
 * meses, na virada) que cobrem o intervalo, em paralelo. */
export function useUpcomingDays(date: string, count = 7): UseUpcomingDaysResult {
  const [days, setDays] = useState<MonthCalendarDayResponse[] | null>(null)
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

    Promise.all(months.map((ym) => getMonthCalendar(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), controller.signal)))
      .then((responses) => {
        const byDate = new Map(responses.flatMap((response) => response.days).map((day) => [day.date, day]))
        setDays(wanted.map((iso) => byDate.get(iso)).filter((day): day is MonthCalendarDayResponse => day !== undefined))
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err : new Error('Erro desconhecido ao buscar os próximos dias.'))
        setLoading(false)
      })

    return () => controller.abort()
  }, [date, count, retryToken])

  return { days, loading, error, retry }
}
