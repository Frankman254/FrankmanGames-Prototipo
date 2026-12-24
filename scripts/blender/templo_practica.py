# SACO-01 (creador 2026-12-24): templo de práctica, el patio amurallado donde se prueban hechizos
# contra los sacos (src/world/practica.ts pone los sacos y repite las medidas de lo que bloquea).
# Diseño propio y provisional.
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/templo_practica.py
# Escribe assets/models/templo_practica_interior.glb y arte/blender/templo_practica.blend.
# Coordenadas de la sala: X e Y de Blender = x y z del juego, de (0, 0) a (28, 26), con la salida en y = 0.
import math
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg  # noqa: E402

W, D, CX, CY, RA = 28.0, 26.0, 14.0, 14.0, 8.0
TEX = os.path.normpath(os.path.join(fg.MODELS, '..', 'textures'))
random.seed(24)
scene = fg.fresh_scene('TemploPractica')


def tex(name, file, tint):
    """Textura propia del juego teñida por un color (el exportador la deja como baseColorFactor)."""
    m = fg.textured_material(name, bpy.data.images.load(os.path.join(TEX, file), check_existing=True))
    t = m.node_tree
    bsdf = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    img = next(n for n in t.nodes if n.type == 'TEX_IMAGE')
    mix = t.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs[0].default_value = 1
    mix.inputs[7].default_value = (*tint, 1)
    t.links.new(img.outputs[0], mix.inputs[6])
    t.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    return m


M = {
    'losa': tex('tp_losa', 'baldosa.png', (0.62, 0.55, 0.47)),
    'muro': tex('tp_muro', 'muro.png', (0.80, 0.68, 0.54)),
    'arena': tex('tp_arena', 'surfaces/arena_costera.png', (0.95, 0.80, 0.58)),
    'madera': tex('tp_madera', 'madera.png', (0.42, 0.23, 0.12)),
    'piedra': fg.material('tp_piedra', (0.60, 0.52, 0.42), rough=0.9),
    'marca': fg.material('tp_marca', (0.78, 0.70, 0.56), rough=0.9),
    'rojo': fg.material('tp_rojo', (0.50, 0.07, 0.05), rough=0.8),
    'azul': fg.material('tp_azul', (0.05, 0.20, 0.32), rough=0.8),
    'crema': fg.material('tp_crema', (0.80, 0.70, 0.50), rough=0.9),
    'bronce': fg.material('tp_bronce', (0.72, 0.45, 0.14), metallic=0.25, rough=0.35),
    'hierro': fg.material('tp_hierro', (0.10, 0.10, 0.11), metallic=0.2, rough=0.5),
    'yute': fg.material('tp_yute', (0.47, 0.32, 0.16), rough=1),
    'brasa': fg.material('tp_brasa', (1.0, 0.45, 0.12), emit=(1.0, 0.38, 0.08), strength=2.5),
}
parts = []


def pieza(name, build, uv=None):
    b = fg.Builder(name)
    build(b)
    o = b.object(scene)
    if uv:
        fg.box_uv(o, uv)
    parts.append(o)
    return o


def anillo(b, r0, r1, z0, z1, mat, n=64, a0=0.0, a1=2 * math.pi):
    """Aro de sección rectangular alrededor del centro del patio."""
    for i in range(n):
        ang = [a0 + (a1 - a0) * (i + k) / n for k in (0, 1)]
        c = [(CX + r * math.cos(a), CY + r * math.sin(a)) for a in ang for r in (r0, r1)]
        abajo = [(*c[0], z0), (*c[1], z0), (*c[3], z0), (*c[2], z0)]
        b.poly(abajo, [(x, y, z1) for x, y, _ in abajo], mat)


