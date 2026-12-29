// Luzes dos carros à noite: clarão no chão, halo dos faróis e das lanternas.
// São desenhos que somam luz, bem mais leves que um farol de verdade por carro.
import * as THREE from 'three'
import type { Estilo } from './carro3d'
import { materialDoFeixe } from './chuva'
import { textura } from './texturas'

/** À esquerda, um halo redondo; à direita, a mancha dos dois faróis no asfalto. */
const desenho = () =>
  textura(512, 256, (g) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, 512, 256)
    const halo = g.createRadialGradient(128, 128, 0, 128, 128, 126)
    for (const [t, v] of [[0, 1], [0.08, 0.75], [0.2, 0.28], [0.5, 0.07], [1, 0]] as const) halo.addColorStop(t, `rgba(255,255,255,${v})`)
    g.fillStyle = halo
    g.fillRect(0, 0, 256, 256)
    g.beginPath()
    g.rect(258, 0, 254, 256)
    g.clip()
    g.globalCompositeOperation = 'lighter'
    // O carro fica embaixo do desenho, e a luz abre para cima
    g.filter = 'blur(16px)'
    for (const x of [362, 406]) {
      const m = g.createRadialGradient(x, 190, 4, x, 150, 118)
      m.addColorStop(0, '#ffffff78')
      m.addColorStop(0.45, '#ffffff40')
      m.addColorStop(1, '#ffffff00')
      g.fillStyle = m
      g.beginPath()
      g.moveTo(x - 10, 232)
      g.lineTo(x + 10, 232)
      g.lineTo(x + 78, 22)
      g.lineTo(x - 78, 22)
      g.fill()
    }
  })

let mapa: THREE.Texture | null = null

/** Acha na carroceria a profundidade em que a peça de luz está. */
export function profundidade(forma: THREE.BufferGeometry, [x, y]: readonly number[], frente: boolean) {
  const p = forma.getAttribute('position')
  let z = 0
  for (let i = 0; i < p.count; i++)
    if (Math.abs(p.getX(i) - x!) < 0.12 && Math.abs(p.getY(i) - y!) < 0.06) z = frente ? Math.max(z, p.getZ(i)) : Math.min(z, p.getZ(i))
  return z
}

export function criarFarois({ luzes }: Estilo, forma: THREE.BufferGeometry) {
  mapa ??= desenho()
  const comum = { map: mapa, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }
  const grupo = new THREE.Group()

  const uvDoHalo = mapa.clone()
  uvDoHalo.repeat.set(0.5, 1)
  /** Um halo em cada lâmpada, sempre virado para a câmera. */
  const halos = [true, false].map((frente) => {
    const luz = frente ? luzes.farol : luzes.freio
    const z = profundidade(forma, luz, frente)
    const material = new THREE.SpriteMaterial({ ...comum, map: uvDoHalo })
    const pares = [-1, 1].map((l) => {
      const halo = new THREE.Sprite(material)
      halo.scale.setScalar(frente ? 1.7 : 1.4)
      grupo.add(halo)
      return { halo, onde: new THREE.Vector3(l * luz[0], luz[1], z) }
    })
    return { frente, material, pares }
  })

  // A mancha dos faróis no asfalto
  const mancha = new THREE.PlaneGeometry(13, 26, 4, 10).rotateX(-Math.PI / 2).rotateY(Math.PI)
  const uv = mancha.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.505 + uv.getX(i) * 0.495)
  mancha.translate(0, 0.09, halos[0]!.pares[0]!.onde.z + 12.2)
  const chao = new THREE.MeshBasicMaterial({ ...comum, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })
  chao.color.setRGB(0.24, 0.22, 0.18)
  const noChao = new THREE.Mesh(mancha, chao)
  grupo.add(noChao)

  // Feixe de luz no ar, um em cada farol
  const cone = new THREE.ConeGeometry(1.5, 11, 18, 1, true).translate(0, -5.5, 0).rotateX(-Math.PI / 2 + 0.03)
  const feixe = materialDoFeixe(0xdfe9ff, 0.13)
  for (const { onde } of halos[0]!.pares) {
    const m = new THREE.Mesh(cone, feixe)
    m.position.copy(onde)
    m.renderOrder = 4
    grupo.add(m)
  }

  const olho = new THREE.Vector3()
  const rumo = new THREE.Vector3()
  return {
    grupo,
    /** O jogador já tem um farol de verdade no chão. */
    noChao,
    /** De frente a lâmpada ofusca; de lado, quase não se vê. */
    atualizar(camera: THREE.Camera, freando: boolean) {
      grupo.updateWorldMatrix(true, false)
      grupo.worldToLocal(olho.copy(camera.position))
      for (const { frente, material, pares } of halos) {
        rumo.copy(olho).sub(pares[0]!.onde).normalize()
        const k = Math.max(0, frente ? rumo.z : -rumo.z) ** 1.5
        if (frente) material.color.setRGB(1.5 * k, 1.6 * k, 1.8 * k)
        else material.color.setRGB((freando ? 2.6 : 0.7) * k, (freando ? 0.22 : 0.05) * k, (freando ? 0.16 : 0.04) * k)
        for (const { halo, onde } of pares) {
          halo.visible = k > 0.01
          // Um pouco na direção da câmera, para a lataria não cortar o brilho
          halo.position.copy(onde).addScaledVector(rumo.copy(olho).sub(onde).normalize(), 0.45)
        }
      }
    },
  }
}
