# REB-20: catálogos de vegetación y piedra de la rebanada (Iguanera, Pedasol, Sabanas).
# Clean-room: geometría generada aquí, sin assets externos. Color por vértice (COLOR_0) con
# degradado de base a punta, oclusión junto al suelo y manchas de ruido: nada de color plano.
# Un material blanco por catálogo que lee el atributo de color; el motor lo hornea por vértice
# (src/render/catalogGeometry.ts).
#   Blender -b --factory-startup -P scripts/blender/flora_rebanada.py [-- --sin-blend]
# Escribe assets/models/flora_rebanada.glb, assets/models/piedra_rebanada.glb, sus .blend en
# arte/blender/ y las huellas en work/claude-reb20/huellas.json.
import json
import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np

try:
    HERE = Path(bpy.path.abspath(__file__)).parent
except NameError:
    HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
MODELS = ROOT / 'assets' / 'models'
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

TAU = 2 * math.pi
UP = np.array([0.0, 0.0, 1.0])


# ------------------------------------------------------------------ color
def hx(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def a_lineal(c):
    c = np.clip(c, 0, 1)
    return np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)


def mezcla(a, b, t):
    t = np.asarray(t, float)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


def ss(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


class Ruido:
    """Suma de senos con direcciones y fases al azar: suave, barato y con semilla."""

    def __init__(self, seed, n=5):
        r = np.random.default_rng(seed)
        k = r.normal(size=(n, 3))
        self.k = k / np.linalg.norm(k, axis=1)[:, None]
        self.f = r.uniform(0.7, 1.6, n)
        self.p = r.uniform(0, TAU, n)

    def __call__(self, P, freq=1.0):
        P = np.atleast_2d(P)
        return np.mean(np.sin((P @ self.k.T) * self.f * freq + self.p), axis=1)


# ------------------------------------------------------------------ pieza
class Pieza:
    def __init__(self, nombre, seed, plana=False):
        self.nombre = nombre
        self.r = np.random.default_rng(seed)
        self.ruido = Ruido(seed + 101)
        self.V, self.F, self.C = [], [], []
        self.n = 0
        self.plana = plana

    def add(self, V, F, C):
        V = np.asarray(V, float)
        C = np.asarray(C, float)
        if C.ndim == 1:
            C = np.repeat(C[None], len(V), 0)
        self.V.append(V)
        self.C.append(C)
        self.F += [tuple(int(i) + self.n for i in f) for f in F]
        self.n += len(V)

    # tira de filas (1 o 2 vértices por fila); doble cara opcional
    def tira(self, P, S, w, C, doble=True, sombra_atras=0.82):
        V, F, filas, Cv = [], [], [], []
        for p, s, ww, c in zip(P, S, w, C):
            if ww < 1e-5:
                filas.append([len(V)])
                V.append(p)
                Cv.append(c)
            else:
                filas.append([len(V), len(V) + 1])
                V += [p - s * ww, p + s * ww]
                Cv += [c, c]
        for a, b in zip(filas, filas[1:]):
            if len(a) == 2 and len(b) == 2:
                F += [(a[0], a[1], b[1]), (a[0], b[1], b[0])]
            elif len(a) == 2:
                F.append((a[0], a[1], b[0]))
            elif len(b) == 2:
                F.append((a[0], b[1], b[0]))
        self.add(V, F, Cv)
        if doble:
            self.add(V, [(f[0], f[2], f[1]) for f in F], np.asarray(Cv) * sombra_atras)

    # tubo por una polilínea; radios por punto; lados; tapa arriba si r>0
    def tubo(self, P, R, lados, C, costillas=0.0, tapa=True, base=False, ref=None):
        P = np.asarray(P, float)
        k = len(P)
        V, Cv, F = [], [], []
        ref = UP if ref is None else ref
        for i in range(k):
            t = P[min(i + 1, k - 1)] - P[max(i - 1, 0)]
            t = t / (np.linalg.norm(t) + 1e-9)
            a = np.cross(t, ref if abs(np.dot(t, ref)) < 0.95 else np.array([1.0, 0, 0]))
            a /= np.linalg.norm(a)
            b = np.cross(t, a)
            for j in range(lados):
                th = TAU * j / lados
                rr = R[i] * (1 + costillas * (1 if j % 2 == 0 else -1))
                V.append(P[i] + (a * math.cos(th) + b * math.sin(th)) * rr)
                luz = 1 + (costillas * 2.2 if j % 2 == 0 else -costillas * 1.5)
                Cv.append(np.asarray(C[i]) * luz)
        for i in range(k - 1):
            for j in range(lados):
                a0, a1 = i * lados + j, i * lados + (j + 1) % lados
                b0, b1 = a0 + lados, a1 + lados
                F += [(a0, a1, b1), (a0, b1, b0)]
        if tapa:
            top = len(V)
            V.append(P[-1] + (P[-1] - P[-2]) / (np.linalg.norm(P[-1] - P[-2]) + 1e-9) * R[-1] * 0.35)
            Cv.append(np.asarray(C[-1]) * 1.05)
            for j in range(lados):
                F.append(((k - 1) * lados + j, (k - 1) * lados + (j + 1) % lados, top))
        if base:
            bot = len(V)
            V.append(P[0])
            Cv.append(np.asarray(C[0]) * 0.8)
            for j in range(lados):
                F.append(((j + 1) % lados, j, bot))
        self.add(V, F, Cv)

    def bola(self, centro, escala, sub, color_fn, ruido=0.0, freq=2.0, cortes=(), giro=0.0, seed=0):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        V = np.array([v.co[:] for v in bm.verts])
        F = [[v.index for v in f.verts] for f in bm.faces]
        bm.free()
        hueco = np.zeros(len(V))
        if ruido:
            rn, rn2 = Ruido(seed + 7), Ruido(seed + 8)
            dsp = ruido * rn(V, freq) + ruido * 0.35 * rn2(V, freq * 3.1)
            V = V * (1 + dsp)[:, None]
            hueco = dsp / (ruido * 1.35)
        corte = np.zeros(len(V))
        for n, d in cortes:  # planos que recortan: caras planas de roca partida
            n = np.asarray(n, float) / np.linalg.norm(n)
            e = V @ n - d
            if n[2] > -0.9:
                corte = np.maximum(corte, ss(0.0, 0.05, e))
            V = V - np.outer(np.maximum(e, 0), n)
        V = V * np.asarray(escala)
        c, s = math.cos(giro), math.sin(giro)
        V = V @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
        V = V + np.asarray(centro)
        C = color_fn(V, np.asarray(centro))
        # oclusión barata: lo hundido por el ruido se oscurece; la cara de fractura sale más clara
        C = C * (0.66 + 0.42 * ss(-0.8, 0.6, hueco))[:, None]
        C = C * (1 + 0.1 * corte)[:, None]
        self.add(V, F, C)

    def objeto(self, mat):
        V = np.concatenate(self.V)
        C = np.concatenate(self.C)
        # variación fina por vértice en toda la pieza: ningún tramo queda de color plano
        C = C * (0.93 + 0.1 * Ruido(len(self.nombre) * 31 + 5)(V, 9.0))[:, None]
        # apoya en z = 0 y centra la huella
        lo, hi = V.min(0), V.max(0)
        V = V - np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])
        me = bpy.data.meshes.new(self.nombre)
        me.from_pydata(V.tolist(), [], self.F)
        me.validate()
        attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        lin = a_lineal(np.clip(C, 0, 1))
        rgba = np.concatenate([lin, np.ones((len(lin), 1))], 1).astype(np.float32)
        attr.data.foreach_set('color', rgba.ravel())
        me.color_attributes.active_color = attr
        for p in me.polygons:
            p.use_smooth = not self.plana
        me.materials.append(mat)
        ob = bpy.data.objects.new(self.nombre, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def material(nombre):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    ca = nt.nodes.new('ShaderNodeVertexColor')
    ca.layer_name = 'Col'
    nt.links.new(ca.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.92
    return m


def gira(v, a):
    c, s = math.cos(a), math.sin(a)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]])


