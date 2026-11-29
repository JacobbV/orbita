import { useMemo } from 'react'
import { LADO_PECA, pecaRetangulos } from '../../arte/xadrez'
import { nomeDaCasa, type Cor, type Estado, type Lance, type Tipo } from '../../lib/xadrez'

const NOME_DA_PECA: Record<Tipo, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'rainha', k: 'rei' }
const NOME_DA_EQUIPE: Record<Cor, string> = { b: 'Sol', p: 'Gelo' }

export function Peca({ tipo, cor, tamanho }: { tipo: Tipo; cor: Cor; tamanho: number }) {
  const retangulos = useMemo(() => pecaRetangulos(tipo, cor), [tipo, cor])
  return (
    <svg viewBox={`0 0 ${LADO_PECA} ${LADO_PECA}`} width={tamanho} height={tamanho} shapeRendering="crispEdges" aria-hidden="true">
      {retangulos.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.cor} />
      ))}
    </svg>
  )
}

interface Props {
  estado: Estado
  selecionada: number | null
  legais: Lance[]
  ultimo: Lance | null
  aoClicar: (casa: number) => void
  /** Vê o tabuleiro do lado das pretas (equipe Gelo embaixo). */
  virado?: boolean
}

export function Tabuleiro({ estado, selecionada, legais, ultimo, aoClicar, virado = false }: Props) {
  const ordem = useMemo(() => Array.from({ length: 64 }, (_, k) => (virado ? 63 - k : k)), [virado])
  return (
    <div className="xadrez-tabuleiro" role="grid" aria-label="Tabuleiro de xadrez">
      {ordem.map((i) => {
        const p = estado.tabuleiro[i] ?? null
        const escura = ((i >> 3) + (i & 7)) % 2 === 1
        const alvo = legais.some((l) => l.para === i)
        const ehUltimo = ultimo !== null && (ultimo.de === i || ultimo.para === i)
        const rotulo = `${nomeDaCasa(i)}${p ? `, ${NOME_DA_PECA[p.tipo]} ${NOME_DA_EQUIPE[p.cor]}` : ', vazia'}${alvo ? ', lance possível' : ''}`
        return (
          <button
            key={i}
            type="button"
            role="gridcell"
            aria-label={rotulo}
            aria-pressed={selecionada === i}
            className={`xadrez-casa${escura ? ' xadrez-escura' : ''}${selecionada === i ? ' xadrez-selecionada' : ''}${alvo ? ' xadrez-alvo' : ''}${ehUltimo ? ' xadrez-ultimo' : ''}`}
            onClick={() => aoClicar(i)}
          >
            {p && <Peca tipo={p.tipo} cor={p.cor} tamanho={40} />}
          </button>
        )
      })}
    </div>
  )
}
