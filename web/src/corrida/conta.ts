// Conta e amigos no menu: entrar com o Google, manter o jogo salvo na nuvem, amigos e ranking.
import { CIRCUITOS } from './circuitos'
import { aoGuardar } from './mudancas'
import * as nuvem from './nuvem'
import { CORES_DO_PILOTO, lerPerfil, nivelDe } from './perfil'
import { lerRecordes } from './resultado'
import { decidir, desempacotar, empacotar, esvaziar, guardarVinculo, lerVinculo } from './salvo'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
/** Espera juntar as mudanças antes de subir. */
const ESPERA = 3000

interface Ligacoes {
  tempo: (s: number) => string
  /** O jogo salvo do aparelho mudou: desenhar tudo de novo. */
  aoTrocar: () => void
}

declare const COM_EMULADOR: boolean

export function criarConta(l: Ligacoes) {
  let uid: string | null = null
  let codigo = ''
  let amigos: nuvem.Amizade[] = []
  /** Quem está aberto na comparação. */
  let aberto: string | null = null
  let ordem: 'pontos' | 'vitorias' | 'corridas' = 'pontos'
  let relogio = 0
  let trazendo = false
  let fila = Promise.resolve()

  const dizer = (id: string, texto: string) => (el(id).textContent = texto)
  const dizerErro = (id: string, e: unknown) => {
    const c = (e as { code?: string }).code ?? ''
    if (/popup-closed|cancelled-popup/.test(c)) return dizer(id, '')
    dizer(id, /popup-blocked/.test(c) ? 'O navegador bloqueou a janela do Google. Libere as janelas e tente de novo.' : /network|unavailable|offline/.test(c) ? 'Sem internet agora. Tente de novo daqui a pouco.' : 'Não deu certo agora. Tente de novo daqui a pouco.')
    console.warn(e)
  }

  const meuPiloto = () => {
    const { nome, numero, cor, pontos, corridas, vitorias, podios, titulos } = lerPerfil()
    const voltas = Object.fromEntries(CIRCUITOS.map((c) => [c.id, lerRecordes(c.id).volta]).filter(([, v]) => v !== null)) as Record<string, number>
    return { nome, numero, cor, pontos, corridas, vitorias, podios, titulos: Math.min(titulos, corridas), voltas }
  }

  /** Encontra o aparelho com a nuvem. Uma de cada vez, para não brigar consigo mesma. */
  function sincronizar() {
    clearTimeout(relogio)
    fila = fila.then(async () => {
      if (!uid) return
      dizer('estadoDaConta', 'Salvando…')
      try {
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          const la = await nuvem.lerSalvo()
          const vinculo = lerVinculo()
          const oQue = decidir(uid, { ...vinculo, pontos: lerPerfil().pontos }, la)
          if (oQue === 'baixar' && la) {
            trazendo = true
            desempacotar(la.dados)
            guardarVinculo({ uid, versao: la.versao, sujo: false })
            l.aoTrocar()
            trazendo = false
          } else if (oQue !== 'nada') {
            if (oQue === 'zerar') {
              trazendo = true
              esvaziar()
              l.aoTrocar()
              trazendo = false
            }
            const versao = (la?.versao ?? 0) + 1
            const dados = empacotar()
            // Outro aparelho gravou no meio: olha a nuvem de novo
            if (!(await nuvem.gravarSalvo({ versao, pontos: lerPerfil().pontos, dados }))) continue
            guardarVinculo({ uid, versao, sujo: dados !== empacotar() })
          }
          break
        }
        codigo = await nuvem.publicar(meuPiloto())
        dizer('estadoDaConta', 'Salvo na nuvem. Entre com a mesma conta em outro aparelho para continuar.')
        dizer('meuCodigo', codigo)
      } catch (e) {
        trazendo = false
        dizerErro('estadoDaConta', e)
      }
    })
    return fila
  }
  aoGuardar(() => {
    if (trazendo) return
    try {
      guardarVinculo({ ...lerVinculo(), sujo: true })
    } catch {
      return
    }
    if (!uid) return
    clearTimeout(relogio)
    relogio = window.setTimeout(() => void sincronizar(), ESPERA)
  })
  window.addEventListener('online', () => void sincronizar())
  // Saindo da página: sobe já o que estava esperando
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && uid && lerVinculo().sujo) void sincronizar()
  })

  function mostrarConta() {
    document.body.classList.toggle('comConta', uid !== null)
    if (!uid) dizer('estadoDaConta', 'Entre para guardar seu perfil, seus carros e correr com amigos.')
  }

  // ---------- Amigos
  const botao = (texto: string, faz: () => void, classe = '') => {
    const b = document.createElement('button')
    b.textContent = texto
    b.className = classe
    b.addEventListener('click', faz)
    return b
  }
  const placa = (p: Pick<nuvem.Piloto, 'numero' | 'cor'>) => {
    const s = document.createElement('span')
    s.className = 'placaDele'
    s.textContent = String(p.numero)
    s.style.background = CORES_DO_PILOTO[p.cor] ?? CORES_DO_PILOTO[0]
    s.style.color = p.cor === 0 || p.cor === 3 ? '#fff' : '#0a0c1a'
    return s
  }
  const texto = (tag: string, t: string) => Object.assign(document.createElement(tag), { textContent: t })
  const mexer = async (faz: () => Promise<unknown>) => {
    try {
      await faz()
      await buscarAmigos()
    } catch (e) {
      dizerErro('avisoDosAmigos', e)
    }
  }

  function mostrarAmigos() {
    const pedidos = amigos.filter((a) => !a.aceita)
    el('pedidos').replaceChildren(...pedidos.map((a) => {
      const d = document.createElement('div')
      d.append(placa(a.piloto), texto('b', a.piloto.nome || 'Piloto sem nome'))
      if (a.pediuEu) d.append(texto('small', 'esperando aceitar'))
      else d.append(botao('Aceitar', () => void mexer(() => nuvem.aceitar(a.id)), 'compra'))
      d.append(botao(a.pediuEu ? 'Cancelar' : 'Recusar', () => void mexer(() => nuvem.desfazer(a.id))))
      return d
    }))
    const todos = [{ id: '', piloto: { ...meuPiloto(), codigo } }, ...amigos.filter((a) => a.aceita)].sort((a, b) => b.piloto[ordem] - a.piloto[ordem] || b.piloto.pontos - a.piloto.pontos)
    el('ranking').replaceChildren(...todos.map(({ id, piloto: p }, i) => {
      const tr = document.createElement('tr')
      if (!id) tr.className = 'eu'
      tr.insertCell().textContent = `${i + 1}º`
      tr.insertCell().append(placa(p))
      const nome = tr.insertCell()
      nome.append(id ? botao(p.nome || 'Piloto sem nome', () => {
        aberto = aberto === id ? null : id
        mostrarAmigos()
      }) : texto('b', p.nome || 'Você'), texto('small', `Nível ${nivelDe(p.pontos).nivel}`))
      for (const n of [p.corridas, p.vitorias, p.pontos]) tr.insertCell().textContent = n.toLocaleString('pt-BR')
      return tr
    }))
    for (const b of document.querySelectorAll<HTMLElement>('[data-ordem]')) b.classList.toggle('escolhida', b.dataset['ordem'] === ordem)
    el('semAmigos').hidden = amigos.some((a) => a.aceita)
    const outro = amigos.find((a) => a.id === aberto && a.aceita)
    el('comparar').hidden = !outro
    if (outro) comparar(outro)
  }
  function comparar({ id, piloto: p }: nuvem.Amizade) {
    const m = meuPiloto()
    const linhas: [string, string, string, number][] = [
      ...(['corridas', 'vitorias', 'podios', 'titulos'] as const).map((q) => [{ corridas: 'Corridas', vitorias: 'Vitórias', podios: 'Pódios', titulos: 'Títulos' }[q], String(m[q]), String(p[q]), m[q] - p[q]] as [string, string, string, number]),
      ...CIRCUITOS.map((c) => {
        const [a, b] = [m.voltas[c.id], p.voltas[c.id]]
        return [c.nome, a ? l.tempo(a) : '–', b ? l.tempo(b) : '–', (b ?? 1e6) - (a ?? 1e6)] as [string, string, string, number]
      }),
    ]
    const t = document.createElement('table')
    const topo = t.insertRow()
    for (const x of ['', m.nome || 'Você', p.nome || 'Piloto sem nome']) topo.append(texto('th', x))
    for (const [nome, a, b, melhor] of linhas) {
      const tr = t.insertRow()
      tr.insertCell().textContent = nome
      const [x, y] = [tr.insertCell(), tr.insertCell()]
      x.textContent = a
      y.textContent = b
      if (melhor) (melhor > 0 ? x : y).className = 'melhor'
    }
    let certeza = false
    const tirar = botao('Desfazer a amizade', () => {
      if (certeza) return void mexer(() => nuvem.desfazer(id))
      certeza = true
      tirar.textContent = 'Toque de novo para desfazer'
    })
    el('comparar').replaceChildren(t, tirar)
  }
  async function buscarAmigos() {
    if (!uid) return
    amigos = await nuvem.lerAmigos()
    const esperando = amigos.filter((a) => !a.aceita && !a.pediuEu).length
    dizer('textoAmigos', esperando ? `${esperando} ${esperando === 1 ? 'pedido' : 'pedidos'} de amizade` : 'Ranking e comparação')
    mostrarAmigos()
  }

  el('entrarNaConta').addEventListener('click', () => void nuvem.entrar().catch((e: unknown) => dizerErro('estadoDaConta', e)))
  el('entrarNosAmigos').addEventListener('click', () => void nuvem.entrar().catch((e: unknown) => dizerErro('avisoDosAmigos', e)))
  el('sairDaConta').addEventListener('click', () => void (async () => {
    await sincronizar()
    // Sem internet, sair apagaria o que ainda não subiu
    if (lerVinculo().sujo) return dizer('estadoDaConta', 'Ainda há coisas para salvar. Conecte à internet antes de sair.')
    await nuvem.sair()
    limparAparelho()
  })().catch((e: unknown) => dizerErro('estadoDaConta', e)))
  function limparAparelho() {
    trazendo = true
    esvaziar()
    guardarVinculo({ uid: null, versao: 0, sujo: true })
    l.aoTrocar()
    trazendo = false
  }
  let certeza = 0
  el('apagarConta').addEventListener('click', () => {
    if (Date.now() - certeza > 6000) {
      certeza = Date.now()
      return dizer('apagarConta', 'Apaga tudo e não tem volta. Toque de novo')
    }
    dizer('apagarConta', 'Apagar minha conta')
    certeza = 0
    clearTimeout(relogio)
    void nuvem.apagarConta().then(limparAparelho).catch((e: unknown) => dizerErro('estadoDaConta', e))
  })
  el('copiarCodigo').addEventListener('click', () => {
    void navigator.clipboard?.writeText(codigo).then(() => dizer('avisoDosAmigos', 'Código copiado. Mande para o seu amigo.')).catch(() => undefined)
  })
  const campo = el<HTMLInputElement>('codigoDoAmigo')
  campo.addEventListener('input', () => (campo.value = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)))
  const adicionar = () => {
    if (campo.value.length !== 6) return void dizer('avisoDosAmigos', 'O código tem 6 letras e números.')
    void mexer(async () => {
      const r = await nuvem.pedirAmizade(campo.value)
      dizer('avisoDosAmigos', { pedido: 'Pedido enviado. Falta seu amigo aceitar.', aceita: 'Agora vocês são amigos!', 'não achei': 'Ninguém tem esse código. Confira com o seu amigo.', você: 'Esse é o seu próprio código.', 'já existe': 'Esse amigo já está na sua lista.' }[r])
      if (r === 'pedido' || r === 'aceita') campo.value = ''
    })
  }
  el('adicionarAmigo').addEventListener('click', adicionar)
  campo.addEventListener('keydown', (e) => e.key === 'Enter' && adicionar())
  for (const b of document.querySelectorAll<HTMLElement>('[data-ordem]')) b.addEventListener('click', () => {
    ordem = b.dataset['ordem'] as typeof ordem
    mostrarAmigos()
  })

  if (COM_EMULADOR) Object.assign(window, { emulador: nuvem.usarEmulador() })
  document.body.classList.add('online')
  mostrarConta()
  nuvem.aoMudarConta((novo) => {
    uid = novo
    amigos = []
    aberto = null
    codigo = ''
    mostrarConta()
    if (uid) void sincronizar().then(buscarAmigos).catch((e: unknown) => dizerErro('avisoDosAmigos', e))
    else dizer('textoAmigos', 'Ranking e comparação')
  })
  return {
    /** A tela de amigos abriu: mostra o que tem e busca o que mudou. */
    abrirAmigos() {
      dizer('avisoDosAmigos', '')
      if (!uid) return
      mostrarAmigos()
      void buscarAmigos().catch((e: unknown) => dizerErro('avisoDosAmigos', e))
    },
  }
}
