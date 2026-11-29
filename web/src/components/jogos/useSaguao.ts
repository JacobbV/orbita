import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoresMini } from '../../arte/escola-boneco'
import { entrarNosJogos, podarOfertas, type CanalDosJogos, type JogoAoVivo, type Oferta, type OuvintesDosJogos } from '../../lib/ao-vivo'

export interface Adversario {
  id: string
  apelido: string
  cores: CoresMini | null
}

export interface PartidaAoVivo {
  id: string
  adversario: Adversario
  /** Quem criou o desafio (joga de Sol e, no futebol, roda o jogo). */
  dono: boolean
}

type OuvintesDaPartida = Pick<OuvintesDosJogos, 'aoLance' | 'aoEstado' | 'aoEntrada' | 'aoSair'>

function novoId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/**
 * Saguão das partidas ao vivo: desafios abertos, criar/aceitar e o aperto de
 * mão que escolhe o adversário. Depois que a partida começa, as mensagens do
 * jogo chegam pelos `ouvintes`.
 */
export function useSaguao(jogo: JogoAoVivo, meuId: string, apelido: string, minhasCores: CoresMini, ouvintes: OuvintesDaPartida) {
  const canal = useRef<CanalDosJogos | null>(null)
  const ofertas = useRef(new Map<string, Oferta>())
  const meuDesafio = useRef<string | null>(null)
  const partidaRef = useRef<PartidaAoVivo | null>(null)
  const coresRef = useRef(minhasCores)
  const ouvintesRef = useRef(ouvintes)
  const [lista, setLista] = useState<Oferta[]>([])
  const [esperando, setEsperando] = useState(false)
  const [partida, setPartida] = useState<PartidaAoVivo | null>(null)

  useEffect(() => {
    coresRef.current = minhasCores
    ouvintesRef.current = ouvintes
  })

  useEffect(() => {
    const c = entrarNosJogos(meuId, {
      aoOferta: (o) => {
        if (o.jogo === jogo) ofertas.current.set(o.id, o)
      },
      aoCancelar: (id) => {
        ofertas.current.delete(id)
      },
      aoAceite: (oferta, quem, outroApelido, com, cores) => {
        if (partidaRef.current) return
        // Alguém aceitou o meu desafio: o primeiro vence e recebe a confirmação.
        if (oferta === meuDesafio.current && com === null) {
          const id = meuDesafio.current
          meuDesafio.current = null
          setEsperando(false)
          c.cancelar(id)
          c.aceitar(id, apelido, quem, coresRef.current)
          const p = { id, adversario: { id: quem, apelido: outroApelido, cores }, dono: true }
          partidaRef.current = p
          setPartida(p)
          return
        }
        // Quem fez o desafio confirmou que escolheu a mim.
        const doDesafio = ofertas.current.get(oferta)
        if (com === meuId && doDesafio) {
          ofertas.current.delete(oferta)
          const p = { id: oferta, adversario: { id: quem, apelido: outroApelido, cores: cores ?? doDesafio.cores }, dono: false }
          partidaRef.current = p
          setPartida(p)
        }
      },
      aoLance: (b) => ouvintesRef.current.aoLance(b),
      aoEstado: (b) => ouvintesRef.current.aoEstado(b),
      aoEntrada: (b) => ouvintesRef.current.aoEntrada(b),
      aoSair: (id, quem) => ouvintesRef.current.aoSair(id, quem),
    })
    canal.current = c
    const faxina = setInterval(() => {
      podarOfertas(ofertas.current, performance.now())
      setLista([...ofertas.current.values()].sort((a, b) => a.apelido.localeCompare(b.apelido)))
    }, 1500)
    const sinal = setInterval(() => {
      if (meuDesafio.current) c.oferecer(jogo, meuDesafio.current, apelido, coresRef.current)
    }, 3000)
    return () => {
      clearInterval(faxina)
      clearInterval(sinal)
      if (meuDesafio.current) c.cancelar(meuDesafio.current)
      if (partidaRef.current) c.sair(partidaRef.current.id)
      c.fechar()
    }
  }, [jogo, meuId, apelido])

  const criar = useCallback(() => {
    const id = novoId()
    meuDesafio.current = id
    setEsperando(true)
    canal.current?.oferecer(jogo, id, apelido, coresRef.current)
  }, [jogo, apelido])

  const cancelar = useCallback(() => {
    if (meuDesafio.current) canal.current?.cancelar(meuDesafio.current)
    meuDesafio.current = null
    setEsperando(false)
  }, [])

  const aceitar = useCallback(
    (o: Oferta) => {
      canal.current?.aceitar(o.id, apelido, null, coresRef.current)
    },
    [apelido],
  )

  /** Sai da partida (avisando o colega, se ainda não acabou) e volta ao saguão. */
  const encerrar = useCallback((avisar: boolean) => {
    if (partidaRef.current && avisar) canal.current?.sair(partidaRef.current.id)
    partidaRef.current = null
    setPartida(null)
  }, [])

  /** Canal aberto, para mandar lances, estados e teclas. */
  const enviar = useCallback(() => canal.current, [])

  return { lista, esperando, partida, criar, cancelar, aceitar, encerrar, enviar }
}
