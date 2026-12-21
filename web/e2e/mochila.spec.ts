import { expect, test } from '@playwright/test'
import { criarConta, emailDeTeste, entrar, oferta, registrarErros, rest } from './apoio.ts'

// Mochila do Hangar: ver o que se tem, colocar no boneco, salvar e conferir
// nas larguras de celular até monitor grande. Dados inventados.

const aluno = emailDeTeste('mochila')
const PASTA_DE_PRINTS = process.env.MOCHILA_PRINTS

test.describe.serial('Mochila do Hangar', () => {
  test.beforeAll(async () => {
    const algM = await oferta('1º INFO M', 'ALG')
    const id = await criarConta(aluno, 'Vega Exemplo Fictícia', { ofertaId: algM, quemEVoce: 'Vega Exemplo Fictícia, 1º INFO M, manhã' })
    await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
  })

  test('aluno coloca uma peça da mochila no boneco e ela fica salva', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('hangar')
    await page.getByRole('tab', { name: 'Mochila' }).click()
    await expect(page.getByRole('list', { name: 'Itens da mochila' })).toBeVisible()
    // Com 0 XP: só peças iniciais; a jaqueta (250 XP) não aparece.
    await expect(page.getByRole('button', { name: /Jaqueta de aviador/ })).toHaveCount(0)
    await page.getByRole('button', { name: /Moletom roxo/ }).click()
    await expect(page.getByText('Peça inicial.')).toBeVisible()
    await page.getByRole('button', { name: 'Colocar no boneco' }).click()
    await page.getByRole('button', { name: 'Salvar boneco' }).click()
    await expect(page.getByText('Boneco salvo!')).toBeVisible()
    await page.reload()
    await page.getByRole('tab', { name: 'Mochila' }).click()
    await expect(page.getByRole('button', { name: 'Roupa: Moletom roxo' })).toBeVisible()
    // Montar o boneco dá a medalha Estilista Espacial: ela fica numa seção própria.
    await expect(page.getByRole('heading', { name: /^Medalhas/ })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Medalhas' }).getByRole('img', { name: /Estilista Espacial/ })).toBeVisible()
    expect(erros).toEqual([])
  })

  test('arrastar a peça até o espaço certo do boneco a coloca (computador)', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('hangar?aba=mochila')
    const grade = page.getByRole('list', { name: 'Itens da mochila' })
    await grade.getByRole('button', { name: /Uniforme da nave/ }).dragTo(page.getByRole('button', { name: /^Cabeça:/ }))
    await expect(page.getByRole('button', { name: /^Roupa: Moletom roxo/ })).toBeVisible()
    await grade.getByRole('button', { name: /Uniforme da nave/ }).dragTo(page.getByRole('button', { name: /^Roupa:/ }))
    await expect(page.getByRole('button', { name: 'Roupa: Uniforme da nave' })).toBeVisible()
    await expect(page.getByText('Há mudanças não salvas.')).toBeVisible()
    expect(erros).toEqual([])
  })

  test('cabe em todas as larguras, sem rolagem horizontal e com alvos de 44px', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    for (const [w, h] of [[320, 700], [360, 800], [393, 852], [768, 1024], [1280, 800], [1920, 1080], [2560, 1440]] as const) {
      await page.setViewportSize({ width: w, height: h })
      await page.goto('hangar?aba=mochila')
      await expect(page.getByRole('list', { name: 'Itens da mochila' })).toBeVisible()
      await page.getByRole('list', { name: 'Itens da mochila' }).getByRole('button', { name: /Moletom roxo/ }).click()
      const rolagem = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(rolagem, `rolagem horizontal em ${w}px`).toBeLessThanOrEqual(0)
      const pequenos = await page.evaluate(() =>
        [...document.querySelectorAll('.mochila button, .mochila-vaga')]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width < 43.5 || r.height < 43.5).length,
      )
      expect(pequenos, `alvos pequenos em ${w}px`).toBe(0)
      if (PASTA_DE_PRINTS) await page.screenshot({ path: `${PASTA_DE_PRINTS}/mochila-${w}.png`, fullPage: true })
    }
    expect(erros).toEqual([])
  })
})
