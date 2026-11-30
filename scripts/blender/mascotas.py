# Mascotas y fantasma del jugador, con esqueleto y clips.
#   "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --python scripts/blender/mascotas.py
# También se ejecuta dentro de Blender por MCP: usa una escena por modelo y no toca las demás.
# Escribe assets/models/zorro.glb, buho.glb, tortuga.glb y fantasma.glb. Miran a -Y (+Z en el juego).
# Los materiales se llaman como los canales de la paleta; brillo_* luce con el color de ese canal.
import importlib
import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(bpy.path.abspath(__file__)))
import fg
import fg_rig

importlib.reload(fg)
importlib.reload(fg_rig)


def mats():
    return dict(
        skin=fg.material('skin', (0.55, 0.52, 0.5)),
        cloth=fg.material('cloth', (0.78, 0.74, 0.7)),
        trim=fg.material('trim', (0.9, 0.85, 0.72)),
        hair=fg.material('hair', (0.22, 0.2, 0.2)),
        glow=fg.material('brillo_gear', (1, 0.6, 0.2), emit=(1, 0.6, 0.2), strength=1.0),
        halo=fg.material('brillo_trim', (1, 0.55, 0.15), emit=(1, 0.55, 0.15), strength=1.0),
    )


def legs_of(spots, top, knee, foot):
    out = []
    for name, x, y, parent in spots:
        out += [(f'leg{name}', parent, (x, y, top), (x, y, knee)), (f'shin{name}', f'leg{name}', (x, y, knee), (x, y, foot))]
    return out


def gait(t, amp, knee, tail_amp=14):
    pose = {}
    for leg, phase in (('FL', 0.0), ('FR', 0.1), ('BL', 0.5), ('BR', 0.6)):
        a = 2 * math.pi * (t + phase)
        pose[f'leg{leg}'] = (-amp * math.sin(a), 0, 0)
        bend = knee + knee * 0.6 * math.cos(a)
        pose[f'shin{leg}'] = (-bend if leg[0] == 'F' else bend, 0, 0)
    bob = math.sin(2 * math.pi * t)
    pose['chest'] = (-5 * bob, 0, 0)
    pose['hips'] = (4 * bob, 0, 0)
    pose['head'] = (4 * bob, 0, 0)
    pose['tail'] = (tail_amp * bob, 0, 0)
    return pose


# --- Zorro de ceniza ---


