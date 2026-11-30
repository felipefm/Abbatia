/** As Horas do Ofício Divino, na ordem do dia (ids iguais aos da API). */
export const OFFICE_HOURS = [
  { id: 'matinas', label: 'Matinas' },
  { id: 'laudes', label: 'Laudes' },
  { id: 'prima', label: 'Prima' },
  { id: 'terca', label: 'Terça' },
  { id: 'sexta', label: 'Sexta' },
  { id: 'noa', label: 'Noa' },
  { id: 'vesperas', label: 'Vésperas' },
  { id: 'completas', label: 'Completas' },
] as const

export type OfficeHourId = (typeof OFFICE_HOURS)[number]['id']

export function isOfficeHour(value: string | undefined): value is OfficeHourId {
  return OFFICE_HOURS.some((hour) => hour.id === value)
}

/** A Hora que corresponde ao horário (aproximado, como se reza fora do coro). */
export function hourForTime(hours: number): OfficeHourId {
  if (hours < 5) return 'matinas'
  if (hours < 8) return 'laudes'
  if (hours < 9) return 'prima'
  if (hours < 12) return 'terca'
  if (hours < 15) return 'sexta'
  if (hours < 17) return 'noa'
  if (hours < 20) return 'vesperas'
  return 'completas'
}
