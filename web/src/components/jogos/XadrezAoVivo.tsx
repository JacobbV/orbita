import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aplicar, emXeque, estadoInicial, lancesLegais, situacao, type Cor, type Estado, type Lance } from '../../lib/xadrez'
import { aplicarLanceDoColega, entrarNoXadrez, podarOfertas, type CanalDoXadrez, type Oferta } from '../../lib/xadrez-ao-vivo'
import { Peca, Tabuleiro } from './Tabuleiro'

interface Props {
  meuId: string
  apelido: string
  aoSair: () => void
}

interface Adversario {
  id: string
  apelido: string
}

interface Partida {
  id: string
  adversario: Adversario
  minhaCor: Cor
}

const NOME_DA_EQUIPE: Record<Cor, string> = { b: 'Sol', p: 'Gelo' }

function novoId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** Xadrez ao vivo contra um colega: quem cria o desafio joga de Sol e começa. */
export function XadrezAoVivo({ meuId, apelido, aoSair }: Props) {
  const canal = useRef<CanalDoXadrez | null>(null)
  const ofertas = useRef(new Map<string, Oferta>())
  const meuDesafio = useRef<string | null>(null)
  const partidaRef = useRef<Partida | null>(null)
  const estadoRef = useRef<Estado>(estadoInicial())
  const lanceNumero = useRef(0)

  const [lista, setLista] = useState<Oferta[]>([])
  const [esperando, setEsperando] = useState<string | null>(null)
  const [partida, setPartida] = useState<Partida | null>(null)
  const [estado, setEstado] = useState<Estado>(estadoInicial)
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [ultimo, setUltimo] = useState<Lance | null>(null)
  const [saiu, setSaiu] = useState(false)

  const comecar = useCallback((p: Partida) => {
    partidaRef.current = p
    estadoRef.current = estadoInicial()
    lanceNumero.current = 0
    setEstado(estadoRef.current)
    setSelecionada(null)
    setUltimo(null)
    setSaiu(false)
    setPartida(p)
  }, [])

  useEffect(() => {
    const c = entrarNoXadrez(meuId, {
      aoOferta: (o) => {
        ofertas.current.set(o.id, o)
      },
      aoCancelar: (id) => {
        ofertas.current.delete(id)
      },
      aoAceite: (oferta, quem, outroApelido, com) => {
        if (partidaRef.current) return
        // Alguém aceitou o meu desafio: o primeiro vence e recebe a confirmação.
        if (oferta === meuDesafio.current && com === null) {
          const id = meuDesafio.current
          meuDesafio.current = null
          setEsperando(null)
          c.cancelar(id)
          c.aceitar(id, apelido, quem)
          comecar({ id, adversario: { id: quem, apelido: outroApelido }, minhaCor: 'b' })
          return
        }
        // Quem fez o desafio confirmou que escolheu a mim.
        if (com === meuId && ofertas.current.has(oferta)) {
          ofertas.current.delete(oferta)
          comecar({ id: oferta, adversario: { id: quem, apelido: outroApelido }, minhaCor: 'p' })
        }
      },
      aoLance: (l) => {
        const p = partidaRef.current
        if (!p || l.partida !== p.id || l.quem !== p.adversario.id) return
        const e = estadoRef.current
        if (e.vez === p.minhaCor || l.n !== lanceNumero.current + 1) return
        const r = aplicarLanceDoColega(e, l)
        if (!r) return
        estadoRef.current = r.estado
        lanceNumero.current = l.n
        setEstado(r.estado)
        setUltimo(r.lance)
        setSelecionada(null)
      },
      aoSair: (id, quem) => {
        const p = partidaRef.current
        if (p && p.id === id && p.adversario.id === quem) setSaiu(true)
      },
    })
    canal.current = c
    const faxina = setInterval(() => {
      podarOfertas(ofertas.current, performance.now())
      setLista([...ofertas.current.values()].sort((a, b) => a.apelido.localeCompare(b.apelido)))
    }, 1500)
    const sinal = setInterval(() => {
      if (meuDesafio.current) c.oferecer(meuDesafio.current, apelido)
    }, 3000)
    return () => {
      clearInterval(faxina)
      clearInterval(sinal)
      if (meuDesafio.current) c.cancelar(meuDesafio.current)
      if (partidaRef.current) c.sair(partidaRef.current.id)
      c.fechar()
    }
  }, [meuId, apelido, comecar])

  function criarDesafio() {
    const id = novoId()
    meuDesafio.current = id
    setEsperando(id)
    canal.current?.oferecer(id, apelido)
  }

  function cancelarDesafio() {
    if (meuDesafio.current) canal.current?.cancelar(meuDesafio.current)
    meuDesafio.current = null
    setEsperando(null)
  }

  function aceitar(o: Oferta) {
    canal.current?.aceitar(o.id, apelido, null)
  }

  const fim = useMemo(() => situacao(estado), [estado])
  const xeque = useMemo(() => fim === 'jogando' && emXeque(estado), [estado, fim])

  function voltarAoSalao() {
    if (partidaRef.current && !fim && !saiu) canal.current?.sair(partidaRef.current.id)
    partidaRef.current = null
    setPartida(null)
    setSaiu(false)
  }

  const minhaVez = partida !== null && fim === 'jogando' && !saiu && estado.vez === partida.minhaCor
  const legais = minhaVez && selecionada !== null ? lancesLegais(estado, selecionada) : []

  function clicar(i: number) {
    if (!partida || !minhaVez) return
    const peca = estado.tabuleiro[i]
    const lance = legais.find((l) => l.para === i && (!l.promocao || l.promocao === 'q'))
    if (lance) {
      const proximo = aplicar(estado, lance)
      lanceNumero.current += 1
      estadoRef.current = proximo
      canal.current?.lance(partida.id, lanceNumero.current, lance)
      setEstado(proximo)
      setUltimo(lance)
      setSelecionada(null)
      return
    }
    setSelecionada(peca && peca.cor === partida.minhaCor ? i : null)
  }

  if (!partida) {
    return (
      <div className="xadrez-lobby">
        <p className="jogos-nota">Jogue contra um colega de verdade. Quem cria o desafio joga de Sol (dourado) e começa. Partida ao vivo não vale pontos e não é guardada.</p>
        {esperando ? (
          <div className="jogos-acoes">
            <p aria-live="polite">Esperando um colega aceitar o seu desafio…</p>
            <button type="button" className="botao" onClick={cancelarDesafio}>
              Cancelar desafio
            </button>
          </div>
        ) : (
          <div className="jogos-acoes">
            <button type="button" className="botao botao-primario" onClick={criarDesafio}>
              Criar desafio
            </button>
          </div>
        )}
        <h3>Desafios abertos</h3>
        {lista.length === 0 ? (
          <p>Nenhum colega desafiando agora. Crie um desafio e espere.</p>
        ) : (
          <ul className="xadrez-desafios">
            {lista.map((o) => (
              <li key={o.id}>
                <span>{o.apelido}</span>
                <button type="button" className="botao" disabled={esperando !== null} onClick={() => aceitar(o)}>
                  Aceitar
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="botao" onClick={aoSair}>
          Voltar aos jogos
        </button>
      </div>
    )
  }

  const outraCor: Cor = partida.minhaCor === 'b' ? 'p' : 'b'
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
        {cartao(partida.minhaCor, `${apelido} (você)`)}
      </div>
      <p className="jogo-placar" aria-live="polite">
        {mensagem}
      </p>
      <Tabuleiro estado={estado} selecionada={selecionada} legais={legais} ultimo={ultimo} aoClicar={clicar} virado={partida.minhaCor === 'p'} />
      <div className="jogos-acoes">
        <button type="button" className="botao" onClick={voltarAoSalao}>
          {fim !== 'jogando' || saiu ? 'Voltar ao saguão' : 'Desistir e sair'}
        </button>
      </div>
    </div>
  )
}
