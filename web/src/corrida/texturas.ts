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

/** Um coqueiro e uma moita de praia, lado a lado. */
export function coqueiros() {
  return textura(1024, 1024, (g) => {
    const r = sorteio(27)
    g.lineCap = 'round'
    // Tronco fino e torto, com anéis
    const tronco = (t: number) => [250 + Math.sin(t * 2.2) * 46, 1024 - t * 740] as const
    for (let i = 0; i <= 150; i++) {
      const [x, y] = tronco(i / 150)
      const meia = 17 - (i / 150) * 7
      const m = g.createLinearGradient(x - meia, 0, x + meia, 0)
      m.addColorStop(0, '#4c3f30')
      m.addColorStop(0.6, i % 6 < 2 ? '#7d6a52' : '#9a866b')
      m.addColorStop(1, '#6b5a45')
      g.fillStyle = m
      g.fillRect(x - meia, y - 6, meia * 2, 7)
    }
    const [cx, cy] = tronco(1)
    // Folhas compridas que caem nas pontas, com as palhas penduradas
    for (let f = 0; f < 17; f++) {
      const a = -Math.PI / 2 + (f / 16 - 0.5) * 4.6 + (r() - 0.5) * 0.2
      const l = 190 + r() * 60
      const luz = 20 + r() * 12 + (Math.cos(a) > 0 ? 6 : 0)
      for (let k = 0; k < 46; k++) {
        const t = k / 46
        const x = cx + Math.cos(a) * l * t
        const y = cy + Math.sin(a) * l * t * 0.8 + t * t * 150
        for (const lado of [-1, 1]) {
          g.strokeStyle = `hsl(${74 + r() * 24},${36 + r() * 14}%,${luz + r() * 9}%)`
          g.lineWidth = 3.4
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x + Math.cos(a) * 16 + lado * 9 * Math.abs(Math.sin(a)), y + (1 - t * 0.4) * 46 * (lado > 0 ? 1 : 0.45))
          g.stroke()
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#6d7a2c' : '#8a6a34'
      g.beginPath()
      g.ellipse(cx - 24 + r() * 48, cy + 14 + r() * 20, 13, 16, 0, 0, 7)
      g.fill()
    }
    // Moita baixa e larga
    for (let i = 0; i < 6500; i++) {
      const a = r() * Math.PI
      const d = Math.sqrt(r())
      const x = 768 + Math.cos(a) * d * 235
      const y = 1022 - Math.sin(a) * d * 420 * (0.85 + 0.15 * Math.sin(a * 9))
      g.fillStyle = `hsl(${78 + r() * 30},${30 + r() * 18}%,${17 + (1022 - y) / 24 + r() * 10}%)`
      g.beginPath()
      g.ellipse(x, y, 4 + r() * 8, 3 + r() * 5, r() * 3, 0, 7)
      g.fill()
    }
  })
}

/** Fachadas: tijolo ou reboco manchado, com molduras. As janelas acesas vão em outra imagem, que brilha. */
export function fachadas() {
  const [l, a] = [1024, 2048]
  const r = sorteio(41)
  const luz = document.createElement('canvas')
  luz.width = l
  luz.height = a
  const b = luz.getContext('2d')!
  b.fillStyle = '#000'
  b.fillRect(0, 0, l, a)
  const cor = textura(l, a, (g) => {
    g.fillStyle = '#6a5d58'
    g.fillRect(0, 0, l, a)
    // Tijolos, fiada por fiada
    for (let y = 0; y < a; y += 8)
      for (let x = -((y / 8) % 2) * 10; x < l; x += 20) {
        g.fillStyle = `hsl(${12 + r() * 14},${18 + r() * 16}%,${26 + r() * 15}%)`
        g.fillRect(x, y, 19, 7)
      }
    // Sujeira e ferrugem que escorrem com a água
    for (let i = 0; i < 260; i++) {
      const [x, y, alto] = [r() * l, r() * a, 40 + r() * 160]
      const m = g.createLinearGradient(0, y, 0, y + alto)
      m.addColorStop(0, i % 3 ? '#1412126b' : '#7a3a1666')
      m.addColorStop(1, '#00000000')
      g.fillStyle = m
      g.fillRect(x, y, 2 + r() * 9, alto)
    }
    for (let y = 0; y < 32; y++) {
      // Laje de cada andar
      g.fillStyle = '#8b8580'
      g.fillRect(0, y * 64, l, 5)
      for (let x = 0; x < 8; x++) {
        const [px, py] = [x * 128 + 26, y * 64 + 14]
        g.fillStyle = '#a39c94'
        g.fillRect(px - 4, py - 4, 84, 44)
        g.fillStyle = '#10151f'
        g.fillRect(px, py, 76, 34)
        if (r() < 0.36) {
          const tom = ['#ffd08a', '#ffe2b8', '#a9ccff', '#ffb765'][Math.floor(r() * 4)]!
          b.globalAlpha = 0.35 + r() * 0.65
          b.fillStyle = tom
          b.fillRect(px, py, 76, 34)
          // Cortina, móvel ou alguém na janela
          b.globalAlpha = 0.55
          b.fillStyle = '#000'
          const c = r()
          if (c < 0.45) b.fillRect(px + (c < 0.2 ? 0 : 50), py, 26, 34)
          else if (c < 0.7) b.fillRect(px, py, 76, 6 + r() * 14)
          else b.fillRect(px + 12 + r() * 40, py + 14, 10, 20)
          b.globalAlpha = 1
        }
        g.fillStyle = '#4b4742'
        g.fillRect(px + 36, py, 3, 34)
        b.fillStyle = '#000'
        b.fillRect(px + 36, py, 3, 34)
        g.fillStyle = '#b5aea5'
        g.fillRect(px - 7, py + 38, 90, 5)
      }
    }
  })
  const brilho = new THREE.CanvasTexture(luz)
  brilho.colorSpace = THREE.SRGBColorSpace
  brilho.anisotropy = 8
  return { cor: repetir(cor), luz: repetir(brilho) }
}

const LETREIROS: [string, string, string][] = [
  ['ORBE MOTORES', '#22d3ee', '#04141c'], ['HOTEL COMETA', '#ff4d8d', '#1c0410'], ['CINE ECLIPSE', '#ffb020', '#1c1002'], ['PIZZA SATURNO', '#ff5a36', '#1c0703'],
  ['CAFÉ NEBULOSA', '#b388ff', '#0f0620'], ['RÁDIO QUASAR', '#4ade80', '#04160a'], ['PNEUS PULSAR', '#ffe14d', '#1a1602'], ['GP ÓRBITA', '#7dd3fc', '#041220'],
]
export const TOTAL_DE_LETREIROS = LETREIROS.length
/** Letreiros de néon, um embaixo do outro. Marcas inventadas. */
export function letreiros() {
  return textura(1024, 2048, (g) => {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    LETREIROS.forEach(([nome, cor, fundo], i) => {
      const y = i * 256
      g.shadowBlur = 0
      g.fillStyle = fundo
      g.fillRect(0, y, 1024, 256)
      g.save()
      g.beginPath()
      g.rect(0, y, 1024, 256)
      g.clip()
      g.shadowColor = cor
      g.strokeStyle = cor
      g.lineWidth = 9
      g.shadowBlur = 30
      g.strokeRect(24, y + 24, 976, 208)
      g.font = 'italic 800 112px sans-serif'
      g.fillStyle = cor
      g.fillText(nome, 512, y + 134, 900)
      g.shadowBlur = 0
      g.fillStyle = '#ffffffb8'
      g.fillText(nome, 512, y + 134, 900)
      g.restore()
    })
  })
}

/** Lojas no térreo: vitrines acesas com toldo. */
export function vitrines() {
  const t = textura(1024, 128, (g) => {
    const r = sorteio(19)
    g.fillStyle = '#0b0d14'
    g.fillRect(0, 0, 1024, 128)
    for (let i = 0; i < 8; i++) {
      const x = i * 128
      const tom = [38, 200, 330, 48, 170, 20, 265, 42][i]!
      const m = g.createLinearGradient(0, 34, 0, 122)
      m.addColorStop(0, `hsl(${tom},42%,66%)`)
      m.addColorStop(1, `hsl(${tom},38%,30%)`)
      g.fillStyle = m
      g.fillRect(x + 8, 34, 112, 86)
      for (let k = 0; k < 9; k++) {
        g.fillStyle = `hsla(${r() * 360},40%,${8 + r() * 20}%,0.8)`
        const alto = 14 + r() * 40
        g.fillRect(x + 10 + r() * 96, 120 - alto, 6 + r() * 12, alto)
      }
      g.fillStyle = '#05060a'
      for (const p of [8, 62, 116]) g.fillRect(x + p, 34, 4, 86)
      for (let k = 0; k < 7; k++) {
        g.fillStyle = k % 2 ? '#c9c2b6' : `hsl(${tom},55%,34%)`
        g.fillRect(x + 4 + k * 17.2, 14, 17.2, 18)
      }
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
