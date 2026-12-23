import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import type { AvisoDoSininho } from '../lib/avisos'
import { Sininho } from './Sininho'

// Dados inventados; o banco é falso.
let avisos: AvisoDoSininho[] = []
let marcados = 0
let porEmail = true
vi.mock('../lib/avisos', async (original) => ({
  ...(await original<typeof import('../lib/avisos')>()),
  meusAvisos: async () => avisos.map((a) => ({ ...a })),
  lerAvisosPorEmail: async () => porEmail,
  mudarAvisosPorEmail: async (ligado: boolean) => {
    porEmail = ligado
  },
  marcarAvisosLidos: async () => {
    marcados += 1
    avisos = avisos.map((a) => ({ ...a, lido: true }))
  },
}))

function abrir() {
  return render(
    <MemoryRouter>
      <Sininho />
    </MemoryRouter>,
  )
}

describe('Sininho', () => {
  beforeEach(() => {
    marcados = 0
    porEmail = true
    avisos = [
      { tipo: 'turma', id: 2, texto: 'Prova na sexta.', contexto: '1º INFO M', de: 'Prof. Fictício', criadoEm: '2026-12-22T12:00:00Z', lido: false },
      { tipo: 'resposta', id: 7, texto: 'Pode sim.', contexto: 'Posso entregar amanhã?', de: null, criadoEm: '2026-12-21T12:00:00Z', lido: true },
    ]
  })

  it('mostra quantos avisos novos e marca como lido ao abrir', async () => {
    abrir()
    const botao = await screen.findByRole('button', { name: 'Avisos: 1 novo' })
    await userEvent.click(botao)
    const caixa = screen.getByRole('region', { name: 'Avisos' })
    expect(caixa).toHaveTextContent('Prof. Fictício · aviso para a turma 1º INFO M')
    expect(caixa).toHaveTextContent('Prova na sexta.')
    expect(caixa).toHaveTextContent('Você escreveu: Posso entregar amanhã?')
    expect(screen.getByText('novo')).toBeInTheDocument()
    await waitFor(() => expect(marcados).toBe(1))
    expect(screen.getByRole('button', { name: 'Avisos' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('o aluno desliga o resumo por e-mail', async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /^Avisos/ }))
    const caixa = await screen.findByRole('checkbox', { name: /Receber resumo por e-mail/ })
    expect(caixa).toBeChecked()
    await userEvent.click(caixa)
    expect(caixa).not.toBeChecked()
    expect(porEmail).toBe(false)
  })

  it('sem avisos, explica o que vai aparecer e não marca nada', async () => {
    avisos = []
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: 'Avisos' }))
    expect(screen.getByText(/Nenhum aviso ainda/)).toBeInTheDocument()
    expect(marcados).toBe(0)
  })
})
