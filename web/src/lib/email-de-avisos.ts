// E-mail do resumo diário de avisos do professor (etapa 4).
// Sem nome, sem o texto do recado: só quantos avisos novos há e o link do site.
// Usado pelo script scripts/resumo-de-avisos.ts, que roda na Action agendada.

export const ENDERECO_DO_SITE = 'https://jacobbv.github.io/orbita/'

export interface EmailDeAvisos {
  assunto: string
  texto: string
  html: string
}

export function montarEmailDeAvisos(quantos: number, site: string = ENDERECO_DO_SITE): EmailDeAvisos {
  const n = Math.max(1, Math.floor(quantos))
  const frase = n === 1 ? 'O professor deixou 1 aviso novo para você no Órbita.' : `O professor deixou ${n} avisos novos para você no Órbita.`
  const link = new URL('ponte', site.endsWith('/') ? site : `${site}/`).toString()
  const desligar = 'Para não receber mais este e-mail, abra o sininho no topo do site e desmarque "Receber resumo por e-mail".'
  return {
    assunto: n === 1 ? 'Você tem 1 aviso novo no Órbita' : `Você tem ${n} avisos novos no Órbita`,
    texto: `Olá!\n\n${frase}\nEntre no site para ler: ${link}\n\n${desligar}\n\nDesenvolvido por QYUDEV.`,
    html: [
      '<div style="font-family:Arial,sans-serif;font-size:16px;color:#161b33;max-width:480px">',
      '<p>Olá!</p>',
      `<p>${frase}</p>`,
      `<p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#22d3ee;color:#0b0e1f;border-radius:8px;text-decoration:none;font-weight:bold">Abrir o Órbita</a></p>`,
      `<p style="font-size:13px;color:#555">${desligar.replace(/"/g, '&quot;')}</p>`,
      '<p style="font-size:13px;color:#555">Desenvolvido por <a href="https://jacobbv.github.io" style="color:#0891b2">QYUDEV.</a></p>',
      '</div>',
    ].join(''),
  }
}