def hor(a):
    return np.array([math.cos(a), math.sin(a), 0.0])


def oclusion(V, h, k=0.45):
    """Oscurece lo que toca el suelo: k = cuánto."""
    return (1 - k) + k * ss(0, max(h * 0.45, 1e-3), V[:, 2])


# ================================================================== FLORA
VERDE_OSC = hx('2f4a1e')
VERDE = hx('4f7a2a')
VERDE_CLARO = hx('8fb04a')
AMARILLO_PASTO = hx('c9b25a')
PAJA = hx('d8c27c')
PAJA_OSC = hx('8a6f3a')
CORTEZA = hx('5a4330')
CORTEZA_GRIS = hx('7d7468')
TIERRA = hx('6b4a2e')


def brizna(p, base, ang, h, ancho, inclina, c0, c1, filas=4, curva=1.6):
    t = np.linspace(0, 1, filas)
    d = hor(ang)
    P = np.array([base + d * inclina * h * ti ** curva + UP * h * ti * (1 - 0.25 * inclina * ti) for ti in t])
    S = np.repeat(hor(ang + math.pi / 2)[None], filas, 0)
    w = ancho * (1 - t) ** 0.9
    w[-1] = 0
    j = p.r.uniform(0.9, 1.1)
    C = [mezcla(c0, c1, ti ** 0.8) * j for ti in t]
    C[0] = C[0] * 0.6
    p.tira(P, S, w, C)
    return P[-1]


def pasto(nombre, seed, n, h, rad, c0, c1, ancho=0.034, panicula=None, seco=False):
    p = Pieza(nombre, seed)
    for i in range(n):
        a = p.r.uniform(0, TAU)
        rr = rad * math.sqrt(p.r.uniform(0, 1)) * 0.4
        base = np.array([math.cos(a) * rr, math.sin(a) * rr, 0])
        hh = h * p.r.uniform(0.55, 1.0)
        inc = p.r.uniform(0.25, 0.75) * (1.3 if seco else 1)
        cc1 = mezcla(c1, PAJA, p.r.uniform(0, 0.35)) if seco else c1
        tip = brizna(p, base, a + p.r.normal(0, 0.4), hh, ancho * p.r.uniform(0.8, 1.2), inc, c0, cc1)
        if panicula is not None and i % 3 == 0:
            # espiga: tallito fino que sigue a la brizna y remata en grano claro
            d = hor(a)
            P = [tip, tip + UP * 0.10 + d * 0.03, tip + UP * 0.2 + d * 0.08]
            p.tira(P, np.repeat(hor(a + math.pi / 2)[None], 3, 0), np.array([0.012, 0.016, 0.0]),
                   [panicula * 0.8, panicula, panicula * 1.08])
    return p


