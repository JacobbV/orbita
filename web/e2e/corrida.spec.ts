import { expect, test, type Page } from '@playwright/test'
import { criarConta, emailDeTeste, entrar, oferta, registrarErros, rest } from './apoio.ts'

// Corrida Orbital do começo ao fim, pelo teclado. Dados inventados.

const aluno = emailDeTeste('corrida-a')
const NOME = 'Mira Corrida Fictícia'

/** Dirige com o relógio do navegador acelerado, olhando na tela onde está o meio da pista. */
async function dirigirAteOFim(page: Page) {
  const resultado = page.getByRole('region', { name: 'Resultado da partida' })
  let segurando: string | null = null
  for (let i = 0; i < 2600; i++) {
    const desvio = await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('.corrida-tela > canvas')
      const g = c?.getContext('2d')
      if (!c || !g) return 0
      // Uma linha um pouco à frente do carro: o asfalto só tem duas cores.
      const { data } = g.getImageData(0, Math.round(c.height * 0.56), c.width, 1)
      const asfalto: number[] = []
      for (let x = 0; x < c.width; x++) if (['38,43,77', '34,39,74'].includes(data.slice(x * 4, x * 4 + 3).join())) asfalto.push(x)
      return asfalto.length ? (asfalto[0]! + asfalto[asfalto.length - 1]!) / 2 - c.width / 2 : 0
    })
    const tecla = desvio > 5 ? 'ArrowRight' : desvio < -5 ? 'ArrowLeft' : null
    if (tecla !== segurando) {
      if (segurando) await page.keyboard.up(segurando)
      if (tecla) await page.keyboard.down(tecla)
      segurando = tecla
    }
    // um quadro a cada 100 ms: a física é a mesma e o teste termina mais rápido
    await page.clock.fastForward(100)
    if (i % 20 === 0 && (await resultado.isVisible())) return
  }
}

test.describe.serial('Corrida Orbital', () => {
  test.beforeAll(async () => {
    const o = await oferta('1º INFO M', 'ALG')
    const id = await criarConta(aluno, NOME, { ofertaId: o, quemEVoce: `${NOME}, 1º INFO M, manhã` })
    await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
  })

  test('escolhe carro e pista, pausa, corre as 3 voltas e guarda a pontuação', async ({ page }) => {
    test.setTimeout(180_000)
    const erros = registrarErros(page)
    await entrar(page, aluno)
    await page.goto('jogos')
    await page.getByRole('region', { name: 'Corrida Orbital' }).getByRole('button', { name: /Médio/ }).click()
    await expect(page.getByRole('button', { name: /Vale dos Cristais/ })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: /Anel de Saturno/ }).click()
    await page.getByRole('button', { name: 'Próximo carro' }).click()
    await expect(page.getByText('Supernova')).toBeVisible()

    await page.clock.install()
    await page.getByRole('button', { name: 'Correr' }).click()
    await expect(page.getByRole('img', { name: /Corrida Orbital na pista Anel de Saturno/ })).toBeVisible()

    // Pausada, o relógio da corrida não anda.
    await page.clock.runFor(5000)
    await page.keyboard.press('p')
    await expect(page.getByText('A corrida está pausada.')).toBeVisible()
    const tempo = page.locator('.corrida-hud-tempo span')
    const parado = await tempo.textContent()
    await page.clock.runFor(3000)
    expect(await tempo.textContent()).toBe(parado)
    await page.getByRole('button', { name: 'Recomeçar' }).click()

    const salvou = page.waitForResponse((r) => r.url().includes('/rpc/registrar_pontuacao_jogo') && r.ok())
    await dirigirAteOFim(page)
    await salvou
    await expect(page.getByRole('list', { name: 'Classificação' }).getByRole('listitem')).toHaveCount(6)
    // quem dirige na pista chega bem antes de quem fica fora dela (mais de 3 minutos)
    await expect(page.getByText(/Você chegou em \dº lugar, em 0[12]:/)).toBeVisible()
    await expect(page.getByText('Novo recorde pessoal!')).toBeVisible()
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/fim.png` })

    const guardadas = await rest<Array<{ nivel: string; pontos: number }>>(`pontuacoes_jogos?select=nivel,pontos,perfis!inner(email)&jogo=eq.corrida&perfis.email=eq.${aluno}`)
    expect(guardadas).toHaveLength(1)
    expect(guardadas[0]?.nivel).toBe('facil')
    expect(erros).toEqual([])
  })
})
