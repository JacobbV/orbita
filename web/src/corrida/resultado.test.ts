import { beforeEach, describe, expect, it } from 'vitest'
import { curvaEm, dica, guardar, lerRecordes, pontuar } from './resultado'

describe('pontos', () => {
  it('valem mais em lugar melhor, nível maior e sem ajudas', () => {
    expect(pontuar(1, 'medio', 3, 'linha')).toBe(900)
    expect(pontuar(2, 'medio', 3, 'linha')).toBeLessThan(900)
    expect(pontuar(1, 'dificil', 3, 'linha')).toBeGreaterThan(900)
    expect(pontuar(1, 'medio', 3, 'nenhuma')).toBe(990)
    expect(pontuar(1, 'medio', 3, 'iniciante')).toBe(720)
    expect(pontuar(6, 'facil', 0, 'linha')).toBe(110)
  })
})

describe('dica', () => {
  it('aponta a curva em que o carro mais saiu', () => {
    expect(dica([2, 4, 4], 3, [80, 80, 80])).toContain('curva 4 o carro saiu da pista 2 vezes')
    expect(dica([], 1, [80, 80, 80])).toContain('nível acima')
    expect(dica([], 3, [80, 90, 80])).toContain('ritmo')
    expect(dica([], 3, [90, 80, 81])).toContain('não saiu da pista')
  })
  it('acha a curva pelo lugar na pista', () => {
    expect(curvaEm(130, [100, 500], 1000)).toBe(1)
    expect(curvaEm(480, [100, 500], 1000)).toBe(2)
    expect(curvaEm(20, [100, 500], 1000)).toBe(2)
  })
})

describe('recordes', () => {
  beforeEach(() => localStorage.clear())
  it('guardam as cinco melhores e a volta mais rápida', () => {
    expect(guardar('serra', { pontos: 300, tempo: 250, lugar: 4, nivel: 'medio' }, 80)).toEqual({ volta: true, pontos: true })
    expect(guardar('serra', { pontos: 200, tempo: 240, lugar: 5, nivel: 'medio' }, 82)).toEqual({ volta: false, pontos: false })
    for (let i = 0; i < 6; i++) guardar('serra', { pontos: 400 + i, tempo: 200, lugar: 2, nivel: 'medio' }, 79)
    // Cada pista guarda os seus
    expect(lerRecordes('cidade')).toEqual({ volta: null, corridas: [] })
    const r = lerRecordes('serra')
    expect(r.volta).toBe(79)
    expect(r.corridas.map((c) => c.pontos)).toEqual([405, 404, 403, 402, 401])
  })
})
