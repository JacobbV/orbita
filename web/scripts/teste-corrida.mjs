// Gera a corrida em dist-corrida/. Sem nada, um arquivo só, para a página de teste.
// Com "nuvem", a versão do endereço próprio: conta, amigos e o código em um arquivo que o navegador guarda.
// Com "emulador", a mesma, falando com o Firebase desta máquina, para os testes.
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const modo = process.argv[2]
const nuvem = modo === 'nuvem' || modo === 'emulador'
const pasta = modo === 'emulador' ? 'dist-emulador' : nuvem ? 'dist-nuvem' : 'dist-corrida'

const saida = await build({
  configFile: false,
  logLevel: 'warn',
  define: { COM_NUVEM: String(nuvem), COM_EMULADOR: String(modo === 'emulador'), 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false,
    lib: { entry: 'src/corrida/teste.ts', formats: ['iife'], name: 'corrida' },
  },
})
const codigo = [saida].flat()[0].output[0].code.replaceAll('</script', '<\\/script')
const arquivo = `jogo-${createHash('sha256').update(codigo).digest('hex').slice(0, 10)}.js`
// A letra dos títulos vai dentro da página; as imagens do menu, ao lado dela
const letra = readFileSync('src/corrida/menu/letra.woff2').toString('base64')
const pagina = readFileSync('src/corrida/teste.html', 'utf8').replace('menu/letra.woff2', `data:font/woff2;base64,${letra}`).replace('<!-- codigo -->', () => (nuvem ? `<script src="${arquivo}"></script>` : `<script>${codigo}</script>`))
rmSync(pasta, { recursive: true, force: true })
mkdirSync(pasta)
writeFileSync(`${pasta}/index.html`, pagina)
if (nuvem) writeFileSync(`${pasta}/${arquivo}`, codigo)
for (const imagem of ['capa.jpg', 'capa-grande.jpg']) copyFileSync(`src/corrida/${imagem}`, `${pasta}/${imagem}`)
cpSync('src/corrida/menu', `${pasta}/menu`, { recursive: true, filter: (de) => !de.endsWith('.woff2') })
console.log(`${pasta}: ${Math.round((nuvem ? codigo : pagina).length / 1024)} KB`)
