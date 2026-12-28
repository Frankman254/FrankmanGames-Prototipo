# ISLA-NAV-01: piezas grandes de las cuatro zonas de la isla de Navidad (creador, 2026-12-28). Un nodo por
# pieza en assets/models/isla_navidad.glb, con el pivote en el suelo y la fachada en −Y. Formas propias,
# escritas desde cero; nombres provisionales.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/isla_navidad.py [-- --vista carpeta]
#
# Duendes: isla_taller, isla_tren, isla_baston, isla_regalos · Adornos: isla_gran_pino, isla_bola,
# isla_estrella · Espejos: isla_espejo, isla_arco_hielo, isla_candelabro, isla_cristales ·
# Cumbre: isla_chiva, isla_tarima, isla_pena · Costa: isla_palma
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg  # noqa: E402
from navidad_familias import Forja, M, comunes, falda_pino, pulir  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
VISTA = ARGS[ARGS.index('--vista') + 1] if '--vista' in ARGS else None
TAU = 2 * math.pi
rng = random.Random(81)


def lazo(b, m, x, y, z, r, mat='oro'):
    for s in (1, -1):
        b.aro((x + s * r * 0.95, y, z + r * 0.55), r * 0.72, r * 0.24, m[mat], None, normal=(s * 0.35, 1, 0), lados=16, plano=0.75)
        b.barrido([(x, y, z), (x + s * r, y - r * 0.5, z + r * 0.05), (x + s * r * 1.8, y - r * 0.9, z - r * 0.3)], [r * 0.18, r * 0.3, r * 0.26], m[mat], None, lados=6, plano=0.4)
    b.blob((x, y, z + r * 0.22), (r * 0.42,) * 3, m[mat], None)


def regalo(b, m, x, y, z, s, t, cinta='oro'):
    """Caja de regalo con cinta en cruz y lazo."""
    w, d, h = s
    b.caja((x, y, z + h * 0.42), (w, d, h * 0.84), m[t], None, 0.05)
    b.caja((x, y, z + h * 0.9), (w * 1.1, d * 1.1, h * 0.2), m[t], None, 0.04)
    b.box((x, y, z + h * 0.5), (w * 0.17, d * 1.115, h * 1.012), m[cinta])
    b.box((x, y, z + h * 0.5), (w * 1.115, d * 0.17, h * 1.012), m[cinta])
    lazo(b, m, x, y, z + h, min(w, d) * 0.26, cinta)


def nieve_en(b, m, x, y, z, w, d, h=0.12):
    b.caja((x, y, z), (w, d, h), m['nieve'], None, h * 0.45, 3)


def bandas(b, m, pts, r, mats=('rojo', 'blanco'), lados=14):
    """Barra de dulce: tramos alternos a lo largo de la curva."""
    for i, (a, c) in enumerate(zip(pts, pts[1:])):
        b.barrido([a, c], [r, r], m[mats[i % len(mats)]], None, lados=lados, tapas=i in (0, len(pts) - 2))


def curva_baston(alto, r, x=0.0, y=0.0, lado=1, n=16):
    recto = alto - r
    k = int(n * 0.5)
    pts = [(x, y, recto * i / k) for i in range(k)]
    for i in range(n - k + 1):
        t = math.pi * i / (n - k) * 1.08
        pts.append((x + lado * (r - r * math.cos(t)), y, recto + r * math.sin(t)))
    return pts


