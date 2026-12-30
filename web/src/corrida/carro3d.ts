// Os carros realistas. Cada um vem de carros/<nome>.bin, preparado por
// scripts/carros-realistas.py: forma, texturas e roda, em versão de perto e de longe.
import * as THREE from 'three'
import dadosEsportivo from './carros/esportivo.bin?url&inline'
import dadosGt from './carros/gt.bin?url&inline'
import dadosHatch from './carros/hatch.bin?url&inline'
import dadosPrototipo from './carros/prototipo.bin?url&inline'
import dadosSeda from './carros/seda.bin?url&inline'
import dadosSuv from './carros/suv.bin?url&inline'
import { MAXIMO, PECAS, type Estrago, type Peca } from './estrago'
import { criarFarois, profundidade } from './farois'
import { criarFogo } from './fogo'
import { criarAdesivos, FUNCOES, type Alturas, type Marca } from './identidade'
import type { Solta } from './pecas'
import { EM_VOLTA } from './reflexo'
import { criarRoda, type EstiloDaRoda } from './roda3d'
import { SO_NA_TELA, SO_NO_REFLEXO } from './sombra'
import { textura } from './texturas'

type Ponto = [number, number, number]
/** Onde começa e quantos bytes tem cada imagem. */
type Imagem = [number, number]
interface Trecho { v: number; i: number; pos: number; nor: number; uv: number; idx: number; cor?: Imagem; mat?: Imagem; rel?: Imagem }
interface Indice { raio: number; rodas: Ponto[]; corpo: Trecho[] }

type Luz = [number, number, number, number, number]

export interface Estilo {
  /** Nome do modelo e que tipo de carro é. */
  nome: string
  tipo: string
  marca: Marca
  classe: string
  /** Como ele anda, para o menu. */
  jeito: string
  /** Cor da imagem que deu origem ao carro. */
  cor: number
  /** Segunda cor e desenho de fábrica, para quem não sai de uma cor só. */
  fabrica?: Omit<Pintura, 'cor'>
  /** Altura do teto, quando há antena, barra ou barbatana acima dele. */
  teto?: number
  /** Altura em que começam as janelas. */
  vidro: number
  /** Altura dos emblemas, das placas e do nome. */
  alturas: Alturas
  /** Faróis e lanternas, em metros: distância do meio, altura, metade da largura, metade da altura e quanto sobe para fora. */
  luzes: { farol: Luz; freio: Luz }
  /** Saídas do escapamento: distância do meio e altura. */
  escape: [number, number]
  roda: EstiloDaRoda
  /** Peças que caem: para-choques (de que distância do meio em diante e até que altura) e espelho (distância do meio, altura, começo e fim no comprimento). */
  pecas: { frente: [number, number]; tras: [number, number]; espelho: [number, number, number, number] }
  dados: string
}

/**
 * Gotas de chuva: entortam só o verniz, como água em cima da pintura. Cada gota calcula o próprio
 * lado inclinado; quando ela fica pequena demais para a tela, some aos poucos em vez de piscar.
 */
const GOTAS = `
  float deLonge = length(vViewPosition);
  if (gotas > 0.0 && deLonge < 14.0) {
    vec3 paraCima = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
    float emCima = smoothstep(0.45, 0.8, paraCima.y);
    bool naLateral = abs(vLugar.x) > 0.7;
    vec2 noLado = vec2(naLateral ? vLugar.z : vLugar.x, vLugar.y);
    vec2 deitada = gota(vLugar.xz * 24.0, 1.0) + gota(vLugar.xz * 47.0 + 3.0, 0.8);
    vec2 emPe = gota(noLado * vec2(27.0, 22.0), 0.8) * 0.8 + fio(noLado);
    vec3 torce = vec3(deitada.x, 0.0, deitada.y) * emCima;
    torce += (naLateral ? vec3(0.0, emPe.y, emPe.x) : vec3(emPe.x, emPe.y, 0.0)) * (1.0 - emCima);
    clearcoatNormal = normalize(clearcoatNormal + normalize(normalMatrix * (torce + vec3(0.0, 0.00001, 0.0))) * length(torce) * 0.62);
  }`

