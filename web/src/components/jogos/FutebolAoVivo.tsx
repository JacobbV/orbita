import { useCallback, useEffect, useRef, useState } from 'react'
import type { Escolhas } from '../../arte/avatar'
import { coresDoMini, type CoresMini } from '../../arte/escola-boneco'
import type { CanalDaPartida } from '../../lib/ao-vivo'
import { avatarPadrao } from '../../lib/avatar'
import { novoEstado, passo, SEM_ENTRADA, type Entrada, type Estado } from '../../lib/futebol'
import {
  aplicarInstantaneo,
  bitsParaEntrada,
  criarInstantaneo,
  entradaParaBits,
  lerEntrada,
  lerInstantaneo,
  type InstantaneoDoJogo,
} from '../../lib/futebol-ao-vivo'
import { ALTURA, LARGURA, pintarCampo } from './campoDeFutebol'
import { Conectando, Saguao } from './Saguao'
import { useSaguao, type PartidaAoVivo } from './useSaguao'

interface Props {
  meuId: string
  apelido: string
  escolhas?: Escolhas
  aoSair: () => void
}

interface Ouvinte {
  aoEstado: (bruto: unknown) => void
  aoEntrada: (bruto: unknown) => void
  aoSair: () => void
}

/** Segundos sem notícia do colega até a partida ser dada como perdida. */
const SILENCIO_MAX = 8
/** Fotos do campo por segundo que o dono manda (o colega suaviza entre elas). */
const FOTOS_POR_SEGUNDO = 12
/** Sem mudar de tecla, o colega manda as teclas de novo só para dizer que está ali. */
const SINAL_DAS_TECLAS_S = 0.5

/**
 * Futebol ao vivo 3×3 contra um colega. Quem cria o desafio joga de Sol e roda
 * o jogo; o colega joga de Gelo e vê o campo ao contrário. Os outros quatro
 * jogadores são do computador. Não vale pontos.
 */
export function FutebolAoVivo({ meuId, apelido, escolhas, aoSair }: Props) {
  const ouvinte = useRef<Ouvinte | null>(null)
  const registrar = useCallback((o: Ouvinte | null) => {
    ouvinte.current = o
  }, [])
  const [minhasCores] = useState(() => coresDoMini(escolhas ?? avatarPadrao('aluno')))
  const saguao = useSaguao('futebol', meuId, apelido, minhasCores, {
    aoLance: () => {},
    aoEstado: (b) => ouvinte.current?.aoEstado(b),
    aoEntrada: (b) => ouvinte.current?.aoEntrada(b),
    aoSair: () => ouvinte.current?.aoSair(),
  })

  if (!saguao.partida) {
    return (
      <Saguao
        nota="Futebol 3 contra 3 com um colega de verdade: cada um comanda o jogador mais perto da bola, e o computador joga com os outros. Quem cria o desafio joga de Sol. Partida ao vivo não vale pontos."
        lista={saguao.lista}
        esperando={saguao.esperando}
        aviso={saguao.aviso}
        aoCriar={saguao.criar}
        aoCancelar={saguao.cancelar}
        aoAceitar={saguao.aceitar}
        aoSair={aoSair}
      />
    )
  }
  if (!saguao.conectado) return <Conectando apelido={saguao.partida.adversario.apelido} aoCancelar={() => saguao.encerrar(true)} />
  return (
    <PartidaDeFutebol
      key={saguao.partida.id}
      partida={saguao.partida}
      apelido={apelido}
      minhasCores={minhasCores}
      canal={saguao.enviar}
      registrar={registrar}
      aoVoltar={saguao.encerrar}
    />
  )
}

