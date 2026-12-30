"""Texturas de las ventanas (VENTANAS-01): tela, petate, mola, madera, cuero, barro, metal, encaje…

Cada textura es un dibujo que se repite sin costura y que solo lleva luz y sombra: blanco o negro con
transparencia. Puesta encima del color de la ventana, el tema sigue mandando en el tono. Uso:
    python3 scripts/art/render_texturas_ui.py [id …]
Dibujo propio y determinista: alturas hechas con fórmulas e iluminadas en numpy; no lee ninguna imagen.
"""

import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

SALIDA = Path(__file__).resolve().parents[2] / 'assets/art/texturas-ui'
N = 512  # px del dibujo; en pantalla ocupa 256 px CSS
SS = 2
M = N * SS
Y, X = (np.mgrid[0:M, 0:M] + 0.5) / M  # 0–1, se repite en 1
TAU = 2 * math.pi


def difuso(a, r):
    return nd.gaussian_filter(a, r * M / 512, mode='wrap')


def ruido(semilla, rx, ry=None):
    n = np.random.default_rng(semilla).standard_normal((M, M))
    n = nd.gaussian_filter(n, ((ry or rx) * M / 512, rx * M / 512), mode='wrap')
    return n / n.std()


def dist(m):
    """Distancia (px de 512) hasta el borde de la silueta, dando la vuelta al dibujo."""
    p = 64 * SS
    return nd.distance_transform_edt(np.pad(m, p, mode='wrap'))[p:-p, p:-p] * 512 / M


def silueta(dibujar):
    """`dibujar(g, dx, dy)` en px de 512; se repite alrededor para que no haya costura."""
    im = Image.new('L', (M, M), 0)
    g = ImageDraw.Draw(im)
    for dx in (-512, 0, 512):
        for dy in (-512, 0, 512):
            dibujar(g, dx, dy)
    return np.asarray(im) > 127


def poli(formas):
    k = M / 512
    return silueta(lambda g, dx, dy: [g.polygon([((x + dx) * k, (y + dy) * k) for x, y in f], fill=255) for f in formas])


def lineas(trazos, ancho):
    k = M / 512
    return silueta(
        lambda g, dx, dy: [g.line([((x + dx) * k, (y + dy) * k) for x, y in t], fill=255, width=round(ancho * k), joint='curve') for t in trazos]
    )


def bisel(m, canto):
    t = np.clip(dist(m) / canto, 0, 1)
    return canto * np.sqrt(1 - (1 - t) ** 2)


def lino():
    f = 64
    a, b = np.abs(np.sin(X * f * math.pi)), np.abs(np.sin(Y * f * math.pi))
    par = ((np.floor(X * f) + np.floor(Y * f)) % 2) == 0
    h = np.where(par, a**0.6 * (0.55 + 0.45 * b), b**0.6 * (0.55 + 0.45 * a)) * 1.5
    return h + 0.22 * ruido(1, 0.6, 26) + 0.22 * ruido(2, 26, 0.6) + 0.12 * ruido(3, 0.6), 1.0


def petate():
    """Tejido en espiga de tiras de palma, de tres en tres."""
    f = 24
    u, v = X * f, Y * f
    iu, iv = np.floor(u), np.floor(v)
    hor = ((iu + iv) % 6) < 3
    a, b = u - iu, v - iv
    largo = np.where(hor, ((iu + iv) % 6 + a), ((iu + iv) % 6 - 3 + b)) / 3
    corto = np.where(hor, b, a)
    h = 3.4 * np.sqrt(np.clip(1 - (2 * corto - 1) ** 2, 0, 1)) + 1.6 * np.sin(np.clip(largo, 0, 1) * math.pi)
    fibra = np.where(hor, ruido(5, 14, 0.5), ruido(6, 0.5, 14))
    return h + 0.28 * fibra, 0.62


