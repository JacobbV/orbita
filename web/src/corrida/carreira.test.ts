import { describe, expect, it } from 'vitest'
import { comprarCarro, faltaParaCarro, faltaParaServico, limparCarreira, melhorar, novaCarreira, pintar, PRECO_DA_PINTURA, premio, preparar, receber, VENDA } from './carreira'
import { JEITOS, novoCarro, simular } from './fisica'

const rica = () => receber(novaCarreira(), 200_000)

describe('carreira', () => {
  it('começa só com o hatch e sem créditos', () => {
    const c = novaCarreira()
    expect(Object.keys(c.carros)).toEqual(['hatch'])
    expect(c.creditos).toBe(0)
  })
  it('só vende carro para quem tem nível e créditos, e cobra uma vez', () => {
    expect(faltaParaCarro(novaCarreira(), 'esportivo', 1)).toEqual({ nivel: 2 })
    expect(faltaParaCarro(novaCarreira(), 'esportivo', 2)).toEqual({ creditos: VENDA.esportivo.preco })
    const c = comprarCarro(rica(), 'esportivo', 2)
    expect(c).toMatchObject({ creditos: 200_000 - VENDA.esportivo.preco, atual: 'esportivo' })
    expect(comprarCarro(c, 'esportivo', 2)).toBe(c)
  })
  it('melhora até o terceiro estágio, que pede nível 5', () => {
    let c = rica()
    for (let i = 0; i < 3; i++) c = melhorar(c, 'hatch', 'motor', 4)
    expect(c.carros.hatch!.motor).toBe(2)
    expect(faltaParaServico(c, 'hatch', 'motor', 4)).toEqual({ nivel: 5 })
    c = melhorar(melhorar(c, 'hatch', 'motor', 5), 'hatch', 'motor', 5)
    expect(c.carros.hatch!.motor).toBe(3)
    expect(c.creditos).toBe(200_000 - 27_000)
  })
  it('cobra a pintura uma vez só', () => {
    const c = pintar(pintar(pintar(rica(), 'hatch', 2), 'hatch', 0), 'hatch', 2)
    expect(c.creditos).toBe(200_000 - PRECO_DA_PINTURA)
    expect(c.carros.hatch!.pintura).toBe(2)
    expect(pintar(novaCarreira(), 'hatch', 2).carros.hatch!.pintura).toBe(0)
  })
  it('paga mais por lugar melhor e nível mais difícil', () => {
    expect(premio(1, 'medio', 0)).toBeGreaterThan(premio(2, 'medio', 0))
    expect(premio(1, 'dificil', 3)).toBeGreaterThan(premio(1, 'medio', 3))
    expect(premio(1, 'medio', 0, true)).toBe(7800)
  })
  it('conserta o que estiver estranho no aparelho', () => {
    const c = limparCarreira({ creditos: -5, atual: 'gt', carros: { esportivo: { motor: 9, freio: NaN, pneu: 1, pinturas: [3], pintura: 4 } } })
    expect(c).toMatchObject({ creditos: 0, atual: 'hatch' })
    expect(c.carros.esportivo).toEqual({ motor: 3, freio: 0, pneu: 1, pinturas: [0, 3], pintura: 0 })
  })
  it('o motor preparado chega mais rápido e o freio preparado para antes', () => {
    const andar = (n: number) => {
      const c = novoCarro(0, 0, 0, preparar(JEITOS.hatch, { motor: n, freio: n, pneu: 0, pinturas: [0], pintura: 0 }))
      for (let i = 0; i < 1200; i++) simular(c, { volante: 0, acelerador: 1, freio: 0, freioDeMao: false }, 1.15, 1 / 120)
      const veloz = c.u
      const z = c.z
      c.u = 40
      while (c.u > 0.5) simular(c, { volante: 0, acelerador: 0, freio: 1, freioDeMao: false }, 1.15, 1 / 120)
      return { veloz, parou: c.z - z }
    }
    const [de, ate] = [andar(0), andar(3)]
    expect(ate.veloz).toBeGreaterThan(de.veloz + 1)
    expect(ate.parou).toBeLessThan(de.parou - 2)
  })
})
