import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router'
import { recorteDaCamada, type Escolhas, type Recorte } from '../arte/avatar'
import type { Perfil } from '../lib/api'
import { carregarAvatar, carregarAvatarNinja } from '../lib/avatar'
import { inicialDoPerfil, type ItemDoMenu } from '../lib/menu'
import { carregarProgresso, ouvirMudancaDeSaldo, type Progresso } from '../lib/progresso'
import { Avatar } from './Avatar'
import { Moeda } from './Moeda'
import './MenuDoPerfil.css'

interface Props {
  perfil: Perfil | null
  onSair: () => void
  /** Menus do sistema (os mesmos do topo), repetidos na gaveta. */
  itens: ItemDoMenu[]
  /** Modo Ninja do professor: mostra o boneco ninja e não mostra XP. */
  ninja?: boolean
}

/** Quadrado em volta da cabeça do boneco, para caber na bolinha. */
function recorteDaCabeca(escolhas: Escolhas): Recorte | null {
  const r = recorteDaCamada('cabelo', escolhas)
  return r ? [r[0] + 3, r[1] + 2, 26, 26] : null
}

// Itens da conta que já têm lugar próprio na gaveta (não repetem na lista de menus).
const ROTAS_DA_CONTA = new Set(['/hangar', '/medalhas', '/ranking'])

/** Boneco salvo de quem está logado (ou o ninja, no Modo Ninja). Sem rede, fica a letra. */
function useMeuBoneco(perfil: Perfil | null, ninja: boolean): Escolhas | null {
  const [boneco, setBoneco] = useState<Escolhas | null>(null)
  const id = perfil?.id
  const papel = perfil?.papel
  useEffect(() => {
    if (!id || !papel) return
    let vivo = true
    const pedido = ninja ? carregarAvatarNinja(id) : carregarAvatar(id, papel)
    pedido.then(
      (e) => {
        if (vivo) setBoneco(e)
      },
      () => {},
    )
    return () => {
      vivo = false
    }
  }, [id, papel, ninja])
  return id ? boneco : null
}

/** XP e moedinhas do aluno, lidos quando a gaveta abre e quando o saldo muda. */
function useProgressoDaGaveta(ativo: boolean): Progresso | null {
  const [progresso, setProgresso] = useState<Progresso | null>(null)
  const [versao, setVersao] = useState(0)
  useEffect(() => ouvirMudancaDeSaldo(() => setVersao((v) => v + 1)), [])
  useEffect(() => {
    if (!ativo) return
    let vivo = true
    carregarProgresso().then(
      (p) => {
        if (vivo) setProgresso(p)
      },
      () => {},
    )
    return () => {
      vivo = false
    }
  }, [ativo, versao])
  return progresso
}

/**
 * Bolinha de perfil no canto do topo, com o boneco da pessoa.
 * Abre uma gaveta lateral com o boneco, XP, moedinhas, todos os menus e a conta.
 */
