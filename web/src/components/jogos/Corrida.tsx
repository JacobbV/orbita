import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { Avatar } from '../Avatar'
import {
  ATRIBUTOS,
  carroPorId,
  CARROS,
  comMelhorias,
  formatarTempo,
  IDS_DAS_PISTAS,
  idDaPista,
  lugar,
  NOME_DO_ATRIBUTO,
  novaCorrida,
  PASSO,
  passo,
  PISTAS,
  PRECO_DA_MELHORIA,
  resultado,
  resumoDaCorrida,
  SEM_ENTRADA,
  voltaAtual,
  VOLTAS,
  type CarroDaCorrida,
  type CarroId,
  type Entrada,
  type Estado,
  type PistaId,
  type ResultadoDaCorrida,
} from '../../lib/corrida'
import {
  carregarGaragem,
  comprarNaGaragem,
  GARAGEM_VAZIA,
  itemDaMelhoria,
  itemDoCarro,
  melhoriasDe,
  MOEDAS_POR_DIA,
  nivelDoPiloto,
  pistaAberta,
  temCarro,
  travaDoCarro,
  type Garagem as DadosDaGaragem,
} from '../../lib/corridaGaragem'
import { criarSom, guardarSomDesligado, somDesligado, type SomDaCorrida } from '../../lib/corridaSom'
import { mensagemDeErro } from '../../lib/erros'
import { NOME_DO_NIVEL, type NivelDoJogo, type Sorteio } from '../../lib/jogos'
import { criarArte, desenharCorrida, desenharMapa, desenharPlataforma, desenharPodio, desenharSalao, CORES_DO_CARRO, horizonteDe, MAPA, PLATAFORMA, PODIO, type ArteDaCorrida } from '../../lib/pixelArt/cenas/corrida'
import './Corrida.css'

const CHAVE_DO_CARRO = 'orbita:corrida:carro'
function carroGuardado(): CarroDaCorrida {
  try {
    return carroPorId(localStorage.getItem(CHAVE_DO_CARRO))
  } catch {
    return CARROS[0]!
  }
}
function guardarCarro(id: CarroId) {
  try {
    localStorage.setItem(CHAVE_DO_CARRO, id)
  } catch {
    // sem armazenamento: a escolha vale só para esta partida
  }
}
const CHAVE_DA_PISTA = 'orbita:corrida:pista'
/** A última pista escolhida, se for do nível pedido; senão, a primeira do nível. */
function pistaGuardada(nivel: NivelDoJogo): PistaId {
  try {
    const id = localStorage.getItem(CHAVE_DA_PISTA) as PistaId | null
    if (id && PISTAS[id]?.nivel === nivel) return id
  } catch {
    // sem armazenamento
  }
  return idDaPista(nivel)
}
function guardarPista(id: PistaId) {
  try {
    localStorage.setItem(CHAVE_DA_PISTA, id)
  } catch {
    // sem armazenamento
  }
}

const COR_DO_NIVEL: Record<NivelDoJogo, string> = { facil: '#34d399', medio: '#fbbf24', dificil: '#f472b6' }

/** Canvas desenhado uma vez a cada mudança de `chave`. */
function Desenho({ largura, altura, chave, pintar, className }: { largura: number; altura: number; chave: string; pintar: (g: CanvasRenderingContext2D) => void; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext('2d')
    if (!g) return
    g.imageSmoothingEnabled = false
    pintar(g)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave resume o que muda no desenho
  }, [chave])
  return <canvas ref={ref} width={largura} height={altura} className={className} aria-hidden="true" />
}

