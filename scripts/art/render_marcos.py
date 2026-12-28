"""Marcos con relieve de la interfaz (MARCOS-02, MARCOS-04): filigrana, huaca, caoba, forja, nácar, nubes
labradas, barro pintado, arrecife, orquídeas y espejos de diablico.

Por estilo salen cuatro piezas en `assets/art/marcos/`: el marco de nueve trozos para ventanas y módulos,
el copete que va encima y las dos alas de los avisos. Uso:
    python3 scripts/art/render_marcos.py [estilo …] [--muestra carpeta]
Dibujo propio y determinista: todo son fórmulas de aquí y de `relieve.py`.
"""

import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from relieve import Lienzo, bezier, diagonal, espejo, espiral, grosor, hoja, voluta

RAIZ = Path(__file__).resolve().parents[2]
# Medidas en px CSS. El marco: lado, esquina (= trozo que no se estira) y dónde cae el borde de la caja.
LADO, ESQ, BORDE = 120, 40, 8
COPETE = (170, 56)
ALA = (200, 140)


def v(x, y):  # abreviatura de un punto suelto con radio
    return lambda r: [(x, y, r), (x, y, r)]


def cuatro(trazos):
    """Lleva la esquina de arriba a la izquierda a las otras tres."""
    out = []
    for t in trazos:
        h = espejo(t, LADO / 2)
        for u in (t, h):
            out += [u, [(p[0], LADO - p[1], *p[2:]) for p in u]]
    return out


def esquina(trazos, dos=True):
    return cuatro(trazos + ([diagonal(t) for t in trazos] if dos else []))


def riel(L, d, r):
    """Los cuatro lados, a distancia `d` del borde del dibujo; `r` = medio grosor."""
    dist = np.minimum(np.minimum(L.x, LADO - L.x), np.minimum(L.y, LADO - L.y))
    return np.abs(dist - d) < r, dist


def a_lo_largo(L):
    """Coordenada que corre por el lado (para dibujos repetidos)."""
    horizontal = np.minimum(L.y, LADO - L.y) < np.minimum(L.x, LADO - L.x)
    return np.where(horizontal, L.x, L.y)


def cuerda(L, d, paso, hondo=0.35):
    """Altura de un cordón torcido."""
    s = a_lo_largo(L)
    _, dist = riel(L, d, 1)
    return hondo * np.abs(np.sin(np.pi * (s + (dist - d) * 1.1) / paso)) ** 0.7


def cuentas(L, d, paso, r):
    s = a_lo_largo(L)
    _, dist = riel(L, d, 1)
    ds = (s + paso / 2) % paso - paso / 2
    return (ds**2 + (dist - d) ** 2) < r * r


def ambos(trazos, eje):
    return trazos + [espejo(t, eje) for t in trazos]


def circulo(x, y, r):
    return [(x, y, r), (x + 0.01, y, r)]


# ── Filigrana: hilo de oro torcido, rizos, granos y perlas ──────────────────
def filigrana_marco(L):
    m, _ = riel(L, 6, 1.5)
    L.pieza(m, 'oro', canto=1.5, grabado=cuerda(L, 6, 2.5, 0.5))
    m, _ = riel(L, 11.4, 0.7)
    L.pieza(m, 'oro', canto=0.7)
    L.pieza(cuentas(L, 8.9, 2, 0.75), 'oro', canto=0.75, sombra=0.3, filo=0.3)
    rizos = [
        voluta(39, 11.4, 25.5, 18.2, 6.3, 1.7, -1, 0.75, 0.75, 0.55, boton=1.25),
        voluta(33, 6, 21, 4.6, 3.4, 1.4, 1, 0.25, 0.6, 0.45, boton=0.95),
    ]
    L.pieza(L.trazo(*esquina(rizos)), 'oro', canto=0.9, caida=0.8)
    hojas = [hoja(13, 13, 45 + a, 13 - abs(a) * 0.09, 4.6, 0.12 * np.sign(a)) for a in (-38, 0, 38)]
    L.pieza(L.poli(*cuatro(hojas)), 'oro', canto=2.0, suave=0.3)
    for x, y in ((9.5, 9.5), (LADO - 9.5, 9.5), (9.5, LADO - 9.5), (LADO - 9.5, LADO - 9.5)):
        L.pieza(L.disco(*[(x + 5.9 * math.cos(a), y + 5.9 * math.sin(a), 1.15) for a in np.arange(12) * math.pi / 6]), 'oro', canto=1.15)
        L.gema(x, y, 3.9, 3.9, 'perla', borde=0.9)


def filigrana_copete(L):
    c = COPETE[0] / 2
    t = [
        voluta(c - 6, 44, c - 30, 31, 11, 2.0, 1, 0.08, 1.5, 0.8, boton=2.0),
        voluta(c - 26, 45, c - 55, 38, 7.5, 1.8, 1, 0.08, 1.2, 0.7, boton=1.6),
        grosor(bezier((c - 50, 46), (c - 64, 49), (c - 72, 44), (c - 82, 46)), 1.1, 0.3),
        voluta(c - 13, 26, c - 17, 13, 5.5, 1.6, 1, 0.1, 1.0, 0.6, boton=1.4),
    ]
    L.pieza(L.trazo(*ambos(t, c)), 'oro', canto=1.5)
    granos = [(c - 42.5, 41.5, 1.4), (c - 43, 28, 1.3), (c - 39.4, 24.4, 1.0), (c - 65, 40.5, 1.2)]
    L.pieza(L.disco(*granos, *[(2 * c - x, y, r) for x, y, r in granos]), 'oro', canto=1.3)
    petalos = [hoja(c, 30, a, 19, 8.5) for a in np.arange(0, 360, 45) + 22.5]
    L.pieza(L.poli(*petalos), 'oro', canto=3, suave=0.35)
    petalos = [hoja(c, 30, a, 14.5, 7) for a in np.arange(0, 360, 45)]
    L.pieza(L.poli(*petalos), 'oro', canto=2.5, suave=0.3, caida=0.8)
    L.pieza(L.disco(*[(c + 7.3 * math.cos(a), 30 + 7.3 * math.sin(a), 1.2) for a in np.arange(16) * math.pi / 8]), 'oro', canto=1.2, sombra=0.4)
    L.gema(c, 30, 5.6, 5.6, 'perla', borde=1.1)


