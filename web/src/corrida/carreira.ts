// Carreira: créditos ganhos nas corridas, carros comprados, oficina e pintura. Guardada só no aparelho.
import type { NomeDoEstilo } from './carro3d'
import type { Nivel } from './corrida'
import type { Jeito } from './fisica'
import { guardou } from './mudancas'

/** Preço de cada carro e o nível do piloto que libera a compra. O de preço zero é o primeiro da carreira. */
export const VENDA: Record<NomeDoEstilo, { preco: number; nivel: number }> = {
  hatch: { preco: 0, nivel: 1 },
  suv: { preco: 9000, nivel: 2 },
  esportivo: { preco: 14_000, nivel: 2 },
  seda: { preco: 20_000, nivel: 3 },
  gt: { preco: 28_000, nivel: 4 },
  prototipo: { preco: 60_000, nivel: 6 },
}
const PRIMEIRO: NomeDoEstilo = 'hatch'

/** Serviços da oficina: preço de cada estágio e o que ele entrega. */
export const OFICINA = {
  motor: { nome: 'Motor', precos: [4000, 8000, 15_000], texto: 'mais força e velocidade final' },
  freio: { nome: 'Freio', precos: [2500, 5000, 9000], texto: 'para em menos espaço' },
  pneu: { nome: 'Pneu', precos: [3000, 6000, 11_000], texto: 'segura mais na curva e dura mais' },
} as const
export type Servico = keyof typeof OFICINA
/** O último estágio só para piloto com experiência. */
export const NIVEL_DO_ULTIMO = 5
export const PRECO_DA_PINTURA = 1200

export interface MeuCarro {
  motor: number
  freio: number
  pneu: number
  /** Pinturas compradas. A zero é a de fábrica. */
  pinturas: number[]
  pintura: number
}
export interface Carreira {
  creditos: number
  /** Tudo o que já ganhou, mesmo o que gastou. */
  ganhos: number
  carros: Partial<Record<NomeDoEstilo, MeuCarro>>
  atual: NomeDoEstilo
}

const deFabrica = (): MeuCarro => ({ motor: 0, freio: 0, pneu: 0, pinturas: [0], pintura: 0 })
/** Quem já tinha pontos antes da carreira começa com o que eles valeriam. */
export const novaCarreira = (pontos = 0): Carreira => ({ creditos: pontos * 5, ganhos: pontos * 5, carros: { [PRIMEIRO]: deFabrica() }, atual: PRIMEIRO })

const inteiro = (n: unknown, max = 1e9) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0)
export function limparCarreira(c: Partial<Carreira>): Carreira {
  const carros: Carreira['carros'] = {}
  for (const nome of Object.keys(VENDA) as NomeDoEstilo[]) {
    const m = c.carros?.[nome]
    if (!m && nome !== PRIMEIRO) continue
    const pinturas = [...new Set([0, ...(Array.isArray(m?.pinturas) ? m.pinturas.map((p) => inteiro(p, 99)) : [])])]
    const pintura = inteiro(m?.pintura, 99)
    carros[nome] = { motor: inteiro(m?.motor, 3), freio: inteiro(m?.freio, 3), pneu: inteiro(m?.pneu, 3), pinturas, pintura: pinturas.includes(pintura) ? pintura : 0 }
  }
  return { creditos: inteiro(c.creditos), ganhos: inteiro(c.ganhos), carros, atual: c.atual && carros[c.atual] ? c.atual : PRIMEIRO }
}

const PREMIOS = [3000, 2200, 1700, 1300, 1000, 700]
const POR_NIVEL: Record<Nivel, number> = { facil: 0.8, medio: 1, dificil: 1.5 }
const POR_VOLTA_LIMPA = 100
const DO_CAMPEONATO = [12_000, 7000, 4500, 3000, 2000, 1000]

/** `longa` paga mais porque dura quase o triplo. */
export const premio = (lugar: number, nivel: Nivel, voltasLimpas: number, longa = false) =>
  Math.round(((PREMIOS[lugar - 1] ?? 0) * (longa ? 2.6 : 1) * POR_NIVEL[nivel] + voltasLimpas * POR_VOLTA_LIMPA) / 10) * 10
