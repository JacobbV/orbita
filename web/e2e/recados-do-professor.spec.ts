import { expect, test, type Browser, type Page } from '@playwright/test'
import { criarConta, criarProfessor, emailDeTeste, entrar, oferta, registrarErros, rest, sortearApelidoDe } from './apoio.ts'

// Professor participante, etapa 3: recado do professor e sininho. Dados inventados.

const professor = emailDeTeste('prof-recado')
const NOME_DO_PROFESSOR = 'Prof. Fictício dos Recados'
const aluno = emailDeTeste('aluno-recado')
const NOME_DO_ALUNO = 'Nara Recado Fictícia'
// O banco local guarda os envios de rodadas anteriores: cada rodada tem o seu texto.
const RODADA = Date.now().toString(36)
let alunoId = ''

async function abrir(browser: Browser, email: string, caminho: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await entrar(page, email)
  await page.goto(caminho)
  return page
}

async function escolherTurma(page: Page, texto: RegExp) {
  const select = page.getByLabel('Turma', { exact: true })
  const valor = await select.locator('option').filter({ hasText: texto }).first().getAttribute('value')
  await select.selectOption(valor ?? '')
}

test.describe.serial('Recados do professor', () => {
  test.beforeAll(async () => {
    await criarProfessor(professor, NOME_DO_PROFESSOR)
    const o = await oferta('1º INFO M', 'ALG')
    const id = (alunoId = await criarConta(aluno, NOME_DO_ALUNO, { ofertaId: o, quemEVoce: `${NOME_DO_ALUNO}, 1º INFO M, manhã` }))
    await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
    await sortearApelidoDe(aluno)
  })

  test('o professor escreve para um aluno e para a turma; o aluno vê no sininho', async ({ browser }) => {
    const p = await abrir(browser, professor, 'professor?aba=recados')
    await expect(p.getByRole('heading', { name: 'Escrever para os alunos' })).toBeVisible()
    // Pelo id: rodadas anteriores deixam alunos com o mesmo nome no banco local.
    const paraQuem = p.getByLabel('Para quem')
    await expect(paraQuem).toBeDisabled()
    await escolherTurma(p, /^1º INFO M \(/)
    // Ao escolher a turma, já vem "todos da turma"; a lista só tem alunos dela.
    await expect(paraQuem.locator('option:checked')).toHaveText(/^Todos da turma \(\d+ alunos?\)$/)
    await expect(paraQuem.locator(`option[value="aluno:${alunoId}"]`)).toHaveText(/^Nara Recado Fictícia \(.+\)$/)
    await paraQuem.selectOption(`aluno:${alunoId}`)
    await p.getByLabel('Recado', { exact: true }).fill(`Passa na COPED amanhã para conversar sobre o projeto (${RODADA}).`)
    await p.getByRole('button', { name: 'Enviar recado' }).click()
    await expect(p.getByText(`Recado enviado para ${NOME_DO_ALUNO}.`)).toBeVisible()

    await paraQuem.selectOption((await paraQuem.locator('option').first().getAttribute('value')) ?? '')
    await p.getByLabel('Recado', { exact: true }).fill(`Aviso da turma: a prova ficou para sexta (${RODADA}).`)
    await p.getByRole('button', { name: 'Enviar aviso para a turma' }).click()
    await expect(p.getByText(/Aviso enviado para \d+ alunos? da turma 1º INFO M\./)).toBeVisible()
    const enviados = p.getByRole('list', { name: 'Recados enviados' })
    await expect(enviados.getByRole('listitem').filter({ hasText: `sexta (${RODADA})` })).toContainText(/0 de \d+ leram/)

    const a = await abrir(browser, aluno, 'ponte')
    const erros = registrarErros(a)
    const sino = a.getByRole('button', { name: 'Avisos: 2 novos' })
    await expect(sino).toBeVisible({ timeout: 10_000 })
    await sino.click()
    const caixa = a.getByRole('region', { name: 'Avisos' })
    await expect(caixa).toContainText(`${NOME_DO_PROFESSOR} · recado para você`)
    await expect(caixa).toContainText('Passa na COPED amanhã')
    await expect(caixa).toContainText(`${NOME_DO_PROFESSOR} · aviso para a turma 1º INFO M`)
    const email = caixa.getByRole('checkbox', { name: /Receber resumo por e-mail/ })
    await expect(email).toBeChecked()
    await email.uncheck()
    await a.keyboard.press('Escape')
    await expect(caixa).toBeHidden()
    await a.reload()
    await a.getByRole('button', { name: 'Avisos' }).click()
    await expect(a.getByRole('region', { name: 'Avisos' }).getByRole('checkbox', { name: /Receber resumo por e-mail/ })).not.toBeChecked()
    await a.keyboard.press('Escape')
    await expect(a.getByRole('button', { name: 'Avisos' })).toBeVisible()

    await p.reload()
    await expect(
      p
        .getByRole('list', { name: 'Recados enviados' })
        .getByRole('listitem')
        .filter({ hasText: `projeto (${RODADA})` }),
    ).toContainText('lido')
    expect(erros).toEqual([])
    await Promise.all([p.context().close(), a.context().close()])
  })
})
