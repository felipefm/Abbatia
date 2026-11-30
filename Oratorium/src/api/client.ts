import type {
  ApiErrorBody,
  MartyrologyResponse,
  OfficeHourResponse,
  PapaDayResponse,
  DevotionalResponse,
  DiaryEntryResponse,
  MonthCalendarResponse,
  TraditionalDayResponse,
  SantoralEntryResponse,
  TraditionalMonthResponse,
  TraditionalVotiveListItemResponse,
  TraditionalVotiveResponse,
} from './types'

// Ordem de prioridade: configuração de RUNTIME (window.__ORATORIUM_CONFIG__,
// injetada pelo container Docker via public/env-config.js) > variável de
// BUILD-TIME do Vite (import.meta.env.VITE_API_BASE_URL, usada em dev local)
// > valor padrão. Ver env.d.ts para o porquê dessa camada de runtime existir.
const API_BASE_URL = (
  window.__ORATORIUM_CONFIG__?.apiBaseUrl ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:8110'
).replace(/\/$/, '')

/** Endereço completo de um caminho da API (para links: downloads, iCal). */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface RequestOptions {
  method?: 'GET' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null
    throw new ApiError(response.status, body?.erro ?? `Falha ao consultar a API (status ${response.status}).`)
  }

  // DELETE bem-sucedido devolve 204 sem corpo — não dá pra chamar
  // response.json() nesse caso (o body está vazio, o parse falharia).
  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

export function getDevotionalToday(signal?: AbortSignal): Promise<DevotionalResponse> {
  return request<DevotionalResponse>('/api/devotional/today', { signal })
}

export function getDevotionalByDate(date: string, signal?: AbortSignal): Promise<DevotionalResponse> {
  return request<DevotionalResponse>(`/api/devotional/${date}`, { signal })
}

export function getMonthCalendar(year: number, month: number, signal?: AbortSignal): Promise<MonthCalendarResponse> {
  return request<MonthCalendarResponse>(`/api/devotional/calendar/${year}/${month}`, { signal })
}

export function getDiaryEntry(date: string, signal?: AbortSignal): Promise<DiaryEntryResponse> {
  return request<DiaryEntryResponse>(`/api/diary/${date}`, { signal })
}

export function saveDiaryEntry(date: string, text: string, signal?: AbortSignal): Promise<DiaryEntryResponse> {
  return request<DiaryEntryResponse>(`/api/diary/${date}`, { method: 'PUT', body: { text }, signal })
}

/** Dia no calendário de 1962, com a Missa em português e latim. */
export function getTraditionalDay(date: string, signal?: AbortSignal): Promise<TraditionalDayResponse> {
  return request<TraditionalDayResponse>(`/api/tradicional/${date}`, { signal })
}

/** O Papa no dia: homilia, Angelus, audiência e (se ligado) o magistério sobre o Evangelho. */
export function getPapaDay(date: string, signal?: AbortSignal): Promise<PapaDayResponse> {
  return request<PapaDayResponse>(`/api/papa/${date}`, { signal })
}

/** Uma Hora do Ofício Divino (matinas, laudes, prima, terca, sexta, noa, vesperas, completas). */
export function getOfficeHour(date: string, hour: string, signal?: AbortSignal): Promise<OfficeHourResponse> {
  return request<OfficeHourResponse>(`/api/tradicional/oficio/${date}/${hour}`, { signal })
}

/** Martirológio Romano (1962) dos santos do dia. */
export function getMartyrology(date: string, signal?: AbortSignal): Promise<MartyrologyResponse> {
  return request<MartyrologyResponse>(`/api/tradicional/martirologio/${date}`, { signal })
}

/** Santoral de 1962 (festas fixas do universal e das camadas Brasil/FSSPX). */
export function getSantoral(signal?: AbortSignal): Promise<SantoralEntryResponse[]> {
  return request<SantoralEntryResponse[]>('/api/tradicional/santoral', { signal })
}

/** Missas votivas do Missal de 1962 e a Missa de defuntos. */
export function getTraditionalVotives(signal?: AbortSignal): Promise<TraditionalVotiveListItemResponse[]> {
  return request<TraditionalVotiveListItemResponse[]>('/api/tradicional/votivas', { signal })
}

/** Textos de uma Missa votiva (ou das três Missas de defuntos). */
export function getTraditionalVotive(id: string, signal?: AbortSignal): Promise<TraditionalVotiveResponse> {
  return request<TraditionalVotiveResponse>(`/api/tradicional/votivas/${encodeURIComponent(id)}`, { signal })
}

/** Celebração de cada dia de um mês no calendário de 1962 (sem os textos). */
export function getTraditionalMonth(year: number, month: number, signal?: AbortSignal): Promise<TraditionalMonthResponse> {
  return request<TraditionalMonthResponse>(`/api/tradicional/calendario/${year}/${month}`, { signal })
}
