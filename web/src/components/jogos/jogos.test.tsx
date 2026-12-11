import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CacaPalavras } from './CacaPalavras'
import { Forca } from './Forca'
import { Memoria } from './Memoria'
import { celulasDaPalavra, criarBaralho, gerarCacaPalavras, normalizar, pontosDaMemoria, sorteioComSemente } from '../../lib/jogos'

describe('Memória', () => {
  it('acertando todos os pares termina e calcula os pontos', async () => {
    const aoTerminar = vi.fn()
    // O componente sorteia o baralho uma vez com a semente; repetimos a semente para saber a ordem.
    const baralho = criarBaralho('facil', sorteioComSemente(9))
    render(<Memoria nivel="facil" aoTerminar={aoTerminar} sorteio={sorteioComSemente(9)} />)
    const usadas = new Set<number>()
    for (let i = 0; i < baralho.length; i++) {
      if (usadas.has(i)) continue
      const j = baralho.findIndex((f, k) => k !== i && f === baralho[i])
      usadas.add(i)
      usadas.add(j)
      await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Carta ${i + 1},`) }))
      await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Carta ${j + 1},`) }))
    }
    await waitFor(() => expect(aoTerminar).toHaveBeenCalledTimes(1))
    const [pontos, resumo] = aoTerminar.mock.calls[0] as [number, string]
    expect(pontos).toBeLessThanOrEqual(pontosDaMemoria('facil', 0, 0))
    expect(pontos).toBeGreaterThan(400)
    expect(resumo).toMatch(/0 erros/)
  })

  it('par errado conta erro e desvira sozinho', async () => {
    const baralho = criarBaralho('facil', sorteioComSemente(9))
    const j = baralho.findIndex((f) => f !== baralho[0])
    render(<Memoria nivel="facil" aoTerminar={() => {}} sorteio={sorteioComSemente(9)} esperaDoErro={20} />)
    await userEvent.click(screen.getByRole('button', { name: /^Carta 1,/ }))
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Carta ${j + 1},`) }))
    expect(await screen.findByText(/Erros: 1/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByRole('button', { name: /virada para baixo/ })).toHaveLength(16))
  })
})

describe('Forca', () => {
  it('acertar as letras da palavra mostra “Acertou!” e segue até o resultado', async () => {
    const aoTerminar = vi.fn()
    render(<Forca nivel="facil" aoTerminar={aoTerminar} sorteio={sorteioComSemente(4)} />)
    for (let rodada = 0; rodada < 5; rodada++) {
      // A palavra aparece só como letras escondidas; tenta o alfabeto todo até ganhar.
      for (const l of 'EAOSRINDMTUCLPVGHQBFZJXKWY') {
        if (screen.queryByText('Acertou!')) break
        const tecla = screen.queryByRole('button', { name: l })
        if (tecla && !(tecla as HTMLButtonElement).disabled) await userEvent.click(tecla)
        if (screen.queryByText(/Era/)) break
      }
      await userEvent.click(await screen.findByRole('button', { name: /Próxima palavra|Ver resultado/ }))
    }
    expect(aoTerminar).toHaveBeenCalledTimes(1)
    expect(aoTerminar.mock.calls[0]?.[0]).toBeGreaterThanOrEqual(0)
  }, 20000)
})

describe('Caça-palavras', () => {
  it('marcar as palavras certas termina o jogo', async () => {
    const aoTerminar = vi.fn()
    const jogo = gerarCacaPalavras('facil', sorteioComSemente(6))
    render(<CacaPalavras nivel="facil" aoTerminar={aoTerminar} sorteio={sorteioComSemente(6)} />)
    for (const p of jogo.palavras) {
      const cs = celulasDaPalavra(p)
      const nome = (c: { linha: number; coluna: number }) => new RegExp(`^Linha ${c.linha + 1}, coluna ${c.coluna + 1},`)
      await userEvent.click(screen.getByRole('button', { name: nome(cs[0]!) }))
      await userEvent.click(screen.getByRole('button', { name: nome(cs[cs.length - 1]!) }))
      expect(screen.getAllByText(normalizar(p.palavra).length ? p.palavra : '').length).toBeGreaterThan(0)
    }
    await waitFor(() => expect(aoTerminar).toHaveBeenCalledTimes(1))
    expect(aoTerminar.mock.calls[0]?.[1]).toMatch(/5 palavras/)
  })

  it('marcar letras que não formam palavra avisa e não conta', async () => {
    render(<CacaPalavras nivel="facil" aoTerminar={() => {}} sorteio={sorteioComSemente(6)} />)
    await userEvent.click(screen.getByRole('button', { name: /^Linha 1, coluna 1,/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Linha 2, coluna 3,/ }))
    expect(screen.getByText(/não é uma das palavras/)).toBeInTheDocument()
    expect(screen.getByText('Achadas: 0 de 5')).toBeInTheDocument()
  })
})

describe('Caça-bugs (tela)', () => {
  it('mostra a tela, os controles e as instruções, e começa com as vidas cheias', async () => {
    const { CacaBugs } = await import('./CacaBugs')
    render(<CacaBugs nivel="facil" aoTerminar={() => {}} />)
    expect(screen.getByRole('img', { name: /Tela do Caça-bugs/ })).toBeInTheDocument()
    for (const nome of ['Pular', 'Atirar']) expect(screen.getByRole('button', { name: nome })).toBeInTheDocument()
    expect(screen.getByText(/Pontos: 0 · Vidas: 3/)).toBeInTheDocument()
    expect(screen.getByText(/acertar um código certo custa uma vida/)).toBeInTheDocument()
  })
})

describe('Xadrez (tela)', () => {
  it('mostra o tabuleiro, joga um lance e o computador responde', async () => {
    const { Xadrez } = await import('./Xadrez')
    render(<Xadrez nivel="facil" aoTerminar={() => {}} apelido="Cometa Veloz" sorteio={sorteioComSemente(2)} />)
    expect(screen.getAllByRole('gridcell')).toHaveLength(64)
    expect(screen.getByText('Cometa Veloz')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('gridcell', { name: /^e2, peão Sol/ }))
    expect(screen.getByRole('gridcell', { name: /^e4, vazia, lance possível/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('gridcell', { name: /^e4, vazia/ }))
    expect(screen.getByRole('gridcell', { name: /^e4, peão Sol/ })).toBeInTheDocument()
    expect(screen.getByText(/computador está pensando/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText(/Sua vez/)).toBeInTheDocument(), { timeout: 3000 })
  })
})

describe('Futebol (tela)', () => {
  it('mostra o campo, os controles e o placar zerado', async () => {
    const { Futebol } = await import('./Futebol')
    render(<Futebol nivel="medio" aoTerminar={() => {}} />)
    expect(screen.getByRole('img', { name: /Campo de futebol espacial/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chutar' })).toBeInTheDocument()
    expect(screen.getByText(/Sol 0 × 0 Gelo/)).toBeInTheDocument()
  })
})

describe('Impostor (tela)', () => {
  it('mostra a nave, o progresso das tarefas e o botão de usar', async () => {
    const { Impostor } = await import('./Impostor')
    render(<Impostor nivel="medio" aoTerminar={() => {}} />)
    expect(screen.getByRole('img', { name: /Nave infectada/ })).toBeInTheDocument()
    expect(screen.getByText(/Tarefas da nave: 0\/6/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Usar \/ Relatar/ })).toBeInTheDocument()
  })
})

describe('Xadrez ao vivo (tela)', () => {
  it('abre o saguão e mostra o botão de criar desafio', async () => {
    vi.doMock('../../lib/ao-vivo', async (original) => ({
      ...(await original<typeof import('../../lib/ao-vivo')>()),
      entrarNosJogos: () => ({ oferecer() {}, cancelar() {}, aceitar() {}, lance() {}, sair() {}, fechar() {} }),
    }))
    const { XadrezAoVivo } = await import('./XadrezAoVivo')
    render(<XadrezAoVivo meuId="u1" apelido="Cometa Veloz" aoSair={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Criar desafio' }))
    expect(screen.getByText(/Esperando um colega aceitar/)).toBeInTheDocument()
    expect(screen.getByText(/Nenhum colega desafiando/)).toBeInTheDocument()
    vi.doUnmock('../../lib/ao-vivo')
  })
})

describe('Futebol ao vivo (tela)', () => {
  it('abre o saguão com o texto do futebol', async () => {
    vi.doMock('../../lib/ao-vivo', async (original) => ({
      ...(await original<typeof import('../../lib/ao-vivo')>()),
      entrarNosJogos: () => ({ oferecer() {}, cancelar() {}, aceitar() {}, lance() {}, estado() {}, entrada() {}, sair() {}, fechar() {} }),
    }))
    const { FutebolAoVivo } = await import('./FutebolAoVivo')
    render(<FutebolAoVivo meuId="u1" apelido="Cometa Veloz" aoSair={() => {}} />)
    expect(screen.getByText(/Futebol 3 contra 3 com um colega/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar desafio' })).toBeInTheDocument()
    vi.doUnmock('../../lib/ao-vivo')
  })
})

describe('Continuar partida salva', () => {
  it('memória volta com os pares achados e os erros, e avisa a cada jogada', async () => {
    const baralho = criarBaralho('facil', sorteioComSemente(9))
    const j = baralho.findIndex((f, k) => k !== 0 && f === baralho[0])
    const aoMudar = vi.fn()
    render(<Memoria nivel="facil" aoTerminar={() => {}} salvo={{ baralho, achadas: [0, j], erros: 3, segundos: 40 }} aoMudar={aoMudar} esperaDoErro={10} />)
    expect(screen.getByText(/Pares: 1 de 8 · Erros: 3/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /virada para baixo/ })).toHaveLength(14)
    const a = baralho.findIndex((_, k) => k !== 0 && k !== j)
    const b = baralho.findIndex((f, k) => k !== a && k !== 0 && k !== j && f !== baralho[a])
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Carta ${a + 1},`) }))
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Carta ${b + 1},`) }))
    await waitFor(() => expect(aoMudar).toHaveBeenCalled())
    const ultimo = aoMudar.mock.calls.at(-1)?.[0] as { erros: number; segundos: number; baralho: number[] }
    expect(ultimo.erros).toBe(4)
    expect(ultimo.segundos).toBeGreaterThanOrEqual(40)
    expect(ultimo.baralho).toEqual(baralho)
  })

  it('forca volta na mesma palavra com as letras já tentadas', () => {
    render(
      <Forca
        nivel="facil"
        aoTerminar={() => {}}
        salvo={{ palavras: ['PRINT', 'INPUT', 'WHILE', 'LISTA', 'TEXTO'], indice: 2, tentativas: ['W', 'Z'], pontos: 120, acertos: 2, contada: false }}
      />,
    )
    expect(screen.getByText(/Palavra 3 de 5 · Pontos: 120/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'W' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Z' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'A' })).toBeEnabled()
  })
})