# --- suelo: losas alrededor, arena al centro y una marca cada 2 m para medir alcances y áreas
def suelo(b):
    n = 48
    borde = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        k = min((W / 2) / abs(c) if abs(c) > 1e-6 else 1e9, ((D - CY) if s > 0 else CY) / abs(s) if abs(s) > 1e-6 else 1e9)
        borde.append(((CX + RA * c, CY + RA * s, 0.0), (CX + k * c, CY + k * s, 0.0)))
    for i in range(n):
        p, q = borde[i], borde[(i + 1) % n]
        vs = [b.bm.verts.new(v) for v in (p[0], p[1], q[1], q[0])]
        b._finish(vs, [b.bm.faces.new(vs)], M['losa'], None)
    # esquinas que el abanico corta
    for x, y in ((0, 0), (W, 0), (0, D), (W, D)):
        cerca = sorted((v[1] for v in borde), key=lambda v: math.hypot(v[0] - x, v[1] - y))
        lx = min((v for v in cerca if abs(v[1] - y) < 1e-6), key=lambda v: abs(v[0] - x))
        ly = min((v for v in cerca if abs(v[0] - x) < 1e-6), key=lambda v: abs(v[1] - y))
        vs = [b.bm.verts.new(v) for v in (lx, (x, y, 0), ly)]
        b._finish(vs, [b.bm.faces.new(vs)], M['losa'], None)


pieza('suelo', suelo, 3.0)


def arena(b):
    n = 48
    vs = [b.bm.verts.new((CX + RA * math.cos(2 * math.pi * i / n), CY + RA * math.sin(2 * math.pi * i / n), 0.0)) for i in range(n)]
    b._finish(vs, [b.bm.faces.new(vs)], M['arena'], None)


pieza('arena', arena, 3.5)


def marcas(b):
    for r in (2.0, 4.0, 6.0):
        anillo(b, r - 0.05, r + 0.05, -0.02, 0.022, M['marca'], 56)
    anillo(b, RA - 0.05, RA + 0.38, -0.02, 0.06, M['piedra'], 64)
    for k in range(4):
        a = math.pi / 2 * k + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        for r in (2.0, 4.0, 6.0):
            b.box((CX + r * c, CY + r * s, 0.012), (0.34, 0.12, 0.028), M['rojo'], rot=(a, 'Z'))
    anillo(b, 0.0, 0.30, -0.02, 0.024, M['rojo'], 24)


pieza('marcas', marcas)


# --- murallas: fondo y costados altos, frente bajo con el paso de la puerta
def muros(b):
    t = 0.7
    b.box((W / 2, D + t / 2, 1.7), (W + 2 * t, t, 3.4), M['muro'])
    for x in (-t / 2, W + t / 2):
        b.box((x, D / 2, 1.7), (t, D, 3.4), M['muro'])
    for x0, x1 in ((-t, W / 2 - 1.2), (W / 2 + 1.2, W + t)):
        b.box(((x0 + x1) / 2, -t / 2, 0.35), (x1 - x0, t, 0.7), M['muro'])


pieza('muros', muros, 3.0)


def remates(b):
    b.box((W / 2, D + 0.35, 3.5), (W + 1.7, 0.95, 0.22), M['piedra'])
    for x in (-0.35, W + 0.35):
        b.box((x, D / 2, 3.5), (0.95, D + 0.3, 0.22), M['piedra'])
    for x0, x1 in ((-0.8, W / 2 - 1.2), (W / 2 + 1.2, W + 0.8)):
        b.box(((x0 + x1) / 2, -0.35, 0.76), (x1 - x0, 0.86, 0.14), M['piedra'])
    # zócalo
    b.box((W / 2, D - 0.09, 0.2), (W, 0.18, 0.4), M['piedra'])
    for x in (0.09, W - 0.09):
        b.box((x, D / 2, 0.2), (0.18, D, 0.4), M['piedra'])
    # cenefa: escalones propios, alternando rojo y azul sobre faja crema
    b.box((W / 2, D - 0.02, 2.62), (W, 0.06, 0.62), M['crema'])
    for x in (0.02, W - 0.02):
        b.box((x, D / 2, 2.62), (0.06, D, 0.62), M['crema'])
    n = 20
    for i in range(n):
        x = W * (i + 0.5) / n
        m = M['rojo'] if i % 2 else M['azul']
        for k, (w, z) in enumerate(((1.0, 2.44), (0.62, 2.62), (0.26, 2.80))):
            b.box((x, D - 0.06, z), (w, 0.05, 0.17), m)
    n = 18
    for i in range(n):
        y = D * (i + 0.5) / n
        m = M['rojo'] if i % 2 else M['azul']
        for w, z in ((1.0, 2.44), (0.62, 2.62), (0.26, 2.80)):
            for x in (0.06, W - 0.06):
                b.box((x, y, z), (0.05, w, 0.17), m)


pieza('remates', remates)