def zorro():
    scene = fg.fresh_scene('Zorro')
    m = mats()
    bones = [
        ('hips', None, (0, 0.2, 0.3), (0, 0.04, 0.31)),
        ('chest', 'hips', (0, 0.04, 0.31), (0, -0.16, 0.33)),
        ('head', 'chest', (0, -0.16, 0.36), (0, -0.3, 0.44)),
        ('jaw', 'head', (0, -0.3, 0.38), (0, -0.44, 0.36)),
        ('tail', 'hips', (0, 0.24, 0.32), (0, 0.5, 0.42)),
    ]
    bones += legs_of((('FL', 0.07, -0.12, 'chest'), ('FR', -0.07, -0.12, 'chest'), ('BL', 0.07, 0.17, 'hips'), ('BR', -0.07, 0.17, 'hips')), 0.28, 0.15, 0.03)
    bones += [('footL', 'shinBL', (0.07, 0.17, 0.03), (0.07, 0.12, 0.01)), ('footR', 'shinBR', (-0.07, 0.17, 0.03), (-0.07, 0.12, 0.01))]
    rig = fg_rig.Rig(scene, 'FG_Zorro', bones)
    b = fg.Builder('Cuerpo')
    b.tube((0, 0.24, 0.3), (0, 0.04, 0.31), 0.075, 0.095, m['skin'], 'hips', sides=7, flat=1.1)
    b.tube((0, 0.04, 0.31), (0, -0.16, 0.33), 0.095, 0.1, m['skin'], 'chest', sides=7, flat=1.1)
    b.blob((0, -0.15, 0.31), (0.09, 0.09, 0.11), m['cloth'], 'chest', subdiv=1)
    b.blob((0, -0.26, 0.42), (0.09, 0.1, 0.08), m['skin'], 'head', subdiv=1)
    b.tube((0, -0.32, 0.41), (0, -0.46, 0.39), 0.05, 0.012, m['skin'], 'head', sides=5)
    b.blob((0, -0.465, 0.39), (0.016, 0.016, 0.016), m['hair'], 'head', subdiv=1)
    # Gorguera y mejillas separan la cabeza del cuerpo a distancia de juego.
    for x in (-0.075, 0, 0.075):
        b.poly([(x - 0.045, -0.205, 0.38), (x + 0.045, -0.205, 0.38), (x, -0.235, 0.25)],
               [(x - 0.045, -0.16, 0.38), (x + 0.045, -0.16, 0.38), (x, -0.19, 0.25)], m['cloth'], 'chest')
    for x in (-1, 1):
        b.poly([(x * 0.025, -0.245, 0.475), (x * 0.115, -0.23, 0.49), (x * 0.085, -0.215, 0.60)],
               [(x * 0.025, -0.205, 0.475), (x * 0.115, -0.19, 0.49), (x * 0.085, -0.175, 0.60)], m['hair'], 'head')
        b.poly([(x * 0.052, -0.251, 0.49), (x * 0.095, -0.244, 0.50), (x * 0.083, -0.235, 0.565)],
               [(x * 0.052, -0.235, 0.49), (x * 0.095, -0.228, 0.50), (x * 0.083, -0.219, 0.565)], m['trim'], 'head')
        b.blob((x * 0.052, -0.335, 0.445), (0.025, 0.016, 0.027), m['glow'], 'head', subdiv=1)
        b.blob((x * 0.052, -0.351, 0.445), (0.012, 0.007, 0.014), m['hair'], 'head', subdiv=1)
        b.box((x * 0.047, -0.358, 0.455), (0.005, 0.003, 0.005), m['trim'], 'head')
        b.poly([(x * 0.055, -0.30, 0.39), (x * 0.13, -0.27, 0.365), (x * 0.07, -0.31, 0.315)],
               [(x * 0.055, -0.265, 0.39), (x * 0.13, -0.235, 0.365), (x * 0.07, -0.275, 0.315)], m['cloth'], 'head')
    b.blob((0, -0.385, 0.36), (0.055, 0.085, 0.025), m['trim'], 'jaw', subdiv=1)
    # Cola tupida con punta de ascua.
    b.tube((0, 0.24, 0.32), (0, 0.38, 0.38), 0.03, 0.075, m['hair'], 'tail', sides=6)
    b.tube((0, 0.38, 0.38), (0, 0.5, 0.43), 0.075, 0.05, m['hair'], 'tail', sides=6)
    b.blob((0, 0.54, 0.45), (0.05, 0.06, 0.05), m['halo'], 'tail', subdiv=1)
    for n, x, y, r in (('FL', 0.07, -0.12, 0.028), ('FR', -0.07, -0.12, 0.028), ('BL', 0.07, 0.17, 0.034), ('BR', -0.07, 0.17, 0.034)):
        b.tube((x, y, 0.3), (x, y, 0.15), r, r * 0.75, m['skin'], f'leg{n}', sides=5)
        b.tube((x, y, 0.16), (x, y, 0.03), r * 0.7, r * 0.6, m['hair'], f'shin{n}', sides=5)
        b.blob((x, y - 0.025, 0.025), (0.042, 0.065, 0.022), m['hair'], f'shin{n}', subdiv=1)
        for toe in (-0.018, 0, 0.018):
            b.tube((x + toe, y - 0.065, 0.025), (x + toe, y - 0.09, 0.012), 0.006, 0.002, m['trim'], f'shin{n}', sides=4)
    rig.part(b)
    rest = {'tail': (-6, 0, 0), 'head': (-3, 0, 0)}
    rig.clip('Reposo', [
        (1, rest),
        (16, {**rest, 'tail': (-6, 18, 0), 'chest': (-1.5, 0, 0), 'head': (-5, 4, 0)}, (0, 0, -0.004)),
        (31, {**rest, 'jaw': (6, 0, 0)}, (0, 0, -0.006)),
        (46, {**rest, 'tail': (-6, -18, 0), 'chest': (-1.5, 0, 0), 'head': (-5, -4, 0)}, (0, 0, -0.004)),
        (61, rest),
    ])
    rig.clip('Correr', [(1 + i * 2, gait(i / 7, 38, 28), (0, 0, 0.018 * abs(math.sin(2 * math.pi * i / 7)))) for i in range(8)])
    rig.clip('Atacar', [
        (1, rest),
        (6, {**rest, 'chest': (8, 0, 0), 'head': (-10, 0, 0), 'legBL': (-26, 0, 0), 'legBR': (-26, 0, 0), 'shinBL': (34, 0, 0), 'shinBR': (34, 0, 0)}, (0, 0.05, -0.05)),
        (10, {'chest': (-10, 0, 0), 'head': (6, 0, 0), 'jaw': (40, 0, 0), 'legFL': (-50, 0, 0), 'legFR': (-44, 0, 0), 'legBL': (40, 0, 0), 'legBR': (36, 0, 0)}, (0, -0.16, 0.05)),
        (20, rest),
    ])
    rig.clip('Golpeado', [(1, rest), (4, {'chest': (10, 0, 8), 'head': (-16, 8, 0), 'jaw': (18, 0, 0)}, (0, 0.04, -0.015)), (13, rest)])
    rig.clip('Morir', [
        (1, rest),
        (18, {'hips': (0, 62, 0), 'head': (8, 8, 0), 'jaw': (20, 0, 0), 'legFL': (-30, 0, 0), 'legBL': (20, 0, 0)}, (0.04, 0, -0.14)),
        (28, {'hips': (0, 88, 0), 'head': (12, 6, 0), 'jaw': (24, 0, 0), 'legFL': (-34, 0, 0), 'legBL': (26, 0, 0)}, (0.05, 0, -0.2)),
    ])
    rig.export('zorro.glb')


