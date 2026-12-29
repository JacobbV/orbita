// As rodas, feitas por código: pneu com sulcos e letras, aro com raios, disco
// furado e pinça. O eixo aponta para +x, que é o lado de fora da roda esquerda.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { repetir, textura } from './texturas'

export interface EstiloDaRoda {
  /** Quantos conjuntos de raios há na volta. */
  raios: number
  /** Cada raio do conjunto: ângulo no miolo, ângulo na borda e largura nas duas pontas, em metros. */
  desenho: [number, number, number, number][]
  /** Cor, aspereza e metal do aro. */
  cor: number
  aspereza: number
  metal: number
  /** Cor da pinça de freio. */
  pinca: number
}

type Pele = { cor: number; aspereza: number; metal: number; calor?: number; uv?: (x: number, r: number, giro: number) => [number, number] }
const BRANCO: [number, number] = [0.5, 0.96]

/** Pinta a peça inteira de um material só; todas as peças acabam na mesma malha. */
function vestir(g: THREE.BufferGeometry, { cor, aspereza, metal, calor = 0 }: Pele) {
  const n = g.getAttribute('position').count
  const c = new THREE.Color(cor)
  const cores = new Float32Array(n * 3)
  const pele = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    cores.set([c.r, c.g, c.b], i * 3)
    pele.set([aspereza, metal, calor], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  g.setAttribute('pele', new THREE.BufferAttribute(pele, 3))
  return g
}

/** Gira um contorno (x, raio) em volta do eixo; a face fica à esquerda de quem segue o contorno. Dobras suaves ficam lisas e quinas continuam quinas. */
function torno(perfil: [number, number][], voltas: number, pele: Pele) {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const trechos = perfil.slice(1).map(([x, r], i) => {
    const [a, b] = [x - perfil[i]![0], r - perfil[i]![1]]
    const l = Math.hypot(a, b) || 1
    return [-b / l, a / l] as const
  })
  trechos.forEach((n, i) => {
    const junto = (o: typeof n | undefined) => (o && o[0] * n[0] + o[1] * n[1] > 0.6 ? [n[0] + o[0], n[1] + o[1]] : n) as [number, number]
    const base = pos.length / 3
    for (const [k, m] of [[i, junto(trechos[i - 1])], [i + 1, junto(trechos[i + 1])]] as const) {
      const [x, r] = perfil[k]!
      const l = Math.hypot(m[0], m[1])
      for (let v = 0; v <= voltas; v++) {
        const a = (v / voltas) * Math.PI * 2
        pos.push(x, r * Math.cos(a), r * Math.sin(a))
        nor.push(m[0] / l, (m[1] / l) * Math.cos(a), (m[1] / l) * Math.sin(a))
        uv.push(...(pele.uv?.(x, r, v / voltas) ?? BRANCO))
      }
    }
    for (let v = 0; v < voltas; v++) {
      const [a, b] = [base + v, base + voltas + 1 + v]
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return vestir(g.toNonIndexed(), pele)
}

/** Peça chapada com as bordas chanfradas, deitada no plano da roda. `fundo(r)` diz onde fica a face de fora. */
function chapa(forma: THREE.Shape, grossura: number, chanfro: number, fundo: (r: number) => number, pele: Pele, curvas = 4) {
  const g = new THREE.ExtrudeGeometry(forma, { depth: grossura, bevelEnabled: chanfro > 0, bevelSize: chanfro, bevelThickness: chanfro, bevelSegments: 2, curveSegments: curvas })
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const [a, b, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    p.setXYZ(i, fundo(Math.hypot(a, b)) + z - grossura - chanfro, a, b)
  }
  g.computeVertexNormals()
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...BRANCO)
  return vestir(g, pele)
}

const LARGURA = 2048
/** Desenho do pneu: a lateral com o nome, a banda com os cortes e um canto branco para as outras peças. */
let desenhoDoPneu: THREE.Texture | null = null
function pneu() {
  if (desenhoDoPneu) return desenhoDoPneu
  desenhoDoPneu = repetir(
    textura(LARGURA, 256, (g) => {
      g.fillStyle = '#ffffff'
      g.fillRect(0, 0, LARGURA, 256)
      // Lateral: borracha com frisos finos e letras claras
      g.fillStyle = '#404040'
      g.fillRect(0, 128, LARGURA, 128)
      g.fillStyle = '#2c2c2c'
      for (let x = 0; x < LARGURA; x += 8) g.fillRect(x, 134, 3, 12)
      for (const y of [150, 236]) g.fillRect(0, y, LARGURA, 3)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (let i = 0; i < 4; i++) {
        const x = 256 + i * 512
        g.fillStyle = '#ffffff'
        g.font = 'italic 900 58px sans-serif'
        g.fillText(i % 2 ? 'BRASA' : 'ADERON', x, 194)
        g.fillStyle = '#e0b020'
        g.fillRect(x + 250, 164, 12, 60)
      }
      // Banda: cortes inclinados dos dois lados
      g.fillStyle = '#404040'
      g.fillRect(0, 24, LARGURA, 104)
      g.strokeStyle = '#141414'
      g.lineWidth = 5
      for (let x = -40; x < LARGURA + 40; x += 32) {
        g.beginPath()
        g.moveTo(x, 26)
        g.lineTo(x + 18, 52)
        g.moveTo(x + 18, 100)
        g.lineTo(x, 126)
        g.stroke()
      }
    }),
  )
  desenhoDoPneu.anisotropy = 8
  return desenhoDoPneu
}

/** Forma da roda: `perto` tem raios chanfrados, parafusos e sulcos; de longe, só o contorno. */
function formaDaRoda(e: EstiloDaRoda, R: number, perto: boolean) {
  const voltas = perto ? 72 : 20
  /** Meia largura do pneu e raio do aro. */
  const L = 0.148
  const A = R * 0.775
  const aro: Pele = { cor: e.cor, aspereza: e.aspereza, metal: e.metal }
  const escuro: Pele = { cor: 0x1a1b1e, aspereza: 0.6, metal: 0.6 }
  const partes: THREE.BufferGeometry[] = []

  // Pneu
  const uvDoPneu = (x: number, r: number, giro: number): [number, number] =>
    r > R - 0.012 ? [giro, 1 - (76 + (x / L) * 50) / 256] : [x > 0 ? 1 - giro : giro, 1 - (252 - ((r - A) / (R - 0.012 - A)) * 120) / 256]
  const sulcos: [number, number][] = perto
    ? [0.082, 0.028, -0.028, -0.082].flatMap((x) => [[x + 0.007, R], [x + 0.005, R - 0.009], [x - 0.005, R - 0.009], [x - 0.007, R]] as [number, number][])
    : []
  const lateral: [number, number][] = [[L - 0.02, A - 0.004], [L - 0.004, A + 0.004], [L + 0.004, A + (R - A) * 0.35], [L + 0.004, A + (R - A) * 0.6], [L - 0.006, R - 0.0125], [L - 0.018, R - 0.004], [L - 0.036, R]]
  const contorno = [...lateral, ...sulcos, ...lateral.map(([x, r]) => [-x, r] as [number, number]).reverse()]
  partes.push(torno(contorno.reverse(), voltas, { cor: 0x9a9a9c, aspereza: 0.88, metal: 0, uv: uvDoPneu }))

  // Aro: borda polida, degrau e o tambor lá dentro
  partes.push(torno([[-L + 0.02, A - 0.012], [L - 0.05, A - 0.022]], voltas, escuro))
  partes.push(torno([[L - 0.006, A + 0.003], [L + 0.001, A - 0.004], [L - 0.002, A - 0.011], [L - 0.012, A - 0.015], [L - 0.05, A - 0.024]], voltas, aro))
  // Por dentro, o tambor também aparece entre os raios
  partes.push(torno([[L - 0.012, A - 0.015], [L - 0.05, A - 0.024], [-L + 0.02, A - 0.014]], voltas, { ...escuro, cor: 0x2b2c30 }))

  // Raios: a face afunda perto do miolo
  const miolo = 0.062
  const face = (r: number) => L - 0.012 - 0.034 * Math.max(0, 1 - r / A) ** 1.4
  const pontos = perto ? 7 : 2
  for (let k = 0; k < e.raios; k++)
    for (const [a0, a1, l0, l1] of e.desenho) {
      const base = (k / e.raios) * Math.PI * 2
      const ida: [number, number][] = []
      const volta: [number, number][] = []
      for (let i = 0; i < pontos; i++) {
        const t = i / (pontos - 1)
        const r = miolo * 0.8 + (A - 0.018 - miolo * 0.8) * t
        const a = base + a0 + (a1 - a0) * t ** 0.8
        const meia = (l0 + (l1 - l0) * t) / 2
        ida.push([r * Math.cos(a) - meia * Math.sin(a), r * Math.sin(a) + meia * Math.cos(a)])
        volta.unshift([r * Math.cos(a) + meia * Math.sin(a), r * Math.sin(a) - meia * Math.cos(a)])
      }
      const forma = new THREE.Shape([...ida, ...volta].map(([y, z]) => new THREE.Vector2(y, z)))
      partes.push(chapa(forma, perto ? 0.022 : 0.012, perto ? 0.0035 : 0, face, aro))
    }

  // Miolo com a tampa da marca e os parafusos
  const M = face(miolo)
  partes.push(torno([[M - 0.04, miolo + 0.006], [M - 0.004, miolo + 0.004], [M, miolo], [M + 0.001, 0.03], [M + 0.005, 0.027], [M + 0.006, 0]], perto ? 36 : 12, aro))
  if (perto) {
    partes.push(torno([[M + 0.005, 0.023], [M + 0.0065, 0.02], [M + 0.0075, 0]], 28, { cor: 0x0b0e1f, aspereza: 0.25, metal: 0.4 }))
    partes.push(torno([[M + 0.0085, 0.0145], [M + 0.0085, 0.011]], 28, { cor: 0x22d3ee, aspereza: 0.4, metal: 0.2 }))
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3
      const porca = torno([[M - 0.004, 0.0075], [M + 0.008, 0.0062], [M + 0.008, 0]], 6, { cor: 0x55585e, aspereza: 0.35, metal: 1 })
      partes.push(porca.translate(0, Math.cos(a) * 0.044, Math.sin(a) * 0.044))
    }
  }

  // Disco de freio, com furos de perto
  const [D, d, ondeX] = [A * 0.8, 0.085, 0.035]
  const disco: Pele = { cor: 0x9a9da3, aspereza: 0.34, metal: 1, calor: 1 }
  if (perto) {
    const forma = new THREE.Shape().absarc(0, 0, D, 0, Math.PI * 2, false)
    forma.holes.push(new THREE.Path().absarc(0, 0, d, 0, Math.PI * 2, true))
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 2; j++) {
        const [a, r] = [((i + j * 0.5) / 18) * Math.PI * 2, d + (D - d) * (0.34 + 0.38 * j)]
        forma.holes.push(new THREE.Path([0, 1, 2, 3, 4, 5].map((q) => new THREE.Vector2(r * Math.cos(a) + 0.0042 * Math.cos(-q * 1.047), r * Math.sin(a) + 0.0042 * Math.sin(-q * 1.047)))))
      }
    partes.push(chapa(forma, 0.022, 0, () => ondeX, disco, 56))
  } else partes.push(torno([[ondeX, D], [ondeX, d]], voltas, disco))
  partes.push(torno([[ondeX, d + 0.004], [ondeX + 0.012, 0.075], [M - 0.03, 0.05]], perto ? 32 : 10, escuro))
  // Fundo escuro, para não se ver o outro lado do carro
  for (const tampa of [[[-L + 0.04, 0], [-L + 0.04, A - 0.014]], [[-L + 0.04, A - 0.014], [-L + 0.04, 0]]] as [number, number][][])
    partes.push(torno(tampa, perto ? 32 : 12, { cor: 0x08080a, aspereza: 1, metal: 0 }))
  return juntar(partes)
}

function juntar(partes: THREE.BufferGeometry[]) {
  for (const g of partes) for (const nome of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'pele'].includes(nome)) g.deleteAttribute(nome)
  return mergeGeometries(partes.map((g) => (g.index ? g.toNonIndexed() : g)))
}

