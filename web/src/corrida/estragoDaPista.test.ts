import { describe, expect, it } from 'vitest'
import { amassado, apoio, MEIA_LARGURA, moverPneu, pontoDaBatida, sujar, type PneuSolto } from './estragoDaPista'

const pneu = (mais: Partial<PneuSolto> = {}): PneuSolto => ({ x: 0, y: 1, z: 0, vx: 6, vy: 3, vz: 2, tombo: 0, giroDoTombo: 5, rumo: 0, rolou: 0, cor: 0, dormindo: false, ...mais })

describe('estrago da pista', () => {
  it('pneu solto voa, anda e acaba deitado e parado no chão', () => {
    for (const giroDoTombo of [-7, -2, 0, 3, 7]) {
      const p = pneu({ giroDoTombo })
      let alto = 0
      for (let i = 0; i < 60 * 25; i++) {
        moverPneu(p, 0, 1 / 60)
        alto = Math.max(alto, p.y)
        expect(p.y).toBeGreaterThanOrEqual(apoio(p.tombo) - 1e-6)
      }
      expect(alto).toBeGreaterThan(1.2)
      expect(p.dormindo).toBe(true)
      expect(p.y).toBeCloseTo(MEIA_LARGURA)
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(2)
      expect(Math.hypot(p.x, p.z)).toBeLessThan(40)
    }
  })
  it('mureta amassa mais com pancada mais forte e só perto do ponto', () => {
    expect(amassado(1, 0)).toBe(0)
    expect(amassado(12, 0)).toBeGreaterThan(amassado(5, 0))
    expect(amassado(40, 0)).toBeLessThanOrEqual(0.8)
    expect(amassado(12, 6)).toBeLessThan(0.01)
  })
  it('pneu suja na terra e limpa aos poucos no asfalto', () => {
    const sujo = sujar(0, true, 20)
    expect(sujo).toBeGreaterThan(0.9)
    expect(sujar(sujo, false, 20)).toBeGreaterThan(0.4)
    expect(sujar(sujo, false, 150)).toBeLessThan(0.05)
  })
  it('quem bate é o canto virado para a mureta', () => {
    // Lado direito positivo; virar para a direita é direção negativa
    expect(pontoDaBatida(-0.4, 19)).toBeGreaterThan(1.5)
    expect(pontoDaBatida(0.4, 19)).toBeLessThan(-1.5)
    expect(pontoDaBatida(0.4, -19)).toBeGreaterThan(1.5)
  })
})