def isla_taller(b, m):
    """El taller es una caja de regalo enorme: la tapa es el techo y la cinta enmarca la puerta."""
    b.caja((0, 0, 0.12), (5.6, 5.0, 0.24), m['madera'], None, 0.05)
    b.caja((0, 0, 1.75), (5.0, 4.4, 3.1), m['rojo'], None, 0.12)
    for x in (-1.85, 1.85):
        b.box((x, 0, 1.75), (0.42, 4.46, 3.12), m['oro'])
    b.box((0, 0, 2.95), (5.06, 4.46, 0.34), m['oro'])
    b.caja((0, 0, 3.55), (5.7, 5.1, 0.75), m['verde'], None, 0.14)
    b.box((0, 0, 3.56), (0.62, 5.14, 0.77), m['oro'])
    b.box((0, 0, 3.56), (5.74, 0.62, 0.77), m['oro'])
    for sx, sy in ((-1.6, -1.45), (1.6, -1.45), (-1.6, 1.45), (1.6, 1.45)):
        nieve_en(b, m, sx, sy, 3.97, 2.4, 2.0, 0.26)
    lazo(b, m, 0, 0, 3.95, 0.85)
    b.caja((0, -2.24, 1.15), (1.5, 0.16, 2.1), m['madera'], None, 0.06)   # puerta
    b.caja((0, -2.3, 1.13), (1.2, 0.16, 1.85), m['verde'], None, 0.05)
    b.aro((0, -2.42, 1.62), 0.26, 0.075, m['pino'], None, normal=(0, 1, 0))
    b.blob((0.42, -2.42, 1.05), (0.06, 0.06, 0.06), m['oro'], None)
    for x in (-1.12, 1.12):
        for k in (0, 1):
            bandas(b, m, curva_baston(2.5, 0.28, x * 1.05, -2.62, -1 if x > 0 else 1), 0.085) if k == 0 else None
    for x in (-1.85, 1.85):   # ventanas redondas
        b.barrido([(x, -2.2, 1.75), (x, -2.3, 1.75)], [0.46, 0.46], m['luz'], None, lados=20)
        b.aro((x, -2.3, 1.75), 0.48, 0.075, m['blanco'], None, normal=(0, 1, 0), lados=20)
        b.box((x, -2.33, 1.75), (0.92, 0.04, 0.06), m['blanco'])
        b.box((x, -2.33, 1.75), (0.06, 0.04, 0.92), m['blanco'])
    b.torno(1.7, 1.1, [(0.36, 3.6), (0.34, 5.1), (0.46, 5.12), (0.46, 5.36), (0.3, 5.38)], m['carbon'], None)
    b.torno(1.7, 1.1, [(0.5, 5.34), (0.46, 5.5), (0.2, 5.6)], m['nieve'], None)
    for s in (-1, 1):
        nieve_en(b, m, s * 2.1, -2.45, 0.2, 1.2, 0.7, 0.4)


def isla_tren(b, m):
    """Tren de juguete con un vagón de regalos."""
    def rueda(x, y, z, r):
        b.barrido([(x, y - 0.08, z), (x, y + 0.08, z)], [r, r], m['carbon'], None, lados=16)
        b.barrido([(x, y - 0.11, z), (x, y + 0.11, z)], [r * 0.45, r * 0.45], m['oro'], None, lados=10)
    for x, w in ((-1.35, 2.2), (1.55, 2.3)):
        b.caja((x, 0, 0.52), (w, 1.1, 0.2), m['madera'], None, 0.04)
        for sx in (-0.62, 0.62):
            for y in (-0.6, 0.6):
                rueda(x + sx, y, 0.34, 0.34)
    b.barrido([(-0.3, 0, 0.5), (0.5, 0, 0.5)], [0.05, 0.05], m['carbon'], None, lados=8)
    b.barrido([(-2.42, 0, 1.12), (-0.95, 0, 1.12)], [0.46, 0.46], m['rojo'], None, lados=22)
    for x in (-2.4, -1.75, -1.1):
        b.aro((x, 0, 1.12), 0.46, 0.045, m['oro'], None, normal=(1, 0, 0), lados=22)
    b.blob((-2.5, 0, 1.12), (0.18, 0.2, 0.2), m['luz'], None)
    b.torno(-2.05, 0, [(0.13, 1.5), (0.12, 1.85), (0.24, 2.1), (0.2, 2.12)], m['oro'], None)
    b.blob((-1.5, 0, 1.62), (0.17, 0.17, 0.2), m['oro'], None)
    b.caja((-0.62, 0, 1.35), (0.8, 1.04, 1.5), m['verde'], None, 0.06)
    b.caja((-0.62, 0, 2.18), (1.08, 1.3, 0.14), m['oro'], None, 0.05)
    nieve_en(b, m, -0.62, 0, 2.3, 0.96, 1.16, 0.16)
    for y in (-0.53, 0.53):
        b.caja((-0.62, y, 1.62), (0.46, 0.05, 0.46), m['luz'], None, 0.02)
    b.caja((1.55, 0, 0.9), (2.2, 1.06, 0.62), m['azul'], None, 0.05)
    b.box((1.55, 0, 1.2), (2.26, 1.12, 0.08), m['oro'])
    regalo(b, m, 0.95, 0.05, 1.05, (0.72, 0.7, 0.62), 'rojo')
    regalo(b, m, 1.85, -0.12, 1.05, (0.8, 0.62, 0.8), 'verde', 'rojo')
    regalo(b, m, 2.3, 0.22, 1.05, (0.46, 0.46, 0.46), 'rosa')


