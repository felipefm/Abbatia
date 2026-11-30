import { describe, expect, it } from 'vitest'
import { daysBetween, findSegment, getBaptismOfTheLordBrazil, getLiturgicalYear, type Missal } from './liturgicalYear'

const MISSALS: Missal[] = ['novo', '1962']

function segmentKey(dateIso: string, missal: Missal): string | undefined {
  return findSegment(getLiturgicalYear(dateIso, missal), dateIso)?.key
}

describe('getLiturgicalYear — limites do ano', () => {
  it('o 1º Domingo do Advento abre um ano novo; a véspera ainda é do ano anterior', () => {
    for (const missal of MISSALS) {
      expect(getLiturgicalYear('2026-11-29', missal).start).toBe('2026-11-29')
      expect(getLiturgicalYear('2026-11-28', missal).start).toBe('2025-11-30')
      expect(getLiturgicalYear('2026-11-28', missal).end).toBe('2026-11-28')
    }
  })

  it('cobre Advento em 27/nov e em 3/dez (extremos possíveis)', () => {
    expect(getLiturgicalYear('2022-11-27', 'novo').start).toBe('2022-11-27')
    expect(getLiturgicalYear('2023-12-03', 'novo').start).toBe('2023-12-03')
  })

  it('os tempos são contíguos e cobrem o ano inteiro, sem buracos nem sobreposição', () => {
    for (const missal of MISSALS) {
      for (let year = 2000; year <= 2060; year++) {
        const liturgicalYear = getLiturgicalYear(`${year}-12-25`, missal)
        const { segments } = liturgicalYear

        expect(segments[0].start).toBe(liturgicalYear.start)
        expect(segments[segments.length - 1].end).toBe(liturgicalYear.end)

        let total = 0
        segments.forEach((segment, index) => {
          expect(segment.start <= segment.end, `${missal} ${year} ${segment.key}`).toBe(true)
          if (index > 0) expect(daysBetween(segments[index - 1].end, segment.start)).toBe(1)
          total += daysBetween(segment.start, segment.end) + 1
        })
        expect(total).toBe(liturgicalYear.totalDays)
      }
    }
  })
})

describe('getLiturgicalYear — missal atual', () => {
  it('ano 2026/27 (Páscoa em 28/03/2027)', () => {
    const { segments } = getLiturgicalYear('2026-11-29', 'novo')
    const byKey = Object.fromEntries(segments.map((s) => [s.key, s]))

    expect(byKey.advento).toMatchObject({ start: '2026-11-29', end: '2026-12-24' })
    expect(byKey.natal).toMatchObject({ start: '2026-12-25', end: '2027-01-10' })
    expect(byKey['comum-1']).toMatchObject({ start: '2027-01-11', end: '2027-02-09' })
    expect(byKey.quaresma).toMatchObject({ start: '2027-02-10', end: '2027-03-24' })
    expect(byKey.triduo).toMatchObject({ start: '2027-03-25', end: '2027-03-27' })
    expect(byKey.pascal).toMatchObject({ start: '2027-03-28', end: '2027-05-16' })
    expect(byKey['comum-2']).toMatchObject({ start: '2027-05-17', end: '2027-11-27' })
  })

  it('Batismo do Senhor no Brasil: domingo depois da Epifania, ou segunda se ela cair em 7 ou 8/jan', () => {
    expect(getBaptismOfTheLordBrazil(2027).toISOString().slice(0, 10)).toBe('2027-01-10') // Epifania 03/01
    expect(getBaptismOfTheLordBrazil(2029).toISOString().slice(0, 10)).toBe('2029-01-08') // Epifania 07/01
    expect(getBaptismOfTheLordBrazil(2023).toISOString().slice(0, 10)).toBe('2023-01-09') // Epifania 08/01
  })

  it('identifica o tempo de datas conhecidas', () => {
    expect(segmentKey('2026-11-29', 'novo')).toBe('advento')
    expect(segmentKey('2026-11-28', 'novo')).toBe('comum-2')
    expect(segmentKey('2027-03-26', 'novo')).toBe('triduo') // Sexta-feira Santa
  })
})

describe('getLiturgicalYear — missal de 1962', () => {
  it('ano 2026/27 (Páscoa em 28/03/2027)', () => {
    const { segments } = getLiturgicalYear('2026-11-29', '1962')
    const byKey = Object.fromEntries(segments.map((s) => [s.key, s]))

    expect(byKey.natal).toMatchObject({ start: '2026-12-25', end: '2027-01-13' })
    expect(byKey.epifania).toMatchObject({ start: '2027-01-14', end: '2027-01-23' })
    expect(byKey.septuagesima).toMatchObject({ start: '2027-01-24', end: '2027-02-09' })
    expect(byKey.quaresma).toMatchObject({ start: '2027-02-10', end: '2027-03-27' })
    expect(byKey.pascal).toMatchObject({ start: '2027-03-28', end: '2027-05-15' })
    expect(byKey.pentecostes).toMatchObject({ start: '2027-05-16', end: '2027-05-22' })
    expect(byKey['depois-pentecostes']).toMatchObject({ start: '2027-05-23', end: '2027-11-27' })
  })

  it('Páscoa mais cedo possível (22/03/2285) ainda deixa o tempo depois da Epifania com dias', () => {
    const { segments } = getLiturgicalYear('2284-12-25', '1962')
    const epifania = segments.find((s) => s.key === 'epifania')!
    expect(epifania.start).toBe('2285-01-14')
    expect(epifania.end).toBe('2285-01-17') // Septuagésima em 18/01
  })

  it('não tem Tempo Comum nem Tríduo; tem Septuagésima e Oitava de Pentecostes', () => {
    const keys = getLiturgicalYear('2026-11-29', '1962').segments.map((s) => s.key)
    expect(keys).not.toContain('comum-1')
    expect(keys).not.toContain('triduo')
    expect(keys).toContain('septuagesima')
    expect(keys).toContain('pentecostes')
  })
})
