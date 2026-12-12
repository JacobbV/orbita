import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { PADRAO_ALUNO } from '../arte/avatar'
import type { DisciplinaDaPonte } from '../lib/ponte'
import type { Colega } from '../lib/sala-da-turma'
import { SalaDaTurma } from './SalaDaTurma'

// Dados inventados; o banco é falso.
let banco: (id: number) => Promise<Colega[]> = async () => []
const chamadas: number[] = []
vi.mock('../lib/sala-da-turma', () => ({
  carregarColegas: (id: number) => {
    chamadas.push(id)
    return banco(id)
  },
}))
vi.mock('./ProfessorDaNave', () => ({ ProfessorDaNave: () => <aside>Comandante da nave</aside> }))

const oferta = (id: number, sigla: string, nome: string) => ({
  oferta: { id, turma: { id: 1, nome: '1º INFO M', turno: 'manha', anoLetivo: 2026 }, disciplina: { id, sigla, nome } },
}) as unknown as DisciplinaDaPonte

const colega = (apelido: string, patente: string, ehVoce = false): Colega => ({ apelido, escolhas: PADRAO_ALUNO, patente, ehVoce })

function abrirSala(disciplinas: DisciplinaDaPonte[]) {
  return render(
    <MemoryRouter>
      <SalaDaTurma disciplinas={disciplinas} />
    </MemoryRouter>,
  )
}

describe('Sala da turma', () => {
  beforeEach(() => {
    chamadas.length = 0
    banco = async () => []
  })

  it('mostra só apelido e patente dos colegas, e marca quem é você', async () => {
    banco = async () => [colega('Cometa Veloz', 'Cadete', true), colega('Pulsar Atento', 'Piloto')]
    abrirSala([oferta(1, 'ALG', 'Algoritmos')])
    expect(await screen.findByText('Pulsar Atento')).toBeInTheDocument()
    expect(screen.getByText('Cometa Veloz (você)')).toBeInTheDocument()
    expect(screen.getByText('Piloto')).toBeInTheDocument()
    expect(chamadas).toEqual([1])
  })

  it('troca de disciplina pelas abas', async () => {
    banco = async (id) => (id === 1 ? [colega('Lua Serena', 'Cadete')] : [colega('Quasar Gentil', 'Navegador')])
    abrirSala([oferta(1, 'ALG', 'Algoritmos'), oferta(2, 'FUND', 'Fundamentos')])
    expect(await screen.findByText('Lua Serena')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /FUND/ }))
    expect(await screen.findByText('Quasar Gentil')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Lua Serena')).not.toBeInTheDocument())
  })

  it('avisa quando a turma está vazia', async () => {
    banco = async () => []
    abrirSala([oferta(1, 'ALG', 'Algoritmos')])
    expect(await screen.findByText(/Ainda não há colegas/)).toBeInTheDocument()
  })

  it('mostra o aviso quando o banco recusa', async () => {
    banco = async () => {
      throw new Error('falhou')
    }
    abrirSala([oferta(1, 'ALG', 'Algoritmos')])
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('explica quando o aluno ainda não está em nenhuma turma', () => {
    abrirSala([])
    expect(screen.getByText(/ainda não está em nenhuma turma/)).toBeInTheDocument()
  })
})
