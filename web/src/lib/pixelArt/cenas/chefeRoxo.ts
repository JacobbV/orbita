// Chefão olho roxo desenhado à mão no Pixelwright (32×32), sem imagem gerada por IA.
import type { Contexto } from '../canvas'

export const CORES_DO_CHEFE: Record<string, string> = {
  a: '#1d1922',
  c: '#4a2a8a',
  d: '#7a4ac8',
  e: '#a77af0',
  f: '#d4b8ff',
  i: '#a63a7e',
  k: '#e8e8f8',
  l: '#ffffff',
}

export const LINHAS_DO_CHEFE = [
  '................................',
  '................................',
  '................................',
  '............aaaaaaaa............',
  '.........aeeeeeedddaaaa.........',
  '.......fffffeeeeeeedddaaa.......',
  '.....fffffffffeeeeeeedddaa......',
  '....fffffffffffeeeeeeedddda.....',
  '....fffffffffaaaaaaeeeddddda....',
  '...eeffffffaakkkkkkaaeedddda....',
  '...eeeeffaakkkkkfffkkaaddddda...',
  '...eeeeeakkkkkffiiiffkkadddda...',
  '..adeeeeakkkkkfllaaifkkaddddda..',
  '..adeeeakkkkkfiiaaaaifkkacddda..',
  '..addeeakkkkkfiiaaaaifkkaccdda..',
  '..addddakkkkkfiiaaaaifkkacccda..',
  '..addddakkkkkfiiaaaaifkkacccda..',
  '...addddakkkkkfiiaaifkkaccccc...',
  '...addddakkkkkffiiiffkkaccccc...',
  '....addddaakkkkkfffkkaacccccc...',
  '....addddddaakkkkkkaaccccccc....',
  '.....adddddccaaaaaaccccccccc....',
  '......aaddddccccccccccccccc.....',
  '.......aaadddccccccccccccc......',
  '.........aaaadddccccccc.........',
  '...adda...addaaaaaacca...acca...',
  '...adda...adda....acca...acca...',
  '...adda...adda....acca...acca...',
  '...adda...adda....acca...acca...',
  '...adda...adda....acca...acca...',
  '...aaaa...adda....acca...aaaa...',
  '..........aaaa....aaaa..........',
]

let pronto: HTMLCanvasElement | null = null

/** Sprite do chefão já pintado em um canvas 32×32 (criado uma vez). */
export function spriteDoChefe(): HTMLCanvasElement {
  if (pronto) return pronto
  const cv = document.createElement('canvas')
  cv.width = 32
  cv.height = 32
  const c = cv.getContext('2d') as Contexto
  LINHAS_DO_CHEFE.forEach((linha, y) =>
    [...linha].forEach((ch, x) => {
      const cor = CORES_DO_CHEFE[ch]
      if (!cor) return
      c.fillStyle = cor
      c.fillRect(x, y, 1, 1)
    }),
  )
  pronto = cv
  return cv
}