def filigrana_ala(L):
    t = [
        voluta(198, 74, 128, 62, 31, 2.5, 1, 0.1, 2.6, 1.1, 0.5, boton=3.4, punta=True),
        voluta(150, 94, 78, 88, 19, 2.1, 1, 0.1, 2.2, 0.9, boton=2.6),
        voluta(106, 40, 76, 38, 15, 2.0, -1, 0.9, 1.7, 0.8, boton=2.3),
        voluta(180, 60, 160, 27, 13, 1.9, -1, 0.3, 1.7, 0.8, boton=2.2),
        voluta(182, 86, 158, 112, 12, 1.8, 1, 0.7, 1.7, 0.8, boton=2.1),
        voluta(62, 100, 38, 86, 11, 1.8, 1, 0.15, 1.5, 0.7, boton=1.9),
        grosor(bezier((66, 104), (44, 114), (26, 102), (4, 108)), 1.6, 0.3),
        grosor(bezier((62, 42), (46, 34), (38, 48), (20, 44)), 1.4, 0.3),
    ]
    L.pieza(L.trazo(*t), 'oro', canto=2.4, suave=0.3)
    # Hilo fino torcido que acompaña a los rizos grandes.
    f = [
        voluta(190, 80, 128, 62, 24, 2.0, 1, 0.12, 0.7, 0.5, boton=1.0),
        voluta(142, 98, 78, 88, 13.5, 1.6, 1, 0.12, 0.6, 0.5, boton=0.9),
    ]
    L.pieza(L.trazo(*f), 'oro', canto=0.7, caida=0.5, sombra=0.35)
    hojas = [hoja(112, 92, 205, 26, 9, -0.2), hoja(98, 33, 235, 22, 8, 0.25), hoja(146, 42, 262, 22, 8, 0.2), hoja(146, 98, 110, 20, 7.5, -0.2), hoja(56, 78, 235, 22, 7.5, 0.2), hoja(172, 74, 160, 18, 7)]
    L.pieza(L.poli(*hojas), 'oro', canto=3, suave=0.35)
    granos = [(100, 70, 2), (106, 78, 1.6), (56, 58, 2), (49, 64, 1.5), (142, 15, 1.8), (175, 118, 1.6), (22, 88, 1.8), (18, 80, 1.3), (96, 112, 1.8), (102, 117, 1.3)]
    L.pieza(L.disco(*granos), 'oro', canto=1.6)
    for x, y, r in ((128, 62, 6.2), (78, 88, 4.6), (76, 38, 3.8), (38, 86, 3.2)):
        L.gema(x, y, r, r, 'perla', borde=1.3)


# ── Huaca: oro batido a martillo, escalones, espirales y jade ───────────────
def golpes(L, hondo=0.35):
    """Huella de martillo: hoyuelos anchos e irregulares."""
    return hondo * (np.sin(L.x * 0.94 + 1.3 * np.sin(L.y * 0.6)) * np.sin(L.y * 0.88 + 1.2 * np.sin(L.x * 0.47))) * 0.8


def surco(m, L, ancho, hondo):
    from scipy import ndimage as nd

    return -hondo * nd.gaussian_filter(m.astype(float), ancho * L.k)


def huaca_marco(L):
    m, dist = riel(L, 7.4, 4.4)
    s = a_lo_largo(L)
    puntos = ((s % 5 - 2.5) ** 2 + (dist - 7.4) ** 2) < 1.15**2
    lineas = (np.abs(dist - 4.7) < 0.35) | (np.abs(dist - 10.1) < 0.35)
    L.pieza(m, 'oro_viejo', canto=1.3, grabado=golpes(L, 0.2) + surco(lineas, L, 0.18, 0.8) - surco(puntos, L, 0.25, 1.0))
    e = 5.5
    plac = [[(1, 1), (32, 1), (32, 1 + 2.6 * e), (32 - e, 1 + 2.6 * e), (32 - e, 1 + 3.6 * e), (1 + 3.6 * e, 1 + 3.6 * e), (1 + 3.6 * e, 32 - e), (1 + 2.6 * e, 32 - e), (1 + 2.6 * e, 32), (1, 32)]]
    m = L.poli(*cuatro(plac))
    g = L.trazo(*esquina([grosor(espiral(24.5, 8.4, 5, 1.8, 1, 0.5, 0.1), 0.55, 0.45)]))
    canto = L.trazo(*esquina([[(3.4, 3.4, 0.3), (30, 3.4, 0.3)]]))
    L.pieza(m, 'oro', canto=1.6, grabado=golpes(L, 0.25) - surco(g, L, 0.22, 1.5) + surco(canto, L, 0.18, 0.7))
    for x in (11, LADO - 11):
        for y in (11, LADO - 11):
            L.gema(x, y, 4.6, 4.6, 'jade', engaste='oro', borde=1.5)


def escalones(cx, y0, medios, alto):
    """Pirámide escalonada: anchos medios de abajo arriba."""
    pts = []
    for i, w in enumerate(medios):
        pts += [(cx - w, y0 - i * alto), (cx - w, y0 - (i + 1) * alto)]
    return pts + [(2 * cx - x, y) for x, y in reversed(pts)]


def huaca_copete(L):
    c = COPETE[0] / 2
    m = L.poli(escalones(c, 50, (80, 62, 46, 30), 9.5))
    g = L.trazo(*ambos([grosor(espiral(c - 33, 33, 8, 2.0, 1, 0.5, 0.1), 0.9, 0.7), grosor(espiral(c - 53, 41, 5.4, 1.7, 1, 0.5, 0.1), 0.75, 0.6)], c))
    p = L.disco(*[(x, 47, 0.95) for x in np.arange(c - 76, c + 77, 4) if abs(x - c) > 14])
    L.pieza(m, 'oro_viejo', canto=2.2, grabado=golpes(L, 0.35) - surco(g, L, 0.3, 2.1) - surco(p, L, 0.25, 1.4))
    rayos = [hoja(c + 11 * math.cos(math.radians(a)), 28 + 11 * math.sin(math.radians(a)), a, 13, 7) for a in np.arange(0, 360, 30)]
    L.pieza(L.poli(*rayos), 'oro', canto=2, suave=0.3)
    L.pieza(L.disco((c, 28, 16)), 'oro', canto=2, grabado=golpes(L, 0.3) + surco(np.abs(np.hypot(L.x - c, L.y - 28) - 12.6) < 0.5, L, 0.2, 1.1))
    L.gema(c, 28, 9, 9, 'jade', borde=1.8)


def huaca_ala(L):
    e = 11.5
    p = [(200, 70 - 4.2 * e), (150, 70 - 4.2 * e), (150, 70 - 3.2 * e), (112, 70 - 3.2 * e), (112, 70 - 2.2 * e), (74, 70 - 2.2 * e), (74, 70 - 1.2 * e), (38, 70 - 1.2 * e), (38, 70 - 0.5 * e), (12, 70 - 0.5 * e)]
    m = L.poli(p + [(x, 140 - y) for x, y in reversed(p)])
    borde = L.trazo(*[[(x + 4.2 * 0, y, 0.5) for x, y in q] for q in ([(x + 4, y + 4) for x, y in p], [(x + 4, 136 - y) for x, y in p])])
    esp = [grosor(espiral(140, 70, 25, 2.7, 1, 0.5, 0.08), 2.1, 1.5), grosor(espiral(90, 70, 16, 2.2, 1, 0.5, 0.1), 1.7, 1.2), grosor(espiral(55, 70, 9, 1.8, 1, 0.5, 0.1), 1.3, 1.0)]
    g = L.trazo(*esp)
    pun = [(x, y, 1.3) for x in np.arange(156, 199, 6) for y in (31, 109)] + [(x, y, 1.2) for x in np.arange(118, 146, 6) for y in (42.5, 97.5)] + [(x, y, 1.1) for x in np.arange(80, 110, 6) for y in (54 - 0.5, 86.5)]
    L.pieza(m, 'oro_viejo', canto=3, suave=0.35, grabado=golpes(L, 0.6) + surco(borde, L, 0.3, 1.3) - surco(g, L, 0.55, 4.6) - surco(L.disco(*pun), L, 0.35, 2.0))
    # Discos batidos que cuelgan por fuera.
    for x, y, r in ((24, 88, 8), (50, 101, 9), (86, 113, 10), (24, 52, 8), (50, 39, 9), (86, 27, 10)):
        L.pieza(L.disco((x, y, r)), 'oro', canto=2, grabado=golpes(L, 0.4) + surco(np.abs(np.hypot(L.x - x, L.y - y) - r * 0.66) < 0.45, L, 0.2, 1.2))
        L.pieza(L.disco((x, y, r * 0.3)), 'oro', canto=r * 0.3, sombra=0.3)
    L.gema(140, 70, 7.5, 7.5, 'jade', borde=1.8)
    L.gema(178, 70, 6.5, 11, 'jade', borde=2)
    L.gema(90, 70, 4.4, 4.4, 'jade', borde=1.3)
    L.gema(14, 70, 6, 6, 'jade', borde=1.6)


