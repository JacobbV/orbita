// =============================================================================
// Arte das medalhas do Órbita: pixel art original, todos os direitos reservados
// (veja LICENCA-ARTE.md). Cada medalha é uma fita com um medalhão redondo e um
// ícone de 6×6 no meio, numa grade de 18×22 com contorno escuro automático.
// =============================================================================

export const LARGURA_MEDALHA = 18
export const ALTURA_MEDALHA = 22

const CONTORNO = '#0b0e1c'

interface Estilo {
  formato?: Formato
  /** Série do Python: pose da cobra desenhada no lugar do ícone. */
  cobra?: keyof typeof COBRAS
  /** Séries das outras linguagens: mascote desenhado no lugar do ícone. */
  mascote?: keyof typeof MASCOTES
  /** Cores das duas pontas da fita. */
  fita: [string, string]
  /** Metal: borda, miolo e brilho. */
  metal: [string, string, string]
  icone: string
  /** 6 linhas de 6 caracteres: "#" pinta, "." deixa o metal. */
  desenho: readonly string[]
}

const ICONES = {
  numeroUm: ['..##..', '.###..', '..##..', '..##..', '..##..', '.####.'],
  chama: ['..#...', '..##..', '.###.#', '.#####', '######', '.####.'],
  confere: ['......', '.....#', '....##', '#..##.', '####..', '.##...'],
  estrela: ['..##..', '..##..', '######', '.####.', '.####.', '##..##'],
  codigo: ['######', '#....#', '#....#', '######', '..##..', '.####.'],
  inseto: ['#.##.#', '.####.', '######', '.####.', '######', '#....#'],
  lacos: ['.####.', '#....#', '#.##.#', '#.#..#', '#.###.', '.#....'],
  alfinete: ['.####.', '##..##', '##..##', '.####.', '..##..', '..##..'],
  raio: ['...##.', '..##..', '.####.', '..##..', '.##...', '.#....'],
  trofeu: ['######', '#.##.#', '.####.', '..##..', '..##..', '.####.'],
  terminal: ['#.....', '.#....', '..#...', '.#....', '#.####', '......'],
  dez: ['#..##.', '#.#..#', '#.#..#', '#.#..#', '#.#..#', '#..##.'],
  foguete: ['..##..', '.####.', '######', '..##..', '..##..', '..##..'],
  camiseta: ['##..##', '######', '.####.', '.####.', '.####.', '.####.'],
  coroa: ['..##..', '..##..', '......', '##..##', '##..##', '......'],
  joia: ['.####.', '#.##.#', '######', '.####.', '..##..', '......'],
  chaves: ['.#..#.', '.#..#.', '#....#', '.#..#.', '.#..#.', '......'],
  espada: ['....##', '...###', '#.###.', '.###..', '.##...', '#.#...'],
} as const

/** Formato do medalhão: redondo (estudo), losango (código) ou escudo (especiais). */
type Formato = 'circulo' | 'losango' | 'escudo'