export const premioDoCampeonato = (lugar: number, nivel: Nivel) => Math.round((DO_CAMPEONATO[lugar - 1] ?? 0) * POR_NIVEL[nivel])

export const receber = (c: Carreira, quanto: number): Carreira => ({ ...c, creditos: c.creditos + quanto, ganhos: c.ganhos + quanto })

/** Por que não dá para comprar, ou nada quando dá. */
export type Falta = { nivel: number } | { creditos: number } | null
const falta = (c: Carreira, preco: number, nivel: number, meuNivel: number): Falta =>
  meuNivel < nivel ? { nivel } : c.creditos < preco ? { creditos: preco - c.creditos } : null

export const faltaParaCarro = (c: Carreira, nome: NomeDoEstilo, meuNivel: number) => falta(c, VENDA[nome].preco, VENDA[nome].nivel, meuNivel)
export function comprarCarro(c: Carreira, nome: NomeDoEstilo, meuNivel: number): Carreira {
  if (c.carros[nome] || faltaParaCarro(c, nome, meuNivel)) return c
  return { ...c, creditos: c.creditos - VENDA[nome].preco, carros: { ...c.carros, [nome]: deFabrica() }, atual: nome }
}

/** Preço do próximo estágio, ou nulo no máximo. */
export const precoDoServico = (m: MeuCarro, qual: Servico) => OFICINA[qual].precos[m[qual]] ?? null
export function faltaParaServico(c: Carreira, nome: NomeDoEstilo, qual: Servico, meuNivel: number): Falta {
  const m = c.carros[nome]
  const preco = m && precoDoServico(m, qual)
  return preco ? falta(c, preco, m[qual] === 2 ? NIVEL_DO_ULTIMO : 1, meuNivel) : null
}
export function melhorar(c: Carreira, nome: NomeDoEstilo, qual: Servico, meuNivel: number): Carreira {
  const m = c.carros[nome]
  const preco = m && precoDoServico(m, qual)
  if (!preco || faltaParaServico(c, nome, qual, meuNivel)) return c
  return { ...c, creditos: c.creditos - preco, carros: { ...c.carros, [nome]: { ...m, [qual]: m[qual] + 1 } } }
}

/** Usa uma pintura do carro; se ainda não tem, compra. */
export function pintar(c: Carreira, nome: NomeDoEstilo, pintura: number): Carreira {
  const m = c.carros[nome]
  if (!m) return c
  const tem = m.pinturas.includes(pintura)
  if (!tem && c.creditos < PRECO_DA_PINTURA) return c
  return { ...c, creditos: c.creditos - (tem ? 0 : PRECO_DA_PINTURA), carros: { ...c.carros, [nome]: { ...m, pinturas: tem ? m.pinturas : [...m.pinturas, pintura], pintura } } }
}

/** O carro como ele anda depois da oficina. */
export const preparar = (j: Jeito, m: MeuCarro | undefined): Jeito =>
  m ? {
    ...j,
    potencia: j.potencia * (1 + 0.045 * m.motor),
    marchas: j.marchas.map((v, i) => v * (1 + (0.012 * m.motor * (i + 1)) / j.marchas.length)),
    freio: j.freio * (1 + 0.03 * m.freio),
    mordida: 1 + 0.03 * m.freio,
    curva: j.curva * (1 + 0.014 * m.pneu),
    gasto: j.gasto * (1 - 0.1 * m.pneu),
  } : j

const CHAVE = 'corrida-realista:carreira'
let memoria: Carreira | null = null
export function lerCarreira(pontos = 0): Carreira {
  if (memoria) return memoria
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Partial<Carreira> | null
    if (c) return (memoria = limparCarreira(c))
  } catch {
    // Navegador sem armazenamento: vale só enquanto a página estiver aberta
  }
  return guardarCarreira(novaCarreira(pontos))
}
export function guardarCarreira(c: Carreira) {
  memoria = limparCarreira(c)
  try {
    localStorage.setItem(CHAVE, JSON.stringify(memoria))
  } catch {
    // Sem armazenamento: fica na memória
  }
  guardou()
  return memoria
}
/** O aparelho recebeu outro jogo salvo: lê de novo. */
export const esquecerCarreira = () => void (memoria = null)