# --- columnas de madera con basa y faja pintada, y vigas con alero de palma en los costados
COL = [(x, y) for x in (2.6, W - 2.6) for y in (6.0, 11.4, 16.8, 22.2)]


def columnas(b):
    for x, y in COL:
        b.tube((x, y, 0.34), (x, y, 3.7), 0.24, 0.20, M['madera'], sides=12)
    for sx, x in ((1, 2.6), (-1, W - 2.6)):
        b.box((x, 14.1, 3.80), (0.26, 19.4, 0.26), M['madera'])
        for y in [4.8 + i * 2.05 for i in range(10)]:
            b.poly([(x + sx * 0.55, y - 0.07, 3.62), (x + sx * 0.55, y + 0.07, 3.62), (x + sx * 0.55, y + 0.07, 3.76), (x + sx * 0.55, y - 0.07, 3.76)],
                   [(x - sx * 2.6, y - 0.07, 4.50), (x - sx * 2.6, y + 0.07, 4.50), (x - sx * 2.6, y + 0.07, 4.64), (x - sx * 2.6, y - 0.07, 4.64)], M['madera'])


pieza('columnas', columnas, 1.2)


def basas(b):
    for x, y in COL:
        b.box((x, y, 0.09), (0.86, 0.86, 0.18), M['piedra'])
        b.box((x, y, 0.27), (0.64, 0.64, 0.18), M['piedra'])
        b.tube((x, y, 1.75), (x, y, 2.15), 0.245, 0.240, M['rojo'], sides=12)
        for z in (1.72, 2.15):
            b.tube((x, y, z), (x, y, z + 0.06), 0.262, 0.262, M['crema'], sides=12)


pieza('basas', basas)


# --- gong del fondo: estrado, marco y disco de bronce con aros martillados
GX, GY = 14.0, 24.0


def gong_madera(b):
    for x in (GX - 1.5, GX + 1.5):
        b.box((x, GY, 1.65), (0.26, 0.26, 2.7), M['madera'])
        b.box((x, GY, 0.42), (0.36, 1.0, 0.2), M['madera'])
    b.box((GX, GY, 3.02), (4.1, 0.30, 0.26), M['madera'])
    b.box((GX, GY, 3.24), (3.2, 0.24, 0.16), M['madera'])
    b.tube((GX + 2.15, GY - 0.3, 0.34), (GX + 1.72, GY - 0.14, 1.75), 0.035, 0.035, M['madera'], sides=8)


pieza('gong_madera', gong_madera, 1.0)


def gong(b):
    c = 1.72
    for r0, r1, y0, y1 in ((1.05, 1.05, 0.09, -0.09), (0.90, 0.86, -0.08, -0.14), (0.34, 0.24, -0.12, -0.24)):
        b.tube((GX, GY + y0, c), (GX, GY + y1, c), r0, r1, M['bronce'], sides=36)
    for i in range(12):
        a = 2 * math.pi * i / 12
        b.blob((GX + 0.62 * math.cos(a), GY - 0.14, c + 0.62 * math.sin(a)), (0.07, 0.04, 0.07), M['bronce'], subdiv=1)
    for x in (GX - 0.62, GX + 0.62):
        b.tube((x, GY, 2.52), (x, GY, 2.92), 0.028, 0.028, M['yute'], sides=6)
    b.blob((GX + 1.70, GY - 0.13, 1.86), (0.16, 0.16, 0.16), M['rojo'], subdiv=2)


pieza('gong', gong)


def estrado(b):
    b.box((GX, GY + 0.35, 0.16), (5.6, 2.9, 0.32), M['piedra'])
    b.box((GX, GY - 1.25, 0.08), (4.2, 0.5, 0.16), M['piedra'])


pieza('estrado', estrado)

# --- pebeteros de las esquinas del patio
FUEGOS = [(5.2, 4.6), (W - 5.2, 4.6), (5.2, 23.0), (W - 5.2, 23.0)]


def pebeteros(b):
    for x, y in FUEGOS:
        for k in range(3):
            a = 2 * math.pi * k / 3 + 0.5
            b.tube((x + 0.40 * math.cos(a), y + 0.40 * math.sin(a), 0), (x + 0.16 * math.cos(a), y + 0.16 * math.sin(a), 0.92), 0.035, 0.03, M['hierro'], sides=6)
        b.tube((x, y, 0.80), (x, y, 1.05), 0.22, 0.44, M['hierro'], sides=14)
        b.tube((x, y, 1.05), (x, y, 1.10), 0.47, 0.47, M['hierro'], sides=14)


