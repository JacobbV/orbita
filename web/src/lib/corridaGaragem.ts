// Garagem da Corrida Orbital: nível de piloto, medalhas, compras e melhorias.
// Os preços e as travas são conferidos no banco (migration corrida_garagem).
import { ATRIBUTOS, PISTAS, PRECO_DA_MELHORIA, type Atributo, type CarroDaCorrida, type CarroId, type Melhorias, type PistaId } from './corrida'
import { supabase } from './supabase'

/** Pontos de piloto (somados a cada corrida) para chegar a cada nível. */
export const PONTOS_DO_NIVEL = [0, 3000, 8000, 15000, 25000, 40000] as const
export const MOEDAS_POR_DIA = 3

export function nivelDoPiloto(pontos: number): { nivel: number; faltam: number | null } {
  let nivel = 1
  while (nivel < PONTOS_DO_NIVEL.length && pontos >= PONTOS_DO_NIVEL[nivel]!) nivel++
  const proximo = PONTOS_DO_NIVEL[nivel]
  return { nivel, faltam: proximo === undefined ? null : proximo - pontos }
}

export interface Garagem {
  pontos: number
  corridas: number
  /** Melhor lugar (1 a 3) em cada pista. */
  medalhas: Partial<Record<PistaId, number>>
  comprados: string[]
  moedas: number
  moedasHoje: number
}

export const GARAGEM_VAZIA: Garagem = { pontos: 0, corridas: 0, medalhas: {}, comprados: [], moedas: 0, moedasHoje: 0 }

export const itemDoCarro = (id: CarroId) => `carro:${id}`
export const itemDaMelhoria = (id: CarroId, atributo: Atributo, degrau: number) => `melhoria:${id}:${atributo}:${degrau}`

export const temCarro = (g: Garagem, c: CarroDaCorrida) => c.preco === 0 || g.comprados.includes(itemDoCarro(c.id))

export function melhoriasDe(g: Garagem, id: CarroId): Melhorias {
  const m = { velocidade: 0, aceleracao: 0, curva: 0, frenagem: 0 }
  for (const a of ATRIBUTOS) while (m[a] < PRECO_DA_MELHORIA.length && g.comprados.includes(itemDaMelhoria(id, a, m[a] + 1))) m[a]++
  return m
}

export const ouros = (g: Garagem) => Object.values(g.medalhas).filter((l) => l === 1).length

/** O que ainda falta para poder comprar o carro, ou null. */
export function travaDoCarro(g: Garagem, c: CarroDaCorrida): string | null {
  const falta: string[] = []
  if (nivelDoPiloto(g.pontos).nivel < c.nivelMinimo) falta.push(`nível de piloto ${c.nivelMinimo}`)
  if (ouros(g) < c.ouros) falta.push(`${c.ouros} medalhas de ouro`)
  return falta.length ? `Precisa de ${falta.join(' e ')}` : null
}

export const pistaAberta = (g: Garagem, pista: PistaId) => nivelDoPiloto(g.pontos).nivel >= PISTAS[pista].nivelDePiloto

interface LinhaDaGaragem {
  pontos: number
  corridas: number
  medalhas: Partial<Record<PistaId, number>>
  comprados: string[]
  moedas: number
  moedas_hoje: number
}
const ler = (l: LinhaDaGaragem): Garagem => ({ pontos: l.pontos, corridas: l.corridas, medalhas: l.medalhas, comprados: l.comprados, moedas: l.moedas, moedasHoje: l.moedas_hoje })

export async function carregarGaragem(): Promise<Garagem> {
  const { data, error } = await supabase().rpc('corrida_garagem')
  if (error) throw error
  return ler(data as unknown as LinhaDaGaragem)
}

export async function comprarNaGaragem(item: string): Promise<Garagem> {
  const { data, error } = await supabase().rpc('corrida_comprar', { p_item: item })
  if (error) throw error
  return ler(data as unknown as LinhaDaGaragem)
}

export async function registrarCorrida(pista: PistaId, lugar: number, pontos: number): Promise<{ ganhouMoeda: boolean; garagem: Garagem }> {
  const { data, error } = await supabase().rpc('corrida_terminar', { p_pista: pista, p_lugar: lugar, p_pontos: pontos })
  if (error) throw error
  const r = data as unknown as { ganhou_moeda: boolean; garagem: LinhaDaGaragem }
  return { ganhouMoeda: r.ganhou_moeda, garagem: ler(r.garagem) }
}
