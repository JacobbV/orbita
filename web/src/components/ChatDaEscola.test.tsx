import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChatDaEscola } from './ChatDaEscola'
import type { MensagemDoChat } from '../lib/chat-escola'

// Dados inventados; o banco é trocado por versões falsas.
const falso = vi.hoisted(() => ({ enviadas: [] as string[], denunciadas: [] as number[], apagadas: [] as number[] }))

vi.mock('../lib/chat-escola', async (original) => ({
  ...(await original<typeof import('../lib/chat-escola')>()),
  enviarMensagem: async (t: string) => {
    falso.enviadas.push(t)
    return 1
  },
  denunciarMensagem: async (id: number) => {
    falso.denunciadas.push(id)
  },
  apagarMensagem: async (id: number) => {
    falso.apagadas.push(id)
  },
  silenciarNoChat: async () => {},
  ligarChat: async () => {},
}))

const mensagens: MensagemDoChat[] = [
  { id: 1, autorId: 'a1', apelido: 'Cometa Veloz', texto: 'Bora jogar?', criadaEm: '2026-12-11T10:00:00Z', minha: false, nome: null, denuncias: null },
  { id: 2, autorId: 'eu', apelido: 'Lua Calma', texto: 'Bora!', criadaEm: '2026-12-11T10:01:00Z', minha: true, nome: null, denuncias: null },
]

function abrir(extra: Partial<Parameters<typeof ChatDaEscola>[0]> = {}) {
  render(
    <ChatDaEscola
      mensagens={mensagens}
      ligado
      silenciadoAte={null}
      silenciados={new Set()}
      professor={false}
      ninja={false}
      aoSilenciarParaMim={() => {}}
      aoMudarLigado={() => {}}
      aoApagar={() => {}}
      aoFechar={() => {}}
      {...extra}
    />,
  )
}

describe('ChatDaEscola', () => {
  it('aluno manda mensagem e denuncia a de outro', async () => {
    abrir()
    await userEvent.type(screen.getByLabelText('Mensagem'), 'Oi, escola!')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(falso.enviadas).toContain('Oi, escola!')
    // só a mensagem do colega tem botões
    expect(screen.getAllByRole('button', { name: 'Denunciar' })).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Denunciar' }))
    expect(falso.denunciadas).toEqual([1])
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
  })

  it('esconde quem eu silenciei', () => {
    abrir({ silenciados: new Set(['a1']) })
    expect(screen.queryByText('Bora jogar?')).toBeNull()
    expect(screen.getByText(/Você silenciou 1 pessoa/)).toBeInTheDocument()
  })

  it('professor vê o nome e apaga', async () => {
    abrir({ professor: true, mensagens: [{ ...mensagens[0]!, nome: 'Aluno Inventado', denuncias: 2 }] })
    expect(screen.getByText(/Aluno Inventado/)).toBeInTheDocument()
    expect(screen.getByText(/2 denúncias/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(falso.apagadas).toEqual([1])
    expect(screen.getByRole('button', { name: 'Desligar chat' })).toBeInTheDocument()
  })

  it('com o chat desligado, não dá para escrever', () => {
    abrir({ ligado: false })
    expect(screen.getByLabelText('Mensagem')).toBeDisabled()
  })

  it('mensagem do professor tem selo e não tem denunciar', () => {
    abrir({ professores: new Set(['p1']), mensagens: [{ ...mensagens[0]!, autorId: 'p1', apelido: 'Prof. Fictício', texto: 'Bom dia, turma!' }] })
    expect(screen.getByText('Professor')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Denunciar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Silenciar' })).toBeNull()
  })

  it('Modo Ninja só lê', () => {
    abrir({ ninja: true })
    expect(screen.queryByLabelText('Mensagem')).toBeNull()
    expect(screen.getByText(/No Modo Ninja o chat é só para ler\./)).toBeInTheDocument()
  })
})
