import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoresMini } from '../../arte/escola-boneco'
import {
  entrarNaPartida,
  entrarNosJogos,
  novaPartida,
  podarOfertas,
  type CanalDaPartida,
  type CanalDoSaguao,
  type Combinado,
  type JogoAoVivo,
  type Oferta,
  type OuvintesDaPartida,
} from '../../lib/ao-vivo'

export interface Adversario {
  id: string
  apelido: string
  cores: CoresMini | null
  /** O adversário é o professor (selo vindo do canal onde só ele fala). */
  professor?: boolean
}

export interface PartidaAoVivo {
  id: string
  adversario: Adversario
  /** Quem criou o desafio (joga de Sol e, no futebol, roda o jogo). */
  dono: boolean
}

type OuvintesDoJogo = Pick<OuvintesDaPartida, 'aoLance' | 'aoEstado' | 'aoEntrada' | 'aoVisto' | 'aoSinal' | 'aoSair'>

/** Tempo para os dois se encontrarem no canal da partida antes de desistir. */
export const ESPERA_PARA_CONECTAR_MS = 12000

/**
 * Saguão das partidas ao vivo: desafios abertos, criar/aceitar e o aperto de
 * mão que escolhe o adversário. Depois do aceite, abre o canal só da partida;
 * as mensagens do jogo chegam pelos `ouvintes` quando os dois já se ouviram
 * (`conectado`).
 */
export type { Combinado }

