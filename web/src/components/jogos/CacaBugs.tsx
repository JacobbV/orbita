import { useEffect, useMemo, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { avatarPadrao } from '../../lib/avatar'
import { coresDoMini, miniBonecoPixels } from '../../arte/escola-boneco'
import { figuraPixels } from '../../arte/jogos'
import {
  ALTURA,
  CHAO,
  CONFIG,
  LARGURA,
  novoEstado,
  passo,
  resumoDoCacaBugs,
  SEM_ENTRADA,
  type Entrada,
  type Estado,
} from '../../lib/cacaBugs'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  escolhas?: Escolhas
  sorteio?: Sorteio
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
  fundo: HTMLImageElement | null
  tocha: HTMLImageElement | null
  chefe: HTMLImageElement | null
}

function carregar(src: string, aoCarregar: (img: HTMLImageElement) => void) {
  const img = new Image()
  img.onload = () => aoCarregar(img)
  img.src = src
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

/** Caça-bugs: tiro com rolagem lateral. Atire só nos monstros com erro de código. */
export function CacaBugs({ nivel, aoTerminar, escolhas, sorteio = Math.random }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const estado = useRef<Estado>(novoEstado(nivel))
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const terminou = useRef(false)
  const aoTerminarRef = useRef(aoTerminar)
  const [placar, setPlacar] = useState({ pontos: 0, vidas: CONFIG[nivel].vidas, aviso: '' })
  const cores = useMemo(() => coresDoMini(escolhas ?? avatarPadrao('aluno')), [escolhas])

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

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
    const arte: Arte = { fundo: null, tocha: null, chefe: null }
    carregar(`${BASE}fundo.png`, (i) => (arte.fundo = i))
    carregar(`${BASE}tocha.png`, (i) => (arte.tocha = i))
    carregar(`${BASE}chefe.png`, (i) => (arte.chefe = i))
    const ctx = canvas.current?.getContext('2d') ?? null
    if (ctx) ctx.imageSmoothingEnabled = false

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
      if (e.fim && !terminou.current) {
        terminou.current = true
        aoTerminarRef.current(e.pontos, resumoDoCacaBugs(e))
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }

    function pintar(c: CanvasRenderingContext2D, e: Estado) {
      if (arte.fundo) {
        c.drawImage(arte.fundo, 0, 0, LARGURA, ALTURA)
        if (arte.tocha) {
          TOCHAS.forEach(([tx, ty], i) => {
            const t = e.tempo * 11 + i * 2
            const quadro = Math.floor(t) % 6
            brilho(c, tx, ty - 6, 26 + (quadro % 3) * 2, '255,178,60', 0.07 + (quadro % 2) * 0.02)
            c.drawImage(arte.tocha!, quadro * 16, 0, 16, 32, tx - 8, ty - 16, 16, 32)
          })
        }
      } else cenario(c, e.tempo)
      // monstros
      for (const m of e.monstros) {
        desenhar(c, figuraPixels(m.figura), m.x - 16, m.y - 30, 2)
        c.font = 'bold 7px monospace'
        const largura = c.measureText(m.texto).width + 6
        c.fillStyle = '#0a0a1e'
        c.fillRect(Math.round(m.x - largura / 2), m.y - 43, Math.round(largura), 10)
        c.strokeStyle = '#ff8c8c'
        c.strokeRect(Math.round(m.x - largura / 2) + 0.5, m.y - 42.5, Math.round(largura) - 1, 9)
        c.fillStyle = '#ffffff'
        c.fillText(m.texto, Math.round(m.x - largura / 2) + 3, m.y - 35)
      }
      // chefão
      if (e.chefe) {
        if (arte.chefe) {
          const quadro = PISCADA[Math.floor(e.tempo * 4) % PISCADA.length]!
          c.drawImage(arte.chefe, quadro * 64, 0, 64, 64, Math.round(e.chefe.x - 32), Math.round(e.chefe.y - 64), 64, 64)
        } else desenhar(c, figuraPixels(e.chefe.figura), e.chefe.x - 32, e.chefe.y - 64, 4)
        const fundoDaBarra = arte.fundo ? 128 : LARGURA - 110
        const larguraDaBarra = arte.fundo ? 66 : 100
        const yDaBarra = arte.fundo ? 7 : 22
        c.fillStyle = '#301020'
        c.fillRect(fundoDaBarra, yDaBarra, larguraDaBarra, 6)
        c.fillStyle = '#ff5078'
        c.fillRect(fundoDaBarra + 1, yDaBarra + 1, Math.max(0, Math.round(((larguraDaBarra - 2) * e.chefe.vida) / e.chefe.vidaMax)), 4)
      }
      // tiros
      c.fillStyle = '#ffff8c'
      for (const t of e.tiros) c.fillRect(Math.round(t.x) - 3, Math.round(t.y), 6, 2)
      // jogador (pisca quando machucado)
      if (e.tempo >= e.invencivelAte || Math.floor(e.tempo * 12) % 2 === 0) {
        const mexendo = e.vx !== 0 || e.y < CHAO
        const quadroDoPasso = mexendo ? ((Math.floor(e.tempo * 8) % 2) + 1 as 1 | 2) : 0
        desenhar(c, miniBonecoPixels(cores, e.direcao === 1 ? 'direita' : 'esquerda', quadroDoPasso), e.x - 7, e.y - 19)
        c.fillStyle = '#505064'
        c.fillRect(e.x + e.direcao * 6 - (e.direcao === -1 ? 6 : 0), e.y - 10, 6, 2)
      }
      // HUD
      const novo = !!arte.fundo
      if (!novo) {
        c.fillStyle = 'rgba(10,8,30,0.85)'
        c.fillRect(0, 0, LARGURA, 18)
      }
      c.font = 'bold 8px monospace'
      c.fillStyle = '#ffd25a'
      c.fillText(`PONTOS ${e.pontos}`, novo ? 8 : 6, 12)
      c.fillStyle = '#ff5078'
      const xVidas = novo ? 80 : 110
      for (let v = 0; v < e.vidas; v++) c.fillRect(xVidas + v * 10, 6, 7, 7)
      if (!novo) {
        c.fillStyle = '#ffffff'
        c.fillText(e.chefe ? 'CHEFAO' : `MONSTROS ${Math.min(e.aparecidos, CONFIG[nivel].monstros)}/${CONFIG[nivel].monstros}`, 160, 12)
      } else if (!e.chefe) {
        c.fillStyle = '#a7f3d0'
        c.fillText(`BUGS ${Math.min(e.aparecidos, CONFIG[nivel].monstros)}/${CONFIG[nivel].monstros}`, 130, 12)
      }
      if (e.aviso) {
        c.fillStyle = '#ffffff'
        c.fillText(e.aviso, novo ? 36 : 6, novo ? 32 : ALTURA - 6)
      }
    }

    quadro = requestAnimationFrame(ciclo)
    return () => cancelAnimationFrame(quadro)
  }, [nivel, sorteio, cores])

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
        {botao('tiro', 'Atirar')}
      </div>
      <p className="jogos-nota">Setas ou A/D andam, seta para cima pula, Espaço atira. Atire só nos monstros com código errado: acertar um código certo custa uma vida.</p>
    </div>
  )
}
