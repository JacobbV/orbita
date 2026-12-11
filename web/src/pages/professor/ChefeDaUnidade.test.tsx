import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChefeDaUnidade } from './ChefeDaUnidade'
import { sugestaoDeNome, validarNomeDoChefe, type ChefeDoPainel } from '../../lib/chefes'
import type { OfertaDoPainel } from '../../lib/professor'

// Dados inventados.
const falso = vi.hoisted(() => ({
  salvos: [] as { unidadeId: number; nome: string; exercicioId: number | null }[],
  ligados: [] as { ofertaId: number; chefeId: number; liberar: boolean }[],
  removidos: [] as number[],
}))

vi.mock('../../lib/supabase', () => ({
  supabaseConfigurado: () => true,
  urlDoSite: (c: string) => `http://localhost/orbita/${c}`,
  supabase: () => ({}),
}))

vi.mock('../../lib/chefes', async (original) => ({
  ...(await original<typeof import('../../lib/chefes')>()),
  listarExerciciosDaUnidade: async () => [
    { id: 11, titulo: 'Calculadora de notas', aulaNumero: 5 },
    { id: 12, titulo: 'Sistema de pedidos', aulaNumero: 6 },
  ],
  salvarChefe: async (unidadeId: number, nome: string, exercicioId: number | null) => {
    falso.salvos.push({ unidadeId, nome, exercicioId })
  },
  liberarChefe: async (ofertaId: number, chefeId: number, liberar: boolean) => {
    falso.ligados.push({ ofertaId, chefeId, liberar })
  },
  removerChefe: async (unidadeId: number) => {
    falso.removidos.push(unidadeId)
  },
}))

const OFERTA = {
  id: 7,
  turma: { id: 1, nome: '1º INFO M', turno: 'manha', anoLetivo: 2026 },
  disciplina: { id: 1, sigla: 'ALG', nome: 'Algoritmos e Lógica de Programação' },
} as unknown as OfertaDoPainel

const CHEFE: ChefeDoPainel = {
  unidadeId: 2,
  id: 30,
  nome: 'Hidra do If',
  exercicioId: 12,
  exercicioTitulo: 'Sistema de pedidos',
  aulaNumero: 6,
  aulaLiberada: true,
  liberado: false,
  derrotados: 0,
}

async function executar(acao: () => Promise<void>) {
  await acao()
  return true
}

function mostrar(chefe: ChefeDoPainel | undefined) {
  render(
    <ChefeDaUnidade unidadeId={2} numero={2} romano="II" chefe={chefe} oferta={OFERTA} ocupado={false} executar={executar} />,
  )
}

beforeEach(() => {
  falso.salvos = []
  falso.ligados = []
  falso.removidos = []
})

describe('regras do chefe', () => {
  it('sugere os nomes do protótipo em Algoritmos', () => {
    expect(sugestaoDeNome('ALG', 4)).toBe('Colosso de Matrizes')
    expect(sugestaoDeNome('FUND', 1)).toBe('')
  })

  it('confere o tamanho do nome', () => {
    expect(validarNomeDoChefe(' H ')).toMatch(/2 a 40/)
    expect(validarNomeDoChefe('Bugzilla')).toBeNull()
  })
})

describe('Chefe da unidade no painel', () => {
  it('cria o chefe com o nome sugerido e o exercício escolhido', async () => {
    const usuario = userEvent.setup()
    mostrar(undefined)
    await usuario.click(screen.getByRole('button', { name: 'Criar o chefe da unidade II' }))
    expect(screen.getByLabelText('Nome do chefe')).toHaveValue('Hidra do If')
    await screen.findByRole('option', { name: 'Aula II.6: Sistema de pedidos' })
    await usuario.selectOptions(screen.getByLabelText('Exercício do desafio'), '12')
    await usuario.click(screen.getByRole('button', { name: 'Salvar chefe' }))
    expect(falso.salvos).toEqual([{ unidadeId: 2, nome: 'Hidra do If', exercicioId: 12 }])
  })

  it('não salva nome curto demais', async () => {
    const usuario = userEvent.setup()
    mostrar(undefined)
    await usuario.click(screen.getByRole('button', { name: 'Criar o chefe da unidade II' }))
    await usuario.clear(screen.getByLabelText('Nome do chefe'))
    await usuario.type(screen.getByLabelText('Nome do chefe'), 'H')
    await usuario.click(screen.getByRole('button', { name: 'Salvar chefe' }))
    expect(screen.getByText('O nome do chefe precisa ter de 2 a 40 letras.')).toBeInTheDocument()
    expect(falso.salvos).toEqual([])
  })

  it('liga o chefe na turma escolhida', async () => {
    const usuario = userEvent.setup()
    mostrar(CHEFE)
    expect(screen.getByText(/Desligado para 1º INFO M/)).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Ligar o chefe da unidade II' }))
    expect(falso.ligados).toEqual([{ ofertaId: 7, chefeId: 30, liberar: true }])
  })

  it('não deixa ligar com a aula do desafio bloqueada e explica o porquê', () => {
    mostrar({ ...CHEFE, aulaLiberada: false })
    expect(screen.getByRole('button', { name: 'Ligar o chefe da unidade II' })).toBeDisabled()
    expect(screen.getByText('Para ligar o chefe, libere antes a aula II.6 nesta turma.')).toBeInTheDocument()
  })

  it('mostra quantos venceram e trava a troca do desafio com o chefe ligado', async () => {
    const usuario = userEvent.setup()
    mostrar({ ...CHEFE, liberado: true, derrotados: 3 })
    expect(screen.getByText('3 alunos venceram')).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Editar o chefe da unidade II' }))
    expect(screen.getByLabelText('Exercício do desafio')).toBeDisabled()
    expect(screen.getByText('Para trocar o desafio, desligue o chefe em todas as turmas.')).toBeInTheDocument()
  })

  it('pede confirmação antes de remover', async () => {
    const usuario = userEvent.setup()
    mostrar(CHEFE)
    await usuario.click(screen.getByRole('button', { name: 'Remover o chefe da unidade II' }))
    expect(falso.removidos).toEqual([])
    await usuario.click(screen.getByRole('button', { name: 'Sim, remover' }))
    expect(falso.removidos).toEqual([2])
  })
})
