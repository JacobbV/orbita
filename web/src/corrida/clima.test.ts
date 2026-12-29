import { describe, expect, it } from 'vitest'
import { CIRCUITOS, comClima } from './circuitos'
import { ADERENCIA, aguaEm, type Chuva } from './clima'
import { criarCorrida } from './corrida'
import { novoCarro, simular, type Comandos } from './fisica'
import { sorteio } from './relevo'

const PARADO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }
const CIDADE = CIRCUITOS.find((c) => c.id === 'cidade')!
const NIVEIS = [0, 1, 2, 3] as const

const rodar = (chuva: Chuva, u: number, agua: number, k: Partial<Comandos>, segundos: number) => {
  const c = { ...novoCarro(), chuva, agua, u, marcha: 6 }
  let boiou = 0
  let atravessou = 0
  for (let i = 0; i < 60 * segundos; i++) {
    simular(c, { ...PARADO, ...k }, ADERENCIA[chuva], 1 / 60)
    boiou = Math.max(boiou, c.boia)
    atravessou = Math.max(atravessou, Math.abs(Math.atan2(c.v, Math.max(c.u, 1))))
  }
  return { c, boiou, atravessou, virou: Math.abs(c.direcao) }
}

describe('clima', () => {
  it('quanto mais chove, mais poça; seco não tem nenhuma', () => {
    const pocas = NIVEIS.map((n) => {
      let soma = 0
      for (let x = 0; x < 100; x++) for (let z = 0; z < 100; z++) soma += aguaEm(n, x, z) > 0.6 ? 1 : 0
      return soma / 10000
    })
    expect(pocas[0]).toBe(0)
    expect(pocas[1]).toBeGreaterThan(0.01)
    expect(pocas[2]).toBeGreaterThan(pocas[1]! * 1.5)
    expect(pocas[3]).toBeGreaterThan(pocas[2]! * 1.3)
    expect(pocas[3]).toBeLessThan(0.65)
  })

  it('a aquaplanagem precisa de água e de velocidade, e tira o volante', () => {
    expect(rodar(3, 50, 1, {}, 1).boiou).toBeGreaterThan(0.8)
    expect(rodar(3, 50, 0, {}, 1).boiou).toBe(0)
    expect(rodar(3, 25, 1, {}, 1).boiou).toBe(0)
    expect(rodar(3, 50, 1, { volante: 0.6 }, 1).virou).toBeLessThan(rodar(3, 50, 0, { volante: 0.6 }, 1).virou * 0.6)
  })

  it('frear fundo trava a roda na chuva forte; aliviar devolve o volante', () => {
    const fundo = rodar(3, 40, 0, { freio: 1 }, 1).c
    expect(fundo.trava).toBeGreaterThan(0.9)
    for (let i = 0; i < 20; i++) simular(fundo, PARADO, ADERENCIA[3], 1 / 60)
    expect(fundo.trava).toBe(0)
    expect(rodar(0, 40, 0, { freio: 1 }, 1).c.trava).toBe(0)
  })

  it('pé fundo na curva: firme no seco, solta na chuva média e atravessa na muito forte', () => {
    const a = NIVEIS.map((n) => rodar(n, 24, 0, { volante: 1, acelerador: 1 }, 2.5).atravessou)
    expect(a[0]).toBeLessThan(0.15)
    expect(a[2]).toBeGreaterThan(a[1]!)
    expect(a[2]).toBeLessThan(0.7)
    expect(a[3]).toBeGreaterThan(a[2]! + 0.1)
  })

  it.each(NIVEIS)('no clima %i os adversários terminam a corrida quase sem sair da pista', (n) => {
    const { pista } = comClima(CIDADE, n)
    const c = criarCorrida(pista, 'medio', sorteio(5))
    const pilotos = c.participantes.filter((p) => p.piloto)
    let fora = 0
    let total = 0
    while (pilotos.some((p) => p.chegada === null) && c.estado.tempo < 600) {
      c.avancar(PARADO, 1 / 30)
      for (const p of pilotos) {
        total++
        if (Math.abs(p.lado) > 9.5) fora++
      }
    }
    expect(pilotos.every((p) => p.chegada !== null)).toBe(true)
    expect(fora / total).toBeLessThan(0.02)
  })
})
