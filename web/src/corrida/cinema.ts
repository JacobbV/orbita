// Acabamento de cinema, só no computador: clarão em volta das luzes fortes e cor própria de cada pista.
import * as THREE from 'three'
import { Borrao } from './borrao'
import { Cantos } from './cantos'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

export interface Filme {
  /** Força, tamanho e brilho mínimo do clarão. */
  clarao: [number, number, number]
  /** Cor puxada nas sombras e nas luzes (0,5 não muda). */
  sombras: [number, number, number]
  luzes: [number, number, number]
  contraste: number
  saturacao: number
}

/** Soma várias imagens da mesma cena parada: é assim que o modo foto desfoca o fundo como uma lente de verdade. */
class Media extends Pass {
  quantas = 0
  private soma = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private copia = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
  private folha = new FullScreenQuad(this.copia)
  constructor() {
    super()
    this.enabled = false
  }
  override setSize(l: number, a: number) {
    this.soma.setSize(l, a)
    this.quantas = 0
  }
  override render(d: THREE.WebGLRenderer, escreve: THREE.WebGLRenderTarget, le: THREE.WebGLRenderTarget) {
    const limpa = d.autoClear
    d.autoClear = false
    this.copia.map = le.texture
    this.copia.opacity = 1 / ++this.quantas
    d.setRenderTarget(this.soma)
    this.folha.render(d)
    this.copia.map = this.soma.texture
    this.copia.opacity = 1
    d.setRenderTarget(escreve)
    this.folha.render(d)
    d.autoClear = limpa
  }
}

export function criarCinema(desenhista: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const tela = new THREE.Vector2()
  desenhista.getDrawingBufferSize(tela)
  // A profundidade fica guardada: o borrão precisa saber onde está cada ponto da imagem
  const depthTexture = new THREE.DepthTexture(tela.x, tela.y, THREE.UnsignedIntType)
  const fila = new EffectComposer(desenhista, new THREE.WebGLRenderTarget(tela.x, tela.y, { type: THREE.HalfFloatType, samples: 4, depthTexture }))
  const clarao = new UnrealBloomPass(tela.clone().multiplyScalar(0.5), 0.3, 0.5, 1)
  const filme = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      sombras: { value: new THREE.Vector3() },
      luzes: { value: new THREE.Vector3() },
      contraste: { value: 1 },
      saturacao: { value: 1 },
      relogio: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec3 sombras, luzes; uniform float contraste, saturacao, relogio; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(y), c, saturacao);
        c = mix(c, c * c * (3.0 - 2.0 * c), contraste);
        c += (sombras - 0.5) * (1.0 - smoothstep(0.0, 0.55, y)) * 0.35 + (luzes - 0.5) * smoothstep(0.35, 1.0, y) * 0.35;
        vec2 d = vUv - 0.5;
        c *= 1.0 - 0.32 * smoothstep(0.25, 0.85, dot(d, d) * 1.7);
        c += (fract(sin(dot(gl_FragCoord.xy + relogio, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  fila.addPass(new RenderPass(cena, camera))
  const cantos = new Cantos(camera)
  fila.addPass(cantos)
  const media = new Media()
  fila.addPass(media)
  const borrao = new Borrao(camera, cantos)
  fila.addPass(borrao)
  fila.addPass(clarao)
  fila.addPass(new OutputPass())
  fila.addPass(filme)
  return {
    borrao,
    usar(f: Filme) {
      ;[clarao.strength, clarao.radius, clarao.threshold] = f.clarao
      const u = filme.uniforms as Record<string, THREE.IUniform>
      ;(u['sombras']!.value as THREE.Vector3).set(...f.sombras)
      ;(u['luzes']!.value as THREE.Vector3).set(...f.luzes)
      u['contraste']!.value = f.contraste
      u['saturacao']!.value = f.saturacao
    },
    redimensionar(l: number, a: number) {
      fila.setPixelRatio(desenhista.getPixelRatio())
      fila.setSize(l, a)
    },
    /** `amostra`: 0 começa uma foto nova; `null` é o jogo normal, sem somar. */
    desenhar(amostra: number | null = null, borrar = false) {
      borrao.enabled = borrar
      media.enabled = amostra !== null
      if (!amostra) media.quantas = 0
      filme.uniforms['relogio']!.value = (performance.now() / 40) % 997
      fila.render()
    },
  }
}
