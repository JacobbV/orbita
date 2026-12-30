import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Aviso } from '../components/Aviso'
import { Avatar } from '../components/Avatar'
import type { Escolhas } from '../arte/avatar'
import { carregarAvatar, carregarAvatarNinja } from '../lib/avatar'
import { CacaBugs } from '../components/jogos/CacaBugs'
import { Castelo } from '../components/jogos/Castelo'
import { ClassificacaoDaCorrida, Corrida, PodioDaCorrida } from '../components/jogos/Corrida'
import { CacaPalavras } from '../components/jogos/CacaPalavras'
import { Futebol } from '../components/jogos/Futebol'
import { Impostor } from '../components/jogos/Impostor'
import { Xadrez } from '../components/jogos/Xadrez'
import { XadrezAoVivo } from '../components/jogos/XadrezAoVivo'
import type { ResultadoDaCorrida } from '../lib/corrida'
import { registrarCorrida } from '../lib/corridaGaragem'
import { lerCombinado } from '../lib/ao-vivo'
import { FutebolAoVivo } from '../components/jogos/FutebolAoVivo'
import { Forca } from '../components/jogos/Forca'
import { Memoria } from '../components/jogos/Memoria'
import { Nave } from '../components/jogos/Nave'
import { meusPedidos } from '../lib/api'
import { mensagemDeErro } from '../lib/erros'
import {
  carregarMinhasPontuacoes,
  carregarRankingDoJogo,
  CATEGORIAS,
  CATEGORIA_DO_JOGO,
  type CategoriaDoJogo,
  JOGOS,
  NIVEIS,
  NOME_DA_FASE,
  NOME_DO_NIVEL,
  nomeDoJogo,
  salvarPontuacao,
  separarVoceNoJogo,
  type FaseExtra,
  type JogoId,
  type LinhaDoRankingDoJogo,
  type NivelDoJogo,
  type Pontuacao,
  type ResultadoSalvo,
} from '../lib/jogos'
import { turmasAprovadas } from '../lib/ranking'
import {
  apagarPartida,
  carregarPartidasSalvas,
  chaveDaVaga,
  criarGuardador,
  jogoSalva,
  textoDeQuando,
  type EstadoSalvo,
  type Guarda,
  type Guardador,
  type PartidaSalva,
  type Vaga,
} from '../lib/partidasSalvas'
import { lerCacaBugs, lerCaca, lerCastelo, lerForca, lerMemoria, lerXadrez } from '../lib/estadosSalvos'
import { useModoNinja } from '../ninja/ModoNinja'
import './Jogos.css'

interface Partida {
  jogo: JogoId
  nivel: NivelDoJogo
  /** Fase extra do Caça-bugs (selva): vale como difícil no ranking. */
  fase?: FaseExtra | undefined
  /** Muda a cada nova partida, para o jogo recomeçar do zero. */
  numero: number
  /** Partida salva para continuar de onde parou. */
  salvo?: EstadoSalvo | undefined
  /** Corrida: começa direto na pista, sem passar pela garagem. */
  direto?: boolean | undefined
}

interface Fim {
  jogo: JogoId
  nivel: NivelDoJogo
  fase?: FaseExtra | undefined
  pontos: number
  resumo: string
  salvo: ResultadoSalvo | null
  erro: string | null
  /** Corrida: classificação, tempos e batidas. */
  chegada?: ResultadoDaCorrida | undefined
  /** Corrida: ganhou uma moedinha nesta chegada. */
  moeda?: boolean | undefined
}

const ARTE = (id: string) => `${import.meta.env.BASE_URL}sprites/jogos/${id}.webp`

type Secao = 'jogos' | 'aovivo' | 'estatisticas' | 'ranking'
const SECOES: Array<{ id: Secao; nome: string; icone: string }> = [
  { id: 'jogos', nome: 'Todos os jogos', icone: '🎮' },
  { id: 'aovivo', nome: 'Ao vivo', icone: '⚡' },
  { id: 'estatisticas', nome: 'Minhas estatísticas', icone: '📊' },
  { id: 'ranking', nome: 'Ranking', icone: '🏆' },
]

/** Cantinhos do pátio da escola: o que cada um abre em /jogos?jogo=… */
const CANTINHOS_DE_JOGOS: Record<string, { nome: string; jogos: JogoId[] }> = {
  passatempos: { nome: 'Passatempos', jogos: ['memoria', 'forca', 'caca-palavras'] },
  ...Object.fromEntries(JOGOS.map((j) => [j.id, { nome: j.nome, jogos: [j.id] }])),
}

