const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function isValidIsoDate(value: string): boolean {
  return ISO_DATE_PATTERN.test(value)
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

/** Soma (ou subtrai, se negativo) dias a uma data "yyyy-MM-dd", em UTC — evita
 * bugs de fuso horário que `new Date(iso)` + `setDate` teria perto da meia-noite. */
export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Distância de `iso` até hoje em palavras ("hoje", "amanhã", "há 3 dias",
 * "em 2 meses", "há 1 ano"…) — para deixar óbvio quando a página está
 * mostrando outro dia que não o de hoje. */
export function relativeDayLabel(iso: string, today: string = todayISO()): string {
  const toUtc = (value: string) => {
    const [year, month, day] = value.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  const diff = Math.round((toUtc(iso) - toUtc(today)) / (1000 * 60 * 60 * 24))
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'amanhã'
  if (diff === -1) return 'ontem'

  const abs = Math.abs(diff)
  const amount =
    abs >= 365
      ? `${Math.floor(abs / 365)} ${Math.floor(abs / 365) === 1 ? 'ano' : 'anos'}`
      : abs >= 60
        ? `${Math.floor(abs / 30)} meses`
        : `${abs} dias`
  return diff > 0 ? `em ${amount}` : `há ${amount}`
}

/** Aceita só datas completas e dentro de um intervalo plausível — o
 * `<input type="date">` do Firefox dispara `change` a cada dígito do ano
 * ("0002", "0020", "0202"…) enquanto a pessoa digita. */
export function isPlausibleDate(iso: string): boolean {
  if (!isValidIsoDate(iso)) return false
  const year = Number(iso.slice(0, 4))
  return year >= 1900 && year <= 2200
}

export function formatLongDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}
