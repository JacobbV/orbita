import { describe, expect, it } from 'vitest'
import { MAX_MENSAGENS, juntarMensagem, lerMensagem, linhasDoBalao, type MensagemDoChat } from './chat-escola'

const bruto = { id: 7, autor: 'a1', apelido: 'Cometa Veloz', texto: 'Bora jogar?', criada_em: '2026-12-11T10:00:00Z' }

describe('chat da escola', () => {
  it('lê a mensagem do canal e marca a minha', () => {
    expect(lerMensagem(bruto, 'a1')).toMatchObject({ id: 7, apelido: 'Cometa Veloz', texto: 'Bora jogar?', minha: true, nome: null })
    expect(lerMensagem(bruto, 'b2')?.minha).toBe(false)
  })

  it('recusa o que não parece mensagem', () => {
    expect(lerMensagem(null, 'a1')).toBeNull()
    expect(lerMensagem({ ...bruto, id: '7' }, 'a1')).toBeNull()
    expect(lerMensagem({ ...bruto, texto: '' }, 'a1')).toBeNull()
    expect(lerMensagem({ ...bruto, texto: 'x'.repeat(201) }, 'a1')).toBeNull()
  })

  it('junta sem repetir, em ordem, e guarda só as últimas', () => {
    const m = lerMensagem(bruto, 'a1') as MensagemDoChat
    let lista = juntarMensagem([], m)
    lista = juntarMensagem(lista, m)
    expect(lista).toHaveLength(1)
    for (let i = 100; i < 100 + MAX_MENSAGENS + 5; i++) lista = juntarMensagem(lista, { ...m, id: i })
    expect(lista).toHaveLength(MAX_MENSAGENS)
    expect(lista[0]?.id).toBe(105)
  })

  it('quebra o balão em até 3 linhas curtas', () => {
    expect(linhasDoBalao('oi')).toEqual(['oi'])
    const linhas = linhasDoBalao('alguém quer jogar futebol espacial comigo no pátio agora mesmo antes da aula começar')
    expect(linhas.length).toBe(3)
    expect(linhas.every((l) => l.length <= 22)).toBe(true)
    expect(linhas[2]?.endsWith('…')).toBe(true)
  })
})
