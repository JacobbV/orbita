import { naoLidos, problemaNoRecadoDoProfessor, tituloDoAviso, type AvisoDoSininho } from './avisos'

// Dados inventados.
const aviso = (tipo: AvisoDoSininho['tipo'], lido = false, contexto: string | null = null): AvisoDoSininho => ({
  tipo,
  id: 1,
  texto: 'Texto de exemplo',
  contexto,
  de: tipo === 'resposta' ? null : 'Prof. Fictício',
  criadoEm: '2026-12-22T12:00:00Z',
  lido,
})

describe('avisos do sininho', () => {
  it('conta só os não lidos', () => {
    expect(naoLidos([aviso('recado'), aviso('turma', true), aviso('resposta')])).toBe(2)
  })

  it('diz de quem é e para quem foi', () => {
    expect(tituloDoAviso(aviso('recado'))).toBe('Prof. Fictício · recado para você')
    expect(tituloDoAviso(aviso('turma', false, '1º INFO M'))).toBe('Prof. Fictício · aviso para a turma 1º INFO M')
    expect(tituloDoAviso(aviso('resposta'))).toBe('O professor respondeu o seu recado')
  })

  it('confere o recado do professor antes de mandar', () => {
    expect(problemaNoRecadoDoProfessor('', 'Oi')).toBe('Escolha para quem vai o recado.')
    expect(problemaNoRecadoDoProfessor('turma:1', '   ')).toBe('Escreva o recado antes de enviar.')
    expect(problemaNoRecadoDoProfessor('turma:1', 'a'.repeat(601))).toBe('O recado pode ter no máximo 600 letras.')
    expect(problemaNoRecadoDoProfessor('aluno:x', 'Passa na COPED.')).toBeNull()
  })
})
