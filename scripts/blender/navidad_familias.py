# ISLA-NAV-01: las cuatro familias de la isla de Navidad y sus jefes (creador, 2026-12-28: «deben haber
# duendes vestidos de navidad, santa claus version panameño como boss en la ultima masmorra […]»).
# Nombres y formas provisionales; todo escrito desde cero.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/navidad_familias.py -- [nombre …] [--vista carpeta]
#
# Escribe assets/models/<nombre>.glb:
#   duende_nav_{honda,monte,saco}, don_cascabelon      duendes propios (duendes.py) con gorro y cascabel
#   regalito, arbolito, cubo_raspao, bola_nieve, pino_prendido       adornos con patas (rig de juguete)
#   espejita_helada, espeja_nochebuena, espejito_escarcha, vela_nochebuena   salón de los espejos
#   parrandero_tambor, parrandero_acordeon, muneco_montuno, papa_nico        fiesta de la cumbre
# Clips: Reposo, Caminar, Atacar, Lanzar, Golpeado y Morir (los duendes y las espejas, los suyos).
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fg  # noqa: E402
import fg_rig  # noqa: E402
from fg_rig import p  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
VISTA = ARGS[ARGS.index('--vista') + 1] if '--vista' in ARGS else None
QUE = [a for a in ARGS if not a.startswith('--') and a != VISTA]
TAU = 2 * math.pi


# ------------------------------------------------------------------ geometría
class Forja(fg.Builder):
    """Builder con barridos lisos, estrellas y cajas de canto redondo."""

    def barrido(self, pts, radios, mat, group, lados=14, plano=1.0, onda=None, tapas=True):
        """Anillos de radio dado a lo largo de `pts`; `onda` = (n, amplitud, caída) riza el contorno."""
        pts = [Vector(q) for q in pts]
        rings = []
        for i, c in enumerate(pts):
            a = pts[max(0, i - 1)]
            b = pts[min(len(pts) - 1, i + 1)]
            d = b - a
            eje = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
            if len(pts) > 1 and all(abs(q.x - pts[0].x) < 1e-6 and abs(q.y - pts[0].y) < 1e-6 for q in pts):
                eje = Vector((0, 0, 1))
            q = Vector((0, 0, 1)).rotation_difference(eje)
            ring = []
            for k in range(lados):
                t = TAU * k / lados
                r = radios[i]
                z = 0.0
                if onda:
                    n, amp, cae = onda
                    s = math.cos(n * t)
                    r *= 1 + amp * s
                    z = -cae * r * (0.5 + 0.5 * s)
                v = Vector((r * math.cos(t), r * math.sin(t) * plano, z))
                v.rotate(q)
                ring.append(self.bm.verts.new(c + v))
            rings.append(ring)
        fs = []
        for a, b in zip(rings, rings[1:]):
            fs += [self.bm.faces.new((a[k], a[(k + 1) % lados], b[(k + 1) % lados], b[k])) for k in range(lados)]
        if tapas:
            fs.append(self.bm.faces.new(rings[0][::-1]))
            fs.append(self.bm.faces.new(rings[-1]))
        self._finish([v for r in rings for v in r], fs, mat, group)

    def torno(self, x, y, perfil, mat, group, **kw):
        """Sólido de revolución: perfil = [(radio, z), …]."""
        self.barrido([(x, y, z) for _, z in perfil], [r for r, _ in perfil], mat, group, **kw)

    def aro(self, c, r, grosor, mat, group, normal=(0, 0, 1), lados=18, tubo=7, plano=1.0):
        q = Vector((0, 0, 1)).rotation_difference(Vector(normal).normalized())
        rings = []
        for i in range(lados):
            t = TAU * i / lados
            ring = []
            for k in range(tubo):
                a = TAU * k / tubo
                rr = r + grosor * math.cos(a)
                v = Vector((rr * math.cos(t), rr * math.sin(t) * plano, grosor * math.sin(a)))
                v.rotate(q)
                ring.append(self.bm.verts.new(Vector(c) + v))
            rings.append(ring)
        fs = []
        for i in range(lados):
            a, b = rings[i], rings[(i + 1) % lados]
            fs += [self.bm.faces.new((a[k], b[k], b[(k + 1) % tubo], a[(k + 1) % tubo])) for k in range(tubo)]
        self._finish([v for r in rings for v in r], fs, mat, group)

    def estrella(self, c, r, mat, group, puntas=5, hueco=0.45, fondo=0.35, giro=0.0):
        """Estrella con relieve que mira a −Y."""
        c = Vector(c)
        ring = []
        for i in range(puntas * 2):
            t = giro + math.pi / 2 + math.pi * i / puntas
            rr = r if i % 2 == 0 else r * hueco
            ring.append(self.bm.verts.new(c + Vector((rr * math.cos(t), 0, rr * math.sin(t)))))
        f = self.bm.verts.new(c + Vector((0, -r * fondo, 0)))
        b = self.bm.verts.new(c + Vector((0, r * fondo, 0)))
        n = len(ring)
        fs = [self.bm.faces.new((ring[i], ring[(i + 1) % n], f)) for i in range(n)]
        fs += [self.bm.faces.new((ring[(i + 1) % n], ring[i], b)) for i in range(n)]
        self._finish([*ring, f, b], fs, mat, group)

    def caja(self, c, s, mat, group, canto=0.03, pasos=2):
        import bmesh
        antes = set(self.bm.verts)
        self.box(c, s, mat, None)
        vs = [v for v in self.bm.verts if v not in antes]
        es = list({e for v in vs for e in v.link_edges})
        r = bmesh.ops.bevel(self.bm, geom=es, offset=canto, segments=pasos, profile=0.7, affect='EDGES')
        vs = [v for v in self.bm.verts if v not in antes]
        fs = list({f for v in vs for f in v.link_faces})
        self._finish(vs, fs, mat, group)
        return r


def parte(rig, b, liso=38):
    o = rig.part(b)
    pulir(o, liso)
    return o


def pulir(o, liso=38):
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.data.set_sharp_from_angle(angle=math.radians(liso))


# ------------------------------------------------------------------ materiales
ROJO = (0.62, 0.03, 0.04)
VERDE = (0.03, 0.22, 0.09)
BLANCO = (0.86, 0.88, 0.9)
ORO = (0.85, 0.55, 0.12)
PIEL = (0.42, 0.22, 0.13)
CARBON = (0.02, 0.02, 0.025)


def M(nombre, rgb, rough=0.75, brillo=0.0, metal=0.0):
    return fg.material('nav_' + nombre, rgb, metallic=metal, rough=rough, emit=rgb if brillo else None, strength=brillo)


def comunes():
    return dict(
        rojo=M('rojo', ROJO), verde=M('verde', VERDE), blanco=M('blanco', BLANCO, 0.9), oro=M('oro', ORO, 0.35, 0, 0.55),
        carbon=M('carbon', CARBON, 0.5), piel=M('piel', PIEL), madera=M('madera', (0.2, 0.09, 0.04), 0.85),
        nieve=M('nieve', (0.78, 0.86, 0.94), 0.65), hielo=M('hielo', (0.32, 0.66, 0.86), 0.18),
        luz=M('luz', (1.0, 0.62, 0.18), 0.4, 2.2), azul=M('azul', (0.05, 0.16, 0.5), 0.6),
        zanahoria=M('zanahoria', (0.85, 0.28, 0.04)), paja=M('paja', (0.72, 0.56, 0.3), 0.9),
        rosa=M('rosa', (0.78, 0.12, 0.36)), dulce=M('dulce', (0.7, 0.05, 0.12), 0.25),
    )


def cascabel(b, m, c, r, g):
    b.blob(c, (r, r, r), m['oro'], g, subdiv=2)
    b.box((c[0], c[1] - r * 0.15, c[2] - r * 0.55), (r * 1.7, r * 0.35, r * 0.2), m['carbon'], g)


def ojos(b, m, z, y, sep, r, g, ceño=True, luz=None):
    """Ojos con brillo y cejas enfadadas, mirando a −Y."""
    for s in (1, -1):
        b.blob((s * sep, y, z), (r, r * 0.6, r * 1.15), luz or m['carbon'], g, subdiv=2)
        b.blob((s * sep - r * 0.3, y - r * 0.5, z + r * 0.45), (r * 0.28,) * 3, m['blanco'], g, subdiv=1)
        if ceño:
            b.barrido([(s * sep * 0.35, y - r * 0.55, z + r * 1.1), (s * (sep + r * 1.2), y - r * 0.3, z + r * 2.0)], [r * 0.3, r * 0.22], m['carbon'], g, lados=6)


def gorro(b, m, z, r, alto, g, y=0.0, tela='rojo', caida=1):
    """Gorro de Navidad: vuelta de lana, tela doblada hacia atrás y cascabel en la punta."""
    b.barrido([(0, y, z), (0, y, z + alto * 0.3), (0.02 * caida, y + r * 0.35, z + alto * 0.62), (0.05 * caida, y + r * 1.1, z + alto * 0.85),
               (0.08 * caida, y + r * 1.75, z + alto * 0.66), (0.1 * caida, y + r * 1.95, z + alto * 0.35)],
              [r, r * 0.92, r * 0.68, r * 0.44, r * 0.26, r * 0.13], m[tela], g)
    b.aro((0, y, z), r * 0.98, r * 0.24, m['blanco'], g)
    cascabel(b, m, (0.1 * caida, y + r * 1.98, z + alto * 0.24), r * 0.26, g)


def pintao(b, m, z, r, g, y=0.0, cinta='carbon', ala=2.0):
    """Sombrero pintao: copa baja, ala ancha levantada por los lados y vueltas oscuras."""
    b.torno(0, y, [(r * 1.02, z), (r, z + r * 0.55), (r * 0.86, z + r * 0.95), (r * 0.3, z + r * 1.02), (0.01, z + r * 0.9)], m['paja'], g, lados=18)
    b.torno(0, y, [(r * 1.07, z + r * 0.05), (r * 1.06, z + r * 0.32)], m[cinta], g, lados=18)
    lados, rings = 24, []
    for rr, dz in ((1.0, 0.0), (1.35, 0.02), (1.7, 0.1), (ala, 0.26), (ala * 0.99, 0.2), (1.35, -0.05), (1.0, -0.06)):
        ring = []
        for k in range(lados):
            t = TAU * k / lados
            ring.append(b.bm.verts.new((rr * r * math.cos(t), y + rr * r * math.sin(t), z + dz * r * (0.35 + 0.65 * math.cos(t) ** 2))))
        rings.append(ring)
    for j, (a, c) in enumerate(zip(rings, rings[1:])):
        fs = [b.bm.faces.new((a[k], a[(k + 1) % lados], c[(k + 1) % lados], c[k])) for k in range(lados)]
        b._finish([*a, *c], fs, m[cinta] if j in (2, 3) else m['paja'], g)


