import { describe, expect, it } from 'vitest'
import { FORMATO_DA_PARTIDA, lerCombinado, lerCores, lerNumero, lerOferta, novaPartida, OFERTA_SUMIU_APOS_MS, podarOfertas, topicoDaPartida, type Oferta } from './ao-vivo'

const ID = '3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f'
const CORES = { pele: '#d99a6c', cabelo: '#2a1a12', camisa: '#ffffff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: true, detalhe: null }

describe('Partidas ao vivo (saguão)', () => {
  it('lê ofertas válidas e recusa as estragadas', () => {
    expect(lerOferta({ id: ID, quem: 'u1', apelido: 'Cometa Veloz', jogo: 'futebol', cores: CORES }, 5)).toEqual({ id: ID, quem: 'u1', apelido: 'Cometa Veloz', jogo: 'futebol', cores: CORES, visto: 5 })
    expect(lerOferta({ id: ID, quem: 'u1', jogo: 'xadrez' }, 5)).toMatchObject({ apelido: 'Astronauta', cores: null })
    expect(lerOferta(null, 0)).toBeNull()
    expect(lerOferta({ id: 1, quem: 'u1', jogo: 'xadrez' }, 0)).toBeNull()
    expect(lerOferta({ id: 'x'.repeat(70), quem: 'u1', jogo: 'xadrez' }, 0)).toBeNull()
    expect(lerOferta({ id: ID, quem: 'u1', jogo: 'damas' }, 0)).toBeNull()
    // Código fora do formato do canal da partida.
    expect(lerOferta({ id: 'a1', quem: 'u1', jogo: 'xadrez' }, 0)).toBeNull()
    expect(lerOferta({ id: ID.toUpperCase(), quem: 'u1', jogo: 'xadrez' }, 0)).toBeNull()
  })

  it('desafio com selo de professor só pelo canal do professor', () => {
    const bruto = { id: ID, quem: 'p1', apelido: 'Prof. Jacó', jogo: 'xadrez' }
    expect(lerOferta(bruto, 0)).toMatchObject({ apelido: 'Astronauta' })
    expect(lerOferta(bruto, 0)?.professor).toBeUndefined()
    expect(lerOferta(bruto, 0, true)).toMatchObject({ apelido: 'Prof. Jacó', professor: true })
  })

  it('desafio combinado guarda para quem é', () => {
    expect(lerOferta({ id: ID, quem: 'p1', apelido: 'Prof. X', jogo: 'xadrez', para: 'a1' }, 0, true)).toMatchObject({ para: 'a1', professor: true })
  })

  it('lê o convite do endereço da página de jogos', () => {
    expect(lerCombinado(new URLSearchParams(`aovivo=xadrez&desafio=${ID}&para=a1`))).toEqual({ jogo: 'xadrez', saguao: { desafio: ID, para: 'a1' } })
    expect(lerCombinado(new URLSearchParams(`aovivo=futebol&aceitar=${ID}`))).toEqual({ jogo: 'futebol', saguao: { aceitar: ID } })
    expect(lerCombinado(new URLSearchParams('aovivo=futebol&aceitar=nao-e-codigo'))).toEqual({ jogo: 'futebol', saguao: {} })
    expect(lerCombinado(new URLSearchParams('aovivo=damas'))).toBeNull()
    expect(lerCombinado(new URLSearchParams(''))).toBeNull()
  })

  it('só aceita cores em formato #rrggbb', () => {
    expect(lerCores(CORES)).toEqual(CORES)
    expect(lerCores({ ...CORES, pele: 'red' })).toBeNull()
    expect(lerCores({ ...CORES, camisa: 'url(x)' })).toBeNull()
    expect(lerCores('oi')).toBeNull()
  })

  it('ofertas que ficam quietas somem', () => {
    const m = new Map<string, Oferta>()
    m.set('a', { id: 'a', quem: 'u1', apelido: 'A', jogo: 'xadrez', cores: null, visto: 0 })
    m.set('b', { id: 'b', quem: 'u2', apelido: 'B', jogo: 'xadrez', cores: null, visto: OFERTA_SUMIU_APOS_MS })
    podarOfertas(m, OFERTA_SUMIU_APOS_MS + 100)
    expect([...m.keys()]).toEqual(['b'])
  })

  it('cada partida ganha um código sorteado e um canal próprio', () => {
    const a = novaPartida()
    const b = novaPartida()
    expect(a).toMatch(FORMATO_DA_PARTIDA)
    expect(a).not.toBe(b)
    expect(topicoDaPartida(a)).toBe(`partida:${a}`)
  })

  it('lê o número do lance das confirmações e dos sinais', () => {
    expect(lerNumero({ n: 0 })).toBe(0)
    expect(lerNumero({ n: 12 })).toBe(12)
    expect(lerNumero({ n: 1.5 })).toBeNull()
    expect(lerNumero({ n: -1 })).toBeNull()
    expect(lerNumero({ n: '3' })).toBeNull()
    expect(lerNumero(null)).toBeNull()
  })
})
