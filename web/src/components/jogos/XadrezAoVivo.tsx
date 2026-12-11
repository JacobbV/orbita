import { useCallback, useEffect, useRef, useState } from 'react'
import { coresDoMini } from '../../arte/escola-boneco'
import type { Escolhas } from '../../arte/avatar'
import type { CanalDaPartida } from '../../lib/ao-vivo'
import { avatarPadrao } from '../../lib/avatar'
import { aplicar, emXeque, estadoInicial, lancesLegais, situacao, type Cor, type Estado, type Lance } from '../../lib/xadrez'
import { aplicarLanceDoColega, lerLance } from '../../lib/xadrez-ao-vivo'
import { Peca, Tabuleiro } from './Tabuleiro'
import { Conectando, Saguao } from './Saguao'
import { useSaguao, type PartidaAoVivo } from './useSaguao'

interface Props {
  meuId: string
  apelido: string
  escolhas?: Escolhas
  aoSair: () => void
}

const NOME_DA_EQUIPE: Record<Cor, string> = { b: 'Sol', p: 'Gelo' }

interface Ouvinte {
  aoLance: (bruto: unknown) => void
  aoSair: () => void
}

/** Xadrez ao vivo contra um colega: quem cria o desafio joga de Sol e começa. */
export function XadrezAoVivo({ meuId, apelido, escolhas, aoSair }: Props) {
  const ouvinte = useRef<Ouvinte | null>(null)
  const registrar = useCallback((o: Ouvinte | null) => {
    ouvinte.current = o
  }, [])
  const [minhasCores] = useState(() => coresDoMini(escolhas ?? avatarPadrao('aluno')))
  const saguao = useSaguao('xadrez', meuId, apelido, minhasCores, {
    aoLance: (b) => ouvinte.current?.aoLance(b),
    aoEstado: () => {},
    aoEntrada: () => {},
    aoSair: () => ouvinte.current?.aoSair(),
  })

  if (!saguao.partida) {
    return (
      <Saguao
        nota="Jogue contra um colega de verdade. Quem cria o desafio joga de Sol (dourado) e começa. Partida ao vivo não vale pontos e não é guardada."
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
  return <PartidaDeXadrez key={saguao.partida.id} partida={saguao.partida} apelido={apelido} canal={saguao.enviar} registrar={registrar} aoVoltar={saguao.encerrar} />
}

function PartidaDeXadrez({
  partida,
  apelido,
  canal,
  registrar,
  aoVoltar,
}: {
  partida: PartidaAoVivo
  apelido: string
  canal: () => CanalDaPartida | null
  registrar: (o: Ouvinte | null) => void
  aoVoltar: (avisar: boolean) => void
}) {
  const minhaCor: Cor = partida.dono ? 'b' : 'p'
  const outraCor: Cor = partida.dono ? 'p' : 'b'
  const estadoRef = useRef<Estado | null>(null)
  const lanceNumero = useRef(0)
  const [estado, setEstado] = useState<Estado>(estadoInicial)
  useEffect(() => {
    estadoRef.current = estado
  }, [estado])
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [ultimo, setUltimo] = useState<Lance | null>(null)
  const [saiu, setSaiu] = useState(false)

  useEffect(() => {
    registrar({
      aoLance: (bruto) => {
        const l = lerLance(bruto)
        if (!l || l.partida !== partida.id || l.quem !== partida.adversario.id) return
        const e = estadoRef.current
        if (!e || e.vez === minhaCor || l.n !== lanceNumero.current + 1) return
        const r = aplicarLanceDoColega(e, l)
        if (!r) return
          lanceNumero.current = l.n
        setEstado(r.estado)
        setUltimo(r.lance)
        setSelecionada(null)
      },
      aoSair: () => setSaiu(true),
    })
    return () => registrar(null)
  }, [partida, minhaCor, registrar])

  const fim = situacao(estado)
  const xeque = fim === 'jogando' && emXeque(estado)
  const minhaVez = fim === 'jogando' && !saiu && estado.vez === minhaCor
  const legais = minhaVez && selecionada !== null ? lancesLegais(estado, selecionada) : []

  function clicar(i: number) {
    if (!minhaVez) return
    const peca = estado.tabuleiro[i]
    const lance = legais.find((l) => l.para === i && (!l.promocao || l.promocao === 'q'))
    if (lance) {
      const proximo = aplicar(estado, lance)
      lanceNumero.current += 1
      canal()?.lance(lanceNumero.current, lance)
      setEstado(proximo)
      setUltimo(lance)
      setSelecionada(null)
      return
    }
    setSelecionada(peca && peca.cor === minhaCor ? i : null)
  }

  const mensagem = saiu
    ? `${partida.adversario.apelido} saiu da partida. Você venceu!`
    : fim === 'xeque-mate'
      ? estado.vez === outraCor
        ? 'Xeque-mate! Você venceu.'
        : `Xeque-mate. ${partida.adversario.apelido} venceu.`
      : fim !== 'jogando'
        ? 'Empate.'
        : minhaVez
          ? xeque
            ? 'Xeque! Salve seu rei.'
            : 'Sua vez: toque numa peça e depois na casa.'
          : `Esperando ${partida.adversario.apelido} jogar…`

  const cartao = (cor: Cor, nome: string) => (
    <div className={`xadrez-cartao${estado.vez === cor && fim === 'jogando' && !saiu ? ' xadrez-vez' : ''}`}>
      <Peca tipo="k" cor={cor} tamanho={28} />
      <span>
        <strong>{nome}</strong>
        <small>Equipe {NOME_DA_EQUIPE[cor]}</small>
      </span>
    </div>
  )

  return (
    <div className="xadrez">
      <div className="xadrez-jogadores">
        {cartao(outraCor, partida.adversario.apelido)}
        {cartao(minhaCor, `${apelido} (você)`)}
      </div>
      <p className="jogo-placar" aria-live="polite">
        {mensagem}
      </p>
      <Tabuleiro estado={estado} selecionada={selecionada} legais={legais} ultimo={ultimo} aoClicar={clicar} virado={minhaCor === 'p'} />
      <div className="jogos-acoes">
        <button type="button" className="botao" onClick={() => aoVoltar(fim === 'jogando' && !saiu)}>
          {fim !== 'jogando' || saiu ? 'Voltar ao saguão' : 'Desistir e sair'}
        </button>
      </div>
    </div>
  )
}
