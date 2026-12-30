"""Prepara um carro 3D para a corrida realista.

Uso, dentro de web/: python scripts/carros-realistas.py <nome> <modelo.glb>
Precisa de: numpy, scipy, pillow, xatlas, meshoptimizer.

O modelo original tem uns 300 mil triangulos e 14 MB. Este programa:
1. tira as rodas (sao pecas soltas) e guarda so o lugar e o tamanho: o jogo desenha as suas;
2. joga fora o que nao se ve de fora;
3. corta o carro ao meio (o jogo espelha) e simplifica em duas versoes, perto e longe;
4. refaz as texturas: cor, material (pintura, aspereza, metal) e relevo (dois eixos e frestas).
O resultado vai para src/corrida/carros/<nome>.bin.
"""

import json, struct, io, numpy as np
from PIL import Image

COMP = {'esportivo': 4.5, 'gt': 4.75, 'hatch': 4.3, 'prototipo': 5.0, 'suv': 4.6, 'seda': 4.85}


def ler(nome):
    b = open(ORIGEM, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    B = b[28 + n :]

    def bv(i):
        v = j['bufferViews'][i]
        o = v.get('byteOffset', 0)
        return B[o : o + v['byteLength']]

    def ac(i):
        a = j['accessors'][i]
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        t = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]
        return np.frombuffer(bv(a['bufferView']), t, a['count'] * k, a.get('byteOffset', 0)).reshape(-1, k)

    p = j['meshes'][0]['primitives'][0]
    A = p['attributes']
    P = ac(A['POSITION']).astype(float)
    N = ac(A['NORMAL']).astype(float)
    U = ac(A['TEXCOORD_0']).astype(float)
    F = ac(p['indices']).reshape(-1, 3).astype(np.int64)
    T = [np.array(Image.open(io.BytesIO(bv(i['bufferView']))).convert('RGB')) for i in j['images']]
    s = COMP[nome] / np.ptp(P[:, 2])
    P = P * s
    P[:, 1] -= P[:, 1].min()
    P[:, 2] -= (P[:, 2].max() + P[:, 2].min()) / 2
    P[:, 0] -= (np.quantile(P[:, 0], 0.001) + np.quantile(P[:, 0], 0.999)) / 2
    return P, N, U, F, T


def amostrar(P, N, U, F, T, n=4000000, seed=0):
    r = np.random.default_rng(seed)
    a = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    A = np.linalg.norm(a, axis=1)
    c = np.cumsum(A)
    f = np.searchsorted(c, (np.arange(n) + r.random(n)) / n * c[-1]).clip(0, len(F) - 1)
    u = r.random((n, 2))
    m = u.sum(1) > 1
    u[m] = 1 - u[m]
    w = np.c_[1 - u.sum(1), u][..., None]
    G = F[f]
    p = (P[G] * w).sum(1)
    q = (N[G] * w).sum(1)
    q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9
    t = (U[G] * w).sum(1)
    h = T[0].shape[0]
    x = (t[:, 0] * h).astype(int).clip(0, h - 1)
    y = (t[:, 1] * h).astype(int).clip(0, h - 1)
    return p.astype('f4'), q.astype('f4'), T[0][y, x], T[1][y, x]


import sys, time, xatlas, meshoptimizer as mo
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import ctypes as C_
from meshoptimizer import simplifier as _s

_u, _f, _z = C_.POINTER(C_.c_uint), C_.POINTER(C_.c_float), C_.c_size_t
_s.lib.meshopt_simplifyWithAttributes.argtypes = [
    _u,
    _u,
    _z,
    _f,
    _z,
    _z,
    _f,
    _z,
    _f,
    _z,
    C_.POINTER(C_.c_ubyte),
    _z,
    C_.c_float,
    C_.c_uint,
    _f,
]
_s.lib.meshopt_simplifyWithAttributes.restype = _z
nome, ORIGEM = sys.argv[1:3]
t0 = time.time()
# matiz da pintura (graus), folga, saturacao minima
TINTA = {
    'esportivo': (220, 30, 0.45, 0.3),
    'gt': (355, 24, 0.22, 0.05),
    'hatch': (52, 20, 0.38, 0.16),
    'suv': (0, 18, 0.5, 0.3),
    # A imagem do seda era cinza: a lataria foi pintada de azul antes de virar 3D, para dar para separar a tinta
    'seda': (218, 24, 0.45, 0.25),
    # Branco e verde ao mesmo tempo: o jogo refaz a pintura
    'prototipo': (130, 40, 0.4, 0.12),
}
LADO = {'esportivo': -1, 'gt': -1, 'hatch': -1}
# Rodas que vieram grudadas no carro: centro, raio e quanto estao viradas (graus)
GRUDADAS = {
    'prototipo': [((0.9, 0.43, 1.35), 0.41, 0), ((0.9, 0.42, -1.58), 0.415, 0)],
    'suv': [((0.87, 0.43, 1.42), 0.44, 14.7), ((0.85, 0.43, -1.37), 0.435, 0)],
}
# Carros com a divisa entre tinta e preto serrilhada na imagem, e o alcance do alisado (metros)
DIVISA_LISA = {'suv': 0.026, 'prototipo': 0.014}
P, N, U, F, T = ler(nome)
# O carro e feito com uma metade espelhada: metade do arquivo e o dobro do detalhe. Lado escolhido: o mais nitido
if LADO.get(nome, 1) < 0:
    P[:, 0] *= -1
    N[:, 0] *= -1
    F = F[:, ::-1].copy()