def isla_baston(b, m):
    bandas(b, m, curva_baston(3.5, 0.55, n=20), 0.19, lados=16)
    b.torno(0, 0, [(0.75, -0.05), (0.66, 0.14), (0.4, 0.26), (0.12, 0.3)], m['nieve'], None, lados=16)
    lazo(b, m, 0, -0.24, 1.7, 0.36, 'verde')


def isla_regalos(b, m):
    regalo(b, m, -0.55, 0.2, 0, (1.3, 1.2, 1.1), 'verde', 'rojo')
    regalo(b, m, 0.75, 0.1, 0, (1.05, 1.0, 0.85), 'rojo')
    regalo(b, m, 0.1, -0.85, 0, (0.7, 0.66, 0.6), 'azul')
    regalo(b, m, -0.45, 0.25, 1.22, (0.78, 0.76, 0.72), 'rosa')
    b.torno(0, 0, [(1.75, -0.06), (1.6, 0.06), (1.2, 0.12)], m['nieve'], None, lados=20)


def isla_gran_pino(b, m):
    """El pino que da nombre a la mazmorra: se ve desde el otro lado de la zona."""
    b.torno(0, 0, [(1.5, -0.1), (1.05, 0.6), (0.9, 3.2)], m['madera'], None, lados=14)
    for i in range(9):   # raíces
        t = TAU * i / 9
        b.barrido([(0.8 * math.cos(t), 0.8 * math.sin(t), 0.55), (1.9 * math.cos(t), 1.9 * math.sin(t), 0.18), (2.8 * math.cos(t + 0.15), 2.8 * math.sin(t + 0.15), -0.12)], [0.34, 0.22, 0.08], m['madera'], None, lados=8)
    pisos = ((2.4, 6.0, 4.3, 13), (4.7, 8.0, 3.6, 12), (6.8, 10.0, 2.9, 11), (8.9, 12.0, 2.15, 10), (11.0, 13.9, 1.35, 8))
    for i, (z0, z1, r, n) in enumerate(pisos):
        falda_pino(b, m, z0, z1, r, None, n)
        k = 12 - i * 2
        for j in range(k):
            t = TAU * (j + i * 0.4) / k
            q = (r * 0.93 * math.cos(t), r * 0.93 * math.sin(t), z0 + 0.12)
            tam = 0.3 - i * 0.03
            b.blob(q, (tam,) * 3, m[('rojo', 'oro', 'azul', 'rosa')[j % 4]], None)
            b.blob((r * 0.72 * math.cos(t + 0.26), r * 0.72 * math.sin(t + 0.26), z0 + (z1 - z0) * 0.32), (0.13,) * 3, m['luz'], None, subdiv=1)
    b.estrella((0, 0, 14.6), 1.15, m['luz'], None)


def isla_bola(b, m):
    """Adorno gigante caído, medio hundido en la nieve."""
    c = Vector((0, 0, 1.05))
    b.blob(c, (1.4, 1.4, 1.4), m['dulce'], None, subdiv=3)
    d = Vector((0.55, -0.35, 0.76)).normalized()
    for k in (-0.55, 0.0, 0.55):
        b.aro(c + d * 1.4 * k, 1.4 * math.sqrt(1 - k * k) * 1.003, 0.05, m['oro'], None, normal=d, lados=30, tubo=6)
    b.barrido([c + d * 1.32, c + d * 1.66], [0.34, 0.3], m['oro'], None, lados=16)
    lado = d.cross(Vector((0, 0, 1))).normalized()
    b.aro(c + d * 1.86, 0.2, 0.05, m['oro'], None, normal=lado, lados=16)
    b.torno(0, 0, [(1.95, -0.08), (1.7, 0.14), (1.35, 0.3), (1.0, 0.32)], m['nieve'], None, lados=22, onda=(5, 0.05, 0))


