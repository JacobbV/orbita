import { describe, expect, it } from 'vitest'
import { bater, criarCorrida, VOLTAS } from './corrida'
import { novoCarro, type Comandos } from './fisica'
import { LARGURA, SERRA } from './pista'

const PARADO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }

describe('corrida', () => {
  it('ninguém anda na contagem e o jogador larga em último', () => {
    const c = criarCorrida(SERRA)
    for (let i = 0; i < 60; i++) c.avancar({ ...PARADO, acelerador: 1 }, 1 / 60)
    expect(c.participantes.every((p) => p.carro.u === 0)).toBe(true)
    expect(c.classificacao().at(-1)).toBe(c.jogador)
    // Na grade, nenhum carro encosta no outro
    for (const a of c.participantes)
      for (const b of c.participantes) if (a !== b) expect(bater(a.carro, b.carro)).toBe(false)
  })

  it('os cinco adversários terminam as voltas sem se perder', () => {
    const c = criarCorrida(SERRA)
    // O jogador sai da frente, parado na grade
    let fora = 0
    let quadros = 0
    while (c.participantes.some((p) => p.habilidade !== null && p.chegada === null) && c.estado.tempo < 420) {
      c.avancar(PARADO, 1 / 60)
      for (const p of c.participantes) {
        if (p === c.jogador) continue
        quadros++
        if (Math.abs(p.lado) > LARGURA / 2 + 1) fora++
      }
    }
    const tempos = c.participantes.filter((p) => p.habilidade !== null).map((p) => p.chegada! / VOLTAS)
    for (const t of tempos) {
      expect(t).toBeGreaterThan(55)
      expect(t).toBeLessThan(110)
    }
    expect(fora / quadros).toBeLessThan(0.02)
    expect(c.classificacao()[0]!.chegada).toBe(Math.min(...tempos) * VOLTAS)
    expect(c.classificacao().at(-1)).toBe(c.jogador)
  }, 60_000)
})

describe('batida', () => {
  it('por trás, empurra o da frente e segura o de trás', () => {
    const a = novoCarro(0, 0)
    const b = novoCarro(0.3, 4)
    a.u = 30
    b.u = 20
    expect(bater(a, b)).toBe(true)
    expect(a.u).toBeLessThan(30)
    expect(b.u).toBeGreaterThan(20)
    expect(b.z - a.z).toBeGreaterThan(4)
    expect(bater(novoCarro(0, 0), novoCarro(3, 0))).toBe(false)
  })
})
