// Desenho do Esquadrão Órbita. Naves, chefe e planeta: imagens de IA (SpriteCook) em
// public/sprites/nave/; fundo e estação reaproveitados da Forca. O resto é código.
import { mira, multiplicador, NIVEIS_DA_NAVE, ONDAS, posicaoDaParte, projetar, type Estado } from '../../nave'

const BASE = `${import.meta.env.BASE_URL}sprites/`
const carregar = (caminho: string) => { const i = new Image(); i.src = BASE + caminho; return i }
const pronta = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0
const C = { fundo: '#0b0e1f', casco: '#161b33', borda: '#2a3160', ciano: '#22d3ee', claro: '#a5f3fc', violeta: '#a78bfa', amarelo: '#fbbf24', rosa: '#f472b6', vinho: '#9d306e', texto: '#e5e7f5', suave: '#9ca3c7', contorno: '#1b1530' }
const sorte = (a: number, b: number) => a + Math.random() * (b - a)
const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

type Cor = string
function reta(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, cor: Cor) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy; g.fillStyle = cor;
  for (;;) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function poli(g: CanvasRenderingContext2D, pts: Array<[number, number]>, cor: Cor, borda: Cor | null = C.contorno) {
  const ys = pts.map((p) => p[1]); g.fillStyle = cor;
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const xs: number[] = [];
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]!; if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) g.fillRect(Math.round(xs[i]!), y, Math.round(xs[i + 1]!) - Math.round(xs[i]!), 1);
  }
  if (borda) pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]!; reta(g, a[0], a[1], b[0], b[1], borda); });
}
function caixa(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cor: Cor, borda: Cor = C.contorno) { g.fillStyle = borda; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = cor; g.fillRect(x, y, w, h); }

type Ctx = CanvasRenderingContext2D
function escrever(ctx: Ctx, t: string, x: number, y: number, cor: string, tam = 8, al: CanvasTextAlign = 'center') {
  ctx.font = `${tam}px 'Orbita Pixel Acentos', 'Press Start 2P', monospace`
  ctx.textAlign = al
  ctx.textBaseline = 'top'
  ctx.fillStyle = C.contorno
  ctx.fillText(t, x + 1, y + 1)
  ctx.fillStyle = cor
  ctx.fillText(t, x, y)
}
function sprite(ctx: Ctx, img: HTMLImageElement, x: number, y: number, e: number) {
  if (!pronta(img)) return
  const w = Math.round(img.width * e)
  const h = Math.round(img.height * e)
  ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h)
}
function painel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = C.borda
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = `${C.casco}ee`
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2)
  ctx.fillStyle = C.ciano
  for (const a of [x + 2, x + w - 3]) for (const b of [y + 2, y + h - 3]) ctx.fillRect(a, b, 1, 1)
}
function cantos(ctx: Ctx, x: number, y: number, r: number, cor: string) {
  ctx.fillStyle = cor
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      ctx.fillRect(Math.round(x + a * r) - (a > 0 ? 5 : 0), Math.round(y + b * r), 6, 1)
      ctx.fillRect(Math.round(x + a * r), Math.round(y + b * r) - (b > 0 ? 5 : 0), 1, 6)
    }
}

export function criarArte() {
  return {
    nave: carregar('nave/nave.png'),
    drone: carregar('nave/drone.png'),
    zigue: carregar('nave/zigue.png'),
    chefe: carregar('nave/chefe.png'),
    planeta: carregar('nave/planeta.png'),
    estacao: carregar('forca/estacao.png'),
    fundo: carregar('forca/nebulosa.png'),
    estrelas: Array.from({ length: 110 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 3 + 0.3 })),
    antes: 0,
  }
}
export type ArteDaNave = ReturnType<typeof criarArte>