# ── Caoba: madera tallada con herrajes de latón ─────────────────────────────
def veta(L, vertical=None, hondo=0.16):
    a, b = (L.x, L.y) if vertical is None else (np.where(vertical, L.y, L.x), np.where(vertical, L.x, L.y))
    # Período 40 a lo largo, para que el trozo repetido empalme.
    w = b * 3.1 + 0.9 * np.sin(2 * np.pi * a / 40) + 0.5 * np.sin(4 * np.pi * a / 40 + b * 0.7)
    return hondo * (np.sin(w * 1.3) + 0.4 * np.sin(w * 2.9 + 1))


def caoba_marco(L):
    m, dist = riel(L, 7.2, 5.4)
    vert = np.minimum(L.x, LADO - L.x) < np.minimum(L.y, LADO - L.y)
    L.pieza(m, 'caoba', canto=2.6, suave=0.3, grabado=veta(L, vert) + surco(np.abs(dist - 4.6) < 0.4, L, 0.2, 0.9))
    m, _ = riel(L, 10.6, 0.75)
    L.pieza(m, 'laton', canto=0.75, sombra=0.4)
    placa = [bezier((0.8, 0.8), (18, 0.4), (34, 0.8), n=8).tolist() + bezier((34, 0.8), (37.5, 7), (31, 12.5), (25, 12.8)).tolist() + bezier((25, 12.8), (19, 13), (13, 19), (12.8, 25)).tolist() + bezier((12.8, 25), (12.5, 31), (7, 37.5), (0.8, 34)).tolist()]
    m = L.poli(*cuatro([[tuple(p) for p in placa[0]]]))
    g = L.trazo(*esquina([voluta(30, 5, 20, 6.8, 3.7, 1.4, 1, 0.75, 0.35, 0.35, boton=0.7)]))
    L.pieza(m, 'laton', canto=1.5, grabado=surco(g, L, 0.2, 1.5))
    for x in (7.4, LADO - 7.4):
        for y in (7.4, LADO - 7.4):
            L.pieza(L.disco((x, y, 3.2)), 'laton', canto=3.2, grabado=surco(np.abs((L.x - x) + (L.y - y) * 0.5) < 0.4, L, 0.15, 1.6))


def caoba_copete(L):
    c = COPETE[0] / 2
    f = [
        voluta(c - 2, 46, c - 40, 32, 13, 1.6, 1, 0.08, 3.4, 1.5, 0.8, boton=3),
        voluta(c - 30, 48, c - 67, 39, 8.5, 1.5, 1, 0.08, 2.4, 1.1, 0.4, boton=2.2),
    ]
    L.pieza(L.trazo(*ambos(f, c)), 'caoba', canto=4, suave=0.4, grabado=veta(L, hondo=0.14))
    hojas = [hoja(c, 44, a, 33 - abs(a + 90) * 0.13, 12, k) for a, k in ((-90, 0), (-125, -0.15), (-55, 0.15), (-155, -0.2), (-25, 0.2))]
    for q in (hojas[3:], hojas[1:3], hojas[:1]):
        nervio = np.zeros(L.shape)
        L.pieza(L.poli(*q), 'caoba', canto=4, suave=0.35, grabado=nervio + veta(L, hondo=0.1))
    escudo = [tuple(p) for p in np.vstack([bezier((c - 13, 17), (c, 11), (c + 13, 17), n=12), bezier((c + 13, 17), (c + 14, 36), (c, 47), n=14), bezier((c, 47), (c - 14, 36), (c - 13, 17), n=14)])]
    L.pieza(L.poli(escudo), 'laton', canto=2, suave=0.3)
    L.gema(c, 29, 8, 9, 'rubi', engaste='laton', borde=1.6)
    L.pieza(L.disco((c - 40, 32, 2.6), (c + 40, 32, 2.6), (c - 67, 39, 1.9), (c + 67, 39, 1.9)), 'laton', canto=2.6)


def caoba_ala(L):
    ramas = [
        voluta(200, 74, 132, 52, 27, 1.8, 1, 0.1, 6.4, 2.6, 1.6, boton=5.5),
        voluta(166, 96, 92, 92, 21, 1.7, 1, 0.12, 4.8, 2.0, 1, boton=4.4),
        voluta(112, 112, 48, 88, 15.5, 1.6, 1, 0.12, 3.6, 1.5, boton=3.4),
    ]
    detras = [hoja(150, 70, a, l, w, k) for a, l, w, k in ((200, 74, 19, -0.15), (240, 60, 18, 0.18), (150, 62, 17, 0.1), (275, 50, 16, 0.2))]
    detras += [hoja(74, 104, a, l, w, k) for a, l, w, k in ((175, 66, 13, -0.12), (215, 58, 14, 0.12), (250, 42, 13, 0.2), (140, 34, 12, -0.1))]
    from scipy import ndimage as nd

    for h in detras:
        m = L.poli(h)
        d = nd.distance_transform_edt(m) / L.k
        # Nervio central y costillas, como hoja tallada a gubia.
        L.pieza(m, 'caoba', canto=6, suave=0.4, grabado=veta(L, hondo=0.12) + 0.35 * np.sin(d * 2.4))
    for r in reversed(ramas):
        L.pieza(L.trazo(r), 'caoba', canto=7, suave=0.45, grabado=veta(L, hondo=0.16))
        filo = [(x, y, max(0.45, rr * 0.16)) for x, y, rr in r]
        L.pieza(L.trazo(filo), 'laton', canto=0.8, sombra=0.35)
    for x, y, r in ((132, 52, 6), (92, 92, 4.8), (48, 88, 3.8)):
        L.gema(x, y, r, r, 'rubi', engaste='laton', borde=1.8)


# ── Forja: balcón de hierro del Casco, con hojas y remates dorados ──────────
def forja_marco(L):
    m, _ = riel(L, 5.4, 1.5)
    L.pieza(m, 'hierro', canto=1.5)
    m, _ = riel(L, 10.6, 1.3)
    L.pieza(m, 'hierro', canto=1.3, grabado=cuerda(L, 10.6, 4, 0.9))
    # Abrazaderas doradas cada 20 px.
    s, (_, dist) = a_lo_largo(L), riel(L, 8, 1)
    ds = (s + 10) % 20 - 10
    L.pieza((np.abs(ds) < 1.5) & (np.abs(dist - 8) < 4.6), 'oro', canto=1.3, sombra=0.5)
    r = [
        voluta(37, 10.6, 24, 18.5, 6.8, 1.35, -1, 0.75, 1.3, 1.0, boton=2.0),
        voluta(36, 5.4, 25.5, 3.4, 3.0, 1.0, 1, 0.3, 1.0, 0.8, boton=1.3),
    ]
    L.pieza(L.trazo(*esquina(r)), 'hierro', canto=1.4)
    L.pieza(L.disco(*[(p[0], p[1], 2.0) for t in esquina([r[0]]) for p in t[-1:]]), 'oro', canto=2)
    L.pieza(L.poli(*cuatro([hoja(9, 9, 45 + a, 17 - abs(a) * 0.08, 6, 0.1 * np.sign(a)) for a in (-32, 32)])), 'oro', canto=2.4, suave=0.3)
    L.pieza(L.poli(*cuatro([hoja(8, 8, 45, 19, 6)])), 'oro', canto=2.4, suave=0.3)
    for x in (8.4, LADO - 8.4):
        for y in (8.4, LADO - 8.4):
            L.pieza(L.disco((x, y, 4.8)), 'hierro', canto=2)
            L.pieza(L.disco((x, y, 3.1)), 'oro', canto=3.1, sombra=0.4)


