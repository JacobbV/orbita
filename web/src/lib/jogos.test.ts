import { describe, expect, it } from 'vitest'
import {
  celulasDaPalavra,
  criarBaralho,
  ERROS_DA_FORCA,
  estadoDaForca,
  gerarCacaPalavras,
  linhaEntre,
  NIVEIS,
  normalizar,
  DICAS,
  dicaDaPalavra,
  PALAVRAS_DA_FORCA,
  PALAVRAS_DO_CACA_PALAVRAS,
  PALAVRAS_DO_CACA,
  PARES_DA_MEMORIA,
  palavraMarcada,
  pontosDaForca,
  pontosDaMemoria,
  pontosDoCaca,
  separarVoceNoJogo,
  sorteioComSemente,
  sortearPalavras,
  TAMANHO_DA_GRADE,
  type LinhaDoRankingDoJogo,
} from './jogos'

describe('sorteio e texto', () => {
  it('o sorteio com semente se repete', () => {
    const a = sorteioComSemente(7)
    const b = sorteioComSemente(7)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('normaliza acentos', () => {
    expect(normalizar('Variável Função')).toBe('VARIAVEL FUNCAO')
  })
})

describe('memória', () => {
  it('cada figura aparece duas vezes e o total bate com o nível', () => {
    for (const n of NIVEIS) {
      const b = criarBaralho(n, sorteioComSemente(3))
      expect(b).toHaveLength(PARES_DA_MEMORIA[n] * 2)
      const contagem = new Map<number, number>()
      for (const f of b) contagem.set(f, (contagem.get(f) ?? 0) + 1)
      expect([...contagem.values()].every((c) => c === 2)).toBe(true)
    }
  })
  it('pontos caem com erros e tempo, sem ficar negativos', () => {
    expect(pontosDaMemoria('facil', 0, 0)).toBe(480)
    expect(pontosDaMemoria('facil', 2, 30)).toBe(480 - 12 - 30)
    expect(pontosDaMemoria('facil', 500, 5000)).toBe(0)
  })
})

describe('forca', () => {
  it('revela as letras com acento e conta os erros', () => {
    const e = estadoDaForca('FUNÇÃO', ['f', 'U', 'x', 'Z'])
    expect(e.mascara).toEqual(['F', 'U', null, null, null, null])
    expect(e.erros).toBe(2)
    expect(e.ganhou).toBe(false)
  })
  it('ganha ao achar todas e perde no sexto erro', () => {
    expect(estadoDaForca('BUG', ['B', 'U', 'G']).ganhou).toBe(true)
    const perdeu = estadoDaForca('BUG', ['A', 'C', 'D', 'E', 'F', 'H'])
    expect(perdeu.erros).toBe(ERROS_DA_FORCA)
    expect(perdeu.perdeu).toBe(true)
  })
  it('letra repetida não conta duas vezes', () => {
    expect(estadoDaForca('BUG', ['A', 'A', 'a']).erros).toBe(1)
  })
  it('pontua melhor com menos erros', () => {
    expect(pontosDaForca(4, 0)).toBeGreaterThan(pontosDaForca(4, 3))
  })
  it('sorteia 5 palavras do nível', () => {
    for (const n of NIVEIS) {
      const p = sortearPalavras(n, sorteioComSemente(1))
      expect(p).toHaveLength(5)
      expect(p.every((x) => PALAVRAS_DA_FORCA[n].includes(x))).toBe(true)
    }
  })
})

describe('caça-palavras', () => {
  it('coloca as palavras na grade, sem sair dela', () => {
    for (const n of NIVEIS) {
      const jogo = gerarCacaPalavras(n, sorteioComSemente(11))
      expect(jogo.grade).toHaveLength(TAMANHO_DA_GRADE[n])
      expect(jogo.palavras.length).toBe(PALAVRAS_DO_CACA[n])
      for (const p of jogo.palavras) {
        const letras = celulasDaPalavra(p).map((c) => jogo.grade[c.linha]?.[c.coluna])
        expect(letras.join('')).toBe(normalizar(p.palavra))
      }
    }
  })
  it('a mesma semente gera a mesma grade', () => {
    expect(gerarCacaPalavras('medio', sorteioComSemente(5))).toEqual(gerarCacaPalavras('medio', sorteioComSemente(5)))
  })
  it('linha entre dois cliques: reta ou diagonal, senão null', () => {
    expect(linhaEntre({ linha: 0, coluna: 0 }, { linha: 0, coluna: 3 })).toHaveLength(4)
    expect(linhaEntre({ linha: 0, coluna: 0 }, { linha: 2, coluna: 2 })).toHaveLength(3)
    expect(linhaEntre({ linha: 0, coluna: 0 }, { linha: 1, coluna: 2 })).toBeNull()
  })
  it('reconhece a palavra marcada nos dois sentidos', () => {
    const jogo = gerarCacaPalavras('dificil', sorteioComSemente(2))
    const p = jogo.palavras[0]!
    const cs = celulasDaPalavra(p)
    expect(palavraMarcada(jogo, cs[0]!, cs[cs.length - 1]!)).toBe(p)
    expect(palavraMarcada(jogo, cs[cs.length - 1]!, cs[0]!)).toBe(p)
    expect(palavraMarcada(jogo, cs[0]!, cs[0]!)).toBeNull()
  })
  it('pontua pelas palavras e pelo tempo', () => {
    expect(pontosDoCaca('facil', 5, 0)).toBe(1000)
    expect(pontosDoCaca('facil', 5, 9999)).toBe(500)
  })
})

describe('ranking dos jogos', () => {
  const l = (posicao: number, apelido: string, ehVoce = false): LinhaDoRankingDoJogo => ({ posicao, apelido, escolhas: {}, pontos: 10, ehVoce })
  it('separa a própria linha quando está abaixo do top 10', () => {
    const top = Array.from({ length: 10 }, (_, i) => l(i + 1, `A${i}`))
    const r = separarVoceNoJogo([...top, l(14, 'Eu', true)])
    expect(r.top).toHaveLength(10)
    expect(r.voce?.apelido).toBe('Eu')
    expect(separarVoceNoJogo(top).voce).toBeNull()
  })
})

describe('dicas das palavras', () => {
  it('toda palavra da forca e do caça-palavras tem assunto e dica própria', () => {
    const todas = [...Object.values(PALAVRAS_DA_FORCA).flat(), ...PALAVRAS_DO_CACA_PALAVRAS]
    for (const p of todas) {
      expect(DICAS[p], p).toBeDefined()
      expect(dicaDaPalavra(p).dica.length).toBeGreaterThan(5)
    }
  })
})
