"""Iconos provisionales de los hechizos generales y de sus pergaminos (creador, 2026-12-29).

Los dibujos salen de `relieve.py`; los retratos de los aliados, de `render_aliados_icono.py`. El pergamino
en blanco se obtiene de los diez pergaminos de la casa (mediana por píxel). Los definitivos: CDX-ICO-16.

python3 scripts/art/render_hechizos_generales.py <carpeta con los retratos>
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from relieve import MATERIALES, Lienzo, bezier, espiral, grosor, rampa

RAIZ = Path(__file__).parents[2]
ICONOS = RAIZ / 'assets/icons'
RETRATOS = Path(sys.argv[1])

MATERIALES['llama'] = dict(r=rampa((0, '#8a1405'), (0.3, '#e04a0c'), (0.55, '#ff8a1c'), (0.8, '#ffd24a'), (1, '#fff6c0')), brillo=0.3, pot=16)
MATERIALES['aire'] = dict(r=rampa((0, '#1f6b6a'), (0.3, '#54b9ac'), (0.55, '#a9ecd9'), (0.8, '#e6fff6'), (1, '#ffffff')), brillo=0.4, pot=22)
MATERIALES['agua'] = dict(r=rampa((0, '#062a63'), (0.3, '#1668c4'), (0.55, '#3fa9f5'), (0.8, '#a8e4ff'), (1, '#ffffff')), brillo=0.8, pot=30)


def lienzo():
    return Lienzo(64, 64, esc=4, ss=3)


def llama(x, y, alto, ancho, curva=0.0):
    """Lengua de fuego con la base en (x, y)."""
    p = bezier((x, y), (x - ancho * 0.9, y - alto * 0.35), (x + curva * alto, y - alto * 0.6), (x + curva * alto * 1.5, y - alto), n=22)
    t = np.linspace(0, 1, len(p))
    return [(a, b, max(0.2, ancho * (0.55 + 0.75 * np.sin(np.pi * min(1, k + 0.18))) * (1 - k) ** 0.7)) for (a, b), k in zip(p, t)]


def ruedo():
    c = lienzo()
    aro = np.hypot((c.x - 32) / 23, (c.y - 42) / 11)
    c.pieza((aro < 1.12) & (aro > 0.72), 'caoba', canto=2.5)
    for i in sorted(range(11), key=lambda i: math.sin(i / 11 * 2 * math.pi)):
        a = i / 11 * 2 * math.pi
        x, y = 32 + 21 * math.cos(a), 42 + 9.5 * math.sin(a)
        alto = 19 + 7 * math.sin(i * 2.4) + (4 if math.sin(a) < 0 else 0)
        c.pieza(c.trazo(llama(x, y, alto, 4.6, 0.12 * (-1) ** i)), 'llama', canto=3.2, sombra=0.25, filo=0.4)
        c.pieza(c.trazo(llama(x, y - 0.5, alto * 0.5, 2.0, 0.1 * (-1) ** i)), 'maiz', canto=1.8, sombra=0, filo=0)
    return c.imagen()


def paso():
    c = lienzo()
    for i in range(9):
        a = math.radians(200 + i * 17.5)
        x0, y0, r = 32 + 14 * math.cos(a), 46 + 9 * math.sin(a), 27 + 3 * (i % 2)
        x1, y1 = 32 + r * math.cos(a), 46 + r * 0.95 * math.sin(a)
        c.pieza(c.trazo([(x0, y0, 0.5), ((x0 + x1) / 2, (y0 + y1) / 2, 2.6), (x1, y1, 0.3)]), 'arena', canto=2, sombra=0.4)
    e = np.hypot((c.x - 32) / 25, (c.y - 50) / 8)
    c.pieza(e < 1, 'bejuco', canto=4)
    for a, b in (((32, 50), (12, 53)), ((32, 50), (52, 53)), ((32, 50), (24, 57)), ((32, 50), (43, 57))):
        c.pieza(c.trazo([(*a, 1.4), (*b, 0.2)]), 'tizne', canto=1, sombra=0, filo=0)
    # Cutarra: suela, empeine trenzado y talón.
    c.pieza(c.trazo([(20, 46, 3.2), (32, 47, 3.6), (45, 45, 4.6)]), 'caoba', canto=2.2)
    c.pieza(c.poli([(19, 44), (21, 27), (31, 26), (33, 34), (44, 37), (49, 43), (47, 45)]), 'terracota', canto=3)
    for k in range(4):
        c.pieza(c.trazo([(24 + k * 5.6, 43, 0.9), (29 + k * 4.6, 33 + k * 1.4, 0.9)]), 'maiz', canto=0.9, sombra=0.3, filo=0.3)
    c.pieza(c.trazo([(20.5, 28, 1.7), (31.5, 27, 1.7)]), 'grana', canto=1.4)
    return c.imagen()


def tizon():
    c = lienzo()
    for dx, alto, an, cu in ((-6, 30, 6.2, -0.22), (7, 27, 5.8, 0.26), (0, 41, 8.2, 0.05)):
        c.pieza(c.trazo(llama(34 + dx, 45, alto, an, cu)), 'llama', canto=4.5, sombra=0.25, filo=0.45)
    c.pieza(c.trazo(llama(34, 45, 22, 4.2, -0.05)), 'maiz', canto=3, sombra=0, filo=0)
    c.pieza(c.trazo([(11, 57, 3.6), (28, 48, 4.8), (46, 39, 5.4)]), 'tizne', canto=3.6)
    for x, y, r in ((39, 41, 2.2), (45, 40, 2.6), (33, 46, 1.6), (47, 36.5, 1.4)):
        c.pieza(c.disco((x, y, r)), 'llama', canto=1.6, sombra=0, filo=0)
    for x, y, r in ((13, 24, 1.3), (53, 20, 1.5), (49, 11, 1.0), (20, 13, 1.1)):
        c.pieza(c.disco((x, y, r)), 'maiz', canto=1, sombra=0.2, filo=0.3)
    return c.imagen()


def pilon():
    c = lienzo()
    c.pieza(c.trazo(grosor(espiral(33, 38, 25, 1.7, 1, 0.55, fin=0.3), 0.5, 2.0, 1.6)), 'aire', canto=2.4)
    # Pilón de dos cabezas, como el de pilar arroz.
    giro = math.radians(-52)
    u = np.array([math.cos(giro), math.sin(giro)])
    p = lambda t: tuple(np.array([32, 32]) + u * t)
    c.pieza(c.trazo([(*p(-28), 4.6), (*p(-15), 5.8), (*p(-8), 2.7), (*p(8), 2.7), (*p(13), 6.4), (*p(24), 7.2)]), 'caoba', canto=4.4)
    for t, r in ((13.5, 6.7), (21, 7.3), (-16, 5.9)):
        v = np.array([-u[1], u[0]])
        a, b = np.array(p(t)) + v * r, np.array(p(t)) - v * r
        c.pieza(c.trazo([(*a, 0.9), (*b, 0.9)]), 'maiz', canto=0.9, sombra=0.3, filo=0.3)
    for y, x0, x1, r in ((50, 8, 44, 7), (17, 5, 22, 4.5)):
        e = espiral(x1, y - r, r, 0.75, -1, 0.25, fin=0.4)
        c.pieza(c.trazo(grosor(np.vstack([[(x0, y)], e]), 0.4, 1.2, 1.3)), 'aire', canto=1.6)
    return c.imagen()


def totuma():
    c = lienzo()
    for x, y, r, dx in ((14, 24, 3.4, -3), (24, 13, 4.2, -1), (38, 11, 3.6, 1), (50, 21, 4.4, 3), (33, 22, 5.0, 0)):
        c.pieza(c.trazo([(x - dx * 1.2, y - r * 2.1, 0.3), (x - dx * 0.4, y - r * 0.8, r * 0.5), (x, y, r)]), 'agua', canto=r * 0.9)
    borde = np.hypot((c.x - 32) / 23, (c.y - 35) / 6.5)
    cuenco = (np.hypot((c.x - 32) / 23, (c.y - 35) / 23) < 1) & (c.y > 35)
    c.pieza(cuenco | (borde < 1), 'caoba', canto=9)
    c.pieza(borde < 1, 'arena', canto=1.6, sombra=0)
    c.pieza(np.hypot((c.x - 32) / 20.5, (c.y - 35.4) / 5) < 1, 'agua', canto=2, sombra=0, filo=0.3)
    # Greca raspada y la cruz verde de la cura.
    for i in range(7):
        x = 14.5 + i * 5.8
        y = 41 + 2.2 * math.cos((x - 32) / 23 * 1.5)
        c.pieza(c.trazo([(x - 2, y + 2, 0.6), (x, y - 1.6, 0.6), (x + 2, y + 2, 0.6)]), 'engobe', canto=0.6, sombra=0, filo=0)
    c.pieza(c.caja(29, 45, 35, 57, 1) | c.caja(26, 48, 38, 54, 1), 'follaje', canto=1.8)
    return c.imagen()


def retrato(hechizo, halo, parte=1.0):
    """El aliado con contorno oscuro y un resplandor del color de su elemento, como los demás invocados."""
    im = Image.open(RETRATOS / f'{hechizo}.png').convert('RGBA')
    im = im.crop(im.getbbox())
    # De los que son muy altos solo entra el busto.
    im = im.crop((0, 0, im.width, round(im.height * parte)))
    im = im.crop(im.getbbox())
    k = 206 / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    base = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
    base.paste(im, ((256 - im.width) // 2, (256 - im.height) // 2))
    a = base.getchannel('A')
    out = Image.new('RGBA', (256, 256), (*halo, 0))
    out.putalpha(a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * 0.6)))
    filo = Image.new('RGBA', (256, 256), (30, 14, 12, 0))
    filo.putalpha(a.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(0.8)))
    return Image.alpha_composite(Image.alpha_composite(out, filo), base)


HECHIZOS = {
    'hearth_ring': ruedo,
    'make_way': paso,
    'hearth_ember': tizon,
    'wind_pestle': pilon,
    'trick_totuma': totuma,
    'call_diablico': lambda: retrato('call_diablico', (255, 120, 40), 0.52),
    'call_crab': lambda: retrato('call_crab', (70, 190, 255)),
    'call_heron': lambda: retrato('call_heron', (190, 255, 220), 0.56),
}
# Aliado que trae cada hechizo: su retrato es también el icono del aliado.
ALIADOS = {'call_diablico': 'mirror_diablico', 'call_crab': 'shore_crab', 'call_heron': 'mending_heron'}
DE_LA_CASA = ['light_bandage', 'stone_skin', 'wolf_spirit', 'gust', 'rime_shard', 'time_echo', 'bramble_snare', 'seer_dust', 'still_aegis', 'weapon_mastery']


def main():
    hojas = np.stack([np.asarray(Image.open(ICONOS / f'items/scroll_{h}.png').convert('RGBA'), float) for h in DE_LA_CASA])
    blanco = np.median(hojas, 0)
    # Donde los diez dibujos se cruzan, la mediana ensucia: ahí va el papel liso del borde de la hoja.
    y, x = np.mgrid[0:256, 0:256]
    centro = np.clip(1.25 - np.hypot((x - 128) / 66, (y - 128) / 58), 0, 1)[..., None] ** 0.5
    papel = np.median(blanco[75:180, 72:80].reshape(-1, 4), 0)
    blanco = blanco * (1 - centro) + papel * centro
    blanco = Image.fromarray(blanco.astype('uint8'), 'RGBA')
    for id_, dibujar in HECHIZOS.items():
        im = dibujar()
        im.save(ICONOS / f'spells/{id_}.png', optimize=True)
        if id_ in ALIADOS:
            im.save(ICONOS / f'pets/{ALIADOS[id_]}.png', optimize=True)
        p = blanco.copy()
        p.alpha_composite(im.resize((132, 132), Image.LANCZOS), (62, 62))
        p.quantize(256, method=Image.Quantize.FASTOCTREE).save(ICONOS / f'items/scroll_{id_}.png', optimize=True)


main()