# ------------------------------------------------------------------ rig de juguete (adornos con patas)
def juguete_bones(h):
    """h: cadera, talle, tapa, tope, hombro (x, z), pata (x)."""
    c, t, ta, to, (hx, hz), px = h
    out = [('hips', None, (0, 0, c), (0, 0, t)), ('cuerpo', 'hips', (0, 0, t), (0, 0, ta)), ('tapa', 'cuerpo', (0, 0, ta), (0, 0, to))]
    for s, x in (('L', 1), ('R', -1)):
        out += [(f'arm{s}', 'cuerpo', (x * hx, 0, hz), (x * (hx + 0.12), -0.02, hz - 0.1)),
                (f'leg{s}', 'hips', (x * px, 0, c), (x * px, 0, 0.03))]
    return out


def juguete_clips(rig, k=1.0, abre=0.0, pesado=1.0):
    """Andan a saltitos ladeados; `abre`: grados que se abre la tapa al lanzar."""
    def o(x, y, z):
        return (x * k, y * k, z * k)
    A = dict(armL=(0, 10, 0), armR=(0, -10, 0))

    def q(**kw):
        return {**A, **kw}
    rig.clip('Reposo', [
        (1, q()), (13, q(cuerpo=(2, 3, 0), tapa=(-2, -4, 0), armL=(0, 2, 0), armR=(0, -2, 0)), o(0, 0, 0.012)),
        (25, q()), (37, q(cuerpo=(2, -3, 0), tapa=(-2, 4, 0), armL=(0, 2, 0), armR=(0, -2, 0)), o(0, 0, 0.012)), (49, q())])
    d = 1.0 / pesado
    rig.clip('Caminar', [
        (1, q(cuerpo=(5, 9 * d, 0), tapa=(0, -10 * d, 0), legL=(-32, 0, 0), legR=(28, 0, 0), armL=(30, 14, 0), armR=(-30, -14, 0))),
        (5, q(cuerpo=(3, 0, 0), legL=(0, 0, 0), legR=(-10, 0, 0)), o(0, 0, 0.07 * d)),
        (9, q(cuerpo=(5, -9 * d, 0), tapa=(0, 10 * d, 0), legL=(28, 0, 0), legR=(-32, 0, 0), armL=(-30, 14, 0), armR=(30, -14, 0))),
        (13, q(cuerpo=(3, 0, 0), legL=(-10, 0, 0), legR=(0, 0, 0)), o(0, 0, 0.07 * d)),
        (17, q(cuerpo=(5, 9 * d, 0), tapa=(0, -10 * d, 0), legL=(-32, 0, 0), legR=(28, 0, 0), armL=(30, 14, 0), armR=(-30, -14, 0)))])
    rig.clip('Atacar', [
        (1, q()), (8, q(hips=(-12, 0, 0), cuerpo=(-14, 0, 0), tapa=(-8, 0, 0), armL=(-150, 20, 0), armR=(-150, -20, 0), legL=(18, 0, 0), legR=(18, 0, 0)), o(0, 0.06, 0.02)),
        (13, q(hips=(10, 0, 0), cuerpo=(4, 0, 0), armL=(-160, 24, 0), armR=(-160, -24, 0), legL=(-30, 0, 0), legR=(-30, 0, 0)), o(0, -0.12, 0.2)),
        (17, q(hips=(16, 0, 0), cuerpo=(20, 0, 0), tapa=(12, 0, 0), armL=(-30, 30, 0), armR=(-30, -30, 0)), o(0, -0.2, -0.02)),
        (21, q(hips=(12, 0, 0), cuerpo=(16, 0, 0), armL=(-20, 26, 0), armR=(-20, -26, 0)), o(0, -0.18, 0)), (32, q())])
    rig.clip('Lanzar', [
        (1, q()), (9, q(cuerpo=(10, 0, 0), tapa=(6, 0, 0), armL=(-20, 34, 0), armR=(-20, -34, 0)), o(0, 0, -0.04)),
        (15, q(cuerpo=(-12, 0, 0), tapa=(abre, 0, 0), armL=(-20, 125, 0), armR=(-20, -125, 0)), o(0, 0, 0.1)),
        (22, q(cuerpo=(-9, 0, 0), tapa=(abre * 0.85, 0, 0), armL=(-20, 112, 0), armR=(-20, -112, 0)), o(0, 0, 0.03)), (32, q())])
    rig.clip('Golpeado', [
        (1, q()), (4, q(hips=(-14, 0, 0), cuerpo=(-12, 8, 0), tapa=(-14 + abre * 0.2, 0, 0), armL=(-40, 50, 0), armR=(-40, -50, 0)), o(0, 0.07, 0.03)), (13, q())])
    alto = rig.obj.data.bones['hips'].head_local.z
    rig.clip('Morir', [
        (1, q()), (6, q(hips=(-16, 0, 0), cuerpo=(-10, 0, 0), armL=(-60, 60, 0), armR=(-60, -60, 0)), o(0, 0.05, 0.06)),
        (15, q(hips=(-62, 0, 8), tapa=(abre * 0.5, 0, 0), armL=(-30, 90, 0), armR=(-30, -90, 0)), (0, 0.15 * k, -alto * 0.3)),
        (22, q(hips=(-90, 0, 10), tapa=(abre * 0.7, 0, 0), armL=(0, 80, 0), armR=(0, -80, 0)), (0, 0.22 * k, -alto * 0.45)),
        (30, q(hips=(-90, 0, 10), tapa=(abre * 0.7, 0, 0), armL=(0, 80, 0), armR=(0, -80, 0)), (0, 0.22 * k, -alto * 0.45))])


def patitas(b, m, h, bota='rojo', manga='blanco', guante='verde', r=0.045, dedos=False):
    c, t, ta, to, (hx, hz), px = h
    for s, x in (('L', 1), ('R', -1)):
        g = f'leg{s}'
        b.barrido([(x * px, 0, c + 0.05), (x * px, 0, 0.1)], [r, r * 0.9], m[manga], g, lados=10)
        b.aro((x * px, 0, 0.115), r * 0.95, r * 0.4, m['blanco'], g, lados=12, tubo=6)
        b.barrido([(x * px, r * 0.6, 0.05), (x * px, -r * 0.6, 0.055), (x * px, -r * 2.2, 0.045), (x * px, -r * 3.0, 0.07)], [r * 0.9, r * 1.2, r * 1.0, r * 0.35], m[bota], g, lados=10)
        g = f'arm{s}'
        e = (x * (hx + 0.13), -0.03, hz - 0.12)
        b.barrido([(x * (hx - 0.03), 0, hz), (x * (hx + 0.07), -0.01, hz - 0.05), e], [r * 0.75, r * 0.7, r * 0.7], m[manga], g, lados=10)
        b.blob((e[0] + x * 0.02, e[1], e[2] - 0.02), (r * 1.25, r * 1.15, r * 1.3), m[guante], g, subdiv=2)
        b.blob((e[0], e[1] - r * 1.1, e[2]), (r * 0.5, r * 0.55, r * 0.5), m[guante], g, subdiv=1)


def nuevo(nombre, h, k=1.0):
    scene = fg.reset()
    return fg_rig.Rig(scene, 'FG_' + nombre, juguete_bones(h)), Forja('Cuerpo'), comunes()


def regalito():
    """Regalo con tapa de boca: cinta en cruz, lazo y dientes de papel."""
    h = (0.2, 0.3, 0.56, 0.8, (0.25, 0.42), 0.11)
    rig, b, m = nuevo('Regalito', h)
    b.caja((0, 0, 0.36), (0.48, 0.44, 0.38), m['rojo'], 'cuerpo', 0.035)
    b.box((0, 0, 0.36), (0.09, 0.452, 0.382), m['oro'], 'cuerpo')
    b.box((0, 0, 0.36), (0.492, 0.09, 0.382), m['oro'], 'cuerpo')
    b.caja((0, 0, 0.605), (0.54, 0.5, 0.11), m['verde'], 'tapa', 0.028)
    b.box((0, 0, 0.606), (0.09, 0.512, 0.112), m['oro'], 'tapa')
    b.box((0, 0, 0.606), (0.552, 0.09, 0.112), m['oro'], 'tapa')
    for i in range(7):   # dientes de la tapa y de la caja
        x = -0.18 + i * 0.06
        b.barrido([(x, -0.226, 0.55), (x, -0.23, 0.492)], [0.028, 0.002], m['blanco'], 'tapa', lados=4)
        if i < 6:
            b.barrido([(x + 0.03, -0.222, 0.515), (x + 0.03, -0.226, 0.565)], [0.024, 0.002], m['blanco'], 'cuerpo', lados=4)
    for s in (1, -1):
        b.aro((s * 0.1, 0, 0.73), 0.075, 0.026, m['oro'], 'tapa', normal=(s * 0.35, 1, 0.0), lados=16, plano=0.75)
        b.barrido([(0, 0, 0.67), (s * 0.12, -0.12, 0.68), (s * 0.2, -0.2, 0.63)], [0.02, 0.034, 0.03], m['oro'], 'tapa', lados=6, plano=0.4)
    b.blob((0, 0, 0.7), (0.05, 0.05, 0.045), m['oro'], 'tapa')
    ojos(b, m, 0.4, -0.222, 0.115, 0.042, 'cuerpo')
    patitas(b, m, h, bota='verde', guante='verde')
    parte(rig, b)
    juguete_clips(rig, abre=-62)
    rig.export('regalito.glb')
    return rig


