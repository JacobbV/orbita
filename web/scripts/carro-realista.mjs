// Prepara o modelo 3D do carro para o jogo: tira texturas (e os logotipos),
// peças que não aparecem e triângulos demais, e grava src/corrida/modelo.bin.
//
// Uso: node scripts/carro-realista.mjs CarConcept.glb
// Precisa de: npm i --no-save @gltf-transform/core @gltf-transform/extensions meshoptimizer
// Modelo: "Car Concept", ver CREDITS.md.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const r = createRequire(`${process.env.FERRAMENTAS ?? process.cwd()}/`)
const carregar = (nome) => import(pathToFileURL(r.resolve(nome)).href)
const { NodeIO } = await carregar('@gltf-transform/core')
const { ALL_EXTENSIONS } = await carregar('@gltf-transform/extensions')
const { MeshoptSimplifier } = await carregar('meshoptimizer')
await MeshoptSimplifier.ready

const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2])

const FORA = /Wipers$|HoodInterior|HoodUnder|^Engine$|Pedal|InteriorDoor.0[3-6]|SteeringHandle|SteeringEmblem|SteeringCylinder|License|BrakePad|SeatsFrame|Floormats|DoorRHandle01|DoorLHandle01/
const CORES = {
  'Interior 3 Carmine': [0.2, 0.02, 0.02],
  Hardware: [0.27, 0.27, 0.27],
  Mirror: [0.6, 0.62, 0.65],
  Rim2: [0.75, 0.75, 0.78],
  Rim1: [0.02, 0.02, 0.022],
  Disc: [0.35, 0.35, 0.36],
  Mechanical: [0.03, 0.03, 0.03],
}
/** Em que parte do carro a peça entra, pelo nome do material. */
function parteDe(material) {
  if (material.startsWith('Paint 1')) return 'pintura'
  if (material.startsWith('Paint 2')) return 'pintura2'
  return { Glass: 'vidro', Headlight: 'farol', Brakelight: 'freio', Signallight: 're' }[material] ?? 'detalhes'
}

// O arquivo original traz as rodas viradas: endireita, mantendo a posição
const rodas = {}
const partes = {}
function guardar(parte, prim, m, cor) {
  const p = (partes[parte] ??= { pos: [], nor: [], cor: [], idx: [] })
  const inicio = p.pos.length / 3
  const pos = prim.getAttribute('POSITION')
  const nor = prim.getAttribute('NORMAL')
  const v = []
  for (let i = 0; i < pos.getCount(); i++) {
    pos.getElement(i, v)
    for (let k = 0; k < 3; k++) p.pos.push(m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k])
    nor.getElement(i, v)
    const n = [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2])
    const t = Math.hypot(...n) || 1
    p.nor.push(...n.map((x) => x / t))
    p.cor.push(...cor)
  }
  for (const i of prim.getIndices().getArray()) p.idx.push(i + inicio)
}
const RAIZ = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1]
for (const no of doc.getRoot().listNodes()) {
  const roda = /^Wheel(Front|Rear)(L|R)$/.exec(no.getName())
  if (roda) {
    const [x, y, z] = no.getWorldTranslation()
    rodas[roda[1] + roda[2]] = [x, y, z]
  }
  if (!no.getMesh() || FORA.test(no.getName())) continue
  const pai = no.getParentNode()?.getName() ?? ''
  const daRoda = pai.startsWith('Wheel')
  if (daRoda && pai !== 'WheelFrontL') continue
  for (const prim of no.getMesh().listPrimitives()) {
    const material = prim.getMaterial().getName()
    const cor = CORES[material] ?? [0.012, 0.012, 0.014]
    // Uma roda só, no centro, que o jogo repete nos quatro cantos
    if (daRoda) guardar('roda', prim, RAIZ, cor)
    else guardar(parteDe(material), prim, no.getWorldMatrix(), cor)
  }
}

/** Triângulos por parte: perto (carro do jogador) e longe. */
const META = {
  pintura: [11000, 2600], pintura2: [5000, 1300], detalhes: [7000, 1300], vidro: [2600, 700],
  farol: [288, 80], freio: [224, 80], re: [152, 60], roda: [2600, 420],
}
const pedacos = []
let tamanho = 0
const por = (dados) => {
  const b = Buffer.from(dados.buffer, dados.byteOffset, dados.byteLength)
  const inicio = tamanho
  const sobra = (4 - (b.length % 4)) % 4
  pedacos.push(b, Buffer.alloc(sobra))
  tamanho += b.length + sobra
  return inicio
}
const indice = { rodas, partes: {} }
for (const [nome, p] of Object.entries(partes)) {
  const pos = new Float32Array(p.pos)
  const total = pos.length / 3
  const extra = new Float32Array(total * 6)
  for (let i = 0; i < total; i++) for (let k = 0; k < 3; k++) {
    extra[i * 6 + k] = p.nor[i * 3 + k]
    extra[i * 6 + 3 + k] = p.cor[i * 3 + k]
  }
  indice.partes[nome] = META[nome].map((meta, nivel) => {
    const [idx] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(p.idx), pos, 3, extra, 6, nivel ? [0.2, 0.2, 0.2, 0.3, 0.3, 0.3] : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5], null, meta * 3, nivel ? 0.08 : 0.02,
      nivel ? ['Permissive', 'Prune'] : ['Prune'],
    )
    const novo = new Map()
    const saida = new Uint16Array(idx.length)
    idx.forEach((v, i) => {
      if (!novo.has(v)) novo.set(v, novo.size)
      saida[i] = novo.get(v)
    })
    if (novo.size > 65535) throw new Error(`${nome}: vértices demais`)
    const P = new Int16Array(novo.size * 3)
    const N = new Int8Array(novo.size * 4)
    const C = new Uint8Array(novo.size * 4)
    for (const [v, i] of novo) for (let k = 0; k < 3; k++) {
      P[i * 3 + k] = Math.round(pos[v * 3 + k] * 10000)
      N[i * 4 + k] = Math.round(p.nor[v * 3 + k] * 127)
      C[i * 4 + k] = Math.round(p.cor[v * 3 + k] * 255)
    }
    console.log(nome, nivel ? 'longe' : 'perto', idx.length / 3, 'triângulos,', novo.size, 'vértices')
    return { v: novo.size, i: idx.length, pos: por(P), nor: por(N), cor: por(C), idx: por(saida) }
  })
}
let texto = JSON.stringify(indice)
texto += ' '.repeat((4 - ((Buffer.byteLength(texto) + 4) % 4)) % 4)
const cabeca = Buffer.alloc(4)
cabeca.writeUInt32LE(Buffer.byteLength(texto))
const tudo = Buffer.concat([cabeca, Buffer.from(texto), ...pedacos])
writeFileSync('src/corrida/modelo.bin', tudo)
console.log('modelo.bin:', Math.round(tudo.length / 1024), 'KB', JSON.stringify(rodas))