export const ESTILOS = {
  esportivo: {
    nome: 'Perseu', marca: 'Orbe', classe: 'Estelar', tipo: 'Esportivo', jeito: 'Equilibrado: bom em tudo.', cor: 0x0a4fd0, vidro: 0.9, dados: dadosEsportivo,
    alturas: { frente: 0.64, tras: 0.89, placa: 0.58, placaFrente: 0.45, nome: 0.73 },
    luzes: { farol: [0.655, 0.6, 0.18, 0.032, 0.22], freio: [0.6, 0.79, 0.19, 0.02, 0] },
    escape: [0.55, 0.31],
    pecas: { frente: [1.68, 0.52], tras: [1.76, 0.68], espelho: [0.86, 0.835, 0.18, 0.46] },
    roda: { raios: 5, desenho: [[-0.14, -0.2, 0.026, 0.026], [0.14, 0.2, 0.026, 0.026]], cor: 0xc9ccd1, aspereza: 0.3, metal: 0.9, pinca: 0xc4161c },
  },
  gt: {
    nome: 'Andrômeda', marca: 'Bravanti', classe: 'Estelar', tipo: 'GT', jeito: 'Forte e pesado: voa na reta, freie mais cedo.', cor: 0x9c0f16, vidro: 1, dados: dadosGt,
    alturas: { frente: 0.8, tras: 0.85, placa: 0.62, placaFrente: 0.4, nome: 0.64 },
    luzes: { farol: [0.73, 0.678, 0.2, 0.03, 0.1], freio: [0.7, 0.885, 0.16, 0.022, 0] },
    escape: [0.55, 0.32],
    pecas: { frente: [1.87, 0.58], tras: [1.78, 0.74], espelho: [0.925, 0.955, 0.12, 0.42] },
    roda: { raios: 5, desenho: [[-0.1, -0.28, 0.02, 0.013], [0.1, 0.28, 0.02, 0.013]], cor: 0x4a4c52, aspereza: 0.3, metal: 0.9, pinca: 0xe0a010 },
  },
  hatch: {
    nome: 'Meteoro', marca: 'Nokari', classe: 'Cometa', tipo: 'Hatch', jeito: 'Leve: perde na reta, ganha na curva e na freada.', cor: 0xf0c808, vidro: 1, dados: dadosHatch,
    alturas: { frente: 0.68, tras: 0.96, placa: 0.79, placaFrente: 0.48, nome: 0.68 },
    luzes: { farol: [0.65, 0.69, 0.13, 0.034, 0.1], freio: [0.62, 0.87, 0.2, 0.045, 0] },
    escape: [0.52, 0.3],
    pecas: { frente: [1.69, 0.58], tras: [1.77, 0.72], espelho: [0.84, 0.93, 0.34, 0.6] },
    roda: { raios: 5, desenho: [[0, 0, 0.05, 0.042]], cor: 0xe9e9e6, aspereza: 0.28, metal: 0.15, pinca: 0x1b1c20 },
  },
  suv: {
    nome: 'Titã', marca: 'Dromak', classe: 'Colosso', tipo: 'SUV', jeito: 'Alto e pesado: arranca forte, mas pede calma na curva.', cor: 0xd8590b, teto: 1.76, vidro: 1.27, dados: dadosSuv,
    alturas: { frente: 1.02, tras: 1.22, placa: 1.06, placaFrente: 0.735, nome: 0.92 },
    luzes: { farol: [0.71, 1.06, 0.18, 0.04, 0.05], freio: [0.7, 1.165, 0.19, 0.05, 0] },
    escape: [0.5, 0.42],
    pecas: { frente: [1.95, 0.85], tras: [1.9, 0.8], espelho: [0.9, 1.2, 0.38, 0.68] },
    roda: { raios: 6, desenho: [[0, 0, 0.034, 0.042]], cor: 0x26272b, aspereza: 0.45, metal: 0.6, pinca: 0x1b1c20 },
  },
  seda: {
    nome: 'Aurora', marca: 'Valtorre', classe: 'Estelar', tipo: 'Sedã', jeito: 'Longo e firme: rápido na reta e gasta pouco pneu.', cor: 0x2f343c, teto: 1.42, vidro: 0.97, dados: dadosSeda,
    alturas: { frente: 0.73, tras: 0.98, placa: 0.8, placaFrente: 0.43, nome: 0.68 },
    luzes: { farol: [0.69, 0.72, 0.18, 0.032, 0.1], freio: [0.6, 0.88, 0.24, 0.05, 0.03] },
    escape: [0.55, 0.28],
    pecas: { frente: [1.85, 0.5], tras: [1.85, 0.55], espelho: [0.88, 0.9, 0.45, 0.74] },
    roda: { raios: 5, desenho: [[-0.08, -0.2, 0.017, 0.014], [0.08, 0.2, 0.017, 0.014]], cor: 0x8f6d47, aspereza: 0.32, metal: 0.9, pinca: 0xb5160f },
  },
  prototipo: {
    nome: 'Kepler', marca: 'Orbe', classe: 'Galáxia', tipo: 'Protótipo', jeito: 'Feito só para a pista: o mais rápido de todos.', cor: 0xeeeeea, fabrica: { cor2: 0x0b6b34, desenho: 2 }, teto: 1.12, vidro: 0.66, dados: dadosPrototipo,
    // Carro de pista não leva placa: altura fora do carro
    alturas: { frente: 0.5, tras: 0.62, placa: -1, placaFrente: -1, nome: 0.7 },
    luzes: { farol: [0.82, 0.46, 0.2, 0.028, 0.03], freio: [0.87, 0.63, 0.13, 0.022, 0] },
    escape: [0.3, 0.36],
    pecas: { frente: [1.95, 0.4], tras: [1.98, 0.5], espelho: [9, 9, 0, 0] },
    roda: { raios: 10, desenho: [[0, 0, 0.034, 0.07]], cor: 0x1c1d21, aspereza: 0.4, metal: 0.5, pinca: 0xd8590b },
  },
} satisfies Record<string, Estilo>
export type NomeDoEstilo = keyof typeof ESTILOS
export const deFabrica = (estilo: NomeDoEstilo): Pintura => {
  const { cor, fabrica }: Estilo = ESTILOS[estilo]
  return { cor, ...(fabrica ?? { cor2: 0, desenho: 0 }) }
}