def flor(p, cabeza, normal, r, c_petalo, c_centro, petalos=5, redonda=False):
    n = normal / np.linalg.norm(normal)
    a = np.cross(n, np.array([1.0, 0, 0]) if abs(n[0]) < 0.9 else np.array([0, 1.0, 0]))
    a /= np.linalg.norm(a)
    b = np.cross(n, a)
    V = [cabeza + n * r * 0.15]
    C = [c_centro]
    k = petalos * 2
    giro = p.r.uniform(0, TAU)
    for i in range(k):
        th = giro + TAU * i / k
        rr = r if i % 2 == 0 or redonda else r * 0.38
        V.append(cabeza + (a * math.cos(th) + b * math.sin(th)) * rr - n * rr * 0.12)
        C.append(c_petalo * (1.08 if i % 2 == 0 else 0.86))
    F = [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)]
    p.add(V, F, C)
    p.add(V, [(f[0], f[2], f[1]) for f in F], np.asarray(C) * 0.8)


def flores(nombre, seed, n, h, c_petalo, c_centro, r=0.05, petalos=5):
    p = Pieza(nombre, seed)
    # roseta de hojas bajas
    for i in range(7):
        a = TAU * i / 7 + p.r.normal(0, 0.2)
        brizna(p, np.zeros(3), a, h * 0.3, 0.035, 1.6, VERDE_OSC, VERDE, filas=3, curva=1.2)
    for i in range(n):
        a = p.r.uniform(0, TAU)
        base = hor(a) * p.r.uniform(0, 0.08)
        hh = h * p.r.uniform(0.65, 1.0)
        lean = hor(a) * p.r.uniform(0.04, 0.15)
        P = np.array([base, base + lean * 0.3 + UP * hh * 0.5, base + lean + UP * hh])
        p.tubo(P, [0.006, 0.005, 0.004], 3, [VERDE_OSC, VERDE, VERDE], tapa=False)
        # una hojita en el tallo
        m = P[1]
        brizna(p, m, a + 1.6, hh * 0.25, 0.02, 1.4, VERDE, VERDE_CLARO, filas=3)
        cp = c_petalo * p.r.uniform(0.9, 1.08)
        flor(p, P[2], UP + lean * 3, r * p.r.uniform(0.85, 1.15), cp, c_centro, petalos)
    return p


def fronda(p, base, ang, largo, alto, ancho, c0, c1, c_punta, filas=8, sierra=0.5, caida=0.4, ladeo=0.2):
    t = np.linspace(0, 1, filas)
    d = hor(ang)
    P = np.array([base + d * largo * ti + UP * alto * (1.7 * ti - (1.7 - caida) * ti * ti) for ti in t])
    S = np.array([hor(ang + math.pi / 2) * math.cos(ladeo) + UP * math.sin(ladeo) for _ in t])
    perfil = np.sin(np.pi * (t * 0.92 + 0.04)) ** 0.7
    w = ancho * perfil * np.where(np.arange(filas) % 2 == 0, 1.0, 1 - sierra)
    w[0] = ancho * 0.12
    w[-1] = 0
    C = [mezcla(mezcla(c0, c1, ss(0, 0.5, ti)), c_punta, ss(0.6, 1.0, ti)) * p.r.uniform(0.92, 1.06) for ti in t]
    p.tira(P, S, w, C)
    return P


def pinnada(p, base, ang, largo, alto, f_largo, f_ancho, c0, c1, cp, pares=12, caida=0.4, colgar=0.3,
            filas_f=2, abre=0.9):
    """Fronda de folíolos: raquis fino y pares de hojuelas que se acortan hacia la punta."""
    t = np.linspace(0, 1, pares + 2)
    d = hor(ang)
    lado = hor(ang + math.pi / 2)
    P = np.array([base + d * largo * ti + UP * alto * (1.7 * ti - (1.7 - caida) * ti * ti) for ti in t])
    Cr = [mezcla(c0, c1, ti) * 0.8 for ti in t]
    p.tira(P, np.repeat(lado[None], len(t), 0), np.linspace(0.008, 0.0, len(t)), Cr)
    for i in range(1, pares + 1):
        ti = t[i]
        tang = P[i + 1] - P[i - 1]
        tang /= np.linalg.norm(tang)
        L = f_largo * (0.45 + 0.55 * math.sin(math.pi * min(ti * 1.15, 1.0))) * p.r.uniform(0.88, 1.08)
        for sg in (-1, 1):
            dirf = lado * sg * math.cos(abre - 0.9) + tang * math.sin(abre - 0.9) * 0 + tang * 0.45
            dirf = dirf / np.linalg.norm(dirf)
            ff = np.linspace(0, 1, filas_f + 1)
            Q = np.array([P[i] + dirf * L * u - UP * colgar * L * u * u for u in ff])
            # normal del folíolo: mira hacia arriba, ladeada hacia afuera
            sv = np.cross(dirf, UP)
            sv = sv / (np.linalg.norm(sv) + 1e-9)
            S = np.repeat(sv[None], len(ff), 0)
            w = f_ancho * np.sin(np.pi * np.clip(ff * 0.9 + 0.1, 0, 1)) ** 0.6
            w[0] = f_ancho * 0.15
            w[-1] = 0
            col = mezcla(mezcla(c0, c1, ss(0, 0.6, ti)), cp, ss(0.55, 1.0, ti) * 0.8) * p.r.uniform(0.9, 1.08)
            C = [col * (0.85 + 0.2 * u) for u in ff]
            p.tira(Q, S, w, C)
    return P