def forja_copete(L):
    c = COPETE[0] / 2
    t = [
        voluta(c - 4, 47, c - 26, 33, 11, 1.6, 1, 0.1, 2.4, 1.6, boton=3),
        voluta(c - 24, 47, c - 53, 38, 8.4, 1.5, 1, 0.1, 2.0, 1.4, boton=2.5),
        [(c - 70, 47, 1.5), (c - 70, 27, 1.3)],
        [(4, 47.5, 1.9), (2 * c - 4, 47.5, 1.9)],
    ]
    L.pieza(L.trazo(*ambos(t, c)), 'hierro', canto=2)
    puntas = [hoja(c - 70, 30, -90, 17, 6.6), hoja(c - 40, 47, -100, 24, 7, 0.1), hoja(c - 12, 24, -118, 18, 7, -0.1)]
    L.pieza(L.poli(*ambos(puntas, c)), 'oro', canto=2.6, suave=0.3)
    bolas = [(c - 26, 33, 2.8), (c - 53, 38, 2.4), (c - 70, 31, 2.3)]
    L.pieza(L.disco(*bolas, *[(2 * c - x, y, r) for x, y, r in bolas]), 'oro', canto=2.6)
    for n, r, w, d in ((8, 19, 10, 22.5), (8, 14, 8, 0)):
        L.pieza(L.poli(*[hoja(c, 29, a + d, r, w) for a in np.arange(0, 360, 360 / n)]), 'oro', canto=3, suave=0.35)
    L.pieza(L.disco((c, 29, 7.4)), 'hierro', canto=2)
    L.gema(c, 29, 5, 5, 'turquesa', borde=1)


def forja_ala(L):
    t = [
        [(200, 70, 3), (30, 70, 2.4)],
        voluta(196, 70, 142, 42, 23, 1.9, 1, 0.12, 3.2, 2.0, boton=4),
        voluta(196, 70, 142, 98, 23, 1.9, -1, 0.88, 3.2, 2.0, boton=4),
        voluta(126, 70, 88, 50, 16, 1.7, 1, 0.12, 2.6, 1.7, boton=3.2),
        voluta(126, 70, 88, 90, 16, 1.7, -1, 0.88, 2.6, 1.7, boton=3.2),
        voluta(74, 70, 50, 57, 10, 1.5, 1, 0.12, 2.1, 1.4, boton=2.5),
        voluta(74, 70, 50, 83, 10, 1.5, -1, 0.88, 2.1, 1.4, boton=2.5),
    ]
    L.pieza(L.trazo(*t), 'hierro', canto=2.8, suave=0.3)
    h = [hoja(172, 66, 236, 38, 12, 0.2), hoja(172, 74, 124, 38, 12, -0.2), hoja(112, 66, 230, 30, 10, 0.2), hoja(112, 74, 130, 30, 10, -0.2), hoja(68, 67, 222, 20, 7, 0.2), hoja(68, 73, 138, 20, 7, -0.2)]
    h += [hoja(34, 70, a, 32 - abs(180 - a) * 0.12, 11, k) for a, k in ((145, 0.12), (215, -0.12), (180, 0))]
    from scipy import ndimage as nd

    for q in h:
        m = L.poli(q)
        L.pieza(m, 'oro', canto=4, suave=0.35, grabado=0.22 * np.sin(nd.distance_transform_edt(m) / L.k * 3.2))
    L.pieza(L.disco((142, 42, 4.2), (142, 98, 4.2), (88, 50, 3.4), (88, 90, 3.4), (50, 57, 2.6), (50, 83, 2.6)), 'oro', canto=3.6)
    for x, r in ((174, 7), (114, 5.6), (70, 4.4), (36, 4.2)):
        L.pieza(L.disco((x, 70, r)), 'hierro', canto=2.4)
        L.gema(x, 70, r * 0.62, r * 0.62, 'turquesa', borde=1)


# ── Nácar: concha y perla sobre plata ───────────────────────────────────────
def concha(L, x, y, r, ang, abre, gajos, mat='nacar', engaste='plata'):
    """Abanico de concha con sus gajos, visto de frente; `ang` es hacia dónde se abre."""
    dx, dy = L.x - x, L.y - y
    rr = np.hypot(dx, dy)
    a = (np.degrees(np.arctan2(dy, dx)) - ang + 180) % 360 - 180
    u = a / abre  # −1…1 de un lado al otro
    onda = np.abs(np.cos(np.pi * gajos * (u + 1) / 2 + np.pi / 2))
    lim = r * (0.90 + 0.10 * onda) * (1 - 0.16 * u**2)
    fuera = (np.abs(u) < 1) & (rr < lim)
    L.pieza(fuera | (rr < r * 0.1), engaste, canto=r * 0.08 + 0.4)
    m = (np.abs(u) < 0.95) & (rr < lim - r * 0.075) & (rr > r * 0.07)
    h = r * 0.16 * onda * np.clip(rr / r, 0, 1) + r * 0.10 * np.sin(np.clip(rr / r, 0, 1) * np.pi)
    h = h + 0.03 * r * np.sin(rr / r * 26) * 0.35
    L.pieza(m, mat, h=h, sombra=0, filo=0.25)


def nacar_marco(L):
    m, dist = riel(L, 7.4, 4.2)
    L.pieza(m, 'plata', canto=1.2)
    s = a_lo_largo(L)
    # Lascas de nácar separadas por filetes de plata: 8 px de paso (5 por trozo).
    ds = np.abs((s + (dist - 7.4) * 0.6) % 8 - 4)
    L.pieza((ds < 3.6) & (np.abs(dist - 7.4) < 2.5), 'nacar', canto=1.1, sombra=0, filo=0.25)
    m, _ = riel(L, 12.6, 0.55)
    L.pieza(m, 'plata', canto=0.55, sombra=0.4)
    L.pieza(L.trazo(*esquina([voluta(38, 12.6, 28, 17.6, 4.6, 1.5, -1, 0.75, 0.6, 0.5, boton=1.1)])), 'plata', canto=0.8)
    for x, y, a in ((5.5, 5.5, 45), (LADO - 5.5, 5.5, 135), (5.5, LADO - 5.5, -45), (LADO - 5.5, LADO - 5.5, -135)):
        concha(L, x, y, 25, a, 52, 7)
        L.gema(x + 1.5 * np.sign(60 - x), y + 1.5 * np.sign(60 - y), 3.6, 3.6, 'perla', engaste='plata', borde=0.9)


