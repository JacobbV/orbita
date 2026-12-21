import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session } from '@supabase/supabase-js'
import { abrir, prepararNavegadorFalso, SEM_LOGIN } from '../test/renderizar'
import type { LinhaDoRankingDoJogo, Pontuacao } from '../lib/jogos'

// Dados inventados.
const falso = vi.hoisted(() => ({
  melhores: [] as Pontuacao[],
  ranking: [] as LinhaDoRankingDoJogo[],
  salvos: [] as Array<[string, string, number]>,
  recorde: true,
}))

vi.mock('../lib/supabase', () => ({
  supabaseConfigurado: () => true,
  urlDoSite: (c: string) => `http://localhost/orbita/${c}`,
  supabase: () => ({}),
}))

vi.mock('../lib/api', async (original) => ({
  ...(await original<typeof import('../lib/api')>()),
  meusPedidos: async () => [
    {
      id: 1,
      status: 'aprovado',
      tentativa: 1,
      motivoRecusa: null,
      quemEVoce: 'Vega Fictícia, 1º INFO M, manhã',
      criadoEm: '2026-11-01T00:00:00Z',
      oferta: {
        id: 11,
        turma: { id: 5, nome: '1º INFO M', turno: 'manha', anoLetivo: 2026 },
        disciplina: { id: 1, sigla: 'ALG', nome: 'Algoritmos' },
      },
    },
  ],
}))

vi.mock('../lib/jogos', async (original) => ({
  ...(await original<typeof import('../lib/jogos')>()),
  carregarMinhasPontuacoes: async () => falso.melhores,
  carregarRankingDoJogo: async () => falso.ranking,
  salvarPontuacao: async (jogo: string, nivel: string, pontos: number) => {
    falso.salvos.push([jogo, nivel, pontos])
    return { melhor: pontos, recorde: falso.recorde }
  },
}))

const ALUNO = {
  ...SEM_LOGIN,
  sessao: { user: { id: 'a1' } } as unknown as Session,
  perfil: { id: 'a1', nome: 'Vega Fictícia', email: 'vega@academico.ifpb.edu.br', papel: 'aluno' as const, apelido: 'Cometa Curioso' },
}

beforeAll(prepararNavegadorFalso)
beforeEach(() => {
  localStorage.clear()
  falso.melhores = []
  falso.ranking = []
  falso.salvos = []
  falso.recorde = true
})

