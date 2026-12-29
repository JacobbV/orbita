import { describe, expect, it } from 'vitest'
import { novoCarro, simular, type Comandos } from './fisica'
import { LARGURA } from './pista'
import { criarDiscos, arrasto, criarSuspensao, criarTremor, pisoEm } from './sentir'
import { criarEstouro } from './fogo'

const nada: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }
/** Anda com o carro e com a suspensão pelo tempo pedido. */
function rodar(c: ReturnType<typeof novoCarro>, s: ReturnType<typeof criarSuspensao>, k: Partial<Comandos>, tempo: number) {
  for (let t = 0; t < tempo; t += 1 / 60) {
    simular(c, { ...nada, ...k }, 1.15, 1 / 60)
    s.avancar(c, 'asfalto', 0, 1 / 60)
  }
}

describe('sentir o carro', () => {
  it('mergulha na freada, levanta ao acelerar e volta a ficar reto', () => {
    const [c, s] = [novoCarro(), criarSuspensao()]
    rodar(c, s, { acelerador: 1 }, 1)
    expect(s.bico).toBeLessThan(-0.008)
    rodar(c, s, { acelerador: 1 }, 5)
    rodar(c, s, { freio: 1 }, 0.6)
    expect(s.bico).toBeGreaterThan(0.02)
    rodar(c, s, { freio: 1 }, 8)
    rodar(c, s, {}, 2)
    expect(Math.abs(s.bico)).toBeLessThan(0.002)
  })
  it('com as rodas de um lado na terra, cada mola trabalha sozinha', () => {
    const [c, s] = [novoCarro(), criarSuspensao()]
    c.u = 25
    let [dentro, fora, tomba] = [0, 0, 0]
    for (let i = 0; i < 120; i++) {
      s.avancar(c, ['asfalto', 'terra', 'asfalto', 'terra'], 0, 1 / 60)
      dentro = Math.max(dentro, Math.abs(s.rodas[0]!))
      fora = Math.max(fora, Math.abs(s.rodas[1]!))
      tomba = Math.max(tomba, Math.abs(s.lado))
    }
    expect(dentro).toBeLessThan(0.005)
    expect(fora).toBeGreaterThan(0.02)
    expect(tomba).toBeGreaterThan(0.004)
    expect(tomba).toBeLessThan(0.05)
  })
  it('inclina para fora da curva', () => {
    const [c, s] = [novoCarro(), criarSuspensao()]
    Object.assign(c, { u: 30, giro: 0.4 })
    for (let i = 0; i < 90; i++) s.avancar(c, 'asfalto', 0, 1 / 60)
    expect(s.lado).toBeGreaterThan(0.03)
  })
  it('a pancada balança a carroceria sem passar do limite', () => {
    const [c, s] = [novoCarro(), criarSuspensao()]
    let maior = 0
    for (let i = 0; i < 90; i++) {
      s.avancar(c, 'terra', i < 5 ? 30 : 0, 1 / 60)
      maior = Math.max(maior, Math.abs(s.lado))
      expect(Math.abs(s.lado)).toBeLessThanOrEqual(0.1)
      expect(Math.abs(s.altura)).toBeLessThanOrEqual(0.05)
    }
    expect(maior).toBeGreaterThan(0.01)
  })
  it('só arrasta pneu na largada, no freio de mão, de lado e na freada forte', () => {
    const c = novoCarro()
    c.u = 30
    c.marcha = 4
    expect(arrasto(c, { ...nada, acelerador: 1 })).toEqual({ frente: 0, tras: 0 })
    expect(arrasto(c, { ...nada, freioDeMao: true }).tras).toBe(1)
    expect(arrasto(c, { ...nada, freio: 1 }).frente).toBeGreaterThan(0)
    c.v = 6
    expect(arrasto(c, nada).tras).toBe(1)
    const parado = novoCarro()
    expect(arrasto(parado, { ...nada, acelerador: 1 }).tras).toBe(0)
    parado.u = 2
    expect(arrasto(parado, { ...nada, acelerador: 1 }).tras).toBeGreaterThan(0.4)
  })
  it('a câmera treme mais na zebra e na terra, e pouco no asfalto', () => {
    const maior = (piso: 'asfalto' | 'zebra' | 'terra', impacto = 0) => {
      const t = criarTremor()
      let m = 0
      for (let i = 0; i < 120; i++) {
        t.avancar(50, piso, impacto, 1 / 60)
        m = Math.max(m, Math.abs(t.x), Math.abs(t.y))
      }
      return m
    }
    expect(maior('asfalto')).toBeLessThan(0.0012)
    expect(maior('zebra')).toBeGreaterThan(maior('asfalto') * 2)
    expect(maior('terra')).toBeGreaterThan(maior('zebra'))
    expect(maior('asfalto', 20)).toBeLessThan(0.02)
    expect([pisoEm(0), pisoEm(-LARGURA / 2), pisoEm(LARGURA)]).toEqual(['asfalto', 'zebra', 'terra'])
  })
})

describe('discos e escapamento', () => {
  const andando = (u: number) => ({ ...novoCarro(), u, marcha: 5 })
  it('a freada forte esquenta mais a frente, e depois o disco esfria', () => {
    const d = criarDiscos()
    for (let i = 0; i < 60; i++) d.avancar(andando(50), { volante: 0, acelerador: 0, freio: 1, freioDeMao: false }, 1 / 60)
    expect(d.frente).toBeGreaterThan(0.6)
    expect(d.tras).toBeLessThan(d.frente)
    for (let i = 0; i < 600; i++) d.avancar(andando(40), { volante: 0, acelerador: 1, freio: 0, freioDeMao: false }, 1 / 60)
    expect(d.frente).toBeLessThan(0.1)
  })
  it('o fogo sai ao tirar o pé em giro alto, e não em giro baixo', () => {
    const contar = (rpm: number) => {
      const e = criarEstouro()
      let n = 0
      for (let i = 0; i < 60; i++) {
        e.avancar(rpm, false, i < 5, 1 / 60)
        if (e.forca > 0) n++
      }
      return n
    }
    expect(contar(6500)).toBeGreaterThan(3)
    expect(contar(3000)).toBe(0)
  })
})
