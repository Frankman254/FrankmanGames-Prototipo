"""Caballo criollo, mula de carga, tapir de monte y lobo espiritual desde bases CC0 de Quaternius.

Pedido del creador (2026-11-28): «pule las demas mascotas tambien y las monturas que tenemos»,
con bases CC0 aprobadas («Sí, las tres») y la regla de no copiar y pegar: cada base se cambia.

  caballo  (Horse)  montura: cuello más grueso, crin y cola más tupidas, calcetines blancos
                    cruzados, manta turquesa con franja dorada, silla con fuste y teja, cincha,
                    estribos y bozal.
  mula     (Donkey) montura: orejas más largas, crin rapada, hocico claro, albarda con manta de
                    rayas, alforjas, cobija enrollada y cincha.
  tapir    (Donkey) montura: cuerpo de barril, cuello corto, trompa, orejas pequeñas y redondas,
                    sin crin, cola corta, patas cortas, cría de rayas claras en el lomo y una
                    silla baja de cuero.
  lobo     (Wolf)   mascota: cabeza, orejas y cola de mascota, gorguera de mechones, cresta de
                    llamas en el lomo, marca en la frente, punta de la cola y de las orejas de
                    brillo y ojos encendidos; clip nuevo «Aullar» (cabeza arriba).

Monturas: un solo material `montura_cuerpo` con color por vértice (presupuesto de la familia
montura: 3 materiales), clips `Reposo`, `walk` y `Trotar` que entiende src/render/mountView.ts y
el anclaje `rider_root` en el lomo, colgado del hueso del torso para seguir la animación.
Mascota: materiales con las ranuras de paleta del juego (skin, cloth, hair, trim, brillo_*).

Uso (sin interfaz):
  Blender -b --factory-startup --python scripts/blender/animales_cc0.py -- <tipo> <base.glb> <salida.glb>
"""
from __future__ import annotations

import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

argv = sys.argv[sys.argv.index("--") + 1 :]
KIND, SRC, OUT = argv[0], argv[1], argv[2]
MOUNT = KIND in ("caballo", "mula", "tapir")

# Altura final (m, con orejas) antes de la escala del objeto (`mount.scale` 1,1 / 0,9 / 0,95).
ALTURA = {"caballo": 1.75, "mula": 1.55, "tapir": 1.2, "lobo": 0.95}[KIND]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm)
for o in [o for o in bpy.data.objects if o.type == "MESH" and o is not body]:
    bpy.data.objects.remove(o, do_unlink=True)

W = body.matrix_world.copy()
Wi = W.inverted()
me = body.data
gidx = {g.name: g.index for g in body.vertex_groups}
gname = {g.index: g.name for g in body.vertex_groups}


def B(name: str, tail: bool = False) -> Vector:
    b = arm.data.bones[name]
    return arm.matrix_world @ (b.tail_local if tail else b.head_local)


def wsum(v, names) -> float:
    ids = {gidx[n] for n in names if n in gidx}
    return min(1.0, sum(g.weight for g in v.groups if g.group in ids))


def on_polyline(p: Vector, pts: list[Vector]) -> Vector:
    best, bd = pts[0], 1e9
    for a, b in zip(pts, pts[1:]):
        ab = b - a
        t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        q = a + ab * t
        if (p - q).length < bd:
            best, bd = q, (p - q).length
    return best


def deform(fn) -> None:
    for v in me.vertices:
        p = W @ v.co
        v.co = Wi @ fn(v, p)


def srgb(h: str) -> tuple[float, float, float]:
    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return tuple(lin(int(h[i : i + 2], 16) / 255) for i in (1, 3, 5))


# --- Materiales de trabajo (las monturas los convierten en color por vértice al final) ------
MATS: dict[str, bpy.types.Material] = {}


def mat(name: str, hexcol: str, emit: float = 0.0) -> bpy.types.Material:
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes["Principled BSDF"]
        c = (*srgb(hexcol), 1)
        bsdf.inputs["Base Color"].default_value = c
        bsdf.inputs["Roughness"].default_value = 0.8
        if emit:
            bsdf.inputs["Emission Color"].default_value = c
            bsdf.inputs["Emission Strength"].default_value = emit
        m["hex"] = hexcol
        MATS[name] = m
    return MATS[name]


