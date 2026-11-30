import { getMartyrology, getOfficeHour, getSantoral, getTraditionalDay, getTraditionalMonth, getTraditionalVotive, getTraditionalVotives } from '../api/client'
import type { MartyrologyResponse, OfficeHourResponse, SantoralEntryResponse, TraditionalDayResponse, TraditionalMonthResponse, TraditionalVotiveListItemResponse, TraditionalVotiveResponse } from '../api/types'
import { useApi, type UseApiResult } from './useApi'

/** Dia no calendário de 1962 (celebração + Missa em português e latim). */
export function useTraditionalDay(date: string): UseApiResult<TraditionalDayResponse> {
  return useApi(date, (signal) => getTraditionalDay(date, signal))
}

/** Celebração de cada dia do mês no calendário de 1962. `enabled = false` não busca nada. */
export function useTraditionalMonth(year: number, month: number, enabled = true): UseApiResult<TraditionalMonthResponse> {
  return useApi(enabled ? `${year}-${month}` : null, (signal) => getTraditionalMonth(year, month, signal))
}

/** Lista das Missas votivas e de defuntos. */
export function useTraditionalVotives(): UseApiResult<TraditionalVotiveListItemResponse[]> {
  return useApi('votivas', (signal) => getTraditionalVotives(signal))
}

/** Uma Missa votiva (ou as de defuntos); `id` indefinido não busca nada. */
export function useTraditionalVotive(id: string | undefined): UseApiResult<TraditionalVotiveResponse> {
  return useApi(id ?? null, (signal) => getTraditionalVotive(id!, signal))
}

/** Santoral de 1962 inteiro (≈350 festas; pequeno o bastante para filtrar no navegador). */
export function useSantoral(): UseApiResult<SantoralEntryResponse[]> {
  return useApi('santoral', (signal) => getSantoral(signal))
}

/** Martirológio dos santos do dia; `enabled = false` não busca nada. */
export function useMartyrology(date: string, enabled = true): UseApiResult<MartyrologyResponse> {
  return useApi(enabled ? `martirologio-${date}` : null, (signal) => getMartyrology(date, signal))
}

/** Uma Hora do Ofício Divino. */
export function useOfficeHour(date: string, hour: string): UseApiResult<OfficeHourResponse> {
  return useApi(`oficio-${date}-${hour}`, (signal) => getOfficeHour(date, hour, signal))
}
