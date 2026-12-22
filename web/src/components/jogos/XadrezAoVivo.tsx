import { useCallback, useEffect, useRef, useState } from 'react'
import { coresDoMini } from '../../arte/escola-boneco'
import type { Escolhas } from '../../arte/avatar'
import type { CanalDaPartida } from '../../lib/ao-vivo'
import { avatarPadrao } from '../../lib/avatar'
import { aplicar, emXeque, estadoInicial, lancesLegais, situacao, type Cor, type Estado, type Lance, type Tipo } from '../../lib/xadrez'
import { aplicarLanceDoColega, lerLance } from '../../lib/xadrez-ao-vivo'
import { Peca, Tabuleiro } from './Tabuleiro'
import { Conectando, Saguao } from './Saguao'
import { useSaguao, type Combinado, type PartidaAoVivo } from './useSaguao'

interface Props {
  meuId: string
  apelido: string
  escolhas?: Escolhas
  /** O professor joga como participante: o desafio dele chega aos alunos com o selo. */
  souProfessor?: boolean
  /** Desafio combinado por convite do professor na escola. */
  combinado?: Combinado
  aoSair: () => void
}

const NOME_DA_EQUIPE: Record<Cor, string> = { b: 'Sol', p: 'Gelo' }

interface Ouvinte {
  aoLance: (bruto: unknown) => void
  aoVisto: (n: number) => void
  aoSinal: (n: number) => void
  aoSair: () => void
}

/** De quanto em quanto tempo o lance ainda não confirmado é mandado de novo. */
const REENVIO_MS = 1000
/** De quanto em quanto tempo cada lado diz "estou aqui, estou no lance n". */
const SINAL_MS = 3000
/** Segundos sem notícia do colega até avisar que ele está sem conexão. */
const AVISO_SEM_CONEXAO_S = 8

const PROMOCOES: Array<{ tipo: Tipo; nome: string }> = [
  { tipo: 'q', nome: 'Rainha' },
  { tipo: 'r', nome: 'Torre' },
  { tipo: 'b', nome: 'Bispo' },
  { tipo: 'n', nome: 'Cavalo' },
]

