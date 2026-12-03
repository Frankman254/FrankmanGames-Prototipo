# Falcopama v2 (ASSET-FACTORY-02, creador 2026-12-03): malla generada con Pixal3D desde la lámina
# del creador, rehecha aquí para el juego. No sustituye a `falcopama.glb`: es otro modelo.
#
# Entrada: el GLB crudo de pixal3d.cpp (no se versiona; 69 MB):
#   work/claude-assetfactory02/pipeline/generar.sh pixal3d-sv ref/falcolomba/rgba/2_tres_cuartos.png \
#       gen/falcolomba/pixal3d_sv_3q.glb          (ver work/claude-assetfactory02/PIPELINE.md)
# Uso:
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/falcopama_v2/construir_falcopama_v2.py -- \
#       <crudo.glb> assets/models/falcopama.glb <salida.glb> [<salida.blend>]
#
# Pasos:
#  1. Esqueleto, siete clips y anclajes (`mount_seat`, `rider_root`) de la Falcopama original.
#  2. Malla cruda girada 240° (el generador pone de frente la vista 3/4), a la altura de la original.
#  3. Se quita la pluma que el generador sacó del lomo y las plumas horizontales de la grupa.
#  4. Reducción a ~16 500 triángulos.
#  5. Cola nueva de 3 plumas (la central larga) y una pluma larga final en cada ala, de pocos
#     triángulos, crema con punta del color secundario como en la lámina.
#  6. Regiones `montura_<region>` (contrato de paletas de `data/art/<modelo>_variantes.json`) por el
#     color de la textura y la zona del cuerpo; la textura se repinta como color base de la región ×
#     detalle de luz, para que las variantes y el camuflaje (colores del jinete) la tiñan entera.
#     Los ojos van en el material `ojos`, que no se tiñe.
#  7. Huesos del ala, cuello, cabeza y cola encajados en la malla nueva (misma dirección: los clips
#     siguen valiendo) y pesos por zonas con suavizado, en vez del calor automático (rompía el vuelo).
import bpy, bmesh, sys, math, json
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
CRUDO, ORIG, OUT = argv[0], argv[1], argv[2]
BLEND = argv[3] if len(argv) > 3 else None
ROTZ = 240.0
TRI = 16500
TEX = 2048
PALETA = {  # variante base `turquesa_clasica` de data/art/falcopama_v2_variantes.json
    "plumaje_principal": "#efe6c8", "plumaje_secundario": "#178b8e", "mascara_facial": "#103d49",
    "pecho_cresta": "#72c6b7", "pico_garras": "#d89a32", "cuero_silla": "#6b3d2e", "herrajes": "#d6a84b",
}
REGIONES = ["plumaje_principal", "plumaje_secundario", "mascara_facial", "pico_garras", "cuero_silla",
            "herrajes", "ojos"]
R = {n: i for i, n in enumerate(REGIONES)}


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def importar(path):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in antes]


def activo(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


# 1) original: esqueleto, clips y anclajes
o_objs = importar(ORIG)
arm = next(o for o in o_objs if o.type == "ARMATURE")
arm.data.pose_position = "REST"
acciones = list(bpy.data.actions)
for o in [o for o in o_objs if o.type == "MESH"]:
    bpy.data.objects.remove(o)

# 2) malla cruda
g_objs = importar(CRUDO)
mallas = [o for o in g_objs if o.type == "MESH"]
for o in g_objs:
    if o.type != "MESH":
        for h in o.children:
            m = h.matrix_world.copy(); h.parent = None; h.matrix_world = m
activo(mallas[0])
for o in mallas:
    o.select_set(True)
if len(mallas) > 1:
    bpy.ops.object.join()
g = bpy.context.view_layer.objects.active
for o in g_objs:
    if o != g and o.name in bpy.data.objects:
        bpy.data.objects.remove(o)
g.name = "falcopama_v2"
g.rotation_mode = "XYZ"
g.rotation_euler.z += math.radians(ROTZ)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def coords(o):
    co = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


co = coords(g)
lo, hi = co.min(0), co.max(0)
k = 2.0 / (hi[2] - lo[2])  # misma escala que la original (2,01 m con la pluma)
g.scale = (k, k, k)
bpy.ops.object.transform_apply(scale=True)
co = coords(g)
lo, hi = co.min(0), co.max(0)
g.location = Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, 0.009 - lo[2]))
bpy.ops.object.transform_apply(location=True)

