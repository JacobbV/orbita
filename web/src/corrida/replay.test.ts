import { describe, expect, it } from 'vitest'
import { CIRCUITOS } from './circuitos'
import { criarCorrida } from './corrida'
import { MURETA } from './pista'
import { criarGravacao } from './replay'
import { sorteio } from './relevo'
import { criarPostos, postoDe } from './tv'

const PARADO = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }

describe('replay', () => {
  it('mostra os carros onde estavam', () => {
    const { pista } = CIRCUITOS[0]!
    const c = criarCorrida(pista, 'medio', sorteio(5))
    const g = criarGravacao(c.participantes.length)
    const certo: { t: number; x: number[]; z: number[]; d: number[] }[] = []
    for (let i = 0; i < 60 * 40; i++) {
      c.avancar(PARADO, 1 / 60)
      if (c.estado.contagem > 0) continue
      g.gravar(c.estado.tempo, c.participantes, 6)
      certo.push({ t: c.estado.tempo, x: c.participantes.map((p) => p.carro.x), z: c.participantes.map((p) => p.carro.z), d: c.participantes.map((p) => p.carro.direcao) })
    }
    const lista = g.bonecos(c.participantes)
    let pior = 0
    for (const q of certo.slice(0, -4)) {
      g.ler(q.t, lista)
      lista.forEach((p, i) => {
        pior = Math.max(pior, Math.hypot(p.carro.x - q.x[i]!, p.carro.z - q.z[i]!))
        expect(Math.cos(p.carro.direcao - q.d[i]!)).toBeGreaterThan(0.999)
      })
    }
    expect(pior).toBeLessThan(0.15)
    // Ler não mexe na corrida de verdade
    expect(lista[0]!.carro).not.toBe(c.participantes[0]!.carro)
  })

  it('marca ultrapassagens e batidas, sem repetir a mesma batida', () => {
    const c = criarCorrida(CIRCUITOS[0]!.pista)
    const g = criarGravacao(c.participantes.length)
    g.gravar(5, c.participantes, 6)
    g.gravar(6, c.participantes, 5)
    c.jogador.impacto = 5
    g.gravar(7, c.participantes, 5)
    g.gravar(7.5, c.participantes, 6)
    expect(g.lances.map((l) => l.tipo)).toEqual(['ultrapassou', 'batida', 'perdeu'])
    expect(g.fim()).toBe(7.5)
  })
})

describe('câmeras de TV', () => {
  it.each(CIRCUITOS.map((c) => [c.nome, c.pista] as const))('%s: sempre há uma câmera perto, fora do asfalto', (_, pista) => {
    const postos = criarPostos(pista)
    for (const p of postos) {
      expect(Math.abs(p.lado)).toBeGreaterThan(9)
      expect(Math.abs(p.lado)).toBeLessThan(MURETA)
    }
    let trocas = 0
    let antes = -1
    for (let s = 0; s < pista.volta; s += 3) {
      const qual = postoDe(postos, s, pista.volta)
      const p = postos[qual]!
      const a = pista.ponto(s)
      const b = pista.ponto(p.s, p.lado)
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(190)
      if (qual !== antes) trocas++
      antes = qual
    }
    // Cada câmera entra uma vez por volta: não fica pulando
    expect(trocas).toBeLessThanOrEqual(postos.length + 1)
  })
})
