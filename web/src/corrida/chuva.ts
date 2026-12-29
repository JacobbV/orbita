// Pista molhada: o asfalto vira espelho, com poças e respingos, e a chuva cai em volta da câmera.
import * as THREE from 'three'
import { verLeve } from './sombra'

/** Altura do asfalto. O espelho só funciona em pista plana, como a da cidade. */
const PLANO = 0.05

/** Contas repetidas nos desenhos de água: sorteio e manchas suaves. */
const RUIDO = `
  float sorte(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 97.0); }
  float manchas(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(sorte(i), sorte(i+vec2(1,0)), f.x), mix(sorte(i+vec2(0,1)), sorte(i+vec2(1,1)), f.x), f.y); }`

export type Espelho = ReturnType<typeof criarEspelho>

/** Desenha a cena de cabeça para baixo em uma imagem, que o asfalto usa como reflexo. */
export function criarEspelho() {
  const imagem = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const camera = new THREE.PerspectiveCamera()
  verLeve(camera)
  const matriz = new THREE.Matrix4()
  const uniformes = { espelho: { value: imagem.texture }, matrizDoEspelho: { value: matriz }, relogio: { value: 0 }, ligado: { value: 0 } }
  const olhar = new THREE.Vector3()
  const plano = new THREE.Plane()
  const corte = new THREE.Vector4()
  const q = new THREE.Vector4()

  return {
    uniformes,
    imagem,
    redimensionar(l: number, a: number) {
      imagem.setSize(Math.max(2, Math.round(l / 2)), Math.max(2, Math.round(a / 2)))
    },
    desenhar(desenhista: THREE.WebGLRenderer, cena: THREE.Scene, de: THREE.PerspectiveCamera) {
      de.updateMatrixWorld()
      // A mesma câmera, embaixo do chão, olhando para cima
      camera.position.copy(de.position)
      camera.position.y = 2 * PLANO - de.position.y
      de.getWorldDirection(olhar)
      olhar.y *= -1
      camera.up.set(0, 1, 0).applyQuaternion(de.quaternion)
      camera.up.y *= -1
      camera.lookAt(olhar.add(camera.position))
      camera.updateMatrixWorld()
      camera.projectionMatrix.copy(de.projectionMatrix)
      matriz.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      matriz.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      // Corta tudo o que está abaixo do asfalto (técnica do plano de corte oblíquo, de Eric Lengyel)
      plano.set(olhar.set(0, 1, 0), -PLANO).applyMatrix4(camera.matrixWorldInverse)
      corte.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant)
      const p = camera.projectionMatrix
      q.set((Math.sign(corte.x) + p.elements[8]!) / p.elements[0]!, (Math.sign(corte.y) + p.elements[9]!) / p.elements[5]!, -1, (1 + p.elements[10]!) / p.elements[14]!)
      corte.multiplyScalar(2 / corte.dot(q))
      p.elements[2] = corte.x
      p.elements[6] = corte.y
      p.elements[10] = corte.z + 1
      p.elements[14] = corte.w
      camera.projectionMatrixInverse.copy(p).invert()

      const sombras = desenhista.shadowMap.autoUpdate
      desenhista.shadowMap.autoUpdate = false
      desenhista.setRenderTarget(imagem)
      desenhista.clear()
      desenhista.render(cena, camera)
      desenhista.setRenderTarget(null)
      desenhista.shadowMap.autoUpdate = sombras
    },
  }
}

/** Deixa um material do chão molhado: mais escuro, com poças que refletem a cena. */
export function molhar(m: THREE.MeshStandardMaterial, espelho: Espelho, asfalto = false) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, espelho.uniformes)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 matrizDoEspelho; varying vec4 vNoEspelho; varying vec3 vNoMundo;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vNoEspelho = matrizDoEspelho * vec4(vNoMundo, 1.0);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D espelho; uniform float relogio, ligado; varying vec4 vNoEspelho; varying vec3 vNoMundo;
        ${RUIDO}
        // Anéis das gotas que caem na água
        vec2 gotas(vec2 p){
          vec2 c = floor(p); float r = sorte(c); float t = fract(relogio * 1.3 + r * 7.0);
          vec2 d = fract(p) - 0.5 - (vec2(sorte(c + 3.7), sorte(c + 9.1)) - 0.5) * 0.5;
          float l = length(d); float anel = sin((l - t * 0.42) * 46.0) * smoothstep(0.09, 0.0, abs(l - t * 0.42)) * (1.0 - t) * smoothstep(0.0, 0.12, t);
          return d / max(l, 0.01) * anel; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float agua = manchas(vNoMundo.xz * vec2(0.16, 0.16)) * 0.65 + manchas(vNoMundo.xz * 0.47 + 9.0) * 0.35;
        float poca = smoothstep(0.5, 0.66, agua);
        ${asfalto ? '// A água tapa os grãos: molhado fica mais liso que seco\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * textureLod(map, vMapUv, 7.0).rgb, mix(0.55, 0.9, poca));' : ''}
        diffuseColor.rgb *= mix(0.6, 0.42, poca);`)
      .replace('#include <opaque_fragment>', `
        {
          float longe = length(vViewPosition);
          float raso = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0);
          float quanto = mix(0.12, 0.07, poca) + 0.9 * pow(1.0 - raso, 3.2);
          vec2 onda = (gotas(vNoMundo.xz * 2.3) + gotas(vNoMundo.xz * 3.1 + 5.0)) * poca * smoothstep(45.0, 8.0, longe);
          vec2 uvE = vNoEspelho.xy / vNoEspelho.w + onda * 0.014;
          // Asfalto áspero estica a luz para baixo; na poça, a imagem é nítida
          float espalha = mix(0.1, 0.006, poca);
          vec3 visto = vec3(0.0); float peso = 0.0;
          for (int i = -6; i <= 6; i++) {
            float k = float(i) / 6.0; float w = 1.0 - 0.8 * k * k;
            // Um ponto para cada lado: sem isso a imagem borrada mostra os quadradinhos
            vec2 abre = vec2(i % 2 == 0 ? 0.1 : -0.1, k) * espalha;
            visto += min(textureLod(espelho, uvE + abre, mix(3.4, 0.4, poca)).rgb, vec3(6.0)) * w; peso += w;
          }
          visto /= peso;
          outgoingLight += ligado * visto * quanto * mix(1.05, 1.25, poca);
        }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `molhado ${asfalto}`
}

