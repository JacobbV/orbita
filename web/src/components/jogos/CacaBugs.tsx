import { useEffect, useMemo, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { avatarPadrao } from '../../lib/avatar'
import { coresDoMini, miniBonecoPixels } from '../../arte/escola-boneco'
import { figuraPixels } from '../../arte/jogos'
import {
  ALTURA,
  CHAO,
  CONFIG,
  ESCADAS,
  LARGURA,
  alvoDaCamera,
  metaDeBugs,
  MUNDO,
  novoEstado,
  PORTA,
  TELAS,
  passo,
  resumoDoCacaBugs,
  SEM_ENTRADA,
  type Entrada,
  type Estado,
  zonaDoJogador,
} from '../../lib/cacaBugs'
import type { FaseExtra, NivelDoJogo, Sorteio } from '../../lib/jogos'
import { fotoDaAcao, type SalvoDoCacaBugs } from '../../lib/estadosSalvos'
import { MONSTROS_DO_CENARIO, PALETA_MONSTROS, QUADRO_DO_MONSTRO } from '../../lib/pixelArt/cenas/monstrosCacaBugs'
import { spriteDaGrade } from '../../lib/pixelArt/cenas/spritesPixelwright'

interface Props {
  nivel: NivelDoJogo
  /** Fase extra (gelo ou selva), com a dificuldade do nível difícil. */
  fase?: FaseExtra | undefined
  aoTerminar: (pontos: number, resumo: string) => void
  escolhas?: Escolhas
  sorteio?: Sorteio
  /** Partida salva (começo de uma tela) para continuar. */
  salvo?: SalvoDoCacaBugs | null
  /** Avisa ao chegar numa tela nova, para salvar a partida. */
  aoMudar?: (s: SalvoDoCacaBugs) => void
}

type Pixels = (string | null)[][]

function desenhar(ctx: CanvasRenderingContext2D, pixels: Pixels, x: number, y: number, escala = 1, espelhar = false) {
  pixels.forEach((linha, j) => {
    linha.forEach((cor, i) => {
      if (!cor) return
      ctx.fillStyle = cor
      const ii = espelhar ? linha.length - 1 - i : i
      ctx.fillRect(Math.round(x + ii * escala), Math.round(y + j * escala), escala, escala)
    })
  })
}

const ESTRELAS = Array.from({ length: 60 }, (_, i) => [(i * 97) % LARGURA, (i * 53) % 90, i % 3] as const)

function cenario(ctx: CanvasRenderingContext2D, tempo: number) {
  ctx.fillStyle = '#16103a'
  ctx.fillRect(0, 0, LARGURA, ALTURA)
  for (const [x, y, k] of ESTRELAS) {
    ctx.fillStyle = k === 0 ? '#dfe6ff' : '#6a6aa8'
    ctx.fillRect(x, y, 1, 1)
  }
  // planeta ao fundo
  ctx.fillStyle = '#c86ee6'
  ctx.beginPath()
  ctx.arc(250, 44, 20, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#8238aa'
  ctx.beginPath()
  ctx.arc(256, 50, 15, 0, Math.PI)
  ctx.fill()
  // montanhas que andam devagar (rolagem)
  ctx.fillStyle = '#28204f'
  const deslocamento = (tempo * 6) % 120
  for (let k = -1; k < 4; k++) {
    const mx = k * 120 - deslocamento + 60
    ctx.beginPath()
    ctx.moveTo(mx - 50, CHAO - 14)
    ctx.lineTo(mx, CHAO - 70)
    ctx.lineTo(mx + 50, CHAO - 14)
    ctx.fill()
  }
  // chão de gelo
  ctx.fillStyle = '#58a0d8'
  ctx.fillRect(0, CHAO - 14, LARGURA, ALTURA - CHAO + 14)
  ctx.fillStyle = '#bee1fa'
  const faixa = (tempo * 30) % 22
  for (let x = -22; x < LARGURA; x += 22) ctx.fillRect(x + faixa, CHAO - 14, 10, 2)
}

const BASE = `${import.meta.env.BASE_URL}sprites/cacabugs/`
const TOCHAS: Array<[number, number]> = [[96, 40], [200, 69], [80, 100], [276, 11], [176, 141]]
// Piscada do chefão: quadros da folha (0 = olho aberto, 3 a 5 = fechando e abrindo) e quanto dura cada passo.
const PISCADA = [0, 0, 0, 0, 0, 3, 4, 5, 0, 0, 0, 0]

interface Arte {
  /** Moldura do HUD (320×180). */
  fundo: HTMLImageElement | null
  /** Chão e plataformas da fase inteira, 2560×180, com fundo transparente. */
  fase: HTMLImageElement | null
  /** Camadas do parallax: longe (anda devagar), meio e frente (passa por cima de tudo). */
  longe: HTMLImageElement | null
  meio: HTMLImageElement | null
  frente: HTMLImageElement | null
  escada: HTMLImageElement | null
  esgoto: HTMLImageElement | null
  tocha: HTMLImageElement | null
  chefe: HTMLImageElement | null
}

function carregar(src: string, aoCarregar: (img: HTMLImageElement) => void) {
  const img = new Image()
  img.onload = () => aoCarregar(img)
  img.src = src
}

function coracaoDoHud(ctx: CanvasRenderingContext2D, x: number, y: number, cheio: boolean) {
  ctx.fillStyle = cheio ? '#ff5078' : '#2a2a4a'
  ctx.fillRect(x + 1, y, 3, 2)
  ctx.fillRect(x + 5, y, 3, 2)
  ctx.fillRect(x, y + 2, 9, 3)
  ctx.fillRect(x + 1, y + 5, 7, 1)
  ctx.fillRect(x + 2, y + 6, 5, 1)
  ctx.fillRect(x + 4, y + 7, 1, 1)
  if (cheio) {
    ctx.fillStyle = '#ffb3c4'
    ctx.fillRect(x + 1, y + 1, 2, 1)
  }
}

/** Brilho em faixas (sem degradê suave) para combinar com a arte em pixel. */
function brilho(ctx: CanvasRenderingContext2D, x: number, y: number, raio: number, cor: string, alfa: number) {
  for (let k = 4; k >= 1; k--) {
    ctx.fillStyle = `rgba(${cor},${alfa})`
    ctx.beginPath()
    ctx.arc(x, y, (raio * k) / 4, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Desenha uma camada de 320 px repetida e espelhada de um em um, para não aparecer emenda. */
function faixaDeParallax(ctx: CanvasRenderingContext2D, img: HTMLImageElement, deslocamento: number) {
  const base = Math.floor(deslocamento / LARGURA)
  const x0 = Math.round(base * LARGURA - deslocamento)
  for (let i = 0; i < 2; i++) {
    const x = x0 + i * LARGURA
    if ((base + i) % 2 === 0) {
      ctx.drawImage(img, x, 0)
    } else {
      ctx.save()
      ctx.translate(x + LARGURA, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(img, 0, 0)
      ctx.restore()
    }
  }
}

/** Caça-bugs: tiro com rolagem lateral. Atire só nos monstros com erro de código. */
// Cada nível tem um cenário: fácil = masmorra, médio = caverna, difícil = espaço. Depois do difícil vêm as fases extras (gelo e selva).
const TEMA_DO_NIVEL: Record<NivelDoJogo, string> = { facil: 'masmorra', medio: 'caverna', dificil: 'espaco' }

export function CacaBugs({ nivel, fase, aoTerminar, escolhas, sorteio = Math.random, salvo, aoMudar }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [inicial] = useState<Estado>(() => (salvo ? fotoDaAcao(salvo.estado) : novoEstado(nivel)))
  const estado = useRef<Estado>(inicial)
  const aoMudarRef = useRef(aoMudar)
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const terminou = useRef(false)
  const aoTerminarRef = useRef(aoTerminar)
  const [placar, setPlacar] = useState({ pontos: inicial.pontos, vidas: inicial.vidas, aviso: '' })
  const cores = useMemo(() => coresDoMini(escolhas ?? avatarPadrao('aluno')), [escolhas])

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
    aoMudarRef.current = aoMudar
  }, [aoTerminar, aoMudar])

  useEffect(() => {
    const teclas: Record<string, keyof Entrada> = {
      ArrowLeft: 'esquerda',
      a: 'esquerda',
      A: 'esquerda',
      ArrowRight: 'direita',
      d: 'direita',
      D: 'direita',
      ArrowUp: 'pulo',
      w: 'pulo',
      W: 'pulo',
      ArrowDown: 'baixo',
      s: 'baixo',
      S: 'baixo',
      ' ': 'tiro',
      x: 'tiro',
      X: 'tiro',
    }
    const aperta = (valor: boolean) => (ev: KeyboardEvent) => {
      const k = teclas[ev.key]
      if (!k) return
      entrada.current[k] = valor
      ev.preventDefault()
    }
    const desce = aperta(true)
    const sobe = aperta(false)
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    return () => {
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
    }
  }, [])

  useEffect(() => {
    let quadro = 0
    let ultimo = performance.now()
    let acumulado = 0
    const arte: Arte = { fundo: null, fase: null, longe: null, meio: null, frente: null, escada: null, esgoto: null, tocha: null, chefe: null }
    const camera = { atual: 0, pronta: false }
    const tema = fase ?? TEMA_DO_NIVEL[nivel]
    const monstroDoTema = MONSTROS_DO_CENARIO[tema]
    carregar(`${BASE}fundo.png`, (i) => (arte.fundo = i))
    carregar(`${BASE}${tema}/mundo.png`, (i) => (arte.fase = i))
    carregar(`${BASE}${tema}/fundo.png`, (i) => (arte.longe = i))
    carregar(`${BASE}${tema}/meio.png`, (i) => (arte.meio = i))
    carregar(`${BASE}${tema}/frente.png`, (i) => (arte.frente = i))
    carregar(`${BASE}esgoto.png`, (i) => (arte.esgoto = i))
    carregar(`${BASE}escada.png`, (i) => (arte.escada = i))
    carregar(`${BASE}tocha.png`, (i) => (arte.tocha = i))
    carregar(`${BASE}chefe.png`, (i) => (arte.chefe = i))
    const ctx = canvas.current?.getContext('2d') ?? null
    if (ctx) ctx.imageSmoothingEnabled = false

    // Salva ao chegar em cada tela nova e ao entrar na sala do chefão.
    const marco = (e: Estado) => (e.naSala ? 100 : zonaDoJogador(e))
    let maiorMarco = marco(estado.current)

    const ciclo = (agora: number) => {
      acumulado += Math.min(0.1, (agora - ultimo) / 1000)
      ultimo = agora
      const e = estado.current
      while (acumulado >= 1 / 60) {
        passo(e, entrada.current, 1 / 60, nivel, sorteio)
        acumulado -= 1 / 60
      }
      if (ctx) pintar(ctx, e)
      setPlacar((p) => (p.pontos === e.pontos && p.vidas === e.vidas && p.aviso === e.aviso ? p : { pontos: e.pontos, vidas: e.vidas, aviso: e.aviso }))
      if (!e.fim && marco(e) > maiorMarco) {
        maiorMarco = marco(e)
        aoMudarRef.current?.({ estado: fotoDaAcao(e) })
      }
      if (e.fim && !terminou.current) {
        terminou.current = true
        aoTerminarRef.current(e.pontos, resumoDoCacaBugs(e))
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }

    function pintar(c: CanvasRenderingContext2D, e: Estado) {
      const novo = !!(arte.fase && arte.fundo && arte.longe && arte.meio && arte.frente)
      // câmera: segue o jogador, com suavidade, e trava na sala do chefão
      const alvo = alvoDaCamera(e)
      camera.atual = camera.pronta ? camera.atual + (alvo - camera.atual) * 0.12 : alvo
      camera.pronta = true
      const cam = Math.round(camera.atual)
      if (novo) {
        faixaDeParallax(c, arte.longe!, cam * 0.15)
        faixaDeParallax(c, arte.meio!, cam * 0.45)
        c.drawImage(arte.fase!, cam, 0, LARGURA, ALTURA, 0, 0, LARGURA, ALTURA)
        if (arte.tocha) {
          for (let tela = 0; tela < TELAS; tela++) {
            TOCHAS.forEach(([tx, ty], i) => {
              const mx = tela * LARGURA + tx - cam
              if (mx < -30 || mx > LARGURA + 30) return
              const quadro = Math.floor(e.tempo * 11 + i * 2 + tela) % 6
              brilho(c, mx, ty - 6, 26 + (quadro % 3) * 2, '255,178,60', 0.07 + (quadro % 2) * 0.02)
              c.drawImage(arte.tocha!, quadro * 16, 0, 16, 32, mx - 8, ty - 16, 16, 32)
            })
          }
        }
        // escadas de madeira: o fundo não as traz mais, elas valem de verdade
        if (arte.escada) {
          for (const es of ESCADAS) {
            const ex = Math.round((es.x0 + es.x1) / 2) - 7 - cam
            if (ex < -16 || ex > LARGURA + 2) continue
            for (let y = es.cima; y < es.baixo; y += 8) {
              c.drawImage(arte.escada, 0, 0, 14, Math.min(8, es.baixo - y), ex, y, 14, Math.min(8, es.baixo - y))
            }
          }
        }
        // porta da sala do chefão: fechada até achar bugs; fecha de novo atrás de quem entra
        const px = PORTA - cam
        if (px > -20 && px < LARGURA + 20) {
          const fechada = !e.portaAberta || e.naSala
          const topo = fechada ? CHAO - 62 : CHAO - 62
          const fundoDaPorta = fechada ? CHAO : CHAO - 46
          c.fillStyle = '#2a2250'
          c.fillRect(px - 8, topo - 4, 16, 6)
          c.fillStyle = '#4a3f86'
          c.fillRect(px - 8, topo - 4, 16, 2)
          c.fillRect(px - 8, topo, 3, CHAO - topo)
          c.fillRect(px + 5, topo, 3, CHAO - topo)
          for (let y = topo + 2; y < fundoDaPorta; y += 2) {
            c.fillStyle = y % 4 === 0 ? '#6b5fb0' : '#3a3170'
            c.fillRect(px - 5, y, 10, 2)
          }
          c.fillStyle = e.portaAberta && !e.naSala ? '#34d399' : '#ff5078'
          c.fillRect(px - 1, topo - 3, 3, 3)
        }
        // estrelas e corações nas plataformas
        for (const it of e.itens) {
          const hx = Math.round(it.x - cam)
          if (hx < -10 || hx > LARGURA + 10) continue
          const hy = it.y - 14 + Math.round(Math.sin(e.tempo * 4 + it.x) * 2)
          if (it.tipo === 'coracao') {
            c.fillStyle = '#ff5078'
            c.fillRect(hx - 4, hy, 3, 2)
            c.fillRect(hx + 1, hy, 3, 2)
            c.fillRect(hx - 5, hy + 2, 10, 3)
            c.fillRect(hx - 3, hy + 5, 6, 2)
            c.fillRect(hx - 1, hy + 7, 2, 1)
            c.fillStyle = '#ffb3c4'
            c.fillRect(hx - 4, hy + 1, 2, 1)
          } else {
            c.fillStyle = '#ffd25a'
            c.fillRect(hx - 1, hy, 3, 9)
            c.fillRect(hx - 4, hy + 3, 9, 3)
            c.fillRect(hx - 3, hy + 2, 7, 5)
            c.fillStyle = '#fff4b0'
            c.fillRect(hx - 1, hy + 2, 2, 2)
          }
        }
      } else cenario(c, e.tempo)
      // monstros
      for (const m of e.monstros) {
        const mx = m.x - cam
        if (mx < -40 || mx > LARGURA + 40) continue
        if (monstroDoTema) {
          // monstro próprio do cenário (Pixelwright, 24×24): dois quadros, cada monstro no seu ritmo
          const q = Math.floor(e.tempo / QUADRO_DO_MONSTRO + m.id) % 2
          c.drawImage(spriteDaGrade(monstroDoTema[q]!, PALETA_MONSTROS), Math.round(mx) - 12, m.y - 23)
        } else desenhar(c, figuraPixels(m.figura), mx - 16, m.y - 30, 2)
        c.font = 'bold 7px monospace'
        const largura = c.measureText(m.texto).width + 6
        c.fillStyle = '#0a0a1e'
        c.fillRect(Math.round(mx - largura / 2), m.y - 43, Math.round(largura), 10)
        c.strokeStyle = '#ff8c8c'
        c.strokeRect(Math.round(mx - largura / 2) + 0.5, m.y - 42.5, Math.round(largura) - 1, 9)
        c.fillStyle = '#ffffff'
        c.fillText(m.texto, Math.round(mx - largura / 2) + 3, m.y - 35)
      }
      // chefão
      if (e.chefe) {
        const bx = Math.round(e.chefe.x - 32 - cam)
        if (arte.chefe) {
          const quadro = PISCADA[Math.floor(e.tempo * 4) % PISCADA.length]!
          c.drawImage(arte.chefe, quadro * 64, 0, 64, 64, bx, Math.round(e.chefe.y - 64), 64, 64)
        } else desenhar(c, figuraPixels(e.chefe.figura), bx, e.chefe.y - 64, 4)
      }
      // tiros
      c.fillStyle = '#ffff8c'
      for (const t of e.tiros) c.fillRect(Math.round(t.x - cam) - 3, Math.round(t.y), 6, 2)
      // jogador (pisca quando machucado)
      if (e.tempo >= e.invencivelAte || Math.floor(e.tempo * 12) % 2 === 0) {
        const mexendo = e.vx !== 0 || e.y < CHAO
        const quadroDoPasso = mexendo ? ((Math.floor(e.tempo * 8) % 2) + 1 as 1 | 2) : 0
        const jx = Math.round(e.x - cam)
        desenhar(c, miniBonecoPixels(cores, e.direcao === 1 ? 'direita' : 'esquerda', quadroDoPasso), jx - 7, e.y - 19)
        c.fillStyle = '#505064'
        c.fillRect(jx + e.direcao * 6 - (e.direcao === -1 ? 6 : 0), e.y - 10, 6, 2)
      }
      // primeiro plano: passa por cima do jogador, mais rápido que a câmera
      if (novo) faixaDeParallax(c, arte.frente!, cam * 1.3)
      // HUD
      if (novo) {
        c.drawImage(arte.fundo!, 2, 0, 120, 21, 2, 0, 120, 21)
        c.drawImage(arte.fundo!, 123, 0, 76, 11, 123, 0, 76, 11)
        for (let v = 0; v < CONFIG[nivel].vidas; v++) coracaoDoHud(c, 9 + v * 11, 6, v < e.vidas)
        c.font = 'bold 7px monospace'
        c.fillStyle = '#ffd25a'
        c.fillText(`PONTOS ${e.pontos}`, 46, 14)
        if (e.chefe) {
          c.fillStyle = '#301020'
          c.fillRect(128, 3, 64, 5)
          c.fillStyle = '#ff5078'
          c.fillRect(129, 4, Math.max(0, Math.round((62 * e.chefe.vida) / e.chefe.vidaMax)), 3)
        } else {
          c.font = 'bold 6px monospace'
          c.fillStyle = e.portaAberta ? '#34d399' : '#a7f3d0'
          c.fillText(e.portaAberta ? 'PORTA ABERTA' : `BUGS ${Math.min(e.derrotados, metaDeBugs(nivel))}/${metaDeBugs(nivel)}`, 130, 8)
        }
        // mini mapa da fase: uma barrinha com a posição do jogador
        c.fillStyle = 'rgba(10,8,30,0.7)'
        c.fillRect(204, 4, 100, 4)
        c.fillStyle = '#34d399'
        c.fillRect(204 + Math.round((98 * e.x) / MUNDO), 3, 3, 6)
        c.fillStyle = e.portaAberta ? '#34d399' : '#ff5078'
        c.fillRect(204 + Math.round((98 * PORTA) / MUNDO), 3, 1, 6)
        if (e.aviso) {
          c.font = 'bold 8px monospace'
          c.fillStyle = '#0a0a1e'
          c.fillText(e.aviso, 7, 35)
          c.fillStyle = '#ffffff'
          c.fillText(e.aviso, 6, 34)
        }
      } else {
        c.fillStyle = 'rgba(10,8,30,0.85)'
        c.fillRect(0, 0, LARGURA, 18)
        c.font = 'bold 8px monospace'
        c.fillStyle = '#ffd25a'
        c.fillText(`PONTOS ${e.pontos}`, 6, 12)
        c.fillStyle = '#ff5078'
        for (let v = 0; v < e.vidas; v++) c.fillRect(110 + v * 10, 6, 7, 7)
        c.fillStyle = '#ffffff'
        c.fillText(e.chefe ? 'CHEFAO' : `BUGS ${Math.min(e.derrotados, metaDeBugs(nivel))}/${metaDeBugs(nivel)}`, 160, 12)
        if (e.aviso) c.fillText(e.aviso, 6, ALTURA - 6)
      }
    }

    quadro = requestAnimationFrame(ciclo)
    return () => cancelAnimationFrame(quadro)
  }, [nivel, fase, sorteio, cores])

  function segurar(k: keyof Entrada, valor: boolean) {
    entrada.current[k] = valor
  }
  const botao = (k: keyof Entrada, rotulo: string) => (
    <button
      type="button"
      className="botao cacabugs-botao"
      onPointerDown={(ev) => {
        ev.preventDefault()
        segurar(k, true)
      }}
      onPointerUp={() => segurar(k, false)}
      onPointerLeave={() => segurar(k, false)}
      onPointerCancel={() => segurar(k, false)}
    >
      {rotulo}
    </button>
  )

  return (
    <div className="cacabugs">
      <p className="jogo-placar" aria-live="polite">
        Pontos: {placar.pontos} · Vidas: {placar.vidas}
        {placar.aviso ? ` · ${placar.aviso}` : ''}
      </p>
      <canvas
        ref={canvas}
        className="cacabugs-tela"
        width={LARGURA}
        height={ALTURA}
        role="img"
        aria-label="Tela do Caça-bugs: atire só nos monstros que carregam código com erro"
      />
      <div className="cacabugs-controles" role="group" aria-label="Controles">
        {botao('esquerda', '◀')}
        {botao('direita', '▶')}
        {botao('pulo', 'Pular')}
        {botao('baixo', '▼')}
        {botao('tiro', 'Atirar')}
      </div>
      <p className="jogos-nota">Setas ou A/D andam, seta para cima pula e sobe escadas, seta para baixo desce, Espaço atira. Caminhe pela fase inteira, ache bugs para abrir a porta e enfrente o chefão. Atire só nos monstros com código errado: acertar um código certo custa uma vida. Corações no chão devolvem vidas.</p>
    </div>
  )
}
