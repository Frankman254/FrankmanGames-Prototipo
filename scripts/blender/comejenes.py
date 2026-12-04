# Comejenes de las Sabanas (REB-17, creador 2026-12-04): modelos propios para la rebanada 1–10,
# que hasta hoy usaban la plantilla del cangrejo. Provisionales hasta que el creador los apruebe.
#
#   comejen_raso.glb      obrero: cabeza ámbar redonda, antenas en cuentas, abdomen crema anillado
#   comejen_soldado.glb   soldado: cabeza larga color óxido con mandíbulas de hoz cruzadas
#   comejen_nido.glb      Nido Andante: nido negro de cartón por capas, con galerías de barro,
#                         crías asomando por los agujeros y seis patas cortas
#   comejenal_mayor.glb   jefe: comejenal alto con agujas y tres bocas con mandíbulas que brillan
#
# Inspiración: termitas reales (obrera pálida, soldado de cabeza grande, antenas moniliformes) y los
# nidos negros de comején de árboles y cercas del campo (docs/diseno/04_BESTIARIO.md). Formas,
# proporciones y colores propios; nada copiado de otro juego. Método de fg_bicho.py (metabolas →
# vóxel → suavizado → reducción simétrica, color por vértice que multiplica la ranura de paleta).
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/comejenes.py -- [raso soldado nido mayor]
# Escribe assets/models/<id>.glb y arte/blender/comejenes_<id>.blend. Clips: Reposo, Caminar,
# Atacar, Golpeado y Morir.
import math
import os
import sys

import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg_bicho as fb  # noqa: E402
from fg_bicho import V, R, ss  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUE = [a for a in ARGS if not a.startswith('--')] or ['raso', 'soldado', 'nido', 'mayor']

OJO = {'ojo': ((0.05, 0.04, 0.04), 0.22)}


def ruido(co, freq, seed=0, octavas=3):
    """Ruido suave por suma de senos (sin dependencias), en [-1, 1] aprox."""
    rng = np.random.default_rng(seed)
    out = np.zeros(len(co))
    amp, tot = 1.0, 0.0
    for o in range(octavas):
        for _ in range(3):
            d = rng.normal(size=3)
            d /= np.linalg.norm(d)
            ph = rng.uniform(0, 2 * math.pi)
            out += amp * np.sin(co @ d * freq * (2 ** o) + ph)
            tot += amp
        amp *= 0.5
    return out / tot * 2.2


def desplazar(ob, f):
    """Mueve cada vértice por su normal según f(co, normal) (metros)."""
    co = fb.coords(ob)
    nr = np.empty(len(co) * 3, np.float32)
    ob.data.vertices.foreach_get('normal', nr)
    nr = nr.reshape(-1, 3)
    fb.set_coords(ob, co + nr * f(co, nr)[:, None])


# ================================================================ insecto (obrero y soldado)
def pata(b, name, hip, knee, foot, r0, slot='hair'):
    toe = foot + (foot - knee).normalized() * 0.02 + V((0, 0, 0))
    toe = V((foot.x + (foot.x - hip.x) * 0.12, foot.y + (foot.y - hip.y) * 0.18, 0.0))
    foot = V((foot.x, foot.y, 0.018))
    m1 = hip.lerp(knee, 0.5) + V((0, 0, 0.02))
    m2 = knee.lerp(foot, 0.5) + (knee - hip).normalized() * 0.012
    pts = [hip, m1, knee, m2, foot, toe]
    radii = [r0, r0 * 1.12, r0 * 0.82, r0 * 0.66, r0 * 0.5, r0 * 0.28]
    cols = [0.78, 0.95, 0.72, 0.92, 0.85, 0.7]
    return b.tube(name, pts, radii, slot, seg=7, cols=cols)


def antena(b, name, base, d, L, n=21, r=(0.017, 0.010)):
    """Antena en cuentas (moniliforme): radio alterno a lo largo de una curva."""
    pts, radii = [], []
    for i in range(n):
        t = i / (n - 1)
        p = base + d * (L * t) + V((0, -0.35 * L * t * t, -0.45 * L * t * t))
        pts.append(p)
        k = 1 - 0.35 * t
        radii.append((r[0] if i % 2 == 0 else r[1]) * k)
    return b.tube(name, pts, radii, 'hair', seg=8, cols=[0.95 if i % 2 == 0 else 0.7 for i in range(n)])


def mandibula(b, name, s, root, L, w, cross, slot='gear', seg=7):
    """Mandíbula en hoz: sale hacia delante y se curva hacia el centro (s = lado)."""
    pts, radii = [], []
    n = 9
    for i in range(n):
        t = i / (n - 1)
        x = root.x - s * cross * (t ** 1.6)
        y = root.y - L * t
        z = root.z - 0.15 * L * t + 0.08 * L * t * t
        pts.append(V((x, y, z)))
        radii.append(w * (1 - 0.88 * t ** 1.3))
    return b.tube(name, pts, radii, slot, seg=seg, flat=0.62, cols=[0.7 + 0.3 * (i / (n - 1)) for i in range(n)])


