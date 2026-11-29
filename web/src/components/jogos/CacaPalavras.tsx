import { useEffect, useMemo, useRef, useState } from 'react'
import {
  celulasDaPalavra,
  dicaDaPalavra,
  gerarCacaPalavras,
  normalizar,
  palavraMarcada,
  pontosDoCaca,
  type NivelDoJogo,
  type Posicao,
  type Sorteio,
} from '../../lib/jogos'

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  sorteio?: Sorteio
}

/** Caça-palavras: toque na primeira e na última letra da palavra. */
export function CacaPalavras({ nivel, aoTerminar, sorteio = Math.random }: Props) {
  const jogo = useMemo(() => gerarCacaPalavras(nivel, sorteio), [nivel, sorteio])
  const [primeira, setPrimeira] = useState<Posicao | null>(null)
  const [achadas, setAchadas] = useState<string[]>([])
  const [dica, setDica] = useState('')
  const [inicio] = useState(() => Date.now())
  const terminou = useRef(false)

  const celulasAchadas = useMemo(() => {
    const s = new Set<string>()
    for (const p of jogo.palavras) if (achadas.includes(p.palavra)) for (const c of celulasDaPalavra(p)) s.add(`${c.linha},${c.coluna}`)
    return s
  }, [jogo, achadas])

  useEffect(() => {
    if (terminou.current || achadas.length !== jogo.palavras.length) return
    terminou.current = true
    const segundos = Math.round((Date.now() - inicio) / 1000)
    aoTerminar(pontosDoCaca(nivel, achadas.length, segundos), `${achadas.length} palavras em ${segundos} s`)
  }, [achadas, jogo, nivel, aoTerminar, inicio])

  function tocar(linha: number, coluna: number) {
    if (!primeira) {
      setPrimeira({ linha, coluna })
      setDica('Agora toque na última letra.')
      return
    }
    if (primeira.linha === linha && primeira.coluna === coluna) {
      setPrimeira(null)
      setDica('')
      return
    }
    const p = palavraMarcada(jogo, primeira, { linha, coluna })
    if (p && !achadas.includes(p.palavra)) {
      setAchadas((a) => [...a, p.palavra])
      setDica(`Achou ${p.palavra}!`)
    } else {
      setDica('Essa não é uma das palavras. Tente de novo.')
    }
    setPrimeira(null)
  }

  return (
    <div className="caca">
      <p className="jogo-placar" aria-live="polite">
        Achadas: {achadas.length} de {jogo.palavras.length}
      </p>
      <p className="caca-dica" role="status">
        {dica || 'Toque na primeira letra de uma palavra.'}
      </p>
      <div className="caca-grade" style={{ gridTemplateColumns: `repeat(${jogo.tamanho}, 1fr)` }}>
        {jogo.grade.map((linha, l) =>
          linha.map((letra, c) => {
            const achada = celulasAchadas.has(`${l},${c}`)
            const marcada = primeira?.linha === l && primeira.coluna === c
            return (
              <button
                key={`${l}-${c}`}
                type="button"
                className={`caca-celula${achada ? ' caca-achada' : ''}${marcada ? ' caca-marcada' : ''}`}
                aria-label={`Linha ${l + 1}, coluna ${c + 1}, letra ${letra}`}
                aria-pressed={marcada}
                onClick={() => tocar(l, c)}
              >
                {letra}
              </button>
            )
          }),
        )}
      </div>
      <ul className="caca-lista" aria-label="Palavras para achar">
        {jogo.palavras.map((p) => (
          <li key={p.palavra} className={achadas.includes(p.palavra) ? 'caca-lista-achada' : ''}>
            <span className="caca-lista-palavra">
              {achadas.includes(p.palavra) ? p.palavra : normalizar(p.palavra).replace(/./g, (ch, i) => (i === 0 ? ch : '•'))}
            </span>
            <span className="caca-lista-dica">
              <span className="forca-assunto">{dicaDaPalavra(p.palavra).assunto}</span> {dicaDaPalavra(p.palavra).dica}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
