// Sombra suave nos cantos: onde duas superfícies se encontram chega menos luz, como embaixo do carro,
// na caixa de roda e no pé dos muros. Calculada pela profundidade da imagem, na metade do tamanho.
import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'

const VERTICE = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const LONGE = 'float longeDe(float z){ float n = z * 2.0 - 1.0; return perto.y * perto.x * 2.0 / (perto.y + perto.x - n * (perto.y - perto.x)); }'

export class Cantos extends Pass {
  /** Profundidade do quadro, para quem vem depois na fila. */
  fundo: THREE.Texture | null = null
  private camera: THREE.PerspectiveCamera
  private alvos = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }))
  private folha = new FullScreenQuad()
  private medir = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { fundo: { value: null }, perto: { value: new THREE.Vector2() }, abre: { value: new THREE.Vector4() } },
    vertexShader: VERTICE,
    fragmentShader: `
      uniform sampler2D fundo; uniform vec2 perto; uniform vec4 abre; varying vec2 vUv;
      ${LONGE}
      // Sempre no centro de um ponto da imagem cheia: na emenda entre dois, a conta oscila e risca a tela
      vec3 lugar(vec2 u){
        vec2 t = vec2(textureSize(fundo, 0));
        vec2 i = clamp(floor(u * t + 0.01), vec2(0.0), t - 1.0);
        u = (i + 0.5) / t;
        float d = longeDe(texelFetch(fundo, ivec2(i), 0).x);
        return vec3(((u * 2.0 - 1.0) * abre.xy + abre.zw) * d, -d);
      }
      // Na beira da tela um dos vizinhos é o próprio ponto: fica o outro
      vec3 melhor(vec3 a, vec3 b){ return dot(b, b) < 1e-9 || (dot(a, a) > 1e-9 && abs(a.z) < abs(b.z)) ? a : b; }
      void main(){
        vec3 p = lugar(vUv);
        if (-p.z > 90.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; }
        vec2 px = 1.0 / vec2(textureSize(fundo, 0));
        // A normal sai dos vizinhos mais próximos em profundidade, para não errar nas quinas
        vec3 e = p - lugar(vUv - vec2(px.x, 0.0)), d = lugar(vUv + vec2(px.x, 0.0)) - p;
        vec3 b = p - lugar(vUv - vec2(0.0, px.y)), c = lugar(vUv + vec2(0.0, px.y)) - p;
        vec3 n = normalize(cross(melhor(e, d), melhor(b, c)));
        float raio = 0.75;
        // Quanto o raio ocupa na tela
        vec2 passo = min(raio / (-p.z * 2.0 * abre.xy), vec2(0.16));
        vec2 q = mod(floor(gl_FragCoord.xy), 4.0);
        float gira = (q.x * 4.0 + q.y) * 0.3926991 * 5.0;
        float soma = 0.0;
        for (int i = 0; i < 12; i++) {
          float f = (float(i) + 0.5) / 12.0;
          float a = float(i) * 2.3999632 + gira;
          vec2 u = vUv + vec2(cos(a), sin(a)) * passo * (0.08 + 0.92 * f);
          // Fora da tela não se sabe o que há: não conta
          if (u != clamp(u, 0.0, 1.0)) continue;
          vec3 v = lugar(u) - p;
          float l = dot(v, v);
          soma += max(0.0, dot(v, n) - 0.012 - 0.0022 * -p.z) / (l + 0.02) * sqrt(l) * smoothstep(raio * raio, 0.0, l);
        }
        float claro = max(0.0, 1.0 - soma / 12.0 * 3.4);
        gl_FragColor = vec4(mix(claro, 1.0, smoothstep(45.0, 90.0, -p.z)), -p.z, 0.0, 1.0);
      }`,
  })
  private alisar = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { imagem: { value: null } },
    vertexShader: VERTICE,
    fragmentShader: `
      uniform sampler2D imagem; varying vec2 vUv;
      void main(){
        vec2 px = 1.0 / vec2(textureSize(imagem, 0));
        vec2 eu = texture2D(imagem, vUv).xy;
        float s = 0.0, n = 0.0;
        for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
          vec2 c = texture2D(imagem, vUv + (vec2(float(x), float(y)) - 1.5) * px).xy;
          float w = max(0.001, 1.0 - abs(c.y - eu.y) / (0.04 * eu.y + 0.03));
          s += c.x * w; n += w;
        }
        gl_FragColor = vec4(s / n, eu.y, 0.0, 1.0);
      }`,
  })
  private escurecer = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { imagem: { value: null }, cantos: { value: null }, fundo: { value: null }, perto: { value: new THREE.Vector2() } },
    vertexShader: VERTICE,
    fragmentShader: `
      uniform sampler2D imagem, cantos, fundo; uniform vec2 perto; varying vec2 vUv;
      ${LONGE}
      void main(){
        vec4 c = texture2D(imagem, vUv);
        float d = longeDe(texture2D(fundo, vUv).x);
        // Junta os quatro vizinhos que estão na mesma distância
        vec2 t = vec2(textureSize(cantos, 0)), g = vUv * t - 0.5, i = floor(g), f = g - i;
        float s = 0.0, n = 0.0;
        for (int k = 0; k < 4; k++) {
          vec2 o = vec2(float(k % 2), float(k / 2));
          vec2 a = texture2D(cantos, (i + o + 0.5) / t).xy;
          float w = (abs(1.0 - o.x - f.x) * abs(1.0 - o.y - f.y) + 0.01) * max(0.001, 1.0 - abs(a.y - d) / (0.05 * d + 0.03));
          s += a.x * w; n += w;
        }
        // Lâmpada e reflexo do sol não escurecem
        float luz = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor = vec4(c.rgb * mix(s / n, 1.0, smoothstep(0.9, 2.5, luz)), c.a);
      }`,
  })

  constructor(camera: THREE.PerspectiveCamera) {
    super()
    this.camera = camera
  }
  override setSize(l: number, a: number) {
    for (const t of this.alvos) t.setSize(Math.ceil(l / 2), Math.ceil(a / 2))
  }
  private pintar(d: THREE.WebGLRenderer, material: THREE.ShaderMaterial, onde: THREE.WebGLRenderTarget | null) {
    this.folha.material = material
    d.setRenderTarget(onde)
    this.folha.render(d)
  }
  override render(d: THREE.WebGLRenderer, escreve: THREE.WebGLRenderTarget, le: THREE.WebGLRenderTarget) {
    const { camera: c, medir, alisar, escurecer, alvos } = this
    this.fundo = le.depthTexture
    const p = c.projectionMatrix.elements
    medir.uniforms['fundo']!.value = escurecer.uniforms['fundo']!.value = le.depthTexture
    ;(medir.uniforms['abre']!.value as THREE.Vector4).set(1 / p[0]!, 1 / p[5]!, p[8]! / p[0]!, p[9]! / p[5]!)
    for (const m of [medir, escurecer]) (m.uniforms['perto']!.value as THREE.Vector2).set(c.near, c.far)
    this.pintar(d, medir, alvos[0]!)
    alisar.uniforms['imagem']!.value = alvos[0]!.texture
    this.pintar(d, alisar, alvos[1]!)
    escurecer.uniforms['imagem']!.value = le.texture
    escurecer.uniforms['cantos']!.value = alvos[1]!.texture
    this.pintar(d, escurecer, escreve)
  }
}
