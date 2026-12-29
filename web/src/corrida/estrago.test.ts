import { describe, expect, it } from 'vitest'
import { criarCorrida } from './corrida'
import { bateu, consertar, golpear, MAXIMO, novoEstrago } from './estrago'
import { SERRA } from './pista'
import { sorteio } from './relevo'
import { criarGravacao } from './replay'

const LUGAR = { x: 0, z: 0, direcao: 0, u: 20, v: 0 }
const deFrente = (forca: number) => golpear(0, 0, 1, 0, forca)

describe('onde a pancada pega', () => {
  it('de frente, de lado e de trás, com o carro virado para qualquer rumo', () => {
    for (const rumo of [0, 1, 2.5, -2]) {
      const [sen, cos] = [Math.sin(rumo), Math.cos(rumo)]
      const f = golpear(rumo, sen, cos, 0, 5)
      expect(f.z).toBeCloseTo(2.2)
      expect(f.x).toBeCloseTo(0)
      expect(f.dz).toBeCloseTo(-1)
      const esquerda = golpear(rumo, cos, -sen, 0.5, 5)
      expect(esquerda.x).toBeCloseTo(0.94)
      expect(esquerda.z).toBeCloseTo(0.5)
      expect(golpear(rumo, -sen, -cos, 1, 5).z).toBeCloseTo(-2.2)
    }
  })
})

describe('estrago do carro', () => {
  it('encostada não marca, toque leve só risca e pancada forte amassa', () => {
    const e = novoEstrago()
    bateu(e, deFrente(0.5), LUGAR)
    expect(e.amassados).toHaveLength(0)
    bateu(e, deFrente(2), LUGAR)
    expect(e.amassados[0]!.fundo).toBe(0)
    expect(e.amassados[0]!.risco).toBeGreaterThan(0)
    bateu(e, deFrente(9), LUGAR)
    expect(e.amassados).toHaveLength(1)
    expect(e.amassados[0]!.fundo).toBeGreaterThan(0.1)
  })
  it('vai somando até o para-choque cair, uma vez só', () => {
    const e = novoEstrago()
    expect(bateu(e, deFrente(6), LUGAR)).toEqual([])
    expect(bateu(e, deFrente(8), LUGAR)).toEqual(['frente'])
    expect(bateu(e, deFrente(20), LUGAR)).toEqual([])
    expect(e.quedas).toHaveLength(1)
  })
  it('raspar de leve muitas vezes não derruba nada, e há um limite de marcas e de fundura', () => {
    const e = novoEstrago()
    for (let i = 0; i < 80; i++) bateu(e, golpear(0, 1, 0, (i % 9) / 2 - 2, 1.4), LUGAR)
    expect(e.soltas.size).toBe(0)
    for (let i = 0; i < 80; i++) bateu(e, golpear(i, 0, 1, 0, 25), LUGAR)
    expect(e.amassados.length).toBeLessThanOrEqual(MAXIMO)
    expect(Math.max(...e.amassados.map((a) => a.fundo))).toBeLessThanOrEqual(0.3)
  })
  it('o conserto deixa o carro inteiro, mas o que caiu continua na pista', () => {
    const e = novoEstrago()
    bateu(e, deFrente(20), LUGAR)
    consertar(e)
    expect(e.amassados).toHaveLength(0)
    expect(e.soltas.size).toBe(0)
    expect(e.quedas).toHaveLength(1)
  })
})

describe('estrago na corrida', () => {
  it('jogar o carro na mureta amassa, e o replay mostra o mesmo estrago no mesmo instante', () => {
    const c = criarCorrida(SERRA, 'medio', sorteio(5))
    const g = criarGravacao(c.participantes.length)
    let batidasNoMeio = -1
    for (let i = 0; i < 60 * 25; i++) {
      c.avancar({ volante: i > 500 ? 0.5 : 0, acelerador: 1, freio: 0, freioDeMao: false }, 1 / 60)
      g.gravar(c.estado.tempo, c.participantes, 1)
      if (i === 700) batidasNoMeio = c.jogador.estrago.diario.length
    }
    const real = c.jogador.estrago
    expect(real.amassados.length).toBeGreaterThan(0)
    const lista = g.bonecos(c.participantes)
    g.ler(g.fim(), lista)
    const eu = lista[lista.length - 1]!
    expect(eu.estrago.amassados).toEqual(real.amassados)
    expect([...eu.estrago.soltas]).toEqual([...real.soltas])
    // Voltar no tempo devolve o carro como ele estava
    g.ler(701 / 60 - 3, lista)
    expect(eu.estrago.diario.length).toBeLessThanOrEqual(batidasNoMeio)
    g.ler(0.1, lista)
    expect(eu.estrago.amassados).toHaveLength(0)
  })
})