/** Riscos de chuva em uma caixa que anda com a câmera. */
export function criarChuva(quantas: number) {
  const lado = 34
  const alto = 18
  const pos = new Float32Array(quantas * 12)
  const canto = new Float32Array(quantas * 8)
  const ordem: number[] = []
  for (let i = 0; i < quantas; i++) {
    const p = [Math.random() * lado, Math.random() * alto, Math.random() * lado]
    for (let v = 0; v < 4; v++) {
      pos.set(p, (i * 4 + v) * 3)
      canto.set([v % 2 ? 1 : -1, v > 1 ? 1 : 0], (i * 4 + v) * 2)
    }
    ordem.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('canto', new THREE.BufferAttribute(canto, 2))
  g.setIndex(ordem)
  const uniformes = { olho: { value: new THREE.Vector3() }, relogio: { value: 0 }, vento: { value: new THREE.Vector3() } }
  const malha = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: uniformes,
      vertexShader: `
        attribute vec2 canto; uniform vec3 olho, vento; uniform float relogio; varying float forca;
        void main(){
          vec3 caixa = vec3(${lado}.0, ${alto}.0, ${lado}.0);
          vec3 cai = vec3(0.6, -11.0, 0.2);
          vec3 p = mod(position + cai * relogio * (0.85 + 0.3 * fract(position.x * 7.0)) - olho, caixa) - caixa * 0.5 + olho;
          // O risco estica conforme a velocidade da câmera
          vec3 risco = (cai - vento) * 0.013;
          vec3 aoOlho = p - cameraPosition;
          float d = length(aoOlho);
          vec3 l = normalize(cross(risco, aoOlho)) * canto.x * (0.002 + d * 0.0005);
          forca = smoothstep(17.0, 6.0, d) * smoothstep(0.7, 2.5, d) * (0.35 + 0.65 * canto.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + risco * canto.y + l, 1.0);
        }`,
      fragmentShader: 'varying float forca; void main(){ gl_FragColor = vec4(vec3(0.62, 0.7, 0.85) * forca * 0.22, 1.0); }',
    }),
  )
  malha.frustumCulled = false
  malha.renderOrder = 5
  return {
    malha,
    atualizar(camera: THREE.Vector3, vx: number, vz: number, dt: number) {
      uniformes.relogio.value += dt
      uniformes.olho.value.copy(camera)
      uniformes.vento.value.set(vx, 0, vz)
    },
  }
}

/** Feixe de luz no ar: um cone que clareia perto da lâmpada e some embaixo. */
export function materialDoFeixe(cor: number, forca: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { cor: { value: new THREE.Color(cor).multiplyScalar(forca) } },
    vertexShader: `
      varying float desce; varying vec3 vN, vV;
      void main(){
        desce = uv.y;
        #ifdef USE_INSTANCING
          mat4 m = modelViewMatrix * instanceMatrix;
        #else
          mat4 m = modelViewMatrix;
        #endif
        vec4 p = m * vec4(position, 1.0);
        vN = normalize(mat3(m) * normal); vV = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 cor; varying float desce; varying vec3 vN, vV;
      void main(){
        // Some na borda do cone, para não parecer um objeto. Na beira de baixo a conta passa um fio de zero:
        // raiz de número negativo vira ponto preto, e desenhava um anel no chão
        float meio = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        gl_FragColor = vec4(cor * meio * pow(max(desce, 0.0), 1.7), 1.0);
      }`,
  })
}