export function useSaguao(jogo: JogoAoVivo, meuId: string, apelido: string, minhasCores: CoresMini, ouvintes: OuvintesDoJogo, souProfessor = false, combinado: Combinado = {}) {
  const saguao = useRef<CanalDoSaguao | null>(null)
  const canalDaPartida = useRef<CanalDaPartida | null>(null)
  const ofertas = useRef(new Map<string, Oferta>())
  const meuDesafio = useRef<string | null>(null)
  /** Desafio combinado com uma pessoa só: só ela pode aceitar. */
  const meuDesafioPara = useRef<string | null>(null)
  const combinadoRef = useRef(combinado)
  /** Desafios que eu aceitei, guardados à parte: o "cancelar" do dono pode chegar antes da confirmação. */
  const aceitos = useRef(new Map<string, Oferta>())
  const partidaRef = useRef<PartidaAoVivo | null>(null)
  const coresRef = useRef(minhasCores)
  const ouvintesRef = useRef(ouvintes)
  const [lista, setLista] = useState<Oferta[]>([])
  const [esperando, setEsperando] = useState(false)
  const [partida, setPartida] = useState<PartidaAoVivo | null>(null)
  const [conectado, setConectado] = useState(false)
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    coresRef.current = minhasCores
    ouvintesRef.current = ouvintes
  })

  useEffect(() => {
    const c = entrarNosJogos(meuId, {
      aoOferta: (o) => {
        if (o.jogo !== jogo || (o.para && o.para !== meuId)) return
        ofertas.current.set(o.id, o)
        // Convite aceito na escola: entra direto no desafio combinado do professor.
        const aceitar = combinadoRef.current.aceitar
        if (aceitar && o.id === aceitar && o.professor && !partidaRef.current && !aceitos.current.has(o.id)) {
          combinadoRef.current = {}
          aceitos.current.set(o.id, o)
          c.aceitar(o.id, apelido, null, coresRef.current)
        }
      },
      aoRecusa: (oferta, _quem, outroApelido) => {
        if (oferta !== meuDesafio.current) return
        c.cancelar(oferta)
        meuDesafio.current = null
        meuDesafioPara.current = null
        setEsperando(false)
        setAviso(`${outroApelido} respondeu "agora não".`)
      },
      aoCancelar: (id) => {
        ofertas.current.delete(id)
      },
      aoAceite: (oferta, quem, outroApelido, com, cores, ehProfessor) => {
        if (partidaRef.current) return
        // Alguém aceitou o meu desafio: o primeiro vence e recebe a confirmação.
        if (oferta === meuDesafio.current && com === null) {
          if (meuDesafioPara.current && quem !== meuDesafioPara.current) return
          const id = meuDesafio.current
          meuDesafio.current = null
          meuDesafioPara.current = null
          setEsperando(false)
          c.aceitar(id, apelido, quem, coresRef.current)
          c.cancelar(id)
          comecar({ id, adversario: { id: quem, apelido: outroApelido, cores, ...(ehProfessor ? { professor: true } : {}) }, dono: true })
          return
        }
        // Quem fez o desafio confirmou que escolheu a mim.
        const doDesafio = aceitos.current.get(oferta)
        if (com === meuId && doDesafio) {
          aceitos.current.clear()
          ofertas.current.delete(oferta)
          comecar({ id: oferta, adversario: { id: quem, apelido: outroApelido, cores: cores ?? doDesafio.cores, ...(ehProfessor || doDesafio.professor ? { professor: true } : {}) }, dono: false })
        }
      },
    }, souProfessor)
    saguao.current = c

    let espera: ReturnType<typeof setTimeout> | null = null
    function comecar(p: PartidaAoVivo) {
      partidaRef.current = p
      setAviso('')
      setConectado(false)
      setPartida(p)
      canalDaPartida.current = entrarNaPartida(p.id, meuId, p.adversario.id, {
        aoConectar: () => {
          if (espera) clearTimeout(espera)
          if (partidaRef.current?.id === p.id) setConectado(true)
        },
        aoLance: (b) => ouvintesRef.current.aoLance(b),
        aoEstado: (b) => ouvintesRef.current.aoEstado(b),
        aoEntrada: (b) => ouvintesRef.current.aoEntrada(b),
        aoVisto: (n) => ouvintesRef.current.aoVisto?.(n),
        aoSinal: (n) => ouvintesRef.current.aoSinal?.(n),
        aoSair: () => ouvintesRef.current.aoSair(),
      })
      if (espera) clearTimeout(espera)
      espera = setTimeout(() => {
        if (partidaRef.current?.id !== p.id) return
        canalDaPartida.current?.fechar()
        canalDaPartida.current = null
        partidaRef.current = null
        setPartida(null)
        setAviso(`Não deu para conectar com ${p.adversario.apelido}. Tente de novo.`)
      }, ESPERA_PARA_CONECTAR_MS)
    }

    const faxina = setInterval(() => {
      podarOfertas(ofertas.current, performance.now())
      setLista([...ofertas.current.values()].sort((a, b) => a.apelido.localeCompare(b.apelido)))
    }, 1500)
    const sinal = setInterval(() => {
      if (meuDesafio.current) c.oferecer(jogo, meuDesafio.current, apelido, coresRef.current, meuDesafioPara.current ?? undefined)
    }, 3000)
    // Convite feito na escola: o professor já chega com o desafio aberto, só para o aluno chamado.
    const { desafio, para } = combinadoRef.current
    if (desafio && para) {
      combinadoRef.current = {}
      meuDesafio.current = desafio
      meuDesafioPara.current = para
      setEsperando(true)
      setAviso('Convite enviado. Esperando o aluno aceitar…')
      c.oferecer(jogo, desafio, apelido, coresRef.current, para)
    }
    return () => {
      clearInterval(faxina)
      clearInterval(sinal)
      if (espera) clearTimeout(espera)
      if (meuDesafio.current) c.cancelar(meuDesafio.current)
      if (canalDaPartida.current) {
        canalDaPartida.current.sair()
        canalDaPartida.current.fechar()
        canalDaPartida.current = null
      }
      c.fechar()
    }
  }, [jogo, meuId, apelido, souProfessor])

  const criar = useCallback(() => {
    const id = novaPartida()
    meuDesafio.current = id
    meuDesafioPara.current = null
    setAviso('')
    setEsperando(true)
    saguao.current?.oferecer(jogo, id, apelido, coresRef.current)
  }, [jogo, apelido])

  const cancelar = useCallback(() => {
    if (meuDesafio.current) saguao.current?.cancelar(meuDesafio.current)
    meuDesafio.current = null
    meuDesafioPara.current = null
    setEsperando(false)
  }, [])

  const aceitar = useCallback(
    (o: Oferta) => {
      setAviso('')
      aceitos.current.set(o.id, o)
      saguao.current?.aceitar(o.id, apelido, null, coresRef.current)
    },
    [apelido],
  )

  /** Sai da partida (avisando o colega, se ainda não acabou) e volta ao saguão. */
  const encerrar = useCallback((avisar: boolean) => {
    const c = canalDaPartida.current
    if (c) {
      if (avisar) c.sair()
      // Fecha um pouco depois, para o aviso de saída ter tempo de ir.
      setTimeout(() => c.fechar(), avisar ? 500 : 0)
    }
    canalDaPartida.current = null
    partidaRef.current = null
    setConectado(false)
    setPartida(null)
  }, [])

  /** Canal da partida, para mandar lances, estados e teclas. */
  const enviar = useCallback(() => canalDaPartida.current, [])

  return { lista, esperando, partida, conectado, aviso, criar, cancelar, aceitar, encerrar, enviar }
}