export function pintar(ctx: Ctx, J: Estado, arte: ArteDaNave, calmo: boolean) {
  const nx = J.nave.x - 240, ny = J.nave.y - 190, agora = J.t;
  const dt = Math.min(0.05, Math.max(0, agora - arte.antes));
  arte.antes = agora;
  const giroEstrelas = dt * 1.1 * (J.portais ? 0.5 : 1);
  for (const s of arte.estrelas) { s.z -= giroEstrelas; if (s.z < 0.25) { s.z = 3.3; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; } }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (J.tremor > 0 && !calmo) ctx.translate(Math.round(sorte(-3, 3)), Math.round(sorte(-3, 3)));
  // A nebulosa fica escurecida para os inimigos aparecerem bem no centro.
  ctx.fillStyle = C.fundo; ctx.fillRect(0, 0, 480, 270);
  if (pronta(arte.fundo)) { ctx.globalAlpha = 0.38; ctx.drawImage(arte.fundo, 0, 0, 480, 270); ctx.globalAlpha = 1; }
  if (pronta(arte.planeta)) ctx.drawImage(arte.planeta, Math.round(318 - nx * 0.08), Math.round(40 - ny * 0.06));
  if (pronta(arte.estacao)) { ctx.globalAlpha = 0.6; ctx.drawImage(arte.estacao, Math.round(Math.min(0, -4 - nx * 0.04)), Math.round(128 - ny * 0.05), 64, 48); ctx.globalAlpha = 1; }
  for (const s of arte.estrelas) {
    const x = 240 + (s.x * 260 - nx * 0.2) / s.z, y = 112 + (s.y * 150 - ny * 0.2) / s.z;
    ctx.fillStyle = s.z < 1 ? C.texto : s.z < 2 ? C.suave : '#5a608c';
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    if (s.z < 0.9 && !calmo) reta(ctx, x, y, x + (x - 240) * 0.07, y + (y - 112) * 0.07, '#4a5896');
  }
  const P = J.portais;
  if (P) {
    for (const [lado, nome, cor] of [[-1, 'VERDADEIRO', C.ciano], [1, 'FALSO', C.violeta]] as const) {
      const p = projetar({ fx: 240 + lado * 190, fy: 165, z: P.z }), r = Math.round(100 / P.z);
      for (let i = 0; i < 40; i++) { const t = (i / 40) * 6.283 + agora * lado; ctx.fillStyle = i % 4 ? cor : C.texto; ctx.fillRect(Math.round(p.x + Math.cos(t) * r), Math.round(p.y + Math.sin(t) * r * 0.85), 3, 3); }
      if (P.z < 4.5) escrever(ctx, nome, limitar(p.x, 44, 436), p.y + r * 0.85 + 5, cor, P.z < 2.5 ? 8 : 6);
    }
    painel(ctx, 110, 34, 260, 24); escrever(ctx, P.texto, 240, 42, C.amarelo, 8);
  }
  const c = J.chefe;
  if (c && c.partes.some((q) => q.nucleo && q.vida > 0)) {
    const p = projetar(c), e = 2.3 / c.z; sprite(ctx, arte.chefe, p.x, p.y - 33 / c.z, e);
    if (c.z < 2.2) {
      const torres = c.partes.filter((q) => !q.nucleo && q.vida > 0);
      for (const q of c.partes) {
        const { x, y } = posicaoDaParte(c, q);
        // Só cantoneiras sobre os canhões e o núcleo, para a arte aparecer.
        const X = Math.round(x), Y = Math.round(y), aceso = (agora * 4 | 0) % 2
        if (q.nucleo) { if (!torres.length) cantos(ctx, X, Y, 11, c.pisca > 0 ? C.texto : aceso ? C.amarelo : '#f97316') }
        else if (q.vida > 0) cantos(ctx, X, Y, 10, c.pisca > 0 ? C.texto : C.rosa)
        else { ctx.fillStyle = '#1b1530d0'; ctx.fillRect(X - 9, Y - 7, 18, 14); ctx.fillStyle = aceso ? '#f97316' : C.amarelo; ctx.fillRect(X - 3, Y - 2, 3, 3); ctx.fillRect(X + 3, Y + 1, 2, 2) }
      }
    }
  }
  for (const e of [...J.inimigos].sort((a, b) => b.z - a.z)) { const p = projetar(e); ctx.globalAlpha = e.pisca > 0 ? 0.4 : 1; sprite(ctx, e.tipo === 'zigue' ? arte.zigue : arte.drone, p.x, p.y, 2 / e.z); ctx.globalAlpha = 1; }
  for (const i of J.itens) { const p = projetar(i), t = Math.max(7, Math.round(16 / i.z)), cor = { escudo: C.ciano, duplo: C.amarelo, missil: C.violeta }[i.tipo]; caixa(ctx, Math.round(p.x - t / 2), Math.round(p.y - t / 2), t, t, cor); escrever(ctx, { escudo: '+', duplo: '2', missil: 'F' }[i.tipo], p.x, p.y - 3, C.texto, 6); }
  for (const b of J.balas) { if (b.espera > 0) continue; const r = Math.max(2, Math.round(6 / b.z)); caixa(ctx, Math.round(b.x) - r, Math.round(b.y) - r, r * 2, r * 2, C.rosa, '#7c2457'); ctx.fillStyle = C.texto; ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2); }
  for (const r of J.raios) { const a = r.t, b = Math.min(1, r.t + 0.35), px = (k: number) => r.x0 + (r.x1 - r.x0) * k, py = (k: number) => r.y0 + (r.y1 - r.y0) * k; reta(ctx, px(a), py(a), px(b), py(b), C.claro); reta(ctx, px(a) + 1, py(a), px(b) + 1, py(b), C.ciano); }
  for (const f of J.foguetes) caixa(ctx, Math.round(f.x) - 2, Math.round(f.y) - 3, 4, 6, C.texto);
  if (J.trava) cantos(ctx, J.trava.x, J.trava.y, Math.round(limitar(J.trava.r + 4, 9, 34)), C.ciano);
  const m = mira(J), mc = J.trava ? C.amarelo : C.suave; ctx.fillStyle = mc;
  for (const [a, b, w, h] of [[-9, 0, 5, 1], [5, 0, 5, 1], [0, -9, 1, 5], [0, 5, 1, 5]] as const) ctx.fillRect(Math.round(m.x) + a, Math.round(m.y) + b, w, h);
  const n = J.nave;
  if (!(J.contagem > 0 && !J.venceu) && !(J.fim && !J.venceu)) {
    ctx.save(); ctx.translate(Math.round(n.x), Math.round(n.y));
    if (n.giro > 0) ctx.scale(Math.cos((1 - n.giro / 0.55) * 6.283), 1);
    ctx.rotate(n.inc * 0.09);
    for (const lado of [-13, 13]) { const l = 9 + ((agora * 30 + lado) % 6); poli(ctx, [[lado - 3, 33], [lado + 3, 33], [lado, 33 + l]], C.ciano, null); poli(ctx, [[lado - 1, 33], [lado + 2, 33], [lado, 29 + l]], C.texto, null); }
    sprite(ctx, arte.nave, 0, 2, 1); ctx.restore();
  }
  for (const b of J.brilhos) { ctx.fillStyle = [C.amarelo, '#f97316', C.rosa, C.claro][b.cor]!; const s = b.t > 0.3 ? 3 : 2; ctx.fillRect(Math.round(b.x), Math.round(b.y), s, s); }
  ctx.restore();

  painel(ctx, 6, 6, 104, 30); escrever(ctx, 'ESCUDO', 12, 11, C.texto, 8, 'left');
  const max = NIVEIS_DA_NAVE[J.nivel].escudo;
  for (let i = 0; i < max; i++) { ctx.fillStyle = i < J.escudo ? (J.escudo <= 3 ? C.rosa : C.ciano) : C.borda; ctx.fillRect(12 + i * (92 / max), 24, 92 / max - 2, 6); }
  painel(ctx, 384, 6, 90, 30); escrever(ctx, String(J.pontos).padStart(6, '0'), 468, 11, C.texto, 8, 'right');
  for (let i = 0; i < J.misseis; i++) caixa(ctx, 463 - i * 8, 24, 3, 7, C.violeta);
  if (J.seguidos >= 5) escrever(ctx, 'x' + multiplicador(J), 392, 24, C.amarelo, 8, 'left');
  painel(ctx, 186, 6, 108, 18); escrever(ctx, c ? 'CHEFE' : 'ONDA ' + Math.min(J.onda + 1, ONDAS.length) + '/' + ONDAS.length, 240, 11, C.amarelo);
  if (c) {
    const resta = c.partes.reduce((s, q) => s + Math.max(0, q.vida), 0);
    ctx.fillStyle = C.borda; ctx.fillRect(150, 27, 180, 5); ctx.fillStyle = C.rosa; ctx.fillRect(150, 27, Math.round(180 * resta / c.total), 5);
    escrever(ctx, 'LAÇO: ' + [1, 2, 3].map((i) => (i - 1 === c.ataque ? '>' + i : ' ' + i)).join(''), 240, 36, C.suave, 6);
  }
  ctx.globalAlpha = 0.55; painel(ctx, 6, 226, 38, 38); ctx.globalAlpha = 1;
  ctx.fillStyle = C.ciano; ctx.fillRect(24, 258, 2, 2);
  for (const e of J.inimigos) { ctx.fillStyle = C.rosa; ctx.fillRect(Math.round(limitar(25 + (e.fx - 240) / 16, 8, 41)), Math.round(limitar(258 - e.z * 4.2, 228, 260)), 2, 2); }
  if (J.tAviso > 0 && J.aviso) escrever(ctx, J.aviso, 240, 66 + (J.portais ? 4 : 0), J.aviso.startsWith('ERA') ? C.rosa : C.claro, 10);
}

