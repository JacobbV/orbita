import { useEffect, useMemo, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { coresDoMini, type CoresMini } from '../../arte/escola-boneco'
import { avatarPadrao } from '../../lib/avatar'
import {
  abrirTarefa, ALCANCE_CORPO, corpoPerto, fecharTarefa, nomeDe, novoEstado, passo, PERGUNTAS, pontosDoImpostor,
  relatarCorpo, resumoDoImpostor, retomar, SEM_ENTRADA, tarefaPerto, tarefasFeitasPor, TOTAL_TAREFAS, votar, type Entrada, type Estado,
} from '../../lib/impostor'
import type { NivelDoJogo, Sorteio } from '../../lib/jogos'
import { desenharCenaDoImpostor, TELA_A, TELA_L, usarTema, type Tema } from '../../lib/pixelArt/cenas/impostor'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  escolhas?: Escolhas
  sorteio?: Sorteio
  /** Cenário: a nave (padrão) ou a escola do IF (quando vem da escotilha do pátio). */
  cenario?: Tema
}

const COLEGAS: CoresMini[] = [
  { pele: '#d99a6c', cabelo: '#2a1a12', camisa: '#d23c3c', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: false, detalhe: null },
  { pele: '#e8b48a', cabelo: '#b5481c', camisa: '#3c78e6', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
  { pele: '#a8714a', cabelo: '#111111', camisa: '#46b45a', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: true, detalhe: null },
  { pele: '#f0c8a0', cabelo: '#6a4a2a', camisa: '#e6c83c', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
]

/** Impostor na nave: tripulante contra um impostor controlado pelo computador. */
export function Impostor({ nivel, aoTerminar, escolhas, sorteio = Math.random, cenario = 'nave' }: Props) {
  usarTema(cenario)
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

    const ciclo = (agora: number) => {
      acumulado += Math.min(0.1, (agora - ultimo) / 1000)
      ultimo = agora
      while (acumulado >= 1 / 60) {
        passo(e, entrada.current, 1 / 60, nivel, sorteio)
        acumulado -= 1 / 60
      }
      if (ctx) desenharCenaDoImpostor(ctx, e, meus, COLEGAS)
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
        width={TELA_L}
        height={TELA_A}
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
        Setas ou WASD andam; E (ou o botão) usa a tarefa ou relata um corpo a até {ALCANCE_CORPO} passos. Faça as {TOTAL_TAREFAS} tarefas de código, ou descubra e vote no impostor. Só se enxerga perto de você: a nave está sem energia. O mapa no canto mostra onde faltam tarefas.
      </p>
    </div>
  )
}
