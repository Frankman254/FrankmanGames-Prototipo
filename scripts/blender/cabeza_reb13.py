"""REB-13 — ojos, cejas y peinados propios sobre la cabeza anime de los héroes (Claude, 2026-12-06).

Creador 2026-12-04 (REB-13): «Caras masculina y femenina que se distingan, peinados sin huecos
ni penetraciones y cejas y ojos reales en el modelo». Provisional hasta que lo apruebe.

Se aplica después de `cabeza_anime.poner_cabeza_anime` (la cara de la Diablica, que el creador
quiere para las heroínas, y su versión masculinizada), sin tocar la forma de la cara:

- **Ojos** (`Ojos`): el iris pintado de la textura pasa a una pieza fina pegada a la cara con su
  propia textura gris (la luz y la pupila pintadas) y material `:eyes`, así el motor la tiñe con
  el color de ojos elegido. Los brillos blancos y el blanco del ojo siguen en la cara.
- **Cejas** (`Ceja_natural|thick|thin|arched`): las cejas pintadas se borran de la textura y
  cada estilo es una pieza pegada a la frente con su forma dibujada (máscara alfa) y material
  `:hair`, del color del pelo. Las de hombre son rectas, bajas y gruesas; las de mujer, finas
  y arqueadas.
- **Peinados** (`Pelo_short|long|bun`): mallas cerradas hechas aquí (casquete que sigue el
  cráneo + mechones), unidas por vóxel, sin nada por dentro de la cara y con holgura sobre la
  piel. Distintos para hombre y mujer. Rígidos a la cabeza; lo que cuelga del largo, en la
  cadena `fis_pelo_*` (física secundaria del motor).

Todo lo que se dibuja (formas de cejas, mechones, holguras) es propio. Cifras: PROPUESTA.
"""
import importlib.util
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

AQUI = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('fg_bicho', os.path.join(AQUI, 'fg_bicho.py'))
FB = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(FB)