/** Pinça de freio: abraça o disco e não gira com a roda. */
function formaDaPinca(e: EstiloDaRoda, R: number) {
  const D = R * 0.775 * 0.8
  const forma = new THREE.Shape()
  forma.absarc(0, 0, D + 0.012, -0.42, 0.42, false)
  forma.absarc(0, 0, D - 0.052, 0.36, -0.36, true)
  const corpo = chapa(forma, 0.05, 0.006, () => 0.066, { cor: e.pinca, aspereza: 0.35, metal: 0.1 }, 12)
  const letras = [-0.16, 0, 0.16].map((a) =>
    chapa(new THREE.Shape([[-0.012, -0.007], [0.012, -0.007], [0.012, 0.007], [-0.012, 0.007]].map(([x, y]) => new THREE.Vector2(D - 0.02 + x!, y!))), 0.002, 0, () => 0.0675, { cor: 0xffffff, aspereza: 0.5, metal: 0 }).rotateX(a),
  )
  return juntar([corpo, ...letras])
}

function materialDaRoda(calor: THREE.IUniform<number>) {
  const m = new THREE.MeshStandardMaterial({ map: pneu(), vertexColors: true, roughness: 1, metalness: 1 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { calor })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pele;\nvarying vec3 vPele;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPele = pele;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPele;\nuniform float calor;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPele.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPele.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vPele.z * calor * calor * vec3(1.7, 0.16 + 0.2 * calor, 0.02);')
  }
  m.customProgramCacheKey = () => 'roda'
  return m
}

const formas = new Map<EstiloDaRoda, { perto: THREE.BufferGeometry; longe: THREE.BufferGeometry; pinca: THREE.BufferGeometry }>()
/** As peças da roda de um modelo; todos os carros iguais dividem as mesmas formas. */
export function criarRoda(e: EstiloDaRoda, raio: number, calor: THREE.IUniform<number>) {
  let f = formas.get(e)
  if (!f) formas.set(e, (f = { perto: formaDaRoda(e, raio, true), longe: formaDaRoda(e, raio, false), pinca: formaDaPinca(e, raio) }))
  return { ...f, material: materialDaRoda(calor) }
}
