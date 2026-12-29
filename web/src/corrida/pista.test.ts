import { describe, expect, it } from 'vitest'
import { CIRCUITOS } from './circuitos'
import { MURETA } from './pista'
import { foraDoAsfalto } from './boxes'

describe.each(CIRCUITOS.map((c) => [c.nome, c.pista] as const))('%s', (_, pista) => {
  it('localiza de volta qualquer ponto, no eixo, no asfalto e perto da mureta', () => {
    for (let s = 1; s < pista.volta; s += 13) {
      for (const lado of [-18, -6, 0, 6, 18]) {
        const r = pista.localizar(pista.ponto(s, lado))
        expect(Math.abs(r.s - s)).toBeLessThan(0.5)
        expect(Math.abs(r.lado - lado)).toBeLessThan(0.1)
      }
    }
  })

  it('é fechada, contínua e tem entre 2 e 4 km', () => {
    expect(pista.volta).toBeGreaterThan(2000)
    expect(pista.volta).toBeLessThan(4000)
    for (let s = 0; s < pista.volta; s += 1) {
      const a = pista.ponto(s)
      const b = pista.ponto(s + 1)
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.02)
    }
  })

  it('nenhuma curva é fechada demais e os trechos não encostam uns nos outros', () => {
    for (let s = 0; s < pista.volta; s += 4) {
      expect(1 / Math.abs(pista.curvatura(s))).toBeGreaterThan(MURETA * 2)
      const a = pista.ponto(s)
      for (let d = 120; d < pista.volta - 120; d += 4) {
        const b = pista.ponto(s + d)
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(MURETA * 3)
      }
    }
  })
})

describe('curvas inclinadas e boxes', () => {
  it('a pista tomba para dentro da curva, sem degrau, e a reta fica plana', () => {
    for (const { pista } of CIRCUITOS) {
      for (let s = 0; s < pista.volta; s += 5) {
        const t = pista.inclinacao(s)
        expect(Math.abs(t)).toBeLessThan(0.16)
        expect(Math.abs(pista.inclinacao(s + 5) - t)).toBeLessThan(0.025)
      }
      for (let s = -60; s < 330; s += 10) expect(pista.inclinacao((s + pista.volta) % pista.volta)).toBe(0)
    }
    expect(CIRCUITOS.filter(({ pista }) => Array.from({ length: 400 }, (_, i) => pista.inclinacao((i / 400) * pista.volta)).some((t) => t !== 0))).toHaveLength(4)
  })

  it('o asfalto dos boxes não segura como grama, mas do outro lado da pista continua grama', () => {
    const { pista } = CIRCUITOS[0]!
    expect(foraDoAsfalto(pista, 60, 13)).toBe(false)
    expect(foraDoAsfalto(pista, 60, -13)).toBe(true)
    expect(foraDoAsfalto(pista, 800, 13)).toBe(true)
  })
})
