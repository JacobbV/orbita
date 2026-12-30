import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { prepararNavegadorFalso } from '../../test/renderizar'
import { ClassificacaoDaCorrida, Corrida, PodioDaCorrida } from './Corrida'
import type { ResultadoDaCorrida } from '../../lib/corrida'

beforeAll(prepararNavegadorFalso)
beforeEach(() => localStorage.clear())

const CHEGADA: ResultadoDaCorrida = {
  lugar: 2,
  pontos: 900,
  tempo: 114.2,
  melhorVolta: 36.8,
  batidas: 2,
  moedas: 4,
  classificacao: [
    { lugar: 1, nome: 'Nova', cor: 'plasma', tempo: 113, ehVoce: false },
    { lugar: 2, nome: 'Você', cor: 'ciano', tempo: 114.2, ehVoce: true },
  ],
}

describe('Corrida Orbital (tela)', () => {
  it('na garagem troca de carro, lembra a escolha e pede para mudar de pista', async () => {
    const aoMudarNivel = vi.fn()
    const { unmount } = render(<Corrida nivel="facil" aoTerminar={() => {}} aoMudarNivel={aoMudarNivel} melhorDe={(n) => (n === 'facil' ? 1240 : undefined)} />)
    expect(screen.getByText('Cometa')).toBeInTheDocument()
    expect(screen.getByText('Melhor: 1240 pontos')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Carro anterior' }))
    expect(screen.getByText('Bigfoot')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Vale dos Cristais/ }))
    expect(aoMudarNivel).toHaveBeenCalledWith('medio')
    unmount()
    render(<Corrida nivel="facil" aoTerminar={() => {}} />)
    expect(screen.getByText('Bigfoot')).toBeInTheDocument()
  })

  it('Correr abre a pista com os controles, e P pede a pausa', async () => {
    const aoPausar = vi.fn()
    const aoGaragem = vi.fn()
    render(<Corrida nivel="dificil" aoTerminar={() => {}} aoPausar={aoPausar} aoGaragem={aoGaragem} />)
    expect(aoGaragem).toHaveBeenLastCalledWith(true)
    await userEvent.click(screen.getByRole('button', { name: 'Correr' }))
    expect(aoGaragem).toHaveBeenLastCalledWith(false)
    expect(screen.getByRole('img', { name: /Cinturão de Asteroides/ })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Volta 1 de 3, 6º lugar')
    for (const nome of ['Virar para a esquerda', 'Virar para a direita', 'Freio', 'Turbo']) expect(screen.getByRole('button', { name: nome })).toBeInTheDocument()
    await userEvent.keyboard('p')
    expect(aoPausar).toHaveBeenCalledTimes(1)
  })

  it('o som pode ser desligado, e a escolha fica guardada', async () => {
    render(<Corrida nivel="facil" direto aoTerminar={() => {}} />)
    const botao = screen.getByRole('button', { name: 'Som' })
    expect(botao).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(botao)
    expect(botao).toHaveAttribute('aria-pressed', 'false')
    expect(localStorage.getItem('orbita:corrida:mudo')).toBe('1')
  })

  it('jogar de novo vai direto para a pista', () => {
    render(<Corrida nivel="facil" direto aoTerminar={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Correr' })).not.toBeInTheDocument()
  })

  it('a chegada mostra o lugar, a classificação e os detalhes', () => {
    render(
      <>
        <PodioDaCorrida nivel="facil" chegada={CHEGADA} escolhas={null} />
        <ClassificacaoDaCorrida chegada={CHEGADA} />
      </>,
    )
    expect(screen.getByRole('heading', { name: 'Chegou em 2º!' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('01:54.2')).toBeInTheDocument()
    expect(screen.getByText('00:36.8')).toBeInTheDocument()
  })
})
