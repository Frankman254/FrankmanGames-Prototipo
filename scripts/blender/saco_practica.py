# SACO-01 (creador 2026-12-24): saco de boxeo del templo de práctica. Diseño propio y provisional.
#
#   assets/models/saco_practica.glb   costal de yute relleno y amarrado con soga, sobre un barril de
#                                     madera con aros de hierro, con una diana pintada a mano y un
#                                     sombrero de paja con pintas. Mira a −Y.
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/saco_practica.py
# Clips: Reposo, Caminar (se desliza de vuelta a su sitio), Golpeado, Atacar (no se usa) y Morir.
# Escribe también arte/blender/saco_practica.blend. Método de fg_bicho.py.
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg_bicho as fb  # noqa: E402
from fg_bicho import V, R, ss  # noqa: E402

COLORES = dict(skin='#b98f58', cloth='#a8322a', trim='#efe2c4', hair='#d9b56a', gear='#5b3a22')
b = fb.Bicho('saco_practica', COLORES, {'hierro': ((0.16, 0.15, 0.15), 0.45), 'tinta': ((0.10, 0.07, 0.06), 0.8)})

# --- barril de apoyo: duelas marcadas en el color y dos aros
seg = 24
zs = [0.0, 0.03, 0.14, 0.26, 0.37, 0.40]
rs = [0.36, 0.385, 0.415, 0.415, 0.385, 0.35]
bar = b.tube('barril', [(0, 0, z) for z in zs], rs, 'gear', seg=seg, cols=[0.7, 0.85, 1, 1, 0.9, 0.75], caps=(False, False))
b.tube('tapa', [(0, 0, 0.40), (0, 0, 0.392), (0, 0, 0.392)], [0.35, 0.33, 0.01], 'gear', seg=seg, cols=[0.9, 0.7, 0.7], caps=(False, False))
co = fb.coords(bar)
an = np.arctan2(co[:, 1], co[:, 0])
fb.set_col(bar, 0.86 + 0.14 * np.sign(np.sin(an * 12 + 0.3)))
for z in (0.085, 0.315):
    b.tube(f'aro_{z}', [(0, 0, z + d) for d in (-0.024, -0.022, 0.022, 0.024)],
           [float(np.interp(z + d, zs, rs)) + e for d, e in ((-0.024, -0.004), (-0.022, 0.009), (0.022, 0.009), (0.024, -0.004))],
           'hierro', seg=seg, caps=(False, False))

# --- costal: perfil torneado con panza, costuras y bultos suaves (radio en función de altura y ángulo)
PERFIL = ([0.40, 0.44, 0.52, 0.66, 0.90, 1.15, 1.34, 1.46, 1.52], [0.22, 0.30, 0.345, 0.335, 0.375, 0.375, 0.335, 0.25, 0.17])


def radio(a, z):
    r = np.interp(z, *PERFIL)
    r += 0.012 * np.sin(3 * a + 5 * z) + 0.009 * np.sin(5 * a - 9 * z + 1.3)     # relleno irregular
    r += 0.010 * np.cos(11 * a) * ss(1.30, 1.48, z)                             # fruncido hacia el cuello
    r += 0.008 * np.cos(9 * a + 1) * (1 - ss(0.44, 0.62, z))
    return r


def sup(a, z, fuera=0.0):
    r = float(radio(a, z)) + fuera
    return V((r * math.cos(a), r * math.sin(a) * 0.95, z))


NA, NZ = 32, 18
alt = np.linspace(0.40, 1.52, NZ)
verts = [sup(2 * math.pi * i / NA, float(z)) for z in alt for i in range(NA)]
faces = [(j * NA + i, j * NA + (i + 1) % NA, (j + 1) * NA + (i + 1) % NA, (j + 1) * NA + i) for j in range(NZ - 1) for i in range(NA)]
cols = [0.72 + 0.20 * float(ss(0.45, 1.1, z)) + 0.05 * ((i + j) % 2) for j, z in enumerate(alt) for i in range(NA)]
b.obj('costal', verts, faces, 'skin', cols)

# diana: disco proyectado sobre el frente (−Y), un aro por color
ZD, ANI = 1.05, 24
for k, (r0, r1, slot) in enumerate(((0.0, 0.055, 'cloth'), (0.055, 0.105, 'trim'), (0.105, 0.155, 'cloth'), (0.155, 0.205, 'trim'))):
    vs, fs = [], []
    for r in (r0, (r0 + r1) / 2, r1):
        for i in range(ANI):
            t = 2 * math.pi * i / ANI
            borde = r * (1 + (0.035 * math.sin(5 * t + k) if r > 0.01 else 0))       # pintada a mano
            vs.append(sup(-math.pi / 2 + borde * math.cos(t) / 0.36, ZD + borde * math.sin(t), 0.006))
    for q in range(2):
        for i in range(ANI):
            fs.append((q * ANI + i, q * ANI + (i + 1) % ANI, (q + 1) * ANI + (i + 1) % ANI, (q + 1) * ANI + i))
    b.obj(f'diana_{k}', vs, fs, slot, [0.92 + 0.08 * ((i * 7) % 3) / 2 for i in range(len(vs))])

# remiendo cosido en un costado
vs = [sup(-0.35 + 0.11 * i, 0.72 + 0.055 * j, 0.007) for j in range(4) for i in range(4)]
b.obj('remiendo', vs, [(j * 4 + i, j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4) for j in range(3) for i in range(3)], 'cloth', [0.7] * 16)

