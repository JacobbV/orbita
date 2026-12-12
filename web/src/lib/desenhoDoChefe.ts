import { arteDoChefe, CORES_DOS_CHEFES } from '../arte/chefes'
import { CORES_DO_CHEFE, LINHAS_DO_CHEFE } from './pixelArt/cenas/chefeRoxo'

export interface Retangulo {
  x: number
  y: number
  w: number
  cor: string
}

export interface Desenho {
  lado: number
  retangulos: Retangulo[]
}

/** Retângulos de 1 pixel de altura por cor (o SVG fica pequeno e nítido em qualquer escala). */
function montarRetangulos(linhas: string[], cores: Record<string, string>): Retangulo[] {
  return linhas.flatMap((linha, y) => {
    const saida: Retangulo[] = []
    let x = 0
    while (x < linha.length) {
      const ch = linha[x] ?? '.'
      let fim = x + 1
      while (fim < linha.length && linha[fim] === ch) fim++
      const cor = cores[ch]
      if (cor) saida.push({ x, y, w: fim - x, cor })
      x = fim
    }
    return saida
  })
}

const DESENHO_PADRAO: Desenho = { lado: 32, retangulos: montarRetangulos(LINHAS_DO_CHEFE, CORES_DO_CHEFE) }
const GUARDADOS = new Map<string, Desenho>()

/** Desenho do chefe pelo nome (guarda o resultado para não refazer a cada tela). */
export function desenhoDoChefe(nome: string | undefined): Desenho {
  const arte = nome ? arteDoChefe(nome) : null
  if (!arte) return DESENHO_PADRAO
  let pronto = GUARDADOS.get(arte.chave)
  if (!pronto) {
    pronto = { lado: arte.linhas.length, retangulos: montarRetangulos(arte.linhas, CORES_DOS_CHEFES) }
    GUARDADOS.set(arte.chave, pronto)
  }
  return pronto
}
