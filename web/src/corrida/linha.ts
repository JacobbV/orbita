// Linha guia: setas no chão pelo traçado de corrida. Verde: pode acelerar.
// Amarelo: tire o pé. Vermelho: freie. A cor passa de uma para a outra aos poucos.
import * as THREE from 'three'
import type { Pista } from './pista'
import type { Relevo } from './relevo'
import { SO_NA_TELA } from './sombra'
import { tracar } from './tracado'

const ALCANCE = 150
const METADE = 0.55

export function criarLinha(pista: Pista, relevo: Relevo) {
  const { passo, lado, segura } = tracar(pista)
  const total = lado.length
  const visiveis = Math.ceil(ALCANCE / passo)
  // O começo se repete no fim, para a linha não sumir na largada
  const n = total + visiveis + 2
  const pos = new Float32Array(n * 6)
  const guia = new Float32Array(n * 6)
  const ordem: number[] = []
  for (let i = 0; i < n; i++) {
    ;[1, -1].forEach((beira, j) => {
      const p = pista.ponto(i * passo, lado[i % total]! + beira * METADE)
      pos.set([p.x, relevo.alturaDaPista(p.x, p.z) + 0.09, p.z], i * 6 + j * 3)
      guia.set([beira, i * passo, segura[i % total]!], i * 6 + j * 3)
    })
    if (i < n - 1) ordem.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('guia', new THREE.BufferAttribute(guia, 3))
  g.setIndex(ordem)
  const uniformes = {
    onde: { value: 0 },
    velocidade: { value: 0 },
    verde: { value: new THREE.Color(0x22d06e) },
    amarelo: { value: new THREE.Color(0xffc21a) },
    vermelho: { value: new THREE.Color(0xf5261c) },
  }
  const malha = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: uniformes,
      vertexShader: `
        attribute vec3 guia; uniform float onde, velocidade; varying vec2 vSeta; varying float vFalta, vSobra;
        void main(){
          vSeta = guia.xy; vFalta = guia.y - onde;
          // Daqui até este ponto ainda dá para frear um pouco
          vSobra = guia.z - sqrt(max(0.0, velocidade * velocidade - 8.0 * max(0.0, vFalta)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 verde, amarelo, vermelho; varying vec2 vSeta; varying float vFalta, vSobra;
        void main(){
          float x = abs(vSeta.x);
          // Setas em V, com a ponta para a frente; de longe viram uma faixa lisa, sem piscar
          float y = (vSeta.y + x * 0.75) / 2.6;
          float fino = fwidth(y);
          float seta = smoothstep(0.0, max(fino, 0.02), 0.27 - abs(fract(y) - 0.5));
          seta = mix(seta, 0.54, smoothstep(0.25, 0.7, fino));
          float beira = 1.0 - smoothstep(1.0 - max(fwidth(x) * 1.5, 0.06), 1.0, x);
          vec3 cor = mix(vermelho, amarelo, smoothstep(-5.0, -1.0, vSobra));
          cor = mix(cor, verde, smoothstep(0.0, 4.0, vSobra));
          float some = smoothstep(2.0, 7.0, vFalta) * (1.0 - smoothstep(${(ALCANCE * 0.6).toFixed(1)}, ${(ALCANCE * 0.95).toFixed(1)}, vFalta));
          gl_FragColor = vec4(cor, seta * beira * some * 0.8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  malha.frustumCulled = false
  malha.visible = false
  malha.layers.set(SO_NA_TELA)
  return {
    malha,
    /** Mostra as setas à frente do carro, com a cor pela velocidade dele. */
    atualizar(s: number, u: number) {
      uniformes.onde.value = s
      uniformes.velocidade.value = u
      g.setDrawRange(Math.floor(s / passo) * 6, visiveis * 6)
    },
  }
}