def isla_estrella(b, m):
    b.barrido([(0, 0, 0), (0, 0, 1.6)], [0.13, 0.1], m['madera'], None, lados=10)
    b.estrella((0, 0, 2.5), 1.25, m['luz'], None, giro=0.16)
    b.torno(0, 0, [(0.95, -0.05), (0.8, 0.12), (0.3, 0.3)], m['nieve'], None, lados=16)
    for s in (-1, 1):
        b.barrido([(0, 0.1, 1.5), (s * 0.5, 0.3, 0.8), (s * 0.7, 0.42, 0.1)], [0.05, 0.05, 0.04], m['madera'], None, lados=6)


def isla_espejo(b, m):
    """Espejo de salón con marco de oro y escarcha en el pie."""
    n = 26
    borde = []
    for i in range(n + 1):
        t = math.pi * i / n
        borde.append((-1.0 * math.cos(t), 0, 2.35 + 1.0 * math.sin(t)))
    borde = [(-1.0, 0, 0.5), *borde, (1.0, 0, 0.5)]
    b.poly([(x, -0.05, z) for x, _, z in borde], [(x, 0.05, z) for x, _, z in borde], m['espejo'])
    b.barrido([*borde], [0.12] * len(borde), m['oro'], None, lados=10)
    b.barrido([(-1.12, 0, 0.5), (1.12, 0, 0.5)], [0.13, 0.13], m['oro'], None, lados=10)
    b.estrella((0, -0.08, 3.5), 0.42, m['oro'], None)
    for s in (-1, 1):
        b.barrido([(s * 0.8, 0, 0.55), (s * 0.95, -0.5, 0.05)], [0.09, 0.11], m['oro'], None, lados=8)
        b.barrido([(s * 0.8, 0, 0.55), (s * 0.95, 0.5, 0.05)], [0.09, 0.11], m['oro'], None, lados=8)
        for k in range(4):
            x = s * (1.05 + 0.13 * k)
            b.barrido([(x, -0.1 * k, 0), (x + s * 0.12, -0.1 * k, 1.5 - k * 0.32)], [0.16 - 0.02 * k, 0.01], m['hielo'], None, lados=5)
    b.torno(0, 0, [(1.7, -0.05), (1.45, 0.1), (0.9, 0.16)], m['nieve'], None, lados=18)


def isla_arco_hielo(b, m):
    """Puerta de hielo: dos columnas de cristales que se juntan arriba."""
    for s in (-1, 1):
        for k in range(9):
            t = k / 8
            x = s * (2.7 - 2.45 * t ** 2.3)
            z = 4.6 * math.sin(t * math.pi / 2)
            d = Vector((s * (0.9 - t * 0.5), 0, 0.5 + t)).normalized()
            y = 0.22 * (-1) ** k
            b.barrido([(x - d.x * 0.5, y, z - d.z * 0.5), (x, y, z), tuple(Vector((x, y, z)) + d * (1.5 - t * 0.5))], [0.42 - 0.12 * t, 0.46 - 0.14 * t, 0.02], m['hielo'] if k % 3 else m['espejo'], None, lados=6)
        b.torno(s * 2.75, 0, [(1.05, -0.05), (0.9, 0.2), (0.5, 0.38)], m['nieve'], None, lados=14)
    b.estrella((0, -0.35, 4.75), 0.55, m['azul_luz'], None, puntas=6, hueco=0.35)


def isla_candelabro(b, m):
    b.torno(0, 0, [(0.75, 0), (0.72, 0.12), (0.3, 0.24), (0.16, 0.5), (0.24, 0.75), (0.12, 0.95), (0.11, 1.7), (0.2, 1.85), (0.1, 2.0), (0.09, 2.5)], m['oro'], None, lados=16)
    for i in range(5):
        x = (i - 2) * 0.58
        z = 2.2 + 0.35 * (1 - abs(i - 2) / 2)
        if i != 2:
            b.barrido([(0, 0, 1.55), (x * 0.6, 0, 1.45), (x, 0, 1.75), (x, 0, z - 0.1)], [0.07, 0.07, 0.065, 0.06], m['oro'], None, lados=8)
        b.torno(x, 0, [(0.06, z - 0.12), (0.2, z), (0.2, z + 0.05)], m['oro'], None, lados=12)
        b.torno(x, 0, [(0.12, z), (0.115, z + 0.7), (0.05, z + 0.72)], m['blanco'], None, lados=12)
        b.torno(x, 0, [(0.03, z + 0.7), (0.085, z + 0.84), (0.01, z + 1.08)], m['luz'], None, lados=8)