def nacar_copete(L):
    c = COPETE[0] / 2
    t = [
        voluta(c - 8, 47, c - 42, 38, 9, 1.8, 1, 0.08, 1.9, 1.0, boton=2.2),
        voluta(c - 38, 48, c - 64, 42, 6, 1.6, 1, 0.08, 1.5, 0.8, boton=1.7),
        grosor(bezier((c - 58, 48.5), (c - 68, 51), (c - 74, 47), (c - 83, 49)), 1.2, 0.3),
    ]
    L.pieza(L.trazo(*ambos(t, c)), 'plata', canto=1.8)
    concha(L, c, 45, 41, -90, 58, 11)
    concha(L, c - 21, 48, 19, -128, 42, 6)
    concha(L, c + 21, 48, 19, -52, 42, 6)
    L.gema(c - 42, 38, 3.2, 3.2, 'perla', engaste='plata', borde=0.9)
    L.gema(c + 42, 38, 3.2, 3.2, 'perla', engaste='plata', borde=0.9)
    L.gema(c, 43, 6.8, 6.8, 'perla', engaste='plata', borde=1.6)


def nacar_ala(L):
    olas = [
        voluta(200, 92, 128, 96, 20, 1.9, 1, 0.1, 3.4, 1.4, 0.6, boton=3.4),
        voluta(150, 118, 78, 100, 15, 1.8, 1, 0.12, 2.8, 1.2, boton=2.8),
        voluta(98, 120, 42, 98, 10, 1.7, 1, 0.12, 2.2, 1.0, boton=2.2),
        grosor(bezier((60, 114), (44, 122), (26, 106), (3, 112)), 1.8, 0.3),
        voluta(196, 50, 172, 24, 11, 1.7, -1, 0.35, 2.0, 1.0, boton=2.2),
    ]
    concha(L, 150, 88, 74, -118, 46, 11)
    concha(L, 96, 98, 47, -126, 44, 9)
    concha(L, 54, 102, 29, -134, 42, 7)
    L.pieza(L.trazo(*olas), 'plata', canto=2.8, suave=0.3)
    for x, y, q in ((152, 88, 6.5), (97, 97, 4.4), (55, 101, 3)):
        L.gema(x, y, q, q, 'turquesa', engaste='plata', borde=1.3)
    for x, y, r in ((128, 96, 7.5), (78, 100, 5.8), (42, 98, 4.2), (172, 24, 4), (18, 96, 2.8), (10, 88, 2)):
        L.gema(x, y, r, r, 'perla', engaste='plata', borde=1.2)


# ── Nubes labradas: volutas de nube con cuerpo, filo de oro y sol ───────────
def nube(L, lobulos, rizos=(), filo=1.0, corte=None, tono=None):
    """Una nube de bultos redondos con filo de oro. `rizos`: (x, y, r, sentido, desde) sobre los bultos."""
    base = True if corte is None else L.y < corte
    fuera = L.disco(*[(x, y, r + filo) for x, y, r in lobulos]) & (True if corte is None else L.y < corte + filo)
    L.pieza(fuera, 'oro', canto=filo * 1.3, suave=0.15)
    H = np.full(L.shape, -5.0)
    for x, y, r in lobulos:
        H = np.maximum(H, 0.62 * np.sqrt(np.clip(r * r - (L.x - x) ** 2 - (L.y - y) ** 2, 0, None)) + 0.10 * r)
    from scipy import ndimage as nd

    H = nd.gaussian_filter(H, 0.35 * L.k)
    m = L.disco(*lobulos) & base
    g = [grosor(espiral(x, y, r, 1.7, s, d, 0.14), r * 0.045 + 0.12, r * 0.05 + 0.15, r * 0.05, boton=r * 0.12 + 0.15) for x, y, r, s, d in rizos]
    ranura = L.trazo(*[[(x, y, q + 0.35) for x, y, q in t] for t in g]) & m if g else None
    L.pieza(m, 'nube', h=H, sombra=0, filo=0.2, grabado=surco(ranura, L, 0.3, 0.9) if g else None, tinte=tono)
    if g:
        L.pieza(L.trazo(*g) & m, 'oro', canto=0.9, sombra=0.25, caida=0.5, filo=0.2)


def nimbo_marco(L):
    m, _ = riel(L, 6.8, 2.0)
    L.pieza(m, 'oro', canto=2)
    m, _ = riel(L, 11.4, 0.6)
    L.pieza(m, 'oro', canto=0.6, sombra=0.4)
    L.pieza(cuentas(L, 6.8, 10, 1.7), 'perla', canto=1.7, sombra=0.4, filo=0.4)
    for sx in (0, 1):
        for sy in (0, 1):
            q = lambda t: (LADO - t[0] if sx else t[0], LADO - t[1] if sy else t[1], *t[2:])  # noqa: B023, E731
            g = 1 if sx == sy else -1
            d = (0.5 if sx else 0.0) + (0.25 if sx == sy else -0.25)
            nube(L, [q(t) for t in ((34, 8, 3.4), (28, 9.5, 4.8), (8, 34, 3.4), (9.5, 28, 4.8), (21, 21, 4.6))], filo=0.8)
            nube(L, [q(t) for t in ((21, 9.5, 6.4), (9.5, 21, 6.4), (12, 12, 9.6))], [(*q((12.4, 12.4)), 7.2, g, d)], filo=0.8)


def nimbo_copete(L):
    c = COPETE[0] / 2
    rayos = [hoja(c + 9 * math.cos(math.radians(a)), 32 + 9 * math.sin(math.radians(a)), a, 22 if i % 2 else 16, 7) for i, a in enumerate(np.arange(-180, 1, 15))]
    L.pieza(L.poli(*rayos), 'oro', canto=2.2, suave=0.3)
    L.gema(c, 30, 11, 11, 'rubi', borde=2.6)
    L.pieza(L.trazo(*ambos([grosor(bezier((c - 40, 48), (c - 60, 51), (c - 70, 45), (c - 83, 48)), 1.9, 0.4)], c)), 'oro', canto=1.6)
    for s in (-1, 1):
        nube(L, [(c + s * x, y, r) for x, y, r in ((59, 44, 5), (50, 40, 7), (40, 37, 8), (30, 40, 8))], [(c + s * 49.5, 40.5, 5, s, 0.25)], corte=48, filo=0.9)
        nube(L, [(c + s * x, y, r) for x, y, r in ((40, 45, 5.5), (32, 38.5, 9.5), (20, 42, 8), (10, 46, 6))], [(c + s * 31, 38.5, 7.4, s, 0.25)], corte=50, filo=0.9)


