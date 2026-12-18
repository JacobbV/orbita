import { describe, expect, it } from 'vitest'
import { PECAS } from '../arte/avatar'
import { desenhoDoItem } from '../arte/mochila'
import { lerCatalogo, type Loja } from './loja'
import { contarTrofeus, filtrarItens, medalhasDaMochila, montarItens, origemDaPeca } from './mochila'

// Dados inventados.
const CHEFES: Record<string, string> = {
  'chefe-bugzilla': 'bugzilla',
  'pet-hidra': 'hidra do if',
  'chefe-verme': 'verme do loop infinito',
  'chefe-colosso': 'colosso de matrizes',
}

function lojaDe(xp: number, compradas: string[] = [], ganhas: string[] = []): Loja {
  return {
    moedas: 10,
    xp,
    patente: 'Cadete',
    xpDaPatente: 0,
    pecas: lerCatalogo(
      PECAS.map((p) => ({
        id: p.id,
        preco: p.id === 'cabelo-coque' ? 15 : null,
        na_loja: p.id === 'cabelo-coque',
        xp_minimo: p.xpMinimo,
        chefe_chave: CHEFES[p.id] ?? null,
      })),
    ),
    compradas: new Set(compradas),
    chefesGanhas: new Set(ganhas),
  }
}

describe('mochila', () => {
  it('aluno novo só tem as peças iniciais do seu papel, sem as de XP', () => {
    const itens = montarItens({ papel: 'aluno', ninja: false, loja: lojaDe(0) })
    const ids = itens.map((i) => i.id)
    expect(ids).toContain('roupa-uniforme')
    expect(ids).not.toContain('roupa-jaqueta-de-piloto')
    expect(ids).not.toContain('roupa-cardiga')
    expect(itens.every((i) => i.camada !== 'cabelo')).toBe(true)
  })

  it('a patente abre as peças de XP', () => {
    const ids = montarItens({ papel: 'aluno', ninja: false, loja: lojaDe(250) }).map((i) => i.id)
    expect(ids).toContain('roupa-jaqueta-de-piloto')
  })

  it('o ninja tem todas as peças da mochila', () => {
    const ninja = montarItens({ papel: 'professor', ninja: true, loja: null })
    const aluno = montarItens({ papel: 'aluno', ninja: false, loja: lojaDe(0) })
    expect(ninja.length).toBeGreaterThan(aluno.length)
    expect(ninja.map((i) => i.id)).toContain('roupa-traje-ninja')
  })

  it('diz de onde veio cada peça', () => {
    const loja = lojaDe(500, ['pet-gato'])
    const por = (id: string) => origemDaPeca(PECAS.find((p) => p.id === id)!, loja)
    expect(por('roupa-uniforme')).toEqual({ raridade: 'comum', origem: 'Peça inicial' })
    expect(por('pet-gato')).toEqual({ raridade: 'loja', origem: 'Comprado na loja' })
    expect(por('roupa-jaqueta-de-piloto').origem).toBe('Liberado pela patente (250 XP)')
  })

  it('filtros separam roupas, acessórios e pets', () => {
    const itens = montarItens({ papel: 'professor', ninja: true, loja: null })
    expect(filtrarItens(itens, 'roupas').every((i) => ['roupa', 'parte-de-baixo', 'pes'].includes(i.camada))).toBe(true)
    expect(filtrarItens(itens, 'extras').every((i) => ['pet', 'fundo'].includes(i.camada))).toBe(true)
    expect(filtrarItens(itens, 'pes').every((i) => i.camada === 'pes')).toBe(true)
    expect(filtrarItens(itens, 'medalhas')).toEqual([])
  })

  it('só as medalhas ganhas entram, e o ninja tem todas', () => {
    const m = [
      { codigo: 'a', nome: 'A', descricao: '', ganhaEm: '2026-12-01T00:00:00Z' },
      { codigo: 'b', nome: 'B', descricao: '', ganhaEm: null },
    ]
    expect(medalhasDaMochila(m, false).map((x) => x.codigo)).toEqual(['a'])
    expect(medalhasDaMochila(m, true)).toHaveLength(2)
  })

  it('o troféu do chefe só entra na mochila de quem o ganhou, como peça rara', () => {
    const sem = montarItens({ papel: 'aluno', ninja: false, loja: lojaDe(0) }).map((i) => i.id)
    expect(sem).not.toContain('chefe-bugzilla')
    const com = montarItens({ papel: 'aluno', ninja: false, loja: lojaDe(0, [], ['chefe-bugzilla']) })
    const bugzilla = com.find((i) => i.id === 'chefe-bugzilla')
    expect(bugzilla?.raridade).toBe('rara')
    expect(bugzilla?.origem).toBe('Derrotou o Bugzilla')
    expect(com[0]?.id).toBe('chefe-bugzilla')
    expect(contarTrofeus(com)).toEqual({ tem: 1, total: 4 })
  })

  it('conta troféus de chefe', () => {
    expect(contarTrofeus([])).toEqual({ tem: 0, total: 4 })
  })

  it('o desenho da peça sozinha não leva pele nem roupa do boneco', () => {
    const d = desenhoDoItem('acessorio-oculos-escuros')!
    expect(d).not.toBeNull()
    expect(d.largura).toBeLessThan(30)
    expect(d.altura).toBeLessThan(12)
    const cores = new Set(d.pixels.flat().filter(Boolean))
    expect(cores.has('#e8b48a')).toBe(false)
  })

  it('toda peça da mochila (menos fundo) tem desenho', () => {
    for (const i of montarItens({ papel: 'professor', ninja: true, loja: null })) {
      if (i.camada === 'fundo') continue
      expect(desenhoDoItem(i.id), i.id).not.toBeNull()
    }
  })
})
