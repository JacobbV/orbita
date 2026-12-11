import { useEffect, useRef, useState } from 'react'
import {
  COLUNAS_DA_MEMORIA,
  criarBaralho,
  PARES_DA_MEMORIA,
  pontosDaMemoria,
  type NivelDoJogo,
  type Sorteio,
} from '../../lib/jogos'
import type { SalvoDaMemoria } from '../../lib/estadosSalvos'
import { Figura } from './Figura'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  sorteio?: Sorteio
  /** Tempo que o par errado fica virado, em ms. */
  esperaDoErro?: number
  /** Partida salva para continuar. */
  salvo?: SalvoDaMemoria | null
  /** Avisa a cada jogada, para salvar a partida. */
  aoMudar?: (s: SalvoDaMemoria) => void
}

/** Memória galáctica: vire as cartas e ache os pares. */
export function Memoria({ nivel, aoTerminar, sorteio = Math.random, esperaDoErro = 700, salvo, aoMudar }: Props) {
  const [baralho] = useState(() => salvo?.baralho ?? criarBaralho(nivel, sorteio))
  const [abertas, setAbertas] = useState<number[]>([])
  const [achadas, setAchadas] = useState<number[]>(() => salvo?.achadas ?? [])
  const [erros, setErros] = useState(() => salvo?.erros ?? 0)
  // Ao continuar, o tempo já gasto entra na conta; o tempo fora do jogo não conta.
  const [inicio] = useState(() => Date.now() - (salvo?.segundos ?? 0) * 1000)
  const aoMudarRef = useRef(aoMudar)
  const terminou = useRef(false)
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pares = PARES_DA_MEMORIA[nivel]

  useEffect(() => () => clearTimeout(espera.current), [])

  useEffect(() => {
    aoMudarRef.current = aoMudar
  }, [aoMudar])

  useEffect(() => {
    if (achadas.length === 0 && erros === 0) return
    aoMudarRef.current?.({ baralho, achadas, erros, segundos: Math.round((Date.now() - inicio) / 1000) })
  }, [baralho, achadas, erros, inicio])

  useEffect(() => {
    if (terminou.current || achadas.length !== pares * 2) return
    terminou.current = true
    const segundos = Math.round((Date.now() - inicio) / 1000)
    aoTerminar(pontosDaMemoria(nivel, erros, segundos), `${erros} ${erros === 1 ? 'erro' : 'erros'} em ${segundos} s`)
  }, [achadas, pares, nivel, erros, aoTerminar, inicio])

  function virar(i: number) {
    if (abertas.length >= 2 || abertas.includes(i) || achadas.includes(i)) return
    if (abertas.length === 0) {
      setAbertas([i])
      return
    }
    const a = abertas[0] as number
    if (baralho[a] === baralho[i]) {
      setAchadas((x) => [...x, a, i])
      setAbertas([])
      return
    }
    setAbertas([a, i])
    setErros((e) => e + 1)
    espera.current = setTimeout(() => setAbertas([]), esperaDoErro)
  }

  return (
    <div className="memoria">
      <p className="jogo-placar" aria-live="polite">
        Pares: {achadas.length / 2} de {pares} · Erros: {erros}
      </p>
      <div className={`memoria-grade memoria-${nivel}`} style={{ gridTemplateColumns: `repeat(${COLUNAS_DA_MEMORIA[nivel]}, 1fr)` }}>
        {baralho.map((figura, i) => {
          const aberta = abertas.includes(i) || achadas.includes(i)
          return (
            <button
              key={i}
              type="button"
              className={`memoria-carta${aberta ? ' memoria-aberta' : ''}${achadas.includes(i) ? ' memoria-achada' : ''}`}
              aria-label={aberta ? `Carta ${i + 1}: figura ${figura + 1}` : `Carta ${i + 1}, virada para baixo`}
              onClick={() => virar(i)}
            >
              {aberta ? <Figura id={figura} tamanho={56} /> : <span className="memoria-verso pixel" aria-hidden="true">?</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
