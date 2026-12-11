import { sugestaoDeNome, venceu, vidaDoChefe } from './chefes'

describe('regras do chefe para o aluno', () => {
  it('a vida cai um pedaço por teste certo e começa cheia', () => {
    expect(vidaDoChefe(null, 4)).toBe(1)
    expect(vidaDoChefe(1, 4)).toBe(0.75)
    expect(vidaDoChefe(4, 4)).toBe(0)
    expect(vidaDoChefe(0, 0)).toBe(1)
  })

  it('só conta como vencido a derrota a confirmar ou confirmada', () => {
    expect(venceu('a_confirmar')).toBe(true)
    expect(venceu('confirmada')).toBe(true)
    expect(venceu('retirada')).toBe(false)
    expect(venceu('nenhuma')).toBe(false)
  })

  it('sugere o nome do protótipo pela unidade', () => {
    expect(sugestaoDeNome('ALG', 1)).toBe('Bugzilla')
  })
})
