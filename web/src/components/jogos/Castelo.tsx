import { useEffect, useRef, useState } from 'react'
import {
  alvoDaCamera,
  ALTURA,
  CHAO,
  CONFIG,
  LARGURA,
  MOLDES,
  novoEstado,
  passo,
  resumoDoCastelo,
  salaDoHeroi,
  SALAS,
  SEM_ENTRADA,
  type Entrada,
  type Estado,
  type Inimigo,
  type TipoDeInimigo,
} from '../../lib/castelo'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'
import { fotoDaAcao, type SalvoDoCastelo } from '../../lib/estadosSalvos'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  sorteio?: Sorteio
  /** Partida salva (começo de uma sala) para continuar. */
  salvo?: SalvoDoCastelo | null
  /** Avisa ao entrar numa sala nova, para salvar a partida. */
  aoMudar?: (s: SalvoDoCastelo) => void
}

const BASE = `${import.meta.env.BASE_URL}sprites/castelo/`
const NOMES = ['heroi', 'morcego', 'esqueleto', 'fantasma', 'armadura', 'guardiao', 'chao', 'fundo'] as const
type Arte = Partial<Record<(typeof NOMES)[number], HTMLImageElement>>

/** Tamanho de cada figura da folha, para centralizar os pés no chão. */
const TAMANHO: Record<TipoDeInimigo, [number, number]> = {
  morcego: [48, 48],
  esqueleto: [48, 64],
  fantasma: [48, 48],
  armadura: [48, 64],
  guardiao: [128, 128],
}

function coracao(ctx: CanvasRenderingContext2D, x: number, y: number, cheio: boolean) {
  ctx.fillStyle = cheio ? '#ff5078' : '#2a2a4a'
  ctx.fillRect(x + 1, y, 3, 2)
  ctx.fillRect(x + 5, y, 3, 2)
  ctx.fillRect(x, y + 2, 9, 3)
  ctx.fillRect(x + 1, y + 5, 7, 1)
  ctx.fillRect(x + 2, y + 6, 5, 1)
  ctx.fillRect(x + 4, y + 7, 1, 1)
}

function desenharFundo(c: CanvasRenderingContext2D, fundo: HTMLImageElement | undefined, cam: number) {
  c.fillStyle = '#0a0a1c'
  c.fillRect(0, 0, LARGURA, ALTURA)
  if (!fundo) return
  // o fundo anda mais devagar que o herói (profundidade); cada cópia é espelhada para emendar sem corte
  const deslocamento = cam * 0.5
  const primeiro = Math.floor(deslocamento / LARGURA)
  for (let k = primeiro; k <= primeiro + 1; k++) {
    const x = Math.round(k * LARGURA - deslocamento)
    c.save()
    if (k % 2 !== 0) {
      c.translate(x + LARGURA, 0)
      c.scale(-1, 1)
    } else c.translate(x, 0)
    c.drawImage(fundo, 0, 0, LARGURA, ALTURA)
    c.restore()
  }
}

function desenharPorta(c: CanvasRenderingContext2D, px: number, aberta: boolean) {
  const topo = CHAO - 120
  c.fillStyle = '#1b1f4a'
  c.fillRect(px - 10, topo - 6, 20, 8)
  c.fillStyle = '#3a4aa0'
  c.fillRect(px - 10, topo - 6, 20, 2)
  c.fillRect(px - 10, topo, 4, CHAO - topo)
  c.fillRect(px + 6, topo, 4, CHAO - topo)
  const fundo = aberta ? topo + 26 : CHAO
  for (let y = topo + 2; y < fundo; y += 3) {
    c.fillStyle = y % 6 === 0 ? '#8fa0ff' : '#4a56a8'
    c.fillRect(px - 6, y, 12, 3)
  }
  c.fillStyle = aberta ? '#34d399' : '#ff5078'
  c.fillRect(px - 2, topo - 10, 4, 4)
}

