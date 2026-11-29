"""PJ-H04 — cabeza anime sobre el cuerpo nuevo de los héroes (heroe_hombre.py --sexo m --anime).

Creador 2026-11-28: «para las versiones mujeres debe tener la de la diablica espeja que ya la
dejamos pulida … la idea es que se vea estilo anime al final y reutilizar el cuerpo de los
modelos y sus posiciones animaciones etc».

Se toma la cabeza de `assets/models/diablica_espejo.glb` (malla `Cuerpo` del cuello hacia
arriba, con su textura pintada, y el flequillo `Pelo`), se escala y se lleva al hueso de la
cabeza del héroe, y hereda los pesos de la cara UBC (`Cara_0`) por cercanía, así que se mueve
con los mismos clips. La coronilla, que en la Diablica tapa el tocado, se cubre con un casquete
de pelo sacado de la propia cabeza.

Ranuras: la cara pintada va a `:rostro` (sin tinte: lleva ojos, pecas y rubor pintados); el
pelo y el casquete, a `:hair` con la textura pasada a gris para que el motor los tiña.
"""
import os

import bmesh
import bpy
import numpy as np
from mathutils import Vector

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIABLICA = os.path.join(RAIZ, 'assets', 'models', 'diablica_espejo.glb')
TRI_CABEZA = 2200          # PROPUESTA: cabeza y cuello anime, por variante


def _mundo(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]


def _cortar(obj, quitar):
    """Quita las caras para las que `quitar(lista de puntos de mundo)` es cierto."""
    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for f in reversed(list(bm.faces)):
        if quitar([mw @ v.co for v in f.verts]):
            bm.faces.remove(f)
    for v in reversed([x for x in bm.verts if not x.link_faces]):
        bm.verts.remove(v)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def _a_gris(mat):
    """Textura del material a gris claro (para que el tinte del motor mande)."""
    for nd in mat.node_tree.nodes:
        # sólo el color base: el mapa de metal/rugosidad se queda como está
        if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] and \
                not nd.image.name.endswith('_mr'):
            im = nd.image
            px = np.array(im.pixels[:]).reshape(-1, 4)
            lum = px[:, :3] @ np.array([0.299, 0.587, 0.114])
            g = np.clip(0.85 + (lum - np.median(lum)) * 0.9, 0.3, 1.0)
            px[:, :3] = g[:, None]
            nuevo = bpy.data.images.new(im.name + '_gris', im.size[0], im.size[1], alpha=True)
            nuevo.pixels[:] = px.ravel()
            nuevo.pack()
            nd.image = nuevo


def _pesos_de(fuente, obj, arm):
    """Cada vértice de `obj` toma los pesos del vértice de `fuente` más cercano (en mundo)."""
    pf = np.array([tuple(p) for p in _mundo(fuente)])
    nombres = [g.name for g in fuente.vertex_groups]
    M = np.zeros((len(pf), len(nombres)))
    for v in fuente.data.vertices:
        for ge in v.groups:
            M[v.index, ge.group] = ge.weight
    for g in list(obj.vertex_groups):
        obj.vertex_groups.remove(g)
    grupos = [obj.vertex_groups.new(name=n) for n in nombres]
    for i, p in enumerate(_mundo(obj)):
        j = int(np.argmin(((pf - np.array(tuple(p))) ** 2).sum(1)))
        for k in np.nonzero(M[j])[0]:
            grupos[int(k)].add([i], float(M[j, k]), 'REPLACE')
    for m in list(obj.modifiers):
        obj.modifiers.remove(m)
    mw = obj.matrix_world.copy()
    obj.parent = arm
    obj.matrix_world = mw
    obj.modifiers.new('arm', 'ARMATURE').object = arm


