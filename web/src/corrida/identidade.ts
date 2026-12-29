// O que faz cada carro ser um modelo diferente: grade, lanternas, rodas,
// emblema e placa. Marca e modelos são inventados para o jogo.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { textura } from './texturas'

export const MARCA = 'Orbe'
export type Familia = 'esportivo' | 'gt' | 'hatch' | 'prototipo'

/** Funções usadas pelos desenhos abaixo: retângulo e círculo com borda suave. */
export const FUNCOES = `
float ret(vec2 p, vec2 c, vec2 m, float r) { vec2 d = abs(p - c) - m + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float dentro(float d) { return 1.0 - smoothstep(-0.5, 0.5, d / max(fwidth(d), 0.0005)); }
float bola(vec2 p, vec2 c, float r) { return length(p - c) - r; }
`

/**
 * Desenho da frente e da traseira, em metros. \`q\`: distância do meio e altura.
 * Preenche \`boca\` (contorno das entradas de ar), \`trama\` (desenho da grade),
 * \`diurna\` (luz da frente), \`vermelha\` (freio) e \`branca\` (ré).
 */
export const DESENHOS: Record<Familia, string> = {
  esportivo: `
    vec2 i = vec2(q.x + (q.y - 0.36) * 0.7, q.y);
    boca = min(ret(i, vec2(0.62, 0.36), vec2(0.2, 0.085), 0.03), ret(q, vec2(0.0, 0.3), vec2(0.3, 0.045), 0.02));
    trama = step(0.35, fract(q.y * 28.0));
    diurna = dentro(ret(i, vec2(0.62, 0.475), vec2(0.19, 0.008), 0.004));
    vermelha = max(dentro(ret(q, vec2(0.0, 0.7), vec2(0.86, 0.012), 0.01)), dentro(ret(q, vec2(0.7, 0.685), vec2(0.16, 0.03), 0.02)));
    branca = dentro(ret(q, vec2(0.42, 0.665), vec2(0.07, 0.012), 0.01));`,
  gt: `
    float abre = 0.4 + (0.55 - q.y) * 0.35;
    boca = min(ret(q, vec2(0.0, 0.4), vec2(abre, 0.15), 0.06), ret(q, vec2(0.76, 0.33), vec2(0.1, 0.06), 0.02));
    trama = step(0.4, fract(vLugar.x * 22.0 + 0.5));
    diurna = dentro(ret(vec2(q.x, q.y - (q.x - 0.7) * 0.2), vec2(0.72, 0.5), vec2(0.15, 0.009), 0.005));
    vermelha = max(dentro(abs(bola(q, vec2(0.52, 0.66), 0.058)) - 0.017), dentro(abs(bola(q, vec2(0.72, 0.66), 0.058)) - 0.017));
    branca = dentro(bola(q, vec2(0.52, 0.66), 0.022));`,
  hatch: `
    boca = min(ret(q, vec2(0.0, 0.345), vec2(0.56 - (q.y - 0.3) * 0.5, 0.095), 0.03), ret(q, vec2(0.79, 0.36), vec2(0.045, 0.1), 0.02));
    vec2 h = vec2(vLugar.x * 20.0, q.y * 23.0);
    h.x += 0.5 * mod(floor(h.y), 2.0);
    trama = step(0.3, length(fract(h) - 0.5));
    diurna = max(dentro(ret(q, vec2(0.0, 0.53), vec2(0.5, 0.007), 0.004)), dentro(ret(q, vec2(0.7, 0.515), vec2(0.11, 0.014), 0.008)));
    vermelha = max(dentro(ret(q, vec2(0.8, 0.8), vec2(0.03, 0.12), 0.015)), dentro(ret(q, vec2(0.66, 0.9), vec2(0.16, 0.022), 0.015)));
    branca = dentro(ret(q, vec2(0.7, 0.72), vec2(0.05, 0.016), 0.01));`,
  prototipo: `
    boca = min(ret(q, vec2(0.0, 0.31), vec2(0.5, 0.06), 0.02), ret(vec2(q.x + (q.y - 0.42) * 0.9, q.y), vec2(0.7, 0.42), vec2(0.1, 0.11), 0.03));
    trama = 1.0;
    diurna = 0.0;
    for (int k = 0; k < 3; k++) diurna = max(diurna, dentro(ret(q, vec2(0.655 + 0.07 * float(k), 0.42), vec2(0.012, 0.06), 0.006)));
    vermelha = max(dentro(ret(q, vec2(0.82, 0.6), vec2(0.022, 0.13), 0.012)), dentro(ret(q, vec2(0.0, 0.66), vec2(0.03, 0.045), 0.01)));
    branca = dentro(ret(q, vec2(0.74, 0.5), vec2(0.03, 0.014), 0.008));`,
}

function pintar(g: THREE.BufferGeometry, cor: number) {
  const s = g.index ? g.toNonIndexed() : g
  s.deleteAttribute('uv')
  const c = new THREE.Color(cor)
  const n = s.getAttribute('position').count
  s.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => c.toArray()).flat()), 3))
  return s
}
/** Gira um perfil (raio, posição no eixo) em volta do eixo da roda. */
const girado = (perfil: [number, number][], partes: number, cor: number) =>
  pintar(new THREE.LatheGeometry(perfil.map(([r, x]) => new THREE.Vector2(r, x)), partes).rotateZ(-Math.PI / 2), cor)

