import { useEffect, useMemo, useRef, useState } from 'react'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'
import { girar, lancarMissil, novoEstado, passo, resumoDaNave, semEntrada, type Estado } from '../../lib/nave'
import { criarArte, pintar } from '../../lib/pixelArt/cenas/nave'
import './Nave.css'

const TECLAS: Record<string, 'esquerda' | 'direita' | 'cima' | 'baixo' | 'tiro'> = {
  arrowleft: 'esquerda',
  a: 'esquerda',
  arrowright: 'direita',
  d: 'direita',
  arrowup: 'cima',
  w: 'cima',
  arrowdown: 'baixo',
  s: 'baixo',
  ' ': 'tiro',
}

/** Esquadrão Órbita: jogo de naves visto por trás, fase 1. */
export function Nave({ nivel, pausado, aoTerminar, sorteio = Math.random }: { nivel: NivelDoJogo; pausado: boolean; aoTerminar: (pontos: number, resumo: string) => void; sorteio?: Sorteio }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [inicial] = useState(() => novoEstado(nivel))
  const estado = useRef<Estado>(inicial)
  const entrada = useRef(semEntrada())
  const [placar, setPlacar] = useState({ pontos: 0, escudo: inicial.escudo, aviso: inicial.aviso })
  const [pausaPropria, setPausaPropria] = useState(false)
  const parado = pausado || pausaPropria
  const paradoRef = useRef(parado)
  const aoTerminarRef = useRef(aoTerminar)
  const calmo = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, [])

  // A lista de jogos pode estar rolada: a partida começa do alto.
  useEffect(() => {
    const moldura = canvas.current?.closest('.modo-jogo')
    if (moldura) moldura.scrollTop = 0
  }, [])

  useEffect(() => {
    paradoRef.current = parado
    aoTerminarRef.current = aoTerminar
    if (parado) Object.assign(entrada.current, semEntrada(), { toque: entrada.current.toque })
  }, [parado, aoTerminar])

  useEffect(() => {
    const e = entrada.current
    e.toque = window.matchMedia?.('(pointer: coarse)').matches ?? false
    let ponteiro: { id: number; x: number; y: number } | null = null

    const desce = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase()
      if (k === 'p') return setPausaPropria((v) => !v)
      if (paradoRef.current) return
      const acao = TECLAS[k]
      if (acao) {
        e[acao] = true
        e.toque = false
        ev.preventDefault()
      }
      if (k === 'x') lancarMissil(estado.current)
      if (k === 'shift') girar(estado.current)
    }
    const sobe = (ev: KeyboardEvent) => {
      const acao = TECLAS[ev.key.toLowerCase()]
      if (!acao) return
      e[acao] = false
      ev.preventDefault()
    }
    // O arrasto vale na tela toda, também abaixo do jogo.
    const toca = (ev: PointerEvent) => {
      if (ponteiro || paradoRef.current || (ev.target as Element).closest('button, a, [role="dialog"]')) return
      ponteiro = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }
      e.toque = ev.pointerType !== 'mouse'
      if (!e.toque) e.tiro = true
    }
    const arrasta = (ev: PointerEvent) => {
      if (ev.pointerId !== ponteiro?.id || paradoRef.current) return
      const escala = (1.3 * 480) / (canvas.current?.clientWidth || 480)
      e.dx += (ev.clientX - ponteiro.x) * escala
      e.dy += (ev.clientY - ponteiro.y) * escala
      ponteiro = { id: ponteiro.id, x: ev.clientX, y: ev.clientY }
    }
    const solta = (ev: PointerEvent) => {
      if (ev.pointerId !== ponteiro?.id) return
      ponteiro = null
      e.tiro = false
    }
    const esconde = () => {
      if (document.visibilityState === 'hidden') setPausaPropria(true)
    }
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    window.addEventListener('pointerdown', toca)
    window.addEventListener('pointermove', arrasta)
    window.addEventListener('pointerup', solta)
    window.addEventListener('pointercancel', solta)
    document.addEventListener('visibilitychange', esconde)
    return () => {
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
      window.removeEventListener('pointerdown', toca)
      window.removeEventListener('pointermove', arrasta)
      window.removeEventListener('pointerup', solta)
      window.removeEventListener('pointercancel', solta)
      document.removeEventListener('visibilitychange', esconde)
    }
  }, [])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d') ?? null
    const arte = ctx ? criarArte() : null
    let quadro = 0
    let ultimo = performance.now()
    let acumulado = 0
    // O desenho interno acompanha o tamanho real na tela, para os pixels não saírem esticados.
    const ajustar = (c: CanvasRenderingContext2D) => {
      const tela = c.canvas
      const largura = Math.min(1920, Math.round(tela.clientWidth * window.devicePixelRatio)) || 480
      if (tela.width !== largura) {
        tela.width = largura
        tela.height = Math.round((largura * 9) / 16)
      }
      c.setTransform(tela.width / 480, 0, 0, tela.height / 270, 0, 0)
    }
    const ciclo = (agora: number) => {
      acumulado += Math.min(0.1, Math.max(0, (agora - ultimo) / 1000))
      ultimo = agora
      const e = estado.current
      while (acumulado >= 1 / 60) {
        if (!paradoRef.current) passo(e, entrada.current, 1 / 60, sorteio)
        acumulado -= 1 / 60
      }
      if (ctx && arte) {
        ajustar(ctx)
        pintar(ctx, e, arte, calmo)
      }
      const aviso = e.tAviso > 0 ? e.aviso : ''
      setPlacar((p) => (p.pontos === e.pontos && p.escudo === e.escudo && p.aviso === aviso ? p : { pontos: e.pontos, escudo: e.escudo, aviso }))
      if (e.fim) {
        aoTerminarRef.current(e.pontos, resumoDaNave(e))
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }
    quadro = requestAnimationFrame(ciclo)
    return () => cancelAnimationFrame(quadro)
  }, [sorteio, calmo])

  return (
    <div className="nave-jogo">
      <p className="sr-only" aria-live="polite">
        Pontos: {placar.pontos} · Escudo: {placar.escudo}
        {placar.aviso ? ` · ${placar.aviso}` : ''}
      </p>
      <div className="nave-palco">
        <canvas ref={canvas} className="nave-tela" width={480} height={270} role="img" aria-label="Tela do Esquadrão Órbita: sua nave vista por trás e os drones inimigos à frente" />
        {pausaPropria && <p className="nave-pausa pixel">PAUSA</p>}
      </div>
      <div className="nave-controles" role="group" aria-label="Controles">
        <button type="button" className="botao" onClick={() => !parado && lancarMissil(estado.current)}>
          Míssil
        </button>
        <button type="button" className="botao" onClick={() => !parado && girar(estado.current)}>
          Giro
        </button>
        <button type="button" className="botao" aria-pressed={pausaPropria} onClick={() => setPausaPropria((v) => !v)}>
          {pausaPropria ? 'Continuar' : 'Pausa'}
        </button>
      </div>
      <p className="jogos-nota nave-ajuda">Setas ou WASD movem, Espaço atira, X lança míssil, Shift gira para desviar, P pausa. No celular, arraste o dedo: o tiro sai sozinho quando há alvo na mira.</p>
    </div>
  )
}
