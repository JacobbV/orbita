import { describe, expect, it } from 'vitest'
import { apelidoDeAluno, pareceProfessor } from './professor-ao-vivo'

describe('selo de professor', () => {
  it('reconhece nomes que imitam o professor, com acento, espaço ou maiúscula', () => {
    for (const nome of ['Prof. Jacó', 'Professor', 'PROFESSORA', 'p r o f', 'Pröf X', 'Docente']) expect(pareceProfessor(nome)).toBe(true)
    for (const nome of ['Cometa Veloz', 'Lua Calma', 'Toupeira Persistente']) expect(pareceProfessor(nome)).toBe(false)
  })

  it('nos canais abertos, quem imita o professor vira Astronauta', () => {
    expect(apelidoDeAluno('Prof. Jacó')).toBe('Astronauta')
    expect(apelidoDeAluno('Cometa Veloz')).toBe('Cometa Veloz')
  })
})
