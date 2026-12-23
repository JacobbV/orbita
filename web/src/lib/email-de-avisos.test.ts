import { montarEmailDeAvisos } from './email-de-avisos'

describe('e-mail do resumo de avisos', () => {
  it('diz só quantos avisos há e leva para a ponte', () => {
    const e = montarEmailDeAvisos(2)
    expect(e.assunto).toBe('Você tem 2 avisos novos no Órbita')
    expect(e.texto).toContain('O professor deixou 2 avisos novos para você no Órbita.')
    expect(e.texto).toContain('https://jacobbv.github.io/orbita/ponte')
    expect(e.html).toContain('href="https://jacobbv.github.io/orbita/ponte"')
    expect(e.texto).toContain('desmarque "Receber resumo por e-mail"')
  })

  it('singular quando é 1', () => {
    expect(montarEmailDeAvisos(1).assunto).toBe('Você tem 1 aviso novo no Órbita')
    expect(montarEmailDeAvisos(0).texto).toContain('1 aviso novo')
  })

  it('aceita outro endereço do site (teste local)', () => {
    expect(montarEmailDeAvisos(3, 'http://localhost:5173').texto).toContain('http://localhost:5173/ponte')
  })
})
