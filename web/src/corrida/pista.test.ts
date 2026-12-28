import { describe, expect, it } from 'vitest'
import { localizar, pontoNaPista, VOLTA } from './pista'

describe('pista de teste', () => {
  it('localiza de volta qualquer ponto do traçado, dentro e fora do eixo', () => {
    for (let s = 1; s < VOLTA; s += 17) {
      for (const lado of [-9, 0, 9]) {
        const r = localizar(pontoNaPista(s, lado))
        expect(r.s).toBeCloseTo(s, 4)
        expect(r.lado).toBeCloseTo(lado, 4)
      }
    }
  })

  it('a pista é contínua', () => {
    for (let s = 0; s < VOLTA; s += 1) {
      const a = pontoNaPista(s)
      const b = pontoNaPista(s + 1)
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.01)
    }
  })
})