pieza('pebeteros', pebeteros)


def brasas(b):
    for x, y in FUEGOS:
        for i in range(7):
            a = i * 2.4
            r = 0.06 + 0.04 * i
            b.blob((x + r * math.cos(a), y + r * math.sin(a), 1.12), (0.11, 0.11, 0.08), M['brasa'], subdiv=1)


pieza('brasas', brasas)


# --- armeros con palos y mazas de práctica, y costales de repuesto apilados
def armeros(b):
    for sx, x in ((1, 0.75), (-1, W - 0.75)):
        for y in (13.0, 15.2):
            b.box((x, y, 0.72), (0.14, 0.14, 1.44), M['madera'])
            b.box((x, y, 0.07), (0.6, 0.18, 0.14), M['madera'])
        for z in (0.55, 1.25):
            b.box((x + sx * 0.10, 14.1, z), (0.10, 2.5, 0.10), M['madera'])
        for i in range(5):
            y = 13.3 + i * 0.40
            b.tube((x + sx * 0.42, y, 0.02), (x + sx * 0.12, y, 1.75 + 0.12 * (i % 2)), 0.030, 0.030, M['madera'], sides=7)


pieza('armeros', armeros, 0.9)


def repuestos(b):
    for x, y, z, r, a in ((1.1, 8.5, 0.30, 0.34, 0.1), (1.15, 9.3, 0.30, 0.33, -0.2), (1.1, 8.9, 0.80, 0.32, 0.05),
                          (W - 1.1, 19.0, 0.30, 0.34, 0.0), (W - 1.2, 19.8, 0.30, 0.33, 0.3)):
        c, s = math.cos(a), math.sin(a)
        b.tube((x - 0.42 * c, y - 0.42 * s, z), (x + 0.30 * c, y + 0.30 * s, z), r, r * 0.92, M['yute'], sides=12)
        b.blob((x - 0.42 * c, y - 0.42 * s, z), (0.14, r, r), M['yute'], subdiv=2)
        b.tube((x + 0.30 * c, y + 0.30 * s, z), (x + 0.52 * c, y + 0.52 * s, z), r * 0.92, 0.12, M['yute'], sides=12)
        b.tube((x + 0.50 * c, y + 0.50 * s, z), (x + 0.56 * c, y + 0.56 * s, z), 0.14, 0.14, M['crema'], sides=10)


pieza('repuestos', repuestos)


# --- pendones entre columnas del fondo
def pendones(b):
    for i, x in enumerate((6.2, 9.0, 19.0, 21.8)):
        m = M['rojo'] if i in (0, 3) else M['azul']
        y = D - 0.14
        b.poly([(x - 0.55, y, 2.30), (x + 0.55, y, 2.30), (x + 0.55, y, 0.85), (x, y, 0.45), (x - 0.55, y, 0.85)],
               [(x - 0.55, y - 0.03, 2.30), (x + 0.55, y - 0.03, 2.30), (x + 0.55, y - 0.03, 0.85), (x, y - 0.03, 0.45), (x - 0.55, y - 0.03, 0.85)], m)
        for r0, r1, mm in ((0.36, 0.28, 'crema'), (0.18, 0.0, 'crema')):
            n = 20
            for k in range(n):
                a = [2 * math.pi * (k + j) / n for j in (0, 1)]
                c = [(x + r * math.cos(t), y - 0.045, 1.55 + r * math.sin(t)) for t in a for r in (r0, max(r1, 0.001))]
                b.poly([c[0], c[1], c[3], c[2]], [(p[0], p[1] + 0.02, p[2]) for p in (c[0], c[1], c[3], c[2])], M[mm])
        b.tube((x - 0.68, y - 0.03, 2.32), (x + 0.68, y - 0.03, 2.32), 0.035, 0.035, M['madera'], sides=8)


pieza('pendones', pendones)

fg.export('templo_practica_interior.glb', scene, parts, imagenes='JPEG')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(fg.MODELS, '..', '..', 'arte', 'blender', 'templo_practica.blend'))