const ESTILOS: Record<string, Estilo> = {
  // Estudo: medalhão redondo
  'primeira-aula': { fita: ['#22d3ee', '#0e7490'], metal: ['#155e75', '#67e8f9', '#ecfeff'], icone: '#083344', desenho: ICONES.numeroUm },
  maratonista: { fita: ['#fb923c', '#c2410c'], metal: ['#9a3412', '#fdba74', '#fff7ed'], icone: '#7c2d12', desenho: ICONES.chama },
  'unidade-completa': { fita: ['#a78bfa', '#6d28d9'], metal: ['#5b21b6', '#c4b5fd', '#f5f3ff'], icone: '#2e1065', desenho: ICONES.confere },
  destaque: { fita: ['#f87171', '#b91c1c'], metal: ['#a16207', '#facc15', '#fefce8'], icone: '#713f12', desenho: ICONES.estrela },
  explorador: { fita: ['#2dd4bf', '#0f766e'], metal: ['#115e59', '#5eead4', '#f0fdfa'], icone: '#042f2e', desenho: ICONES.alfinete },
  incansavel: { fita: ['#fbbf24', '#b45309'], metal: ['#92400e', '#fcd34d', '#fffbeb'], icone: '#451a03', desenho: ICONES.raio },
  // Laboratório: losango
  'primeiro-codigo': { formato: 'losango', fita: ['#4ade80', '#15803d'], metal: ['#166534', '#86efac', '#f0fdf4'], icone: '#052e16', desenho: ICONES.terminal },
  'nota-dez': { formato: 'losango', fita: ['#a3e635', '#4d7c0f'], metal: ['#3f6212', '#bef264', '#f7fee7'], icone: '#1a2e05', desenho: ICONES.dez },
  'cacador-de-bugs': { formato: 'losango', fita: ['#f472b6', '#be185d'], metal: ['#9d174d', '#f9a8d4', '#fdf2f8'], icone: '#500724', desenho: ICONES.inseto },
  'mestre-dos-lacos': { formato: 'losango', fita: ['#38bdf8', '#0369a1'], metal: ['#075985', '#7dd3fc', '#f0f9ff'], icone: '#082f49', desenho: ICONES.lacos },
  'programador-de-bordo': { formato: 'losango', fita: ['#60a5fa', '#1d4ed8'], metal: ['#1e40af', '#93c5fd', '#eff6ff'], icone: '#172554', desenho: ICONES.codigo },
  // Série da cobra (Python): medalhão redondo com uma cobra original dentro, cada uma com uma pose
  cobrinha: { cobra: 'filhote', fita: ['#facc15', '#a16207'], metal: ['#047857', '#d1fae5', '#ecfdf5'], icone: '#022c22', desenho: ICONES.estrela },
  'ninho-de-cobras': { cobra: 'ninho', fita: ['#d6a36a', '#7c4a1e'], metal: ['#7c4a1e', '#e7c9a0', '#fdf6ec'], icone: '#3b2410', desenho: ICONES.estrela },
  'cobra-criada': { cobra: 'enrolada', fita: ['#22c55e', '#14532d'], metal: ['#a16207', '#fde047', '#fefce8'], icone: '#422006', desenho: ICONES.estrela },
  'encantador-de-serpentes': { cobra: 'cesto', fita: ['#c084fc', '#7e22ce'], metal: ['#6b21a8', '#e9d5ff', '#faf5ff'], icone: '#3b0764', desenho: ICONES.estrela },
  // Série do vaga-lume (JavaScript): o código que acende a página
  'vaga-lume': { mascote: 'vagalume', fita: ['#fde047', '#a16207'], metal: ['#3f3f46', '#e4e4e7', '#fafafa'], icone: '#18181b', desenho: ICONES.estrela },
  'pote-de-vaga-lumes': { mascote: 'pote', fita: ['#fde047', '#1d4ed8'], metal: ['#1e3a8a', '#bfdbfe', '#eff6ff'], icone: '#172554', desenho: ICONES.estrela },
  'lanterna-viva': { mascote: 'lanterna', fita: ['#facc15', '#ca8a04'], metal: ['#a16207', '#fde047', '#fefce8'], icone: '#422006', desenho: ICONES.estrela },
  'noite-de-vaga-lumes': { mascote: 'noite', fita: ['#fde047', '#312e81'], metal: ['#1e1b4b', '#3730a3', '#a5b4fc'], icone: '#e0e7ff', desenho: ICONES.estrela },
  // Série do joão-de-barro (HTML e CSS): o passarinho que constrói a própria casa
  'joao-de-barro': { mascote: 'passaro', fita: ['#fb923c', '#9a3412'], metal: ['#0369a1', '#bae6fd', '#f0f9ff'], icone: '#1c1917', desenho: ICONES.estrela },
  'casa-de-barro': { mascote: 'casa', fita: ['#d6a36a', '#7c4a1e'], metal: ['#7c4a1e', '#e7c9a0', '#fdf6ec'], icone: '#1c1917', desenho: ICONES.estrela },
  'mestre-de-obras': { mascote: 'obra', fita: ['#f97316', '#14532d'], metal: ['#a16207', '#fde047', '#fefce8'], icone: '#1c1917', desenho: ICONES.estrela },
  'casa-pintada': { mascote: 'pintada', fita: ['#f472b6', '#22d3ee'], metal: ['#0e7490', '#cffafe', '#ecfeff'], icone: '#1c1917', desenho: ICONES.estrela },
  // Especiais: escudo
  'disciplina-completa': { formato: 'escudo', fita: ['#e879f9', '#a21caf'], metal: ['#a16207', '#facc15', '#fefce8'], icone: '#713f12', desenho: ICONES.trofeu },
  estilista: { formato: 'escudo', fita: ['#fb7185', '#be123c'], metal: ['#9f1239', '#fda4af', '#fff1f2'], icone: '#4c0519', desenho: ICONES.camiseta },
  'destaque-triplo': { formato: 'escudo', fita: ['#f87171', '#b91c1c'], metal: ['#854d0e', '#fde047', '#fefce8'], icone: '#713f12', desenho: ICONES.coroa },
  'estrela-em-ascensao': { formato: 'escudo', fita: ['#818cf8', '#4338ca'], metal: ['#3730a3', '#a5b4fc', '#eef2ff'], icone: '#1e1b4b', desenho: ICONES.foguete },
  poliglota: { formato: 'escudo', fita: ['#fbbf24', '#7c3aed'], metal: ['#4c1d95', '#ddd6fe', '#f5f3ff'], icone: '#2e1065', desenho: ICONES.chaves },
  colecionador: { formato: 'escudo', fita: ['#34d399', '#047857'], metal: ['#065f46', '#6ee7b7', '#ecfdf5'], icone: '#022c22', desenho: ICONES.joia },
  'chefe-derrotado': { formato: 'escudo', fita: ['#f87171', '#7f1d1d'], metal: ['#475569', '#cbd5e1', '#f8fafc'], icone: '#0f172a', desenho: ICONES.espada },
}

