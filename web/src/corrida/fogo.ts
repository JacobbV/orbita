// Faíscas do metal raspando e fogo que estoura no escapamento.
import * as THREE from 'three'
import { textura } from './texturas'

export function criarFaiscas(quantas: number) {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 1, 3, 2])
  const onde = new THREE.InstancedBufferAttribute(new Float32Array(quantas * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const rumo = new THREE.InstancedBufferAttribute(new Float32Array(quantas * 3), 3).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('onde', onde)
  g.setAttribute('rumo', rumo)
  g.instanceCount = 0
  const malha = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      // Cada faísca é um risco esticado no sentido em que ela voa
      vertexShader: `
        attribute vec4 onde; attribute vec3 rumo; varying float vida; varying float corte;
        void main(){
          vec4 a = viewMatrix * vec4(onde.xyz, 1.0);
          vec4 b = viewMatrix * vec4(onde.xyz - rumo * 0.028, 1.0);
          vec2 d = b.xy - a.xy; d = length(d) > 0.0001 ? normalize(d) : vec2(0.0, 1.0);
          vec4 p = mix(a, b, position.y);
          p.xy += vec2(-d.y, d.x) * position.x * (0.007 + 0.0008 * -p.z);
          vida = onde.w; corte = position.y;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying float vida; varying float corte;
        void main(){
          gl_FragColor = vec4(mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.8, 0.4), vida) * 5.0 * vida, 1.0 - corte * 0.8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  malha.frustumCulled = false
  malha.renderOrder = 5
  interface Faisca { x: number; y: number; z: number; vx: number; vy: number; vz: number; chao: number; idade: number; vida: number }
  let vivas: Faisca[] = []
  return {
    malha,
    limpar() {
      vivas = []
      g.instanceCount = 0
    },
    /** Solta `n` faíscas em um ponto, levadas pela velocidade do carro. */
    soltar(n: number, x: number, y: number, z: number, vx: number, vz: number, chao: number) {
      const r = () => Math.random() - 0.5
      for (let i = 0; i < n && vivas.length < quantas; i++) {
        const leva = 0.35 + Math.random() * 0.55
        vivas.push({ x, y, z, vx: vx * leva + r() * 5, vy: 0.6 + Math.random() * 3.6, vz: vz * leva + r() * 5, chao, idade: 0, vida: 0.25 + Math.random() * 0.45 })
      }
    },
    atualizar(dt: number) {
      vivas = vivas.filter((f) => (f.idade += dt) < f.vida)
      vivas.forEach((f, i) => {
        f.vy -= 9.8 * dt
        f.x += f.vx * dt
        f.y += f.vy * dt
        f.z += f.vz * dt
        if (f.y < f.chao && f.vy < 0) {
          f.y = f.chao
          f.vy *= -0.4
        }
        onde.setXYZW(i, f.x, f.y, f.z, 1 - f.idade / f.vida)
        rumo.setXYZ(i, f.vx, f.vy, f.vz)
      })
      g.instanceCount = vivas.length
      malha.visible = vivas.length > 0
      onde.needsUpdate = rumo.needsUpdate = true
    },
  }
}

/** Quando o fogo sai: na troca de marcha com o pé embaixo ou ao tirar o pé em giro alto. */
export function criarEstouro() {
  let trocava = false
  let pisava = false
  let acabaEm = 0
  return {
    /** Força do fogo agora, de 0 a 1. */
    forca: 0,
    avancar(rpm: number, trocando: boolean, pisando: boolean, dt: number) {
      if ((trocando && !trocava && rpm > 4200) || (pisava && !pisando && !trocando && rpm > 5000)) acabaEm = trocando ? 0.12 : 0.3
      trocava = trocando
      pisava = pisando
      acabaEm = Math.max(0, acabaEm - dt)
      // Pipoca em vez de queimar direto
      this.forca = acabaEm > 0 && Math.random() < 0.75 ? 0.5 + Math.random() * 0.5 : 0
    },
  }
}

let labareda: THREE.Texture | null = null
/** Uma chama em cada saída do escapamento, sempre virada para a câmera. */
export function criarFogo(saidas: THREE.Vector3[]) {
  labareda ??= textura(128, 128, (g) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, 128, 128)
    const m = g.createRadialGradient(64, 64, 2, 64, 64, 62)
    for (const [t, c] of [[0, '#fff6dc'], [0.14, '#ffc861'], [0.34, '#e8611a'], [0.62, '#4a1206'], [1, '#000000']] as const) m.addColorStop(t, c)
    g.fillStyle = m
    g.fillRect(0, 0, 128, 128)
  })
  const material = new THREE.SpriteMaterial({ map: labareda, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })
  const grupo = new THREE.Group()
  for (const s of saidas) {
    const chama = new THREE.Sprite(material)
    chama.position.copy(s)
    grupo.add(chama)
  }
  return {
    grupo,
    acender(forca: number) {
      grupo.visible = forca > 0
      if (!forca) return
      material.color.setScalar(1.4 + forca * 2.2)
      material.rotation = Math.random() * 6.28
      for (const c of grupo.children) c.scale.set(0.34 + forca * 0.36, 0.28 + forca * 0.3, 1)
    },
  }
}
