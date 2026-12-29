// Painel da corrida: velocímetro e conta-giros de ponteiro, com luzes que chamam a troca de marcha.
import { RPM_MAX, RPM_MIN, zonaDaTroca, type Carro } from './fisica'

const TOPO = 280
const GIROS = 8
const INICIO = -135
const ARCO = 270
const LUZES = 10

const em = (x: number, y: number, r: number, graus: number) => {
  const a = ((graus - 90) * Math.PI) / 180
  return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`
}
const arco = (x: number, y: number, r: number, de: number, ate: number) => `M${em(x, y, r, de)}A${r} ${r} 0 ${ate - de > 180 ? 1 : 0} 1 ${em(x, y, r, ate)}`
const giroDe = (rpm: number) => INICIO + (rpm / (GIROS * 1000)) * ARCO

function relogio(x: number, y: number, r: number, passos: number, porNumero: number, numero: (i: number) => string, letra: number) {
  let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#aro)"/><circle cx="${x}" cy="${y}" r="${r - 4}" fill="url(#fundo)"/>`
  for (let i = 0; i <= passos; i++) {
    const g = INICIO + (i / passos) * ARCO
    const grande = i % porNumero === 0
    s += `<path d="M${em(x, y, r - 8, g)}L${em(x, y, r - (grande ? 17 : 12), g)}" stroke="${grande ? '#f1f4ff' : '#7f89ad'}" stroke-width="${grande ? 2.4 : 1.2}"/>`
    if (grande) {
      const [tx, ty] = em(x, y, r - 17 - letra * 0.85, g).split(' ')
      s += `<text x="${tx}" y="${ty}" font-size="${letra}" fill="#dfe5fa">${numero(i / porNumero)}</text>`
    }
  }
  return s
}
const ponteiro = (id: string, x: number, y: number, r: number) =>
  `<g id="${id}"><path d="M${x - 2.6} ${y + r * 0.2}L${x - 0.8} ${y - r * 0.8}H${x + 0.8}L${x + 2.6} ${y + r * 0.2}Z" fill="#ff4d3d"/></g><circle cx="${x}" cy="${y}" r="${r * 0.13}" fill="#1c2138" stroke="#4a5273" stroke-width="1.5"/>`

export function criarPainel(svg: HTMLElement) {
  const [vx, vy, vr] = [214, 122, 98]
  const [gx, gy, gr] = [72, 146, 70]
  svg.innerHTML = `<defs>
    <linearGradient id="aro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9d0e6"/><stop offset=".45" stop-color="#3a415e"/><stop offset="1" stop-color="#8b94b5"/></linearGradient>
    <radialGradient id="fundo"><stop offset="0" stop-color="#1a203a"/><stop offset="1" stop-color="#070915"/></radialGradient></defs>
    ${relogio(vx, vy, vr, 28, 4, (i) => String(i * 40), 13)}
    <text id="velocidade" x="${vx}" y="${vy + 46}" font-size="32" font-weight="700" fill="#fff">0</text><text x="${vx}" y="${vy + 68}" font-size="10" fill="#9ca3c7">km/h</text>
    ${ponteiro('agulhaDaVelocidade', vx, vy, vr)}
    ${relogio(gx, gy, gr, GIROS * 2, 2, String, 12)}
    <path id="zonaDaTroca" stroke="#4ade80" stroke-width="5" fill="none"/>
    <path d="${arco(gx, gy, gr - 9, giroDe(RPM_MAX - 60), giroDe(GIROS * 1000))}" stroke="#ef4444" stroke-width="5" fill="none"/>
    ${ponteiro('agulhaDoGiro', gx, gy, gr)}
    <text id="marcha" x="${gx}" y="${gy + 36}" font-size="28" font-weight="800" fill="#fbbf24">1</text><text x="${gx}" y="${gy + 57}" font-size="8" fill="#9ca3c7">x1000 rpm</text>
    ${Array.from({ length: LUZES }, (_, i) => `<circle class="luz" cx="${18 + i * 12}" cy="58" r="4.4"/>`).join('')}`
  const parte = (id: string) => svg.querySelector<SVGElement>(`#${id}`)!
  const [agulhaV, agulhaG, velocidade, marcha, zona] = ['agulhaDaVelocidade', 'agulhaDoGiro', 'velocidade', 'marcha', 'zonaDaTroca'].map(parte) as [SVGElement, SVGElement, SVGElement, SVGElement, SVGElement]
  const luzes = [...svg.querySelectorAll<SVGElement>('.luz')]
  let v = 0
  let g = RPM_MIN
  let zonaAntes = ''
  return (c: Carro, dt: number, rpm = c.rpm) => {
    const km = Math.abs(c.u) * 3.6
    // Ponteiro de verdade tem peso: chega um instante depois
    v += (km - v) * Math.min(1, dt * 14)
    g += (rpm - g) * Math.min(1, dt * 22)
    agulhaV.setAttribute('transform', `rotate(${(INICIO + (Math.min(v, TOPO) / TOPO) * ARCO).toFixed(2)} ${vx} ${vy})`)
    agulhaG.setAttribute('transform', `rotate(${giroDe(g).toFixed(2)} ${gx} ${gy})`)
    velocidade.textContent = String(Math.round(km))
    marcha.textContent = c.marcha < 0 ? 'R' : String(c.marcha)
    const [de, ate] = zonaDaTroca(c)
    const chave = c.manual && c.marcha > 0 && c.marcha < c.jeito.marchas.length ? String(c.marcha) : ''
    if (chave !== zonaAntes) {
      zona.setAttribute('d', chave ? arco(gx, gy, gr - 9, giroDe(RPM_MIN + de * (RPM_MAX - RPM_MIN)), giroDe(RPM_MIN + ate * (RPM_MAX - RPM_MIN))) : '')
      zonaAntes = chave
    }
    const acesas = luzesDaTroca(c, LUZES, rpm)
    luzes.forEach((l, i) => l.setAttribute('fill', i < acesas.quantas ? acesas.cor : '#262d4a'))
  }
}

/** Quantas luzes acender e de que cor: amarelo chegando, verde na hora certa, vermelho passou. */
export function luzesDaTroca(c: Carro, total: number, rpm = c.rpm) {
  const giro = (rpm - RPM_MIN) / (RPM_MAX - RPM_MIN)
  const [de, ate] = zonaDaTroca(c)
  const ultima = c.marcha < 0 || c.marcha === c.jeito.marchas.length
  if (!ultima && giro >= ate) return { quantas: total, cor: '#ef4444' }
  if (!ultima && giro >= de) return { quantas: total, cor: '#4ade80' }
  return { quantas: Math.max(0, Math.min(total - 1, Math.floor(((giro - de + 0.4) / 0.4) * total))), cor: '#fbbf24' }
}