def falda_pino(b, m, z0, z1, r, g, n=9, x=0.0, nieve=True, mat='verde'):
    """Piso de ramas: falda rizada con nieve posada en los picos."""
    al = z1 - z0
    b.torno(x, 0, [(r * 0.55, z0 + al * 0.06), (r, z0), (r * 0.86, z0 + al * 0.2), (r * 0.5, z0 + al * 0.62), (r * 0.16, z1)], m[mat], g, lados=n * 4, onda=(n, 0.1, 0.24))
    if nieve:
        b.torno(x, 0, [(r * 0.8, z0 + al * 0.3), (r * 0.88, z0 + al * 0.215), (r * 0.6, z0 + al * 0.56), (r * 0.36, z0 + al * 0.8)], m['nieve'], g, lados=n * 4, onda=(n, 0.13, 0.2), tapas=False)


def bolas(b, m, z, r, n, g, tam, fase=0.0, mats=('rojo', 'oro', 'azul', 'rosa')):
    for i in range(n):
        t = fase + TAU * i / n
        c = (r * math.cos(t), r * math.sin(t), z)
        b.blob(c, (tam,) * 3, m[mats[i % len(mats)]], g, subdiv=2)
        b.barrido([(c[0], c[1], z + tam * 0.8), (c[0], c[1], z + tam * 1.35)], [tam * 0.3, tam * 0.25], m['oro'], g, lados=6)


def cara_ramas(b, m, z, y, sep, r, boca, g, luz=None):
    """Ojos grandes y boca en zigzag puestos encima de las ramas, sin careta."""
    for s in (1, -1):
        b.blob((s * sep, y, z), (r, r * 0.55, r * 1.1), m['carbon'] if luz else m['blanco'], g, subdiv=3)
        b.blob((s * sep * 0.88, y - r * 0.42, z - r * 0.08), (r * 0.6, r * 0.32, r * 0.7), luz or m['carbon'], g, subdiv=2)
        b.barrido([(s * sep * 0.3, y - r * 0.5, z + r * 0.75), (s * (sep + r), y - r * 0.35, z + r * 1.55)], [r * 0.3, r * 0.2], m['madera'], g, lados=8)
    bz, by, bx = boca
    pts = [(bx * (-1 + i / 3), by + 0.35 * abs(bx * (-1 + i / 3)), bz + bx * (0.16 if i % 2 else -0.1)) for i in range(7)]
    b.barrido(pts, [bx * 0.08] + [bx * 0.14] * 5 + [bx * 0.08], luz or m['carbon'], g, lados=7)


def arbolito():
    """Arbolito de sala con botas: tres faldas nevadas, bolas y una estrella torcida."""
    h = (0.2, 0.32, 0.72, 1.0, (0.2, 0.5), 0.1)
    rig, b, m = nuevo('Arbolito', h)
    b.torno(0, 0, [(0.09, 0.15), (0.08, 0.36)], m['madera'], 'hips', lados=10)
    falda_pino(b, m, 0.24, 0.62, 0.34, 'cuerpo', 8)
    falda_pino(b, m, 0.46, 0.8, 0.27, 'cuerpo', 7)
    falda_pino(b, m, 0.68, 1.0, 0.19, 'tapa', 6)
    bolas(b, m, 0.25, 0.32, 6, 'cuerpo', 0.036, 0.4)
    bolas(b, m, 0.47, 0.255, 5, 'cuerpo', 0.032, 1.0)
    b.estrella((0.02, 0, 1.06), 0.1, m['luz'], 'tapa', giro=0.2)
    cara_ramas(b, m, 0.545, -0.225, 0.08, 0.05, (0.4, -0.25, 0.085), 'cuerpo')
    patitas(b, m, h, bota='rojo', manga='madera', guante='rojo')
    parte(rig, b)
    juguete_clips(rig, abre=-14)
    rig.export('arbolito.glb')
    return rig


def cubo_raspao():
    """Cubo de hielo con sirope de raspao que le chorrea por la cabeza."""
    h = (0.18, 0.28, 0.6, 0.82, (0.26, 0.4), 0.11)
    rig, b, m = nuevo('CuboRaspao', h)
    b.caja((0, 0, 0.4), (0.5, 0.46, 0.46), m['hielo'], 'cuerpo', 0.06, 2)
    b.caja((0, 0, 0.4), (0.3, 0.468, 0.28), m['nieve'], 'cuerpo', 0.05, 2)
    b.torno(0, 0, [(0.255, 0.615), (0.27, 0.65), (0.21, 0.72), (0.13, 0.79), (0.03, 0.83)], m['dulce'], 'tapa', lados=20, plano=0.92)
    for i in range(9):    # goterones de sirope
        t = TAU * i / 9 + 0.2
        x, y = 0.255 * math.cos(t), 0.235 * math.sin(t)
        q = max(abs(x) / 0.252, abs(y) / 0.232)
        x, y = x / q, y / q
        la = 0.09 + 0.07 * ((i * 7) % 4) / 3
        b.barrido([(x * 0.95, y * 0.95, 0.65), (x, y, 0.61), (x * 1.01, y * 1.01, 0.62 - la), (x, y, 0.6 - la)], [0.03, 0.034, 0.03, 0.008], m['dulce'], 'tapa', lados=8)
    b.barrido([(0.09, 0.04, 0.74), (0.16, 0.08, 0.98)], [0.016, 0.016], m['blanco'], 'tapa', lados=8)
    b.barrido([(0.16, 0.08, 0.98), (0.24, 0.05, 1.02)], [0.016, 0.016], m['rojo'], 'tapa', lados=8)
    ojos(b, m, 0.44, -0.232, 0.09, 0.044, 'cuerpo')
    b.barrido([(-0.07, -0.236, 0.33), (-0.025, -0.24, 0.35), (0.02, -0.24, 0.325), (0.07, -0.236, 0.35)], [0.011] * 4, m['carbon'], 'cuerpo', lados=6)
    patitas(b, m, h, bota='azul', manga='hielo', guante='rojo')
    parte(rig, b)
    juguete_clips(rig, abre=-20, pesado=1.3)
    rig.export('cubo_raspao.glb')
    return rig


def bola_nieve():
    """Bola de nieve con nariz de zanahoria, orejeras y brazos de palo."""
    h = (0.16, 0.28, 0.5, 0.66, (0.24, 0.42), 0.1)
    rig, b, m = nuevo('BolaNieve', h)
    b.blob((0, 0, 0.38), (0.28, 0.27, 0.265), m['nieve'], 'cuerpo', subdiv=3)
    for a, z, r in ((0.6, 0.5, 0.07), (2.4, 0.3, 0.08), (4.0, 0.52, 0.06), (5.3, 0.24, 0.07)):
        b.blob((0.22 * math.cos(a), 0.22 * math.sin(a), z), (r, r, r * 0.8), m['nieve'], 'cuerpo')
    b.barrido([(0, -0.25, 0.39), (0.01, -0.36, 0.385), (0.02, -0.45, 0.36)], [0.04, 0.026, 0.004], m['zanahoria'], 'cuerpo', lados=10)
    ojos(b, m, 0.46, -0.245, 0.09, 0.036, 'cuerpo')
    for i in range(5):
        x = -0.08 + i * 0.04
        b.blob((x, -0.25 + abs(x) * 0.12, 0.29 - 0.02 * (1 - (x / 0.08) ** 2)), (0.014,) * 3, m['carbon'], 'cuerpo', subdiv=1)
    b.barrido([(math.cos(t) * 0.285, 0, 0.38 + math.sin(t) * 0.285) for t in [math.pi * i / 10 for i in range(11)]], [0.018] * 11, m['carbon'], 'cuerpo', lados=8)
    for s in (1, -1):
        b.blob((s * 0.285, 0, 0.42), (0.05, 0.075, 0.075), m['rojo'], 'cuerpo')
    c, t, ta, to, (hx, hz), px = h
    for s, x in (('L', 1), ('R', -1)):
        g = f'arm{s}'
        e = (x * 0.44, -0.05, 0.36)
        b.barrido([(x * 0.22, 0, hz), (x * 0.34, -0.01, hz - 0.01), e], [0.02, 0.017, 0.014], m['madera'], g, lados=7)
        for dx, dz in ((0.06, 0.05), (0.075, -0.01), (0.03, -0.06)):
            b.barrido([e, (e[0] + x * dx, e[1] - 0.02, e[2] + dz)], [0.013, 0.006], m['madera'], g, lados=6)
        b.blob((x * px, -0.03, 0.075), (0.09, 0.12, 0.075), m['nieve'], f'leg{s}')
    b.blob((0, 0, 0.18), (0.16, 0.15, 0.08), m['nieve'], 'hips')
    parte(rig, b, 60)
    juguete_clips(rig, abre=0)
    rig.export('bola_nieve.glb')
    return rig


