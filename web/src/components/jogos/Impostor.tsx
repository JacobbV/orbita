import { useEffect, useMemo, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { coresDoMini, miniBonecoPixels, type CoresMini } from '../../arte/escola-boneco'
import { avatarPadrao } from '../../lib/avatar'
import {
  abrirTarefa, ALCANCE_CORPO, ALTURA, AREAS_ANDAVEIS, corpoPerto, fecharTarefa, LARGURA, nomeDe, novoEstado, passo, PERGUNTAS, pontosDoImpostor,
  relatarCorpo, resumoDoImpostor, retomar, SALAS, SEM_ENTRADA, tarefaPerto, tarefasFeitasPor, TOTAL_TAREFAS, votar, type Entrada, type Estado,
} from '../../lib/impostor'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  escolhas?: Escolhas
  sorteio?: Sorteio
}

type Pixels = (string | null)[][]

const COLEGAS: CoresMini[] = [
  { pele: '#d99a6c', cabelo: '#2a1a12', camisa: '#d23c3c', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: false, detalhe: null },
  { pele: '#e8b48a', cabelo: '#b5481c', camisa: '#3c78e6', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
  { pele: '#a8714a', cabelo: '#111111', camisa: '#46b45a', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: true, detalhe: null },
  { pele: '#f0c8a0', cabelo: '#6a4a2a', camisa: '#e6c83c', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
]

function desenhar(ctx: CanvasRenderingContext2D, pixels: Pixels, x: number, y: number) {
  pixels.forEach((linha, j) =>
    linha.forEach((cor, i) => {
      if (!cor) return
      ctx.fillStyle = cor
      ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1)
    }),
  )
}

/** Corpo caído: o boneco deitado (a imagem girada de lado). */
function deitado(p: Pixels): Pixels {
  const h = p.length
  const w = p[0]?.length ?? 0
  return Array.from({ length: w }, (_, i) => Array.from({ length: h }, (_, j) => (p[h - 1 - j] as (string | null)[])[i] ?? null))
}

function dirDe(vx: number, vy: number) {
  if (Math.abs(vx) > Math.abs(vy)) return vx > 0 ? ('direita' as const) : ('esquerda' as const)
  return vy < 0 ? ('cima' as const) : ('baixo' as const)
}

/** Impostor na nave: tripulante contra um impostor controlado pelo computador. */
export function Impostor({ nivel, aoTerminar, escolhas, sorteio = Math.random }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // O estado da partida é um objeto mutável, criado uma vez e alterado pelas regras.
  const [e] = useState<Estado>(() => novoEstado(sorteio))
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const terminou = useRef(false)
  const aoTerminarRef = useRef(aoTerminar)
  const meus = useMemo(() => coresDoMini(escolhas ?? avatarPadrao('aluno')), [escolhas])
  const [, redesenhar] = useState(0)
  const [tarefaAberta, setTarefaAberta] = useState<number | null>(null)
  const [painel, setPainel] = useState({ fase: 'jogando', feitas: 0, perto: '', aviso: '' })

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  const agir = () => {
    if (e.fase !== 'jogando') return
    if (corpoPerto(e) !== null) {
      relatarCorpo(e, sorteio)
      redesenhar((n) => n + 1)
      return
    }
    const t = abrirTarefa(e)
    if (t !== null) {
      setTarefaAberta(t)
      redesenhar((n) => n + 1)
    }
  }
  const agirRef = useRef(agir)
  useEffect(() => {
    agirRef.current = agir
  })

  useEffect(() => {
    const teclas: Record<string, keyof Entrada> = {
      ArrowLeft: 'esquerda', a: 'esquerda', A: 'esquerda',
      ArrowRight: 'direita', d: 'direita', D: 'direita',
      ArrowUp: 'cima', w: 'cima', W: 'cima',
      ArrowDown: 'baixo', s: 'baixo', S: 'baixo',
    }
    const desce = (ev: KeyboardEvent) => {
      if (ev.key === 'e' || ev.key === 'E' || ev.key === ' ' || ev.key === 'r' || ev.key === 'R') {
        if (!ev.repeat) agirRef.current()
        ev.preventDefault()
        return
      }
      const k = teclas[ev.key]
      if (!k) return
      entrada.current[k] = true
      ev.preventDefault()
    }
    const sobe = (ev: KeyboardEvent) => {
      const k = teclas[ev.key]
      if (k) entrada.current[k] = false
    }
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
      c.fillStyle = '#04040e'
      c.fillRect(0, 0, LARGURA, ALTURA)
      // chão da nave
      for (const a of AREAS_ANDAVEIS) {
        c.fillStyle = '#3a3f58'
        c.fillRect(a.x, a.y, a.w, a.h)
        for (let x = 0; x < a.w; x += 8)
          for (let y = 0; y < a.h; y += 8) {
            if (((x + y) / 8) % 2 === 0) {
              c.fillStyle = '#343952'
              c.fillRect(a.x + x, a.y + y, 8, 8)
            }
          }
      }
      for (const s of SALAS) {
        c.strokeStyle = '#8a90b8'
        c.lineWidth = 1
        c.strokeRect(s.area.x + 0.5, s.area.y + 0.5, s.area.w - 1, s.area.h - 1)
        // mancha da infecção (fixa por sala)
        c.fillStyle = 'rgba(80,200,90,0.55)'
        const ox = s.area.x + 6 + ((s.id.length * 13) % 30)
        const oy = s.area.y + s.area.h - 12
        c.fillRect(ox, oy, 10, 3)
        c.fillRect(ox + 2, oy - 2, 6, 2)
        c.fillRect(ox + 4, oy + 3, 3, 3)
        c.fillStyle = '#9aa0c8'
        c.font = 'bold 6px monospace'
        c.fillText(s.nome.toUpperCase().replace('Ó', 'O').replace('É', 'E').replace('Ç', 'C'), s.area.x + 3, s.area.y + 8)
      }
      // tarefas
      e.tarefas.forEach((t, i) => {
        const p = (SALAS[i] as (typeof SALAS)[number]).tarefa
        c.fillStyle = t.feita ? '#3c6a48' : Math.floor(e.tempo * 3) % 2 ? '#ffd25a' : '#d8a028'
        c.fillRect(p.x - 3, p.y - 3, 7, 7)
        c.fillStyle = '#14122a'
        c.fillRect(p.x - 1, p.y - 1, 3, 3)
      })
      // corpos
      for (const corpo of e.corpos) {
        const cores = corpo.de === 0 ? meus : (COLEGAS[corpo.de - 1] as CoresMini)
        desenhar(c, deitado(miniBonecoPixels(cores, 'baixo', 0)), corpo.x - 8, corpo.y - 5)
        c.fillStyle = '#d23c3c'
        c.fillRect(Math.round(corpo.x) - 1, Math.round(corpo.y) + 4, 3, 2)
      }
      // tripulantes vivos, de trás para a frente
      const ordem = e.jogadores.map((j, i) => ({ j, i })).filter(({ j }) => j.vivo).sort((a, b) => a.j.y - b.j.y)
      for (const { j, i } of ordem) {
        const mexendo = Math.abs(j.vx) + Math.abs(j.vy) > 0.2
        const quadroDoPasso = mexendo ? ((Math.floor(e.tempo * 8) % 2) + 1 as 1 | 2) : 0
        const cores = i === 0 ? meus : (COLEGAS[i - 1] as CoresMini)
        c.fillStyle = 'rgba(0,0,0,0.4)'
        c.fillRect(Math.round(j.x - 5), Math.round(j.y + 7), 10, 3)
        desenhar(c, miniBonecoPixels(cores, dirDe(j.vx, j.vy), quadroDoPasso), j.x - 6, j.y - 16)
        if (i === 0) {
          c.fillStyle = '#ffffff'
          c.fillRect(Math.round(j.x) - 1, Math.round(j.y) - 21, 3, 1)
          c.fillRect(Math.round(j.x), Math.round(j.y) - 20, 1, 1)
        }
      }
      // escuridão ao redor: só se vê perto de você
      const eu = e.jogadores[0]!
      const g = c.createRadialGradient(eu.x, eu.y, 38, eu.x, eu.y, 92)
      g.addColorStop(0, 'rgba(4,4,14,0)')
      g.addColorStop(1, 'rgba(4,4,14,0.93)')
      c.fillStyle = g
      c.fillRect(0, 0, LARGURA, ALTURA)
      // barra de tarefas
      const feitas = e.tarefas.filter((t) => t.feita).length
      c.fillStyle = 'rgba(10,8,30,0.92)'
      c.fillRect(4, 3, 90, 9)
      c.fillStyle = '#46b45a'
      c.fillRect(6, 5, Math.round((feitas / TOTAL_TAREFAS) * 86), 5)
      c.strokeStyle = '#8a90b8'
      c.strokeRect(5.5, 4.5, 87, 6)
    }

    const ciclo = (agora: number) => {
      acumulado += Math.min(0.1, (agora - ultimo) / 1000)
      ultimo = agora
      while (acumulado >= 1 / 60) {
        passo(e, entrada.current, 1 / 60, nivel, sorteio)
        acumulado -= 1 / 60
      }
      if (ctx) pintar(ctx, e)
      const feitas = e.tarefas.filter((t) => t.feita).length
      const perto = e.fase === 'jogando' ? (corpoPerto(e) !== null ? 'Corpo! Relate' : tarefaPerto(e) !== null ? 'Tarefa aqui' : '') : ''
      setPainel((p) => (p.fase === e.fase && p.feitas === feitas && p.perto === perto && p.aviso === e.aviso ? p : { fase: e.fase, feitas, perto, aviso: e.aviso }))
      if (e.fase === 'fim' && !terminou.current) {
        terminou.current = true
        aoTerminarRef.current(pontosDoImpostor(nivel, e.desfecho ?? 'perdeu', tarefasFeitasPor(e, 0), Math.round(e.tempo)), resumoDoImpostor(e))
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }
    quadro = requestAnimationFrame(ciclo)
    return () => cancelAnimationFrame(quadro)
  }, [e, nivel, sorteio, meus])

  const segurar = (k: keyof Entrada, valor: boolean) => {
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

  const pergunta = tarefaAberta !== null ? PERGUNTAS[e.tarefas[tarefaAberta]!.pergunta] : null
  const reuniao = e.fase === 'reuniao' ? e.reuniao : null
  const vivos = e.jogadores.flatMap((j, i) => (j.vivo && i !== 0 ? [i] : []))

  return (
    <div className="cacabugs impostor">
      <p className="jogo-placar" aria-live="polite">
        Tarefas da nave: {painel.feitas}/{TOTAL_TAREFAS}
        {painel.perto ? ` · ${painel.perto}` : ''}
        {painel.aviso ? ` · ${painel.aviso}` : ''}
      </p>
      <canvas
        ref={canvas}
        className="cacabugs-tela"
        width={LARGURA}
        height={ALTURA}
        role="img"
        aria-label="Nave infectada vista de cima: você e quatro colegas, um deles é o impostor"
      />

      {e.fase === 'jogando' && (
        <div className="cacabugs-controles" role="group" aria-label="Controles">
          {botao('esquerda', '◀')}
          {botao('cima', '▲')}
          {botao('baixo', '▼')}
          {botao('direita', '▶')}
          <button type="button" className="botao botao-primario" onClick={agir}>
            Usar / Relatar
          </button>
        </div>
      )}

      {pergunta && e.fase === 'tarefa' && tarefaAberta !== null && (
        <section className="cartao impostor-painel" aria-label="Tarefa">
          <h3>{pergunta.texto}</h3>
          <pre className="impostor-codigo">{pergunta.codigo}</pre>
          <div className="jogos-acoes">
            {pergunta.opcoes.map((o, i) => (
              <button
                key={o}
                type="button"
                className="botao"
                onClick={() => {
                  fecharTarefa(e, tarefaAberta, i)
                  setTarefaAberta(null)
                  redesenhar((n) => n + 1)
                }}
              >
                {o}
              </button>
            ))}
            <button
              type="button"
              className="botao"
              onClick={() => {
                fecharTarefa(e, tarefaAberta, null)
                setTarefaAberta(null)
                redesenhar((n) => n + 1)
              }}
            >
              Sair
            </button>
          </div>
        </section>
      )}

      {reuniao && (
        <section className="cartao impostor-painel" aria-label="Reunião de emergência">
          <h3>Reunião! {nomeDe(e, reuniao.corpoDe)} foi achado fora de combate.</h3>
          <ul className="impostor-falas">
            {reuniao.falas.map((f) => (
              <li key={f.quem}>
                <strong>{nomeDe(e, f.quem)}:</strong> {f.texto}
              </li>
            ))}
          </ul>
          {!reuniao.votos && (
            <>
              <p>Em quem você vota?</p>
              <div className="jogos-acoes">
                {vivos.map((i) => (
                  <button
                    key={i}
                    type="button"
                    className="botao"
                    onClick={() => {
                      votar(e, i, sorteio)
                      redesenhar((n) => n + 1)
                    }}
                  >
                    {nomeDe(e, i)}
                  </button>
                ))}
                <button
                  type="button"
                  className="botao"
                  onClick={() => {
                    votar(e, null, sorteio)
                    redesenhar((n) => n + 1)
                  }}
                >
                  Pular voto
                </button>
              </div>
            </>
          )}
          {reuniao.votos && (
            <>
              <p>
                {reuniao.expulso === null
                  ? 'Ninguém foi expulso (empate ou votos pulados).'
                  : reuniao.expulso === 0
                    ? 'Você foi expulso da nave.'
                    : `${nomeDe(e, reuniao.expulso)} foi expulso da nave.`}
              </p>
              {e.fase === 'reuniao' && (
                <button
                  type="button"
                  className="botao botao-primario"
                  onClick={() => {
                    retomar(e)
                    redesenhar((n) => n + 1)
                  }}
                >
                  Voltar ao trabalho
                </button>
              )}
            </>
          )}
        </section>
      )}

      <p className="jogos-nota">
        Setas ou WASD andam; E (ou o botão) usa a tarefa ou relata um corpo a até {ALCANCE_CORPO} passos. Faça as {TOTAL_TAREFAS} tarefas de código, ou descubra e vote no impostor. Só se enxerga perto de você: a nave está sem energia.
      </p>
    </div>
  )
}