def helecho(nombre, seed, n, largo, alto, ancho, c_punta=None):
    p = Pieza(nombre, seed)
    cp = VERDE_CLARO if c_punta is None else c_punta
    for i in range(n):
        a = TAU * i / n + p.r.normal(0, 0.25)
        pinnada(p, hor(a) * 0.03, a, largo * p.r.uniform(0.75, 1.05), alto * p.r.uniform(0.8, 1.1),
                ancho * 1.6, ancho * 0.5, VERDE_OSC, hx('3f7a2c'), cp, pares=11, caida=p.r.uniform(0.2, 0.6),
                colgar=0.25, filas_f=1)
    return p


def heliconia(nombre, seed, tallos, alto, c_bractea, c_punta, flor_ok=True, colgante=False):
    p = Pieza(nombre, seed)
    for k in range(tallos):
        a = TAU * k / tallos + p.r.normal(0, 0.3)
        base = hor(a) * p.r.uniform(0.05, 0.18)
        hh = alto * p.r.uniform(0.75, 1.0)
        P = np.array([base, base + UP * hh * 0.5 + hor(a) * 0.03, base + UP * hh * 0.62 + hor(a) * 0.05])
        p.tubo(P, [0.02, 0.016, 0.012], 4, [hx('3d5a24'), VERDE, VERDE], tapa=False)
        # hojas grandes en remo, desde la mitad del tallo
        for j in range(2):
            aj = a + (j - 0.5) * 2.2 + p.r.normal(0, 0.3)
            fronda(p, P[1] - UP * 0.1 * j, aj, hh * 0.45, hh * 0.35, 0.11, hx('2c5a22'), hx('4f8a32'),
                   hx('6d9c3c'), filas=7, sierra=0.0, caida=0.9, ladeo=0.35)
        if flor_ok and k == 0:
            top = P[-1]
            n = 7
            for i in range(n):
                t = i / (n - 1)
                lado = 1 if i % 2 == 0 else -1
                if colgante:
                    c = top + hor(a) * 0.08 - UP * (0.06 + 0.07 * i)
                else:
                    c = top + UP * (0.05 + 0.065 * i)
                tip = c + hor(a + lado * math.pi / 2) * 0.10 * (1 - 0.5 * t) + UP * (0.03 if not colgante else -0.02)
                col = mezcla(c_bractea, c_punta, 0.0)
                p.tubo([c, (c + tip) / 2 + UP * 0.012, tip], [0.022 * (1 - 0.4 * t), 0.016, 0.0], 4,
                       [col * 0.8, col, c_punta], tapa=False)
            eje_fin = top + (UP * -0.5 if colgante else UP * 0.48)
            p.tubo([top, eje_fin], [0.008, 0.006], 3, [c_bractea * 0.7, c_bractea * 0.7], tapa=False)
    return p


def matorral(nombre, seed, alto, rad, c_hoja0, c_hoja1, nubes, seco=False):
    p = Pieza(nombre, seed)
    tips = []
    for k in range(5):
        a = TAU * k / 5 + p.r.normal(0, 0.3)
        b = hor(a) * 0.04
        m = b + hor(a) * rad * 0.35 + UP * alto * 0.45
        t = b + hor(a) * rad * 0.7 + UP * alto * p.r.uniform(0.7, 0.95)
        col = CORTEZA_GRIS if seco else CORTEZA
        p.tubo([b, m, t], [0.03, 0.02, 0.008], 4, [col * 0.7, col, col * 1.1], tapa=False)
        tips.append(t)
        # ramita lateral
        r2 = m + hor(a + 0.9) * rad * 0.3 + UP * alto * 0.2
        p.tubo([m, r2], [0.012, 0.004], 3, [col, col * 1.1], tapa=False)
        tips.append(r2)
    rn = Ruido(seed + 3)
    for i in range(nubes):
        c = tips[i % len(tips)] + p.r.normal(0, rad * 0.12, 3) * np.array([1, 1, 0.6])
        s = np.array([1.0, 1.0, 0.75]) * p.r.uniform(0.7, 1.1) * rad * 0.3

        def col(V, ctr, s=s):
            arriba = ss(-0.6, 0.8, (V[:, 2] - ctr[2]) / s[2])
            mancha = ss(-0.3, 0.6, rn(V, 6.0))
            c = mezcla(c_hoja0, c_hoja1, arriba * 0.8 + 0.2 * mancha)
            if seco:
                c = mezcla(c, hx('a8743c'), ss(0.35, 0.9, rn(V * 1.7, 4.0)) * 0.7)
            return c * oclusion(V, alto, 0.35)[:, None]
        p.bola(c, s, 2, col, ruido=0.26, freq=4.0, giro=p.r.uniform(0, TAU), seed=seed + i)
    return p


