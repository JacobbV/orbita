import { useEffect, useMemo, useRef, useState } from 'react'
import { Peca, Tabuleiro } from './Tabuleiro'
import { NOME_DO_NIVEL, type NivelDoJogo, type Sorteio } from '../../lib/jogos'
import {
  aplicar,
  emXeque,
  estadoInicial,
  lancesLegais,
  melhorLance,
  pontosDoXadrez,
  situacao,
  type Cor,
  type Estado,
  type Lance,
  type Tipo,
} from '../../lib/xadrez'
import type { SalvoDoXadrez } from '../../lib/estadosSalvos'

const NOME_DA_EQUIPE: Record<Cor, string> = { b: 'Sol', p: 'Gelo' }

interface Props {
  nivel: NivelDoJogo
  aoTerminar: (pontos: number, resumo: string) => void
  apelido?: string
  sorteio?: Sorteio
  /** Partida salva para continuar. */
  salvo?: SalvoDoXadrez | null
  /** Avisa a cada lance, para salvar a partida. */
  aoMudar?: (s: SalvoDoXadrez) => void
}

/** Xadrez espacial contra o computador. Você joga com a equipe Sol (brancas). */
export function Xadrez({ nivel, aoTerminar, apelido = 'Você', sorteio = Math.random, salvo, aoMudar }: Props) {
  const [estado, setEstado] = useState<Estado>(() => salvo?.estado ?? estadoInicial())
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [ultimo, setUltimo] = useState<Lance | null>(() => salvo?.ultimo ?? null)
  const aoMudarRef = useRef(aoMudar)

  useEffect(() => {
    aoMudarRef.current = aoMudar
  }, [aoMudar])

  // Salva a cada lance (o lance do computador também).
  useEffect(() => {
    if (!ultimo) return
    aoMudarRef.current?.({ estado, ultimo })
  }, [estado, ultimo])
  const [pensando, setPensando] = useState(false)
  const terminou = useRef(false)
  const aoTerminarRef = useRef(aoTerminar)

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  const fim = useMemo(() => situacao(estado), [estado])
  const xeque = useMemo(() => fim === 'jogando' && emXeque(estado), [estado, fim])
  const legais = useMemo(() => (selecionada !== null && estado.vez === 'b' ? lancesLegais(estado, selecionada) : []), [estado, selecionada])

  // Resultado da partida
  useEffect(() => {
    if (fim === 'jogando' || terminou.current) return
    terminou.current = true
    const ganhou = fim === 'xeque-mate' && estado.vez === 'p'
    const resultado = ganhou ? 'ganhou' : fim === 'xeque-mate' ? 'perdeu' : 'empate'
    const feitos = estado.lances
    const texto = ganhou ? 'Xeque-mate! Você venceu' : resultado === 'perdeu' ? 'Xeque-mate do computador' : fim === 'afogamento' ? 'Empate por afogamento' : 'Empate'
    const t = setTimeout(() => aoTerminarRef.current(pontosDoXadrez(nivel, resultado, feitos), `${texto} em ${feitos} lances`), 900)
    return () => clearTimeout(t)
  }, [fim, estado.vez, estado.lances, nivel])

  // Vez do computador (as pretas)
  useEffect(() => {
    if (fim !== 'jogando' || estado.vez !== 'p') return
    // A busca roda depois de pintar a tela, para ela não travar.
    const t = setTimeout(() => {
      const l = melhorLance(estado, nivel, sorteio)
      if (l) {
        setEstado(aplicar(estado, l))
        setUltimo(l)
      }
      setPensando(false)
    }, 450)
    return () => clearTimeout(t)
  }, [estado, fim, nivel, sorteio])

  function clicar(i: number) {
    if (fim !== 'jogando' || estado.vez !== 'b' || pensando) return
    const peca = estado.tabuleiro[i]
    const lance = legais.find((l) => l.para === i && (!l.promocao || l.promocao === 'q'))
    if (lance) {
      setEstado(aplicar(estado, lance))
      setUltimo(lance)
      setSelecionada(null)
      setPensando(true)
      return
    }
    setSelecionada(peca && peca.cor === 'b' ? i : null)
  }

  const capturadas = useMemo(() => {
    const dentro = { b: [] as Tipo[], p: [] as Tipo[] }
    const cont: Record<string, number> = {}
    for (const p of estado.tabuleiro) if (p) cont[p.cor + p.tipo] = (cont[p.cor + p.tipo] ?? 0) + 1
    const total: Record<Tipo, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }
    for (const cor of ['b', 'p'] as Cor[]) for (const t of ['q', 'r', 'b', 'n', 'p'] as Tipo[]) for (let k = (cont[cor + t] ?? 0); k < total[t]; k++) dentro[cor].push(t)
    return dentro
  }, [estado])

  const mensagem =
    fim !== 'jogando'
      ? fim === 'xeque-mate'
        ? estado.vez === 'p'
          ? 'Xeque-mate! Você venceu.'
          : 'Xeque-mate. O computador venceu.'
        : 'Empate.'
      : estado.vez === 'b'
        ? xeque
          ? 'Xeque! Salve seu rei.'
          : 'Sua vez: toque numa peça e depois na casa.'
        : 'O computador está pensando…'

  return (
    <div className="xadrez">
      <div className="xadrez-jogadores">
        <div className={`xadrez-cartao${estado.vez === 'b' && fim === 'jogando' ? ' xadrez-vez' : ''}`}>
          <Peca tipo="k" cor="b" tamanho={28} />
          <span>
            <strong>{apelido}</strong>
            <small>Equipe {NOME_DA_EQUIPE.b}</small>
          </span>
          <span className="xadrez-capturadas" aria-label="Peças que você capturou">
            {capturadas.p.map((t, i) => (
              <Peca key={i} tipo={t} cor="p" tamanho={14} />
            ))}
          </span>
        </div>
        <div className={`xadrez-cartao${estado.vez === 'p' && fim === 'jogando' ? ' xadrez-vez' : ''}`}>
          <Peca tipo="k" cor="p" tamanho={28} />
          <span>
            <strong>Computador</strong>
            <small>
              Equipe {NOME_DA_EQUIPE.p} · {NOME_DO_NIVEL[nivel]}
            </small>
          </span>
          <span className="xadrez-capturadas" aria-label="Peças que o computador capturou">
            {capturadas.b.map((t, i) => (
              <Peca key={i} tipo={t} cor="b" tamanho={14} />
            ))}
          </span>
        </div>
      </div>

      <p className="jogo-placar" aria-live="polite">
        {mensagem}
      </p>

      <Tabuleiro estado={estado} selecionada={selecionada} legais={legais} ultimo={ultimo} aoClicar={clicar} />
      <p className="jogos-nota">Você é a equipe Sol (dourada) e começa. Peão é ovo de alienígena, cavalo é alienígena de um olho, bispo é foguete, torre é estação, rainha é planeta com anel e rei é sol. A promoção do peão vira rainha.</p>
    </div>
  )
}

