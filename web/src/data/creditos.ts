// Lista de recursos de terceiros. Sempre que entrar um novo, adicione aqui
// e também no CREDITS.md da raiz do repositório.

export interface Credito {
  nome: string
  autor: string
  link: string
  licenca: string
  uso: string
}

export const FONTES: Credito[] = [
  {
    nome: 'Inter',
    autor: 'Rasmus Andersson e The Inter Project Authors',
    link: 'https://github.com/rsms/inter',
    licenca: 'SIL Open Font License 1.1',
    uso: 'Texto e títulos',
  },
  {
    nome: 'JetBrains Mono',
    autor: 'JetBrains e The JetBrains Mono Project Authors',
    link: 'https://github.com/JetBrains/JetBrainsMono',
    licenca: 'SIL Open Font License 1.1',
    uso: 'Código',
  },
  {
    nome: 'Press Start 2P',
    autor: 'Cody "CodeMan38" Boisclair',
    link: 'https://fonts.google.com/specimen/Press+Start+2P',
    licenca: 'SIL Open Font License 1.1',
    uso: 'Detalhes em pixel (logo e selos)',
  },
  {
    nome: 'Orbita Pixel Acentos (derivada da Press Start 2P)',
    autor: 'Cody "CodeMan38" Boisclair; maiúsculas acentuadas redesenhadas para o Órbita',
    link: 'https://fonts.google.com/specimen/Press+Start+2P',
    licenca: 'SIL Open Font License 1.1',
    uso: 'Maiúsculas acentuadas nos selos em pixel',
  },
  {
    nome: 'Fontsource',
    autor: 'Fontsource contributors',
    link: 'https://fontsource.org',
    licenca: 'MIT (pacotes); fontes com a licença de cada uma',
    uso: 'Empacota as fontes para hospedar no próprio site',
  },
]

export const BIBLIOTECAS: Credito[] = [
  {
    nome: 'React',
    autor: 'Meta Platforms e colaboradores',
    link: 'https://react.dev',
    licenca: 'MIT',
    uso: 'Interface do site',
  },
  {
    nome: 'React Router',
    autor: 'Remix Software e colaboradores',
    link: 'https://reactrouter.com',
    licenca: 'MIT',
    uso: 'Navegação entre páginas',
  },
  {
    nome: 'supabase-js',
    autor: 'Supabase',
    link: 'https://github.com/supabase/supabase-js',
    licenca: 'MIT',
    uso: 'Login, cadastro e acesso ao banco pelo site',
  },
  {
    nome: 'Vite',
    autor: 'Evan You e colaboradores',
    link: 'https://vite.dev',
    licenca: 'MIT',
    uso: 'Compilação do site',
  },
  {
    nome: 'TypeScript',
    autor: 'Microsoft',
    link: 'https://www.typescriptlang.org',
    licenca: 'Apache 2.0',
    uso: 'Linguagem do código',
  },
  {
    nome: 'Vitest e Testing Library',
    autor: 'Vitest team; Kent C. Dodds e colaboradores',
    link: 'https://vitest.dev',
    licenca: 'MIT',
    uso: 'Testes automáticos',
  },
  {
    nome: 'jsdom',
    autor: 'Colaboradores do jsdom',
    link: 'https://github.com/jsdom/jsdom',
    licenca: 'MIT',
    uso: 'Navegador simulado nos testes',
  },
  {
    nome: 'Oxlint',
    autor: 'Boshen e colaboradores do Oxc',
    link: 'https://oxc.rs',
    licenca: 'MIT',
    uso: 'Revisão automática do código (lint)',
  },
  {
    nome: 'Playwright',
    autor: 'Microsoft',
    link: 'https://playwright.dev',
    licenca: 'Apache 2.0',
    uso: 'Testes de ponta a ponta no navegador',
  },
  {
    nome: 'Supabase CLI',
    autor: 'Supabase',
    link: 'https://github.com/supabase/cli',
    licenca: 'MIT',
    uso: 'Banco local, migrations e testes',
  },
  {
    nome: 'pgTAP',
    autor: 'David E. Wheeler e colaboradores',
    link: 'https://pgtap.org',
    licenca: 'PostgreSQL License',
    uso: 'Testes das regras do banco',
  },
  {
    nome: 'CodeMirror 6',
    autor: 'Marijn Haverbeke e colaboradores',
    link: 'https://codemirror.net',
    licenca: 'MIT',
    uso: 'Editor de código do laboratório',
  },
  {
    nome: 'three.js',
    autor: 'Mrdoob e colaboradores',
    link: 'https://threejs.org',
    licenca: 'MIT',
    uso: 'Desenho 3D do jogo de corrida (em teste)',
  },
  {
    nome: 'Pyodide',
    autor: 'Colaboradores do Pyodide',
    link: 'https://pyodide.org',
    licenca: 'Mozilla Public License 2.0',
    uso: 'Python rodando no navegador, no laboratório',
  },
]