def nimbo_ala(L):
    f = 0.9  # que ninguna nube toque el canto de dentro: aquí no hay placa que tape el corte
    colas = [
        grosor(bezier((198, 112), (150, 124), (90, 106), (2, 118)), 3.2, 0.3),
        grosor(bezier((186, 118), (150, 134), (110, 122), (56, 131)), 2.4, 0.3),
        grosor(bezier((120, 40), (92, 26), (66, 40), (36, 30)), 2.2, 0.3),
        grosor(bezier((66, 78), (46, 68), (30, 80), (6, 72)), 2.2, 0.3),
    ]
    L.pieza(L.trazo(*colas), 'oro', canto=2.4, suave=0.3)
    lejos = np.array([0.80, 0.82, 0.98])
    nube(L, [(x * f, y, r) for x, y, r in [(118, 44, 13), (136, 32, 17), (158, 30, 18), (178, 40, 16), (194, 56, 15), (150, 52, 22)]], [(x * f, y, r, s, d) for x, y, r, s, d in [(156, 31, 13.5, 1, 0.45), (181, 43, 11, -1, 0.1)]], tono=lejos, filo=1.3)
    nube(L, [(x * f, y, r) for x, y, r in [(38, 98, 9), (54, 90, 13), (72, 78, 17), (92, 74, 16), (88, 96, 18)]], [(x * f, y, r, s, d) for x, y, r, s, d in [(71, 79, 12.5, 1, 0.45)]], corte=108, filo=1.3)
    nube(L, [(x * f, y, r) for x, y, r in [(104, 98, 15), (112, 76, 18), (134, 64, 24), (158, 72, 21), (180, 82, 18), (196, 96, 15), (150, 98, 24), (176, 104, 18), (124, 100, 18)]], [(x * f, y, r, s, d) for x, y, r, s, d in [(134, 66, 19, 1, 0.45), (167, 82, 14, -1, 0.1)]], corte=114, filo=1.4)
    nube(L, [(x * f, y, r) for x, y, r in [(70, 110, 7), (82, 104, 10), (98, 104, 12), (114, 110, 9)]], [(x * f, y, r, s, d) for x, y, r, s, d in [(97, 104.5, 8.4, 1, 0.45)]], corte=117, filo=1.2)
    L.gema(20, 95, 3.4, 3.4, 'rubi', borde=1.2)
    L.gema(98, 28, 2.6, 2.6, 'rubi', borde=1)


# ── Barro: loza de barro rojo con engobe crema y tizne ──────────────────────
def pintura(L, m, mat, h=0.18):
    """Una mano de color sobre el barro: casi sin relieve ni sombra."""
    L.pieza(m, mat, canto=h, sombra=0, filo=0.12)


def plato(L, x, y, r, dientes=16, centro='espiral'):
    """Plato pintado visto de frente: borde, corona de triángulos y dibujo en el centro."""
    d = np.hypot(L.x - x, L.y - y)
    a = np.arctan2(L.y - y, L.x - x) / (2 * np.pi)
    q = np.clip(d / r, 0, 1)
    L.pieza(d < r, 'terracota', h=r * 0.16 * np.where(q > 0.84, np.sqrt(np.clip(1 - ((q - 0.92) / 0.08) ** 2, 0, 1)), 0.25 + 0.5 * q**2) + golpes(L, 0.08), sombra=0.6)
    onda = np.abs((a * dientes) % 1 - 0.5) * 2
    pintura(L, (q < 0.80) & (q > 0.50), 'engobe')
    pintura(L, (q < 0.78) & (q > 0.52 + 0.25 * onda), 'tizne')
    pintura(L, np.abs(q - 0.46) < 0.022, 'tizne')
    if centro == 'espiral':
        pintura(L, L.trazo(grosor(espiral(x, y, r * 0.37, 2.0, 1, 0.5, 0.1), r * 0.055, r * 0.04, boton=r * 0.07)), 'engobe')
    else:
        pintura(L, L.poli(*[hoja(x, y, b, r * 0.38, r * 0.17) for b in np.arange(0, 360, 45)]), 'engobe')
        pintura(L, d < r * 0.1, 'tizne')


def barro_marco(L):
    m, dist = riel(L, 7.2, 4.8)
    s = a_lo_largo(L)
    L.pieza(m, 'terracota', canto=2.2, grabado=golpes(L, 0.12))
    pintura(L, np.abs(dist - 7.2) < 2.6, 'engobe')
    pintura(L, (np.abs(dist - 7.2) < 2.3) & ((dist - 4.9) / 4.6 > np.abs((s % 5) / 5 - 0.5) * 2), 'tizne')
    for x in (13, LADO - 13):
        for y in (13, LADO - 13):
            plato(L, x, y, 12, dientes=12)


def barro_copete(L):
    c = COPETE[0] / 2
    m = L.poli(escalones(c, 51, (80, 60, 42), 6.5))
    L.pieza(m, 'terracota', canto=2.2, grabado=golpes(L, 0.2))
    pintura(L, (L.y > 46.2) & (L.y < 49.4) & (np.abs(L.x - c) < 77) & ((L.y - 46.2) / 3.2 > np.abs(((L.x - c) % 5) / 5 - 0.5) * 2), 'engobe')
    pintura(L, L.trazo(*ambos([grosor(espiral(c - 49, 41.6, 3.4, 1.4, 1, 0.5, 0.1), 0.6, 0.5), grosor(espiral(c - 34, 37, 5, 1.6, 1, 0.5, 0.1), 0.75, 0.6)], c)), 'engobe')
    plato(L, c, 28, 23, dientes=20, centro='flor')


def barro_ala(L):
    for r0, mat in ((8.5, 'terracota'),):
        L.pieza(L.trazo(grosor(bezier((202, 72), (150, 104), (80, 116), (8, 100)), r0, 2)), mat, canto=5, grabado=golpes(L, 0.25))
    pintura(L, L.trazo(grosor(bezier((202, 70), (150, 102), (80, 114), (12, 99.5)), 3.4, 0.6)), 'engobe')
    pintura(L, L.disco(*[(x, y, 1.7 - 1.1 * i / 24) for i, (x, y) in enumerate(bezier((198, 71.5), (150, 102), (80, 114), (20, 101), n=24))]), 'tizne')
    for x, y, r, n, q in ((28, 92, 13, 10, 'espiral'), (62, 84, 21, 14, 'flor'), (142, 64, 41, 24, 'flor'), (102, 88, 25, 16, 'espiral')):
        plato(L, x, y, r, dientes=n, centro=q)


# ── Arrecife: ramas de coral, estrella y caracolas sobre arena ──────────────
def rama(x, y, ang, largo, r, niveles, abre=30, semilla=1):
    """Rama de coral que se parte en dos; las puntas acaban en botón."""
    rng = np.random.default_rng(semilla)
    out = []

    def crece(x, y, a, q, r, n):
        b = a + rng.uniform(-12, 12)
        x1, y1 = x + math.cos(math.radians(b)) * q, y + math.sin(math.radians(b)) * q
        xm, ym = (x + x1) / 2 + rng.uniform(-1, 1) * q * 0.08, (y + y1) / 2 + rng.uniform(-1, 1) * q * 0.08
        out.append(grosor(bezier((x, y), (xm, ym), (x1, y1), n=10), r, r * 0.74, boton=0 if n else r * 1.05))
        if n:
            for s in (-1, 1):
                crece(x1, y1, a + s * rng.uniform(0.7, 1.2) * abre, q * rng.uniform(0.66, 0.84), r * 0.74, n - 1)

    crece(x, y, ang, largo, r, niveles)
    return out


def estrella(L, x, y, r, giro=-90, mat='maiz'):
    p = []
    for i in range(5):
        a = math.radians(giro + 72 * i)
        p.append([(x, y, r * 0.34), (x + math.cos(a) * r * 0.55, y + math.sin(a) * r * 0.55, r * 0.21), (x + math.cos(a) * r * 0.92, y + math.sin(a) * r * 0.92, r * 0.09)])
    m = L.trazo(*p)
    puntos = L.disco(*[(x + math.cos(math.radians(giro + 72 * i)) * r * t, y + math.sin(math.radians(giro + 72 * i)) * r * t, r * 0.05) for i in range(5) for t in (0.2, 0.4, 0.58, 0.75)])
    L.pieza(m, mat, canto=r * 0.26, suave=0.3, grabado=-surco(puntos, L, 0.2, 0.9))