const AO_VIVO = [
  { id: 'xadrez' as const, nome: 'Xadrez ao vivo', categoria: 'estrategia' as CategoriaDoJogo, arte: 'xadrez', texto: 'Jogue xadrez contra um colega de verdade, na hora. Não vale pontos.' },
  { id: 'futebol' as const, nome: 'Futebol ao vivo', categoria: 'esporte' as CategoriaDoJogo, arte: 'futebol', texto: 'Futebol 3 contra 3 com um colega de verdade: cada um comanda um jogador. Não vale pontos.' },
]

/** A próxima fase depois de uma partida: o próximo nível ou, no Caça-bugs depois do difícil, as fases extras (gelo e selva). */
function proximaFase(fim: Fim): { nivel: NivelDoJogo; fase?: FaseExtra; rotulo: string } | null {
  if (fim.pontos <= 0) return null
  if (fim.jogo === 'caca-bugs' && fim.nivel === 'dificil') {
    if (!fim.fase) return { nivel: 'dificil', fase: 'gelo', rotulo: NOME_DA_FASE.gelo }
    if (fim.fase === 'gelo') return { nivel: 'dificil', fase: 'selva', rotulo: NOME_DA_FASE.selva }
    return null
  }
  const proximo = PROXIMO_NIVEL[fim.nivel]
  return proximo ? { nivel: proximo, rotulo: NOME_DO_NIVEL[proximo] } : null
}

const PROXIMO_NIVEL: Record<NivelDoJogo, NivelDoJogo | null> = { facil: 'medio', medio: 'dificil', dificil: null }

/**
 * Modo jogo: a escola de jogos em tela cheia, fora da moldura do site.
 * Valem só pela diversão: não dão XP nem nota. Só o aluno guarda a melhor pontuação
 * (o professor e o Modo Ninja jogam sem salvar).
 */
