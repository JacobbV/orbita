import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RecadosDaCoped } from '../components/RecadosDaCoped'
import { SalaDaTurma } from '../components/SalaDaTurma'
import { aplicarLuzesDaEscola } from '../lib/pixelArt/cenas/escola'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { idsDosProfessores, nomesDosAlunos, type NomeDoAluno } from '../lib/professor-ao-vivo'
import { CartaoDoConvite, PainelNaEscola, type AlunoNaEscola } from '../components/ConvitesDoProfessor'
import { novaPartida, recusarDesafio } from '../lib/ao-vivo'
import { Aviso } from '../components/Aviso'
import { Carregando } from '../components/Carregando'
import { ALTURA_MAPA, LARGURA_MAPA, TILE, desenharAndar, salasDo, type Andar, type Sala } from '../arte/escola'
import { cantinhoNoPonto, cantinhoPerto, desenharCantinhos, type Cantinho } from '../arte/escola-cantinhos'
import { corDaSala, desenharPlacas, nomeNoMapa } from '../arte/escola-placas'
import { coresDoMini, miniBonecoPixels, type CoresMini, type Direcao } from '../arte/escola-boneco'
import type { Escolhas } from '../arte/avatar'
import { carregarAvatar, carregarAvatarNinja } from '../lib/avatar'
import {
  INICIO,
  acaoDaSala,
  andar as andarPasso,
  podeFicarEm,
  assentoPerto,
  definirProfessorNaEscola,
  assentosDo,
  aulasLiberadas,
  apostilasDaBiblioteca,
  avisosDoQuadro,
  caminho,
  rotaAte,
  escadaNoPonto,
  exerciciosLiberados,
  salaDoJogador,
  sentar,
  SALAS_DE_ESTUDO,
  sinaisDoQuadro,
  tileDoPonto,
  usarEscada,
  type Jogador,
} from '../lib/escola'
import { listarOfertas } from '../lib/api'
import { mensagemDeErro } from '../lib/erros'
import { carregarPonte, carregarPonteNinja, type DisciplinaDaPonte } from '../lib/ponte'
import {
  AULA_SUMIU_APOS_MS,
  colegasOffNaEscola,
  entrarNaEscola,
  marcarOff,
  meuLugarNaEscola,
  podarColegas,
  posicaoNaTela,
  receberColega,
  salvarLugarNaEscola,
  CONVITE_DURA_MS,
  type AulaAoVivo,
  type CanalDaEscola,
  type Convite,
  type RespostaAoConvite,
  type Colega,
  type LugarSalvo,
} from '../lib/escola-ao-vivo'
import { cadeirasOcupadas, escolherCadeira, soltarCadeira } from '../lib/cadeiras'
import {
  BALAO_MS,
  alternarSilenciadoPorMim,
  carregarChat,
  estadoDoChat,
  juntarMensagem,
  lerMensagem,
  linhasDoBalao,
  ouvirChatDaEscola,
  silenciadosPorMim,
  type MensagemDoChat,
} from '../lib/chat-escola'
import { ChatDaEscola } from '../components/ChatDaEscola'
import { anunciarConquista, registrarPresencaEscola } from '../lib/progresso'
import { dataHora, minhasProvas, type ProvaDoAluno } from '../lib/provas'
import { useModoNinja } from '../ninja/ModoNinja'
import './Escola.css'

const LARGURA = LARGURA_MAPA * TILE
const ALTURA = ALTURA_MAPA * TILE
const TECLAS_SENTAR = new Set(['e', 'E', 'Enter', ' '])
const TECLAS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
}

function pintarAndar(andar: Andar): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = LARGURA
  cv.height = ALTURA
  const ctx = cv.getContext('2d')
  if (ctx) {
    desenharAndar(andar, (x, y, w, h, cor) => {
      ctx.fillStyle = cor
      ctx.fillRect(x, y, w, h)
    })
    if (andar === 'terreo') {
      desenharCantinhos((x, y, w, h, cor) => {
        ctx.fillStyle = cor
        ctx.fillRect(x, y, w, h)
      })
    }
    aplicarLuzesDaEscola(ctx, andar)
    desenharPlacas(ctx, andar)
  }
  return cv
}

/** Os 12 quadros do mini-boneco (4 direções × parado e dois passos), já desenhados. */
function pintarQuadros(escolhas: Escolhas): Record<string, HTMLCanvasElement> {
  return pintarQuadrosDeCores(coresDoMini(escolhas))
}

function pintarQuadrosDeCores(cores: CoresMini): Record<string, HTMLCanvasElement> {
  const saida: Record<string, HTMLCanvasElement> = {}
  for (const d of ['baixo', 'cima', 'esquerda', 'direita'] as const) {
    for (const q of [0, 1, 2] as const) {
      const px = miniBonecoPixels(cores, d, q)
      const cv = document.createElement('canvas')
      cv.width = px[0]?.length ?? 14
      cv.height = px.length
      const ctx = cv.getContext('2d')
      px.forEach((linha, y) => linha.forEach((cor, x) => {
        if (cor && ctx) {
          ctx.fillStyle = cor
          ctx.fillRect(x, y, 1, 1)
        }
      }))
      saida[`${d}${q}`] = cv
    }
  }
  return saida
}

/** Nome sobre o boneco: o professor (fora do Modo Ninja) aparece com o nome de exibição; o aluno, com o apelido. */
function nomeNaEscola(perfil: { papel: string; nome: string; apelido?: string | null } | null, ninja: boolean): string {
  if (perfil?.papel === 'professor') return ninja ? (perfil.apelido ?? 'Professor') : perfil.nome || 'Professor'
  return perfil?.apelido ?? 'Astronauta'
}

/** Estrela dourada do selo de professor (5 x 5 pixels da arte), com o centro em (cx, cy). */
const ESTRELA = ['..#..', '.###.', '#####', '.###.', '.#.#.']
function desenharEstrela(ctx: CanvasRenderingContext2D, cx: number, cy: number, e: number) {
  const x0 = Math.round(cx - 2.5 * e)
  const y0 = Math.round(cy - 2.5 * e)
  ctx.fillStyle = '#0B0E1F'
  ESTRELA.forEach((linha, y) => [...linha].forEach((ch, x) => ch === '#' && ctx.fillRect(x0 + x * e - e / 2, y0 + y * e - e / 2, 2 * e, 2 * e)))
  ctx.fillStyle = '#FBBF24'
  ESTRELA.forEach((linha, y) => [...linha].forEach((ch, x) => ch === '#' && ctx.fillRect(x0 + x * e, y0 + y * e, e, e)))
}

