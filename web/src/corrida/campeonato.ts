// Campeonato: uma corrida em cada pista, com pontos somados e guardados no aparelho.
import type { Nivel } from './corrida'
import { guardou } from './mudancas'

/** Pontos por lugar na chegada de cada etapa. */
export const PONTOS_DA_ETAPA = [25, 18, 15, 12, 10, 8]

export interface Campeonato {
  nivel: Nivel
  /** Ordem de chegada de cada etapa já corrida, do primeiro ao último. */
  etapas: string[][]
}

export const novoCampeonato = (nivel: Nivel): Campeonato => ({ nivel, etapas: [] })

/** Do líder ao último. No empate, vale quem teve o melhor resultado em uma etapa e, depois, quem foi melhor na última. */
export function tabela({ etapas }: Campeonato, nomes: string[]) {
  const linhas = nomes.map((nome) => {
    const lugares = etapas.map((e) => e.indexOf(nome)).filter((l) => l >= 0)
    return { nome, pontos: lugares.reduce((a, l) => a + (PONTOS_DA_ETAPA[l] ?? 0), 0), melhor: Math.min(9, ...lugares), ultimo: lugares.at(-1) ?? 9 }
  })
  return linhas.sort((a, b) => b.pontos - a.pontos || a.melhor - b.melhor || a.ultimo - b.ultimo)
}

const CHAVE = 'corrida-realista:campeonato'
let memoria: Campeonato | null = null

/** O aparelho recebeu outro jogo salvo: lê de novo. */
export const esquecerCampeonato = () => void (memoria = null)

export function lerCampeonato(): Campeonato | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Campeonato | null
    if (c && Array.isArray(c.etapas) && ['facil', 'medio', 'dificil'].includes(c.nivel)) memoria = c
  } catch {
    // Navegador sem armazenamento: vale só enquanto a página estiver aberta
  }
  return memoria
}

export function guardarCampeonato(c: Campeonato | null) {
  memoria = c
  try {
    if (c) localStorage.setItem(CHAVE, JSON.stringify(c))
    else localStorage.removeItem(CHAVE)
  } catch {
    // Sem armazenamento: fica na memória
  }
  guardou()
}