def cactus_columna(nombre, seed, alto, brazos, r=0.11):
    p = Pieza(nombre, seed)
    c0, c1 = hx('4a6644'), hx('8c9f70')

    def col_t(z):
        return mezcla(mezcla(hx('6a5a3a'), c0, ss(0, 0.25, z / alto)), c1, ss(0.4, 1.0, z / alto) * 0.5)

    zs = np.linspace(0, alto, 6)
    P = [np.array([0.01 * math.sin(i), 0, z]) for i, z in enumerate(zs)]
    p.tubo(P, [r * 1.15, r, r, r * 0.98, r * 0.92, r * 0.7], 12, [col_t(z) for z in zs], costillas=0.09)
    for b in range(brazos):
        a = p.r.uniform(0, TAU) + b * 2.2
        z0 = alto * p.r.uniform(0.12, 0.38)
        h = alto * p.r.uniform(0.35, 0.55)
        o = np.array([0, 0, z0])
        pts = [o, o + hor(a) * r * 1.6 + UP * 0.06, o + hor(a) * r * 2.3 + UP * 0.25,
               o + hor(a) * r * 2.5 + UP * h * 0.6, o + hor(a) * r * 2.4 + UP * h]
        rr = r * 0.72
        p.tubo(pts, [rr, rr, rr, rr * 0.95, rr * 0.75], 10, [col_t(pt[2]) for pt in pts], costillas=0.09)
    return p


def cactus_bajo(nombre, seed, pencas, flores_n):
    p = Pieza(nombre, seed)
    rn = Ruido(seed)
    tops = []
    c = np.array([0, 0, 0.12])
    for i in range(pencas):
        a = p.r.uniform(0, TAU)
        tam = p.r.uniform(0.11, 0.16)
        cc = c if i == 0 else tops[p.r.integers(0, len(tops))] + hor(a) * tam * 0.5 + UP * tam * 0.85
        s = np.array([tam, tam * 0.28, tam * 1.25])

        def col(V, ctr):
            e = ss(-1, 1, (V[:, 2] - ctr[2]) / 0.15)
            base = mezcla(hx('4d7a3a'), hx('8fb066'), e * 0.7)
            pts = ss(0.75, 0.95, rn(V, 40.0))  # areolas claras
            return mezcla(base, hx('e4dcb0'), pts * 0.6)
        p.bola(cc, s, 1, col, ruido=0.06, giro=a, seed=seed + i)
        tops.append(cc + UP * s[2] * 0.9)
    for i in range(flores_n):
        t = tops[-1 - i % len(tops)]
        flor(p, t + UP * 0.02, UP, 0.035, hx('f2c94c'), hx('d9822b'), petalos=6)
    return p


def uvero(nombre, seed, alto, troncos, hojas, rojo=0.15):
    p = Pieza(nombre, seed)
    puntas = []
    for k in range(troncos):
        a = TAU * k / troncos + p.r.normal(0, 0.4)
        b = hor(a) * 0.05
        pts = [b, b + hor(a) * 0.15 + UP * alto * 0.25, b + hor(a + 0.6) * 0.35 + UP * alto * 0.55,
               b + hor(a - 0.3) * 0.55 + UP * alto * 0.8]
        p.tubo(pts, [0.06, 0.045, 0.03, 0.015], 5, [CORTEZA_GRIS * 0.7, CORTEZA_GRIS, hx('8c8274'), hx('8c8274')], tapa=False)
        puntas += pts[1:]
    for i in range(hojas):
        pt = puntas[i % len(puntas)]
        base = pt + p.r.normal(0, 0.18, 3) * np.array([1, 1, 0.5])
        n = UP * 0.8 + (base - pt) * 3 + p.r.normal(0, 0.35, 3)
        rr = p.r.uniform(0.12, 0.18)
        cr = mezcla(hx('3f7a35'), hx('9fc25a'), p.r.uniform(0, 0.6))
        if p.r.uniform() < rojo:
            cr = mezcla(cr, hx('a8452a'), p.r.uniform(0.5, 0.9))
        flor(p, base, n, rr, cr, cr * 0.7, petalos=6, redonda=True)  # hoja redonda con nervio central oscuro
    return p


def palma_joven(nombre, seed, tronco, frondas, largo, secas=1):
    p = Pieza(nombre, seed)
    zs = np.linspace(0, tronco, 5)
    lean = hor(p.r.uniform(0, TAU)) * 0.08
    P = [lean * (z / max(tronco, 1e-3)) ** 2 + UP * z for z in zs]
    cols = [mezcla(hx('6e5a40'), hx('a08a64'), (i % 2) * 0.6) for i in range(5)]  # anillos
    p.tubo(P, [0.09, 0.085, 0.08, 0.075, 0.07], 7, cols, tapa=True)
    top = P[-1]
    for i in range(frondas):
        a = TAU * i / frondas + p.r.normal(0, 0.15)
        seca = i < secas
        c0, c1, cp = (hx('7a6a3a'), hx('a88f52'), hx('8a5a2a')) if seca else (hx('2d5a24'), hx('4f8a32'), hx('9cc15a'))
        pinnada(p, top, a, largo * p.r.uniform(0.85, 1.1), largo * (0.1 if seca else p.r.uniform(0.35, 0.5)),
                largo * 0.3, 0.035, c0, c1, cp, pares=12, caida=1.5 if seca else p.r.uniform(0.9, 1.3),
                colgar=0.9 if seca else 0.55, filas_f=2)
    # brote central
    fronda(p, top, p.r.uniform(0, TAU), largo * 0.4, largo * 0.55, 0.06, hx('4f8a32'), hx('8fb04a'), hx('b6d07a'),
           filas=5, sierra=0.0, caida=0.1, ladeo=0.0)
    return p