def pino_prendido():
    """El Gran Pino Prendido: árbol de plaza que se arrancó, con luces, raíces y cara de tronco."""
    h = (0.62, 0.95, 2.3, 3.3, (0.75, 1.75), 0.32)
    rig, b, m = nuevo('PinoPrendido', h)
    m['verde2'] = M('verde_hondo', (0.02, 0.15, 0.08))
    b.torno(0, 0, [(0.44, 0.5), (0.36, 0.8), (0.33, 1.3), (0.28, 1.7)], m['madera'], 'cuerpo', lados=16)
    b.torno(0, 0, [(0.3, 0.42), (0.46, 0.55), (0.4, 0.75)], m['madera'], 'hips', lados=16)
    for i, (z0, z1, r, g) in enumerate(((1.22, 2.05, 1.16, 'cuerpo'), (1.68, 2.45, 0.96, 'cuerpo'), (2.12, 2.85, 0.74, 'tapa'), (2.52, 3.3, 0.52, 'tapa'))):
        falda_pino(b, m, z0, z1, r, g, 12 - i, mat='verde' if i % 2 else 'verde2')
        bolas(b, m, z0 - 0.02, r * 0.95, 9 - i, g, 0.095 - i * 0.01, 0.35 * i)
        n = 18 - i * 3   # guirnalda de luces
        al = z1 - z0
        for k in range(n):
            t = TAU * k / n
            rr = r * (0.8 - 0.05 * math.cos(3 * t))
            b.blob((rr * math.cos(t), rr * math.sin(t), z0 + al * 0.31 + 0.05 * math.sin(3 * t)), (0.034, 0.034, 0.048), m['luz'], g, subdiv=1)
        b.aro((0, 0, z0 + al * 0.27), r * 0.82, 0.016, m['oro'], g, lados=36, tubo=5)
    b.estrella((0, 0, 3.52), 0.36, m['luz'], 'tapa')
    b.estrella((0, 0.0, 3.52), 0.24, m['oro'], 'tapa', giro=math.pi / 5, fondo=0.5)
    cara_ramas(b, m, 1.93, -0.8, 0.27, 0.15, (1.5, -0.97, 0.34), 'cuerpo', luz=m['luz'])
    for s, x in (('L', 1), ('R', -1)):
        g = f'arm{s}'
        codo, mano = (x * 1.35, -0.12, 1.5), (x * 1.6, -0.42, 1.02)
        b.barrido([(x * 0.25, 0, 1.45), (x * 0.8, -0.02, 1.68), codo, mano], [0.15, 0.13, 0.11, 0.09], m['madera'], g, lados=10)
        for dx, dy, dz in ((0.2, -0.1, -0.16), (0.02, -0.24, -0.2), (-0.16, -0.12, -0.16), (0.14, -0.22, 0.02)):
            b.barrido([mano, (mano[0] + x * dx * 0.6, mano[1] + dy * 0.6, mano[2] + dz * 0.7), (mano[0] + x * dx, mano[1] + dy, mano[2] + dz * 1.5)], [0.06, 0.045, 0.012], m['madera'], g, lados=7)
        b.barrido([(x * 0.95, -0.02, 1.66), codo], [0.26, 0.17], m['verde2'], g, lados=20, onda=(5, 0.16, 0.0))
        b.blob((x * 1.36, -0.13, 1.33), (0.1,) * 3, m['rojo' if x > 0 else 'azul'], g)
        g = f'leg{s}'
        b.barrido([(x * 0.2, 0, 0.66), (x * 0.34, -0.02, 0.36), (x * 0.38, -0.05, 0.08)], [0.2, 0.16, 0.15], m['madera'], g, lados=10)
        for a in (-2.2, -1.57, -0.9, 0.9, 2.2):
            b.barrido([(x * 0.38, -0.05, 0.12), (x * 0.38 + 0.2 * math.cos(a), -0.05 + 0.24 * math.sin(a), 0.07), (x * 0.38 + 0.34 * math.cos(a), -0.05 + 0.42 * math.sin(a), 0.02)], [0.09, 0.06, 0.012], m['madera'], g, lados=7)
        b.torno(x * 0.38, -0.05, [(0.2, 0.0), (0.23, 0.05), (0.15, 0.1)], m['nieve'], g, lados=12)
    parte(rig, b)
    juguete_clips(rig, k=2.6, abre=-16, pesado=2.6)
    rig.export('pino_prendido.glb')
    return rig


def espejito_escarcha():
    """Espejo de tocador escarchado: óvalo con marco de oro, dos ojos de luz y vuelo de encaje."""
    h = (0.24, 0.36, 0.74, 1.0, (0.25, 0.56), 0.09)
    rig, b, m = nuevo('EspejitoEscarcha', h)
    m['cristal'] = M('cristal', (0.5, 0.78, 0.92), 0.08, 0.25, 0.2)
    m['ojo_luz'] = M('ojo_luz', (0.5, 0.95, 1.0), 0.3, 2.5)
    for y, r, mat in ((0.02, 1.0, 'azul'), (-0.03, 0.9, 'cristal')):
        ring = [(0.235 * r * math.cos(TAU * i / 28), y, 0.62 + 0.3 * r * math.sin(TAU * i / 28)) for i in range(28)]
        b.poly(ring, [(q[0], q[1] - 0.025, q[2]) for q in ring], m[mat], 'cuerpo')
    b.aro((0, 0, 0.62), 0.24, 0.035, m['oro'], 'cuerpo', normal=(0, 1, 0), lados=28, tubo=8, plano=1.27)
    for i in range(12):
        t = TAU * i / 12
        b.blob((0.27 * math.cos(t), -0.01, 0.62 + 0.335 * math.sin(t)), (0.028, 0.028, 0.028), m['blanco'], 'cuerpo', subdiv=1)
    for i, (x, l) in enumerate(((-0.1, 0.12), (0, 0.18), (0.1, 0.12))):
        b.barrido([(x, 0, 0.93), (x * 1.6, 0, 0.98 + l)], [0.03, 0.003], m['hielo'], 'tapa', lados=6)
    b.estrella((0, -0.04, 0.99), 0.07, m['oro'], 'tapa')
    ojos(b, m, 0.67, -0.062, 0.085, 0.036, 'cuerpo', luz=m['ojo_luz'])
    b.barrido([(-0.06, -0.066, 0.54), (0, -0.07, 0.515), (0.06, -0.066, 0.54)], [0.009, 0.014, 0.009], m['ojo_luz'], 'cuerpo', lados=6)
    b.barrido([(-0.13, -0.058, 0.78), (0.06, -0.058, 0.56), (0.02, -0.058, 0.5)], [0.004, 0.006, 0.003], m['blanco'], 'cuerpo', lados=4)
    b.torno(0, 0, [(0.25, 0.17), (0.29, 0.16), (0.2, 0.26), (0.1, 0.36)], m['blanco'], 'hips', lados=36, onda=(9, 0.07, 0.1))
    b.torno(0, 0, [(0.22, 0.24), (0.225, 0.235), (0.17, 0.29), (0.09, 0.37)], m['azul'], 'hips', lados=36, onda=(9, 0.07, 0.1))
    patitas(b, m, h, bota='azul', guante='blanco', r=0.036)
    parte(rig, b)
    juguete_clips(rig, abre=-6)
    rig.export('espejito_escarcha.glb')
    return rig


def vela_nochebuena():
    """Vela de Nochebuena: cera chorreada, mecha encendida y plato de latón por falda."""
    h = (0.2, 0.32, 0.86, 1.15, (0.17, 0.56), 0.085)
    rig, b, m = nuevo('VelaNochebuena', h)
    m['cera'] = M('cera', (0.86, 0.74, 0.56), 0.5)
    m['llama'] = M('llama', (1.0, 0.45, 0.08), 0.5, 3.2)
    m['llama2'] = M('llama_centro', (1.0, 0.86, 0.45), 0.5, 4.0)
    b.torno(0, 0, [(0.17, 0.2), (0.165, 0.5), (0.155, 0.84), (0.13, 0.87), (0.06, 0.84)], m['cera'], 'cuerpo', lados=20)
    for i in range(10):
        t = TAU * i / 10
        la = 0.1 + 0.2 * ((i * 3) % 5) / 4
        x, y = 0.158 * math.cos(t), 0.158 * math.sin(t)
        b.barrido([(x * 0.85, y * 0.85, 0.87), (x, y, 0.84), (x * 1.05, y * 1.05, 0.84 - la), (x * 1.02, y * 1.02, 0.81 - la)], [0.026, 0.032, 0.03, 0.01], m['cera'], 'cuerpo', lados=8)
    b.torno(0, 0, [(0.1, 0.18), (0.26, 0.2), (0.32, 0.27), (0.29, 0.275), (0.16, 0.24)], m['oro'], 'hips', lados=24, onda=(8, 0.04, 0.0))
    b.torno(0, 0, [(0.185, 0.36), (0.2, 0.4), (0.185, 0.44)], m['rojo'], 'cuerpo', lados=20)
    for s in (1, -1):
        b.blob((s * 0.07, -0.19, 0.4), (0.07, 0.03, 0.045), m['verde'], 'cuerpo')
    b.blob((0, -0.21, 0.4), (0.034,) * 3, m['rojo'], 'cuerpo')
    b.barrido([(0, 0, 0.84), (0.01, 0, 0.93)], [0.014, 0.01], m['carbon'], 'tapa', lados=6)
    b.barrido([(0, 0, 0.9), (0, 0, 0.98), (0.015, 0, 1.08), (-0.01, 0, 1.2), (0.02, 0, 1.3)], [0.03, 0.085, 0.08, 0.04, 0.004], m['llama'], 'tapa', lados=12)
    b.barrido([(0, -0.03, 0.92), (0, -0.05, 0.99), (0.01, -0.045, 1.07), (0, -0.03, 1.14)], [0.02, 0.055, 0.045, 0.004], m['llama2'], 'tapa', lados=10)
    ojos(b, m, 0.66, -0.155, 0.065, 0.036, 'cuerpo')
    b.barrido([(-0.04, -0.168, 0.56), (0, -0.176, 0.575), (0.04, -0.168, 0.56)], [0.01, 0.018, 0.01], m['carbon'], 'cuerpo', lados=6)
    patitas(b, m, h, bota='carbon', manga='cera', guante='rojo', r=0.036)
    parte(rig, b)
    juguete_clips(rig, abre=-10)
    rig.export('vela_nochebuena.glb')
    return rig