def placa(b, center, normal, radius, mat, group, sides=6, height=0.03, inset=0.74, stretch=(1.0, 1.0), spin=0.0):
    """Placa en relieve apoyada en una superficie: base algo hundida y cara superior biselada."""
    c, n = Vector(center), Vector(normal).normalized()
    t1 = Vector((0, 1, 0)) - n * n.y
    if t1.length < 1e-4:
        t1 = Vector((1, 0, 0)) - n * n.x
    t1.normalize()
    t2 = n.cross(t1)
    low, top = [], []
    for i in range(sides):
        a = spin + 2 * math.pi * i / sides
        d = t1 * (math.cos(a) * stretch[1]) + t2 * (math.sin(a) * stretch[0])
        low.append(c - n * height * 0.6 + d * radius)
        top.append(c + n * height + d * radius * inset)
    b.poly(low, top, mat, group)


def pluma(b, root, tip, width, mat, group, up=(0, 0, 1), th=0.012):
    """Pluma plana y ahusada de `root` a `tip`, ancha en su mitad."""
    root, tip = Vector(root), Vector(tip)
    d = tip - root
    side = d.cross(Vector(up))
    side = side.normalized() * width if side.length > 1e-6 else Vector((width, 0, 0))
    nrm = side.cross(d).normalized()
    pts = [root - side * 0.35, root + d * 0.55 - side, tip, root + d * 0.55 + side, root + side * 0.35]
    b.poly(pts, [p + nrm * th for p in pts], mat, group)


def sobre_elipsoide(c, s, x, y):
    """Punto de la cara de arriba del elipsoide (centro c, semiejes s) sobre (x, y), con su normal."""
    u = 1 - (x / s[0]) ** 2 - (y / s[1]) ** 2
    z = c[2] + s[2] * math.sqrt(max(u, 0.0))
    p = Vector((c[0] + x, c[1] + y, z))
    n = Vector(((p.x - c[0]) / s[0] ** 2, (p.y - c[1]) / s[1] ** 2, (p.z - c[2]) / s[2] ** 2))
    return p, n


# --- Tortuga de musgo ---
# Pulido 2026-11-30 (creador: «pule las demás mascotas»): caparazón con escudos en relieve
# (vertebrales, costales y marginales), cabeza con pico ganchudo y escamas, patas con escamas
# y un jardín de musgo con dos setas. Mismos huesos, clips y canales de paleta que antes.


