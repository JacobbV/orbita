import { useEffect, useMemo, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { coresDoMini, miniBonecoPixels, type CoresMini } from '../../arte/escola-boneco'
import { avatarPadrao } from '../../lib/avatar'
import { CAMPO, GOL, novoEstado, passo, pontosDoFutebol, resultado, resumoDoFutebol, SEM_ENTRADA, type Entrada, type Estado, type Equipe } from '../../lib/futebol'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  escolhas?: Escolhas
  sorteio?: Sorteio
}

const LARGURA = 320
const ALTURA = 180
const X0 = (LARGURA - CAMPO.largura) / 2
const Y0 = 34
const COR_EQUIPE: Record<Equipe, string> = { sol: '#ffc83c', gelo: '#3cc8f0' }

// Aparências dos companheiros e adversários (cores inventadas).
const OUTROS: CoresMini[] = [
  { pele: '#d99a6c', cabelo: '#2a1a12', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: false, detalhe: null },
  { pele: '#e8b48a', cabelo: '#b5481c', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
  { pele: '#a8714a', cabelo: '#111', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: true, detalhe: null },
]

type Pixels = (string | null)[][]

function desenhar(ctx: CanvasRenderingContext2D, pixels: Pixels, x: number, y: number) {
  pixels.forEach((linha, j) =>
    linha.forEach((cor, i) => {
      if (!cor) return
      ctx.fillStyle = cor
      ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1)
    }),
  )
}