/** Escola virtual (degrau 1): o Bloco 1 do IF em dois andares, com o mini-boneco do aluno. */
export function Escola() {
  const { perfil } = useAuth()
  const ninja = useModoNinja().ativo
  const perfilId = perfil?.id
  const [avatar, setAvatar] = useState<Escolhas | null>(null)
  const [disciplinas, setDisciplinas] = useState<DisciplinaDaPonte[] | null>(null)
  const [provas, setProvas] = useState<ProvaDoAluno[]>([])
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!perfilId) return
    let ativo = true
    const papel = perfil?.papel === 'professor' ? 'professor' : 'aluno'
    ;(ninja ? carregarAvatarNinja(perfilId) : carregarAvatar(perfilId, papel)).then(
      (a) => ativo && setAvatar(a),
      (e: unknown) => ativo && setErro(mensagemDeErro(e)),
    )
    // As provas do quadro são as do aluno; no Modo Ninja o quadro mostra só os exercícios.
    if (!ninja) minhasProvas().then((p) => ativo && setProvas(p), () => {})
    const dados = ninja ? listarOfertas().then(carregarPonteNinja) : carregarPonte().then((d) => d.disciplinas)
    dados.then(
      (d) => ativo && setDisciplinas(d),
      () => ativo && setDisciplinas([]),
    )
    return () => {
      ativo = false
    }
  }, [perfilId, perfil?.papel, ninja])

  if (erro) {
    return (
      <div className="escola container">
        <Aviso tipo="erro" titulo="Não foi possível abrir a escola">
          {erro}
        </Aviso>
      </div>
    )
  }
  if (!avatar) return <Carregando />
  return <Mapa escolhas={avatar} disciplinas={disciplinas ?? []} provas={provas} ninja={ninja} meuId={perfilId} professor={perfil?.papel === 'professor'} apelido={nomeNaEscola(perfil, ninja)} />
}