def insecto(soldado):
    nombre = 'comejen_soldado' if soldado else 'comejen_raso'
    colores = (dict(skin='#e4d2a8', cloth='#b98d55', trim='#b8561f', hair='#9c6838', gear='#2c180d')
               if soldado else
               dict(skin='#ebdcb8', cloth='#c9a46c', trim='#d38c3c', hair='#a87440', gear='#3a2414'))
    b = fb.Bicho(nombre, colores, OJO)
    k = 1.22 if soldado else 1.0                  # el soldado es más grande en todo

    DZ = -0.075                                   # cuerpo bajo, pegado al suelo

    def P(x, y, z):
        return V((x * k, y * k, (z + DZ if z > 0.05 else z) * k))

    # --- cabeza
    m = fb.Meta('cabeza_meta', res=0.01)
    if soldado:
        m.ell(P(0, -0.36, 0.29), 0.150 * k, 0.215 * k, 0.125 * k, rot=(R(-6), 0, 0))     # cápsula larga
        m.ell(P(0, -0.26, 0.31), 0.135 * k, 0.12 * k, 0.11 * k)                         # nuca
        m.ell(P(0, -0.53, 0.25), 0.085 * k, 0.07 * k, 0.065 * k)                        # frente baja
        for s in (-1, 1):
            m.ell(P(0.07 * s, -0.40, 0.37), 0.055 * k, 0.12 * k, 0.03 * k)            # crestas de la frente
    else:
        m.ell(P(0, -0.30, 0.27), 0.145, 0.14, 0.125)                                    # cabeza redonda
        m.ell(P(0, -0.40, 0.235), 0.07, 0.05, 0.05)                                     # clípeo corto
    cab = b.esculpir('cabeza', m, 'trim', voxel=0.008 * k, smooth=(0.5, 5), tris=1300)
    # tono: más oscuro abajo y hacia la boca, brillo arriba
    co = fb.coords(cab)
    g = 0.78 + 0.22 * ss(0.20 * k, 0.36 * k, co[:, 2]) - 0.18 * ss(-0.42 * k, -0.55 * k, co[:, 1])
    fb.set_col(cab, g)

    # ojos: puntos pequeños y brillantes, un poco hundidos
    for s in (-1, 1):
        e = b.ellipsoid(f'ojo_{s}', P(0.118 * s if not soldado else 0.12 * s, -0.36 if not soldado else -0.47,
                                      0.30 if not soldado else 0.31),
                        (0.016 * k, 0.014 * k, 0.019 * k), 'ojo', seg=10, rings=7)
    # mandíbulas
    for s in (-1, 1):
        if soldado:
            mandibula(b, f'mand_{s}', s, P(0.055 * s, -0.56, 0.24), 0.30 * k, 0.034 * k, 0.11 * k)
        else:
            mandibula(b, f'mand_{s}', s, P(0.045 * s, -0.43, 0.20), 0.10, 0.024, 0.05)
    # antenas
    for s in (-1, 1):
        base = P(0.075 * s, -0.40 if not soldado else -0.47, 0.33)
        d = V((0.45 * s, -0.55, 0.70)).normalized()
        antena(b, f'ant_{s}', base, d, (0.24 if not soldado else 0.20) * k)

    # --- tórax: tres segmentos, el primero en silla
    m = fb.Meta('torax_meta', res=0.01)
    if soldado:
        m.ell(P(0, -0.15, 0.27), 0.115 * k, 0.07 * k, 0.06 * k)
        for s in (-1, 1):
            m.ell(P(0.07 * s, -0.15, 0.29), 0.06 * k, 0.065 * k, 0.05 * k)              # alas del pronoto
    else:
        m.ell(P(0, -0.17, 0.26), 0.095, 0.06, 0.055)
    m.ell(P(0, -0.08, 0.245), 0.085 * k, 0.05 * k, 0.05 * k)
    m.ell(P(0, 0.00, 0.245), 0.09 * k, 0.05 * k, 0.052 * k)
    tor = b.esculpir('torax', m, 'cloth', voxel=0.008 * k, smooth=(0.5, 4), tris=700)
    co = fb.coords(tor)
    fb.set_col(tor, 0.8 + 0.2 * ss(0.22 * k, 0.29 * k, co[:, 2]))

    # --- abdomen anillado
    m = fb.Meta('abd_meta', res=0.01)
    n = 7
    y0, dy = 0.085, 0.066
    for i in range(n):
        f = math.sin(math.pi * (i + 1) / (n + 1)) ** 0.55
        sc = 0.80 if soldado else 1.0
        m.ell(P(0, y0 + i * dy, 0.215 + 0.045 * f + 0.008 * i),
              (0.075 + 0.115 * f) * k * sc, 0.064 * k, (0.07 + 0.09 * f) * k * sc)
    abd = b.esculpir('abdomen', m, 'skin', voxel=0.009 * k, smooth=(0.5, 3), tris=1700)
    co = fb.coords(abd)
    u = (co[:, 1] / k - y0) / dy
    fr = np.mod(u, 1.0)
    groove = 1 - np.abs(fr - 0.5) * 2
    nr = np.empty(len(co) * 3, np.float32)
    abd.data.vertices.foreach_get('normal', nr)
    nr = nr.reshape(-1, 3)
    dorsal = ss(0.1, 0.7, nr[:, 2])
    g = 1.0 - 0.30 * (1 - groove) ** 8 - 0.10 * dorsal
    rgb = np.stack([g, g * (1 - 0.05 * dorsal), g * (1 - 0.10 * dorsal)], 1)
    fb.set_col(abd, rgb)

    # --- patas: delanteras hacia delante, medias de lado, traseras hacia atrás
    LEGS = []
    ys = [-0.135, -0.065, 0.005]
    knee_dy = [-0.07, 0.0, 0.08]
    foot_dy = [-0.20, -0.01, 0.21]
    for i in range(3):
        for s, side in ((1, 'L'), (-1, 'R')):
            hip = P(0.07 * s, ys[i], 0.225)
            knee = P(0.18 * s, ys[i] + knee_dy[i] * 0.8, 0.30)
            foot = P(0.25 * s, ys[i] + foot_dy[i] * 0.85, 0.0)
            ob = pata(b, f'pata_{i}{side}', hip, knee, foot, 0.027 * k)
            LEGS.append((i, side, s, hip, knee, foot, ob))

    b.oclusion(fuerza=0.45, alcance=0.12 * k, por_pieza={'ojo': 0.1})
    b.uv()

    # --- esqueleto
    bones = [('hips', None, tuple(P(0, 0.02, 0.25)), tuple(P(0, -0.12, 0.25))),
             ('cabeza', 'hips', tuple(P(0, -0.17, 0.27)), tuple(P(0, -0.42, 0.27))),
             ('abd1', 'hips', tuple(P(0, 0.04, 0.25)), tuple(P(0, 0.26, 0.27))),
             ('abd2', 'abd1', tuple(P(0, 0.26, 0.27)), tuple(P(0, 0.52, 0.25)))]
    for s, side in ((1, 'L'), (-1, 'R')):
        mr = P(0.05 * s, -0.43 if not soldado else -0.56, 0.21 if not soldado else 0.24)
        bones.append((f'mand_{side}', 'cabeza', tuple(mr), tuple(mr + V((0, -0.08, 0)) * k)))
        ab = P(0.075 * s, -0.40 if not soldado else -0.47, 0.33)
        d = V((0.45 * s, -0.55, 0.70)).normalized() * 0.11 * k
        bones += [(f'ant_{side}', 'cabeza', tuple(ab), tuple(ab + d)),
                  (f'ant2_{side}', f'ant_{side}', tuple(ab + d), tuple(ab + d * 2 + V((0, -0.03, -0.04)) * k))]
    for i, side, s, hip, knee, foot, ob in LEGS:
        bones += [(f'fem{i}{side}', 'hips', tuple(hip), tuple(knee)),
                  (f'tib{i}{side}', f'fem{i}{side}', tuple(knee), tuple(V((foot.x, foot.y, 0.0))))]
    b.esqueleto(bones)

    # --- pesos
    for ob in b.piezas:
        nm = ob.name
        co = fb.coords(ob)
        L = (co[:, 0] >= 0).astype(float)
        if nm.startswith(('cabeza', 'ojo')):
            b.rigido(ob, 'cabeza')
        elif nm.startswith('mand_'):
            b.rigido(ob, 'mand_L' if nm == 'mand_1' else 'mand_R')
        elif nm.startswith('ant_'):
            side = 'L' if nm == 'ant_1' else 'R'
            b.pesar(ob, {f'ant_{side}': 1, f'ant2_{side}': 1, 'cabeza': 0.2}, caida=4, margen=0.02)
        elif nm.startswith('torax'):
            b.pesar(ob, {'hips': 1, 'cabeza': 0.15}, caida=4)
        elif nm.startswith('abdomen'):
            b.pesar(ob, {'hips': 0.6, 'abd1': 1, 'abd2': 1}, suave=3, caida=4)
        elif nm.startswith('pata_'):
            i, side = nm[5], nm[6]
            b.pesar(ob, {f'fem{i}{side}': 1, f'tib{i}{side}': 1}, caida=6, margen=0.015)
    body = b.unir()

    # --- clips
    def leg(i, side, fwd=0.0, lift=0.0, curl=0.0):
        """fwd: grados hacia delante (−Y); lift: sube el pie; curl: dobla la tibia hacia el vientre."""
        s = 1 if side == 'L' else -1
        return {f'fem{i}{side}': (0, -s * lift, -s * fwd), f'tib{i}{side}': (0, -s * curl, 0)}

    def legs(fn):
        out = {}
        for i in range(3):
            for side in 'LR':
                out.update(fn(i, side))
        return out

    def mand(op):
        return {'mand_L': (0, 0, op), 'mand_R': (0, 0, -op)}

    def ants(a, b2=0.0, z=0.0):
        return {'ant_L': (a, 0, z), 'ant_R': (a, 0, -z), 'ant2_L': (b2, 0, 0), 'ant2_R': (b2, 0, 0)}

    def M(*ds):
        out = {}
        for d in ds:
            for kk, v in d.items():
                o = out.get(kk, (0, 0, 0))
                out[kk] = (o[0] + v[0], o[1] + v[1], o[2] + v[2]) if not kk.startswith('S:') else v
        return out

    b.clip('Reposo', [
        (1, M(ants(0, 0, 0), mand(0))),
        (16, M(ants(-8, 10, 8), mand(6), {'abd1': (2, 0, 0), 'S:abd1': (1.03, 1.0, 1.03), 'cabeza': (2, 0, 3)})),
        (31, M(ants(4, -6, -4), mand(0), {'abd1': (0, 0, 0), 'cabeza': (-1, 0, -2)})),
        (46, M(ants(-6, 8, 10), mand(8), {'abd1': (2, 0, 0), 'S:abd1': (1.03, 1.0, 1.03), 'cabeza': (2, 0, -3)})),
        (61, M(ants(0, 0, 0), mand(0))),
    ])

    A = {(0, 'L'), (1, 'R'), (2, 'L')}           # trípode alterno

    def paso(fase):
        """fase 0: A adelante en el aire, B atrás apoyado; fase 1 al revés."""
        def fn(i, side):
            up = ((i, side) in A) == (fase == 0)
            return leg(i, side, fwd=16 if up else -14, lift=18 if up else 0)
        return legs(fn)

    def medio(fase):
        def fn(i, side):
            up = ((i, side) in A) == (fase == 0)
            return leg(i, side, fwd=0, lift=10 if up else 0)
        return legs(fn)

    b.clip('Caminar', [
        (1, M(paso(0), ants(-4, 6, 4), {'hips': (0, 0, 3), 'abd1': (0, 0, -4)})),
        (7, M(medio(1), ants(2, -2, 0), {'hips': (0, 0, 0)})),
        (13, M(paso(1), ants(-4, 6, -4), {'hips': (0, 0, -3), 'abd1': (0, 0, 4)})),
        (19, M(medio(0), ants(2, -2, 0), {'hips': (0, 0, 0)})),
        (25, M(paso(0), ants(-4, 6, 4), {'hips': (0, 0, 3), 'abd1': (0, 0, -4)})),
    ])
    if soldado:
        atk = [
            (1, M(mand(0))),
            (8, M(mand(30), ants(-15, 10, 10), {'hips': (-10, 0, 14), 'cabeza': (-12, 0, 16), 'abd1': (6, 0, 0)},
                  legs(lambda i, sd: leg(i, sd, fwd=-8 if i < 2 else 0))), (0, 0.04, 0)),
            (15, M(mand(-10), ants(10, -10, -6), {'hips': (8, 0, -16), 'cabeza': (12, 0, -22), 'abd1': (-4, 0, 0)},
                   legs(lambda i, sd: leg(i, sd, fwd=8))), (0, -0.12, 0)),
            (21, M(mand(4), {'hips': (2, 0, -4), 'cabeza': (2, 0, -6)}), (0, -0.05, 0)),
            (31, M(mand(0))),
        ]
    else:
        atk = [
            (1, M(mand(0))),
            (8, M(mand(32), ants(-18, 12, 6), {'hips': (-14, 0, 0), 'cabeza': (-12, 0, 0), 'abd1': (8, 0, 0)},
                  legs(lambda i, sd: leg(i, sd, fwd=-6 if i == 0 else 0, lift=20 if i == 0 else 0))), (0, 0.05, 0)),
            (15, M(mand(-8), ants(8, -8, -4), {'hips': (10, 0, 0), 'cabeza': (14, 0, 0), 'abd1': (-6, 0, 0)},
                   legs(lambda i, sd: leg(i, sd, fwd=10 if i == 0 else 4))), (0, -0.11, 0)),
            (21, M(mand(4), {'hips': (2, 0, 0)}), (0, -0.04, 0)),
            (31, M(mand(0))),
        ]
    b.clip('Atacar', atk)
    b.clip('Golpeado', [
        (1, M()),
        (4, M(ants(25, -20, 18), mand(20), {'hips': (-10, 6, 0), 'cabeza': (-14, 0, 6), 'abd1': (8, 0, 0)},
              legs(lambda i, sd: leg(i, sd, lift=10))), (0, 0.07, 0)),
        (13, M()),
    ])
    curl = legs(lambda i, sd: leg(i, sd, fwd=(-10, 0, 10)[i], lift=-70, curl=-80))
    b.clip('Morir', [
        (1, M()),
        (7, M(ants(20, -15, 15), mand(25), {'hips': (-12, 25, 0), 'cabeza': (-10, 0, 0)},
              legs(lambda i, sd: leg(i, sd, lift=20)))),
        (16, M(ants(10, -30, 25), {'hips': (0, 120, 0), 'abd1': (6, 0, 0)},
               legs(lambda i, sd: leg(i, sd, lift=-30, curl=-40)))),
        (24, M(ants(15, -40, 30), mand(14), {'hips': (0, 182, 0), 'abd1': (-4, 0, 0)}, curl)),
        (30, M(ants(15, -45, 32), mand(16), {'hips': (0, 178, 0), 'abd1': (-6, 0, 0)},
               legs(lambda i, sd: leg(i, sd, fwd=(-10, 0, 10)[i], lift=-60, curl=-70)))),
        (41, M(ants(18, -50, 34), mand(16), {'hips': (0, 180, 0), 'abd1': (-6, 0, 0)}, curl)),
    ])
    return b.exportar(f'{nombre}.glb', f'comejenes_{nombre}.blend')


