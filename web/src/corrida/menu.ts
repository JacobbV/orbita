// Menu do jogo: a entrada em quadros, as pistas em órbita, a garagem, as opções e o perfil do piloto.
import { CIRCUITOS, temClima, type Circuito } from './circuitos'
import { CLIMAS } from './clima'
import { lerRecordes } from './resultado'
import { CORES_DO_PILOTO, guardarPerfil, lerPerfil, LETRAS_DO_NOME, nivelDe } from './perfil'
import type { ToqueDoMenu } from './sonsDoMenu'

export type Parte = 'inicio' | 'pista' | 'garagem' | 'opcoes' | 'perfil' | 'amigos'
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

/** Lugar de cada pista na órbita, da escolhida (0) para os lados: esquerda e topo em %, tamanho. */
const ORBITA: Record<number, [number, number, number]> = { [-2]: [10, 22, 0.5], [-1]: [28, 31.7, 0.68], 0: [50, 36, 1], 1: [72, 31.7, 0.68], 2: [90, 22, 0.5] }

interface Ligacoes {
  escolha: { modo: number; pista: number; clima: number }
  campeonato: number
  modos: readonly { nome: string; texto: string }[]
  /** Etapas do campeonato já corridas. */
  feitas: () => number
  /** Monta a pista e a prova escolhidas. */
  montar: () => void
  largar: () => void
  toque: (qual: ToqueDoMenu) => void
  enquadrar: (parte: Parte) => void
  tempo: (s: number) => string
  noMenu: () => boolean
}

/** Corridas guardadas antes de existir perfil. */
export const corridasAntigas = () =>
  CIRCUITOS.flatMap((c) => ['', '-longa', ...(temClima(c) ? CLIMAS.map((k) => `-${k.id}`) : [])].flatMap((fim) => lerRecordes(c.id + fim).corridas))