export function Jogos() {
  const { perfil } = useAuth()
  const ninja = useModoNinja().ativo
  const guarda = perfil?.papel === 'aluno' && !ninja
  // Professor fora do Modo Ninja: participa com o nome de exibição e o selo (sem salvar, sem ranking).
  const souProfessor = perfil?.papel === 'professor' && !ninja
  const nomeNosJogos = souProfessor ? perfil?.nome || 'Professor' : perfil?.apelido ?? 'Astronauta'
  const [partida, setPartida] = useState<Partida | null>(null)
  const [fim, setFim] = useState<Fim | null>(null)
  const [menu, setMenu] = useState(false)
  const [naGaragem, setNaGaragem] = useState(false)
  const moldura = useRef<HTMLDivElement>(null)
  const [params, setParams] = useSearchParams()
  // Convite do professor na escola: abre direto o saguão do jogo, com o desafio combinado.
  const [combinado] = useState(() => lerCombinado(params))
  const [aoVivo, setAoVivo] = useState<'xadrez' | 'futebol' | null>(() => combinado?.jogo ?? null)
  const [melhores, setMelhores] = useState<Pontuacao[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [avatar, setAvatar] = useState<Escolhas | null>(null)
  const [secao, setSecao] = useState<Secao>('jogos')
  const cantinho = CANTINHOS_DE_JOGOS[params.get('jogo') ?? ''] ?? null
  const [categoria, setCategoria] = useState<CategoriaDoJogo | 'todas'>('todas')
  const [rkJogo, setRkJogo] = useState<JogoId>('memoria')
  const [rkNivel, setRkNivel] = useState<NivelDoJogo>('facil')
  const [telaCheia, setTelaCheia] = useState(false)
  const terminadas = useRef(new Set<number>())
  const perfilId = perfil?.id
  const [salvas, setSalvas] = useState<PartidaSalva[]>([])
  const [perguntar, setPerguntar] = useState<PartidaSalva | null>(null)
  const guardador = useRef<Guardador | null>(null)
  const modo: Guarda['modo'] = ninja ? 'ninja' : perfil?.papel === 'aluno' ? 'aluno' : 'professor'
  const guardaDasPartidas = useMemo<Guarda | null>(() => (perfilId ? { perfilId, modo } : null), [perfilId, modo])

  useEffect(() => {
    if (!perfilId) return
    let ativo = true
    const papel = perfil?.papel === 'professor' ? 'professor' : 'aluno'
    ;(ninja ? carregarAvatarNinja(perfilId) : carregarAvatar(perfilId, papel)).then(
      (a) => ativo && setAvatar(a),
      () => {},
    )
    return () => {
      ativo = false
    }
  }, [perfilId, perfil?.papel, ninja])

  // Tira o convite do endereço, para não voltar ao recarregar a página.
  useEffect(() => {
    if (!combinado) return
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        for (const k of ['aovivo', 'desafio', 'para', 'aceitar']) n.delete(k)
        return n
      },
      { replace: true },
    )
  }, [combinado, setParams])

  useEffect(() => {
    const aoMudar = () => setTelaCheia(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', aoMudar)
    return () => document.removeEventListener('fullscreenchange', aoMudar)
  }, [])

  const recarregar = useCallback(() => {
    if (!guarda) return
    carregarMinhasPontuacoes().then(setMelhores, (e: unknown) => setErro(mensagemDeErro(e)))
  }, [guarda])

  useEffect(recarregar, [recarregar])

  const recarregarSalvas = useCallback(() => {
    if (!guardaDasPartidas) return
    carregarPartidasSalvas(guardaDasPartidas).then(setSalvas, () => {})
  }, [guardaDasPartidas])

  useEffect(recarregarSalvas, [recarregarSalvas])

  // Uma partida em andamento: grava ao mudar e também ao sair da página ou trocar de aba.
  const numeroDaPartida = partida?.numero
  const vagaDaPartida = partida && jogoSalva(partida.jogo) ? chaveDaVaga(partida) : null
  useEffect(() => {
    if (!vagaDaPartida || !guardaDasPartidas || !partida) return
    const g = criarGuardador(guardaDasPartidas, { jogo: partida.jogo, nivel: partida.nivel, fase: partida.fase })
    guardador.current = g
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') g.descarregar()
    }
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('pagehide', g.descarregar)
    return () => {
      document.removeEventListener('visibilitychange', aoEsconder)
      window.removeEventListener('pagehide', g.descarregar)
      g.descarregar()
      if (guardador.current === g) guardador.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez por partida
  }, [numeroDaPartida, vagaDaPartida, guardaDasPartidas])

  // Cada tela da partida começa do alto, mesmo se a lista de jogos estava rolada.
  const temChegada = Boolean(fim?.chegada)
  useEffect(() => {
    if (numeroDaPartida !== undefined && moldura.current) moldura.current.scrollTop = 0
  }, [numeroDaPartida, naGaragem, temChegada])

  const aoMudarPartida = useCallback((estado: EstadoSalvo) => guardador.current?.mudar(estado), [])

  const terminar = useCallback(
    async (p: Partida, pontos: number, resumo: string, chegada?: ResultadoDaCorrida) => {
      if (terminadas.current.has(p.numero)) return
      terminadas.current.add(p.numero)
      const base: Fim = { jogo: p.jogo, nivel: p.nivel, fase: p.fase, pontos, resumo, salvo: null, erro: null, chegada }
      setMenu(false)
      setFim(base)
      // A partida acabou: a partida salva some.
      const g = guardador.current
      guardador.current = null
      if (g) void g.encerrar().then(recarregarSalvas)
      if (!guarda || pontos <= 0) return
      try {
        const salvo = await salvarPontuacao(p.jogo, p.nivel, pontos)
        setFim({ ...base, salvo })
        recarregar()
        if (chegada?.pista) {
          const { ganhouMoeda } = await registrarCorrida(chegada.pista, chegada.lugar, pontos)
          setFim({ ...base, salvo, moeda: ganhouMoeda })
        }
      } catch (e) {
        setFim({ ...base, erro: mensagemDeErro(e) })
      }
    },
    [guarda, recarregar, recarregarSalvas],
  )

  function iniciar(jogo: JogoId, nivel: NivelDoJogo, fase?: FaseExtra, salvo?: EstadoSalvo, direto?: boolean) {
    setFim(null)
    setMenu(false)
    setPerguntar(null)
    setPartida((p) => ({ jogo, nivel, fase, numero: (p?.numero ?? 0) + 1, salvo, direto }))
  }

  const salvaDe = (v: Vaga) => salvas.find((s) => chaveDaVaga(s) === chaveDaVaga(v)) ?? null

  /** Escolheu um jogo e nível: se houver partida salva, pergunta se quer continuar. */
  function escolher(jogo: JogoId, nivel: NivelDoJogo, fase?: FaseExtra) {
    const salva = jogoSalva(jogo) ? salvaDe({ jogo, nivel, fase }) : null
    if (salva) setPerguntar(salva)
    else iniciar(jogo, nivel, fase)
  }

  /** Começar do zero: apaga a partida salva desta vaga antes. */
  async function comecarNova(v: Vaga) {
    const g = guardador.current
    guardador.current = null
    if (g) await g.encerrar()
    else if (guardaDasPartidas) await apagarPartida(guardaDasPartidas, v)
    setSalvas((l) => l.filter((s) => chaveDaVaga(s) !== chaveDaVaga(v)))
    iniciar(v.jogo, v.nivel, v.fase, undefined, true)
  }

  function voltarAoModoJogo() {
    guardador.current?.descarregar()
    setPartida(null)
    setFim(null)
    setMenu(false)
    setAoVivo(null)
    recarregarSalvas()
  }

  function verRanking(jogo: JogoId, nivel: NivelDoJogo) {
    setRkJogo(jogo)
    setRkNivel(nivel)
    voltarAoModoJogo()
    setSecao('ranking')
  }

  async function alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      // alguns navegadores não deixam; o modo jogo continua cobrindo a página
    }
  }

  const melhorDe = (jogo: JogoId, nivel: NivelDoJogo) => melhores.find((m) => m.jogo === jogo && m.nivel === nivel)?.pontos
  const jogosTentados = new Set(melhores.map((m) => m.jogo)).size
  const somaDosRecordes = melhores.reduce((t, m) => t + m.pontos, 0)
  const partidasJogadas = melhores.reduce((t, m) => t + m.partidas, 0)

  const botaoTelaCheia = (
    <button type="button" className="botao" onClick={alternarTelaCheia} aria-pressed={telaCheia}>
      {telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}
    </button>
  )

  const emJogo = aoVivo ? (aoVivo === 'xadrez' ? 'Xadrez ao vivo' : 'Futebol ao vivo') : partida ? nomeDoJogo(partida.jogo) : null

  return (
    <div className="modo-jogo" ref={moldura}>
      <header className="mj-barra">
        {emJogo ? (
          <>
            <button type="button" className="botao" onClick={() => (aoVivo || naGaragem || fim?.chegada ? voltarAoModoJogo() : setMenu(true))}>
              {aoVivo ? '← Modo jogo' : naGaragem || fim?.chegada ? '← Voltar' : 'Menu'}
            </button>
            <p className="mj-titulo pixel">
              {!naGaragem && emJogo}
              {partida && !aoVivo && !naGaragem && <span className="jogos-nivel">{NOME_DO_NIVEL[partida.nivel]}{partida.fase ? ` · ${NOME_DA_FASE[partida.fase]}` : ''}</span>}
            </p>
            {botaoTelaCheia}
          </>
        ) : (
          <>
            <Link to="/escola" className="botao">
              ← Sair dos jogos
            </Link>
            <h1 className="mj-titulo pixel">Jogos da escola</h1>
            {botaoTelaCheia}
          </>
        )}
      </header>

      {erro && (
        <div className="mj-aviso">
          <Aviso tipo="erro" titulo="Algo deu errado">
            {erro}
          </Aviso>
        </div>
      )}

      {aoVivo && perfilId ? (
        <section className="cartao mj-palco" aria-label={emJogo ?? ''}>
          {aoVivo === 'xadrez' ? (
            <XadrezAoVivo meuId={perfilId} apelido={nomeNosJogos} souProfessor={souProfessor} {...(combinado ? { combinado: combinado.saguao } : {})} {...(avatar ? { escolhas: avatar } : {})} aoSair={voltarAoModoJogo} />
          ) : (
            <FutebolAoVivo meuId={perfilId} apelido={nomeNosJogos} souProfessor={souProfessor} {...(combinado ? { combinado: combinado.saguao } : {})} {...(avatar ? { escolhas: avatar } : {})} aoSair={voltarAoModoJogo} />
          )}
        </section>
      ) : partida ? (
        <section className={`cartao mj-palco${partida.jogo === 'corrida' ? ' mj-palco-corrida' : ''}`} aria-label={nomeDoJogo(partida.jogo)}>
          {!fim?.chegada && (
          <div className="mj-jogo" inert={fim !== null || menu}>
            <Jogo key={partida.numero} pausado={menu} melhorDe={melhorDe} aoMudarNivel={(nivel) => setPartida((p) => p && { ...p, nivel })} aoGaragem={setNaGaragem} aoPausar={() => setMenu(true)} guarda={guarda} cenario={params.get('jogo') === 'impostor' ? 'escola' : 'nave'} partida={partida} escolhas={avatar} apelido={souProfessor ? nomeNosJogos : perfil?.apelido ?? 'Você'} aoTerminar={(pontos, resumo, chegada) => terminar(partida, pontos, resumo, chegada)} aoMudar={aoMudarPartida} />
          </div>
          )}
          {menu && !fim && (
            <div className="mj-fundo" role="dialog" aria-modal="true" aria-label="Menu da partida">
              <div className="cartao mj-caixa">
                <h2>{nomeDoJogo(partida.jogo)}</h2>
                <p className="jogos-nota">{partida.jogo === 'corrida' ? 'A corrida está pausada.' : partida.jogo === 'nave' ? 'A partida está pausada.' : 'O tempo da partida não para enquanto o menu está aberto.'}</p>
                {jogoSalva(partida.jogo) && (
                  <p className="jogos-nota">
                    {partida.jogo === 'castelo'
                      ? 'A partida fica salva no começo de cada sala: dá para sair e continuar depois.'
                      : partida.jogo === 'caca-bugs'
                        ? 'A partida fica salva no começo de cada tela: dá para sair e continuar depois.'
                        : 'A partida fica salva: dá para sair e continuar depois.'}
                  </p>
                )}
                <div className="mj-acoes">
                  <button type="button" className="botao botao-primario" onClick={() => setMenu(false)}>
                    Continuar jogando
                  </button>
                  <button type="button" className="botao" onClick={() => void comecarNova(partida)}>
                    Recomeçar
                  </button>
                  <button type="button" className="botao" onClick={voltarAoModoJogo}>
                    {jogoSalva(partida.jogo) ? 'Salvar e sair' : 'Voltar ao modo jogo'}
                  </button>
                </div>
              </div>
            </div>
          )}
          {fim && (
            <div className={fim.chegada ? 'corrida-fim' : 'mj-fundo'}>
              {fim.chegada && <PodioDaCorrida nivel={fim.nivel} chegada={fim.chegada} escolhas={avatar} />}
              <Resultado
                fim={fim}
                guarda={guarda}
                aoJogarDeNovo={() => iniciar(fim.jogo, fim.nivel, fim.fase, undefined, true)}
                aoTrocarCarro={fim.chegada ? () => iniciar(fim.jogo, fim.nivel) : null}
                aoProximoNivel={proximaFase(fim) ? () => iniciar(fim.jogo, proximaFase(fim)?.nivel ?? fim.nivel, proximaFase(fim)?.fase, undefined, true) : null}
                rotuloProximo={proximaFase(fim)?.rotulo ?? null}
                aoVerRanking={guarda ? () => verRanking(fim.jogo, fim.nivel) : null}
                aoSair={voltarAoModoJogo}
              />
            </div>
          )}
        </section>
      ) : (
        <div className="mj-corpo">
          {perguntar && (
            <div className="mj-fundo" role="dialog" aria-modal="true" aria-label="Partida salva">
              <div className="cartao mj-caixa">
                <h2>
                  {nomeDoJogo(perguntar.jogo)} · {NOME_DO_NIVEL[perguntar.nivel]}
                  {perguntar.fase ? ` · ${NOME_DA_FASE[perguntar.fase]}` : ''}
                </h2>
                <p>Você tem uma partida salva {textoDeQuando(perguntar.atualizadoEm)}.</p>
                <div className="mj-acoes">
                  <button type="button" className="botao botao-primario" onClick={() => iniciar(perguntar.jogo, perguntar.nivel, perguntar.fase, perguntar.estado)}>
                    Continuar partida
                  </button>
                  <button type="button" className="botao" onClick={() => void comecarNova(perguntar)}>
                    Começar nova
                  </button>
                  <button type="button" className="botao" onClick={() => setPerguntar(null)}>
                    Voltar
                  </button>
                </div>
              </div>
            </div>
          )}
          <nav className="mj-menu" aria-label="Menu da sala de jogos">
            {SECOES.map((o) => (
              <button key={o.id} type="button" className="mj-menu-item" aria-current={secao === o.id ? 'page' : undefined} onClick={() => setSecao(o.id)}>
                <span aria-hidden="true">{o.icone}</span> {o.nome}
              </button>
            ))}
          </nav>
          <main className="mj-inicio" id="conteudo">
            {secao === 'jogos' && (
              <>
                <p className="jogos-intro">Jogue para se divertir. Jogo não dá XP nem nota; só guarda sua melhor pontuação.</p>
                {salvas.length > 0 && (
                  <section className="cartao mj-salvas" aria-label="Continuar de onde parou">
                    <h2>Continuar de onde parou</h2>
                    <ul>
                      {[...salvas]
                        .sort((a, b) => Date.parse(b.atualizadoEm) - Date.parse(a.atualizadoEm))
                        .map((s) => (
                          <li key={chaveDaVaga(s)}>
                            <span>
                              <strong>{nomeDoJogo(s.jogo)}</strong> · {NOME_DO_NIVEL[s.nivel]}
                              {s.fase ? ` · ${NOME_DA_FASE[s.fase]}` : ''}
                              <small> salva {textoDeQuando(s.atualizadoEm)}</small>
                            </span>
                            <button type="button" className="botao botao-primario" onClick={() => iniciar(s.jogo, s.nivel, s.fase, s.estado)}>
                              Continuar
                            </button>
                          </li>
                        ))}
                    </ul>
                    <p className="jogos-nota">{modo === 'aluno' ? 'Fica salva na sua conta: dá para continuar em outro aparelho.' : 'Nesta conta a partida fica salva só neste navegador.'} Partida parada há mais de 30 dias é apagada.</p>
                  </section>
                )}
                {!cantinho && (
                  <div className="mj-abas" role="group" aria-label="Categorias">
                    {[{ id: 'todas' as const, nome: 'Todos' }, ...CATEGORIAS].map((c) => (
                      <button key={c.id} type="button" className="mj-aba" aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>
                        {c.nome}
                      </button>
                    ))}
                  </div>
                )}
                {cantinho && (
                  <section className="cartao mj-salvas" aria-label="Cantinho do pátio">
                    <h2>Cantinho: {cantinho.nome}</h2>
                    <p className="jogos-nota">Você veio do pátio da escola. Ao sair do jogo, volte pelo botão "Sair dos jogos".</p>
                    <div className="mj-acoes">
                      <Link to="/escola" className="botao botao-primario">
                        Voltar ao pátio
                      </Link>
                      <button type="button" className="botao" onClick={() => setParams({})}>
                        Ver todos os jogos
                      </button>
                    </div>
                  </section>
                )}
                {categoria === 'todas' && !cantinho && (
                  <section className="mj-destaque" aria-label="Em destaque" style={{ backgroundImage: `url(${ARTE('impostor')})` }}>
                    <div>
                      <p className="mj-rotulo pixel">Em destaque</p>
                      <h2>Impostor na nave</h2>
                      <p>Tarefas de código no escuro. Descubra o impostor antes que sobre só você.</p>
                      <button type="button" className="botao botao-primario" onClick={() => escolher('impostor', 'facil')}>
                        Jogar agora
                      </button>
                    </div>
                  </section>
                )}
                <div className="mj-cards">
                  {JOGOS.filter((j) => (cantinho ? cantinho.jogos.includes(j.id) : categoria === 'todas' || CATEGORIA_DO_JOGO[j.id] === categoria)).map((j) => (
                    <section key={j.id} className="cartao mj-card" aria-label={j.nome}>
                      <div className="mj-arte" style={{ backgroundImage: `url(${ARTE(j.id)})` }} aria-hidden="true">
                        <em className="mj-selo mj-selo-categoria">{CATEGORIAS.find((c) => c.id === CATEGORIA_DO_JOGO[j.id])?.nome}</em>
                      </div>
                      <h2>{j.nome}</h2>
                      <p>{j.descricao}</p>
                      <div className="jogos-niveis">
                        {NIVEIS.map((n) => (
                          <button key={n} type="button" className="botao jogos-nivel-botao" title={j.niveis[n]} onClick={() => escolher(j.id, n)}>
                            <strong>{NOME_DO_NIVEL[n]}</strong>
                            {jogoSalva(j.id) && salvaDe({ jogo: j.id, nivel: n }) && <span className="jogos-salva">Partida salva</span>}
                            <span>{j.niveis[n]}</span>
                            {melhorDe(j.id, n) !== undefined && <span className="jogos-melhor">Melhor: {melhorDe(j.id, n)}</span>}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                  {AO_VIVO.filter((v) => (cantinho ? cantinho.jogos.some((id) => id === v.id) : categoria === 'todas' || v.categoria === categoria)).map((v) => (
                    <CartaoAoVivo key={v.id} v={v} desligado={ninja || !perfilId} ninja={ninja} aoEntrar={() => setAoVivo(v.id)} />
                  ))}
                </div>
              </>
            )}
            {secao === 'aovivo' && (
              <>
                <p className="jogos-intro">Jogue na hora com um colega de verdade.</p>
                <div className="mj-cards">
                  {AO_VIVO.map((v) => (
                    <CartaoAoVivo key={v.id} v={v} desligado={ninja || !perfilId} ninja={ninja} aoEntrar={() => setAoVivo(v.id)} />
                  ))}
                </div>
              </>
            )}
            {secao === 'estatisticas' && (
              <section className="cartao mj-estatisticas" aria-label="Suas estatísticas">
                <h2>Suas estatísticas</h2>
                {guarda ? (
                  <dl>
                    <div>
                      <dt>Jogos que você já jogou</dt>
                      <dd className="pixel">
                        {jogosTentados} de {JOGOS.length}
                      </dd>
                    </div>
                    <div>
                      <dt>Partidas guardadas</dt>
                      <dd className="pixel">{partidasJogadas}</dd>
                    </div>
                    <div>
                      <dt>Soma dos seus recordes</dt>
                      <dd className="pixel">{somaDosRecordes}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="jogos-nota">Nesta conta a pontuação não é guardada.</p>
                )}
              </section>
            )}
            {secao === 'ranking' &&
              (guarda ? (
                <RankingDosJogos jogo={rkJogo} nivel={rkNivel} aoMudar={(j, n) => { setRkJogo(j); setRkNivel(n) }} />
              ) : (
                <p className="jogos-nota">Nesta conta não há ranking de jogos.</p>
              ))}
            <p className="mj-credito">
              Desenvolvido por{' '}
              <a href="https://jacobbv.github.io" className="qyudev" rel="noopener">
                QYUDEV.
              </a>
            </p>
          </main>
        </div>
      )}
    </div>
  )
}

function CartaoAoVivo({ v, desligado, ninja, aoEntrar }: { v: (typeof AO_VIVO)[number]; desligado: boolean; ninja: boolean; aoEntrar: () => void }) {
  return (
    <section className="cartao mj-card" aria-label={v.nome}>
      <div className="mj-arte" style={{ backgroundImage: `url(${ARTE(v.arte)})` }} aria-hidden="true">
        <em className="mj-selo mj-selo-categoria">{CATEGORIAS.find((c) => c.id === v.categoria)?.nome}</em>
        <em className="mj-selo">Ao vivo</em>
      </div>
      <h2>{v.nome}</h2>
      <p>{v.texto}</p>
      <button type="button" className="botao botao-primario" disabled={desligado} onClick={aoEntrar}>
        {ninja ? 'Indisponível no Modo Ninja' : 'Entrar no saguão'}
      </button>
    </section>
  )
}

function Jogo({
  cenario,
  partida,
  aoTerminar,
  aoMudar,
  escolhas,
  apelido,
  pausado,
  melhorDe,
  aoMudarNivel,
  aoGaragem,
  aoPausar,
  guarda,
}: {
  guarda: boolean
  cenario: 'nave' | 'escola'
  partida: Partida
  aoTerminar: (pontos: number, resumo: string, chegada?: ResultadoDaCorrida) => void
  aoMudar: (estado: EstadoSalvo) => void
  escolhas: Escolhas | null
  apelido: string
  pausado: boolean
  melhorDe: (jogo: JogoId, nivel: NivelDoJogo) => number | undefined
  aoMudarNivel: (nivel: NivelDoJogo) => void
  aoGaragem: (naGaragem: boolean) => void
  aoPausar: () => void
}) {
  const s = partida.salvo
  const mudou = aoMudar as (estado: object) => void
  if (partida.jogo === 'caca-bugs') return <CacaBugs nivel={partida.nivel} fase={partida.fase} aoTerminar={aoTerminar} salvo={lerCacaBugs(s)} aoMudar={mudou} {...(escolhas ? { escolhas } : {})} />
  if (partida.jogo === 'nave') return <Nave nivel={partida.nivel} pausado={pausado} aoTerminar={aoTerminar} />
  if (partida.jogo === 'futebol') return <Futebol nivel={partida.nivel} aoTerminar={aoTerminar} {...(escolhas ? { escolhas } : {})} />
  if (partida.jogo === 'corrida')
    return (
      <Corrida
        nivel={partida.nivel}
        direto={partida.direto ?? false}
        pausado={pausado}
        melhorDe={(n) => melhorDe('corrida', n)}
        aoMudarNivel={aoMudarNivel}
        aoGaragem={aoGaragem}
        aoPausar={aoPausar}
        aoTerminar={aoTerminar}
        guarda={guarda}
      />
    )
  if (partida.jogo === 'castelo') return <Castelo nivel={partida.nivel} aoTerminar={aoTerminar} salvo={lerCastelo(s)} aoMudar={mudou} />
  if (partida.jogo === 'impostor') return <Impostor nivel={partida.nivel} aoTerminar={aoTerminar} cenario={cenario} {...(escolhas ? { escolhas } : {})} />
  if (partida.jogo === 'xadrez') return <Xadrez nivel={partida.nivel} aoTerminar={aoTerminar} apelido={apelido} salvo={lerXadrez(s)} aoMudar={mudou} />
  if (partida.jogo === 'memoria') return <Memoria nivel={partida.nivel} aoTerminar={aoTerminar} salvo={lerMemoria(s, partida.nivel)} aoMudar={mudou} />
  if (partida.jogo === 'forca') return <Forca nivel={partida.nivel} aoTerminar={aoTerminar} salvo={lerForca(s)} aoMudar={mudou} />
  return <CacaPalavras nivel={partida.nivel} aoTerminar={aoTerminar} salvo={lerCaca(s, partida.nivel)} aoMudar={mudou} />
}

function Resultado({
  fim,
  guarda,
  aoJogarDeNovo,
  aoTrocarCarro,
  aoProximoNivel,
  rotuloProximo,
  aoVerRanking,
  aoSair,
}: {
  fim: Fim
  guarda: boolean
  aoJogarDeNovo: () => void
  aoTrocarCarro: (() => void) | null
  aoProximoNivel: (() => void) | null
  rotuloProximo: string | null
  aoVerRanking: (() => void) | null
  aoSair: () => void
}) {
  return (
    <section className="cartao mj-caixa jogos-resultado" aria-label="Resultado da partida" aria-live="polite">
      <h2>
        {nomeDoJogo(fim.jogo)} · {NOME_DO_NIVEL[fim.nivel]}
        {fim.fase ? ` · ${NOME_DA_FASE[fim.fase]}` : ''}
      </h2>
      <p className="jogos-pontos pixel">{fim.pontos} pontos</p>
      <p>{fim.resumo}</p>
      {fim.salvo?.recorde && <p className="jogos-recorde">Novo recorde pessoal!</p>}
      {fim.salvo && !fim.salvo.recorde && <p>Sua melhor pontuação neste nível é {fim.salvo.melhor}.</p>}
      {fim.erro && (
        <Aviso tipo="erro" titulo="Não foi possível salvar a pontuação">
          {fim.erro}
        </Aviso>
      )}
      {!guarda && <p className="jogos-nota">Nesta conta a pontuação não é guardada.</p>}
      {fim.moeda && <p className="jogos-recorde">Você ganhou 1 moedinha!</p>}
      {fim.chegada && <ClassificacaoDaCorrida chegada={fim.chegada} />}
      <div className="mj-acoes">
        <button type="button" className="botao botao-primario" onClick={aoJogarDeNovo}>
          Jogar de novo
        </button>
        {aoProximoNivel && rotuloProximo && (
          <button type="button" className="botao" onClick={aoProximoNivel}>
            Próxima fase: {rotuloProximo}
          </button>
        )}
        {aoTrocarCarro && (
          <button type="button" className="botao" onClick={aoTrocarCarro}>
            Trocar carro ou pista
          </button>
        )}
        {aoVerRanking && (
          <button type="button" className="botao" onClick={aoVerRanking}>
            Ver ranking
          </button>
        )}
        <button type="button" className="botao" onClick={aoSair}>
          Voltar ao modo jogo
        </button>
      </div>
    </section>
  )
}

function RankingDosJogos({ jogo, nivel, aoMudar }: { jogo: JogoId; nivel: NivelDoJogo; aoMudar: (jogo: JogoId, nivel: NivelDoJogo) => void }) {
  const [turmas, setTurmas] = useState<Array<{ id: number; nome: string }> | null>(null)
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [carregado, setCarregado] = useState<{ chave: string; linhas: LinhaDoRankingDoJogo[] } | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    meusPedidos().then(
      (p) => {
        if (!ativo) return
        const lista = turmasAprovadas(p)
        setTurmas(lista)
        setTurmaId(lista[0]?.id ?? null)
      },
      (e: unknown) => ativo && setErro(mensagemDeErro(e)),
    )
    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    if (turmaId === null) return
    let ativo = true
    carregarRankingDoJogo(turmaId, jogo, nivel).then(
      (l) => ativo && setCarregado({ chave: `${turmaId}|${jogo}|${nivel}`, linhas: l }),
      (e: unknown) => ativo && setErro(mensagemDeErro(e)),
    )
    return () => {
      ativo = false
    }
  }, [turmaId, jogo, nivel])

  if (!turmas || turmaId === null) return erro ? <Aviso tipo="erro">{erro}</Aviso> : null
  const linhas = carregado?.chave === `${turmaId}|${jogo}|${nivel}` ? carregado.linhas : null
  const { top, voce } = separarVoceNoJogo(linhas ?? [])
  return (
    <section className="cartao jogos-ranking" id="mj-ranking" aria-label="Ranking dos jogos">
      <h2>Ranking dos jogos</h2>
      <p className="jogos-nota">
        Só aparece quem entrou no <Link to="/ranking">ranking da turma</Link>, e só pelo apelido.
      </p>
      <div className="jogos-filtros">
        {turmas.length > 1 && (
          <label>
            Turma
            <select value={turmaId} onChange={(e) => setTurmaId(Number(e.target.value))}>
              {turmas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Jogo
          <select value={jogo} onChange={(e) => aoMudar(e.target.value as JogoId, nivel)}>
            {JOGOS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nível
          <select value={nivel} onChange={(e) => aoMudar(jogo, e.target.value as NivelDoJogo)}>
            {NIVEIS.map((n) => (
              <option key={n} value={n}>
                {NOME_DO_NIVEL[n]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {linhas === null ? (
        <p className="jogos-nota">Carregando o ranking…</p>
      ) : top.length === 0 ? (
        <p className="jogos-nota">Ninguém do ranking jogou este nível ainda.</p>
      ) : (
        <ol className="jogos-ranking-lista" aria-label={`Ranking ${nomeDoJogo(jogo)} ${NOME_DO_NIVEL[nivel]}`}>
          {[...top, ...(voce ? [voce] : [])].map((l) => (
            <li key={l.posicao + l.apelido} value={l.posicao} className={l.ehVoce ? 'jogos-voce' : ''}>
              <span className="pixel">{l.posicao}º</span>
              <Avatar escolhas={l.escolhas} tamanho={36} rotulo="" />
              <strong>
                {l.apelido}
                {l.ehVoce && ' (você)'}
              </strong>
              <span>{l.pontos} pontos</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