interface Props {
  nivel: NivelDoJogo
  /** Já conhece o carro e a pista (jogar de novo): pula a garagem. */
  direto?: boolean
  pausado?: boolean
  melhorDe?: (nivel: NivelDoJogo) => number | undefined
  aoMudarNivel?: (nivel: NivelDoJogo) => void
  /** Avisa quando entra (true) ou sai (false) da garagem. */
  aoGaragem?: (naGaragem: boolean) => void
  aoPausar?: () => void
  aoTerminar: (pontos: number, resumo: string, chegada: ResultadoDaCorrida) => void
  sorteio?: Sorteio
  /** Aluno: a garagem é guardada no banco. Os outros testam com tudo liberado. */
  guarda?: boolean
}

/** Corrida Orbital: garagem (carro e pista) e corrida de 3 voltas contra 5 rivais. */
export function Corrida({ direto = false, aoGaragem, guarda = false, ...p }: Props) {
  const [escolhido, setEscolhido] = useState(carroGuardado)
  const [correndo, setCorrendo] = useState(direto)
  const [dados, setDados] = useState<DadosDaGaragem | null>(guarda ? null : GARAGEM_VAZIA)
  const [erro, setErro] = useState<string | null>(null)
  const [comprando, setComprando] = useState(false)
  const [, setPistaEscolhida] = useState<PistaId | null>(null)
  const avisar = useRef(aoGaragem)
  useEffect(() => {
    avisar.current = aoGaragem
  }, [aoGaragem])
  useEffect(() => {
    avisar.current?.(!correndo)
    return () => avisar.current?.(false)
  }, [correndo])
  useEffect(() => {
    if (!guarda) return
    let ativo = true
    carregarGaragem().then(
      (g) => ativo && setDados(g),
      (e: unknown) => {
        if (!ativo) return
        setErro(mensagemDeErro(e))
        setDados(GARAGEM_VAZIA)
      },
    )
    return () => {
      ativo = false
    }
  }, [guarda])

  const tudoLiberado = !guarda
  const garagem = dados ?? GARAGEM_VAZIA
  const pista = pistaGuardada(p.nivel)
  const podeUsar = tudoLiberado || temCarro(garagem, escolhido)
  // Com as melhorias compradas. O objeto só muda quando o carro ou as compras mudam.
  const carro = useMemo(() => comMelhorias(escolhido, melhoriasDe(garagem, escolhido.id)), [escolhido, garagem])

  if (correndo) {
    if (!dados) return <p className="jogos-nota">Abrindo a garagem…</p>
    return <Pista {...p} pista={pista} carro={podeUsar ? carro : CARROS[0]!} />
  }
  const comprar = async (item: string) => {
    setComprando(true)
    setErro(null)
    try {
      setDados(await comprarNaGaragem(item))
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setComprando(false)
    }
  }
  return (
    <Garagem
      pista={pista}
      escolhido={escolhido}
      carro={carro}
      garagem={dados}
      tudoLiberado={tudoLiberado}
      comprando={comprando}
      erro={erro}
      melhorDe={p.melhorDe}
      aoMudarPista={(id) => {
        guardarPista(id)
        setPistaEscolhida(id)
        p.aoMudarNivel?.(PISTAS[id].nivel)
      }}
      aoMudarCarro={(c) => {
        setEscolhido(c)
        guardarCarro(c.id)
      }}
      aoComprar={(item) => void comprar(item)}
      aoCorrer={() => setCorrendo(true)}
    />
  )
}

const ORIGINAIS: readonly PistaId[] = ['saturno', 'cristais', 'asteroides']
const NOME_DA_MEDALHA = ['Ouro', 'Prata', 'Bronze']