function desenharInimigo(c: CanvasRenderingContext2D, m: Inimigo, img: HTMLImageElement | undefined, cam: number, tempo: number) {
  const [w, h] = TAMANHO[m.tipo]
  const molde = MOLDES[m.tipo]
  const sx = Math.round(m.x - cam)
  if (sx < -80 || sx > LARGURA + 80 || !img) return
  // as figuras olham para a direita; vira quando o herói está à esquerda
  const sy = molde.voa ? m.y - molde.altura / 2 - h / 2 : m.y - h + 2
  const balanco = molde.voa ? 0 : m.acordou ? Math.round(Math.sin(tempo * 8 + m.id) * 1) : 0
  c.save()
  c.translate(sx, Math.round(sy) + balanco)
  if (m.dir === -1) c.scale(-1, 1)
  c.drawImage(img, -w / 2, 0, w, h)
  c.restore()
}

/** Castelo do Código: explore salas, golpeie monstros, abra portas e derrote o Guardião do Loop. */
export function Castelo({ nivel, aoTerminar, sorteio = Math.random, salvo, aoMudar }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [inicial] = useState<Estado>(() => (salvo ? fotoDaAcao(salvo.estado) : novoEstado(nivel)))
  const estado = useRef<Estado>(inicial)
  const aoMudarRef = useRef(aoMudar)
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const terminou = useRef(false)
  const aoTerminarRef = useRef(aoTerminar)
  const [placar, setPlacar] = useState({ pontos: inicial.pontos, vidas: inicial.vidas, sala: salaDoHeroi(inicial) + 1, aviso: '' })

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
      ' ': 'ataque',
      x: 'ataque',
      X: 'ataque',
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
    const arte: Arte = {}
    for (const nome of NOMES) {
      const img = new Image()
      img.onload = () => (arte[nome] = img)
      img.src = `${BASE}${nome}.png`
    }
    const camera = { atual: 0, pronta: false }
    // Salva no começo de cada sala nova: quem continua volta para a entrada dela.
    let maiorSala = salaDoHeroi(estado.current)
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
      const sala = salaDoHeroi(e) + 1
      if (!e.fim && sala - 1 > maiorSala) {
        maiorSala = sala - 1
        aoMudarRef.current?.({ estado: fotoDaAcao(e) })
      }
      setPlacar((p) => (p.pontos === e.pontos && p.vidas === e.vidas && p.sala === sala && p.aviso === e.aviso ? p : { pontos: e.pontos, vidas: e.vidas, sala, aviso: e.aviso }))
      if (e.fim && !terminou.current) {
        terminou.current = true
        aoTerminarRef.current(e.pontos, resumoDoCastelo(e))
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }

    function pintar(c: CanvasRenderingContext2D, e: Estado) {
      const alvo = alvoDaCamera(e)
      camera.atual = camera.pronta ? camera.atual + (alvo - camera.atual) * 0.12 : alvo
      camera.pronta = true
      const cam = Math.round(camera.atual)
      desenharFundo(c, arte.fundo, cam)
      // chão: o ladrilho é de 32 px e aparece em dobro, como o fundo
      if (arte.chao) {
        for (let x = -((cam % 64) + 64) % 64; x < LARGURA; x += 64) c.drawImage(arte.chao, 0, 0, 32, 32, x, CHAO - 4, 64, 64)
      } else {
        c.fillStyle = '#2a3a5a'
        c.fillRect(0, CHAO - 4, LARGURA, ALTURA - CHAO + 4)
      }
      // portas entre as salas
      for (let s = 0; s < SALAS - 1; s++) {
        const px = (s + 1) * LARGURA - cam
        if (px > -20 && px < LARGURA + 20) desenharPorta(c, px, e.portas[s]!)
      }
      // corações no chão
      for (const cx of e.coracoes) {
        const hx = Math.round(cx - cam)
        if (hx < -10 || hx > LARGURA + 10) continue
        const hy = CHAO - 22 + Math.round(Math.sin(e.tempo * 4 + cx) * 2)
        coracao(c, hx - 4, hy, true)
      }
      // monstros
      for (const m of e.inimigos) desenharInimigo(c, m, arte[m.tipo], cam, e.tempo)
      // herói (pisca quando machucado)
      if (arte.heroi && (e.tempo >= e.invencivelAte || Math.floor(e.tempo * 12) % 2 === 0)) {
        const mexendo = e.vx !== 0 && e.y >= CHAO
        const balanco = mexendo ? Math.abs(Math.round(Math.sin(e.tempo * 14) * 2)) : 0
        const hx = Math.round(e.x - cam)
        c.save()
        c.translate(hx, Math.round(e.y) - 62 - balanco)
        // a figura olha para a direita
        if (e.direcao === -1) c.scale(-1, 1)
        c.drawImage(arte.heroi, -32, 0, 64, 64)
        c.restore()
      }
      // golpe: um arco de luz à frente do herói
      if (e.golpe > 0) {
        const progresso = 1 - e.golpe / 0.2
        const hx = Math.round(e.x - cam)
        c.strokeStyle = '#a5f3fc'
        c.lineWidth = 3
        c.beginPath()
        const base = e.direcao === 1 ? -1.1 : Math.PI - 1.1
        c.arc(hx + e.direcao * 10, Math.round(e.y) - 28, 26, base, base + 2.2 * Math.min(1, progresso + 0.3))
        c.stroke()
        c.strokeStyle = '#ffffff'
        c.lineWidth = 1
        c.stroke()
      }
      // HUD
      c.fillStyle = 'rgba(10,8,30,0.7)'
      c.fillRect(6, 6, 150, 24)
      for (let v = 0; v < CONFIG[nivel].vidas; v++) coracao(c, 12 + v * 11, 10, v < e.vidas)
      c.font = 'bold 8px monospace'
      c.fillStyle = '#ffd25a'
      c.fillText(`PONTOS ${e.pontos}`, 12, 26)
      c.fillStyle = '#a7f3d0'
      c.fillText(`SALA ${salaDoHeroi(e) + 1}/${SALAS}`, 96, 26)
      const chefe = e.inimigos.find((m) => m.tipo === 'guardiao')
      if (chefe && chefe.acordou) {
        c.fillStyle = 'rgba(10,8,30,0.7)'
        c.fillRect(LARGURA - 166, 6, 160, 18)
        c.fillStyle = '#301020'
        c.fillRect(LARGURA - 160, 12, 148, 6)
        c.fillStyle = '#8bff7a'
        c.fillRect(LARGURA - 159, 13, Math.max(0, Math.round((146 * chefe.vida) / chefe.vidaMax)), 4)
      }
      if (e.aviso) {
        c.font = 'bold 9px monospace'
        c.fillStyle = '#0a0a1e'
        c.fillText(e.aviso, 13, 49)
        c.fillStyle = '#ffffff'
        c.fillText(e.aviso, 12, 48)
      }
    }

    quadro = requestAnimationFrame(ciclo)
    return () => cancelAnimationFrame(quadro)
  }, [nivel, sorteio])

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
        Pontos: {placar.pontos} · Vidas: {placar.vidas} · Sala {placar.sala}/{SALAS}
        {placar.aviso ? ` · ${placar.aviso}` : ''}
      </p>
      <canvas
        ref={canvas}
        className="cacabugs-tela"
        width={LARGURA}
        height={ALTURA}
        role="img"
        aria-label="Tela do Castelo do Código: um herói explora salas de um castelo e golpeia monstros"
      />
      <div className="cacabugs-controles" role="group" aria-label="Controles">
        {botao('esquerda', '◀')}
        {botao('direita', '▶')}
        {botao('pulo', 'Pular')}
        {botao('ataque', 'Golpear')}
      </div>
      <p className="jogos-nota">Setas ou A/D andam, seta para cima pula, Espaço golpeia. Limpe cada sala para abrir a porta e derrote o Guardião do Loop no fim.</p>
    </div>
  )
}
