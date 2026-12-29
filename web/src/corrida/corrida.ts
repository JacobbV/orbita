// A corrida: grade de largada, adversários do computador, batidas e posições.
import { FRIO, PRONTO, type Quatro } from './pneu'
import { ADERENCIA, aguaEm } from './clima'
import { GRAMA, INERCIA, JEITOS, novoCarro, pneuAgora, simular, type Carro, type Comandos, type Jeito } from './fisica'
import { BOXES, caminhoDosBoxes, foraDoAsfalto, LIMITE_DOS_BOXES, naFaixa, perto, TROCA, vagaDe } from './boxes'
import { bateu, consertar, golpear, novoEstrago, type Estrago } from './estrago'
import { encostarNaMureta, MURETA, type Pista } from './pista'

export const VOLTAS = 3
export const LARGADA = 20
/** Corrida longa: mais voltas, pneu que gasta mais e uma parada obrigatória. */
export const VOLTAS_LONGA = 8
const GASTO_LONGA = 2.6
/** Quem não para nos boxes na corrida longa leva estes segundos a mais. */
export const CASTIGO = 30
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
  /** Amassados e peças perdidas. Só aparência. */
  estrago: Estrago
  /** Cabeça do piloto do computador; `null` é o jogador, até ele chegar. */
  piloto: Piloto | null
  /** Lado em que largou. */
  largou: number
  /** Classificação: momento em que abriu a volta. */
  abriu: number | null
  /** Boxes: segundos que faltam para acabar a troca, quantas já fez e se os pneus novos já estão no carro. */
  trocando: number
  paradas: number
  pronto: boolean
  /** Piloto do computador: volta em que para, contada a partir de 1 (0: não para). */
  paraNa: number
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
  /** Demora para reagir à largada, em segundos. */
  reacao: number
  /** Erro da próxima curva: positivo freia tarde e abre, negativo freia cedo demais. */
  erro: number
  naReta: boolean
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
  let limite = 66
  const chao = ADERENCIA[pista.chuva] / ADERENCIA[0]
  for (let d = 0; d < 170; d += 10) {
    const naCurva = Math.sqrt((15 * chao * habilidade ** 2 * (1 + 0.8 * Math.abs(pista.inclinacao(s + d)))) / Math.max(Math.abs(pista.curvatura(s + d)), 0.0005))
    limite = Math.min(limite, Math.sqrt(naCurva ** 2 + 2 * 7.5 * chao * habilidade * d))
  }
  return limite * (0.93 + 0.07 * habilidade)
}

/** Nomes de todos, na ordem dos participantes. */
/** Nome e sobrenome, para as tabelas. A chave é o nome curto, que fica guardado no campeonato. */
export const COMPLETOS: Record<string, string> = { Lira: 'Lira Montanel', Zênite: 'Zênite Falk', Nova: 'Nova Serrat', Vega: 'Vega Marim', Órion: 'Órion Brasal' }

export const NOMES = [...PILOTOS.map((p) => p.nome), 'Você']
/** Metros antes da linha em que a classificação começa: dá para abrir a volta já embalado. */
const EMBALO = 300

const pneuNovo = (graus: number): Quatro => [graus, graus, graus, graus]

/**
 * `grade`: nomes na ordem da largada; sem ela, o jogador larga em último.
 * Na classificação, cada um dá uma volta sozinho: ninguém vê nem encosta em ninguém.
 */
