import { expect, test, type Browser, type Page } from '@playwright/test'
import { criarConta, emailDeTeste, entrar, oferta, registrarErros, rest, sortearApelidoDe } from './apoio.ts'

// Partidas ao vivo entre dois navegadores (xadrez e futebol). Dados inventados.

const alunoA = emailDeTeste('vivo-a')
const alunoB = emailDeTeste('vivo-b')
const alunoC = emailDeTeste('vivo-c')
let APELIDO_A = ''
let APELIDO_B = ''

async function criarAprovado(email: string, nome: string): Promise<string> {
  const o = await oferta('1º INFO M', 'ALG')
  const id = await criarConta(email, nome, { ofertaId: o, quemEVoce: `${nome}, 1º INFO M, manhã` })
  await rest(`matriculas?aluno_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'aprovado' }) })
  return sortearApelidoDe(email)
}

interface Contagem {
  estado: number
  lance: number
}

async function abrirSaguao(browser: Browser, email: string, jogo: 'Xadrez ao vivo' | 'Futebol ao vivo'): Promise<{ page: Page; conta: Contagem }> {
  const contexto = await browser.newContext()
  const page = await contexto.newPage()
  const conta = contarMensagensDoJogo(page)
  await entrar(page, email)
  await page.goto('jogos')
  await page.getByRole('navigation', { name: 'Menu da sala de jogos' }).getByRole('button', { name: 'Ao vivo' }).click()
  await page.getByRole('region', { name: jogo }).getByRole('button', { name: 'Entrar no saguão' }).click()
  await expect(page.getByRole('button', { name: 'Criar desafio' })).toBeVisible()
  return { page, conta }
}

/** Conta as mensagens do jogo que chegam pelo WebSocket do Realtime (ligar antes de abrir a página). */
function contarMensagensDoJogo(page: Page): Contagem {
  const conta = { estado: 0, lance: 0 }
  page.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      const texto = typeof payload === 'string' ? payload : payload.toString()
      // O Realtime manda em JSON ou em binário (tópico, nome do evento e dados colados).
      if (/"event":"estado"|estado\{/.test(texto)) conta.estado++
      if (/"event":"lance"|lance\{/.test(texto)) conta.lance++
    })
  })
  return conta
}

test.describe.serial('Partidas ao vivo', () => {
  test.beforeAll(async () => {
    APELIDO_A = await criarAprovado(alunoA, 'Vega Ao Vivo Fictícia')
    APELIDO_B = await criarAprovado(alunoB, 'Rigel Ao Vivo Fictício')
    await criarAprovado(alunoC, 'Altair Ao Vivo Fictício')
  })

  test('xadrez: dois navegadores jogam e o lance chega ao colega', async ({ browser }) => {
    const { page: a } = await abrirSaguao(browser, alunoA, 'Xadrez ao vivo')
    const { page: b, conta: noColega } = await abrirSaguao(browser, alunoB, 'Xadrez ao vivo')
    const errosA = registrarErros(a)
    const errosB = registrarErros(b)
    // Um terceiro aluno fica no saguão e não deve receber os lances da partida.
    const { page: c, conta: noSaguao } = await abrirSaguao(browser, alunoC, 'Xadrez ao vivo')

    await a.getByRole('button', { name: 'Criar desafio' }).click()
    const desafio = b.getByRole('listitem').filter({ hasText: APELIDO_A })
    await expect(desafio).toBeVisible({ timeout: 10_000 })
    await desafio.getByRole('button', { name: 'Aceitar' }).click()

    await expect(a.getByRole('grid', { name: 'Tabuleiro de xadrez' })).toBeVisible({ timeout: 15_000 })
    await expect(b.getByRole('grid', { name: 'Tabuleiro de xadrez' })).toBeVisible({ timeout: 15_000 })
    await expect(a.getByText('Sua vez: toque numa peça e depois na casa.')).toBeVisible()
    await expect(b.getByText(`Esperando ${APELIDO_A} jogar…`)).toBeVisible()

    await a.getByRole('gridcell', { name: /^e2,/ }).click()
    await a.getByRole('gridcell', { name: /^e4,/ }).click()
    await expect(b.getByRole('gridcell', { name: 'e4, peão Sol' })).toBeVisible({ timeout: 5_000 })
    await expect(b.getByText('Sua vez: toque numa peça e depois na casa.')).toBeVisible()

    await b.getByRole('gridcell', { name: /^e7,/ }).click()
    await b.getByRole('gridcell', { name: /^e5,/ }).click()
    await expect(a.getByRole('gridcell', { name: 'e5, peão Gelo' })).toBeVisible({ timeout: 5_000 })

    // B desiste: A fica sabendo.
    await b.getByRole('button', { name: 'Desistir e sair' }).click()
    await expect(a.getByText(`${APELIDO_B} saiu da partida. Você venceu!`)).toBeVisible({ timeout: 5_000 })

    expect(noColega.lance).toBe(1)
    expect(noSaguao.lance).toBe(0)
    expect(errosA).toEqual([])
    expect(errosB).toEqual([])
    await Promise.all([a.context().close(), b.context().close(), c.context().close()])
  })

  test('futebol: o colega recebe o jogo e quem está no saguão não recebe nada', async ({ browser }) => {
    const { page: a } = await abrirSaguao(browser, alunoA, 'Futebol ao vivo')
    const { page: b, conta: noColega } = await abrirSaguao(browser, alunoB, 'Futebol ao vivo')
    const { page: c, conta: noSaguao } = await abrirSaguao(browser, alunoC, 'Futebol ao vivo')
    const errosA = registrarErros(a)
    const errosB = registrarErros(b)

    await a.getByRole('button', { name: 'Criar desafio' }).click()
    const desafio = b.getByRole('listitem').filter({ hasText: APELIDO_A })
    await expect(desafio).toBeVisible({ timeout: 10_000 })
    await desafio.getByRole('button', { name: 'Aceitar' }).click()

    await expect(a.getByRole('img', { name: /Campo de futebol espacial ao vivo/ })).toBeVisible({ timeout: 15_000 })
    await expect(b.getByRole('img', { name: /Campo de futebol espacial ao vivo/ })).toBeVisible({ timeout: 15_000 })
    await expect(b.getByText(`${APELIDO_A} (Sol)`, { exact: false })).toBeVisible()

    // Dois segundos de jogo: umas 12 fotos por segundo chegam ao colega.
    const antes = noColega.estado
    await b.waitForTimeout(2000)
    const fotos = noColega.estado - antes
    expect(fotos).toBeGreaterThanOrEqual(16)
    expect(fotos).toBeLessThanOrEqual(30)
    await expect(b.getByText(/Tempo: 8\d s/)).toBeVisible()

    await a.getByRole('button', { name: 'Desistir e sair' }).click()
    await expect(b.getByText(`${APELIDO_A} saiu da partida.`, { exact: false })).toBeVisible({ timeout: 5_000 })

    expect(noSaguao.estado).toBe(0)
    expect(errosA).toEqual([])
    expect(errosB).toEqual([])
    await Promise.all([a.context().close(), b.context().close(), c.context().close()])
  })
})
