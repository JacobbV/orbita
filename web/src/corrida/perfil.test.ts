import { describe, expect, it } from 'vitest'
import { comCorrida, limpar, nivelDe } from './perfil'

describe('perfil do piloto', () => {
  it('sobe de nível conforme os pontos, e cada nível pede mais', () => {
    expect(nivelDe(0)).toEqual({ nivel: 1, falta: 1000, parte: 0 })
    expect(nivelDe(999).nivel).toBe(1)
    expect(nivelDe(1000)).toEqual({ nivel: 2, falta: 1500, parte: 0 })
    expect(nivelDe(2499).nivel).toBe(2)
    expect(nivelDe(2500).nivel).toBe(3)
  })
  it('conserta o que estiver estranho no aparelho', () => {
    const p = limpar({ nome: '  um   apelido comprido demais para caber ', numero: 512, cor: 99, pontos: NaN })
    expect(p.nome.length).toBeLessThanOrEqual(16)
    expect(p).toMatchObject({ numero: 99, cor: 5, pontos: 0 })
  })
  it('conta vitória e pódio', () => {
    const p = comCorrida(comCorrida(limpar({}), 1, 700), 4, 200)
    expect(p).toMatchObject({ pontos: 900, corridas: 2, vitorias: 1, podios: 1 })
  })
})