def coral_marco(L):
    m, _ = riel(L, 7.2, 3.6)
    L.pieza(m, 'arena', canto=2.6, grabado=cuerda(L, 7.2, 5, 1.1))
    L.pieza(cuentas(L, 11.6, 5, 1.05), 'perla', canto=1.05, sombra=0.4, filo=0.35)
    t = rama(9, 9, 6, 11, 2.1, 2, 24, 3) + rama(9, 9, 45, 8, 1.7, 1, 34, 5)
    L.pieza(L.trazo(*cuatro(t + [diagonal(q) for q in t[:7]])), 'coral', canto=1.8)
    for x in (9.5, LADO - 9.5):
        for y in (9.5, LADO - 9.5):
            estrella(L, x, y, 10, -90 if y < 60 else 90)


def coral_copete(L):
    c = COPETE[0] / 2
    L.pieza(L.trazo(*ambos([grosor(bezier((c, 48), (c - 34, 47), (c - 58, 51), (c - 83, 47.5)), 3, 0.5)], c)), 'arena', canto=2.4)
    t = rama(c - 14, 46, -128, 15, 2.6, 3, 24, 8) + rama(c - 34, 47, -146, 10, 2.0, 2, 26, 11)
    L.pieza(L.trazo(*ambos(t, c)), 'coral', canto=2.2)
    concha(L, c, 47, 40, -90, 52, 9, 'nacar', 'oro')
    estrella(L, c, 38, 13)
    for x, y, r in ((c - 48, 44, 2.6), (c - 62, 46, 2)):
        for q in (x, 2 * c - x):
            L.gema(q, y, r, r, 'perla', borde=0.8)


def coral_ala(L):
    L.pieza(L.trazo(grosor(bezier((202, 100), (150, 122), (80, 112), (4, 118)), 6.5, 0.6)), 'arena', canto=5, grabado=golpes(L, 0.4))
    L.pieza(L.trazo(*rama(166, 106, -112, 30, 4.4, 4, 25, 21)), 'coral', canto=3.6, suave=0.3)
    L.pieza(L.trazo(*rama(92, 112, -122, 22, 3.4, 3, 26, 33)), 'coral', canto=3, suave=0.3)
    L.pieza(L.trazo(*rama(46, 113, -140, 14, 2.4, 2, 28, 5)), 'coral', canto=2.2)
    concha(L, 128, 114, 44, -100, 50, 9, 'nacar', 'oro')
    concha(L, 70, 116, 24, -110, 50, 7, 'nacar', 'oro')
    estrella(L, 176, 100, 19, -70)
    estrella(L, 98, 114, 11, -100)
    for x, y, r in ((128, 112, 5), (70, 115, 3.2), (24, 104, 3.4), (14, 92, 2.2), (30, 86, 1.7), (112, 22, 3), (100, 32, 1.9)):
        L.gema(x, y, r, r, 'turquesa' if r < 4 and y < 110 else 'perla', borde=1)


# ── Orquídeas: bejuco trenzado, hojas y la flor del Espíritu Santo ──────────
def flor(L, x, y, r, giro=-90):
    """Orquídea blanca y redonda, con el corazón violeta y su palomita dentro."""
    for ang, l, w in ((giro, 1, 0.78), (giro + 125, 0.95, 0.74), (giro - 125, 0.95, 0.74), (giro + 62, 0.98, 0.92), (giro - 62, 0.98, 0.92)):
        m = L.poli(hoja(x, y, ang, r * l, r * w))
        L.pieza(m, 'petalo', canto=r * 0.3, suave=0.35, sombra=0.45, filo=0.35)
    d = np.hypot(L.x - x, L.y - y)
    L.pieza(d < r * 0.40, 'violeta', h=r * 0.30 * (d / (r * 0.4)) ** 2, sombra=0.3, filo=0.25)
    ala = [hoja(x, y + r * 0.10, a, r * 0.32, r * 0.17, k) for a, k in ((-150, 0.2), (-30, -0.2))]
    L.pieza(L.poli(*ala) | L.disco((x, y + r * 0.02, r * 0.10)) | L.poli(hoja(x, y, 90, r * 0.30, r * 0.15)), 'petalo', canto=r * 0.08, sombra=0.4, filo=0.2)
    L.pieza(L.disco((x, y - r * 0.05, r * 0.05)), 'maiz', canto=r * 0.05, sombra=0, filo=0.15)


def ramo(L, hojas, mat='follaje'):
    from scipy import ndimage as nd

    for q in hojas:
        m = L.poli(q)
        d = nd.distance_transform_edt(m) / L.k
        L.pieza(m, mat, canto=3.4, suave=0.35, grabado=0.16 * np.sin(d * 3.0))


def orquidea_marco(L):
    s = a_lo_largo(L)
    _, dist = riel(L, 7.4, 1)
    for f, mat in ((0, 'bejuco'), (0.5, 'follaje')):
        L.pieza(np.abs(dist - 7.4 - 1.9 * np.sin(2 * np.pi * (s / 20 + f))) < 1.45, mat, canto=1.45)
    # La primera vuelta vuelve a pasar por encima en la mitad de los cruces.
    L.pieza((np.abs(dist - 7.4 - 1.9 * np.sin(2 * np.pi * s / 20)) < 1.45) & ((s % 20) < 5), 'bejuco', canto=1.45, sombra=0.3)
    h = [hoja(13, 11, 8, 23, 8, -0.1), hoja(11, 10, -8, 18, 6, 0.1), hoja(13, 13, 40, 15, 7)]
    ramo(L, cuatro(h + [diagonal(q) for q in h[:2]]))
    for x in (11.5, LADO - 11.5):
        for y in (11.5, LADO - 11.5):
            flor(L, x, y, 11.5, -90)


def orquidea_copete(L):
    c = COPETE[0] / 2
    t = [voluta(c - 6, 46, c - 38, 38, 8.5, 1.6, 1, 0.08, 1.9, 0.9, boton=1.9), voluta(c - 34, 48, c - 62, 43, 5.4, 1.5, 1, 0.08, 1.4, 0.7, boton=1.4), grosor(bezier((c - 56, 48.5), (c - 68, 51), (c - 74, 46), (c - 83, 48.5)), 1.1, 0.3)]
    L.pieza(L.trazo(*ambos(t, c)), 'bejuco', canto=1.6)
    h = [hoja(c - 12, 38, a, l, 11, k) for a, l, k in ((-168, 34, 0.1), (-140, 29, 0.1), (165, 30, -0.1))] + [hoja(c - 44, 46, -120, 14, 6), hoja(c - 52, 47, -150, 13, 5)]
    ramo(L, ambos(h, c))
    for q in (c - 28, c + 28):
        flor(L, q, 40, 11.5)
    flor(L, c, 29, 24)


