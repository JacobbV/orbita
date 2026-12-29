// As pistas do jogo: traçado, nome e o clima de cada uma.
import type { Filme } from './cinema'
import { CLIMAS, type Chuva } from './clima'
import { arredondar, criarPista, SERRA, type Pista } from './pista'

export interface Tema {
  /** `mar`: a partir deste x, para a direita de quem olha do alto, o chão desce até a água. */
  relevo: { ondas: number; morros: number; mar?: number }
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
  plantas: { quais: 'mata' | 'caatinga' | 'coqueiros'; arvores: number; capim: number }
  /** Pista à noite, com postes, prédios e faróis. */
  noite: boolean
  /** Quanto chove. Só em pista plana, por causa do reflexo. */
  chuva: Chuva
  filme: Filme
}

export interface Circuito {
  /** Nome em que os recordes ficam guardados, quando não é o da pista. */
  recorde?: string
  id: 'serra' | 'sertao' | 'cidade' | 'litoral' | 'neblina'
  nome: string
  /** Terra do mundo do jogo onde a pista fica. */
  terra: string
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
  chuva: 0,
  filme: { clarao: [0.22, 0.6, 1.1], sombras: [0.47, 0.5, 0.56], luzes: [0.57, 0.52, 0.45], contraste: 0.25, saturacao: 1 },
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
  chuva: 0,
  filme: { clarao: [0.12, 0.5, 1.4], sombras: [0.52, 0.5, 0.5], luzes: [0.56, 0.52, 0.45], contraste: 0.3, saturacao: 0.95 },
}

const NOITE: Tema = {
  relevo: { ondas: 0, morros: 30 },
  // Nuvem carregada: não há lua. Quem ilumina são os postes, os prédios e os faróis
  sol: [0.45, 0.6, 0.5],
  corDoSol: 0x9db4e8,
  forcaDoSol: 0,
  luz: { ceu: 0x7f8fc4, chao: 0x5a5048, forca: 1.75 },
  reflexo: 1.6,
  neblina: { cor: 0x141a2e, perto: 60, longe: 760 },
  ceu: {
    horizonte: [0.13, 0.12, 0.2],
    meio: [0.03, 0.04, 0.1],
    alto: [0.006, 0.01, 0.035],
    brilho: [0, 0, 0],
    disco: [0, 0, 0],
    nuvem: [0.1, 0.1, 0.15],
    estrelas: 0,
  },
  chao: { fundo: '#5c6b45', matiz: 70, seco: 0x8f8c80, verde: 0x808a70, longe: 0x5a6058 },
  plantas: { quais: 'mata', arvores: 420, capim: 2200 },
  noite: true,
  chuva: 2,
  filme: { clarao: [0.26, 0.6, 1], sombras: [0.45, 0.51, 0.57], luzes: [0.55, 0.52, 0.48], contraste: 0.45, saturacao: 1.12 },
}

const PRAIA: Tema = {
  relevo: { ondas: 0.35, morros: 34, mar: -48 },
  sol: [-0.72, 0.42, 0.5],
  corDoSol: 0xffe6bd,
  forcaDoSol: 3.7,
  luz: { ceu: 0xc8e4f7, chao: 0xb39a72, forca: 1.4 },
  reflexo: 1,
  neblina: { cor: 0xbfd6e2, perto: 260, longe: 1550 },
  ceu: {
    horizonte: [0.66, 0.78, 0.84],
    meio: [0.22, 0.5, 0.78],
    alto: [0.05, 0.22, 0.55],
    brilho: [0.7, 0.55, 0.32],
    disco: [8, 7.2, 5.8],
    nuvem: [1, 0.98, 0.94],
    estrelas: 0,
  },
  chao: { fundo: '#a59a62', matiz: 52, seco: 0xf0deb4, verde: 0xb4c283, longe: 0x8fa365 },
  plantas: { quais: 'coqueiros', arvores: 1500, capim: 3800 },
  noite: false,
  chuva: 0,
  filme: { clarao: [0.16, 0.6, 1.3], sombras: [0.47, 0.51, 0.55], luzes: [0.55, 0.52, 0.46], contraste: 0.3, saturacao: 1.05 },
}

const MANHA: Tema = {
  relevo: { ondas: 1.5, morros: 120 },
  sol: [0.62, 0.3, -0.5],
  corDoSol: 0xffe2c0,
  forcaDoSol: 1.5,
  luz: { ceu: 0xcdd6de, chao: 0x5d6552, forca: 2.2 },
  reflexo: 0.9,
  neblina: { cor: 0xb9c3c6, perto: 25, longe: 430 },
  ceu: {
    horizonte: [0.52, 0.57, 0.59],
    meio: [0.47, 0.53, 0.57],
    alto: [0.34, 0.42, 0.5],
    brilho: [0.55, 0.42, 0.26],
    disco: [2.4, 2.1, 1.6],
    nuvem: [0.66, 0.68, 0.7],
    estrelas: 0,
  },
  chao: { fundo: '#56703c', matiz: 82, seco: 0xb2b890, verde: 0x93a878, longe: 0x64784f },
  plantas: { quais: 'mata', arvores: 3600, capim: 6500 },
  noite: false,
  chuva: 0,
  filme: { clarao: [0.22, 0.8, 1.25], sombras: [0.47, 0.51, 0.54], luzes: [0.54, 0.51, 0.47], contraste: 0.3, saturacao: 0.88 },
}