/**
 * Cobras da série do Python (8×8, no miolo do medalhão, como os ícones).
 * Arte original, não é o logo do Python. V corpo, # olho, T língua, C ninho ou cesto.
 */
const COBRAS = {
  filhote: ['...VVV..', '..VV#VT.', '.....VV.', '....VV..', '...VV...', '..VV....', '..VV..V.', '...VVVV.'],
  ninho: ['........', 'VVV.VVV.', 'V#VTV#VT', '.V...V..', '.V...V..', 'CCCCCCCC', 'CC#CC#CC', '.CCCCCC.'],
  enrolada: ['...VVV..', '..VV#VT.', '....VV..', '.VVVVVV.', 'VV....VV', 'VV.VV.VV', 'VV..VVV.', '.VVVVV..'],
  cesto: ['..VVV...', '.VV#VT..', '..VV....', '...VV...', '..VV....', 'CCCCCCCC', 'CC#CC#CC', '.CCCCCC.'],
} as const

/** Cores da cobra: corpo e ninho/cesto. */
const CORES_DA_COBRA: Record<keyof typeof COBRAS, [string, string]> = {
  filhote: ['#15803d', '#15803d'],
  ninho: ['#15803d', '#ca8a04'],
  enrolada: ['#15803d', '#15803d'],
  cesto: ['#15803d', '#92400e'],
}

/**
 * Mascotes das séries de JavaScript (vaga-lume) e de HTML e CSS (joão-de-barro),
 * 8×8 no miolo do medalhão, como as cobras. Arte original, sem logos.
 * Cada letra vira uma cor de "cores"; "#" é o olho (cor do ícone); "." deixa o metal.
 */
