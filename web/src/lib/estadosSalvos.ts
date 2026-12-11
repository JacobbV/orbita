import { PALAVRAS_POR_PARTIDA, PARES_DA_MEMORIA, TAMANHO_DA_GRADE, type CacaPalavras, type NivelDoJogo } from './jogos'
import type { Estado as EstadoDoXadrez, Lance } from './xadrez'
import type { Estado as EstadoDoCastelo } from './castelo'
import type { Estado as EstadoDoCacaBugs } from './cacaBugs'

// O que cada jogo guarda ao salvar, e a leitura de volta. A leitura confere o
// formato: se a partida salva vier estragada, o jogo começa do zero.

export interface SalvoDaMemoria {
  baralho: number[]
  achadas: number[]
  erros: number
  segundos: number
}

export interface SalvoDoCaca {
  jogo: CacaPalavras
  achadas: string[]
  segundos: number
}

export interface SalvoDaForca {
  palavras: string[]
  indice: number
  tentativas: string[]
  pontos: number
  acertos: number
  contada: boolean
}

export interface SalvoDoXadrez {
  estado: EstadoDoXadrez
  ultimo: Lance | null
}

/** Castelo e Caça-bugs guardam o jogo inteiro no começo de cada sala ou tela. */
export interface SalvoDoCastelo {
  estado: EstadoDoCastelo
}

export interface SalvoDoCacaBugs {
  estado: EstadoDoCacaBugs
}

const objeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const numero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const inteiros = (x: unknown): x is number[] => Array.isArray(x) && x.every((n) => Number.isInteger(n) && n >= 0)
const textos = (x: unknown): x is string[] => Array.isArray(x) && x.every((t) => typeof t === 'string')

export function lerMemoria(x: unknown, nivel: NivelDoJogo): SalvoDaMemoria | null {
  if (!objeto(x)) return null
  const { baralho, achadas, erros, segundos } = x
  if (!inteiros(baralho) || !inteiros(achadas) || !numero(erros) || !numero(segundos)) return null
  if (baralho.length !== PARES_DA_MEMORIA[nivel] * 2 || achadas.some((i) => i >= baralho.length)) return null
  return { baralho, achadas, erros, segundos }
}

export function lerCaca(x: unknown, nivel: NivelDoJogo): SalvoDoCaca | null {
  if (!objeto(x) || !objeto(x.jogo) || !textos(x.achadas) || !numero(x.segundos)) return null
  const j = x.jogo
  const tamanho = TAMANHO_DA_GRADE[nivel]
  if (j.tamanho !== tamanho || !Array.isArray(j.grade) || j.grade.length !== tamanho || !j.grade.every((l) => textos(l) && l.length === tamanho)) return null
  if (!Array.isArray(j.palavras) || !j.palavras.every((p) => objeto(p) && typeof p.palavra === 'string' && objeto(p.inicio) && Array.isArray(p.direcao))) return null
  return { jogo: j as unknown as CacaPalavras, achadas: x.achadas, segundos: x.segundos }
}

export function lerForca(x: unknown): SalvoDaForca | null {
  if (!objeto(x) || !textos(x.palavras) || x.palavras.length !== PALAVRAS_POR_PARTIDA || !textos(x.tentativas)) return null
  if (!Number.isInteger(x.indice) || !numero(x.indice) || x.indice >= PALAVRAS_POR_PARTIDA) return null
  if (!numero(x.pontos) || !numero(x.acertos) || typeof x.contada !== 'boolean') return null
  return { palavras: x.palavras, indice: x.indice, tentativas: x.tentativas, pontos: x.pontos, acertos: x.acertos, contada: x.contada }
}

export function lerXadrez(x: unknown): SalvoDoXadrez | null {
  if (!objeto(x) || !objeto(x.estado)) return null
  const e = x.estado
  if (!Array.isArray(e.tabuleiro) || e.tabuleiro.length !== 64 || (e.vez !== 'b' && e.vez !== 'p') || !objeto(e.roques) || !numero(e.lances) || !numero(e.meioLances)) return null
  const pecaOk = (p: unknown) => p === null || (objeto(p) && typeof p.tipo === 'string' && (p.cor === 'b' || p.cor === 'p'))
  if (!e.tabuleiro.every(pecaOk)) return null
  const ultimo = objeto(x.ultimo) && numero(x.ultimo.de) && numero(x.ultimo.para) ? (x.ultimo as unknown as Lance) : null
  return { estado: { ...(e as unknown as EstadoDoXadrez), passant: typeof e.passant === 'number' ? e.passant : null }, ultimo }
}

/** Confere o mínimo de um jogo de ação salvo: posição, vidas, pontos, listas e partida não terminada. */
function lerAcao(x: unknown, listas: string[]): Record<string, unknown> | null {
  if (!objeto(x) || !objeto(x.estado)) return null
  const e = x.estado
  for (const campo of ['tempo', 'x', 'y', 'vidas', 'pontos', 'proximoId', 'derrotados']) if (typeof e[campo] !== 'number' || !Number.isFinite(e[campo])) return null
  for (const campo of listas) if (!Array.isArray(e[campo])) return null
  if (e.fim !== null || (e.vidas as number) <= 0) return null
  return e
}

export function lerCastelo(x: unknown): SalvoDoCastelo | null {
  const e = lerAcao(x, ['inimigos', 'portas', 'coracoes', 'atingidos'])
  return e ? { estado: e as unknown as EstadoDoCastelo } : null
}

export function lerCacaBugs(x: unknown): SalvoDoCacaBugs | null {
  const e = lerAcao(x, ['tiros', 'monstros', 'zonas', 'itens'])
  return e ? { estado: e as unknown as EstadoDoCacaBugs } : null
}

/** Cópia limpa de um jogo de ação para guardar (sem golpe, tiro ou pulo pela metade). */
export function fotoDaAcao<T extends object>(e: T): T {
  const c = JSON.parse(JSON.stringify(e)) as Record<string, unknown>
  c.vx = 0
  c.vy = 0
  if ('golpe' in c) c.golpe = 0
  if ('atingidos' in c) c.atingidos = []
  if ('tiros' in c) c.tiros = []
  if ('escalando' in c) c.escalando = false
  c.aviso = ''
  return c as T
}
