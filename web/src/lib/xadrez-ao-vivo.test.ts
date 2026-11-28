import { describe, expect, it } from 'vitest'
import { aplicarLanceDoColega, lerLance, lerOferta, OFERTA_SUMIU_APOS_MS, podarOfertas, type Oferta } from './xadrez-ao-vivo'
import { casaDe, estadoInicial } from './xadrez'

describe('Xadrez ao vivo', () => {
  it('lê ofertas válidas e recusa as estragadas', () => {
    expect(lerOferta({ id: 'a1', quem: 'u1', apelido: 'Cometa Veloz' }, 5)).toEqual({ id: 'a1', quem: 'u1', apelido: 'Cometa Veloz', visto: 5 })
    expect(lerOferta({ id: 'a1', quem: 'u1' }, 5)?.apelido).toBe('Astronauta')
    expect(lerOferta(null, 0)).toBeNull()
    expect(lerOferta({ id: 1, quem: 'u1' }, 0)).toBeNull()
    expect(lerOferta({ id: 'x'.repeat(70), quem: 'u1' }, 0)).toBeNull()
  })

  it('lê lances e recusa casas fora do tabuleiro', () => {
    expect(lerLance({ partida: 'p', quem: 'u', n: 1, de: 52, para: 36 })).toEqual({ partida: 'p', quem: 'u', n: 1, de: 52, para: 36 })
    expect(lerLance({ partida: 'p', quem: 'u', n: 2, de: 8, para: 0, promocao: 'q' })?.promocao).toBe('q')
    expect(lerLance({ partida: 'p', quem: 'u', n: 2, de: 8, para: 0, promocao: 'k' })?.promocao).toBeUndefined()
    expect(lerLance({ partida: 'p', quem: 'u', n: 1, de: 64, para: 36 })).toBeNull()
    expect(lerLance({ partida: 'p', quem: 'u', n: 0, de: 1, para: 2 })).toBeNull()
    expect(lerLance({ partida: 'p', quem: 'u', n: 1.5, de: 1, para: 2 })).toBeNull()
  })

  it('aceita lance legal do colega e recusa o ilegal', () => {
    const e = estadoInicial()
    const ok = aplicarLanceDoColega(e, { de: casaDe('e2'), para: casaDe('e4') })
    expect(ok?.estado.vez).toBe('p')
    expect(ok?.lance.especial).toBe('duplo')
    expect(aplicarLanceDoColega(e, { de: casaDe('e2'), para: casaDe('e5') })).toBeNull()
    expect(aplicarLanceDoColega(e, { de: casaDe('e7'), para: casaDe('e5') })).toBeNull()
  })

  it('promoção sem peça indicada vira rainha', () => {
    const e = estadoInicial()
    e.tabuleiro.fill(null)
    e.tabuleiro[casaDe('e1')] = { tipo: 'k', cor: 'b' }
    e.tabuleiro[casaDe('a8')] = { tipo: 'k', cor: 'p' }
    e.tabuleiro[casaDe('c7')] = { tipo: 'p', cor: 'b' }
    const r = aplicarLanceDoColega(e, { de: casaDe('c7'), para: casaDe('c8') })
    expect(r?.estado.tabuleiro[casaDe('c8')]).toEqual({ tipo: 'q', cor: 'b' })
    const t = aplicarLanceDoColega(e, { de: casaDe('c7'), para: casaDe('c8'), promocao: 'n' })
    expect(t?.estado.tabuleiro[casaDe('c8')]).toEqual({ tipo: 'n', cor: 'b' })
  })

  it('ofertas que ficam quietas somem', () => {
    const m = new Map<string, Oferta>()
    m.set('a', { id: 'a', quem: 'u1', apelido: 'A', visto: 0 })
    m.set('b', { id: 'b', quem: 'u2', apelido: 'B', visto: OFERTA_SUMIU_APOS_MS })
    podarOfertas(m, OFERTA_SUMIU_APOS_MS + 100)
    expect([...m.keys()]).toEqual(['b'])
  })
})