def tortuga():
    scene = fg.fresh_scene('Tortuga')
    m = mats()
    bones = [
        ('hips', None, (0, 0.2, 0.22), (0, -0.2, 0.22)),
        ('head', 'hips', (0, -0.3, 0.18), (0, -0.52, 0.22)),
        ('tail', 'hips', (0, 0.32, 0.14), (0, 0.46, 0.1)),
    ]
    bones += legs_of((('FL', 0.27, -0.22, 'hips'), ('FR', -0.27, -0.22, 'hips'), ('BL', 0.27, 0.22, 'hips'), ('BR', -0.27, 0.22, 'hips')), 0.17, 0.09, 0.02)
    bones += [('footL', 'shinBL', (0.27, 0.22, 0.02), (0.27, 0.16, 0.01)), ('footR', 'shinBR', (-0.27, 0.22, 0.02), (-0.27, 0.16, 0.01))]
    rig = fg_rig.Rig(scene, 'FG_Tortuga', bones)
    b = fg.Builder('Cuerpo')
    # Cúpula oscura: lo que asoma entre escudos se lee como juntas.
    C, SZ = (0, 0, 0.23), (0.37, 0.43, 0.23)
    b.blob(C, SZ, m['trim'], 'hips', subdiv=2)
    # Faldón y peto.
    b.tube((0, 0, 0.17), (0, 0, 0.23), 0.36, 0.385, m['cloth'], 'hips', sides=16, flat=1.16)
    b.tube((0, 0, 0.10), (0, 0, 0.17), 0.30, 0.355, m['skin'], 'hips', sides=16, flat=1.16)
    for y in (-0.12, 0.0, 0.12):
        b.box((0, y, 0.098), (0.42, 0.012, 0.01), m['trim'], 'hips')
    # Escudos que cubren toda la cúpula: vertebrales, un anillo costal y uno bajo.
    def en_cupula(az, el):
        a, e = math.radians(az), math.radians(el)
        p = Vector((C[0] + SZ[0] * math.cos(e) * math.sin(a), C[1] - SZ[1] * math.cos(e) * math.cos(a), C[2] + SZ[2] * math.sin(e)))
        return p, Vector(((p.x - C[0]) / SZ[0] ** 2, (p.y - C[1]) / SZ[1] ** 2, (p.z - C[2]) / SZ[2] ** 2))

    escudos = [(*sobre_elipsoide(C, SZ, 0, y), r) for y, r in ((-0.2, 0.1), (-0.005, 0.11), (0.19, 0.1))]
    escudos += [(*en_cupula(45 * k, 44), 0.1) for k in range(8)]
    escudos += [(*en_cupula(360 * (k + 0.5) / 14, 16), 0.088) for k in range(14)]
    tops = []
    for p, n, r in escudos:
        placa(b, p, n, r, m['cloth'], 'hips', sides=6, height=0.028, spin=math.pi / 6)
        tops.append((p + n.normalized() * 0.03, n))
    # Escudos marginales: anillo dentado sobre el faldón.
    for i in range(22):
        a = 2 * math.pi * (i + 0.5) / 22
        p = Vector((0.375 * math.sin(a), 0.44 * math.cos(a), 0.215))
        n = Vector((math.sin(a) / 0.375, math.cos(a) / 0.44, 0.9)).normalized()
        placa(b, p, n, 0.058, m['cloth'], 'hips', sides=4, height=0.02, inset=0.7, stretch=(1.0, 0.75), spin=math.pi / 4)
    # Musgo sobre algunos escudos, con briznas y dos setas que lucen.
    for k, (sx, sy, sh) in ((1, (0.085, 0.075, 0.03)), (0, (0.07, 0.065, 0.025)), (5, (0.06, 0.055, 0.022)), (9, (0.055, 0.05, 0.02))):
        p, _ = tops[k]
        b.blob((p.x + 0.01, p.y, p.z + 0.004), (sx, sy, sh), m['hair'], 'hips', subdiv=1)
    for x, y, h, lean in ((0.05, -0.05, 0.09, 0.03), (-0.03, -0.08, 0.07, -0.025), (0.08, 0.02, 0.06, 0.02),
                          (-0.06, 0.0, 0.08, -0.03), (0.2, -0.14, 0.06, 0.03), (0.0, -0.24, 0.05, 0.0)):
        p, _ = sobre_elipsoide(C, SZ, x, y)
        b.tube((p.x, p.y, p.z + 0.03), (p.x + lean, p.y + lean * 0.4, p.z + 0.03 + h), 0.012, 0.002, m['hair'], 'hips', sides=3)
    for (x, y), s in (((0.025, 0.0), 1.0), ((-0.09, 0.05), 0.6)):
        p, _ = sobre_elipsoide(C, SZ, x, y)
        base = p.z + 0.03
        b.tube((p.x, p.y, base), (p.x, p.y, base + 0.085 * s), 0.016 * s, 0.011 * s, m['trim'], 'hips', sides=6)
        b.blob((p.x, p.y, base + 0.09 * s), (0.06 * s, 0.06 * s, 0.028 * s), m['glow'], 'hips', subdiv=1)
        b.blob((p.x, p.y, base + 0.075 * s), (0.045 * s, 0.045 * s, 0.008 * s), m['trim'], 'hips', subdiv=1)
        for k in range(3):
            a = 2 * math.pi * k / 3 + 0.4
            b.blob((p.x + 0.032 * s * math.cos(a), p.y + 0.032 * s * math.sin(a), base + 0.108 * s),
                   (0.008 * s, 0.008 * s, 0.005 * s), m['trim'], 'hips', subdiv=1)
    # Cuello con pliegues.
    b.tube((0, -0.28, 0.17), (0, -0.45, 0.225), 0.068, 0.058, m['skin'], 'head', sides=8)
    for t in (0.35, 0.65):
        y, z = -0.28 - 0.17 * t, 0.17 + 0.055 * t
        b.tube((0, y + 0.012, z), (0, y - 0.012, z), 0.074 - 0.01 * t, 0.072 - 0.01 * t, m['skin'], 'head', sides=8)
    # Cabeza: cráneo, hocico, pico ganchudo, ojos con ceja y escamas.
    b.blob((0, -0.5, 0.245), (0.09, 0.105, 0.08), m['skin'], 'head', subdiv=2)
    b.blob((0, -0.575, 0.228), (0.066, 0.06, 0.055), m['skin'], 'head', subdiv=1)
    b.tube((0, -0.598, 0.255), (0, -0.648, 0.205), 0.032, 0.004, m['trim'], 'head', sides=6, flat=0.8)
    b.blob((0, -0.6, 0.192), (0.05, 0.04, 0.016), m['trim'], 'head', subdiv=1)
    for x in (-1, 1):
        b.blob((x * 0.056, -0.55, 0.268), (0.026, 0.02, 0.026), m['trim'], 'head', subdiv=1)
        b.blob((x * 0.066, -0.558, 0.27), (0.013, 0.01, 0.015), m['hair'], 'head', subdiv=1)
        b.box((x * 0.07, -0.566, 0.279), (0.005, 0.003, 0.005), m['glow'], 'head')
        b.blob((x * 0.05, -0.545, 0.292), (0.036, 0.024, 0.012), m['skin'], 'head', subdiv=1)
        b.blob((x * 0.062, -0.47, 0.215), (0.03, 0.05, 0.03), m['skin'], 'head', subdiv=1)
    # Cola corta.
    b.tube((0, 0.36, 0.15), (0, 0.48, 0.1), 0.04, 0.006, m['skin'], 'tail', sides=6)
    # Patas: columna, pie redondo, uñas y escamas por delante.
    for n_, x, y in (('FL', 0.27, -0.22), ('FR', -0.27, -0.22), ('BL', 0.27, 0.22), ('BR', -0.27, 0.22)):
        b.tube((x * 0.85, y * 0.9, 0.17), (x, y, 0.09), 0.075, 0.065, m['skin'], f'leg{n_}', sides=8)
        b.tube((x, y, 0.1), (x, y, 0.012), 0.065, 0.075, m['skin'], f'shin{n_}', sides=8)
        b.blob((x, y - 0.02, 0.032), (0.088, 0.1, 0.034), m['skin'], f'shin{n_}', subdiv=1)
        for toe in (-0.038, 0, 0.038):
            b.tube((x + toe, y - 0.1, 0.028), (x + toe * 1.1, y - 0.122, 0.012), 0.012, 0.004, m['trim'], f'shin{n_}', sides=4)
    rig.part(b)
    rest = {}
    rig.clip('Reposo', [
        (1, rest),
        (31, {'head': (-8, 6, 0), 'tail': (0, 10, 0)}, (0, 0, -0.006)),
        (61, {'head': (-3, -8, 0), 'tail': (0, -10, 0)}),
        (91, rest),
    ])

    def walk(t):
        a = 2 * math.pi * t
        return {
            'legFL': (-20 * math.sin(a), 0, 0), 'legBR': (-20 * math.sin(a), 0, 0),
            'legFR': (20 * math.sin(a), 0, 0), 'legBL': (20 * math.sin(a), 0, 0),
            'hips': (0, 3 * math.sin(a), 0), 'head': (3 * math.sin(2 * a), 0, 6 * math.sin(a)), 'tail': (0, 12 * math.sin(a), 0),
        }

    rig.clip('Correr', [(1 + i * 4, walk(i / 8)) for i in range(9)])
    rig.clip('Atacar', [
        (1, rest),
        (9, {'head': (-22, 0, 0)}, (0, 0.05, 0)),
        (13, {'head': (22, 0, 0), 'hips': (6, 0, 0)}, (0, -0.1, 0)),
        (24, rest),
    ])
    rig.clip('Golpeado', [(1, rest), (4, {'head': (-20, 0, 0), 'hips': (-6, 0, 4)}, (0, 0.03, 0.01)), (13, rest)])
    rig.clip('Morir', [
        (1, rest),
        (14, {'head': (30, 0, 0), 'legFL': (30, 0, 0), 'legFR': (30, 0, 0), 'legBL': (-30, 0, 0), 'legBR': (-30, 0, 0)}, (0, 0, -0.06)),
        (24, {'head': (42, 0, 0), 'tail': (20, 0, 0), 'legFL': (40, 0, 0), 'legFR': (40, 0, 0), 'legBL': (-40, 0, 0), 'legBR': (-40, 0, 0)}, (0, 0, -0.09)),
    ])
    rig.export('tortuga.glb')


