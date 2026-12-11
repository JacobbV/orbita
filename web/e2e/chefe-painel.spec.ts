import { expect, test } from '@playwright/test'
import { criarProfessor, emailDeTeste, entrar, oferta, registrarErros, rest } from './apoio.ts'

// O professor cria o chefe da unidade II de Algoritmos pelo painel, escolhe o
// exercício do desafio e liga o chefe no 1º INFO M. Dados inventados.

const professor = emailDeTeste('professor-chefe')
const TITULO = 'Projeto do chefe: sistema de pedidos'
const LARGURAS: Array<[number, number]> = [
  [360, 800],
  [393, 852],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
  [2560, 1440],
]
let algM = 0

test.describe.serial('Chefe da unidade no painel', () => {
  test.setTimeout(120_000)

  test.beforeAll(async () => {
    algM = await oferta('1º INFO M', 'ALG')
    await criarProfessor(professor, 'Professor Fictício')
    const unidade = (
      await rest<Array<{ id: number }>>('unidades?select=id,disciplinas!inner(sigla)&numero=eq.2&disciplinas.sigla=eq.ALG')
    )[0]?.id
    const aula = (await rest<Array<{ id: number }>>(`aulas?select=id&unidade_id=eq.${unidade}&numero=eq.6`))[0]?.id
    // Estado limpo: sem chefe, aula II.6 bloqueada e um exercício novo para o desafio.
    await rest(`chefes?unidade_id=eq.${unidade}`, { method: 'DELETE' })
    await rest(`liberacoes?turma_disciplina_id=eq.${algM}&aula_id=eq.${aula}`, { method: 'DELETE' })
    await rest(`exercicios?aula_id=eq.${aula}&titulo=eq.${encodeURIComponent(TITULO)}`, { method: 'DELETE' })
    await rest('exercicios', {
      method: 'POST',
      body: JSON.stringify({ aula_id: aula, titulo: TITULO, enunciado: 'Some os itens do pedido e mostre o total.', dificuldade: 3 }),
    })
  })

  test('professor cria o chefe, libera a aula do desafio e liga o chefe', async ({ page }) => {
    const erros = registrarErros(page)
    await entrar(page, professor)
    await page.goto(`professor?aba=aulas&oferta=${algM}`)
    const unidade = page.locator('section.painel-unidade', { hasText: 'Decisões: if, elif e else' })
    await unidade.getByRole('button', { name: /Decisões: if, elif e else/ }).click()

    await unidade.getByRole('button', { name: 'Criar o chefe da unidade II' }).click()
    await expect(unidade.getByLabel('Nome do chefe')).toHaveValue('Hidra do If')
    await unidade.getByLabel('Exercício do desafio').selectOption({ label: `Aula II.6: ${TITULO}` })
    await unidade.getByRole('button', { name: 'Salvar chefe' }).click()
    await expect(page.getByText('Chefe da unidade II salvo.')).toBeVisible()

    const chefe = unidade.locator('.painel-chefe')
    await expect(chefe).toContainText('Hidra do If')
    await expect(chefe).toContainText('Desligado para 1º INFO M')
    await expect(chefe.getByText('Para ligar o chefe, libere antes a aula II.6 nesta turma.')).toBeVisible()
    await expect(unidade.getByRole('button', { name: 'Ligar o chefe da unidade II' })).toBeDisabled()

    await unidade.getByRole('button', { name: 'Liberar aula II.6' }).click()
    await expect(page.getByText('Aula II.6 liberada para 1º INFO M.')).toBeVisible()
    await unidade.getByRole('button', { name: 'Ligar o chefe da unidade II' }).click()
    await expect(page.getByText('Chefe da unidade II ligado para 1º INFO M.')).toBeVisible()
    await expect(chefe).toContainText('Ligado para 1º INFO M')
    await expect(chefe).toContainText('ninguém venceu ainda')

    // Larguras: sem rolagem horizontal e botões do chefe com 44px ou mais.
    for (const [largura, altura] of LARGURAS) {
      await page.setViewportSize({ width: largura, height: altura })
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(sobra, `rolagem horizontal em ${largura}px`).toBeLessThanOrEqual(0)
      for (const botao of await chefe.getByRole('button').all()) {
        const caixa = await botao.boundingBox()
        expect(caixa?.height ?? 0, `altura de botão em ${largura}px`).toBeGreaterThanOrEqual(44)
      }
      if (process.env.PRINTS_DIR) {
        await chefe.evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await page.screenshot({ path: `${process.env.PRINTS_DIR}/painel-chefe-${largura}.png` })
      }
    }

    // Com o chefe ligado, o desafio não troca.
    await page.setViewportSize({ width: 1280, height: 800 })
    await unidade.getByRole('button', { name: 'Editar o chefe da unidade II' }).click()
    await expect(unidade.getByLabel('Exercício do desafio')).toBeDisabled()
    expect(erros).toEqual([])
  })
})
