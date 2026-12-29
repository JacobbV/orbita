// Marcas de pneu que ficam no asfalto e nuvens que saem das rodas: fumaça na
// derrapagem, poeira na terra e respingo na pista molhada.
import * as THREE from 'three'
import type { Tema } from './circuitos'

/** Marcas no chão, em um rolo: as mais novas apagam as mais velhas. Sem `terra`, é a borracha da derrapagem. */
export function criarMarcas(quantas: number, terra?: { cor: THREE.Color; forca: number; meia: number; passo: number }) {
  const pos = new Float32Array(quantas * 12)
  const forcas = new Float32Array(quantas * 4)
  const lados = new Float32Array(quantas * 4)
  const ordem: number[] = []
  for (let i = 0; i < quantas; i++) {
    lados.set([1, -1, 1, -1], i * 4)
    const v = i * 4
    ordem.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
  }
  const g = new THREE.BufferGeometry()
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)
  const aForca = new THREE.BufferAttribute(forcas, 1).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', aPos)
  g.setAttribute('forca', aForca)
  g.setAttribute('lado', new THREE.BufferAttribute(lados, 1))
  g.setIndex(ordem)
  const malha = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { cor: { value: terra?.cor ?? new THREE.Color() } },
      vertexShader: `
        attribute float forca, lado; varying float vForca, vLado; varying float longe; varying vec2 vLugar;
        void main(){ vLugar = position.xz; vForca = forca; vLado = lado; vec4 p = modelViewMatrix * vec4(position, 1.0); longe = -p.z; gl_Position = projectionMatrix * p; }`,
      // Bordas mais escuras que o meio, como a banda de um pneu
      fragmentShader: terra ? `
        varying float vForca, vLado; varying float longe; varying vec2 vLugar; uniform vec3 cor;
        float sorte(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float manchas(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(sorte(i), sorte(i+vec2(1,0)), f.x), mix(sorte(i+vec2(0,1)), sorte(i+vec2(1,1)), f.x), f.y); }
        // Terra falhada: quanto mais limpo o pneu, menos pedaços ficam
        void main(){
          vec2 p = mod(vLugar, 200.0);
          float n = manchas(p * 7.0) * 0.55 + manchas(p * 23.0) * 0.45;
          float a = smoothstep(1.0 - vForca, 1.35 - vForca, n + 0.22) * smoothstep(1.0, 0.55, abs(vLado)) * smoothstep(260.0, 120.0, longe) * step(0.001, vForca);
          gl_FragColor = vec4(cor * (0.75 + 0.5 * n), a * ${terra.forca.toFixed(2)});
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` : `
        varying float vForca, vLado; varying float longe;
        void main(){
          float l = abs(vLado);
          float a = vForca * (0.62 + 0.38 * smoothstep(0.25, 0.75, l)) * smoothstep(1.0, 0.86, l) * smoothstep(260.0, 120.0, longe);
          gl_FragColor = vec4(vec3(0.008), a * 0.72);
        }`,
    }),
  )
  malha.frustumCulled = false
  malha.renderOrder = 1
  let proxima = 0
  /** Quantas já foram usadas: o resto nem vai para a placa de vídeo. */
  let usadas = 0
  g.setDrawRange(0, 0)
  /** Última ponta de cada pneu: [esquerda, direita, força]. */
  const pontas = new Map<number, { x: number; z: number; e: number[]; d: number[]; forca: number }>()
  return {
    malha,
    limpar() {
      forcas.fill(0)
      aForca.clearUpdateRanges()
      aForca.needsUpdate = true
      pontas.clear()
      proxima = usadas = 0
      g.setDrawRange(0, 0)
    },
    /** Cópia de tudo o que está no chão, para pôr de volta depois do replay. */
    guardar: () => ({ pos: pos.slice(0, usadas * 12), forcas: forcas.slice(0, usadas * 4), proxima, usadas }),
    devolver(g0: { pos: Float32Array; forcas: Float32Array; proxima: number; usadas: number }) {
      pos.set(g0.pos)
      forcas.set(g0.forcas)
      ;({ proxima, usadas } = g0)
      pontas.clear()
      g.setDrawRange(0, usadas * 6)
      aPos.clearUpdateRanges()
      aForca.clearUpdateRanges()
      aPos.needsUpdate = aForca.needsUpdate = true
    },
    /** Continua (ou interrompe, com força 0) a marca de um pneu. */
    riscar(pneu: number, x: number, z: number, altura: (x: number, z: number) => number, forca: number) {
      const antes = pontas.get(pneu)
      if (forca <= 0.02) {
        if (antes) pontas.delete(pneu)
        return
      }
      const [dx, dz] = antes ? [x - antes.x, z - antes.z] : [0, 1]
      const d = Math.hypot(dx, dz)
      if (antes && d < (terra?.passo ?? 0.35)) return
      const meia = terra?.meia ?? 0.115
      const [lx, lz] = [(dz / d) * meia, (-dx / d) * meia]
      const ponta = (s: number) => [x + lx * s, altura(x + lx * s, z + lz * s) + 0.075, z + lz * s]
      const nova = { x, z, e: ponta(1), d: ponta(-1), forca: antes ? forca : 0 }
      pontas.set(pneu, nova)
      if (!antes || d > 6) return
      const i = proxima
      proxima = (proxima + 1) % quantas
      if (usadas < quantas) g.setDrawRange(0, ++usadas * 6)
      // Primeiro trecho: ainda não se sabia a direção
      if (antes.forca === 0) {
        antes.e = [antes.x + lx, antes.e[1]!, antes.z + lz]
        antes.d = [antes.x - lx, antes.d[1]!, antes.z - lz]
      }
      pos.set([...antes.e, ...antes.d, ...nova.e, ...nova.d], i * 12)
      forcas.set([antes.forca, antes.forca, forca, forca], i * 4)
      aPos.addUpdateRange(i * 12, 12)
      aForca.addUpdateRange(i * 4, 4)
      aPos.needsUpdate = aForca.needsUpdate = true
    },
    /** Depois de desenhar: esquece o que já foi mandado para a placa de vídeo. */
    enviado() {
      aPos.clearUpdateRanges()
      aForca.clearUpdateRanges()
    },
  }
}