def muneco_montuno():
    """Muñeco de nieve con sombrero pintao, pañuelo y escoba de palma."""
    h = (0.3, 0.6, 1.18, 1.7, (0.42, 0.95), 0.2)
    rig, b, m = nuevo('MunecoMontuno', h)
    b.blob((0, 0, 0.52), (0.48, 0.46, 0.44), m['nieve'], 'hips', subdiv=3)
    b.blob((0, 0, 0.98), (0.37, 0.35, 0.33), m['nieve'], 'cuerpo', subdiv=3)
    b.blob((0, 0, 1.38), (0.26, 0.25, 0.245), m['nieve'], 'tapa', subdiv=3)
    b.aro((0, 0, 1.18), 0.23, 0.055, m['rojo'], 'cuerpo', lados=22, tubo=8)
    b.barrido([(0.08, -0.2, 1.17), (0.14, -0.34, 1.04), (0.12, -0.38, 0.88)], [0.05, 0.075, 0.04], m['rojo'], 'cuerpo', lados=8, plano=0.4)
    pintao(b, m, 1.56, 0.21, 'tapa', ala=1.95)
    b.barrido([(0, -0.23, 1.38), (0.01, -0.38, 1.37), (0.03, -0.52, 1.33)], [0.045, 0.03, 0.004], m['zanahoria'], 'tapa', lados=10)
    ojos(b, m, 1.45, -0.225, 0.085, 0.034, 'tapa')
    for i in range(6):
        x = -0.1 + i * 0.04
        b.blob((x, -0.235 + abs(x) * 0.15, 1.27 + 0.03 * (x / 0.1) ** 2), (0.016,) * 3, m['carbon'], 'tapa', subdiv=1)
    for z in (1.06, 0.92, 0.56):
        b.blob((0, -0.345 if z > 0.7 else -0.46, z), (0.032,) * 3, m['carbon'], 'cuerpo' if z > 0.7 else 'hips', subdiv=1)
    for s, x in (('L', 1), ('R', -1)):
        g = f'arm{s}'
        e = (x * 0.78, -0.18, 0.74)
        b.barrido([(x * 0.3, 0, 1.02), (x * 0.56, -0.04, 0.96), e], [0.035, 0.03, 0.025], m['madera'], g, lados=8)
        for dx, dz in ((0.09, 0.05), (0.1, -0.03), (0.03, -0.1)):
            b.barrido([e, (e[0] + x * dx, e[1] - 0.04, e[2] + dz)], [0.02, 0.008], m['madera'], g, lados=6)
        b.blob((x * 0.2, -0.05, 0.12), (0.17, 0.22, 0.12), m['nieve'], f'leg{s}')
    e = (-0.79, -0.19, 0.72)     # escoba de palma en la derecha
    b.barrido([(e[0], e[1] + 0.05, 0.2), (e[0], e[1] - 0.04, 1.42)], [0.022, 0.024], m['madera'], 'armR', lados=8)
    b.barrido([(e[0], e[1] - 0.04, 1.36), (e[0], e[1] - 0.05, 1.5), (e[0], e[1] - 0.06, 1.78)], [0.05, 0.09, 0.17], m['paja'], 'armR', lados=16, onda=(8, 0.12, 0.0))
    b.aro((e[0], e[1] - 0.042, 1.43), 0.06, 0.016, m['rojo'], 'armR', lados=12, tubo=6)
    parte(rig, b, 60)
    juguete_clips(rig, k=1.6, abre=-10, pesado=1.7)
    rig.export('muneco_montuno.glb')
    return rig


# ------------------------------------------------------------------ humanoides de la fiesta
def cuerpo_humano(b, m, k, panza=0.0, camisa='blanco', pantalon='carbon', piel='piel', zapato='madera', ancho=1.0, manga_larga=True, falda=None):
    def v(x, y, z):
        return (x * k, y * k, z * k)
    w = k * ancho
    P = panza
    b.barrido([v(0, 0, 0.8), v(0, 0, 0.9)], [0.165 * w, 0.17 * w], m[pantalon], 'hips', lados=16, plano=0.78)
    b.barrido([v(0, 0, 0.86), v(0, -P * 0.25, 0.94), v(0, -P * 0.55, 1.02), v(0, -P * 0.4, 1.12)], [(0.18 + P * 0.5) * w, (0.182 + P * 0.75) * w, (0.182 + P * 0.8) * w, (0.182 + P * 0.5) * w], m[camisa], 'spine', lados=20, plano=0.82)
    b.barrido([v(0, -P * 0.45, 1.08), v(0, -P * 0.2, 1.18), v(0, 0, 1.27), v(0, 0.01, 1.34), v(0, 0.01, 1.38)], [(0.18 + P * 0.55) * w, (0.195 + P * 0.35) * w, 0.2 * w, 0.14 * w, 0.075 * w], m[camisa], 'chest', lados=20, plano=0.74)
    if falda:
        b.barrido([v(0, 0, 0.72), v(0, -P * 0.2, 0.8), v(0, -P * 0.3, 0.9)], [(0.23 + P * 0.5) * w, (0.215 + P * 0.6) * w, (0.186 + P * 0.65) * w], m[falda], 'hips', lados=20, plano=0.82)
    b.barrido([v(0, 0.01, 1.32), v(0, 0, 1.4)], [0.06 * w, 0.055 * w], m[piel], 'head', lados=12)
    b.blob(v(0, -0.005, 1.5), (0.118 * k, 0.128 * k, 0.142 * k), m[piel], 'head', subdiv=3)
    b.blob(v(0, -0.03, 1.43), (0.09 * k, 0.095 * k, 0.08 * k), m[piel], 'head', subdiv=2)
    b.barrido([v(0, -0.115, 1.52), v(0, -0.155, 1.475), v(0, -0.125, 1.46)], [0.018 * k, 0.032 * k, 0.02 * k], m[piel], 'head', lados=9)
    for s, x in (('L', 1), ('R', -1)):
        b.blob(v(x * 0.118, 0.01, 1.49), (0.022 * k, 0.03 * k, 0.04 * k), m[piel], 'head', subdiv=2)
        b.blob(v(x * 0.045, -0.115, 1.525), (0.017 * k, 0.012 * k, 0.019 * k), m['carbon'], 'head', subdiv=2)
        b.blob(v(x * 0.2, 0, 1.265), (0.07 * w, 0.068 * w, 0.07 * w), m[camisa], f'upperArm{s}', subdiv=2)
        b.barrido([v(0.2 * x, 0, 1.27), v(0.225 * x, 0, 1.15), v(0.25 * x, 0, 1.03)], [0.062 * w, 0.058 * w, 0.05 * w], m[camisa], f'upperArm{s}', lados=12)
        tela = camisa if manga_larga else piel
        b.blob(v(x * 0.25, 0, 1.03), (0.05 * w,) * 3, m[tela], f'foreArm{s}', subdiv=2)
        b.barrido([v(0.25 * x, 0, 1.03), v(0.262 * x, -0.018, 0.93), v(0.27 * x, -0.03, 0.835)], [0.048 * w, 0.043 * w, 0.038 * w], m[tela], f'foreArm{s}', lados=12)
        b.blob(v(0.272 * x, -0.045, 0.785), (0.034 * w, 0.046 * w, 0.055 * k), m[piel], f'hand{s}', subdiv=2)
        b.barrido([v(0.262 * x, -0.07, 0.81), v(0.255 * x, -0.1, 0.775)], [0.016 * w, 0.012 * w], m[piel], f'hand{s}', lados=7)
        b.barrido([v(0.09 * x, 0, 0.86), v(0.095 * x, 0, 0.66), v(0.1 * x, 0, 0.45)], [0.095 * w, 0.082 * w, 0.064 * w], m[pantalon], f'thigh{s}', lados=12)
        b.blob(v(0.1 * x, 0, 0.46), (0.064 * w,) * 3, m[pantalon], f'shin{s}', subdiv=2)
        b.barrido([v(0.1 * x, 0, 0.46), v(0.1 * x, 0.012, 0.32), v(0.1 * x, 0, 0.09)], [0.063 * w, 0.06 * w, 0.046 * w], m[pantalon], f'shin{s}', lados=12)
        b.barrido([v(0.1 * x, 0.055, 0.045), v(0.1 * x, 0, 0.05), v(0.102 * x, -0.09, 0.042), v(0.104 * x, -0.165, 0.032)], [0.04 * w, 0.056 * w, 0.052 * w, 0.03 * w], m[zapato], f'foot{s}', lados=12)
    return v


def cejas(b, m, v, mat, k, z=1.56):
    for x in (1, -1):
        b.barrido([v(x * 0.018, -0.13, z - 0.012), v(x * 0.05, -0.127, z + 0.006), v(x * 0.082, -0.105, z - 0.002)], [0.009 * k, 0.012 * k, 0.006 * k], m[mat], 'head', lados=7)


def humano(nombre, k):
    scene = fg.reset()
    return fg_rig.Rig(scene, 'FG_' + nombre, fg_rig.biped_bones(k)), Forja('Cuerpo'), comunes()


def lanzar_humano(rig, k=1.0):
    rig.clip('Lanzar', [
        (1, p()), (9, p(chest=(10, 0, 0), head=(8, 0, 0), upperArmR=(-50, -30, 0), foreArmR=(-95, 0, 0), upperArmL=(-50, 30, 0), foreArmL=(-95, 0, 0)), (0, 0, -0.04 * k)),
        (16, p(spine=(-8, 0, 0), chest=(-14, 0, 0), head=(-12, 0, 0), upperArmR=(-150, -35, 0), foreArmR=(-20, 0, 0), upperArmL=(-150, 35, 0), foreArmL=(-20, 0, 0)), (0, 0, 0.03 * k)),
        (23, p(chest=(-10, 0, 0), head=(-8, 0, 0), upperArmR=(-142, -38, 0), foreArmR=(-25, 0, 0), upperArmL=(-142, 38, 0), foreArmL=(-25, 0, 0))), (34, p())])


