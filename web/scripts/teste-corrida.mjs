// Gera a página de teste da corrida em um único arquivo: dist-corrida/index.html
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
const pagina = readFileSync('src/corrida/teste.html', 'utf8').replace('<!-- codigo -->', () => `<script>${codigo}</script>`)
rmSync('dist-corrida', { recursive: true, force: true })
mkdirSync('dist-corrida')
writeFileSync('dist-corrida/index.html', pagina)
for (const imagem of ['capa.jpg', 'capa-grande.jpg']) copyFileSync(`src/corrida/${imagem}`, `dist-corrida/${imagem}`)
console.log(`dist-corrida/index.html: ${Math.round(pagina.length / 1024)} KB`)