V = Vector
TRI_PELO = {'short': 1100, 'long': 1600, 'bun': 1400}   # PROPUESTA
VOXEL = 0.0024                 # unión de casquete y mechones
HOLGURA = 0.0018               # pelo sobre la piel de la cara (m)
TEX_OJO = 192  # px por ojo (baldosa de 6,6 cm)
OJO_DEFECTO = tuple(((int('3a2416'[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4))  # base.eyes, lineal
TEX_CEJA = (640, 208)

# Cejas: (dentro, fuera) en x (m, desde el centro); base sobre el centro del ojo; arco; grosor
# (dentro, pico, fuera). Medidas sobre la cara pintada (ojos a ±0,033 m). PROPUESTA.
CEJAS = {
    'h': {
        'natural': dict(x=(0.010, 0.068), z=(0.026, 0.031), arco=0.003, pico=0.62, g=(0.0050, 0.0046, 0.0022), caida=0.0),
        'thick':   dict(x=(0.009, 0.070), z=(0.025, 0.030), arco=0.002, pico=0.60, g=(0.0072, 0.0066, 0.0032), caida=0.0),
        'thin':    dict(x=(0.012, 0.066), z=(0.027, 0.032), arco=0.003, pico=0.62, g=(0.0030, 0.0028, 0.0013), caida=0.0),
        'arched':  dict(x=(0.010, 0.068), z=(0.025, 0.030), arco=0.008, pico=0.58, g=(0.0050, 0.0044, 0.0020), caida=0.004),
    },
    'm': {
        'natural': dict(x=(0.014, 0.066), z=(0.028, 0.030), arco=0.007, pico=0.55, g=(0.0034, 0.0030, 0.0012), caida=0.003),
        'thick':   dict(x=(0.013, 0.067), z=(0.027, 0.029), arco=0.006, pico=0.55, g=(0.0050, 0.0044, 0.0018), caida=0.003),
        'thin':    dict(x=(0.016, 0.064), z=(0.029, 0.031), arco=0.008, pico=0.55, g=(0.0020, 0.0019, 0.0009), caida=0.003),
        'arched':  dict(x=(0.014, 0.066), z=(0.028, 0.029), arco=0.012, pico=0.50, g=(0.0034, 0.0030, 0.0012), caida=0.006),
    },
}


def ss(e0, e1, x):
    return FB.ss(e0, e1, x)


# ------------------------------------------------------------------ la cabeza
class Cabeza:
    """Cara_0 en mundo: BVH, UV y textura; puntos de referencia (pupilas, frente, cráneo)."""

    def __init__(self, cara):
        bpy.context.view_layer.update()
        self.cara = cara
        me = cara.data
        mw = cara.matrix_world
        me.calc_loop_triangles()
        self.vs = [mw @ v.co for v in me.vertices]
        self.co = np.array([tuple(v) for v in self.vs])
        self.tris = list(me.loop_triangles)
        self.bvh = BVHTree.FromPolygons(self.vs, [tuple(t.vertices) for t in self.tris])
        self.uv = me.uv_layers.active.data
        self.mat = me.materials[0]
        self.nodo = next(n for n in self.mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image
                         and not n.image.name.endswith('_mr'))
        im = self.nodo.image
        self.W, self.H = im.size
        self.px = np.array(im.pixels[:], np.float32).reshape(self.H, self.W, 4)
        self.top = self.co[:, 2].max()
        self._pupilas()
        z = self.ojo_z
        cr = self.co[self.co[:, 2] > z - 0.01]
        self.c = V((0.0, (cr[:, 1].min() + cr[:, 1].max()) / 2, z + 0.004))
        self.frente_y = cr[:, 1].min()
        # el cráneo sin orejas (los rayos del casquete no deben subirse a ellas)
        sin_orejas = []
        for t in self.tris:
            m = sum((self.vs[k] for k in t.vertices), V()) / 3
            if abs(m.x) > 0.071 and -0.06 < m.z - z < 0.035:
                continue
            sin_orejas.append(tuple(t.vertices))
        self.bvh_craneo = BVHTree.FromPolygons(self.vs, sin_orejas)

    # -- muestreo de la textura vista de frente
    def golpe(self, x, z, y0=-1.0):
        hit, n, i, _ = self.bvh.ray_cast(V((x, y0, z)), V((0, 1, 0)))
        return hit, n, i

    def color_en(self, hit, i):
        t = self.tris[i]
        a, b, c = (self.vs[k] for k in t.vertices)
        u = [V((*self.uv[l].uv, 0)) for l in t.loops]
        q = barycentric_transform(hit, a, b, c, u[0], u[1], u[2])
        fx, fy = (q.x % 1) * (self.W - 1), (q.y % 1) * (self.H - 1)
        x0, y0 = int(fx), int(fy)
        x1, y1 = min(x0 + 1, self.W - 1), min(y0 + 1, self.H - 1)
        ax, ay = fx - x0, fy - y0
        p = self.px
        return ((p[y0, x0] * (1 - ax) + p[y0, x1] * ax) * (1 - ay) +
                (p[y1, x0] * (1 - ax) + p[y1, x1] * ax) * ay)[:3]

    def frontal(self, x0, x1, z0, z1, n_x, n_z):
        """Imagen (n_z, n_x, 3) de la textura vista de frente; fila 0 = z1. Y nan si no hay cara."""
        img = np.zeros((n_z, n_x, 3), np.float32)
        ys = np.full((n_z, n_x), np.nan)
        for j in range(n_z):
            z = z1 - (j + 0.5) * (z1 - z0) / n_z
            for i in range(n_x):
                x = x0 + (i + 0.5) * (x1 - x0) / n_x
                hit, _, k = self.golpe(x, z)
                if hit is None:
                    continue
                img[j, i] = self.color_en(hit, k)
                ys[j, i] = hit.y
        return img, ys

    def _pupilas(self):
        """Las pupilas pintadas: lo más oscuro de la franja de los ojos, a cada lado."""
        zc = self.top - 0.115
        img, ys = self.frontal(-0.09, 0.09, zc - 0.06, zc + 0.06, 180, 120)
        lum = img @ np.array([0.299, 0.587, 0.114])
        J, I = np.mgrid[0:120, 0:180]
        X = -0.09 + (I + 0.5) * 0.001
        Z = zc + 0.06 - (J + 0.5) * 0.001
        oscuro = (lum < 0.07) & ~np.isnan(ys)
        self.pupila = {}
        for s in (-1, 1):
            m = oscuro & (np.sign(X) == s) & (np.abs(X) > 0.01)
            self.pupila[s] = V((float(X[m].mean()), 0.0, float(Z[m].mean())))
        self.ojo_z = (self.pupila[-1].z + self.pupila[1].z) / 2
        self.ojo_x = (abs(self.pupila[-1].x) + abs(self.pupila[1].x)) / 2

    # -- cráneo
    def craneo(self, d):
        """Punto de la piel en la dirección `d` desde el centro, visto desde fuera (la cabeza
        lleva geometría por dentro), y su normal; None bajo la mandíbula."""
        d = d.normalized()
        if d.z < -0.55:
            return None, None
        # la malla de la cara tiene algún agujero (coronilla del hombre): el rayo lo cruzaría y
        # daría la cara de enfrente; manda el más lejano de cinco rayos vecinos (~6°)
        a = d.cross(V((0, 0, 1)) if abs(d.z) < 0.95 else V((1, 0, 0))).normalized()
        b = d.cross(a)
        mejor = (None, None, -1.0)
        for e in (V(), a * 0.1, -a * 0.1, b * 0.1, -b * 0.1):
            di = (d + e).normalized()
            hit, n, _, _ = self.bvh_craneo.ray_cast(self.c + di * 0.4, -di, 0.4)
            if hit is not None and (hit - self.c).length > mejor[2] + 1e-6:
                mejor = (hit, n, (hit - self.c).length)
        hit, n, r = mejor
        if hit is None:
            return None, None
        if n.dot(d) < 0:
            n = -n
        return self.c + d * r, n

    def dentro(self, p):
        """Distancia con signo a la piel (negativa: dentro de la cabeza) y normal."""
        q, n, _, d = self.bvh.find_nearest(p)
        if q is None:
            return 1.0, V((0, 0, 1))
        if (q - self.c).dot(n) < 0:  # el sentido de los triángulos no es fiable: hacia fuera
            n = -n
        s = (p - q).dot(n)
        return (d if s >= 0 else -d), n


# ------------------------------------------------------------------ texturas
def _uv_texeles(obj, elegir=None, tol=0.03):
    """Para cada triángulo de `obj`: texeles (x, y) que cubre en su UV y su punto de mundo."""
    me = obj.data
    mw = obj.matrix_world
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    im = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image
              and not n.image.name.endswith('_mr'))
    W, H = im.size
    out_x, out_y, out_p = [], [], []
    for t in me.loop_triangles:
        P = np.array([tuple(mw @ me.vertices[i].co) for i in t.vertices])
        if elegir is not None and not elegir(P.mean(0)):
            continue
        u = np.array([uv[l].uv for l in t.loops]) * [W - 1, H - 1]
        x0, y0 = np.floor(u.min(0)).astype(int)
        x1, y1 = np.ceil(u.max(0)).astype(int) + 1
        gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        (ax, ay), (bx, by), (cx, cy) = u
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9:
            continue
        l1 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
        l2 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
        l3 = 1 - l1 - l2
        ok = (l1 >= -tol) & (l2 >= -tol) & (l3 >= -tol) & (gx >= 0) & (gx < W) & (gy >= 0) & (gy < H)
        if not ok.any():
            continue
        L = np.stack([l1[ok], l2[ok], l3[ok]], 1)
        out_x.append(gx[ok] % W)
        out_y.append(gy[ok] % H)
        out_p.append(L @ P)
    return im, W, H, np.concatenate(out_x), np.concatenate(out_y), np.concatenate(out_p)


def borrar_cejas(cab, hombre):
    """Las cejas pintadas (y, en el hombre, el borde de flequillo pintado) pasan a piel."""
    z0 = cab.ojo_z + 0.019
    z1 = cab.ojo_z + (0.075 if hombre else 0.06)
    fy = cab.frente_y
    im, W, H, gx, gy, P = _uv_texeles(cab.cara, lambda c: c[1] < fy + 0.07 and c[2] > z0 - 0.01, tol=0.25)
    sel = (P[:, 2] > z0) & (P[:, 2] < z1) & (np.abs(P[:, 0]) < 0.088) & (P[:, 1] < fy + 0.06)
    gx, gy, P = gx[sel], gy[sel], P[sel]
    px = np.array(im.pixels[:], np.float32).reshape(H, W, 4)
    rgb = px[gy, gx, :3]
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    piel = np.median(rgb[lum > np.percentile(lum, 55)], axis=0)
    lp = piel @ np.array([0.299, 0.587, 0.114])
    # fuerza: lo que es más oscuro que la piel; suave hacia el borde de abajo (pestañas)
    # y los perfiles claros que dejó la pintura alrededor de la ceja
    f = np.maximum(np.clip((lp - lum) / 0.03, 0, 1), np.clip((lum - lp - 0.012) / 0.03, 0, 1))
    f = f * ss(z0, z0 + 0.004, P[:, 2])
    nuevo = rgb * (1 - f[:, None]) + piel * f[:, None]
    # un poco de suavizado del tono: un pase de mezcla con la piel donde se borró
    px[gy, gx, :3] = nuevo
    copia = im.copy()
    copia.name = im.name + '_reb13'
    copia.pixels.foreach_set(px.ravel())
    copia.pack()
    for n in cab.mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image == im:
            n.image = copia
    cab.px = px
    return copia


# ------------------------------------------------------------------ piezas pegadas a la cara
def _material_alfa(nombre, img, rough=0.5, tono=None):
    """`tono` (rgb lineal): factor de color base por defecto (glTF baseColorFactor), para quien
    no trae tinte en su paleta."""
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Linear'
    if tono is None:
        nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    else:
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(tex.outputs['Color'], mix.inputs['A'])
        mix.inputs['B'].default_value = (*tono, 1.0)
        nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    rnd = nt.nodes.new('ShaderNodeMath')
    rnd.operation = 'ROUND'
    nt.links.new(tex.outputs['Alpha'], rnd.inputs[0])
    nt.links.new(rnd.outputs[0], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = rough
    if hasattr(m, 'surface_render_method'):
        m.surface_render_method = 'DITHERED'
    if hasattr(m, 'blend_method'):
        try:
            m.blend_method = 'CLIP'
        except TypeError:
            pass
    return m


def _imagen(nombre, rgba):
    h, w = rgba.shape[:2]
    im = bpy.data.images.new(nombre, w, h, alpha=True)
    im.pixels.foreach_set(np.clip(rgba, 0, 1).astype(np.float32).ravel())
    im.pack()
    return im


def _parche(cab, nombre, x0, x1, z0, z1, alfa, sobre, uv_rect, mat, sel=None):
    """Copia de los triángulos de la cara que asoman de frente en [x0,x1]×[z0,z1], `sobre` m
    fuera de la piel (sigue la cara tal cual, sin hundirse entre vértices). UV por proyección
    de frente a `uv_rect` (u0, v0, u1, v1) de la imagen; sólo quedan los triángulos que tocan
    algo de `alfa` (n_z, n_x; fila 0 = abajo)."""
    ah, aw = alfa.shape
    u0, v0, u1, v1 = uv_rect

    def uv_de(p):
        return ((p.x - x0) / (x1 - x0), (p.z - z0) / (z1 - z0))

    sx0, sx1, sz0, sz1 = sel or (x0, x1, z0, z1)
    elegidos = []
    for k, t in enumerate(cab.tris):
        P = [cab.vs[i] for i in t.vertices]
        if not any(sx0 <= p.x <= sx1 and sz0 <= p.z <= sz1 for p in P):
            continue
        m = sum(P, V()) / 3
        nrm = (P[1] - P[0]).cross(P[2] - P[0])
        # (el sentido de los triángulos de la cara no es fiable: se mira el valor absoluto)
        if nrm.length < 1e-12 or abs(nrm.normalized().y) < 0.15:
            continue
        # sólo la piel de fuera (la cabeza lleva geometría por dentro)
        # (por vértices: el centro de un triángulo grande puede quedar tras su vecino)
        fuera = 0
        for p in P:
            hit, _, _ = cab.golpe(p.x, p.z)
            fuera += hit is not None and abs(hit.y - p.y) < 0.009
        if fuera < 3:  # lo de dentro de la cabeza queda a varios cm
            continue
        uvs = [uv_de(p) for p in P]
        a0 = int(max(min(u for u, _ in uvs), 0) * aw) - 2
        a1 = int(min(max(u for u, _ in uvs), 1) * aw) + 2
        b0 = int(max(min(v for _, v in uvs), 0) * ah) - 2
        b1 = int(min(max(v for _, v in uvs), 1) * ah) + 2
        if a1 <= max(a0, 0) or b1 <= max(b0, 0) or alfa[max(b0, 0):b1, max(a0, 0):a1].max() < 0.5:
            continue
        elegidos.append(t)
    # normal de vértice: media de las caras elegidas que lo tocan
    nor = {}
    for t in elegidos:
        P = [cab.vs[i] for i in t.vertices]
        n = (P[1] - P[0]).cross(P[2] - P[0]).normalized()
        if n.y > 0:
            n = -n
        for i in t.vertices:
            nor[i] = nor.get(i, V()) + n
    orden = {i: k for k, i in enumerate(nor)}
    # cada vértice sube a la piel más de fuera (en el hombre hay relieve delante de la cara)
    verts = []
    for i in nor:
        p = cab.vs[i].copy()
        hit, _, _ = cab.golpe(p.x, p.z)
        if hit is not None and hit.y < p.y:
            p.y = hit.y
        verts.append(p + nor[i].normalized() * sobre)
    faces = []
    for t in elegidos:
        f = [orden[i] for i in t.vertices]
        P = [cab.vs[i] for i in t.vertices]
        if (P[1] - P[0]).cross(P[2] - P[0]).y > 0:  # que mire hacia fuera (cara única)
            f.reverse()
        faces.append(tuple(f))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    uvl = me.uv_layers.new(name='UVMap')
    for pl in me.polygons:
        for li in pl.loop_indices:
            u, v = uv_de(cab.vs[list(nor)[me.loops[li].vertex_index]])
            uvl.data[li].uv = (u0 + (u1 - u0) * u, v0 + (v1 - v0) * v)
    # de qué vértice de la cara sale cada uno: se liga con sus mismos pesos (sobrevive al unir)
    fu = me.attributes.new('fuente', 'INT', 'POINT')
    fu.data.foreach_set('value', list(nor))
    me.validate()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    for pl in me.polygons:
        pl.use_smooth = True
    return ob


def _desenfocar(a, r=1):
    out = np.zeros_like(a)
    n = 0
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out += np.roll(np.roll(a, dy, 0), dx, 1)
            n += 1
    return out / n


def ojos(cab, pref):
    """Iris teñible: máscara y luz del iris pintado, en una pieza 0,5 mm sobre la cara."""
    N = TEX_OJO
    R = 0.0165
    F = 2 * R                           # la baldosa cubre el doble: los triángulos del borde
    rgba = np.zeros((N, 2 * N, 4), np.float32)
    rects = {}
    for k, s in enumerate((-1, 1)):
        p = cab.pupila[s]
        x0, x1, z0, z1 = p.x - F, p.x + F, p.z - F, p.z + F
        img, ys = cab.frontal(x0, x1, z0, z1, N, N)
        img = img[::-1]                 # fila 0 = abajo (como la UV)
        lum = img @ np.array([0.299, 0.587, 0.114])
        mx, mn = img.max(2), img.min(2)
        sat = (mx - mn) / (mx + 1e-6)
        J, I = np.mgrid[0:N, 0:N]
        d = np.hypot((I + 0.5) / N * 2 * F - F, (J + 0.5) / N * 2 * F - F)
        cand = ((sat > 0.42) & (lum < 0.70)) | (lum < 0.16)
        cand &= d < R * 0.95
        r_iris = np.percentile(d[cand & (d < R * 0.9)], 92) if cand.any() else 0.009
        blanco = (lum > 0.78) & (sat < 0.30)
        piel = (lum > 0.62) & (sat < 0.42)
        m = (d < r_iris + 0.0004) & ~blanco & ~piel & ~np.isnan(ys[::-1])
        a = _desenfocar(m.astype(np.float32), 1)
        a = (a > 0.45).astype(np.float32)
        iris = lum[m & (lum > 0.2)]
        ref = np.median(iris) if iris.size else 0.4
        g = np.clip(lum / ref * 0.78, 0.0, 1.0)
        rgba[:, k * N:(k + 1) * N, :3] = g[..., None]
        rgba[:, k * N:(k + 1) * N, 3] = a
        rects[s] = (x0, x1, z0, z1, a, (k * 0.5, 0.0, k * 0.5 + 0.5, 1.0))
    im = _imagen(f'heroe_{pref}_ojos', rgba)
    mat = _material_alfa(f'heroe_{pref}_ojos:eyes', im, rough=0.25, tono=OJO_DEFECTO)
    partes = []
    for s, (x0, x1, z0, z1, a, rect) in rects.items():
        p = cab.pupila[s]
        partes.append(_parche(cab, f'Ojos_{s}', x0, x1, z0, z1, a, 0.0005, rect, mat,
                              sel=(p.x - R, p.x + R, p.z - R, p.z + R)))
    return _unir(partes, 'Ojos')


def _trazo_ceja(prm, W, H, x0, x1, z0, z1, oz):
    """Alfa de las dos cejas (H, W) en el marco [x0,x1]×[z0,z1]; fila 0 = abajo."""
    xs = x0 + (np.arange(W) + 0.5) / W * (x1 - x0)
    zs = z0 + (np.arange(H) + 0.5) / H * (z1 - z0)
    X, Z = np.meshgrid(np.abs(xs), zs)
    t = np.linspace(0, 1, 60)
    xi, xo = prm['x']
    zi, zo = prm['z']
    cx = xi + (xo - xi) * t
    # arco con el pico en `pico`; la cola cae `caida` al final
    pk = prm['pico']
    arco = prm['arco'] * np.where(t < pk, np.sin(np.pi / 2 * t / pk), np.cos(np.pi / 2 * (t - pk) / (1 - pk)))
    cz = oz + zi + (zo - zi) * t + arco - prm['caida'] * ss(0.75, 1.0, t)
    gi, gp, go = prm['g']
    g = np.where(t < pk, gi + (gp - gi) * t / pk, gp + (go - gp) * ((t - pk) / (1 - pk)) ** 1.3)
    a = np.zeros(X.shape, np.float32)
    for k in range(len(t)):
        d = np.hypot(X - cx[k], (Z - cz[k]) * 1.0)
        a = np.maximum(a, ss(g[k] / 2 + 0.0004, g[k] / 2 - 0.0002, d))
    # el arranque (dentro) se deshace en pelitos: borde menos nítido
    return a


def _rejilla(cab, nombre, x0, x1, z0, z1, alfa, sobre, mat, paso=0.0022):
    """Rejilla fina en [x0,x1]×[z0,z1], cada vértice sobre la piel de más fuera (rayo de frente)
    `sobre` m por su normal; sólo las celdas que tocan `alfa` (fila 0 = abajo). Sirve donde la
    cara tiene relieve delante de sus propios triángulos (frente del hombre)."""
    ah, aw = alfa.shape
    nx = int(round((x1 - x0) / paso))
    nz = int(round((z1 - z0) / paso))
    # máscara de celdas: algo de alfa en la celda o junto a ella
    usar = np.zeros((nz, nx), bool)
    for j in range(nz):
        b0, b1 = int(j / nz * ah) - 2, int((j + 1) / nz * ah) + 2
        for i in range(nx):
            a0, a1 = int(i / nx * aw) - 2, int((i + 1) / nx * aw) + 2
            usar[j, i] = alfa[max(b0, 0):b1, max(a0, 0):a1].max() >= 0.5
    idx, verts, fuente, uvs = {}, [], [], []

    def vert(i, j):
        if (i, j) in idx:
            return idx[(i, j)]
        x = x0 + (x1 - x0) * i / nx
        z = z0 + (z1 - z0) * j / nz
        hit, n, k = cab.golpe(x, z)
        if hit is None:
            return None
        if n.y > 0:
            n = -n
        # envolvente: lo más saliente a ±3 mm en altura (el reborde de la frente del hombre
        # es un filo de pocos mm que la rejilla no resuelve)
        for dz in (-0.003, -0.002, -0.001, 0.001, 0.002, 0.003):
            h2, _, _ = cab.golpe(x, z + dz)
            if h2 is not None and h2.y < hit.y:
                hit = V((hit.x, h2.y, hit.z))
                n = V((n.x * 0.3, -1, n.z * 0.3)).normalized()
        t = cab.tris[k]
        fuente.append(min(t.vertices, key=lambda q: (cab.vs[q] - hit).length))
        verts.append(hit + n * sobre)
        uvs.append((i / nx, j / nz))
        idx[(i, j)] = len(verts) - 1
        return idx[(i, j)]

    faces = []
    for j in range(nz):
        for i in range(nx):
            if not usar[j, i]:
                continue
            q = [vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)]
            if None in q:
                continue
            # x hacia +X, z hacia arriba: visto de frente (-Y) va en sentido antihorario
            faces.append((q[0], q[1], q[2]))
            faces.append((q[0], q[2], q[3]))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    uvl = me.uv_layers.new(name='UVMap')
    for pl in me.polygons:
        for li in pl.loop_indices:
            uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    fu = me.attributes.new('fuente', 'INT', 'POINT')
    fu.data.foreach_set('value', fuente)
    me.validate()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    for pl in me.polygons:
        pl.use_smooth = True
    return ob


def cejas(cab, pref, hombre):
    W, H = TEX_CEJA
    x0, x1 = -0.10, 0.10
    z0, z1 = cab.ojo_z + 0.0, cab.ojo_z + 0.064
    out = []
    for estilo, prm in CEJAS['h' if hombre else 'm'].items():
        a = _trazo_ceja(prm, W, H, x0, x1, z0, z1, cab.ojo_z)
        # un poco más clara en la punta y más oscura en el arranque (lee como pelo)
        xs = np.abs(x0 + (np.arange(W) + 0.5) / W * (x1 - x0))
        g = (0.50 + 0.18 * ss(0.02, 0.07, xs))[None, :].repeat(H, 0)
        rgba = np.dstack([g, g, g, a])
        im = _imagen(f'heroe_{pref}_ceja_{estilo}', rgba)
        mat = _material_alfa(f'heroe_{pref}_ceja_{estilo}:hair', im, rough=0.8)
        ob = _rejilla(cab, f'Ceja_{estilo}', x0, x1, z0, z1, a, 0.0008, mat)
        out.append(ob)
    return out


def _unir(obs, nombre):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = nombre
    o.data.name = nombre
    return o


# ------------------------------------------------------------------ peinados
def _tubo(pts, radios, plano=1.0, arriba=None, seg=7):
    """Malla cerrada (verts, caras) a lo largo de `pts` (lista de Vector). `plano` < 1 aplasta la
    sección en la dirección `arriba` (p. ej. la normal del cráneo: mechón pegado)."""
    n = len(pts)
    verts, faces = [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        up = (arriba[i] if isinstance(arriba, list) else arriba) or V((0, 0, 1))
        s = t.cross(up)
        if s.length < 1e-6:
            s = t.cross(V((1, 0, 0)))
        s.normalize()
        u = s.cross(t).normalized()
        r = radios[i]
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(p + s * (r * math.cos(a)) + u * (r * plano * math.sin(a)))
    for i in range(n - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    c0 = len(verts)
    verts.append(pts[0] - (pts[1] - pts[0]).normalized() * radios[0] * 0.3)
    for k in range(seg):
        faces.append((c0, (k + 1) % seg, k))
    c1 = len(verts)
    verts.append(pts[-1] + (pts[-1] - pts[-2]).normalized() * max(radios[-1], 0.0008))
    last = (n - 1) * seg
    for k in range(seg):
        faces.append((c1, last + k, last + (k + 1) % seg))
    return verts, faces


class Peinado:
    """Casquete que sigue el cráneo + mechones, unido por vóxel."""

    def __init__(self, cab, hombre):
        self.cab = cab
        self.h = hombre
        self.verts, self.faces = [], []
        self.oz = cab.ojo_z
        self.R = (cab.top - cab.c.z)

    def dir(self, az, el):
        """Dirección desde el centro: az en grados (0 = de frente, −Y; + hacia +X), el sobre el
        horizonte."""
        a, e = math.radians(az), math.radians(el)
        return V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))

    def piel(self, az, el):
        hit, n = self.cab.craneo(self.dir(az, el))
        if hit is None:
            return self.cab.c + self.dir(az, el) * self.R, self.dir(az, el)
        return hit, n

    def add(self, vf):
        v, f = vf
        o = len(self.verts)
        self.verts += v
        self.faces += [tuple(i + o for i in q) for q in f]

    # -- casquete: esfera deformada sobre la piel; fuera de la zona de pelo queda hundida
    def casquete(self, linea, grosor, n_az=48, n_el=28):
        """`linea(az)`: altura z (m, relativa al ojo) del nacimiento del pelo; `grosor(az, el)`:
        espesor sobre la piel donde hay pelo."""
        verts, faces = [], []
        els = np.linspace(-80, 89, n_el)
        azs = np.linspace(-180, 180, n_az, endpoint=False)
        for e in els:
            for a in azs:
                p, n = self.piel(a, e)
                d = self.dir(a, e)
                zrel = p.z - self.oz
                k = float(ss(linea(a) - 0.004, linea(a) + 0.008, zrel))
                hondo = self.cab.c + (p - self.cab.c) * 0.55
                fuera = p + d * grosor(a, e)
                borde = p - d * 0.006
                # del pelo al borde (6 mm bajo la piel) y, más abajo, al fondo de la cabeza
                k2 = float(ss(linea(a) - 0.03, linea(a) - 0.004, zrel))
                q = hondo.lerp(borde, k2) if k <= 0 else borde.lerp(fuera, k)
                verts.append(q)
        na = len(azs)
        for j in range(len(els) - 1):
            for i in range(na):
                a, b = j * na + i, j * na + (i + 1) % na
                faces.append((a, b, b + na, a + na))
        top = len(verts)
        verts.append(self.piel(0, 90)[0] + V((0, 0, grosor(0, 90))))
        last = (len(els) - 1) * na
        for i in range(na):
            faces.append((last + i, last + (i + 1) % na, top))
        bot = len(verts)
        verts.append(self.cab.c + V((0, 0, -self.R * 0.6)))
        for i in range(na):
            faces.append(((i + 1) % na, i, bot))
        self.add((verts, faces))

    def pegado(self, az, el0, el1, sobre0, sobre1, r0, r1, plano=0.45, n=9, daz=0.0, fuera=None):
        """Mechón que baja pegado al cráneo de (az, el0) a (az + daz, el1), a `sobre` de la piel.
        `fuera`: tramo libre al final (lista de desplazamientos de mundo desde el último punto)."""
        pts, ups, rs = [], [], []
        for i in range(n):
            t = i / (n - 1)
            p, nn = self.piel(az + daz * t, el0 + (el1 - el0) * t)
            h = sobre0 + (sobre1 - sobre0) * t
            pts.append(p + nn * h)
            ups.append(nn)
            rs.append(r0 + (r1 - r0) * t ** 1.4)
        if fuera:
            base = pts[-1]
            for i, d in enumerate(fuera):
                pts.append(base + V(d))
                ups.append(ups[-1])
                t = (i + 1) / len(fuera)
                # la punta no baja de ~3,4 mm: más fina, el vóxel (2,4 mm) la parte en trozos
                rs.append(r1 * (1 - t) + 0.0034 * t)
        self.add(_tubo(pts, rs, plano, ups))

    def punta(self, az, el, largo, ang, r0, plano=0.55, caida=0.0, giro=0.0, n=6):
        """Mechón en punta que sale del cráneo: `ang` 0 = hacia fuera, 90 = peinado hacia abajo
        pegado; `caida` lo curva hacia abajo al final; `giro` (grados) lo tuerce de lado."""
        p, nn = self.piel(az, el)
        d = self.dir(az, el)
        abajo = (V((0, 0, -1)) - d * d.z)
        if abajo.length < 1e-3:
            abajo = V((0, 1, 0))
        abajo.normalize()
        lado = d.cross(abajo).normalized()
        g = math.radians(giro)
        abajo = (abajo * math.cos(g) + lado * math.sin(g)).normalized()
        a = math.radians(ang)
        eje = (d * math.cos(a) + abajo * math.sin(a)).normalized()
        pts, rs = [], []
        for i in range(n):
            t = i / (n - 1)
            q = p - d * 0.004 + eje * (largo * t) + V((0, 0, -caida * t * t))
            pts.append(q)
            rs.append(r0 * (1 - t) ** 0.9 + 0.0009)
        self.add(_tubo(pts, rs, plano, d))

    def bola(self, c, r, seg=14, anillos=10):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=anillos, radius=1.0)
        for v in bm.verts:
            v.co = V((c.x + v.co.x * r[0], c.y + v.co.y * r[1], c.z + v.co.z * r[2]))
        vs = [v.co.copy() for v in bm.verts]
        fs = [tuple(v.index for v in f.verts) for f in bm.faces]
        bm.free()
        self.add((vs, fs))

    def malla(self, nombre, tris):
        me = bpy.data.meshes.new(nombre)
        me.from_pydata([tuple(v) for v in self.verts], [], self.faces)
        me.validate()
        ob = bpy.data.objects.new(nombre, me)
        bpy.context.scene.collection.objects.link(ob)
        me.remesh_voxel_size = VOXEL
        me.remesh_voxel_adaptivity = 0
        with bpy.context.temp_override(object=ob, active_object=ob):
            bpy.ops.object.voxel_remesh()
        FB.mod(ob, 'SMOOTH', factor=0.5, iterations=3)
        self._sobre_craneo(ob)
        self._limpiar(ob)
        n = FB.ntris(ob)
        if n > tris:
            FB.mod(ob, 'DECIMATE', ratio=tris / n, use_collapse_triangulate=True)
        self._holgura(ob)
        return ob

    def _sobre_craneo(self, ob):
        """Donde hay pelo (por encima del nacimiento), nada se queda bajo la piel: los bultos de
        la cabeza que la rejilla del casquete no ve (coronilla) dejaban el pelo dentro."""
        cab = self.cab
        linea = _linea_h if self.h else _linea_m
        me = ob.data
        for v in me.vertices:
            p = v.co
            az = math.degrees(math.atan2(p.x - cab.c.x, -(p.y - cab.c.y)))
            if p.z - self.oz < linea(az) + 0.012:
                continue
            d, n = cab.dentro(p)
            if -0.010 < d < HOLGURA:
                v.co = p + n * (HOLGURA - d)
        me.update()

    def _limpiar(self, ob):
        """Fuera lo que queda dentro de la cabeza (no se ve) y lo suelto."""
        cab = self.cab
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        hondo = {}
        for v in bm.verts:
            d, _ = cab.dentro(v.co)
            hondo[v] = d < -0.0035
        for f in [f for f in bm.faces if all(hondo[v] for v in f.verts)]:
            bm.faces.remove(f)
        for v in [v for v in bm.verts if not v.link_faces]:
            bm.verts.remove(v)
        # islas diminutas (restos del vóxel)
        bm.verts.ensure_lookup_table()
        vistos = set()
        for v in bm.verts:
            if v in vistos:
                continue
            isla, pila = [], [v]
            vistos.add(v)
            while pila:
                w = pila.pop()
                isla.append(w)
                for e in w.link_edges:
                    o = e.other_vert(w)
                    if o not in vistos:
                        vistos.add(o)
                        pila.append(o)
            if len(isla) < 150:
                for w in isla:
                    bm.verts.remove(w)
        bm.to_mesh(ob.data)
        bm.free()

    def _holgura(self, ob):
        """Donde el pelo pasa por delante de la cara (bajo el nacimiento), al menos HOLGURA."""
        cab = self.cab
        me = ob.data
        for v in me.vertices:
            p = v.co
            if p.z > self.oz + 0.075 or p.y > cab.frente_y + 0.06:
                continue
            d, n = cab.dentro(p)
            if -0.0035 < d < HOLGURA:
                v.co = p + n * (HOLGURA - d)
        me.update()


# -- los peinados (PROPUESTA): az 0 = frente, ±90 = lados, 180 = nuca
def _linea_h(az):
    a = abs(((az + 180) % 360) - 180)
    return float(np.interp(a, [0, 30, 55, 75, 100, 130, 180], [0.066, 0.060, 0.046, 0.014, 0.020, -0.030, -0.060]))


def _linea_m(az):
    a = abs(((az + 180) % 360) - 180)
    return float(np.interp(a, [0, 30, 55, 75, 100, 130, 180], [0.068, 0.062, 0.048, 0.016, 0.020, -0.034, -0.066]))


def _grosor(base, corona):
    def g(az, el):
        return base + (corona - base) * float(ss(10, 70, el))
    return g


def peinado_h(cab, corte):
    P = Peinado(cab, True)
    oz = P.oz
    if corte == 'short':
        # corto de puntas: casquete con volumen y puntas por toda la cabeza
        P.casquete(_linea_h, _grosor(0.007, 0.016))
        for az in range(-160, 181, 40):
            P.punta(az, 62, 0.040, 55, 0.010, caida=0.004, giro=10)
        for az in range(-150, 181, 30):
            P.punta(az + 15, 35, 0.042, 70, 0.011, caida=0.006, giro=-8)
        for az in (-110, -90, 90, 110):
            P.punta(az, 15, 0.034, 80, 0.009, caida=0.004)
        for az in (150, 170, -170, -150):
            P.punta(az, 0, 0.040, 82, 0.010, caida=0.004)
        # flequillo: cinco puntas que bajan por la frente y paran sobre las cejas
        for az, g in ((-26, 14), (-13, 6), (0, -4), (13, -10), (26, -16)):
            P.pegado(az, 50, 31, 0.006, 0.004, 0.009, 0.0035, plano=0.45, daz=g * 0.25,
                     fuera=[(0, -0.003, -0.006), (g * 0.0004, -0.005, -0.012)])
        return P.malla('Pelo_short', TRI_PELO['short'])
    if corte == 'long':
        # melena a la nuca, peinada hacia atrás, con mechones que caen hasta el cuello
        P.casquete(_linea_h, _grosor(0.008, 0.015))
        for az in range(-150, 181, 22):
            el0 = 55
            P.pegado(az, el0, -5, 0.012, 0.010, 0.012, 0.007, plano=0.5, daz=az * 0.05,
                     fuera=[(math.sin(math.radians(az)) * 0.006, 0.010, -0.025),
                            (math.sin(math.radians(az)) * 0.010, 0.016, -0.050)])
        for az, g in ((-34, 12), (-18, 4), (18, -4), (34, -12)):
            P.pegado(az, 55, 34, 0.007, 0.005, 0.009, 0.004, plano=0.45, daz=g * 0.3,
                     fuera=[(g * 0.0006, -0.003, -0.010)])
        for s in (-1, 1):
            P.pegado(s * 78, 40, -18, 0.010, 0.012, 0.009, 0.006, plano=0.55,
                     fuera=[(s * 0.004, -0.002, -0.020)])
        return P.malla('Pelo_long', TRI_PELO['long'])
    # moño alto (atado en la coronilla, hacia atrás) con los lados peinados
    P.casquete(_linea_h, _grosor(0.006, 0.010))
    for az in range(-140, 181, 28):
        P.pegado(az, 0, 70, 0.006, 0.008, 0.009, 0.006, plano=0.45)
    c, _ = P.piel(180, 55)
    d = P.dir(180, 55)
    P.bola(c + d * 0.020, (0.024, 0.022, 0.020))
    P.bola(c + d * 0.040 + V((0, 0.006, 0.006)), (0.018, 0.016, 0.016))
    for az, g in ((-22, 8), (0, 0), (22, -8)):
        P.pegado(az, 52, 36, 0.006, 0.004, 0.008, 0.0035, plano=0.45, daz=g * 0.3,
                 fuera=[(g * 0.0005, -0.003, -0.008)])
    return P.malla('Pelo_bun', TRI_PELO['bun'])


def peinado_m(cab, corte):
    P = Peinado(cab, False)
    if corte == 'short':
        # media melena a la barbilla con flequillo
        P.casquete(_linea_m, _grosor(0.009, 0.016))
        for az in range(-170, 181, 20):
            if abs(az) < 50:
                continue
            P.pegado(az, 55, -20, 0.012, 0.013, 0.013, 0.008, plano=0.5,
                     fuera=[(math.sin(math.radians(az)) * 0.006, -math.cos(math.radians(az)) * 0.004, -0.018)])
        for az, g in ((-30, 10), (-15, 5), (0, 0), (15, -5), (30, -10)):
            P.pegado(az, 52, 33, 0.008, 0.005, 0.010, 0.004, plano=0.45, daz=g * 0.3,
                     fuera=[(g * 0.0004, -0.004, -0.009)])
        return P.malla('Pelo_short', TRI_PELO['short'])
    if corte == 'long':
        # larga y suelta hasta los hombros, por detrás; mechones delante de las orejas
        P.casquete(_linea_m, _grosor(0.009, 0.016))
        for az in range(-160, 181, 20):
            if abs(az) < 60:
                continue
            s = math.sin(math.radians(az))
            P.pegado(az, 55, -10, 0.012, 0.014, 0.013, 0.010, plano=0.5,
                     fuera=[(s * 0.008, 0.012, -0.035), (s * 0.011, 0.022, -0.070),
                            (s * 0.012, 0.030, -0.098)])
        for s in (-1, 1):
            P.pegado(s * 64, 45, -25, 0.010, 0.010, 0.009, 0.006, plano=0.5,
                     fuera=[(s * 0.006, 0.000, -0.026), (s * 0.009, 0.004, -0.046)])
        for az, g in ((-32, 12), (-16, 6), (0, 0), (16, -6), (32, -12)):
            P.pegado(az, 52, 33, 0.008, 0.005, 0.010, 0.004, plano=0.45, daz=g * 0.3,
                     fuera=[(g * 0.0004, -0.004, -0.009)])
        return P.malla('Pelo_long', TRI_PELO['long'])
    # moño alto con flequillo y dos mechones a los lados
    P.casquete(_linea_m, _grosor(0.006, 0.010))
    for az in range(-150, 181, 25):
        P.pegado(az, 0, 72, 0.006, 0.008, 0.010, 0.006, plano=0.45)
    c, _ = P.piel(180, 62)
    d = P.dir(180, 62)
    P.bola(c + d * 0.028, (0.032, 0.030, 0.028))
    P.bola(c + d * 0.012 + V((0, 0, -0.004)), (0.030, 0.020, 0.012))
    for az, g in ((-30, 10), (-15, 5), (0, 0), (15, -5), (30, -10)):
        P.pegado(az, 52, 33, 0.008, 0.005, 0.010, 0.004, plano=0.45, daz=g * 0.3,
                 fuera=[(g * 0.0004, -0.004, -0.009)])
    for s in (-1, 1):
        P.pegado(s * 62, 40, -20, 0.008, 0.008, 0.006, 0.004, plano=0.5,
                 fuera=[(s * 0.003, 0.0, -0.035)])
    return P.malla('Pelo_bun', TRI_PELO['bun'])


def sombrear_pelo(ob, cab):
    """Color por vértice: hondo (junto a la piel) más oscuro, puntas y volumen más claros."""
    co = FB.coords(ob)
    d = np.array([cab.dentro(V(p))[0] for p in co])
    g = 0.58 + 0.42 * ss(0.0, 0.016, d)
    FB.set_col(ob, g)


def _material_pelo(pref):
    m = bpy.data.materials.new(f'heroe_{pref}_pelo:hair')
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.55
    return m


# ------------------------------------------------------------------ pesos
def _hueso_cabeza(arm):
    return next(b.name for b in arm.data.bones if b.name.lower() in ('head', 'cabeza'))


def _ligar(ob, arm, pesos):
    """`pesos`: lista (por vértice) de dict hueso → peso."""
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    grupos = {}
    for i, w in enumerate(pesos):
        for h, x in w.items():
            if x <= 0:
                continue
            if h not in grupos:
                grupos[h] = ob.vertex_groups.new(name=h)
            grupos[h].add([i], float(x), 'REPLACE')
    ob.parent = arm
    ob.matrix_parent_inverse = arm.matrix_world.inverted()
    ob.modifiers.new('arm', 'ARMATURE').object = arm


def ligar_rigido(ob, arm):
    h = _hueso_cabeza(arm)
    _ligar(ob, arm, [{h: 1.0}] * len(ob.data.vertices))


def ligar_largo(ob, arm):
    """Lo que cuelga bajo la nuca sigue la cadena `fis_pelo_*` (física del motor)."""
    h = _hueso_cabeza(arm)
    cadena = sorted([b for b in arm.data.bones if b.name.startswith('fis_pelo_')], key=lambda b: b.name)
    if not cadena:
        return ligar_rigido(ob, arm)
    mw = arm.matrix_world
    zs = [(mw @ b.head_local).z for b in cadena] + [(mw @ cadena[-1].tail_local).z]
    nuca = zs[1]
    pesos = []
    for v in ob.data.vertices:
        p = v.co
        if p.z > nuca or p.y < 0.02:
            pesos.append({h: 1.0})
            continue
        w = {}
        # entre la nuca y abajo, reparto lineal por tramos de la cadena (desde el 2.º hueso)
        for k in range(1, len(cadena)):
            z0, z1 = zs[k], zs[k + 1]
            if p.z <= z0 and p.z > z1 or (k == len(cadena) - 1 and p.z <= z0):
                t = min(1.0, (z0 - p.z) / max(z0 - z1, 1e-4))
                w[cadena[k - 1].name] = 1 - t
                w[cadena[k].name] = t
                break
        cerca = float(ss(nuca, nuca - 0.03, p.z))
        w = {k: x * cerca for k, x in w.items()}
        w[h] = w.get(h, 0) + 1 - cerca
        pesos.append(w)
    _ligar(ob, arm, pesos)


def ligar_como_cara(ob, cara, arm):
    """Pesos del vértice más cercano de la cara (como cabeza_anime._pesos_de)."""
    co = np.array([tuple(cara.matrix_world @ v.co) for v in cara.data.vertices])
    nombres = [g.name for g in cara.vertex_groups]
    pesos = []
    fu = ob.data.attributes.get('fuente')
    fuente = None
    if fu is not None:
        fuente = [0] * len(ob.data.vertices)
        fu.data.foreach_get('value', fuente)
    for v in ob.data.vertices:
        if fuente is not None:
            j = fuente[v.index]
        else:
            j = int(np.argmin(((co - np.array(tuple(v.co))) ** 2).sum(1)))
        pesos.append({nombres[g.group]: g.weight for g in cara.data.vertices[j].groups})
    if fu is not None:
        ob.data.attributes.remove(fu)
    _ligar(ob, arm, pesos)


# ------------------------------------------------------------------ todo
def aplicar(arm, pref, hombre):
    """Sobre la escena del héroe (con `Cara_0` y los `Pelo_*` viejos ligados a `arm`): ojos,
    cejas y peinados nuevos. Devuelve las piezas nuevas."""
    escena = bpy.context.scene.objects
    cara = next(o for o in escena if o.type == 'MESH' and o.name == 'Cara_0')
    for o in [x for x in escena if x.type == 'MESH' and
              (x.name.startswith(('Pelo_', 'Ceja_', 'Ojos')))]:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    cab = Cabeza(cara)
    borrar_cejas(cab, hombre)
    nuevas = []
    o = ojos(cab, pref)
    ligar_como_cara(o, cara, arm)
    nuevas.append(o)
    for o in cejas(cab, pref, hombre):
        ligar_como_cara(o, cara, arm)
        nuevas.append(o)
    m_pelo = _material_pelo(pref)
    hacer = peinado_h if hombre else peinado_m
    for corte in ('short', 'long', 'bun'):
        o = hacer(cab, corte)
        sombrear_pelo(o, cab)
        o.data.materials.clear()
        o.data.materials.append(m_pelo)
        for p in o.data.polygons:
            p.use_smooth = True
        if corte == 'long':
            ligar_largo(o, arm)
        else:
            ligar_rigido(o, arm)
        nuevas.append(o)
    return nuevas
