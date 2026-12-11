import { useEffect, useRef, useState } from 'react'
import { CenaDaForca } from './CenaDaForca'
import {
  ERROS_DA_FORCA,
  dicaDaPalavra,
  estadoDaForca,
  normalizar,
  PALAVRAS_POR_PARTIDA,
  pontosDaForca,
  sortearPalavras,
  type NivelDoJogo,
  type Sorteio,
} from '../../lib/jogos'
import type { SalvoDaForca } from '../../lib/estadosSalvos'

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  sorteio?: Sorteio
  /** Partida salva para continuar. */
  salvo?: SalvoDaForca | null
  /** Avisa a cada letra, para salvar a partida. */
  aoMudar?: (s: SalvoDaForca) => void
}

/** Forca do código: 5 palavras de programação por partida. */
export function Forca({ nivel, aoTerminar, sorteio = Math.random, salvo, aoMudar }: Props) {
  const [palavras] = useState(() => salvo?.palavras ?? sortearPalavras(nivel, sorteio))
  const [indice, setIndice] = useState(() => salvo?.indice ?? 0)
  const [tentativas, setTentativas] = useState<string[]>(() => salvo?.tentativas ?? [])
  const [pontos, setPontos] = useState(() => salvo?.pontos ?? 0)
  const [acertos, setAcertos] = useState(() => salvo?.acertos ?? 0)
  const [contada, setContada] = useState(() => salvo?.contada ?? false)
  const aoMudarRef = useRef(aoMudar)

  useEffect(() => {
    aoMudarRef.current = aoMudar
  }, [aoMudar])

  useEffect(() => {
    if (indice === 0 && tentativas.length === 0) return
    aoMudarRef.current?.({ palavras, indice, tentativas, pontos, acertos, contada })
  }, [palavras, indice, tentativas, pontos, acertos, contada])

  const palavra = palavras[indice] as string
  const estado = estadoDaForca(palavra, tentativas)
  const fim = estado.ganhou || estado.perdeu
  const { assunto, dica } = dicaDaPalavra(palavra)

  function tentar(letra: string) {
    if (fim || tentativas.includes(letra)) return
    const novas = [...tentativas, letra]
    setTentativas(novas)
    const e = estadoDaForca(palavra, novas)
    if (e.ganhou && !contada) {
      setContada(true)
      setPontos((p) => p + pontosDaForca(normalizar(palavra).length, e.erros))
      setAcertos((a) => a + 1)
    }
  }

  function seguir() {
    if (indice + 1 >= PALAVRAS_POR_PARTIDA) {
      aoTerminar(pontos, `${acertos} de ${PALAVRAS_POR_PARTIDA} palavras`)
      return
    }
    setIndice(indice + 1)
    setTentativas([])
    setContada(false)
  }

  return (
    <div className="forca">
      <p className="jogo-placar sr-only" aria-live="polite">
        Palavra {indice + 1} de {PALAVRAS_POR_PARTIDA} · Pontos: {pontos}
      </p>
      <CenaDaForca erros={estado.erros} mascara={estado.mascara} palavraNumero={indice + 1} pontos={pontos} ganhou={estado.ganhou} />
      <p className="sr-only" role="img" aria-label={`${ERROS_DA_FORCA - estado.erros} vidas restantes de ${ERROS_DA_FORCA}`} />
      <p className="forca-dica">
        <span className="forca-assunto">{assunto}</span> Dica: {dica}
      </p>
      <p className="sr-only">{estado.mascara.map((m) => m ?? 'letra escondida').join(' ')}</p>
      {fim ? (
        <div className="forca-fim" role="status">
          <p>{estado.ganhou ? 'Acertou!' : <>Era <strong>{palavra}</strong>.</>}</p>
          <button type="button" className="botao botao-primario" onClick={seguir}>
            {indice + 1 >= PALAVRAS_POR_PARTIDA ? 'Ver resultado' : 'Próxima palavra'}
          </button>
        </div>
      ) : (
        <div className="forca-teclado" role="group" aria-label="Letras">
          {LETRAS.map((l) => (
            <button key={l} type="button" className="forca-tecla" disabled={estado.tentativas.includes(l)} onClick={() => tentar(l)}>
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
