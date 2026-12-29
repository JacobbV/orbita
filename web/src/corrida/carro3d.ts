// Os carros realistas. Cada um vem de carros/<nome>.bin, preparado por
// scripts/carros-realistas.py: forma, texturas e roda, em versão de perto e de longe.
import * as THREE from 'three'
import dadosEsportivo from './carros/esportivo.bin?url&inline'
import dadosGt from './carros/gt.bin?url&inline'
import dadosHatch from './carros/hatch.bin?url&inline'
import { criarFarois, profundidade } from './farois'
import { criarFogo } from './fogo'
import { criarAdesivos, FUNCOES, type Alturas } from './identidade'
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
  /** Como ele anda, para o menu. */
  jeito: string
  /** Cor da imagem que deu origem ao carro. */
  cor: number
  /** Altura dos emblemas, das placas e do nome. */
  alturas: Alturas
  /** Faróis e lanternas, em metros: distância do meio, altura, metade da largura, metade da altura e quanto sobe para fora. */
  luzes: { farol: Luz; freio: Luz }
  /** Saídas do escapamento: distância do meio e altura. */
  escape: [number, number]
  roda: EstiloDaRoda
  dados: string
}

export const ESTILOS = {
  esportivo: {
    nome: 'Perseu', tipo: 'Esportivo', jeito: 'Equilibrado: bom em tudo.', cor: 0x0a4fd0, dados: dadosEsportivo,
    alturas: { frente: 0.64, tras: 0.89, placa: 0.58, placaFrente: 0.45, nome: 0.73 },
    luzes: { farol: [0.655, 0.6, 0.18, 0.032, 0.22], freio: [0.6, 0.79, 0.19, 0.02, 0] },
    escape: [0.55, 0.31],
    roda: { raios: 5, desenho: [[-0.14, -0.2, 0.026, 0.026], [0.14, 0.2, 0.026, 0.026]], cor: 0xc9ccd1, aspereza: 0.3, metal: 0.9, pinca: 0xc4161c },
  },
  gt: {
    nome: 'Andrômeda', tipo: 'GT', jeito: 'Forte e pesado: voa na reta, freie mais cedo.', cor: 0x9c0f16, dados: dadosGt,
    alturas: { frente: 0.8, tras: 0.85, placa: 0.62, placaFrente: 0.4, nome: 0.64 },
    luzes: { farol: [0.73, 0.678, 0.2, 0.03, 0.1], freio: [0.7, 0.885, 0.16, 0.022, 0] },
    escape: [0.55, 0.32],
    roda: { raios: 5, desenho: [[-0.1, -0.28, 0.02, 0.013], [0.1, 0.28, 0.02, 0.013]], cor: 0x4a4c52, aspereza: 0.3, metal: 0.9, pinca: 0xe0a010 },
  },
  hatch: {
    nome: 'Meteoro', tipo: 'Hatch', jeito: 'Leve: perde na reta, ganha na curva e na freada.', cor: 0xf0c808, dados: dadosHatch,
    alturas: { frente: 0.68, tras: 0.96, placa: 0.79, placaFrente: 0.48, nome: 0.68 },
    luzes: { farol: [0.65, 0.69, 0.13, 0.034, 0.1], freio: [0.62, 0.87, 0.2, 0.045, 0] },
    escape: [0.52, 0.3],
    roda: { raios: 5, desenho: [[0, 0, 0.05, 0.042]], cor: 0xe9e9e6, aspereza: 0.28, metal: 0.15, pinca: 0x1b1c20 },
  },
} satisfies Record<string, Estilo>
export type NomeDoEstilo = keyof typeof ESTILOS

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

/** Altura em que começam as janelas de cada carro. */
const alturaDoVidro: Record<NomeDoEstilo, number> = { esportivo: 0.9, gt: 1, hatch: 1 }

const peca = ([x, y, l, a, sobe]: Luz) => `naPeca(vec2(${x.toFixed(3)}, ${y.toFixed(3)}), vec2(${l.toFixed(3)}, ${a.toFixed(3)}), ${sobe.toFixed(3)})`

