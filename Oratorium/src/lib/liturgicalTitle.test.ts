import { describe, expect, it } from 'vitest'
import { parseLiturgicalTitle } from './liturgicalTitle'

describe('parseLiturgicalTitle', () => {
  it.each([
    ['Santo André, Apóstolo - Festa | Segunda-feira', { name: 'Santo André, Apóstolo', grade: 'Festa', weekday: 'Segunda-feira' }],
    ['Todos os Santos, Solenidade | Domingo', { name: 'Todos os Santos', grade: 'Solenidade', weekday: 'Domingo' }],
    ['São Carlos Borromeu, bispo - Memória | Quarta-feira', { name: 'São Carlos Borromeu, bispo', grade: 'Memória', weekday: 'Quarta-feira' }],
    ['Natal de Nosso Senhor Jesus Cristo - Solenidade | Sexta-feira', { name: 'Natal de Nosso Senhor Jesus Cristo', grade: 'Solenidade' }],
    ['2ª Semana do Advento | Quarta-feira', { name: '2ª Semana do Advento', grade: undefined, weekday: 'Quarta-feira' }],
    ['Quinta-Feira da Semana I do Tempo Comum', { name: 'Quinta-Feira da Semana I do Tempo Comum', grade: undefined, weekday: undefined }],
    ['Santo Ambrósio, bispo e doutor da Igreja', { name: 'Santo Ambrósio, bispo e doutor da Igreja', grade: undefined }],
    ['1º Domingo do Advento', { name: '1º Domingo do Advento', grade: undefined, weekday: undefined }],
    ['São Raimundo - Memória facultativa', { name: 'São Raimundo', grade: 'Memória facultativa' }],
  ])('%s', (title, expected) => {
    expect(parseLiturgicalTitle(title)).toMatchObject({ ...expected, isPlaceholder: false })
  })

  it('reconhece o placeholder "Feria do dia" (dia sem dado real na API)', () => {
    expect(parseLiturgicalTitle('Feria do dia 09/12/2026')).toEqual({ name: 'Feria do dia 09/12/2026', isPlaceholder: true })
  })

  it('não confunde um nome que é só o grau, nem um "|" que não é dia da semana', () => {
    expect(parseLiturgicalTitle('Festa')).toMatchObject({ name: 'Festa', grade: undefined })
    expect(parseLiturgicalTitle('A | B')).toMatchObject({ name: 'A | B', weekday: undefined })
  })
})