def slot_of(m: bpy.types.Material) -> int:
    for i, x in enumerate(me.materials):
        if x == m:
            return i
    me.materials.append(m)
    return len(me.materials) - 1


def paint(pred, m: bpy.types.Material) -> None:
    i = slot_of(m)
    for p in me.polygons:
        if pred(p):
            p.material_index = i


def face_center(p) -> Vector:
    return W @ p.center


# --- Piezas nuevas: se construyen en coordenadas del mundo y se pesan copiando la piel ------
def body_kd() -> KDTree:
    kd = KDTree(len(me.vertices))
    for v in me.vertices:
        kd.insert(W @ v.co, v.index)
    kd.balance()
    return kd


def body_bvh() -> BVHTree:
    return BVHTree.FromPolygons([W @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])


PARTS: list[bpy.types.Object] = []


def new_part(name: str, bm: bmesh.types.BMesh, m: bpy.types.Material, anchor: Vector | None = None,
             solid: float = 0.0) -> bpy.types.Object:
    """Malla nueva (coordenadas del mundo). Pesos: los de la piel más cercana a cada vértice o,
    con `anchor`, los de la piel más cercana a ese punto para toda la pieza (cuelga rígida)."""
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    data.materials.append(m)
    if solid:
        mod = ob.modifiers.new("grosor", "SOLIDIFY")
        mod.thickness = solid
        mod.offset = -1
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=mod.name)
    kd = KD
    for v in ob.data.vertices:
        _, idx, _ = kd.find(anchor if anchor is not None else v.co)
        for g in me.vertices[idx].groups:
            if g.weight <= 0:
                continue
            n = gname[g.group]
            vg = ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n)
            vg.add([v.index], g.weight, "REPLACE")
    PARTS.append(ob)
    return ob


def shell(name: str, m: bpy.types.Material, y0: float, y1: float, a0: float, a1: float, axis_z,
          off, nu: int = 10, nv: int = 12, solid: float = 0.025, axis_x: float = 0.0):
    """Capa que se ciñe al cuerpo: rayos desde fuera hacia el eje del tronco, entre las
    secciones y0..y1 y los ángulos a0..a1 (0 = lomo, ±90° = costados)."""
    bm = bmesh.new()
    grid = []
    for i in range(nu + 1):
        u = i / nu
        y = y0 + (y1 - y0) * u
        zc = axis_z(y) if callable(axis_z) else axis_z
        row = []
        for j in range(nv + 1):
            v = j / nv
            a = math.radians(a0 + (a1 - a0) * v)
            d = Vector((math.sin(a), 0, math.cos(a)))
            c = Vector((axis_x, y, zc))
            hit, *_ = BVH.ray_cast(c + d * 20, -d)
            base = hit if hit is not None else c + d * 0.3
            row.append(bm.verts.new(base + d * off(u, v)))
        grid.append(row)
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_part(name, bm, m, solid=solid)


