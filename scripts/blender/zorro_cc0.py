"""Zorro de ceniza desde la base CC0 de Quaternius (ASSET-FACTORY-01, piloto 6: mascota).

No es una copia: parte del Fox de Quaternius (CC0, ver PROCEDENCIA.md) y lo cambia así.
- Proporciones de mascota: cabeza +18 %, orejas +30 % y cola un 55 % más tupida,
  deformando la malla en reposo con los pesos de piel (el rig y los clips siguen valiendo).
- Gorguera nueva de mechones de ceniza alrededor del cuello, pesada al hueso Neck2.
- Punta de la cola de brasa (`brillo_trim`) y ojos encendidos (`brillo_gear`), como el zorro
  propio del juego.
- Materiales renombrados a las ranuras de paleta del juego (skin, cloth, hair, trim, brillo_*),
  así `pet.ash_fox` y `enemy.fortuna_coyote` lo tiñen con sus paletas.
- Clips renombrados a los del juego: Reposo, Correr, Atacar, Golpeado, Morir y extras.
- Escalado a la altura del zorro del juego (0,60 m); la base mide unos 2,8 m.

Uso (sin interfaz):
  Blender -b --factory-startup --python scripts/blender/zorro_cc0.py -- <Fox.glb> <salida.glb>
Es un candidato: no sustituye a assets/models/zorro.glb hasta que el creador lo apruebe.
"""
from __future__ import annotations

import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT = argv[0], argv[1]

ALTURA = 0.60  # metros, la de assets/models/zorro.glb (orejas incluidas)
MATERIALES = {  # material de la base → ranura de paleta del juego
    "Main": "skin",
    "Main_Light": "cloth",
    "Grey": "hair",
    "Black": "hair",
    "Eyes": "brillo_gear",
}
CLIPS = {  # clip de la base → nombre del juego
    "Idle": "Reposo",
    "Gallop": "Correr",
    "Attack": "Atacar",
    "Idle_HitReact_Left": "Golpeado",
    "Death": "Morir",
    "Walk": "Caminar",
    "Idle_2": "Reposo2",
    "Eating": "Comer",
    "Gallop_Jump": "Saltar",
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm)
# La base trae una icoesfera suelta sin piel: no forma parte del animal.
for o in [o for o in bpy.data.objects if o.type == "MESH" and o is not body]:
    bpy.data.objects.remove(o, do_unlink=True)

to_local = body.matrix_world.inverted() @ arm.matrix_world


def bone_head(name: str) -> Vector:
    return to_local @ arm.data.bones[name].head_local


def bone_tail(name: str) -> Vector:
    return to_local @ arm.data.bones[name].tail_local


me = body.data
gidx = {g.name: g.index for g in body.vertex_groups}


def weight(v, names) -> float:
    ids = {gidx[n] for n in names if n in gidx}
    return min(1.0, sum(g.weight for g in v.groups if g.group in ids))


# --- 1. Proporciones -------------------------------------------------------------------------
head_c = bone_head("Head")
ears = [f"Ear{i}.{s}" for i in range(1, 5) for s in "LR"]
tails = [f"Tail{i}" for i in range(1, 9)]
tail_pts = [bone_head(n) for n in tails] + [bone_tail("Tail8")]


def nearest_on_polyline(p: Vector, pts: list[Vector]) -> Vector:
    best, bd = pts[0], 1e9
    for a, b in zip(pts, pts[1:]):
        ab = b - a
        t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        q = a + ab * t
        d = (p - q).length
        if d < bd:
            best, bd = q, d
    return best


ear_base = {s: bone_head(f"Ear1.{s}") for s in "LR"}
for v in me.vertices:
    p = v.co.copy()
    wh = weight(v, ["Head", "Neck3"] + ears)
    if wh > 0:
        p = p.lerp(head_c + (p - head_c) * 1.18, wh)
    for s in "LR":
        we = weight(v, [f"Ear{i}.{s}" for i in range(2, 5)])
        if we > 0:
            p = p.lerp(ear_base[s] + (p - ear_base[s]) * 1.30, we)
    wt = weight(v, tails[1:])
    if wt > 0:
        axis = nearest_on_polyline(p, tail_pts)
        p = p.lerp(axis + (p - axis) * 1.55, wt)
    v.co = p

# --- 2. Materiales a ranuras de paleta ---------------------------------------------------------
slot_mat: dict[str, bpy.types.Material] = {}


def mat_for(slot: str) -> bpy.types.Material:
    if slot not in slot_mat:
        m = bpy.data.materials.new(slot)
        m.use_nodes = True
        bsdf = m.node_tree.nodes["Principled BSDF"]
        base = {"skin": (0.55, 0.52, 0.5), "cloth": (0.78, 0.74, 0.7), "hair": (0.22, 0.2, 0.2),
                "trim": (1.0, 0.55, 0.15), "brillo_gear": (1.0, 0.6, 0.2), "brillo_trim": (1.0, 0.55, 0.15)}[slot]
        bsdf.inputs["Base Color"].default_value = (*base, 1)
        bsdf.inputs["Roughness"].default_value = 0.8
        if slot.startswith("brillo_"):
            bsdf.inputs["Emission Color"].default_value = (*base, 1)
            bsdf.inputs["Emission Strength"].default_value = 2.0
        slot_mat[slot] = m
    return slot_mat[slot]


