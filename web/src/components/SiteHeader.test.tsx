import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router'
import { AuthContext, type EstadoAuth } from '../auth/AuthContext'
import { SEM_LOGIN } from '../test/renderizar'
import { PADRAO_ALUNO } from '../arte/avatar'
import { SiteHeader } from './SiteHeader'

const carregarProgresso = vi.hoisted(() => vi.fn())
vi.mock('../lib/progresso', async (original) => ({ ...(await original<typeof import('../lib/progresso')>()), carregarProgresso }))
const carregarAvatar = vi.hoisted(() => vi.fn())
const carregarAvatarNinja = vi.hoisted(() => vi.fn())
vi.mock('../lib/avatar', async (original) => ({ ...(await original<typeof import('../lib/avatar')>()), carregarAvatar, carregarAvatarNinja }))

beforeEach(() => {
  carregarAvatar.mockReset()
  carregarAvatar.mockRejectedValue(new Error('sem rede'))
  carregarAvatarNinja.mockReset()
  carregarAvatarNinja.mockRejectedValue(new Error('sem rede'))
  carregarProgresso.mockReset()
  carregarProgresso.mockResolvedValue({ xp: 120, nivel: 2, patente: 'Cadete', xpDaPatente: 100, proxima: 'Piloto', xpDaProxima: 250, moedas: 7 })
})

// Dados inventados.
const ALUNO: EstadoAuth = {
  ...SEM_LOGIN,
  sessao: { user: { id: 'a1' } } as unknown as Session,
  perfil: { id: 'a1', nome: 'Tripulante Fictício', email: 'tripulante@academico.ifpb.edu.br', papel: 'aluno', apelido: 'Cometa Veloz' },
}

function topo(rota: string, auth: EstadoAuth) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[rota]}>
        <SiteHeader />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('topo do site', () => {
  it('depois de entrar, nas telas do sistema, troca os links da página inicial pelos menus', () => {
    topo('/ponte', ALUNO)
    const menu = screen.getByRole('navigation', { name: 'Menu do sistema' })
    expect(within(menu).getAllByRole('link').map((l) => l.textContent)).toEqual(['Ponte', 'Mapa', 'Escola', 'Jogos', 'Hangar', 'Medalhas', 'Ranking'])
    expect(screen.queryByRole('link', { name: 'Como funciona' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Créditos' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Minha área' })).toBeNull()
  })

  it('na página inicial, mesmo logado, mostra os menus públicos e o atalho Minha área', () => {
    topo('/', ALUNO)
    expect(screen.getByRole('link', { name: 'Como funciona' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Minha área' })).toHaveAttribute('href', '/ponte')
    expect(screen.queryByRole('navigation', { name: 'Menu do sistema' })).toBeNull()
  })

  it('sem login, mostra Entrar e Criar conta', () => {
    topo('/ponte', SEM_LOGIN)
    expect(screen.getByRole('link', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Criar conta' })).toBeInTheDocument()
  })

  it('a bolinha de perfil abre a gaveta lateral, com Sair, e fecha com Esc', async () => {
    const sair = vi.fn(async () => {})
    topo('/ponte', { ...ALUNO, sair })
    const bolinha = screen.getByRole('button', { name: /Menu da conta de Tripulante Fictício/ })
    expect(bolinha).toHaveTextContent('C')
    await userEvent.click(bolinha)
    const gaveta = screen.getByRole('dialog', { name: 'Menu da conta' })
    expect(within(gaveta).getByText('Cometa Veloz')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(bolinha).toHaveFocus()
    await userEvent.click(bolinha)
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sair' }))
    expect(sair).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a gaveta do aluno tem XP, moedinhas, todos os menus e os itens da conta', async () => {
    topo('/mapa', ALUNO)
    await userEvent.click(screen.getByRole('button', { name: /Menu da conta de/ }))
    const gaveta = screen.getByRole('dialog', { name: 'Menu da conta' })
    expect(await within(gaveta).findByRole('link', { name: '120 XP, patente Cadete. Abrir a Ponte' })).toHaveAttribute('href', '/ponte')
    expect(within(gaveta).getByRole('link', { name: '7 moedas. Abrir a Loja' })).toHaveAttribute('href', '/hangar?aba=loja')
    const menus = within(gaveta).getByRole('navigation', { name: 'Menus do sistema' })
    expect(within(menus).getAllByRole('link').map((l) => l.textContent)).toEqual(['Ponte', 'Mapa', 'Escola', 'Jogos'])
    expect(within(menus).getByRole('link', { name: 'Mapa' })).toHaveAttribute('aria-current', 'page')
    const conta = within(gaveta).getByRole('navigation', { name: 'Minha conta' })
    expect(within(conta).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Meu boneco',
      'Lojinha',
      'Minhas medalhas',
      'Ranking da turma',
      'Meus pedidos de acesso',
      'Página inicial',
      'Créditos',
    ])
    // Clicar num menu fecha a gaveta.
    await userEvent.click(within(menus).getByRole('link', { name: 'Jogos' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a bolinha mostra a cabeça do boneco salvo no lugar da letra', async () => {
    carregarAvatar.mockResolvedValue(PADRAO_ALUNO)
    topo('/ponte', ALUNO)
    const bolinha = screen.getByRole('button', { name: /Menu da conta de/ })
    await vi.waitFor(() => expect(bolinha.querySelector('svg')).not.toBeNull())
    expect(bolinha).not.toHaveTextContent('C')
    expect(carregarAvatar).toHaveBeenCalledWith('a1', 'aluno')
  })

  it('a gaveta do professor não tem XP nem moedas e mostra o Painel', async () => {
    topo('/professor', { ...ALUNO, perfil: { ...ALUNO.perfil!, papel: 'professor' } })
    await userEvent.click(screen.getByRole('button', { name: /Menu da conta de/ }))
    const gaveta = screen.getByRole('dialog', { name: 'Menu da conta' })
    expect(within(gaveta).getByText('Professor')).toBeInTheDocument()
    expect(within(within(gaveta).getByRole('navigation', { name: 'Menus do sistema' })).getByRole('link', { name: 'Painel' })).toBeInTheDocument()
    expect(within(gaveta).queryByRole('link', { name: /Abrir a Loja/ })).toBeNull()
    expect(carregarProgresso).not.toHaveBeenCalled()
  })

  it('o aluno vê o XP e as moedinhas no topo, com atalho para a Ponte e a Loja', async () => {
    topo('/hangar', ALUNO)
    expect(await screen.findByRole('link', { name: '120 XP, patente Cadete. Abrir a Ponte' })).toHaveAttribute('href', '/ponte')
    expect(screen.getByRole('link', { name: '7 moedas. Abrir a Loja' })).toHaveAttribute('href', '/hangar?aba=loja')
  })

  it('o resumo não aparece na página inicial, para o professor nem sem login', () => {
    topo('/', ALUNO)
    expect(carregarProgresso).not.toHaveBeenCalled()
    topo('/professor', { ...ALUNO, perfil: { ...ALUNO.perfil!, papel: 'professor' } })
    topo('/ponte', SEM_LOGIN)
    expect(carregarProgresso).not.toHaveBeenCalled()
    expect(screen.queryByRole('link', { name: /Abrir a Loja/ })).toBeNull()
  })

  it('sem rede, o topo continua inteiro e o resumo some', async () => {
    carregarProgresso.mockRejectedValue(new Error('sem rede'))
    topo('/ponte', ALUNO)
    expect(await screen.findByRole('navigation', { name: 'Menu do sistema' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Abrir a Loja/ })).toBeNull()
  })
})
