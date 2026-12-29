// As pistas do jogo: traçado, nome e o clima de cada uma.
import { arredondar, criarPista, SERRA, type Pista } from './pista'

export interface Tema {
  relevo: { ondas: number; morros: number }
  /** Direção de onde vem a luz do sol ou da lua. */
  sol: [number, number, number]
  corDoSol: number
  forcaDoSol: number
  luz: { ceu: number; chao: number; forca: number }
  /** Quanto o céu ilumina e reflete na pintura. */
  reflexo: number
  neblina: { cor: number; perto: number; longe: number }
  ceu: { horizonte: number[]; meio: number[]; alto: number[]; brilho: number[]; disco: number[]; nuvem: number[]; estrelas: number }
  chao: { fundo: string; matiz: number; seco: number; verde: number; longe: number }
  plantas: { quais: 'mata' | 'caatinga'; arvores: number; capim: number }
  /** Pista à noite, com postes, prédios e faróis. */
  noite: boolean
}

export interface Circuito {
  id: 'serra' | 'sertao' | 'cidade'
  nome: string
  sobre: string
  pista: Pista
  tema: Tema
}

const TARDE: Tema = {
  relevo: { ondas: 1, morros: 95 },
  sol: [-0.5, 0.27, 0.82],
  corDoSol: 0xffc98a,
  forcaDoSol: 3.4,
  luz: { ceu: 0xe8cdb8, chao: 0x6b5a3c, forca: 1.5 },
  reflexo: 1,
  neblina: { cor: 0xd0935f, perto: 140, longe: 1250 },
  ceu: {
    horizonte: [0.8, 0.38, 0.15],
    meio: [0.42, 0.36, 0.38],
    alto: [0.1, 0.19, 0.38],
    brilho: [1, 0.42, 0.1],
    disco: [6, 5, 3.6],
    nuvem: [0.85, 0.48, 0.32],
    estrelas: 0,
  },
  chao: { fundo: '#6f8242', matiz: 62, seco: 0xe0c08a, verde: 0xb5b47c, longe: 0x6f7550 },
  plantas: { quais: 'mata', arvores: 2600, capim: 7000 },
  noite: false,
}

const DIA: Tema = {
  relevo: { ondas: 0.7, morros: 60 },
  sol: [-0.45, 0.8, 0.4],
  corDoSol: 0xfff1d6,
  forcaDoSol: 3.6,
  luz: { ceu: 0xcfe2f5, chao: 0x9a6a45, forca: 1.4 },
  reflexo: 0.9,
  neblina: { cor: 0xb9cbd6, perto: 220, longe: 1450 },
  ceu: {
    horizonte: [0.56, 0.68, 0.76],
    meio: [0.26, 0.47, 0.72],
    alto: [0.07, 0.22, 0.52],
    brilho: [0.5, 0.45, 0.3],
    disco: [8, 7.6, 6.6],
    nuvem: [1, 1, 1],
    estrelas: 0,
  },
  chao: { fundo: '#a08264', matiz: 28, seco: 0xecd0ac, verde: 0xc9b48e, longe: 0xa89070 },
  plantas: { quais: 'caatinga', arvores: 1500, capim: 3600 },
  noite: false,
}

const NOITE: Tema = {
  relevo: { ondas: 0.25, morros: 30 },
  sol: [0.45, 0.6, 0.5],
  corDoSol: 0x9db4e8,
  forcaDoSol: 0.7,
  luz: { ceu: 0x7f8fc4, chao: 0x5a5048, forca: 1.7 },
  reflexo: 1.6,
  neblina: { cor: 0x141a33, perto: 160, longe: 1100 },
  ceu: {
    horizonte: [0.13, 0.12, 0.2],
    meio: [0.03, 0.04, 0.1],
    alto: [0.006, 0.01, 0.035],
    brilho: [0.1, 0.12, 0.2],
    disco: [3, 3.1, 3.4],
    nuvem: [0.08, 0.08, 0.13],
    estrelas: 1,
  },
  chao: { fundo: '#5c6b45', matiz: 70, seco: 0x8f8c80, verde: 0x808a70, longe: 0x5a6058 },
  plantas: { quais: 'mata', arvores: 420, capim: 2200 },
  noite: true,
}

export const CIRCUITOS: readonly Circuito[] = [
  { id: 'serra', nome: 'Autódromo da Serra', sobre: 'Fim de tarde, curvas em S', pista: SERRA, tema: TARDE },
  {
    id: 'sertao',
    nome: 'Circuito do Sertão',
    sobre: 'Sol alto, retas longas e rápidas',
    pista: criarPista(
      arredondar([
        [0, -330, 95], [0, 540, 100], [270, 650, 95], [430, 430, 75], [650, 590, 85], [930, 450, 120],
        [880, 70, 100], [610, 160, 80], [470, -110, 90], [700, -330, 75], [430, -520, 100],
      ]),
    ),
    tema: DIA,
  },
  {
    id: 'cidade',
    nome: 'Circuito da Cidade',
    sobre: 'Noite, curvas fechadas entre prédios',
    pista: criarPista(
      arredondar([
        [0, -210, 55], [0, 320, 50], [225, 320, 48], [235, 150, 48], [430, 140, 48], [430, 400, 60],
        [650, 400, 60], [700, -40, 60], [450, -50, 48], [440, -220, 50],
      ]),
    ),
    tema: NOITE,
  },
]