def parrandero_tambor():
    """Parrandero con tambor al frente, sombrero pintao y pañuelo rojo."""
    k = 1.0
    rig, b, m = humano('ParranderoTambor', k)
    v = cuerpo_humano(b, m, k, panza=0.03, camisa='blanco', pantalon='azul', falda='blanco')
    cejas(b, m, v, 'carbon', k)
    b.barrido([v(-0.05, -0.125, 1.447), v(0, -0.14, 1.455), v(0.05, -0.125, 1.447)], [0.01 * k, 0.019 * k, 0.01 * k], m['carbon'], 'head', lados=8)
    pintao(b, m, 1.585 * k, 0.125 * k, 'head', ala=2.05)
    b.aro(v(0, -0.005, 1.35), 0.085 * k, 0.026 * k, m['rojo'], 'chest', lados=16)
    b.barrido([v(0.02, -0.09, 1.34), v(0.0, -0.135, 1.24), v(0.01, -0.15, 1.16)], [0.03 * k, 0.05 * k, 0.012 * k], m['rojo'], 'chest', lados=8, plano=0.35)
    # tambor de cuñas colgado, con parche claro y soga
    b.torno(0, -0.36 * k, [(0.15 * k, 0.72 * k), (0.185 * k, 0.86 * k), (0.2 * k, 1.04 * k)], m['rojo'], 'spine', lados=20)
    b.torno(0, -0.36 * k, [(0.206 * k, 1.03 * k), (0.21 * k, 1.05 * k), (0.2 * k, 1.075 * k), (0.02 * k, 1.075 * k)], m['blanco'], 'spine', lados=20)
    for i in range(10):
        t0, t1 = TAU * i / 10, TAU * (i + 0.5) / 10
        for a, c in ((t0, t1), (t0 + TAU / 10, t1)):
            b.barrido([(0.2 * k * math.cos(a), -0.36 * k + 0.2 * k * math.sin(a), 1.02 * k), (0.168 * k * math.cos(c), -0.36 * k + 0.168 * k * math.sin(c), 0.76 * k)], [0.007 * k] * 2, m['oro'], 'spine', lados=5)
    b.barrido([v(-0.16, -0.24, 1.03), v(-0.13, -0.16, 1.2), v(0.03, 0.02, 1.36), v(0.15, 0.15, 1.18), v(0.19, -0.2, 1.03)], [0.014 * k] * 5, m['madera'], 'chest', lados=6)
    for x in (1, -1):
        s = 'L' if x > 0 else 'R'
        b.barrido([v(0.27 * x, -0.03, 0.78), v(0.25 * x, -0.28, 0.8)], [0.011 * k, 0.009 * k], m['paja'], f'hand{s}', lados=7)
        b.blob(v(0.25 * x, -0.29, 0.8), (0.026 * k,) * 3, m['rojo'], f'hand{s}', subdiv=1)
    parte(rig, b)
    def toca(f):
        return dict(upperArmL=(-22, 20, 0), foreArmL=(-62, 0, 0), upperArmR=(-22, -20, 0), foreArmR=(-62, 0, 0))
    fg_rig.biped_clips(rig, k, extra=toca)
    q = lambda **kw: p(**{**toca(0), **kw})
    rig.clip('Atacar', [
        (1, q()), (7, q(chest=(-10, 0, 0), head=(-8, 0, 0), upperArmL=(-120, 26, 0), foreArmL=(-40, 0, 0), upperArmR=(-120, -26, 0), foreArmR=(-40, 0, 0)), (0, 0.03, 0.02)),
        (12, q(spine=(10, 0, 0), chest=(16, 0, 0), head=(6, 0, 0), upperArmL=(-46, 14, 0), foreArmL=(-30, 0, 0), upperArmR=(-46, -14, 0), foreArmR=(-30, 0, 0), thighL=(-20, 0, 0), thighR=(12, 0, 0)), (0, -0.08, -0.03)),
        (16, q(spine=(8, 0, 0), chest=(12, 0, 0), upperArmL=(-40, 14, 0), upperArmR=(-40, -14, 0)), (0, -0.07, -0.02)), (27, q())])
    lanzar_humano(rig, k)
    rig.export('parrandero_tambor.glb')
    return rig


def parrandero_acordeon():
    """Acordeonista: chaleco verde, sombrero pintao y acordeón de fuelle rojo."""
    k = 0.98
    rig, b, m = humano('ParranderoAcordeon', k)
    v = cuerpo_humano(b, m, k, camisa='blanco', pantalon='carbon', ancho=0.95, falda='verde')
    b.barrido([v(0, 0, 0.88), v(0, 0, 1.05), v(0, 0, 1.25)], [0.2 * k, 0.197 * k, 0.203 * k], m['verde'], 'chest', lados=20, plano=0.8)
    cejas(b, m, v, 'carbon', k)
    pintao(b, m, 1.585 * k, 0.122 * k, 'head', cinta='rojo', ala=1.95)
    b.barrido([v(-0.05, -0.118, 1.44), v(0, -0.135, 1.425), v(0.05, -0.118, 1.44)], [0.006 * k, 0.01 * k, 0.006 * k], m['carbon'], 'head', lados=6)
    n = 9     # fuelle
    for i in range(n):
        x = (-0.125 + 0.25 * i / (n - 1)) * k
        b.caja((x, -0.27 * k, 1.05 * k), (0.016 * k, 0.17 * k, 0.27 * k), m['rojo' if i % 2 else 'oro'], 'chest', 0.006, 1)
    for x in (1, -1):
        b.caja((x * 0.175 * k, -0.27 * k, 1.05 * k), (0.08 * k, 0.19 * k, 0.31 * k), m['madera'], 'chest', 0.015, 2)
        for j in range(5):
            b.blob((x * 0.19 * k, -0.37 * k, (0.94 + j * 0.055) * k), (0.012 * k,) * 3, m['blanco'], 'chest', subdiv=1)
        b.barrido([v(x * 0.17, -0.2, 1.18), v(x * 0.17, -0.06, 1.32), v(x * 0.15, 0.1, 1.22), v(x * 0.15, 0.13, 1.05)], [0.012 * k] * 4, m['madera'], 'chest', lados=6)
    parte(rig, b)
    def abraza(f):
        return dict(upperArmL=(-32, 14, 0), foreArmL=(-78, 0, 10), upperArmR=(-32, -14, 0), foreArmR=(-78, 0, -10))
    fg_rig.biped_clips(rig, k, extra=abraza)
    q = lambda **kw: p(**{**abraza(0), **kw})
    rig.clip('Atacar', [
        (1, q()), (8, q(chest=(8, 0, 14), head=(6, 0, -8), upperArmL=(-32, 34, 0), upperArmR=(-32, -34, 0)), (0, 0.03, -0.02)),
        (13, q(spine=(-6, 0, 0), chest=(-14, 0, -16), head=(-10, 0, 6), thighL=(-24, 0, 0), thighR=(10, 0, 0)), (0, -0.08, 0.02)),
        (18, q(chest=(-10, 0, -12), thighL=(-18, 0, 0)), (0, -0.06, 0)), (28, q())])
    rig.clip('Lanzar', [
        (1, q()), (8, q(chest=(8, 0, 18), head=(4, 0, -10), upperArmL=(-32, 40, 0), upperArmR=(-32, -40, 0))),
        (15, q(spine=(-8, 0, 0), chest=(-16, 0, -18), head=(-16, 0, 8)), (0, 0, 0.05)), (22, q(chest=(-12, 0, 10), head=(-12, 0, -6))), (33, q())])
    rig.export('parrandero_acordeon.glb')
    return rig


