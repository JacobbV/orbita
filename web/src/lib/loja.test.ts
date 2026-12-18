import { describe, expect, it } from 'vitest'
import { lerCatalogo, nomeDoChefeDaChave, situacaoDaPeca } from './loja'

const catalogo = lerCatalogo([
  { id: 'chefe-bugzilla', preco: null, na_loja: false, xp_minimo: 0, chefe_chave: 'bugzilla' },
  { id: 'pet-gato', preco: 100, na_loja: true, xp_minimo: 0 },
  { id: 'roupa-simples', preco: null, na_loja: false, xp_minimo: 0 },
])

describe('situação das peças raras de chefe', () => {
  it('peça de chefe fica trancada até o aluno derrotar o chefe', () => {
    const loja = { pecas: catalogo, compradas: new Set<string>(), xp: 9999, chefesGanhas: new Set<string>() }
    expect(situacaoDaPeca('chefe-bugzilla', loja, 0)).toEqual({ tipo: 'chefe', chefe: 'Bugzilla' })
  })

  it('depois da derrota a peça fica livre', () => {
    const loja = { pecas: catalogo, compradas: new Set<string>(), xp: 0, chefesGanhas: new Set(['chefe-bugzilla']) }
    expect(situacaoDaPeca('chefe-bugzilla', loja, 0)).toEqual({ tipo: 'livre' })
  })

  it('peças da loja e comuns não mudam', () => {
    const loja = { pecas: catalogo, compradas: new Set<string>(), xp: 0, chefesGanhas: new Set<string>() }
    expect(situacaoDaPeca('pet-gato', loja, 0)).toEqual({ tipo: 'loja', preco: 100, aVenda: true })
    expect(situacaoDaPeca('roupa-simples', loja, 0)).toEqual({ tipo: 'livre' })
  })

  it('nome do chefe pela chave, com a chave de volta se for desconhecida', () => {
    expect(nomeDoChefeDaChave('hidra do if')).toBe('Hidra do If')
    expect(nomeDoChefeDaChave('outro')).toBe('outro')
  })
})