export type TipoDeNuvem = 'fumaca' | 'poeira' | 'agua'
const NUVENS = {
  fumaca: { vida: 1.5, comeco: 0.35, fim: 2.4, alto: 0.24, sobe: 0.9 },
  poeira: { vida: 0.9, comeco: 0.25, fim: 1.8, alto: 0.42, sobe: 0.55 },
  agua: { vida: 0.55, comeco: 0.25, fim: 1.9, alto: 0.23, sobe: 1.3 },
}

export function criarNuvens(quantas: number) {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 1, 3, 2])
  const onde = new THREE.InstancedBufferAttribute(new Float32Array(quantas * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const cara = new THREE.InstancedBufferAttribute(new Float32Array(quantas * 3), 3).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('onde', onde)
  g.setAttribute('cara', cara)
  g.instanceCount = 0
  const cores = { fumaca: new THREE.Color(), poeira: new THREE.Color(), agua: new THREE.Color() }
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { cores: { value: [cores.fumaca, cores.poeira, cores.agua] } },
    vertexShader: `
      attribute vec4 onde; attribute vec3 cara; uniform vec3 cores[3];
      varying vec2 vUv; varying float vAlto, vSemente; varying vec3 vCor;
      void main(){
        vec4 p = viewMatrix * vec4(onde.xyz, 1.0);
        float s = sin(cara.z), c = cos(cara.z);
        p.xy += mat2(c, s, -s, c) * position.xy * onde.w;
        vUv = position.xy; vSemente = cara.z;
        vCor = cores[int(cara.y + 0.5)];
        // Perto demais da câmera, a nuvem some para não tampar a tela
        vAlto = cara.x * smoothstep(1.2, 6.8, -p.z);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying float vAlto, vSemente; varying vec3 vCor;
      float sorte(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float manchas(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(sorte(i), sorte(i+vec2(1,0)), f.x), mix(sorte(i+vec2(0,1)), sorte(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float r = length(vUv);
        float n = manchas(vUv * 2.2 + vSemente * 9.0) * 0.65 + manchas(vUv * 5.0 + vSemente * 3.0) * 0.35;
        float a = vAlto * smoothstep(1.0, 0.15, r + (n - 0.5) * 0.7);
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCor * (0.82 + 0.3 * n), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const malha = new THREE.Mesh(g, material)
  malha.frustumCulled = false
  malha.renderOrder = 4
  interface Nuvem { tipo: TipoDeNuvem; idade: number; x: number; y: number; z: number; vx: number; vz: number; alto: number; giro: number; tamanho: number }
  let vivas: Nuvem[] = []
  const tipos = ['fumaca', 'poeira', 'agua'] as const

  return {
    malha,
    limpar() {
      vivas = []
      g.instanceCount = 0
    },
    /** A nuvem não tem luz própria: a cor vem da hora do dia. */
    clima(tema: Tema) {
      const claro = tema.noite ? 0.13 : 0.62
      const ar = new THREE.Color(tema.neblina.cor)
      cores.fumaca.setRGB(1, 1, 1).lerp(ar, 0.35).multiplyScalar(claro)
      cores.agua.setRGB(0.85, 0.92, 1).lerp(ar, 0.3).multiplyScalar(claro * (tema.noite ? 2.4 : 1.25))
      cores.poeira.set(tema.chao.fundo).lerp(new THREE.Color(0x8f7350), 0.75).multiplyScalar(claro)
    },
    soltar(tipo: TipoDeNuvem, x: number, y: number, z: number, vx: number, vz: number, forca: number) {
      if (vivas.length >= quantas) return
      const r = () => Math.random() - 0.5
      vivas.push({ tipo, idade: 0, x: x + r() * 0.3, y, z: z + r() * 0.3, vx: vx + r() * 1.6, vz: vz + r() * 1.6, alto: forca, giro: Math.random() * 6.28, tamanho: 0.8 + Math.random() * 0.5 })
    },
    atualizar(dt: number) {
      vivas = vivas.filter((n) => (n.idade += dt) < NUVENS[n.tipo].vida)
      vivas.forEach((n, i) => {
        const { vida, comeco, fim, alto, sobe } = NUVENS[n.tipo]
        const t = n.idade / vida
        const para = Math.exp(-2.2 * dt)
        n.vx *= para
        n.vz *= para
        n.x += n.vx * dt
        n.z += n.vz * dt
        n.y += sobe * (1 - t * 0.6) * dt
        const tamanho = (comeco + (fim - comeco) * Math.sqrt(t)) * n.tamanho * (0.55 + 0.45 * n.alto)
        onde.setXYZW(i, n.x, n.y + tamanho * 0.45, n.z, tamanho)
        cara.setXYZ(i, alto * n.alto * Math.min(1, t * 9) * (1 - t) ** 1.4, tipos.indexOf(n.tipo), n.giro + t * 0.5)
      })
      g.instanceCount = vivas.length
      malha.visible = vivas.length > 0
      onde.needsUpdate = cara.needsUpdate = true
    },
  }
}