def papa_nico():
    """Papá Nico: barba de nieve, guayabera roja de alforzas, sombrero pintao, bastón de farol y saco."""
    k = 1.12
    rig, b, m = humano('PapaNico', k)
    v = cuerpo_humano(b, m, k, panza=0.1, camisa='rojo', pantalon='carbon', ancho=1.1, falda='rojo')
    # guayabera: alforzas blancas, bolsillos, botones y ruedo
    P, w = 0.1, 1.1
    corte = [(0.72, 0.0, (0.23 + P * 0.5) * w, 0.82), (0.8, -P * 0.2, (0.215 + P * 0.6) * w, 0.82), (0.94, -P * 0.25, (0.182 + P * 0.75) * w, 0.82), (1.02, -P * 0.55, (0.182 + P * 0.8) * w, 0.82),
             (1.12, -P * 0.4, (0.182 + P * 0.5) * w, 0.82), (1.18, -P * 0.2, (0.195 + P * 0.35) * w, 0.74), (1.27, 0.0, 0.2 * w, 0.74), (1.34, 0.01, 0.14 * w, 0.74)]

    def piel(x, z, fuera=0.004):
        """Punto de la guayabera a esa altura, por delante."""
        z0 = next((i for i in range(len(corte) - 1) if corte[i + 1][0] >= z), len(corte) - 2)
        a, c = corte[z0], corte[z0 + 1]
        t = (z - a[0]) / (c[0] - a[0])
        cy, r, pl = (a[i] + (c[i] - a[i]) * t for i in (1, 2, 3))
        return v(x, cy - pl * math.sqrt(max(0, r * r - x * x)) - fuera, z)
    for x in (-0.13, -0.1, 0.1, 0.13):
        for z0, z1, hueso in ((0.735, 0.9, 'hips'), (0.9, 1.1, 'spine'), (1.1, 1.26, 'chest')):
            b.barrido([piel(x * (1 if z < 1.12 else 0.86), z) for z in np.linspace(z0, z1, 5)], [0.0075 * k] * 5, m['blanco'], hueso, lados=6)
    for z, hueso in ((1.24, 'chest'), (1.15, 'chest'), (1.05, 'spine'), (0.95, 'spine'), (0.85, 'hips')):
        b.blob(piel(0, z), (0.016 * k, 0.01 * k, 0.016 * k), m['oro'], hueso, subdiv=2)
    for x in (1, -1):
        for z, hueso in ((0.82, 'hips'),):
            q = Vector(piel(x * 0.15, z))
            b.caja(q, (0.1 * k, 0.03 * k, 0.1 * k), m['rojo'], hueso, 0.012, 2)
            b.caja((q.x, q.y - 0.008 * k, q.z + 0.045 * k), (0.108 * k, 0.03 * k, 0.024 * k), m['blanco'], hueso, 0.006, 1)
        s = 'L' if x > 0 else 'R'
        b.aro(v(x * 0.268, -0.028, 0.85), 0.047 * k, 0.02 * k, m['blanco'], f'foreArm{s}', normal=(0.1 * x, -0.15, -1), lados=14)
        b.barrido([v(x * 0.02, -0.14, 1.335), v(x * 0.075, -0.13, 1.3), v(x * 0.11, -0.02, 1.36)], [0.02 * k, 0.03 * k, 0.02 * k], m['blanco'], 'chest', lados=8, plano=0.5)
    b.aro(v(0, 0, 0.725), 0.281 * w * k, 0.022 * k, m['blanco'], 'hips', lados=28, tubo=8, plano=0.82)
    # barba de nieve en mechones, bigote y cejas
    for i, (x, z, la, r) in enumerate(((0, 1.38, 0.25, 0.07), (0.05, 1.39, 0.2, 0.055), (-0.05, 1.39, 0.2, 0.055), (0.088, 1.43, 0.14, 0.045), (-0.088, 1.43, 0.14, 0.045))):
        y = -0.115 + abs(x) * 0.5
        b.barrido([v(x * 0.9, y + 0.03, z + 0.05), v(x * 1.1, y - 0.035, z), v(x * 1.05, y - 0.055, z - la * 0.55), v(x * 0.7, y - 0.05, z - la)], [r * 0.7 * k, r * k, r * 0.72 * k, 0.006 * k], m['blanco'], 'head', lados=12)
    for x in (1, -1):
        b.barrido([v(0, -0.15, 1.45), v(x * 0.045, -0.155, 1.445), v(x * 0.095, -0.12, 1.42), v(x * 0.115, -0.1, 1.44)], [0.018 * k, 0.026 * k, 0.018 * k, 0.004 * k], m['blanco'], 'head', lados=10)
        b.barrido([v(x * 0.115, 0.02, 1.58), v(x * 0.125, 0.0, 1.48), v(x * 0.11, -0.03, 1.4)], [0.03 * k, 0.035 * k, 0.035 * k], m['blanco'], 'head', lados=10)
    cejas(b, m, v, 'blanco', k * 1.5, z=1.565)
    b.barrido([v(0, 0.06, 1.6), v(0, 0.11, 1.5), v(0, 0.1, 1.38)], [0.06 * k, 0.075 * k, 0.03 * k], m['blanco'], 'head', lados=12)
    pintao(b, m, 1.6 * k, 0.135 * k, 'head', cinta='rojo', ala=2.15)
    for i in range(3):   # ramito de la cinta
        b.blob(v(0.105 + 0.015 * i, -0.105 + 0.018 * i, 1.635 + 0.02 * (i % 2)), (0.016 * k,) * 3, m['rojo'] if i % 2 else m['luz'], 'head', subdiv=1)
    b.barrido([v(0.1, -0.11, 1.62), v(0.16, -0.1, 1.71)], [0.022 * k, 0.003 * k], m['verde'], 'head', lados=6, plano=0.3)
    # saco de parrandas a la espalda
    b.blob(v(0.1, 0.34, 1.12), (0.25 * k, 0.21 * k, 0.29 * k), m['verde'], 'chest', subdiv=3)
    b.barrido([v(0.12, 0.26, 1.34), v(0.13, 0.18, 1.42), v(0.14, 0.12, 1.5)], [0.1 * k, 0.045 * k, 0.08 * k], m['verde'], 'chest', lados=12)
    b.aro(v(0.13, 0.18, 1.42), 0.05 * k, 0.016 * k, m['oro'], 'chest', normal=(0.05, -0.6, 0.8), lados=12, tubo=6)
    b.caja(v(0.02, 0.3, 1.46), (0.13 * k, 0.13 * k, 0.13 * k), m['rojo'], 'chest', 0.012, 1)
    b.box(v(0.02, 0.3, 1.46), (0.03 * k, 0.134 * k, 0.134 * k), m['oro'], 'chest')
    b.barrido([v(0.2, 0.22, 1.36), v(0.21, 0.05, 1.33), v(0.17, -0.12, 1.24)], [0.02 * k] * 3, m['oro'], 'chest', lados=7)
    # bastón con farol de estrella en la derecha
    x0, y0 = -0.272, -0.07
    b.barrido([v(x0, y0, 0.03), v(x0, y0, 0.8), v(x0, y0, 1.62)], [0.02 * k, 0.022 * k, 0.018 * k], m['madera'], 'handR', lados=9)
    for i in range(7):
        b.aro(v(x0, y0, 0.2 + i * 0.2), 0.022 * k, 0.009 * k, m['rojo' if i % 2 else 'oro'], 'handR', lados=10, tubo=5)
    b.estrella(v(x0, y0, 1.8), 0.19 * k, m['luz'], 'handR', fondo=0.4)
    b.aro(v(x0, y0, 1.8), 0.2 * k, 0.012 * k, m['oro'], 'handR', normal=(0, 1, 0), lados=20, tubo=6)
    cascabel(b, m, v(x0, y0, 1.56), 0.034 * k, 'handR')
    parte(rig, b)
    fg_rig.biped_clips(rig, k, extra=lambda f: dict(upperArmR=(-14, -20, 0), foreArmR=(-16, 0, 0)) if f in (1, 16, 31, 46, 61) else {})
    rig.clip('Atacar', [
        (1, p()), (9, p(chest=(-6, 0, 30), head=(0, 0, -14), upperArmR=(-140, -40, 0), foreArmR=(-50, 0, 0), upperArmL=(-30, 30, 0), foreArmL=(-50, 0, 0), thighR=(12, 0, 0)), (0, 0.05, 0.02)),
        (15, p(spine=(10, 0, -10), chest=(14, 0, -34), head=(4, 0, 16), upperArmR=(-62, -6, 0), foreArmR=(-6, 0, 0), upperArmL=(10, 34, 0), thighL=(-30, 0, 0), shinL=(18, 0, 0), thighR=(18, 0, 0)), (0, -0.12, -0.05)),
        (20, p(spine=(10, 0, -10), chest=(12, 0, -36), upperArmR=(-52, -4, 0), foreArmR=(-6, 0, 0), thighL=(-28, 0, 0), shinL=(16, 0, 0), thighR=(16, 0, 0)), (0, -0.12, -0.05)), (32, p())])
    lanzar_humano(rig, k)
    rig.export('papa_nico.glb')
    return rig