# 3) quitar la pluma del lomo y las plumas horizontales de la grupa
bm = bmesh.new(); bm.from_mesh(g.data)
fuera = [v for v in bm.verts if (v.co.z > 1.47 and v.co.y > -0.2)
         or (v.co.y > 0.5 and abs(v.co.x) < 0.34 and v.co.z < 1.05)]
bmesh.ops.delete(bm, geom=fuera, context="VERTS")
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
# islas sueltas pequeñas (restos del corte)
bm.faces.ensure_lookup_table()
visto, borrar = set(), []
for f in bm.faces:
    if f.index in visto:
        continue
    isla, pila = [], [f]
    while pila:
        x = pila.pop()
        if x.index in visto:
            continue
        visto.add(x.index); isla.append(x)
        pila += [y for e in x.edges for y in e.link_faces if y.index not in visto]
    if len(isla) < 200:
        borrar += isla
bmesh.ops.delete(bm, geom=borrar, context="FACES")
bm.to_mesh(g.data); bm.free()

# 4) reducción
activo(g)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT")
tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
for _ in range(6):
    if tri(g) <= TRI:
        break
    d = g.modifiers.new("reducir", "DECIMATE"); d.ratio = 0.99 * TRI / tri(g)
    bpy.ops.object.modifier_apply(modifier=d.name)
print("CUERPO triángulos", tri(g))

# 6) regiones por color de textura y zona
img = next(n.image for m in g.data.materials if m and m.use_nodes for n in m.node_tree.nodes
           if n.type == "TEX_IMAGE" and n.image)
if img.size[0] != TEX:
    img.scale(TEX, TEX)
W = img.size[0]
px = np.empty(W * W * 4, np.float32); img.pixels.foreach_get(px)
px = px.reshape(W, W, 4)[..., :3].copy()  # fila 0 = abajo (v=0)
uv = g.data.uv_layers.active.data
n_loops = len(g.data.loops)
uvs = np.empty(n_loops * 2, np.float32); uv.foreach_get("uv", uvs); uvs = uvs.reshape(-1, 2)
co = coords(g)


def hsv(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn + 1e-6
    r, gg, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((gg - b) / d) % 6, np.where(mx == gg, (b - r) / d + 2, (r - gg) / d + 4)) / 6
    return h, np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0), mx


caras = g.data.polygons
centro = np.array([np.mean([co[v] for v in p.vertices], 0) for p in caras])
uvc = np.array([uvs[list(p.loop_indices)].mean(0) for p in caras])
muestra = px[np.clip((uvc[:, 1] * W).astype(int), 0, W - 1), np.clip((uvc[:, 0] * W).astype(int), 0, W - 1)]
h, s, v = hsv(muestra)
cabeza = (centro[:, 1] < -0.5) & (centro[:, 2] > 0.7)
# ojos: centros de las pupilas (lo más negro de la cabeza a cada lado)
reg = np.full(len(caras), R["plumaje_principal"])
for lado in (-1, 1):
    sel = (cabeza & (v < 0.12) & (np.sign(centro[:, 0]) == lado) & (np.abs(centro[:, 0]) > 0.04)
           & (np.abs(centro[:, 0]) < 0.3) & (centro[:, 2] > 0.85))
    if sel.sum() >= 3:
        c = centro[sel].mean(0)
        reg[np.linalg.norm(centro - c, axis=1) < 0.085] = R["ojos"]
        print("OJO", lado, c.round(3), int(sel.sum()))
