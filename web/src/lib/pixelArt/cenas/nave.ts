// Desenho do Esquadrão Órbita: arte original em pixel, feita por código.
import { mira, multiplicador, NIVEIS_DA_NAVE, ONDAS, posicaoDaParte, projetar, type Estado } from '../../nave'

const W = 480
const H = 270
const C = { fundo: '#0b0e1f', casco: '#161b33', borda: '#2a3160', ciano: '#22d3ee', claro: '#a5f3fc', violeta: '#a78bfa', amarelo: '#fbbf24', rosa: '#f472b6', vinho: '#9d306e', texto: '#e5e7f5', suave: '#9ca3c7', contorno: '#1b1530' }
const sorte = (a: number, b: number) => a + Math.random() * (b - a)
const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

type Cor = string
function folha(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d') as CanvasRenderingContext2D]
}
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

/* nave do aluno; inclina de -2 (esquerda) a 2 (direita) */
function fazerNave(inc: number) {
  const [c, g] = folha(132, 72), x = 66, y = 34;
  for (const m of [-1, 1] as const) {
    const d = m * inc * 4; // a asa do lado da curva desce
    poli(g, [[x + m * 8, y - 8], [x + m * 56, y + 14 + d], [x + m * 58, y + 22 + d], [x + m * 10, y + 16]], '#46528c');
    poli(g, [[x + m * 8, y - 8], [x + m * 56, y + 14 + d], [x + m * 38, y + 12 + d * 0.7], [x + m * 8, y]], '#7886c4');
    reta(g, x + m * 22, y + 4 + d * 0.3, x + m * 48, y + 16 + d * 0.8, C.ciano);
    caixa(g, x + m * 57 - 3, y + 2 + d, 6, 22, C.suave);
    g.fillStyle = C.rosa; g.fillRect(x + m * 57 - 3, y + 5 + d, 6, 2);
    poli(g, [[x + m * 7, y - 6], [x + m * 17, y - 26 + d * 0.3], [x + m * 20, y - 24 + d * 0.3], [x + m * 13, y + 4]], '#606caa');
    poli(g, [[x + m * 4, y + 6], [x + m * 7, y + 4], [x + m * 15, y + 4], [x + m * 18, y + 9], [x + m * 18, y + 17], [x + m * 14, y + 21], [x + m * 8, y + 21], [x + m * 4, y + 16]], C.borda);
    caixa(g, x + m * 11 - 4, y + 9, 8, 8, C.ciano, '#0e7490');
    g.fillStyle = C.texto; g.fillRect(x + m * 11 - 2, y + 11, 4, 4);
  }
  poli(g, [[x - 9, y + 8], [x - 7, y - 16], [x, y - 30], [x + 7, y - 16], [x + 9, y + 8], [x, y + 14]], C.suave);
  poli(g, [[x - 2, y - 20], [x + 1, y - 27], [x + 1, y + 8], [x - 5, y + 6]], '#c3c7e0', null);
  poli(g, [[x - 4, y - 10], [x + inc, y - 22], [x + 4, y - 10], [x, y - 3]], C.ciano);
  return c;
}
function fazerDrone(cor: Cor, escuro: Cor) {
  const [c, g] = folha(72, 40), x = 36, y = 19, s = 2;
  for (const m of [-1, 1] as const) {
    poli(g, [[x + m * 4 * s, y - s], [x + m * 15 * s, y - 7 * s], [x + m * 17 * s, y + 6 * s], [x + m * 13 * s, y + 2 * s], [x + m * 4 * s, y + 3 * s]], escuro);
    reta(g, x + m * 5 * s, y, x + m * 14 * s, y - 5 * s, cor);
    caixa(g, x + m * 16 * s - 2, y - 3 * s, 4, 10 * s, cor);
  }
  poli(g, [[x - 10, y - 6], [x, y - 14], [x + 10, y - 6], [x + 10, y + 6], [x, y + 12], [x - 10, y + 6]], cor);
  poli(g, [[x - 9, y - 6], [x, y - 13], [x + 2, y - 12], [x - 7, y - 3]], '#ffffff55', null);
  caixa(g, x - 4, y - 4, 8, 6, C.amarelo); g.fillStyle = C.contorno; g.fillRect(x - 1, y - 3, 2, 4);
  return c;
}
function fazerChefe() {
  const [c, g] = folha(176, 96), x = 88, y = 46;
  poli(g, [[x - 30, y - 30], [x + 30, y - 30], [x + 46, y], [x + 30, y + 34], [x - 30, y + 34], [x - 46, y]], '#4c3a86');
  poli(g, [[x - 30, y - 30], [x + 30, y - 30], [x + 36, y - 18], [x - 36, y - 18]], C.violeta, null);
  for (const m of [-1, 1] as const) {
    poli(g, [[x + m * 40, y - 12], [x + m * 84, y - 30], [x + m * 80, y + 26], [x + m * 40, y + 12]], '#322862');
    reta(g, x + m * 46, y - 8, x + m * 78, y - 22, C.rosa);
    for (let i = 0; i < 4; i++) caixa(g, x + m * (48 + i * 8) - 1, y + 4, 3, 3, C.amarelo);
  }
  // anel com setas: o desenho do laço
  for (let a = 0; a < 60; a++) { const t = (a / 60) * 6.283; if (a % 20 > 2) { g.fillStyle = C.rosa; g.fillRect(Math.round(x + Math.cos(t) * 24) - 1, Math.round(y + 2 + Math.sin(t) * 24) - 1, 3, 3); } }
  for (let i = 0; i < 3; i++) { const t = (i / 3) * 6.283; const px = x + Math.cos(t) * 24, py = y + 2 + Math.sin(t) * 24, tx = -Math.sin(t), ty = Math.cos(t); poli(g, [[px + tx * 8, py + ty * 8], [px - ty * 6, py + tx * 6], [px + ty * 6, py - tx * 6]], C.rosa); }
  return c;
}
function fazerFundo() {
  const [c, g] = folha(W, H);
  g.fillStyle = C.fundo; g.fillRect(0, 0, W, H);
  const nebulosas: Array<[number, number, number, Cor]> = [[110, 70, 90, '#121430'], [130, 82, 60, '#19183c'], [395, 60, 80, '#18122e'], [400, 52, 45, '#24183e']]
  for (const [cx, cy, r, cor] of nebulosas) {
    g.fillStyle = cor;
    for (let y = -r / 2; y < r / 2; y++) for (let x = -r; x < r; x++) { const q = (x / r) ** 2 + (y / (r / 2)) ** 2; if (q < 0.7 || (q < 1 && (x + y) & 1)) g.fillRect(cx + x, cy + y, 1, 1); }
  }
  return c;
}
function fazerPlaneta() {
  const r = 46, [c, g] = folha(r * 2 + 64, r * 2 + 2), cx = r + 32, cy = r + 1;
  for (let y = -r; y <= r; y++) {
    const l = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -l; x <= l; x++) { const s = (x + y) / r; let cor = s < -0.5 ? '#7c5cc8' : s < 0.2 ? '#6046aa' : s < 0.8 ? '#423280' : '#2a2256'; if (((y + 200) / 7 | 0) % 3 === 0) cor = s < 0.2 ? '#54399a' : '#2e2360'; g.fillStyle = cor; g.fillRect(cx + x, cy + y, 1, 1); }
  }
  reta(g, cx - 74, cy + 17, cx + 74, cy - 17, C.amarelo); reta(g, cx - 72, cy + 19, cx + 72, cy - 14, '#b4781e');
  return c;
}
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
function sprite(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, e: number) {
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
    naves: [-2, -1, 0, 1, 2].map(fazerNave),
    drone: fazerDrone(C.rosa, C.vinho),
    zigue: fazerDrone(C.violeta, '#4c3a86'),
    chefe: fazerChefe(),
    fundo: fazerFundo(),
    planeta: fazerPlaneta(),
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
  ctx.drawImage(arte.fundo, 0, 0);
  ctx.drawImage(arte.planeta, Math.round(300 - nx * 0.08), Math.round(28 - ny * 0.06));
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
    const p = projetar(c), e = 1.7 / c.z; sprite(ctx, arte.chefe, p.x, p.y, e);
    if (c.z < 2.2) {
      const torres = c.partes.filter((q) => !q.nucleo && q.vida > 0);
      for (const q of c.partes) {
        const { x, y } = posicaoDaParte(c, q);
        if (q.nucleo) { if (!torres.length) { caixa(ctx, Math.round(x) - 6, Math.round(y) - 6, 12, 12, c.pisca > 0 ? C.texto : (agora * 4 | 0) % 2 ? C.amarelo : '#f97316'); } else caixa(ctx, Math.round(x) - 6, Math.round(y) - 6, 12, 12, C.borda); }
        else if (q.vida > 0) caixa(ctx, Math.round(x) - 7, Math.round(y) - 7, 14, 14, c.pisca > 0 ? C.texto : C.rosa);
      }
    }
  }
  for (const e of [...J.inimigos].sort((a, b) => b.z - a.z)) { const p = projetar(e); ctx.globalAlpha = e.pisca > 0 ? 0.4 : 1; sprite(ctx, e.tipo === 'zigue' ? arte.zigue : arte.drone, p.x, p.y, 2.2 / e.z); ctx.globalAlpha = 1; }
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
    for (const lado of [-11, 11]) { const l = 12 + ((agora * 30 + lado) % 5); poli(ctx, [[lado - 4, 14], [lado + 4, 14], [lado, 14 + l]], C.ciano, null); poli(ctx, [[lado - 2, 14], [lado + 2, 14], [lado, 8 + l]], C.texto, null); }
    sprite(ctx, arte.naves[Math.round(n.inc) + 2]!, 0, 2, 1); ctx.restore();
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