# --- Búho archivero: vuela a media altura, sin patas que anden ---
# Pulido 2026-11-30: cabeza ancha con disco facial, cejas y penachos; alas de plumas en capas
# (cobertoras y remeras); cola en abanico; pecho con marcas en V; y el libro, que antes tapaba
# el pecho, ahora va colgado de las garras. Mismos huesos, clips y canales de paleta.


def buho():
    scene = fg.fresh_scene('Buho')
    m = mats()
    Z = 1.15
    bones = [
        ('hips', None, (0, 0, Z - 0.14), (0, 0, Z + 0.1)),
        ('head', 'hips', (0, 0, Z + 0.14), (0, 0, Z + 0.4)),
        ('wingL', 'hips', (0.13, 0, Z + 0.1), (0.55, 0.04, Z + 0.1)),
        ('wingR', 'hips', (-0.13, 0, Z + 0.1), (-0.55, 0.04, Z + 0.1)),
        ('tail', 'hips', (0, 0.1, Z - 0.1), (0, 0.28, Z - 0.16)),
        ('footL', 'hips', (0.05, -0.02, Z - 0.17), (0.05, -0.07, Z - 0.2)),
        ('footR', 'hips', (-0.05, -0.02, Z - 0.17), (-0.05, -0.07, Z - 0.2)),
    ]
    rig = fg_rig.Rig(scene, 'FG_Buho', bones)
    b = fg.Builder('Cuerpo')
    # Cuerpo en forma de huevo y pecho claro con marcas en V.
    b.blob((0, 0.01, Z - 0.01), (0.155, 0.145, 0.195), m['cloth'], 'hips', subdiv=2)
    BC, BS = (0, -0.055, Z - 0.03), (0.112, 0.095, 0.15)
    b.blob(BC, BS, m['trim'], 'hips', subdiv=2)
    for row, (z, xs) in enumerate(((Z + 0.06, (-0.045, 0.045)), (Z + 0.0, (-0.06, 0.0, 0.06)), (Z - 0.06, (-0.045, 0.045)), (Z - 0.115, (0.0,)))):
        for x in xs:
            u = 1 - (x / BS[0]) ** 2 - ((z - BC[2]) / BS[2]) ** 2
            y = BC[1] - BS[1] * math.sqrt(max(u, 0.05)) - 0.004
            for s in (-1, 1):
                b.tube((x, y, z + 0.012), (x + s * 0.016, y + 0.003, z), 0.0055, 0.0045, m['hair'], 'hips', sides=4)
    # Cabeza ancha.
    H = Z + 0.27
    b.blob((0, 0.0, H), (0.15, 0.135, 0.125), m['cloth'], 'head', subdiv=2)
    # Disco facial en corazón con borde oscuro.
    for x in (-1, 1):
        b.blob((x * 0.052, -0.088, H - 0.005), (0.08, 0.035, 0.088), m['hair'], 'head', subdiv=2)
        b.blob((x * 0.05, -0.1, H - 0.002), (0.07, 0.035, 0.077), m['trim'], 'head', subdiv=2)
    # Cejas en V y penachos.
    for x in (-1, 1):
        b.tube((x * 0.008, -0.135, H + 0.045), (x * 0.1, -0.11, H + 0.075), 0.014, 0.008, m['cloth'], 'head', sides=5)
        for k in range(3):
            b.tube((x * (0.065 + 0.012 * k), -0.03 + 0.02 * k, H + 0.09),
                   (x * (0.1 + 0.022 * k), -0.005 + 0.025 * k, H + 0.19 - 0.025 * k),
                   0.022 - 0.004 * k, 0.003, m['cloth'] if k != 1 else m['hair'], 'head', sides=4)
    # Ojos, anteojos y pico.
    for x in (-1, 1):
        b.blob((x * 0.048, -0.128, H + 0.012), (0.036, 0.012, 0.036), m['glow'], 'head', subdiv=1)
        b.blob((x * 0.048, -0.138, H + 0.012), (0.016, 0.006, 0.019), m['hair'], 'head', subdiv=1)
        b.box((x * 0.042, -0.143, H + 0.024), (0.007, 0.003, 0.007), m['trim'], 'head')
        prev = None
        for i in range(13):
            t = 2 * math.pi * i / 12
            q = (x * 0.048 + 0.044 * math.cos(t), -0.147, H + 0.012 + 0.044 * math.sin(t))
            if prev:
                b.tube(prev, q, 0.0055, 0.0055, m['hair'], 'head', sides=3)
            prev = q
    b.tube((-0.004, -0.147, H + 0.012), (0.004, -0.147, H + 0.012), 0.005, 0.005, m['hair'], 'head', sides=3)
    b.tube((0, -0.13, H - 0.015), (0, -0.165, H - 0.06), 0.022, 0.003, m['skin'], 'head', sides=5)
    # Alas: brazo, cobertoras y remeras.
    for s, x in (('L', 1), ('R', -1)):
        g = f'wing{s}'

        def borde(t):
            return Vector((x * (0.12 + 0.4 * t), 0.03 + 0.03 * t, Z + 0.135 - 0.025 * t))

        b.tube(borde(0.0), borde(0.55), 0.04, 0.03, m['cloth'], g, sides=6, flat=0.6)
        b.tube(borde(0.55), borde(1.0), 0.03, 0.012, m['cloth'], g, sides=6, flat=0.6)
        for i in range(8):
            t = 0.08 + 0.92 * i / 7
            root = borde(t) + Vector((0, 0.015, -0.006))
            reach = 0.17 + 0.1 * t
            tip = root + Vector((x * (0.02 + 0.17 * t * t), reach * (1 - 0.35 * t * t), -0.03 - 0.035 * t))
            pluma(b, root, tip, 0.032 + 0.01 * t, m['hair'] if i % 2 == 0 else m['cloth'], g)
        for i in range(6):
            t = 0.04 + 0.8 * i / 5
            root = borde(t) + Vector((0, -0.005, 0.004))
            tip = root + Vector((x * 0.03 * t, 0.09, -0.005))
            pluma(b, root, tip, 0.03, m['cloth'], g, th=0.014)
        for t in (0.3, 0.6):
            p = borde(t)
            b.box((p.x, p.y + 0.055, p.z + 0.012), (0.035, 0.014, 0.008), m['trim'], g)
    # Cola en abanico.
    for i in range(5):
        a = math.radians(-28 + 14 * i)
        root = Vector((0.02 * math.sin(a), 0.11, Z - 0.1))
        tip = root + Vector((0.2 * math.sin(a), 0.2 * math.cos(a), -0.075))
        pluma(b, root, tip, 0.035, m['hair'] if i % 2 == 0 else m['cloth'], 'tail')
        b.blob(tuple(tip - (tip - root) * 0.12 + Vector((0, 0, 0.012))), (0.02, 0.018, 0.005), m['trim'], 'tail', subdiv=1)
    # Patas emplumadas, dedos y garras que sujetan el libro.
    for x in (-1, 1):
        f = 'foot' + ('L' if x > 0 else 'R')
        b.tube((x * 0.055, -0.02, Z - 0.15), (x * 0.06, -0.06, Z - 0.235), 0.036, 0.024, m['cloth'], f, sides=6)
        for toe in (-0.018, 0.0, 0.018):
            b.tube((x * 0.06 + toe, -0.062, Z - 0.238), (x * 0.06 + toe * 1.3, -0.1, Z - 0.248), 0.008, 0.006, m['skin'], f, sides=4)
            b.tube((x * 0.06 + toe * 1.3, -0.1, Z - 0.248), (x * 0.06 + toe * 1.3, -0.108, Z - 0.272), 0.006, 0.0015, m['hair'], f, sides=4)
        b.tube((x * 0.06, -0.06, Z - 0.238), (x * 0.06, -0.035, Z - 0.262), 0.007, 0.0015, m['hair'], f, sides=4)
    # Libro colgado de las garras: tapas, hojas, lomo, broche, emblema y cinta.
    BY, BZ = -0.075, Z - 0.322
    for dy in (-0.024, 0.024):
        b.box((0, BY + dy, BZ), (0.19, 0.009, 0.135), m['hair'], 'hips')
    b.box((0, BY, BZ - 0.004), (0.178, 0.04, 0.122), m['trim'], 'hips')
    b.tube((-0.095, BY, BZ + 0.064), (0.095, BY, BZ + 0.064), 0.026, 0.026, m['hair'], 'hips', sides=6)
    b.box((0.092, BY - 0.03, BZ), (0.018, 0.006, 0.03), m['glow'], 'hips')
    b.box((0, BY - 0.03, BZ + 0.005), (0.04, 0.005, 0.04), m['glow'], 'hips', rot=(math.radians(45), 'Y'))
    for x in (-1, 1):
        b.box((x * 0.082, BY - 0.03, BZ + 0.055), (0.018, 0.005, 0.018), m['skin'], 'hips')
        b.box((x * 0.082, BY - 0.03, BZ - 0.055), (0.018, 0.005, 0.018), m['skin'], 'hips')
    rig.part(b)

    def flap(frame, speed=8, up=0.0):
        a = 34 * math.sin(frame * 2 * math.pi / speed)
        return {'wingL': (0, -a - 6, 0), 'wingR': (0, a + 6, 0)}

    def hover(frame, period=60):
        return (0, 0, 0.035 * math.sin(frame * 2 * math.pi / period))

    rig.clip('Reposo', [(f, {**flap(f, 24), 'head': (0, 12 * math.sin(f * 2 * math.pi / 96), 0)}, hover(f)) for f in range(1, 98, 4)])
    rig.clip('Correr', [(f, {**flap(f), 'hips': (14, 0, 0), 'head': (-12, 0, 0)}, hover(f, 16)) for f in range(1, 18, 2)])
    rig.clip('Atacar', [
        (1, {**flap(1), 'hips': (0, 0, 0)}),
        (7, {**flap(4), 'hips': (-24, 0, 0), 'head': (-14, 0, 0), 'footL': (-50, 0, 0), 'footR': (-50, 0, 0)}, (0, 0.05, 0.1)),
        (11, {**flap(6), 'hips': (32, 0, 0), 'head': (16, 0, 0), 'footL': (-70, 0, 0), 'footR': (-70, 0, 0)}, (0, -0.32, -0.2)),
        (22, flap(2)),
    ])
    rig.clip('Golpeado', [(1, flap(1)), (4, {**flap(2), 'hips': (-20, 0, 10), 'head': (-14, 8, 0)}, (0, 0.05, 0.03)), (13, flap(1))])
    rig.clip('Morir', [
        (1, flap(1)),
        (10, {'hips': (20, 0, 20), 'wingL': (0, 30, 0), 'wingR': (0, -30, 0)}, (0, 0, -0.45)),
        (24, {'hips': (86, 0, 30), 'head': (10, 20, 0), 'wingL': (0, 8, 0), 'wingR': (0, -8, 0)}, (0, 0, -1.0)),
    ])
    rig.export('buho.glb')