export function MenuDoPerfil({ perfil, onSair, itens, ninja = false }: Props) {
  const { pathname } = useLocation()
  // Guarda a tela em que a gaveta abriu: trocar de tela fecha a gaveta.
  const [abertoEm, setAbertoEm] = useState<string | null>(null)
  const aberto = abertoEm === pathname
  const setAberto = (sim: boolean) => setAbertoEm(sim ? pathname : null)
  const bolinha = useRef<HTMLButtonElement>(null)
  const gaveta = useRef<HTMLDivElement>(null)
  const boneco = useMeuBoneco(perfil, ninja)
  const ehAluno = perfil?.papel === 'aluno' && !ninja
  const progresso = useProgressoDaGaveta(aberto && ehAluno)

  const fechar = (devolverFoco = true) => {
    setAberto(false)
    if (devolverFoco) bolinha.current?.focus()
  }

  useEffect(() => {
    if (!aberto) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbertoEm(null)
        bolinha.current?.focus()
      }
      // Mantém o Tab dentro da gaveta enquanto ela está aberta.
      if (e.key === 'Tab' && gaveta.current) {
        const focaveis = gaveta.current.querySelectorAll<HTMLElement>('a[href], button')
        const primeiro = focaveis[0]
        const ultimo = focaveis[focaveis.length - 1]
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault()
          ultimo?.focus()
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault()
          primeiro?.focus()
        }
      }
    }
    document.addEventListener('keydown', tecla)
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    gaveta.current?.querySelector<HTMLElement>('.gaveta-fechar')?.focus()
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = rolagem
    }
  }, [aberto])

  const nome = perfil?.nome.trim() || 'Minha conta'
  const menus = itens.filter((i) => !ROTAS_DA_CONTA.has(i.para))
  const moedas = progresso?.moedas ?? 0
  const papelVisivel = ninja ? 'Modo Ninja' : perfil?.papel === 'professor' ? 'Professor' : progresso?.patente

  return (
    <>
      <button
        ref={bolinha}
        type="button"
        className={`perfil-bolinha${boneco ? ' perfil-bolinha-boneco' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label={`Menu da conta de ${nome}`}
        onClick={() => setAberto(!aberto)}
      >
        {boneco ? (
          <span className="perfil-bolinha-rosto" aria-hidden="true">
            <Avatar escolhas={boneco} tamanho={40} rotulo="" recorte={recorteDaCabeca(boneco)} />
          </span>
        ) : (
          <span aria-hidden="true">{inicialDoPerfil(perfil)}</span>
        )}
        <span className="perfil-bolinha-tracos" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
      {aberto &&
        createPortal(
          <div className="gaveta-fundo" onClick={() => fechar(false)}>
            <div
              ref={gaveta}
              className="gaveta"
              role="dialog"
              aria-modal="true"
              aria-label="Menu da conta"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="gaveta-topo">
                <span className="gaveta-selo">Menu</span>
                <button type="button" className="gaveta-fechar" aria-label="Fechar menu" onClick={() => fechar()}>
                  <span aria-hidden="true">×</span>
                </button>
              </div>

              <div className="gaveta-quem">
                <div className="gaveta-boneco">
                  {boneco ? (
                    <Avatar escolhas={boneco} tamanho={96} rotulo={`Boneco de ${nome}`} comFundo />
                  ) : (
                    <span className="gaveta-letra" aria-hidden="true">
                      {inicialDoPerfil(perfil)}
                    </span>
                  )}
                </div>
                <div className="gaveta-nomes">
                  <strong>{nome}</strong>
                  {perfil?.apelido && <span>{perfil.apelido}</span>}
                  {papelVisivel && <span className="gaveta-papel">{papelVisivel}</span>}
                </div>
              </div>

              {ehAluno && progresso && (
                <div className="gaveta-saldo">
                  <Link to="/ponte" className="gaveta-saldo-item" aria-label={`${progresso.xp} XP, patente ${progresso.patente}. Abrir a Ponte`}>
                    <span className="gaveta-saldo-numero">{progresso.xp}</span>
                    <span className="gaveta-saldo-rotulo">XP</span>
                  </Link>
                  <Link
                    to="/hangar?aba=loja"
                    className="gaveta-saldo-item gaveta-saldo-moedas"
                    aria-label={`${moedas} ${moedas === 1 ? 'moeda' : 'moedas'}. Abrir a Loja`}
                  >
                    <Moeda tamanho={20} />
                    <span className="gaveta-saldo-numero">{moedas}</span>
                    <span className="gaveta-saldo-rotulo">{moedas === 1 ? 'moeda' : 'moedas'}</span>
                  </Link>
                </div>
              )}

              {menus.length > 0 && (
                <nav className="gaveta-grupo" aria-label="Menus do sistema">
                  <p className="gaveta-titulo">Navegar</p>
                  {menus.map((i) => (
                    <NavLink key={i.para} to={i.para} end={i.para === '/professor'} onClick={() => fechar(false)}>
                      {i.rotulo}
                    </NavLink>
                  ))}
                </nav>
              )}

              <nav className="gaveta-grupo" aria-label="Minha conta">
                <p className="gaveta-titulo">Minha conta</p>
                <NavLink to="/hangar" end onClick={() => fechar(false)}>
                  Meu boneco
                </NavLink>
                {ehAluno && (
                  <Link to="/hangar?aba=loja" onClick={() => fechar(false)}>
                    Lojinha
                  </Link>
                )}
                <NavLink to="/medalhas" onClick={() => fechar(false)}>
                  Minhas medalhas
                </NavLink>
                {perfil?.papel === 'aluno' && (
                  <NavLink to="/ranking" onClick={() => fechar(false)}>
                    Ranking da turma
                  </NavLink>
                )}
                {perfil?.papel === 'aluno' && (
                  <NavLink to="/aguardando" onClick={() => fechar(false)}>
                    Meus pedidos de acesso
                  </NavLink>
                )}
                <Link to="/" onClick={() => fechar(false)}>
                  Página inicial
                </Link>
                <Link to="/creditos" onClick={() => fechar(false)}>
                  Créditos
                </Link>
              </nav>

              <button
                type="button"
                className="gaveta-sair"
                onClick={() => {
                  fechar(false)
                  onSair()
                }}
              >
                Sair
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
