import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CartaoDoConvite, PainelNaEscola } from './ConvitesDoProfessor'

// Dados inventados.
const ID = '3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f'

describe('Convites do professor', () => {
  it('o aluno vê o convite para jogar e pode dizer "agora não"', async () => {
    const respostas: boolean[] = []
    render(
      <CartaoDoConvite
        convite={{ id: ID, para: 'a1', de: 'p1', nome: 'Prof. Fictício', tipo: 'jogar', jogo: 'xadrez', partida: ID, visto: 0 }}
        aoAceitar={() => respostas.push(true)}
        aoRecusar={() => respostas.push(false)}
      />,
    )
    expect(screen.getByRole('alertdialog', { name: 'Convite do professor' })).toHaveTextContent('Prof. Fictício te chamou para jogar xadrez.')
    await userEvent.click(screen.getByRole('button', { name: 'Agora não' }))
    await userEvent.click(screen.getByRole('button', { name: 'Aceitar e jogar' }))
    expect(respostas).toEqual([false, true])
  })

  it('o professor vê quem está na escola, com nome e turma, e chama', async () => {
    const chamadas: string[] = []
    render(
      <PainelNaEscola
        alunos={[
          { id: 'a1', apelido: 'Cometa Veloz', nome: 'Vega Inventada', turmas: '1º INFO M', andar: 'terreo' },
          { id: 'a2', apelido: 'Lua Calma', andar: 'superior' },
        ]}
        ocupado={false}
        esperando={new Set(['a2'])}
        respostas={[{ convite: ID, de: 'a3', apelido: 'Astro Alegre', aceitou: false }]}
        aviso={null}
        aoOcupado={(o) => chamadas.push(`ocupado:${o}`)}
        aoChamarParaJogar={(id, jogo) => chamadas.push(`${jogo}:${id}`)}
        aoChamarAqui={(id) => chamadas.push(`aqui:${id}`)}
        aoFechar={() => {}}
      />,
    )
    expect(screen.getByText(/Vega Inventada/)).toBeInTheDocument()
    expect(screen.getByText(/1º INFO M · térreo/)).toBeInTheDocument()
    expect(screen.getByText('Convite enviado…')).toBeInTheDocument()
    expect(screen.getByText('Astro Alegre respondeu "agora não".')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Jogar xadrez' }))
    await userEvent.click(screen.getByRole('button', { name: 'Venha até aqui' }))
    await userEvent.click(screen.getByRole('button', { name: 'Marcar ocupado' }))
    expect(chamadas).toEqual(['xadrez:a1', 'aqui:a1', 'ocupado:true'])
  })
})
