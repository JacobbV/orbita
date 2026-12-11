import { expect, test } from '@playwright/test'
import { criarConta, emailDeTeste, entrar, oferta, registrarErros, rest } from './apoio.ts'

// Salvar e jogar depois. Dados inventados.

const aluno = emailDeTeste('partida-a')
const NOME = 'Antares Partida Fictícia'

test.describe.serial('Partidas salvas dos jogos', () => {
  test.beforeAll(async () => {
    const o = await oferta('1º INFO M', 'ALG')
    const id = await criarConta(aluno, NOME, { ofertaId: o, quemEVoce: `${NOME}, 1º INFO M, manhã` })
    await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
  })

  test('sai da forca no meio e continua em outro aparelho (só com o banco)', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('jogos')
    const forca = page.getByRole('region', { name: 'Forca do código' })
    await forca.getByRole('button', { name: /Fácil/ }).click()
    await page.getByRole('button', { name: 'Q', exact: true }).click()
    await page.getByRole('button', { name: 'W', exact: true }).click()
    await page.getByRole('button', { name: 'Menu' }).click()
    const salvou = page.waitForResponse((r) => r.url().includes('/rpc/salvar_partida') && r.ok())
    await page.getByRole('button', { name: 'Salvar e sair' }).click()
    await salvou

    // Outro aparelho: sem a cópia do navegador, vem só do banco.
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) if (k.startsWith('orbita:partidas:')) localStorage.removeItem(k)
    })
    await page.reload()
    const salvas = page.getByRole('region', { name: 'Continuar de onde parou' })
    await expect(salvas).toContainText('Forca do código')
    await salvas.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByRole('button', { name: 'Q', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'W', exact: true })).toBeDisabled()

    // Recomeçar apaga a partida salva no banco
    await page.getByRole('button', { name: 'Menu' }).click()
    const apagou = page.waitForResponse((r) => r.url().includes('/partidas_salvas') && r.request().method() === 'DELETE')
    await page.getByRole('button', { name: 'Recomeçar' }).click()
    await apagou
    await expect(page.getByRole('button', { name: 'Q', exact: true })).toBeEnabled()
    expect(erros).toEqual([])
  })
})
