import { useMemo, useState } from 'react'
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

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  sorteio?: Sorteio
}

/** Forca do código: 5 palavras de programação por partida. */
export function Forca({ nivel, aoTerminar, sorteio = Math.random }: Props) {
  const palavras = useMemo(() => sortearPalavras(nivel, sorteio), [nivel, sorteio])
  const [indice, setIndice] = useState(0)
  const [tentativas, setTentativas] = useState<string[]>([])
  const [pontos, setPontos] = useState(0)
  const [acertos, setAcertos] = useState(0)
  const [contada, setContada] = useState(false)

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
      <p className="jogo-placar" aria-live="polite">
        Palavra {indice + 1} de {PALAVRAS_POR_PARTIDA} · Pontos: {pontos}
      </p>
      <div className="forca-vidas" role="img" aria-label={`${ERROS_DA_FORCA - estado.erros} vidas restantes de ${ERROS_DA_FORCA}`}>
        {Array.from({ length: ERROS_DA_FORCA }, (_, i) => (
          <span key={i} className={`forca-vida${i < estado.erros ? ' forca-vida-perdida' : ''}`} aria-hidden="true" />
        ))}
      </div>
      <p className="forca-dica">
        <span className="forca-assunto">{assunto}</span> Dica: {dica}
      </p>
      <p className="forca-palavra pixel" aria-label={estado.mascara.map((m) => m ?? 'letra escondida').join(' ')}>
        {estado.mascara.map((m, i) => (
          <span key={i} className="forca-letra" aria-hidden="true">
            {m ?? '_'}
          </span>
        ))}
      </p>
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
