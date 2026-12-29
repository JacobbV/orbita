// O carro realista e os estilos de carroceria. A forma vem de modelo.bin,
// preparado por scripts/carro-realista.mjs (modelo "Car Concept", ver CREDITS.md).
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import dados from './modelo.bin?url&inline'
import { textura } from './texturas'

export function caixa(l: number, a: number, c: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, a, c), material)
  m.position.set(x, y, z)
  return m
}

type Ponto = [number, number, number]
interface Trecho { v: number; i: number; pos: number; nor: number; cor: number; idx: number }

export interface Estilo {
  nome: string
  /** Leva cada ponto do modelo original para a carroceria deste estilo. */
  forma: (x: number, y: number, z: number) => Ponto
  /** Aerofólio: altura, posição e profundidade. */
  asa?: { y: number; z: number; fundo: number; largura: number }
}

/** Vai de 0 a 1, suave, enquanto `n` anda de `a` até `b`. */
function rampa(n: number, a: number, b: number) {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export const ESTILOS = {
  // A forma original
  esportivo: { nome: 'Esportivo', forma: (x, y, z) => [x, y, z] },
  // Frente comprida e traseira curta
  gt: {
    nome: 'GT',
    forma: (x, y, z) => [x, y + 0.05 * rampa(y, 0.7, 1.1), z + 0.3 * rampa(z, 0.35, 1.05) + 0.12 * rampa(-z, 1.75, 2.1)],
    asa: { y: 1.13, z: -1.9, fundo: 0.3, largura: 1.7 },
  },
  // Teto alto que vai até a traseira
  hatch: {
    nome: 'Hatch',
    forma: (x, y, z) => {
      const alto = rampa(y, 0.6, 1.05)
      return [x * (1 - 0.03 * alto), y + alto * (0.13 + 0.2 * rampa(-z, 0.5, 1.6)), z - 0.16 * rampa(z, 1.85, 2.2) + 0.2 * rampa(-z, 1.75, 2.1)]
    },
  },
  // Baixo e largo, com aerofólio grande
  prototipo: {
    nome: 'Protótipo',
    forma: (x, y, z) => [x * 1.07, y - 0.13 * rampa(y, 0.72, 1.15), z + 0.16 * rampa(z, 1.85, 2.2) - 0.14 * rampa(-z, 1.7, 2.1)],
    asa: { y: 1.12, z: -2.1, fundo: 0.42, largura: 1.95 },
  },
} satisfies Record<string, Estilo>
export type NomeDoEstilo = keyof typeof ESTILOS

/** Pintura: cor principal, cor da faixa e desenho (0 lisa, 1 faixas no meio, 2 parte de baixo, 3 frente). */
export interface Pintura { cor: number; cor2: number; desenho: 0 | 1 | 2 | 3 }

const bruto = Uint8Array.from(atob(dados.slice(dados.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer
const fimDoIndice = 4 + new DataView(bruto).getUint32(0, true)
const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(bruto, 4, fimDoIndice - 4))) as {
  rodas: Record<'FrontL' | 'FrontR' | 'RearL' | 'RearR', Ponto>
  partes: Record<string, [Trecho, Trecho]>
}

function geometria(t: Trecho, forma?: Estilo['forma']) {
  const inteiros = new Int16Array(bruto, fimDoIndice + t.pos, t.v * 3)
  const nor = new Int8Array(bruto, fimDoIndice + t.nor, t.v * 4)
  const pos = new Float32Array(t.v * 3)
  const normais = new Float32Array(t.v * 3)
  const n = new THREE.Vector3()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const eixo = new THREE.Vector3()
  for (let i = 0; i < t.v; i++) {
    const p = [0, 1, 2].map((k) => inteiros[i * 3 + k]! / 10000) as Ponto
    n.set(nor[i * 4]!, nor[i * 4 + 1]!, nor[i * 4 + 2]!).normalize()
    if (forma) {
      // A luz precisa seguir a forma nova: entorta duas direções da superfície
      const q = forma(...p)
      eixo.set(Math.abs(n.x) < 0.7 ? 1 : 0, Math.abs(n.x) < 0.7 ? 0 : 1, 0)
      a.crossVectors(eixo, n).normalize()
      b.crossVectors(n, a)
      const e = 0.002
      for (const d of [a, b]) {
        const w = forma(p[0] + d.x * e, p[1] + d.y * e, p[2] + d.z * e)
        d.set(w[0] - q[0], w[1] - q[1], w[2] - q[2])
      }
      n.crossVectors(a, b).normalize()
      pos.set(q, i * 3)
    } else pos.set(p, i * 3)
    normais.set([n.x, n.y, n.z], i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(normais, 3))
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(bruto, fimDoIndice + t.cor, t.v * 4), 4, true))
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bruto, fimDoIndice + t.idx, t.i), 1))
  return g
}

/** As formas são feitas uma vez por estilo e repetidas em todos os carros dele. */
const prontas = new Map<string, THREE.BufferGeometry>()
function forma(parte: string, nivel: 0 | 1, estilo?: NomeDoEstilo) {
  const chave = `${parte} ${nivel} ${estilo ?? ''}`
  let g = prontas.get(chave)
  if (!g) prontas.set(chave, (g = geometria(indice.partes[parte]![nivel], estilo && ESTILOS[estilo].forma)))
  return g
}

