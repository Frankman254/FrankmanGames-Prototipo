"""PJ-H01 — héroes hombre con ropa modelada (Quaternius, CC0) y la cabeza de la base UBC (CC0).

Creador 2026-11-28: «debes modelar los personajes hombre ya que se ve horrible el que tenemos».
Mismo contrato que `heroes_cc0.py` (huesos FG, clips, Cara_N/Ceja_*/Pelo_*, ranuras de tinte) y
el mismo esqueleto: la ropa «Modular Character Outfits – Fantasy» trae el armazón UBC con
columna, cuello y cabeza idénticos a la base, así que la cabeza encaja sin ajuste.

- La ropa se tiñe: su textura pasa a gris (cada clase centrada en 0,82) y cada cara va a
  `:cloth`, `:trim` o `:gear` según el color original bajo su UV (tela, cuero, metal).
- Del cuerpo de la base sólo queda la cabeza y el cuello (`Piel`); manos de la ropa, `:skin`.

  Blender -b --factory-startup -P scripts/blender/heroe_hombre.py -- [--hero cazador]

Fuentes fuera de Git (PROCEDENCIA.md): work/claude-cc0/descargas/.
"""
import importlib.util
import os
import sys

import bpy
from mathutils import Vector
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('heroes_cc0', os.path.join(AQUI, 'heroes_cc0.py'))
H = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(H)
_spec = importlib.util.spec_from_file_location('cabeza_anime', os.path.join(AQUI, 'cabeza_anime.py'))
CA = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(CA)
_spec = importlib.util.spec_from_file_location('cabeza_reb13', os.path.join(AQUI, 'cabeza_reb13.py'))
CR = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(CR)

FANTASY = os.path.join(H.DESC, 'Modular_Character_Outfits_Fantasy',
                       'Modular Character Outfits - Fantasy[Standard]', 'Exports', 'glTF (Godot-Unreal)')
SALIDA = os.path.join(H.RAIZ, 'assets', 'models', 'heroes_h')
ANIME = False                           # --anime: cabeza anime (cabeza_anime.py, PJ-H04)
SEXO, GENERO, SUF = 'h', 'Male', ''     # --sexo m: mujer (Female_*, heroes_m/, sufijo _f)
TEX_N = 1024
TRI_CARA = 1600          # cabeza y cuello (Cara_N), tras el recorte
Z_CUELLO = 1.455          # (m, antes de escalar) bajo esto el cuerpo de la base lo tapa la ropa

# Presupuesto por pieza (PROPUESTA): total ≤ 18 000 triángulos.
TRI_ROPA = {'Body': 2200, 'Legs': 1000, 'Arms': 2600, 'Feet_Boots': 1500, 'Feet': 1200,
            'Arms_Bracer': 900, 'Body_Belt_1': 350, 'Body_Belt_2': 350, 'Acc_Pauldron': 700,
            'Head_Hood': 1300}
# Pieza de la ropa → nombre del contrato (el motor quita Ropa con pecho, Ropa2 con falda,
# Capucha con algo en la cabeza).
NOMBRE = {'Body': 'Ropa', 'Legs': 'Ropa2', 'Arms': 'Mangas', 'Feet_Boots': 'Botas', 'Feet': 'Botas',
          'Arms_Bracer': 'Brazal', 'Body_Belt_1': 'Cinto_1', 'Body_Belt_2': 'Cinto_2',
          'Acc_Pauldron': 'Hombrera', 'Head_Hood': 'Capucha'}
# Clase → (traje, piezas que no van).
TRAJE = {
    'cazador': ('Ranger', {'Head_Hood', 'Acc_Pauldron'}),
    'centinela': ('Ranger', {'Head_Hood'}),
    'oraculo': ('Peasant', set()),
}


# ------------------------------------------------------------------ texturas
def _img(path, n=TEX_N):
    """Imagen reducida a `n` y empaquetada (si no, el exportador lee el original de 4096)."""
    im = bpy.data.images.load(path, check_existing=False)
    if im.size[0] != n:
        im.scale(n, n)
    im.pack()
    return im


def _px(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)