export function criarCorrida(
  pista: Pista,
  nivel: Nivel = 'medio',
  sortear: () => number = Math.random,
  { grade = NOMES, classificando = false, longa = false, jeitos = [] }: { grade?: string[] | undefined; classificando?: boolean; longa?: boolean; jeitos?: Jeito[] } = {},
) {
  // Cada um para em uma volta diferente, sorteada
  const quando = longa ? Math.floor(sortear() * 5) : 0
  const total = classificando ? 1 : longa ? VOLTAS_LONGA : VOLTAS
  const montar = (nome: string, piloto: Piloto | null): Participante => {
    const lugar = grade.indexOf(nome)
    const lado = classificando ? 0 : lugar % 2 ? 2.8 : -2.8
    const antes = classificando ? EMBALO : 5 + lugar * 8
    const p = pista.ponto(LARGADA - antes, lado)
    const jeito = jeitos[NOMES.indexOf(nome)] ?? JEITOS.esportivo
    return {
      nome,
      piloto,
      carro: {
        ...novoCarro(p.x, p.z, p.direcao, longa ? { ...jeito, gasto: jeito.gasto * GASTO_LONGA } : jeito),
        // Na grade o pneu está frio; na classificação já deu a volta de aquecimento
        calor: pneuNovo(classificando ? PRONTO : FRIO),
        chuva: pista.chuva,
      },
      comandos: { ...SOLTO },
      andou: -antes,
      s: (LARGADA - antes + pista.volta) % pista.volta,
      lado,
      chegada: null,
      abalo: 0,
      impacto: 0,
      estrago: novoEstrago(),
      largou: lado,
      abriu: null,
      trocando: 0,
      paradas: 0,
      pronto: false,
      paraNa: piloto && longa ? 3 + ((NOMES.indexOf(nome) * 2 + quando) % 5) : 0,
    }
  }
  const participantes = [
    ...PILOTOS.map((p) =>
      montar(p.nome, {
        habilidade: NIVEIS[nivel].habilidade + p.ritmo,
        agressividade: Math.min(1, NIVEIS[nivel].agressividade * p.raiva),
        fase: sortear() * 6.28,
        faixa: p.faixa,
        lado: 0,
        toque: 0,
        folego: 0,
        parado: 0,
        reacao: classificando ? 0 : 0.05 + 0.4 * sortear(),
        erro: 0,
        naReta: false,
      }),
    ),
    montar('Você', null),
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
    const reta = Math.abs(pista.curvatura(s + 20)) < 0.004
    // Em cada reta, sorteia como vai ser a próxima freada: ninguém acerta sempre
    if (reta && !m.naReta) m.erro = (sortear() + sortear() - 1) * 0.3 * (1.12 - m.habilidade)
    m.naReta = reta
    // Na largada cada um segue pela sua fila e vai buscar a linha boa aos poucos
    const juntou = limitar((estado.tempo - 2) / (3 + 4 * m.reacao), 0, 1)
    let faixa = p.largou + (linhaIdeal(pista, s) + m.faixa * 1.6 - p.largou) * juntou
    let limite = velocidadeSegura(pista, s, habilidade * Math.sqrt(pneuAgora(c) * c.jeito.curva)) * (1 + m.erro)

    m.folego = Math.max(0, m.folego - dt)
    m.toque = Math.max(0, m.toque - dt)
    let emFrente: Participante | null = null
    let atras: Participante | null = null
    let aoLado: Participante | null = null
    for (const o of participantes) {
      if (o === p || classificando) continue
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

    faixa = limitar(faixa, -5, 5)
    const olhar = 9 + Math.abs(c.u) * 0.42
    const onde = perto(pista, s)
    // Vai aos boxes: a parada é no fim da volta escolhida; se não conseguir entrar, tenta na seguinte
    const fim = Math.floor((p.andou + 300) / pista.volta)
    if (p.paraNa && onde > BOXES.de - 230 && onde < BOXES.ate && fim >= p.paraNa && fim < total && (p.paradas === 0 || p.pronto)) {
      const vaga = vagaDe(participantes.indexOf(p))
      faixa = caminhoDosBoxes(onde + olhar * 0.8, vaga, p.pronto)
      limite = Math.min(limite, Math.sqrt((LIMITE_DOS_BOXES * 0.97) ** 2 + 2 * 5.5 * Math.max(0, BOXES.de + 10 - onde)))
    }
    const alvo = pista.ponto(s + olhar, faixa)
    const erro = Math.atan2(alvo.x - c.x, alvo.z - c.z) - c.direcao
    p.comandos = {
      volante: limitar(-Math.atan2(Math.sin(erro), Math.cos(erro)) * 5, -1, 1),
      acelerador: c.u < limite ? 0.8 + 0.2 * Math.min(1, habilidade) : 0,
      freio: c.u > limite + 1.5 ? 1 : 0,
      freioDeMao: false,
    }
    if (estado.tempo < m.reacao) p.comandos.acelerador = 0
    // Rodando: tira o pé e contraesterça até o carro firmar
    if (c.solto > 0.3) {
      p.comandos.acelerador = 0
      p.comandos.freio = Math.abs(c.u) > 8 ? 0.4 : 0
    }
  }

  /** Força do vácuo: na mesma faixa e perto de quem vai à frente, os dois rápidos. */
  function vacuoDe(p: Participante) {
    let maior = 0
    for (const o of participantes) {
      const d = aFrente(p, o)
      if (o === p || d < 3 || d > 32 || p.carro.u < 22 || o.carro.u < 22) continue
      const alinhado = limitar(1 - (Math.abs(o.lado - p.lado) - 0.9) / 1.3, 0, 1)
      maior = Math.max(maior, alinhado * limitar((32 - d) / 20, 0, 1))
    }
    return maior
  }

  /** Limitador, parada na vaga e troca. Devolve verdadeiro enquanto o carro está parado trocando. */
  function passarNosBoxes(p: Participante, dt: number) {
    const c = p.carro
    if (p.trocando > 0) {
      Object.assign(c, { u: 0, v: 0, giro: 0, solto: 0, rpm: 1100, marcha: 1 })
      p.trocando = Math.max(0, p.trocando - dt)
      if (p.trocando === 0) {
        c.desgaste = 0
        c.calor = pneuNovo(FRIO)
        consertar(p.estrago)
        p.paradas++
        p.pronto = true
      }
      return true
    }
    if (!naFaixa(pista, p.s, p.lado)) {
      p.pronto = false
      return false
    }
    let maxima = LIMITE_DOS_BOXES
    // Perto da própria vaga o carro para sozinho; quem mexe é só o volante
    const falta = vagaDe(participantes.indexOf(p)) - perto(pista, p.s)
    if (!p.pronto && !classificando && p.lado > 12.8 && falta > -1.5 && falta < 26) {
      maxima = Math.min(maxima, Math.sqrt(2 * 5 * Math.max(0, falta)))
      if (falta < 0.6 && Math.abs(c.u) < 3) p.trocando = TROCA
    }
    if (c.u > maxima) c.u = Math.max(maxima, c.u - 16 * dt)
    return false
  }

  function andar(p: Participante, dt: number) {
    if (passarNosBoxes(p, dt)) return
    const tomba = pista.inclinacao(p.s)
    // Na curva inclinada, o peso do carro aperta os pneus
    const fora = foraDoAsfalto(pista, p.s, p.lado)
    p.carro.agua = fora ? 0 : aguaEm(pista.chuva, p.carro.x, p.carro.z)
    const chao = fora ? GRAMA : ADERENCIA[pista.chuva] * (1 + 0.8 * Math.abs(tomba))
    simular(p.carro, p.comandos, p.abalo > 0 ? Math.min(chao, ABALADO) : chao, dt)
    p.abalo = Math.max(0, p.abalo - dt)
    // e puxa para o lado de baixo
    if (tomba && Math.abs(p.carro.u) > 3) p.carro.v += 9.81 * tomba * Math.cos(p.carro.direcao - pista.ponto(p.s).direcao) * dt
    const { u, v, direcao } = p.carro
    const antes = p.lado
    const onde = encostarNaMureta(pista, p.carro, dt)
    if (Math.abs(onde.lado) > MURETA && Math.abs(antes) < MURETA - 0.05) {
      const d = direcao - pista.ponto(onde.s).direcao
      p.impacto = Math.abs(u * Math.sin(d) + v * Math.cos(d))
      // Quanto mais de frente para a mureta, mais perto da ponta do carro
      const fora = pista.ponto(onde.s).direcao
      const sinal = Math.sign(onde.lado)
      const [nx, nz] = NORMAL(fora, sinal)
      const deFrente = nx * Math.sin(direcao) + nz * Math.cos(direcao)
      bateu(p.estrago, golpear(direcao, nx, nz, limitar(deFrente * 6, -1.6, 1.6), p.impacto), { ...lugarDe(p.carro), u, v })
    }
    p.andou += ((onde.s - p.s + pista.volta * 1.5) % pista.volta) - pista.volta / 2
    p.s = onde.s
    p.lado = onde.lado
    if (p.abriu === null && p.andou >= 0) p.abriu = estado.tempo
    if (p.chegada === null && p.andou >= pista.volta * total) {
      p.chegada = classificando ? estado.tempo - p.abriu! : estado.tempo + (longa && p.paradas === 0 ? CASTIGO : 0)
      // Depois da chegada, o computador leva o carro do jogador com calma
      p.carro.manual = false
      p.piloto ??= { habilidade: 0.7, agressividade: 0, fase: 0, faixa: 0, lado: 0, toque: 0, folego: 0, parado: 0, reacao: 0, erro: 0, naReta: false }
    }
    if (!p.piloto) return
    // Piloto do computador que ficou preso volta para o meio da pista
    p.piloto.parado = Math.abs(p.carro.u) < 2 && !naFaixa(pista, p.s, p.lado) ? p.piloto.parado + dt : 0
    if (p.piloto.parado > 3) {
      const q = pista.ponto(p.s)
      p.carro = { ...novoCarro(q.x, q.z, q.direcao, p.carro.jeito), desgaste: p.carro.desgaste, calor: p.carro.calor, chuva: p.carro.chuva }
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
    if (!classificando) for (const p of participantes) p.carro.vacuo += (vacuoDe(p) - p.carro.vacuo) * Math.min(1, dt * 2.5)
    for (const p of participantes) andar(p, dt)
    if (classificando) return
    for (let i = 0; i < participantes.length; i++)
      for (let j = i + 1; j < participantes.length; j++) {
        const a = participantes[i]!
        const b = participantes[j]!
        // Batida forte: os dois perdem aderência por um instante e podem sair da pista
        const solto = jogador.carro.solto
        const contato: Contato = { nx: 0, nz: 0, ka: 0, kb: 0 }
        const forca = bater(a.carro, b.carro, contato)
        // O jogador balança, mas consegue segurar o carro: rodar a toda hora seria só chato
        if (forca > 0 && !jogador.piloto) jogador.carro.solto = Math.max(solto, Math.min(jogador.carro.solto, 0.35))
        if (forca > 0) {
          // Batida entre carros divide o tranco: cada um sente parte dela
          bateu(a.estrago, golpear(a.carro.direcao, contato.nx, contato.nz, contato.ka, forca * 0.8), lugarDe(a.carro))
          bateu(b.estrago, golpear(b.carro.direcao, -contato.nx, -contato.nz, contato.kb, forca * 0.8), lugarDe(b.carro))
        }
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

  /** Depois da chegada do jogador, corre de uma vez o que falta para todos terem tempo. */
  function terminar(aCadaPasso?: () => void) {
    const limite = estado.tempo + (longa ? 420 : 240)
    while (participantes.some((p) => p.chegada === null) && estado.tempo < limite) {
      avancar(SOLTO, 1 / 60)
      aCadaPasso?.()
    }
  }

  return { participantes, jogador, estado, classificando, longa, voltas: total, avancar, terminar, classificacao }
}

const ABALADO = 0.95
const RAIO_DO_CARRO = 1
/** Cada carro vale por três círculos: traseira, meio e frente. */
const CIRCULOS = [-1.3, 0, 1.3]
/** Do centro do carro até onde a pancada pega, para cada metro entre os círculos. */
const ALAVANCA = 1.45

/** Onde dois carros se tocaram: rumo de `a` para `b` e a altura no comprimento de cada um. */
interface Contato { nx: number; nz: number; ka: number; kb: number }
const lugarDe = ({ x, z, direcao, u, v }: Carro) => ({ x, z, direcao, u, v })
/** Para fora da pista, do lado direito (1) ou esquerdo (-1). */
const NORMAL = (direcao: number, lado: number): [number, number] => [-Math.cos(direcao) * lado, Math.sin(direcao) * lado]

/** Batida entre dois carros: separa os dois e troca parte da velocidade. Devolve a força, em m/s, ou -1 se não encostaram. */
export function bater(a: Carro, b: Carro, contato?: Contato) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 25) return -1
  // Junta todos os pontos encostados em um só, para uma lateral inteira não girar ninguém
  let [nx, nz, ka, kb, fundo] = [0, 0, 0, 0, 0]
  let total = 0
  for (const i of CIRCULOS)
    for (const j of CIRCULOS) {
      const dx = b.x + Math.sin(b.direcao) * j - a.x - Math.sin(a.direcao) * i
      const dz = b.z + Math.cos(b.direcao) * j - a.z - Math.cos(a.direcao) * i
      const d = Math.hypot(dx, dz) || 0.01
      const sobra = RAIO_DO_CARRO * 2 - d
      if (sobra <= 0) continue
      nx += (dx / d) * sobra
      nz += (dz / d) * sobra
      ka += i * sobra
      kb += j * sobra
      total += sobra
      fundo = Math.max(fundo, sobra)
    }
  if (total === 0) return -1
  const n = Math.hypot(nx, nz) || 1
  nx /= n
  nz /= n
  if (contato) Object.assign(contato, { nx, nz, ka: ka / total, kb: kb / total })
  ka = (ka / total) * ALAVANCA
  kb = (kb / total) * ALAVANCA
  a.x -= (nx * fundo) / 2
  a.z -= (nz * fundo) / 2
  b.x += (nx * fundo) / 2
  b.z += (nz * fundo) / 2
  const velocidade = (c: Carro) => ({
    x: c.u * Math.sin(c.direcao) + c.v * Math.cos(c.direcao),
    z: c.u * Math.cos(c.direcao) - c.v * Math.sin(c.direcao),
  })
  const va = velocidade(a)
  const vb = velocidade(b)
  const aproxima = (va.x - vb.x) * nx + (va.z - vb.z) * nz
  if (aproxima <= 0) return 0
  // Impulso de verdade: conta o peso dos dois e a distância da pancada até o centro de cada um
  const braco = (c: Carro, k: number) => (nx * Math.cos(c.direcao) - nz * Math.sin(c.direcao)) * k
  const ba = braco(a, ka)
  const bb = braco(b, kb)
  const impulso = (1.2 * aproxima) / (1 / a.jeito.massa + 1 / b.jeito.massa + ((ba * ba) / a.jeito.massa + (bb * bb) / b.jeito.massa) / INERCIA)
  for (const [c, v, sinal, b2, k] of [[a, va, -1, ba, ka], [b, vb, 1, bb, kb]] as const) {
    const x = v.x + (nx * impulso * sinal) / c.jeito.massa
    const z = v.z + (nz * impulso * sinal) / c.jeito.massa
    c.u = x * Math.sin(c.direcao) + z * Math.cos(c.direcao)
    c.v = x * Math.cos(c.direcao) - z * Math.sin(c.direcao)
    // Pegou na ponta do carro: ele gira. Se foi a traseira, ela solta
    const giro = (sinal * impulso * b2) / (INERCIA * c.jeito.massa)
    c.giro += limitar(giro, -1.6, 1.6)
    if (k < -0.6 && Math.abs(c.u) > 11) c.solto = Math.min(1, Math.max(c.solto, (Math.abs(giro) - 0.18) * 4))
  }
  return aproxima
}
