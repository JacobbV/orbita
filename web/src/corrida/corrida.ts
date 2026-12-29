// A corrida: grade de largada, adversários do computador, batidas e posições.
import { ASFALTO, GRAMA, novoCarro, simular, type Carro, type Comandos } from './fisica'
import { encostarNaMureta, LARGURA, type Pista } from './pista'

export const VOLTAS = 3
export const LARGADA = 20
const CONTAGEM = 3

export interface Participante {
  nome: string
  cor: number
  carro: Carro
  comandos: Comandos
  /** Metros andados desde a linha de largada (negativo na grade). */
  andou: number
  s: number
  lado: number
  /** Tempo de chegada, em segundos. */
  chegada: number | null
  /** Quanto o piloto do computador aproveita o carro (0 a 1); `null` é o jogador. */
  habilidade: number | null
  faixa: number
  parado: number
}

const PILOTOS = [
  { nome: 'Nova', cor: 0xd8a013, habilidade: 0.93, faixa: 0.4 },
  { nome: 'Órion', cor: 0xb3221c, habilidade: 0.89, faixa: -0.6 },
  { nome: 'Lira', cor: 0xd9dbe0, habilidade: 0.85, faixa: 0.9 },
  { nome: 'Vega', cor: 0x5b3fa0, habilidade: 0.81, faixa: -1 },
  { nome: 'Zênite', cor: 0x1f7a45, habilidade: 0.77, faixa: 0.2 },
]

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const SOLTO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }

export function criarCorrida(pista: Pista) {
  const montar = (lugar: number, dados: Pick<Participante, 'nome' | 'cor' | 'habilidade' | 'faixa'>): Participante => {
    const lado = lugar % 2 ? 2.8 : -2.8
    const antes = 5 + lugar * 8
    const p = pista.ponto(LARGADA - antes, lado)
    return {
      ...dados,
      carro: novoCarro(p.x, p.z, p.direcao),
      comandos: { ...SOLTO },
      andou: -antes,
      s: (LARGADA - antes + pista.volta) % pista.volta,
      lado,
      chegada: null,
      parado: 0,
    }
  }
  // O jogador larga em último e precisa ultrapassar
  const participantes = [
    ...PILOTOS.map((p, i) => montar(i, p)),
    montar(PILOTOS.length, { nome: 'Você', cor: 0x0f86bd, habilidade: null, faixa: 0 }),
  ]
  const jogador = participantes[participantes.length - 1]!
  const estado = { contagem: CONTAGEM, tempo: 0 }

  function pilotar(p: Participante) {
    const c = p.carro
    const habilidade = p.habilidade!
    const { s } = p
    // Fica mais perto do lado de dentro da curva; na reta, na faixa de cada um
    let faixa = limitar(-pista.curvatura(s + 25) * 420, -3, 3) + p.faixa * 1.6
    let limite = 62
    for (let d = 0; d < 170; d += 10) {
      const naCurva = Math.sqrt((15 * habilidade ** 2) / Math.max(Math.abs(pista.curvatura(s + d)), 0.0005))
      limite = Math.min(limite, Math.sqrt(naCurva ** 2 + 2 * 7.5 * habilidade * d))
    }
    limite *= 0.93 + 0.07 * habilidade
    // Carro logo à frente: desvia para o lado com mais espaço e não encosta
    for (const o of participantes) {
      if (o === p) continue
      const frente = ((o.s - s + pista.volta * 1.5) % pista.volta) - pista.volta / 2
      if (frente < 1 || frente > 22 || Math.abs(o.lado - p.lado) > 2.6) continue
      faixa = o.lado + (o.lado > 0 ? -3.2 : 3.2)
      if (frente < 8) limite = Math.min(limite, Math.max(o.carro.u - 0.5, 4))
    }
    const alvo = pista.ponto(s + 9 + Math.abs(c.u) * 0.42, limitar(faixa, -4.6, 4.6))
    const erro = Math.atan2(alvo.x - c.x, alvo.z - c.z) - c.direcao
    p.comandos = {
      volante: limitar(-Math.atan2(Math.sin(erro), Math.cos(erro)) * 5, -1, 1),
      acelerador: c.u < limite ? 0.8 + 0.2 * habilidade : 0,
      freio: c.u > limite + 1.5 ? 1 : 0,
      freioDeMao: false,
    }
  }

  function andar(p: Participante, dt: number) {
    simular(p.carro, p.comandos, Math.abs(p.lado) > LARGURA / 2 + 0.9 ? GRAMA : ASFALTO, dt)
    const onde = encostarNaMureta(pista, p.carro, dt)
    p.andou += ((onde.s - p.s + pista.volta * 1.5) % pista.volta) - pista.volta / 2
    p.s = onde.s
    p.lado = onde.lado
    if (p.chegada === null && p.andou >= pista.volta * VOLTAS) p.chegada = estado.tempo
    if (p.habilidade === null) return
    // Piloto do computador que ficou preso volta para o meio da pista
    p.parado = Math.abs(p.carro.u) < 2 ? p.parado + dt : 0
    if (p.parado > 3) {
      const q = pista.ponto(p.s)
      p.carro = novoCarro(q.x, q.z, q.direcao)
      p.lado = 0
      p.parado = 0
    }
  }

  function avancar(comandos: Comandos, dt: number) {
    if (estado.contagem > 0) {
      estado.contagem = Math.max(0, estado.contagem - dt)
      return
    }
    estado.tempo += dt
    jogador.comandos = comandos
    for (const p of participantes) if (p.habilidade !== null) pilotar(p)
    for (const p of participantes) andar(p, dt)
    for (let i = 0; i < participantes.length; i++)
      for (let j = i + 1; j < participantes.length; j++) bater(participantes[i]!.carro, participantes[j]!.carro)
  }

  /** Do primeiro ao último: quem chegou antes e, depois, quem andou mais. */
  const classificacao = () =>
    [...participantes].sort((a, b) =>
      a.chegada !== null || b.chegada !== null
        ? (a.chegada ?? Infinity) - (b.chegada ?? Infinity)
        : b.andou - a.andou,
    )

  return { participantes, jogador, estado, avancar, classificacao }
}

