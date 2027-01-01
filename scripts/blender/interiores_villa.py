# Iglesia y castillo de Villa Raspadura por dentro (INTERIORES-01).
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/interiores_villa.py
# Escribe assets/models/iglesia_interior.glb y castillo_interior.glb.
# Coordenadas como en el juego: cada sala va de (0, 0) a (ancho, fondo), con la salida en z = 0.
# Cada pieza se llama `<qué>@<material>`: el juego le pone el color y la textura (MATERIALS en houseScene.ts).
# Lo que bloquea el paso está en src/world/interioresVilla.ts, con las mismas medidas.
import importlib
import math
import os
import random
import sys
import bpy

sys.path.insert(0, os.path.dirname(bpy.path.abspath(__file__)))
import fg

importlib.reload(fg)
scene = fg.fresh_scene('InterioresVilla')
T = math.tau

# Una repetición de textura cada tantos metros.
UV = {'boards': 2.0, 'plaster': 3.0, 'lime': 3.0, 'wood': 1.2, 'darkwood': 1.4, 'stone': 2.6, 'flagstone': 3.0, 'rugHome': 1.2, 'carpet': 1.8, 'hallBand': 1.0, 'hallBanner': 0.9, 'tile': 1.6}


class Room:
    def __init__(self):
        self.b = {}
        self.m = {}

    def on(self, mat, group='sala'):
        """Constructor del material `mat`; `group` separa lo que tapa la vista de lo que no."""
        key = f'{group}@{mat}'
        if key not in self.b:
            self.b[key] = fg.Builder(key)
            self.m[key] = fg.material(mat, (0.7, 0.7, 0.7))
        return self.b[key], self.m[key]

    def box(self, mat, x, y, z, w, h, d, g='sala', turn=0):
        b, m = self.on(mat, g)
        b.box((x, z, y), (w, d, h), m, rot=(math.radians(turn), 'Z') if turn else None)

    def cyl(self, mat, x, y0, y1, z, r0, r1, n=10, g='sala'):
        b, m = self.on(mat, g)
        b.tube((x, z, y0), (x, z, y1), r0, r1, m, sides=n)

    def rod(self, mat, p, q, r0, r1=None, n=6, g='sala'):
        b, m = self.on(mat, g)
        b.tube((p[0], p[2], p[1]), (q[0], q[2], q[1]), r0, r1 if r1 is not None else r0, m, sides=n)

    def turned(self, mat, x, z, prof, n=12, g='sala'):
        """Pieza torneada: prof = [(altura, radio)]."""
        for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
            self.cyl(mat, x, y0, y1, z, r0, r1, n, g)

    def blob(self, mat, x, y, z, rx, ry, rz, s=2, g='sala'):
        b, m = self.on(mat, g)
        b.blob((x, z, y), (rx, rz, ry), m, subdiv=s)

    def slab(self, mat, pts, z0, z1, g='sala'):
        """Contorno (x, y) de pie entre dos fondos."""
        b, m = self.on(mat, g)
        b.poly([(x, z0, y) for x, y in pts], [(x, z1, y) for x, y in pts], m)

    def side(self, mat, pts, x0, x1, g='sala'):
        """Contorno (z, y) de perfil entre dos x."""
        b, m = self.on(mat, g)
        b.poly([(x0, z, y) for z, y in pts], [(x1, z, y) for z, y in pts], m)

    def arch(self, mat, x, y, z0, z1, r, w, n=12, g='sala', a0=0.0, a1=math.pi):
        """Aro de medio punto de pie, de radio interior r y ancho w."""
        for i in range(n):
            a, c = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            self.slab(mat, [(x + math.cos(t) * q, y + math.sin(t) * q) for t, q in ((a, r), (a, r + w), (c, r + w), (c, r))], z0, z1, g)

    def disc(self, mat, x, y, z0, z1, r, n=16, g='sala', a0=0.0, a1=T):
        k = n if a1 - a0 >= T - 1e-6 else n + 1
        self.slab(mat, [(x + math.cos(a0 + (a1 - a0) * i / n) * r, y + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(k)], z0, z1, g)

    def write(self, name):
        parts = []
        for key, b in self.b.items():
            o = b.object(scene)
            fg.box_uv(o, UV.get(key.split('@')[1], 1.0))
            parts.append(o)
        fg.export(name, scene, parts, materials=False)
        for o in parts:
            bpy.data.objects.remove(o)


def candle(r, x, y, z, h=0.22, k=1.0):
    r.cyl('sheet', x, y, y + h, z, 0.035 * k, 0.032 * k, 7)
    r.blob('lamp', x, y + h + 0.05 * k, z, 0.022 * k, 0.05 * k, 0.022 * k, 1)


def candelabrum(r, x, z, h=1.5):
    r.turned('gilt', x, z, [(0, 0.24), (0.06, 0.24), (0.1, 0.1), (0.2, 0.05), (h * 0.5, 0.035), (h * 0.53, 0.075), (h * 0.56, 0.035), (h, 0.035), (h + 0.05, 0.11)], 10)
    candle(r, x, h + 0.05, z, 0.28, 1.2)
    for s in (-1, 1):
        r.rod('gilt', (x, h * 0.78, z), (x + s * 0.22, h * 0.82, z), 0.022)
        r.rod('gilt', (x + s * 0.22, h * 0.82, z), (x + s * 0.27, h * 0.97, z), 0.02)
        r.cyl('gilt', x + s * 0.27, h * 0.97, h * 0.97 + 0.04, z, 0.04, 0.09, 8)
        candle(r, x + s * 0.27, h * 0.97 + 0.04, z, 0.22)


def pot(r, x, y, z, k=1.0, mat='clay', plant=None, seed=1):
    r.turned(mat, x, z, [(y, 0.13 * k), (y + 0.1 * k, 0.2 * k), (y + 0.28 * k, 0.24 * k), (y + 0.42 * k, 0.17 * k), (y + 0.48 * k, 0.19 * k)], 12)
    if not plant:
        return
    rng = random.Random(seed)
    top = y + 0.46 * k
    for i in range(11):
        a = T * i / 11 + rng.random() * 0.4
        d, h = 0.16 + rng.random() * 0.2, 0.35 + rng.random() * 0.3
        tip = (x + math.cos(a) * d * k, top + h * k, z + math.sin(a) * d * k)
        r.rod('leaf', (x, top - 0.03, z), tip, 0.02 * k, 0.012 * k, 4)
        if plant == 'flor':
            c = ('flowerRed', 'flowerYellow', 'sheet')[i % 3]
            r.blob(c, *tip, 0.075 * k, 0.055 * k, 0.075 * k, 1)
        else:
            r.blob('leaf', tip[0], tip[1] - 0.05, tip[2], 0.11 * k, 0.035 * k, 0.11 * k, 1)


def framed(r, x, y, z, w, h, inner, g='sala'):
    """Cuadro en la pared del fondo."""
    r.box(inner, x, y, z, w, h, 0.05, g)
    for s in (-1, 1):
        r.box('gilt', x + s * (w / 2 + 0.05), y, z - 0.02, 0.12, h + 0.22, 0.1, g)
        r.box('gilt', x, y + s * (h / 2 + 0.05), z - 0.02, w + 0.1, 0.12, 0.1, g)


def saint(r, x, y, z, robe, cloak, k=1.0):
    """Imagen de barro pintado, sin atributos de nadie en concreto."""
    r.cyl('darkwood', x, y, y + 0.1 * k, z, 0.26 * k, 0.24 * k, 10)
    r.turned(robe, x, z, [(y + 0.1 * k, 0.2 * k), (y + 0.5 * k, 0.15 * k), (y + 0.8 * k, 0.17 * k), (y + 0.92 * k, 0.07 * k)], 12)
    r.turned(cloak, x, z + 0.05 * k, [(y + 0.1 * k, 0.25 * k), (y + 0.6 * k, 0.19 * k), (y + 0.9 * k, 0.15 * k), (y + 1.12 * k, 0.11 * k), (y + 1.2 * k, 0.03 * k)], 12)
    r.blob('clay', x, y + 1.03 * k, z - 0.04 * k, 0.09 * k, 0.11 * k, 0.09 * k)
    for s in (-1, 1):
        r.rod(robe, (x + s * 0.17 * k, y + 0.8 * k, z), (x + s * 0.05 * k, y + 0.68 * k, z - 0.2 * k), 0.055 * k, 0.04 * k)
    r.blob('clay', x, y + 0.7 * k, z - 0.22 * k, 0.05 * k, 0.07 * k, 0.04 * k, 1)
    r.arch('gilt', x, y + 1.05 * k, z + 0.1 * k, z + 0.12 * k, 0.17 * k, 0.03 * k, 18, a1=T)


def window(r, x, y, z, w, h, colors, axis='x', g='muro'):
    """Ventana de medio punto con cristales de colores; axis: a lo largo de qué pared va."""
    def bar(mat, u, v, su, sv, depth, off=0.0):
        if axis == 'x':
            r.box(mat, x + u, y + v, z + off, su, sv, depth, g)
        else:
            r.box(mat, x + off, y + v, z + u, depth, sv, su, g)
    cols, rows = 3, max(3, round(h / 0.45))
    for i in range(cols):
        for j in range(rows):
            bar(colors[(i + j * 2) % len(colors)], (i - 1) * w / cols, (j + 0.5) * h / rows - h / 2, w / cols - 0.04, h / rows - 0.04, 0.06)
    n = 8
    for i in range(n):
        a, c = math.pi * i / n, math.pi * (i + 1) / n
        pts = [(0, 0), (math.cos(a) * w / 2, math.sin(a) * w / 2), (math.cos(c) * w / 2, math.sin(c) * w / 2)]
        mat = colors[i % len(colors)]
        if axis == 'x':
            r.slab(mat, [(x + p, y + h / 2 + q) for p, q in pts], z - 0.03, z + 0.03, g)
        else:
            r.side(mat, [(z + p, y + h / 2 + q) for p, q in pts], x - 0.03, x + 0.03, g)
        t = (a + c) / 2
        u, v = math.cos(t) * (w / 2 + 0.07), h / 2 + math.sin(t) * (w / 2 + 0.07)
        bar('stone', u, v, 0.26, 0.26, 0.16, 0)
    for s in (-1, 1):
        bar('stone', s * (w / 2 + 0.08), 0, 0.18, h, 0.16)
    bar('stone', 0, -h / 2 - 0.09, w + 0.5, 0.18, 0.26)


GLASS = ('glassRed', 'glassAmber', 'glassBlue', 'glassGreen')


def iglesia():
    r = Room()
    W, D, H = 16.0, 25.0, 6.2
    t = 0.4
    r.box('tile', W / 2, -0.05, D / 2, W, 0.1, D)
    # Muros encalados con zócalo de piedra; el de la entrada queda bajo para ver dentro.
    r.box('lime', W / 2, H / 2, D - t / 2, W, H, t, 'muro')
    for x in (t / 2, W - t / 2):
        r.box('lime', x, H / 2, D / 2, t, H, D, 'muro')
        r.box('stone', x + (0.05 if x < 1 else -0.05), 0.4, D / 2, t + 0.1, 0.8, D - 0.2, 'muro')
    r.box('stone', W / 2, 0.4, D - t / 2 - 0.05, W, 0.8, t + 0.1, 'muro')
    for x in (3.35, W - 3.35):
        r.box('lime', x, 0.42, t / 2, 6.7, 0.84, t)
        r.box('stone', x, 0.88, t / 2, 6.7, 0.1, t + 0.1)
    # Pilares de madera a cada lado de la nave, con zapata y tornapuntas; la viga es el propio encuentro.
    for z in (4.2, 8.6, 13.0, 17.4):
        for x in (3.2, W - 3.2):
            r.box('stone', x, 0.2, z, 0.62, 0.4, 0.62)
            r.cyl('darkwood', x, 0.4, H - 0.5, z, 0.2, 0.17, 10)
            r.box('darkwood', x, H - 0.4, z, 0.5, 0.2, 1.7)
            for s in (-1, 1):
                r.rod('darkwood', (x, H - 1.4, z), (x, H - 0.5, z + s * 0.75), 0.07)
            # Aplique con vela y guirnalda de flores en cada pilar.
            s = 1 if x < W / 2 else -1
            r.rod('iron', (x + s * 0.18, 2.2, z), (x + s * 0.42, 2.25, z), 0.025)
            r.cyl('iron', x + s * 0.42, 2.25, 2.3, z, 0.05, 0.1, 8)
            candle(r, x + s * 0.42, 2.3, z)
            for i in range(10):
                a = T * i / 10
                r.blob(('flowerRed', 'flowerYellow', 'sheet', 'leaf')[i % 4], x + math.cos(a) * 0.25, 3.0 + 0.07 * (i % 2), z + math.sin(a) * 0.25, 0.09, 0.08, 0.09, 1)
    for x in (3.2, W - 3.2):
        r.box('darkwood', x, H - 0.18, 10.8, 0.28, 0.26, 16.2)
    # Vidrieras de los costados y banderolas de papel picado entre pilares.
    for z in (6.4, 10.8, 15.2):
        window(r, t + 0.05, 3.1, z, 1.3, 1.7, GLASS, 'z')
        window(r, W - t - 0.05, 3.1, z, 1.3, 1.7, GLASS, 'z')
    # Bancos con reclinatorio: dos filas y el pasillo al medio.
    for i in range(6):
        z = 5.0 + i * 1.75
        for x in (5.35, W - 5.35):
            r.box('wood', x, 0.46, z, 3.3, 0.07, 0.42)
            r.box('wood', x, 0.82, z - 0.24, 3.3, 0.42, 0.05)
            r.box('darkwood', x, 1.06, z - 0.25, 3.36, 0.07, 0.1)
            r.box('wood', x, 0.17, z + 0.5, 3.1, 0.06, 0.16)
            for s in (-1, 1):
                r.side('darkwood', [(z - 0.3, 0), (z + 0.24, 0), (z + 0.24, 0.5), (z - 0.12, 0.62), (z - 0.2, 1.12), (z - 0.32, 1.12)], x + s * 1.65 - 0.04, x + s * 1.65 + 0.04)
        if i % 2 == 0:
            for x in (4.6, W - 6.0):
                r.box(('blanket', 'cloth', 'wine')[i // 2 % 3], x, 0.515, z, 0.24, 0.05, 0.17)
    # Alfombra del pasillo.
    r.box('carpet', W / 2, 0.012, 9.6, 2.0, 0.024, 15.4)
    for x in (W / 2 - 1.05, W / 2 + 1.05):
        r.box('gilt', x, 0.012, 9.6, 0.1, 0.026, 15.4)
    # Presbiterio: dos gradas y comulgatorio.
    for i, (z0, y) in enumerate(((18.2, 0.18), (18.7, 0.36))):
        r.box('stone', W / 2, y / 2, (z0 + D - t) / 2, W - 2 * t - 0.2, y, D - t - z0)
    r.box('carpet', W / 2, 0.375, 20.6, 2.6, 0.03, 3.6)
    for s in (-1, 1):
        x = W / 2 + s * 4.35
        r.box('darkwood', x, 1.12, 18.95, 5.3, 0.1, 0.24)
        r.box('darkwood', x, 0.42, 18.95, 5.3, 0.1, 0.2)
        for i in range(13):
            r.turned('wood', x - 2.45 + i * 0.41, 18.95, [(0.46, 0.05), (0.6, 0.075), (0.74, 0.04), (0.9, 0.07), (1.08, 0.045)], 8)
    # Altar con mantel de encaje.
    ax, az = W / 2, 21.6
    r.box('stone', ax, 0.86, az, 3.2, 1.0, 1.0)
    r.box('stone', ax, 1.42, az, 3.5, 0.12, 1.2)
    r.box('sheet', ax, 1.495, az, 3.3, 0.03, 1.26)
    for i in range(15):
        x = ax - 1.54 + i * 0.22
        r.slab('sheet', [(x - 0.11, 1.5), (x + 0.11, 1.5), (x + 0.11, 1.22), (x, 1.12), (x - 0.11, 1.22)], az - 0.65, az - 0.63)
    r.box('wine', ax, 0.86, az - 0.52, 1.1, 0.86, 0.03)
    r.arch('gilt', ax, 0.9, az - 0.56, az - 0.54, 0.24, 0.05, 20, a1=T)
    for i in range(8):
        a = T * i / 8
        r.rod('gilt', (ax + math.cos(a) * 0.3, 0.9 + math.sin(a) * 0.3, az - 0.55), (ax + math.cos(a) * 0.42, 0.9 + math.sin(a) * 0.42, az - 0.55), 0.03, 0.008, 5)
    for s in (-1, 1):
        for k, u in enumerate((0.75, 1.1, 1.4)):
            r.turned('gilt', ax + s * u, az + 0.1, [(1.51, 0.1), (1.56, 0.1), (1.6, 0.035), (1.75 + k * 0.06, 0.03), (1.8 + k * 0.06, 0.08)], 8)
            candle(r, ax + s * u, 1.8 + k * 0.06, az + 0.1, 0.3)
        pot(r, ax + s * 0.42, 1.51, az + 0.2, 0.6, 'gilt', 'flor', 5 + s)
    r.turned('gilt', ax, az - 0.1, [(1.51, 0.13), (1.55, 0.12), (1.6, 0.035), (1.74, 0.03), (1.78, 0.06), (1.85, 0.13), (1.98, 0.14)], 14)
    # Retablo: tres calles, dos cuerpos y remate, con columnas torneadas.
    rz = D - t - 0.05
    r.box('darkwood', ax, 0.96, rz - 0.4, 8.4, 1.2, 0.8, 'retablo')
    r.box('gilt', ax, 1.6, rz - 0.42, 8.7, 0.12, 0.92, 'retablo')
    r.box('wine', ax, 3.4, rz - 0.08, 8.0, 3.5, 0.12, 'retablo')
    for x in (-3.9, -1.45, 1.45, 3.9):
        r.turned('gilt', ax + x, rz - 0.5, [(1.66, 0.24), (1.8, 0.24), (1.88, 0.15), (2.4, 0.18), (2.7, 0.13), (3.2, 0.17), (3.5, 0.13), (3.9, 0.16), (4.1, 0.13), (4.2, 0.24), (4.36, 0.26)], 14, 'retablo')
        for i in range(9):
            a = i * 1.05
            r.blob('leaf', ax + x + math.cos(a) * 0.17, 1.95 + i * 0.24, rz - 0.5 + math.sin(a) * 0.17, 0.05, 0.07, 0.05, 1, 'retablo')
    r.box('gilt', ax, 4.46, rz - 0.42, 8.9, 0.2, 0.86, 'retablo')
    r.box('darkwood', ax, 4.62, rz - 0.4, 8.6, 0.14, 0.76, 'retablo')
    for i in range(19):
        r.box('gilt', ax - 4.0 + i * 0.444, 4.33, rz - 0.82, 0.18, 0.12, 0.1, 'retablo')
    for x, robe, cloak, k in ((-2.68, 'flowerYellow', 'glassGreenCloth', 1.35), (0, 'sheet', 'blanket', 1.65), (2.68, 'clay', 'wine', 1.35)):
        w = 0.92 if x else 1.12
        r.box('niche', ax + x, 2.7, rz - 0.12, 2 * w, 1.9, 0.1, 'retablo')
        r.disc('niche', ax + x, 3.35, rz - 0.17, rz - 0.07, w, 18, 'retablo', 0, math.pi)
        r.arch('gilt', ax + x, 3.35, rz - 0.36, rz - 0.1, w, 0.12, 16, 'retablo')
        for s in (-1, 1):
            r.box('gilt', ax + x + s * (w + 0.06), 2.52, rz - 0.23, 0.12, 1.7, 0.26, 'retablo')
        saint(r, ax + x, 1.7, rz - 0.48, robe, cloak, k)
        for i in range(7):
            a = math.pi * (i + 0.5) / 7
            r.rod('gilt', (ax + x + math.cos(a) * 0.62, 3.35 + math.sin(a) * 0.62, rz - 0.18), (ax + x + math.cos(a) * (w - 0.08), 3.35 + math.sin(a) * (w - 0.08), rz - 0.18), 0.03, 0.012, 5, 'retablo')
    # Remate: medio sol con rayos y volutas.
    r.disc('gilt', ax, 4.7, rz - 0.5, rz - 0.2, 0.62, 20, 'retablo', 0, math.pi)
    r.disc('lamp', ax, 4.7, rz - 0.56, rz - 0.5, 0.36, 18, 'retablo', 0, math.pi)
    for i in range(11):
        a = math.pi * (i + 0.5) / 11
        L = 1.25 if i % 2 else 0.98
        r.slab('gilt', [(ax + math.cos(a - 0.07) * 0.66, 4.7 + math.sin(a - 0.07) * 0.66), (ax + math.cos(a) * L, 4.7 + math.sin(a) * L), (ax + math.cos(a + 0.07) * 0.66, 4.7 + math.sin(a + 0.07) * 0.66)], rz - 0.4, rz - 0.3, 'retablo')
    for s in (-1, 1):
        for i in range(12):
            a = i * 0.45
            q = 0.5 - i * 0.034
            r.blob('gilt', ax + s * (2.6 + math.cos(a) * q), 5.0 + math.sin(a) * q * 0.7, rz - 0.4, 0.085, 0.085, 0.08, 1, 'retablo')
        r.turned('gilt', ax + s * 3.9, rz - 0.45, [(4.7, 0.2), (4.85, 0.1), (5.1, 0.17), (5.3, 0.05), (5.5, 0.09), (5.6, 0.01)], 10, 'retablo')
    # Candelabros, pila bautismal, púlpito, confesionario.
    for x in (4.6, W - 4.6):
        candelabrum(r, x, 20.4 if x < 8 else 20.4)
    for x in (1.35, W - 1.35):
        pot(r, x, 0.36, 23.4, 1.5, 'clay', 'hoja', int(x * 9))
    r.turned('stone', 2.0, 3.0, [(0, 0.62), (0.14, 0.62), (0.18, 0.34), (0.7, 0.22), (0.82, 0.5), (1.06, 0.62), (1.12, 0.62)], 16)
    r.cyl('water', 2.0, 1.1, 1.13, 3.0, 0.52, 0.52, 18)
    # Púlpito, a la izquierda, con su escalerilla.
    px, pz = 2.3, 16.4
    r.cyl('darkwood', px, 0, 0.95, pz, 0.24, 0.5, 8)
    r.cyl('wood', px, 0.95, 1.1, pz, 0.82, 0.86, 8)
    for i in range(8):
        a = T * (i + 0.5) / 8
        if i in (5,):
            continue
        r.box('wood', px + math.cos(a) * 0.76, 1.55, pz + math.sin(a) * 0.76, 0.08, 0.95, 0.64, turn=math.degrees(a))
        r.box('gilt', px + math.cos(a) * 0.8, 1.55, pz + math.sin(a) * 0.8, 0.04, 0.5, 0.3, turn=math.degrees(a))
        r.box('darkwood', px + math.cos(a) * 0.78, 2.06, pz + math.sin(a) * 0.78, 0.18, 0.08, 0.72, turn=math.degrees(a))
    for i in range(4):
        r.box('darkwood', px - 0.55, 0.14 + i * 0.24, pz - 1.75 + i * 0.3, 0.8, 0.06, 0.34)
    # Confesionario, a la derecha.
    cx, cz = W - 1.35, 8.6
    r.box('darkwood', cx + 0.35, 1.25, cz, 0.9, 2.5, 2.7)
    for s in (-1, 0, 1):
        r.box('wood' if s else 'wine', cx - 0.13, 1.15, cz + s * 0.9, 0.06, 1.9, 0.74)
    for s in (-1.33, -0.45, 0.45, 1.33):
        r.turned('gilt', cx - 0.2, cz + s, [(0, 0.09), (0.1, 0.09), (0.16, 0.05), (2.3, 0.045), (2.4, 0.09)], 8)
    r.box('darkwood', cx + 0.2, 2.58, cz, 1.3, 0.16, 3.0)
    r.side('gilt', [(cz - 1.4, 2.66), (cz + 1.4, 2.66), (cz + 0.5, 3.0), (cz, 3.2), (cz - 0.5, 3.0)], cx - 0.36, cx - 0.26)
    # Lampadario con hileras de velas (ofrendas de los vecinos) y mesa de la sacristana.
    r.box('iron', W - 1.35, 0.85, 14.4, 0.9, 0.06, 1.9)
    r.box('iron', W - 1.1, 1.08, 14.4, 0.4, 0.05, 1.9)
    for x, z in ((-1.72, 13.55), (-1.72, 15.25), (-0.98, 13.55), (-0.98, 15.25)):
        r.cyl('iron', W + x, 0, 0.85, z, 0.035, 0.035, 6)
    rng = random.Random(7)
    for k, (x, y) in enumerate(((1.62, 0.88), (1.38, 0.88), (1.1, 1.1))):
        for i in range(7):
            h = 0.08 + rng.random() * 0.2
            r.cyl(('wine', 'glassBlue', 'glassAmber')[(i + k) % 3], W - x, y, y + 0.05, 13.65 + i * 0.25, 0.06, 0.065, 7)
            candle(r, W - x, y + 0.04, 13.65 + i * 0.25, h)
    r.box('wood', 1.3, 0.8, 12.0, 1.0, 0.08, 1.9)
    for x, z in ((0.9, 11.2), (1.7, 11.2), (0.9, 12.8), (1.7, 12.8)):
        r.box('darkwood', x, 0.38, z, 0.09, 0.76, 0.09)
    r.box('sheet', 1.3, 0.85, 12.0, 0.6, 0.02, 2.0)
    pot(r, 1.2, 0.86, 12.6, 0.7, 'clay', 'flor', 3)
    r.box('blanket', 1.3, 0.9, 11.6, 0.4, 0.07, 0.3, turn=12)
    r.box('wine', 1.32, 0.96, 11.61, 0.36, 0.05, 0.28, turn=-6)
    # Cesta de limosna y ofrendas de flores a los lados de las gradas.
    for x in (W / 2 - 2.3, W / 2 + 2.3):
        pot(r, x, 0, 17.7, 1.05, 'clay', 'flor', int(x * 3))
    # Cuerda de la campana, junto a la entrada.
    r.rod('rope', (W - 2.0, 0.9, 2.6), (W - 2.0, H - 0.1, 2.6), 0.03, 0.03, 6)
    r.blob('cloth', W - 2.0, 0.95, 2.6, 0.08, 0.2, 0.08, 1)
    r.write('iglesia_interior.glb')


def wall_run(r, x, z0, z1, h, gaps, low=None, t=0.5, mat='stone'):
    """Muro a lo largo de z, con puertas de medio punto en `gaps` = [(centro, ancho)]."""
    at = z0
    for c, w in sorted(gaps):
        r.box(mat, x, h / 2, (at + c - w / 2) / 2, t, h, c - w / 2 - at, 'muro')
        rad = w / 2
        spring = 2.4
        for i in range(8):
            a, b = math.pi * i / 8, math.pi * (i + 1) / 8
            r.side(mat, [(c + math.cos(a) * rad, spring + math.sin(a) * rad * 0.7), (c + math.cos(a) * rad, h), (c + math.cos(b) * rad, h), (c + math.cos(b) * rad, spring + math.sin(b) * rad * 0.7)], x - t / 2, x + t / 2, 'muro')
            m = (a + b) / 2
            r.box('trim', x, spring + math.sin(m) * rad * 0.7 + 0.08, c + math.cos(m) * (rad + 0.04), t + 0.16, 0.26, 0.3, 'muro')
        for s in (-1, 1):
            r.box('trim', x, spring / 2, c + s * (rad + 0.1), t + 0.16, spring, 0.26, 'muro')
            # Hoja abierta, pegada a la pared.
            r.box('darkwood', x + 0.38, 1.35, c + s * (rad + w * 0.27), 0.1, 2.6, w * 0.46)
            for y in (0.5, 1.3, 2.1):
                r.box('iron', x + 0.44, y, c + s * (rad + w * 0.27), 0.03, 0.1, w * 0.42)
        at = c + w / 2
    r.box(mat, x, h / 2, (at + z1) / 2, t, h, z1 - at, 'muro')


def brazier(r, x, z):
    r.turned('iron', x, z, [(0, 0.3), (0.08, 0.28), (0.12, 0.09), (0.9, 0.07), (0.98, 0.14), (1.2, 0.36), (1.26, 0.38)], 10)
    for i in range(5):
        a = T * i / 5
        r.blob('ember', x + math.cos(a) * 0.15, 1.26, z + math.sin(a) * 0.15, 0.12, 0.12, 0.12, 1)
    r.blob('lamp', x, 1.42, z, 0.12, 0.22, 0.12, 1)


def chair(r, x, z, turn=0, mat='wood', seat='wine'):
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    def at(u, v):
        return x + u * c - v * s, z + u * s + v * c
    for u in (-0.2, 0.2):
        for v in (-0.2, 0.2):
            p = at(u, v)
            r.cyl(mat, p[0], 0, 0.46 if v < 0 else 1.15, p[1], 0.035, 0.03, 6)
    r.box(mat, x, 0.47, z, 0.5, 0.06, 0.5, turn=turn)
    r.box(seat, x, 0.52, z, 0.42, 0.06, 0.42, turn=turn)
    p = at(0, 0.2)
    r.box(mat, p[0], 0.92, p[1], 0.4, 0.34, 0.05, turn=turn)


def bookshelf(r, x, z, w, side, seed):
    """Estantería contra una pared; side: 'fondo' (mira a −z) o 'der' (mira a −x)."""
    rng = random.Random(seed)
    def bx(mat, u, y, v, su, sy, sv):
        if side == 'fondo':
            r.box(mat, x + u, y, z + v, su, sy, sv)
        else:
            r.box(mat, x + v, y, z + u, sv, sy, su)
    bx('darkwood', 0, 1.45, 0.24, w, 2.9, 0.06)
    for u in (-w / 2, w / 2):
        bx('darkwood', u, 1.45, 0, 0.09, 2.9, 0.52)
    for i in range(5):
        y = 0.08 + i * 0.68
        bx('darkwood', 0, y, 0, w, 0.07, 0.5)
        if i == 4:
            continue
        u = -w / 2 + 0.1
        while u < w / 2 - 0.16:
            t = 0.05 + rng.random() * 0.07
            h = 0.34 + rng.random() * 0.2
            if rng.random() < 0.1:
                u += 0.2
                continue
            bx(rng.choice(('wine', 'blanket', 'glassGreenCloth', 'leather', 'clay', 'sheet')), u + t / 2, y + 0.035 + h / 2, 0.02, t - 0.008, h, 0.3)
            u += t
    bx('gilt', 0, 2.94, 0, w + 0.14, 0.09, 0.6)


def armor(r, x, z, cloth):
    """Peto, morrión y faldón sobre un maniquí de madera."""
    r.cyl('darkwood', x, 0, 0.1, z, 0.36, 0.34, 10)
    r.cyl('wood', x, 0.1, 1.5, z, 0.05, 0.05, 6)
    r.turned(cloth, x, z, [(0.55, 0.34), (0.95, 0.22)], 12)
    r.turned('steel', x, z, [(0.92, 0.23), (1.05, 0.22), (1.35, 0.29), (1.5, 0.24), (1.56, 0.1)], 14)
    r.box('gilt', x, 1.25, z - 0.27, 0.05, 0.42, 0.05)
    for s in (-1, 1):
        r.blob('steel', x + s * 0.31, 1.46, z, 0.13, 0.11, 0.14)
        r.rod('steel', (x + s * 0.33, 1.4, z), (x + s * 0.38, 1.0, z - 0.05), 0.07, 0.055, 8)
        r.blob('steel', x + s * 0.39, 0.95, z - 0.06, 0.065, 0.08, 0.065, 1)
    r.blob('steel', x, 1.74, z, 0.14, 0.17, 0.15)
    r.cyl('steel', x, 1.72, 1.75, z, 0.24, 0.22, 14)
    r.slab('steel', [(x - 0.02, 1.86), (x + 0.02, 1.86), (x + 0.02, 1.98), (x - 0.02, 1.98)], z - 0.15, z + 0.15)
    r.blob('wine', x, 2.0, z + 0.12, 0.05, 0.13, 0.14, 1)


def shield(r, x, y, z, a, b):
    pts = [(x - 0.42, y + 0.5), (x, y + 0.58), (x + 0.42, y + 0.5), (x + 0.4, y - 0.05), (x + 0.22, y - 0.42), (x, y - 0.62), (x - 0.22, y - 0.42), (x - 0.4, y - 0.05)]
    r.slab('gilt', pts, z - 0.05, z)
    r.slab(a, [(x + (p - x) * 0.86, y + (q - y) * 0.86) for p, q in pts], z - 0.09, z - 0.04)
    r.slab(b, [(x - 0.09, y + 0.46), (x + 0.09, y + 0.46), (x + 0.09, y - 0.46), (x - 0.09, y - 0.46)], z - 0.11, z - 0.06)
    r.disc('gilt', x, y + 0.02, z - 0.16, z - 0.08, 0.13, 12)


def spear(r, x, z, h=2.4):
    r.cyl('wood', x, 0.1, h, z, 0.025, 0.022, 6)
    r.cyl('steel', x, h, h + 0.12, z, 0.03, 0.065, 4)
    r.cyl('steel', x, h + 0.12, h + 0.4, z, 0.065, 0.003, 4)


def barrel(r, x, z, k=1.0):
    r.turned('wood', x, z, [(0, 0.34 * k), (0.25 * k, 0.42 * k), (0.62 * k, 0.42 * k), (0.88 * k, 0.34 * k)], 14)
    for y in (0.14, 0.7):
        r.cyl('iron', x, y * k, (y + 0.06) * k, z, 0.41 * k, 0.41 * k, 14)


def sack(r, x, z, k=1.0, top='flowerYellow'):
    r.turned('burlap', x, z, [(0, 0.25 * k), (0.12 * k, 0.32 * k), (0.4 * k, 0.29 * k), (0.52 * k, 0.24 * k), (0.56 * k, 0.28 * k)], 10)
    r.blob(top, x, 0.52 * k, z, 0.23 * k, 0.1 * k, 0.23 * k, 1)


def chandelier(r, x, y, z, rad=1.0):
    r.arch('iron', x, y, z - 0.05, z + 0.05, 0.001, 0.05, 6, 'lampara', a1=T)
    n = 16
    for i in range(n):
        a, c = T * i / n, T * (i + 1) / n
        r.rod('iron', (x + math.cos(a) * rad, y, z + math.sin(a) * rad), (x + math.cos(c) * rad, y, z + math.sin(c) * rad), 0.04, 0.04, 5, 'lampara')
    for i in range(8):
        a = T * i / 8
        px, pz = x + math.cos(a) * rad, z + math.sin(a) * rad
        r.rod('iron', (px, y, pz), (x, y + 1.1, z), 0.018, 0.018, 4, 'lampara')
        r.cyl('gilt', px, y + 0.03, y + 0.08, pz, 0.05, 0.1, 8, 'lampara')
        candle(r, px, y + 0.08, pz)


def castillo():
    r = Room()
    # Cocina y cuartel a la izquierda (0–12), salón al medio (12–32), biblioteca y consejo a la derecha (32–44).
    W, D, H = 44.0, 24.0, 6.4
    A, B, t = 12.0, 32.0, 0.5
    r.box('boards', A / 2, -0.05, D / 2, A, 0.1, D)
    r.box('flagstone', (A + B) / 2, -0.05, D / 2, B - A, 0.1, D)
    r.box('boards', (B + W) / 2, -0.05, D / 2, W - B, 0.1, D)
    r.box('stone', W / 2, H / 2, D - t / 2, W, H, t, 'muro')
    for x in (t / 2, W - t / 2):
        r.box('stone', x, H / 2, D / 2, t, H, D, 'muro')
    for x0, x1 in ((0, 19.6), (24.4, W)):
        r.box('stone', (x0 + x1) / 2, 0.45, t / 2, x1 - x0, 0.9, t)
        r.box('trim', (x0 + x1) / 2, 0.95, t / 2, x1 - x0, 0.12, t + 0.14)
    wall_run(r, A, t, D - t, H, [(6.0, 2.4), (17.5, 2.4)])
    wall_run(r, B, t, D - t, H, [(6.0, 2.4), (17.5, 2.4)])
    # Tabiques entre las dos piezas de cada ala, con paso al medio.
    for x0 in (0.0, B):
        for a, b in ((x0 + t, x0 + 4.7), (x0 + 7.3, x0 + 12 - t / 2)):
            r.box('stone', (a + b) / 2, 1.5, 11.8, b - a, 3.0, 0.4, 'muro')
            r.box('trim', (a + b) / 2, 3.06, 11.8, b - a, 0.14, 0.54, 'muro')
    # --- Salón ---
    cx = 22.0
    # CASTILLO-01: columnas, braseros y macetas lejos de los pasos laterales (z = 6 y z = 17,5).
    for x in (15.2, 28.8):
        for z in (2.6, 11.7, 20.8):
            r.box('trim', x, 0.16, z, 1.3, 0.32, 1.3)
            r.cyl('trim', x, 0.32, 0.55, z, 0.62, 0.5, 14)
            r.cyl('stone', x, 0.55, 5.4, z, 0.44, 0.4, 14)
            r.cyl('trim', x, 5.4, 5.8, z, 0.42, 0.66, 14)
            r.box('trim', x, 5.95, z, 1.4, 0.3, 1.4)
            # Tela enrollada al pilar y aplique.
            s = 1 if x < cx else -1
            r.box('wine', x + s * 0.46, 3.5, z, 0.05, 2.2, 0.62)
            r.box('gilt', x + s * 0.5, 3.5, z, 0.03, 1.7, 0.12)
            r.box('gilt', x + s * 0.48, 4.64, z, 0.1, 0.09, 0.8)
    for x in (13.1, 30.9):
        for z in (3.0, 9.0, 14.4):
            brazier(r, x, z)
    r.box('carpet', cx, 0.012, 8.7, 3.4, 0.024, 16.4)
    for s in (-1, 1):
        r.box('gilt', cx + s * 1.75, 0.012, 8.7, 0.1, 0.026, 16.4)
    # Estrado de tres gradas (mismas medidas que CASTILLO.platforms).
    px, pz, pw, pd, height, run, steps = cx, 21.65, 8.0, 3.7, 0.72, 1.5, 3
    for i in range(steps):
        grow = run * (steps - 1 - i) / steps * 2
        top = height * (i + 1) / steps
        r.box('trim', px, top / 2, pz, pw + grow, top, pd + grow)
        r.box('carpet', px, top + 0.012, pz - (pd + grow) / 2 + 0.25, 3.4, 0.024, 0.5)
    r.box('carpet', px, height + 0.012, pz - 0.2, 3.4, 0.024, 3.2)
    # Trono con dosel y dos sillones.
    ty = height
    r.box('gilt', cx, ty + 0.3, 22.4, 1.5, 0.6, 1.1)
    r.box('wine', cx, ty + 0.65, 22.35, 1.2, 0.14, 0.95)
    r.slab('gilt', [(cx - 0.8, ty), (cx + 0.8, ty), (cx + 0.8, ty + 2.3), (cx + 0.45, ty + 2.75), (cx, ty + 3.05), (cx - 0.45, ty + 2.75), (cx - 0.8, ty + 2.3)], 22.9, 23.05)
    r.slab('wine', [(cx - 0.6, ty + 0.8), (cx + 0.6, ty + 0.8), (cx + 0.6, ty + 2.2), (cx, ty + 2.65), (cx - 0.6, ty + 2.2)], 22.84, 22.92)
    for s in (-1, 1):
        r.box('gilt', cx + s * 0.68, ty + 0.92, 22.35, 0.18, 0.12, 1.0)
        r.turned('gilt', cx + s * 0.68, 21.9, [(ty, 0.09), (ty + 0.86, 0.07)], 8)
        r.blob('gilt', cx + s * 0.68, ty + 0.98, 21.86, 0.12, 0.11, 0.12)
        r.turned('gilt', cx + s * 0.78, 22.97, [(ty + 2.3, 0.1), (ty + 2.45, 0.05), (ty + 2.6, 0.1), (ty + 2.75, 0.01)], 8)
        r.box('darkwood', cx + s * 2.6, ty + 0.25, 22.4, 1.0, 0.5, 0.9)
        r.box('blanket', cx + s * 2.6, ty + 0.55, 22.36, 0.84, 0.12, 0.8)
        r.box('darkwood', cx + s * 2.6, ty + 1.1, 22.85, 1.0, 1.3, 0.14)
        r.box('blanket', cx + s * 2.6, ty + 1.15, 22.77, 0.76, 0.9, 0.05)
        candelabrum(r, cx + s * 5.4, 19.9, 1.7)
        # Cortinajes recogidos detrás del trono.
        for i in range(6):
            u = 1.3 + i * 0.32
            r.rod('wine', (cx + s * u, 5.7, 23.35), (cx + s * (u + 0.35 + i * 0.05), 0.75, 23.3), 0.17, 0.2, 7, 'muro')
        r.box('gilt', cx + s * 5.6, 5.0, 23.42, 2.0, 0.1, 0.1, 'muro')
        r.slab('hallBanner', [(cx + s * 5.6 - 0.85, 4.95), (cx + s * 5.6 + 0.85, 4.95), (cx + s * 5.6 + 0.85, 1.9), (cx + s * 5.6, 1.4), (cx + s * 5.6 - 0.85, 1.9)], 23.36, 23.42, 'muro')
        shield(r, cx + s * 8.2, 3.4, 23.45, 'blanket' if s < 0 else 'wine', 'sheet')
        for k in (-1, 1):
            r.rod('steel', (cx + s * 8.2 - k * 0.95, 2.5, 23.36), (cx + s * 8.2 + k * 0.95, 4.35, 23.36), 0.035, 0.02, 4)
            r.rod('gilt', (cx + s * 8.2 - k * 0.98, 2.47, 23.36), (cx + s * 8.2 - k * 0.76, 2.68, 23.36), 0.05, 0.05, 6)
    r.box('gilt', cx, 5.75, 23.3, 6.6, 0.14, 0.2, 'muro')
    # Mesa del banquete, a la izquierda del pasillo, con bancas; vitrina y cofres a la derecha.
    MZ = 11.7
    r.box('wood', 17.9, 0.82, MZ, 1.5, 0.1, 5.2)
    r.box('sheet', 17.9, 0.885, MZ, 0.6, 0.02, 5.4)
    for z in (MZ - 2.1, MZ, MZ + 2.1):
        r.box('darkwood', 17.9, 0.4, z, 1.1, 0.78, 0.16)
    for x in (16.75, 19.05):
        r.box('wood', x, 0.46, MZ, 0.4, 0.07, 4.8)
        for z in (MZ - 2.1, MZ, MZ + 2.1):
            r.box('darkwood', x, 0.22, z, 0.32, 0.44, 0.12)
    for i in range(5):
        z = MZ - 2.05 + i
        for x in (17.42, 18.38):
            r.cyl('clay', x, 0.87, 0.9, z, 0.14, 0.17, 12)
            r.cyl('gilt', x + (0.05 if x < 17.9 else -0.05), 0.87, 1.03, z + 0.28, 0.03, 0.055, 8)
        if i % 2:
            candle(r, 17.9, 0.9, z, 0.24)
        else:
            r.cyl('wood', 17.9, 0.9, 0.98, z, 0.2, 0.28, 12)
            for k in range(6):
                a = T * k / 6
                r.blob(('flowerRed', 'flowerYellow', 'leaf')[k % 3], 17.9 + math.cos(a) * 0.13, 1.04, z + math.sin(a) * 0.13, 0.08, 0.08, 0.08, 1)
    r.box('wood', 26.2, 0.82, MZ, 1.7, 0.1, 5.2)
    r.box('wine', 26.2, 0.885, MZ, 0.6, 0.02, 5.4)
    for z in (MZ - 2.1, MZ, MZ + 2.1):
        r.box('darkwood', 26.2, 0.4, z, 1.1, 0.78, 0.16)
    for x in (25.05, 27.35):
        r.box('wood', x, 0.46, MZ, 0.4, 0.07, 4.8)
        for z in (MZ - 2.1, MZ, MZ + 2.1):
            r.box('darkwood', x, 0.22, z, 0.32, 0.44, 0.12)
    for i in range(5):
        z = MZ - 2.05 + i
        for x in (25.7, 26.7):
            r.cyl('clay', x, 0.87, 0.9, z, 0.14, 0.17, 12)
        if i % 2 == 0:
            candle(r, 26.2, 0.9, z, 0.24)
        else:
            r.blob('clay', 26.2, 0.98, z, 0.26, 0.11, 0.16)
            r.cyl('gilt', 26.2, 0.875, 0.9, z, 0.32, 0.34, 14)
    for x in (13.3, 30.7):
        for z in (11.7,):
            armor(r, x, z, 'wine' if x < 20 else 'blanket')
    for x in (13.1, 30.9):
        pot(r, x, 0, 22.8, 1.6, 'clay', 'hoja', int(x))
    # --- Cocina (abajo a la izquierda) ---
    r.box('stone', 1.6, 0.5, 9.9, 2.2, 1.0, 2.6)
    r.box('trim', 1.6, 1.04, 9.9, 2.4, 0.1, 2.8)
    r.box('stone', 1.0, 3.3, 9.9, 1.2, 1.6, 2.6, 'muro')
    r.side('stone', [(8.5, 2.5), (11.3, 2.5), (10.9, 3.3), (8.9, 3.3)], 0.5, 2.4, 'muro')
    for i in range(7):
        r.blob('ember', 1.4 + (i % 3) * 0.3, 1.13, 9.2 + i * 0.22, 0.14, 0.09, 0.14, 1)
    r.turned('iron', 1.8, 9.9, [(1.2, 0.2), (1.35, 0.36), (1.65, 0.38), (1.78, 0.3), (1.82, 0.34)], 12)
    r.cyl('flowerYellow', 1.8, 1.74, 1.76, 9.9, 0.28, 0.28, 12)
    r.box('wood', 5.6, 0.84, 6.2, 1.5, 0.12, 3.2)
    for x, z in ((5.0, 4.8), (6.2, 4.8), (5.0, 7.6), (6.2, 7.6)):
        r.box('darkwood', x, 0.4, z, 0.14, 0.78, 0.14)
    r.cyl('wood', 5.5, 0.9, 1.02, 5.3, 0.24, 0.34, 12)
    for k in range(7):
        a = T * k / 7
        r.blob(('flowerRed', 'flowerYellow', 'leaf', 'clay')[k % 4], 5.5 + math.cos(a) * 0.17, 1.07, 5.3 + math.sin(a) * 0.17, 0.09, 0.09, 0.09, 1)
    r.box('wood', 5.6, 0.92, 6.5, 0.6, 0.04, 0.42, turn=8)
    r.box('steel', 5.75, 0.95, 6.5, 0.08, 0.015, 0.34, turn=25)
    for k in range(4):
        r.blob('flowerRed', 5.4 + k * 0.07, 0.98, 6.45 + (k % 2) * 0.1, 0.05, 0.04, 0.05, 1)
    r.turned('clay', 5.8, 7.3, [(0.9, 0.1), (1.02, 0.17), (1.2, 0.14), (1.28, 0.08), (1.34, 0.1)], 12)
    # Alacena con ollas y ristras colgadas.
    for y in (0.95, 1.6, 2.25):
        r.box('wood', 0.75, y, 4.6, 0.5, 0.07, 4.2)
        for i in range(7):
            z = 2.85 + i * 0.58
            m = ('clay', 'gilt', 'iron', 'sheet')[(i + int(y * 3)) % 4]
            r.turned(m, 0.78, z, [(y + 0.04, 0.09), (y + 0.14, 0.15), (y + 0.28, 0.12), (y + 0.34, 0.14)], 10)
    for z in (2.6, 4.6, 6.6):
        r.box('darkwood', 0.75, 1.15, z, 0.5, 2.3, 0.08)
    for x, z, k in ((10.6, 1.7, 1.0), (9.6, 1.5, 0.9), (10.8, 2.8, 0.85)):
        barrel(r, x, z, k)
    for x, z, m in ((8.6, 10.8, 'flowerYellow'), (9.4, 10.9, 'sheet'), (10.3, 10.7, 'clay'), (9.0, 10.1, 'flowerRed')):
        sack(r, x, z, 1.0, m)
    r.box('wood', 3.0, 0.3, 1.6, 1.2, 0.6, 0.9)
    for k in range(9):
        r.blob(('leaf', 'flowerYellow', 'flowerRed')[k % 3], 2.6 + (k % 3) * 0.38, 0.62, 1.3 + (k // 3) * 0.28, 0.17, 0.13, 0.14, 1)
    # --- Cuartel (arriba a la izquierda) ---
    for i, x in enumerate((1.7, 4.3, 6.9)):
        r.box('darkwood', x, 0.32, 21.9, 1.3, 0.2, 2.8)
        for u in (-0.6, 0.6):
            for v in (20.6, 23.2):
                r.box('darkwood', x + u, 0.4 if v < 22 else 0.6, v, 0.12, 0.8 if v < 22 else 1.2, 0.12)
        r.box('sheet', x, 0.5, 21.9, 1.16, 0.18, 2.6)
        r.box(('blanket', 'wine', 'glassGreenCloth')[i], x, 0.61, 21.4, 1.22, 0.08, 1.7)
        r.blob('sheet', x, 0.68, 22.85, 0.42, 0.13, 0.24)
        r.box('wood', x, 0.26, 19.9, 1.0, 0.5, 0.6)
        r.box('iron', x, 0.36, 19.59, 0.14, 0.18, 0.04)
        for u in (-0.35, 0.35):
            r.box('iron', x + u, 0.26, 19.9, 0.07, 0.53, 0.63)
    r.box('darkwood', 10.6, 1.4, 23.2, 2.2, 0.1, 0.16)
    r.box('darkwood', 10.6, 0.2, 23.1, 2.2, 0.2, 0.4)
    for i in range(6):
        spear(r, 9.75 + i * 0.34, 23.1, 2.3)
    armor(r, 1.4, 17.6, 'wine')
    armor(r, 1.4, 15.8, 'blanket')
    r.cyl('burlap', 9.3, 0.9, 1.7, 14.0, 0.3, 0.3, 14)
    r.cyl('wood', 9.3, 0, 2.0, 14.0, 0.07, 0.06, 8)
    r.box('wood', 9.3, 1.45, 14.0, 1.1, 0.09, 0.09)
    r.blob('burlap', 9.3, 1.95, 14.0, 0.2, 0.22, 0.2)
    r.cyl('wood', 4.0, 0.74, 0.82, 14.0, 0.8, 0.8, 16)
    r.cyl('darkwood', 4.0, 0, 0.74, 14.0, 0.22, 0.12, 8)
    for k in range(4):
        a = T * k / 4 + 0.5
        r.cyl('wood', 4.0 + math.cos(a) * 1.2, 0.4, 0.46, 14.0 + math.sin(a) * 1.2, 0.24, 0.24, 10)
        r.cyl('darkwood', 4.0 + math.cos(a) * 1.2, 0, 0.4, 14.0 + math.sin(a) * 1.2, 0.16, 0.1, 8)
        r.cyl('clay', 4.0 + math.cos(a) * 0.5, 0.82, 0.98, 14.0 + math.sin(a) * 0.5, 0.06, 0.075, 8)
    for k in range(6):
        r.box('sheet', 3.85 + (k % 3) * 0.14, 0.835, 15.5 + (k // 3) * 0.18, 0.08, 0.02, 0.15, turn=k * 17)
    # --- Biblioteca (arriba a la derecha) ---
    for i, x in enumerate((33.9, 36.6, 39.3, 42.0)):
        bookshelf(r, x, 23.15, 2.5, 'fondo', 20 + i)
    for i, z in enumerate((14.2, 17.0, 19.8)):
        bookshelf(r, 43.15, z, 2.5, 'der', 40 + i)
    r.box('rugHome', 37.8, 0.012, 17.2, 5.2, 0.024, 4.2)
    r.box('darkwood', 37.8, 0.8, 17.4, 2.6, 0.1, 1.3)
    r.box('leather', 37.8, 0.855, 17.4, 2.0, 0.02, 0.9)
    for u in (-1.05, 1.05):
        r.box('wood', 37.8 + u, 0.4, 17.4, 0.42, 0.76, 1.1)
        for y in (0.25, 0.52):
            r.box('gilt', 37.8 + u, y, 16.83, 0.14, 0.04, 0.05)
    chair(r, 37.8, 18.7, 0, 'darkwood', 'wine')
    for s in (-1, 1):
        r.box('sheet', 37.6 + s * 0.17, 0.9, 17.3, 0.32, 0.05, 0.44)
    for k in range(4):
        r.box(('wine', 'blanket', 'clay', 'glassGreenCloth')[k], 38.7, 0.9 + k * 0.07, 17.6, 0.36, 0.065, 0.26, turn=k * 9 - 12)
    candle(r, 36.9, 0.86, 17.7, 0.24, 1.2)
    # Globo del istmo sobre pie.
    r.turned('darkwood', 34.2, 14.4, [(0, 0.34), (0.08, 0.34), (0.12, 0.08), (0.75, 0.07), (0.82, 0.16)], 10)
    r.blob('blanket', 34.2, 1.3, 14.4, 0.46, 0.46, 0.46, 3)
    for k in range(6):
        a = k * 1.1
        r.blob('leaf', 34.2 + math.cos(a) * 0.36, 1.3 + math.sin(k * 2.1) * 0.2, 14.4 + math.sin(a) * 0.36, 0.17, 0.15, 0.17, 1)
    r.arch('gilt', 34.2, 1.3, 14.38, 14.42, 0.5, 0.05, 24, a1=T)
    # --- Sala del consejo (abajo a la derecha) ---
    r.box('rugHome', 37.8, 0.012, 5.6, 6.4, 0.024, 5.4)
    r.box('darkwood', 37.8, 0.84, 5.6, 4.2, 0.12, 2.6)
    for x in (36.2, 39.4):
        for z in (4.7, 6.5):
            r.turned('darkwood', x, z, [(0, 0.12), (0.3, 0.07), (0.5, 0.13), (0.78, 0.09)], 8)
    # Mapa en relieve del istmo: dos mares y una faja de tierra en S.
    r.box('water', 37.8, 0.92, 5.6, 3.7, 0.04, 2.1)
    r.box('gilt', 37.8, 0.91, 5.6, 3.85, 0.035, 2.25)
    for i in range(26):
        u = i / 25
        x, z = 36.2 + u * 3.2, 5.6 + math.sin(u * T * 0.95) * 0.42
        r.blob('leaf' if i % 3 else 'clay', x, 0.94, z, 0.17, 0.06 + 0.05 * math.sin(u * 9) ** 2, 0.24, 1)
    for x, z, m in ((36.7, 5.9, 'flowerRed'), (37.7, 5.75, 'flowerYellow'), (38.6, 5.2, 'flowerRed')):
        r.cyl(m, x, 1.0, 1.22, z, 0.012, 0.012, 4)
        r.slab(m, [(x, 1.22), (x + 0.13, 1.17), (x, 1.12)], z - 0.01, z + 0.01)
    for x, z, a in ((36.6, 7.6, 0), (39.0, 7.6, 0), (36.6, 3.6, 180), (39.0, 3.6, 180), (34.9, 5.6, 90), (40.7, 5.6, -90)):
        chair(r, x, z, a, 'darkwood', 'blanket')
    for i, z in enumerate((2.6, 8.6)):
        framedz(r, 43.4, 2.7, z, 1.9, 1.4, ('blanket', 'glassGreenCloth')[i])
    r.box('wood', 42.9, 0.5, 5.6, 0.9, 1.0, 2.6)
    r.box('darkwood', 42.9, 1.04, 5.6, 1.0, 0.08, 2.8)
    pot(r, 42.9, 1.08, 5.0, 0.7, 'gilt', 'flor', 11)
    for k in range(5):
        r.rod('sheet', (42.6, 1.13 + (k // 3) * 0.09, 5.8 + (k % 3) * 0.12), (43.2, 1.13 + (k // 3) * 0.09, 5.85 + (k % 3) * 0.12), 0.045, 0.045, 8)
    for x in (33.4, 42.8):
        pot(r, x, 0, 1.5, 1.4, 'clay', 'hoja', int(x))
    for x, z in ((33.2, 10.7), (42.8, 10.7)):
        candelabrum(r, x, z, 1.6)
    # Ventanas altas del fondo y de los costados.
    for x in (3.0, 9.2):
        window(r, x, 3.4, D - t - 0.03, 1.2, 1.5, ('glassAmber', 'lamp'), 'x')
    for z in (4.6, 17.8):
        window(r, t + 0.03, 3.9, z, 1.2, 1.3, ('glassAmber', 'lamp'), 'z')
    r.write('castillo_interior.glb')


def framedz(r, x, y, z, w, h, inner):
    """Cuadro en la pared derecha (mira a −x): cerro y sol pintados."""
    r.box(inner, x, y, z, 0.05, h, w)
    r.side('leaf', [(z - w / 2, y - h / 2), (z + w / 2, y - h / 2), (z + w / 2, y - 0.1), (z + 0.2, y + 0.2), (z - 0.2, y - 0.15), (z - w / 2, y + 0.05)], x - 0.045, x - 0.03)
    r.side('flowerYellow', [(z - 0.4 + math.cos(T * i / 12) * 0.16, y + 0.4 + math.sin(T * i / 12) * 0.16) for i in range(12)], x - 0.045, x - 0.03)
    for s in (-1, 1):
        r.box('gilt', x - 0.03, y, z + s * (w / 2 + 0.05), 0.12, h + 0.22, 0.12)
        r.box('gilt', x - 0.03, y + s * (h / 2 + 0.05), z, 0.12, 0.12, w + 0.1)


if __name__ == '__main__':
    iglesia()
    castillo()