def mola():
    """Capas de tela recortadas en laberinto escalonado."""
    # La muestra se repite cuatro veces en la loseta: la mola va tupida, sin claros.
    e = 512 / 64
    copias = [(a, b) for a in (0, 32) for b in (0, 32)]
    anillos = []
    for cx, cy in [(a + c, b + c) for a, b in copias for c in (8, 24)]:
        for r in (7.0, 5.0, 3.0, 1.0):
            pts = []
            n = int(r) + 1
            for s1, s2, giro in ((1, -1, 0), (1, 1, 1), (-1, 1, 0), (-1, -1, 1)):
                q = []
                for i in range(n):
                    q += [(cx + s1 * (i + 0.5), cy + s2 * (r - i + 0.5)), (cx + s1 * (i + 0.5), cy + s2 * (r - i - 0.5))]
                pts += q[::-1] if giro else q
            anillos.append([(x * e, y * e) for x, y in pts])
    grecas = []
    for cx, cy in [(a + c, b + 32 - c) for a, b in copias for c in (8, 24)]:
        for s in (1, -1):
            g = [(-6, -6), (6, -6), (6, 6), (-3, 6), (-3, 0), (3, 0)]
            grecas.append([((cx + s * x) * e, (cy + s * (y + 0.0) - s * 0) * e) for x, y in g])
    m = lineas([[*a, a[0], a[1]] for a in anillos], 5) | lineas(grecas, 5)
    borde = lineas([[*a, a[0], a[1]] for a in anillos], 8.5) | lineas(grecas, 8.5)
    puntada = 0.35 * np.sin((X + Y) * TAU * 90) * (borde & ~m)
    return bisel(m, 3) * 0.9 + bisel(borde, 2) * 0.55 + puntada + 0.13 * ruido(8, 0.7), 0.95


def caoba():
    tablas = 4
    fila = np.floor(Y * tablas)
    y = Y * tablas - fila
    h = np.zeros((M, M))
    for i in range(tablas):
        w = ruido(20 + i, 60, 9) * 1.5
        veta = np.sin(TAU * (Y * 34 + w * 0.55)) * 0.5 + np.sin(TAU * (Y * 87 + w * 1.1)) * 0.25
        poro = np.clip(ruido(30 + i, 9, 0.5) - 1.2, 0, None) * -0.9
        h = np.where(fila == i, veta + poro, h)
    junta = np.exp(-((np.minimum(y, 1 - y) * 128 / 1.5) ** 2))
    testa = np.zeros((M, M))
    for i, x0 in enumerate((0.18, 0.66, 0.4, 0.88)):
        d = np.abs((X - x0 + 0.5) % 1 - 0.5) * 512
        testa = np.maximum(testa, np.exp(-((d / 1.5) ** 2)) * (fila == i))
    return h * 1.0 - 4.5 * np.maximum(junta, testa), 0.75


