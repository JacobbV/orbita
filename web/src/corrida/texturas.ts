// Texturas desenhadas pelo próprio jogo: nenhuma imagem de terceiros.
import * as THREE from 'three'
import type { Tema } from './circuitos'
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

/** Chão visto de cima: milhares de folhinhas ou gravetos. `matiz` 62 é verde e 24 é terra. */
export function grama(fundo = '#6f8242', matiz = 62) {
  const n = 512
  return repetir(
    textura(n, n, (g) => {
      const r = sorteio(23)
      g.fillStyle = fundo
      g.fillRect(0, 0, n, n)
      for (let i = 0; i < 26000; i++) {
        const x = r() * n
        const y = r() * n
        const c = r()
        g.strokeStyle = `hsla(${matiz + r() * 28},${30 + r() * 22}%,${22 + c * 30}%,0.6)`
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

/** Um mandacaru e um arbusto seco de galhos finos, lado a lado. */
export function caatinga() {
  return textura(1024, 1024, (g) => {
    const r = sorteio(15)
    g.lineCap = 'round'
    g.lineJoin = 'round'
    // Braços do cacto: o mesmo caminho pintado do contorno escuro para o meio claro
    const bracos: [number, number][][] = [
      [[256, 1024], [256, 130]],
      [[256, 700], [110, 660], [104, 330]],
      [[256, 590], [392, 560], [400, 210]],
      [[256, 440], [180, 415], [176, 235]],
      [[400, 420], [470, 400], [474, 300]],
    ]
    for (const [largura, cor] of [[74, '#2c3f26'], [60, '#46613a'], [38, '#587546'], [12, '#7c9560']] as const)
      for (const b of bracos) {
        g.strokeStyle = cor
        g.lineWidth = largura * (b === bracos[0] ? 1.15 : 0.85)
        g.beginPath()
        g.moveTo(...b[0]!)
        for (const p of b.slice(1)) g.lineTo(...p)
        g.stroke()
      }
    g.strokeStyle = '#e9e2c0'
    g.lineWidth = 2
    for (let i = 0; i < 420; i++) {
      const b = bracos[Math.floor(r() * bracos.length)]!
      const a = b[b.length - 2]!
      const c = b[b.length - 1]!
      const t = r()
      const x = a[0] + (c[0] - a[0]) * t + (r() < 0.5 ? -16 : 16)
      const y = a[1] + (c[1] - a[1]) * t
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (r() - 0.5) * 12, y - 6)
      g.stroke()
    }
    // Arbusto: galhos que se dividem, com poucas folhas nas pontas
    const galho = (x: number, y: number, a: number, l: number, n: number) => {
      const fx = x + Math.sin(a) * l
      const fy = y - Math.cos(a) * l
      g.strokeStyle = `hsl(${24 + r() * 12},22%,${30 + r() * 16}%)`
      g.lineWidth = 2 + n * 3
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(fx, fy)
      g.stroke()
      if (n > 0) for (const d of [-0.5, 0.05, 0.55]) galho(fx, fy, a + d + (r() - 0.5) * 0.35, l * (0.62 + r() * 0.16), n - 1)
      else
        for (let i = 0; i < 9; i++) {
          g.fillStyle = `hsl(${48 + r() * 34},${26 + r() * 18}%,${28 + r() * 18}%)`
          g.beginPath()
          g.ellipse(fx + (r() - 0.5) * 44, fy + (r() - 0.5) * 40, 5 + r() * 6, 3 + r() * 4, r() * 3, 0, 7)
          g.fill()
        }
    }
    for (const a of [-0.55, -0.12, 0.3, 0.7]) galho(768, 1024, a, 250, 4)
  })
}

/** Fachadas de prédio: paredes escuras e janelas, algumas acesas. */
export function janelas() {
  const t = textura(256, 512, (g) => {
    const r = sorteio(41)
    g.fillStyle = '#10131f'
    g.fillRect(0, 0, 256, 512)
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 8; x++) {
        const acesa = r() < 0.4
        g.fillStyle = acesa ? ['#ffd48a', '#ffe9c4', '#bcd8ff', '#ffbf6b'][Math.floor(r() * 4)]! : '#1a2033'
        g.globalAlpha = acesa ? 0.45 + r() * 0.55 : 1
        g.fillRect(x * 32 + 6, y * 16 + 4, 20, 8)
        g.globalAlpha = 1
      }
  })
  return repetir(t)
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

/** Céu do tema: degradê, brilho em volta do sol ou da lua, nuvens finas e estrelas. */
export function criarCeu(tema: Tema) {
  const c = (v: number[]) => ({ value: new THREE.Vector3(...v) })
  return new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        sol: { value: new THREE.Vector3(...tema.sol).normalize() },
        horizonte: c(tema.ceu.horizonte),
        meio: c(tema.ceu.meio),
        alto: c(tema.ceu.alto),
        brilho: c(tema.ceu.brilho),
        disco: c(tema.ceu.disco),
        corDaNuvem: c(tema.ceu.nuvem),
        estrelas: { value: tema.ceu.estrelas },
      },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 d; uniform vec3 sol, horizonte, meio, alto, brilho, disco, corDaNuvem; uniform float estrelas;
        float s(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(s(i), s(i+vec2(1,0)), f.x), mix(s(i+vec2(0,1)), s(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec3 n = normalize(d);
          float h = max(n.y, 0.0);
          float perto = max(dot(n, sol), 0.0);
          vec3 cor = mix(horizonte, meio, smoothstep(0.0, 0.26, h));
          cor = mix(cor, alto, smoothstep(0.14, 0.75, h));
          if (estrelas > 0.0) {
            vec2 q = n.xz / (n.y + 0.35) * 90.0;
            float e = s(floor(q));
            cor += estrelas * step(0.985, e) * smoothstep(0.35, 0.05, length(fract(q) - 0.5)) * smoothstep(0.08, 0.3, n.y) * (0.3 + 60.0 * (e - 0.985));
          }
          cor += brilho * pow(perto, 7.0) * 0.35;
          cor += brilho * vec3(1.0, 1.48, 2.8) * pow(perto, 90.0) * 0.9;
          cor += disco * smoothstep(0.99965, 0.99985, perto);
          vec2 p = n.xz / (n.y + 0.12) * vec2(1.1, 2.4);
          float nuvem = r(p) * 0.5 + r(p * 2.3 + 4.0) * 0.3 + r(p * 5.1) * 0.2;
          nuvem = smoothstep(0.5, 0.85, nuvem) * smoothstep(0.02, 0.16, n.y);
          cor = mix(cor, corDaNuvem + pow(perto, 8.0) * brilho * vec3(0.7, 0.95, 2.0), nuvem * 0.6);
          gl_FragColor = vec4(cor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
}
