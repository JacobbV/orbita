// Perfil do piloto, guardado só no aparelho: apelido, número, cor e o que ele já fez.

import { guardou } from './mudancas'

export interface Perfil {
  /** Apelido. Vazio, o jogo chama de "Você". */
  nome: string
  numero: number
  /** Posição em `CORES_DO_PILOTO`. */
  cor: number
  pontos: number
  corridas: number
  vitorias: number
  podios: number
  titulos: number
}

export const CORES_DO_PILOTO = ['#ff5a1f', '#22d3ee', '#ffd21f', '#e11d48', '#4ade80', '#f4f1e8'] as const
export const LETRAS_DO_NOME = 16

/** Pontos que faltam para sair de cada nível: cada um pede 500 a mais que o anterior. */
const DEGRAU = 500
export function nivelDe(pontos: number) {
  let nivel = 1
  let resto = Math.max(0, pontos)
  while (resto >= DEGRAU * (nivel + 1)) resto -= DEGRAU * ++nivel
  const total = DEGRAU * (nivel + 1)
  return { nivel, falta: total - resto, parte: resto / total }
}

export function limpar(p: Partial<Perfil>): Perfil {
  const inteiro = (n: unknown, max = 1e9) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0)
  return {
    nome: String(p.nome ?? '').replace(/\s+/g, ' ').trim().slice(0, LETRAS_DO_NOME),
    numero: p.numero === undefined ? 27 : inteiro(p.numero, 99),
    cor: inteiro(p.cor, CORES_DO_PILOTO.length - 1),
    pontos: inteiro(p.pontos),
    corridas: inteiro(p.corridas),
    vitorias: inteiro(p.vitorias),
    podios: inteiro(p.podios),
    titulos: inteiro(p.titulos),
  }
}

/** Soma uma corrida terminada. */
export const comCorrida = (p: Perfil, lugar: number, pontos: number): Perfil => ({
  ...p,
  pontos: p.pontos + pontos,
  corridas: p.corridas + 1,
  vitorias: p.vitorias + (lugar === 1 ? 1 : 0),
  podios: p.podios + (lugar <= 3 ? 1 : 0),
})

const CHAVE = 'corrida-realista:perfil'
let memoria: Perfil | null = null

/** `antigas`: corridas guardadas antes de existir perfil, para ninguém começar do zero. */
export function lerPerfil(antigas: () => { lugar: number; pontos: number }[] = () => []): Perfil {
  if (memoria) return memoria
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Partial<Perfil> | null
    if (p) return (memoria = limpar(p))
  } catch {
    // Navegador sem armazenamento: vale só enquanto a página estiver aberta
  }
  return (memoria = antigas().reduce((p, c) => comCorrida(p, c.lugar, c.pontos), limpar({})))
}

export function guardarPerfil(p: Perfil) {
  memoria = limpar(p)
  try {
    localStorage.setItem(CHAVE, JSON.stringify(memoria))
  } catch {
    // Sem armazenamento: fica na memória
  }
  guardou()
  return memoria
}
/** O aparelho recebeu outro jogo salvo: lê de novo. */
export const esquecerPerfil = () => void (memoria = null)
