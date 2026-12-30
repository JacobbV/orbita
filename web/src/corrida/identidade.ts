// Emblema, placa e nome dos carros. Marca e modelos são inventados para o jogo.
import * as THREE from 'three'
import { textura } from './texturas'

export type Marca = 'Orbe' | 'Bravanti' | 'Nokari' | 'Dromak' | 'Valtorre'

/** Funções usadas pelos desenhos abaixo: retângulo com borda suave. */
export const FUNCOES = `
float ret(vec2 p, vec2 c, vec2 m, float r) { vec2 d = abs(p - c) - m + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float dentro(float d) { return 1.0 - smoothstep(-0.5, 0.5, d / max(fwidth(d), 0.0005)); }
`

const VOLTA = Math.PI * 2
/** Emblemas: Orbe é um planeta com a órbita em volta, Bravanti são dois chifres, Nokari é uma onda, Dromak são duas montanhas e Valtorre é uma torre em V. */
const emblema = (marca: Marca) =>
  textura(128, 128, (g) => {
    g.translate(64, 64)
    g.fillStyle = '#0c1024'
    g.beginPath()
    g.arc(0, 0, 60, 0, VOLTA)
    g.fill()
    g.strokeStyle = '#dfe5f2'
    g.lineWidth = 7
    g.stroke()
    g.lineCap = g.lineJoin = 'round'
    if (marca === 'Bravanti') {
      g.strokeStyle = '#ff5a2a'
      g.lineWidth = 11
      g.beginPath()
      g.moveTo(-34, -26)
      g.quadraticCurveTo(-34, 4, 0, 8)
      g.quadraticCurveTo(34, 4, 34, -26)
      g.moveTo(-15, 14)
      g.lineTo(0, 36)
      g.lineTo(15, 14)
      g.stroke()
      return
    }
    if (marca === 'Dromak') {
      g.fillStyle = '#f59e0b'
      for (const [x, y, l] of [[-12, -30, 30], [18, -10, 22]] as const) {
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + l, 28)
        g.lineTo(x - l, 28)
        g.fill()
        g.fillStyle = '#dfe5f2'
      }
      return
    }
    if (marca === 'Valtorre') {
      g.strokeStyle = '#a78bfa'
      g.lineWidth = 11
      g.beginPath()
      g.moveTo(-32, -26)
      g.lineTo(0, 34)
      g.lineTo(32, -26)
      g.stroke()
      g.strokeStyle = '#dfe5f2'
      g.lineWidth = 9
      g.beginPath()
      g.moveTo(0, -34)
      g.lineTo(0, 8)
      g.stroke()
      return
    }
    if (marca === 'Nokari') {
      g.strokeStyle = '#4ade80'
      g.lineWidth = 11
      for (const y of [-14, 12]) {
        g.beginPath()
        g.moveTo(-38, y + 6)
        g.bezierCurveTo(-14, y - 28, 8, y + 32, 38, y - 6)
        g.stroke()
      }
      return
    }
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

export interface Alturas { frente: number; tras: number; placa: number; placaFrente: number; nome: number }

/** Encosta o emblema, as placas e o nome na carroceria, seguindo a curva dela. */
export function criarAdesivos(nome: string, fabrica: Marca, carroceria: THREE.BufferGeometry, alturas: Alturas) {
  const mira = new THREE.Raycaster()
  const alvo = new THREE.Mesh(carroceria, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
  const grupo = new THREE.Group()
  function tocar(x: number, y: number, lado: 1 | -1) {
    mira.set(new THREE.Vector3(x, y, lado * 5), new THREE.Vector3(0, 0, -lado))
    return mira.intersectObject(alvo)[0]?.point
  }
  function colar(material: THREE.Material, x: number, y: number, lado: 1 | -1, largura: number, altura: number) {
    // Quatro cantos na lataria dão a inclinação; o ponto mais saliente dá a distância
    const [a, b, c, d] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => tocar(x + (i! * largura) / 2.2, y + (j! * altura) / 2.2, lado))
    const meio = tocar(x, y, lado)
    if (!a || !b || !c || !d || !meio) return
    const n = new THREE.Vector3().crossVectors(d.clone().sub(a), c.clone().sub(b)).normalize()
    if (n.z * lado < 0) n.negate()
    // Traseira curva: o ponto que passa do plano pode estar no meio do caminho, não nos cantos
    const entre = [-0.4, -0.25, 0.25, 0.4].flatMap((i) => [-0.4, 0, 0.4].map((j) => tocar(x + i * largura, y + j * altura, lado))).filter((p) => !!p)
    const saliente = Math.max(...[a, b, c, d, ...entre].map((p) => p.clone().sub(meio).dot(n)), 0)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(largura, altura), material)
    m.position.copy(meio).addScaledVector(n, saliente + (largura > 0.4 ? 0.02 : 0.008))
    m.lookAt(m.position.clone().add(n))
    grupo.add(m)
  }
  const marca = adesivo(`emblema ${fabrica}`, () => emblema(fabrica))
  const daPlaca = adesivo(`placa ${nome}`, () => placa(`${fabrica.slice(0, 3).toUpperCase()} ${nome.length}K26`))
  colar(marca, 0, alturas.frente, 1, 0.12, 0.12)
  colar(marca, 0, alturas.tras, -1, 0.12, 0.12)
  colar(daPlaca, 0, alturas.placa, -1, 0.46, 0.15)
  colar(daPlaca, 0, alturas.placaFrente, 1, 0.46, 0.15)
  colar(adesivo(`nome ${nome}`, () => letreiro(nome)), 0.5, alturas.nome, -1, 0.34, 0.064)
  return grupo
}