def trasplantar(arm, cara, z_cuello, pref, hombre=False):
    """Pone la cabeza de la Diablica en lugar de `cara` (Cara_0 del héroe). Devuelve
    (cabeza, pelo) ya ligados a `arm`. `z_cuello`: altura (mundo) del borde del cuello."""
    bpy.context.view_layer.update()
    pc = _mundo(cara)
    c_top = max(p.z for p in pc)
    c_x = (max(p.x for p in pc) + min(p.x for p in pc)) / 2
    # la barbilla del héroe: el punto más bajo de la cara por delante
    frente = [p for p in pc if p.y < min(q.y for q in pc) + 0.04]
    c_barba = min(p.z for p in frente)
    c_y = sum(p.y for p in pc) / len(pc)

    prev = set(bpy.data.objects)
    prev_act = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=DIABLICA)
    nuevos = [o for o in bpy.data.objects if o not in prev]
    # los clips de la Diablica chocarían de nombre con los del héroe (Atacar → Atacar.001)
    for a in [x for x in bpy.data.actions if x not in prev_act]:
        bpy.data.actions.remove(a)
    d_cuerpo = next(o for o in nuevos if o.name.startswith('Cuerpo'))
    d_pelo = next(o for o in nuevos if o.name.startswith('Pelo'))
    for o in (d_cuerpo, d_pelo):
        o.modifiers.clear()
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        o.data = o.data.copy()
        bpy.context.view_layer.update()
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        if o.data.shape_keys:
            o.shape_key_clear()
    if hombre:
        masculinizar(d_cuerpo, d_pelo)
    pd = _mundo(d_cuerpo)
    d_top = max(p.z for p in pd)
    cabeza_d = [p for p in pd if p.z > d_top - 0.32]
    d_frente = min(p.y for p in cabeza_d)
    d_barba = min(p.z for p in cabeza_d if p.y < d_frente + 0.04 and abs(p.x) < 0.03)
    d_y = sum(p.y for p in cabeza_d) / len(cabeza_d)
    # misma altura de cabeza (barbilla → coronilla); un poco mayor, estilo anime
    s = (c_top - c_barba) / (d_top - d_barba) * 1.08
    # el cuello de la Diablica lleva la blusa pegada: se deja sólo un palmo bajo la barbilla
    z_corte_d = max(d_barba + (z_cuello - c_barba) / s, d_barba - 0.05)
    _cortar(d_cuerpo, lambda ws: min(w.z for w in ws) < z_corte_d)
    _cortar(d_pelo, lambda ws: max(w.z for w in ws) < z_corte_d)

    def llevar(o):
        for v in o.data.vertices:
            p = v.co
            v.co = Vector((c_x + (p.x) * s, c_y + (p.y - d_y) * s, c_barba + (p.z - d_barba) * s))
        o.data.update()
    for o in (d_cuerpo, d_pelo):
        llevar(o)
    # nada de piel por detrás bajo la nuca (asomaría sobre el cuello del traje)
    z0 = min(v.co.z for v in d_cuerpo.data.vertices)
    _cortar(d_cuerpo, lambda ws: min(w.z for w in ws) < z0 + 0.08 and max(w.y for w in ws) > 0.075)
    # del pelo de la Diablica sólo el flequillo y los mechones de los lados: la coleta de atrás
    # chocaría con los cortes del héroe
    _cortar(d_pelo, lambda ws: min(w.y for w in ws) > c_y + 0.01)

    m_rostro = d_cuerpo.data.materials[0]
    m_rostro.name = f'heroe_{pref}:rostro'
    # el atlas de la Diablica es de 2048 y casi todo es ropa: a 1024 la cara sigue nítida
    for nd in m_rostro.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] > 1024:
            nd.image = nd.image.copy()
            nd.image.scale(1024, 1024)
            nd.image.pack()
    m_hair = d_pelo.data.materials[0]
    m_hair.name = f'heroe_{pref}:hair.009'     # misma ranura de tinte que los peinados
    # la cabeza va ligera: ~ lo mismo que la cara UBC con cuello
    dec = d_cuerpo.modifiers.new('dec', 'DECIMATE')
    dec.ratio = min(1.0, TRI_CABEZA / max(1, sum(len(p.vertices) - 2 for p in d_cuerpo.data.polygons)))
    bpy.context.view_layer.objects.active = d_cuerpo
    bpy.ops.object.modifier_apply(modifier='dec')
    for o in (d_cuerpo, d_pelo):
        _pesos_de(cara, o, arm)
    for o in nuevos:
        if o.name in bpy.data.objects and o not in (d_cuerpo, d_pelo):
            bpy.data.objects.remove(o, do_unlink=True)
    return d_cuerpo, d_pelo