def cuero():
    rng = np.random.default_rng(4)
    p = rng.random((1500, 2))
    q = np.concatenate([p + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    from scipy.spatial import cKDTree

    xy = np.stack([X + 0.004 * ruido(41, 5), Y + 0.004 * ruido(42, 5)], -1)
    d, _ = cKDTree(q).query(xy.reshape(-1, 2), k=2)
    g = (d[:, 1] - d[:, 0]).reshape(M, M) * 512
    h = 2.6 * np.sqrt(np.clip(g / 6, 0, 1))
    return h + 0.7 * ruido(43, 12) + 0.12 * ruido(44, 0.8), 0.8


def barro():
    """Barro alisado a mano con franjas de grecas incisas."""
    h = 0.32 * ruido(51, 40, 1.2) + 0.9 * ruido(52, 30) + 0.12 * ruido(53, 0.9)
    t = []
    for y0 in (24, 152, 280, 408):
        for i in range(8):
            x = i * 64
            t.append([(x, y0 + 44), (x, y0), (x + 48, y0), (x + 48, y0 + 30), (x + 18, y0 + 30), (x + 18, y0 + 16), (x + 32, y0 + 16)])
            t.append([(x, y0 + 44), (x + 64, y0 + 44)])
        for d in (-14, 58):
            t.append([(0, y0 + d), (512, y0 + d)])
    puntos = silueta(
        lambda g, dx, dy: [
            g.ellipse([v * SS for v in (x + dx - 3.4, y + dy - 3.4, x + dx + 3.4, y + dy + 3.4)], fill=255)
            for y in (110, 238, 366, 494)
            for x in range(16, 512, 32)
        ]
    )
    surco = difuso((lineas(t, 4) | puntos).astype(float), 0.9)
    return h - 3.0 * surco, 0.85


def martillo():
    rng = np.random.default_rng(9)
    h = np.zeros((M, M))
    for _ in range(420):
        cx, cy, r = rng.random(), rng.random(), rng.uniform(0.022, 0.05)
        dx, dy = (X - cx + 0.5) % 1 - 0.5, (Y - cy + 0.5) % 1 - 0.5
        q = (dx * dx + dy * dy) / (r * r)
        h = np.where(q < 1, np.minimum(h, h * 0.35 - 3.2 * (1 - q) * r / 0.05), h)
    return difuso(h, 0.8) + 0.06 * ruido(10, 0.7), 0.85


def encaje():
    """Flores y ondas de encaje de pollera, con su malla de tul."""
    f = 48
    tul = np.minimum(np.abs(np.sin((X + Y) * f * math.pi)), np.abs(np.sin((X - Y) * f * math.pi)))
    h = 0.7 * np.exp(-((tul / 0.25) ** 2))
    formas, aros = [], []
    flores = ((64, 64, 44), (192, 192, 44), (192, 64, 30), (64, 192, 30))
    for cx, cy, R in [(x + a, y + b, r) for a in (0, 256) for b in (0, 256) for x, y, r in flores]:
        for i in range(8):
            a = i * TAU / 8 + (0.2 if R < 40 else 0)
            pt = []
            for t in np.linspace(0, TAU, 28):
                r, w = R * (0.62 + 0.38 * math.cos(t)), R * 0.2 * math.sin(t)
                pt.append((cx + math.cos(a) * r - math.sin(a) * w, cy + math.sin(a) * r + math.cos(a) * w))
            formas.append(pt)
        for q in (0.2, 1.22):
            aros.append([(cx + math.cos(a) * R * q * (1 + (0.07 * math.cos(16 * a) if q > 1 else 0)), cy + math.sin(a) * R * q * (1 + (0.07 * math.cos(16 * a) if q > 1 else 0))) for a in np.linspace(0, TAU, 160)])
    ramas = [[(x, 128 * j + 13 * math.sin(x / 512 * TAU * 4 + j * math.pi)) for x in range(0, 516, 4)] for j in range(4)]
    ramas += [[(y, x) for x, y in r] for r in ramas]
    flor = poli(formas)
    hueco = nd.binary_erosion(flor, iterations=round(3.4 * SS * M / 1024))
    h = np.where(dist(~(flor | lineas(aros + ramas, 3))) < 0.5, 0, h)
    m = (flor & ~hueco) | lineas(aros + ramas, 3.4)
    return h * (~flor) + bisel(m, 2.6) * 1.25 + hueco * 0.35 * np.sin((X + Y) * TAU * 110), 0.9


def marmol():
    v = np.zeros((M, M))
    for i, (r, fino, peso) in enumerate(((58, 0.05, 0.9), (34, 0.045, 0.5), (18, 0.05, 0.22))):
        n = ruido(61 + i, r, r * 0.62) + 0.30 * ruido(66 + i, 11) + 0.08 * ruido(71 + i, 3)
        corte = np.clip(0.35 + 0.6 * ruido(76 + i, 34), 0, 1)
        v += peso * corte * (np.exp(-((n / fino) ** 2)) + 0.35 * np.exp(-((n / 0.3) ** 2)))
    # Aquí no hay relieve: la veta es luz y la mancha, sombra.
    return None, np.clip(difuso(v, 0.5) * 0.85 + 0.10 * ruido(80, 40) + 0.04 * ruido(81, 8), -1, 1)


def papel():
    fib = np.maximum.reduce([ruido(90, 9, 0.7), ruido(91, 0.7, 9), nd.rotate(ruido(92, 9, 0.7), 0, reshape=False)])
    return 0.35 * np.clip(fib - 1.6, 0, None) * 2.2 + 0.55 * ruido(93, 5) + 0.16 * ruido(94, 0.8), 0.9


def olas():
    """Rizos de nube y de ola en filas trabadas."""
    h = np.zeros((M, M))
    paso = 128
    filas = []
    for j in range(-1, 10):
        for i in range(-1, 6):
            filas.append((j, (i + (j % 2) * 0.5) * paso, j * 64 + 40))
    x, y = X * 512, Y * 512
    for _, cx, cy in filas:
        d = np.hypot(x - cx, y - cy)
        m = d < 66
        onda = 2.6 * np.sqrt(np.clip(1 - ((d - 60) / 5.5) ** 2, 0, 1)) + 1.7 * np.sqrt(np.clip(1 - ((d - 45) / 3.6) ** 2, 0, 1))
        a = np.arctan2(y - cy, x - cx)
        esp = np.abs(((d - 4) / 9.5 - a / TAU + 0.25) % 1 - 0.5) * 9.5
        onda += np.where(d < 35, 1.7 * np.sqrt(np.clip(1 - (esp / 2.6) ** 2, 0, 1)), 0)
        h = np.where(m, onda + 0.4, h)
    return h + 0.1 * ruido(95, 0.8), 0.85


def hojas():
    """Hojas de monte en capas, con nervios."""
    rng = np.random.default_rng(12)
    h = np.zeros((M, M))
    x, y = X * 512, Y * 512
    puntos = [((i + rng.uniform(-0.25, 0.25)) * 85.4, (j + rng.uniform(-0.25, 0.25)) * 85.4) for i in range(6) for j in range(6)]
    rng.shuffle(puntos)
    for n, (cx, cy) in enumerate(puntos):
        a, L = rng.uniform(0, TAU), rng.uniform(62, 84)
        dx, dy = (x - cx + 256) % 512 - 256, (y - cy + 256) % 512 - 256
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        t = (u + L) / (2 * L)
        v = v - 9 * np.sin(t * math.pi)
        ancho = 34 * np.sin(math.pi * np.clip(t, 0, 1) ** 0.75)
        m = (t > 0) & (t < 1) & (np.abs(v) < ancho)
        q = np.abs(v) / np.maximum(ancho, 0.1)
        perfil = 3.4 * (1 - q**3) + 1.0 + 0.9 * np.sin((u - np.abs(v) * 0.9) / 5.2) * np.clip(q * 4, 0, 1)
        perfil -= 2.4 * np.exp(-((v / 1.5) ** 2))
        h = np.where(m, perfil, h - 1.6 * np.exp(-((np.clip(np.abs(v) - ancho, 0, None) / 5) ** 2)) * ((t > 0) & (t < 1)))
    return h + 0.08 * ruido(97, 0.8), 0.8


TEXTURAS = (lino, petate, mola, caoba, cuero, barro, martillo, encaje, marmol, papel, olas, hojas)


def pintar(i):
    f = TEXTURAS[i]
    h, v = f()
    if h is None:
        s = v
    else:
        gy, gx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * M / 512, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * M / 512
        nz = 1 / np.sqrt(gx**2 + gy**2 + 1)
        luz = (gx * 0.5 + gy * 0.72) * nz
        s = v * (luz * 0.95 + (h - difuso(h, 7)) * 0.07)
        s = np.tanh(s * 1.25)
    s = s.reshape(N, SS, N, SS).mean((1, 3))
    s -= s.mean()
    # La luz pesa menos que la sombra: en ventanas oscuras el blanco se nota mucho más.
    a = np.where(s > 0, s * 0.42, -s * 0.95)
    rgb = np.repeat(np.where(s > 0, 255, 0)[..., None], 3, -1)
    im = Image.fromarray(np.dstack([rgb, np.clip(a, 0, 1) * 255 + 0.5]).astype('uint8'), 'RGBA')
    p = SALIDA / f'{f.__name__}.webp'
    im.save(p, quality=70, method=6, alpha_quality=70)
    return p


if __name__ == '__main__':
    SALIDA.mkdir(parents=True, exist_ok=True)
    pide = sys.argv[1:]
    with ProcessPoolExecutor(5) as ex:
        for p in ex.map(pintar, [i for i, f in enumerate(TEXTURAS) if not pide or f.__name__ in pide]):
            print(p.name, p.stat().st_size // 1024, 'KB')