_, w = np.unique(np.round(P, 6), axis=0, return_inverse=True)
w = w.ravel()
G = w[F]
m = w.max() + 1
k, l = connected_components(
    coo_matrix((np.ones(len(G) * 2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (m, m)), directed=False
)
L = l[w]
LF = L[F[:, 0]]
ct = np.bincount(LF, minlength=k)
rodas = []
corpo = np.ones(len(F), bool)
for c in np.argsort(-ct)[:14]:
    q = P[L == c]
    a, b = q.min(0), q.max(0)
    d = b - a
    if 0.55 < d[1] < 1 and a[1] < 0.08 and d[0] < 0.65 and 0.55 < d[2] < 1:
        rodas.append((c, (a + b) / 2, d))
        corpo &= LF != c
for (x, y, z), raio_, vira in GRUDADAS.get(nome, []):
    for lado in (1, -1):
        eixo_ = np.array([np.cos(np.radians(vira)), 0, lado * np.sin(np.radians(vira))])
        q = P[F].mean(1) - [x * lado, y, z]
        ao_longo = q @ eixo_
        corpo &= ~((np.sqrt(np.maximum((q**2).sum(1) - ao_longo**2, 0)) < raio_ + (0.05 if nome == 'suv' else 0.02)) & (np.abs(ao_longo) < (0.52 if nome == 'suv' else 0.34)))
        rodas.append((-1, np.array([x * lado, y, z]), np.array([0.3, raio_ * 2, raio_ * 2])))
print(nome, 'rodas', [(r[1].round(2).tolist(), r[2].round(2).tolist()) for r in rodas])
# pedacos soltos dentro do cilindro das rodas (disco, parafuso) saem junto
for c in np.argsort(-ct):
    if ct[c] == 0 or any(c == r[0] for r in rodas):
        continue
    q = P[L == c].mean(0)
    for r in rodas:
        if np.hypot(q[1] - r[1][1], q[2] - r[1][2]) < 0.36 and abs(q[0] - r[1][0]) < 0.3 and ct[c] < 5000:
            corpo &= LF != c


def visiveis(sel):
    F0 = F[sel]
    r = np.random.default_rng(1)
    a = np.cross(P[F0[:, 1]] - P[F0[:, 0]], P[F0[:, 2]] - P[F0[:, 0]])
    A = np.linalg.norm(a, axis=1)
    c = np.cumsum(A)
    n = 3000000
    f = np.searchsorted(c, (np.arange(n) + 0.5) / n * c[-1]).clip(0, len(F0) - 1)
    f = np.r_[f, np.arange(len(F0))]
    u = r.random((len(f), 2))
    k = u.sum(1) > 1
    u[k] = 1 - u[k]
    u[n:] = 1 / 3
    p = ((P[F0[f]]) * np.c_[1 - u.sum(1), u][..., None]).sum(1).astype('f4')
    nr = (a / (A[:, None] + 1e-12)).astype('f4')[f]
    vis = np.zeros(len(F0), bool)
    px = 0.016
    for el, q in ((-6, 16), (12, 20), (35, 16), (60, 8), (88, 1)):
        for az in np.arange(q) / q * 2 * np.pi + el:
            e = np.radians(el)
            d = np.float32([np.cos(e) * np.sin(az), np.sin(e), np.cos(e) * np.cos(az)])
            l = np.cross([0, 1, 0], d)
            l /= np.linalg.norm(l)
            h = np.cross(d, l)
            z = p @ d
            x = ((p @ l.astype('f4') + 3.2) / px).astype('i4')
            y = ((p @ h.astype('f4') + 3.2) / px).astype('i4')
            t = int(6.4 / px)
            id_ = y * t + x
            b = np.full(t * t, -9, 'f4')
            np.maximum.at(b, id_, z)
            vis[f[(z > b[id_] - 0.02) & (nr @ d > 0.08)]] = True
    # mais um anel de vizinhos, para nao abrir frestas
    for _ in range(1):
        vt = np.zeros(m, bool)
        vt[w[F0[vis]]] = True
        vis |= vt[w[F0]].any(1)
    c_ = P[F0].mean(1)
    vis &= ~((a[:, 1] / (A + 1e-12) < -0.6) & (c_[:, 1] < 0.35))
    s = sel.copy()
    s[np.flatnonzero(sel)[~vis]] = False
    print('  visivel', round(vis.mean(), 2), round(time.time() - t0), 's')
    return s


def tinta(c):
    c = c.astype('f4') / 255
    M = c.max(1)
    m = c.min(1)
    d = M - m + 1e-6
    s = d / (M + 1e-6)
    h = (
        np.where(
            M == c[:, 0],
            ((c[:, 1] - c[:, 2]) / d) % 6,
            np.where(M == c[:, 1], (c[:, 2] - c[:, 0]) / d + 2, (c[:, 0] - c[:, 1]) / d + 4),
        )
        * 60
    )
    return h, s, M


def e_tinta(c):
    H, tol, sm, bm = TINTA[nome]
    h, s, M = tinta(c)
    pt = (np.abs((h - H + 180) % 360 - 180) < tol) & (s > sm) & (M > bm)
    return pt | ((s < 0.2) & (M > 0.55)) if nome == 'prototipo' else pt


def rasterizar(uv, tri, tam):
    tt = np.full((tam, tam), -1, 'i4')
    bc = np.zeros((tam, tam, 3), 'f4')
    X = uv * tam - 0.5
    for borda in (1.6, 0):  # primeiro com sobra, depois exato
        for i, t in enumerate(tri):
            a, b, c = X[t]
            x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - borda).astype(int).clip(0)
            x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + borda).astype(int).clip(max=tam - 1)
            if x1 < x0 or y1 < y0:
                continue
            D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(D) < 1e-9:
                continue
            yy, xx = np.mgrid[y0 : y1 + 1, x0 : x1 + 1]
            u = ((xx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (yy - a[1])) / D
            v = ((b[0] - a[0]) * (yy - a[1]) - (xx - a[0]) * (b[1] - a[1])) / D
            z = 1 - u - v
            if borda:
                e = lambda p, q, r: abs(D) / max(np.hypot(*(q - r)), 1e-6)
                ok = (z > -borda / e(a, b, c)) & (u > -borda / e(b, a, c)) & (v > -borda / e(c, a, b))
            else:
                ok = (z >= -1e-4) & (u >= -1e-4) & (v >= -1e-4)
            s = np.s_[y0 : y1 + 1, x0 : x1 + 1]
            tt[s][ok] = i
            bc[s][ok] = np.stack([z, u, v], -1)[ok]
    return tt, bc


def metade(p, f):
    """Corta em x=0 e fica com o lado de x positivo."""
    p = p.copy()
    p[np.abs(p[:, 0]) < 0.0015, 0] = 0
    d = p[:, 0] >= 0
    n = d[f].sum(1)
    sai = [f[n == 3]]
    pts = [p]
    prox = len(p)
    meio = {}

    def corte(a, b):
        nonlocal prox
        k = (min(a, b), max(a, b))
        if k not in meio:
            t = p[a, 0] / (p[a, 0] - p[b, 0])
            q = p[a] + (p[b] - p[a]) * t
            q[0] = 0
            pts.append(q[None])
            meio[k] = prox
            prox += 1
        return meio[k]

    ex = []
    for t in f[(n > 0) & (n < 3)]:
        r = []
        for k in range(3):
            a, b = int(t[k]), int(t[(k + 1) % 3])
            if d[a]:
                r.append(a)
            if d[a] != d[b] and p[a, 0] != 0 and p[b, 0] != 0:
                r.append(corte(a, b))
        ex += [[r[0], r[k], r[k + 1]] for k in range(1, len(r) - 1)]
    P_ = np.concatenate(pts)
    f = np.concatenate([sai[0], np.array(ex, 'u4').reshape(-1, 3)])
    u, f = np.unique(f, return_inverse=True)
    return P_[u].astype('f4'), f.reshape(-1, 3).astype('u4')


def cartear(pp, g, nn, tx):
    at = xatlas.Atlas()
    at.add_mesh(pp, g.astype('u4'), nn)
    co = xatlas.ChartOptions()
    co.max_cost = 8.0
    co.normal_seam_weight = 1.0
    po = xatlas.PackOptions()
    po.resolution = tx
    po.padding = 3
    po.bilinear = True
    at.generate(co, po)
    vm, gi, uv = at[0]
    uv = uv.astype('f8')
    uv /= uv.max(0) / (1 - 2 / tx)
    return vm, gi, uv, at.chart_count


def projetar(pp, g, nn, tx, longe):
    """Fotografa a carroceria de lado, de cima, de frente e de tras; o que uma foto esconde vai para um canto."""
    fn = np.cross(pp[g[:, 1]] - pp[g[:, 0]], pp[g[:, 2]] - pp[g[:, 0]])
    A = np.linalg.norm(fn, axis=1)
    fn /= A[:, None] + 1e-12
    ar = np.sort(np.c_[g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 0]]].reshape(-1, 2), axis=1)
    ch = ar[:, 0].astype('i8') * len(pp) + ar[:, 1]
    o = np.argsort(ch)
    ig = np.flatnonzero(ch[o][1:] == ch[o][:-1])
    viz = np.c_[o[ig] // 3, o[ig + 1] // 3]
    q = fn * A[:, None]
    for _ in range(3):
        r = q.copy()
        np.add.at(r, viz[:, 0], q[viz[:, 1]] * 0.5)
        np.add.at(r, viz[:, 1], q[viz[:, 0]] * 0.5)
        q = r
    q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-12
    q = q * 0.5 + fn * 0.5
    dr = np.stack([q[:, 0], q[:, 1], q[:, 2], -q[:, 2]], 1).argmax(1)
    cos = np.stack([fn[:, 0], fn[:, 1], fn[:, 2], -fn[:, 2]], 1)[np.arange(len(g)), dr]
    mn, mx = pp.min(0), pp.max(0)
    L, H, W = mx[2] - mn[2], mx[1] - mn[1], mx[0]
    e = min((tx - 4) / L, (tx - 16) / (H * 2 + W) * 1.0)
    mg = 3

    def uvd(v, k):
        x, y, z = v[:, 0], mx[1] - v[:, 1], v[:, 2] - mn[2]
        if k == 0:
            return np.c_[z * e + 2, y * e + mg]
        if k == 1:
            return np.c_[z * e + 2, x * e + H * e + 3 * mg]
        return np.c_[x * e + 2, y * e + (H + W) * e + (5 if k == 2 else 0) * mg] + (
            [0, 0] if k == 2 else [W * e + 3 * mg, 2 * mg + 3 * mg]
        )

    dono = dr.copy()
    if not longe:
        for k, ei in enumerate((0, 1, 2, 2)):
            t = np.flatnonzero(dr == k)
            UV = uvd(pp, k)
            UV = UV - UV.min(0)
            tam = int(UV.max() / 2) + 4
            zb = np.full((tam, tam), -9.0)
            s = -1 if k == 3 else 1
            cel = []
            for i in t:
                a = UV[g[i]] / 2
                x0, y0 = np.floor(a.min(0)).astype(int)
                x1, y1 = np.ceil(a.max(0)).astype(int)
                yy, xx = np.mgrid[y0 : y1 + 1, x0 : x1 + 1]
                D = (a[1, 0] - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (a[1, 1] - a[0, 1])
                if abs(D) < 1e-9:
                    cel.append(None)
                    continue
                u = ((xx - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (yy - a[0, 1])) / D
                v = ((a[1, 0] - a[0, 0]) * (yy - a[0, 1]) - (xx - a[0, 0]) * (a[1, 1] - a[0, 1])) / D
                ok = (u >= 0) & (v >= 0) & (u + v <= 1)
                z = s * (pp[g[i, 0], ei] * (1 - u - v) + pp[g[i, 1], ei] * u + pp[g[i, 2], ei] * v)[ok]
                c = (yy[ok], xx[ok])
                np.maximum.at(zb, c, z)
                cel.append((c, z))
            for i, c in zip(t, cel):
                if c is None or (len(c[1]) and (c[1] >= zb[c[0]] - 0.015).mean() < 0.93):
                    dono[i] = 9
        dono[(cos < 0.33) & (dono < 9)] = 9
    vm = []
    gi = np.zeros_like(g)
    uv = []
    n0 = 0
    for k in range(4):
        t = np.flatnonzero(dono == k)
        if not len(t):
            continue
        u, i = np.unique(g[t], return_inverse=True)
        gi[t] = i.reshape(-1, 3) + n0
        vm.append(u)
        uv.append(uvd(pp[u], k) / tx)
        n0 += len(u)
    t = np.flatnonzero(dono == 9)
    if len(t):
        x0 = (2 * W * e + 8 * mg) / tx
        y0 = ((H + W) * e + 5 * mg + 3) / tx
        u, i = np.unique(g[t], return_inverse=True)
        v2, g2, uv2, nc = cartear(pp[u], i.reshape(-1, 3), nn[u], int(tx * (1.994 - x0 - y0) / 2))
        uv.append(uv2 * [0.997 - x0, 0.997 - y0] + [x0, y0])
        gi[t] = g2 + n0
        vm.append(u[v2])
        print('   canto:', len(t), 'tri', nc, 'cartas, area', round(A[t].sum() / A.sum(), 2), 'texel mm', round(1000 / e, 1))
    return np.concatenate(vm), gi, np.concatenate(uv)


def media(v, i, w):
    r = np.zeros((len(i),) + v.shape[1:], 'f4')
    for a in range(0, len(i), 200000):
        s = np.s_[a : a + 200000]
        r[s] = (v[i[s]] * w[s].reshape(w[s].shape + (1,) * (v.ndim - 1))).sum(1) / np.maximum(w[s].sum(1), 1e-6).reshape((-1,) + (1,) * (v.ndim - 1))
    return r


def alisar(s4, pintou):
    """Lataria lisa: tira o amassado miudo do relevo e o serrilhado das divisas, sem perder vincos nem frestas compridas."""
    p, q, c = s4[0][::8], s4[1][::8], s4[2][::8].astype('f4')
    arv = cKDTree(p)
    d, i = arv.query(p, k=28, workers=-1)
    junto = (np.einsum('nkj,nj->nk', q[i], q) > 0.3).astype('f4')
    junto[:, 0] = 1
    m = pintou[::8].astype('f4')
    # ilhas pequenas de um lado ou do outro sao sujeira da textura
    largo = media(m, i, junto) > 0.5
    li = np.repeat(np.arange(len(p)), i.shape[1])
    lig = (d < 0.016) & (junto > 0) & (largo[i] == largo[:, None])
    k, l = connected_components(coo_matrix((np.ones(lig.sum()), (li[lig.ravel()], i[lig])), (len(p),) * 2), directed=False)
    largo ^= np.bincount(l, minlength=k)[l] < 320
    miolo = media(largo.astype('f4'), i, junto)
    # bem dentro da pintura ou bem fora dela nao ha duvida; so a divisa usa a textura original
    campo = np.where(miolo > 0.93, 1, np.where(miolo < 0.07, 0, -1)).astype('f4')
    # relevo: alisa em pontos mais espacados, para alcancar uns 10 cm, e so entre vizinhos quase paralelos
    pg, ng = p[::6], q[::6]
    ag = cKDTree(pg)
    _, ig_ = ag.query(pg, k=28, workers=-1)
    for _ in range(7):
        ng = media(ng, ig_, np.maximum(np.einsum('nkj,nj->nk', ng[ig_], ng) - 0.95, 0) + 1e-5)
        ng /= np.linalg.norm(ng, axis=1, keepdims=True) + 1e-9
    for _ in range(3):  # sem o chuvisco de pontos soltos
        q = media(q, i, np.maximum(np.einsum('nkj,nj->nk', q[i], q) - 0.2, 0) + 1e-3)
        q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9
    dg, jg = ag.query(p, k=14, workers=-1)
    n = media(ng, jg, np.exp(-((dg / 0.02) ** 2)) * np.maximum(np.einsum('nkj,nj->nk', ng[jg], q) - 0.6, 0) + 1e-6)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    # so onde a chapa e mesmo lisa: perto de vinco e de fresta fica o relevo original
    desvio = np.degrees(np.arccos((n * q).sum(1).clip(-1, 1)))
    liso = media((desvio < np.where((m < 0.5) & (c.max(1) < 60), 28, 11)).astype('f4'), i, junto)
    liso = media((liso > 0.96).astype('f4'), i, junto)
    cor = media(c, i, junto * (m[i] < 0.5) + 1e-6)
    return arv, q, campo, n, cor, liso, m


def alisar_divisa(mask, ps, ns, ok, alcance):
    """Media pela distancia de verdade, pixel a pixel: a divisa perde o serrilhado e as ondas."""
    M = np.zeros(ok.shape, 'f4')
    p = np.full(ok.shape + (3,), 99, 'f4')
    n = np.zeros(ok.shape + (3,), 'f4')
    M[ok], p[ok], n[ok] = mask, ps, ns
    soma, peso = np.zeros_like(M), np.full_like(M, 1e-6)
    for dy in range(-12, 13, 2):
        for dx in range(-12, 13, 2):
            v = lambda a: np.roll(a, (dy, dx), (0, 1))
            d = ((v(p) - p) ** 2).sum(-1)
            g = np.exp(-d / (2 * alcance**2)) * ((v(n) * n).sum(-1) > 0.3)
            soma += v(M) * g
            peso += g
    return ((soma / peso - 0.5) * 2 + 0.5).clip(0, 1)[ok]


def preparar(sel, P, meta, tam, dens, ehcorpo, centro=None):
    F0 = F[sel]
    us, inv = np.unique(w[F0], return_inverse=True)
    f = inv.reshape(-1, 3).astype('u4')
    prim = np.zeros(m, int)
    prim[w] = np.arange(len(w))
    p = P[prim[us]].astype('f4')
    if ehcorpo:
        p, f = metade(p, f)
    fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    n = np.zeros_like(p)
    for j in range(3):
        np.add.at(n, f[:, j], fn)
    if ehcorpo:
        n[p[:, 0] < 1e-5, 0] = 0
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    s4 = amostrar(P, N, U, F0, T, dens)
    # Dentro da caixa da roda grudada e tudo preto: sobra de tinta ali apareceria pelo vao
    for (x, y, z), raio_, _ in GRUDADAS.get(nome, []):
        fundo = (np.hypot(s4[0][:, 1] - y, s4[0][:, 2] - z) < raio_ + 0.12) & (np.abs(s4[0][:, 0]) < x - 0.06)
        s4[2][fundo] = 10
    arv = cKDTree(s4[0])
    if ehcorpo and nome in TINTA:
        pintou = e_tinta(s4[2])
        liso = alisar(s4, pintou)
    res = []
    # cor por vertice: a simplificacao respeita as divisas de cor
    _, ii = arv.query(p, k=4, workers=-1)
    cv = (s4[2][ii].astype('f4').mean(1) / 255).astype('f4')
    for alvo, tx in zip(meta, tam):
        d = np.zeros(f.size, 'u4')
        at = np.ascontiguousarray(np.c_[n, cv].astype('f4'))
        q = mo.simplify_with_attributes(
            d,
            np.ascontiguousarray(f.ravel()),
            p,
            at,
            np.float32([0.25] * 3 + [0.35] * 3),
            target_index_count=alvo * 3,
            target_error=0.05,
            options=0,
        )
        q = q[0] if isinstance(q, tuple) else q
        if q > alvo * 4:  # peca pequena e distante: vale mais a contagem que a borda exata
            d = np.zeros(f.size, 'u4')
            q = mo.simplify_sloppy(d, np.ascontiguousarray(f.ravel()), p, target_index_count=alvo * 3, target_error=0.3)
        g = d[:q].reshape(-1, 3)
        uu, g = np.unique(g, return_inverse=True)
        g = g.reshape(-1, 3)
        pp = p[uu]
        fn = np.cross(pp[g[:, 1]] - pp[g[:, 0]], pp[g[:, 2]] - pp[g[:, 0]])
        nn = n[uu]
        if ehcorpo and nome in TINTA:
            # a normal de cada ponto tambem vem da lataria lisa
            dl, il = liso[0].query(pp, k=12, workers=-1)
            s_ = media(liso[3], il, np.maximum(np.einsum('nkj,nj->nk', liso[3][il], nn) - 0.3, 0) + 1e-6)
            s_ /= np.linalg.norm(s_, axis=1, keepdims=True) + 1e-9
            pl = media(liso[5], il, np.ones(il.shape))[:, None]
            nn = nn * (1 - pl) + s_ * pl
            nn = (nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9)).astype('f4')
            nn[pp[:, 0] < 1e-5, 0] = 0
        if ehcorpo:
            if res:  # a forma de longe usa as texturas da de perto
                vm, gi, uv = projetar(pp, g, nn, tx, True)
                res.append(dict(p=pp[vm], n=nn[vm], uv=uv, i=gi))
                print(' ', alvo, '->', len(gi), 'tri', len(vm), 'vert')
                continue
            vm, gi, uv = projetar(pp, g, nn, tx, False)
            pv, nv = pp[vm], nn[vm]
            cartas = 0
        else:
            vm, gi, uv, cartas = cartear(pp, g, nn, tx)
            pv, nv = pp[vm], nn[vm]
        tt, bc = rasterizar(uv, gi, tx)
        ok = tt >= 0
        tg = gi[tt[ok]]
        b = bc[ok][..., None]
        ps = (pv[tg] * b).sum(1)
        ns = (nv[tg] * b).sum(1)
        ns /= np.linalg.norm(ns, axis=1, keepdims=True) + 1e-9
        dist, ix = arv.query(ps, k=12, workers=-1)
        sn = s4[1][ix]
        bom = (sn * ns[:, None]).sum(-1) > 0.2
        peso = np.where(bom, 1 / (dist + 0.002), 1e-4)[..., None]
        peso /= peso.sum(1, keepdims=True)
        cor = (s4[2][ix] * peso).sum(1)
        mr = (s4[3][ix] * peso).sum(1)
        hn = (sn * peso).sum(1)
        hn /= np.linalg.norm(hn, axis=1, keepdims=True) + 1e-9
        mask = np.zeros(len(cor))
        kk = np.ones(len(cor))
        if ehcorpo and nome in TINTA:
            pt = e_tinta(s4[2][ix].reshape(-1, 3)).reshape(ix.shape)
            mask = (pt[..., None] * peso).sum(1)[:, 0]
            lum = (s4[2][ix] * pt[..., None] * peso).sum(1) @ [0.3, 0.59, 0.11] / np.maximum(mask, 1e-3)
            md = np.median(lum[mask > 0.9])
            kk = np.where((mask > 0.02) & (nome != 'prototipo'), np.clip((lum / md - 0.25) / 0.45, 0.75, 1), 1)
            # a cor sem pintura vem so das amostras sem pintura
            pn = np.where(pt[..., None], 0, peso)
            sn_ = pn.sum(1)
            cor = np.where(sn_ > 0.3, (s4[2][ix] * pn).sum(1) / np.maximum(sn_, 1e-3), -1)
            # campo suave: o jogo corta no meio dele e a divisa sai limpa em qualquer distancia
            av, aq, campo, an, ac_, plano, cru = liso
            dl, il = av.query(ps, k=8, workers=-1)
            pl = np.exp(-((dl / 0.008) ** 2)) * (np.einsum('nkj,nj->nk', aq[il], ns) > 0.2) + 1e-6
            certo = media((campo >= 0).astype('f4'), il, pl)
            mask = (mask * 0.35 + 0.65 * media(cru, il, pl)) * (1 - certo) + media(np.maximum(campo, 0), il, pl)
            if nome in DIVISA_LISA:
                mask = alisar_divisa(mask, ps, ns, ok, DIVISA_LISA[nome])
            wide = media(ac_, il, pl)
            preto = (wide.max(1) < 70)[:, None] & (cor[:, :1] >= 0)
            cor = np.where(preto, cor * 0.4 + wide * 0.6, cor)
            # onde a lataria e lisa, vale a normal da forma: em 8 bits o reflexo sairia em degraus
            tq = (media(plano, il, pl) * np.clip((mask - 0.4) / 0.2, 0, 1))[:, None]
            hn = ns * tq + hn * (1 - tq)
            hn /= np.linalg.norm(hn, axis=1, keepdims=True) + 1e-9
        # base tangente igual a que a placa de video calcula
        tr = gi[tt[ok]]
        e1, e2 = pv[tr[:, 1]] - pv[tr[:, 0]], pv[tr[:, 2]] - pv[tr[:, 0]]
        d1, d2 = uv[tr[:, 1]] - uv[tr[:, 0]], uv[tr[:, 2]] - uv[tr[:, 0]]
        fN = np.cross(e1, e2)
        A2 = (fN**2).sum(1)[:, None] + 1e-20
        gu = (np.cross(e2, fN) * d1[:, :1] + np.cross(fN, e1) * d2[:, :1]) / A2
        gv = (np.cross(e2, fN) * d1[:, 1:] + np.cross(fN, e1) * d2[:, 1:]) / A2
        gu -= ns * (gu * ns).sum(1)[:, None]
        gv -= ns * (gv * ns).sum(1)[:, None]
        esc = np.sqrt(np.maximum((gu**2).sum(1), (gv**2).sum(1)))[:, None] + 1e-9
        gu /= esc
        gv /= esc
        Mx = np.stack([gu, gv, ns], -1) + np.eye(3) * 1e-6
        tn = np.linalg.solve(Mx, hn[..., None])[..., 0]
        tn /= np.linalg.norm(tn, axis=1, keepdims=True) + 1e-9
        tn[tn[:, 2] < 0.1] = [0, 0, 1]
        I = np.zeros((tx, tx, 3), 'u1')
        I[ok] = cor.clip(0, 255)
        sem = np.zeros((tx, tx), bool)
        sem[ok] = cor[:, 0] < 0
        R = np.zeros((tx, tx, 3), 'u1')
        R[..., 1] = 200
        R[ok] = np.c_[mask * 255, mr[:, 1], np.minimum(mr[:, 2], 105 if ehcorpo else 255)].clip(0, 255)
        Z = np.zeros((tx, tx, 3), 'u1')
        Z[:] = (128, 128, 255)
        Z[ok] = np.c_[(tn[:, :2] * 0.5 + 0.5) * 255, kk * 255].round().clip(0, 255)
        vazio = ~ok
        if vazio.any():
            from scipy.ndimage import distance_transform_edt as edt

            ij = edt(vazio, return_distances=False, return_indices=True)
            for im in (R, Z):
                im[:] = im[ij[0], ij[1]]
            ij = edt(vazio | sem, return_distances=False, return_indices=True)
            I[:] = I[ij[0], ij[1]]
        res.append(dict(p=pv if centro is None else pv - centro, n=nv, uv=uv, i=gi, I=I, R=R, Z=Z))
        print(
            ' ',
            alvo,
            '->',
            len(gi),
            'tri',
            len(pv),
            'vert',
            cartas,
            'cartas, usado',
            round(ok.mean(), 2),
            round(time.time() - t0),
            's',
        )
    return res


corpo = visiveis(corpo)
C = preparar(corpo, P, (16000, 1800), (1024, 1024), 3500000, True)
tras = max([r for r in rodas if r[1][2] < 0], key=lambda r: r[1][0])
ped = []
tam = 0


def por(b):
    global tam
    b = bytes(b)
    o = tam
    b += b'\0' * (-len(b) % 4)
    ped.append(b)
    tam += len(b)
    return o


def imagem(a, q):
    f = io.BytesIO()
    Image.fromarray(a).save(f, 'WEBP', quality=q, method=6)
    b = f.getvalue()
    return [por(b), len(b)]


def trecho(r):
    assert len(r['p']) < 65536
    n = np.zeros((len(r['n']), 4), 'i1')
    n[:, :3] = np.round(r['n'] * 127)
    return dict(
        v=len(r['p']),
        i=r['i'].size,
        pos=por(np.round(r['p'] * 10000).astype('<i2').tobytes()),
        nor=por(n.tobytes()),
        uv=por(np.round(r['uv'].clip(0, 1) * 65535).astype('<u2').tobytes()),
        idx=por(r['i'].astype('<u2').tobytes()),
        **(dict(cor=imagem(r['I'], 86), mat=imagem(r['R'], 84), rel=imagem(r['Z'], 92)) if 'I' in r else {}),
    )


raio = float(tras[2][1] / 2)
xt = float(abs(tras[1][0]))
zf = float(np.mean([r[1][2] for r in rodas if r[1][2] > 0]))
zt = float(np.mean([r[1][2] for r in rodas if r[1][2] < 0]))
xf = float(np.mean([abs(r[1][0]) for r in rodas if r[1][2] > 0]))
j = dict(
    raio=round(raio, 4),
    rodas=[
        [round(v, 4) for v in q]
        for q in ([min(xf, xt + 0.02), raio, zf], [-min(xf, xt + 0.02), raio, zf], [xt, raio, zt], [-xt, raio, zt])
    ],
    corpo=[trecho(x) for x in C],
)
x = json.dumps(j).encode()
x += b' ' * (-len(x) % 4)
sai = f'src/corrida/carros/{nome}.bin'
open(sai, 'wb').write(struct.pack('<I', len(x)) + x + b''.join(ped))
print(
    sai,
    (tam + len(x)) // 1024,
    'KB',
    j['rodas'],
    'img',
    [a[k][1] // 1024 for a in j['corpo'] for k in ('cor', 'mat', 'rel') if k in a],
    round(time.time() - t0),
    's',
)
