"""Transforma gravações de motor em trechos de giro fixo para a corrida.

Uso: python -I scripts/motores-gravados.py <pasta com os mp3> <pasta de saída> [carro]
Precisa de numpy, scipy e ffmpeg. Gravações e licenças em CREDITS.md; nomes esperados: f360 (241083),
mus8 (205509), mustang85 (119449), mini (669623), lotus (113205),
dyno (177185), camaro (369522) e bmw (345329).

O motor acelera na gravação. O programa segue a subida do giro, estica o som
para o giro ficar parado e recorta um trecho em cada altura pedida.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfiltfilt

TAXA = 32000
# Cada trecho: arquivo, corte de grave (Hz), ordem seguida (vezes por volta do motor) e
# pontos (segundo, Hz) lidos no espectro. `giros` são as alturas que o jogo mistura.
CARROS = {
    # Acelerado parado, em pedaços: cada um tem os seus giros e a sua duração
    'esportivo': {
        'parado': ('f360', 30, 4, [(20, 71), (25.5, 71)]),
        'cheio': [
            ('f360', 30, 4, [(10.6, 58), (11.2, 72), (11.8, 95), (12.4, 107), (13.0, 112), (13.9, 110), (14.7, 146), (15.75, 164)], [1500, 1690, 2100, 2420], 0.75),
            ('f360', 30, 4, [(6.7, 95), (7.2, 172), (7.8, 185), (8.25, 192)], [2790], 0.7),
            ('f360', 30, 4, [(4.75, 195), (4.95, 238), (5.12, 248), (5.35, 222)], [3650], 0.32),
            ('f360', 30, 4, [(8.42, 235), (8.6, 285), (8.72, 288), (8.95, 250)], [4250], 0.32),
        ],
        'vazio': ('f360', 30, 4, [(8.75, 285), (9.0, 238), (9.3, 188), (9.7, 142), (10.1, 100)]),
        'giros': [1700, 2200, 2900, 3700],
    },
    'gt': {
        'parado': ('mustang85', 30, 2, [(4, 23.8), (12, 23.8)]),
        'cheio': ('mus8', 45, 2, [(3.1, 82), (3.6, 98), (4.6, 150), (5.8, 215)]),
        'giros': [2500, 3000, 3700, 4500, 5300, 6200],
    },
    'hatch': {
        'parado': ('lotus', 35, 2, [(36, 30.8), (46, 30.8)]),
        'cheio': ('mini', 40, 2, [(3.9, 68), (5.5, 100), (7.0, 145), (9.0, 211)]),
        'vazio': ('mini', 40, 2, [(44.4, 151), (47, 126), (50.6, 88)]),
        'giros': [2150, 2700, 3400, 4300, 5200, 6000],
    },
    'prototipo': {
        'parado': ('dyno', 30, 4, [(0.3, 66), (6.5, 66)]),
        'cheio': [
            ('dyno', 45, 4, [(27.4, 165), (29.5, 200), (33, 208), (35, 214), (37.5, 236), (40.2, 288), (41.4, 289)], [2600, 3100, 3600, 4300], 0.75),
            # Fim da puxada: o giro sobe depressa
            ('dyno', 60, 2.5, [(84, 128), (85.3, 143), (86.5, 200), (87.7, 250)], [5000, 5900], 0.32),
        ],
        'giros': [],
    },
    'suv': {
        'parado': ('camaro', 30, 4, [(16.35, 48), (17.6, 48)], [0], 0.9),
        'cheio': ('camaro', 40, 4, [(23.8, 92), (24.5, 103), (25.3, 125), (26.2, 148), (27.45, 168)]),
        'giros': [1450, 1700, 2000, 2300, 2500],
    },
    'seda': {
        'parado': ('bmw', 28, 3, [(23.0, 42.5), (25.1, 42.5)], [0], 1.2),
        'cheio': ('bmw', 40, 2, [(0.3, 58), (2.6, 70), (4.5, 68), (6.4, 71), (9.2, 86), (10.5, 84), (12, 88), (14, 98), (15.6, 109)]),
        'giros': [1750, 2050, 2350, 2650, 2950, 3230],
    },
}
DURA, EMENDA = 0.75, 0.16


def abrir(arquivo):
    cru = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(arquivo), '-ac', '1', '-ar', str(TAXA), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(cru, np.float32).astype(float)


def seguir(x, ordem, pontos, folga=0.1):
    """Frequência da ordem seguida, a cada 10 ms: o caminho de maior soma de harmônicos."""
    ts = np.arange(pontos[0][0], pontos[-1][0], 0.01)
    guia = np.interp(ts, *zip(*pontos))
    n, zeros = 3200, 32768
    janela = np.hanning(n)
    desvios = np.linspace(-folga, folga, 81)
    nota = np.zeros((len(ts), len(desvios)))
    for i, t in enumerate(ts):
        a = int(t * TAXA) - n // 2
        p = np.zeros(n)
        de, ate = max(a, 0), min(a + n, len(x))
        p[de - a:ate - a] = x[de:ate]
        e = np.log(np.abs(np.fft.rfft(p * janela, zeros)) + 1e-4)
        e -= np.convolve(e, np.ones(301) / 301, 'same')
        f = guia[i] * (1 + desvios)
        for h in (0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6):
            nota[i] += e[np.round(f * h * zeros / TAXA).astype(int)]
    # Caminho contínuo de maior nota
    soma, de_onde = nota[0].copy(), []
    passo = np.abs(np.subtract.outer(np.arange(81), np.arange(81)))
    for linha in nota[1:]:
        todos = soma[None] - 0.35 * passo ** 1.5
        de_onde.append(todos.argmax(1))
        soma = todos.max(1) + linha
    k = [int(soma.argmax())]
    for d in reversed(de_onde):
        k.append(int(d[k[-1]]))
    hz = gaussian_filter1d(guia * (1 + desvios[np.array(k[::-1])]), 4)
    return ts, hz, nota.max(1).mean()


def embaralhar(y, ciclo, dura=1.3):
    """Gravação curta demais: junta ciclos em ordem sorteada, para a repetição não virar sirene."""
    r = np.random.default_rng(7)
    ciclos = round(dura * TAXA / ciclo)
    z = np.zeros(round(ciclos * ciclo))
    n = int(2 * ciclo)
    janela = 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(n) / n)
    ha = int((len(y) - n - 1) / ciclo - 0.15)
    # Acerta cada pedaço com o do meio, para as explosões se somarem
    grave = sosfiltfilt(butter(3, 1200, 'low', fs=TAXA, output='sos'), y)
    folga = int(ciclo * 0.07)
    meio = round(ha // 2 * ciclo) + folga
    def acertar(k):
        a = round(k * ciclo) + folga
        return max(range(max(0, a - folga), min(len(y) - n, a + folga) + 1), key=lambda d: np.dot(grave[meio:meio + n], grave[d:d + n]))
    inicios = [acertar(k) for k in range(ha + 1)]
    antes = -1
    for c in range(ciclos):
        # Nunca o mesmo pedaço duas vezes seguidas
        qual = r.choice([k for k in range(ha + 1) if k != antes])
        antes = qual
        a = inicios[qual]
        z[(round(c * ciclo) + np.arange(n)) % len(z)] += y[a:a + n] * janela
    z -= z.mean()
    return z / np.sqrt((z ** 2).mean()) * 0.2, ciclos, 1.0


def recortar(x, ts, rpm, alvo, dura=DURA):
    """Um trecho em que o giro não muda, com a ponta emendada no começo."""
    emenda = min(EMENDA, dura / 3)
    meio = ts[np.abs(rpm - alvo).argmin()]
    voltas = np.concatenate([[0], np.cumsum((rpm[1:] + rpm[:-1]) / 2 * np.diff(ts) / 60)])
    precisa = (dura + emenda + 0.04) * alvo / 60
    v0 = np.interp(meio, ts, voltas) - precisa / 2
    v0 = min(max(v0, 0), max(voltas[-1] - precisa, 0))
    n = int(precisa / alvo * 60 * TAXA)
    onde = np.interp(v0 + np.arange(n) * alvo / 60 / TAXA, voltas, ts) * TAXA
    y = np.interp(onde, np.arange(len(x)), x)
    # O volume também não pode subir no meio do trecho
    forca = np.sqrt(gaussian_filter1d(y ** 2, TAXA * 0.09))
    y = y / (forca + 1e-6)
    ciclo = 120 / alvo * TAXA
    if dura < 0.5:
        return embaralhar(y, ciclo)
    m = int(emenda * TAXA)
    ciclos = min(round(dura * TAXA / ciclo), int((len(y) - m - 1) / ciclo - 0.06))
    # Procura o ponto em que as duas pontas mais se parecem
    base = round(ciclos * ciclo)
    folga = int(ciclo * 0.06)
    dif = max(range(base - folga, base + folga + 1), key=lambda d: np.dot(y[:m], y[d:d + m]))
    igual = np.dot(y[:m], y[dif:dif + m]) / (np.linalg.norm(y[:m]) * np.linalg.norm(y[dif:dif + m]))
    r = np.linspace(0, 1, m)
    # Pontas parecidas se somam em linha reta; diferentes, com a mesma energia
    p = 1 if igual > 0.6 else 0.5
    z = y[:dif].copy()
    z[:m] = y[:m] * r ** p + y[dif:dif + m] * (1 - r) ** p
    z -= z.mean()
    return z / np.sqrt((z ** 2).mean()) * 0.2, ciclos, igual


def main():
    de, para = Path(sys.argv[1]), Path(sys.argv[2])
    for nome in sys.argv[3:] or CARROS:
        c = CARROS[nome]
        partes, indice = [], []
        for qual in ('parado', 'cheio', 'vazio'):
            if qual not in c:
                continue
            parado = qual == 'parado'
            for arquivo, grave, ordem, pontos, *resto in c[qual] if isinstance(c[qual], list) else [c[qual]]:
                alvos, dura = resto or (c['giros'], 1.8 if parado else DURA)
                x = sosfiltfilt(butter(4, grave, 'high', fs=TAXA, output='sos'), abrir(de / f'{arquivo}.mp3'))
                ts, hz, nota = seguir(x, ordem, pontos)
                # Segunda passada, mais fina, em volta da primeira
                ts, hz, nota = seguir(x, ordem, list(zip([*ts, ts[-1] + 0.01], [*hz, hz[-1]])), 0.03)
                rpm = hz * 60 / ordem
                print(nome, qual, f'nota {nota:.1f}, giro {rpm.min():.0f} a {rpm.max():.0f}')
                for alvo in [round(rpm.mean())] if parado else alvos:
                    if not rpm.min() * 0.9 < alvo < rpm.max() * 1.1:
                        continue
                    y, ciclos, igual = recortar(x, ts, rpm, alvo, dura)
                    print(f'  {alvo}: {len(y) / TAXA:.2f} s, emenda {igual:.2f}, pico {np.abs(y).max():.2f}')
                    y = np.clip(y, -0.98, 0.98)
                    indice.append({'tipo': qual, 'ciclos': ciclos, 'n': len(y)})
                    partes.append(y)
        # Sobra antes e depois de cada trecho: o mp3 desloca o som alguns milésimos
        sobra = int(0.06 * TAXA)
        fita = np.concatenate([np.concatenate([y[-sobra:], y, y[:sobra]]) for y in partes])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(TAXA), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '80k', str(para / f'{nome}.mp3')], input=fita.astype(np.float32).tobytes(), check=True)
        (para / f'{nome}.json').write_text(json.dumps({'taxa': TAXA, 'sobra': sobra, 'trechos': indice}) + '\n')


main()