# ================================================================ nido andante
def nido_superficie(ob, capas=0.010, seed=1):
    """Cartón por capas: crestas horizontales irregulares y abolladuras."""
    def f(co, nr):
        lay = np.sin(co[:, 2] * 70 + 2.5 * ruido(co, 4, seed))
        return capas * (lay ** 3) + 0.014 * ruido(co, 9, seed + 3)
    desplazar(ob, f)
    co = fb.coords(ob)
    lay = np.sin(co[:, 2] * 70 + 2.5 * ruido(co, 4, seed))
    mot = ruido(co, 12, seed + 7)
    g = 0.82 + 0.12 * lay - 0.08 * mot
    return g


def nido():
    colores = dict(skin='#4b3428', cloth='#33231a', trim='#d38c3c', hair='#6e5038', gear='#2a1a10')
    b = fb.Bicho('comejen_nido', colores, OJO)
    rng = np.random.default_rng(11)
    m = fb.Meta('nido_meta', res=0.02)
    m.ell((0, 0, 0.66), 0.40, 0.38, 0.44)
    m.ell((0, 0.02, 0.36), 0.36, 0.34, 0.16)                     # faldón bajo
    m.ell((0.05, 0.03, 1.02), 0.20, 0.19, 0.18)                  # copa
    for _ in range(44):
        th, ph = rng.uniform(0, 2 * math.pi), rng.uniform(-0.6, 1.2)
        r = rng.uniform(0.06, 0.115)
        c = V((0.36 * math.cos(th) * math.cos(ph), 0.34 * math.sin(th) * math.cos(ph), 0.66 + 0.40 * math.sin(ph)))
        m.ball(c, r)
    HOLES = []
    for th, z in ((-90, 0.62), (20, 0.78), (160, 0.55), (250, 0.92)):
        a = R(th)
        c = V((0.44 * math.cos(a), 0.42 * math.sin(a), z))
        m.ball(c, 0.075, neg=True)
        HOLES.append((a, c))
    body = b.esculpir('nido', m, 'skin', voxel=0.016, smooth=(0.5, 3), tris=3300, centro=False)
    g = nido_superficie(body, capas=0.016)
    co = fb.coords(body)
    fb.regiones(body, lambda cs: ['cloth' if z < 0.34 + 0.03 * math.sin(7 * math.atan2(y, x)) else 'skin'
                                  for x, y, z in cs], b.material)
    g = g - 0.25 * (1 - ss(0.18, 0.34, co[:, 2]))
    fb.set_col(body, g)
    # crías asomando por los agujeros (cabeza y mandíbulas)
    for k, (a, c) in enumerate(HOLES):
        out = V((math.cos(a), math.sin(a), 0.0))
        hc = c + out * 0.005
        b.ellipsoid(f'cria_{k}', hc, (0.055, 0.055, 0.045), 'trim', rot=(0, 0, a + math.pi / 2), seg=12, rings=8)
        side = V((-math.sin(a), math.cos(a), 0))
        for s in (-1, 1):
            r0 = hc + out * 0.04 + side * (0.022 * s) + V((0, 0, -0.012))
            b.tube(f'criamand_{k}{s}', [r0, r0 + out * 0.03 - side * (0.008 * s), r0 + out * 0.05 - side * (0.022 * s)],
                   [0.010, 0.007, 0.002], 'gear', seg=5)
            b.ellipsoid(f'ojo_{k}{s}', hc + out * 0.042 + side * (0.03 * s) + V((0, 0, 0.018)), (0.010, 0.010, 0.012),
                        'ojo', seg=8, rings=6)
    # galerías de barro que bajan por los lados
    for k, th in enumerate((35, 140, 215, 300)):
        pts, radii = [], []
        for i in range(10):
            t = i / 9
            a = R(th) + 0.5 * math.sin(t * 3 + k)
            z = 1.05 - 0.78 * t
            rr = 0.32 + 0.12 * math.sin(math.pi * t) + 0.02
            pts.append(V((rr * math.cos(a), rr * math.sin(a), z)))
            radii.append(0.034 + 0.006 * math.sin(i * 1.7))
        pts = fb.sobre(body, pts, [r * 0.35 for r in radii])
        b.tube(f'galeria_{k}', pts, radii, 'hair', seg=7, cols=[0.9] * 10)
    # seis patas cortas
    LEGS = []
    for i, ang in enumerate((-55, 0, 55)):
        for s, side in ((1, 'L'), (-1, 'R')):
            a = R(ang)
            dirv = V((s * math.cos(a), math.sin(a), 0))
            hip = V((0, 0, 0.26)) + dirv * 0.24
            knee = V((0, 0, 0.30)) + dirv * 0.42
            foot = V((0, 0, 0.0)) + dirv * 0.50
            ob = pata(b, f'pata_{i}{side}', hip, knee, foot, 0.038, slot='gear')
            LEGS.append((i, side, s, hip, knee, foot))
    b.oclusion(fuerza=0.5, alcance=0.2, por_pieza={'ojo': 0.1})
    b.uv()
    bones = [('hips', None, (0, 0, 0.24), (0, 0, 0.42)),
             ('cuerpo', 'hips', (0, 0, 0.42), (0, 0, 1.10))]
    for i, side, s, hip, knee, foot in LEGS:
        bones += [(f'fem{i}{side}', 'hips', tuple(hip), tuple(knee)),
                  (f'tib{i}{side}', f'fem{i}{side}', tuple(knee), tuple(V((foot.x, foot.y, 0.0))))]
    b.esqueleto(bones)
    for ob in b.piezas:
        nm = ob.name
        if nm.startswith('pata_'):
            b.pesar(ob, {f'fem{nm[5]}{nm[6]}': 1, f'tib{nm[5]}{nm[6]}': 1}, caida=6, margen=0.02)
        elif nm == 'nido':
            co = fb.coords(ob)
            low = 1 - ss(0.25, 0.45, co[:, 2])
            b.pesar(ob, {'hips': low * 0.6 + 0.01, 'cuerpo': 1}, suave=2, caida=3)
        else:
            b.rigido(ob, 'cuerpo')
    b.unir()

    def leg(i, side, fwd=0.0, lift=0.0, curl=0.0):
        s = 1 if side == 'L' else -1
        return {f'fem{i}{side}': (0, -s * lift, -s * fwd), f'tib{i}{side}': (0, -s * curl, 0)}

    def legs(fn):
        out = {}
        for i in range(3):
            for side in 'LR':
                out.update(fn(i, side))
        return out

    A = {(0, 'L'), (1, 'R'), (2, 'L')}

    def M(*ds):
        out = {}
        for d in ds:
            for kk, v in d.items():
                o = out.get(kk, (0, 0, 0))
                out[kk] = v if kk.startswith('S:') else (o[0] + v[0], o[1] + v[1], o[2] + v[2])
        return out

    b.clip('Reposo', [
        (1, M({'S:cuerpo': (1, 1, 1)})),
        (21, M({'S:cuerpo': (1.035, 1.035, 0.975), 'cuerpo': (1.5, 0, 2)})),
        (41, M({'S:cuerpo': (0.99, 0.99, 1.02), 'cuerpo': (-1, 0, -2)})),
        (61, M({'S:cuerpo': (1, 1, 1)})),
    ])

    def paso(f):
        return legs(lambda i, sd: leg(i, sd, fwd=14 if (((i, sd) in A) == (f == 0)) else -12,
                                      lift=16 if (((i, sd) in A) == (f == 0)) else 0))

    b.clip('Caminar', [
        (1, M(paso(0), {'cuerpo': (0, 5, 3), 'S:cuerpo': (1.0, 1.0, 1.0)})),
        (11, M({'cuerpo': (2, 0, 0), 'S:cuerpo': (1.03, 1.03, 0.97)})),
        (21, M(paso(1), {'cuerpo': (0, -5, -3), 'S:cuerpo': (1.0, 1.0, 1.0)})),
        (31, M({'cuerpo': (2, 0, 0), 'S:cuerpo': (1.03, 1.03, 0.97)})),
        (41, M(paso(0), {'cuerpo': (0, 5, 3), 'S:cuerpo': (1.0, 1.0, 1.0)})),
    ])
    b.clip('Atacar', [
        (1, M({'S:cuerpo': (1, 1, 1)})),
        (12, M({'S:cuerpo': (1.12, 1.12, 0.92), 'cuerpo': (-4, 0, 0)},
               legs(lambda i, sd: leg(i, sd, lift=-8, curl=10))), (0, 0, -0.03)),
        (16, M({'S:cuerpo': (0.92, 0.92, 1.12), 'cuerpo': (6, 0, 0)},
               legs(lambda i, sd: leg(i, sd, lift=8)))),
        (22, M({'S:cuerpo': (1.04, 1.04, 0.97)})),
        (31, M({'S:cuerpo': (1, 1, 1)})),
    ])
    b.clip('Golpeado', [
        (1, M({'S:cuerpo': (1, 1, 1)})),
        (3, M({'S:cuerpo': (1.08, 1.08, 0.9), 'cuerpo': (-8, 6, 0)}), (0, 0.05, 0)),
        (6, M({'S:cuerpo': (0.97, 0.97, 1.04), 'cuerpo': (4, -4, 0)})),
        (13, M({'S:cuerpo': (1, 1, 1)})),
    ])
    b.clip('Morir', [
        (1, M({'S:cuerpo': (1, 1, 1)})),
        (8, M({'S:cuerpo': (1.08, 1.08, 0.88), 'cuerpo': (-6, 8, 0)},
              legs(lambda i, sd: leg(i, sd, lift=15)))),
        (22, M({'S:cuerpo': (1.22, 1.22, 0.55), 'cuerpo': (4, -10, 0)},
               legs(lambda i, sd: leg(i, sd, lift=35, curl=-30)))),
        (41, M({'S:cuerpo': (1.30, 1.30, 0.42), 'cuerpo': (2, -12, 0)},
               legs(lambda i, sd: leg(i, sd, lift=45, curl=-50)))),
    ])
    return b.exportar('comejen_nido.glb', 'comejenes_comejen_nido.blend')


