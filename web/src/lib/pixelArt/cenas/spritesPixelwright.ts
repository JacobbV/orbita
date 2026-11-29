// Objetos de cena desenhados à mão no Pixelwright (projetos "Impostor nave" e "Futebol espacial").
// Cada sprite é uma grade de letras; a letra aponta para a cor da paleta do projeto.
import type { Contexto } from '../canvas'

export type Grade = readonly string[]

const NAVE: Record<string, string> = {
  a: '#1d1922', b: '#252a44', c: '#3a4166', d: '#4a5278', e: '#6c76a6', f: '#a3acd6',
  g: '#9a6414', h: '#d8a028', i: '#ffd25a', j: '#fff0a0',
  k: '#1f6a3a', l: '#2f9a4a', m: '#46c46a', n: '#6fe08a', o: '#a7f3d0', q: '#22d3ee',
}
const BOLA: Record<string, string> = { a: '#1d1922', b: '#9ca3c7', c: '#d7dbea', d: '#ffffff' }
const BANDEIRA: Record<string, string> = { a: '#1d1922', f: '#e0334f', g: '#ff8aa4', h: '#8f96b4', i: '#d7dbea' }

/** Console de tarefa: 0 e 1 piscam (pendente), 2 é a tarefa feita. 20×18. */
export const CONSOLE: Grade[] = [
  [
    '.aaaaaaaaaaaaaaaaaa.',
    '.aeeeeeeeeeeeeeeeea.',
    '.aeeeeeeeeeeeeeeeea.',
    '.afaaaaaaaaaaaaaada.',
    '.afabbbbbbbbbbbbada.',
    '.adabjjjjjjjjjjbada.',
    '.adabhhhhhhhhhhbada.',
    '.adabhggggghhhhbada.',
    '.adabhhhhhhhhhhbada.',
    '.adabbbbbbbbbbbbada.',
    '.adaaaaaaaaaaaaaada.',
    '.adddddddddddddddda.',
    '.addqqddiiddmmdddda.',
    '.acccccccccccccccca.',
    '.acccccccccccccccca.',
    '.aaacaaaaaaaaaacaaa.',
    '...aca........aca...',
    '...aaa........aaa...',
  ],
  [
    '.aaaaaaaaaaaaaaaaaa.',
    '.aeeeeeeeeeeeeeeeea.',
    '.aeeeeeeeeeeeeeeeea.',
    '.afaaaaaaaaaaaaaada.',
    '.afabbbbbbbbbbbbada.',
    '.adabjjjjjjjjjjbada.',
    '.adabiiiiiiiiiibada.',
    '.adabihhhhhhhiibada.',
    '.adabiiiiiiiiiibada.',
    '.adabbbbbbbbbbbbada.',
    '.adaaaaaaaaaaaaaada.',
    '.adddddddddddddddda.',
    '.addqqddiiddmmdddda.',
    '.acccccccccccccccca.',
    '.acccccccccccccccca.',
    '.aaacaaaaaaaaaacaaa.',
    '...aca........aca...',
    '...aaa........aaa...',
  ],
  [
    '.aaaaaaaaaaaaaaaaaa.',
    '.aeeeeeeeeeeeeeeeea.',
    '.aeeeeeeeeeeeeeeeea.',
    '.afaaaaaaaaaaaaaada.',
    '.afabbbbbbbbbbbbada.',
    '.adabnnnnnnnonnbada.',
    '.adabllllllolllbada.',
    '.adablllolollllbada.',
    '.adabllllolllllbada.',
    '.adabbbbbbbbbbbbada.',
    '.adaaaaaaaaaaaaaada.',
    '.adddddddddddddddda.',
    '.addqqddiiddmmdddda.',
    '.acccccccccccccccca.',
    '.acccccccccccccccca.',
    '.aaacaaaaaaaaaacaaa.',
    '...aca........aca...',
    '...aaa........aaa...',
  ],
]

/** Mancha de infecção verde, 20×14. */
export const INFECCAO: Grade = [
    '........aaaa........',
    '......aallllaa......',
    '......lloonlll......',
    '.....alnnnnnlla.....',
    '.....allnnnllla.....',
    '...aaallllllllaaa...',
    '.aaloommmmmllllllaa.',
    'allmmmmmmmmmmllnllla',
    'allmmmmmmmmmkkkkkkla',
    'allllmmmmmmlkkkkkkla',
    '.aalllllllllkkkkkka.',
    '...aaallllllllaaa...',
    '......aaaallaa......',
    '.........aaaa.......',
  ]

/** Bola do futebol, 10×10. */
export const BOLA_GRADE: Grade = [
    '...aaaa...',
    '..acccca..',
    '.addccccba',
    'acdccaccba',
    'acccaacbba',
    'acccccbbba',
    'accccbbbba',
    '.abccbbba.',
    '..abbbba..',
    '...aaaa...',
  ]

/** Bandeirinha de escanteio, 2 quadros, 10×16. */
export const BANDEIRINHA: Grade[] = [
  [
    '.aaaa.....',
    '.aiaggaa..',
    '.aiaffggga',
    '.aiaffffaa',
    '.aiafffaa.',
    '.aiafaa...',
    '.aiaa.....',
    '.aia......',
    '.aia......',
    '.aia......',
    '.aia......',
    '.aia......',
    '.aia......',
    'aaaaa.....',
    'ahhha.....',
    'aaaaa.....',
  ],
  [
    '.aaa......',
    '.aiaga....',
    '.aiafgga..',
    '.aiafffgga',
    '.aiaffffaa',
    '.aiaffaa..',
    '.aiaa.....',
    '.aia......',
    '.aia......',
    '.aia......',
    '.aia......',
    '.aia......',
    '.aia......',
    'aaaaa.....',
    'ahhha.....',
    'aaaaa.....',
  ],
]

/** Luminária de parede ao lado da porta das salas acesas, 8×7 (projeto "Escola virtual"). */
export const LUMINARIA: Grade = ['..oooo..', '.ommmmo.', '.olhhlo.', '.olhhlo.', '.owllwo.', '.ommmmo.', '..oooo..']

export const PALETAS = { nave: NAVE, bola: BOLA, bandeira: BANDEIRA, escola: { o: '#1d1922', m: '#6c76a6', w: '#d8a028', l: '#ffd25a', h: '#fff0a0' } as Record<string, string> }

const guardados = new Map<Grade, HTMLCanvasElement>()

/** Pinta a grade em um canvas (uma vez) e devolve para desenhar com drawImage, em escala inteira. */
export function spriteDaGrade(grade: Grade, paleta: Record<string, string>): HTMLCanvasElement {
  const feito = guardados.get(grade)
  if (feito) return feito
  const cv = document.createElement('canvas')
  cv.width = grade[0]!.length
  cv.height = grade.length
  const c = cv.getContext('2d') as Contexto
  grade.forEach((linha, y) =>
    [...linha].forEach((ch, x) => {
      const cor = paleta[ch]
      if (!cor) return
      c.fillStyle = cor
      c.fillRect(x, y, 1, 1)
    }),
  )
  guardados.set(grade, cv)
  return cv
}
