// Resumo diário dos avisos do professor por e-mail (etapa 4).
// Roda na Action "Avisos por e-mail" de hora em hora, das 8h às 20h.
// O banco decide quem recebe (não leu há 1 hora, 1 por dia, teto de 60/dia);
// este script só manda pelo Gmail da QYUDEV e registra o envio.
//
// Variáveis (segredos da Action, nunca em arquivo):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GMAIL_USUARIO, GMAIL_SENHA_APP
// Opcionais (teste local): SMTP_HOST, SMTP_PORTA, SMTP_SEGURO=0, ENDERECO_DO_SITE
import { createClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'
import { ENDERECO_DO_SITE, montarEmailDeAvisos } from '../src/lib/email-de-avisos.ts'

// Espaço ou quebra de linha sobrando ao colar o segredo no GitHub não atrapalha.
function exigir(nome: string): string {
  const v = process.env[nome]?.trim()
  if (!v) throw new Error(`Falta a variável ${nome}.`)
  return v
}

const banco = createClient(exigir('SUPABASE_URL'), exigir('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
const usuario = exigir('GMAIL_USUARIO')
const correio = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORTA || 465),
  secure: process.env.SMTP_SEGURO !== '0',
  auth: process.env.SMTP_HOST ? undefined : { user: usuario, pass: exigir('GMAIL_SENHA_APP').replace(/\s+/g, '') },
})

// Na rodada à mão (Run workflow), confere o login no Gmail mesmo sem ninguém
// na fila, para o teste mostrar se a senha de app está certa.
if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
  await correio.verify()
  console.log('Login no Gmail: ok.')
}

const { data: fila, error } = await banco.rpc('resumos_para_enviar')
if (error) throw error

let enviados = 0
let falhas = 0
for (const item of (fila ?? []) as { aluno_id: string; email: string; quantos: number }[]) {
  const email = montarEmailDeAvisos(item.quantos, process.env.ENDERECO_DO_SITE || ENDERECO_DO_SITE)
  try {
    await correio.sendMail({ from: `Órbita <${usuario}>`, to: item.email, subject: email.assunto, text: email.texto, html: email.html })
  } catch (e) {
    falhas += 1
    // Sem o e-mail do aluno no log (dado de menor).
    console.error('Falhou um envio:', e instanceof Error ? e.message : e)
    continue
  }
  const { error: erroAoRegistrar } = await banco.rpc('registrar_resumo_enviado', { p_aluno: item.aluno_id, p_quantos: item.quantos })
  if (erroAoRegistrar) throw erroAoRegistrar
  enviados += 1
}

console.log(`Resumos enviados: ${enviados}. Falhas: ${falhas}.`)
if (falhas > 0 && enviados === 0) process.exit(1)