# ================================================================ comejenal mayor (jefe)
def mayor():
    colores = dict(skin='#45302a', cloth='#7a5236', trim='#a8633a', hair='#6e5038', gear='#e2d3a6')
    fijos = dict(OJO)
    fijos['garganta'] = ((1.0, 0.62, 0.22), 0.5, 2.5)            # fijo: la paleta no lo tiñe
    b = fb.Bicho('comejenal_mayor', colores, fijos)
    rng = np.random.default_rng(5)
    m = fb.Meta('mayor_meta', res=0.04)
    m.ell((0, 0, 0.42), 1.18, 1.12, 0.55)                        # base ancha
    m.ell((0, 0.05, 1.05), 0.86, 0.82, 0.62)                     # cuerpo
    m.ell((0, 0.12, 1.75), 0.50, 0.48, 0.58)                     # torre
    m.ell((0.04, 0.16, 2.35), 0.24, 0.24, 0.40)                  # aguja
    m.ell((0.62, 0.40, 1.45), 0.26, 0.26, 0.50)                  # agujas menores
    m.ell((-0.58, 0.46, 1.30), 0.24, 0.24, 0.44)
    m.ell((0.10, 0.70, 1.10), 0.28, 0.28, 0.48)
    for _ in range(34):
        th = rng.uniform(0, 2 * math.pi)
        z = rng.uniform(0.3, 1.9)
        rr = np.interp(z, [0.3, 0.9, 1.5, 2.0], [1.05, 0.85, 0.55, 0.35]) * 0.88
        m.ball((rr * math.cos(th), rr * math.sin(th) + 0.05, z), rng.uniform(0.11, 0.19))
    MOUTHS = []
    for k, th in enumerate((-90, 30, 150)):
        a = R(th)
        out = V((math.cos(a), math.sin(a), 0))
        c = V((0, 0.03, 0.88)) + out * 0.92
        m.ell(c - out * 0.02, 0.30, 0.30, 0.26, rot=(0, 0, a), neg=True)
        MOUTHS.append((k, a, out, c))
    body = b.esculpir('mayor', m, 'skin', voxel=0.028, smooth=(0.5, 3), tris=13000, centro=False)
    g = nido_superficie(body, capas=0.026, seed=4)
    co = fb.coords(body)
    fb.regiones(body, lambda cs: ['cloth' if z < 0.42 + 0.06 * math.sin(5 * math.atan2(y, x)) else 'skin'
                                  for x, y, z in cs], b.material)
    g = g - 0.22 * (1 - ss(0.10, 0.40, co[:, 2]))
    # bocas oscuras por dentro
    for k, a, out, c in MOUTHS:
        d = np.linalg.norm(co - np.array(c), axis=1)
        g = g * (0.45 + 0.55 * ss(0.22, 0.40, d))
    fb.set_col(body, g)
    for k, a, out, c in MOUTHS:
        side = V((-math.sin(a), math.cos(a), 0))
        up = V((0, 0, 1))
        # labio: anillo grueso alrededor de la boca
        ring = []
        for i in range(19):
            t = 2 * math.pi * i / 18
            ring.append(c + out * 0.06 + side * (0.30 * math.cos(t)) + up * (0.27 * math.sin(t)))
        b.tube(f'labio_{k}', ring, [0.075 + 0.015 * math.sin(3 * i) for i in range(19)], 'trim', seg=8,
               caps=(False, False), cols=[0.85] * 19)
        # garganta que brilla
        b.ellipsoid(f'garganta_{k}', c - out * 0.18, (0.20, 0.20, 0.18), 'garganta', rot=(0, 0, a), seg=12, rings=8)
        # dos mandíbulas en hoz a los lados de la boca
        for s in (-1, 1):
            root = c + out * 0.10 + side * (0.30 * s) + up * (-0.06)
            pts, radii = [], []
            for i in range(9):
                t = i / 8
                p = root + out * (0.55 * t) - side * (s * 0.30 * t ** 1.5) + up * (0.10 * t - 0.16 * t * t)
                pts.append(p)
                radii.append(0.085 * (1 - 0.9 * t ** 1.2))
            b.tube(f'mand_{k}{s}', pts, radii, 'gear', seg=8, flat=0.7, cols=[0.7 + 0.3 * i / 8 for i in range(9)])
        # ojos pequeños sobre la boca
        for s in (-1, 1):
            b.ellipsoid(f'ojo_{k}{s}', c + out * 0.06 + side * (0.14 * s) + up * 0.36, (0.045, 0.045, 0.05), 'ojo',
                        seg=10, rings=7)
    # galerías
    for k in range(6):
        th = R(k * 60 + 15)
        pts, radii = [], []
        for i in range(12):
            t = i / 11
            z = 2.1 - 1.85 * t
            rr = np.interp(z, [0.25, 0.9, 1.5, 2.1], [1.18, 0.98, 0.66, 0.42]) + 0.03
            a = th + 0.35 * math.sin(4 * t + k)
            pts.append(V((rr * math.cos(a), rr * math.sin(a) + 0.05, z)))
            radii.append(0.05 + 0.01 * math.sin(i * 1.3 + k))
        pts = fb.sobre(body, pts, [r * 0.35 for r in radii], eje=(0.0, 0.05))
        # que no crucen las bocas
        if any(min((p - c).length for p in pts) < 0.45 for _, _, _, c in MOUTHS):
            continue
        b.tube(f'galeria_{k}', pts, radii, 'hair', seg=7, cols=[0.9] * 12)
    b.oclusion(fuerza=0.5, alcance=0.35, por_pieza={'garganta': 0.0, 'ojo': 0.1})
    b.uv()
    bones = [('hips', None, (0, 0, 0.0), (0, 0, 0.6)),
             ('cuerpo', 'hips', (0, 0, 0.6), (0, 0.08, 1.45)),
             ('aguja', 'cuerpo', (0, 0.10, 1.45), (0.04, 0.16, 2.7))]
    for k, a, out, c in MOUTHS:
        side = V((-math.sin(a), math.cos(a), 0))
        bones.append((f'boca{k}', 'cuerpo', tuple(c - out * 0.2), tuple(c + out * 0.15)))
        for s, sd in ((1, 'A'), (-1, 'B')):
            root = c + out * 0.10 + side * (0.30 * s) - V((0, 0, 0.06))
            bones.append((f'mand{k}{sd}', f'boca{k}', tuple(root), tuple(root + out * 0.4)))
    b.esqueleto(bones)
    for ob in b.piezas:
        nm = ob.name
        if nm == 'mayor':
            co = fb.coords(ob)
            b.pesar(ob, {'hips': 1 - ss(0.3, 0.7, co[:, 2]) + 0.01, 'cuerpo': 1, 'aguja': ss(1.35, 1.7, co[:, 2])},
                    suave=2, caida=3, margen=0.1)
        elif nm.startswith(('labio_', 'garganta_')):
            b.rigido(ob, f'boca{nm.split("_")[1]}')
        elif nm.startswith('mand_'):
            k, s = nm[5], nm[6:]
            b.rigido(ob, f'mand{k}{"A" if s == "1" else "B"}')
        elif nm.startswith('ojo_'):
            b.rigido(ob, f'boca{nm[4]}')
        elif nm.startswith('galeria_'):
            co = fb.coords(ob)
            b.pesar(ob, {'hips': 1 - ss(0.3, 0.7, co[:, 2]) + 0.01, 'cuerpo': 1, 'aguja': ss(1.35, 1.7, co[:, 2])},
                    caida=3, margen=0.1)
    b.unir()

    def mandibulas(op, bocas=(0, 1, 2)):
        out = {}
        for k in bocas:
            o = op[k] if isinstance(op, (list, tuple)) else op
            out[f'mand{k}A'] = (0, 0, o)
            out[f'mand{k}B'] = (0, 0, -o)
        return out

    def bocas(sc):
        return {f'S:boca{k}': (sc if not isinstance(sc, (list, tuple)) else sc[k],) * 3 for k in range(3)}

    def M(*ds):
        out = {}
        for d in ds:
            for kk, v in d.items():
                o = out.get(kk, (0, 0, 0))
                out[kk] = v if kk.startswith('S:') else (o[0] + v[0], o[1] + v[1], o[2] + v[2])
        return out

    rep = [
        (1, M(mandibulas([0, 0, 0]), bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
        (21, M(mandibulas([10, -4, 4]), bocas([1.06, 0.98, 1.0]), {'S:cuerpo': (1.02, 1.02, 0.985), 'aguja': (2, 0, 0)})),
        (41, M(mandibulas([-2, 10, -4]), bocas([0.98, 1.06, 1.02]), {'S:cuerpo': (0.995, 0.995, 1.01), 'aguja': (-1, 2, 0)})),
        (61, M(mandibulas([4, -2, 10]), bocas([1.0, 1.0, 1.06]), {'S:cuerpo': (1.02, 1.02, 0.985), 'aguja': (1, -2, 0)})),
        (81, M(mandibulas([0, 0, 0]), bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
    ]
    b.clip('Reposo', rep)
    b.clip('Caminar', [(f // 2 + 1, p) for f, p in rep])
    b.clip('Atacar', [
        (1, M(mandibulas(0), bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
        (12, M(mandibulas(-12), bocas(0.85), {'S:cuerpo': (1.06, 1.06, 0.95), 'aguja': (-6, 0, 0)})),
        (17, M(mandibulas(34), bocas(1.30), {'S:cuerpo': (0.97, 0.97, 1.06), 'aguja': (8, 3, 0)})),
        (24, M(mandibulas(20), bocas(1.15), {'S:cuerpo': (1.01, 1.01, 1.0), 'aguja': (-3, -2, 0)})),
        (36, M(mandibulas(0), bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
    ])
    b.clip('Golpeado', [
        (1, M(bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
        (3, M(mandibulas(18), bocas(1.1), {'cuerpo': (-3, 3, 0), 'aguja': (-8, 6, 0), 'S:cuerpo': (1.04, 1.04, 0.96)})),
        (6, M(mandibulas(-6), {'cuerpo': (2, -2, 0), 'aguja': (5, -4, 0), 'S:cuerpo': (0.99, 0.99, 1.01)})),
        (13, M(bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
    ])
    b.clip('Morir', [
        (1, M(bocas(1.0), {'S:cuerpo': (1, 1, 1)})),
        (10, M(mandibulas(30), bocas(1.2), {'aguja': (-10, 8, 0), 'S:cuerpo': (1.05, 1.05, 0.95)})),
        (30, M(mandibulas(-20), bocas(0.7), {'aguja': (40, 20, 0), 'cuerpo': (4, 0, 0), 'S:cuerpo': (1.12, 1.12, 0.7)})),
        (50, M(mandibulas(-35), bocas(0.55), {'aguja': (75, 25, 0), 'cuerpo': (6, 0, 0), 'S:cuerpo': (1.2, 1.2, 0.5)})),
        (61, M(mandibulas(-38), bocas(0.5), {'aguja': (80, 25, 0), 'cuerpo': (6, 0, 0), 'S:cuerpo': (1.22, 1.22, 0.48)})),
    ])
    return b.exportar('comejenal_mayor.glb', 'comejenes_comejenal_mayor.blend')


if 'raso' in QUE:
    insecto(False)
if 'soldado' in QUE:
    insecto(True)
if 'nido' in QUE:
    nido()
if 'mayor' in QUE:
    mayor()