def clases_textura(rgb, kind):
    """0 tela, 1 ribete (cuero), 2 metal: por color, píxel a píxel."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb[..., :3].max(-1), rgb[..., :3].min(-1)
    sat = (mx - mn) / (mx + 1e-6)
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    c = np.ones(r.shape, np.uint8)
    if kind == 'Ranger':
        c[(g > r * 1.05) & (g > b)] = 0
    else:
        c[lum > 0.42] = 0
    c[(sat < 0.18) & (lum > 0.55)] = 2
    return c, lum


def textura_gris(kind):
    """(imagen gris teñible, mapa de clases, imagen normal) del traje."""
    carpeta = os.path.join(FANTASY, 'Modular Parts')
    src = _img(os.path.join(carpeta, f'T_{kind}_BaseColor.png'))
    px = _px(src)
    c, lum = clases_textura(px, kind)
    g = np.empty_like(lum)
    for k in (0, 1, 2):
        m = c == k
        if m.any():
            g[m] = 0.82 + (lum[m] - np.median(lum[m])) * 1.1
    g = np.clip(g, 0.25, 1.0)
    out = bpy.data.images.new(f'{kind.lower()}_gris', TEX_N, TEX_N, alpha=False)
    rgba = np.stack([g, g, g, np.ones_like(g)], -1).astype(np.float32)
    out.pixels.foreach_set(rgba.ravel())
    out.pack()
    bpy.data.images.remove(src)
    nrm = _img(os.path.join(carpeta, f'T_{kind}_Normal.png'), TEX_N // 2)
    nrm.colorspace_settings.name = 'Non-Color'
    return out, c, nrm


def material_tela(nombre, img, nrm, rough=0.8, metal=0.0):
    m = H.ranura(nombre, rough=rough, metal=metal, img=img)
    if nrm is not None:
        nt = m.node_tree
        b = nt.nodes.get('Principled BSDF')
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = nrm
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(t.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


def repartir_por_color(obj, clases, mats, piel_idx=None, m_piel=None):
    """Cada cara a :cloth/:trim/:gear según la clase del texel bajo su centro UV.
    Las caras con el material de piel original (manos) van a :skin."""
    me = obj.data
    uv = me.uv_layers.active.data
    n = TEX_N
    viejos = [m.name for m in me.materials]
    idx_piel = {i for i, nm in enumerate(viejos) if 'Regular' in nm}
    nuevo = []
    for p in me.polygons:
        if p.material_index in idx_piel:
            nuevo.append(3)
            continue
        u = np.mean([uv[li].uv[0] for li in p.loop_indices]) % 1.0
        v = np.mean([uv[li].uv[1] for li in p.loop_indices]) % 1.0
        nuevo.append(int(clases[min(n - 1, int(v * n)), min(n - 1, int(u * n))]))
    # Sólo las ranuras usadas, y los índices al final (vaciar la lista los pone a 0).
    todos = list(mats) + [m_piel]
    usados = sorted(set(nuevo))
    mapa = {u: i for i, u in enumerate(usados)}
    me.materials.clear()
    for u in usados:
        me.materials.append(todos[u])
    me.polygons.foreach_set('material_index', [mapa[x] for x in nuevo])
    me.update()
    return obj


# ------------------------------------------------------------------ cuerpo
def piel_neutra(mat):
    """La textura de piel de la base ya es morena y el motor la multiplica por el tono que
    elige el jugador: se pasa a gris claro conservando el detalle (poros, sombras)."""
    for nd in mat.node_tree.nodes:
        im = getattr(nd, 'image', None)
        if nd.type != 'TEX_IMAGE' or im is None or im.colorspace_settings.name == 'Non-Color':
            continue
        px = _px(im)
        lum = px[..., :3] @ np.array([0.299, 0.587, 0.114])
        g = np.clip(0.86 + (lum - np.median(lum)) * 0.9, 0.3, 1.0)
        rgba = np.stack([g, g, g, np.ones_like(g)], -1).astype(np.float32)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()


def pintar_iris(ojos, clase):
    """Iris y pupila propios (el motor no tiñe `eyes`): material `iris`, fuera de la paleta."""
    import bmesh
    bpy.context.view_layer.update()
    mw = ojos.matrix_world
    m_iris = H.ranura(f'heroe_{clase}{SUF}:iris', rough=0.3, rgb=(0.16, 0.09, 0.05))
    m_pupila = H.ranura(f'heroe_{clase}{SUF}:pupila', rough=0.2, rgb=(0.02, 0.02, 0.02))
    mats = ojos.data.materials
    for m in (m_iris, m_pupila):
        mats.append(m)
    i_iris, i_pup = len(mats) - 2, len(mats) - 1
    bm = bmesh.new()
    bm.from_mesh(ojos.data)
    lados = {}
    for v in bm.verts:
        w = mw @ v.co
        lados.setdefault(w.x > 0, []).append(w)
    centro = {k: sum(vs, Vector()) / len(vs) for k, vs in lados.items()}
    frente = Vector((0, -1, 0))
    for f in bm.faces:
        c = mw @ f.calc_center_median()
        d = (c - centro[c.x > 0]).normalized()
        cos = d.dot(frente)
        if cos > 0.97:
            f.material_index = i_pup
        elif cos > 0.86:
            f.material_index = i_iris
    bm.to_mesh(ojos.data)
    bm.free()


def subir_pelo(pelo, cara, holgura=0.006):
    """Los peinados se ajustaron a una cabeza más pequeña: el largo y el moño quedan ~3 cm
    bajo la coronilla y la calva asoma. Se suben hasta cubrirla."""
    bpy.context.view_layer.update()
    top = lambda o: max((o.matrix_world @ v.co).z for v in o.data.vertices)
    dz = top(cara) + holgura - top(pelo)
    if dz <= 0:
        return
    local = pelo.matrix_world.inverted().to_3x3() @ Vector((0, 0, dz))
    for v in pelo.data.vertices:
        v.co += local
    pelo.data.update()


def recortar_a_cabeza(piel, z_corte):
    """Del cuerpo de la base sólo la cabeza y el cuello: el resto lo pone la ropa."""
    import bmesh
    bpy.context.view_layer.update()
    mw = piel.matrix_world
    bm = bmesh.new()
    bm.from_mesh(piel.data)
    for f in reversed(list(bm.faces)):
        ws = [mw @ v.co for v in f.verts]
        # el cuello, sin hombros ni trapecio: bajo la cabeza sólo lo estrecho y, por detrás
        # (+y), nada que asome sobre el cuello del traje
        zmin = min(w.z for w in ws)
        if zmin < z_corte or (zmin < z_corte + 0.09 and max(abs(w.x) for w in ws) > 0.075) or \
                (zmin < z_corte + 0.08 and max(w.y for w in ws) > 0.075):
            bm.faces.remove(f)
    for v in reversed([x for x in bm.verts if not x.link_faces]):
        bm.verts.remove(v)
    bm.to_mesh(piel.data)
    bm.free()
    piel.data.update()


def _uv_piel(obj, loops):
    """De `loops`, la UV cuyo texel (textura de color del material) más se parece a la mediana."""
    m = obj.data.materials[0] if obj.data.materials else None
    im = next((n.image for n in (m.node_tree.nodes if m and m.node_tree else [])
               if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name != 'Non-Color'),
              None)
    if im is None or not loops:
        return None
    px = _px(im)
    h, w = px.shape[:2]
    uv = obj.data.uv_layers.active.data
    uvs = [uv[i].uv.copy() for i in loops]
    col = np.array([px[min(h - 1, int((u.y % 1) * h)), min(w - 1, int((u.x % 1) * w)), :3] for u in uvs])
    med = np.median(col, 0)
    return uvs[int(np.argmin(((col - med) ** 2).sum(1)))]


def cenir_cuello(cara, alto=0.055, holgura=1.1):
    """REB-20: la base del cuello anime (hombros de la Diablica) se abría como un volante bajo el
    cuello del traje y asomaba en blanco (su UV cae en la blusa del atlas). Los vértices de esa
    franja se recogen en un tubo del ancho del cuello y toman los pesos y la UV (piel) del
    vértice del cuello que tienen encima."""
    import math
    bpy.context.view_layer.update()
    mw = cara.matrix_world
    inv = mw.inverted()
    ps = [mw @ v.co for v in cara.data.vertices]
    z0 = min(p.z for p in ps)
    ref = [i for i, p in enumerate(ps) if z0 + alto <= p.z < z0 + alto + 0.025]
    if not ref:
        return 0
    cx = sum(ps[i].x for i in ref) / len(ref)
    cy = sum(ps[i].y for i in ref) / len(ref)
    rr = sum(math.hypot(ps[i].x - cx, ps[i].y - cy) for i in ref) / len(ref)
    tope = rr * holgura
    ang = {i: math.atan2(ps[i].y - cy, ps[i].x - cx) for i in ref}
    grupos = {g.index: g for g in cara.vertex_groups}
    uv = cara.data.uv_layers.active.data
    uv_piel = _uv_piel(cara, [lp.index for lp in cara.data.loops if lp.vertex_index in ang])
    abajo = {}
    n = 0
    for v, p in zip(cara.data.vertices, ps):
        if p.z >= z0 + alto:
            continue
        dx, dy = p.x - cx, p.y - cy
        r = math.hypot(dx, dy)
        if r > tope:
            p = Vector((cx + dx * tope / r, cy + dy * tope / r, p.z))
            v.co = inv @ p
            n += 1
        # pesos del cuello: los del vértice de referencia en el mismo ángulo
        a = math.atan2(dy, dx)
        j = min(ref, key=lambda i: abs((ang[i] - a + math.pi) % (2 * math.pi) - math.pi))
        abajo[v.index] = j
        pesos = [(g.group, g.weight) for g in cara.data.vertices[j].groups]
        for g in list(v.groups):
            grupos[g.group].remove([v.index])
        for gi, w in pesos:
            grupos[gi].add([v.index], w, 'REPLACE')
    # una sola UV de piel para toda la franja: copiar la de cada vértice cruzaba costuras del
    # atlas y dejaba rayas oscuras
    if uv_piel is not None:
        for lp in cara.data.loops:
            if lp.vertex_index in abajo:
                uv[lp.index].uv = uv_piel
    cara.data.update()
    return n


# Ropa que recibe oclusión por vértice (multiplica la textura gris: el tinte sigue libre).
PIEZAS_AO = ('Ropa', 'Ropa2', 'Mangas', 'Botas', 'Brazal', 'Cinto_1', 'Cinto_2', 'Hombrera', 'Capucha')


def oclusion_ropa(objs, fuerza=0.55, alcance=0.07, rayos=24):
    """REB-20: oclusión ambiental por vértice en la ropa (pliegues, bajo el cinto, entre piezas).
    Va en el atributo activo `AO`, que se exporta como COLOR_0 (el motor lo multiplica por la
    textura y el tinte). Ocluyen la ropa (sin la capucha, que puede no estar) y la cabeza."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    base = lambda o: o.name.split('.')[0]
    ropa = [o for o in objs if base(o) in PIEZAS_AO]
    ocl = [o for o in objs if (base(o) in PIEZAS_AO and base(o) != 'Capucha') or base(o).startswith('Cara_')]
    bm_all = bmesh.new()
    for o in ocl:
        me = bpy.data.meshes.new('tmp')
        tmp = bmesh.new()
        tmp.from_mesh(o.data)
        tmp.transform(o.matrix_world)
        tmp.to_mesh(me)
        tmp.free()
        bm_all.from_mesh(me)
        bpy.data.meshes.remove(me)
    tree = BVHTree.FromBMesh(bm_all)
    bm_all.free()
    rng = np.random.default_rng(11)
    dirs = rng.normal(size=(rayos, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    dirs = [Vector(d) for d in dirs]
    for o in ropa:
        me = o.data
        mw = o.matrix_world
        nm = mw.inverted().transposed().to_3x3()
        occ = np.zeros(len(me.vertices))
        for v in me.vertices:
            p = mw @ v.co
            nv = (nm @ v.normal).normalized()
            hits = 0
            for d in dirs:
                dd = d if d.dot(nv) >= 0 else -d
                if tree.ray_cast(p + nv * 0.003, dd, alcance)[0] is not None:
                    hits += 1
            occ[v.index] = hits / rayos
        # un pase de suavizado por aristas: quita el grano de pocos rayos
        e = np.empty(len(me.edges) * 2, np.int64)
        me.edges.foreach_get('vertices', e)
        e = e.reshape(-1, 2)
        suma = occ.copy()
        cuenta = np.ones(len(occ))
        np.add.at(suma, e[:, 0], occ[e[:, 1]])
        np.add.at(suma, e[:, 1], occ[e[:, 0]])
        np.add.at(cuenta, e[:, 0], 1)
        np.add.at(cuenta, e[:, 1], 1)
        occ = suma / cuenta
        luz = 1.0 - fuerza * np.clip(occ, 0, 1) ** 1.2
        li = np.empty(len(me.loops), np.int64)
        me.loops.foreach_get('vertex_index', li)
        rgba = np.ones((len(li), 4), np.float32)
        rgba[:, :3] = luz[li][:, None]
        ca = me.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER')
        ca.data.foreach_set('color', rgba.ravel())
        me.color_attributes.active_color = ca
        me.color_attributes.render_color_index = me.color_attributes.find('AO')
        me.update()


def color_activo_blanco(objs):
    """Se exporta sólo el color activo (COLOR_0). Antes el exportador ponía un COLOR_0 blanco
    de relleno y dejaba los atributos en COLOR_1+, que el motor no usa: las mallas sin `AO`
    exportan un blanco, así que cabeza, pelo y cejas se ven igual que antes."""
    for o in objs:
        me = getattr(o, 'data', None)
        if o.type != 'MESH' or not me.color_attributes or 'AO' in me.color_attributes:
            continue
        ca = me.color_attributes.new('Blanco', 'BYTE_COLOR', 'CORNER')
        ca.data.foreach_set('color', np.ones(len(me.loops) * 4, np.float32))
        me.color_attributes.active_color = ca
        me.color_attributes.render_color_index = me.color_attributes.find('Blanco')


def importar_traje(kind, k):
    prev = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(FANTASY, 'Outfits', f'{GENERO}_{kind}.gltf'))
    H.basura()
    nuevos = [o for o in bpy.context.scene.objects if o not in prev]
    arm = next(o for o in nuevos if o.type == 'ARMATURE')
    arm.scale = (k, k, k)
    bpy.context.view_layer.update()
    piezas = {o.name.replace(f'{GENERO}_{kind}_', ''): o for o in nuevos if o.type == 'MESH'}
    return arm, piezas


def construir(clase, exportar=True):
    kind, fuera = TRAJE[clase]
    # Cuerpo neutro: la ropa está hecha para la base sin deformar.
    H.operaciones_clase = lambda c, s: []
    H.TRI['cuerpo'] = 100000                # sin decimar: sólo queda la cabeza (TRI_CARA)
    H.TRI['cara'] = 100000                 # sin decimar aún: se recorta al cuello y luego
    arm_b, cuerpo, cejas, ojos, k, head_off = H.importar_armazon(clase, SEXO)
    actos = H.cargar_acciones()
    piezas = H.construir_piezas(arm_b, cuerpo, cejas, ojos, clase, SEXO, head_off)
    # La isla UV de la cara cubre toda la piel de la base: Cara_N y Piel se recortan al cuello.
    for o in piezas['caras'] + [cuerpo]:
        recortar_a_cabeza(o, Z_CUELLO * k)
        if o is not cuerpo:
            H.decimar(o, TRI_CARA)
    for corte in ('long', 'bun'):
        if piezas['pelos'].get(corte):
            subir_pelo(piezas['pelos'][corte], piezas['caras'][0])
    if not cuerpo.data.polygons:
        bpy.data.objects.remove(cuerpo, do_unlink=True)
        cuerpo = None
    arm, traje = importar_traje(kind, k)
    # Las piezas de la cabeza pasan al armazón de la ropa (mismos huesos, misma escala).
    for o in [x for x in bpy.context.scene.objects if x.type == 'MESH' and x.parent == arm_b]:
        o.parent = arm
        for m in o.modifiers:
            if m.type == 'ARMATURE':
                m.object = arm
    bpy.data.objects.remove(arm_b, do_unlink=True)
    gris, clases, nrm = textura_gris(kind)
    m_cloth = material_tela(f'heroe_{clase}{SUF}:cloth', gris, nrm, rough=0.85)
    m_trim = material_tela(f'heroe_{clase}{SUF}:trim', gris, nrm, rough=0.6)
    m_gear = material_tela(f'heroe_{clase}{SUF}:gear', gris, nrm, rough=0.35, metal=0.7)
    m_piel = next(m for m in bpy.data.materials if m.name == f'heroe_{clase}{SUF}:skin')
    m_manos = H.ranura(f'heroe_{clase}{SUF}:skin_manos', img=_img(os.path.join(
        FANTASY, 'Modular Parts', f'T_Regular_{GENERO}_Dark_BaseColor.png'), TEX_N // 2))
    m_manos.name = f'heroe_{clase}{SUF}:skin.001'     # misma ranura de tinte que la cara
    for m in (m_piel, m_manos):
        piel_neutra(m)
    pintar_iris(piezas['ojos'], clase)
    ropa = []
    for nombre, o in traje.items():
        if nombre in fuera or nombre not in NOMBRE:
            bpy.data.objects.remove(o, do_unlink=True)
            continue
        repartir_por_color(o, clases, [m_cloth, m_trim, m_gear], m_piel=m_manos)
        H.decimar(o, TRI_ROPA.get(nombre, 800))
        H.renombrar(o, NOMBRE[nombre])
        H.shape_keys_pieza(o)
        ropa.append(o)
    H.encadenar_pelo_largo(arm, piezas['pelos']['long'], 3)
    if ANIME:
        CA.poner_cabeza_anime(arm, f'{clase}{SUF}', Z_CUELLO * k, hombre=SEXO == 'h')
        # REB-13: cejas e iris como piezas propias y peinados nuevos sin huecos (provisional)
        CR.aplicar(arm, f'{clase}{SUF}', SEXO == 'h')
        # REB-20: la base del cuello no asoma sobre el traje
        for o in [x for x in bpy.context.scene.objects if x.type == 'MESH' and x.parent == arm
                  and x.name.startswith('Cara_')]:
            print(f'REB20 cuello {o.name}: {cenir_cuello(o)} vertices recogidos')
    # REB-20: oclusión por vértice en la ropa (tras recortes y decimado)
    oclusion_ropa([x for x in bpy.context.scene.objects if x.type == 'MESH' and x.parent == arm])
    # clips (como heroes_cc0.construir)
    tracks = []
    for dest, src in H.MAPA_CLIPS.items():
        extra = H.extra_lanzar(arm) if dest == 'Lanzar' else None
        tracks.append(H.hornear(arm, actos, src, destino=dest, extra=extra))
    tracks.append(H.hornear(arm, actos, H.ATAQUE[clase], destino='Atacar'))
    for dest in ('Atacar', 'Disparar'):
        a = next(t for t in tracks if t.name == dest)
        f1 = int(a.frame_range[1])
        H.remapear(a, H.plan_golpe(H.pico_adelante(arm, a, 'hand_r'), f1))
    tracks.append(H.hornear(arm, actos, 'Sitting_Idle_Loop', destino='Montar', frames=40,
                           extra=H.extra_montar(arm)))
    reposo = next(t for t in tracks if t.name == 'Reposo')
    for nombre, (dur, poses) in H.EMOTES.items():
        tracks.append(H.emote(arm, nombre, dur, poses, base=reposo))
    for a in tracks:
        H.ajustar_loops(a)
    H.renombrar_huesos(arm)
    for a in tracks:
        H.renombrar_accion(a)
    for o in [x for x in bpy.context.scene.objects if x.type == 'ARMATURE' and x is not arm]:
        bpy.data.objects.remove(o, do_unlink=True)
    ad = arm.animation_data_create()
    ad.action = None
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    for a in tracks:
        tr = ad.nla_tracks.new()
        tr.name = a.name
        tr.strips.new(a.name, int(a.frame_range[0]), a)
    bpy.context.scene.frame_set(1)
    for o in [x for x in bpy.context.scene.objects if x.type == 'MESH' and x.name.startswith('Icosphere')]:
        bpy.data.objects.remove(o, do_unlink=True)
    vis = [arm] + [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.parent == arm]
    total = H.tri_total(vis)
    color_activo_blanco(vis)
    if exportar:
        os.makedirs(SALIDA, exist_ok=True)
        bpy.ops.object.select_all(action='DESELECT')
        for o in vis:
            o.select_set(True)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, f'{clase}{SUF}.glb'),
                                  export_format='GLB', use_selection=True,
                                  export_animations=True, export_animation_mode='NLA_TRACKS',
                                  export_apply=False, export_materials='EXPORT',
                                  export_image_format='AUTO', export_vertex_color='ACTIVE')
    return arm, vis, total


def main(argv):
    global SEXO, GENERO, SUF, SALIDA, ANIME
    ANIME = '--anime' in argv
    if '--sexo' in argv and argv[argv.index('--sexo') + 1] == 'm':
        SEXO, GENERO, SUF = 'm', 'Female', '_f'
        SALIDA = os.path.join(H.RAIZ, 'assets', 'models', 'heroes_m')
    clases = [argv[argv.index('--hero') + 1]] if '--hero' in argv else list(TRAJE)
    for c in clases:
        _, vis, total = construir(c)
        print(f'HEROE_{SEXO.upper()} {c}{SUF}: {total} triangulos, {len(vis) - 1} mallas')


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
