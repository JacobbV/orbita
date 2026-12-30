// Confere as regras do banco no emulador: cada linha é algo que tem de passar ou ser barrado.
// Uso: `firebase emulators:exec --only firestore "node regras.mjs"` nesta pasta.
const BANCO = 'http://127.0.0.1:8080/v1/projects/orbita-gp/databases/(default)/documents'
const parte = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const como = (uid) => ({ 'content-type': 'application/json', ...(uid && { authorization: `Bearer ${parte({ alg: 'none' })}.${parte({ sub: uid, user_id: uid, iat: 1, exp: 9e9, aud: 'orbita-gp', iss: 'https://securetoken.google.com/orbita-gp', firebase: { sign_in_provider: 'google.com', identities: {} } })}.` }) })
const valor = (v) => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(valor) } } : { mapValue: { fields: campos(v) } }
const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]))
const nome = (c) => `projects/orbita-gp/databases/(default)/documents/${c}`
const gravar = async (uid, ...docs) => (await fetch(`${BANCO}:commit`, { method: 'POST', headers: como(uid), body: JSON.stringify({ writes: docs.map(([c, d, hora]) => d ? { update: { name: nome(c), fields: campos(d) }, ...(hora && { updateTransforms: [{ fieldPath: 'quando', setToServerValue: 'REQUEST_TIME' }] }) } : { delete: nome(c) }) }) })).ok
const ler = async (uid, c) => (await fetch(`${BANCO}/${c}`, { headers: como(uid) })).status !== 403

const x = Date.now().toString(36)
const [a, b, c] = ['a', 'b', 'c'].map((l) => l + x)
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const sorteio = () => Array.from({ length: 6 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
const [ca, cb] = [sorteio(), sorteio()]
const piloto = (codigo, mais = {}) => ({ codigo, nome: 'Cometa', numero: 7, cor: 1, pontos: 10, corridas: 2, vitorias: 1, podios: 1, titulos: 0, voltas: { serra: 80.5 }, ...mais })
const salvo = (versao, mais = {}) => ({ versao, pontos: 10, dados: '{}', ...mais })
const amizade = { membros: [a, b], de: a, aceita: false }
let erros = 0
const conferir = async (texto, esperado, feito) => {
  const veio = await feito
  if (veio !== esperado) erros++
  console.log(`${veio === esperado ? 'ok  ' : 'ERRO'} ${esperado ? 'passa ' : 'barra '} ${texto}`)
}
await conferir('salvar o próprio jogo', true, gravar(a, [`salvos/${a}`, salvo(1), true]))
await conferir('pular versão', false, gravar(a, [`salvos/${a}`, salvo(3), true]))
await conferir('subir uma versão', true, gravar(a, [`salvos/${a}`, salvo(2), true]))
await conferir('salvar no jogo de outro', false, gravar(b, [`salvos/${a}`, salvo(3), true]))
await conferir('ler o jogo de outro', false, ler(b, `salvos/${a}`))
await conferir('salvo grande demais', false, gravar(a, [`salvos/${a}`, salvo(3, { dados: 'x'.repeat(60001) }), true]))
await conferir('perfil com código de amigo', true, gravar(a, [`codigos/${ca}`, { uid: a }], [`pilotos/${a}`, piloto(ca)]))
await conferir('perfil com o código de outro', false, gravar(b, [`pilotos/${b}`, piloto(ca)]))
await conferir('segundo código para a mesma pessoa', false, gravar(a, [`codigos/${cb}`, { uid: a }]))
await conferir('perfil do outro piloto', true, gravar(b, [`codigos/${cb}`, { uid: b }], [`pilotos/${b}`, piloto(cb)]))
await conferir('e-mail no perfil público', false, gravar(a, [`pilotos/${a}`, piloto(ca, { email: 'a@exemplo.test' })]))
await conferir('mais vitórias que corridas', false, gravar(a, [`pilotos/${a}`, piloto(ca, { vitorias: 9 })]))
await conferir('mudar o perfil de outro', false, gravar(b, [`pilotos/${a}`, piloto(ca)]))
await conferir('ver o perfil sem entrar', false, ler(null, `pilotos/${a}`))
await conferir('listar todos os perfis', false, ler(a, 'pilotos'))
await conferir('listar todos os códigos', false, ler(a, 'codigos'))
await conferir('amizade já aceita por quem pede', false, gravar(a, [`amizades/${a}_${b}`, { ...amizade, aceita: true }]))
await conferir('pedir em nome de outro', false, gravar(a, [`amizades/${a}_${b}`, { ...amizade, de: b }]))
await conferir('pedir amizade', true, gravar(a, [`amizades/${a}_${b}`, amizade]))
await conferir('aceitar o próprio pedido', false, gravar(a, [`amizades/${a}_${b}`, { ...amizade, aceita: true }]))
await conferir('estranho ver a amizade', false, ler(c, `amizades/${a}_${b}`))
await conferir('estranho apagar a amizade', false, gravar(c, [`amizades/${a}_${b}`]))
await conferir('o outro aceitar', true, gravar(b, [`amizades/${a}_${b}`, { ...amizade, aceita: true }]))
await conferir('desfazer a amizade', true, gravar(a, [`amizades/${a}_${b}`]))
console.log(erros ? `${erros} erradas` : 'Regras certas.')
process.exit(erros ? 1 : 0)
