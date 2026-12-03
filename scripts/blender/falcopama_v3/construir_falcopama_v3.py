# Falcopama v3 (ASSET-FACTORY-02c, creador 2026-12-03): modelada desde cero y simétrica.
# Pedido del creador: «crea la mitad de la falcopama y aplícale espejo para que se replique
# simétricamente»; la v2 (malla generada) tenía buena textura pero forma de garabato.
#
# Método: cada pieza se construye solo en el lado +X (o centrada en x = 0) y lleva un modificador
# Mirror en X que se aplica. El cuerpo es metabolas → vóxel → reducción, cortado por x = 0 y
# reflejado. La cabeza (ASSET-FACTORY-02d, «la forma de un lado de la cara exactamente así y le
# aplicas espejo») se calca al construir del perfil de la lámina del creador (desglose_x2.png):
# silueta y regiones de color → dos láminas de alturas → vóxel → espejo; el ojo es pieza aparte
# con tres tintas planas propias. La imagen solo se lee aquí: no se carga en el juego. Los bordes de color (antifaz, nuca, babero) son cortes por planos, no caras
# sueltas, para que el contorno sea limpio. Las plumas son palas con raquis (cuatro vértices por
# fila) en capas. Color: un material `montura_<region>` por región, sin textura, y un color por
# vértice (COLOR_0) en gris que da oclusión y degradado de pluma sin teñir el tono, así el
# camuflaje del jinete (src/rpg/mountColor.ts) cambia el color sin perder el volumen.
# El esqueleto, los anclajes y los siete clips siguen el rig de la Falcopama original
# (scripts/blender/falcopama/rig_falcopama.py): mismos huesos y mismas poses.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/falcopama_v3/construir_falcopama_v3.py -- [--render]
# Salidas: assets/models/falcopama_v3.glb, arte/blender/falcopama_v3.blend y, con --render,
# láminas en work/claude-assetfactory02/falcopama_v3/.
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
WORK = os.path.join(ROOT, 'work', 'claude-assetfactory02', 'falcopama_v3')
os.makedirs(WORK, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RENDER = '--render' in ARGS
V = Vector
R = math.radians

PALETA = json.load(open(os.path.join(ROOT, 'data', 'art', 'falcopama_v3_variantes.json'), encoding='utf-8'))
BASE = PALETA['variantes'][PALETA['base']]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24


def link(ob):
    scene.collection.objects.link(ob)
    return ob


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def ss(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- materiales
MAT_ORDER = ['plumaje_principal', 'plumaje_secundario', 'mascara_facial', 'pecho_cresta',
             'pico_garras', 'cuero_silla', 'herrajes', 'fijo']
MATS = {}


def material(region):
    if region in MATS:
        return MATS[region]
    name = 'detalle_fijo' if region == 'fijo' else f'montura_{region}'
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    col = (1.0, 1.0, 1.0) if region == 'fijo' else lin(BASE[region])
    bsdf.inputs['Base Color'].default_value = col + (1,)
    bsdf.inputs['Roughness'].default_value = 0.38 if region in ('herrajes', 'fijo') else 0.66
    bsdf.inputs['Metallic'].default_value = 0.55 if region == 'herrajes' else 0.0
    # el color por vértice multiplica el color base (así lo hace también Babylon con COLOR_0)
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1.0
    mx.inputs[6].default_value = col + (1,)
    nt.links.new(vc.outputs['Color'], mx.inputs[7])
    nt.links.new(mx.outputs[2], bsdf.inputs['Base Color'])
    MATS[region] = m
    return m


def new_obj(name, verts, faces, mats, cols):
    """Malla con un material por cara (lista de regiones) y un gris por vértice."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    ob = link(bpy.data.objects.new(name, me))
    regions = sorted(set(mats), key=MAT_ORDER.index)
    for r in regions:
        me.materials.append(material(r))
    for p, r in zip(me.polygons, mats):
        p.material_index = regions.index(r)
    set_gray(ob, cols)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def set_gray(ob, g):
    me = ob.data
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a = me.color_attributes['Col']
    g = np.clip(np.asarray(g, float), 0, 1)
    rgba = np.stack([g, g, g, np.ones_like(g)], 1).astype(np.float32)
    a.data.foreach_set('color', rgba.ravel())


def get_gray(ob):
    a = ob.data.color_attributes['Col']
    c = np.empty(len(a.data) * 4, np.float32)
    a.data.foreach_get('color', c)
    return c.reshape(-1, 4)[:, 0].astype(float)


def coords(ob):
    co = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get('co', co)
    return co.reshape(-1, 3).astype(float)


def espejo(ob, centro):
    """La mitad +X se replica en −X. Las piezas centradas se cortan antes por x = 0."""
    if centro:
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0),
                               clear_inner=True)
        for v in bm.verts:
            if abs(v.co.x) < 1e-4:
                v.co.x = 0.0
        bm.to_mesh(ob.data)
        bm.free()
    m = ob.modifiers.new('Espejo', 'MIRROR')
    m.use_axis = (True, False, False)
    m.use_clip = centro
    m.use_mirror_merge = centro
    m.merge_threshold = 0.0015
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


# ---------------------------------------------------------------- pluma (pala con raquis)
def vane(name, root, d, n, L, W, rows=9, bend=0.0, split=None, tip_region='plumaje_secundario',
         region='plumaje_principal', thick=0.30, root_w=0.40, belly=0.55, sweep=0.0):
    """Pluma estilizada: fila de 4 vértices (borde, raquis alto, borde, raquis bajo) y punta.
    d: dirección; n: normal de la cara visible; bend: curva hacia n (fracción de L);
    sweep: curva lateral (hacia `side`); split: desde qué t la pluma toma tip_region."""
    d = V(d).normalized()
    n = V(n)
    side = d.cross(n).normalized()
    n = side.cross(d).normalized()
    root = V(root)
    verts, faces, mats, cols = [], [], [], []
    ts = [i / rows for i in range(rows)]

    def width(t):
        if t < belly:
            return W * (root_w + (1 - root_w) * math.sin(math.pi / 2 * t / belly))
        return W * max(math.cos(math.pi / 2 * (t - belly) / (1 - belly)), 0.0) ** 0.75

    for t in ts:
        c = root + d * (L * t) + n * (bend * L * t * t) + side * (sweep * L * t * t)
        w = width(t)
        h = thick * w
        verts += [c - side * w, c + n * h, c + side * w, c - n * h * 0.45]
        fade = 0.80 + 0.20 * min(t / 0.45, 1.0)
        cols += [0.78 * fade, 1.0 * fade, 0.78 * fade, 0.70 * fade]
    tip = root + d * L + n * (bend * L) + side * (sweep * L)
    verts.append(tip)
    cols.append(0.85)
    ti = len(verts) - 1

    def reg(t):
        return tip_region if split is not None and t >= split else region

    for i in range(rows - 1):
        a, b = 4 * i, 4 * (i + 1)
        r = reg((ts[i] + ts[i + 1]) / 2)
        for k in range(4):
            faces.append((a + k, a + (k + 1) % 4, b + (k + 1) % 4, b + k))
            mats.append(r)
    a = 4 * (rows - 1)
    for k in range(4):
        faces.append((a + k, a + (k + 1) % 4, ti))
        mats.append(reg(1.0))
    faces.append((3, 2, 1, 0))
    mats.append(region)
    ob = new_obj(name, verts, faces, mats, cols)
    ob['bone_h'], ob['bone_t'] = tuple(root), tuple(tip)
    return ob


def tube(name, pts, radii, region, seg=10, flat=1.0, up=V((0, 0, 1)), cap_tip=True, gray=None):
    """Tubo cerrado por secciones (pico, dedos, tarsos, correas)."""
    pts = [V(p) for p in pts]
    n = len(pts)
    verts, faces, cols = [], [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        s = t.cross(up)
        if s.length < 1e-6:
            s = t.cross(V((0, 1, 0)))
        s.normalize()
        u = s.cross(t).normalized()
        r = radii[i]
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(p + s * (r * math.cos(a)) + u * (r * flat * math.sin(a)))
            cols.append(gray[i] if gray else 0.8 + 0.2 * max(math.sin(a), 0))
    for i in range(n - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    c0 = len(verts)
    verts.append(pts[0]); cols.append(0.7)
    for k in range(seg):
        faces.append((c0, (k + 1) % seg, k))
    c1 = len(verts)
    verts.append(pts[-1] + (pts[-1] - pts[-2]).normalized() * (radii[-1] * 0.6 if cap_tip else 0))
    cols.append(0.9)
    last = (n - 1) * seg
    for k in range(seg):
        faces.append((c1, last + k, last + (k + 1) % seg))
    return new_obj(name, verts, faces, [region] * len(faces), cols)


def ellipsoid(name, c, r, region, rot=(0, 0, 0), seg=16, rings=10, gray=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    M = Matrix.Translation(V(c)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal(V(r)).to_4x4()
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.data.materials.append(material(region))
    for p in me.polygons:
        p.use_smooth = True
    co = coords(ob)
    set_gray(ob, gray(co) if gray else np.full(len(co), 0.95))
    return ob


# ---------------------------------------------------------------- 1. cuerpo y cabeza (una sola piel)
H = V((0, -0.60, 1.30))          # centro de la cabeza
B = V((0, 0.16, 0.98))           # centro del cuerpo
SHOULDER = V((0.42, -0.04, 1.18))


class Meta:
    def __init__(self, name, res=0.02):
        self.mb = bpy.data.metaballs.new(name)
        self.mb.resolution = self.mb.render_resolution = res
        self.mb.threshold = 0.6
        self.obj = link(bpy.data.objects.new(name, self.mb))

    def ell(self, c, rx, ry, rz, rot=(0, 0, 0)):
        e = self.mb.elements.new(type='ELLIPSOID')
        e.co, e.radius, e.stiffness = V(c), 1.19, 2.0
        e.size_x, e.size_y, e.size_z = rx, ry, rz
        e.rotation = Euler(rot).to_quaternion()

    def mesh(self, name, voxel):
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(self.obj.evaluated_get(dg))
        ob = link(bpy.data.objects.new(name, me))
        bpy.data.objects.remove(self.obj)
        me.remesh_voxel_size = voxel
        me.remesh_voxel_adaptivity = 0
        with bpy.context.temp_override(object=ob, active_object=ob):
            bpy.ops.object.voxel_remesh()
        return ob


def build_cuerpo():
    m = Meta('cuerpo_meta')
    m.ell(tuple(B), 0.50, 0.64, 0.47)                                   # tronco (huevo)
    m.ell((0, -0.18, 0.88), 0.44, 0.36, 0.44)                           # pecho abombado
    m.ell((0, 0.02, 0.62), 0.38, 0.42, 0.26)                            # vientre
    m.ell((0, 0.66, 0.96), 0.28, 0.26, 0.22, rot=(R(-15), 0, 0))        # rabadilla
    m.ell((0, -0.42, 1.10), 0.32, 0.26, 0.28)                           # cuello corto y ancho
    # la cabeza es pieza aparte, calcada de la lámina (build_cabeza)
    for s in (-1, 1):
        m.ell((0.24 * s, -0.02, 0.46), 0.19, 0.21, 0.20)                # muslos
    ob = m.mesh('cuerpo', 0.012)
    for _ in range(2):
        sm = ob.modifiers.new('suave', 'SMOOTH')
        sm.factor, sm.iterations = 0.5, 4
        with bpy.context.temp_override(object=ob, active_object=ob):
            bpy.ops.object.modifier_apply(modifier=sm.name)
    dec = ob.modifiers.new('reducir', 'DECIMATE')
    dec.ratio = 3900 / sum(len(p.vertices) - 2 for p in ob.data.polygons)
    dec.use_symmetry, dec.symmetry_axis = True, 'X'
    dec.use_collapse_triangulate = True
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=dec.name)
    return ob


# Planos de color: antifaz (banda del ojo a la nuca), nuca y babero. Cada uno corta la malla por
# un plano, así el borde es una línea limpia y no una escalera de caras.
def rel(p):
    return V(p) - H


MASK_UP = (H + V((0, 0, 0.095)), V((0, -0.17, 1)).normalized())     # bajo este plano
MASK_LO = (H + V((0, 0, -0.125)), V((0, -0.12, 1)).normalized())    # sobre este plano
MASK_FR = (H + V((0, -0.44, 0)), V((0, 1, 0.35)).normalized())       # detrás de este plano
NAPE = (H + V((0, 0.20, 0)), V((0, 1, -0.25)).normalized())          # detrás: nuca turquesa
BIB = (V((0, -0.02, 1.02)), V((0, -0.75, -0.66)).normalized())       # delante-abajo: babero crema


def side_of(plane, p):
    return (V(p) - plane[0]).dot(plane[1])


def in_head(p):
    r = rel(p)
    return (r.x / 0.58) ** 2 + (r.y / 0.58) ** 2 + (r.z / 0.54) ** 2 < 1.0 and p.z > 1.02


def region_cuerpo(p):
    if in_head(p):
        if side_of(MASK_UP, p) < 0 and side_of(MASK_LO, p) > 0 and side_of(MASK_FR, p) > 0:
            return 'mascara_facial'
        if side_of(NAPE, p) > 0:
            return 'plumaje_secundario'
        return 'plumaje_principal'
    return 'plumaje_principal' if side_of(BIB, p) > 0 else 'plumaje_secundario'


def color_cuerpo(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for plane, head_only in ((MASK_UP, True), (MASK_LO, True), (MASK_FR, True), (NAPE, True),
                             (BIB, False)):
        if head_only:
            fs = [f for f in bm.faces if in_head(f.calc_center_median())]
        else:
            fs = [f for f in bm.faces if not in_head(f.calc_center_median())]
        es = list({e for f in fs for e in f.edges})
        vs = list({v for f in fs for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=vs + es + fs, dist=1e-5, plane_co=plane[0], plane_no=plane[1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(ob.data)
    bm.free()
    regs = [region_cuerpo(ob.matrix_world @ p.center) for p in ob.data.polygons]
    order = sorted(set(regs), key=MAT_ORDER.index)
    ob.data.materials.clear()
    for r in order:
        ob.data.materials.append(material(r))
    for p, r in zip(ob.data.polygons, regs):
        p.material_index = order.index(r)
        p.use_smooth = True
    co = coords(ob)
    up = ss(0.3, 1.6, co[:, 2])
    set_gray(ob, 0.80 + 0.20 * up)


def set_gray_rgb(ob, rgb):
    me = ob.data
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a = me.color_attributes['Col']
    rgba = np.tile(np.array(lin_rgb(rgb) + (1.0,), np.float32), len(me.vertices))
    a.data.foreach_set('color', rgba)


def lin_rgb(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ---------------------------------------------------------------- 2. cabeza calcada de la lámina del creador
# Pedido del creador (2026-12-03): «haz con las referencias la forma de un lado de la cara
# exactamente así y le aplicas espejo». Se lee la cabeza de perfil del desglose de la lámina
# (solo como medida, en tiempo de construcción; la imagen no entra en el .blend ni en el GLB):
# su silueta da el contorno de media cabeza, la distancia al borde da el grosor (redondo en el
# cráneo, fino en las púas) y sus manchas de color dan las regiones. El ojo y el párpado oscuro
# toman su color de la lámina en el color por vértice (detalle_fijo, no se tiñe).
REF_DESGLOSE = os.path.join(ROOT, 'work', 'claude-assetfactory02', 'ref', 'falcolomba', 'desglose_x2.png')
CARA_CROP = (0, 30, 200, 265)        # x0, y0, x1, y1 en el desglose: la cabeza de perfil
CARA_NUCLEO = (89.0, 134.0)          # píxel más hondo de la silueta (centro del cráneo)
CARA_OJO = (90.0, 155.0, 27.0, 26.0)  # centro y radios del ojo con su párpado
CARA_ESCALA = 0.0062                 # metros por píxel de la lámina
CARA_GIRO = R(22)                    # baja la cresta y sube el pico respecto al dibujo
CARA_CENTRO = V((0, -0.56, 1.38))    # dónde cae el centro del cráneo
CARA_ANCHO = 0.40                    # semiancho del cráneo
CARA_TRIS = 2900


def _shift(a, dy, dx, fill=False):
    out = np.full_like(a, fill)
    h, w = a.shape[:2]
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = \
        a[max(-dy, 0):h + min(-dy, 0), max(-dx, 0):w + min(-dx, 0)]
    return out


def _dilate(a):
    return a | _shift(a, 1, 0) | _shift(a, -1, 0) | _shift(a, 0, 1) | _shift(a, 0, -1)


def _grow(seed, within):
    cur = seed & within
    while True:
        nxt = _dilate(cur) & within
        if nxt.sum() == cur.sum():
            return cur
        cur = nxt


def _blur(a, sig):
    r = int(3 * sig) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2)
    k /= k.sum()
    pad = np.pad(a, [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2), mode='edge')
    tmp = sum(k[i] * pad[i:i + a.shape[0]] for i in range(2 * r + 1))
    return sum(k[i] * tmp[:, i:i + a.shape[1]] for i in range(2 * r + 1))


def _nearest_dist(pts, targets):
    out = np.empty(len(pts))
    for i in range(0, len(pts), 4000):
        d = ((pts[i:i + 4000, None, :] - targets[None, :, :]) ** 2).sum(2)
        out[i:i + 4000] = np.sqrt(d.min(1))
    return out


def _bilinear(a, u, v):
    h, w = a.shape[:2]
    u = np.clip(u, 0, w - 1.001)
    v = np.clip(v, 0, h - 1.001)
    u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - u0, v - v0
    if a.ndim == 3:
        fu, fv = fu[:, None], fv[:, None]
    return (a[v0, u0] * (1 - fu) * (1 - fv) + a[v0, u0 + 1] * fu * (1 - fv) +
            a[v0 + 1, u0] * (1 - fu) * fv + a[v0 + 1, u0 + 1] * fu * fv)


def leer_cara():
    """Silueta, distancia con signo, regiones y color de la cabeza de perfil de la lámina."""
    img = bpy.data.images.load(REF_DESGLOSE)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)                       # no se guarda ni se exporta
    px = px.reshape(h, w, 4)[::-1, :, :3].astype(float)   # fila 0 = arriba, valores sRGB
    x0, y0, x1, y1 = CARA_CROP
    c = px[y0:y1, x0:x1]
    bg = np.median(np.concatenate([c[0], c[-1], c[:, 0], c[:, -1]]), axis=0)
    fg = np.linalg.norm(c - bg, axis=2) > 0.09
    border = np.zeros_like(fg)
    border[0] = border[-1] = True
    border[:, 0] = border[:, -1] = True
    fondo = _grow(border & ~fg, ~fg)
    m = ~fondo
    nu, nv = int(CARA_NUCLEO[0]), int(CARA_NUCLEO[1])
    seed = np.zeros_like(m)
    seed[nv, nu] = True
    m = _grow(seed, m)                                # solo la pieza que contiene el cráneo
    er = m & _shift(m, 1, 0) & _shift(m, -1, 0) & _shift(m, 0, 1) & _shift(m, 0, -1)
    m = _dilate(er) & m                               # apertura: fuera motas sueltas
    # distancia con signo al contorno (en píxeles), por fuerza bruta contra el borde
    vv, uu = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    P = np.stack([uu.ravel(), vv.ravel()], 1).astype(float)
    edge_out = ~m & _dilate(m)
    edge_in = m & _dilate(~m)
    sd = np.zeros(m.size)
    ins = m.ravel()
    sd[ins] = _nearest_dist(P[ins], P[edge_out.ravel()]) - 0.5
    sd[~ins] = -(_nearest_dist(P[~ins], P[edge_in.ravel()]) - 0.5)
    sd = sd.reshape(m.shape)
    # regiones: crema, turquesa, pico; el ojo (con su párpado) va aparte con su color
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    mx, mn = c.max(2), c.min(2)
    sat = (mx - mn) / (mx + 1e-6)
    hue = np.zeros_like(mx)
    dlt = mx - mn + 1e-6
    hr = (mx == r)
    hg = (mx == g) & ~hr
    hb = ~hr & ~hg
    hue[hr] = ((g - b)[hr] / dlt[hr]) % 6
    hue[hg] = (b - r)[hg] / dlt[hg] + 2
    hue[hb] = (r - g)[hb] / dlt[hb] + 4
    hue /= 6
    lab = np.zeros(m.shape, int)
    lab[(mx > 0.55) & (sat < 0.4)] = 1                                  # crema
    teal = ((g - r) > 0.08) & ((b - r) > 0.05)
    lab[teal] = 2                                                       # turquesa
    lab[(hue > 0.04) & (hue < 0.17) & (sat > 0.45) & (mx > 0.45)] = 3   # pico
    eu, ev, er_u, er_v = CARA_OJO
    ojo = (((uu - eu) / er_u) ** 2 + ((vv - ev) / er_v) ** 2 < 1) & ~teal & m
    ojo = _grow(ojo, ojo)
    lab[ojo] = 4
    lab[~m] = 0
    for _ in range(80):                                                 # las líneas toman la región vecina
        hole = lab == 0
        if not hole.any():
            break
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nb = _shift(lab, dy, dx, 0)
            take = hole & (nb > 0) & (nb != 4)
            lab[take] = nb[take]
            hole &= ~take
    # bordes de región suaves: argmax de cada región desenfocada (sin escalones de píxel)
    soft = np.stack([_blur((lab == k).astype(float), 1.6) for k in (1, 2, 3, 4)], 2)
    lab_s = soft.argmax(2) + 1
    lab_s[ojo] = 4
    lab_s[~ojo & (lab_s == 4)] = lab[~ojo & (lab_s == 4)]
    lab_s[lab_s == 0] = 1
    soft /= soft.sum(2, keepdims=True) + 1e-9
    return dict(m=m, sd=sd, lab=lab_s, soft=soft, rgb=_blur(c, 0.6), ojo=ojo)


def _a_modelo(u, v):
    Y0 = (u - CARA_NUCLEO[0]) * CARA_ESCALA
    Z0 = -(v - CARA_NUCLEO[1]) * CARA_ESCALA
    cg, sg = math.cos(CARA_GIRO), math.sin(CARA_GIRO)
    return CARA_CENTRO.y + Y0 * cg + Z0 * sg, CARA_CENTRO.z - Y0 * sg + Z0 * cg


def _a_lamina(y, z):
    Y, Z = y - CARA_CENTRO.y, z - CARA_CENTRO.z
    cg, sg = math.cos(CARA_GIRO), math.sin(CARA_GIRO)
    Y0, Z0 = cg * Y - sg * Z, sg * Y + cg * Z
    return Y0 / CARA_ESCALA + CARA_NUCLEO[0], -Z0 / CARA_ESCALA + CARA_NUCLEO[1]


CARA_REG = {1: 'plumaje_principal', 2: 'plumaje_secundario', 3: 'pico_garras', 4: 'fijo'}


def build_cabeza():
    L = leer_cara()
    sd = L['sd']
    rmax = sd.max()
    # escala local: grande en el cráneo, pequeña en las púas (así las púas salen finas)
    loc = np.clip(_blur(np.maximum(sd, 0), 9.0) * 2.2, 5.0, rmax)
    pico = _blur((L['lab'] == 3).astype(float), 3.0)
    # rejilla de medio píxel; una celda está dentro si su centro está dentro
    st = 0.5
    us = np.arange(0, sd.shape[1] - 1 + 1e-6, st)
    vs = np.arange(0, sd.shape[0] - 1 + 1e-6, st)
    UU, VV = np.meshgrid(us, vs)
    cu, cv = UU[:-1, :-1] + st / 2, VV[:-1, :-1] + st / 2
    inside = _bilinear(sd, cu.ravel(), cv.ravel()).reshape(cu.shape) > 0
    sdl = np.maximum(_bilinear(sd, UU.ravel(), VV.ravel()), 0)
    R_ = _bilinear(loc, UU.ravel(), VV.ravel())
    t = np.minimum(sdl / R_, 1.0)
    half = CARA_ANCHO * (R_ / rmax) ** 0.75 * np.sqrt(1 - (1 - t) ** 2)
    half *= 1 - 0.5 * _bilinear(pico, UU.ravel(), VV.ravel())
    half = np.maximum(half, 0.012)
    # esquinas de borde (tocan una celda de fuera) en x = 0: las dos hojas se cierran ahí
    nV, nU = UU.shape
    used = np.zeros((nV, nU), bool)
    full = np.zeros((nV, nU), bool)
    full[:] = True
    for dv in (0, 1):
        for du in (0, 1):
            sl = (slice(dv, dv + nV - 1), slice(du, du + nU - 1))
            used[sl] |= inside
            full[sl] &= inside
    full &= used
    # vértices fuera de la rejilla interior: las esquinas exteriores de la rejilla no tienen 4 celdas
    edge_mask = np.zeros_like(full)
    edge_mask[0, :] = edge_mask[-1, :] = edge_mask[:, 0] = edge_mask[:, -1] = True
    full &= ~edge_mask
    half = half.reshape(nV, nU)
    half[~full] = 0.0
    y, z = _a_modelo(UU, VV)
    idx_p = -np.ones((nV, nU), int)
    idx_n = -np.ones((nV, nU), int)
    verts = []
    for (j, i) in zip(*np.nonzero(used)):
        idx_p[j, i] = len(verts)
        verts.append((half[j, i], y[j, i], z[j, i]))
    for (j, i) in zip(*np.nonzero(used)):
        if full[j, i]:
            idx_n[j, i] = len(verts)
            verts.append((-half[j, i], y[j, i], z[j, i]))
        else:
            idx_n[j, i] = idx_p[j, i]
    faces = []
    for (j, i) in zip(*np.nonzero(inside)):
        a, b_, c_, d = (j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)
        q = [idx_p[k] for k in (a, b_, c_, d)]
        faces.append(q)
        faces.append([idx_n[k] for k in (d, c_, b_, a)])
    me = bpy.data.meshes.new('cabeza')
    me.from_pydata(verts, [], faces)
    me.validate()
    ob = link(bpy.data.objects.new('cabeza', me))
    me.remesh_voxel_size = 0.010
    me.remesh_voxel_adaptivity = 0
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.voxel_remesh()
    sm = ob.modifiers.new('suave', 'SMOOTH')
    sm.factor, sm.iterations = 0.5, 6
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=sm.name)
    espejo(ob, True)
    dec = ob.modifiers.new('reducir', 'DECIMATE')
    dec.ratio = CARA_TRIS / sum(len(p.vertices) - 2 for p in ob.data.polygons)
    dec.use_symmetry, dec.symmetry_axis = True, 'X'
    dec.use_collapse_triangulate = True
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=dec.name)
    # bordes de color: la malla se corta por la curva de nivel de cada región (líneas limpias,
    # no escalones de triángulo) y cada cara toma la región que cae en su centro
    soft = L['soft']
    soft[..., 1] += soft[..., 3]                     # bajo la pieza del ojo, antifaz turquesa
    soft = soft[..., :3]

    def campo(k):
        return lambda co: _bilinear(soft[..., k], *_a_lamina(co[:, 1], co[:, 2]))

    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for k in (2, 1, 0):
        cortar_iso(bm, campo(k))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    me = ob.data
    cen = np.empty(len(me.polygons) * 3, np.float32)
    me.polygons.foreach_get('center', cen)
    cen = cen.reshape(-1, 3).astype(float)
    u, v = _a_lamina(cen[:, 1], cen[:, 2])
    reg = _bilinear(soft, u, v).argmax(1) + 1
    names = [CARA_REG[int(k)] for k in reg]
    order = sorted(set(names), key=MAT_ORDER.index)
    me.materials.clear()
    for n in order:
        me.materials.append(material(n))
    for p, n in zip(me.polygons, names):
        p.material_index = order.index(n)
        p.use_smooth = True
    set_gray(ob, np.ones(len(me.vertices)))      # la oclusión se hornea después
    return [ob, build_ojo_calcado(ob, L)]


def cortar_iso(bm, f, level=0.5):
    """Corta la malla por la curva f = level (f se evalúa en los vértices)."""
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    vs = bm.verts[:]
    val = dict(zip(vs, f(np.array([v.co[:] for v in vs], float)) - level))
    nuevos = set()
    for e in list(bm.edges):
        a, b = e.verts
        fa, fb = val[a], val[b]
        if fa * fb < 0 and abs(fa) > 1e-6 and abs(fb) > 1e-6:
            t = fa / (fa - fb)
            _, nv = bmesh.utils.edge_split(e, a, t)
            val[nv] = 0.0
            nuevos.add(nv)
    for fc in list(bm.faces):
        mk = [v for v in fc.verts if v in nuevos]
        if len(mk) == 2:
            bmesh.ops.connect_verts(bm, verts=mk)


def build_ojo_calcado(cabeza, L):
    """Ojo y párpado como pieza fina pegada al costado: tres tintas planas propias, cuyas
    formas siguen el ojo de la lámina (curvas de nivel), no sus píxeles."""
    eu, ev, ru, rv = CARA_OJO
    st = 3.0
    us = np.arange(eu - ru - 2, eu + ru + 2 + 1e-6, st)
    vs = np.arange(ev - rv - 2, ev + rv + 2 + 1e-6, st)
    nU, nV = len(us), len(vs)
    UU, VV = np.meshgrid(us, vs)
    y, z = _a_modelo(UU.ravel(), VV.ravel())
    dg = bpy.context.evaluated_depsgraph_get()
    tree = BVHTree.FromObject(cabeza, dg)
    verts = []
    ok = np.zeros(len(y), bool)
    for i, (yy, zz) in enumerate(zip(y, z)):
        hit = tree.ray_cast(V((1.0, yy, zz)), V((-1, 0, 0)), 2.0)
        if hit[0] is not None and hit[0].x > 0.05:
            verts.append(tuple(hit[0] + hit[1] * 0.005))
            ok[i] = True
        else:
            verts.append((0.0, yy, zz))
    faces = []
    for j in range(nV - 1):
        for i in range(nU - 1):
            q = [j * nU + i, j * nU + i + 1, (j + 1) * nU + i + 1, (j + 1) * nU + i]
            if ok[q].all():
                faces.append(q)
    me = bpy.data.meshes.new('cabeza_ojo')
    me.from_pydata(verts, [], faces)
    me.validate()
    ob = link(bpy.data.objects.new('cabeza_ojo', me))
    rgb = L['rgb']
    lum = rgb @ np.array([0.30, 0.59, 0.11])
    sat = (rgb.max(2) - rgb.min(2)) / (rgb.max(2) + 1e-6)
    dentro = _blur(L['ojo'].astype(float), 0.8)
    oscuro = np.clip((0.40 - lum) / 0.16 + 0.5, 0, 1)
    brillo = np.clip((lum - 0.84) / 0.10 + 0.5, 0, 1) * (sat < 0.2) * (_blur(oscuro, 2.0) > 0.45)

    def en(a):
        return lambda co: _bilinear(a, *_a_lamina(co[:, 1], co[:, 2]))

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    if bm.faces and bm.faces[0].normal.x < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    for a in (dentro, oscuro, brillo):
        cortar_iso(bm, en(a))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    cen = np.array([f.calc_center_median()[:] for f in bm.faces], float)
    u, v = _a_lamina(cen[:, 1], cen[:, 2])
    fuera = _bilinear(dentro, u, v) < 0.5
    bmesh.ops.delete(bm, geom=[f for f, x in zip(bm.faces[:], fuera) if x], context='FACES')
    bm.faces.ensure_lookup_table()
    cen = np.array([f.calc_center_median()[:] for f in bm.faces], float)
    u, v = _a_lamina(cen[:, 1], cen[:, 2])
    tinta = np.where(_bilinear(brillo, u, v) > 0.5, 2, np.where(_bilinear(oscuro, u, v) > 0.5, 0, 1))
    for f, t in zip(bm.faces, tinta):
        f.material_index = int(t)
    cut = [e for e in bm.edges if len(e.link_faces) == 2 and
           e.link_faces[0].material_index != e.link_faces[1].material_index]
    bmesh.ops.split_edges(bm, edges=cut)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(me)
    bm.free()
    TINTAS = np.array([lin_rgb((0.07, 0.05, 0.06)), lin_rgb((0.95, 0.88, 0.66)), lin_rgb((1.0, 1.0, 1.0))])
    col = np.ones((len(me.vertices), 3))
    for p in me.polygons:
        for vi in p.vertices:
            col[vi] = TINTAS[p.material_index]
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    rgba = np.concatenate([col, np.ones((len(col), 1))], 1).astype(np.float32)
    me.color_attributes['Col'].data.foreach_set('color', rgba.ravel())
    me.materials.append(material('fijo'))
    for p in me.polygons:
        p.material_index = 0
        p.use_smooth = True
    espejo(ob, False)
    return ob


# ---------------------------------------------------------------- 3. alas plegadas (+X)
ARM_DIR = V((0.40, 0.90, 0.15)).normalized()           # eje del ala plegada (mismo que el rig original)
D_LOW = V((0.12, 0.97, -0.20)).normalized()   # primarias de abajo: atrás, pegadas al flanco
D_TOP = V((0.30, 0.88, 0.30)).normalized()    # primarias de arriba: atrás y arriba (abanico)


def build_ala():
    sh = SHOULDER
    out = []
    # brazo: tubo turquesa del hombro a la muñeca, base de las plumas
    pts = [sh + ARM_DIR * t for t in (-0.05, 0.25, 0.55, 0.85, 1.02)]
    out.append(tube('ala_brazo', pts, [0.09, 0.08, 0.07, 0.06, 0.04], 'plumaje_secundario', seg=10))
    # ocho primarias crema en abanico: la última (k = 7) es la larga con punta turquesa
    for k in range(8):
        f = k / 7
        d = (D_LOW * (1 - f) + D_TOP * f).normalized()
        root = sh + ARM_DIR * (0.26 + 0.10 * k)
        n = ARM_DIR.cross(d).normalized()
        if n.x < 0:
            n = -n
        root = root + n * (0.012 * k)
        L = 0.66 + 0.04 * k if k < 7 else 1.12
        W = 0.16 if k < 7 else 0.16
        out.append(vane(f'ala_p{k}', root, d, n, L, W, rows=10 if k < 7 else 13, bend=-0.06,
                        split=None if k < 7 else 0.70, thick=0.28, root_w=0.45))
    # cobertoras: fila crema larga y fila turquesa corta que forma el hombro
    for row, (off, L, W, reg) in enumerate(((0.05, 0.40, 0.13, 'plumaje_principal'),
                                            (0.09, 0.27, 0.12, 'plumaje_secundario'))):
        for k in range(6):
            f = k / 5
            d = (D_LOW * (1 - f) + D_TOP * f).normalized()
            n = ARM_DIR.cross(d).normalized()
            if n.x < 0:
                n = -n
            root = sh + ARM_DIR * (0.06 + 0.16 * k + 0.04 * row) + n * (off + 0.006 * k)
            out.append(vane(f'cob_{row}_{k}', root, d, n, L, W, rows=7, bend=-0.08, region=reg,
                            split=0.62 if row == 1 else None, tip_region='pecho_cresta',
                            thick=0.34, root_w=0.55))
    # hombro: capa turquesa que une el ala al cuerpo
    out.append(ellipsoid('cob_hombro', sh + V((0.03, 0.02, 0.03)), (0.15, 0.19, 0.13),
                         'plumaje_secundario', rot=(R(-20), 0, R(-25)), seg=12, rings=8))
    return out


# ---------------------------------------------------------------- 4. cola: tres plumas
TAIL_ROOT = V((0, 0.74, 1.06))


def build_cola():
    out = []
    d = V((0, 0.50, 0.86)).normalized()
    n = V((0, -0.86, 0.50))
    # central larga: crema con punta turquesa
    out.append(vane('cola_c', TAIL_ROOT, d, n, 1.18, 0.17, rows=16, bend=-0.10, split=0.62,
                    tip_region='plumaje_secundario', thick=0.28, root_w=0.30, belly=0.62))
    # punta en pincel: dos púas turquesa a los lados de la punta (el espejo da la otra)
    tipc = TAIL_ROOT + d * (1.18 * 0.80) + n * (-0.10 * 1.18 * 0.64)
    out.append(vane('cola_pua', tipc + V((0.05, 0, 0)), (0.38, 0.45, 0.80), n, 0.30, 0.07, rows=7,
                    region='plumaje_secundario', thick=0.35, root_w=0.6, bend=-0.05))
    # laterales (+X): más cortas, abiertas hacia fuera
    out.append(vane('cola_l', TAIL_ROOT + V((0.06, 0.02, -0.02)), (0.42, 0.62, 0.66), (0.30, -0.60, 0.74),
                    0.66, 0.135, rows=11, bend=-0.10, split=0.66, tip_region='plumaje_secundario',
                    thick=0.28, root_w=0.35))
    # cobertoras de la rabadilla
    for k, (dx, L) in enumerate(((0.0, 0.30), (0.12, 0.26), (0.20, 0.22))):
        root = TAIL_ROOT + V((dx, -0.10, -0.02))
        dd = V((dx * 1.6, 0.75, 0.55))
        if dx == 0:
            out.append(vane('cola_cob_c', root, dd, (0, -0.6, 0.8), L, 0.13, rows=7, thick=0.45,
                            region='plumaje_secundario', root_w=0.6))
        else:
            out.append(vane(f'cola_cob_{k}', root, dd, (dx * 2, -0.6, 0.8), L, 0.12, rows=7, thick=0.45,
                            region='plumaje_secundario', root_w=0.6))
    return out


# ---------------------------------------------------------------- 5. patas (+X)
def build_pata():
    out = []
    ank = V((0.26, -0.10, 0.11))
    out.append(tube('tarso', [V((0.25, -0.06, 0.34)), V((0.255, -0.08, 0.22)), ank],
                    [0.095, 0.085, 0.078], 'pico_garras', seg=10,
                    gray=[0.70, 0.85, 0.95]))
    # tres dedos delante y uno atrás, gruesos y cortos (chibi)
    toes = [(V((0.15, -0.32, 0.05)), 0.058), (V((0.26, -0.37, 0.05)), 0.062),
            (V((0.37, -0.31, 0.05)), 0.058), (V((0.26, 0.10, 0.05)), 0.050)]
    for i, (tip, r) in enumerate(toes):
        mid = ank.lerp(tip, 0.55) + V((0, 0, 0.010))
        out.append(tube(f'dedo_{i}', [ank + V((0, 0, -0.02)), mid, tip], [0.06, r, r * 0.85],
                        'pico_garras', seg=9, gray=[0.85, 0.95, 0.9]))
        dirc = (tip - ank).normalized()
        dirc.z = 0
        dirc.normalize()
        c0 = tip + dirc * (r * 0.5)
        out.append(tube(f'garra_{i}', [c0, c0 + dirc * 0.06 + V((0, 0, -0.005)),
                                       c0 + dirc * 0.095 + V((0, 0, -0.035))],
                        [r * 0.75, r * 0.45, 0.004], 'fijo', seg=8, gray=[1, 1, 1]))
        set_gray_rgb(out[-1], (0.96, 0.92, 0.80))
    # pantalón: plumas turquesa sobre el muslo, caen hacia abajo y atrás
    for k, (dx, dy, dz) in enumerate(((0.10, -0.10, 0.0), (0.16, 0.06, 0.02), (0.05, 0.10, -0.04))):
        root = V((0.26 + dx, -0.02 + dy, 0.56 + dz))
        out.append(vane(f'pantalon_{k}', root, (0.15, 0.25, -0.95), (1, 0, 0.1), 0.28, 0.12, rows=7,
                        region='plumaje_secundario', thick=0.45, root_w=0.6, bend=0.10))
    return out


def build_pecho():
    """Plumón crema del babero: puntas grandes que caen sobre las patas y bajo la barbilla."""
    out = []
    for k, (x, y, z, L) in enumerate(((0.0, -0.46, 0.62, 0.28), (0.18, -0.42, 0.60, 0.27),
                                      (0.33, -0.30, 0.58, 0.24))):
        root = V((x, y, z))
        d = V((x * 0.5, -0.05, -1.0))
        n = V((x * 0.8, -1.0, 0.0))
        out.append(vane(f'pecho_{k}' if x else f'pecho_c{k}', root, d, n, L, 0.11, rows=7,
                        thick=0.18, root_w=0.5, bend=0.18))
    return out


# ---------------------------------------------------------------- 6. silla, faldones y petate
def conform(tree, name, cx, cy, rx, ry, n, lift, region, zmin=1.0):
    verts, faces, idx = [], [], {}
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, 2 * j / n - 1                    # solo la mitad +X (u ≥ 0)
            r = math.hypot(u, v)
            if r > 1.0001:
                continue
            x, y = cx + u * rx, cy + v * ry
            hit = tree.ray_cast(V((x, y, 4.0)), V((0, 0, -1)))
            if hit[0] is None or hit[0].z < zmin:
                continue
            idx[i, j] = len(verts)
            verts.append(hit[0] + V((0, 0, lift)))
    for i in range(n):
        for j in range(n):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(k in idx for k in q):
                faces.append(tuple(idx[k] for k in q))
    return verts, faces, idx


def build_silla(tree):
    out = []
    # cojín de cuero: rejilla ceñida al lomo con canto (solidify)
    verts, faces, _ = conform(tree, 'silla', 0, 0.20, 0.31, 0.30, 12, 0.025, 'cuero_silla')
    ob = new_obj('silla_asiento', verts, faces, ['cuero_silla'] * len(faces), [0.95] * len(verts))
    so = ob.modifiers.new('canto', 'SOLIDIFY')
    so.thickness, so.offset = 0.05, 1.0
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=so.name)
    co = coords(ob)
    set_gray(ob, 0.75 + 0.25 * ss(1.30, 1.42, co[:, 2]))
    out.append(ob)
    top = co[:, 2].max()
    # borroso: perilla delantera y borrén trasero, curvados (cuero) con ribete dorado
    for nm, y, h, lean in (('silla_perilla', -0.10, 0.13, -0.35), ('silla_borren', 0.50, 0.11, 0.45)):
        base_z = top - 0.02
        pts = []
        for k in range(7):
            a = math.pi * k / 6
            pts.append(V((0.20 * math.cos(a), y + lean * 0.12 * math.sin(a), base_z + h * math.sin(a))))
        out.append(tube(nm, pts, [0.045] * 7, 'cuero_silla', seg=8, gray=[0.9] * 7))
        pts2 = [p + V((0, 0, 0.035)) for p in pts]
        out.append(tube(nm + '_ribete', pts2, [0.022] * 7, 'herrajes', seg=8, gray=[1.0] * 7))
    # faldón lateral (+X): proyectado desde el costado, ribete dorado abajo
    verts, faces = [], []
    nu, nv = 8, 6
    grid = {}
    for i in range(nu + 1):
        for j in range(nv + 1):
            y = 0.02 + 0.36 * i / nu
            z = 0.96 + 0.28 * j / nv
            hit = tree.ray_cast(V((2.0, y, z)), V((-1, 0, 0)))
            if hit[0] is None:
                continue
            grid[i, j] = len(verts)
            verts.append(hit[0] + hit[1] * 0.022)
    for i in range(nu):
        for j in range(nv):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(k in grid for k in q):
                faces.append(tuple(grid[k] for k in q))
    fal = new_obj('silla_faldon', verts, faces, ['cuero_silla'] * len(faces), [0.85] * len(verts))
    so = fal.modifiers.new('canto', 'SOLIDIFY')
    so.thickness, so.offset = 0.025, 1.0
    with bpy.context.temp_override(object=fal, active_object=fal):
        bpy.ops.object.modifier_apply(modifier=so.name)
    out.append(fal)
    rib = [verts[grid[i, 0]] + V((0.012, 0, 0)) for i in range(nu + 1) if (i, 0) in grid]
    out.append(tube('silla_ribete_bajo', rib, [0.018] * len(rib), 'herrajes', seg=6, gray=[1.0] * len(rib)))
    # petate enrollado detrás del borrén, con dos correas
    py, pz = 0.63, top + 0.02
    out.append(tube('petate', [V((0.0, py, pz)), V((0.27, py, pz))], [0.085, 0.085], 'cuero_silla',
                    seg=14, up=V((0, 1, 0)), cap_tip=False, gray=[1.0, 1.0]))
    for x in (0.16,):
        ring = [V((x, py + 0.092 * math.cos(a), pz + 0.092 * math.sin(a))) for a in
                np.linspace(0, 2 * math.pi, 9)]
        out.append(tube('petate_correa', ring, [0.014] * 9, 'herrajes', seg=6, gray=[0.95] * 9))
    return out, top


# ---------------------------------------------------------------- montaje
cuerpo = build_cuerpo()
espejo(cuerpo, True)                 # se corta por x = 0 y se replica: cuerpo exacto en espejo
color_cuerpo(cuerpo)
dg = bpy.context.evaluated_depsgraph_get()
TREE = BVHTree.FromObject(cuerpo, dg)

PIEZAS = [cuerpo]
cabeza, ojo_calcado = build_cabeza()   # ya simétricas (media cabeza calcada + espejo)
if os.environ.get('FALCO_SOLO_CABEZA'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, 'cara', 'solo_cabeza.blend'))
    sys.exit(0)
PIEZAS += [cabeza, ojo_calcado]
lados = build_ala() + build_pata() + build_pecho()
centro = build_cola()
silla, SEAT_TOP = build_silla(TREE)
for ob in lados + silla:
    # las piezas centradas (nombre con _c) ya están en x = 0; el resto es la mitad +X
    centrada = ob.name.startswith(('cresta_c', 'cola_cob_c', 'pecho_c', 'silla_asiento', 'silla_perilla',
                                   'silla_borren', 'petate'))
    espejo(ob, centrada)
for ob in centro:
    espejo(ob, ob.name in ('cola_c', 'cola_cob_c'))
PIEZAS += lados + centro + silla

# bone_h / bone_t de cada primaria (lado +X): las del lado −X son su espejo
PRIM = {}
for k in range(8):
    ob = bpy.data.objects[f'ala_p{k}']
    PRIM[k] = (V(ob['bone_h']), V(ob['bone_t']))

# UV: proyección automática por pieza (el contrato exige UV; el color va por material y vértice)
bpy.ops.object.select_all(action='DESELECT')
for ob in PIEZAS:
    ob.select_set(True)
bpy.context.view_layer.objects.active = cuerpo
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=R(66), island_margin=0.01)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT')

# ---------------------------------------------------------------- oclusión horneada en el color por vértice
dg = bpy.context.evaluated_depsgraph_get()
bm_all = bmesh.new()
for ob in PIEZAS:
    tmp = bmesh.new()
    tmp.from_mesh(ob.data)
    tmp.transform(ob.matrix_world)
    me_tmp = bpy.data.meshes.new('tmp')
    tmp.to_mesh(me_tmp)
    tmp.free()
    bm_all.from_mesh(me_tmp)
    bpy.data.meshes.remove(me_tmp)
ALL_TREE = BVHTree.FromBMesh(bm_all)
bm_all.free()
rng = np.random.default_rng(7)
DIRS = rng.normal(size=(14, 3))
DIRS /= np.linalg.norm(DIRS, axis=1, keepdims=True)
for ob in PIEZAS:
    me = ob.data
    me.calc_loop_triangles()
    co = coords(ob)
    nr = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('normal', nr)
    nr = nr.reshape(-1, 3)
    occ = np.zeros(len(co))
    for i, (p, nn) in enumerate(zip(co, nr)):
        pn, nv = V(p), V(nn)
        hits = 0
        cnt = 0
        for dd in DIRS:
            dv = V(dd)
            if dv.dot(nv) < 0:
                dv = -dv
            h = ALL_TREE.ray_cast(pn + nv * 0.006, dv, 0.22)
            cnt += 1
            if h[0] is not None:
                hits += 1
        occ[i] = hits / cnt
    # multiplica los tres canales: el ojo conserva sus tintas
    a = ob.data.color_attributes['Col']
    c = np.empty(len(a.data) * 4, np.float32)
    a.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    k = 1.0 - (0.25 if ob.name.startswith('cabeza_ojo') else 0.45) * occ
    c[:, :3] *= k[:, None]
    a.data.foreach_set('color', c.ravel())

# ---------------------------------------------------------------- esqueleto (mismo que la Falcopama original)
BONES = [
    ('hips', None, (0, 0.55, 1.06), (0, 0.05, 1.14)),
    ('chest', 'hips', (0, 0.05, 1.14), (0, -0.34, 1.26)),
    ('neck', 'chest', (0, -0.34, 1.26), (0, -0.52, 1.42)),
    ('head', 'neck', (0, -0.52, 1.42), (0, -1.02, 1.22)),
    ('tail', 'hips', (0, 0.76, 1.08), (0, 1.04, 1.50)),
    ('tailTip', 'tail', (0, 1.04, 1.50), (0, 1.34, 2.04)),
]
for side, s in (('L', 1), ('R', -1)):
    sh = V((SHOULDER.x * s, SHOULDER.y, SHOULDER.z))
    ad = V((ARM_DIR.x * s, ARM_DIR.y, ARM_DIR.z))
    BONES += [
        (f'wing_{side}', 'chest', tuple(sh), tuple(sh + ad * 0.45)),
        (f'wingTip_{side}', f'wing_{side}', tuple(sh + ad * 0.45), tuple(sh + ad * 1.05)),
        (f'thigh_{side}', 'hips', (0.24 * s, -0.04, 0.62), (0.25 * s, -0.07, 0.30)),
        (f'shin_{side}', f'thigh_{side}', (0.25 * s, -0.07, 0.30), (0.26 * s, -0.10, 0.12)),
        (f'foot_{side}', f'shin_{side}', (0.26 * s, -0.10, 0.12), (0.26 * s, -0.32, 0.045)),
    ]
    for k in range(8):
        h, t = PRIM[k]
        BONES.append((f'prim_{side}_{k}', f'wingTip_{side}', (h.x * s, h.y, h.z), (t.x * s, t.y, t.z)))
SEG = {b: (np.array(h), np.array(t)) for b, _, h, t in BONES}

arm = bpy.data.armatures.new('falcopama_v3_huesos')
RIG = link(bpy.data.objects.new('falcopama_v3_rig', arm))
bpy.context.view_layer.objects.active = RIG
bpy.ops.object.mode_set(mode='EDIT')
for bone, parent, head, tail in BONES:
    b = arm.edit_bones.new(bone)
    b.head, b.tail = head, tail
    if parent:
        b.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
for pb in RIG.pose.bones:
    pb.rotation_mode = 'QUATERNION'


# ---------------------------------------------------------------- pesos por pieza
def seg_dist(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)


HEADY = ('cabeza',)


def candidates(name, co):
    one = np.ones(len(co))
    L = (co[:, 0] >= 0).astype(float)
    Rr = 1 - L
    if name.startswith(HEADY):
        return {'head': one}
    if name.startswith('ala_p'):
        k = int(name[5:])
        return {f'prim_L_{k}': L, f'prim_R_{k}': Rr}
    if name.startswith(('ala_brazo', 'cob_')):
        return {'wing_L': L, 'wingTip_L': L, 'wing_R': Rr, 'wingTip_R': Rr}
    if name.startswith('cola_c') and not name.startswith('cola_cob'):
        return {'tail': one, 'tailTip': one}
    if name.startswith(('cola_pua',)):
        return {'tailTip': one}
    if name.startswith(('cola_l', 'cola_cob')):
        return {'tail': one, 'hips': one * 0.3}
    if name.startswith(('tarso', 'dedo_', 'garra_')):
        return {'shin_L': L, 'foot_L': L, 'shin_R': Rr, 'foot_R': Rr}
    if name.startswith('pantalon_'):
        return {'thigh_L': L, 'thigh_R': Rr}
    if name.startswith('pecho_'):
        return {'chest': one, 'hips': one}
    if name.startswith(('silla_', 'petate')):
        front = np.clip((co[:, 1] + 0.10) / -0.20, 0, 1)
        return {'hips': one, 'chest': front}
    # piel del cuerpo y la cabeza
    thigh = (1 - ss(0.50, 0.78, co[:, 2])) * ss(0.06, 0.18, np.abs(co[:, 0]))
    dh = np.sqrt((co[:, 0] / 0.50) ** 2 + ((co[:, 1] - H.y) / 0.50) ** 2 + ((co[:, 2] - H.z) / 0.46) ** 2)
    headm = 1 - ss(0.80, 1.10, dh)
    neckm = (1 - ss(1.00, 1.45, dh)) * ss(0.95, 1.05, co[:, 2])
    tailm = ss(0.45, 0.62, co[:, 1])
    body = 1 - thigh
    return {'hips': body, 'chest': body * (1 - headm), 'neck': neckm, 'head': headm * 4,
            'tail': tailm * 0.6, 'thigh_L': thigh * L, 'thigh_R': thigh * Rr}


def weigh(ob):
    co = coords(ob)
    cand = candidates(ob.name, co)
    names = list(cand)
    W = np.zeros((len(co), len(names)))
    for j, b in enumerate(names):
        a, t = SEG[b]
        W[:, j] = cand[b] / (seg_dist(co, a, t) + 0.05) ** 5
    W /= W.sum(1, keepdims=True) + 1e-12
    if ob is cuerpo:
        # suavizado por aristas: el cuello y los muslos doblan sin pliegues
        e = np.empty(len(ob.data.edges) * 2, np.int32)
        ob.data.edges.foreach_get('vertices', e)
        e = e.reshape(-1, 2)
        deg = np.bincount(e.ravel(), minlength=len(co)).astype(float)[:, None] + 1e-9
        for _ in range(4):
            acc = np.zeros_like(W)
            np.add.at(acc, e[:, 0], W[e[:, 1]])
            np.add.at(acc, e[:, 1], W[e[:, 0]])
            W = 0.5 * W + 0.5 * acc / deg
    if W.shape[1] > 4:                      # como mucho cuatro huesos por vértice
        cut = -np.sort(-W, axis=1)[:, 3:4]
        W[W < cut] = 0
    W[W < 0.04] = 0
    W /= W.sum(1, keepdims=True) + 1e-12
    for j, b in enumerate(names):
        g = ob.vertex_groups.new(name=b)
        for i in np.nonzero(W[:, j])[0]:
            g.add([int(i)], float(W[i, j]), 'REPLACE')


for ob in PIEZAS:
    weigh(ob)
print('TRIS_PIEZAS', sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o in PIEZAS), reverse=True)[:30])
# la piel del cuerpo se suaviza para que el cuello y los muslos doblen sin pliegues

# una sola piel
bpy.ops.object.select_all(action='DESELECT')
for o in PIEZAS:
    o.select_set(True)
bpy.context.view_layer.objects.active = cuerpo
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = body.data.name = 'falcopama_v3'
# materiales repetidos tras unir (mismo datablock): se compactan por nombre
names = [m.name for m in body.data.materials]
uniq = []
for n in names:
    if n not in uniq:
        uniq.append(n)
idx = [uniq.index(names[p.material_index]) for p in body.data.polygons]
body.data.materials.clear()
for n in uniq:
    body.data.materials.append(bpy.data.materials[n])
body.data.polygons.foreach_set('material_index', idx)
body.parent = RIG
body.modifiers.new('Huesos', 'ARMATURE').object = RIG
TRIS = sum(len(p.vertices) - 2 for p in body.data.polygons)
SEAT_POS = V((0, 0.18, SEAT_TOP + 0.02))


# ---------------------------------------------------------------- anclajes bajo hips
def anchor(name, loc, bone='hips'):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = 'ARROWS'
    e.empty_display_size = 0.3
    link(e)
    e.parent = RIG
    e.parent_type = 'BONE'
    e.parent_bone = bone
    pb = RIG.data.bones[bone]
    tail_m = Matrix.Translation(pb.tail_local) @ pb.matrix_local.to_3x3().to_4x4()
    e.matrix_parent_inverse = tail_m.inverted()
    e.location = loc
    return e


SEAT = anchor('mount_seat', SEAT_POS)
RIDER = anchor('rider_root', SEAT_POS)


# ---------------------------------------------------------------- clips (poses del rig original)
def rot(v):
    if isinstance(v, Matrix):
        return v
    return Euler([math.radians(a) for a in v]).to_matrix()


def key(frame, pose, offset=(0, 0, 0)):
    for pb in RIG.pose.bones:
        rest = pb.bone.matrix_local.to_3x3()
        r = rot(pose.get(pb.name, (0, 0, 0)))
        pb.rotation_quaternion = (rest.inverted() @ r @ rest).to_quaternion()
        pb.keyframe_insert('rotation_quaternion', frame=frame)
    root = RIG.pose.bones['hips']
    root.location = root.bone.matrix_local.to_3x3().inverted() @ Vector(offset)
    root.keyframe_insert('location', frame=frame)


ACTIONS = []


def lowest():
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    me = ev.to_mesh()
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    lo = float(co.reshape(-1, 3)[:, 2].min())
    ev.to_mesh_clear()
    return lo


def plant(frames, only_up=False):
    root = RIG.pose.bones['hips']
    rest = root.bone.matrix_local.to_3x3()
    for f in frames:
        scene.frame_set(f)
        lo = lowest()
        if only_up and lo >= 0:
            continue
        world = rest @ root.location
        root.location = rest.inverted() @ (world + Vector((0, 0, -lo)))
        root.keyframe_insert('location', frame=f)


def clip(name, keys, cyclic=True, ground=None):
    RIG.animation_data_clear()
    for frame, pose, *off in keys:
        key(frame, pose, off[0] if off else (0, 0, 0))
    if ground:
        gf = [k[0] for k in keys] if ground == 'all' else ground
        plant(gf)
        if ground != 'all':
            rest_frames = [f for f in range(keys[0][0], keys[-1][0] + 1) if f not in gf]
            plant(rest_frames, only_up=True)
    act = RIG.animation_data.action
    act.name = name
    act.use_fake_user = True
    act['loop'] = cyclic
    ACTIONS.append(act)


def mix(*poses):
    out = {}
    for p in poses:
        for k, v in p.items():
            if isinstance(v, Matrix) or isinstance(out.get(k), Matrix):
                out[k] = rot(v) @ rot(out.get(k, (0, 0, 0)))
            else:
                o = out.get(k, (0, 0, 0))
                out[k] = (o[0] + v[0], o[1] + v[1], o[2] + v[2])
    return out


def _spread(side):
    s = 1.0 if side == 'L' else -1.0
    u = V((ARM_DIR.x * s, ARM_DIR.y, ARM_DIR.z)).normalized()
    t = V((1.0 * s, -0.18, 0.10)).normalized()
    aa = u.rotation_difference(t)
    tilt = Quaternion(t, math.radians(-14 * s))
    return (tilt @ aa).to_matrix()


SPREAD = {'L': _spread('L'), 'R': _spread('R')}
FAN = [float(a) for a in ARGS[ARGS.index('--abanico') + 1].split(',')] if '--abanico' in ARGS else None


def wings(open_=0.0, up=0.0, sweep=0.0, tip=0.0):
    out = {}
    for sd, s in (('L', 1), ('R', -1)):
        base = Quaternion().slerp(SPREAD[sd].to_quaternion(), open_).to_matrix()
        flap = Euler((0, math.radians(-up * s), math.radians(sweep * s))).to_matrix()
        out[f'wing_{sd}'] = flap @ base
        out[f'wingTip_{sd}'] = (0, tip * s * open_, 0) if open_ > 0 else (0, 0, 0)
        for k in range(8):
            out[f'prim_{sd}_{k}'] = (-open_ * (FAN[k] if FAN else (4 + 6 * k)), 0, 0)
    return out


FOLD = wings(0.0)


def legs_tucked():
    return {'thigh_L': (50, 0, 0), 'shin_L': (60, 0, 0), 'foot_L': (60, 0, 0),
            'thigh_R': (50, 0, 0), 'shin_R': (60, 0, 0), 'foot_R': (60, 0, 0)}


clip('idle_ground', [
    (1, mix(FOLD, {})),
    (25, mix(FOLD, {'chest': (-2, 0, 0), 'neck': (3, 0, -7), 'head': (-2, 0, 12), 'tail': (3, 0, 0),
                    'wing_L': (0, 2, 0), 'wing_R': (0, -2, 0)}), (0, 0, 0.012)),
    (49, mix(FOLD, {'neck': (-2, 0, 0), 'head': (4, 0, 0), 'tail': (0, 0, 5)})),
    (73, mix(FOLD, {'chest': (-2, 0, 0), 'neck': (3, 0, 7), 'head': (-2, 0, -14), 'tail': (3, 0, 0),
                    'wing_L': (0, 2, 0), 'wing_R': (0, -2, 0)}), (0, 0, 0.012)),
    (97, mix(FOLD, {})),
], ground='all')


def stride(t, amp, bounce, lean):
    ph = 2 * math.pi * t
    s = math.sin(ph)
    lift_L = max(0.0, math.sin(ph + math.pi / 2))
    lift_R = max(0.0, math.sin(ph - math.pi / 2))
    up = abs(math.cos(ph))
    pose = mix(FOLD, {
        'hips': (-lean, 0, 3 * s * amp / 30),
        'chest': (lean * 0.4, 0, -2 * s * amp / 30),
        'neck': (-8 * up * bounce * 10, 0, 0),
        'head': (8 * up * bounce * 10, 0, 2 * s),
        'tail': (5 * up * bounce * 10, 0, -4 * s),
        'thigh_L': (amp * s, 0, 0), 'shin_L': (50 * lift_L, 0, 0), 'foot_L': (28 * lift_L - 6 * s, 0, 0),
        'thigh_R': (-amp * s, 0, 0), 'shin_R': (50 * lift_R, 0, 0), 'foot_R': (28 * lift_R + 6 * s, 0, 0),
    })
    for sd, sg in (('L', 1), ('R', -1)):
        pose[f'wing_{sd}'] = Euler((0, math.radians(2.5 * up * bounce * 10 * sg), 0)).to_matrix()
    return pose, (0, 0, bounce * up - bounce * 0.5)


clip('walk', [(1 + 2 * i, *stride(i / 16, 24, 0.035, 3)) for i in range(17)], ground='all')
clip('run', [(1 + 2 * i, *stride(i / 10, 38, 0.08, 10)) for i in range(11)], ground='all')


def flap(t, power=1.0):
    c = math.cos(2 * math.pi * t)
    return wings(1.0, up=36 * c * power, sweep=6 + 8 * max(0, c) * power, tip=(-16 * c + 6) * power)


def fly(t, power, lean, bob):
    c = math.cos(2 * math.pi * t)
    pose = mix(flap(t, power), legs_tucked(), {
        'hips': (-lean, 0, 0), 'chest': (lean * 0.4 - 3 * c, 0, 0), 'neck': (-lean * 0.4, 0, 0),
        'head': (-lean * 0.3 + 3 * c, 0, 0), 'tail': (6 - 4 * c, 0, 0)})
    return pose, (0, 0, -bob * c)


clip('fly_idle', [(1 + 3 * i, *fly(i / 10, 0.9, 0, 0.06)) for i in range(11)])
clip('fly_forward', [(1 + 2 * i, *fly(i / 12, 1.0, 8, 0.05)) for i in range(13)])

crouch = mix(FOLD, {'hips': (-8, 0, 0), 'chest': (-6, 0, 0), 'neck': (8, 0, 0), 'head': (-6, 0, 0),
                    'thigh_L': (32, 0, 0), 'shin_L': (-38, 0, 0), 'foot_L': (18, 0, 0),
                    'thigh_R': (32, 0, 0), 'shin_R': (-38, 0, 0), 'foot_R': (18, 0, 0),
                    'tail': (-10, 0, 0)})
clip('takeoff', [
    (1, mix(FOLD, {})),
    (8, crouch, (0, 0, -0.06)),
    (13, mix(wings(1.0, up=58, sweep=10, tip=-10), {'hips': (10, 0, 0), 'chest': (6, 0, 0),
                                                    'head': (-8, 0, 0), 'thigh_L': (-15, 0, 0),
                                                    'thigh_R': (-15, 0, 0)}), (0, 0, 0.16)),
    (18, mix(wings(1.0, up=-38, sweep=4, tip=20), legs_tucked(), {'hips': (4, 0, 0)}), (0, 0, 0.34)),
    (23, mix(wings(1.0, up=42, sweep=14, tip=-10), legs_tucked()), (0, 0, 0.28)),
    (28, mix(wings(1.0, up=-34, sweep=4, tip=18), legs_tucked()), (0, 0, 0.10)),
    (32, fly(0, 0.9, 0, 0.06)[0], (0, 0, -0.06)),
], cyclic=False, ground=list(range(1, 12, 1)))

clip('land', [
    (1, fly(0, 0.9, 0, 0.06)[0], (0, 0, 0.6)),
    (8, mix(wings(1.0, up=18, sweep=2, tip=-6), {'hips': (14, 0, 0), 'head': (-10, 0, 0),
                                                 'thigh_L': (-25, 0, 0), 'thigh_R': (-25, 0, 0),
                                                 'tail': (18, 0, 0)}), (0, 0, 0.32)),
    (14, mix(wings(1.0, up=50, sweep=-6, tip=-14), {'hips': (18, 0, 0), 'head': (-12, 0, 0),
                                                    'thigh_L': (-30, 0, 0), 'thigh_R': (-30, 0, 0),
                                                    'tail': (24, 0, 0)}), (0, 0, 0.06)),
    (18, crouch, (0, 0, -0.05)),
    (25, mix(FOLD, {'hips': (-3, 0, 0), 'chest': (-2, 0, 0)}), (0, 0, -0.02)),
    (32, mix(FOLD, {})),
], cyclic=False, ground=list(range(13, 33, 1)))

# ---------------------------------------------------------------- NLA y exportación
ad = RIG.animation_data_create()
ad.action = None
for act in ACTIONS:
    tr = ad.nla_tracks.new()
    tr.name = act.name
    tr.strips.new(act.name, int(act.frame_range[0]), act)
for pb in RIG.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.location = (0, 0, 0)
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for o in (RIG, body, SEAT, RIDER):
    o.select_set(True)
bpy.context.view_layer.objects.active = RIG
GLB = os.path.join(ROOT, 'assets', 'models', 'falcopama_v3.glb')
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_apply=False,
                          export_vertex_color='ACTIVE')
print(f'FALCOPAMA_V3 GLB {os.path.getsize(GLB)} bytes, {TRIS} tri, asiento z={SEAT_POS.z:.3f}, '
      f'materiales {[m.name for m in body.data.materials]}, clips {[a.name for a in ACTIONS]}')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'arte', 'blender', 'falcopama_v3.blend'))