const MASCOTES = {
  vagalume: {
    desenho: ['...WW...', '..WWWW..', '...WWW.A', '..VVVHA.', 'LLVVVHH.', 'LLLVVV..', 'll.V.V..', '........'],
    cores: { A: '#1e293b', H: '#f97316', V: '#1e293b', W: '#7dd3fc', L: '#fde047', l: '#eab308' },
  },
  pote: {
    desenho: ['.TTTTTT.', '..VVVV..', '.V....V.', 'V.L..L.V', 'V...L..V', 'V.L....V', 'V...L..V', '.VVVVVV.'],
    cores: { T: '#92400e', V: '#2563eb', L: '#eab308' },
  },
  lanterna: {
    desenho: ['G..WW...', '..WWWW..', 'G..WWW.A', '.lVVVHA.', 'LLVVVHH.', 'LLLVVV..', 'll.V.V..', 'G.G.....'],
    cores: { A: '#1e293b', H: '#f97316', V: '#1e293b', W: '#7dd3fc', L: '#fefce8', l: '#b45309', G: '#ffffff' },
  },
  noite: {
    desenho: ['......L.', '..MM....', '.MM.....', '.MM...L.', '..MM....', '....L...', '.L.....L', '.....L..'],
    cores: { M: '#fef9c3', L: '#facc15' },
  },
  passaro: {
    desenho: ['........', '....MMM.', '...MM#MP', '..MMMM..', '.MMMBB..', 'MMMBBB..', '....P...', 'GGGGGGGG'],
    cores: { M: '#9a3412', B: '#fdba74', P: '#44403c', G: '#3f6212' },
  },
  casa: {
    desenho: ['..BBBB..', '.BbbbbB.', 'BbbbbbbB', 'BbbOObbB', 'BbOOOObB', 'BbOOOObB', 'BBBBBBBB', 'GGGGGGGG'],
    cores: { B: '#7c2d12', b: '#b45309', O: '#292524', G: '#3f6212' },
  },
  obra: {
    desenho: ['.....MM.', '....M#MP', '..BBMM..', '.BbbbbB.', 'BbbOObbB', 'BbOOOObB', 'BBBBBBBB', 'GGGGGGGG'],
    cores: { M: '#7c2d12', P: '#44403c', B: '#7c2d12', b: '#b45309', O: '#292524', G: '#3f6212' },
  },
  pintada: {
    desenho: ['..BBBB..', '.BYYYYB.', 'BCCCCCCB', 'BYYOOYYB', 'BCOOOOCB', 'BROOOORB', 'BBBBBBBB', 'GGGGGGGG'],
    cores: { B: '#9d174d', Y: '#facc15', C: '#22d3ee', R: '#f472b6', O: '#292524', G: '#3f6212' },
  },
} as const satisfies Record<string, { desenho: readonly string[]; cores: Record<string, string> }>

const CX = 8.5
const CY = 13.5

/** O ponto (x, y) fica dentro do medalhão encolhido em "margem" pixels? */
const DENTRO: Record<Formato, (x: number, y: number, margem: number) => boolean> = {
  circulo: (x, y, m) => (x - CX) ** 2 + (y - CY) ** 2 <= (6.5 - m) ** 2,
  losango: (x, y, m) => Math.abs(x - CX) + Math.abs(y - CY) <= 7.5 - m * 1.25,
  escudo: (x, y, m) =>
    y >= 7 + m && y <= 20 - m && Math.abs(x - CX) <= 6.5 - m - Math.max(0, y - 14) * 0.9,
}

const PADRAO: Estilo = { fita: ['#94a3b8', '#475569'], metal: ['#a16207', '#facc15', '#fefce8'], icone: '#713f12', desenho: ICONES.estrela }

/** Cinza para a medalha que ainda falta. */
const APAGADA = {
  fita: ['#475569', '#334155'],
  metal: ['#334155', '#64748b', '#94a3b8'],
  icone: '#1e293b',
  cobra: ['#1e293b', '#334155'],
} as const

/** Na medalha que ainda falta, cada cor do mascote vira um cinza de claridade parecida. */
function cinzaDoMascote(cor: string): string {
  const n = parseInt(cor.slice(1), 16)
  const luz = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return luz > 0.6 ? '#94a3b8' : luz > 0.35 ? '#475569' : '#1e293b'
}

export function temArteDaMedalha(codigo: string): boolean {
  return codigo in ESTILOS
}