def box(name: str, m: bpy.types.Material, center: Vector, size: Vector, anchor: Vector,
        rot: Matrix | None = None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if rot is not None:
        bmesh.ops.rotate(bm, matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return new_part(name, bm, m, anchor=anchor)


def ring(name: str, m: bpy.types.Material, center: Vector, normal: Vector, off: float, width: float,
         n: int = 16, reach: float = 20.0):
    """Banda alrededor de una sección (cincha, bozal): rayos en el plano de `normal`."""
    normal = normal.normalized()
    s = normal.orthogonal().normalized()
    t = normal.cross(s).normalized()
    bm = bmesh.new()
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        d = s * math.cos(a) + t * math.sin(a)
        hit, *_ = BVH.ray_cast(center + d * reach, -d)
        base = hit if hit is not None else center + d * 0.2
        p = base + d * off
        pts.append((bm.verts.new(p - normal * width / 2), bm.verts.new(p + normal * width / 2)))
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        bm.faces.new((a[0], b[0], b[1], a[1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_part(name, bm, m, solid=0.02)


def spikes(name: str, m: bpy.types.Material, bases: list[tuple[Vector, Vector, float]]):
    """Mechones o llamas: tetraedros (base, dirección·largo, ancho)."""
    bm = bmesh.new()
    for base, tipv, w in bases:
        d = tipv.normalized()
        s = d.orthogonal().normalized() * w
        t = d.cross(s).normalized() * w
        vs = [bm.verts.new(base + s), bm.verts.new(base - s * 0.5 + t * 0.87),
              bm.verts.new(base - s * 0.5 - t * 0.87), bm.verts.new(base + tipv)]
        for f in ((0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)):
            bm.faces.new([vs[k] for k in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_part(name, bm, m)


def top_z(y: float, x: float = 0.0, below: float = 50.0) -> float:
    hit, *_ = BVH.ray_cast(Vector((x, y, below)), Vector((0, 0, -1)))
    return hit.z if hit is not None else 0.0


def section_axis(y: float, zlo: float, zhi: float) -> float:
    """Centro vertical del tronco en la sección y (entre el lomo y la panza)."""
    up, *_ = BVH.ray_cast(Vector((0, y, 50)), Vector((0, 0, -1)))
    dn, *_ = BVH.ray_cast(Vector((0, y, zlo)), Vector((0, 0, 1)))
    if up is None or dn is None:
        return (zlo + zhi) / 2
    return (up.z + dn.z) / 2


def leg_names(side: str, front: bool) -> list[str]:
    if front:
        return [f"FrontShoulder.{side}", f"FrontUpperLeg.{side}", f"FrontLowerLeg.{side}", f"IKFrontLeg.{side}", f"FF.{side}"]
    return [f"BackShoulder.{side}", f"BackLeg.{side}", f"BackUpperLeg.{side}", f"BackLowerLeg.{side}", f"IKBackLeg.{side}", f"FFB.{side}"]


ALL_LEGS = sum((leg_names(s, f) for s in "LR" for f in (True, False)), [])
NECK = [B("Neck1"), B("Neck2"), B("Neck3"), B("Head")]
TAILS = [n for n in (f"Tail{i}" for i in range(1, 9)) if n in arm.data.bones]
TAIL_PTS = [B(n) for n in TAILS] + [B(TAILS[-1], tail=True)]
EARS = {s: [f"Ear{i}.{s}" for i in range(1, 5)] for s in "LR"}
orig = {i: m.name.split(".")[0] for i, m in enumerate(me.materials)}
HAIR_IDX = {i for i, n in orig.items() if n == "Hair"}
hair_vert = set()
for p in me.polygons:
    if p.material_index in HAIR_IDX:
        hair_vert.update(p.vertices)


def scale_ears(k_len: float, k_wide: float = 1.0) -> None:
    for s in "LR":
        base = B(f"Ear1.{s}")
        tip = B(f"Ear4.{s}", tail=True)
        ax = (tip - base).normalized()

        def fn(v, p, s=s, base=base, ax=ax):
            w = wsum(v, EARS[s][1:])
            if w <= 0:
                return p
            r = p - base
            along = ax * r.dot(ax)
            q = base + along * k_len + (r - along) * k_wide
            return p.lerp(q, w)

        deform(fn)


def scale_about_line(names: list[str], pts: list[Vector], k: float, only=None) -> None:
    def fn(v, p):
        if only is not None and v.index not in only:
            return p
        w = wsum(v, names) if names else 1.0
        if w <= 0:
            return p
        a = on_polyline(p, pts)
        return p.lerp(a + (p - a) * k, w)

    deform(fn)


# --- 1. Proporciones ---------------------------------------------------------------------------
if KIND == "caballo":
    scale_about_line(["Neck1", "Neck2"], NECK, 1.1)  # cuello criollo, más grueso
    scale_about_line([], NECK, 1.12, only=hair_vert & {v.index for v in me.vertices if wsum(v, ["Neck1", "Neck2", "Neck3", "Head"]) > 0.3})
    scale_about_line(TAILS[1:], TAIL_PTS, 1.4)
elif KIND == "mula":
    scale_ears(1.28, 1.08)
    # Crin rapada: la crin baja hacia el cuello.
    scale_about_line([], NECK, 0.72, only=hair_vert & {v.index for v in me.vertices if wsum(v, ["Neck1", "Neck2", "Neck3", "Head"]) > 0.3})
    scale_about_line(["Torso", "Torso2"], [B("Back"), B("Torso"), B("Torso2"), B("Torso3")], 1.06)
elif KIND == "tapir":
    trunk_axis = [B("Back"), B("Torso"), B("Torso2"), B("Torso3"), B("Neck1")]
    # Sin crin: la crin se aplasta contra el cuello y pasa a ser piel.
    scale_about_line([], NECK, 0.55, only=hair_vert)
    # Cuerpo de barril.
    scale_about_line(["Back", "Torso", "Torso2", "Torso3"], trunk_axis, 1.25)
    scale_about_line(["Neck1", "Neck2"], NECK, 1.3)
    scale_ears(0.45, 1.15)
    scale_about_line(TAILS[1:], [B(TAILS[0])] * 2, 0.25)  # cola corta
    # Cuello corto y cabeza baja: cabeza y cuello se acercan a la cruz.
    def short_neck(v, p):
        w = wsum(v, ["Neck2", "Neck3", "Head"] + EARS["L"] + EARS["R"]) + 0.5 * wsum(v, ["Neck1"])
        return p + Vector((0, 0.5, -0.45)) * min(1.0, w)

    deform(short_neck)
    # Cabeza más corta (de delante atrás) que la del burro.
    head = B("Head") + Vector((0, 0.5, -0.45))

    def short_head(v, p):
        w = wsum(v, ["Head"])
        return p if w <= 0 else p.lerp(Vector((p.x, head.y + (p.y - head.y) * 0.78, p.z)), w)

    deform(short_head)
    # Trompa corta y gruesa: el hocico se alarga hacia delante y abajo.
    nose_y = min((W @ v.co).y for v in me.vertices)
    snout_y0 = head.y - 0.3

    def trunk(v, p):
        w = wsum(v, ["Head"])
        if w <= 0 or p.y > snout_y0:
            return p
        t = (snout_y0 - p.y) / max(1e-6, snout_y0 - nose_y)
        q = p + Vector((0, -0.2 * t * t, -0.3 * t * t))
        q.x *= 1 - 0.15 * t
        return p.lerp(q, w)

    deform(trunk)
    # Patas cortas: la raíz se escala en vertical (paso 6) y el cuerpo se estira lo contrario
    # alrededor de su eje para no quedar aplastado.
    TAPIR_Z = 0.72
    legs_w = ALL_LEGS

    def unsquash(v, p):
        w = 1.0 - wsum(v, legs_w)
        if w <= 0:
            return p
        a = on_polyline(p, trunk_axis + [head])
        q = p.copy()
        q.z = a.z + (p.z - a.z) / TAPIR_Z
        return p.lerp(q, w)

    deform(unsquash)
elif KIND == "lobo":
    hc = B("Head")
    scale_about_line(["Head", "Neck3"], [hc, hc], 1.1)
    scale_ears(1.25, 1.1)
    scale_about_line(TAILS[1:], TAIL_PTS, 1.5)

KD = body_kd()
BVH = body_bvh()

# --- 2. Colores --------------------------------------------------------------------------------
if MOUNT:
    PAL = {
        "caballo": {"Main": "#8a4f2a", "Main_Dark": "#5e3219", "Main_Light": "#a8693d", "Hair": "#2b1a10",
                    "Muzzle": "#3b2a22", "Hooves": "#2a2522", "Eye_Black": "#111111", "Eye_White": "#eeeeee"},
        "mula": {"Main": "#7d6a55", "Main_Dark": "#4a3c2e", "Main_Light": "#cdbda2", "Hair": "#3f342a",
                 "Muzzle": "#d8cbb5", "Hooves": "#2f2a25", "Eye_Dark": "#141210", "Eye_White": "#eeeeee"},
        "tapir": {"Main": "#4a4640", "Main_Dark": "#2f2c29", "Main_Light": "#6d675e", "Hair": "#4a4640",
                  "Muzzle": "#3a3633", "Hooves": "#26231f", "Eye_Dark": "#0e0d0c", "Eye_White": "#d9d4cc"},
    }[KIND]
    for i, s in enumerate(body.material_slots):
        s.material = mat(f"base_{orig[i]}", PAL.get(orig[i], PAL["Main"]))
    if KIND == "tapir":
        # Tapir adulto: carrillos, garganta y borde de las orejas color crema.
        cream = mat("crema", "#d8cdb6")
        hc = B("Head") + Vector((0, 0.5, -0.45))
        main_idx = {i for i, n in orig.items() if n in ("Main", "Main_Light", "Main_Dark", "Hair")}
        paint(lambda p: p.material_index in main_idx and wsum(me.vertices[p.vertices[0]], ["Head", "Neck3"]) > 0.6
              and face_center(p).z < hc.z - 0.12 and abs(face_center(p).x) > 0.1, cream)
        paint(lambda p: sum(wsum(me.vertices[i], ["Ear3.L", "Ear4.L", "Ear3.R", "Ear4.R"]) for i in p.vertices)
              / len(p.vertices) > 0.5, cream)
    if KIND == "caballo":
        sock = mat("calcetin", "#e8e0d0")
        hooves = {i for i, n in orig.items() if n == "Hooves"}
        legs = {("L", True), ("R", False)}  # calcetines cruzados: mano izquierda y pata derecha

        def socked(p):
            if p.material_index in hooves or face_center(p).z > 0.85:
                return False
            v = me.vertices[p.vertices[0]]
            return any(wsum(v, leg_names(s, f)) > 0.5 for s, f in legs)

        paint(socked, sock)
        # Lucero en la frente.
        hc = B("Head")
        paint(lambda p: abs(face_center(p).x) < 0.12 and face_center(p).y < hc.y - 0.25 and face_center(p).z > hc.z - 0.15
              and wsum(me.vertices[p.vertices[0]], ["Head"]) > 0.9 and p.normal.z > -0.2
              and (W.to_3x3() @ p.normal).y < -0.3, mat("lucero", "#f2ece0"))
else:
    MAP = {"Main": ("skin", "#8c8f99"), "Main_Light": ("cloth", "#c7cad3"), "Eyes_Black": ("brillo_gear", "#d9f2ff"),
           "Nose": ("hair", "#3a3d45")}
    for i, s in enumerate(body.material_slots):
        slot, hx = MAP.get(orig[i], ("skin", "#8c8f99"))
        s.material = mat(slot, hx, emit=2.0 if slot.startswith("brillo_") else 0.0)
    glow = mat("brillo_trim", "#bfe8ff", emit=2.5)
    paint(lambda p: sum(wsum(me.vertices[i], TAILS[-2:]) for i in p.vertices) / len(p.vertices) > 0.5, glow)
    paint(lambda p: sum(wsum(me.vertices[i], ["Ear4.L", "Ear4.R", "Ear3.L", "Ear3.R"]) for i in p.vertices) / len(p.vertices) > 0.5, glow)

# --- 3. Piezas ----------------------------------------------------------------------------------
belly_lo = 0.3
if KIND in ("caballo", "mula", "tapir"):
    wither, hip = B("Torso3"), B("Back")
    span = hip.y - wither.y
    y_mid = wither.y + span * (0.38 if KIND != "tapir" else 0.45)
    ax = lambda y: section_axis(y, belly_lo, 10)  # noqa: E731
    if KIND == "caballo":
        y0, y1 = wither.y + span * 0.05, wither.y + span * 0.72
        blanket = mat("manta", "#1b6d72")
        shell("Manta", blanket, y0, y1, -72, 72, ax, lambda u, v: 0.015, nu=10, nv=14)
        shell("Franja", mat("franja", "#e8c24a"), y0 - 0.02, y1 + 0.02, -74, -66, ax, lambda u, v: 0.02, nu=10, nv=1)
        shell("Franja", mat("franja", "#e8c24a"), y0 - 0.02, y1 + 0.02, 66, 74, ax, lambda u, v: 0.02, nu=10, nv=1)
        s0, s1 = wither.y + span * 0.16, wither.y + span * 0.58
        seat = mat("silla", "#5a3518")
        # Fuste delante (perilla) y teja detrás: el asiento se levanta en los extremos.
        shell("Silla", seat, s0, s1, -46, 46, ax,
              lambda u, v: 0.05 + 0.2 * max(0, 1 - u / 0.18) ** 2 + 0.13 * max(0, (u - 0.82) / 0.18) ** 2
              + 0.03 * (1 - abs(2 * v - 1)), nu=12, nv=10, solid=0.04)
        seat_y = s0 + (s1 - s0) * 0.5
    elif KIND == "mula":
        y0, y1 = wither.y + span * 0.02, wither.y + span * 0.78
        cloth = mat("manta", "#8f7a55")
        shell("Manta", cloth, y0, y1, -78, 78, ax, lambda u, v: 0.02, nu=10, nv=14)
        for k, c in enumerate(("#a33b2a", "#2f5f8a", "#a33b2a")):
            yy = y0 + (y1 - y0) * (0.25 + 0.25 * k)
            shell("Raya", mat(f"raya{k}", c), yy - 0.05, yy + 0.05, -80, 80, ax, lambda u, v: 0.03, nu=1, nv=14)
        s0, s1 = wither.y + span * 0.12, wither.y + span * 0.66
        shell("Albarda", mat("albarda", "#5b4030"), s0, s1, -40, 40, ax,
              lambda u, v: 0.07 + 0.08 * max(0, 1 - u / 0.15) + 0.08 * max(0, (u - 0.85) / 0.15),
              nu=10, nv=8, solid=0.05)
        # Alforjas: dos bolsas abombadas a los costados.
        bag = mat("alforja", "#6b4a2a")
        for a0, a1 in ((62, 98), (-98, -62)):
            shell("Alforja", bag, wither.y + span * 0.22, wither.y + span * 0.55, a0, a1, ax,
                  lambda u, v: 0.06 + 0.14 * math.sin(math.pi * u) * math.sin(math.pi * v), nu=8, nv=6, solid=0.03)
        # Cobija enrollada detrás de la albarda.
        yb = s1 + 0.12
        zb = top_z(yb) + 0.12
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.13, radius2=0.13, depth=0.95)
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
        bmesh.ops.translate(bm, vec=Vector((0, yb, zb)), verts=bm.verts)
        new_part("Cobija", bm, mat("cobija", "#a33b2a"), anchor=Vector((0, yb, zb - 0.2)))
        seat_y = s0 + (s1 - s0) * 0.5
    else:  # tapir
        s0, s1 = wither.y + span * 0.2, wither.y + span * 0.68
        shell("Pelero", mat("pelero", "#6a4b2e"), s0 - 0.08, s1 + 0.08, -70, 70, ax, lambda u, v: 0.015, nu=8, nv=12)
        shell("Silla", mat("silla", "#3e2a1a"), s0, s1, -42, 42, ax,
              lambda u, v: 0.05 + 0.1 * max(0, 1 - u / 0.2) + 0.08 * max(0, (u - 0.8) / 0.2), nu=10, nv=8, solid=0.04)
        seat_y = s0 + (s1 - s0) * 0.5
    # Cincha: banda alrededor del pecho, detrás de las manos.
    gy = wither.y + span * (0.28 if KIND != "tapir" else 0.33)
    ring("Cincha", mat("cincha", "#3a2412"), Vector((0, gy, section_axis(gy, belly_lo, 10))), Vector((0, 1, 0)), 0.02, 0.09, n=20)
    # Estribos (caballo y tapir) colgando de la silla, rígidos con el torso.
    if KIND in ("caballo", "tapir"):
        metal = mat("estribo", "#b8b0a0")
        strap = mat("ación", "#3a2412")
        zc = section_axis(seat_y, belly_lo, 10)
        for sx in (1, -1):
            d = Vector((sx * math.sin(math.radians(50)), 0, math.cos(math.radians(50))))
            hit, *_ = BVH.ray_cast(Vector((0, seat_y, zc)) + d * 20, -d)
            top = hit + d * 0.06
            side, *_ = BVH.ray_cast(Vector((sx * 20, seat_y, zc - 0.1)), Vector((-sx, 0, 0)))
            xs = (side.x if side is not None else top.x) + sx * 0.08
            low = zc - (0.75 if KIND == "caballo" else 0.35)
            mid = Vector((xs, seat_y, (top.z + low) / 2))
            box("Acion", strap, mid, Vector((0.025, 0.05, top.z - low)), anchor=top)
            box("Estribo", metal, Vector((xs, seat_y, low - 0.04)), Vector((0.05, 0.16, 0.06)), anchor=top)
    # Bozal y cabezada (caballo y mula).
    if KIND in ("caballo", "mula"):
        # Banda perpendicular a la cabeza, a tres cuartos del camino hacia el hocico; los rayos
        # salen cerca para no tropezar con las orejas ni el copete.
        hc = B("Head")
        tip = min((W @ v.co for v in me.vertices), key=lambda q: q.y)
        c = hc.lerp(tip, 0.72)
        near = [W @ v.co for v in me.vertices if ((W @ v.co) - c).length < 0.35]
        c = sum(near, Vector()) / len(near) if near else c
        ring("Bozal", mat("cuero", "#3a2412"), c, tip - hc, 0.015, 0.08, n=16, reach=0.9)
    # Anclaje del jinete en el asiento.
    rider_p = Vector((0, seat_y, top_z(seat_y) - 0.02))
    e = bpy.data.objects.new("rider_root", None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = arm
    e.parent_type = "BONE"
    e.parent_bone = "Torso" if KIND != "tapir" else "Torso2"
    bpy.context.view_layer.update()
    e.matrix_world = Matrix.Translation(rider_p)
else:  # lobo
    # Gorguera de mechones alrededor del cuello, barrida hacia atrás.
    n1, n3 = B("Neck1"), B("Neck3")
    axn = (n3 - n1).normalized()
    centre = (n1 + n3) / 2
    s = axn.orthogonal().normalized()
    t = axn.cross(s).normalized()
    tufts = []
    for i in range(20):
        a = 2 * math.pi * i / 20
        d = (s * math.cos(a) + t * math.sin(a)).normalized()
        hit, *_ = BVH.ray_cast(centre + d * 20, -d)
        base = (hit if hit is not None else centre + d * 0.3) - d * 0.04
        ln = 0.3 if i % 2 else 0.22
        tufts.append((base, d * ln * 0.8 + axn * -ln * 1.1, 0.12))
    spikes("Gorguera", mat("trim", "#dfe6f0"), tufts)
    # Cresta de llamas a lo largo del lomo.
    crest = []
    for k in range(7):
        y = B("Neck1").y + (B("Back").y - B("Neck1").y) * (k / 6)
        z = top_z(y)
        ln = 0.2 - 0.02 * abs(k - 2)
        crest.append((Vector((0, y, z - 0.03)), Vector((0, 0.22, ln)), 0.07))
    spikes("Cresta", MATS["brillo_trim"], crest)
    # Marca en la frente: un rombo de brillo pegado al cráneo.
    hc = B("Head")
    fy = hc.y - 0.12
    hit, nrm, *_ = BVH.ray_cast(Vector((0, fy, 20)), Vector((0, 0, -1)))
    bm = bmesh.new()
    c = hit + Vector((0, 0, 0.012))
    vs = [bm.verts.new(c + Vector(o)) for o in ((0, -0.13, 0), (0.06, 0, 0), (0, 0.1, 0), (-0.06, 0, 0))]
    bm.faces.new(vs)
    new_part("Marca", bm, MATS["brillo_trim"], solid=0.01)

# --- 4. Unir piezas ----------------------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
for ob in PARTS:
    ob.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
me = body.data
bpy.ops.object.material_slot_remove_unused()

if MOUNT:
    # Color por vértice y un solo material (presupuesto de la familia montura).
    attr = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for p in me.polygons:
        m = me.materials[p.material_index]
        c = (*srgb(m["hex"]), 1.0)
        for li in p.loop_indices:
            attr.data[li].color = c
    me.color_attributes.active_color = attr
    one = bpy.data.materials.new("montura_cuerpo")
    one.use_nodes = True
    nt = one.node_tree
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = "Color"
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.85
    nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"])
    me.materials.clear()
    me.materials.append(one)
    for p in me.polygons:
        p.material_index = 0

# --- 5. Clips ----------------------------------------------------------------------------------
CLIPS = {
    "caballo": {"Idle": "Reposo", "Walk": "walk", "Gallop": "Trotar"},
    "mula": {"Idle": "Reposo", "Walk": "walk", "Gallop": "Trotar"},
    "tapir": {"Idle": "Reposo", "Walk": "walk", "Gallop": "Trotar"},
    "lobo": {"Idle": "Reposo", "Gallop": "Correr", "Attack": "Atacar", "Idle_HitReact_Left": "Golpeado",
             "Death": "Morir", "Gallop_Jump": "Esquivar", "Walk": "Caminar"},
}[KIND]
keep = set()
for act in list(bpy.data.actions):
    base = act.name.split("|")[-1]
    if act.name.startswith("AnimalArmature|") and base in CLIPS:
        act.name = CLIPS[base]
        keep.add(act.name)
for act in list(bpy.data.actions):
    if act.name not in keep:
        bpy.data.actions.remove(act)


def fcurves_of(act):
    if hasattr(act, "layers") and act.layers:
        out = []
        for lay in act.layers:
            for st in lay.strips:
                for slot in act.slots:
                    cb = st.channelbag(slot)
                    if cb:
                        out.extend(cb.fcurves)
        return out
    return list(act.fcurves)


if KIND == "lobo":
    # Aullar: el reposo con el cuello y la cabeza levantados, en 32 fotogramas.
    howl = bpy.data.actions["Reposo"].copy()
    howl.name = "Aullar"
    keep.add("Aullar")
    lift = {"Neck1": 18, "Neck2": 16, "Neck3": 14, "Head": 12}
    side = (arm.matrix_world.inverted().to_3x3() @ Vector((1, 0, 0))).normalized()
    fcs = fcurves_of(howl)
    by_bone: dict[str, dict[int, object]] = {}
    for fc in fcs:
        if fc.data_path.endswith("rotation_quaternion"):
            bn = fc.data_path.split('"')[1]
            if bn in lift:
                by_bone.setdefault(bn, {})[fc.array_index] = fc
    span = 80.0
    for bn, comps in by_bone.items():
        if len(comps) < 4:
            continue
        rest = arm.data.bones[bn].matrix_local.to_quaternion()
        frames = sorted({kp.co.x for fc in comps.values() for kp in fc.keyframe_points})
        vals = {f: Quaternion([comps[i].evaluate(f) for i in range(4)]) for f in frames}
        for i in range(4):
            comps[i].keyframe_points.clear()
        for f in frames:
            env = math.sin(math.pi * min(1.0, f / span)) ** 0.6
            extra_arm = Quaternion(side, -math.radians(lift[bn]) * env)
            extra = rest.inverted() @ extra_arm @ rest
            q = extra @ vals[f]
            nf = f * 0.4
            for i in range(4):
                comps[i].keyframe_points.insert(nf, q[i], options={"FAST"})
    # El resto de canales también se comprime a 32 fotogramas.
    for fc in fcs:
        bn = fc.data_path.split('"')[1] if '"' in fc.data_path else ""
        if bn in by_bone and fc.data_path.endswith("rotation_quaternion"):
            continue
        for kp in fc.keyframe_points:
            kp.co.x *= 0.4
            kp.handle_left.x *= 0.4
            kp.handle_right.x *= 0.4

if arm.animation_data:
    arm.animation_data.action = None
    for tr in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(tr)
ad = arm.animation_data or arm.animation_data_create()
for name in sorted(keep):
    act = bpy.data.actions[name]
    tr = ad.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, int(act.frame_range[0]), act)
    tr.mute = True
    if hasattr(act, "slots") and act.slots:
        st.action_slot = act.slots[0]

# --- 6. Escala del juego -----------------------------------------------------------------------
bpy.context.view_layer.update()
zs = [(body.matrix_world @ v.co).z for v in me.vertices]
root = arm
while root.parent:
    root = root.parent
k = ALTURA / ((max(zs) - min(zs)) * (TAPIR_Z if KIND == "tapir" else 1.0))
root.scale = root.scale * k
if KIND == "tapir":
    root.scale.z *= TAPIR_Z
bpy.context.view_layer.update()

# --- 7. Exportar -------------------------------------------------------------------------------
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_skins=True,
    export_morph=False,
    export_yup=True,
    export_apply=False,
    export_vertex_color="ACTIVE" if MOUNT else "MATERIAL",
)
print("ANIMAL_CC0", KIND, OUT, "escala", round(k, 4), "tris", sum(len(p.vertices) - 2 for p in me.polygons),
      "mats", [m.name for m in me.materials], "clips", sorted(keep))