const RAIO_DO_CARRO = 1
const MEIO_CARRO = 1.2

/** Batida entre dois carros: separa os dois e troca parte da velocidade. Devolve se encostaram. */
export function bater(a: Carro, b: Carro) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 25) return false
  let encostou = false
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const dx = b.x + Math.sin(b.direcao) * MEIO_CARRO * j - a.x - Math.sin(a.direcao) * MEIO_CARRO * i
      const dz = b.z + Math.cos(b.direcao) * MEIO_CARRO * j - a.z - Math.cos(a.direcao) * MEIO_CARRO * i
      const d = Math.hypot(dx, dz) || 0.01
      const sobra = RAIO_DO_CARRO * 2 - d
      if (sobra <= 0) continue
      encostou = true
      const nx = dx / d
      const nz = dz / d
      a.x -= (nx * sobra) / 2
      a.z -= (nz * sobra) / 2
      b.x += (nx * sobra) / 2
      b.z += (nz * sobra) / 2
      const veloz = (c: Carro) => ({
        x: c.u * Math.sin(c.direcao) + c.v * Math.cos(c.direcao),
        z: c.u * Math.cos(c.direcao) - c.v * Math.sin(c.direcao),
      })
      const va = veloz(a)
      const vb = veloz(b)
      const aproxima = (va.x - vb.x) * nx + (va.z - vb.z) * nz
      if (aproxima <= 0) continue
      const troca = aproxima * 0.6
      for (const [c, v, sinal] of [[a, va, -1], [b, vb, 1]] as const) {
        const x = v.x + nx * troca * sinal
        const z = v.z + nz * troca * sinal
        c.u = x * Math.sin(c.direcao) + z * Math.cos(c.direcao)
        c.v = x * Math.cos(c.direcao) - z * Math.sin(c.direcao)
      }
    }
  return encostou
}