def _ajustar_peinado(peinado, cara_vieja, cabeza):
    """Escala un peinado UBC desde la cabeza vieja a la anime (mismo centro de cráneo y misma
    coronilla, con 4 mm de holgura) para que tape la calva que en la Diablica cubre el tocado."""
    bpy.context.view_layer.update()

    def caja(o):
        ps = _mundo(o)
        top = max(p.z for p in ps)
        cr = [p for p in ps if p.z > top - 0.12]          # el cráneo, sin cuello ni barbilla
        lo = Vector((min(p.x for p in cr), min(p.y for p in cr), min(p.z for p in cr)))
        hi = Vector((max(p.x for p in cr), max(p.y for p in cr), top))
        return lo, hi
    lo0, hi0 = caja(cara_vieja)
    lo1, hi1 = caja(cabeza)
    k = Vector(((hi1.x - lo1.x) / (hi0.x - lo0.x), (hi1.y - lo1.y) / (hi0.y - lo0.y),
                (hi1.x - lo1.x) / (hi0.x - lo0.x))) * 1.03
    c0 = Vector(((lo0.x + hi0.x) / 2, (lo0.y + hi0.y) / 2, hi0.z))
    c1 = Vector(((lo1.x + hi1.x) / 2, (lo1.y + hi1.y) / 2, hi1.z + 0.004))
    inv = peinado.matrix_world.inverted()
    mw = peinado.matrix_world
    for v in peinado.data.vertices:
        w = mw @ v.co - c0
        v.co = inv @ (c1 + Vector((w.x * k.x, w.y * k.y, w.z * k.z)))
    peinado.data.update()


def poner_cabeza_anime(arm, pref, z_cuello, hombre=False):
    """Sustituye cara, ojos y cejas UBC por la cabeza anime. Cada corte UBC (Pelo_short, long,
    bun) se escala a la cabeza nueva y se le une el flequillo de la Diablica. Sólo hay Cara_0
    hasta que haya caras propias (PJ-H04)."""
    escena = bpy.context.scene.objects
    cara = next(o for o in escena if o.type == 'MESH' and o.name == 'Cara_0')
    cabeza, flequillo = trasplantar(arm, cara, z_cuello, pref, hombre)
    # el motor pone el color de pelo como factor base: textura gris clara, igual que los cortes
    _a_gris(flequillo.data.materials[0])
    for o in [x for x in escena if x.type == 'MESH' and x.name.startswith('Pelo_') and
              x.parent == arm and x is not flequillo]:
        _ajustar_peinado(o, cara, cabeza)
        f = flequillo.copy()
        f.data = flequillo.data.copy()
        bpy.context.scene.collection.objects.link(f)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        f.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.join()
    bpy.data.objects.remove(flequillo, do_unlink=True)
    for o in [x for x in escena if x.type == 'MESH' and x.parent == arm and
              (x.name.split('.')[0] == 'Ojos' or x.name.startswith(('Cara_', 'Ceja_')))]:
        bpy.data.objects.remove(o, do_unlink=True)
    cabeza.name = 'Cara_0'      # una sola: el motor la usa para cualquier variante (pieceChooser)
    return cabeza



# --- Cara de hombre (PJ-H04, hojas de Codex: ojos más rasgados, cejas bajas y rectas, mandíbula
# marcada, cuello ancho, sin rubor ni pecas). Medidas en el espacio de la Diablica (m). PROPUESTA.
OJO_X, OJO_Z, OJO_R = 0.041, 1.457, (0.034, 0.030)
CEJA_Z = 1.497
BOCA_Z, BARBA_Z = 1.398, 1.358


