import { useEffect, useMemo, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { coresDoMini } from '../../arte/escola-boneco'
import { avatarPadrao } from '../../lib/avatar'
import { novoEstado, passo, pontosDoFutebol, resultado, resumoDoFutebol, SEM_ENTRADA, type Entrada, type Estado } from '../../lib/futebol'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'
import { ALTURA, LARGURA, pintarCampo } from './campoDeFutebol'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  escolhas?: Escolhas
  sorteio?: Sorteio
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
      z: 'passe', Z: 'passe',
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

    const pintar = (c: CanvasRenderingContext2D, e: Estado) => pintarCampo(c, e, { meus })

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
      <div className="futebol-controles" role="group" aria-label="Controles">
        <div className="futebol-cruzeta">
          <span className="futebol-cima">{botao('cima', '▲')}</span>
          <span className="futebol-esquerda">{botao('esquerda', '◀')}</span>
          <span className="futebol-direita">{botao('direita', '▶')}</span>
          <span className="futebol-baixo">{botao('baixo', '▼')}</span>
        </div>
        <div className="futebol-acoes">
          {botao('chute', 'Chutar')}
          {botao('passe', 'Passar')}
        </div>
      </div>
      <p className="jogos-nota">Setas ou WASD andam, Espaço chuta e Z passa para o colega. Você controla o jogador do Sol mais perto da bola; correr com ela a conduz. Chute para o gol da direita.</p>
    </div>
  )
}