/** Futebol espacial 3×3 contra o computador. Você é o jogador do Sol mais perto da bola. */
export function Futebol({ nivel, aoTerminar, escolhas, sorteio = Math.random }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const estado = useRef<Estado>(novoEstado())
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const terminou = useRef(false)
  const aoTerminarRef = useRef(aoTerminar)
  const [placar, setPlacar] = useState({ sol: 0, gelo: 0, restante: 90, aviso: '' })
  const meus = useMemo(() => coresDoMini(escolhas ?? avatarPadrao('aluno')), [escolhas])

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  useEffect(() => {
    const teclas: Record<string, keyof Entrada> = {
      ArrowLeft: 'esquerda', a: 'esquerda', A: 'esquerda',
      ArrowRight: 'direita', d: 'direita', D: 'direita',
      ArrowUp: 'cima', w: 'cima', W: 'cima',
      ArrowDown: 'baixo', s: 'baixo', S: 'baixo',
      ' ': 'chute', x: 'chute', X: 'chute',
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
    const ctx = canvas.current?.getContext('2d') ?? null
    if (ctx) ctx.imageSmoothingEnabled = false

    function pintar(c: CanvasRenderingContext2D, e: Estado) {
      c.fillStyle = '#080820'
      c.fillRect(0, 0, LARGURA, ALTURA)
      for (let i = 0; i < 50; i++) {
        c.fillStyle = i % 3 === 0 ? '#dfe6ff' : '#5a5a98'
        c.fillRect((i * 97) % LARGURA, (i * 53) % ALTURA, 1, 1)
      }
      // planetas ao fundo
      c.fillStyle = '#c86ee6'
      c.beginPath()
      c.arc(34, 130, 12, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#78beff'
      c.beginPath()
      c.arc(296, 160, 7, 0, Math.PI * 2)
      c.fill()
      // ilha flutuante
      c.fillStyle = '#5a466e'
      c.beginPath()
      c.moveTo(X0, Y0 + CAMPO.altura)
      c.lineTo(X0 + CAMPO.largura, Y0 + CAMPO.altura)
      c.lineTo(X0 + 220, Y0 + CAMPO.altura + 22)
      c.lineTo(X0 + 140, Y0 + CAMPO.altura + 30)
      c.lineTo(X0 + 60, Y0 + CAMPO.altura + 20)
      c.fill()
      // gramado listrado
      for (let k = 0; k < 10; k++) {
        c.fillStyle = k % 2 ? '#37aa69' : '#2d9a5a'
        c.fillRect(X0 + k * 28, Y0, 28, CAMPO.altura)
      }
      c.strokeStyle = '#f0f0ff'
      c.lineWidth = 1
      c.strokeRect(X0 + 0.5, Y0 + 0.5, CAMPO.largura - 1, CAMPO.altura - 1)
      c.beginPath()
      c.moveTo(X0 + CAMPO.largura / 2 + 0.5, Y0)
      c.lineTo(X0 + CAMPO.largura / 2 + 0.5, Y0 + CAMPO.altura)
      c.stroke()
      c.beginPath()
      c.arc(X0 + CAMPO.largura / 2, Y0 + CAMPO.altura / 2, 18, 0, Math.PI * 2)
      c.stroke()
      // gols
      c.strokeStyle = '#ffffff'
      c.strokeRect(X0 - 6.5, Y0 + GOL.de + 0.5, 6, GOL.ate - GOL.de)
      c.strokeRect(X0 + CAMPO.largura + 0.5, Y0 + GOL.de + 0.5, 6, GOL.ate - GOL.de)
      // jogadores, de trás para a frente
      const ordem = e.jogadores.map((j, i) => ({ j, i })).sort((a, b) => a.j.y - b.j.y)
      let outro = 0
      const aparencia = new Map<number, CoresMini>()
      e.jogadores.forEach((j, i) => {
        if (j.equipe === 'sol' && i === e.controlado) aparencia.set(i, { ...meus, camisa: COR_EQUIPE.sol, detalhe: COR_EQUIPE.sol })
        else aparencia.set(i, { ...(OUTROS[outro++ % OUTROS.length] as CoresMini), camisa: COR_EQUIPE[j.equipe], detalhe: COR_EQUIPE[j.equipe] })
      })
      for (const { j, i } of ordem) {
        const mexendo = Math.abs(j.vx) + Math.abs(j.vy) > 1
        const passoDoPasso = mexendo ? ((Math.floor(e.tempo * 8) % 2) + 1 as 1 | 2) : 0
        const dir = Math.abs(j.vx) > Math.abs(j.vy) ? (j.vx > 0 ? 'direita' : 'esquerda') : j.fy < 0 && j.vy < 0 ? 'cima' : j.fy > 0 || j.vy > 0 ? 'baixo' : j.fx >= 0 ? 'direita' : 'esquerda'
        c.fillStyle = 'rgba(0,40,20,0.45)'
        c.fillRect(Math.round(X0 + j.x - 5), Math.round(Y0 + j.y + 7), 10, 3)
        desenhar(c, miniBonecoPixels(aparencia.get(i) as CoresMini, dir, passoDoPasso), X0 + j.x - 7, Y0 + j.y - 17)
        if (j.equipe === 'sol' && i === e.controlado) {
          c.fillStyle = '#ffffff'
          c.fillRect(Math.round(X0 + j.x) - 1, Math.round(Y0 + j.y) - 22, 3, 1)
          c.fillRect(Math.round(X0 + j.x), Math.round(Y0 + j.y) - 21, 1, 1)
        }
      }
      // bola
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.arc(Math.round(X0 + e.bola.x), Math.round(Y0 + e.bola.y), 3, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#000000'
      c.fillRect(Math.round(X0 + e.bola.x), Math.round(Y0 + e.bola.y), 1, 1)
      // placar
      c.fillStyle = 'rgba(10,8,30,0.9)'
      c.fillRect(100, 2, 120, 24)
      c.font = 'bold 9px monospace'
      c.fillStyle = COR_EQUIPE.sol
      c.fillText('SOL', 108, 14)
      c.fillStyle = '#ffffff'
      c.fillText(`${e.sol}  ${e.gelo}`, 146, 14)
      c.fillStyle = COR_EQUIPE.gelo
      c.fillText('GELO', 184, 14)
      c.fillStyle = '#ffd25a'
      const seg = Math.ceil(e.restante)
      c.fillText(`${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`, 148, 23)
      if (e.aviso) {
        c.font = 'bold 8px monospace'
        c.fillStyle = '#ffffff'
        c.fillText(e.aviso, 6, ALTURA - 6)
      }
    }

    const ciclo = (agora: number) => {
      acumulado += Math.min(0.1, (agora - ultimo) / 1000)
      ultimo = agora
      const e = estado.current
      while (acumulado >= 1 / 60) {
        passo(e, entrada.current, 1 / 60, nivel, sorteio)
        acumulado -= 1 / 60
      }
      if (ctx) pintar(ctx, e)
      const s = Math.ceil(e.restante)
      setPlacar((p) => (p.sol === e.sol && p.gelo === e.gelo && p.restante === s && p.aviso === e.aviso ? p : { sol: e.sol, gelo: e.gelo, restante: s, aviso: e.aviso }))
      if (e.fim && !terminou.current) {
        terminou.current = true
        aoTerminarRef.current(pontosDoFutebol(nivel, e.sol, e.gelo), `${resumoDoFutebol(e)} (${resultado(e) === 'ganhou' ? 'vitória' : resultado(e) === 'empate' ? 'empate' : 'derrota'})`)
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }
    quadro = requestAnimationFrame(ciclo)
    return () => cancelAnimationFrame(quadro)
  }, [nivel, sorteio, meus])

  const segurar = (k: keyof Entrada, valor: boolean) => {
    entrada.current[k] = valor
  }
  const botao = (k: keyof Entrada, rotulo: string, extra = '') => (
    <button
      type="button"
      className={`botao cacabugs-botao ${extra}`}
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
        Sol {placar.sol} × {placar.gelo} Gelo · Tempo: {placar.restante} s{placar.aviso ? ` · ${placar.aviso}` : ''}
      </p>
      <canvas
        ref={canvas}
        className="cacabugs-tela"
        width={LARGURA}
        height={ALTURA}
        role="img"
        aria-label="Campo de futebol espacial, 3 contra 3: você joga com a equipe Sol"
      />
      <div className="cacabugs-controles" role="group" aria-label="Controles">
        {botao('esquerda', '◀')}
        {botao('cima', '▲')}
        {botao('baixo', '▼')}
        {botao('direita', '▶')}
        {botao('chute', 'Chutar')}
      </div>
      <p className="jogos-nota">Setas ou WASD andam e Espaço chuta. Você controla o jogador do Sol mais perto da bola; correr com ela a conduz. Chute para o gol da direita.</p>
    </div>
  )
}
