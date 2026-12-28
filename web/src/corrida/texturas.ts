// Texturas desenhadas pelo próprio jogo: nenhuma imagem de terceiros.
import * as THREE from 'three'
import { sorteio } from './relevo'

export function textura(largura: number, altura: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  pintar(tela.getContext('2d')!)
  const t = new THREE.CanvasTexture(tela)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const repetir = (t: THREE.Texture) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Asfalto: pedrinhas claras e escuras, manchas largas e algumas trincas. */
export function asfalto() {
  const n = 512
  return repetir(
    textura(n, n, (g) => {
      const r = sorteio(11)
      g.fillStyle = '#8c8c90'
      g.fillRect(0, 0, n, n)
      for (let i = 0; i < 40; i++) {
        const x = r() * n
        const y = r() * n
        const raio = 40 + r() * 90
        // Repete nas bordas para a emenda não aparecer
        for (const dx of [-n, 0, n])
          for (const dy of [-n, 0, n]) {
            const m = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, raio)
            m.addColorStop(0, i % 2 ? '#0000000f' : '#ffffff0f')
            m.addColorStop(1, '#00000000')
            g.fillStyle = m
            g.fillRect(0, 0, n, n)
          }
      }
      for (let i = 0; i < 34000; i++) {
        const tom = 85 + r() * 110
        g.fillStyle = `rgba(${tom},${tom},${tom + 4},0.5)`
        g.fillRect(r() * n, r() * n, 1 + r() * 1.6, 1 + r() * 1.6)
      }
      g.strokeStyle = '#2b2b2f66'
      for (let i = 0; i < 5; i++) {
        let x = 60 + r() * (n - 120)
        let y = 60 + r() * (n - 120)
        g.lineWidth = 1.2
        g.beginPath()
        g.moveTo(x, y)
        for (let k = 0; k < 9; k++) {
          x += (r() - 0.5) * 34
          y += (r() - 0.3) * 20
          g.lineTo(x, y)
        }
        g.stroke()
      }
    }),
  )
}

/** Grama vista de cima: milhares de folhinhas em vários verdes. */
export function grama() {
  const n = 512
  return repetir(
    textura(n, n, (g) => {
      const r = sorteio(23)
      g.fillStyle = '#6f8242'
      g.fillRect(0, 0, n, n)
      for (let i = 0; i < 26000; i++) {
        const x = r() * n
        const y = r() * n
        const c = r()
        g.strokeStyle = `hsla(${62 + r() * 28},${30 + r() * 22}%,${22 + c * 30}%,0.6)`
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + (r() - 0.5) * 7, y - 2 - r() * 7)
        g.stroke()
      }
    }),
  )
}

/** Duas árvores lado a lado: um pinheiro e uma árvore de copa redonda. */
export function arvores() {
  return textura(1024, 1024, (g) => {
    const r = sorteio(5)
    // Pinheiro
    g.fillStyle = '#4a3423'
    g.fillRect(247, 640, 18, 384)
    for (let y = 30; y < 940; y += 5) {
      const meia = 14 + ((y - 30) / 910) ** 0.85 * 205 * (0.8 + 0.2 * Math.sin(y * 0.16))
      for (let k = 0; k < 15; k++) {
        const lado = r() * 2 - 1
        const x = 256 + lado * meia
        const luz = 12 + (lado * 0.5 + 0.5) * 13 + r() * 9
        g.strokeStyle = `hsl(${98 + r() * 26},${26 + r() * 16}%,${luz}%)`
        g.lineWidth = 2 + r() * 2.5
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + lado * 16 + (r() - 0.5) * 8, y + 12 + r() * 20)
        g.stroke()
      }
    }
    // Copa redonda
    g.fillStyle = '#54402c'
    g.fillRect(756, 640, 24, 384)
    for (let i = 0; i < 9000; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r())
      const x = 768 + Math.cos(a) * d * 225 * (0.9 + 0.1 * Math.sin(a * 7))
      const y = 440 + Math.sin(a) * d * 300 * (0.92 + 0.08 * Math.cos(a * 9))
      const luz = 15 + (x - 543) / 34 + (740 - y) / 60 + r() * 9
      g.fillStyle = `hsl(${72 + r() * 30},${30 + r() * 16}%,${luz}%)`
      g.beginPath()
      g.ellipse(x, y, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 7)
      g.fill()
    }
  })
}

/** Moita de capim para a beira da pista. */
export function capim() {
  return textura(256, 128, (g) => {
    const r = sorteio(9)
    for (let i = 0; i < 170; i++) {
      const x = 14 + r() * 228
      const alto = 40 + r() * 78
      g.strokeStyle = `hsl(${58 + r() * 30},${34 + r() * 18}%,${24 + r() * 26}%)`
      g.lineWidth = 1.5 + r() * 2
      g.beginPath()
      g.moveTo(x, 128)
      g.quadraticCurveTo(x + (r() - 0.5) * 10, 128 - alto * 0.6, x + (r() - 0.5) * 44, 128 - alto)
      g.stroke()
    }
  })
}

/** Direção do sol: baixo, à frente e à direita na largada. */
export const SOL = new THREE.Vector3(-0.5, 0.27, 0.82).normalize()

/** Céu de fim de tarde, com brilho em volta do sol e nuvens finas. */
export function criarCeu() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { sol: { value: SOL } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 d; uniform vec3 sol;
        float s(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(s(i), s(i+vec2(1,0)), f.x), mix(s(i+vec2(0,1)), s(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec3 n = normalize(d);
          float h = max(n.y, 0.0);
          float perto = max(dot(n, sol), 0.0);
          vec3 cor = mix(vec3(0.80, 0.38, 0.15), vec3(0.42, 0.36, 0.38), smoothstep(0.0, 0.26, h));
          cor = mix(cor, vec3(0.10, 0.19, 0.38), smoothstep(0.14, 0.75, h));
          cor += vec3(1.0, 0.42, 0.10) * pow(perto, 7.0) * 0.35;
          cor += vec3(1.0, 0.62, 0.28) * pow(perto, 90.0) * 0.9;
          cor += vec3(6.0, 5.0, 3.6) * smoothstep(0.99965, 0.99985, perto);
          vec2 p = n.xz / (n.y + 0.12) * vec2(1.1, 2.4);
          float nuvem = r(p) * 0.5 + r(p * 2.3 + 4.0) * 0.3 + r(p * 5.1) * 0.2;
          nuvem = smoothstep(0.5, 0.85, nuvem) * smoothstep(0.02, 0.16, n.y);
          cor = mix(cor, vec3(0.85, 0.48, 0.32) + pow(perto, 8.0) * vec3(0.7, 0.4, 0.2), nuvem * 0.6);
          gl_FragColor = vec4(cor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
}
