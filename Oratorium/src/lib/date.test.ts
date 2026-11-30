import { describe, expect, it } from 'vitest'
import { isPlausibleDate, relativeDayLabel } from './date'

describe('relativeDayLabel', () => {
  const today = '2026-11-30'

  it.each([
    ['2026-11-30', 'hoje'],
    ['2026-12-01', 'amanhã'],
    ['2026-11-29', 'ontem'],
    ['2026-12-05', 'em 5 dias'],
    ['2026-11-20', 'há 10 dias'],
    ['2027-03-01', 'em 3 meses'],
    ['2025-11-30', 'há 1 ano'],
    ['2023-11-30', 'há 3 anos'],
  ])('%s → %s', (iso, expected) => {
    expect(relativeDayLabel(iso, today)).toBe(expected)
  })
})

describe('isPlausibleDate', () => {
  it('aceita datas completas num intervalo plausível', () => {
    expect(isPlausibleDate('2026-11-30')).toBe(true)
    expect(isPlausibleDate('1962-01-01')).toBe(true)
  })

  it('rejeita anos parciais que o campo de data emite enquanto se digita', () => {
    expect(isPlausibleDate('0002-11-30')).toBe(false)
    expect(isPlausibleDate('0202-11-30')).toBe(false)
    expect(isPlausibleDate('')).toBe(false)
  })
})
