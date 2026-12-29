import { describe, expect, it } from 'vitest'
import { criarCorrida } from './corrida'
import { ASFALTO, novoCarro, pneuAgora, simular, type Comandos } from './fisica'
import { SERRA } from './pista'
import { esquentar, estadoDoPneu, FAIXA, FRIO, garraNoCalor, PRONTO, type Esforco, type Quatro } from './pneu'
import { sorteio } from './relevo'

const RETO: Esforco = { rapido: 40, deLado: 0, frente: 0, tras: 0.3, arrastaFrente: 0, arrastaTras: 0, molhado: false }
const PARADO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }
const andar = (calor: Quatro, e: Partial<Esforco>, tempo: number) => {
  for (let t = 0; t < tempo; t += 0.02) esquentar(calor, { ...RETO, ...e }, 0.02)
  return calor
}

describe('temperatura dos pneus', () => {
  it('segura tudo na faixa boa, um pouco menos frio e menos ainda fervendo', () => {
    expect(garraNoCalor(PRONTO)).toBe(1)
    expect(garraNoCalor(FRIO)).toBeLessThan(0.97)
    expect(garraNoCalor(FRIO)).toBeGreaterThan(0.92)
    expect(garraNoCalor(150)).toBeLessThan(garraNoCalor(FRIO))
    expect(garraNoCalor(150)).toBeGreaterThanOrEqual(0.9)
    // O pneu de chuva já está pronto onde o seco ainda está frio
    expect(garraNoCalor(55, true)).toBe(1)
    expect([estadoDoPneu(50), estadoDoPneu(90), estadoDoPneu(FAIXA.seco[1] + 5), estadoDoPneu(150)]).toEqual(['frio', 'bom', 'quente', 'demais'])
  })
  it('na curva para a esquerda esquenta mais o lado direito, que é o de fora', () => {
    const [a, b, c, d] = andar([60, 60, 60, 60], { deLado: 12 }, 5)
    expect(b).toBeGreaterThan(a + 3)
    expect(d).toBeGreaterThan(c + 3)
  })
  it('frear esquenta a frente, arrastar esquenta atrás, e a reta e a chuva esfriam', () => {
    const freada = andar([60, 60, 60, 60], { frente: 1, tras: 0.2 }, 4)
    expect(freada[0]).toBeGreaterThan(freada[2])
    const drift = andar([80, 80, 80, 80], { arrastaTras: 1 }, 3)
    expect(drift[2]).toBeGreaterThan(95)
    const [seco, molhado] = [andar([120, 120, 120, 120], {}, 10)[0], andar([120, 120, 120, 120], { molhado: true }, 10)[0]]
    expect(seco).toBeLessThan(112)
    expect(molhado).toBeLessThan(seco - 5)
  })
  it.each([[FRIO, FRIO], [150, 85], [85, 150], [150, 150]])('com a frente a %i° e a traseira a %i°, o carro não roda com o volante todo virado', (f, t) => {
    const c = novoCarro()
    Object.assign(c, { u: 40, marcha: 4 })
    let solto = 0
    for (let i = 0; i < 180; i++) {
      c.calor = [f, f, t, t]
      simular(c, { ...PARADO, volante: 1, acelerador: 1 }, ASFALTO, 1 / 60)
      solto = Math.max(solto, Math.abs(Math.atan2(c.v, c.u)))
    }
    expect(solto).toBeLessThan(0.2)
    expect(pneuAgora(c)).toBeLessThan(1)
  })
  it('na corrida o pneu larga frio, chega à faixa boa na primeira volta e não ferve com quem pilota liso', () => {
    const c = criarCorrida(SERRA, 'medio', sorteio(7))
    const p = c.participantes[0]!
    expect(p.carro.calor).toEqual([FRIO, FRIO, FRIO, FRIO])
    while (c.estado.tempo < 45) c.avancar(PARADO, 1 / 60)
    for (const g of p.carro.calor) expect(g).toBeGreaterThan(FAIXA.seco[0])
    while (c.estado.tempo < 130) {
      c.avancar(PARADO, 1 / 60)
      for (const g of p.carro.calor) expect(g).toBeLessThan(135)
    }
  })
})