/** Noite limpa: a lua baixa ilumina de verdade e aparece no céu. */
const LUAR: Tema = {
  ...NOITE,
  sol: [0.55, 0.36, 0.75],
  corDoSol: 0xb9c9f2,
  forcaDoSol: 0.75,
  luz: { ...NOITE.luz, forca: 1.35 },
  neblina: { cor: 0x12162a, perto: 160, longe: 1250 },
  ceu: { ...NOITE.ceu, brilho: [0.1, 0.12, 0.2], disco: [3, 3.1, 3.4], nuvem: [0.05, 0.055, 0.09], estrelas: 1 },
  chuva: 0,
}
const NOITES: readonly Tema[] = [
  LUAR,
  { ...NOITE, chuva: 1, neblina: { ...NOITE.neblina, perto: 90, longe: 980 } },
  NOITE,
  { ...NOITE, chuva: 3, neblina: { cor: 0x1b2136, perto: 25, longe: 470 }, ceu: { ...NOITE.ceu, nuvem: [0.055, 0.06, 0.1] } },
]

const cidade = (chuva: Chuva): Circuito => ({
  id: 'cidade',
  nome: 'Circuito da Cidade',
  terra: 'Neonar',
  sobre: ['Noite de lua, asfalto seco', 'Noite de garoa, asfalto úmido', 'Noite de chuva, asfalto escorrega', 'Temporal: cuidado com as poças'][chuva]!,
  // A chuva média é a da pista original: o recorde dela continua valendo
  ...(chuva === 2 ? {} : { recorde: `cidade-${CLIMAS[chuva].id}` }),
  pista: criarPista(
    arredondar([
      [0, -210, 55], [0, 320, 50], [225, 320, 48], [235, 150, 48], [430, 140, 48], [430, 400, 60],
      [650, 400, 60], [700, -40, 60], [450, -50, 48], [440, -220, 50],
    ]),
    [],
    chuva,
  ),
  tema: NOITES[chuva]!,
})
const CIDADE = cidade(2)
const prontas: Partial<Record<Chuva, Circuito>> = { 2: CIDADE }

/** Pistas em que dá para escolher o clima. */
export const temClima = (c: Circuito) => c.id === 'cidade'
/** A mesma pista em outro clima. */
export const comClima = (c: Circuito, chuva: Chuva) => (temClima(c) ? (prontas[chuva] ??= cidade(chuva)) : c)

export const CIRCUITOS: readonly Circuito[] = [
  { id: 'serra', nome: 'Autódromo da Serra', terra: 'Cedralta', sobre: 'Fim de tarde, curvas em S', pista: SERRA, tema: TARDE },
  {
    id: 'sertao',
    nome: 'Circuito do Sertão',
    terra: 'Solbraso',
    sobre: 'Sol alto, retas longas e rápidas',
    pista: criarPista(
      arredondar([
        [0, -330, 95], [0, 540, 100], [270, 650, 95], [430, 430, 75], [650, 590, 85], [930, 450, 120],
        [880, 70, 100], [610, 160, 80], [470, -110, 90], [700, -330, 75], [430, -520, 100],
      ]),
      [{ de: 670, ate: 775, quanto: 0.12 }, { de: 2045, ate: 2200, quanto: 0.14 }],
    ),
    tema: DIA,
  },
  CIDADE,
  {
    id: 'litoral',
    nome: 'Circuito do Litoral',
    terra: 'Brisamar',
    sobre: 'Beira-mar, curvas abertas e coqueiros',
    pista: criarPista(
      arredondar([
        [0, -420, 100], [0, 120, 260], [40, 420, 110], [190, 540, 80], [330, 440, 60], [270, 260, 70], [400, 130, 70],
        [560, 220, 80], [680, 60, 90], [560, -170, 90], [390, -130, 70], [290, -340, 80], [150, -520, 80],
      ]),
      [{ de: 845, ate: 935, quanto: 0.11 }, { de: 1930, ate: 2035, quanto: 0.12 }],
    ),
    tema: PRAIA,
  },
  {
    id: 'neblina',
    nome: 'Serra da Neblina',
    terra: 'Nevoal',
    sobre: 'Manhã fechada, sobe e desce',
    pista: criarPista(
      arredondar([
        [0, -300, 70], [0, 220, 60], [150, 320, 60], [130, 480, 55], [300, 570, 70], [430, 430, 60], [370, 280, 55], [520, 180, 60],
        [650, 290, 60], [800, 180, 80], [740, -40, 70], [560, -60, 60], [480, -230, 60], [310, -170, 60], [180, -390, 80],
      ]),
      [{ de: 855, ate: 942, quanto: 0.1 }, { de: 2630, ate: 2738, quanto: 0.12 }],
    ),
    tema: MANHA,
  },
]