def isla_cristales(b, m):
    for i in range(9):
        t = TAU * i / 9
        r = 0.0 if i == 0 else 0.45 + 0.3 * (i % 3)
        h = 2.7 if i == 0 else 0.9 + 0.55 * ((i * 7) % 4) / 2
        x, y = r * math.cos(t), r * math.sin(t)
        b.barrido([(x, y, -0.1), (x * 1.25, y * 1.25, h * 0.75), (x * 1.45, y * 1.45, h)], [0.26, 0.3, 0.02], m['hielo'] if i % 4 else m['espejo'], None, lados=6)
    b.torno(0, 0, [(1.35, -0.05), (1.15, 0.12), (0.7, 0.2)], m['nieve'], None, lados=16)


def isla_chiva(b, m):
    """Chiva parrandera con patines de trineo: colores de pollera, bancas abiertas y regalos en el techo."""
    for y in (-0.95, 0.95):
        b.barrido([(-3.1, y, 0.16), (2.9, y, 0.16), (3.5, y, 0.4), (3.62, y, 0.85)], [0.1, 0.1, 0.09, 0.07], m['oro'], None, lados=8)
        for x in (-2.2, 0, 2.0):
            b.barrido([(x, y, 0.16), (x, y * 0.9, 0.75)], [0.07, 0.07], m['carbon'], None, lados=8)
    b.caja((-0.2, 0, 0.86), (6.0, 2.2, 0.3), m['madera'], None, 0.06)
    b.caja((-0.75, 0, 1.35), (4.7, 2.24, 0.75), m['rojo'], None, 0.08)
    for z, c in ((1.2, 'oro'), (1.48, 'azul'), (1.66, 'verde')):
        b.box((-0.75, 0, z), (4.74, 2.29, 0.09), m[c])
    for i in range(6):   # rombos pintados
        for y in (-1.15, 1.15):
            b.estrella((-2.75 + i * 0.8, y, 1.34), 0.17, m['oro' if i % 2 else 'blanco'], None, puntas=4, hueco=0.6, fondo=0.2)
    b.caja((2.35, 0, 1.4), (1.5, 1.8, 0.85), m['verde'], None, 0.14)   # trompa
    b.caja((3.12, 0, 1.36), (0.12, 1.3, 0.6), m['oro'], None, 0.04)
    for y in (-0.66, 0.66):
        b.blob((3.14, y, 1.55), (0.12, 0.2, 0.2), m['luz'], None)
    b.box((1.55, 0, 2.2), (0.08, 2.0, 0.85), m['espejo'])
    for x in (-3.05, -1.95, -0.85, 0.35, 1.55):
        for y in (-1.06, 1.06):
            b.barrido([(x, y, 1.6), (x, y, 2.75)], [0.06, 0.06], m['oro'], None, lados=8)
        if x < 1:
            b.caja((x + 0.35, 0, 1.85), (0.2, 1.9, 0.6), m['azul'], None, 0.05)
    b.caja((-0.75, 0, 2.82), (5.1, 2.5, 0.2), m['rojo'], None, 0.07)
    b.box((-0.75, 0, 2.82), (5.14, 2.54, 0.07), m['oro'])
    nieve_en(b, m, -0.75, 0, 2.95, 4.9, 2.3, 0.14)
    for i in range(13):
        x = -3.15 + i * 0.4
        for y in (-1.29, 1.29):
            b.blob((x, y, 2.7), (0.065,) * 3, m['luz'] if i % 2 else m['azul_luz'], None, subdiv=1)
    regalo(b, m, -2.4, 0.1, 3.0, (1.0, 1.1, 0.85), 'verde', 'rojo')
    regalo(b, m, -1.2, -0.2, 3.0, (0.85, 0.85, 0.7), 'azul')
    regalo(b, m, -0.1, 0.25, 3.0, (0.95, 0.9, 0.95), 'rosa')
    b.barrido([(0.95, 0, 3.0), (0.95, 0, 3.65)], [0.42, 0.42], m['madera'], None, lados=16)   # tambor
    for z in (3.05, 3.6):
        b.aro((0.95, 0, z), 0.42, 0.05, m['rojo'], None)
    b.barrido([(0.95, 0, 3.6), (0.95, 0, 3.69)], [0.4, 0.4], m['blanco'], None, lados=16)