export function criarMenu(l: Ligacoes) {
  let parte: Parte = 'inicio'
  let espera = 0
  const quantas = CIRCUITOS.length
  const meuPerfil = () => lerPerfil(corridasAntigas)

  // ---------- Pistas em órbita
  const planetas = CIRCUITOS.map((c, i) => {
    const b = document.createElement('button')
    b.className = 'planeta'
    b.innerHTML = `<img src="menu/${c.id}.jpg" alt="" draggable="false"><b></b>`
    b.querySelector('b')!.textContent = c.nome.replace(/^(Autódromo da|Circuito d[oa]|Serra da) /, '')
    b.setAttribute('aria-label', c.nome)
    b.addEventListener('click', () => irPara(i))
    el('orbita').append(b)
    return b
  })
  const chuvas = CLIMAS.map((c, i) => {
    const b = document.createElement('button')
    b.textContent = c.nome.replace('Chuva ', '').replace(/^./, (a) => a.toUpperCase())
    b.addEventListener('click', () => {
      l.escolha.clima = i
      l.toque('trocar')
      depois()
    })
    el('climas').append(b)
    return b
  })
  const antes: number[] = []
  function girar() {
    const noCampeonato = l.escolha.modo === l.campeonato
    planetas.forEach((b, i) => {
      const d = ((i - l.escolha.pista + 2 + quantas) % quantas) - 2
      const [x, y, t] = ORBITA[d]!
      // Quem dá a volta por trás some e aparece do outro lado, em vez de cruzar a tela
      b.classList.toggle('salta', antes[i] !== undefined && Math.abs(antes[i]! - d) > 2)
      antes[i] = d
      b.style.cssText = `--x:${x};--y:${y};--t:${t}`
      b.classList.toggle('escolhida', d === 0)
      b.classList.toggle('feita', noCampeonato && i < l.feitas())
      b.disabled = noCampeonato
    })
    const c = CIRCUITOS[l.escolha.pista]!
    el('climas').hidden = !temClima(c) || noCampeonato
    chuvas.forEach((b, i) => b.classList.toggle('escolhida', i === l.escolha.clima))
    el('sobreClima').hidden = el('climas').hidden
    el('sobreClima').textContent = CLIMAS[l.escolha.clima as 0]!.texto
  }
  /** A pista em 3D só é montada quando a pessoa para de girar. */
  function depois() {
    girar()
    clearTimeout(espera)
    espera = window.setTimeout(agora, 280)
  }
  function agora() {
    clearTimeout(espera)
    espera = 0
    l.montar()
  }
  function irPara(i: number) {
    if (l.escolha.modo === l.campeonato || i === l.escolha.pista) return
    l.escolha.pista = (i + quantas) % quantas
    l.toque('trocar')
    depois()
  }
  el('pistaDoLadoAntes').addEventListener('click', () => irPara((l.escolha.pista + quantas - 1) % quantas))
  el('pistaDoLadoDepois').addEventListener('click', () => irPara((l.escolha.pista + 1) % quantas))

  // ---------- Perfil
  const nome = el<HTMLInputElement>('apelido')
  const numero = el<HTMLInputElement>('numeroDoPiloto')
  nome.maxLength = LETRAS_DO_NOME
  const cores = CORES_DO_PILOTO.map((cor, i) => {
    const b = document.createElement('button')
    b.style.background = cor
    b.setAttribute('aria-label', `Cor ${i + 1}`)
    b.addEventListener('click', () => {
      guardarPerfil({ ...meuPerfil(), cor: i })
      l.toque('trocar')
      mostrarPerfil()
    })
    el('coresDoPiloto').append(b)
    return b
  })
  nome.addEventListener('input', () => {
    guardarPerfil({ ...meuPerfil(), nome: nome.value })
    mostrarPerfil()
  })
  nome.addEventListener('blur', () => (nome.value = meuPerfil().nome))
  numero.addEventListener('input', () => {
    numero.value = numero.value.replace(/\D/g, '').slice(0, 2)
    guardarPerfil({ ...meuPerfil(), numero: Number(numero.value || 0) })
    mostrarPerfil()
  })
  numero.addEventListener('blur', () => (numero.value = String(meuPerfil().numero)))

  function mostrarPerfil() {
    const p = meuPerfil()
    const n = nivelDe(p.pontos)
    const claro = p.cor !== 0 && p.cor !== 3
    for (const e of document.querySelectorAll<HTMLElement>('.numeroDele')) {
      e.textContent = String(p.numero)
      e.style.background = CORES_DO_PILOTO[p.cor]!
      e.style.color = claro ? '#0a0c1a' : '#fff'
    }
    const quadro = el('quadroPerfil')
    quadro.style.background = CORES_DO_PILOTO[p.cor]!
    quadro.style.color = claro ? '#0a0c1a' : '#fff'
    for (const e of document.querySelectorAll('.nomeDele')) e.textContent = p.nome || 'Você'
    for (const e of document.querySelectorAll('.nivelDele')) e.textContent = `Nível ${n.nivel} · ${p.pontos.toLocaleString('pt-BR')} pontos`
    for (const e of document.querySelectorAll<HTMLElement>('.barraDele i')) e.style.width = `${n.parte * 100}%`
    el('faltaNivel').textContent = `Faltam ${n.falta.toLocaleString('pt-BR')} pontos para o nível ${n.nivel + 1}.`
    cores.forEach((b, i) => b.classList.toggle('escolhida', i === p.cor))
    const numeros: [string, number][] = [['Corridas', p.corridas], ['Vitórias', p.vitorias], ['Pódios', p.podios], ['Títulos', p.titulos]]
    el('numerosDele').replaceChildren(...numeros.map(([texto, v]) => {
      const d = document.createElement('div')
      d.innerHTML = `<b>${v}</b><small>${texto}</small>`
      return d
    }))
    el('voltasDele').replaceChildren(...CIRCUITOS.map((c: Circuito) => {
      const tr = document.createElement('tr')
      const { volta } = lerRecordes(c.id)
      tr.insertCell().textContent = c.nome
      tr.insertCell().textContent = volta === null ? 'sem tempo' : l.tempo(volta)
      return tr
    }))
  }

  // ---------- Entrada
  function mostrarInicio() {
    const c = CIRCUITOS[l.escolha.pista]!
    el<HTMLImageElement>('imagemRapida').src = `menu/${c.id}.jpg`
    el('textoRapida').textContent = `${c.nome} · 3 voltas`
    const feitas = l.feitas()
    el('textoCampeonato').textContent = feitas ? `Etapa ${feitas + 1} de ${quantas}` : `${quantas} pistas, soma de pontos`
    el('textoGaragem').textContent = el('estilo').textContent
  }

  // ---------- Opções que já existem na pausa: o botão daqui aperta o de lá
  const copias = [...document.querySelectorAll<HTMLButtonElement>('[data-de]')]
  const copiar = () => copias.forEach((b) => {
    const dono = el(b.dataset['de']!)
    b.textContent = dono.textContent
    b.hidden = dono.hidden
  })
  for (const b of copias) b.addEventListener('click', () => {
    el(b.dataset['de']!).click()
    copiar()
  })

  /** Foco dentro da parte aberta, para o teclado já sair andando. */
  const focar = (alvo?: HTMLElement | null) => alvo?.focus({ preventScroll: true })
  function abrir(nova: Parte, som?: ToqueDoMenu) {
    const de = parte
    parte = nova
    document.body.dataset['menu'] = nova
    if (som) l.toque(som)
    l.enquadrar(nova)
    if (nova === 'inicio') mostrarInicio()
    if (nova === 'pista') {
      el('tituloDaProva').textContent = l.modos[l.escolha.modo]!.nome
      antes.length = 0
      girar()
    }
    if (nova === 'opcoes') copiar()
    nome.value = meuPerfil().nome
    numero.value = String(meuPerfil().numero)
    mostrarPerfil()
    el('menu').scrollTop = 0
    if (matchMedia('(pointer: coarse)').matches) return
    if (nova === 'pista') focar(el('largar'))
    else if (nova === 'inicio') focar(document.querySelector<HTMLElement>(`[data-abre="${de}"]`) ?? document.querySelector<HTMLElement>(`[data-modo="${l.escolha.modo}"]`))
    else focar([...document.querySelectorAll<HTMLElement>(`#parte-${nova} .corpo button`)].find((b) => b.offsetParent))
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-modo]')) b.addEventListener('click', () => {
    l.escolha.modo = Number(b.dataset['modo'])
    l.montar()
    abrir('pista', 'entrar')
  })
  for (const b of document.querySelectorAll<HTMLElement>('[data-abre]')) b.addEventListener('click', () => abrir(b.dataset['abre'] as Parte, 'entrar'))
  for (const b of document.querySelectorAll('.voltar')) b.addEventListener('click', () => abrir('inicio', 'voltar'))
  el('largar').addEventListener('click', () => {
    if (espera) agora()
    l.toque('largar')
    l.largar()
  })
  // Setas de escolha e botões soltos também respondem com som
  el('menu').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.linha button, [data-de], #zerar')
    if (b) l.toque('trocar')
  })
  el('menu').addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return
    const b = (e.target as HTMLElement).closest('button')
    if (b && !b.contains(e.relatedTarget as Node | null)) l.toque('passar')
  })

  /** Anda para o botão mais perto naquela direção. */
  function andar(dx: number, dy: number) {
    const todos = [...document.querySelectorAll<HTMLElement>(`#parte-${parte} :is(button, input)`)].filter((b) => b.offsetParent && !(b as HTMLButtonElement).disabled && !b.closest('#orbita, #nomeDela'))
    const eu = document.activeElement as HTMLElement
    if (!todos.includes(eu)) return focar(todos[0])
    const meio = (b: HTMLElement) => {
      const r = b.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2] as const
    }
    const [x, y] = meio(eu)
    let melhor: HTMLElement | null = null
    let menor = Infinity
    for (const b of todos) {
      const [a, c] = meio(b)
      const adiante = (a - x) * dx + (c - y) * dy
      if (b === eu || adiante < 8) continue
      const custo = adiante + 2.4 * Math.abs((a - x) * dy + (c - y) * dx)
      if (custo < menor) [melhor, menor] = [b, custo]
    }
    if (!melhor) return
    melhor.scrollIntoView({ block: 'nearest' })
    focar(melhor)
    l.toque('passar')
  }
  return {
    abrir,
    parte: () => parte,
    mostrarPerfil,
    /** Devolve verdadeiro quando a tecla era do menu. */
    tecla(qual: string, escrevendo: boolean) {
      if (!l.noMenu()) return false
      if (qual === 'Escape') {
        if (parte === 'inicio') return false
        abrir('inicio', 'voltar')
        return true
      }
      const setas: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      const s = setas[qual]
      if (!s || (escrevendo && s[0])) return false
      // Na órbita, esquerda e direita sempre giram as pistas
      const naLinha = document.activeElement?.closest('.linha, #climas')
      if (parte === 'pista' && s[0] && !naLinha) irPara((l.escolha.pista + s[0] + quantas) % quantas)
      else andar(...s)
      return true
    },
  }
}
