import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import { aplicar, casaDe, emXeque, estadoInicial, lancesLegais, melhorLance, nomeDaCasa, pontosDoXadrez, situacao, type Estado, type Lance, type Peca, type Tipo } from './xadrez'

function jogar(e: Estado, ...lances: string[]): Estado {
  let atual = e
  for (const l of lances) {
    const de = casaDe(l.slice(0, 2))
    const para = casaDe(l.slice(2, 4))
    const promocao = l[4] as Tipo | undefined
    const legal = lancesLegais(atual).find((x) => x.de === de && x.para === para && (x.promocao ?? undefined) === promocao)
    if (!legal) throw new Error(`lance ilegal ${l}`)
    atual = aplicar(atual, legal)
  }
  return atual
}

function posicao(pecas: Record<string, [Tipo, 'b' | 'p']>, vez: 'b' | 'p' = 'b'): Estado {
  const e = estadoInicial()
  const t = new Array<Peca | null>(64).fill(null)
  for (const [casa, [tipo, cor]] of Object.entries(pecas)) t[casaDe(casa)] = { tipo, cor }
  return { ...e, tabuleiro: t, vez, roques: { bK: false, bQ: false, pK: false, pQ: false } }
}

describe('xadrez', () => {
  it('a posição inicial tem 20 lances legais', () => {
    expect(lancesLegais(estadoInicial())).toHaveLength(20)
  })

  it('perft de profundidade 2 e 3 (confere a geração de lances)', () => {
    const contar = (e: Estado, p: number): number => (p === 0 ? 1 : lancesLegais(e).reduce((s, l) => s + contar(aplicar(e, l), p - 1), 0))
    expect(contar(estadoInicial(), 2)).toBe(400)
    expect(contar(estadoInicial(), 3)).toBe(8902)
  })

  it('mate do pastor termina em xeque-mate', () => {
    const e = jogar(estadoInicial(), 'e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7')
    expect(emXeque(e)).toBe(true)
    expect(situacao(e)).toBe('xeque-mate')
  })

  it('roque curto move o rei e a torre', () => {
    const e = jogar(estadoInicial(), 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1')
    expect(e.tabuleiro[casaDe('g1')]?.tipo).toBe('k')
    expect(e.tabuleiro[casaDe('f1')]?.tipo).toBe('r')
    expect(e.tabuleiro[casaDe('h1')]).toBeNull()
  })

  it('en passant captura o peão que passou', () => {
    const e = jogar(estadoInicial(), 'e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6')
    expect(e.tabuleiro[casaDe('d5')]).toBeNull()
    expect(e.tabuleiro[casaDe('d6')]?.cor).toBe('b')
  })

  it('promoção troca o peão pela peça escolhida', () => {
    const e = posicao({ e1: ['k', 'b'], h8: ['k', 'p'], a7: ['p', 'b'] })
    const e2 = jogar(e, 'a7a8q')
    expect(e2.tabuleiro[casaDe('a8')]?.tipo).toBe('q')
  })

  it('afogamento é empate sem xeque', () => {
    const e = posicao({ a8: ['k', 'p'], c7: ['k', 'b'], b6: ['q', 'b'] }, 'p')
    expect(emXeque(e)).toBe(false)
    expect(situacao(e)).toBe('afogamento')
  })

  it('só reis é empate por falta de material', () => {
    expect(situacao(posicao({ e1: ['k', 'b'], e8: ['k', 'p'] }))).toBe('empate')
  })

  it('não deixa o próprio rei em xeque', () => {
    const e = posicao({ e1: ['k', 'b'], e2: ['r', 'b'], e8: ['r', 'p'], a8: ['k', 'p'] })
    expect(lancesLegais(e, casaDe('e2')).every((l) => (l.para & 7) === 4)).toBe(true)
  })

  it('o computador joga um lance legal em cada nível e acha o mate em um', () => {
    for (const n of ['facil', 'medio', 'dificil'] as const) {
      const l = melhorLance(estadoInicial(), n, sorteioComSemente(3)) as Lance
      expect(lancesLegais(estadoInicial()).some((x) => x.de === l.de && x.para === l.para)).toBe(true)
    }
    const mate = posicao({ g1: ['k', 'b'], f2: ['p', 'b'], g2: ['p', 'b'], h2: ['p', 'b'], a8: ['r', 'p'], g8: ['k', 'p'] }, 'p')
    const l = melhorLance(mate, 'medio', sorteioComSemente(1)) as Lance
    expect(nomeDaCasa(l.para)).toBe('a1')
    expect(situacao(aplicar(mate, l))).toBe('xeque-mate')
  })

  it('pontos: vitória com bônus de rapidez, empate um terço, derrota zero', () => {
    expect(pontosDoXadrez('facil', 'ganhou', 0)).toBe(500)
    expect(pontosDoXadrez('dificil', 'ganhou', 200)).toBe(1000)
    expect(pontosDoXadrez('medio', 'empate', 40)).toBe(200)
    expect(pontosDoXadrez('medio', 'perdeu', 10)).toBe(0)
  })
})