# ================================================================== PIEDRA
def color_roca(base, oscuro, claro, liquen, seed, musgo=0.0, humedad=0.0, alto=1.0):
    rn = Ruido(seed)
    rn2 = Ruido(seed + 9)

    def fn(V, ctr):
        rel = V - ctr
        z = rel[:, 2]
        hn = (z - z.min()) / max(np.ptp(z), 1e-4)
        c = mezcla(oscuro, base, ss(0.0, 0.55, hn))
        c = mezcla(c, claro, ss(0.55, 1.0, hn) * 0.55)
        vet = rn(V, 7.0)
        c = c * (0.9 + 0.12 * vet)[:, None]
        manchas = ss(0.55, 0.85, rn2(V, 11.0))
        c = mezcla(c, liquen, manchas * 0.55)
        if musgo:
            m = ss(0.45, 0.85, hn) * ss(-0.2, 0.5, rn(V * 1.3, 3.0))
            c = mezcla(c, hx('4e6b2a'), m * musgo)
        if humedad:
            c = c * (1 - humedad * (1 - ss(0.0, 0.3, hn)))[:, None]
        return c * oclusion(V, alto, 0.3)[:, None]
    return fn


GRIS = hx('8c877c')
GRIS_OSC = hx('4f4a44')
GRIS_CLARO = hx('b9b3a5')
OCRE = hx('a98a5a')
LIQUEN = hx('c7b46a')
BASALTO = hx('4a4844')


def cortes_al_azar(r, n, fuerza=0.75):
    out = []
    for _ in range(n):
        v = r.normal(size=3)
        v[2] = abs(v[2]) * 0.6 + 0.2 if r.uniform() < 0.6 else v[2]
        out.append((v, r.uniform(fuerza - 0.1, fuerza + 0.1)))
    return out


def roca(nombre, seed, esc, sub=3, n_cortes=3, musgo=0.0, humedad=0.0, base=GRIS, osc=GRIS_OSC,
         claro=GRIS_CLARO, liquen=LIQUEN, ruido=0.22):
    p = Pieza(nombre, seed, plana=True)
    cortes = cortes_al_azar(p.r, n_cortes + 2, 0.6) + [((0, 0, -1), 0.3)]
    p.bola((0, 0, 0), esc, sub, color_roca(base, osc, claro, liquen, seed, musgo, humedad, esc[2]),
           ruido=ruido, freq=1.5, cortes=cortes, giro=p.r.uniform(0, TAU), seed=seed)
    return p


def piedras(nombre, seed, n, largo, tam, fila=True, enterrar=0.35):
    p = Pieza(nombre, seed, plana=True)
    tonos = [GRIS, OCRE, hx('9a9180'), hx('7a6f60'), hx('b0a690')]
    for i in range(n):
        if fila:
            x = -largo / 2 + largo * (i + p.r.uniform(-0.2, 0.2)) / max(n - 1, 1)
            y = p.r.normal(0, 0.05)
        else:
            a, rr = p.r.uniform(0, TAU), largo * 0.5 * math.sqrt(p.r.uniform())
            x, y = math.cos(a) * rr, math.sin(a) * rr
        s = tam * p.r.uniform(0.6, 1.25)
        esc = np.array([s * p.r.uniform(0.9, 1.4), s * p.r.uniform(0.8, 1.1), s * p.r.uniform(0.45, 0.75)])
        b = tonos[p.r.integers(0, len(tonos))]
        p.bola((x, y, esc[2] * (1 - enterrar)), esc, 2 if s > 0.12 else 1,
               color_roca(b, b * 0.6, np.minimum(b * 1.25, 1), LIQUEN, seed + i, alto=esc[2] * 2),
               ruido=0.1, cortes=cortes_al_azar(p.r, 2, 0.8) + [((0, 0, -1), 0.3)], giro=p.r.uniform(0, TAU), seed=seed + i)
    return p


def raices(nombre, seed, n, largo):
    p = Pieza(nombre, seed)
    for k in range(n):
        a = p.r.uniform(-0.6, 0.6) + (math.pi if k % 2 else 0)
        L = largo * p.r.uniform(0.6, 1.0)
        pts = []
        for i in range(7):
            t = i / 6
            off = hor(a + math.pi / 2) * math.sin(t * math.pi * 2 + k) * 0.08
            pts.append(hor(a) * L * (t - 0.5) + off + UP * (0.06 * math.sin(math.pi * t) + 0.012))
        R = [0.045 * (1 - 0.7 * i / 6) + 0.008 for i in range(7)]
        cols = [mezcla(CORTEZA * 0.7, hx('8a6a48'), 0.3 + 0.4 * math.sin(i)) for i in range(7)]
        p.tubo(pts, R, 5, cols, tapa=True, base=True)
    return p