def _suave(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def _deformar_cara(o, frente):
    mw = o.matrix_world
    inv = mw.inverted()
    for v in o.data.vertices:
        p = mw @ v.co
        x, y, z = p.x, p.y, p.z
        delante = _suave((0.09 - (y - frente)) / 0.03)        # 1 en la cara, 0 hacia la nuca
        # ojos: más estrechos de arriba abajo (sobre todo el párpado de arriba)
        for sx in (-1, 1):
            dx = (x - sx * OJO_X) / OJO_R[0]
            dz = (z - OJO_Z) / OJO_R[1]
            w = _suave(1 - (dx * dx + dz * dz) ** 0.5) * delante
            if w > 0:
                k = 0.56 if z > OJO_Z else 0.80
                z = z + (OJO_Z + (z - OJO_Z) * k - z) * w
                x = x + (sx * OJO_X + (x - sx * OJO_X) * 0.94 - x) * w
        # cejas: más bajas y con el extremo de dentro caído (gesto serio)
        wc = _suave(1 - abs(z - CEJA_Z) / 0.016) * _suave(1 - (abs(x) - 0.07) / 0.02) * delante
        z -= wc * (0.004 + 0.005 * _suave(1 - abs(x) / 0.04))
        # cara más larga: de los ojos para abajo baja un poco
        wl = _suave((OJO_Z - 0.02 - z) / 0.05)
        z -= 0.008 * wl
        # mandíbula: más ancha y cuadrada bajo la boca; barbilla algo más larga
        wj = _suave((BOCA_Z + 0.01 - z) / 0.04) * _suave((z - (BARBA_Z - 0.03)) / 0.02)
        x *= 1 + 0.14 * wj
        wb = _suave((BOCA_Z - z) / 0.04) * _suave(1 - abs(x) / 0.03) * delante
        z -= 0.005 * wb
        # cuello más grueso
        wn = _suave((BARBA_Z - 0.005 - z) / 0.03)
        k = 1 + 0.22 * wn
        x *= k
        y = (y - (frente + 0.10)) * (1 + 0.15 * wn) + frente + 0.10
        v.co = inv @ Vector((x, y, z))
    o.data.update()


def _mascara_uv(o, W, H, elegir):
    me = o.data
    mw = o.matrix_world
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    mask = np.zeros((H, W), bool)
    for t in me.loop_triangles:
        ps = [mw @ me.vertices[i].co for i in t.vertices]
        if not elegir(sum(ps, Vector()) / 3):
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
        dentro = (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
        gx, gy = gx[dentro], gy[dentro]
        ok = (gx >= 0) & (gx < W) & (gy >= 0) & (gy < H)
        mask[gy[ok], gx[ok]] = True
    return mask


def _dilatar(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r:
                out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def _limpiar_rostro(o, frente):
    """Quita pecas y rubor de la textura en las mejillas y la nariz (copia de la imagen)."""
    me = o.data
    mw = o.matrix_world
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    mat = me.materials[0]
    nodo = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and
                not n.image.name.endswith('_mr'))
    im = nodo.image.copy()
    im.name = nodo.image.name + '_hombre'
    nodo.image = im
    W, H = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(H, W, 4)
    mask = _mascara_uv(o, W, H, lambda c: c.y < frente + 0.09 and BOCA_Z - 0.005 < c.z < OJO_Z - 0.012)
    cejas = _mascara_uv(o, W, H, lambda c: c.y < frente + 0.09 and abs(c.z - CEJA_Z) < 0.014
                        and abs(c.x) < 0.075)
    if not mask.any():
        return
    rgb = px[..., :3]
    # color de piel de referencia: la mediana de la zona, sin los puntos más oscuros ni rojos
    zona = rgb[mask]
    lum = zona.mean(1)
    base = np.median(zona[lum > np.percentile(lum, 40)], axis=0)
    # pecas (más oscuras que la piel) y rubor (más rojo que la piel): se llevan a la piel
    l_px = rgb.mean(2)
    rojo = (rgb[..., 0] - rgb[..., 1]) - (base[0] - base[1])
    oscuro = base.mean() - l_px
    fuerza = np.clip(np.maximum(oscuro / 0.12, rojo / 0.08), 0, 1)
    fuerza = np.where(mask & (oscuro < 0.30), fuerza, 0)[..., None]   # sin tocar líneas muy oscuras
    rgb[:] = rgb * (1 - fuerza) + base * fuerza
    # cejas más gruesas y oscuras: el trazo (más oscuro que la piel) se ensancha 3 px
    if cejas.any():
        trazo = cejas & (rgb.mean(2) < base.mean() - 0.18)
        if trazo.any():
            col = np.median(rgb[trazo], axis=0) * 0.75
            nuevo = _dilatar(trazo, 3) & cejas
            rgb[nuevo] = col
    im.pixels.foreach_set(px.ravel())
    im.pack()


def masculinizar(cuerpo, pelo):
    """Cara de hombre a partir de la de la Diablica (en su espacio, antes de llevarla al héroe):
    deforma ojos, cejas, mandíbula y cuello, y limpia pecas y rubor. Del pelo sólo queda el
    flequillo de en medio (los mechones largos de los lados son de ella)."""
    bpy.context.view_layer.update()
    frente = min((cuerpo.matrix_world @ v.co).y for v in cuerpo.data.vertices
                 if (cuerpo.matrix_world @ v.co).z > BARBA_Z)
    _limpiar_rostro(cuerpo, frente)
    _deformar_cara(cuerpo, frente)
    _cortar(pelo, lambda ws: min(w.z for w in ws) < OJO_Z - 0.01)