/** Raio da roda: do cubo até o aro, com largura em cada ponta. */
function raio(angulo: number, dentro: number, fora: number, cor: number, torto = 0, grosso = 0.028) {
  const forma = new THREE.Shape([
    new THREE.Vector2(-dentro, 0.035), new THREE.Vector2(dentro, 0.035),
    new THREE.Vector2(fora + torto, 0.268), new THREE.Vector2(-fora + torto, 0.268),
  ])
  const g = new THREE.ExtrudeGeometry(forma, { depth: grosso, bevelEnabled: false })
  return pintar(g.rotateY(Math.PI / 2).translate(0.075, 0, 0).rotateX(angulo), cor)
}

const VOLTA = Math.PI * 2
/** Roda desenhada por código. O Esportivo usa a roda do próprio modelo 3D. */
export function criarRoda(familia: Exclude<Familia, 'esportivo'>, perto: boolean) {
  const partes = perto ? 40 : 18
  const aro = { gt: 0x3a3d44, hatch: 0xe9eaec, prototipo: 0xb9bdc4 }[familia]
  const pecas = [
    girado([[0.262, -0.12], [0.345, -0.128], [0.384, -0.1], [0.384, 0.1], [0.345, 0.128], [0.27, 0.122]], partes, 0x0d0d0f),
    girado([[0.272, 0.124], [0.262, 0.112], [0.248, -0.11]], partes, aro),
    girado([[0.248, -0.03], [0.19, -0.03], [0.19, 0.0], [0.02, 0.0]], partes, 0x2c2d30),
    girado([[0.058, 0.07], [0.05, 0.112], [0.001, 0.116]], perto ? 20 : 8, aro),
  ]
  if (familia === 'gt') for (let i = 0; i < 12; i++) pecas.push(raio((i * VOLTA) / 12, 0.013, 0.009, aro, i % 2 ? 0.03 : -0.03))
  if (familia === 'hatch') for (let i = 0; i < 5; i++) pecas.push(raio((i * VOLTA) / 5, 0.03, 0.055, aro, 0, 0.036))
  if (familia === 'prototipo') {
    pecas.push(girado([[0.268, 0.112], [0.16, 0.122], [0.05, 0.116]], partes, aro))
    for (let i = 0; i < 9; i++) {
      const corte = new THREE.BoxGeometry(0.006, 0.085, 0.024).translate(0.119, 0.205, 0).rotateX((i * VOLTA) / 9)
      pecas.push(pintar(corte, 0x0b0b0d))
    }
  }
  return mergeGeometries(pecas)
}

/** Emblema da marca: um planeta com a órbita em volta. */
const emblema = () =>
  textura(128, 128, (g) => {
    g.translate(64, 64)
    g.fillStyle = '#0c1024'
    g.beginPath()
    g.arc(0, 0, 60, 0, VOLTA)
    g.fill()
    g.strokeStyle = '#dfe5f2'
    g.lineWidth = 7
    g.stroke()
    g.fillStyle = '#dfe5f2'
    g.beginPath()
    g.arc(0, 0, 20, 0, VOLTA)
    g.fill()
    g.rotate(-0.5)
    g.strokeStyle = '#22d3ee'
    g.lineWidth = 7
    g.beginPath()
    g.ellipse(0, 0, 44, 15, 0, 0, VOLTA)
    g.stroke()
  })

const placa = (texto: string) =>
  textura(256, 80, (g) => {
    g.fillStyle = '#e8eaee'
    g.fillRect(0, 0, 256, 80)
    g.fillStyle = '#12306b'
    g.fillRect(0, 0, 256, 16)
    g.fillStyle = '#15171c'
    g.font = 'bold 46px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(texto, 128, 50, 236)
  })

const letreiro = (texto: string) =>
  textura(256, 48, (g) => {
    g.fillStyle = '#e6e9ef'
    g.font = 'italic bold 38px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    // Contorno escuro: aparece em qualquer pintura
    g.strokeStyle = '#0b0d12'
    g.lineWidth = 7
    g.lineJoin = 'round'
    g.strokeText(texto.toUpperCase(), 128, 26, 240)
    g.fillText(texto.toUpperCase(), 128, 26, 240)
  })

const materiais = new Map<string, THREE.Material>()
function adesivo(chave: string, criar: () => THREE.Texture) {
  let m = materiais.get(chave)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: criar(), transparent: true, metalness: 0.2, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })
    materiais.set(chave, m)
  }
  return m
}

/** Encosta o emblema, a placa e o nome na carroceria, seguindo a curva dela. */
export function criarAdesivos(nome: string, carroceria: THREE.BufferGeometry[], alturas: { frente: number; tras: number; placa: number }) {
  const mira = new THREE.Raycaster()
  const alvo = new THREE.Group()
  for (const g of carroceria) alvo.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))
  const grupo = new THREE.Group()
  function colar(material: THREE.Material, x: number, y: number, lado: 1 | -1, largura: number, altura: number) {
    mira.set(new THREE.Vector3(x, y, lado * 5), new THREE.Vector3(0, 0, -lado))
    const toque = mira.intersectObject(alvo, true)[0]
    if (!toque?.face) return
    const n = toque.face.normal.clone()
    if (n.z * lado < 0) n.negate()
    const m = new THREE.Mesh(new THREE.PlaneGeometry(largura, altura), material)
    m.position.copy(toque.point).addScaledVector(n, 0.012)
    m.lookAt(m.position.clone().add(n))
    grupo.add(m)
  }
  const marca = adesivo('emblema', emblema)
  colar(marca, 0, alturas.frente, 1, 0.13, 0.13)
  colar(marca, 0, alturas.tras, -1, 0.13, 0.13)
  colar(adesivo(`placa ${nome}`, () => placa(`ORB ${nome.length}K26`)), 0, alturas.placa, -1, 0.42, 0.13)
  colar(adesivo(`nome ${nome}`, () => letreiro(nome)), 0.5, alturas.placa + 0.02, -1, 0.34, 0.064)
  return grupo
}
