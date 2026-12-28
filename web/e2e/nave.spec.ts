import { expect, test } from '@playwright/test'
import { criarConta, emailDeTeste, entrar, oferta, registrarErros, rest } from './apoio.ts'

// Esquadrão Órbita na tela de Jogos. Dados inventados.

const email = emailDeTeste('nave')

test.beforeAll(async () => {
  const o = await oferta('1º INFO M', 'ALG')
  const id = await criarConta(email, 'Sirius Nave Fictício', { ofertaId: o, quemEVoce: 'Sirius Nave Fictício, 1º INFO M, manhã' })
  await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
})

test('o jogo de naves abre, responde aos controles e pausa pelo menu', async ({ page }) => {
  const erros = registrarErros(page)
  await entrar(page, email)
  await page.goto('jogos')
  await page.getByRole('region', { name: 'Esquadrão Órbita' }).getByRole('button', { name: /Médio/ }).click()
  const tela = page.getByRole('img', { name: /Tela do Esquadrão Órbita/ })
  await expect(tela).toBeVisible()
  const controles = page.getByRole('group', { name: 'Controles' })
  // Os botões ficam abaixo da tela do jogo, sem cobrir.
  const caixaDaTela = (await tela.boundingBox())!
  const caixaDosControles = (await controles.boundingBox())!
  expect(caixaDosControles.y).toBeGreaterThanOrEqual(caixaDaTela.y + caixaDaTela.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(400)
  await page.keyboard.up('ArrowLeft')
  await controles.getByRole('button', { name: 'Pausa' }).click()
  await expect(page.getByText('PAUSA', { exact: true })).toBeVisible()
  await controles.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByText('A partida está pausada.')).toBeVisible()
  await page.getByRole('button', { name: 'Voltar ao modo jogo' }).click()
  await expect(tela).toBeHidden()
  expect(erros).toEqual([])
})