def isla_tarima(b, m):
    """Tarima de la parranda: bocinas de madera, tambores y banderines."""
    b.caja((0, 0, 0.32), (6.0, 3.4, 0.64), m['madera'], None, 0.06)
    b.box((0, -1.72, 0.32), (6.02, 0.06, 0.4), m['rojo'])
    for i in range(9):
        b.estrella((-2.6 + i * 0.65, -1.78, 0.32), 0.15, m['oro'], None)
    for s in (-1, 1):
        b.caja((s * 2.4, 0.9, 1.55), (1.05, 0.9, 1.85), m['carbon'], None, 0.06)
        for z, r in ((1.2, 0.38), (2.02, 0.24)):
            b.aro((s * 2.4, 0.43, z), r, 0.05, m['oro'], None, normal=(0, 1, 0))
            b.barrido([(s * 2.4, 0.47, z), (s * 2.4, 0.41, z)], [r * 0.9, r * 0.35], m['hielo'], None, lados=16)
        b.barrido([(s * 2.92, -1.5, 0.6), (s * 2.92, -1.5, 3.7)], [0.08, 0.07], m['madera'], None, lados=8)
        b.blob((s * 2.92, -1.5, 3.78), (0.15,) * 3, m['luz'], None)
    for x, r, h in ((-0.85, 0.36, 1.0), (0.1, 0.3, 1.25), (0.95, 0.4, 0.8)):
        b.torno(x, 0.5, [(r * 0.8, 0.64), (r, 0.64 + h * 0.6), (r * 0.94, 0.64 + h)], m['rojo' if x < 0 else 'verde' if x < 0.5 else 'azul'], None, lados=16)
        b.torno(x, 0.5, [(r * 0.97, 0.64 + h), (r * 0.9, 0.7 + h)], m['blanco'], None, lados=16)
        b.aro((x, 0.5, 0.64 + h * 0.96), r * 0.96, 0.045, m['oro'], None)
    pts = []
    for i in range(13):
        t = i / 12
        pts.append((-2.92 + 5.84 * t, -1.5, 3.55 - 0.7 * (1 - (2 * t - 1) ** 2)))
    b.barrido(pts, [0.02] * 13, m['madera'], None, lados=5)
    for i, (x, y, z) in enumerate(pts[1:-1]):
        c = m[('rojo', 'oro', 'azul', 'verde', 'rosa')[i % 5]]
        b.poly([(x - 0.19, y - 0.015, z), (x + 0.19, y - 0.015, z), (x, y - 0.015, z - 0.46)], [(x - 0.19, y + 0.015, z), (x + 0.19, y + 0.015, z), (x, y + 0.015, z - 0.46)], c)


def isla_pena(b, m):
    """Peñón nevado de la cumbre."""
    r2 = random.Random(5)
    for x, y, r, h in ((0, 0, 1.9, 4.4), (1.5, -0.5, 1.2, 2.4), (-1.5, 0.4, 1.3, 2.9)):
        n, filas, rings = 9, 5, []
        for j in range(filas + 1):
            t = j / filas
            rr = r * (1 - t) ** 0.7 + 0.16
            rings.append([b.bm.verts.new((x + rr * (0.82 + 0.36 * r2.random()) * math.cos(TAU * k / n + j * 0.2), y + rr * (0.82 + 0.36 * r2.random()) * math.sin(TAU * k / n + j * 0.2), h * t - 0.15)) for k in range(n)])
        for j, (a, c) in enumerate(zip(rings, rings[1:])):
            fs = [b.bm.faces.new((a[k], a[(k + 1) % n], c[(k + 1) % n], c[k])) for k in range(n)]
            b._finish([*a, *c], fs, m['nieve'] if j >= 3 else m['piedra'], None)
        b._finish(rings[-1], [b.bm.faces.new(rings[-1])], m['nieve'], None)
    b.torno(0, 0, [(2.7, -0.08), (2.3, 0.15), (1.5, 0.3)], m['nieve'], None, lados=18, onda=(5, 0.07, 0))