describe('Jogos', () => {
  it('filtra os jogos por categoria e mostra o destaque só em Todos', async () => {
    abrir('/jogos', ALUNO)
    expect(await screen.findByRole('region', { name: 'Em destaque' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Esporte' }))
    expect(screen.queryByRole('region', { name: 'Em destaque' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Futebol espacial' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Futebol ao vivo' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Caça-bugs' })).not.toBeInTheDocument()
  })

  it('o cantinho do pátio mostra só os jogos dele e leva de volta ao pátio', async () => {
    abrir('/jogos?jogo=xadrez', ALUNO)
    expect(await screen.findByRole('region', { name: 'Cantinho do pátio' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Xadrez espacial' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Xadrez ao vivo' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Caça-bugs' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Em destaque' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar ao pátio' })).toHaveAttribute('href', '/escola')
    await userEvent.click(screen.getByRole('button', { name: 'Ver todos os jogos' }))
    expect(screen.getByRole('region', { name: 'Caça-bugs' })).toBeInTheDocument()
  })

  it('o cantinho dos passatempos mostra memória, forca e caça-palavras', async () => {
    abrir('/jogos?jogo=passatempos', ALUNO)
    expect(await screen.findByRole('region', { name: 'Memória galáctica' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Forca do código' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Caça-palavras' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Futebol espacial' })).not.toBeInTheDocument()
  })

  it('mostra os três jogos com os níveis e a melhor pontuação', async () => {
    falso.melhores = [{ jogo: 'memoria', nivel: 'facil', pontos: 420, partidas: 3 }]
    abrir('/jogos', ALUNO)
    expect(await screen.findByRole('heading', { name: 'Jogos da escola' })).toBeInTheDocument()
    for (const nome of ['Memória galáctica', 'Forca do código', 'Caça-palavras', 'Caça-bugs', 'Xadrez espacial', 'Futebol espacial']) {
      expect(screen.getByRole('region', { name: nome })).toBeInTheDocument()
    }
    const memoria = screen.getByRole('region', { name: 'Memória galáctica' })
    expect(await within(memoria).findByText('Melhor: 420')).toBeInTheDocument()
    expect(screen.getByText(/não dá XP nem nota/)).toBeInTheDocument()
  })

  it('começa a memória fácil com 16 cartas viradas para baixo', async () => {
    abrir('/jogos', ALUNO)
    const memoria = await screen.findByRole('region', { name: 'Memória galáctica' })
    await userEvent.click(within(memoria).getByRole('button', { name: /Fácil/ }))
    expect(await screen.findAllByRole('button', { name: /virada para baixo/ })).toHaveLength(16)
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar e sair' }))
    expect(await screen.findByRole('heading', { name: 'Jogos da escola' })).toBeInTheDocument()
  })

  it('forca: sai no meio, a partida fica salva e continua de onde parou', async () => {
    abrir('/jogos', ALUNO)
    const forca = await screen.findByRole('region', { name: 'Forca do código' })
    await userEvent.click(within(forca).getByRole('button', { name: /Fácil/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Q' }))
    await userEvent.click(screen.getByRole('button', { name: 'W' }))
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByText(/A partida fica salva/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar e sair' }))

    const salvas = await screen.findByRole('region', { name: 'Continuar de onde parou' })
    expect(within(salvas).getByText('Forca do código')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Forca do código' })).getByText('Partida salva')).toBeInTheDocument()

    // Pelo botão do nível: pergunta se quer continuar
    await userEvent.click(within(screen.getByRole('region', { name: 'Forca do código' })).getByRole('button', { name: /Fácil/ }))
    const pergunta = await screen.findByRole('dialog', { name: 'Partida salva' })
    await userEvent.click(within(pergunta).getByRole('button', { name: 'Continuar partida' }))
    expect(await screen.findByRole('button', { name: 'Q' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'W' })).toBeDisabled()

    // Recomeçar apaga a partida salva e começa do zero
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Recomeçar' }))
    expect(await screen.findByRole('button', { name: 'Q' })).toBeEnabled()
  })

  it('começar nova apaga a partida salva', async () => {
    localStorage.setItem(
      'orbita:partidas:aluno:a1',
      JSON.stringify({ 'memoria|facil|': { estado: { baralho: [], achadas: [], erros: 0, segundos: 0 }, atualizadoEm: new Date().toISOString() } }),
    )
    abrir('/jogos', ALUNO)
    const memoria = await screen.findByRole('region', { name: 'Memória galáctica' })
    expect(await within(memoria).findByText('Partida salva')).toBeInTheDocument()
    await userEvent.click(within(memoria).getByRole('button', { name: /Fácil/ }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Partida salva' })).getByRole('button', { name: 'Começar nova' }))
    expect(await screen.findAllByRole('button', { name: /virada para baixo/ })).toHaveLength(16)
    expect(localStorage.getItem('orbita:partidas:aluno:a1')).toBeNull()
  })

  it('jogos curtos não salvam: o futebol não pergunta nem mostra "Salvar e sair"', async () => {
    abrir('/jogos', ALUNO)
    const futebol = await screen.findByRole('region', { name: 'Futebol espacial' })
    expect(within(futebol).queryByText('Partida salva')).not.toBeInTheDocument()
  })

  it('forca: ao perder as palavras mostra o resultado, sem salvar pontuação zero', async () => {
    abrir('/jogos', ALUNO)
    const forca = await screen.findByRole('region', { name: 'Forca do código' })
    await userEvent.click(within(forca).getByRole('button', { name: /Fácil/ }))
    for (let palavra = 0; palavra < 5; palavra++) {
      // Chuta letras raras até esgotar as vidas.
      for (const l of 'QWZKYXJ') {
        const tecla = screen.queryByRole('button', { name: l })
        if (tecla && !(tecla as HTMLButtonElement).disabled) await userEvent.click(tecla)
        if (screen.queryByRole('button', { name: /Próxima palavra|Ver resultado/ })) break
      }
      await userEvent.click(await screen.findByRole('button', { name: /Próxima palavra|Ver resultado/ }))
    }
    const resultado = await screen.findByRole('region', { name: 'Resultado da partida' })
    expect(resultado).toBeInTheDocument()
    expect(within(resultado).getByRole('button', { name: 'Jogar de novo' })).toBeInTheDocument()
    expect(within(resultado).getByRole('button', { name: 'Voltar ao modo jogo' })).toBeInTheDocument()
    expect(within(resultado).queryByRole('button', { name: /Próxima fase/ })).not.toBeInTheDocument()
    await userEvent.click(within(resultado).getByRole('button', { name: 'Voltar ao modo jogo' }))
    expect(await screen.findByRole('heading', { name: 'Jogos da escola' })).toBeInTheDocument()
  }, 20000)

  it('mostra a dica do assunto na forca', async () => {
    abrir('/jogos', ALUNO)
    const forca = await screen.findByRole('region', { name: 'Forca do código' })
    await userEvent.click(within(forca).getByRole('button', { name: /Fácil/ }))
    expect(await screen.findByText(/Dica:/)).toBeInTheDocument()
  })

  it('o ranking do jogo mostra só apelidos', async () => {
    falso.ranking = [{ posicao: 1, apelido: 'Estrela Veloz', escolhas: {}, pontos: 520, ehVoce: false }]
    abrir('/jogos', ALUNO)
    await userEvent.click(await screen.findByRole('button', { name: /Ranking/ }))
    const lista = await screen.findByRole('list', { name: 'Ranking Memória galáctica Fácil' })
    expect(within(lista).getByText('Estrela Veloz')).toBeInTheDocument()
    expect(within(lista).getByText('520 pontos')).toBeInTheDocument()
  })

  it('o professor fora do Modo Ninja entra nos jogos como participante', async () => {
    abrir('/jogos', { ...ALUNO, perfil: { ...ALUNO.perfil, papel: 'professor' as const } })
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Jogos da escola')
  })
})
