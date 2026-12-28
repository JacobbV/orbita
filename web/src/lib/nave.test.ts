import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import { alvos, criarChefe, ferir, girar, levar, novoEstado, ONDAS, passo, PONTOS_MAXIMOS, resumoDaNave, semEntrada, type Estado } from './nave'

const rodar = (e: Estado, segundos: number, entrada = semEntrada(), sorteio = sorteioComSemente(1)) => {
  for (let i = 0; i < segundos * 60; i++) passo(e, entrada, 1 / 60, sorteio)
}

describe('Esquadrão Órbita', () => {
  it('a nave anda e não sai da área de voo', () => {
    const e = novoEstado('medio')
    rodar(e, 5, { ...semEntrada(), esquerda: true, baixo: true })
    expect([e.nave.x, e.nave.y]).toEqual([60, 232])
  })

  it('o giro protege por um instante', () => {
    const e = novoEstado('medio')
    girar(e)
    levar(e, sorteioComSemente(1), 3)
    expect(e.escudo).toBe(12)
  })

  it('sem escudo, a partida termina em derrota', () => {
    const e = novoEstado('medio')
    levar(e, sorteioComSemente(1), 99)
    rodar(e, 2)
    expect(e.fim).toBe(true)
    expect(resumoDaNave(e)).toBe('Sua nave foi abatida na onda 1 de 5.')
  })

  it.each([
    [true, 100],
    [false, 0],
  ])('portal: resposta %s vale %i pontos', (acerta, pontos) => {
    const e = novoEstado('medio')
    e.fila = []
    e.portais = { z: 1.001, texto: '1 == 1', certo: true }
    e.nave.x = acerta ? 100 : 380
    rodar(e, 0.1)
    expect(e.pontos).toBe(pontos)
    expect(e.onda).toBe(1)
    expect(e.fila.length).toBe(ONDAS[1]!.drone)
  })

  it('o núcleo do chefe só abre depois das torres, e derrubá-lo vence', () => {
    const e = novoEstado('medio')
    const s = sorteioComSemente(2)
    e.fila = []
    criarChefe(e)
    e.chefe!.z = 1.6
    expect(alvos(e).map((a) => a.parte?.nucleo)).toEqual([false, false])
    for (const a of alvos(e)) ferir(e, s, a, 99)
    const nucleo = alvos(e)
    expect(nucleo.map((a) => a.parte?.nucleo)).toEqual([true])
    ferir(e, s, nucleo[0]!, 99)
    rodar(e, 3)
    expect(e.venceu && e.fim).toBe(true)
    expect(e.pontos).toBe(1600)
  })

  it('a pontuação respeita o limite do banco', () => {
    const e = novoEstado('medio')
    e.pontos = PONTOS_MAXIMOS - 5
    e.portais = { z: 1.001, texto: '1 == 1', certo: true }
    e.nave.x = 100
    rodar(e, 0.1)
    expect(e.pontos).toBe(PONTOS_MAXIMOS)
  })
})
