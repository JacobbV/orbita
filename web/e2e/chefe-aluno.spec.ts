import { expect, test, type Page } from '@playwright/test'
import { criarConta, emailDeTeste, entrar, entregarConfirmando, oferta, registrarErros, rest } from './apoio.ts'

// O aluno enfrenta o chefe da unidade III de Algoritmos: vê o chefe no mapa,
// tira a vida dele com os testes e o derrota ao entregar. Dados inventados.

const aluno = emailDeTeste('aluno-chefe')
const TITULO = 'Desafio do Verme: contagem'
const LARGURAS: Array<[number, number]> = [
  [360, 800],
  [393, 852],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
  [2560, 1440],
]
let alunoId = ''
let exercicioId = 0

async function escrever(page: Page, codigo: string) {
  const editor = page.locator('.cm-content[aria-label="Editor de código Python"]')
  await editor.click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(codigo)
}

async function prints(page: Page, nome: string, alvo: string) {
  for (const [largura, altura] of LARGURAS) {
    await page.setViewportSize({ width: largura, height: altura })
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra, `rolagem horizontal em ${largura}px`).toBeLessThanOrEqual(0)
    if (process.env.PRINTS_DIR) {
      await page.locator(alvo).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.screenshot({ path: `${process.env.PRINTS_DIR}/${nome}-${largura}.png` })
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
}

test.describe.serial('Chefe da unidade para o aluno', () => {
  test.setTimeout(150_000)

  test.beforeAll(async () => {
    const algV = await oferta('1º INFO V', 'ALG')
    alunoId = await criarConta(aluno, 'Órion Exemplo Fictício', { ofertaId: algV, quemEVoce: 'Órion Exemplo Fictício, 1º INFO V, tarde' })
    await rest(`matriculas?aluno_id=eq.${alunoId}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
    const unidade = (
      await rest<Array<{ id: number }>>('unidades?select=id,disciplinas!inner(sigla)&numero=eq.3&disciplinas.sigla=eq.ALG')
    )[0]?.id
    const aula = (await rest<Array<{ id: number }>>(`aulas?select=id&unidade_id=eq.${unidade}&numero=eq.6`))[0]?.id
    await rest(`chefes?unidade_id=eq.${unidade}`, { method: 'DELETE' })
    await rest('liberacoes?on_conflict=turma_disciplina_id,aula_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify({ turma_disciplina_id: algV, aula_id: aula }),
    })
    const [exercicio] = await rest<Array<{ id: number }>>('exercicios', {
      method: 'POST',
      body: JSON.stringify({ aula_id: aula, titulo: TITULO, enunciado: 'Mostre o número 10.', dificuldade: 3 }),
    })
    exercicioId = exercicio?.id ?? 0
    await rest('testes', {
      method: 'POST',
      body: JSON.stringify([
        { exercicio_id: exercicioId, tipo: 'visivel', entrada: '', saida_esperada: '10', ordem: 1 },
        { exercicio_id: exercicioId, tipo: 'oculto', entrada: '', saida_esperada: '10', ordem: 2 },
      ]),
    })
    const [chefe] = await rest<Array<{ id: number }>>('chefes', {
      method: 'POST',
      body: JSON.stringify({ unidade_id: unidade, nome: 'Verme do Loop Infinito', exercicio_id: exercicioId }),
    })
    await rest('chefes_liberados', { method: 'POST', body: JSON.stringify({ turma_disciplina_id: algV, chefe_id: chefe?.id }) })
  })

  test('o aluno vê o chefe no mapa e entra na luta', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('mapa')
    await page.getByRole('button', { name: /Repetição: while e for/ }).click()
    const cartao = page.locator('.mapa-chefe')
    await expect(cartao).toContainText('Verme do Loop Infinito')
    await expect(cartao).toContainText('acerte todos os testes para derrotá-lo e ganhar 100 XP')
    await prints(page, 'mapa-chefe-pronto', '.mapa-chefe')
    await cartao.getByRole('link', { name: 'Enfrentar Verme do Loop Infinito' }).click()
    await expect(page).toHaveURL(new RegExp(`/exercicio/${exercicioId}$`))
    await expect(page.getByRole('heading', { name: 'Verme do Loop Infinito' })).toBeVisible()
    await expect(page.getByRole('meter', { name: 'Vida de Verme do Loop Infinito' })).toHaveAttribute('aria-valuenow', '100')
    expect(erros).toEqual([])
  })

  test('cada teste certo tira vida e a entrega derrota o chefe', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto(`exercicio/${exercicioId}`)
    const vida = page.getByRole('meter', { name: 'Vida de Verme do Loop Infinito' })

    await escrever(page, 'print(5)')
    await page.getByRole('button', { name: '▶ Rodar' }).click()
    await expect(page.getByRole('heading', { name: '0 de 2 testes certos' })).toBeVisible({ timeout: 60_000 })
    await expect(vida).toHaveAttribute('aria-valuenow', '100')

    await escrever(page, 'print(10)')
    await page.getByRole('button', { name: '▶ Rodar' }).click()
    await expect(page.getByRole('heading', { name: 'Todos os 2 testes certos!' })).toBeVisible({ timeout: 60_000 })
    await expect(vida).toHaveAttribute('aria-valuenow', '0')
    await expect(page.getByText('O chefe está no chão! Entregue o código para vencer de vez.')).toBeVisible()
    await prints(page, 'luta-chefe-no-chao', '.exercicio-chefe')

    await entregarConfirmando(page)
    await expect(page.getByText('Derrotado! 100 XP e a medalha Chefe Derrotado, a confirmar pelo professor.')).toBeVisible()
    await prints(page, 'luta-chefe-derrotado', '.exercicio-chefe')

    const medalhas = await rest<unknown[]>(`medalhas_ganhas?aluno_id=eq.${alunoId}&medalha=eq.chefe-derrotado`)
    expect(medalhas).toHaveLength(1)

    await page.goto('mapa')
    await page.getByRole('button', { name: /Repetição: while e for/ }).click()
    await expect(page.locator('.mapa-chefe')).toContainText('Derrotado! 100 XP a confirmar pelo professor.')
    await prints(page, 'mapa-chefe-derrotado', '.mapa-chefe')

    await page.goto('medalhas')
    await expect(page.getByText('Chefe Derrotado').first()).toBeVisible()
    if (process.env.PRINTS_DIR) {
      await page.getByText('Chefe Derrotado').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.screenshot({ path: `${process.env.PRINTS_DIR}/medalha-chefe-derrotado.png` })
    }
    expect(erros).toEqual([])
  })
})