def isla_palma(b, m):
    """Palma de playa con luces en el tronco y nieve en las hojas."""
    pts = [(0.9 * (i / 8) ** 1.7, 0, 5.2 * i / 8) for i in range(9)]
    b.barrido(pts, [0.27 - 0.014 * i for i in range(9)], m['tronco'], None, lados=10)
    for i in range(22):
        t = i / 22 * 0.92
        a = TAU * i / 5.5
        b.blob((0.9 * t ** 1.7 + 0.25 * math.cos(a), 0.25 * math.sin(a), 5.2 * t + 0.1), (0.075,) * 3, m[('luz', 'rojo', 'azul_luz', 'verde_luz')[i % 4]], None, subdiv=1)
    top = Vector((0.9, 0, 5.25))
    for i in range(9):
        a = TAU * i / 9 + 0.2 * (i % 2)
        d = Vector((math.cos(a), math.sin(a), 0))
        lat = Vector((-d.y, d.x, 0))
        n = 7
        for capa, mat, sube, ancho in ((0, 'pino', 0.0, 1.0), (1, 'nieve', 0.055, 0.5)):
            filas = []
            for k in range(n + 1):
                t = k / n
                if capa and t > 0.72:
                    break
                c = top + d * 2.7 * t + Vector((0, 0, 0.75 * math.sin(t * math.pi * 0.85) - 1.35 * t * t + sube))
                w = 0.46 * ancho * math.sin(min(1, t * 1.25 + 0.12) * math.pi * 0.93) + 0.02
                filas.append([b.bm.verts.new(c + lat * w - Vector((0, 0, w * 0.55))), b.bm.verts.new(c), b.bm.verts.new(c - lat * w - Vector((0, 0, w * 0.55)))])
            fs = []
            for p0, p1 in zip(filas, filas[1:]):
                for k in (0, 1):
                    fs.append(b.bm.faces.new((p0[k], p0[k + 1], p1[k + 1], p1[k])))
            b._finish([v for f in filas for v in f], fs, m[mat], None)
    for i in range(3):
        a = TAU * i / 3
        b.blob((0.9 + 0.24 * math.cos(a), 0.24 * math.sin(a), 5.0), (0.17,) * 3, m['rojo' if i else 'oro'], None)


PIEZAS = (isla_taller, isla_tren, isla_baston, isla_regalos, isla_gran_pino, isla_bola, isla_estrella, isla_espejo,
          isla_arco_hielo, isla_candelabro, isla_cristales, isla_chiva, isla_tarima, isla_pena, isla_palma)

fg.reset()
m = comunes()
m.update(pino=M('pino', (0.04, 0.2, 0.11)), espejo=M('espejo', (0.55, 0.74, 0.88), 0.08, 0, 0.35), piedra=M('piedra', (0.27, 0.25, 0.27), 0.92),
         tronco=M('tronco', (0.3, 0.19, 0.11), 0.9), azul_luz=M('luz_azul', (0.3, 0.65, 1.0), 0.4, 1.8), verde_luz=M('luz_verde', (0.25, 0.95, 0.4), 0.4, 1.8))
m['luz'].name = 'nav_luz_isla'
s = bpy.context.scene
objs = []
for f in PIEZAS:
    b = Forja(f.__name__)
    f(b, m)
    o = b.object(s)
    pulir(o, 35)
    if f is isla_palma:
        for mm in o.data.materials:
            mm.use_backface_culling = False
    o.data.calc_loop_triangles()
    print('PIEZA', o.name, len(o.data.loop_triangles), [round(v, 2) for v in o.dimensions])
    objs.append(o)
fg.export('isla_navidad.glb', s, objs)

if VISTA:
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x, s.render.resolution_y = 420, 420
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.5, 0.6, 1)
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy = 3
    sol.rotation_euler = (math.radians(48), 0, math.radians(-32))
    s.collection.objects.link(sol)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    for o in objs:
        for q in objs:
            q.hide_render = q is not o
        c = Vector((0, 0, o.dimensions.z * 0.48))
        d = max(o.dimensions) * 1.75
        cam.location = c + Vector((-0.45, -0.8, 0.45)).normalized() * d
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(VISTA, o.name + '.png')
        bpy.ops.render.render(write_still=True)
