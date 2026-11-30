import { useCallback, useEffect, useState } from 'react'
import type { ApiError } from '../api/client'

export interface UseApiResult<T> {
  data: T | null
  loading: boolean
  error: ApiError | Error | null
  retry: () => void
}

/** Busca genérica com AbortController e retry manual (mesmo formato de
 * useDevotional/useMonthCalendar). `key` identifica o pedido: quando muda, a
 * busca é refeita; `null` desliga a busca. */
export function useApi<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(key !== null)
  const [error, setError] = useState<ApiError | Error | null>(null)
  const [retryToken, setRetryToken] = useState(0)

  const retry = useCallback(() => setRetryToken((token) => token + 1), [])

  useEffect(() => {
    if (key === null) {
      setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    load(controller.signal)
      .then((result) => {
        setData(result)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err : new Error('Erro desconhecido ao consultar a API.'))
        setData(null)
        setLoading(false)
      })

    return () => controller.abort()
    // `load` muda a cada render; quem decide refazer a busca é `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retryToken])

  return { data, loading, error, retry }
}