libre = reg != R["ojos"]
dorado = (h > 0.05) & (h < 0.17) & (s > 0.4) & (v > 0.4)
pico = dorado & ((centro[:, 2] < 0.45) | (centro[:, 1] < -0.9))
reg[libre & pico] = R["pico_garras"]
# silla: sobre el lomo, cuero marrón (oscuro) y herrajes dorados (claros); fuera del lomo el
# crema sombreado que caiga en «dorado» se queda en el plumaje principal
lomo = (np.abs(centro[:, 0]) < 0.42) & (centro[:, 2] > 0.85) & (centro[:, 1] > -0.4) & (centro[:, 1] < 0.6)
marron = (h < 0.13) & (s > 0.3) & (v > 0.12) & (v < 0.62)
reg[libre & lomo & marron & ~pico] = R["cuero_silla"]
reg[libre & lomo & dorado & ~marron & ~pico] = R["herrajes"]
dorado = dorado | marron
teal = ((h > 0.35) & (h < 0.62) & (s > 0.15)) | (v < 0.22)
dorado = dorado & (pico | lomo)  # lo dorado fuera de pico y silla puede ser secundario/crema
reg[libre & ~dorado & teal & cabeza] = R["mascara_facial"]
reg[libre & ~dorado & teal & ~cabeza] = R["plumaje_secundario"]
rojo = ((h < 0.05) | (h > 0.9)) & (s > 0.3) & (v < 0.7)
reg[libre & ~dorado & rojo] = R["plumaje_secundario"]
print("REGIONES", {n: int((reg == i).sum()) for n, i in R.items()})

