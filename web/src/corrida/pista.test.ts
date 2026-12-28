import { describe, expect, it } from 'vitest'
import { MURETA, SERRA } from './pista'

describe('Autódromo da Serra', () => {
  it('localiza de volta qualquer ponto, no eixo, no asfalto e perto da mureta', () => {
    for (let s = 1; s < SERRA.volta; s += 13) {
      for (const lado of [-18, -6, 0, 6, 18]) {
        const r = SERRA.localizar(SERRA.ponto(s, lado))
        expect(Math.abs(r.s - s)).toBeLessThan(0.5)
        expect(Math.abs(r.lado - lado)).toBeLessThan(0.1)
      }
    }
  })

  it('é fechada, contínua e tem entre 2 e 4 km', () => {
    expect(SERRA.volta).toBeGreaterThan(2000)
    expect(SERRA.volta).toBeLessThan(4000)
    for (let s = 0; s < SERRA.volta; s += 1) {
      const a = SERRA.ponto(s)
      const b = SERRA.ponto(s + 1)
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.01)
    }
  })

  it('nenhuma curva é fechada demais e os trechos não encostam uns nos outros', () => {
    for (let s = 0; s < SERRA.volta; s += 4) {
      expect(1 / Math.abs(SERRA.curvatura(s))).toBeGreaterThan(MURETA * 2)
      const a = SERRA.ponto(s)
      for (let d = 120; d < SERRA.volta - 120; d += 4) {
        const b = SERRA.ponto(s + d)
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(MURETA * 3)
      }
    }
  })
})