function PartidaDeFutebol({
  partida,
  apelido,
  minhasCores,
  canal,
  registrar,
  aoVoltar,
}: {
  partida: PartidaAoVivo
  apelido: string
  minhasCores: CoresMini
  canal: () => CanalDaPartida | null
  registrar: (o: Ouvinte | null) => void
  aoVoltar: (avisar: boolean) => void
}) {
  const dono = partida.dono
  const canvas = useRef<HTMLCanvasElement>(null)
  const [e] = useState<Estado>(novoEstado)
  const entrada = useRef<Entrada>({ ...SEM_ENTRADA })
  const entradaDoColega = useRef<Entrada>({ ...SEM_ENTRADA })
  const ultimoSinal = useRef(0)
  const alvo = useRef<InstantaneoDoJogo | null>(null)
  const [saiu, setSaiu] = useState(false)
  const [placar, setPlacar] = useState({ sol: 0, gelo: 0, restante: 90, aviso: '', fim: false })
  const [padrao] = useState(() => coresDoMini(avatarPadrao('aluno')))
  const nomeSol = dono ? apelido : partida.adversario.apelido
  const nomeGelo = dono ? partida.adversario.apelido : apelido

  useEffect(() => {
    ultimoSinal.current = performance.now()
    registrar({
      aoEstado: (bruto) => {
        const i = lerInstantaneo(bruto, partida.id, partida.adversario.id)
        if (!i || dono) return
        alvo.current = i
        ultimoSinal.current = performance.now()
      },
      aoEntrada: (bruto) => {
        const b = lerEntrada(bruto, partida.id, partida.adversario.id)
        if (b === null || !dono) return
        entradaDoColega.current = bitsParaEntrada(b)
        ultimoSinal.current = performance.now()
      },
      aoSair: () => setSaiu(true),
    })
    return () => registrar(null)
  }, [partida, dono, registrar])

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
    let desdeEnvio = 0
    let ultimosBits = -1
    const timers: ReturnType<typeof setTimeout>[] = []
    const ctx = canvas.current?.getContext('2d') ?? null
    if (ctx) ctx.imageSmoothingEnabled = false
    const solCores = dono ? minhasCores : (partida.adversario.cores ?? padrao)
    const geloCores = dono ? (partida.adversario.cores ?? padrao) : minhasCores

    const ciclo = (agora: number) => {
      const dt = Math.min(0.1, (agora - ultimo) / 1000)
      ultimo = agora
      desdeEnvio += dt
      if (dono) {
        acumulado += dt
        while (acumulado >= 1 / 60) {
          passo(e, entrada.current, 1 / 60, 'medio', Math.random, entradaDoColega.current)
          acumulado -= 1 / 60
        }
        if (desdeEnvio >= 1 / FOTOS_POR_SEGUNDO) {
          desdeEnvio = 0
          canal()?.estado(criarInstantaneo(e))
        }
      } else {
        if (alvo.current) aplicarInstantaneo(e, alvo.current, 0.4)
        // Vendo o campo ao contrário, esquerda e direita trocam.
        const bits = entradaParaBits({ ...entrada.current, esquerda: entrada.current.direita, direita: entrada.current.esquerda })
        if (bits !== ultimosBits || desdeEnvio >= SINAL_DAS_TECLAS_S) {
          canal()?.entrada(bits)
          ultimosBits = bits
          desdeEnvio = 0
        }
      }
      if (ctx) pintarCampo(ctx, e, { meus: solCores, doGelo: geloCores, minhaEquipe: dono ? 'sol' : 'gelo', espelhar: !dono })
      const s = Math.ceil(e.restante)
      setPlacar((p) => (p.sol === e.sol && p.gelo === e.gelo && p.restante === s && p.aviso === e.aviso && p.fim === e.fim ? p : { sol: e.sol, gelo: e.gelo, restante: s, aviso: e.aviso, fim: e.fim }))
      if (e.fim && dono) {
        // O dono manda o apito final algumas vezes para o colega não perder.
        for (const espera of [0, 300, 900]) timers.push(setTimeout(() => canal()?.estado(criarInstantaneo(e)), espera))
        return
      }
      if ((performance.now() - ultimoSinal.current) / 1000 > SILENCIO_MAX && !e.fim) {
        setSaiu(true)
        return
      }
      quadro = requestAnimationFrame(ciclo)
    }
    quadro = requestAnimationFrame(ciclo)
    return () => {
      cancelAnimationFrame(quadro)
      timers.forEach(clearTimeout)
    }
  }, [e, dono, partida, canal, minhasCores, padrao])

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

  const acabou = placar.fim || saiu
  const euGanhei = dono ? placar.sol > placar.gelo : placar.gelo > placar.sol
  const resultado = saiu && !placar.fim ? `${partida.adversario.apelido} saiu da partida.` : placar.sol === placar.gelo ? 'Empate!' : euGanhei ? 'Você venceu!' : `${partida.adversario.apelido} venceu.`

  return (
    <div className="cacabugs">
      <p className="jogo-placar" aria-live="polite">
        {nomeSol} (Sol) {placar.sol} × {placar.gelo} {nomeGelo} (Gelo) · Tempo: {placar.restante} s{placar.aviso && !acabou ? ` · ${placar.aviso}` : ''}
      </p>
      <canvas
        ref={canvas}
        className="cacabugs-tela"
        width={LARGURA}
        height={ALTURA}
        role="img"
        aria-label={`Campo de futebol espacial ao vivo: você joga de ${dono ? 'Sol' : 'Gelo'} contra ${partida.adversario.apelido}`}
      />
      {acabou && (
        <p className="jogo-placar" aria-live="polite">
          Fim de jogo. {resultado}
        </p>
      )}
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
      <div className="jogos-acoes">
        <button type="button" className="botao" onClick={() => aoVoltar(!acabou)}>
          {acabou ? 'Voltar ao saguão' : 'Desistir e sair'}
        </button>
      </div>
      <p className="jogos-nota">
        Setas ou WASD andam e Espaço chuta. Você comanda o jogador {dono ? 'do Sol' : 'do Gelo'} mais perto da bola e ataca para a direita da tela. O jogo roda no aparelho de quem criou o desafio, então um pouco de atraso no outro aparelho é normal.
      </p>
    </div>
  )
}