# Se cambia el material de cada hueco sin tocar los índices de las caras (vaciar la lista
# los pone a cero). Dos huecos con el mismo material salen como una sola primitiva.
for i, s in enumerate(body.material_slots):
    s.material = mat_for(MATERIALES.get(me.materials[i].name.split(".")[0], "skin"))
me.materials.append(mat_for("brillo_trim"))
ember = len(me.materials) - 1

# Punta de la cola de brasa: caras cuyo peso medio a Tail7-Tail8 pasa de la mitad.
for p in me.polygons:
    w = sum(weight(me.vertices[i], ["Tail7", "Tail8"]) for i in p.vertices) / len(p.vertices)
    if w > 0.5:
        p.material_index = ember

# --- 3. Gorguera de ceniza alrededor del cuello -------------------------------------------------
n1, n3 = bone_head("Neck1"), bone_head("Neck3")
axis = (n3 - n1).normalized()
ring = [v.co for v in me.vertices if weight(v, ["Neck1", "Neck2"]) > 0.6]
centre = sum(ring, Vector()) / len(ring)
radius = sum(((c - centre) - axis * (c - centre).dot(axis)).length for c in ring) / len(ring)
side = axis.orthogonal().normalized()
up = axis.cross(side).normalized()

bm = bmesh.new()
N = 14
for i in range(N):
    a = 2 * math.pi * i / N
    out = (side * math.cos(a) + up * math.sin(a)).normalized()
    length = radius * (0.95 if i % 2 else 0.7)
    base = centre + out * radius * 0.85
    tip = base + out * length - axis * length * 0.8  # barrido hacia atrás
    tang = axis.cross(out).normalized() * radius * 0.32
    back = -axis * radius * 0.18
    vs = [bm.verts.new(base + tang), bm.verts.new(base - tang), bm.verts.new(base + back), bm.verts.new(tip)]
    bm.faces.new((vs[0], vs[1], vs[3]))
    bm.faces.new((vs[1], vs[2], vs[3]))
    bm.faces.new((vs[2], vs[0], vs[3]))
ruff_me = bpy.data.meshes.new("Gorguera")
bm.to_mesh(ruff_me)
bm.free()
ruff = bpy.data.objects.new("Gorguera", ruff_me)
bpy.context.scene.collection.objects.link(ruff)
ruff.matrix_world = body.matrix_world.copy()
ruff_me.materials.append(mat_for("trim"))
vg = ruff.vertex_groups.new(name="Neck2")
vg.add(list(range(len(ruff_me.vertices))), 1.0, "REPLACE")
# Unirla al cuerpo: una sola malla con piel.
bpy.ops.object.select_all(action="DESELECT")
ruff.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
me = body.data
for p in me.polygons:  # el join añade la ranura «trim» al final si no coincide
    pass
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.object.material_slot_remove_unused()

# --- 4. Clips --------------------------------------------------------------------------------
keep = set()
for act in list(bpy.data.actions):
    base = act.name.split("|")[-1]
    if act.name.startswith("AnimalArmature|") and base in CLIPS:
        act.name = CLIPS[base]
        keep.add(act.name)
for act in list(bpy.data.actions):
    if act.name not in keep:
        bpy.data.actions.remove(act)
if arm.animation_data:
    arm.animation_data.action = None
    for t in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(t)
ad = arm.animation_data or arm.animation_data_create()
for name in sorted(keep):
    act = bpy.data.actions[name]
    tr = ad.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, int(act.frame_range[0]), act)
    tr.mute = True
    if hasattr(act, "slots") and act.slots:
        st.action_slot = act.slots[0]

# --- 5. Escala del juego -----------------------------------------------------------------------
# La base mide unos 2,8 m de alto; el render no normaliza el tamaño (`height` de la plantilla es
# solo un dato), así que se escala la raíz hasta la altura de assets/models/zorro.glb.
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
ev = body.evaluated_get(dg)
zs = [(ev.matrix_world @ v.co).z for v in ev.data.vertices]
root = arm
while root.parent:
    root = root.parent
k = ALTURA / (max(zs) - min(zs))
root.scale = root.scale * k
bpy.context.view_layer.update()

# --- 6. Exportar -----------------------------------------------------------------------------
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
)
print("ZORRO_CC0", OUT, "escala", round(k, 4), "tris", sum(len(p.vertices) - 2 for p in me.polygons), "mats", [m.name for m in me.materials], "clips", sorted(keep))