export const ARTE: Credito[] = [
  {
    nome: 'Céu de estrelas, planeta e ícone',
    autor: 'QYUDEV.',
    link: 'https://jacobbv.github.io',
    licenca: 'Arte original do projeto',
    uso: 'Fundo, ilustração da página inicial, favicon e topo dos e-mails',
  },
  {
    nome: 'Bonecos, medalhas, patentes, moedinha e escola virtual',
    autor: 'QYUDEV.',
    link: 'https://jacobbv.github.io',
    licenca: 'Arte original do projeto',
    uso: 'Hangar, ponte, medalhas, lojinha e escola virtual',
  },
  {
    nome: 'Sprites dos jogos desenhados à mão',
    autor: 'QYUDEV., no Pixelwright (estúdio de pixel art) e por código',
    link: 'https://jacobbv.github.io',
    licenca: 'Arte original do projeto',
    uso: 'Tochas, chefão, monstros, esgoto e escada do Caça-bugs; console e infecção do Impostor; bola e bandeirinha do Futebol; luminária da escola',
  },
]

// Imagens geradas com ferramentas de IA. Não são arte original do projeto:
// o uso segue os termos de cada ferramenta (consultados em 11/12/2026).
// Detalhes e pendências em CREDITS.md, seção "Imagens geradas com IA".
export const IMAGENS_IA: Credito[] = [
  {
    nome: 'Castelo do Código (heróis, monstros, chão e fundo)',
    autor: 'Gerado com IA no Pixellab',
    link: 'https://www.pixellab.ai/termsofservice',
    licenca: 'Termos do Pixellab: quem gera é dono da imagem e pode usá-la com ou sem fins comerciais',
    uso: 'Castelo do Código e seu card na sala de jogos',
  },
  {
    nome: 'Forca (nebulosa, estação e astronauta)',
    autor: 'Gerado com IA no SpriteCook',
    link: 'https://www.spritecook.ai/terms',
    licenca: 'Termos do SpriteCook: quem gera pode usar, reproduzir e distribuir a imagem; uso comercial em todos os planos',
    uso: 'Forca e seu card na sala de jogos',
  },
  {
    nome: 'Cenários do Caça-bugs (masmorra, caverna, espaço, gelo e selva)',
    autor: 'Gerado com IA no Gemini (Google)',
    link: 'https://policies.google.com/terms',
    licenca: 'Termos do Google: o Google não reivindica a propriedade do conteúdo gerado; a imagem deve ser identificada como feita por IA',
    uso: 'Fundos e plataformas do Caça-bugs',
  },
  {
    nome: 'Campo do Futebol espacial',
    autor: 'Gerado com IA no Gemini (Google), editado no Canva',
    link: 'https://policies.google.com/terms',
    licenca: 'Termos do Google (conta pessoal, plano grátis): o Google não reivindica a propriedade do conteúdo gerado; a imagem deve ser identificada como feita por IA. O Canva foi usado só para editar',
    uso: 'Fundo do Futebol espacial (treino e ao vivo)',
  },
  {
    nome: 'Carros da corrida realista (modelos 3D, em teste)',
    autor: 'Imagens geradas com IA no Canva; 3D gerado com IA no TRELLIS.2 Turbo (Voyager, a partir do TRELLIS.2 da Microsoft)',
    link: 'https://huggingface.co/voyager-so/TRELLIS.2-Turbo',
    licenca: 'TRELLIS.2 e TRELLIS.2 Turbo: MIT. Canva: quem gera é dono da imagem e pode usá-la para qualquer fim lícito',
    uso: 'Carros do jogo de corrida (em teste), simplificados e com novas texturas',
  },
]