/** Pintura: cor principal, cor da faixa e desenho (0 lisa, 1 faixas no meio, 2 parte de baixo, 3 frente). */
export interface Pintura { cor: number; cor2: number; desenho: 0 | 1 | 2 | 3 }

interface Nivel { forma: THREE.BufferGeometry; cor: THREE.Texture; mat: THREE.Texture; rel: THREE.Texture }
interface Modelo { raio: number; rodas: Ponto[]; corpo: Nivel[] }

const prontos = new Map<NomeDoEstilo, Modelo>()
/** Lê o arquivo do carro uma vez; todos os carros do mesmo modelo dividem forma e texturas. */
function modelo(estilo: NomeDoEstilo) {
  const pronto = prontos.get(estilo)
  if (pronto) return pronto
  const { dados } = ESTILOS[estilo]
  const bruto = Uint8Array.from(atob(dados.slice(dados.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer
  const inicio = 4 + new DataView(bruto).getUint32(0, true)
  const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(bruto, 4, inicio - 4))) as Indice

  function imagem([onde, tamanho]: Imagem, cores = false) {
    const t = new THREE.Texture()
    t.flipY = false
    t.anisotropy = 4
    if (cores) t.colorSpace = THREE.SRGBColorSpace
    void createImageBitmap(new Blob([new Uint8Array(bruto, inicio + onde, tamanho)], { type: 'image/webp' }), { colorSpaceConversion: 'none' }).then((i) => {
      t.image = i
      t.needsUpdate = true
    })
    return t
  }
  /** A carroceria vem pela metade: o outro lado é o mesmo, espelhado. */
  function forma(t: Trecho, espelhar: boolean) {
    const lados = espelhar ? 2 : 1
    const pos = new Float32Array(t.v * 3 * lados)
    const nor = new Int8Array(t.v * 4 * lados)
    const uv = new Uint16Array(t.v * 2 * lados)
    const idx = new Uint16Array(t.i * lados)
    for (let l = 0; l < lados; l++) {
      pos.set(new Int16Array(bruto, inicio + t.pos, t.v * 3), l * t.v * 3)
      nor.set(new Int8Array(bruto, inicio + t.nor, t.v * 4), l * t.v * 4)
      uv.set(new Uint16Array(bruto, inicio + t.uv, t.v * 2), l * t.v * 2)
      idx.set(new Uint16Array(bruto, inicio + t.idx, t.i), l * t.i)
    }
    for (let i = 0; i < pos.length; i++) pos[i]! /= 10000
    if (espelhar) {
      for (let v = t.v; v < t.v * 2; v++) {
        pos[v * 3]! *= -1
        nor[v * 4]! *= -1
      }
      for (let i = t.i; i < t.i * 2; i += 3) {
        const [a, b, c] = [idx[i]!, idx[i + 1]!, idx[i + 2]!]
        idx.set([a + t.v, c + t.v, b + t.v], i)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    return g
  }
  function niveis(trechos: Trecho[], espelhar: boolean) {
    const prontas: Nivel[] = []
    for (const t of trechos) {
      const imagens = t.cor && t.mat && t.rel ? { cor: imagem(t.cor, true), mat: imagem(t.mat), rel: imagem(t.rel) } : prontas[0]!
      prontas.push({ ...imagens, forma: forma(t, espelhar) })
    }
    return prontas
  }
  const novo: Modelo = { raio: indice.raio, rodas: indice.rodas, corpo: niveis(indice.corpo, true) }
  novo.corpo[0]!.forma.computeBoundingBox()
  prontos.set(estilo, novo)
  return novo
}

/** O relevo guarda só dois eixos; o terceiro sai da conta. */
const RELEVO = THREE.ShaderChunk.normal_fragment_maps.replace(
  'texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
  'vec3(texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0, 0.0);\n\tmapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));',
)
const comum = (n: Nivel) => ({ map: n.cor, roughnessMap: n.mat, metalnessMap: n.mat, normalMap: n.rel, roughness: 1, metalness: 1 })

const peca = ([x, y, l, a, sobe]: Luz) => `naPeca(vec2(${x.toFixed(3)}, ${y.toFixed(3)}), vec2(${l.toFixed(3)}, ${a.toFixed(3)}), ${sobe.toFixed(3)})`

/** O estrago de um carro, do jeito que o desenho lê. */
const novasMarcas = () => ({
  quantos: { value: 0 },
  // Lugar (x, z), tamanho e pintura raspada
  onde: { value: Array.from({ length: MAXIMO }, () => new THREE.Vector4()) },
  // Para onde empurra (x, z) e quanto
  empurra: { value: Array.from({ length: MAXIMO }, () => new THREE.Vector3()) },
  faltam: { value: new Float32Array(PECAS.length) },
})
type Marcas = ReturnType<typeof novasMarcas>

/** Altura da pancada: a do para-choque dos outros carros e da mureta. */
const ALTURA_DA_PANCADA = 0.58
const f3 = (n: number) => n.toFixed(3)
/** Número da peça em um ponto do carro (na ordem de PECAS, a partir de 1), ou 0. */
const QUAL_PECA = ({ frente, tras, espelho }: Estilo['pecas']) => `
  float qualPeca(vec3 p) {
    float x = abs(p.x);
    if (p.z > ${f3(frente[0])} && p.y < ${f3(frente[1])}) return 1.0;
    if (p.z < -${f3(tras[0])} && p.y < ${f3(tras[1])}) return 2.0;
    if (x > ${f3(espelho[0])} && p.y > ${f3(espelho[1])} && p.z > ${f3(espelho[2])} && p.z < ${f3(espelho[3])}) return p.x > 0.0 ? 3.0 : 4.0;
    if (x > 0.7 && p.y < 0.3 && abs(p.z) < 0.8) return p.x > 0.0 ? 5.0 : 6.0;
    return 0.0;
  }`
function pecaEm({ frente, tras, espelho }: Estilo['pecas'], x: number, y: number, z: number): Peca | null {
  if (z > frente[0] && y < frente[1]) return 'frente'
  if (z < -tras[0] && y < tras[1]) return 'tras'
  if (Math.abs(x) > espelho[0] && y > espelho[1] && z > espelho[2] && z < espelho[3]) return x > 0 ? 'espelhoE' : 'espelhoD'
  if (Math.abs(x) > 0.7 && y < 0.3 && Math.abs(z) < 0.8) return x > 0 ? 'saiaE' : 'saiaD'
  return null
}

const AMASSAR = `
  uniform int quantos; uniform vec4 onde[${MAXIMO}]; uniform vec3 empurra[${MAXIMO}]; uniform float faltam[${PECAS.length}];
  varying vec3 vPancada;
  // Devolve o quanto o ponto anda; vPancada guarda tinta raspada, fundura e trinca de vidro
  vec3 amassar(vec3 p, out float dobra) {
    vec3 anda = vec3(0.0); dobra = 0.0; vPancada = vec3(0.0);
    float ruga = sin(p.y * 31.0 + p.x * 13.0) * 0.5 + sin(p.z * 23.0 - p.y * 17.0 + p.x * 29.0) * 0.5;
    for (int i = 0; i < ${MAXIMO}; i++) {
      if (i >= quantos) break;
      vec3 rumo = vec3(empurra[i].x, 0.0, empurra[i].y);
      vec3 d = p - vec3(onde[i].x, ${f3(ALTURA_DA_PANCADA)}, onde[i].y);
      d -= rumo * dot(d, rumo) * 0.55; d.y *= 0.8;
      float l = length(d) / onde[i].z;
      float w = smoothstep(1.0, 0.15, l);
      anda += rumo * empurra[i].z * w * (0.85 + 0.2 * ruga);
      dobra += w * empurra[i].z * 5.0;
      vPancada = max(vPancada, vec3(onde[i].w * smoothstep(0.85, 0.1, l), empurra[i].z * w * 4.0, empurra[i].z * smoothstep(2.4, 0.6, l) * 5.0));
    }
    return anda;
  }`

/** Cópia de um pedaço da carroceria, com os dois lados, para cair do carro. */
function recortar(forma: THREE.BufferGeometry, pecas: Estilo['pecas'], qual: Peca) {
  const [p, n, t] = [forma.getAttribute('position'), forma.getAttribute('normal'), forma.getAttribute('uv')]
  const idx = forma.index!
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  for (let i = 0; i < idx.count; i += 3) {
    const v = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]
    if (!v.every((k) => pecaEm(pecas, p.getX(k), p.getY(k), p.getZ(k)) === qual)) continue
    for (const [ordem, sinal] of [[v, 1], [[v[0]!, v[2]!, v[1]!], -1]] as const)
      for (const k of ordem) {
        // O avesso fica um milímetro para dentro
        const folga = sinal < 0 ? -0.004 : 0
        pos.push(p.getX(k) + n.getX(k) * folga, p.getY(k) + n.getY(k) * folga, p.getZ(k) + n.getZ(k) * folga)
        nor.push(n.getX(k) * sinal, n.getY(k) * sinal, n.getZ(k) * sinal)
        uv.push(t.getX(k), t.getY(k))
      }
  }
  if (!pos.length) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeBoundingBox()
  return g
}
const recortes = new Map<string, THREE.BufferGeometry | null>()

function materialDoCorpo(estilo: NomeDoEstilo, nivel: Nivel, { cor, cor2, desenho }: Pintura, freio: THREE.Color, re: THREE.Color, perto: boolean, oco: THREE.IUniform<number>, marcas: Marcas) {
  // De perto, uma camada de verniz lisa por cima da cor, como na pintura de verdade
  const base = { ...comum(nivel), shadowSide: THREE.DoubleSide }
  const m = perto ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.06 }) : new THREE.MeshStandardMaterial(base)
  const conta = [
    '0.0',
    'step(0.07, abs(vLugar.x)) * step(abs(vLugar.x), 0.27) * step(0.3, vLugar.y)',
    'step(vLugar.y, 0.55 + 0.06 * vLugar.z)',
    'step(1.05, vLugar.z - 0.5 * abs(vLugar.x))',
  ][desenho]!
  const { luzes, pecas, vidro: janela }: Estilo = ESTILOS[estilo]
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { primeira: { value: new THREE.Color(cor) }, segunda: { value: new THREE.Color(cor2) }, freio: { value: freio }, re: { value: re }, oco }, marcas, perto ? EM_VOLTA : {})
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLugar;\n${QUAL_PECA(pecas)}\n${AMASSAR}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float dobra; vec3 anda = amassar(position, dobra);
        // Lata amassada perde o brilho reto: a luz quebra nas dobras
        objectNormal = normalize(objectNormal + min(dobra, 1.0) * 0.55 * sin(position.yzx * vec3(27.0, 21.0, 24.0) + position.zxy * 17.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLugar = position;
        transformed += anda;
        // Sem a peça, aparece a estrutura, que fica mais para dentro
        int falta = int(qualPeca(position) + 0.5);
        if (falta > 0 && faltam[falta - 1] > 0.5) transformed -= falta < 3 ? vec3(0.0, 0.0, sign(position.z) * 0.09) : falta > 4 ? vec3(sign(position.x) * 0.06, 0.0, 0.0) : vec3(0.0);`)
    // O vermelho da textura de material marca onde há pintura, e o azul da de relevo escurece as frestas
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLugar, vPancada;
        uniform float faltam[${PECAS.length}];
        ${QUAL_PECA(pecas)}
        float sorteDe(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // Teia de trincas: distância até a divisa entre pedaços
        float trinca(vec2 p) {
          vec2 c = floor(p), f = p - c; float a = 9.0, b = 9.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y)); float d = length(o + vec2(sorteDe(c + o), sorteDe(c + o + 7.3)) - f);
            if (d < a) { b = a; a = d; } else b = min(b, d);
          }
          return b - a;
        }
        uniform vec3 primeira, segunda, freio, re;
        uniform float oco;
        ${perto ? `uniform samplerCube emVolta; uniform float forcaEmVolta, temEmVolta, gotas;
        uniform mat3 normalMatrix;
        // Inclinação da gota em um pedaço da lataria: cada casa tem uma, que nasce, cresce e seca devagar
        vec2 gota(vec2 p, float cheia) {
          vec2 c = floor(p); float r = sorteDe(c), r2 = sorteDe(c + 4.7);
          float vida = fract(gotas * 0.045 + r);
          float raio = mix(0.16, 0.36, r2) * smoothstep(0.0, 0.25, vida) * smoothstep(1.0, 0.75, vida);
          vec2 d = fract(p) - 0.5 - (vec2(r2, sorteDe(c + 9.1)) - 0.5) * 0.28;
          float ponto = max(fwidth(p.x), fwidth(p.y));
          float l = length(d);
          float dentro = smoothstep(raio + ponto * 0.7, raio - ponto * 0.7, l) * step(0.3, r) * step(0.02, raio);
          return d / max(raio, 0.05) * dentro * cheia * smoothstep(0.24, 0.07, ponto);
        }
        // Fio de água que escorre pela lateral, com a gota na ponta e o rastro atrás
        vec2 fio(vec2 p) {
          float x = p.x * 7.0; float c = floor(x); float r = sorteDe(vec2(c, 5.0));
          float corre = p.y * 0.9 + gotas * (0.1 + 0.22 * r) + r * 9.0;
          float casa = fract(corre);
          float meio = (r - 0.5) * 0.5 + 0.1 * sin(p.y * 17.0 + r * 40.0) + 0.05 * sin(p.y * 43.0 + r * 9.0);
          float d = fract(x) - 0.5 - meio;
          float largo = mix(0.035, 0.09, smoothstep(0.12, 0.0, casa)) * smoothstep(0.0, 0.012, casa) * smoothstep(0.75, 0.2, casa);
          float ponto = fwidth(x);
          float dentro = smoothstep(largo + ponto * 0.7, largo - ponto * 0.7, abs(d)) * step(0.35, r) * step(0.004, largo);
          return vec2(d / max(largo, 0.03), 0.0) * dentro * smoothstep(0.12, 0.04, ponto);
        }` : ''}
        ${FUNCOES}
        // Dentro da peça de luz vale de -1 a 1 nos dois sentidos; fora passa disso
        vec2 naPeca(vec2 c, vec2 m, float sobe) { float x = abs(vLugar.x) - c.x; return vec2(x, vLugar.y - c.y - x * sobe) / m; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // Visto de dentro, a lataria some: o que sobrava dela aparecia cortado ao lado do vidro
        if (oco > 0.5) discard;
        int aqui = int(qualPeca(vLugar) + 0.5);
        float sem = aqui > 0 ? faltam[aqui - 1] : 0.0;
        if (sem > 0.5 && (aqui == 3 || aqui == 4)) discard;
        // Campo suave cortado no meio: a divisa entre tinta e plástico fica limpa de perto e de longe
        float campo = texture2D(roughnessMap, vRoughnessMapUv).r;
        float borda = max(fwidth(campo) * 0.8, 0.12);
        float pintado = smoothstep(0.5 - borda, 0.5 + borda, campo);
        vec3 original = diffuseColor.rgb;
        float fresta = texture2D(normalMap, vNormalMapUv).b;
        diffuseColor.rgb = mix(original, fresta * fresta * mix(primeira, segunda, ${conta}), pintado);
        vec2 f = ${peca(luzes.farol)};
        vec2 t = ${peca(luzes.freio)};
        float lente = step(1.3, vLugar.z) * dentro(ret(f, vec2(0.0), vec2(1.0), 0.4));
        float atras = step(vLugar.z, -1.6) * dentro(ret(t, vec2(0.0), vec2(1.0), 0.3));
        // Farol: fundo escuro, um filete de luz embaixo e dois fachos. Atrás: vermelho com a ré no canto
        float claro = lente * max(dentro(ret(f, vec2(0.0, -0.62), vec2(0.9, 0.16), 0.02)), dentro(ret(vec2(abs(f.x - 0.2), f.y), vec2(0.35, 0.25), vec2(0.13, 0.3), 0.1)));
        float branco = atras * dentro(ret(t, vec2(-0.72, 0.0), vec2(0.18, 0.5), 0.05));
        float vermelho = atras * (1.0 - branco);
        // Vidro: o que é escuro, sem pintura e fica na altura das janelas
        float vidro = (1.0 - pintado) * (1.0 - max(lente, atras)) * smoothstep(${(janela - 0.03).toFixed(2)}, ${(janela + 0.03).toFixed(2)}, vLugar.y) * step(abs(vLugar.z), 1.75)
          * smoothstep(0.2, 0.06, max(original.r, max(original.g, original.b)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.145, 0.165), vidro);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), lente);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.004, 0.004), atras);
        float raspado = 0.0, partido = 0.0;
        if (vPancada.x + vPancada.z > 0.01) {
          // Tinta raspada em riscos deitados, até o fundo cinza
          float faixa = vLugar.y * 210.0 + sin((vLugar.x + vLugar.z) * 5.0) * 2.0;
          float grao = sorteDe(vec2(floor((vLugar.x + vLugar.z) * 3.0 + sorteDe(vec2(floor(faixa), 3.0)) * 9.0), floor(faixa))) * 0.6
            + sorteDe(vec2(floor((vLugar.x + vLugar.z) * 14.0), floor(faixa * 0.23))) * 0.4;
          raspado = pintado * smoothstep(0.0, 0.08, vPancada.x * 0.68 - grao);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.33, 0.33, 0.34), vec3(0.05), step(0.72, grao)), raspado * 0.9);
          diffuseColor.rgb *= 1.0 - 0.35 * min(1.0, vPancada.y) * pintado;
          // Farol e lanterna quebrados se apagam
          partido = smoothstep(0.25, 0.4, vPancada.y);
          claro *= 1.0 - partido; vermelho *= 1.0 - partido; branco *= 1.0 - partido;
          float linha = 1.0 - smoothstep(0.0, 0.09, trinca(vec2(vLugar.x + vLugar.z * 0.8, vLugar.y * 1.3 + vLugar.z * 0.3) * 9.0));
          float quebra = max(vidro * smoothstep(0.25, 0.5, vPancada.z), max(lente, atras) * partido);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.68), linha * quebra * 0.75);
        }
        if (sem > 0.5) {
          // Atrás da peça que caiu: miolo escuro com a barra de aço
          float barra = aqui < 3 ? smoothstep(0.07, 0.06, abs(vLugar.y - 0.4)) * step(abs(vLugar.x), 0.72) : 0.0;
          diffuseColor.rgb = mix(vec3(0.012), vec3(0.1, 0.103, 0.11), barra);
          pintado = 0.0; vidro = 0.0; claro = 0.0; raspado = 1.0;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.2, pintado), 0.12, max(lente, atras));\nroughnessFactor = mix(roughnessFactor, 0.05, vidro);\nroughnessFactor = mix(roughnessFactor, 0.62, raspado);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(mix(metalnessFactor, 0.3, pintado), 0.85, vidro);\nmetalnessFactor = mix(metalnessFactor, 0.35, raspado);')
      .replace('#include <normal_fragment_maps>', `vec3 lisa = normal;\n${RELEVO}\nnormal = normalize(mix(normal, lisa, vidro));`)
      // O verniz acompanha o relevo da lataria
      .replace('#include <clearcoat_normal_fragment_maps>', `#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize(nonPerturbedNormal + normal);\n${perto ? GOTAS : ''}\n#endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= max(pintado, vidro) * (1.0 - raspado);\n#endif')
      // Perto, o que está em volta aparece refletido: na pintura pelo verniz, e no vidro direto
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifdef USE_CLEARCOAT
          if (temEmVolta > 0.5) {
            vec3 paraOnde = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix);
            clearcoatRadiance = min(textureLod(emVolta, paraOnde, 0.7).rgb, vec3(5.0)) * forcaEmVolta;
            paraOnde = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
            radiance = min(textureLod(emVolta, paraOnde, 0.7 + 7.0 * sqrt(material.roughness)).rgb, vec3(5.0)) * forcaEmVolta;
          }
        #endif`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += claro * vec3(1.5, 1.7, 2.0) + freio * vermelho * vec3(2.2, 0.4, 0.35) + re * branco;')
  }
  m.customProgramCacheKey = () => `carro ${estilo} ${desenho} ${perto}`
  return m
}