function Garagem({
  pista,
  escolhido,
  carro,
  garagem,
  tudoLiberado,
  comprando,
  erro,
  melhorDe,
  aoMudarPista,
  aoMudarCarro,
  aoComprar,
  aoCorrer,
}: {
  pista: PistaId
  escolhido: CarroDaCorrida
  carro: CarroDaCorrida
  garagem: DadosDaGaragem | null
  tudoLiberado: boolean
  comprando: boolean
  erro: string | null
  melhorDe: ((nivel: NivelDoJogo) => number | undefined) | undefined
  aoMudarPista: (id: PistaId) => void
  aoMudarCarro: (c: CarroDaCorrida) => void
  aoComprar: (item: string) => void
  aoCorrer: () => void
}) {
  const i = CARROS.indexOf(escolhido)
  const trocar = (d: number) => aoMudarCarro(CARROS[(i + d + CARROS.length) % CARROS.length]!)
  const g = garagem ?? GARAGEM_VAZIA
  const meu = tudoLiberado || temCarro(g, escolhido)
  const trava = tudoLiberado ? null : travaDoCarro(g, escolhido)
  const melhorias = melhoriasDe(g, escolhido.id)
  const piloto = nivelDoPiloto(g.pontos)
  return (
    <div className="corrida-garagem">
      <Desenho className="corrida-salao" largura={480} altura={270} chave={pista} pintar={(tela) => desenharSalao(tela, 480, 270, 120, pista, 436)} />
      <div className="corrida-abertura">
        <h2 className="pixel">Corrida Orbital</h2>
        <p>Escolha o carro e a pista. Três voltas contra cinco pilotos do computador.</p>
        {!tudoLiberado && garagem && (
          <p className="corrida-piloto">
            <span>
              Piloto nível <b>{piloto.nivel}</b>
              {piloto.faltam !== null && <small> (faltam {piloto.faltam} pontos)</small>}
            </span>
            <span>
              <b>{g.moedas}</b> moedinhas
            </span>
            <span>
              Ganhas hoje na corrida: <b>{g.moedasHoje}</b>/{MOEDAS_POR_DIA}
            </span>
          </p>
        )}
        {tudoLiberado && <p className="jogos-nota">Nesta conta tudo está liberado e nada é guardado.</p>}
        {erro && <p role="alert">{erro}</p>}
      </div>
      <section className="corrida-carro" aria-label="Seu carro">
        <h3 className="pixel">Seu carro</h3>
        <div className="corrida-vitrine">
          <button type="button" className="botao" aria-label="Carro anterior" onClick={() => trocar(-1)}>
            ‹
          </button>
          <Desenho className="corrida-plataforma" largura={PLATAFORMA[0]} altura={PLATAFORMA[1]} chave={escolhido.id} pintar={(tela) => desenharPlataforma(tela, escolhido.cor, escolhido.modelo)} />
          <button type="button" className="botao" aria-label="Próximo carro" onClick={() => trocar(1)}>
            ›
          </button>
        </div>
        <div className="corrida-ficha" aria-live="polite">
          <p>
            <strong>{escolhido.nome}</strong> <small>carro {i + 1} de {CARROS.length}</small>
            <br />
            <small>{escolhido.destaque}</small>
          </p>
          {ATRIBUTOS.map((a) => {
            const valor = carro[a]
            const degrau = melhorias[a] + 1
            const preco = PRECO_DA_MELHORIA[melhorias[a]]
            return (
              <div key={a} className="corrida-atributo">
                <span>{NOME_DO_ATRIBUTO[a]}</span>
                <span className="corrida-barra" role="img" aria-label={`${valor} de 12`}>
                  {Array.from({ length: 12 }, (_, k) => (
                    <i key={k} className={k < valor ? 'cheio' : ''} />
                  ))}
                </span>
                {!tudoLiberado && meu && (
                  <button
                    type="button"
                    className="botao corrida-melhorar"
                    disabled={preco === undefined || comprando || g.moedas < preco}
                    aria-label={preco === undefined ? `${NOME_DO_ATRIBUTO[a]} no máximo` : `Melhorar ${NOME_DO_ATRIBUTO[a].toLowerCase()} por ${preco} moedinhas`}
                    onClick={() => aoComprar(itemDaMelhoria(escolhido.id, a, degrau))}
                  >
                    {preco === undefined ? 'máx.' : `+ ${preco}`}
                  </button>
                )}
              </div>
            )
          })}
          {!meu && (
            <div className="corrida-compra">
              <span>{trava ?? `Custa ${escolhido.preco} moedinhas`}</span>
              <button type="button" className="botao botao-primario" disabled={Boolean(trava) || comprando || g.moedas < escolhido.preco} onClick={() => aoComprar(itemDoCarro(escolhido.id))}>
                Comprar por {escolhido.preco}
              </button>
            </div>
          )}
        </div>
      </section>
      <section className="corrida-pistas" aria-label="Pista">
        <h3 className="pixel">Pista</h3>
        {IDS_DAS_PISTAS.map((id) => {
          const info = PISTAS[id]
          const melhor = ORIGINAIS.includes(id) ? melhorDe?.(info.nivel) : undefined
          const aberta = tudoLiberado || pistaAberta(g, id)
          const medalha = g.medalhas[id]
          return (
            <button key={id} type="button" className="corrida-pista" aria-pressed={id === pista} disabled={!aberta} onClick={() => aoMudarPista(id)}>
              <Desenho className="corrida-tracado" largura={MAPA[0]} altura={MAPA[1]} chave={id} pintar={(tela) => desenharMapa(tela, id, COR_DO_NIVEL[info.nivel])} />
              <span>
                <strong>{info.nome}</strong>
                <b style={{ color: COR_DO_NIVEL[info.nivel] }}>{NOME_DO_NIVEL[info.nivel]}</b>
                <span>{aberta ? info.descricao : `Abre no nível de piloto ${info.nivelDePiloto}`}</span>
                {melhor !== undefined && <small>Melhor: {melhor} pontos</small>}
                {medalha !== undefined && <small>Medalha: {NOME_DA_MEDALHA[medalha - 1]}</small>}
              </span>
            </button>
          )
        })}
        <button type="button" className="botao botao-primario pixel corrida-correr" disabled={!meu || !garagem || !(tudoLiberado || pistaAberta(g, pista))} onClick={aoCorrer}>
          Correr
        </button>
      </section>
    </div>
  )
}