# --- soga: dos vueltas y un nudo con puntas
for k, (z, n) in enumerate(((0.62, 2), (1.40, 3))):
    for j in range(n):
        pts = []
        for i in range(23):
            a = 2 * math.pi * i / 22
            pts.append(sup(a, z + 0.036 * j + 0.005 * math.sin(3 * a), 0.010))
        b.tube(f'soga_{k}{j}', pts, [0.020] * 23, 'hair', seg=5, cols=[0.82 + 0.16 * (i % 2) for i in range(23)])
nudo = sup(-0.95, 1.43, 0.03)
b.ellipsoid('nudo', nudo, (0.045, 0.04, 0.045), 'hair', seg=8, rings=6)
for s in (-1, 1):
    b.tube(f'punta_{s}', [nudo, nudo + V((0.03 * s + 0.02, -0.03, -0.08)), nudo + V((0.05 * s + 0.02, -0.02, -0.19))],
           [0.018, 0.016, 0.022], 'hair', seg=6)

# --- cuello fruncido y sombrero de paja con pintas
b.tube('cuello', [(0, 0, 1.49), (0, 0, 1.55), (0, 0, 1.63), (0, 0, 1.70)], [0.20, 0.13, 0.12, 0.16], 'skin', seg=14,
       cols=[0.8, 0.6, 0.75, 0.9])


def torno(name, perfil, slot, n=26, tono=None):
    """Superficie de revolución de un perfil (radio, z): ala y copa del sombrero de una pieza."""
    vs = [V((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n) * 0.95, z)) for r, z in perfil for i in range(n)]
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(perfil) - 1) for i in range(n)]
    b.obj(name, vs, fs, slot, [(tono or (lambda j: 0.95))(j) + 0.05 * (i % 2) for j in range(len(perfil)) for i in range(n)])


# de dentro del ala por debajo, borde, ala por encima, copa y techo hundido
torno('sombrero', [(0.10, 1.662), (0.25, 1.655), (0.40, 1.685), (0.455, 1.72), (0.46, 1.728), (0.40, 1.700), (0.28, 1.682), (0.185, 1.690),
                   (0.180, 1.76), (0.170, 1.84), (0.150, 1.875), (0.10, 1.872), (0.03, 1.855), (0.002, 1.852)], 'hair',
      tono=lambda j: 0.62 if j < 3 else 0.92)
torno('cinta', [(0.190, 1.692), (0.187, 1.735), (0.180, 1.737)], 'tinta')
for r, z, n in ((0.27, 1.686, 12), (0.36, 1.697, 16)):
    for i in range(n):
        a = 2 * math.pi * (i + (0.5 if r > 0.3 else 0)) / n
        b.ellipsoid(f'pinta_{r}_{i}', (r * math.cos(a), r * math.sin(a) * 0.95, z), (0.026, 0.011, 0.007), 'tinta',
                    rot=(0, 0, a), seg=6, rings=4)

b.oclusion(fuerza=0.45, alcance=0.2)
b.uv()
b.esqueleto([('hips', None, (0, 0, 0.0), (0, 0, 0.42)),
             ('saco', 'hips', (0, 0, 0.42), (0, 0, 1.02)),
             ('copa', 'saco', (0, 0, 1.02), (0, 0, 1.88))])
for ob in b.piezas:
    if ob.name.startswith(('barril', 'aro_', 'tapa')):
        b.rigido(ob, 'hips')
    elif ob.name.startswith(('costal', 'soga_', 'nudo', 'punta_', 'diana_', 'remiendo')):
        z = fb.coords(ob)[:, 2]
        t = ss(0.80, 1.25, z)
        for hueso, w in (('saco', 1 - t), ('copa', t)):
            g = ob.vertex_groups.new(name=hueso)
            for i, p in enumerate(w):
                if p > 0.001:
                    g.add([i], float(p), 'REPLACE')
    else:
        b.rigido(ob, 'copa')
b.unir()

N = {'hips': (0, 0, 0), 'saco': (0, 0, 0), 'copa': (0, 0, 0)}


def P(**kw):
    return {**N, **kw}


b.clip('Reposo', [(1, P()), (23, P(saco=(1.2, 0.8, 0), copa=(1.0, 1.0, 1.5))), (45, P()),
                  (67, P(saco=(-1.0, -0.8, 0), copa=(-0.8, -1.0, -1.5))), (89, P())])
b.clip('Caminar', [(1, P()), (7, P(hips=(4, 0, 0), saco=(-7, 0, 0), copa=(-6, 0, 0)), (0, 0, 0.05)), (13, P()),
                   (19, P(hips=(-3, 0, 0), saco=(6, 0, 0), copa=(5, 0, 0)), (0, 0, 0.05)), (25, P())], plant=False)
# El golpe entra por el frente: se dobla hacia atrás y vuelve con dos rebotes amortiguados.
b.clip('Golpeado', [(1, P()), (4, P(hips=(-3, 0, 0), saco=(-15, 3, 4), copa=(-17, 4, 6))),
                    (9, P(saco=(9, -2, -3), copa=(12, -3, -4))), (14, P(saco=(-5, 1, 1), copa=(-6, 1, 2))),
                    (19, P(saco=(2, 0, 0), copa=(3, 0, 0))), (24, P())], plant=False)
b.clip('Atacar', [(1, P()), (12, P(saco=(4, 0, 0), copa=(5, 0, 0))), (25, P())], plant=False)
b.clip('Morir', [(1, P()), (12, P(hips=(-25, 0, 0), saco=(-8, 0, 0))), (24, P(hips=(-84, 0, 0), saco=(-3, 0, 0))),
                 (31, P(hips=(-84, 0, 0)))])
b.exportar('saco_practica.glb', 'saco_practica.blend')