# ------------------------------------------------------------------ duendes con gorro
def duende_nav(nombre, base, colores, jefe=False):
    """Duende propio de duendes.py sin sombrero de paja, con gorro, bufanda y cascabeles."""
    scene = fg.reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(fg.MODELS, base + '.glb'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    cuerpo = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups)
    acciones = list(bpy.data.actions)
    for o in list(bpy.data.objects):
        if o not in (arm, cuerpo):
            bpy.data.objects.remove(o)
    arm.name = f'FG_{nombre}'
    arm.animation_data_clear()
    # fuera el sombrero: todo el material `hair` y la cinta que lleva encima
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(cuerpo.data)
    nombres = [s.name.split('.')[0] for s in cuerpo.data.materials]
    fuera = [f for f in bm.faces if nombres[f.material_index] == 'hair' or (nombres[f.material_index] in ('trim', 'piedra', 'ojo') and f.calc_center_median().z > 0.68)]
    bmesh.ops.delete(bm, geom=fuera, context='FACES')
    bm.to_mesh(cuerpo.data)
    bm.free()
    m = comunes()
    for s in cuerpo.data.materials:
        c = colores.get(s.name.split('.')[0])
        if c:
            q = next(n for n in s.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            tinte = q.inputs['Base Color'].links[0].from_node   # factor × color de vértice (la sombra pintada)
            next(i for i in tinte.inputs if i.type == 'RGBA' and not i.links).default_value = (*c, 1)
        s.name = 'nav_d_' + s.name.split('.')[0]
    b = Forja('Adornos')
    gorro(b, m, 0.665, 0.112, 0.27, 'head', y=0.012, tela='verde' if 'monte' in nombre else 'rojo', caida=-1 if 'saco' in nombre else 1)
    b.aro((0, 0.0, 0.5), 0.07, 0.03, m['blanco' if not jefe else 'oro'], 'chest', lados=16)
    b.aro((0, 0.0, 0.325), 0.105, 0.02, m['carbon'], 'hips', lados=16, plano=0.75)
    b.caja((0, -0.095, 0.325), (0.05, 0.02, 0.045), m['oro'], 'hips', 0.006, 1)
    for i, x in enumerate((-0.09, -0.045, 0.045, 0.09)):
        cascabel(b, m, (x, -0.09 + abs(x) * 0.35, 0.285), 0.02, 'hips')
    tela = m['verde' if 'monte' in nombre else 'rojo']
    b.torno(0, 0.0, [(0.15, 0.2), (0.142, 0.25), (0.115, 0.315)], tela, 'hips', lados=24, onda=(6, 0.04, 0.0), plano=0.78)
    b.aro((0, 0.0, 0.203), 0.148, 0.016, m['blanco'], 'hips', lados=24, tubo=8, plano=0.78)
    for s, x in (('L', 1), ('R', -1)):   # botines de punta
        for hueso in (arm.data.bones[f'foot_{s}'].head_local,):
            fx, fy = hueso.x, hueso.y
            b.barrido([(fx, fy + 0.035, 0.035), (fx, fy - 0.03, 0.034), (fx, fy - 0.085, 0.036), (fx, fy - 0.12, 0.062), (fx, fy - 0.11, 0.088)], [0.036, 0.042, 0.032, 0.016, 0.006], tela, f'foot_{s}', lados=12)
            b.aro((fx, fy + 0.004, 0.075), 0.034, 0.013, m['blanco'], f'foot_{s}', lados=12, tubo=6)
            cascabel(b, m, (fx, fy - 0.105, 0.095), 0.013, f'foot_{s}')
    if jefe:
        b.blob((0, -0.035, 0.38), (0.15, 0.13, 0.12), m['rojo'], 'spine', subdiv=3)
        for z in (0.43, 0.36):
            cascabel(b, m, (0, -0.165, z), 0.022, 'spine')
        for x, z, la in ((0, 0.56, 0.16), (0.04, 0.565, 0.12), (-0.04, 0.565, 0.12), (0.075, 0.58, 0.08), (-0.075, 0.58, 0.08)):
            b.barrido([(x, -0.085 + abs(x) * 0.4, z), (x, -0.115 + abs(x) * 0.3, z - la * 0.5), (x * 0.8, -0.115 + abs(x) * 0.3, z - la)], [0.03, 0.028, 0.004], m['blanco'], 'head', lados=10)
        # corona de cascabeles sobre la vuelta del gorro
        for i in range(9):
            t = TAU * i / 9
            cascabel(b, m, (0.128 * math.cos(t), 0.012 + 0.128 * math.sin(t), 0.695), 0.024, 'head')
        # saco repleto a la espalda
        b.blob((0.02, 0.2, 0.42), (0.16, 0.13, 0.19), m['verde'], 'chest', subdiv=3)
        b.barrido([(0.03, 0.17, 0.58), (0.05, 0.13, 0.63), (0.06, 0.11, 0.68)], [0.06, 0.03, 0.055], m['verde'], 'chest', lados=12)
        b.aro((0.05, 0.13, 0.63), 0.03, 0.012, m['oro'], 'chest', lados=12, tubo=6)
        b.caja((-0.07, 0.2, 0.62), (0.09, 0.09, 0.09), m['rojo'], 'chest', 0.01, 1)
        b.box((-0.07, 0.2, 0.62), (0.02, 0.093, 0.093), m['oro'], 'chest')
        for s, x in (('L', 1), ('R', -1)):
            b.blob((x * 0.125, 0, 0.47), (0.06, 0.055, 0.05), m['rojo'], f'upperArm_{s}', subdiv=2)
            b.aro((x * 0.125, 0, 0.44), 0.045, 0.014, m['oro'], f'upperArm_{s}', lados=12, tubo=6)
        # bastón de caramelo gigante en la derecha
        mano = arm.data.bones['hand_R'].head_local
        x, y = mano.x - 0.01, mano.y - 0.03
        pts = [(x, y, 0.02), (x, y, 0.25), (x, y, 0.52), (x, y, 0.72), (x, y - 0.03, 0.8), (x, y - 0.1, 0.82), (x, y - 0.15, 0.76), (x, y - 0.155, 0.7)]
        b.barrido(pts, [0.026] * len(pts), m['blanco'], 'hand_R', lados=12)
        for i in range(9):
            z = 0.06 + i * 0.075
            b.aro((x, y, z), 0.0235, 0.009, m['rojo'], 'hand_R', normal=(0.35, 0.2, 1), lados=12, tubo=6)
    o = b.object(scene, parent=arm)
    pulir(o)
    o.modifiers.new('Huesos', 'ARMATURE').object = arm
    for g in list(o.vertex_groups):
        assert g.name in arm.data.bones, g.name
    fg.to_tracks(arm, acciones)
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    fg.export(nombre + '.glb', scene, [arm, cuerpo, o])
    return arm


# ------------------------------------------------------------------ espejas (muestrario de color)
def recolor(img, regla):
    """Cambia tonos del muestrario de la Diablica Espeja; pieles, maderas y negros no se tocan."""
    import colorsys
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    clave = np.round(px[:, :3] * 63).astype(np.int32)
    unicos, idx = np.unique(clave, axis=0, return_inverse=True)
    tabla = np.zeros((len(unicos), 3), np.float32)
    for i, c in enumerate(unicos / 63.0):
        h, s, v = colorsys.rgb_to_hsv(*c)
        d = regla(h * 360, s, v)
        tabla[i] = colorsys.hsv_to_rgb(d[0] / 360, d[1], d[2]) if d else c
    px[:, :3] = tabla[idx.reshape(-1)]
    img.pixels[:] = px.reshape(-1)
    img.update()
    img.pack()


def nochebuena(h, s, v):
    if s < 0.12 or v < 0.2:
        return None
    if 300 <= h <= 352:
        return (354, min(1, 0.55 + s * 0.45), v * 0.82) if s > 0.35 else (350, 0.1, 0.97)
    if 235 <= h < 300:
        return (45, 0.1, 0.97)
    if 90 <= h < 200:
        return (45, 0.06, 0.98) if s < 0.5 else (140, 0.75, 0.42)
    if 200 <= h < 235:
        return (42, 0.75, 0.86)
    return None


def helada(h, s, v):
    if s < 0.12 or v < 0.2:
        return None
    if 300 <= h <= 352:
        return (206, 0.2 + s * 0.55, 0.55 + v * 0.35)
    if 235 <= h < 300:
        return (215, 0.12, 0.97)
    if 90 <= h < 200:
        return (190, 0.28, 0.95)
    if 40 <= h < 70 and s > 0.4:
        return (210, 0.1, 0.86)
    return None


def espeja(nombre, regla, jefe):
    scene = fg.reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(fg.MODELS, 'diablica_espejo.glb'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mallas = [o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups]
    acciones = list(bpy.data.actions)
    for o in list(bpy.data.objects):
        if o not in (arm, *mallas):
            bpy.data.objects.remove(o)
    arm.name = 'FG_' + nombre
    arm.animation_data_clear()
    vistos = set()
    for o in mallas:
        for s in o.data.materials:
            if s.name in vistos:
                continue
            vistos.add(s.name)
            for n in s.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.outputs[0].links and n.outputs[0].links[0].to_socket.name == 'Base Color':
                    recolor(n.image, regla)
        # las súbditas van en grupo: la mitad de triángulos; el jefe, bajo el tope de 15.000 de los jefes
        d = o.modifiers.new('Menos', 'DECIMATE')
        d.ratio = 0.68 if jefe else 0.5
        bpy.context.view_layer.objects.active = o
        while o.modifiers[0].name != 'Menos':
            bpy.ops.object.modifier_move_up(modifier='Menos')
        bpy.ops.object.modifier_apply(modifier='Menos')
    m = comunes()
    m['escarcha'] = M('escarcha', (0.55, 0.85, 1.0), 0.25, 0.7)
    b = Forja('Tembleques')
    # tembleques de estrella sobre el tocado
    n = 9 if jefe else 5
    for i in range(n):
        t = math.pi * (0.1 + 0.8 * i / (n - 1))
        r = 0.2 + (0.05 if i % 2 else 0.0)
        c = (r * math.cos(t), 0.05, 1.56 + r * math.sin(t) * 1.15)
        b.barrido([(0.1 * math.cos(t), 0.05, 1.54 + 0.09 * math.sin(t)), c], [0.005, 0.003], m['oro' if jefe else 'escarcha'], 'head', lados=5)
        b.estrella(c, 0.05 if i % 2 else 0.036, m['luz' if jefe else 'escarcha'], 'head')
    if jefe:    # estrella mayor, capa de encaje y ruedo de cascabeles
        b.estrella((0, 0.04, 1.93), 0.12, m['luz'], 'head')
        b.barrido([(0, 0.05, 1.7), (0, 0.04, 1.86)], [0.01, 0.007], m['oro'], 'head', lados=6)
        for i in range(16):
            t = TAU * i / 16
            cascabel(b, m, (0.37 * math.cos(t), 0.015 + 0.35 * math.sin(t), 0.47), 0.02, 'falda')
        for x in (1, -1):
            b.torno(x * 0.115, 0.03, [(0.075, 1.2), (0.085, 1.22), (0.06, 1.29)], m['blanco'], 'chest', lados=20, onda=(6, 0.1, 0.2))
    o = b.object(scene, parent=arm)
    pulir(o)
    o.modifiers.new('Huesos', 'ARMATURE').object = arm
    for g in o.vertex_groups:
        assert g.name in arm.data.bones, g.name
    fg.to_tracks(arm, acciones)
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    fg.export(nombre + '.glb', scene, [arm, *mallas, o], imagenes='JPEG')
    return arm


D = dict(
    duende_nav_honda=lambda: duende_nav('duende_nav_honda', 'duende_tirapiedras_reb17', dict(skin=(0.36, 0.2, 0.11), cloth=ROJO, trim=BLANCO, gear=(0.12, 0.06, 0.03))),
    duende_nav_monte=lambda: duende_nav('duende_nav_monte', 'duende_escondedor', dict(skin=(0.3, 0.17, 0.09), cloth=(0.05, 0.3, 0.12), trim=(0.03, 0.2, 0.08), gear=(0.1, 0.05, 0.03))),
    duende_nav_saco=lambda: duende_nav('duende_nav_saco', 'duende_ladron', dict(skin=(0.4, 0.23, 0.13), cloth=(0.5, 0.03, 0.05), trim=ORO, gear=(0.04, 0.22, 0.1))),
    don_cascabelon=lambda: duende_nav('don_cascabelon', 'duende_ladron', dict(skin=(0.34, 0.19, 0.1), cloth=ROJO, trim=ORO, gear=(0.04, 0.2, 0.09)), jefe=True),
    regalito=regalito, arbolito=arbolito, cubo_raspao=cubo_raspao, bola_nieve=bola_nieve, pino_prendido=pino_prendido,
    espejita_helada=lambda: espeja('espejita_helada', helada, False), espeja_nochebuena=lambda: espeja('espeja_nochebuena', nochebuena, True),
    espejito_escarcha=espejito_escarcha, vela_nochebuena=vela_nochebuena,
    parrandero_tambor=parrandero_tambor, parrandero_acordeon=parrandero_acordeon, muneco_montuno=muneco_montuno, papa_nico=papa_nico,
)


def fotos(nombre):
    """Dos vistas del GLB recién escrito: quieto de frente y a mitad de golpe."""
    fg.reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(fg.MODELS, nombre + '.glb'))
    s = bpy.context.scene
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and not o.vertex_groups:
            bpy.data.objects.remove(o)
    alto = max((o.matrix_world @ Vector(c)).z for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box)
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x, s.render.resolution_y = 420, 420
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.5, 0.6, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.8
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy = 3.2
    sol.rotation_euler = (math.radians(48), 0, math.radians(-32))
    s.collection.objects.link(sol)
    bpy.ops.mesh.primitive_plane_add(size=40)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    acc = {a.name.split('.')[0].split('_' + arm.name)[0]: a for a in bpy.data.actions}
    if arm.animation_data:
        for t in arm.animation_data.nla_tracks:
            t.mute = True
    else:
        arm.animation_data_create()
    for i, (clip, f, ang) in enumerate((('Reposo', 1, -25), ('Atacar', 15, -60), ('Caminar', 5, 20), ('Morir', 28, -40))):
        a = next((v for n, v in acc.items() if n.startswith(clip)), None)
        if a is None:
            continue
        arm.animation_data.action = a
        if a.slots:
            arm.animation_data.action_slot = a.slots[0]
        s.frame_set(min(f, int(a.frame_range[1])))
        t = math.radians(ang)
        d = alto * 2.9
        cam.location = (d * math.sin(t), -d * math.cos(t), alto * 0.95)
        cam.rotation_euler = (Vector((0, 0, alto * 0.47)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(VISTA, f'{nombre}_{i}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    for nombre in QUE or list(D):
        D[nombre]()
        if VISTA:
            fotos(nombre)
