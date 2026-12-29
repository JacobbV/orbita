// Gera a página de teste da corrida em um único arquivo: dist-corrida/index.html
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const saida = await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    write: false,
    lib: { entry: 'src/corrida/teste.ts', formats: ['iife'], name: 'corrida' },
  },
})
const codigo = [saida].flat()[0].output[0].code.replaceAll('</script', '<\\/script')
// A letra dos títulos vai dentro da página; as imagens do menu, ao lado dela
const letra = readFileSync('src/corrida/menu/letra.woff2').toString('base64')
const pagina = readFileSync('src/corrida/teste.html', 'utf8').replace('menu/letra.woff2', `data:font/woff2;base64,${letra}`).replace('<!-- codigo -->', () => `<script>${codigo}</script>`)
rmSync('dist-corrida', { recursive: true, force: true })
mkdirSync('dist-corrida')
writeFileSync('dist-corrida/index.html', pagina)
for (const imagem of ['capa.jpg', 'capa-grande.jpg']) copyFileSync(`src/corrida/${imagem}`, `dist-corrida/${imagem}`)
cpSync('src/corrida/menu', 'dist-corrida/menu', { recursive: true, filter: (de) => !de.endsWith('.woff2') })
console.log(`dist-corrida/index.html: ${Math.round(pagina.length / 1024)} KB`)
