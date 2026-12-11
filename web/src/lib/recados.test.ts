import { describe, expect, it } from 'vitest'
import { problemaNoRecado, respostasNovas, rotuloDoAssunto, type Recado } from './recados'

describe('recados ao professor', () => {
  it('confere assunto, texto vazio e tamanho antes de mandar', () => {
    expect(problemaNoRecado('', 'oi')).toBe('Escolha o assunto do recado.')
    expect(problemaNoRecado('aula', '   ')).toBe('Escreva o recado antes de enviar.')
    expect(problemaNoRecado('aula', 'a'.repeat(301))).toBe('O recado pode ter no máximo 300 letras.')
    expect(problemaNoRecado('exercicio', 'Não entendi o laço.')).toBeNull()
  })

  it('conta só as respostas ainda não lidas', () => {
    const base: Recado = { id: 1, assunto: 'aula', texto: 'x', criadoEm: '', resposta: null, respondidoEm: null, respostaLida: false }
    expect(respostasNovas([base, { ...base, id: 2, resposta: 'ok' }, { ...base, id: 3, resposta: 'ok', respostaLida: true }])).toBe(1)
  })

  it('mostra o nome do assunto', () => {
    expect(rotuloDoAssunto('prova')).toBe('Prova')
    expect(rotuloDoAssunto('qualquer')).toBe('Outro assunto')
  })
})