def orquidea_ala(L):
    t = [
        voluta(202, 92, 132, 82, 26, 1.8, 1, 0.1, 4.2, 1.6, 0.6, boton=3.2),
        voluta(158, 110, 82, 96, 19, 1.7, 1, 0.12, 3.2, 1.3, boton=2.6),
        voluta(106, 116, 40, 98, 12, 1.6, 1, 0.12, 2.4, 1.1, boton=2.1),
        grosor(bezier((58, 112), (40, 122), (22, 106), (3, 112)), 1.7, 0.3),
        voluta(190, 74, 168, 32, 11, 1.7, -1, 0.35, 2.2, 1.0, boton=2),
    ]
    L.pieza(L.trazo(*t), 'bejuco', canto=3, suave=0.3)
    ramo(L, [hoja(150, 66, a, l, w, k) for a, l, w, k in ((205, 56, 17, -0.15), (238, 52, 17, 0.15), (268, 46, 16, 0.15), (300, 34, 13, -0.1))])
    ramo(L, [hoja(92, 92, a, l, w, k) for a, l, w, k in ((190, 44, 13, -0.12), (222, 42, 14, 0.12), (254, 36, 13, 0.15))])
    ramo(L, [hoja(46, 98, a, l, w, 0.1) for a, l, w in ((185, 30, 9), (220, 28, 10), (255, 22, 9))])
    flor(L, 152, 68, 31, -100)
    flor(L, 96, 90, 22, -80)
    flor(L, 50, 97, 14, -95)
    L.pieza(L.disco((22, 82, 2.6), (14, 74, 1.9), (118, 26, 2.8), (108, 34, 2)), 'violeta', canto=2.4)


# ── Espejos: penacho de plumas, espejitos y cascabeles de diablico ──────────
def espejito(L, x, y, r, lados=8, giro=22.5):
    p = lambda q: [(x + q * math.cos(math.radians(giro + 360 * i / lados)), y + q * math.sin(math.radians(giro + 360 * i / lados))) for i in range(lados)]  # noqa: E731
    L.pieza(L.poli(p(r)), 'oro', canto=r * 0.22)
    m = L.poli(p(r * 0.76))
    L.pieza(m, 'cristal', h=0.12 * (L.x - x) - 0.10 * (L.y - y), sombra=0, filo=0.2)
    raya = np.abs((L.x - x) + (L.y - y) * 0.8 + r * 0.25)
    L._sobre(np.ones(3), np.where(m, 0.75 * np.exp(-((raya / (r * 0.13)) ** 2)), 0))


def pluma(L, x, y, ang, largo, ancho, mat, curva=0.0):
    a = math.radians(ang)
    u, v = (L.x - x) * math.cos(a) + (L.y - y) * math.sin(a), -(L.x - x) * math.sin(a) + (L.y - y) * math.cos(a)
    v = v - curva * largo * np.clip(u / largo, 0, 1) ** 2
    m = L.poli(hoja(x, y, ang, largo, ancho, curva))
    barbas = 0.22 * np.sin((u - np.abs(v) * 1.5) * 4.2)
    L.pieza(m, mat, canto=ancho * 0.36, suave=0.3, grabado=barbas - 0.9 * np.exp(-((v / 0.45) ** 2)))


COLORES = ('grana', 'maiz', 'follaje', 'anil')


def espejos_marco(L):
    m, dist = riel(L, 7.2, 4.6)
    s = a_lo_largo(L)
    L.pieza(m, 'grana', canto=2)
    for d in (3.2, 11.2):
        n, _ = riel(L, d, 0.75)
        L.pieza(n, 'oro', canto=0.75, sombra=0.4)
    ds, dd = np.abs((s % 10) - 5), np.abs(dist - 7.2)
    L.pieza(ds + dd < 3.4, 'oro', canto=0.8, sombra=0.5)
    m = ds + dd < 2.4
    L.pieza(m, 'cristal', h=0.10 * L.x - 0.08 * L.y, sombra=0, filo=0.15)
    for i, (a, c) in enumerate(((4, 0), (86, 0), (18, 1), (72, 1), (32, 2), (58, 2), (45, 3))):
        for sx in (0, 1):
            for sy in (0, 1):
                b = a if not sx else 180 - a
                pluma(L, LADO - 9 if sx else 9, LADO - 9 if sy else 9, -b if sy else b, 30 - abs(a - 45) * -0.05 - (6 if c else 0), 6.4, COLORES[c])
    for x in (9.5, LADO - 9.5):
        for y in (9.5, LADO - 9.5):
            espejito(L, x, y, 8)


def espejos_copete(L):
    c = COPETE[0] / 2
    L.pieza(L.trazo(*ambos([grosor(bezier((c, 48), (c - 40, 46), (c - 60, 51), (c - 83, 47)), 2.8, 0.5)], c)), 'oro', canto=2)
    for i, a in enumerate((0, 12, 24, 36, 48, 60, 72, 84)):
        for s in ((-1, 1) if a else (1,)):
            pluma(L, c, 46, -90 + s * a, 42 - a * 0.02, 9.5, COLORES[i % 4], 0.05 * s)
    for x, r in ((44, 5.4), (30, 6.6), (58, 4)):
        for s in (-1, 1):
            espejito(L, c + s * x, 46 - r * 0.2, r)
    espejito(L, c, 38, 14, 12, 15)


def espejos_ala(L):
    L.pieza(L.trazo(grosor(bezier((202, 96), (150, 118), (80, 112), (4, 120)), 5, 0.6)), 'oro', canto=4)
    for x, y, r, w, base in ((44, 110, 36, 9, 3), (92, 106, 58, 13, 1), (154, 96, 84, 18, 0)):
        for i, a in enumerate(np.linspace(-172, -92, 8)):
            pluma(L, x, y, a, r * (0.86 + 0.14 * math.sin(i * 1.1 + 1)), w, COLORES[(i + base) % 4], -0.08)
    for x, y, r in ((154, 96, 17), (92, 106, 12), (44, 110, 8), (180, 108, 9), (122, 113, 8), (68, 113, 6)):
        espejito(L, x, y, r, 12 if r > 10 else 8, 15)
    L.pieza(L.disco((12, 112, 3), (22, 122, 3.4), (56, 124, 3), (108, 126, 3.6), (166, 122, 4)), 'oro', canto=3.2)


ESTILOS = ('filigrana', 'huaca', 'caoba', 'forja', 'nacar', 'nimbo', 'barro', 'coral', 'orquidea', 'espejos')
PIEZAS = {'marco': ((LADO, LADO), 2), 'copete': (COPETE, 3), 'ala_i': (ALA, 2.5), 'ala_d': (ALA, 2.5)}


def pintar(estilo, pieza, salida):
    (w, h), esc = PIEZAS[pieza]
    L = Lienzo(w, h, esc=int(esc * 2) / 2 if esc % 1 else int(esc), ss=2 if esc % 1 else 3 if esc == 3 else 4, zurda=pieza == 'ala_d')
    globals()[f'{estilo}_{pieza.split("_")[0]}'](L)
    f = Path(salida) / f'{estilo}_{pieza}.webp'
    L.imagen().save(f, quality=90, method=6, alpha_quality=95)
    return f, f.stat().st_size


if __name__ == '__main__':
    args = sys.argv[1:]
    salida = RAIZ / 'assets/art/marcos'
    if '--muestra' in args:
        i = args.index('--muestra')
        salida = Path(args[i + 1])
        del args[i : i + 2]
    salida.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(5) as ex:
        for r in [ex.submit(pintar, e, p, salida) for e in args or ESTILOS for p in PIEZAS]:
            f, n = r.result()
            print(f.name, n // 1024, 'KB')
