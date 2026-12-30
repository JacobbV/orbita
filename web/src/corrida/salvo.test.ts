import { beforeEach, describe, expect, it } from 'vitest'
import { lerCarreira } from './carreira'
import { guardarPerfil, lerPerfil, limpar } from './perfil'
import { decidir, desempacotar, empacotar, esvaziar } from './salvo'

const eu = 'a'
describe('jogo salvo na nuvem', () => {
  beforeEach(() => {
    localStorage.clear()
    esvaziar()
  })
  it('leva o progresso e deixa os ajustes do aparelho', () => {
    guardarPerfil(limpar({ nome: 'Cometa', pontos: 900 }))
    localStorage.setItem('corrida-realista:mudo', '1')
    localStorage.setItem('outra-coisa', 'x')
    const texto = empacotar()
    expect(texto).toContain('Cometa')
    expect(texto).not.toMatch(/mudo|outra-coisa/)
    esvaziar()
    expect(lerPerfil().pontos).toBe(0)
    expect(desempacotar(texto)).toBe(true)
    expect(lerPerfil()).toMatchObject({ nome: 'Cometa', pontos: 900 })
    expect(localStorage.getItem('outra-coisa')).toBe('x')
  })
  it('não deixa a nuvem escrever fora do jogo', () => {
    desempacotar(JSON.stringify({ mudo: '1', perfil: '{"pontos":5}', carreira: 7 }))
    expect(localStorage.getItem('corrida-realista:mudo')).toBeNull()
    expect(lerPerfil().pontos).toBe(5)
    expect(lerCarreira().atual).toBe('hatch')
  })
  it('decide entre o aparelho e a nuvem sem perder o que tem mais pontos', () => {
    const aqui = (uid: string | null, versao: number, sujo: boolean, pontos: number) => ({ uid, versao, sujo, pontos })
    expect(decidir(eu, aqui(null, 0, true, 500), null)).toBe('subir')
    expect(decidir(eu, aqui(null, 0, true, 500), { versao: 3, pontos: 900 })).toBe('baixar')
    expect(decidir(eu, aqui(null, 0, true, 950), { versao: 3, pontos: 900 })).toBe('subir')
    expect(decidir(eu, aqui(eu, 3, true, 950), { versao: 3, pontos: 900 })).toBe('subir')
    expect(decidir(eu, aqui(eu, 3, false, 900), { versao: 3, pontos: 900 })).toBe('nada')
    expect(decidir(eu, aqui(eu, 2, false, 990), { versao: 3, pontos: 900 })).toBe('baixar')
    expect(decidir(eu, aqui('b', 2, true, 9000), { versao: 3, pontos: 900 })).toBe('baixar')
    expect(decidir(eu, aqui('b', 2, true, 9000), null)).toBe('zerar')
  })
})