# --- Fantasma del jugador ---


def fantasma():
    scene = fg.fresh_scene('Fantasma')
    sheet = fg.material('sabana', (0.78, 0.92, 1), rough=1)
    face = fg.material('cara', (0.03, 0.05, 0.1), rough=1)
    bones = [
        ('body', None, (0, 0, 0.35), (0, 0, 1.35)),
        ('head', 'body', (0, 0, 1.35), (0, 0, 1.85)),
        ('hem', 'body', (0, 0, 0.45), (0, 0, 0.02)),
        ('armL', 'body', (0.42, -0.08, 1.2), (0.5, -0.14, 0.82)),
        ('armR', 'body', (-0.42, -0.08, 1.2), (-0.5, -0.14, 0.82)),
    ]
    rig = fg_rig.Rig(scene, 'FG_Fantasma', bones)
    b = fg.Builder('Sabana')
    SIDES = 28

    def ring(z, r, wave=0.0, lift=0.0):
        pts = []
        for i in range(SIDES):
            a = 2 * math.pi * i / SIDES
            k = r * (1 + wave * math.sin(a * 7))
            pts.append((k * math.cos(a), k * math.sin(a), z + lift * math.cos(a * 7)))
        return pts

    def band(lower, upper, group):
        vs0 = [b.bm.verts.new(p) for p in lower]
        vs1 = [b.bm.verts.new(p) for p in upper]
        faces = [b.bm.faces.new((vs0[i], vs0[(i + 1) % SIDES], vs1[(i + 1) % SIDES], vs1[i])) for i in range(SIDES)]
        b._finish(vs0 + vs1, faces, sheet, group)
        return vs1

    # Borde ondulado: una pieza aparte que oscila bajo la sábana.
    band(ring(0.02, 0.56, wave=0.09, lift=0.08), ring(0.5, 0.49), 'hem')
    levels = [(0.46, 0.5), (0.8, 0.43), (1.2, 0.4), (1.45, 0.37), (1.66, 0.29), (1.8, 0.16), (1.85, 0.02)]
    for (z0, r0), (z1, r1) in zip(levels, levels[1:]):
        band(ring(z0, r0), ring(z1, r1), 'head' if z0 >= 1.4 else 'body')
    for s, x in (('L', 1), ('R', -1)):
        b.blob((x * 0.46, -0.12, 1.02), (0.13, 0.13, 0.22), sheet, f'arm{s}', subdiv=2)
    rig.part(b)
    f = fg.Builder('Cara')
    for x in (-1, 1):
        f.blob((x * 0.13, -0.34, 1.5), (0.07, 0.04, 0.1), face, 'head', subdiv=2)
    f.blob((0, -0.36, 1.26), (0.065, 0.04, 0.075), face, 'body', subdiv=2)
    rig.part(f)

    def float_pose(t, lean=0.0):
        a = 2 * math.pi * t
        return {
            'body': (lean + 2 * math.sin(a * 2), 0, 2 * math.sin(a)),
            'head': (-lean * 0.4, 3 * math.sin(a), 0),
            'hem': (5 * math.sin(a * 2), 0, 22 * math.sin(a)),
            'armL': (-12 + 10 * math.sin(a * 2), 12 + 6 * math.sin(a), 0),
            'armR': (-12 + 10 * math.sin(a * 2 + 1), -12 - 6 * math.sin(a), 0),
        }

    rig.clip('Reposo', [(1 + i * 8, float_pose(i / 12), (0, 0, 0.07 * math.sin(2 * math.pi * i / 6))) for i in range(13)])
    rig.clip('Avanzar', [(1 + i * 4, float_pose(i / 10, lean=16), (0, 0, 0.05 * math.sin(2 * math.pi * i / 5))) for i in range(11)])
    rig.export('fantasma.glb')


# zorro(): desde 2026-11-28 assets/models/zorro.glb lo genera scripts/blender/zorro_cc0.py
# (creador: «sustituyelo»). La función se conserva como referencia.
# Sin argumentos genera todo; `-- buho tortuga` genera solo esos.
_pedidos = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for _nombre, _fn in (('tortuga', tortuga), ('buho', buho), ('fantasma', fantasma)):
    if not _pedidos or _nombre in _pedidos:
        _fn()
print('listo')