def tronco(nombre, seed, largo, r, seco=True, ramas=2):
    p = Pieza(nombre, seed)
    rn = Ruido(seed)
    pts = [np.array([largo * (t - 0.5), 0.04 * math.sin(t * 5), r * 0.9 + 0.03 * math.sin(t * 3)]) for t in np.linspace(0, 1, 7)]
    R = [r * (1.1 - 0.25 * t) for t in np.linspace(0, 1, 7)]
    base = hx('8f8578') if seco else CORTEZA
    cols = [base * (0.85 + 0.15 * rn(np.array(q), 3.0)[0]) for q in pts]
    p.tubo(pts, R, 9, cols, tapa=False)
    # caras de los cortes: madera clara con anillo oscuro
    for extremo, sig in ((0, -1), (-1, 1)):
        c = pts[extremo]
        t = (pts[extremo] - pts[extremo + (1 if sig < 0 else -1)])
        t /= np.linalg.norm(t)
        a = np.cross(t, UP)
        a /= np.linalg.norm(a)
        b = np.cross(t, a)
        V = [c + t * 0.005]
        C = [hx('d9c08a')]
        for j in range(9):
            th = TAU * j / 9
            V.append(c + (a * math.cos(th) + b * math.sin(th)) * R[extremo] * 0.98)
            C.append(hx('7a5a36'))
        F = [(0, 1 + j, 1 + (j + 1) % 9) for j in range(9)]
        if sig < 0:
            F = [(f[0], f[2], f[1]) for f in F]
        p.add(V, F, C)
    for k in range(ramas):
        o = pts[2 + 2 * k]
        d = np.array([p.r.uniform(-0.3, 0.3), (1 if k % 2 else -1), p.r.uniform(0.3, 0.9)])
        d /= np.linalg.norm(d)
        p.tubo([o, o + d * r * 2.2], [r * 0.35, r * 0.2], 5, [base, base * 1.1], tapa=True)
    return p


def tocon(nombre, seed, alto, r):
    p = Pieza(nombre, seed)
    zs = np.linspace(0, alto, 4)
    p.tubo([np.array([0, 0, z]) for z in zs], [r * 1.45, r * 1.1, r, r * 0.97], 10,
           [CORTEZA * 0.7, CORTEZA, CORTEZA * 1.1, hx('8a6a48')], tapa=False)
    # tapa con anillos
    top = alto
    V = [np.array([0, 0, top + 0.01])]
    C = [hx('caa36a')]
    for ring, (rr, c) in enumerate(((0.55, hx('b88d55')), (0.97, hx('7a5232')))):
        for j in range(10):
            th = TAU * j / 10
            V.append(np.array([math.cos(th) * r * rr, math.sin(th) * r * rr, top - 0.005 * ring]))
            C.append(c)
    F = [(0, 1 + j, 1 + (j + 1) % 10) for j in range(10)]
    F += [(1 + j, 11 + j, 11 + (j + 1) % 10) for j in range(10)] + [(1 + j, 11 + (j + 1) % 10, 1 + (j + 1) % 10) for j in range(10)]
    p.add(V, F, C)
    for k in range(4):
        a = TAU * k / 4 + p.r.normal(0, 0.3)
        pts = [hor(a) * r * 0.9 + UP * alto * 0.35, hor(a) * r * 1.8 + UP * 0.05, hor(a) * r * 2.6 + UP * 0.005]
        p.tubo(pts, [r * 0.3, r * 0.18, r * 0.05], 5, [CORTEZA, CORTEZA * 0.85, CORTEZA * 0.7], tapa=True)
    return p


# ================================================================== catálogos
def flora():
    return [
        # pasto y matas
        pasto('pasto_mata_a', 1, 14, 0.42, 0.45, VERDE_OSC, VERDE_CLARO),
        pasto('pasto_mata_b', 2, 18, 0.32, 0.55, hx('34502a'), hx('a7b85a')),
        pasto('pasto_mata_c', 3, 11, 0.5, 0.35, VERDE_OSC, hx('7ea045')),
        pasto('pasto_alto_a', 4, 16, 0.85, 0.5, hx('3f5a2a'), AMARILLO_PASTO, panicula=PAJA),
        pasto('pasto_alto_b', 5, 13, 1.0, 0.45, hx('4f6a30'), hx('b9b060'), panicula=hx('c9a66a')),
        pasto('pasto_seco_a', 6, 16, 0.45, 0.55, PAJA_OSC, PAJA, seco=True),
        pasto('pasto_seco_b', 7, 12, 0.6, 0.5, hx('7a6a3e'), hx('e0cc8a'), seco=True, panicula=hx('e8d9a0')),
        # flores silvestres
        flores('flores_amarillas_a', 11, 5, 0.32, hx('f2c230'), hx('c9741f')),
        flores('flores_amarillas_b', 12, 8, 0.24, hx('f6d64a'), hx('8a4a1a'), r=0.04, petalos=6),
        flores('flores_moradas_a', 13, 6, 0.36, hx('9b5cc4'), hx('f2e07a')),
        flores('flores_moradas_b', 14, 9, 0.22, hx('c27ad6'), hx('fff0b0'), r=0.038),
        flores('flores_blancas_a', 15, 7, 0.28, hx('f1ede0'), hx('f2c230'), petalos=6),
        flores('flores_rojas_a', 16, 5, 0.4, hx('d9442e'), hx('f2c230'), r=0.058),
        # helechos y heliconias
        helecho('helecho_a', 21, 8, 0.55, 0.38, 0.11),
        helecho('helecho_b', 22, 11, 0.42, 0.3, 0.09),
        helecho('helecho_c', 23, 7, 0.7, 0.55, 0.13, c_punta=hx('b0b45a')),
        heliconia('heliconia_a', 24, 4, 1.5, hx('d6362a'), hx('f2c230')),
        heliconia('heliconia_b', 25, 5, 1.8, hx('e0552a'), hx('2f7a3a'), colgante=True),
        heliconia('heliconia_c', 26, 3, 1.2, hx('d6362a'), hx('f2c230'), flor_ok=False),
        # matorral de bosque seco
        matorral('matorral_seco_a', 31, 1.0, 1.1, hx('4f5a2e'), hx('9aa35a'), 11, seco=True),
        matorral('matorral_seco_b', 32, 1.3, 1.3, hx('5a5a32'), hx('b0a060'), 13, seco=True),
        matorral('matorral_seco_c', 33, 0.8, 0.9, hx('44522a'), hx('8a9a50'), 9, seco=True),
        matorral('matorral_verde_a', 34, 1.1, 1.2, hx('264a20'), hx('6fa040'), 13),
        # cactus y uvero
        cactus_columna('cactus_columna_a', 41, 1.9, 2),
        cactus_columna('cactus_columna_b', 42, 2.4, 3, r=0.12),
        cactus_columna('cactus_columna_c', 43, 1.3, 1, r=0.09),
        cactus_bajo('cactus_bajo_a', 44, 6, 2),
        uvero('uvero_a', 45, 1.3, 3, 30),
        uvero('uvero_b', 46, 1.8, 4, 40, rojo=0.25),
        uvero('uvero_c', 47, 0.9, 2, 22),
        # palmas jóvenes
        palma_joven('palma_joven_a', 51, 0.35, 8, 1.1),
        palma_joven('palma_joven_b', 52, 0.8, 9, 1.3, secas=2),
        palma_joven('palma_joven_c', 53, 0.12, 7, 0.9, secas=0),
    ]


