import { expect, test, type Page } from '@playwright/test'
import { RODADA, criarConta, criarProfessor, emailDeTeste, entrar, oferta, registrarErros, rest } from './apoio.ts'

// Loja ampliada: pets, exóticos (cabeça e costas) e fundos do retrato. Dados inventados.

const aluno = emailDeTeste('loja-pets')
const professor = emailDeTeste('professor-loja-pets')
const NOME = `Andrômeda Pets ${RODADA}`
const LARGURAS = [360, 393, 768, 1280, 1920, 2560]

async function prints(page: Page, nome: string) {
  const pasta = process.env.PRINTS_DIR
  if (!pasta) return
  for (const largura of LARGURAS) {
    await page.setViewportSize({ width: largura, height: 900 })
    await page.waitForTimeout(150)
    await page.screenshot({ path: `${pasta}/${nome}-${largura}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 1280, height: 900 })
}

test.describe.serial('Loja: pets, exóticos e fundos', () => {
  test.beforeAll(async () => {
    const algM = await oferta('1º INFO M', 'ALG')
    const id = await criarConta(aluno, NOME, { ofertaId: algM, quemEVoce: `${NOME}, 1º INFO M, manhã` })
    await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
    await criarProfessor(professor, 'Professor Fictício Pets')
    const [prof] = await rest<{ id: string }[]>(`perfis?email=eq.${encodeURIComponent(professor)}&select=id`)
    // 5 de boas-vindas + 300 dadas pela API = 305 moedas.
    await rest('moedas_eventos', {
      method: 'POST',
      body: JSON.stringify({ aluno_id: id, quantidade: 300, motivo: 'professor', descricao: 'Teste da loja', dado_por: prof!.id }),
    })
  })

  test('a loja mostra pets, costas e fundos com preço', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('hangar?aba=loja')
    await expect(page.locator('.hangar-saldo')).toContainText('305 moedas')
    await expect(page.getByRole('heading', { name: 'Pets' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Costas' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Fundos do retrato' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Capivara/ })).toContainText('100')
    await expect(page.getByRole('button', { name: /^Asas cósmicas/ })).toContainText('200')
    await expect(page.getByRole('button', { name: /^Coroa estelar/ })).toBeVisible()
    await page.getByRole('button', { name: /^Asas cósmicas/ }).click()
    await prints(page, 'loja-experimentando-asas')
    expect(erros).toEqual([])
  })

  test('aluno compra a capivara e o fundo do sertão e salva o boneco', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('hangar?aba=loja')
    for (const [nome, preco, sobra] of [['Capivara', 100, 205], ['Noite no sertão', 100, 105]] as const) {
      await page.getByRole('button', { name: new RegExp(`^${nome}`) }).click()
      await page.getByRole('button', { name: `Comprar por ${preco} moedas` }).click()
      await expect(page.getByText(`Comprar ${nome} por ${preco} moedas? Sobram ${sobra}.`)).toBeVisible()
      await page.getByRole('button', { name: 'Sim, comprar' }).click()
      await expect(page.getByText(new RegExp(`${nome} agora é sua!`))).toBeVisible()
    }
    await page.getByRole('button', { name: 'Salvar boneco' }).click()
    await expect(page.getByText('Boneco salvo!')).toBeVisible()

    // As peças compradas aparecem na aba Pets e fundos, com a opção de tirar.
    await page.getByRole('tab', { name: 'Pets e fundos' }).click()
    await expect(page.getByRole('button', { name: /^Capivara/ })).toHaveAttribute('aria-pressed', 'true')
    await prints(page, 'hangar-pets-e-fundos')
    await page.getByRole('button', { name: 'Fundo', exact: true }).click()
    await expect(page.getByRole('button', { name: /^Noite no sertão/ })).toHaveAttribute('aria-pressed', 'true')

    const [perfil] = await rest<{ id: string }[]>(`perfis?email=eq.${encodeURIComponent(aluno)}&select=id`)
    const [avatar] = await rest<{ escolhas: Record<string, string> }[]>(`avatares?perfil_id=eq.${perfil!.id}&select=escolhas`)
    expect(avatar!.escolhas.pet).toBe('pet-capivara')
    expect(avatar!.escolhas.fundo).toBe('fundo-sertao')

    await page.goto('ponte')
    await prints(page, 'ponte-com-pet-e-fundo')
    expect(erros).toEqual([])
  })
})
