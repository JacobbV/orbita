// O que faz a pista parecer um autódromo: arquibancadas com público, boxes, painéis,
// barreiras de pneu, brita, bandeiras e balões.
import * as THREE from 'three'
import { beiraDosBoxes, BOXES } from './boxes'
import type { Circuito } from './circuitos'
import { MEIA, trechosDeCurva } from './curvas'
import { MURETA, type Pista } from './pista'
import { sorteio, type Relevo } from './relevo'
import { brita, paineis, publico, PESSOAS, relevoDe, TOTAL_DE_PAINEIS } from './texturas'
import { SO_NA_TELA, SO_NO_REFLEXO } from './sombra'

/** Junta muitas caixas coloridas em uma forma só. */
function criarBlocos() {
  const pos: number[] = []
  const nor: number[] = []
  const cores: number[] = []
  const base = new THREE.BoxGeometry(1, 1, 1).toNonIndexed()
  const [p, n] = [base.getAttribute('position'), base.getAttribute('normal')]
  const v = new THREE.Vector3()
  const m = new THREE.Matrix4()
  const gira = new THREE.Matrix4()
  const c = new THREE.Color()
  return {
    /** Caixa no espaço da peça `lugar`: x para longe da pista, y para cima, z ao longo dela. */
    por(lugar: THREE.Matrix4, [x, y, z]: [number, number, number], [l, a, f]: [number, number, number], cor: number, tomba = 0) {
      m.makeScale(l, a, f)
      if (tomba) m.premultiply(gira.makeRotationZ(tomba))
      m.premultiply(gira.makeTranslation(x, y, z)).premultiply(lugar)
      c.set(cor)
      const normal = new THREE.Matrix3().getNormalMatrix(m)
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m)
        pos.push(v.x, v.y, v.z)
        v.fromBufferAttribute(n, i).applyMatrix3(normal).normalize()
        nor.push(v.x, v.y, v.z)
        cores.push(c.r, c.g, c.b)
      }
    },
    malha(material: THREE.Material) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
      const t = new THREE.Mesh(g, material)
      t.castShadow = t.receiveShadow = true
      return t
    },
  }
}

/** Retângulos com textura, juntos em uma forma só. */
function criarFolhas() {
  const pos: number[] = []
  const uv: number[] = []
  const ordem: number[] = []
  const v = new THREE.Vector3()
  return {
    /** `z0` e `z1` ao longo da pista, `x` afastado dela, olhando para a pista. `sinal`: lado em que está. */
    por(lugar: THREE.Matrix4, x: number, y: number, l: number, a: number, qual: number, total: number, z = 0) {
      const k = pos.length / 3
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        v.set(x, y + (j * a) / 2, z + (i * l) / 2).applyMatrix4(lugar)
        pos.push(v.x, v.y, v.z)
        uv.push(i < 0 ? 0 : 1, 1 - (qual + (j < 0 ? 0.98 : 0.02)) / total)
      }
      ordem.push(k, k + 1, k + 2, k, k + 2, k + 3)
    },
    forma() {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.setIndex(ordem)
      g.computeVertexNormals()
      return g
    },
  }
}