def piedra():
    return [
        roca('roca_lisa_a', 61, (0.38, 0.3, 0.24)),
        roca('roca_lisa_b', 62, (0.55, 0.42, 0.3), n_cortes=2),
        roca('roca_lisa_c', 63, (0.75, 0.55, 0.42), n_cortes=4, base=OCRE, osc=hx('5a4a36'), claro=hx('cdb98a')),
        roca('pena_a', 64, (1.3, 1.0, 1.1), sub=4, n_cortes=5, ruido=0.18),
        roca('pena_b', 65, (1.6, 1.1, 0.8), sub=4, n_cortes=4, base=hx('9a8f7a'), ruido=0.2),
        roca('roca_musgo_a', 66, (0.6, 0.5, 0.38), musgo=0.85),
        roca('roca_costa_a', 67, (0.7, 0.5, 0.35), n_cortes=4, humedad=0.5, base=BASALTO, osc=hx('2a2826'),
             claro=hx('6d6a64'), liquen=hx('d8d2c0')),
        roca('roca_costa_b', 68, (1.1, 0.8, 0.55), sub=4, n_cortes=5, humedad=0.5, base=BASALTO, osc=hx('2a2826'),
             claro=hx('6d6a64'), liquen=hx('d8d2c0')),
        piedras('piedras_borde_a', 71, 7, 1.4, 0.11),
        piedras('piedras_borde_b', 72, 5, 1.1, 0.15),
        piedras('piedras_borde_c', 73, 9, 1.8, 0.09),
        piedras('piedrita_suelta_a', 74, 8, 0.55, 0.045, fila=False, enterrar=0.2),
        piedras('piedrita_suelta_b', 75, 12, 0.8, 0.04, fila=False, enterrar=0.2),
        piedras('piedrita_suelta_c', 76, 6, 0.45, 0.06, fila=False, enterrar=0.25),
        raices('raiz_suelo_a', 81, 3, 1.4),
        raices('raiz_suelo_b', 82, 4, 1.8),
        raices('raiz_suelo_c', 83, 2, 1.0),
        tronco('tronco_seco_a', 84, 2.4, 0.18),
        tronco('tronco_seco_b', 85, 1.7, 0.14, seco=False, ramas=1),
        tocon('tocon_viejo_a', 86, 0.45, 0.2),
    ]


def exportar(nombre, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    out = MODELS / f'{nombre}.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_animations=False,
                              export_materials='EXPORT', export_vertex_color='ACTIVE', export_extras=False,
                              export_yup=True, export_apply=True)
    tris = sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)
    print(f'{nombre}.glb: {len(objs)} piezas, {tris} triángulos, {os.path.getsize(out)} bytes')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    huellas = {}
    for nombre, fabricar in (('flora_rebanada', flora), ('piedra_rebanada', piedra)):
        for o in list(bpy.context.scene.objects):
            bpy.data.objects.remove(o)
        mat = material(nombre + ':vertice')
        objs = []
        for pz in fabricar():
            ob = pz.objeto(mat)
            objs.append(ob)
            V = np.array([v.co[:] for v in ob.data.vertices])
            lo, hi = V.min(0), V.max(0)
            tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
            # Blender Z arriba → juego: w = X, d = Y de Blender, h = Z
            huellas[ob.name] = {'model': nombre, 'w': round(float(hi[0] - lo[0]), 2), 'd': round(float(hi[1] - lo[1]), 2),
                                'h': round(float(hi[2] - lo[2]), 2), 'tris': tris}
        exportar(nombre, objs)
        if '--sin-blend' not in ARGS:
            (ROOT / 'arte' / 'blender').mkdir(parents=True, exist_ok=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'arte' / 'blender' / f'{nombre}.blend'), compress=True)
    out = ROOT / 'work' / 'claude-reb20'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'huellas.json').write_text(json.dumps(huellas, indent=1, ensure_ascii=False))
    print('huellas', len(huellas))


if __name__ == '__main__':
    main()
