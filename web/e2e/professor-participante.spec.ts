import { expect, test, type Browser, type Page } from '@playwright/test'
import { criarConta, criarProfessor, emailDeTeste, entrar, oferta, registrarErros, rest, sortearApelidoDe } from './apoio.ts'

// Professor participante: entra na escola e nos jogos com selo. Dados inventados.

const professor = emailDeTeste('prof-part')
const NOME_DO_PROFESSOR = 'Prof. Fictício Participante'
const aluno = emailDeTeste('aluno-part')

async function abrir(browser: Browser, email: string, caminho: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await entrar(page, email)
  await page.goto(caminho)
  return page
}

async function entrarNoSaguao(page: Page) {
  await page.getByRole('navigation', { name: 'Menu da sala de jogos' }).getByRole('button', { name: 'Ao vivo' }).click()
  await page.getByRole('region', { name: 'Xadrez ao vivo' }).getByRole('button', { name: 'Entrar no saguão' }).click()
  await expect(page.getByRole('button', { name: 'Criar desafio' })).toBeVisible()
}

test.describe.serial('Professor participante', () => {
  test.beforeAll(async () => {
    await criarProfessor(professor, NOME_DO_PROFESSOR)
    const o = await oferta('1º INFO M', 'ALG')
    const id = await criarConta(aluno, 'Lira Participante Fictícia', { ofertaId: o, quemEVoce: 'Lira Participante Fictícia, 1º INFO M, manhã' })
    await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
    await sortearApelidoDe(aluno)
  })

  test('o professor tem Escola e Jogos no menu, fora do Modo Ninja', async ({ browser }) => {
    const p = await abrir(browser, professor, 'professor')
    const menu = p.getByRole('navigation', { name: 'Menu do sistema' })
    await expect(menu.getByRole('link', { name: 'Escola' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Jogos' })).toBeVisible()
    await p.context().close()
  })

  test('na escola, o aluno vê o aviso do professor (escola e ponte)', async ({ browser }) => {
    const p = await abrir(browser, professor, 'escola')
    await expect(p.getByRole('img', { name: /Mapa da escola/ })).toBeVisible()
    const a = await abrir(browser, aluno, 'escola')
    const erros = registrarErros(a)
    await expect(a.getByText(`${NOME_DO_PROFESSOR} está na escola agora`)).toBeVisible({ timeout: 15_000 })
    await a.goto('ponte')
    await expect(a.getByText(`${NOME_DO_PROFESSOR} está na escola agora.`)).toBeVisible({ timeout: 15_000 })
    // O professor sai: o aviso some.
    await p.context().close()
    await expect(a.getByText(`${NOME_DO_PROFESSOR} está na escola agora.`)).toBeHidden({ timeout: 30_000 })
    expect(erros).toEqual([])
    await a.context().close()
  })

  test('xadrez: o desafio do professor chega com o selo e a partida começa', async ({ browser }) => {
    const p = await abrir(browser, professor, 'jogos')
    await entrarNoSaguao(p)
    const a = await abrir(browser, aluno, 'jogos')
    await entrarNoSaguao(a)
    const errosP = registrarErros(p)
    const errosA = registrarErros(a)

    await p.getByRole('button', { name: 'Criar desafio' }).click()
    const desafio = a.getByRole('listitem').filter({ hasText: NOME_DO_PROFESSOR })
    await expect(desafio).toBeVisible({ timeout: 10_000 })
    await expect(desafio.getByText('Professor', { exact: true })).toBeVisible()
    await desafio.getByRole('button', { name: 'Aceitar' }).click()

    await expect(p.getByRole('grid', { name: 'Tabuleiro de xadrez' })).toBeVisible({ timeout: 15_000 })
    await expect(a.getByText(`Esperando ${NOME_DO_PROFESSOR} jogar…`)).toBeVisible({ timeout: 15_000 })
    await p.getByRole('gridcell', { name: /^e2,/ }).click()
    await p.getByRole('gridcell', { name: /^e4,/ }).click()
    await expect(a.getByRole('gridcell', { name: 'e4, peão Sol' })).toBeVisible({ timeout: 5_000 })

    expect(errosP).toEqual([])
    expect(errosA).toEqual([])
    await Promise.all([p.context().close(), a.context().close()])
  })

  test('no chat, a mensagem do professor chega com o nome e o selo', async ({ browser }) => {
    const p = await abrir(browser, professor, 'escola')
    await p.getByRole('button', { name: /^Chat/ }).click()
    await p.getByLabel('Mensagem').fill('Bom dia, turma!')
    await p.getByRole('button', { name: 'Enviar' }).click()
    const a = await abrir(browser, aluno, 'escola')
    await a.getByRole('button', { name: /^Chat/ }).click()
    const chat = a.getByRole('region', { name: 'Chat da escola' })
    const msg = chat.getByRole('listitem').filter({ hasText: 'Bom dia, turma!' }).last()
    await expect(msg).toBeVisible({ timeout: 10_000 })
    await expect(msg.getByText(NOME_DO_PROFESSOR)).toBeVisible()
    await expect(msg.getByText('Professor', { exact: true })).toBeVisible()
    await expect(msg.getByRole('button', { name: 'Denunciar' })).toHaveCount(0)
    await Promise.all([p.context().close(), a.context().close()])
  })
})
