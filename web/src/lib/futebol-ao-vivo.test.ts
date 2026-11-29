import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import { novoEstado, passo, SEM_ENTRADA } from './futebol'
import { aplicarInstantaneo, bitsParaEntrada, criarInstantaneo, entradaParaBits, lerEntrada, lerInstantaneo } from './futebol-ao-vivo'

const DT = 1 / 60

describe('Futebol ao vivo', () => {
  it('um colega comanda o jogador do Gelo mais perto da bola', () => {
    const e = novoEstado()
    e.pausa = 0
    e.bola = { x: 215, y: 90, vx: 0, vy: 0 }
    const s = sorteioComSemente(1)
    passo(e, SEM_ENTRADA, DT, 'medio', s, { ...SEM_ENTRADA, cima: true })
    expect(e.controladoGelo).toBeGreaterThanOrEqual(3)
    const idx = e.controladoGelo
    const y0 = e.jogadores[idx]!.y
    for (let i = 0; i < 10; i++) passo(e, SEM_ENTRADA, DT, 'medio', s, { ...SEM_ENTRADA, cima: true })
    expect(e.jogadores[idx]!.y).toBeLessThan(y0)
  })

  it('sem teclas do colega o Gelo continua todo do computador', () => {
    const e = novoEstado()
    e.pausa = 0
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.controladoGelo).toBe(-1)
  })

  it('o instantâneo vai e volta sem perder nada importante', () => {
    const e = novoEstado()
    e.sol = 2
    e.gelo = 1
    e.aviso = 'Gol do Sol!'
    e.bola = { x: 100.04, y: 55, vx: 0, vy: 0 }
    const bruto = { partida: 'p1', quem: 'u1', d: criarInstantaneo(e) }
    const i = lerInstantaneo(JSON.parse(JSON.stringify(bruto)), 'p1', 'u1')
    expect(i).not.toBeNull()
    const outro = novoEstado()
    aplicarInstantaneo(outro, i!)
    expect(outro.sol).toBe(2)
    expect(outro.gelo).toBe(1)
    expect(outro.aviso).toBe('Gol do Sol!')
    expect(outro.bola.x).toBeCloseTo(100, 0)
    expect(outro.jogadores[3]!.x).toBeCloseTo(e.jogadores[3]!.x, 0)
  })

  it('recusa instantâneos de outra partida, de outro remetente ou estragados', () => {
    const e = novoEstado()
    const d = criarInstantaneo(e)
    expect(lerInstantaneo({ partida: 'p1', quem: 'u1', d }, 'p2', 'u1')).toBeNull()
    expect(lerInstantaneo({ partida: 'p1', quem: 'u9', d }, 'p1', 'u1')).toBeNull()
    expect(lerInstantaneo({ partida: 'p1', quem: 'u1', d: { ...d, j: [] } }, 'p1', 'u1')).toBeNull()
    expect(lerInstantaneo({ partida: 'p1', quem: 'u1', d: { ...d, s: 'muitos' } }, 'p1', 'u1')).toBeNull()
    expect(lerInstantaneo({ partida: 'p1', quem: 'u1', d: { ...d, b: [1e9, 2] } }, 'p1', 'u1')).toBeNull()
    expect(lerInstantaneo(null, 'p1', 'u1')).toBeNull()
  })

  it('as teclas viajam em bits e voltam iguais', () => {
    const t = { esquerda: true, direita: false, cima: true, baixo: false, chute: true, passe: true }
    expect(bitsParaEntrada(entradaParaBits(t))).toEqual(t)
    expect(entradaParaBits(SEM_ENTRADA)).toBe(0)
    expect(lerEntrada({ partida: 'p1', quem: 'u1', d: 5 }, 'p1', 'u1')).toBe(5)
    expect(lerEntrada({ partida: 'p1', quem: 'u1', d: 99 }, 'p1', 'u1')).toBeNull()
    expect(lerEntrada({ partida: 'p1', quem: 'u2', d: 5 }, 'p1', 'u1')).toBeNull()
  })
})