# textura repintada: color base de la región × detalle de luz (los ojos conservan el original)
mapa = np.full((W, W), -1, np.int8)
for fi, p in enumerate(caras):
    L = list(p.loop_indices)
    for a in range(1, len(L) - 1):
        t = uvs[[L[0], L[a], L[a + 1]]] * W
        x0, y0 = np.floor(t.min(0)).astype(int); x1, y1 = np.ceil(t.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, W - 1), min(y1, W - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = t
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9:
            continue
        l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / den
        l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / den
        dentro = (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
        sub = mapa[y0:y1 + 1, x0:x1 + 1]
        sub[dentro] = reg[fi]
cubierto = mapa >= 0
for _ in range(6):  # dilatar para que el filtrado de los bordes de isla no mezcle colores
    hueco = mapa < 0
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        vec = np.roll(np.roll(mapa, dy, 0), dx, 1)
        mapa = np.where(hueco & (vec >= 0), vec, mapa)
        hueco = mapa < 0
lum = px @ np.array([0.299, 0.587, 0.114], np.float32)
nuevo = px.copy()
for n, i in R.items():
    if n == "ojos":
        continue
    sel = mapa == i
    if not sel.any():
        continue
    med = np.median(lum[sel & cubierto]) if (sel & cubierto).any() else 0.5
    det = np.clip(lum[sel] / max(med, 0.05), 0.55, 1.3)
    nuevo[sel] = np.clip(hexrgb(PALETA[n])[None, :] * det[:, None], 0, 1)
# dos parches lisos libres para las plumas nuevas (crema y secundario)
parches = {}
paso = 24
for yy in range(0, W - paso, paso):
    for xx in range(0, W - paso, paso):
        if len(parches) == 2:
            break
        if (mapa[yy:yy + paso, xx:xx + paso] < 0).all():
            n = ["plumaje_principal", "plumaje_secundario"][len(parches)]
            nuevo[yy:yy + paso, xx:xx + paso] = hexrgb(PALETA[n])
            parches[n] = ((xx + paso / 2) / W, (yy + paso / 2) / W)
assert len(parches) == 2, "no hay hueco libre en el atlas para las plumas"
salida = np.concatenate([nuevo, np.ones((W, W, 1), np.float32)], -1)
tex = bpy.data.images.new("falcopama_v2_color", W, W, alpha=False)
tex.pixels.foreach_set(salida.ravel())
tex.pack()

# materiales por región (todos con la misma textura)
g.data.materials.clear()
for m in list(bpy.data.materials):  # los del original y del crudo: sin ellos no hay sufijos .001
    bpy.data.materials.remove(m)
for n in REGIONES:
    m = bpy.data.materials.new("ojos" if n == "ojos" else f"montura_{n}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = tex
    m.node_tree.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.45 if n == "ojos" else 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    g.data.materials.append(m)
g.data.polygons.foreach_set("material_index", reg.astype(np.int32))
for im in list(bpy.data.images):
    if im != tex and im.users == 0:
        bpy.data.images.remove(im)

# 7a) huesos encajados en la malla nueva (se trasladan sin girar: los clips siguen valiendo)
activo(arm)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
mover = {
    "neck": (0, -0.30, -0.35), "head": (0, -0.30, -0.35),
    "tail": (0, -0.21, -0.21), "tailTip": (0, -0.21, -0.21),
}
for lado, sx in (("L", 1), ("R", -1)):
    for n in [f"wing_{lado}", f"wingTip_{lado}"] + [f"prim_{lado}_{i}" for i in range(8)]:
        mover[n] = (-0.10 * sx, -0.03, -0.17)
for n, d in mover.items():
    b = eb[n]; b.use_connect = False
    dv = Vector(d); b.head += dv; b.tail += dv
bpy.ops.object.mode_set(mode="OBJECT")
huesos = {b.name: (np.array(arm.matrix_world @ b.head_local), np.array(arm.matrix_world @ b.tail_local))
          for b in arm.data.bones if b.use_deform}


def dist_seg(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab[None, :]), axis=1)


# 7b) pesos por zonas
co = coords(g)
x, y, z = co[:, 0], co[:, 1], co[:, 2]
zonas = []
for lado, sx in (("L", 1), ("R", -1)):
    zonas.append(((z < 0.5) & (x * sx > 0.04), [f"thigh_{lado}", f"shin_{lado}", f"foot_{lado}", "hips"]))
    zonas.append(((np.abs(x) > 0.32) & (x * sx > 0) & (z >= 0.5),
                  [f"wing_{lado}", f"wingTip_{lado}"]))  # ala plegada: sin las primarias (abanican y la rasgan)
zonas.append(((y < -0.45) & (z > 0.7) & (np.abs(x) <= 0.32), ["head", "neck"]))
zonas.append(((y > 0.45) & (np.abs(x) <= 0.32) & (z >= 0.5), ["tail", "tailTip", "hips"]))
asignado = np.zeros(len(co), bool)
pesos = {n: np.zeros(len(co), np.float32) for n in huesos}
for sel, nombres in zonas + [(np.ones(len(co), bool), ["chest", "hips", "neck"])]:
    sel = sel & ~asignado
    if not sel.any():
        continue
    D = np.stack([dist_seg(co[sel], *huesos[n]) for n in nombres], 1)
    w = 1 / (D + 0.03) ** 4
    orden = np.argsort(-w, 1)
    w[np.arange(len(w))[:, None], orden[:, 3:]] = 0
    w /= w.sum(1, keepdims=True)
    for j, n in enumerate(nombres):
        pesos[n][sel] = w[:, j]
    asignado |= sel
for n, w in pesos.items():
    vg = g.vertex_groups.new(name=n)
    for val in np.unique(np.round(w[w > 1e-3], 3)):
        idx = np.nonzero(np.round(w, 3) == val)[0].tolist()
        vg.add(idx, float(val), "REPLACE")
activo(g)
bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
bpy.ops.object.vertex_group_smooth(group_select_mode="ALL", factor=0.5, repeat=4)
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode="OBJECT")


# 5) plumas nuevas (objeto aparte con sus pesos, luego se une)
def pluma(nombre, raiz, dirv, lado, largo, ancho, filas, punta, huesos_t):
    """Pluma lanceolada con nervio: 4 vértices por fila (borde, lomo, borde, vientre), punta
    dentada del color secundario. huesos_t: [(hueso, peso_en_raíz, peso_en_punta)]."""
    dirv = Vector(dirv).normalized(); lado = Vector(lado).normalized()
    nrm = dirv.cross(lado).normalized()
    lado = nrm.cross(dirv).normalized()
    me = bpy.data.meshes.new(nombre); ob = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(ob)
    bmp = bmesh.new(); filas_v, ts = [], []
    for i in range(filas + 1):
        t = i / filas
        w = ancho * (math.sin(math.pi * min(t * 1.08, 1.0)) ** 0.7) * (1 - 0.25 * t) + 0.004
        if t > 1 - punta and i % 2 == 1:
            w *= 0.62  # muescas de la punta
        th = 0.012 * (1 - t) + 0.003
        c = Vector(raiz) + dirv * (largo * t) + nrm * (largo * 0.07 * math.sin(math.pi * t))
        filas_v.append([bmp.verts.new(c - lado * w), bmp.verts.new(c + nrm * th),
                        bmp.verts.new(c + lado * w), bmp.verts.new(c - nrm * th)])
        ts.append(t)
    for i in range(filas):
        a, b = filas_v[i], filas_v[i + 1]
        for j in range(4):
            f = bmp.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]))
            f.material_index = R["plumaje_secundario"] if ts[i] >= 1 - punta else R["plumaje_principal"]
    bmp.faces.new(filas_v[0][::-1]).material_index = R["plumaje_principal"]
    bmp.to_mesh(me); bmp.free()
    for m in g.data.materials:
        me.materials.append(m)
    uvl = me.uv_layers.new(name=g.data.uv_layers.active.name)
    for p in me.polygons:
        u = parches["plumaje_secundario" if p.material_index == R["plumaje_secundario"] else "plumaje_principal"]
        for li in p.loop_indices:
            uvl.data[li].uv = u
    t_v = np.array([ts[i // 4] for i in range(len(me.vertices))])
    for hb, w0, w1 in huesos_t:
        vg = ob.vertex_groups.new(name=hb)
        for i, t in enumerate(t_v):
            vg.add([i], float(w0 + (w1 - w0) * t), "REPLACE")
    return ob


hd = Vector(huesos["tail"][0])
cola_dir = Vector(huesos["tailTip"][1] - huesos["tail"][0]).normalized()
plumas = [pluma("cola_c", hd, cola_dir, (1, 0, 0), 1.35, 0.095, 14, 0.3,  # la larga: lleva la altura a ~2 m
                [("tail", 1.0, 0.25), ("tailTip", 0.0, 0.75)])]
for sx in (-1, 1):
    d = (Vector(cola_dir) + Vector((0.42 * sx, 0.12, -0.18))).normalized()
    plumas.append(pluma(f"cola_{sx}", hd + Vector((0.035 * sx, 0, -0.01)), d, (1, 0, 0), 0.7, 0.075, 10, 0.35,
                        [("tail", 1.0, 0.4), ("tailTip", 0.0, 0.6)]))
for lado, sx in (("L", 1), ("R", -1)):
    p7 = huesos[f"prim_{lado}_7"]
    raiz = Vector(p7[0]) + Vector((0.05 * sx, 0.02, 0.0))
    d = Vector((0.16 * sx, 0.62, 0.55)).normalized()
    plumas.append(pluma(f"ala_{lado}", raiz, d, (0, 0, 1), 1.0, 0.11, 12, 0.3,
                        [(f"wingTip_{lado}", 1.0, 1.0)]))
activo(g)
for p in plumas:
    p.select_set(True)
bpy.ops.object.join()
g = bpy.context.view_layer.objects.active
g.name = "falcopama_v2"
bpy.ops.object.shade_smooth()

# montaje en el esqueleto y exportación con los clips
g.parent = arm
g.modifiers.new("Huesos", "ARMATURE").object = arm
for m in list(bpy.data.meshes):
    if m.users == 0:
        bpy.data.meshes.remove(m)
for m in list(bpy.data.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)
arm.data.pose_position = "POSE"
arm.animation_data_create()
for a in acciones:
    a.use_fake_user = True
    t = arm.animation_data.nla_tracks.new(); t.name = a.name
    t.strips.new(a.name, int(a.frame_range[0]), a)
arm.animation_data.action = None
sin_peso = sum(1 for v in g.data.vertices if not any(x.weight > 1e-4 for x in v.groups))
if BLEND:
    bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_image_format="JPEG",
                          export_jpeg_quality=90)
info = {"triangulos": tri(g), "vertices": len(g.data.vertices), "sin_peso": sin_peso,
        "materiales": [m.name for m in g.data.materials], "clips": [a.name for a in acciones],
        "regiones_caras": {n: int((reg == i).sum()) for n, i in R.items()}, "parches_uv": parches}
print("FALCOPAMA_V2", json.dumps(info, ensure_ascii=False))
