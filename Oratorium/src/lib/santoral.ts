import { todayISO } from './date'

/** Próxima data (a partir de hoje) em que a festa cai — 29/02 vai para o próximo ano bissexto. */
export function nextOccurrence(monthDay: string, today = todayISO()): string {
  let year = Number(today.slice(0, 4))
  if (`${year}-${monthDay}` < today) year += 1
  if (monthDay === '02-29') {
    while (!(year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0))) year += 1
  }
  return `${year}-${monthDay}`
}
