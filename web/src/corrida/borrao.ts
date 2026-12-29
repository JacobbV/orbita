// Borrão de movimento, como em uma câmera de verdade: o que passa rápido pela tela sai riscado,
// o carro seguido fica nítido e as rodas borram girando. Só na imagem completa do computador.
import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'

/** Tempo em que a "câmera" fica aberta, em segundos. É igual em telas de 60 ou de 180 quadros. */
const ABERTURA = 0.009
/** Maior risco permitido, em parte da altura da tela. */
const LIMITE = 0.045
const CARROS = 8

export interface Andando {
  carro: THREE.Object3D
  /** Metros por segundo, para o giro das rodas. */
  u: number
  raio: number
  /** Lugar das rodas: distância do meio, eixo da frente e eixo de trás. */
  rodas: [number, number, number]
}

const VERTICE = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

export class Borrao extends Pass {
  private camera: THREE.PerspectiveCamera
  /** Quem guardou a profundidade deste quadro. */
  private medida: { fundo: THREE.Texture | null }
  private antes = new THREE.Matrix4()
  private agora = new THREE.Matrix4()
  private lugar = new THREE.Vector3(Infinity, 0, 0)
  private conta = new THREE.Matrix4()
  private anteriores = new Map<THREE.Object3D, THREE.Matrix4>()
  private setas = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  private folha = new FullScreenQuad()
  private medir = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      fundo: { value: null },
      volta: { value: new THREE.Matrix4() },
      antes: { value: new THREE.Matrix4() },
      quantos: { value: 0 },
      // Do mundo para dentro do carro, e de dentro do carro para o mundo de antes
      dentro: { value: Array.from({ length: CARROS }, () => new THREE.Matrix4()) },
      foi: { value: Array.from({ length: CARROS }, () => new THREE.Matrix4()) },
      rodas: { value: Array.from({ length: CARROS }, () => new THREE.Vector4()) },
      giro: { value: new Float32Array(CARROS) },
      ritmo: { value: 1 },
      tela: { value: 1 },
    },
    vertexShader: VERTICE,
    fragmentShader: `
      uniform sampler2D fundo; uniform mat4 volta, antes; uniform int quantos; uniform float ritmo, tela;
      uniform mat4 dentro[${CARROS}], foi[${CARROS}]; uniform vec4 rodas[${CARROS}]; uniform float giro[${CARROS}];
      varying vec2 vUv;
      void main(){
        float z = texture2D(fundo, vUv).x;
        vec4 p = volta * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0);
        vec3 lugar = p.xyz / p.w, era = lugar;
        float quem = 0.0;
        for (int i = 0; i < ${CARROS}; i++) {
          if (i >= quantos) break;
          vec3 l = (dentro[i] * vec4(lugar, 1.0)).xyz;
          if (abs(l.x) > 1.2 || l.y < 0.0 || l.y > 1.7 || abs(l.z) > 2.6) continue;
          quem = float(i * 2 + 1);
          // rodas: raio, distância do meio, eixo da frente e eixo de trás
          vec4 r = rodas[i];
          vec2 d = vec2(l.y - r.x, l.z - (l.z > 0.0 ? r.z : r.w));
          if (dot(d, d) < r.x * r.x && abs(l.x) > r.y - 0.16) {
            quem += 1.0;
            l.yz += vec2(d.y, -d.x) * giro[i];
          }
          era = (foi[i] * vec4(l, 1.0)).xyz;
          break;
        }
        vec4 q = antes * vec4(era, 1.0);
        vec2 v = q.w > 0.0 ? (vUv - (q.xy / q.w * 0.5 + 0.5)) * ritmo : vec2(0.0);
        float t = length(v * vec2(tela, 1.0));
        if (t > ${LIMITE}) v *= ${LIMITE} / t;
        gl_FragColor = vec4(v, quem, 1.0);
      }`,
  })
  private riscar = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { imagem: { value: null }, setas: { value: null } },
    vertexShader: VERTICE,
    fragmentShader: `
      uniform sampler2D imagem, setas; varying vec2 vUv;
      void main(){
        vec4 eu = texture2D(setas, vUv);
        vec4 c = texture2D(imagem, vUv);
        vec2 passos = abs(eu.xy) * vec2(textureSize(imagem, 0));
        if (max(passos.x, passos.y) > 1.0) {
          float solto = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          float n = 1.0;
          for (int i = 0; i < 10; i++) {
            vec2 u = vUv + eu.xy * ((float(i) + 0.5 + solto) / 10.0 - 0.5);
            // Cada coisa só se mistura com ela mesma: o carro nítido não vaza para a pista
            float igual = step(abs(texture2D(setas, u).z - eu.z), 0.5);
            c += texture2D(imagem, u) * igual;
            n += igual;
          }
          c /= n;
        }
        gl_FragColor = c;
      }`,
  })

  constructor(camera: THREE.PerspectiveCamera, medida: { fundo: THREE.Texture | null }) {
    super()
    this.medida = medida
    this.camera = camera
    this.enabled = false
  }

  /** Diz o que se moveu neste quadro. Devolve se há o que borrar. */
  preparar(carros: Andando[], dt: number) {
    const { camera, medir, conta } = this
    camera.updateMatrixWorld()
    this.agora.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    // Corte de câmera ou jogo parado: nada de risco
    const seguiu = this.lugar.distanceTo(camera.position) < 6 && dt > 0
    const u = medir.uniforms as Record<string, THREE.IUniform>
    const dentro = u['dentro']!.value as THREE.Matrix4[]
    const foi = u['foi']!.value as THREE.Matrix4[]
    const lista = carros.slice(0, CARROS)
    lista.forEach(({ carro, u: anda, raio, rodas }, i) => {
      carro.updateWorldMatrix(true, false)
      const velha = this.anteriores.get(carro) ?? new THREE.Matrix4().copy(carro.matrixWorld)
      dentro[i]!.copy(carro.matrixWorld).invert()
      foi[i]!.copy(velha)
      ;(u['rodas']!.value as THREE.Vector4[])[i]!.set(raio, ...rodas)
      ;(u['giro']!.value as Float32Array)[i] = (anda * dt) / raio
      this.anteriores.set(carro, velha.copy(carro.matrixWorld))
    })
    u['quantos']!.value = lista.length
    ;(u['volta']!.value as THREE.Matrix4).copy(conta.copy(this.agora).invert())
    ;(u['antes']!.value as THREE.Matrix4).copy(this.antes)
    u['ritmo']!.value = Math.min(3, ABERTURA / Math.max(dt, 0.001))
    u['tela']!.value = camera.aspect
    this.antes.copy(this.agora)
    this.lugar.copy(camera.position)
    return seguiu
  }
  /** Carros trocados: esquece os antigos. */
  esquecer() {
    this.anteriores.clear()
  }
  override setSize(l: number, a: number) {
    this.setas.setSize(l, a)
  }
  override render(d: THREE.WebGLRenderer, escreve: THREE.WebGLRenderTarget, le: THREE.WebGLRenderTarget) {
    this.medir.uniforms['fundo']!.value = this.medida.fundo
    this.folha.material = this.medir
    d.setRenderTarget(this.setas)
    this.folha.render(d)
    this.riscar.uniforms['imagem']!.value = le.texture
    this.riscar.uniforms['setas']!.value = this.setas.texture
    this.folha.material = this.riscar
    d.setRenderTarget(escreve)
    this.folha.render(d)
  }
}
