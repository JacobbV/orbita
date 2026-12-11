import { estadoInicial } from './xadrez'
import { novoEstado as novoCastelo } from './castelo'
import { novoEstado as novoCacaBugs } from './cacaBugs'
import { criarBaralho, gerarCacaPalavras, sortearPalavras, sorteioComSemente } from './jogos'
import { fotoDaAcao, lerCaca, lerCacaBugs, lerCastelo, lerForca, lerMemoria, lerXadrez } from './estadosSalvos'

const rpc = vi.fn(async () => ({ data: null, error: null }))
vi.mock('./supabase', () => ({ supabase: () => ({ rpc }) }))

const { chaveDaVaga, criarGuardador, juntarPartidas, textoDeQuando, venceu, jogoSalva } = await import('./partidasSalvas')

const ALUNO = { perfilId: 'a1', modo: 'aluno' as const }
const AGORA = Date.parse('2026-12-11T12:00:00Z')
const antes = (min: number) => new Date(AGORA - min * 60000).toISOString()

beforeEach(() => {
  localStorage.clear()
  rpc.mockClear()
})

describe('partidas salvas', () => {
  it('só os jogos longos salvam', () => {
    expect(jogoSalva('xadrez')).toBe(true)
    expect(jogoSalva('caca-bugs')).toBe(true)
    expect(jogoSalva('futebol')).toBe(false)
    expect(jogoSalva('impostor')).toBe(false)
  })

  it('a fase extra do caça-bugs é uma vaga à parte', () => {
    expect(chaveDaVaga({ jogo: 'caca-bugs', nivel: 'dificil' })).not.toBe(chaveDaVaga({ jogo: 'caca-bugs', nivel: 'dificil', fase: 'gelo' }))
  })

  it('junta banco e navegador: na mesma vaga fica a mais recente e some a de mais de 30 dias', () => {
    const banco = [
      { jogo: 'forca' as const, nivel: 'facil' as const, estado: { de: 'banco' }, atualizadoEm: antes(10) },
      { jogo: 'xadrez' as const, nivel: 'medio' as const, estado: {}, atualizadoEm: antes(31 * 24 * 60) },
    ]
    const local = [{ jogo: 'forca' as const, nivel: 'facil' as const, estado: { de: 'local' }, atualizadoEm: antes(2) }]
    const r = juntarPartidas(banco, local, AGORA)
    expect(r).toHaveLength(1)
    expect(r[0]?.estado).toEqual({ de: 'local' })
    expect(venceu(antes(29 * 24 * 60), AGORA)).toBe(false)
  })

  it('escreve quando foi salva em português', () => {
    expect(textoDeQuando(antes(0), AGORA)).toBe('agora há pouco')
    expect(textoDeQuando(antes(5), AGORA)).toBe('há 5 min')
    expect(textoDeQuando(antes(180), AGORA)).toBe('há 3 h')
    expect(textoDeQuando(antes(26 * 60), AGORA)).toBe('ontem')
    expect(textoDeQuando(antes(4 * 24 * 60), AGORA)).toBe('há 4 dias')
  })

  it('guardador: grava no navegador na hora e no banco só depois da espera, uma vez', async () => {
    vi.useFakeTimers()
    const g = criarGuardador(ALUNO, { jogo: 'forca', nivel: 'facil' }, 1000)
    g.mudar({ indice: 1 })
    g.mudar({ indice: 2 })
    expect(JSON.parse(localStorage.getItem('orbita:partidas:aluno:a1') ?? '{}')['forca|facil|'].estado).toEqual({ indice: 2 })
    expect(rpc).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('salvar_partida', { p_jogo: 'forca', p_nivel: 'facil', p_fase: '', p_estado: { indice: 2 } })
    vi.useRealTimers()
  })

  it('guardador: descarregar grava já; professor e ninja não usam o banco', async () => {
    const g = criarGuardador(ALUNO, { jogo: 'memoria', nivel: 'medio' }, 60000)
    g.mudar({ erros: 1 })
    g.descarregar()
    await Promise.resolve()
    await Promise.resolve()
    expect(rpc).toHaveBeenCalledTimes(1)

    const n = criarGuardador({ perfilId: 'p1', modo: 'ninja' }, { jogo: 'memoria', nivel: 'medio' }, 0)
    n.mudar({ erros: 1 })
    n.descarregar()
    await Promise.resolve()
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('orbita:partidas:ninja:p1')).not.toBeNull()
  })
})

describe('leitura das partidas salvas', () => {
  it('aceita o que o próprio jogo salvou', () => {
    const baralho = criarBaralho('facil', sorteioComSemente(1))
    expect(lerMemoria({ baralho, achadas: [0], erros: 2, segundos: 30 }, 'facil')).not.toBeNull()
    expect(lerCaca({ jogo: gerarCacaPalavras('medio', sorteioComSemente(2)), achadas: [], segundos: 5 }, 'medio')).not.toBeNull()
    expect(lerForca({ palavras: sortearPalavras('facil', sorteioComSemente(3)), indice: 2, tentativas: ['A'], pontos: 10, acertos: 1, contada: false })).not.toBeNull()
    expect(lerXadrez(JSON.parse(JSON.stringify({ estado: estadoInicial(), ultimo: { de: 52, para: 36 } })))).not.toBeNull()
    expect(lerCastelo(JSON.parse(JSON.stringify({ estado: fotoDaAcao(novoCastelo('facil')) })))).not.toBeNull()
    expect(lerCacaBugs(JSON.parse(JSON.stringify({ estado: fotoDaAcao(novoCacaBugs('dificil')) })))).not.toBeNull()
  })

  it('recusa partida estragada ou de outro nível (o jogo começa do zero)', () => {
    const baralho = criarBaralho('facil', sorteioComSemente(1))
    expect(lerMemoria({ baralho, achadas: [], erros: 0, segundos: 0 }, 'dificil')).toBeNull()
    expect(lerMemoria(null, 'facil')).toBeNull()
    expect(lerCaca({ jogo: gerarCacaPalavras('facil', sorteioComSemente(2)), achadas: [], segundos: 0 }, 'dificil')).toBeNull()
    expect(lerForca({ palavras: ['A'], indice: 0, tentativas: [], pontos: 0, acertos: 0, contada: false })).toBeNull()
    expect(lerXadrez({ estado: { tabuleiro: [], vez: 'b' } })).toBeNull()
    expect(lerCastelo({ estado: { ...novoCastelo('facil'), fim: 'perdeu' } })).toBeNull()
    expect(lerCacaBugs({ estado: { x: 'longe' } })).toBeNull()
  })

  it('a foto do jogo de ação tira tiros e golpes pela metade', () => {
    const e = { ...novoCacaBugs('facil'), vx: 1, vy: -200, tiros: [{ x: 1 }], aviso: 'Oi' }
    const f = fotoDaAcao(e as never) as unknown as Record<string, unknown>
    expect(f.vx).toBe(0)
    expect(f.vy).toBe(0)
    expect(f.tiros).toEqual([])
    expect(f.aviso).toBe('')
  })
})
