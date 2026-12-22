import { describe, expect, it } from 'vitest'
import { ATRASO_MS, MAX_COLEGAS, SUMIU_APOS_MS, lerAula, lerColega, lerConvite, lerResposta, marcarOff, podarColegas, posicaoNaTela, receberColega, type Colega } from './escola-ao-vivo'

const cores = { pele: '#e8b48a', cabelo: '#222222', camisa: '#3e7bf0', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: false, detalhe: null }
const msg = { id: 'a', apelido: 'Cometa Veloz', cores, andar: 'superior', x: 100, y: 80, direcao: 'baixo', quadro: 1, sentado: false }

describe('escola ao vivo', () => {
  it('lê uma posição válida', () => {
    const c = lerColega(msg, 10)
    expect(c?.apelido).toBe('Cometa Veloz')
    expect(c?.quadro).toBe(1)
    expect(c?.visto).toBe(10)
  })

  it('o selo de professor só vem do canal do professor', () => {
    expect(lerColega({ ...msg, apelido: 'Prof. Jacó' }, 0)).toMatchObject({ apelido: 'Astronauta' })
    expect(lerColega({ ...msg, apelido: 'Prof. Jacó' }, 0)?.professor).toBeUndefined()
    expect(lerColega({ ...msg, apelido: 'Prof. Jacó' }, 0, true)).toMatchObject({ apelido: 'Prof. Jacó', professor: true })
  })

  it('"ocupado" só vale vindo do canal do professor', () => {
    expect(lerColega({ ...msg, ocupado: true }, 0)?.ocupado).toBeUndefined()
    expect(lerColega({ ...msg, ocupado: true }, 0, true)?.ocupado).toBe(true)
  })

  it('lê só os convites feitos para mim', () => {
    const id = '3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f'
    const partida = '4f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f'
    const jogar = { id, para: 'eu', de: 'p1', nome: 'Prof. Fictício', tipo: 'jogar', jogo: 'xadrez', partida }
    expect(lerConvite(jogar, 'eu', 5)).toMatchObject({ tipo: 'jogar', jogo: 'xadrez', partida, nome: 'Prof. Fictício', visto: 5 })
    expect(lerConvite(jogar, 'outro', 5)).toBeNull()
    expect(lerConvite({ ...jogar, jogo: 'damas' }, 'eu', 5)).toBeNull()
    expect(lerConvite({ ...jogar, partida: 'x' }, 'eu', 5)).toBeNull()
    const vir = { id, para: 'eu', de: 'p1', nome: 'Prof. Fictício', tipo: 'vir', andar: 'superior', x: 300, y: 9999 }
    expect(lerConvite(vir, 'eu', 0)).toMatchObject({ tipo: 'vir', andar: 'superior', x: 300, y: 2000 })
    expect(lerConvite({ ...vir, andar: 'subsolo' }, 'eu', 0)).toBeNull()
  })

  it('lê a resposta ao convite, sem deixar o aluno imitar o professor', () => {
    const r = { para: 'p1', convite: '3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f', de: 'a1', apelido: 'Cometa Veloz', aceitou: true }
    expect(lerResposta(r, 'p1')).toEqual({ convite: r.convite, de: 'a1', apelido: 'Cometa Veloz', aceitou: true })
    expect(lerResposta(r, 'p2')).toBeNull()
    expect(lerResposta({ ...r, apelido: 'Professora X' }, 'p1')?.apelido).toBe('Astronauta')
    expect(lerResposta({ ...r, aceitou: 'sim' }, 'p1')).toBeNull()
  })

  it('recusa mensagens fora do formato', () => {
    expect(lerColega(null, 0)).toBeNull()
    expect(lerColega({ ...msg, andar: 'subsolo' }, 0)).toBeNull()
    expect(lerColega({ ...msg, x: Number.NaN }, 0)).toBeNull()
    expect(lerColega({ ...msg, direcao: 'diagonal' }, 0)).toBeNull()
    expect(lerColega({ ...msg, cores: { ...cores, pele: 'red; background:url(x)' } }, 0)).toBeNull()
    expect(lerColega({ ...msg, id: 'x'.repeat(100) }, 0)).toBeNull()
  })

  it('segura a posição dentro do mapa e corta apelido comprido', () => {
    const c = lerColega({ ...msg, x: 99999, y: -5, apelido: 'a'.repeat(100) }, 0)
    expect(c?.x).toBe(2000)
    expect(c?.y).toBe(0)
    expect(c?.apelido.length).toBe(40)
  })

  it('tira quem ficou quieto e limita a quantidade', () => {
    const mapa = new Map<string, Colega>()
    const velho = lerColega({ ...msg, id: 'velho' }, 0)
    if (velho) mapa.set('velho', velho)
    for (let i = 0; i < MAX_COLEGAS + 5; i++) {
      const c = lerColega({ ...msg, id: `c${i}` }, 10_000 + i)
      if (c) mapa.set(c.id, c)
    }
    podarColegas(mapa, 10_000 + SUMIU_APOS_MS - 1)
    expect(mapa.has('velho')).toBe(false)
    expect(mapa.size).toBe(MAX_COLEGAS)
  })

  it('lê o sinal de aula ao vivo e recusa o que não for número e sala', () => {
    expect(lerAula({ aulaId: 12, sala: 'sala-7' }, 5)).toEqual({ aulaId: 12, sala: 'sala-7', visto: 5 })
    expect(lerAula({ aulaId: '12', sala: 'sala-7' }, 5)).toBeNull()
    expect(lerAula({ aulaId: 1.5, sala: 'sala-7' }, 5)).toBeNull()
    expect(lerAula({ aulaId: 12, sala: '<img onerror=x>' }, 5)).toBeNull()
  })

  it('desliza o colega entre os pontos recebidos, um pouco no passado', () => {
    const mapa = new Map<string, Colega>()
    const a = lerColega({ ...msg, x: 100, y: 80 }, 1000)
    const b = lerColega({ ...msg, x: 120, y: 80 }, 1200)
    if (!a || !b) throw new Error('mensagem inválida')
    receberColega(mapa, a)
    const c = receberColega(mapa, b)
    expect(c.amostras?.length).toBe(2)
    // no meio do caminho entre os dois pontos
    expect(posicaoNaTela(c, 1100 + ATRASO_MS).x).toBeCloseTo(110)
    // antes do primeiro ponto: fica nele
    expect(posicaoNaTela(c, 900).x).toBe(100)
    // muito depois do último: parado no último ponto
    expect(posicaoNaTela(c, 5000).x).toBe(120)
  })

  it('salto grande ou troca de andar vai direto, sem deslizar', () => {
    const mapa = new Map<string, Colega>()
    const a = lerColega({ ...msg, x: 100, y: 80 }, 1000)
    const longe = lerColega({ ...msg, x: 600, y: 80 }, 1200)
    if (!a || !longe) throw new Error('mensagem inválida')
    receberColega(mapa, a)
    const c = receberColega(mapa, longe)
    expect(c.amostras?.length).toBe(1)
    expect(posicaoNaTela(c, 1200).x).toBe(600)
  })

  it('quem sai fica "off" no lugar e não é podado; quem está na Presença também fica', () => {
    const mapa = new Map<string, Colega>()
    const a = lerColega({ ...msg, id: 'saiu' }, 0)
    const b = lerColega({ ...msg, id: 'parado' }, 0)
    if (!a || !b) throw new Error('mensagem inválida')
    receberColega(mapa, a)
    receberColega(mapa, { ...b, presente: true })
    marcarOff(mapa, 'saiu')
    expect(mapa.get('saiu')?.off).toBe(true)
    podarColegas(mapa, SUMIU_APOS_MS * 10)
    expect(mapa.has('saiu')).toBe(true)
    expect(mapa.has('parado')).toBe(true)
    // voltou: deixa de ser "off"
    const volta = lerColega({ ...msg, id: 'saiu' }, 1)
    if (!volta) throw new Error('mensagem inválida')
    expect(receberColega(mapa, volta).off).toBe(false)
  })
})