function materialDaPintura({ cor, cor2, desenho }: Pintura, freio: THREE.Color, re: THREE.Color) {
  const m = new THREE.MeshStandardMaterial({ color: cor, metalness: 0.35, roughness: 0.24, side: THREE.DoubleSide })
  // Os desenhos e as lanternas são calculados na placa de vídeo, sem imagem
  const conta = [
    '0.0',
    'step(0.07, abs(vLugar.x)) * step(abs(vLugar.x), 0.27) * step(0.3, vLugar.y)',
    'step(vLugar.y, 0.55 + 0.06 * vLugar.z)',
    'step(1.05, vLugar.z - 0.5 * abs(vLugar.x))',
  ][desenho]!
  const segunda = { value: new THREE.Color(cor2) }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { segunda, freio: { value: freio }, re: { value: re } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLugar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLugar = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLugar;\nuniform vec3 segunda, freio, re;')
      .replace('#include <color_fragment>', `diffuseColor.rgb = mix(diffuseColor.rgb, segunda, ${conta});
        float naTraseira = step(vLugar.z, -1.6) * step(0.63, vLugar.y) * step(vLugar.y, 0.72);
        float largo = abs(vLugar.x);
        float luzFreio = naTraseira * step(0.46, largo) * step(largo, 0.82);
        float luzRe = naTraseira * step(0.32, largo) * step(largo, 0.44);
        diffuseColor.rgb *= 1.0 - luzFreio - luzRe;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += freio * luzFreio * vec3(1.8, 0.35, 0.3) + re * luzRe * 1.6;')
  }
  m.customProgramCacheKey = () => `pintura ${desenho}`
  return m
}

const escuro = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.5, roughness: 0.32, side: THREE.DoubleSide })
const detalhes = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide })
const daRoda = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42, side: THREE.DoubleSide })
const vidro = new THREE.MeshStandardMaterial({ color: 0x0a0f18, metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.62, side: THREE.DoubleSide })
const farol = new THREE.MeshBasicMaterial({ color: 0xe4f0ff })

export function criarCarro(estilo: NomeDoEstilo, pintura: Pintura) {
  const lanterna = new THREE.MeshBasicMaterial({ color: 0x4a0a0a })
  const luzDeRe = new THREE.MeshBasicMaterial({ color: 0x8a9099 })
  const carro = new THREE.Group()
  const carroceria = new THREE.Group()
  const trocas: { malha: THREE.Mesh; parte: string; estilo: NomeDoEstilo | undefined }[] = []
  function peca(parte: string, material: THREE.Material, dono: THREE.Object3D, doEstilo?: NomeDoEstilo) {
    const malha = new THREE.Mesh(forma(parte, 1, doEstilo), material)
    malha.castShadow = parte.startsWith('pintura') || parte === 'roda'
    dono.add(malha)
    trocas.push({ malha, parte, estilo: doEstilo })
  }
  const materiais = { pintura: materialDaPintura(pintura, lanterna.color, luzDeRe.color), pintura2: escuro, detalhes, vidro, farol, freio: lanterna, re: luzDeRe }
  for (const [parte, material] of Object.entries(materiais)) peca(parte, material, carroceria, estilo)

  const { asa, forma: moldar }: Estilo = ESTILOS[estilo]
  if (asa) {
    const { y, z, fundo, largura } = asa
    const pecas = [
      caixa(largura, 0.03, fundo, escuro, 0, y, z),
      ...[-1, 1].flatMap((l) => [
        caixa(0.03, 0.2, fundo + 0.08, escuro, (l * largura) / 2, y - 0.03, z),
        caixa(0.035, y - 0.72, 0.12, escuro, l * 0.5, (y + 0.72) / 2, z + 0.1),
      ]),
    ].map((p) => (p.updateMatrix(), p.geometry.applyMatrix4(p.matrix)))
    const malha = new THREE.Mesh(mergeGeometries(pecas), escuro)
    malha.castShadow = true
    carroceria.add(malha)
  }
  carro.add(carroceria)

  const rodas: { eixo: THREE.Group; roda: THREE.Group; frente: boolean }[] = []
  for (const [nome, [x, y, z]] of Object.entries(indice.rodas)) {
    const eixo = new THREE.Group()
    const roda = new THREE.Group()
    const lado = new THREE.Group()
    peca('roda', daRoda, lado)
    // A roda do modelo é a esquerda: a direita é a mesma, virada
    if (x < 0) lado.rotation.y = Math.PI
    roda.add(lado)
    eixo.position.set(...moldar(x, y, z))
    eixo.position.y = y
    eixo.add(roda)
    carro.add(eixo)
    rodas.push({ eixo, roda, frente: nome.startsWith('Front') })
  }

  // Sombra de contato, bem embaixo do carro
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 5.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: textura(64, 128, (g) => {
        g.filter = 'blur(7px)'
        g.fillStyle = '#000000b0'
        g.fillRect(12, 14, 40, 100)
      }),
    }),
  )
  sombra.position.y = 0.05
  carro.add(sombra)

  let nivel: 0 | 1 = 1
  return {
    carro,
    carroceria,
    rodas,
    lanterna,
    luzDeRe,
    /** Longe da câmera, a forma simples: ninguém vê a diferença e o celular agradece. */
    detalhar(perto: boolean) {
      const novo = perto ? 0 : 1
      if (novo === nivel) return
      nivel = novo
      for (const t of trocas) t.malha.geometry = forma(t.parte, nivel, t.estilo)
    },
  }
}