/** Grade de cores (null = vazio) da medalha. */
export function pixelsDaMedalha(codigo: string, apagada = false): (string | null)[][] {
  const estilo = ESTILOS[codigo] ?? PADRAO
  const fita = apagada ? APAGADA.fita : estilo.fita
  const metal = apagada ? APAGADA.metal : estilo.metal
  const icone = apagada ? APAGADA.icone : estilo.icone

  const grade: (string | null)[][] = Array.from({ length: ALTURA_MEDALHA }, () =>
    Array.from({ length: LARGURA_MEDALHA }, () => null as string | null),
  )
  const pintar = (x: number, y: number, cor: string) => {
    const linha = grade[y]
    if (linha && x >= 0 && x < LARGURA_MEDALHA) linha[x] = cor
  }

  // Fita: duas pontas que descem até o medalhão, com a dobra mais escura.
  for (let y = 1; y <= 8; y++) {
    for (let x = 4; x <= 6; x++) pintar(x + Math.floor((y - 1) / 4), y, fita[0])
    for (let x = 11; x <= 13; x++) pintar(x - Math.floor((y - 1) / 4), y, fita[1])
  }

  // Medalhão: anel na cor escura do metal e miolo claro.
  const dentro = DENTRO[estilo.formato ?? 'circulo']
  for (let y = 5; y < ALTURA_MEDALHA - 1; y++) {
    for (let x = 1; x < LARGURA_MEDALHA - 1; x++) {
      if (dentro(x, y, 0)) pintar(x, y, dentro(x, y, 2) ? metal[1] : metal[0])
    }
  }
  // Brilho no alto, à esquerda.
  pintar(6, 10, metal[2])
  pintar(5, 11, metal[2])
  pintar(5, 12, metal[2])

  // Série da cobra: a cobra fica dentro do miolo, no lugar do ícone.
  if (estilo.cobra) {
    const [corpo, cesto] = apagada ? APAGADA.cobra : CORES_DA_COBRA[estilo.cobra]
    const cores: Record<string, string> = { '#': icone, V: corpo, T: apagada ? '#475569' : '#dc2626', C: cesto }
    COBRAS[estilo.cobra].forEach((linha, dy) => {
      for (let dx = 0; dx < linha.length; dx++) {
        const cor = cores[linha[dx] ?? '.']
        if (cor) pintar(5 + dx, 10 + dy, cor)
      }
    })
  }

  // Séries das outras linguagens: o mascote fica dentro do miolo, como a cobra.
  if (estilo.mascote) {
    const mascote = MASCOTES[estilo.mascote]
    const cores: Record<string, string> = { ...mascote.cores, '#': icone }
    mascote.desenho.forEach((linha, dy) => {
      for (let dx = 0; dx < linha.length; dx++) {
        const letra = linha[dx] ?? '.'
        const cor = cores[letra]
        if (cor) pintar(5 + dx, 10 + dy, apagada && letra !== '#' ? cinzaDoMascote(cor) : cor)
      }
    })
  }

  // Ícone 6×6 no centro.
  if (!estilo.cobra && !estilo.mascote) estilo.desenho.forEach((linha, dy) => {
    for (let dx = 0; dx < linha.length; dx++) if (linha[dx] === '#') pintar(6 + dx, 11 + dy, icone)
  })

  // Contorno escuro em volta de tudo.
  const cheio = (x: number, y: number) => {
    const c = grade[y]?.[x]
    return c !== null && c !== undefined && c !== CONTORNO
  }
  const contorno: [number, number][] = []
  for (let y = 0; y < ALTURA_MEDALHA; y++) {
    for (let x = 0; x < LARGURA_MEDALHA; x++) {
      if (grade[y]?.[x]) continue
      if (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) contorno.push([x, y])
    }
  }
  for (const [x, y] of contorno) pintar(x, y, CONTORNO)
  return grade
}

/** Retângulos SVG da medalha (só números e cores do próprio catálogo). */
export function retangulosDaMedalha(codigo: string, apagada = false): string {
  let saida = ''
  pixelsDaMedalha(codigo, apagada).forEach((linha, y) => {
    let x = 0
    while (x < LARGURA_MEDALHA) {
      const cor = linha[x]
      let fim = x + 1
      while (fim < LARGURA_MEDALHA && linha[fim] === cor) fim++
      if (cor) saida += `<rect x="${x}" y="${y}" width="${fim - x}" height="1" fill="${cor}"/>`
      x = fim
    }
  })
  return saida
}

export function medalhaSvg(codigo: string, apagada = false, tamanho = 72): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGURA_MEDALHA} ${ALTURA_MEDALHA}" width="${tamanho}" height="${Math.round((tamanho * ALTURA_MEDALHA) / LARGURA_MEDALHA)}" shape-rendering="crispEdges">${retangulosDaMedalha(codigo, apagada)}</svg>`
}
