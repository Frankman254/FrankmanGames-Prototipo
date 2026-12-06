# Enemigos base de la rebanada rehechos con el método de fg_bicho.py (REB-20 tanda 2, Claude 2026-12-06).
# Sustituye a la geometría de cajas de enemigos.py para tres modelos que salen en Iguanera, Pedasol y
# las Sabanas:
#   bestia.glb   el sato (perro callejero cimarrón): melee, alpha_wolf, night_sato y los lobos que usan
#                la plantilla «bestia». Flaco, costillas marcadas, manchas, una oreja parada y otra
#                doblada, pelo erizado en el lomo y ojos que lucen con el color «gear» de la paleta.
#   arquero.glb  el tirador del monte (ranged, trapper): bajito y encorvado, cabeza grande con orejas
#                largas, capucha puntiaguda, túnica de harapos, carcaj a la espalda y arco en la izquierda.
#   chaman.glb   el curandero (summoner y quien use la plantilla «chaman»): viejo de túnica larga con
#                capucha, barba, collar de huesecillos, corona de huesos y bastón con totuma y orbe que
#                luce con el color «trim» de la paleta.
# Mismos nombres de hueso (handL, footR…) y de clip que antes, así que data/assets.json no cambia.
# Formas, proporciones y colores propios; provisionales hasta que el creador los apruebe.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/enemigos_rebanada.py -- [bestia arquero chaman]
# Escribe assets/models/<id>.glb y arte/blender/enemigos_rebanada_<id>.blend.
# Validación: scripts/blender/validar_enemigos_rebanada.py.
import math
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg_bicho as fb  # noqa: E402
from fg_bicho import V, R, ss  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUE = [a for a in ARGS if not a.startswith('--')] or ['bestia', 'arquero', 'chaman']

# Colores del modelo sin paleta (el juego los sustituye por los de cada enemigo).
COLORES = {
    'bestia': dict(skin='#6b615b', cloth='#4d4542', trim='#d9d1bf', hair='#332e2b', gear='#e64d33'),
    'arquero': dict(skin='#739e4d', cloth='#735233', trim='#4d3824', hair='#2b241c', gear='#8c6133'),
    'chaman': dict(skin='#8c7a9e', cloth='#592e73', trim='#bf99e6', hair='#d9d9d1', gear='#734d2e'),
}
# brillo_*: material que luce con el color de esa ranura de la paleta (gltfCharacter.applyPalette).
FIJOS = {
    'ojo': ((0.04, 0.03, 0.03), 0.2),
    'brillo_gear': ((0.9, 0.3, 0.2), 0.4, 2.0),
    'brillo_trim': ((0.8, 0.7, 0.9), 0.4, 2.0),
}


