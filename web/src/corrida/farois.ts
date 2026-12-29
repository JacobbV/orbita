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
      grupo.add(halo)
      return { halo, onde: new THREE.Vector3(l * luz[0], luz[1], z) }
    })
    return { frente, material, pares, peca: [luz[2], luz[3]] as const }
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

  // O vermelho das lanternas que cai no asfalto, logo atrás do carro
  const vermelho = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
    uniforms: { cor: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 p; void main(){ p = vec2(uv.x * 2.0 - 1.0, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Nasce embaixo do para-choque, larga como o carro, e some para trás
    fragmentShader: `uniform vec3 cor; varying vec2 p;
      void main(){ float d = p.y; gl_FragColor = vec4(cor * exp(-p.x * p.x * 5.0) * smoothstep(0.0, 0.22, d) * pow(max(1.0 - d, 0.0), 2.0) * smoothstep(1.0, 0.7, abs(p.x)), 1.0); }`,
  })
  const atras = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5).rotateX(-Math.PI / 2).translate(0, 0.09, 0), vermelho)
  atras.geometry.rotateY(Math.PI).translate(0, 0, halos[1]!.pares[0]!.onde.z - 1.6)
  grupo.add(atras)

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
      vermelho.uniforms['cor']!.value.setRGB(freando ? 0.42 : 0.06, freando ? 0.022 : 0.003, freando ? 0.014 : 0.002)
      for (const { frente, material, pares, peca } of halos) {
        rumo.copy(olho).sub(pares[0]!.onde).normalize()
        // De perto o brilho fica do tamanho e da forma da lâmpada; de longe a luz se espalha no olho
        const d = olho.distanceTo(pares[0]!.onde)
        const abre = Math.min(frente ? 2.2 : 1.2, d * (frente ? 0.024 : 0.013))
        const longe = THREE.MathUtils.smoothstep(d, 5, 45)
        const k = Math.max(0, frente ? rumo.z : -rumo.z) ** 1.5 * (0.3 + 0.7 * longe)
        if (frente) material.color.setRGB(1.5 * k, 1.6 * k, 1.8 * k)
        else material.color.setRGB((freando ? 2.6 : 0.7) * k, (freando ? 0.22 : 0.05) * k, (freando ? 0.16 : 0.04) * k)
        for (const { halo, onde } of pares) {
          halo.visible = k > 0.01
          halo.scale.set(peca[0] * 2.7 + abre, peca[1] * 7 + abre, 1)
          // Um pouco na direção da câmera, para a lataria não cortar o brilho
          halo.position.copy(onde).addScaledVector(rumo.copy(olho).sub(onde).normalize(), 0.45)
        }
      }
    },
  }
}