/** Cópia simples da peça, vista só pela sombra e pelos reflexos: ali o detalhe não aparece. */
function reserva(forma: THREE.BufferGeometry, material: THREE.Material) {
  const m = new THREE.Mesh(forma, material)
  m.layers.set(SO_NO_REFLEXO)
  m.castShadow = true
  return m
}

export function criarCarro(estilo: NomeDoEstilo, pintura: Pintura) {
  const feito = modelo(estilo)
  const lanterna = new THREE.Color(0x4a0a0a)
  const luzDeRe = new THREE.Color(0x8a9099)
  const oco = { value: 0 }
  const marcas = novasMarcas()
  const carro = new THREE.Group()
  const carroceria = new THREE.Group()
  const trocas: { malha: THREE.Mesh; niveis: { forma: THREE.BufferGeometry; material: THREE.Material }[] }[] = []
  function peca(dono: THREE.Object3D, niveis: Nivel[], material: (n: Nivel, perto: boolean) => THREE.Material) {
    const prontas = niveis.map((n, i) => ({ forma: n.forma, material: material(n, i === 0) }))
    const malha = new THREE.Mesh(prontas[1]!.forma, prontas[1]!.material)
    dono.add(malha, reserva(prontas[1]!.forma, prontas[1]!.material))
    malha.layers.set(SO_NA_TELA)
    trocas.push({ malha, niveis: prontas })
  }
  peca(carroceria, feito.corpo, (n, perto) => materialDoCorpo(estilo, n, pintura, lanterna, luzDeRe, perto, oco, marcas))
  const adesivos = criarAdesivos(ESTILOS[estilo].nome, ESTILOS[estilo].marca, feito.corpo[0]!.forma, ESTILOS[estilo].alturas)
  const colados = adesivos.children.map((a) => ({ a, era: a.position.clone(), peca: pecaEm(ESTILOS[estilo].pecas, a.position.x, a.position.y, a.position.z) }))
  carroceria.add(adesivos)
  carro.add(carroceria)

  // Só aparecem à noite
  const farois = criarFarois(ESTILOS[estilo], feito.corpo[0]!.forma)
  carro.add(farois.grupo)

  const { escape } = ESTILOS[estilo]
  const fundo = profundidade(feito.corpo[0]!.forma, escape, false)
  const fogo = criarFogo([-1, 1].map((l) => new THREE.Vector3(l * escape[0], escape[1], fundo - 0.12)))
  carroceria.add(fogo.grupo)

  /** Calor dos discos: na frente e atrás. */
  const calor = [{ value: 0 }, { value: 0 }]
  const dasRodas = calor.map((c) => criarRoda(ESTILOS[estilo].roda, feito.raio, c))
  const pincas: THREE.Mesh[] = []
  const rodas: { eixo: THREE.Group; roda: THREE.Group; frente: boolean }[] = []
  for (const [x, y, z] of feito.rodas) {
    const eixo = new THREE.Group()
    const roda = new THREE.Group()
    const lado = new THREE.Group()
    const { perto, longe, pinca, material } = dasRodas[z > 0 ? 0 : 1]!
    const malha = new THREE.Mesh(longe, material)
    malha.layers.set(SO_NA_TELA)
    lado.add(malha, reserva(longe, material))
    trocas.push({ malha, niveis: [{ forma: perto, material }, { forma: longe, material }] })
    // A roda é feita para o lado esquerdo: a direita é a mesma, virada
    if (x < 0) lado.rotation.y = Math.PI
    // A pinça fica virada para o meio do carro e só acompanha o volante
    const presa = new THREE.Mesh(pinca, material)
    presa.visible = false
    presa.layers.set(SO_NA_TELA)
    presa.rotation.set(z > 0 === x > 0 ? -Math.PI / 2 : Math.PI / 2, x < 0 ? Math.PI : 0, 0, 'YXZ')
    pincas.push(presa)
    eixo.add(presa)
    roda.add(lado)
    eixo.position.set(x, y, z)
    eixo.add(roda)
    carro.add(eixo)
    rodas.push({ eixo, roda, frente: z > 0 })
  }

  // Sombra de contato, bem embaixo do carro
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 5.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: textura(64, 128, (g) => {
        g.filter = 'blur(7px)'
        g.fillStyle = '#000000b0'
        g.fillRect(12, 14, 40, 100)
      }),
    }),
  )
  sombra.position.y = 0.05
  carro.add(sombra)

  let doRecorte: THREE.Material | null = null
  /** A peça, pronta para cair, no lugar em que está no mundo agora. */
  function desprender(qual: Peca): Solta | null {
    const chave = `${estilo} ${qual}`
    if (!recortes.has(chave)) recortes.set(chave, recortar(feito.corpo[0]!.forma, ESTILOS[estilo].pecas, qual))
    const forma = recortes.get(chave)
    if (!forma) return null
    // Mesma pintura, com luzes apagadas e sem estrago próprio
    doRecorte ??= materialDoCorpo(estilo, feito.corpo[0]!, pintura, new THREE.Color(0), new THREE.Color(0), true, { value: 0 }, novasMarcas())
    const malha = new THREE.Mesh(forma, doRecorte)
    malha.castShadow = true
    const caixa = forma.boundingBox!
    const meio = caixa.getCenter(new THREE.Vector3())
    malha.position.copy(meio).negate()
    const objeto = new THREE.Group()
    objeto.add(malha)
    carroceria.updateWorldMatrix(true, false)
    objeto.position.copy(meio).applyMatrix4(carroceria.matrixWorld)
    carroceria.getWorldQuaternion(objeto.quaternion)
    return { objeto, meia: caixa.getSize(new THREE.Vector3()).multiplyScalar(0.5) }
  }
  /** Mostra os amassados e as faltas de peça. */
  function estragar({ amassados, soltas }: Estrago) {
    marcas.quantos.value = amassados.length
    amassados.forEach((m, i) => {
      marcas.onde.value[i]!.set(m.x, m.z, m.raio, m.risco)
      marcas.empurra.value[i]!.set(m.dx, m.dz, m.fundo)
    })
    PECAS.forEach((p, i) => (marcas.faltam.value[i] = soltas.has(p) ? 1 : 0))
    // Placa e emblema acompanham a lataria; com a peça fora, vão junto
    for (const { a, era, peca: dela } of colados) {
      a.visible = !dela || !soltas.has(dela)
      a.position.copy(era)
      for (const m of amassados) {
        const [dx, dz] = [era.x - m.x, era.z - m.z]
        const junto = (dx * m.dx + dz * m.dz) * 0.55
        const l = Math.hypot(dx - m.dx * junto, (era.y - ALTURA_DA_PANCADA) * 0.8, dz - m.dz * junto) / m.raio
        const t = THREE.MathUtils.clamp((1 - l) / 0.85, 0, 1)
        const w = t * t * (3 - 2 * t) * m.fundo * 0.8
        a.position.x += m.dx * w
        a.position.z += m.dz * w
      }
    }
  }

  let nivel: 0 | 1 = 1
  return {
    estragar,
    desprender,
    cores: [new THREE.Color(pintura.cor), new THREE.Color(0x17181b), new THREE.Color(0xb8c4c8)],
    carro,
    carroceria,
    rodas,
    raio: feito.raio,
    marca: ESTILOS[estilo].marca,
    teto: (ESTILOS[estilo] as Estilo).teto ?? feito.corpo[0]!.forma.boundingBox!.max.y,
    calor,
    oco,
    fogo,
    lanterna,
    luzDeRe,
    farois,
    /** Longe da câmera, a forma simples: ninguém vê a diferença e o celular agradece. */
    detalhar(perto: boolean) {
      const novo = perto ? 0 : 1
      if (novo === nivel) return
      nivel = novo
      for (const p of pincas) p.visible = perto
      for (const { malha, niveis } of trocas) {
        malha.geometry = niveis[nivel]!.forma
        malha.material = niveis[nivel]!.material
      }
    },
  }
}