/** Xadrez ao vivo contra um colega: quem cria o desafio joga de Sol e começa. */
export function XadrezAoVivo({ meuId, apelido, escolhas, souProfessor = false, combinado, aoSair }: Props) {
  const ouvinte = useRef<Ouvinte | null>(null)
  const registrar = useCallback((o: Ouvinte | null) => {
    ouvinte.current = o
  }, [])
  const [minhasCores] = useState(() => coresDoMini(escolhas ?? avatarPadrao('aluno')))
  const saguao = useSaguao('xadrez', meuId, apelido, minhasCores, {
    aoLance: (b) => ouvinte.current?.aoLance(b),
    aoVisto: (n) => ouvinte.current?.aoVisto(n),
    aoSinal: (n) => ouvinte.current?.aoSinal(n),
    aoEstado: () => {},
    aoEntrada: () => {},
    aoSair: () => ouvinte.current?.aoSair(),
  }, souProfessor, combinado)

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
  /** Meu último lance, enquanto o colega não confirma que recebeu. */
  const pendente = useRef<{ n: number; lance: Lance } | null>(null)
  const ouviuEm = useRef(0)
  const [estado, setEstado] = useState<Estado>(estadoInicial)
  useEffect(() => {
    estadoRef.current = estado
  }, [estado])
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [ultimo, setUltimo] = useState<Lance | null>(null)
  const [saiu, setSaiu] = useState(false)
  const [semConexao, setSemConexao] = useState(0)
  const [promocao, setPromocao] = useState<{ de: number; para: number } | null>(null)

  useEffect(() => {
    const ouvi = () => {
      ouviuEm.current = performance.now()
      setSemConexao(0)
    }
    const confirmou = (n: number) => {
      if (pendente.current && n >= pendente.current.n) pendente.current = null
    }
    registrar({
      aoLance: (bruto) => {
        const l = lerLance(bruto)
        if (!l || l.partida !== partida.id || l.quem !== partida.adversario.id) return
        ouvi()
        // Lance repetido (o colega não viu a minha confirmação): confirma de novo.
        if (l.n <= lanceNumero.current) {
          canal()?.visto(l.n)
          return
        }
        const e = estadoRef.current
        if (!e || e.vez === minhaCor || l.n !== lanceNumero.current + 1) return
        const r = aplicarLanceDoColega(e, l)
        if (!r) return
        lanceNumero.current = l.n
        // Se o colega jogou, ele recebeu o meu lance.
        pendente.current = null
        estadoRef.current = r.estado
        canal()?.visto(l.n)
        setEstado(r.estado)
        setUltimo(r.lance)
        setSelecionada(null)
      },
      aoVisto: (n) => {
        ouvi()
        confirmou(n)
      },
      aoSinal: (n) => {
        ouvi()
        confirmou(n)
      },
      aoSair: () => setSaiu(true),
    })
    return () => registrar(null)
  }, [partida, minhaCor, registrar, canal])

  // Reenvia o lance não confirmado, manda o sinal de vida e confere o silêncio do colega.
  useEffect(() => {
    ouviuEm.current = performance.now()
    let desdeSinal = SINAL_MS
    const relogio = setInterval(() => {
      const c = canal()
      const p = pendente.current
      if (p) c?.lance(p.n, p.lance)
      desdeSinal += REENVIO_MS
      if (desdeSinal >= SINAL_MS) {
        desdeSinal = 0
        c?.sinal(lanceNumero.current)
      }
      const s = (performance.now() - ouviuEm.current) / 1000
      setSemConexao(s >= AVISO_SEM_CONEXAO_S ? Math.floor(s) : 0)
    }, REENVIO_MS)
    return () => clearInterval(relogio)
  }, [canal])

  const fim = situacao(estado)
  const xeque = fim === 'jogando' && emXeque(estado)
  const minhaVez = fim === 'jogando' && !saiu && estado.vez === minhaCor
  const legais = minhaVez && selecionada !== null ? lancesLegais(estado, selecionada) : []

  function jogar(lance: Lance) {
    const proximo = aplicar(estado, lance)
    lanceNumero.current += 1
    pendente.current = { n: lanceNumero.current, lance }
    estadoRef.current = proximo
    canal()?.lance(lanceNumero.current, lance)
    setEstado(proximo)
    setUltimo(lance)
    setSelecionada(null)
    setPromocao(null)
  }

  function clicar(i: number) {
    if (!minhaVez) return
    setPromocao(null)
    const peca = estado.tabuleiro[i]
    const paraCa = legais.filter((l) => l.para === i)
    if (paraCa.some((l) => l.promocao) && selecionada !== null) {
      setPromocao({ de: selecionada, para: i })
      return
    }
    if (paraCa[0]) {
      jogar(paraCa[0])
      return
    }
    setSelecionada(peca && peca.cor === minhaCor ? i : null)
  }

  function promover(tipo: Tipo) {
    if (!promocao) return
    const lance = lancesLegais(estado, promocao.de).find((l) => l.para === promocao.para && l.promocao === tipo)
    if (lance) jogar(lance)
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
      {semConexao > 0 && !saiu && fim === 'jogando' && (
        <p className="jogo-placar" role="status">
          {partida.adversario.apelido} está sem conexão há {semConexao} s. A partida continua quando a conexão voltar; você pode esperar ou sair.
        </p>
      )}
      {promocao && (
        <div className="xadrez-promocao" role="group" aria-label="Promover o peão para">
          {PROMOCOES.map((p) => (
            <button key={p.tipo} type="button" className="botao" onClick={() => promover(p.tipo)}>
              <Peca tipo={p.tipo} cor={minhaCor} tamanho={28} />
              <span>{p.nome}</span>
            </button>
          ))}
        </div>
      )}
      <Tabuleiro estado={estado} selecionada={selecionada} legais={legais} ultimo={ultimo} aoClicar={clicar} virado={minhaCor === 'p'} />
      <div className="jogos-acoes">
        <button type="button" className="botao" onClick={() => aoVoltar(fim === 'jogando' && !saiu)}>
          {fim !== 'jogando' || saiu ? 'Voltar ao saguão' : 'Desistir e sair'}
        </button>
      </div>
    </div>
  )
}