/** Tapete deitado no chão, de `s0` a `s1`, entre dois afastamentos que podem mudar no caminho. */
export function tapete(
  pista: Pista,
  relevo: Relevo,
  s0: number,
  s1: number,
  de: (s: number) => number,
  ate: (s: number) => number,
  alto: number,
  { passo = 4, colunas = 4, escala = 6, apaga = 0, cor }: { passo?: number; colunas?: number; escala?: number; apaga?: number; cor?: (s: number, lado: number) => THREE.Color } = {},
) {
  const n = Math.max(1, Math.ceil((s1 - s0) / passo))
  const pos: number[] = []
  const uv: number[] = []
  const cores: number[] = []
  const ordem: number[] = []
  for (let j = 0; j <= n; j++) {
    const s = s0 + ((s1 - s0) * j) / n
    // Sempre da direita para a esquerda, para a face ficar para cima
    const [a, b] = [Math.max(de(s), ate(s)), Math.min(de(s), ate(s))]
    for (let i = 0; i <= colunas; i++) {
      const lado = a + ((b - a) * i) / colunas
      const p = pista.ponto(s, lado)
      pos.push(p.x, relevo.alturaDaPista(p.x, p.z) + alto, p.z)
      uv.push(lado / escala, s / escala)
      const beira = !apaga || (i > 0 && i < colunas && j > 0 && j < n) ? 1 : 0
      const c = cor?.(s, lado)
      cores.push(c?.r ?? 1, c?.g ?? 1, c?.b ?? 1, beira)
      if (j < n && i < colunas) {
        const k = j * (colunas + 1) + i
        ordem.push(k, k + colunas + 1, k + 1, k + 1, k + colunas + 1, k + colunas + 2)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 4))
  g.setIndex(ordem)
  g.computeVertexNormals()
  return g
}

const EQUIPES = [0x1c6fd1, 0xc62a22, 0xe0a010, 0x1f7a45, 0x6a35b0, 0x22b8cf]
const FILAS = 9
const MODULO = 10

export interface Espaco { x: number; z: number; raio: number }

export function criarAutodromo(cena: THREE.Object3D, { pista, tema }: Circuito, relevo: Relevo, rico: boolean) {
  const r = sorteio(91)
  const ocupados: Espaco[] = []
  const curvas = trechosDeCurva(pista)
  const relogio = { value: 0 }
  const noite = tema.noite

  /** Peça na beira da pista: x cresce para longe dela, z acompanha a corrida. */
  function lugarEm(s: number, lado: number, chao?: number) {
    const p = pista.ponto(s, lado)
    const m = new THREE.Matrix4().makeRotationY(p.direcao + (lado > 0 ? Math.PI : 0))
    return m.setPosition(p.x, chao ?? relevo.alturaDaPista(p.x, p.z), p.z)
  }
  const folga = (s: number, lado: number, precisa: number) => {
    const p = pista.ponto(s, lado)
    return relevo.distancia(p.x, p.z) > precisa
  }

  const concreto = criarBlocos()
  const gente: { m: THREE.Matrix4; qual: number }[] = []
  const mastros: { m: THREE.Matrix4; cor: number }[] = []
  const molde = new THREE.Matrix4()

  function arquibancada(s0: number, modulos: number, sinal: number) {
    const time = Math.floor(r() * EQUIPES.length)
    for (let k = 0; k < modulos; k++) {
      const s = s0 + (k + 0.5) * MODULO
      const inicio = MURETA + 4.5
      const fundo = FILAS * 0.85
      if (!folga(s, sinal * (inicio + fundo), MURETA + 9)) continue
      const p = pista.ponto(s, sinal * (inicio + fundo / 2))
      ocupados.push({ x: p.x, z: p.z, raio: 10 })
      const lugar = lugarEm(s, sinal * inicio, relevo.alturaDaPista(pista.ponto(s, sinal * MURETA).x, pista.ponto(s, sinal * MURETA).z))
      const largo = MODULO + 0.6
      concreto.por(lugar, [-0.1, 0.2, 0], [0.25, 3.4, largo], 0xd8d5cd)
      concreto.por(lugar, [-0.25, 1.55, 0], [0.08, 0.5, largo], EQUIPES[(time + k) % EQUIPES.length]!)
      for (let f = 0; f < FILAS; f++) {
        const alto = 1.5 + f * 0.46
        concreto.por(lugar, [0.43 + f * 0.85, alto / 2 - 1.5, 0], [0.85, alto + 3, largo], f % 2 ? 0xa9a59c : 0xb8b4aa)
        for (let i = 0; i < 15; i++) {
          if (r() < 0.14) continue
          const z = (i - 7) * 0.65 + (r() - 0.5) * 0.2
          const k2 = 0.92 + r() * 0.2
          molde.makeScale(k2, k2, k2).setPosition(0.4 + f * 0.85, alto, z)
          gente.push({ m: molde.clone().premultiply(lugar), qual: Math.floor(r() * PESSOAS) })
        }
      }
      // Fundo, colunas e cobertura
      const topo = 1.5 + FILAS * 0.46
      concreto.por(lugar, [fundo + 0.15, topo / 2 + 0.2, 0], [0.2, topo + 4.6, largo], 0x8f8c86)
      for (const z of [-MODULO / 2, MODULO / 2]) concreto.por(lugar, [fundo - 0.1, topo / 2 + 1.6, z], [0.28, topo + 5.4, 0.28], 0x5a6070)
      concreto.por(lugar, [fundo / 2 - 0.2, topo + 3.9, 0], [fundo + 2, 0.16, largo], 0xe9e6df, 0.08)
      concreto.por(lugar, [-1.1, topo + 3.62, 0], [0.14, 0.6, largo], EQUIPES[time]!)
      if (k % 2 === 0) mastros.push({ m: molde.makeTranslation(fundo + 0.2, topo + 4.3, 0).premultiply(lugar).clone(), cor: EQUIPES[(time + k) % EQUIPES.length]! })
    }
  }
  arquibancada(-58, 8, -1)
  arquibancada(46, 9, -1)
  // Uma no começo das duas curvas mais fechadas, por fora, onde há espaço
  const melhores = [...curvas].sort((a, b) => Math.abs(b.giro) - Math.abs(a.giro)).slice(0, 3)
  for (const c of melhores) arquibancada(c.de - 12, 6, c.sentido)

  // Boxes: uma garagem por vaga e, em cima, a sala de vidro
  const luzes = criarBlocos()
  const nomes = criarFolhas()
  const largo = BOXES.entre
  for (let k = -1; k <= BOXES.vagas; k++) {
    const s = BOXES.vaga + k * largo
    const garagem = k >= 0 && k < BOXES.vagas
    const lugar = lugarEm(s, MURETA + 0.4)
    const p = pista.ponto(s, MURETA + 7)
    ocupados.push({ x: p.x, z: p.z, raio: 12 })
    const cor = EQUIPES[(k + EQUIPES.length) % EQUIPES.length]!
    const [fundo, alto] = [11, 3.9]
    concreto.por(lugar, [fundo / 2, -1.45, 0], [fundo, 3, largo], 0x6d6f74)
    concreto.por(lugar, [fundo, alto / 2, 0], [0.3, alto, largo], 0xb9bcc2)
    concreto.por(lugar, [fundo / 2, alto + 0.2, 0], [fundo + 1.6, 0.4, largo], 0xe4e2dc)
    if (garagem) {
      for (const z of [-largo / 2, largo / 2]) concreto.por(lugar, [fundo / 2, alto / 2, z], [fundo, alto, 0.5], 0xd3d5d9)
      // Faixa da equipe, bancada, ferramentas e pneus empilhados
      concreto.por(lugar, [fundo - 0.35, 1.2, 0], [0.3, 0.9, largo - 1], cor)
      concreto.por(lugar, [fundo - 1, 0.5, 0], [1, 1, largo * 0.6], 0x3a3f4a)
      for (const z of [-5.6, -4.8, 4.9, 5.7]) concreto.por(lugar, [1.6 + r() * 2, 0.6, z], [0.62, 1.2, 0.62], 0x17181b)
      concreto.por(lugar, [3.4, 0.55, -5.9], [0.8, 1.1, 1.3], cor)
      luzes.por(lugar, [3.5, alto - 0.08, -2.6], [0.25, 0.06, 4], 0xffffff)
      luzes.por(lugar, [3.5, alto - 0.08, 2.6], [0.25, 0.06, 4], 0xffffff)
    } else concreto.por(lugar, [0.1, alto / 2, 0], [0.3, alto, largo], 0xd3d5d9)
    nomes.por(lugar, -0.86, alto + 0.75, largo - 1, 1.05, (k + 8) % TOTAL_DE_PAINEIS, TOTAL_DE_PAINEIS)
    concreto.por(lugar, [-0.6, alto + 0.75, 0], [0.4, 1.3, largo], cor)
    // Andar de cima
    concreto.por(lugar, [fundo / 2 + 0.8, alto + 2, 0], [fundo - 2, 3.2, largo - 0.02], 0x24303f)
    for (let i = 0; i <= 5; i++) concreto.por(lugar, [1.76, alto + 2, -largo / 2 + (i * largo) / 5], [0.14, 3.2, 0.14], 0xe4e2dc)
    concreto.por(lugar, [fundo / 2 + 0.4, alto + 3.75, 0], [fundo + 0.6, 0.3, largo], 0xf0eee8)
    if (k % 2) mastros.push({ m: molde.makeTranslation(0.8, alto + 3.8, 0).premultiply(lugar).clone(), cor })
  }

  const pintado = new THREE.MeshLambertMaterial({ vertexColors: true, ...(noite ? { emissive: 0x3a3e48 } : {}) })
  cena.add(concreto.malha(pintado))
  const lampadas = luzes.malha(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.5) }))
  lampadas.castShadow = false
  cena.add(lampadas)

  // Público: um desenho por pessoa, de frente para a pista, que pula de vez em quando
  const pessoa = new THREE.PlaneGeometry(0.62, 1.24).translate(0, 0.62, 0).rotateY(-Math.PI / 2)
  const torcida = new THREE.InstancedMesh(
    pessoa,
    new THREE.MeshLambertMaterial({ map: publico(), alphaTest: 0.5, side: THREE.DoubleSide, ...(noite ? { emissive: 0x6a6c78 } : {}) }),
    gente.length,
  )
  torcida.layers.set(SO_NA_TELA)
  const quais = new Float32Array(gente.length * 2)
  gente.forEach(({ m, qual }, i) => {
    torcida.setMatrixAt(i, m)
    quais.set([qual, r()], i * 2)
  })
  pessoa.setAttribute('qual', new THREE.InstancedBufferAttribute(quais, 2))
  torcida.material.onBeforeCompile = (s) => {
    s.uniforms['relogio'] = relogio
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 qual; uniform float relogio;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + vec2(mod(qual.x, 8.0), floor(qual.x / 8.0))) / vec2(8.0, ${(PESSOAS / 8).toFixed(1)});`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float anima = smoothstep(0.35, 1.0, sin(relogio * 0.35 + qual.y * 6.0));
        transformed.y += anima * 0.16 * abs(sin(relogio * (5.0 + qual.y * 3.0) + qual.y * 40.0));
        transformed.z += position.y * 0.05 * sin(relogio * 1.7 + qual.y * 50.0);`)
  }
  torcida.computeBoundingSphere()
  torcida.onBeforeRender = () => {
    relogio.value = (performance.now() / 1000) % 3600
  }
  cena.add(torcida)

  // Bandeiras ao vento
  const pano = new THREE.PlaneGeometry(2.1, 1.25, 10, 3).translate(1.05, 3.2, 0)
  const bandeiras = new THREE.InstancedMesh(pano, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...(noite ? { emissive: 0x333333 } : {}) }), mastros.length)
  const hastes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 4, 6).translate(0, 2, 0), new THREE.MeshLambertMaterial({ color: 0xd8dade }), mastros.length)
  const tom = new THREE.Color()
  mastros.forEach(({ m, cor }, i) => {
    hastes.setMatrixAt(i, m)
    // O vento é o mesmo para todas
    molde.makeRotationY(0.7 + r() * 0.3)
    molde.setPosition(m.elements[12]!, m.elements[13]!, m.elements[14]!)
    bandeiras.setMatrixAt(i, molde)
    bandeiras.setColorAt(i, tom.set(cor))
  })
  bandeiras.material.onBeforeCompile = (s) => {
    s.uniforms['relogio'] = relogio
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float relogio;').replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.z += position.x * 0.17 * sin(position.x * 3.2 - relogio * 7.0 + instanceMatrix[3].x);
      transformed.y -= position.x * position.x * 0.05;`)
  }
  bandeiras.computeBoundingSphere()
  hastes.computeBoundingSphere()
  cena.add(bandeiras, hastes)

  // Painéis na mureta das retas e na saída das curvas
  let quem = 0
  for (const lado of [-1, 1])
    for (let s = 6; s < pista.volta; s += 13) {
      if (lado > 0 && beiraDosBoxes(pista, s) > MEIA + 0.1) continue
      const reta = Math.abs(pista.curvatura(s)) < 1 / 300
      // Em blocos de três, com um respiro entre eles
      if (Math.floor(s / 13) % 7 > 2 || !reta) continue
      nomes.por(lugarEm(s, lado * (MURETA + 0.92)), 0, 0.62, 12, 0.95, quem++ % TOTAL_DE_PAINEIS, TOTAL_DE_PAINEIS)
    }
  cena.add(new THREE.Mesh(nomes.forma(), new THREE.MeshLambertMaterial({ map: paineis(), side: THREE.DoubleSide, ...(noite ? { emissive: 0x8a8a8a, emissiveMap: paineis() } : {}) })))

  // Brita por fora das curvas fechadas e a barreira de pneus atrás dela
  const pedrinhas = brita()
  const pedra = new THREE.MeshLambertMaterial({ map: pedrinhas, ...(rico ? { normalMap: relevoDe(pedrinhas, 3) } : {}), vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, color: noite ? 0x8a8a92 : 0xffffff })
  const pneus: { s: number; lado: number; matriz: THREE.Matrix4 }[] = []
  for (const c of curvas) {
    if (1 / c.pico > 95) continue
    const [de, ate] = [c.de + 8, Math.min(c.ate, c.de + 130)]
    const t = new THREE.Mesh(tapete(pista, relevo, de, ate, () => c.sentido * (MEIA + 1.6), () => c.sentido * (MURETA - 0.4), 0.03, { colunas: 8, escala: 3, apaga: 1 }), pedra)
    t.receiveShadow = true
    t.renderOrder = 1
    cena.add(t)
    for (let s = de + 14; s < ate; s += 0.68) pneus.push({ s, lado: c.sentido * (MURETA + 0.55), matriz: lugarEm(s, c.sentido * (MURETA + 0.55)) })
  }
  const cores = pneus.map((_, i) => (Math.floor(i / 5) % 3 ? 0x1b1c1f : Math.floor(i / 15) % 2 ? 0xb3221c : 0xdedbd3))
  function pilhas(forma: THREE.BufferGeometry) {
    const m = new THREE.InstancedMesh(forma, borracha, pneus.length)
    pneus.forEach(({ matriz }, i) => {
      m.setMatrixAt(i, matriz)
      m.setColorAt(i, tom.set(cores[i]!))
    })
    m.computeBoundingSphere()
    cena.add(m)
    return m
  }
  const borracha = new THREE.MeshLambertMaterial()
  const simples = new THREE.CylinderGeometry(0.33, 0.33, 1.05, 9).translate(0, 0.5, 0)
  const longe = pilhas(simples)
  let sombra: THREE.InstancedMesh | null = null
  let detalhe: THREE.InstancedMesh | null = null
  if (rico) {
    // Perto da câmera, três pneus empilhados, com os vãos entre eles e o buraco de cima
    const contorno = [[0.33, 0], [0.33, 0.31], [0.26, 0.35], [0.33, 0.39], [0.33, 0.66], [0.26, 0.7], [0.33, 0.74], [0.33, 1.02], [0.28, 1.05], [0.16, 1.03], [0.16, 0.8]] as const
    detalhe = pilhas(new THREE.LatheGeometry(contorno.map(([raio, y]) => new THREE.Vector2(raio, y)), 14))
    detalhe.frustumCulled = false
    detalhe.count = 0
    sombra = pilhas(simples)
    sombra.layers.set(SO_NO_REFLEXO)
    for (const m of [longe, detalhe]) m.layers.set(SO_NA_TELA)
  }
  ;(sombra ?? longe).castShadow = true

  if (!noite && tema.neblina.longe > 600) cena.add(criarBaloes(pista, relevo, r))
  return {
    /** Barreira de pneus, que se desmonta nas batidas. */
    pilhas: { longe, sombra, detalhe, cores, lugares: pneus },
    /** Há alguma construção perto de (x, z)? */
    ocupado: (x: number, z: number, raio = 3) => ocupados.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.raio + raio) ** 2),
    /** Chão sem capim: brita e boxes. */
    limpo: (s: number, lado: number) =>
      (lado > 0 && beiraDosBoxes(pista, s) > MEIA + 0.1 && lado < MURETA) ||
      curvas.some((c) => 1 / c.pico <= 95 && s > c.de + 6 && s < Math.min(c.ate, c.de + 130) + 2 && lado * c.sentido > 0 && Math.abs(lado) < MURETA),
  }
}

/** Balões de ar quente, longe, que sobem e descem devagar. */
function criarBaloes(pista: Pista, relevo: Relevo, r: () => number) {
  const grupo = new THREE.Group()
  const perfil = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14
    return new THREE.Vector2(7.2 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) ** 0.8 * (t < 0.3 ? 0.35 + t * 2.1 : 1), t * 17)
  })
  const forma = new THREE.LatheGeometry(perfil, 24).toNonIndexed()
  forma.computeVertexNormals()
  const pares = [[0xd8343a, 0xf3e9d2], [0x1c6fd1, 0xf5c542], [0x6a35b0, 0x22d3ee]] as const
  for (const [i, par] of pares.entries()) {
    const g = forma.clone()
    const pos = g.getAttribute('position')
    const cores = new Float32Array(pos.count * 3)
    const cor = new THREE.Color()
    for (let v = 0; v < pos.count; v += 3) {
      const meio = Math.atan2(pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2), pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2))
      cor.set(par[Math.floor(((meio + Math.PI) / (Math.PI * 2)) * 12) % 2]!)
      for (let k = 0; k < 3; k++) cor.toArray(cores, (v + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
    const balao = new THREE.Group()
    const cesto = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.4, 1.7), new THREE.MeshLambertMaterial({ color: 0x6b4526 }))
    cesto.position.y = -3
    const cordas = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1, 2.6, 4, 1, true), new THREE.MeshLambertMaterial({ color: 0x3a3026, wireframe: true }))
    cordas.position.y = -1.1
    const pano = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
    balao.add(pano, cesto, cordas)
    const p = pista.ponto(pista.volta * (0.12 + i * 0.3), (i % 2 ? -1 : 1) * (150 + r() * 90))
    const alto = relevo.alturaDaPista(p.x, p.z) + 62 + r() * 40
    balao.position.set(p.x, alto, p.z)
    pano.onBeforeRender = () => {
      const t = performance.now() / 1000
      balao.position.set(p.x + Math.sin(t / 37 + i) * 14, alto + Math.sin(t / 11 + i * 2) * 2.5, p.z + Math.cos(t / 43 + i) * 14)
    }
    grupo.add(balao)
  }
  return grupo
}
