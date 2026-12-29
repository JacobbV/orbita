// A corrida: grade de largada, adversários do computador, batidas e posições.
import { ASFALTO, GRAMA, novoCarro, simular, type Carro, type Comandos } from './fisica'
import { encostarNaMureta, LARGURA, MURETA, type Pista } from './pista'

export const VOLTAS = 3
export const LARGADA = 20
const CONTAGEM = 3

export interface Participante {
  nome: string
  carro: Carro
  comandos: Comandos
  /** Metros andados desde a linha de largada (negativo na grade). */
  andou: number
  s: number
  lado: number
  /** Tempo de chegada, em segundos. */
  chegada: number | null
  /** Segundos que ainda faltam para os pneus firmarem depois de uma batida. */
  abalo: number
  /** Batida mais forte deste quadro, em m/s (para o som). */
  impacto: number
  /** Cabeça do piloto do computador; `null` é o jogador, até ele chegar. */
  piloto: Piloto | null
}

interface Piloto {
  /** Quanto aproveita o carro: 1 é quase o máximo. */
  habilidade: number
  /** Chance de fechar a porta e de dar um toque em quem está ao lado (0 a 1). */
  agressividade: number
  /** Momento bom ou ruim: o ritmo sobe e desce durante a corrida. */
  fase: number
  faixa: number
  /** Lado escolhido para ultrapassar. */
  lado: number
  toque: number
  folego: number
  parado: number
}

export const NIVEIS = {
  facil: { nome: 'Fácil', habilidade: 0.76, agressividade: 0.4 },
  medio: { nome: 'Médio', habilidade: 0.87, agressividade: 0.8 },
  dificil: { nome: 'Difícil', habilidade: 0.98, agressividade: 1.1 },
} as const
export type Nivel = keyof typeof NIVEIS

/** Cada um tem um jeito: `ritmo` soma na habilidade e `raiva` multiplica a agressividade do nível. */
const PILOTOS = [
  { nome: 'Lira', ritmo: 0, raiva: 0.25, faixa: 0.9 },
  { nome: 'Zênite', ritmo: -0.02, raiva: 0.6, faixa: 0.2 },
  { nome: 'Nova', ritmo: 0.02, raiva: 0.4, faixa: 0.4 },
  { nome: 'Vega', ritmo: -0.01, raiva: 0.8, faixa: -1 },
  { nome: 'Órion', ritmo: 0.01, raiva: 1, faixa: -0.6 },
]

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const SOLTO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }

/** Faixa da pista mais rápida em `s`: perto do lado de dentro da curva. */
export const linhaIdeal = (pista: Pista, s: number) => limitar(-pista.curvatura(s + 25) * 420, -3, 3)

/** Velocidade (m/s) com que dá para passar em `s` e ainda frear para as próximas curvas. */
export function velocidadeSegura(pista: Pista, s: number, habilidade: number) {
  let limite = 62
  for (let d = 0; d < 170; d += 10) {
    const naCurva = Math.sqrt((15 * habilidade ** 2) / Math.max(Math.abs(pista.curvatura(s + d)), 0.0005))
    limite = Math.min(limite, Math.sqrt(naCurva ** 2 + 2 * 7.5 * habilidade * d))
  }
  return limite * (0.93 + 0.07 * habilidade)
}

