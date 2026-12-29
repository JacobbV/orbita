import { beforeEach, describe, expect, it } from 'vitest'
import { guardarCampeonato, lerCampeonato, novoCampeonato, tabela } from './campeonato'
import { NOMES } from './corrida'

describe('campeonato', () => {
  beforeEach(() => localStorage.clear())

  it('soma os pontos de cada etapa e põe o líder em cima', () => {
    const c = novoCampeonato('medio')
    c.etapas.push(['Você', 'Nova', 'Lira', 'Zênite', 'Vega', 'Órion'], ['Nova', 'Lira', 'Você', 'Zênite', 'Vega', 'Órion'])
    expect(tabela(c, NOMES).slice(0, 3).map((l) => [l.nome, l.pontos])).toEqual([['Nova', 43], ['Você', 40], ['Lira', 33]])
  })
  it('no empate, vale quem foi melhor na última etapa', () => {
    const c = novoCampeonato('medio')
    c.etapas.push(['Você', 'Nova'], ['Nova', 'Você'])
    expect(tabela(c, ['Você', 'Nova']).map((l) => l.nome)).toEqual(['Nova', 'Você'])
  })
  it('continua de onde parou, e zera quando pedido', () => {
    guardarCampeonato({ nivel: 'dificil', etapas: [['Você']] })
    expect(lerCampeonato()?.etapas).toHaveLength(1)
    guardarCampeonato(null)
    expect(lerCampeonato()).toBeNull()
  })
})
