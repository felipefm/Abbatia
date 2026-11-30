import { getTraditionalDay, getTraditionalMonth } from '../api/client'
import type { TraditionalDayResponse, TraditionalMonthResponse } from '../api/types'
import { useApi, type UseApiResult } from './useApi'

/** Dia no calendário de 1962 (celebração + Missa em português e latim). */
export function useTraditionalDay(date: string): UseApiResult<TraditionalDayResponse> {
  return useApi(date, (signal) => getTraditionalDay(date, signal))
}

/** Celebração de cada dia do mês no calendário de 1962. `enabled = false` não busca nada. */
export function useTraditionalMonth(year: number, month: number, enabled = true): UseApiResult<TraditionalMonthResponse> {
  return useApi(enabled ? `${year}-${month}` : null, (signal) => getTraditionalMonth(year, month, signal))
}