function materialDoCorpo(estilo: NomeDoEstilo, nivel: Nivel, { cor, cor2, desenho }: Pintura, freio: THREE.Color, re: THREE.Color, perto: boolean, oco: THREE.IUniform<number>) {
  // De perto, uma camada de verniz lisa por cima da cor, como na pintura de verdade
  const base = { ...comum(nivel), shadowSide: THREE.DoubleSide }
  const m = perto ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.06 }) : new THREE.MeshStandardMaterial(base)
  const conta = [
    '0.0',
    'step(0.07, abs(vLugar.x)) * step(abs(vLugar.x), 0.27) * step(0.3, vLugar.y)',
    'step(vLugar.y, 0.55 + 0.06 * vLugar.z)',
    'step(1.05, vLugar.z - 0.5 * abs(vLugar.x))',
  ][desenho]!
  const { luzes }: Estilo = ESTILOS[estilo]
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { primeira: { value: new THREE.Color(cor) }, segunda: { value: new THREE.Color(cor2) }, freio: { value: freio }, re: { value: re }, oco }, perto ? EM_VOLTA : {})
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLugar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLugar = position;')
    // O vermelho da textura de material marca onde há pintura, e o azul da de relevo escurece as frestas
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLugar;
        uniform vec3 primeira, segunda, freio, re;
        uniform float oco;
        ${perto ? 'uniform samplerCube emVolta; uniform float forcaEmVolta, temEmVolta;' : ''}
        ${FUNCOES}
        // Dentro da peça de luz vale de -1 a 1 nos dois sentidos; fora passa disso
        vec2 naPeca(vec2 c, vec2 m, float sobe) { float x = abs(vLugar.x) - c.x; return vec2(x, vLugar.y - c.y - x * sobe) / m; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // Visto de dentro, some o miolo do carro: sobram portas e espelhos
        if (oco > 0.5 && (abs(vLugar.x) < 0.87 || vLugar.z > 0.95)) discard;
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
        float vidro = (1.0 - pintado) * (1.0 - max(lente, atras)) * smoothstep(${(alturaDoVidro[estilo] - 0.03).toFixed(2)}, ${(alturaDoVidro[estilo] + 0.03).toFixed(2)}, vLugar.y) * step(abs(vLugar.z), 1.75)
          * smoothstep(0.2, 0.06, max(original.r, max(original.g, original.b)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.145, 0.165), vidro);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), lente);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.004, 0.004), atras);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.2, pintado), 0.12, max(lente, atras));\nroughnessFactor = mix(roughnessFactor, 0.05, vidro);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(mix(metalnessFactor, 0.3, pintado), 0.85, vidro);')
      .replace('#include <normal_fragment_maps>', `vec3 lisa = normal;\n${RELEVO}\nnormal = normalize(mix(normal, lisa, vidro));`)
      // O verniz acompanha o relevo da lataria
      .replace('#include <clearcoat_normal_fragment_maps>', '#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize(nonPerturbedNormal + normal);\n#endif')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= max(pintado, vidro);\n#endif')
      // Perto, o que está em volta aparece refletido: na pintura pelo verniz, e no vidro direto
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifdef USE_CLEARCOAT
          if (temEmVolta > 0.5) {
            vec3 paraOnde = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix);
            clearcoatRadiance = min(textureLod(emVolta, paraOnde, 0.7).rgb, vec3(12.0)) * forcaEmVolta;
            paraOnde = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
            radiance = min(textureLod(emVolta, paraOnde, 0.7 + 7.0 * sqrt(material.roughness)).rgb, vec3(12.0)) * forcaEmVolta;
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
  peca(carroceria, feito.corpo, (n, perto) => materialDoCorpo(estilo, n, pintura, lanterna, luzDeRe, perto, oco))
  carroceria.add(criarAdesivos(ESTILOS[estilo].nome, feito.corpo[0]!.forma, ESTILOS[estilo].alturas))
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

  let nivel: 0 | 1 = 1
  return {
    carro,
    carroceria,
    rodas,
    raio: feito.raio,
    teto: feito.corpo[0]!.forma.boundingBox!.max.y,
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