function Mapa({ escolhas, disciplinas, provas, ninja, apelido, meuId, professor }: { escolhas: Escolhas; disciplinas: DisciplinaDaPonte[]; provas: ProvaDoAluno[]; ninja: boolean; apelido: string; meuId: string | undefined; professor: boolean }) {
  const palco = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const jogador = useRef<Jogador>({ ...INICIO })
  const teclas = useRef(new Set<string>())
  const rota = useRef<[number, number][]>([])
  const naEscada = useRef(false)
  const escala = useRef(2)
  const [sala, setSala] = useState<Sala | null>(null)
  const [cantinho, setCantinho] = useState<Cantinho | null>(null)
  const navegar = useNavigate()
  const abrirCantinho = useRef<(c: Cantinho) => void>(() => {})
  useEffect(() => {
    abrirCantinho.current = (c) => navegar(`/jogos?jogo=${c.rota}`)
  }, [navegar])
  const [andarAtual, setAndarAtual] = useState<Andar>('terreo')
  const [telaCheia, setTelaCheia] = useState(false)
  const [sentado, setSentado] = useState(false)
  const [quadroAberto, setQuadroAberto] = useState(false)
  const sentarAoChegar = useRef<string | null>(null)
  // Cadeiras marcadas dos laboratórios: id do assento -> é a minha?
  const cadeiras = useRef(new Map<string, boolean>())
  useEffect(() => {
    definirProfessorNaEscola(professor)
    return () => definirProfessorNaEscola(false)
  }, [professor])
  // Colegas vistos no mapa (Realtime) e os bonecos já desenhados deles.
  const colegas = useRef(new Map<string, Colega>())
  const spritesColegas = useRef(new Map<string, { chave: string; quadros: Record<string, HTMLCanvasElement> }>())
  // Onde cada colega foi desenhado no quadro anterior, para animar os passos no próprio aparelho.
  const passosColegas = useRef(new Map<string, { x: number; y: number; passo: number; direcao: Direcao }>())
  // Último lugar guardado no banco (para voltar de onde parou). Grava 3 s depois de parar,
  // e na hora ao sair da tela. Modo Ninja não grava.
  const ultimoLugarSalvo = useRef('')
  const lugarPendente = useRef<LugarSalvo | null>(null)
  const esperaLugar = useRef(0)
  const gravarLugarAgora = useCallback(() => {
    window.clearTimeout(esperaLugar.current)
    esperaLugar.current = 0
    const l = lugarPendente.current
    lugarPendente.current = null
    if (!l || ninja || !meuId) return
    const texto = `${l.andar}|${Math.round(l.x)}|${Math.round(l.y)}|${l.direcao}|${l.sentado}`
    if (texto === ultimoLugarSalvo.current) return
    ultimoLugarSalvo.current = texto
    salvarLugarNaEscola(l).catch(() => {
      ultimoLugarSalvo.current = ''
    })
  }, [ninja, meuId])
  const guardarLugar = useRef((l: LugarSalvo) => {
    void l
  })
  useEffect(() => {
    guardarLugar.current = (l: LugarSalvo) => {
      lugarPendente.current = l
      window.clearTimeout(esperaLugar.current)
      esperaLugar.current = window.setTimeout(gravarLugarAgora, 3000)
    }
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') gravarLugarAgora()
    }
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('pagehide', gravarLugarAgora)
    return () => {
      document.removeEventListener('visibilitychange', aoEsconder)
      window.removeEventListener('pagehide', gravarLugarAgora)
      gravarLugarAgora()
    }
  }, [gravarLugarAgora])
  // Voltar de onde parou: só se ainda não saiu do ponto de partida.
  useEffect(() => {
    if (ninja || !meuId) return
    let ativo = true
    meuLugarNaEscola().then(
      (l) => {
        const j = jogador.current
        if (!ativo || !l || j.x !== INICIO.x || j.y !== INICIO.y || j.andar !== INICIO.andar) return
        ultimoLugarSalvo.current = `${l.andar}|${l.x}|${l.y}|${l.direcao}|${l.sentado}`
        const lugar = l.sentado ? assentoPerto(l.andar, l.x, l.y, 4) : undefined
        if (lugar) {
          jogador.current = sentar({ andar: l.andar, x: l.x, y: l.y, direcao: l.direcao }, lugar)
          setSentado(true)
        } else if (podeFicarEm(l.andar, l.x, l.y)) {
          jogador.current = { andar: l.andar, x: l.x, y: l.y, direcao: l.direcao }
        } else return
        rota.current = []
        setAndarAtual(l.andar)
      },
      () => {},
    )
    return () => {
      ativo = false
    }
  }, [ninja, meuId])
  const apelidoRef = useRef(apelido)
  const escolhasRef = useRef(escolhas)
  useEffect(() => {
    apelidoRef.current = apelido
    escolhasRef.current = escolhas
  }, [apelido, escolhas])
  const canal = useRef<CanalDaEscola | null>(null)
  // Aula ao vivo: o professor transmite uma aula na sala; quem está na sala vê o convite.
  const [aulaAoVivo, setAulaAoVivo] = useState<AulaAoVivo | null>(null)
  const [transmitindo, setTransmitindo] = useState<{ aulaId: number; sala: string } | null>(null)
  const [minhaCadeira, setMinhaCadeira] = useState<string | null>(null)
  // Convites do professor: o que chegou para mim (aluno) e, para o professor, a lista, o "Ocupado" e as respostas.
  const [convite, setConvite] = useState<Convite | null>(null)
  const [respostas, setRespostas] = useState<RespostaAoConvite[]>([])
  const [painelAberto, setPainelAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const ocupadoRef = useRef(false)
  const [esperandoResposta, setEsperandoResposta] = useState<ReadonlyMap<string, number>>(() => new Map())
  const [nomes, setNomes] = useState<ReadonlyMap<string, NomeDoAluno>>(() => new Map())
  const [avisoPainel, setAvisoPainel] = useState<string | null>(null)
  // "Venha até aqui" em outro andar: depois da escada, segue até o professor.
  const irAteDepois = useRef<{ andar: Andar; x: number; y: number } | null>(null)
  // Chat geral: mensagens, balões sobre a cabeça e quem eu silenciei (só para mim).
  const [chatAberto, setChatAberto] = useState(false)
  const [mensagens, setMensagens] = useState<MensagemDoChat[]>([])
  const [naoLidas, setNaoLidas] = useState(0)
  const [chatLigado, setChatLigado] = useState(true)
  const [silenciadoAte, setSilenciadoAte] = useState<string | null>(null)
  const [silenciados, setSilenciados] = useState<Set<string>>(() => silenciadosPorMim())
  const baloes = useRef(new Map<string, { linhas: string[]; ate: number }>())
  const chatAbertoRef = useRef(false)
  const silenciadosRef = useRef(silenciados)
  useEffect(() => {
    chatAbertoRef.current = chatAberto
    silenciadosRef.current = silenciados
  }, [chatAberto, silenciados])
  useEffect(() => {
    if (!meuId) return
    let ativo = true
    carregarChat().then((l) => ativo && setMensagens(l), () => {})
    estadoDoChat().then(
      (e) => {
        if (!ativo) return
        setChatLigado(e.ligado)
        setSilenciadoAte(e.silenciadoAte)
      },
      () => {},
    )
    let parar = () => {}
    try {
      parar = ouvirChatDaEscola({
        mensagem: (bruto) => {
          const m = lerMensagem(bruto, meuId)
          if (!m) return
          setMensagens((l) => juntarMensagem(l, m))
          if (silenciadosRef.current.has(m.autorId)) return
          baloes.current.set(m.autorId, { linhas: linhasDoBalao(m.texto), ate: performance.now() + BALAO_MS })
          if (!chatAbertoRef.current && !m.minha) setNaoLidas((n) => n + 1)
        },
        apagar: (id) => setMensagens((l) => l.filter((m) => m.id !== id)),
        estado: setChatLigado,
      })
    } catch {
      // sem Realtime o chat ainda abre, só não atualiza sozinho
    }
    return () => {
      ativo = false
      parar()
    }
  }, [meuId])
  const [avisoCadeira, setAvisoCadeira] = useState<string | null>(null)

  const andares = useMemo(() => ({ terreo: pintarAndar('terreo'), superior: pintarAndar('superior') }), [])
  const quadros = useMemo(() => pintarQuadros(escolhas), [escolhas])

  useEffect(() => {
    const cv = tela.current
    const caixa = palco.current
    if (!cv || !caixa) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let quadro = 0
    let passoTempo = 0
    let ultimo = performance.now()
    let anterior = ''
    let cantinhoAnterior = ''
    const ultimoEnvio = { texto: '', quando: 0, parado: true }
    const minhasCores = coresDoMini(escolhas)

    const medir = () => {
      const w = Math.max(240, caixa.clientWidth)
      const cheia = document.fullscreenElement === caixa
      const h = cheia ? Math.max(280, caixa.clientHeight) : Math.max(280, Math.min(window.innerHeight - 220, Math.round(w * 0.75)))
      cv.width = w
      cv.height = h
      // Escala inteira, para o pixel ficar nítido: cerca de 11 tiles no celular e 26 no monitor grande.
      escala.current = Math.max(2, Math.floor(w / 400))
    }
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(caixa)
    window.addEventListener('resize', medir)
    document.addEventListener('fullscreenchange', medir)

    let raf = 0
    const ciclo = (agora: number) => {
      const dt = (agora - ultimo) / 1000
      ultimo = agora
      let j = jogador.current
      let dx = 0
      let dy = 0
      for (const t of teclas.current) {
        const v = TECLAS[t]
        if (v) {
          dx += v[0]
          dy += v[1]
        }
      }
      let andando = false
      if (j.sentado && (dx !== 0 || dy !== 0)) {
        j = { andar: j.andar, x: j.x, y: j.y, direcao: j.direcao }
        setSentado(false)
      }
      if (dx !== 0 || dy !== 0) {
        rota.current = []
        const novo = andarPasso(j, dx, dy, dt)
        andando = novo.x !== j.x || novo.y !== j.y
        j = novo
      } else if (j.sentado) {
        // parado na cadeira
      } else if (rota.current.length > 0) {
        const alvo = rota.current[0]
        if (alvo) {
          const ax = alvo[0] * TILE + TILE / 2
          const ay = alvo[1] * TILE + TILE - 3
          const ddx = ax - j.x
          const ddy = ay - j.y
          if (Math.hypot(ddx, ddy) < 2) rota.current.shift()
          else {
            const novo = andarPasso(j, ddx, ddy, dt)
            andando = novo.x !== j.x || novo.y !== j.y
            // Preso numa quina: pula para o próximo ponto.
            if (!andando) rota.current.shift()
            j = novo
          }
        }
      }
      if (!j.sentado && rota.current.length === 0 && sentarAoChegar.current) {
        const alvo = assentosDo(j.andar).find((x) => x.id === sentarAoChegar.current)
        sentarAoChegar.current = null
        if (alvo && Math.hypot(alvo.x - j.x, alvo.y - j.y) < 20) {
          j = sentar(j, alvo)
          setSentado(true)
        }
      }
      // Escada: vale só ao pisar nela vindo de fora.
      const escada = escadaNoPonto(j)
      if (escada && !naEscada.current) {
        j = usarEscada(j, escada)
        rota.current = []
        naEscada.current = true
        setAndarAtual(j.andar)
      } else if (!escada) naEscada.current = false
      jogador.current = j
      passoTempo += andando ? dt : 0
      quadro = andando ? 1 + (Math.floor(passoTempo / 0.16) % 2) : 0

      const s = salaDoJogador(j)
      const id = s?.id ?? ''
      if (id !== anterior) {
        anterior = id
        setSala(s ?? null)
      }
      const c = j.andar === 'terreo' && !j.sentado ? cantinhoPerto(j.x, j.y) : undefined
      const idCantinho = c?.id ?? ''
      if (idCantinho !== cantinhoAnterior) {
        cantinhoAnterior = idCantinho
        setCantinho(c ?? null)
      }

      // câmera
      const e = escala.current
      const w = cv.width
      const h = cv.height
      let camX = j.x * e - w / 2
      let camY = (j.y - 8) * e - h / 2
      camX = Math.max(0, Math.min(LARGURA * e - w, camX))
      camY = Math.max(0, Math.min(ALTURA * e - h, camY))
      if (LARGURA * e < w) camX = -(w - LARGURA * e) / 2
      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = '#0B0E1F'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(andares[j.andar], -camX, -camY, LARGURA * e, ALTURA * e)
      // Nomes das salas: flutuam por cima da parede de cima, sem tapar os móveis.
      ctx.font = `${Math.round(4.5 * e)}px 'Orbita Pixel Acentos', 'Press Start 2P', monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const sl of salasDo(j.andar)) {
        if (!sl.ativa) continue
        const nome = nomeNoMapa(sl.nome)
        const lx = Math.round((sl.x + sl.w / 2) * TILE * e - camX)
        const ly = Math.round(((sl.y - 1) * TILE + 9) * e - camY)
        if (lx < -200 || lx > w + 200 || ly < -20 || ly > h + 20) continue
        const tw = ctx.measureText(nome).width + 4 * e
        ctx.fillStyle = 'rgba(11,14,31,0.82)'
        ctx.fillRect(Math.round(lx - tw / 2), ly - 5 * e, Math.round(tw), 10 * e)
        ctx.fillStyle = corDaSala(sl.tipo)
        ctx.fillRect(Math.round(lx - tw / 2), ly + 5 * e - Math.max(1, e / 2), Math.round(tw), Math.max(1, e / 2))
        ctx.fillStyle = '#E5E7F5'
        ctx.fillText(nome, lx, ly)
      }
      // Sinal de aviso: sobe e desce ao lado do quadro; tocar nele abre o quadro de avisos.
      const balanco = Math.sin(agora / 300) * 2
      for (const sinal of sinaisDoQuadro(j.andar)) {
        const bx = Math.round(sinal.x * e - camX)
        const by = Math.round((sinal.y + balanco) * e - camY)
        ctx.fillStyle = '#FBBF24'
        ctx.beginPath()
        ctx.moveTo(bx, by - 5 * e)
        ctx.lineTo(bx + 5 * e, by + 4 * e)
        ctx.lineTo(bx - 5 * e, by + 4 * e)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#0B0E1F'
        ctx.fillRect(bx - e / 2, by - 2 * e, e, 3 * e)
        ctx.fillRect(bx - e / 2, by + 2 * e, e, e)
      }
      for (const a of assentosDo(j.andar)) {
        const dono = cadeiras.current.get(a.id)
        if (dono === undefined) continue
        const mx = Math.round(a.x * e - camX)
        const my = Math.round((a.y - 9) * e - camY)
        ctx.fillStyle = dono ? '#FBBF24' : 'rgba(156,163,175,0.9)'
        ctx.fillRect(mx - e, my - 2 * e, 2 * e, 4 * e)
        ctx.fillRect(mx - 2 * e, my - e, 4 * e, 2 * e)
      }
      // Colegas: quem está no mesmo andar aparece com o apelido por cima da cabeça.
      podarColegas(colegas.current, agora)
      const vistos = [...colegas.current.values()].filter((c) => c.andar === j.andar).sort((p, q) => p.y - q.y)
      for (const c of vistos) {
        const chave = JSON.stringify(c.cores)
        let feito = spritesColegas.current.get(c.id)
        if (!feito || feito.chave !== chave) {
          feito = { chave, quadros: pintarQuadrosDeCores(c.cores) }
          spritesColegas.current.set(c.id, feito)
        }
        // Desliza entre os pontos recebidos e anima os passos aqui mesmo (não espera a rede).
        const pos = posicaoNaTela(c, agora)
        const antes = passosColegas.current.get(c.id)
        const mx = antes ? pos.x - antes.x : 0
        const my = antes ? pos.y - antes.y : 0
        const anda = !c.sentado && !c.off && Math.hypot(mx, my) > 0.05
        let direcaoColega: Direcao = c.direcao
        if (anda && Math.hypot(mx, my) > 0.3) direcaoColega = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'direita' : 'esquerda') : my > 0 ? 'baixo' : 'cima'
        else if (anda && antes) direcaoColega = antes.direcao
        const passo = anda ? (antes?.passo ?? 0) + Math.hypot(mx, my) : 0
        passosColegas.current.set(c.id, { x: pos.x, y: pos.y, passo, direcao: direcaoColega })
        const quadroColega = anda ? 1 + (Math.floor(passo / 6) % 2) : 0
        const img = feito.quadros[`${direcaoColega}${quadroColega}`]
        if (!img) continue
        const cx = Math.round(pos.x * e - camX)
        const cy = Math.round(pos.y * e - camY)
        if (cx < -40 || cx > w + 40 || cy < -40 || cy > h + 80) continue
        // Offline: meio apagado, com "off" no nome.
        ctx.globalAlpha = c.off ? 0.45 : 1
        ctx.fillStyle = 'rgba(0,0,0,0.28)'
        ctx.fillRect(cx - 5 * e, cy - e, 10 * e, 2 * e)
        if (c.sentado) {
          const corte = img.height - 6
          ctx.drawImage(img, 0, 0, img.width, corte, cx - (img.width / 2) * e, cy - (img.height - 1) * e + 3 * e, img.width * e, corte * e)
        } else {
          ctx.drawImage(img, cx - (img.width / 2) * e, cy - (img.height - 1) * e, img.width * e, img.height * e)
        }
        ctx.font = `${Math.round(3.5 * e)}px 'Orbita Pixel Acentos', 'Press Start 2P', monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        const rotulo = c.off ? `${c.apelido} · off` : c.ocupado ? `${c.apelido} · ocupado` : c.apelido
        const larg = ctx.measureText(rotulo).width + 3 * e
        const ty = cy - img.height * e + 2 * e
        if (c.professor) {
          // Selo do professor: moldura e nome dourados, estrela por cima.
          ctx.fillStyle = '#FBBF24'
          ctx.fillRect(Math.round(cx - larg / 2) - e, ty - 7 * e, Math.round(larg) + 2 * e, 8 * e)
        }
        ctx.fillStyle = 'rgba(11,14,31,0.78)'
        ctx.fillRect(Math.round(cx - larg / 2), ty - 6 * e, Math.round(larg), 6 * e)
        ctx.fillStyle = c.professor ? '#FBBF24' : c.off ? '#9CA3C7' : '#E5E7F5'
        ctx.fillText(rotulo, cx, ty - e / 2)
        if (c.professor) desenharEstrela(ctx, cx, ty - 11 * e, e)
        ctx.globalAlpha = 1
      }
      for (const id of spritesColegas.current.keys()) if (!colegas.current.has(id)) spritesColegas.current.delete(id)
      for (const id of passosColegas.current.keys()) if (!colegas.current.has(id)) passosColegas.current.delete(id)
      // Balões do chat sobre a cabeça de quem falou (o meu também).
      for (const [autor, balao] of baloes.current) {
        if (balao.ate < agora) {
          baloes.current.delete(autor)
          continue
        }
        let px: number | undefined
        let py: number | undefined
        if (autor === meuId) {
          px = j.x
          py = j.y - (j.sentado ? 3 : 0)
        } else {
          const c = colegas.current.get(autor)
          const pos = passosColegas.current.get(autor)
          if (c && pos && c.andar === j.andar && !c.off) {
            px = pos.x
            py = pos.y - (c.sentado ? 3 : 0)
          }
        }
        if (px === undefined || py === undefined) continue
        ctx.font = `${Math.round(3.5 * e)}px 'Orbita Pixel Acentos', 'Press Start 2P', monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        const alturaLinha = 5 * e
        const largura = Math.max(...balao.linhas.map((l) => ctx.measureText(l).width)) + 4 * e
        const altura = balao.linhas.length * alturaLinha + 2 * e
        const bx = Math.round(px * e - camX)
        const base = Math.round((py - 25) * e - camY)
        ctx.fillStyle = 'rgba(229,231,245,0.95)'
        ctx.fillRect(Math.round(bx - largura / 2), base - altura, Math.round(largura), altura)
        ctx.fillRect(bx - e, base, 2 * e, 2 * e)
        ctx.fillStyle = '#0B0E1F'
        balao.linhas.forEach((l, i) => ctx.fillText(l, bx, base - altura + (i + 1) * alturaLinha + e / 2))
      }
      // Minha posição para os colegas: andando, até 5 vezes por segundo (Broadcast);
      // ao parar ou sentar, um aviso só (Presença). Parado não manda nada.
      const envio = `${j.andar}|${Math.round(j.x)}|${Math.round(j.y)}|${j.direcao}|${j.sentado ? 1 : 0}`
      if (meuId) {
        const minha = { id: meuId, apelido, cores: minhasCores, andar: j.andar, x: Math.round(j.x), y: Math.round(j.y), direcao: j.direcao, quadro: 0 as const, sentado: Boolean(j.sentado), ...(ocupadoRef.current ? { ocupado: true } : {}) }
        if (envio !== ultimoEnvio.texto && agora - ultimoEnvio.quando >= 200) {
          ultimoEnvio.texto = envio
          ultimoEnvio.quando = agora
          ultimoEnvio.parado = false
          canal.current?.enviar(minha)
        } else if (!ultimoEnvio.parado && envio === ultimoEnvio.texto && agora - ultimoEnvio.quando >= 200) {
          ultimoEnvio.parado = true
          canal.current?.parar(minha)
          guardarLugar.current({ andar: j.andar, x: j.x, y: j.y, direcao: j.direcao, sentado: Boolean(j.sentado) })
        }
      }
      const spr = quadros[`${j.direcao}${quadro}`]
      if (spr && j.sentado) {
        // sentado: só o corpo de cima aparece, as pernas ficam atrás da mesa
        const sx = Math.round(j.x * e - camX)
        const sy = Math.round(j.y * e - camY)
        const corte = spr.height - 6
        ctx.drawImage(spr, 0, 0, spr.width, corte, sx - (spr.width / 2) * e, sy - (spr.height - 1) * e + 3 * e, spr.width * e, corte * e)
      } else if (spr) {
        const sx = Math.round(j.x * e - camX)
        const sy = Math.round(j.y * e - camY)
        ctx.fillStyle = 'rgba(0,0,0,0.28)'
        ctx.fillRect(sx - 5 * e, sy - 1 * e, 10 * e, 2 * e)
        ctx.drawImage(spr, sx - (spr.width / 2) * e, sy - (spr.height - 1) * e, spr.width * e, spr.height * e)
      }
      // O professor vê a própria estrela, a mesma que os alunos veem sobre ele.
      if (spr && professor && !ninja) desenharEstrela(ctx, Math.round(j.x * e - camX), Math.round(j.y * e - camY) - (spr.height + (j.sentado ? 2 : 5)) * e, e)
      raf = requestAnimationFrame(ciclo)
    }
    raf = requestAnimationFrame(ciclo)

    const baixo = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return
      if (TECLAS_SENTAR.has(ev.key)) {
        const j = jogador.current
        if (j.sentado) {
          jogador.current = { andar: j.andar, x: j.x, y: j.y, direcao: j.direcao }
          setSentado(false)
        } else {
          const lugar = assentoPerto(j.andar, j.x, j.y)
          const jogo = j.andar === 'terreo' ? cantinhoPerto(j.x, j.y) : undefined
          if (lugar) {
            jogador.current = sentar(j, lugar)
            rota.current = []
            setSentado(true)
          } else if (jogo) abrirCantinho.current(jogo)
        }
        ev.preventDefault()
        return
      }
      if (TECLAS[ev.key]) {
        teclas.current.add(ev.key)
        ev.preventDefault()
      }
    }
    const cima = (ev: KeyboardEvent) => teclas.current.delete(ev.key)
    window.addEventListener('keydown', baixo)
    window.addEventListener('keyup', cima)
    return () => {
      cancelAnimationFrame(raf)
      obs.disconnect()
      window.removeEventListener('resize', medir)
      document.removeEventListener('fullscreenchange', medir)
      window.removeEventListener('keydown', baixo)
      window.removeEventListener('keyup', cima)
    }
  }, [andares, quadros, escolhas, meuId, apelido, professor, ninja])

  const tocar = useCallback((ev: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = tela.current
    if (!cv) return
    const r = cv.getBoundingClientRect()
    const e = escala.current
    const j = jogador.current
    const px = ((ev.clientX - r.left) * (cv.width / r.width))
    const py = ((ev.clientY - r.top) * (cv.height / r.height))
    let camX = j.x * e - cv.width / 2
    let camY = (j.y - 8) * e - cv.height / 2
    camX = Math.max(0, Math.min(LARGURA * e - cv.width, camX))
    camY = Math.max(0, Math.min(ALTURA * e - cv.height, camY))
    if (LARGURA * e < cv.width) camX = -(cv.width - LARGURA * e) / 2
    const alvo: [number, number] = [Math.floor((px + camX) / e / TILE), Math.floor((py + camY) / e / TILE)]
    const mx = (px + camX) / e
    const my = (py + camY) / e
    if (sinaisDoQuadro(j.andar).some((sn) => Math.hypot(sn.x - mx, sn.y - my) < 12)) {
      setQuadroAberto(true)
      return
    }
    const cadeira = assentoPerto(j.andar, mx, my, 12)
    const jogo = j.andar === 'terreo' ? cantinhoNoPonto(mx, my) : undefined
    if (j.sentado) jogador.current = { andar: j.andar, x: j.x, y: j.y, direcao: j.direcao }
    setSentado(false)
    const base = jogador.current
    const destino: [number, number] = cadeira ? tileDoPonto(cadeira.x, cadeira.y) : jogo ? [jogo.acesso[0], jogo.acesso[1]] : alvo
    const rotaNova = caminho(base.andar, tileDoPonto(base.x, base.y), destino)
    if (rotaNova) {
      rota.current = rotaNova
      sentarAoChegar.current = cadeira?.id ?? null
    }
  }, [])

  const alternarTelaCheia = () => {
    const caixa = palco.current
    if (!caixa) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void caixa.requestFullscreen?.()
  }
  useEffect(() => {
    const aoMudar = () => setTelaCheia(document.fullscreenElement === palco.current)
    document.addEventListener('fullscreenchange', aoMudar)
    return () => document.removeEventListener('fullscreenchange', aoMudar)
  }, [])
  useEffect(() => {
    if (!meuId) return
    let aberto: CanalDaEscola
    try {
      aberto = entrarNaEscola(
        meuId,
        {
          aoReceber: (c) => receberColega(colegas.current, c),
          aoReceberAula: setAulaAoVivo,
          aoSair: (id) => marcarOff(colegas.current, id),
          aoConvite: (c) => {
            if (!ninja) setConvite(c)
          },
          aoResposta: (r) => {
            setRespostas((l) => [...l.filter((x) => x.convite !== r.convite), r].slice(-5))
            setEsperandoResposta((m) => {
              if (!m.has(r.de)) return m
              const n = new Map(m)
              n.delete(r.de)
              return n
            })
          },
        },
        !ninja,
        professor && !ninja,
      )
    } catch {
      return // sem Realtime a escola funciona do mesmo jeito, só sem colegas
    }
    canal.current = aberto
    const mapa = colegas.current
    // Avisa onde estou assim que entro (quem já está na escola me vê na hora).
    const j = jogador.current
    aberto.parar({ id: meuId, apelido: apelidoRef.current, cores: coresDoMini(escolhasRef.current), andar: j.andar, x: Math.round(j.x), y: Math.round(j.y), direcao: j.direcao, quadro: 0, sentado: Boolean(j.sentado) })
    // Colegas offline: aparecem apagados no último lugar onde pararam.
    colegasOffNaEscola().then(
      (lista) => {
        const agora = performance.now()
        for (const o of lista) {
          if (mapa.has(o.id)) continue
          mapa.set(o.id, {
            id: o.id,
            apelido: o.apelido.slice(0, 40),
            cores: coresDoMini((o.escolhas ?? {}) as Escolhas),
            ...o.lugar,
            quadro: 0,
            visto: agora,
            off: true,
          })
        }
      },
      () => {},
    )
    return () => {
      aberto.fechar()
      canal.current = null
      mapa.clear()
    }
  }, [meuId, ninja, professor])

  // Professor: repete o sinal da aula a cada 5 s enquanto transmite.
  useEffect(() => {
    if (!transmitindo) return
    const enviar = () => canal.current?.enviarAula(transmitindo.aulaId, transmitindo.sala)
    enviar()
    const id = window.setInterval(enviar, 5000)
    return () => window.clearInterval(id)
  }, [transmitindo])
  // Aluno: a transmissão some se o sinal parar.
  useEffect(() => {
    const id = window.setInterval(() => {
      setAulaAoVivo((a) => (a && performance.now() - a.visto > AULA_SUMIU_APOS_MS ? null : a))
    }, 3000)
    return () => window.clearInterval(id)
  }, [])
  const alternarTransmissao = (aulaId: number) => {
    if (!sala) return
    setTransmitindo((t) => (t && t.aulaId === aulaId && t.sala === sala.id ? null : { aulaId, sala: sala.id }))
  }
  // Sentou na biblioteca: oferece a apostila da aula liberada mais nova e a lista das outras.
  const estante = useMemo(() => apostilasDaBiblioteca(disciplinas), [disciplinas])
  const apostilaDaVez = estante[0]?.aulas[0] ?? null
  const aulaDoConvite = useMemo(() => {
    if (!aulaAoVivo || !sala || sala.id !== aulaAoVivo.sala) return null
    for (const d of disciplinas) {
      const a = aulasLiberadas(d).find((x) => x.id === aulaAoVivo.aulaId)
      if (a) return a
    }
    return null
  }, [aulaAoVivo, sala, disciplinas])

  const atualizarCadeiras = useCallback(() => {
    if (ninja) return
    cadeirasOcupadas().then(
      (m) => {
        cadeiras.current = m
        setMinhaCadeira([...m].find(([, minha]) => minha)?.[0] ?? null)
      },
      () => {},
    )
  }, [ninja])
  useEffect(atualizarCadeiras, [atualizarCadeiras])

  const marcarCadeira = () => {
    const lugar = jogador.current.sentado
    const sala = lugar ? salaDoJogador(jogador.current) : undefined
    if (!lugar || !sala) return
    const eMinha = cadeiras.current.get(lugar.id) === true
    const acao = eMinha ? soltarCadeira() : escolherCadeira(sala.id, lugar.id)
    acao.then(
      () => {
        setAvisoCadeira(eMinha ? 'Cadeira solta.' : 'Cadeira marcada: ela é sua.')
        atualizarCadeiras()
      },
      (e) => setAvisoCadeira(mensagemDeErro(e)),
    )
  }

  // Contas de professor, para o selo nas mensagens do chat.
  const [professores, setProfessores] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    let ativo = true
    void idsDosProfessores().then((ids) => ativo && setProfessores(ids))
    return () => {
      ativo = false
    }
  }, [])
  // Aviso "o professor está na escola": olha os bonecos uma vez por segundo.
  const [professorAqui, setProfessorAqui] = useState<{ nome: string; ocupado: boolean } | null>(null)
  // Professor: quem está na escola agora (online, sem os "off").
  const [alunosAqui, setAlunosAqui] = useState<AlunoNaEscola[]>([])
  const alunosAquiTexto = useRef('')
  useEffect(() => {
    const olhar = () => {
      let achou: { nome: string; ocupado: boolean } | null = null
      const lista: AlunoNaEscola[] = []
      for (const c of colegas.current.values()) {
        if (c.off) continue
        if (c.professor) achou = { nome: c.apelido, ocupado: Boolean(c.ocupado) }
        else lista.push({ id: c.id, apelido: c.apelido, andar: c.andar })
      }
      setProfessorAqui((antes) => (antes?.nome === achou?.nome && antes?.ocupado === achou?.ocupado ? antes : achou))
      lista.sort((a, b) => a.apelido.localeCompare(b.apelido))
      const texto = JSON.stringify(lista)
      if (texto !== alunosAquiTexto.current) {
        alunosAquiTexto.current = texto
        setAlunosAqui(lista)
      }
    }
    olhar()
    const id = window.setInterval(olhar, 1000)
    return () => window.clearInterval(id)
  }, [])

  // Professor: nome e turma de quem aparece na lista (só busca quem ainda não conhece).
  useEffect(() => {
    if (!professor || ninja || !painelAberto) return
    const faltam = alunosAqui.map((a) => a.id).filter((id) => !nomes.has(id))
    if (faltam.length === 0) return
    let ativo = true
    nomesDosAlunos(faltam).then(
      (novos) => ativo && setNomes((antes) => new Map([...antes, ...novos])),
      () => {},
    )
    return () => {
      ativo = false
    }
  }, [professor, ninja, painelAberto, alunosAqui, nomes])

  // Convite que ninguém respondeu some depois de 2 minutos (dos dois lados).
  useEffect(() => {
    if (!convite) return
    const id = window.setTimeout(() => setConvite(null), CONVITE_DURA_MS)
    return () => window.clearTimeout(id)
  }, [convite])
  useEffect(() => {
    if (esperandoResposta.size === 0) return
    const id = window.setInterval(() => {
      const agora = Date.now()
      setEsperandoResposta((m) => {
        const n = new Map([...m].filter(([, ate]) => ate > agora))
        return n.size === m.size ? m : n
      })
    }, 5000)
    return () => window.clearInterval(id)
  }, [esperandoResposta])
  const minhaPosicao = () => {
    const j = jogador.current
    return { id: meuId ?? '', apelido: apelidoRef.current, cores: coresDoMini(escolhasRef.current), andar: j.andar, x: Math.round(j.x), y: Math.round(j.y), direcao: j.direcao, quadro: 0 as const, sentado: Boolean(j.sentado) }
  }
  const mudarOcupado = (sim: boolean) => {
    ocupadoRef.current = sim
    setOcupado(sim)
    if (meuId) canal.current?.parar({ ...minhaPosicao(), ...(sim ? { ocupado: true } : {}) })
  }
  const esperar = (alunoId: string) => setEsperandoResposta((m) => new Map(m).set(alunoId, Date.now() + CONVITE_DURA_MS))
  const chamarParaJogar = (alunoId: string, jogo: 'xadrez' | 'futebol') => {
    if (!meuId || !canal.current) return
    const partida = novaPartida()
    canal.current.convidar({ id: crypto.randomUUID(), para: alunoId, de: meuId, nome: apelidoRef.current, tipo: 'jogar', jogo, partida })
    esperar(alunoId)
    // Dá tempo do convite sair antes de trocar de página; lá o desafio já abre só para esse aluno.
    window.setTimeout(() => navegar(`/jogos?aovivo=${jogo}&desafio=${partida}&para=${encodeURIComponent(alunoId)}`), 600)
  }
  const chamarAqui = (alunoId: string) => {
    if (!meuId || !canal.current) return
    const j = jogador.current
    canal.current.convidar({ id: crypto.randomUUID(), para: alunoId, de: meuId, nome: apelidoRef.current, tipo: 'vir', andar: j.andar, x: Math.round(j.x), y: Math.round(j.y) })
    esperar(alunoId)
    setAvisoPainel('Convite enviado. Fique por perto: o aluno vem andando até o lugar onde você está agora.')
  }

  /** Anda sozinho até o ponto (passando pela escada se for em outro andar). */
  const irAte = (alvo: { andar: Andar; x: number; y: number }) => {
    const j = jogador.current
    if (j.sentado) {
      jogador.current = { andar: j.andar, x: j.x, y: j.y, direcao: j.direcao }
      setSentado(false)
    }
    const r = rotaAte(jogador.current, alvo)
    if (!r) {
      setAvisoCadeira('Não achei um caminho até o professor. Procure no mapa.')
      return
    }
    rota.current = r.rota
    sentarAoChegar.current = null
    irAteDepois.current = r.pelaEscada ? alvo : null
    setAvisoCadeira(r.pelaEscada ? 'Indo até a escada: o professor está no outro andar.' : 'Indo até o professor…')
  }
  // Trocou de andar no caminho até o professor: segue o resto.
  useEffect(() => {
    const alvo = irAteDepois.current
    if (!alvo || alvo.andar !== andarAtual) return
    irAteDepois.current = null
    const r = rotaAte(jogador.current, alvo)
    if (r) rota.current = r.rota
  }, [andarAtual])

  const responderConvite = (aceitou: boolean) => {
    const c = convite
    if (!c || !meuId) return
    setConvite(null)
    canal.current?.responder(c.de, { convite: c.id, de: meuId, apelido: apelidoRef.current, aceitou })
    if (c.tipo === 'jogar') {
      if (aceitou) navegar(`/jogos?aovivo=${c.jogo}&aceitar=${c.partida}`)
      // O professor já está no saguão esperando: avisa por lá também.
      else recusarDesafio(c.partida, meuId, apelidoRef.current)
    } else if (aceitou) irAte(c)
  }

  // Presença: um sinal por minuto enquanto sentado numa sala de estudo (o banco conta o tempo).
  useEffect(() => {
    if (!sentado || ninja) return
    const enviar = () => {
      const lugar = salaDoJogador(jogador.current)
      if (!lugar || !SALAS_DE_ESTUDO.includes(lugar.id)) return
      registrarPresencaEscola(lugar.id).then(anunciarConquista, () => {})
    }
    enviar()
    const id = window.setInterval(enviar, 60_000)
    return () => window.clearInterval(id)
  }, [sentado, ninja])
  const levantarOuSentar = () => {
    const j = jogador.current
    if (j.sentado) {
      jogador.current = { andar: j.andar, x: j.x, y: j.y, direcao: j.direcao }
      setSentado(false)
      return
    }
    const lugar = assentoPerto(j.andar, j.x, j.y)
    if (lugar) {
      jogador.current = sentar(j, lugar)
      rota.current = []
      setSentado(true)
    }
  }

  const mover = (dx: number, dy: number, ligar: boolean) => {
    const chave = dx < 0 ? 'ArrowLeft' : dx > 0 ? 'ArrowRight' : dy < 0 ? 'ArrowUp' : 'ArrowDown'
    if (ligar) teclas.current.add(chave)
    else teclas.current.delete(chave)
  }

  return (
    <div className="escola container">
      <header className="escola-topo">
        <p className="pixel escola-selo">Escola virtual · Bloco 1</p>
        <h1>{andarAtual === 'terreo' ? 'Térreo' : 'Andar de cima'}</h1>
        <p className="escola-explica">
          Toque no chão para andar, ou use as setas e as teclas W, A, S, D. Toque numa cadeira (ou aperte E perto dela) para sentar. Entre numa sala acesa para abrir o que ela guarda. As escadas levam ao outro andar.
        </p>
      </header>

      {avisoCadeira && <p className="escola-explica" role="status">{avisoCadeira}</p>}
      <div className="escola-palco" ref={palco}>
        <canvas ref={tela} className="escola-tela" onPointerDown={tocar} role="img" aria-label={`Mapa da escola, ${andarAtual === 'terreo' ? 'térreo' : 'andar de cima'}`} />
        {professorAqui && (
          <p className="escola-prof-aqui" role="status">
            <span aria-hidden="true">★</span> {professorAqui.nome} está na escola agora{professorAqui.ocupado ? ' (ocupado)' : ''}
          </p>
        )}
        <div className="escola-ferramentas">
          <button type="button" className="escola-botao" onClick={levantarOuSentar} aria-pressed={sentado}>
            {sentado ? 'Levantar' : 'Sentar'}
          </button>
          {sentado && !ninja && !professor && sala?.tipo === 'lab' && (
            <button type="button" className="escola-botao" onClick={marcarCadeira}>
              {minhaCadeira ? 'Marcar ou soltar cadeira' : 'Marcar como minha'}
            </button>
          )}
          {professor && !ninja && (
            <button type="button" className="escola-botao" onClick={() => setPainelAberto((a) => !a)} aria-pressed={painelAberto}>
              Na escola ({alunosAqui.length})
            </button>
          )}
          <button type="button" className="escola-botao" onClick={() => {
            setChatAberto((a) => !a)
            setNaoLidas(0)
          }} aria-pressed={chatAberto}>
            Chat
            {naoLidas > 0 && !chatAberto && <span className="escola-chat-contador" aria-label={`${naoLidas} novas`}>{naoLidas > 9 ? '9+' : naoLidas}</span>}
          </button>
          <button type="button" className="escola-botao" onClick={alternarTelaCheia} aria-pressed={telaCheia}>
            {telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}
          </button>
        </div>
        <div className="escola-direcional" aria-label="Botões para andar">
          {([['↑', 0, -1], ['←', -1, 0], ['↓', 0, 1], ['→', 1, 0]] as const).map(([seta, dx, dy]) => (
            <button
              key={seta}
              type="button"
              className="escola-seta"
              aria-label={`Andar para ${seta}`}
              data-seta={seta}
              onPointerDown={() => mover(dx, dy, true)}
              onPointerUp={() => mover(dx, dy, false)}
              onPointerLeave={() => mover(dx, dy, false)}
              onPointerCancel={() => mover(dx, dy, false)}
            >
              {seta}
            </button>
          ))}
        </div>
        {quadroAberto && <QuadroDeAvisos disciplinas={disciplinas} provas={provas} aoFechar={() => setQuadroAberto(false)} />}
        {sentado && sala?.tipo === 'biblioteca' && apostilaDaVez && (
        <section className="escola-painel cartao escola-aovivo" role="status">
          <p className="pixel escola-selo">Hora de ler</p>
          <h2>{apostilaDaVez.titulo}</h2>
          <Link className="botao botao-primario" to={`/aula/${apostilaDaVez.id}?ver=apostila`}>
            Abrir a apostila
          </Link>
          <details className="escola-estante">
            <summary>Outras apostilas</summary>
            {estante.map((g) => (
              <div key={g.disciplina}>
                <h3>{g.disciplina}</h3>
                <ul>
                  {g.aulas.map((a) => (
                    <li key={a.id}>
                      <Link to={`/aula/${a.id}?ver=apostila`}>
                        <span className="escola-estante-rotulo">{a.rotulo}</span> {a.titulo}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        </section>
      )}
      {aulaDoConvite && !professor && (
        <section className="escola-painel cartao escola-aovivo" role="status">
          <p className="pixel escola-selo">Aula ao vivo</p>
          <h2>{aulaDoConvite.titulo}</h2>
          <Link className="botao botao-primario" to={`/aula/${aulaDoConvite.id}`}>
            Entrar na aula
          </Link>
        </section>
      )}
      {convite && !professor && <CartaoDoConvite convite={convite} aoAceitar={() => responderConvite(true)} aoRecusar={() => responderConvite(false)} />}
      {painelAberto && professor && !ninja && (
        <PainelNaEscola
          alunos={alunosAqui.map((a) => ({ ...a, ...nomes.get(a.id) }))}
          ocupado={ocupado}
          esperando={new Set(esperandoResposta.keys())}
          respostas={respostas}
          aviso={avisoPainel}
          aoOcupado={mudarOcupado}
          aoChamarParaJogar={chamarParaJogar}
          aoChamarAqui={chamarAqui}
          aoFechar={() => setPainelAberto(false)}
        />
      )}
      {chatAberto && (
        <ChatDaEscola
          mensagens={mensagens}
          ligado={chatLigado}
          silenciadoAte={silenciadoAte}
          silenciados={silenciados}
          professor={professor}
          ninja={ninja}
          professores={professores}
          aoSilenciarParaMim={(id) => setSilenciados(alternarSilenciadoPorMim(id))}
          aoMudarLigado={setChatLigado}
          aoApagar={(id) => setMensagens((l) => l.filter((m) => m.id !== id))}
          aoFechar={() => setChatAberto(false)}
        />
      )}
      {cantinho && !sentado ? (
        <section className="escola-painel cartao" aria-live="polite">
          <p className="pixel escola-selo">Pátio de jogos</p>
          <h2>{cantinho.nome}</h2>
          <p>{cantinho.id === 'impostor' ? 'Entre na nave e descubra quem é o impostor.' : 'Toque em jogar (ou aperte E) para abrir o jogo em tela cheia. Ao sair, você volta para cá.'}</p>
          <button type="button" className="botao botao-primario" onClick={() => abrirCantinho.current(cantinho)}>
            Jogar
          </button>
        </section>
      ) : (
        <PainelDaSala sala={sala} disciplinas={disciplinas} professor={professor} transmitindoId={transmitindo?.sala === sala?.id ? transmitindo?.aulaId ?? null : null} aoTransmitir={alternarTransmissao} />
      )}
      </div>
    </div>
  )
}

function PainelDaSala({
  sala,
  disciplinas,
  professor,
  transmitindoId,
  aoTransmitir,
}: {
  sala: Sala | null
  disciplinas: DisciplinaDaPonte[]
  professor: boolean
  transmitindoId: number | null
  aoTransmitir: (aulaId: number) => void
}) {
  if (!sala) {
    return (
      <section className="escola-painel cartao" aria-live="polite">
        <h2>No corredor</h2>
        <p>Entre numa sala acesa para ver o que ela guarda. As salas escuras estão fechadas.</p>
      </section>
    )
  }
  const acao = acaoDaSala(sala)
  return (
    <section className="escola-painel cartao" aria-live="polite">
      <p className="pixel escola-selo">{sala.nome}</p>
      <h2>{acao.tipo === 'nada' ? sala.nome : acao.titulo}</h2>
      {acao.tipo === 'nada' && <p>{acao.texto}</p>}
      {acao.tipo === 'link' && (
        <Link className="botao botao-primario" to={acao.para}>
          {acao.rotulo}
        </Link>
      )}
      {acao.tipo === 'aulas' && <ListaDeAulas disciplinas={disciplinas} apostila={sala.tipo === 'biblioteca'} professor={professor && sala.tipo === 'sala'} transmitindoId={transmitindoId} aoTransmitir={aoTransmitir} />}
      {acao.tipo === 'exercicios' && <ListaDeExercicios disciplinas={disciplinas} />}
      {acao.tipo === 'recados' && <RecadosDaCoped professor={professor} />}
      {acao.tipo === 'turma' && <SalaDaTurma disciplinas={disciplinas} />}
    </section>
  )
}

function ListaDeAulas({
  disciplinas,
  apostila,
  professor,
  transmitindoId,
  aoTransmitir,
}: {
  disciplinas: DisciplinaDaPonte[]
  /** Biblioteca: o link abre direto na apostila. */
  apostila: boolean
  professor: boolean
  transmitindoId: number | null
  aoTransmitir: (aulaId: number) => void
}) {
  const grupos = disciplinas.map((d) => ({ d, aulas: aulasLiberadas(d) })).filter((g) => g.aulas.length > 0)
  if (grupos.length === 0) return <p>Nenhuma aula liberada ainda. O professor libera uma a uma.</p>
  return (
    <>
      {grupos.map(({ d, aulas }) => (
        <div key={d.oferta.id} className="escola-grupo">
          <h3>{d.oferta.disciplina.sigla} · {d.oferta.turma.nome}</h3>
          <ul>
            {aulas.map((a) => (
              <li key={a.id}>
                <Link to={apostila ? `/aula/${a.id}?ver=apostila` : `/aula/${a.id}`}>
                  <span className="escola-rotulo">{a.rotulo}</span> {a.titulo}
                </Link>
                {professor && (
                  <button type="button" className="escola-botao" onClick={() => aoTransmitir(a.id)} aria-pressed={transmitindoId === a.id}>
                    {transmitindoId === a.id ? 'Encerrar aula ao vivo' : 'Transmitir ao vivo'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

function ListaDeExercicios({ disciplinas }: { disciplinas: DisciplinaDaPonte[] }) {
  const grupos = disciplinas.map((d) => ({ d, itens: exerciciosLiberados(d) })).filter((g) => g.itens.length > 0)
  if (grupos.length === 0) return <p>Nenhum exercício liberado ainda.</p>
  return (
    <>
      {grupos.map(({ d, itens }) => (
        <div key={d.oferta.id} className="escola-grupo">
          <h3>{d.oferta.disciplina.sigla} · {d.oferta.turma.nome}</h3>
          <ul>
            {itens.map((e) => (
              <li key={e.id}>
                <Link to={`/exercicio/${e.id}`}>
                  <span className="escola-rotulo">{e.rotulo}</span> {e.titulo}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

function QuadroDeAvisos({ disciplinas, provas, aoFechar }: { disciplinas: DisciplinaDaPonte[]; provas: ProvaDoAluno[]; aoFechar: () => void }) {
  const { provas: marcadas, atividades } = avisosDoQuadro(disciplinas, provas)
  return (
    <section className="escola-quadro cartao" aria-label="Quadro de avisos">
      <div className="escola-quadro-topo">
        <h2>Quadro de avisos</h2>
        <button type="button" className="escola-botao" onClick={aoFechar}>
          Fechar
        </button>
      </div>
      <h3>Provas marcadas</h3>
      {marcadas.length === 0 ? (
        <p>Nenhuma prova marcada.</p>
      ) : (
        <ul>
          {marcadas.map((p) => (
            <li key={p.id}>
              <Link to={`/prova/${p.id}`}>
                <span className="escola-rotulo">{p.estado === 'antes' ? `Abre ${dataHora(p.abreEm)}` : p.estado === 'aberta' ? 'Aberta agora' : 'Em andamento'}</span> {p.titulo}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h3>Exercícios para fazer</h3>
      {atividades.length === 0 ? (
        <p>Tudo em dia: nenhum exercício pendente.</p>
      ) : (
        <ul>
          {atividades.map((a) => (
            <li key={a.exercicio.id}>
              <Link to={`/exercicio/${a.exercicio.id}`}>
                <span className="escola-rotulo">{a.devolvida ? 'Devolvido, refaça' : a.rotuloDaAula}</span> {a.exercicio.titulo}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