const TECLAS: Record<string, keyof Entrada> = {
  ArrowLeft: 'esquerda',
  a: 'esquerda',
  ArrowRight: 'direita',
  d: 'direita',
  ArrowDown: 'freio',
  s: 'freio',
  ' ': 'turbo',
  ArrowUp: 'turbo',
  w: 'turbo',
}

interface Painel {
  lugar: number
  volta: number
  tempo: string
  turbo: number
  kmh: number
  aviso: string
  contagem: number
}

function painelDe(e: Estado): Painel {
  return {
    lugar: lugar(e),
    volta: voltaAtual(e),
    tempo: formatarTempo(e.tempo),
    turbo: Math.round(e.turbo * 12),
    kmh: Math.round(e.eu.v * 3.6),
    aviso: e.aviso,
    contagem: Math.ceil(e.contagem),
  }
}

function Pista({ pista, carro, pausado = false, aoPausar, aoTerminar, sorteio = Math.random }: Omit<Props, 'direto' | 'aoGaragem' | 'guarda'> & { pista: PistaId; carro: CarroDaCorrida }) {
  const tela = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const mapa = useRef<HTMLCanvasElement>(null)
  const etiqueta = useRef<HTMLSpanElement>(null)
  const [inicial] = useState<Estado>(() => novaCorrida(pista, carro, sorteio))
  const estado = useRef(inicial)
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const [painel, setPainel] = useState<Painel>(() => painelDe(inicial))
  const som = useRef<SomDaCorrida | null>(null)
  const [mudo, setMudo] = useState(somDesligado)
  const semSom = useRef(mudo)
  useEffect(() => {
    semSom.current = mudo
    if (mudo) som.current?.calar()
  }, [mudo])
  useEffect(() => {
    const s = criarSom()
    som.current = s
    return () => {
      s.fechar()
      som.current = null
    }
  }, [])
  const avisos = useRef({ aoTerminar, aoPausar, pausado })
  useEffect(() => {
    avisos.current = { aoTerminar, aoPausar, pausado }
    if (pausado) entrada.current = { ...SEM_ENTRADA }
  })

  useEffect(() => {
    const soltar = () => {
      entrada.current = { ...SEM_ENTRADA }
    }
    const tecla = (valor: boolean) => (ev: KeyboardEvent) => {
      if (avisos.current.pausado) return
      if (valor && !ev.repeat && (ev.key === 'Escape' || ev.key.toLowerCase() === 'p')) {
        avisos.current.aoPausar?.()
        return
      }
      const k = TECLAS[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key]
      if (!k) return
      entrada.current[k] = valor
      ev.preventDefault()
    }
    const desce = tecla(true)
    const sobe = tecla(false)
    // Trocou de aba: a corrida para sozinha.
    const aoEsconder = () => {
      soltar()
      if (document.visibilityState === 'hidden' && !avisos.current.pausado) avisos.current.aoPausar?.()
    }
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    window.addEventListener('blur', soltar)
    document.addEventListener('visibilitychange', aoEsconder)
    return () => {
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
      window.removeEventListener('blur', soltar)
      document.removeEventListener('visibilitychange', aoEsconder)
    }
  }, [])

  useEffect(() => {
    const g = canvas.current?.getContext('2d') ?? null
    const gMapa = mapa.current?.getContext('2d') ?? null
    const parado = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let arte: ArteDaCorrida | null = null
    let quadro = 0
    let ultimo = performance.now()
    let acumulado = 0
    let tempoDoMapa = -1
    let terminou = false

    // A tela interna acompanha o formato do quadro: larga no computador, alta no celular em pé.
    const medir = () => {
      const c = canvas.current
      const t = tela.current
      if (!c || !t || !g) return
      const formato = t.clientWidth && t.clientHeight ? t.clientWidth / t.clientHeight : 16 / 9
      const H = formato < 1.2 ? 320 : 270
      const W = Math.max(200, Math.min(680, Math.round(H * formato)))
      if (c.width !== W || c.height !== H || !arte) {
        c.width = W
        c.height = H
        g.imageSmoothingEnabled = false
        arte = criarArte(pista, carro, horizonteDe(H))
      }
    }
    medir()
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    if (tela.current) observador?.observe(tela.current)

    // o que já tocou, para soar uma vez só
    const antes = { contagem: Math.ceil(estado.current.contagem), moedas: estado.current.moedas, batidas: estado.current.batidas, impulso: estado.current.impulsoAte, voltas: estado.current.voltas.length }
    const sonorizar = (e: Estado) => {
      const s = som.current
      const contagem = Math.ceil(e.contagem)
      if (s && !semSom.current) {
        if (contagem !== antes.contagem) s.tocar(contagem > 0 ? 'bip' : 'largada')
        if (e.moedas > antes.moedas) s.tocar('moeda')
        if (e.batidas > antes.batidas) s.tocar('batida')
        if (e.impulsoAte > antes.impulso) s.tocar('impulso')
        if (e.voltas.length > antes.voltas) s.tocar(e.fim ? 'chegada' : 'volta')
        if (avisos.current.pausado || e.fim) s.calar()
        else s.motor(Math.min(1, e.eu.v / 70), e.usandoTurbo)
      }
      Object.assign(antes, { contagem, moedas: e.moedas, batidas: e.batidas, impulso: e.impulsoAte, voltas: e.voltas.length })
    }

    const ciclo = (agora: number) => {
      const e = estado.current
      const passou = Math.min(0.1, (agora - ultimo) / 1000)
      ultimo = agora
      if (!avisos.current.pausado) {
        acumulado += passou
        while (acumulado >= PASSO) {
          passo(e, entrada.current, PASSO, sorteio)
          acumulado -= PASSO
        }
      }
      sonorizar(e)
      if (g && arte && canvas.current) {
        const W = canvas.current.width
        const H = canvas.current.height
        const ent = entrada.current
        const frente = desenharCorrida(g, W, H, e, arte, { volante: (ent.direita ? 1 : 0) - (ent.esquerda ? 1 : 0), parado })
        const et = etiqueta.current
        if (et) {
          et.style.display = frente ? '' : 'none'
          if (frente) {
            et.textContent = frente.nome
            et.style.left = `${(frente.em.x / W) * 100}%`
            et.style.top = `${(frente.em.y / H) * 100}%`
          }
        }
      }
      if (gMapa && Math.abs(e.tempo - tempoDoMapa) > 0.1) {
        tempoDoMapa = e.tempo
        desenharMapa(gMapa, pista, '#9ca3c7', e)
      }
      const novo = painelDe(e)
      setPainel((p) => ((Object.keys(novo) as Array<keyof Painel>).every((k) => p[k] === novo[k]) ? p : novo))
      if (e.fim && !terminou) {
        terminou = true
        const r = resultado(e)
        // deixa a fanfarra terminar: o som fecha quando a pista sai da tela
        avisos.current.aoTerminar(r.pontos, resumoDaCorrida(r), r)
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }
    quadro = requestAnimationFrame(ciclo)
    return () => {
      cancelAnimationFrame(quadro)
      observador?.disconnect()
    }
  }, [pista, carro, sorteio])

  const botao = (k: keyof Entrada, rotulo: string, nome: string, classe = '') => {
    const segurar = (v: boolean) => () => {
      entrada.current[k] = v
    }
    return (
      <button
        type="button"
        className={`corrida-botao ${classe}`}
        aria-label={nome}
        onPointerDown={(ev) => {
          ev.preventDefault()
          entrada.current[k] = true
        }}
        onPointerUp={segurar(false)}
        onPointerLeave={segurar(false)}
        onPointerCancel={segurar(false)}
        onContextMenu={(ev) => ev.preventDefault()}
      >
        {rotulo}
      </button>
    )
  }

  return (
    <div className="corrida">
      <div className="corrida-tela" ref={tela}>
        <canvas ref={canvas} width={480} height={270} role="img" aria-label={`Corrida Orbital na pista ${PISTAS[pista].nome}, vista por trás do carro`} />
        <span ref={etiqueta} className="corrida-etiqueta pixel" style={{ display: 'none' } as CSSProperties} aria-hidden="true" />
        <div className="corrida-hud corrida-hud-esquerda pixel" aria-hidden="true">
          <div>
            <small>Posição</small>
            <span>
              <b className="corrida-lugar">{painel.lugar}</b>/6
            </span>
          </div>
          <div>
            <small>Volta</small>
            <span>
              <b>{painel.volta}</b>/{VOLTAS}
            </span>
          </div>
        </div>
        <div className="corrida-hud corrida-hud-tempo pixel" aria-hidden="true">
          <div>
            <small>Tempo</small>
            <span>{painel.tempo}</span>
          </div>
        </div>
        <div className="corrida-hud corrida-hud-direita">
          <button type="button" className="corrida-pausa pixel" aria-label="Pausar" onClick={() => aoPausar?.()}>
            II
          </button>
          <button
            type="button"
            className="corrida-pausa pixel"
            aria-label="Som"
            aria-pressed={!mudo}
            onClick={(ev) => {
              guardarSomDesligado(!mudo)
              setMudo(!mudo)
              ev.currentTarget.blur() // o Espaço continua sendo o turbo
            }}
          >
            {mudo ? '🔇' : '🔊'}
          </button>
          <div className="corrida-mapa" aria-hidden="true">
            <canvas ref={mapa} width={MAPA[0]} height={MAPA[1]} />
          </div>
        </div>
        <div className="corrida-hud corrida-hud-turbo pixel" aria-hidden="true">
          <div>
            <small>Turbo</small>
            <span className="corrida-barra">
              {Array.from({ length: 12 }, (_, k) => (
                <i key={k} className={k < painel.turbo ? 'cheio' : ''} />
              ))}
            </span>
          </div>
        </div>
        <div className="corrida-hud corrida-hud-velocidade pixel" aria-hidden="true">
          <div>
            <span>
              <b>{painel.kmh}</b> <small>km/h</small>
            </span>
          </div>
        </div>
        {(painel.contagem > 0 || painel.aviso) && (
          <p className="corrida-aviso pixel" aria-hidden="true">
            {painel.contagem > 0 ? painel.contagem : painel.aviso}
          </p>
        )}
      </div>
      <p className="sr-only" role="status">
        Volta {painel.volta} de {VOLTAS}, {painel.lugar}º lugar
      </p>
      <div className="corrida-controles" role="group" aria-label="Controles">
        <div>
          {botao('esquerda', '◀', 'Virar para a esquerda')}
          {botao('direita', '▶', 'Virar para a direita')}
        </div>
        <div>
          {botao('freio', 'Freio', 'Freio', 'corrida-botao-texto')}
          {botao('turbo', 'Turbo', 'Turbo', 'corrida-botao-texto corrida-botao-turbo')}
        </div>
      </div>
      <p className="jogos-nota corrida-ajuda">
        O carro acelera sozinho. <span className="corrida-so-teclado">Setas ou A/D viram, seta para baixo freia, Espaço usa o turbo e P pausa. </span>Moedas enchem o turbo e as setas amarelas do chão dão impulso.
      </p>
    </div>
  )
}

/** Pódio da chegada: os três primeiros carros e o boneco de quem jogou, se ficou entre eles. */
export function PodioDaCorrida({ nivel, chegada, escolhas }: { nivel: NivelDoJogo; chegada: ResultadoDaCorrida; escolhas: Escolhas | null }) {
  const tres = chegada.classificacao.slice(0, 3).map((l) => ({ cor: l.cor, modelo: l.modelo }))
  return (
    <div className="corrida-podio">
      <Desenho className="corrida-podio-desenho" largura={PODIO[0]} altura={PODIO[1]} chave={`${chegada.pista ?? nivel}|${tres.map((t) => `${t.cor}:${t.modelo}`).join()}`} pintar={(g) => desenharPodio(g, chegada.pista ?? nivel, tres)} />
      <h2 className="pixel">Chegou em {chegada.lugar}º!</h2>
      {['1', '2', '3'].map((n) => (
        <span key={n} className={`corrida-degrau corrida-degrau-${n} pixel`} aria-hidden="true">
          {n}
        </span>
      ))}
      {escolhas && chegada.lugar <= 3 && (
        <div className={`corrida-boneco corrida-boneco-${chegada.lugar}`}>
          <Avatar escolhas={escolhas} tamanho={224} rotulo="" />
        </div>
      )}
    </div>
  )
}

export function ClassificacaoDaCorrida({ chegada }: { chegada: ResultadoDaCorrida }) {
  return (
    <>
      <ol className="corrida-classificacao" aria-label="Classificação">
        {chegada.classificacao.map((l) => (
          <li key={l.nome} className={l.ehVoce ? 'corrida-voce' : ''}>
            <span>{l.lugar}º</span>
            <i style={{ background: CORES_DO_CARRO[l.cor][1] }} aria-hidden="true" />
            <span>{l.nome}</span>
            <span>{formatarTempo(l.tempo)}</span>
          </li>
        ))}
      </ol>
      <p className="corrida-detalhes">
        <span>
          Melhor volta <b>{formatarTempo(chegada.melhorVolta)}</b>
        </span>
        <span>
          Moedas <b>{chegada.moedas}</b>
        </span>
        <span>
          Batidas <b>{chegada.batidas}</b>
        </span>
      </p>
    </>
  )
}