export function criarCorrida(pista: Pista, nivel: Nivel = 'medio', sortear: () => number = Math.random) {
  const montar = (lugar: number, nome: string, piloto: Piloto | null): Participante => {
    const lado = lugar % 2 ? 2.8 : -2.8
    const antes = 5 + lugar * 8
    const p = pista.ponto(LARGADA - antes, lado)
    return {
      nome,
      piloto,
      carro: novoCarro(p.x, p.z, p.direcao),
      comandos: { ...SOLTO },
      andou: -antes,
      s: (LARGADA - antes + pista.volta) % pista.volta,
      lado,
      chegada: null,
      abalo: 0,
      impacto: 0,
    }
  }
  // O jogador larga em último e precisa ultrapassar
  const participantes = [
    ...PILOTOS.map((p, i) =>
      montar(i, p.nome, {
        habilidade: NIVEIS[nivel].habilidade + p.ritmo,
        agressividade: Math.min(1, NIVEIS[nivel].agressividade * p.raiva),
        fase: sortear() * 6.28,
        faixa: p.faixa,
        lado: 0,
        toque: 0,
        folego: 0,
        parado: 0,
      }),
    ),
    montar(PILOTOS.length, 'Você', null),
  ]
  const jogador = participantes[participantes.length - 1]!
  const estado = { contagem: CONTAGEM, tempo: 0 }

  /** Quantos metros `o` está à frente de `p` (negativo: atrás), pelo caminho mais curto. */
  const aFrente = (p: Participante, o: Participante) => ((o.s - p.s + pista.volta * 1.5) % pista.volta) - pista.volta / 2

  function pilotar(p: Participante, dt: number) {
    const c = p.carro
    const { s, piloto } = p
    const m = piloto!
    const habilidade = m.habilidade + 0.03 * Math.sin(estado.tempo / 11 + m.fase)
    let faixa = linhaIdeal(pista, s) + m.faixa * 1.6
    let limite = velocidadeSegura(pista, s, habilidade)
    const reta = Math.abs(pista.curvatura(s + 20)) < 0.004

    m.folego = Math.max(0, m.folego - dt)
    m.toque = Math.max(0, m.toque - dt)
    let emFrente: Participante | null = null
    let atras: Participante | null = null
    let aoLado: Participante | null = null
    for (const o of participantes) {
      if (o === p) continue
      const d = aFrente(p, o)
      if (Math.abs(d) < 4.4) {
        if (Math.abs(o.lado - p.lado) < 4.2) aoLado = o
      } else if (d > 0 && d < 28) {
        if (Math.abs(o.lado - p.lado) < 3 && (!emFrente || d < aFrente(p, emFrente))) emFrente = o
      } else if (d < 0 && d > -16 && (!atras || d > aFrente(p, atras))) atras = o
    }

    if (emFrente) {
      // Ultrapassar: escolhe o lado com mais espaço e não troca de ideia no meio
      const d = aFrente(p, emFrente)
      if (m.lado === 0) m.lado = emFrente.lado > 0 ? -1 : 1
      const vaga = emFrente.lado + m.lado * 3.1
      if (Math.abs(vaga) > 5.4) m.lado = -m.lado
      faixa = emFrente.lado + m.lado * 3.1
      if (d < 9 && Math.abs(emFrente.lado - p.lado) < 2.1) limite = Math.min(limite, Math.max(emFrente.carro.u - 0.3, 5))
    } else {
      m.lado = 0
      // Fechar a porta: na reta, entra na frente de quem vem mais rápido
      if (atras && !aoLado && reta && m.agressividade > 0.35 && atras.carro.u > c.u - 1)
        faixa += (atras.lado - faixa) * m.agressividade * 0.8
    }

    if (aoLado) {
      const direcao = Math.sign(aoLado.lado - p.lado) || 1
      // Um toque curto de vez em quando; depois espera, para não virar bate-bate
      if (m.toque === 0 && m.folego === 0 && c.u > 16 && estado.tempo > 6) {
        if (sortear() < m.agressividade) m.toque = 0.7
        m.folego = 5 + 7 * (1 - m.agressividade) + 3 * sortear()
      }
      faixa = m.toque > 0 ? aoLado.lado + direcao * 0.6 : direcao > 0 ? Math.min(faixa, aoLado.lado - 2.7) : Math.max(faixa, aoLado.lado + 2.7)
    }

    const alvo = pista.ponto(s + 9 + Math.abs(c.u) * 0.42, limitar(faixa, -5, 5))
    const erro = Math.atan2(alvo.x - c.x, alvo.z - c.z) - c.direcao
    p.comandos = {
      volante: limitar(-Math.atan2(Math.sin(erro), Math.cos(erro)) * 5, -1, 1),
      acelerador: c.u < limite ? 0.8 + 0.2 * Math.min(1, habilidade) : 0,
      freio: c.u > limite + 1.5 ? 1 : 0,
      freioDeMao: false,
    }
  }

  function andar(p: Participante, dt: number) {
    const chao = Math.abs(p.lado) > LARGURA / 2 + 0.9 ? GRAMA : ASFALTO
    simular(p.carro, p.comandos, p.abalo > 0 ? Math.min(chao, ABALADO) : chao, dt)
    p.abalo = Math.max(0, p.abalo - dt)
    const { u, v, direcao } = p.carro
    const antes = p.lado
    const onde = encostarNaMureta(pista, p.carro, dt)
    if (Math.abs(onde.lado) > MURETA && Math.abs(antes) < MURETA - 0.05) {
      const d = direcao - pista.ponto(onde.s).direcao
      p.impacto = Math.abs(u * Math.sin(d) + v * Math.cos(d))
    }
    p.andou += ((onde.s - p.s + pista.volta * 1.5) % pista.volta) - pista.volta / 2
    p.s = onde.s
    p.lado = onde.lado
    if (p.chegada === null && p.andou >= pista.volta * VOLTAS) {
      p.chegada = estado.tempo
      // Depois da chegada, o computador leva o carro do jogador com calma
      p.piloto ??= { habilidade: 0.7, agressividade: 0, fase: 0, faixa: 0, lado: 0, toque: 0, folego: 0, parado: 0 }
    }
    if (!p.piloto) return
    // Piloto do computador que ficou preso volta para o meio da pista
    p.piloto.parado = Math.abs(p.carro.u) < 2 ? p.piloto.parado + dt : 0
    if (p.piloto.parado > 3) {
      const q = pista.ponto(p.s)
      p.carro = novoCarro(q.x, q.z, q.direcao)
      p.lado = 0
      p.piloto.parado = 0
    }
  }

  function avancar(comandos: Comandos, dt: number) {
    if (estado.contagem > 0) {
      estado.contagem = Math.max(0, estado.contagem - dt)
      return
    }
    estado.tempo += dt
    if (!jogador.piloto) jogador.comandos = comandos
    for (const p of participantes) p.impacto = 0
    for (const p of participantes) if (p.piloto) pilotar(p, dt)
    for (const p of participantes) andar(p, dt)
    for (let i = 0; i < participantes.length; i++)
      for (let j = i + 1; j < participantes.length; j++) {
        const a = participantes[i]!
        const b = participantes[j]!
        // Batida forte: os dois perdem aderência por um instante e podem sair da pista
        const forca = bater(a.carro, b.carro)
        if (forca > 0) for (const p of [a, b]) p.impacto = Math.max(p.impacto, forca)
        if (forca > 1.5) a.abalo = b.abalo = Math.max(a.abalo, b.abalo, Math.min(0.6, forca * 0.1))
      }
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

const ABALADO = 0.95
const RAIO_DO_CARRO = 1
const MEIO_CARRO = 1.2

/** Batida entre dois carros: separa os dois e troca parte da velocidade. Devolve a força, em m/s, ou -1 se não encostaram. */
export function bater(a: Carro, b: Carro) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 25) return -1
  let forca = -1
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const dx = b.x + Math.sin(b.direcao) * MEIO_CARRO * j - a.x - Math.sin(a.direcao) * MEIO_CARRO * i
      const dz = b.z + Math.cos(b.direcao) * MEIO_CARRO * j - a.z - Math.cos(a.direcao) * MEIO_CARRO * i
      const d = Math.hypot(dx, dz) || 0.01
      const sobra = RAIO_DO_CARRO * 2 - d
      if (sobra <= 0) continue
      forca = Math.max(forca, 0)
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
      forca = Math.max(forca, aproxima)
      const troca = aproxima * 0.6
      for (const [c, v, sinal] of [[a, va, -1], [b, vb, 1]] as const) {
        const x = v.x + nx * troca * sinal
        const z = v.z + nz * troca * sinal
        c.u = x * Math.sin(c.direcao) + z * Math.cos(c.direcao)
        c.v = x * Math.cos(c.direcao) - z * Math.sin(c.direcao)
        // Pegou na ponta do carro: ele gira
        const deLado = (nx * Math.cos(c.direcao) - nz * Math.sin(c.direcao)) * troca * sinal
        c.giro += limitar(deLado * (c === a ? i : j) * 0.22, -0.9, 0.9)
      }
    }
  return forca
}