def borra_caras(ob, pred):
    """Quita las caras cuyo centro cumple `pred(centros Nx3) -> bool[]`."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    cs = np.array([f.calc_center_median()[:] for f in bm.faces])
    quitar = [f for f, q in zip(bm.faces, pred(cs)) if q]
    bmesh.ops.delete(bm, geom=quitar, context='FACES')
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def densa(pts, radios, cols=None, n=3):
    """Tubo con más anillos: `n` tramos entre cada par de puntos, para que doble sin pellizcarse."""
    P, Rr, C = [], [], []
    for i in range(len(pts) - 1):
        for j in range(n):
            t = j / n
            P.append(V(pts[i]).lerp(V(pts[i + 1]), t))
            Rr.append(radios[i] * (1 - t) + radios[i + 1] * t)
            if cols:
                C.append(cols[i] * (1 - t) + cols[i + 1] * t)
    P.append(V(pts[-1]))
    Rr.append(radios[-1])
    if cols:
        C.append(cols[-1])
    return P, Rr, (C or None)


def M(*ds):
    """Suma poses: hueso -> grados XYZ en ejes del modelo (mira a −Y)."""
    out = {}
    for d in ds:
        for k, v in d.items():
            o = out.get(k, (0, 0, 0))
            out[k] = (o[0] + v[0], o[1] + v[1], o[2] + v[2])
    return out


def pieza(b, nombre):
    return b.piezas[[o.name for o in b.piezas].index(nombre)]


# =========================================================================================== sato
def bestia():
    b = fb.Bicho('FG_Bestia', COLORES['bestia'], FIJOS)

    # --- un solo cuerpo esculpido: tronco, cuello, cabeza y patas en la misma piel (nada de piezas sueltas
    #     que se separen al animar ni tubos que se pellizquen en las rodillas)
    m = fb.Meta('sato_meta', res=0.008)
    m.ell((0, -0.22, 0.53), 0.135, 0.19, 0.165)                      # pecho
    m.ell((0, -0.10, 0.47), 0.115, 0.15, 0.11)                       # costillar bajo
    m.ell((0, 0.10, 0.545), 0.088, 0.17, 0.085)                      # cintura
    m.ell((0, 0.31, 0.56), 0.11, 0.13, 0.105)                        # ancas
    for s in (-1, 1):
        m.ell((0.085 * s, -0.25, 0.53), 0.065, 0.09, 0.13)           # paletas
        m.ell((0.08 * s, 0.33, 0.49), 0.062, 0.105, 0.125, rot=(R(-12), 0, 0))  # muslos
    m.ell((0, -0.40, 0.66), 0.08, 0.11, 0.095, rot=(R(-38), 0, 0))   # cuello
    m.ell((0, -0.33, 0.70), 0.07, 0.07, 0.06)                        # cruz
    m.ell((0, -0.52, 0.765), 0.088, 0.10, 0.085)                     # cráneo
    for s in (-1, 1):
        m.ell((0.052 * s, -0.575, 0.725), 0.05, 0.055, 0.048)        # mejillas
    m.ell((0, -0.655, 0.718), 0.046, 0.10, 0.042)                    # hocico
    m.ell((0, -0.595, 0.79), 0.062, 0.03, 0.026)                     # cejo
    m.ell((0, -0.705, 0.732), 0.03, 0.04, 0.025)                     # trufa (base)

    def cadena(pts, radios, paso=0.55):
        """Patas como cadena de metabolas: articulaciones redondas y sin costuras."""
        for i in range(len(pts) - 1):
            a_, b_ = V(pts[i]), V(pts[i + 1])
            n = max(2, int((b_ - a_).length / (paso * min(radios[i], radios[i + 1]))))
            for j in range(n):
                t = j / n
                m.ball(a_.lerp(b_, t), 1.0 * (radios[i] * (1 - t) + radios[i + 1] * t))
        m.ball(V(pts[-1]), 1.0 * radios[-1])

    for s in (1, -1):
        cadena([(0.085 * s, -0.24, 0.45), (0.088 * s, -0.20, 0.29), (0.085 * s, -0.222, 0.10), (0.085 * s, -0.235, 0.055)],
               [0.062, 0.044, 0.033, 0.033])
        m.ell((0.085 * s, -0.255, 0.03), 0.038, 0.055, 0.028)            # mano delantera
        cadena([(0.085 * s, 0.33, 0.45), (0.09 * s, 0.25, 0.30), (0.088 * s, 0.365, 0.15), (0.085 * s, 0.35, 0.06)],
               [0.074, 0.05, 0.034, 0.031])
        m.ell((0.085 * s, 0.33, 0.028), 0.038, 0.054, 0.027)             # pata trasera
    tr = b.esculpir('tronco', m, 'skin', voxel=0.0075, smooth=(0.5, 4), tris=4000)
    co = fb.coords(tr)
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    cab = ss(-0.44, -0.52, y) * ss(0.6, 0.66, z)
    pata = 1 - ss(0.36, 0.44, z)
    lomo = 0.80 + 0.20 * (1 - ss(0.50, 0.68, z))                     # lomo oscuro, panza clara
    lado = ss(0.05, 0.11, np.abs(x)) * ss(0.36, 0.44, z) * (1 - ss(0.56, 0.62, z))
    costilla = lado * ss(-0.30, -0.24, y) * (1 - ss(0.0, 0.06, y)) * (0.5 + 0.5 * np.cos(y * 2 * math.pi / 0.055)) ** 4
    mancha = ss(0.25, 0.55, np.sin(9 * x + 2.1) * np.sin(7.5 * y + 0.4) + 0.35 * np.sin(13 * z + 1.3))
    c_cuerpo = lomo * (1 - 0.16 * costilla) * (1 - 0.22 * mancha)
    c_cabeza = 0.8 + 0.2 * (1 - ss(0.72, 0.84, z)) - 0.12 * ss(-0.62, -0.72, y)
    c_pata = 0.9 - 0.1 * (1 - ss(0.02, 0.08, z))                     # dedos un poco más oscuros
    fb.set_col(tr, (c_cuerpo * (1 - cab) + c_cabeza * cab) * (1 - pata) + c_pata * pata)
    b.ellipsoid('trufa', (0, -0.748, 0.736), (0.026, 0.02, 0.019), 'hair', seg=10, rings=7, gray=0.7)
    b.ellipsoid('quijada', (0, -0.64, 0.676), (0.04, 0.085, 0.022), 'skin', seg=12, rings=7, gray=0.85)
    for s in (-1, 1):
        b.ellipsoid(f'ojo_{s}', (0.046 * s, -0.612, 0.785), (0.017, 0.012, 0.014), 'brillo_gear',
                    rot=(0, 0, R(-18 * s)), seg=10, rings=7)
        b.ellipsoid(f'pupila_{s}', (0.05 * s, -0.622, 0.785), (0.007, 0.005, 0.011), 'ojo', seg=8, rings=5)
        b.tube(f'colmillo_{s}', [V((0.022 * s, -0.715, 0.70)), V((0.023 * s, -0.718, 0.68)), V((0.024 * s, -0.716, 0.665))],
               [0.008, 0.005, 0.0015], 'trim', seg=6, cols=[1.0, 1.0, 0.95])
    # oreja izquierda parada, derecha doblada: el sato se reconoce por eso
    b.tube('oreja_L', [V((0.05, -0.49, 0.82)), V((0.068, -0.488, 0.865)), V((0.082, -0.485, 0.905)), V((0.09, -0.483, 0.93))],
           [0.045, 0.04, 0.024, 0.004], 'skin', seg=10, flat=0.32, up=(0, 1, 0), cols=[0.85, 0.8, 0.75, 0.7])
    b.tube('oreja_R', [V((-0.05, -0.49, 0.82)), V((-0.072, -0.495, 0.862)), V((-0.098, -0.528, 0.87)), V((-0.108, -0.56, 0.845))],
           [0.045, 0.04, 0.026, 0.005], 'skin', seg=10, flat=0.32, up=(0, 0, 1), cols=[0.85, 0.8, 0.75, 0.7])

    # --- pelo erizado del lomo y la nuca
    rng = np.random.default_rng(11)
    from mathutils.bvhtree import BVHTree
    lomo_bvh = BVHTree.FromObject(tr, bpy.context.evaluated_depsgraph_get())
    for k in range(26):
        t = k / 25
        yy = -0.44 + 0.74 * t
        lado = (-1) ** k * rng.uniform(0.0, 0.025)
        hit = lomo_bvh.ray_cast(V((lado, yy, 1.5)), V((0, 0, -1)), 2.0)[0]
        zz = hit.z if hit is not None else 0.62
        h = 0.022 * (1 - 0.5 * t) + rng.uniform(0, 0.008)
        lean = 0.05 + 0.015 * t
        base = V((lado, yy, zz - 0.012))
        b.tube(f'crin_{k}', [base, base + V((0, lean * 0.55, h * 0.7)), base + V((lado * 0.3, lean, h))],
               [0.016 - 0.005 * t, 0.009, 0.0015], 'hair', seg=6, flat=0.5, up=(1, 0, 0), cols=[0.75, 0.88, 1.0])

    b.tube('cola', [V((0, 0.40, 0.575)), V((0, 0.48, 0.61)), V((0, 0.56, 0.655)), V((0, 0.63, 0.70)), V((0, 0.69, 0.75))],
           [0.04, 0.032, 0.025, 0.019, 0.012], 'skin', seg=8, cols=[0.82, 0.8, 0.78, 0.7, 0.6])
    b.tube('cola_pelo', [V((0, 0.655, 0.715)), V((0, 0.70, 0.755)), V((0, 0.735, 0.80))], [0.022, 0.02, 0.003], 'hair',
           seg=8, cols=[0.9, 0.85, 0.8])

    b.oclusion(fuerza=0.45, alcance=0.1, por_pieza={'ojo': 0.05, 'pupila': 0.0, 'colmillo': 0.15})
    b.uv()

    bones = [('hips', None, (0, 0.36, 0.56), (0, 0.06, 0.56)),
             ('chest', 'hips', (0, 0.06, 0.56), (0, -0.30, 0.60)),
             ('neck', 'chest', (0, -0.30, 0.62), (0, -0.47, 0.74)),
             ('head', 'neck', (0, -0.47, 0.75), (0, -0.74, 0.75)),
             ('jaw', 'head', (0, -0.57, 0.69), (0, -0.73, 0.67)),
             ('tail', 'hips', (0, 0.42, 0.58), (0, 0.58, 0.665)),
             ('tailTip', 'tail', (0, 0.58, 0.665), (0, 0.72, 0.77))]
    for s, sd in ((1, 'L'), (-1, 'R')):
        bones += [(f'legF{sd}', 'chest', (0.085 * s, -0.24, 0.50), (0.088 * s, -0.20, 0.29)),
                  (f'shinF{sd}', f'legF{sd}', (0.088 * s, -0.20, 0.29), (0.085 * s, -0.225, 0.075)),
                  (f'pawF{sd}', f'shinF{sd}', (0.085 * s, -0.225, 0.075), (0.085 * s, -0.29, 0.02)),
                  (f'legB{sd}', 'hips', (0.085 * s, 0.33, 0.50), (0.09 * s, 0.25, 0.30)),
                  (f'shinB{sd}', f'legB{sd}', (0.09 * s, 0.25, 0.30), (0.088 * s, 0.37, 0.15)),
                  (f'foot{sd}', f'shinB{sd}', (0.088 * s, 0.37, 0.15), (0.085 * s, 0.35, 0.03))]
    b.esqueleto(bones)

    for ob in b.piezas:
        nm = ob.name
        co = fb.coords(ob)
        x, y, z = co[:, 0], co[:, 1], co[:, 2]
        sd = nm[-1]
        if nm == 'tronco':
            L = ss(-0.02, 0.02, x)
            cab = ss(-0.46, -0.54, y) * ss(0.62, 0.68, z)
            pa = 1 - ss(0.44, 0.52, z)
            fr = ss(-0.12, -0.2, y) * pa
            bk = ss(0.2, 0.28, y) * pa
            cand = {'hips': (ss(-0.1, 0.12, y) + 0.01) * (1 - cab), 'chest': (1 - ss(0.0, 0.2, y)) * (1 - cab),
                    'neck': ss(-0.28, -0.38, y) * ss(0.50, 0.60, z) * 1.5 + 0.01, 'head': cab * 3,
                    'tail': ss(0.40, 0.44, y)}
            for sd, m_ in (('L', L), ('R', 1 - L)):
                cand[f'legF{sd}'] = fr * m_
                cand[f'shinF{sd}'] = fr * m_ * (1 - ss(0.32, 0.38, z))
                cand[f'pawF{sd}'] = fr * m_ * (1 - ss(0.07, 0.11, z))
                cand[f'legB{sd}'] = bk * m_
                cand[f'shinB{sd}'] = bk * m_ * (1 - ss(0.33, 0.39, z))
                cand[f'foot{sd}'] = bk * m_ * (1 - ss(0.13, 0.18, z))
            b.pesar(ob, cand, suave=3, caida=4, margen=0.03)
        elif nm in ('quijada',) or nm.startswith('colmillo'):
            b.rigido(ob, 'jaw')
        elif nm.startswith(('ojo', 'pupila', 'oreja', 'trufa')):
            b.rigido(ob, 'head')
        elif nm.startswith('crin_'):
            yy = float(co[:, 1].mean())
            if yy < -0.32:
                b.rigido(ob, 'neck')
            else:
                b.pesar(ob, {'chest': 1 - ss(0.0, 0.15, y) + 0.01, 'hips': ss(-0.05, 0.15, y) + 0.01}, caida=3)
        elif nm == 'cola':
            b.pesar(ob, {'tail': 1, 'tailTip': 1, 'hips': ss(0.46, 0.42, y)}, caida=5, margen=0.02)
        elif nm == 'cola_pelo':
            b.rigido(ob, 'tailTip')
        else:
            raise SystemExit(f'pieza sin pesos: {nm}')
    b.unir()
    b.body.name = 'Cuerpo'

    def pata(n, a=0.0, b_=0.0, c=0.0):
        last = 'pawF' if n.startswith('F') else 'foot'
        mid = 'shinF' if n.startswith('F') else 'shinB'
        top = 'legF' if n.startswith('F') else 'legB'
        return {f'{top}{n[1]}': (a, 0, 0), f'{mid}{n[1]}': (b_, 0, 0), f'{last}{n[1]}': (c, 0, 0)}

    base = {'tail': (-8, 0, 0), 'tailTip': (-10, 0, 0), 'head': (4, 0, 0)}
    b.clip('Reposo', [
        (1, base),
        (16, M(base, {'chest': (-2, 0, 0), 'neck': (-3, 0, 6), 'head': (2, 0, 8), 'tail': (0, 0, 14), 'tailTip': (0, 0, 10)})),
        (31, M(base, {'chest': (1, 0, 0), 'tail': (0, 0, -12), 'tailTip': (0, 0, -10)})),
        (46, M(base, {'chest': (-2, 0, 0), 'neck': (-3, 0, -6), 'head': (2, 0, -8), 'tail': (0, 0, 14), 'tailTip': (0, 0, 10)})),
        (61, base),
    ])

    def galope(f):
        ph = 2 * math.pi * f / 16
        pose = dict(base)
        for n, off in (('FL', 0.0), ('FR', 0.55), ('BL', math.pi), ('BR', math.pi + 0.55)):
            a = ph + off
            swing = max(0.0, -math.cos(a))
            if n[0] == 'F':
                pose = M(pose, pata(n, 40 * math.sin(a), 55 * swing, 25 * swing))
            else:
                pose = M(pose, pata(n, 34 * math.sin(a), 30 * swing, -30 * swing))
        pose = M(pose, {'chest': (6 * math.sin(2 * ph), 0, 0), 'hips': (-3 * math.sin(2 * ph), 0, 0),
                        'neck': (-6 * math.sin(2 * ph + 0.6), 0, 0), 'tail': (10 + 8 * math.sin(2 * ph), 0, 0)})
        return (f + 1, pose, (0, 0, 0.035 * abs(math.sin(ph))))

    b.clip('Correr', [galope(f) for f in range(0, 17, 2)])

    agazapado = M(base, {'hips': (6, 0, 0), 'chest': (8, 0, 0), 'neck': (14, 0, 0), 'head': (-4, 0, 0), 'tail': (14, 0, 0)},
                  pata('FL', -14, 22, -8), pata('FR', -14, 22, -8), pata('BL', -22, 25, -20), pata('BR', -22, 25, -20))
    b.clip('Atacar', [
        (1, base),
        (7, agazapado, (0, 0.07, -0.03)),
        (12, M(base, {'chest': (-6, 0, 0), 'neck': (-12, 0, 0), 'head': (8, 0, 0), 'jaw': (32, 0, 0), 'tail': (-20, 0, 0)},
               pata('FL', -48, 10, 0), pata('FR', -40, 14, 0), pata('BL', 30, 0, -5), pata('BR', 26, 0, -5)), (0, -0.22, 0.05)),
        (15, M(base, {'neck': (6, 0, 0), 'head': (10, 0, 0), 'jaw': (0, 0, 0)},
               pata('FL', -25, 10, 0), pata('FR', -20, 14, 0), pata('BL', 18, 0, 0), pata('BR', 14, 0, 0)), (0, -0.18, 0)),
        (24, base),
    ])
    sentado = M(base, {'hips': (-24, 0, 0), 'chest': (-6, 0, 0)}, pata('FL', 30, 0, -6), pata('FR', 30, 0, -6),
                pata('BL', -40, 70, -35), pata('BR', -40, 70, -35))
    sentado = M(base, {'hips': (-6, 0, 0), 'chest': (-4, 0, 0)}, pata('BL', -14, 26, -12), pata('BR', -14, 26, -12),
                pata('FL', 6, 0, 0), pata('FR', 6, 0, 0))
    aullido = M(sentado, {'neck': (-18, 0, 0), 'head': (-24, 0, 0), 'jaw': (24, 0, 0), 'tail': (-10, 0, 0)})
    b.clip('Aullar', [
        (1, base),
        (9, sentado, (0, 0.02, -0.02)),
        (14, aullido, (0, 0.02, -0.02)),
        (24, M(aullido, {'head': (-4, 0, 6), 'jaw': (4, 0, 0)}), (0, 0.02, -0.02)),
        (32, M(aullido, {'head': (2, 0, -4)}), (0, 0.02, -0.02)),
        (40, base),
    ])
    salto = M(base, pata('FL', -20, 50, 20), pata('FR', -20, 50, 20), pata('BL', 20, 40, -30), pata('BR', 20, 40, -30),
              {'hips': (0, -14, 0), 'chest': (0, -8, 0), 'neck': (0, 0, 14)})
    b.clip('Esquivar', [
        (1, base),
        (4, M(agazapado, {'hips': (0, 8, 0)}), (0.05, 0, 0)),
        (9, salto, (0.42, 0, 0.18)),
        (13, M(base, {'hips': (0, -6, 0)}), (0.6, 0, 0)),
        (16, base, (0.6, 0, 0)),
    ], plant=True)
    b.clip('Golpeado', [
        (1, base),
        (4, M(base, {'hips': (-6, 0, 0), 'chest': (-8, 6, 0), 'neck': (-18, 0, 10), 'head': (-12, 0, 0), 'jaw': (12, 0, 0),
                     'tail': (20, 0, 0)}), (0, 0.07, 0)),
        (13, base),
    ])
    lado = {'hips': (0, 88, 0)}
    b.clip('Morir', [
        (1, base),
        (7, M(base, {'neck': (20, 0, 0), 'head': (10, 0, 0), 'jaw': (20, 0, 0)}, pata('FL', 10, 30, 0), pata('FR', 10, 30, 0),
              pata('BL', -10, 30, -10), pata('BR', -10, 30, -10)), (0, 0.03, 0)),
        (16, M(base, {'hips': (0, 50, 0), 'neck': (14, 0, 0), 'jaw': (18, 0, 0)},
               pata('FL', -20, 20, 0), pata('FR', 10, 40, 0), pata('BL', 10, 20, 0), pata('BR', -10, 40, 0)), (0.12, 0, 0)),
        (24, M(base, lado, {'neck': (6, 0, -10), 'head': (0, 0, -8), 'jaw': (14, 0, 0), 'tail': (8, 0, 0)},
               pata('FL', -30, 10, 0), pata('FR', 10, 30, 0), pata('BL', 20, 10, 0), pata('BR', -5, 30, 0)), (0.24, 0, 0)),
        (31, M(base, lado, {'neck': (4, 0, -14), 'head': (0, 0, -10), 'jaw': (10, 0, 0)},
               pata('FL', -26, 12, 0), pata('FR', 12, 28, 0), pata('BL', 18, 12, 0), pata('BR', -3, 28, 0)), (0.24, 0, 0)),
        (41, M(base, lado, {'neck': (4, 0, -14), 'head': (0, 0, -10), 'jaw': (10, 0, 0)},
               pata('FL', -26, 12, 0), pata('FR', 12, 28, 0), pata('BL', 18, 12, 0), pata('BR', -3, 28, 0)), (0.24, 0, 0)),
    ])
    return b.exportar('bestia.glb', 'enemigos_rebanada_bestia.blend')


# =========================================================================================== bípedos
def biped_bones(k):
    """Los mismos huesos que fg_rig.biped_bones: los sockets del juego (handL, footR…) no cambian."""
    def v(x, y, z):
        return (x * k, y * k, z * k)
    bones = [('hips', None, v(0, 0, 0.82), v(0, 0, 0.95)),
             ('spine', 'hips', v(0, 0, 0.95), v(0, 0, 1.1)),
             ('chest', 'spine', v(0, 0, 1.1), v(0, 0, 1.3)),
             ('head', 'chest', v(0, 0, 1.3), v(0, 0, 1.7))]
    for s, x in (('L', 1), ('R', -1)):
        bones += [(f'upperArm{s}', 'chest', v(0.2 * x, 0, 1.27), v(0.25 * x, 0, 1.03)),
                  (f'foreArm{s}', f'upperArm{s}', v(0.25 * x, 0, 1.03), v(0.27 * x, -0.03, 0.82)),
                  (f'hand{s}', f'foreArm{s}', v(0.27 * x, -0.03, 0.82), v(0.27 * x, -0.05, 0.74)),
                  (f'thigh{s}', 'hips', v(0.09 * x, 0, 0.82), v(0.1 * x, 0, 0.46)),
                  (f'shin{s}', f'thigh{s}', v(0.1 * x, 0, 0.46), v(0.1 * x, 0, 0.09)),
                  (f'foot{s}', f'shin{s}', v(0.1 * x, 0, 0.09), v(0.1 * x, -0.15, 0.03))]
    return bones


def brazo(sd, atras=0.0, fuera=0.0, codo=0.0, mano=0.0, giro=0.0):
    s = 1 if sd == 'L' else -1
    return {f'upperArm{sd}': (atras, -s * fuera, giro), f'foreArm{sd}': (-codo, 0, 0), f'hand{sd}': (mano, 0, 0)}


def pierna(sd, atras=0.0, rodilla=0.0, pie=0.0):
    return {f'thigh{sd}': (atras, 0, 0), f'shin{sd}': (rodilla, 0, 0), f'foot{sd}': (pie, 0, 0)}


def miembros(b, k, piel='skin', manga='cloth', pantorrilla='trim', con_piernas=True, muñequera='trim'):
    """Brazos, manos, piernas y pies sobre los huesos de biped_bones(k)."""
    def u(x, y, z):
        return V((x * k, y * k, z * k))
    for s, sd in ((1, 'L'), (-1, 'R')):
        sh, el, wr = u(0.19 * s, 0, 1.26), u(0.25 * s, 0, 1.03), u(0.27 * s, -0.03, 0.83)
        b.tube(f'brazo_{sd}', [sh, sh.lerp(el, 0.5), el, el.lerp(wr, 0.5), wr],
               [0.052 * k, 0.046 * k, 0.04 * k, 0.037 * k, 0.033 * k], piel, seg=9, cols=[0.85, 0.9, 0.88, 0.92, 0.9])
        b.tube(f'manga_{sd}', [sh + u(-0.01 * s, 0, 0.02), sh, sh.lerp(el, 0.55)], [0.07 * k, 0.074 * k, 0.062 * k],
               manga, seg=12, cols=[0.85, 0.8, 0.72])
        b.tube(f'muneca_{sd}', [el.lerp(wr, 0.45), el.lerp(wr, 0.9)], [0.046 * k, 0.042 * k], muñequera, seg=10,
               cols=[0.8, 0.9])
        b.ellipsoid(f'mano_{sd}', wr + u(0.004 * s, -0.018, -0.05), (0.04 * k, 0.045 * k, 0.06 * k), piel, seg=10, rings=7)
        b.ellipsoid(f'pulgar_{sd}', wr + u(-0.018 * s, -0.05, -0.03), (0.016 * k, 0.03 * k, 0.018 * k), piel,
                    rot=(R(-30), 0, 0), seg=8, rings=5)
        if not con_piernas:
            continue
        hp, kn, an = u(0.09 * s, 0, 0.84), u(0.1 * s, -0.015, 0.46), u(0.1 * s, 0, 0.1)
        b.tube(f'pierna_{sd}', [hp, hp.lerp(kn, 0.5), kn, kn.lerp(an, 0.5), an],
               [0.07 * k, 0.058 * k, 0.046 * k, 0.042 * k, 0.034 * k], piel, seg=9, cols=[0.8, 0.85, 0.9, 0.88, 0.85])
        b.tube(f'venda_{sd}', [kn.lerp(an, 0.15), kn.lerp(an, 0.5), kn.lerp(an, 0.85)],
               [0.054 * k, 0.05 * k, 0.044 * k], pantorrilla, seg=10, cols=[0.85, 0.95, 0.85])


def pesar_bipedo(b, ob, k):
    """Pesos de las piezas comunes de miembros(); devuelve False si la pieza no es suya."""
    nm = ob.name
    co = fb.coords(ob)
    sd = nm.split('_')[-1][:1] if '_' in nm else ''
    if nm.startswith(('brazo_', 'manga_', 'muneca_')):
        b.pesar(ob, {f'upperArm{sd}': 1, f'foreArm{sd}': 1, 'chest': 0.2}, caida=6, margen=0.02)
    elif nm.startswith(('mano_', 'pulgar_')):
        b.rigido(ob, f'hand{sd}')
    elif nm.startswith(('pierna_', 'venda_')):
        b.pesar(ob, {f'thigh{sd}': 1, f'shin{sd}': 1, 'hips': 0.1}, caida=6, margen=0.02)
    elif nm.startswith(('pie_', 'dedo_')):
        sd = nm.split('_')[1][0]
        b.pesar(ob, {f'foot{sd}': 1, f'shin{sd}': ss(0.12 * k, 0.07 * k, -co[:, 2]) * 0 + 0.2}, caida=4, margen=0.02)
    else:
        return False
    return True


def pies(b, k, slot='skin', dedos=True):
    for s, sd in ((1, 'L'), (-1, 'R')):
        b.ellipsoid(f'pie_{sd}', (0.1 * s * k, -0.06 * k, 0.04 * k), (0.055 * k, 0.12 * k, 0.042 * k), slot,
                    seg=12, rings=7, gray=0.85)
        if dedos:
            for j, dx in enumerate((-0.03, 0.0, 0.03)):
                b.ellipsoid(f'dedo_{sd}{j}', ((0.1 * s + dx) * k, -0.165 * k, 0.026 * k), (0.018 * k, 0.03 * k, 0.02 * k),
                            slot, seg=8, rings=5, gray=0.8)


def clips_bipedo(b, base, ataque, nombre_ataque, corre=1.0):
    """Reposo, Caminar, Correr, Rodar, Golpeado, Morir y el ataque propio."""
    b.clip('Reposo', [
        (1, base),
        (16, M(base, {'chest': (3, 0, 4), 'head': (-3, 0, 10)}, brazo('L', fuera=3), brazo('R', fuera=3))),
        (31, M(base, {'chest': (-1, 0, 0), 'head': (2, 0, 0)})),
        (46, M(base, {'chest': (3, 0, -4), 'head': (-3, 0, -10)}, brazo('L', fuera=3), brazo('R', fuera=3))),
        (61, base),
    ])

    def zanc(sd, fase, amp=1.0):
        return {0: pierna(sd, atras=-28 * amp, rodilla=8, pie=0), 1: pierna(sd, atras=-8 * amp, rodilla=55 * amp, pie=10),
                2: pierna(sd, atras=24 * amp, rodilla=12, pie=-12), 3: pierna(sd, atras=10 * amp, rodilla=40 * amp, pie=8)}[fase]

    def paso(fl, fr, giro, amp=1.0, inclina=4):
        return M(base, zanc('L', fl, amp), zanc('R', fr, amp), brazo('L', atras=22 * giro * amp, codo=18),
                 brazo('R', atras=-22 * giro * amp, codo=18),
                 {'hips': (inclina, 4 * giro, 7 * giro), 'chest': (inclina, 0, -8 * giro)})

    b.clip('Caminar', [(1, paso(0, 2, 1)), (9, paso(3, 1, 0)), (17, paso(2, 0, -1)), (25, paso(1, 3, 0)), (33, paso(0, 2, 1))])
    a = 1.45 * corre
    b.clip('Correr', [(1, paso(0, 2, 1, a, 12)), (5, paso(3, 1, 0, a, 12), (0, 0, 0.03)), (9, paso(2, 0, -1, a, 12)),
                      (13, paso(1, 3, 0, a, 12), (0, 0, 0.03)), (17, paso(0, 2, 1, a, 12))])
    bola = M(base, {'hips': (0, 0, 0), 'spine': (25, 0, 0), 'chest': (25, 0, 0), 'head': (20, 0, 0)},
             pierna('L', atras=-90, rodilla=110, pie=20), pierna('R', atras=-90, rodilla=110, pie=20),
             brazo('L', atras=-60, codo=90), brazo('R', atras=-60, codo=90))
    b.clip('Rodar', [
        (1, base),
        (4, M(bola, {'hips': (30, 0, 0)}), (0, -0.1, 0)),
        (8, M(bola, {'hips': (140, 0, 0)}), (0, -0.35, 0)),
        (12, M(bola, {'hips': (250, 0, 0)}), (0, -0.6, 0)),
        (16, M(bola, {'hips': (355, 0, 0)}), (0, -0.8, 0)),
        (20, M(base, {'hips': (360, 0, 0)}), (0, -0.85, 0)),
    ])
    b.clip(nombre_ataque, ataque)
    b.clip('Golpeado', [
        (1, base),
        (4, M(base, {'chest': (-18, 6, 0), 'head': (-20, 0, 8), 'hips': (-6, 0, 0)},
              brazo('L', fuera=35, codo=30), brazo('R', fuera=35, codo=30)), (0, 0.06, 0)),
        (13, base),
    ])
    caido = M(base, {'hips': (-86, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'head': (6, 0, 20)},
              brazo('L', fuera=80, codo=10), brazo('R', fuera=76, codo=14),
              pierna('L', atras=8, rodilla=36), pierna('R', atras=-2, rodilla=28))
    b.clip('Morir', [
        (1, base),
        (7, M(base, {'chest': (-20, 0, 6), 'head': (-25, 0, 0)}, brazo('L', fuera=40, codo=30), brazo('R', fuera=40, codo=30),
              pierna('L', atras=-10, rodilla=30), pierna('R', atras=-10, rodilla=30)), (0, 0.05, 0)),
        (16, M(base, {'hips': (-55, 0, 0), 'chest': (-10, 0, 0), 'head': (-10, 0, 0)},
               brazo('L', fuera=60, codo=20), brazo('R', fuera=60, codo=20),
               pierna('L', atras=-30, rodilla=50), pierna('R', atras=-20, rodilla=40)), (0, 0.18, 0)),
        (24, caido, (0, 0.32, 0)),
        (31, M(caido, {'head': (-2, 0, -2)}), (0, 0.32, 0)),
        (41, caido, (0, 0.32, 0)),
    ])


# =========================================================================================== tirador
def arquero():
    k = 0.8
    b = fb.Bicho('FG_Arquero', COLORES['arquero'], FIJOS)

    def u(x, y, z):
        return V((x * k, y * k, z * k))

    # --- cabeza grande, mandíbula ancha, nariz larga y ganchuda
    m = fb.Meta('cabeza_meta', res=0.008)
    m.ell(u(0, 0.01, 1.47), 0.145 * k, 0.14 * k, 0.145 * k)
    m.ell(u(0, -0.05, 1.385), 0.12 * k, 0.1 * k, 0.07 * k)            # mandíbula
    for s in (-1, 1):
        m.ell(u(0.08 * s, -0.085, 1.42), 0.06 * k, 0.05 * k, 0.05 * k)  # pómulos
    m.ell(u(0, -0.115, 1.51), 0.11 * k, 0.04 * k, 0.035 * k)          # cejo
    m.ell(u(0, -0.17, 1.45), 0.03 * k, 0.07 * k, 0.035 * k, rot=(R(30), 0, 0))  # nariz
    m.ell(u(0, -0.215, 1.415), 0.03 * k, 0.03 * k, 0.03 * k)          # punta
    m.ell(u(0, 0.0, 1.31), 0.065 * k, 0.065 * k, 0.07 * k)            # cuello
    cab = b.esculpir('cabeza', m, 'skin', voxel=0.0075, smooth=(0.5, 4), tris=1000)
    co = fb.coords(cab)
    fb.set_col(cab, 0.84 + 0.16 * ss(1.36 * k, 1.5 * k, co[:, 2]) + 0.06 * ss(-0.17 * k, -0.22 * k, co[:, 1]))
    for s, sd in ((1, 'L'), (-1, 'R')):
        b.tube(f'oreja_{sd}', [u(0.12 * s, 0.01, 1.46), u(0.2 * s, 0.03, 1.5), u(0.29 * s, 0.05, 1.54), u(0.37 * s, 0.07, 1.575)],
               [0.055 * k, 0.05 * k, 0.03 * k, 0.004], 'skin', seg=10, flat=0.3, up=(0, 1, 0), cols=[0.8, 0.88, 0.92, 0.85])
        b.ellipsoid(f'ojo_{sd}', u(0.055 * s, -0.122, 1.475), (0.028 * k, 0.016 * k, 0.024 * k), 'brillo_gear',
                    rot=(0, 0, R(-15 * s)), seg=10, rings=7)
        b.ellipsoid(f'pupila_{sd}', u(0.058 * s, -0.136, 1.475), (0.011 * k, 0.006 * k, 0.016 * k), 'ojo', seg=8, rings=5)

    # --- capucha: casquete sobre el cráneo abierto por delante, punta que cae atrás, esclavina
    cap = b.ellipsoid('capucha', u(0, 0.025, 1.5), (0.17 * k, 0.165 * k, 0.17 * k), 'hair', seg=22, rings=13,
                      gray=lambda c: 0.78 + 0.22 * ss(1.4 * k, 1.62 * k, c[:, 2]))
    borra_caras(cap, lambda c: (c[:, 1] < -0.04 * k) & (c[:, 2] < 1.58 * k) | (c[:, 2] < 1.34 * k))
    b.tube('capucha_punta', [u(0, 0.1, 1.6), u(0, 0.19, 1.6), u(0, 0.27, 1.53), u(0, 0.31, 1.44)],
           [0.095 * k, 0.07 * k, 0.04 * k, 0.006], 'hair', seg=12, cols=[0.85, 0.82, 0.78, 0.75])
    b.ellipsoid('esclavina', u(0, 0.02, 1.27), (0.25 * k, 0.18 * k, 0.085 * k), 'hair', seg=20, rings=9,
                gray=lambda c: 0.72 + 0.28 * ss(1.22 * k, 1.32 * k, c[:, 2]))

    # --- túnica de harapos
    m = fb.Meta('tunica_meta', res=0.009)
    m.ell(u(0, 0.0, 1.17), 0.185 * k, 0.13 * k, 0.14 * k)
    m.ell(u(0, -0.02, 1.02), 0.165 * k, 0.135 * k, 0.12 * k)
    m.ell(u(0, 0.0, 0.88), 0.175 * k, 0.13 * k, 0.1 * k)
    m.ell(u(0, 0.0, 0.78), 0.19 * k, 0.145 * k, 0.07 * k)
    for s in (-1, 1):
        m.ell(u(0.16 * s, 0.0, 1.24), 0.08 * k, 0.08 * k, 0.065 * k)
    tun = b.esculpir('tunica', m, 'cloth', voxel=0.009, smooth=(0.5, 4), tris=1000)
    co = fb.coords(tun)
    a = np.arctan2(co[:, 0], co[:, 1])
    co[:, 2] -= 0.05 * k * np.abs(np.sin(5.5 * a + 0.7)) ** 0.6 * (1 - ss(0.74 * k, 0.8 * k, co[:, 2]))
    fb.set_coords(tun, co)
    fb.set_col(tun, 0.76 + 0.24 * ss(0.72 * k, 1.1 * k, co[:, 2]))
    cint = [u(0.172 * math.cos(t), -0.01 + 0.13 * math.sin(t), 0.91) for t in np.linspace(0, 2 * math.pi, 17)]
    cint = fb.sobre(tun, cint, [0.004] * 17, eje=(0.0, -0.01 * k))
    b.tube('cinturon', cint, [0.022 * k] * 17, 'trim', seg=6, caps=(False, False), cols=[0.85] * 17)
    b.ellipsoid('morral', u(0.15, -0.08, 0.86), (0.05 * k, 0.04 * k, 0.065 * k), 'gear', seg=12, rings=8, gray=0.85)

    miembros(b, k)
    pies(b, k)

    # --- carcaj a la espalda con flechas, correa cruzada y arco en la izquierda
    b.tube('carcaj', [u(0.1, 0.16, 0.86), u(0.0, 0.17, 1.08), u(-0.1, 0.18, 1.3)], [0.06 * k, 0.065 * k, 0.07 * k], 'trim',
           seg=12, cols=[0.8, 0.9, 0.95])
    for j, (dx, dz) in enumerate(((-0.13, 0.0), (-0.1, 0.02), (-0.07, -0.01))):
        p0 = u(dx, 0.18, 1.28 + dz)
        p1 = p0 + u(-0.04, 0.01, 0.2)
        b.tube(f'flecha_{j}', [p0, p1], [0.008 * k, 0.008 * k], 'gear', seg=5)
        b.ellipsoid(f'pluma_{j}', p1 + u(-0.01, 0, -0.04), (0.006 * k, 0.025 * k, 0.05 * k), 'cloth',
                    rot=(0, R(-12), 0), seg=6, rings=5, gray=0.95)
    correa = [u(0.17, -0.11, 1.25).lerp(u(-0.15, -0.1, 0.92), t) for t in np.linspace(0, 1, 7)]
    b.tube('correa', fb.sobre(tun, correa, [0.006] * 7), [0.014 * k] * 7, 'trim', seg=5)
    mano = u(0.27, -0.06, 0.78)
    arco = [mano + u(0.0, -0.14 * (1 - t * t) + 0.0, 0.5 * t) for t in np.linspace(-1, 1, 11)]
    b.tube('arco', arco, [0.009 * k + 0.012 * k * (1 - abs(t)) for t in np.linspace(-1, 1, 11)], 'gear', seg=7,
           cols=[0.75 + 0.25 * (1 - abs(t)) for t in np.linspace(-1, 1, 11)])
    b.tube('cuerda', [arco[0], arco[-1]], [0.0035, 0.0035], 'trim', seg=4)

    b.oclusion(fuerza=0.45, alcance=0.1, por_pieza={'ojo': 0.05, 'pupila': 0.0})
    b.uv()
    b.esqueleto(biped_bones(k))
    for ob in b.piezas:
        nm = ob.name
        co = fb.coords(ob)
        if pesar_bipedo(b, ob, k):
            continue
        if nm == 'cabeza':
            b.pesar(ob, {'head': 1, 'chest': 1 - ss(1.3 * k, 1.36 * k, co[:, 2])}, caida=6)
        elif nm.startswith(('oreja', 'ojo', 'pupila', 'capucha')):
            b.rigido(ob, 'head')
        elif nm == 'esclavina':
            b.pesar(ob, {'chest': 1, 'head': ss(1.3 * k, 1.36 * k, co[:, 2]) * 0.3}, caida=4)
        elif nm == 'tunica':
            L = (co[:, 0] > 0).astype(float)
            low = 1 - ss(0.78 * k, 0.86 * k, co[:, 2])
            b.pesar(ob, {'hips': 1, 'spine': 1, 'chest': 1, 'thighL': low * L, 'thighR': low * (1 - L),
                         'upperArmL': ss(0.15 * k, 0.2 * k, co[:, 0]), 'upperArmR': ss(-0.15 * k, -0.2 * k, co[:, 0])},
                    suave=2, caida=4, margen=0.05)
        elif nm in ('cinturon', 'morral'):
            b.pesar(ob, {'hips': 1, 'spine': 1}, caida=4)
        elif nm.startswith(('carcaj', 'flecha', 'pluma', 'correa')):
            b.rigido(ob, 'chest')
        elif nm in ('arco', 'cuerda'):
            b.rigido(ob, 'handL')
        else:
            raise SystemExit(f'pieza sin pesos: {nm}')
    b.unir()
    b.body.name = 'Cuerpo'

    base = M(brazo('L', fuera=12, codo=20), brazo('R', fuera=12, codo=25),
             pierna('L', atras=-8, rodilla=14, pie=-6), pierna('R', atras=-8, rodilla=14, pie=-6),
             {'hips': (6, 0, 0), 'chest': (10, 0, 0), 'head': (-12, 0, 0)})
    disparar = [
        (1, base),
        (8, M(base, {'chest': (-6, 0, -16)}, brazo('L', atras=-85, fuera=18, codo=-14), brazo('R', atras=-70, fuera=-20, codo=20),
              pierna('L', atras=-12), pierna('R', atras=12))),
        (15, M(base, {'chest': (-8, 0, -30), 'head': (8, 0, 14)}, brazo('L', atras=-92, fuera=24, codo=-14),
               brazo('R', atras=-90, fuera=-14, codo=110), pierna('L', atras=-14), pierna('R', atras=14))),
        (17, M(base, {'chest': (-6, 0, -32), 'head': (8, 0, 14)}, brazo('L', atras=-92, fuera=24, codo=-14),
               brazo('R', atras=-58, fuera=-36, codo=30), pierna('L', atras=-14), pierna('R', atras=14)), (0, 0.02, 0)),
        (26, base),
    ]
    clips_bipedo(b, base, disparar, 'Disparar')
    return b.exportar('arquero.glb', 'enemigos_rebanada_arquero.blend')


# =========================================================================================== curandero
def chaman():
    k = 0.95
    b = fb.Bicho('FG_Chaman', COLORES['chaman'], FIJOS)

    def u(x, y, z):
        return V((x * k, y * k, z * k))

    # --- cara vieja: frente, pómulos hundidos, nariz larga; barba
    m = fb.Meta('cabeza_meta', res=0.008)
    m.ell(u(0, 0.0, 1.47), 0.12 * k, 0.125 * k, 0.14 * k)
    m.ell(u(0, -0.04, 1.39), 0.095 * k, 0.09 * k, 0.065 * k)
    for s in (-1, 1):
        m.ell(u(0.065 * s, -0.08, 1.45), 0.045 * k, 0.04 * k, 0.04 * k)
    m.ell(u(0, -0.1, 1.53), 0.09 * k, 0.035 * k, 0.03 * k)
    m.ell(u(0, -0.15, 1.45), 0.024 * k, 0.06 * k, 0.03 * k, rot=(R(35), 0, 0))
    m.ell(u(0, -0.185, 1.415), 0.024 * k, 0.026 * k, 0.026 * k)
    m.ell(u(0, 0.0, 1.32), 0.06 * k, 0.06 * k, 0.06 * k)
    cab = b.esculpir('cabeza', m, 'skin', voxel=0.0075, smooth=(0.5, 4), tris=850)
    co = fb.coords(cab)
    arrugas = (0.5 + 0.5 * np.cos(co[:, 2] * 2 * math.pi / (0.018 * k))) ** 6 * ss(1.5 * k, 1.56 * k, co[:, 2])
    fb.set_col(cab, (0.82 + 0.18 * ss(1.36 * k, 1.5 * k, co[:, 2])) * (1 - 0.12 * arrugas))
    for s, sd in ((1, 'L'), (-1, 'R')):
        b.ellipsoid(f'ojo_{sd}', u(0.045 * s, -0.106, 1.48), (0.022 * k, 0.012 * k, 0.016 * k), 'brillo_trim',
                    rot=(0, 0, R(-15 * s)), seg=10, rings=7)
        b.ellipsoid(f'ceja_{sd}', u(0.05 * s, -0.112, 1.51), (0.035 * k, 0.012 * k, 0.012 * k), 'hair',
                    rot=(0, R(12 * s), 0), seg=8, rings=5)
    m = fb.Meta('barba_meta', res=0.008)
    m.ell(u(0, -0.09, 1.36), 0.085 * k, 0.05 * k, 0.07 * k)
    m.ell(u(0, -0.11, 1.25), 0.06 * k, 0.04 * k, 0.09 * k)
    m.ell(u(0, -0.12, 1.15), 0.035 * k, 0.03 * k, 0.07 * k)
    for s in (-1, 1):
        m.ell(u(0.035 * s, -0.15, 1.405), 0.035 * k, 0.014 * k, 0.012 * k, rot=(0, R(-20 * s), 0))  # bigote
    bar = b.esculpir('barba', m, 'hair', voxel=0.007, smooth=(0.5, 3), tris=450)
    co = fb.coords(bar)
    fb.set_col(bar, 0.82 + 0.18 * (0.5 + 0.5 * np.sin(co[:, 0] * 260)) * ss(1.1 * k, 1.35 * k, co[:, 2]))

    # --- capucha honda con corona de huesecillos
    cap = b.ellipsoid('capucha', u(0, 0.015, 1.49), (0.175 * k, 0.18 * k, 0.19 * k), 'cloth', seg=22, rings=13,
                      gray=lambda c: 0.7 + 0.3 * ss(1.42 * k, 1.68 * k, c[:, 2]))
    # sólo la ventana de la cara: la capucha envuelve sienes y nuca
    borra_caras(cap, lambda c: (c[:, 1] < -0.04 * k) & (np.abs(c[:, 0]) < 0.115 * k) & (c[:, 2] < 1.58 * k)
                | (c[:, 2] < 1.31 * k))
    for j in range(7):
        t = R(-60 + 20 * j)
        p0 = u(0.15 * math.sin(t), -0.02 + 0.12 * (1 - math.cos(t)) - 0.05, 1.63 + 0.02 * math.cos(t))
        h = (0.09 if j == 3 else 0.06) * k
        b.tube(f'hueso_corona_{j}', [p0, p0 + V((0, 0.01, h * 0.6)), p0 + V((0, 0.015, h))],
               [0.013 * k, 0.009 * k, 0.014 * k], 'trim', seg=6, cols=[0.85, 0.95, 1.0])

    # --- túnica larga hasta el suelo, con el bajo deshilachado
    m = fb.Meta('tunica_meta', res=0.01)
    for s in (-1, 1):
        m.ell(u(0.16 * s, 0.0, 1.23), 0.08 * k, 0.08 * k, 0.065 * k)          # hombros
    # campana continua: anillos apretados del pecho al suelo (nada de cuentas sueltas)
    for z in np.linspace(1.2, 0.08, 20):
        t = (1.2 - z) / 1.12
        rx = 0.175 + 0.13 * t ** 1.4
        ry = 0.13 + 0.12 * t ** 1.4
        m.ell(u(0, 0.005 + 0.02 * t, z), rx * k, ry * k, 0.09 * k)
    tun = b.esculpir('tunica', m, 'cloth', voxel=0.011, smooth=(0.5, 5), tris=1120)
    corta = 0.03
    co = fb.coords(tun)
    a = np.arctan2(co[:, 0], co[:, 1])
    pico = np.abs(np.sin(6.5 * a + 0.4)) ** 0.7
    co[:, 2] = np.where(co[:, 2] < 0.1 * k, np.maximum(co[:, 2], corta) + 0.05 * k * pico * (1 - ss(0.0, 0.1 * k, co[:, 2])), co[:, 2])
    fb.set_coords(tun, co)
    banda = ss(0.16 * k, 0.19 * k, co[:, 2]) * (1 - ss(0.24 * k, 0.27 * k, co[:, 2]))
    pliegue = 0.5 + 0.5 * np.cos(a * 9)
    fb.set_col(tun, (0.74 + 0.26 * ss(0.05 * k, 1.1 * k, co[:, 2])) * (1 - 0.14 * pliegue * (1 - ss(0.6 * k, 0.9 * k, co[:, 2])))
               * (1 + 0.25 * banda))
    cint = [u(0.205 * math.cos(t), 0.0 + 0.155 * math.sin(t), 0.93) for t in np.linspace(0, 2 * math.pi, 19)]
    cint = fb.sobre(tun, cint, [0.004] * 19)
    b.tube('faja', cint, [0.026 * k] * 19, 'trim', seg=6, caps=(False, False), cols=[0.85] * 19)
    # collar de huesecillos
    for j in range(9):
        t = R(-70 + 17.5 * j)
        p0 = u(0.15 * math.sin(t), -0.10 * math.cos(t) - 0.02, 1.26 - 0.07 * math.cos(t))
        b.ellipsoid(f'cuenta_{j}', p0, (0.012 * k, 0.01 * k, 0.03 * k), 'trim', rot=(R(10), 0, -t), seg=6, rings=5)
    b.ellipsoid('totuma_cinto', u(-0.17, -0.1, 0.86), (0.055 * k, 0.05 * k, 0.06 * k), 'gear', seg=12, rings=8, gray=0.85)

    miembros(b, k, manga='cloth', con_piernas=False)
    for s, sd in ((1, 'L'), (-1, 'R')):
        b.ellipsoid(f'pie_{sd}', (0.11 * s * k, -0.17 * k, 0.035 * k), (0.05 * k, 0.085 * k, 0.035 * k), 'skin',
                    seg=12, rings=7, gray=0.8)

    # --- bastón con totuma y orbe que luce, plumas colgando
    hx = u(-0.27, -0.06, 0.78)
    # el bastón se inclina hacia fuera: en la pose base el brazo lo cierra hacia la cara
    b.tube('baston', [hx + u(0.06, 0, -0.74), hx + u(-0.016, 0, 0.2), hx + u(-0.06, 0, 0.75), hx + u(-0.08, 0.0, 1.0)],
           [0.02 * k, 0.024 * k, 0.026 * k, 0.03 * k], 'gear', seg=8, cols=[0.85, 0.9, 0.95, 0.9])
    top = hx + u(-0.088, 0, 1.1)
    b.ellipsoid('totuma', top, (0.075 * k, 0.075 * k, 0.065 * k), 'gear', seg=14, rings=9,
                gray=lambda c: 0.8 + 0.2 * ss(top.z - 0.05, top.z + 0.05, c[:, 2]))
    b.ellipsoid('orbe', top + u(0, 0, 0.09), (0.05 * k, 0.05 * k, 0.05 * k), 'brillo_trim', seg=12, rings=8)
    for j, (dx, dy) in enumerate(((0.06, 0.0), (-0.05, 0.03), (0.0, -0.06))):
        p0 = top + u(dx, dy, -0.04)
        b.tube(f'cordel_{j}', [p0, p0 + u(dx * 0.2, dy * 0.2, -0.08)], [0.004, 0.004], 'trim', seg=4)
        b.ellipsoid(f'pluma_{j}', p0 + u(dx * 0.25, dy * 0.25, -0.13), (0.012 * k, 0.02 * k, 0.06 * k), 'trim',
                    seg=6, rings=5, gray=0.9)

    b.oclusion(fuerza=0.45, alcance=0.12, por_pieza={'ojo': 0.05, 'orbe': 0.0})
    b.uv()
    b.esqueleto(biped_bones(k))
    for ob in b.piezas:
        nm = ob.name
        co = fb.coords(ob)
        if pesar_bipedo(b, ob, k):
            continue
        if nm == 'cabeza':
            b.pesar(ob, {'head': 1, 'chest': 1 - ss(1.3 * k, 1.36 * k, co[:, 2])}, caida=6)
        elif nm.startswith(('ojo', 'ceja', 'capucha', 'hueso_corona', 'barba')):
            b.rigido(ob, 'head')
        elif nm == 'tunica':
            L = ss(-0.06 * k, 0.06 * k, co[:, 0])
            low = 0.35 * (1 - ss(0.5 * k, 0.85 * k, co[:, 2]))           # el bajo sigue las piernas sin deformarse
            b.pesar(ob, {'hips': 1, 'spine': 1, 'chest': 1,
                         'thighL': low * L + 0.01, 'thighR': low * (1 - L) + 0.01,
                         'upperArmL': ss(0.16 * k, 0.21 * k, co[:, 0]), 'upperArmR': ss(-0.16 * k, -0.21 * k, co[:, 0])},
                    suave=3, caida=3, margen=0.08)
        elif nm in ('faja', 'totuma_cinto'):
            b.pesar(ob, {'hips': 1, 'spine': 1}, caida=4)
        elif nm.startswith('cuenta_'):
            b.rigido(ob, 'chest')
        elif nm.startswith(('baston', 'totuma', 'orbe', 'cordel', 'pluma')):
            b.rigido(ob, 'handR')
        else:
            raise SystemExit(f'pieza sin pesos: {nm}')
    b.unir()
    b.body.name = 'Cuerpo'

    base = M(brazo('L', fuera=14, codo=30), brazo('R', fuera=10, codo=50, mano=50),
             {'hips': (3, 0, 0), 'chest': (12, 0, 0), 'head': (-10, 0, 0)})
    conjurar = [
        (1, base),
        (10, M(base, {'chest': (-14, 0, 0), 'head': (-10, 0, 0)}, brazo('R', atras=-120, fuera=-14, codo=-40),
               brazo('L', atras=-40, fuera=34, codo=20)), (0, 0.03, 0)),
        (16, M(base, {'chest': (14, 0, 0), 'head': (6, 0, 0)}, brazo('R', atras=-60, fuera=-8, codo=-50),
               brazo('L', atras=-74, fuera=16, codo=0)), (0, -0.05, 0)),
        (22, M(base, {'chest': (8, 0, 0)}, brazo('R', atras=-40, fuera=-10, codo=-40), brazo('L', atras=-50, fuera=16, codo=10))),
        (30, base),
    ]
    clips_bipedo(b, base, conjurar, 'Conjurar', corre=0.7)
    return b.exportar('chaman.glb', 'enemigos_rebanada_chaman.blend')


HACER = {'bestia': bestia, 'arquero': arquero, 'chaman': chaman}
for q in QUE:
    HACER[q]()
