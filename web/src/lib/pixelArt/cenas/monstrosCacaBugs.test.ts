import { describe, expect, it } from 'vitest'
import { MONSTROS_DO_CENARIO, PALETA_MONSTROS } from './monstrosCacaBugs'

describe('monstros próprios do Caça-bugs', () => {
  it('cada cenário tem o seu monstro', () => {
    expect(Object.keys(MONSTROS_DO_CENARIO).sort()).toEqual(['caverna', 'espaco', 'gelo', 'masmorra', 'selva'])
  })

  it('cada monstro tem 2 quadros de 24×24 só com cores da paleta', () => {
    for (const quadros of Object.values(MONSTROS_DO_CENARIO)) {
      expect(quadros).toHaveLength(2)
      for (const grade of quadros) {
        expect(grade).toHaveLength(24)
        for (const linha of grade) {
          expect(linha).toHaveLength(24)
          for (const ch of linha) if (ch !== '.') expect(PALETA_MONSTROS[ch]).toBeDefined()
        }
      }
    }
  })

  it('os pés ficam na penúltima linha de cada quadro (a última fica vazia)', () => {
    for (const quadros of Object.values(MONSTROS_DO_CENARIO)) {
      for (const grade of quadros) {
        const ultimaComPixel = grade.reduce((ult, linha, y) => (/[^.]/.test(linha) ? y : ult), -1)
        expect(ultimaComPixel).toBeGreaterThanOrEqual(21)
      }
    }
  })
})
