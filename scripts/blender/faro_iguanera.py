"""Faro viejo de Iguanera (CDX-BLENDER-01, Codex; integrado por el coordinador el 2026-12-07).

blender -b --factory-startup --python scripts/blender/faro_iguanera.py -- [--blockout]
Escribe assets/models/faro_iguanera.glb (nodo `faro_iguanera`), arte/blender/faro_iguanera.blend
y las vistas de revisión en work/codex-cdxblender01/.
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

RAIZ = Path(__file__).resolve().parents[2]
OUT = RAIZ / "work" / "codex-cdxblender01"
OUT.mkdir(parents=True, exist_ok=True)
RNG = random.Random(1717)
ARGS = set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set()
BLOCKOUT = "--blockout" in ARGS
TAU = 2 * math.pi
PIEDRA = (0.48, 0.38, 0.26)
CAL = (0.79, 0.71, 0.55)
HIERRO = (0.075, 0.14, 0.13)
BRONCE = (0.39, 0.22, 0.088)
MADERA = (0.13, 0.072, 0.039)


def material(name, rough, metal=0, vertex=True, base=(0.25, 0.25, 0.25)):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*base, 1)
    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*base, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if vertex:
        node = nodes.new("ShaderNodeVertexColor")
        node.layer_name = "Patina"
        mat.node_tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])
    return mat


class Pieza:
    def __init__(self, name, mat):
        self.name, self.mat = name, mat
        self.verts, self.faces, self.colors = [], [], []

    def add(self, verts, faces, color, wear=0.055):
        start = len(self.verts)
        self.verts.extend(verts)
        self.faces.extend(tuple(start + i for i in f) for f in faces)
        for _ in verts:
            tone = 1 + RNG.uniform(-wear, wear)
            self.colors.append(tuple(max(0, min(1, c * tone)) for c in color) + (1,))

    def profile(self, rings, color, count=24, start=0, span=TAU, caps=True, wear=0.055):
        closed = math.isclose(span, TAU)
        width = count if closed else count + 1
        verts = [
            (r * math.sin(a), -r * math.cos(a), z)
            for z, r in rings
            for a in (start + i * span / count for i in range(width))
        ]
        faces = []
        for level in range(len(rings) - 1):
            for i in range(count):
                j = (i + 1) % width
                lo, hi = level * width, (level + 1) * width
                faces.append((lo + i, lo + j, hi + j, hi + i))
        if caps:
            faces.extend((tuple(reversed(range(width))), tuple(range(len(verts) - width, len(verts)))))
        self.add(verts, faces, color, wear)

    def beam(self, a, b, radius, color, count=4):
        a, b = Vector(a), Vector(b)
        direction = (b - a).normalized()
        u = direction.cross(Vector((0, 0, 1)))
        if u.length < 0.01:
            u = direction.cross(Vector((0, 1, 0)))
        u.normalize()
        v = direction.cross(u)
        points = [
            p + radius * (u * math.cos(i * TAU / count) + v * math.sin(i * TAU / count))
            for p in (a, b) for i in range(count)
        ]
        faces = [(i, (i + 1) % count, count + (i + 1) % count, count + i) for i in range(count)]
        faces.extend((tuple(reversed(range(count))), tuple(range(count, 2 * count))))
        self.add(points, faces, color)

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        mesh.materials.append(self.mat)
        col = mesh.color_attributes.new(name="Patina", type="FLOAT_COLOR", domain="POINT")
        for dest, rgba in zip(col.data, self.colors):
            dest.color = rgba
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def polar(radius, angle, z):
    return radius * math.sin(angle), -radius * math.cos(angle), z


def radio_torre(z):
    return 1.79 - 0.078 * (z - 0.65)


def muro_frontal(x, z, relief=0):
    return x, -math.sqrt(max(0, radio_torre(z) ** 2 - x ** 2)) - relief, z


def construir():
    piedra = material("Cal, piedra y madera", 0.89)
    metal = material("Hierro patinado y bronce", 0.48, 0.58)
    base = Pieza("01 Zocalo y mamposteria", piedra)
    base.profile([(0, 2.05), (0.10, 2.10), (0.23, 2.03), (0.64, 1.84), (0.71, 1.79)], PIEDRA)
    torre = Pieza("02 Torre de cal", piedra)
    torre.profile([(z, radio_torre(z)) for z in (0.62, 1.9, 3.15, 4.65, 6.49)], CAL, wear=0.085)
    corona = Pieza("03 Cornisa de galeria", piedra)
    corona.profile([(6.24, 1.37), (6.35, 1.59), (6.49, 1.63), (6.59, 1.91),
                    (6.73, 1.98), (6.83, 1.95)], (0.57, 0.47, 0.34))
    marco = Pieza("04 Portal y respiraderos", piedra)
    # Madera hendida dentro del arco, siguiendo la curvatura del muro.
    xs = [-0.49 * math.cos(i * math.pi / 14) for i in range(15)]
    for x1, x2 in zip(xs, xs[1:]):
        marco.add([muro_frontal(x, z, 0.036) for x, z in
                   [(x1, 0.69), (x2, 0.69),
                    (x2, 1.58 + math.sqrt(max(0, 0.49 ** 2 - x2 ** 2))),
                    (x1, 1.58 + math.sqrt(max(0, 0.49 ** 2 - x1 ** 2)))]],
                  [(0, 1, 2, 3)], MADERA)
    for z, y, half in [(0.16, -2.38, 0.61), (0.32, -2.22, 0.58), (0.49, -2.07, 0.56), (0.69, -1.94, 0.52)]:
        marco.add([(-half, y, z), (half, y, z), (half, -1.54, z), (-half, -1.54, z),
                   (-half, y, 0), (half, y, 0)],
                  [(0, 1, 2, 3), (4, 5, 1, 0), (4, 0, 3), (1, 5, 2)], PIEDRA)
    for i in range(10):
        a, b = (i + 0.045) * math.pi / 10, (i + 0.955) * math.pi / 10
        coords = [(r * math.cos(t), 1.58 + r * math.sin(t)) for r, t in
                  [(0.49, a), (0.68, a), (0.68, b), (0.49, b)]]
        marco.add([muro_frontal(x, z, d) for d in (0.0, 0.12) for x, z in coords],
                  [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
                  tuple(c * RNG.uniform(1.12, 1.38) for c in PIEDRA))
    for sign in (-1, 1):
        for row in range(4):
            z = 0.68 + row * 0.225
            x1, x2 = sorted((sign * 0.49, sign * (0.70 if row % 2 else 0.74)))
            marco.add([muro_frontal(x, h, 0.11) for x, h in
                       [(x1, z), (x2, z + 0.01), (x2, z + 0.214), (x1, z + 0.214)]],
                      [(0, 1, 2, 3)], (0.57, 0.43, 0.29))
    for a, z in [(0.68, 4.58), (math.pi / 2 + 0.21, 3.45), (math.pi + 0.32, 5.62)]:
        for w, dz, offset, color in [(0.10, 0.42, 0.018, (0.38, 0.29, 0.22)),
                                      (0.058, 0.34, 0.032, (0.055, 0.047, 0.039))]:
            marco.add([polar(radio_torre(h) + offset, t, h) for t, h in
                       [(a - w, z - dz), (a + w, z - dz), (a + w, z + dz), (a - w, z + dz)]],
                      [(0, 1, 2, 3)], color)
    hierro = Pieza("05 Baranda y carpinteria de la linterna", metal)
    for i in range(12):
        a = i * TAU / 12
        hierro.beam(polar(1.77, a, 6.82), polar(1.77, a, 7.57), 0.045, HIERRO)
        for z in (7.15, 7.55):
            hierro.beam(polar(1.77, a, z), polar(1.77, a + TAU / 12, z), 0.035, HIERRO)
    for z, r, top in [(6.84, 1.14, 7.02), (7.31, 1.10, 7.37), (8.41, 1.15, 8.53)]:
        hierro.profile([(z, r), (top, r)], HIERRO, count=12)
    for i in range(12):
        a = i * TAU / 12
        hierro.beam(polar(1.10, a, 7.01), polar(1.10, a, 8.49), 0.055, HIERRO)
    lente = Pieza("06 Optica de bronce y anillos", metal)
    lente.profile([(7.03, 0.31), (7.34, 0.43), (7.51, 0.50), (8.04, 0.50), (8.22, 0.36)], BRONCE, count=12)
    for z in (7.56, 7.72, 7.88, 8.00):
        lente.profile([(z, 0.51), (z + 0.068, 0.53)], (0.73, 0.51, 0.27), count=12, caps=False)
    techo = Pieza("07 Cubierta y remate", metal)
    roof = [(8.48, 1.34), (8.57, 1.34), (8.73, 1.21), (9.02, 0.84), (9.24, 0.46), (9.31, 0.13)]
    techo.profile(roof + [(9.41, 0.11), (9.5, 0.03)], HIERRO, count=12, wear=0.16)
    if not BLOCKOUT:
        for i in range(12):
            a = i * TAU / 12
            for (z0, r0), (z1, r1) in zip(roof[1:], roof[2:]):
                techo.beam(polar(r0 + 0.025, a, z0), polar(r1 + 0.025, a, z1), 0.034, (0.12, 0.20, 0.17))
        for row in range(3):
            for i in range(16):
                a = (i + 0.5 * row) * TAU / 16
                z = 0.10 + row * 0.19 + RNG.uniform(-0.025, 0.025)
                r = 2.10 - 0.44 * (z - 0.1)
                shade = RNG.uniform(0.72, 1.26)
                base.profile([(z, r - 0.026), (z + 0.036, r + 0.027), (z + 0.143, r - 0.048)],
                             tuple(c * shade for c in PIEDRA), 2, a, TAU / 16 * 0.91, caps=False)
        for a, z in [(0.93, 1.05), (2.00, 3.03), (3.84, 1.31), (5.16, 2.03), (0.47, 5.43)]:
            for i in range(7):
                h = z + RNG.uniform(-0.43, 0.43)
                angle = a + RNG.uniform(-0.31, 0.31)
                w = RNG.uniform(0.10, 0.23)
                ht = RNG.uniform(0.10, 0.17)
                shade = RNG.uniform(0.82, 1.28)
                torre.add([polar(radio_torre(h + dz) + 0.023, angle + da, h + dz) for da, dz in
                           [(-w, 0), (-w * .7, -ht), (w * .56, -ht * .9), (w, 0), (w * .7, ht), (-w * .8, ht * .8)]],
                          [(0, 1, 2, 3, 4, 5)], tuple(c * shade for c in PIEDRA))
        for x in (-0.34, -0.17, 0, 0.17, 0.34):
            marco.beam(muro_frontal(x, 0.69, 0.050),
                       muro_frontal(x, 1.55 + math.sqrt(0.47 ** 2 - x ** 2), 0.043), 0.012,
                       (0.079, 0.042, 0.026))
    return [piece.finish() for piece in (base, torre, corona, marco, hierro, lente, techo)]


def apuntar(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def estudio():
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.015))
    floor = bpy.context.object
    floor.name = "Estudio | suelo"
    floor.data.materials.append(material("Suelo de estudio", 0.91, vertex=False, base=(0.28, .30, .27)))
    scene.world.color = (.33, .33, .33)
    for name, location, watts, size, color in (
        ("Principal", (2, -8, 15), 2200, 7, (1, .90, .76)),
        ("Relleno", (-8, -1, 9), 1700, 8, (.77, .89, 1)),
        ("Contraluz", (4, 8, 13), 2600, 6, (1, .85, .66)),
    ):
        bpy.ops.object.light_add(type="AREA", location=location)
        light = bpy.context.object
        light.name = name
        light.data.energy, light.data.size, light.data.color = watts, size, color
        apuntar(light, (0, 0, 4.5))
    bpy.ops.object.camera_add()
    scene.camera = bpy.context.object
    scene.camera.data.type = "ORTHO"
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 720, 900
    if BLOCKOUT:
        scene.render.resolution_percentage = 50
    scene.render.image_settings.file_format = "PNG"
    return scene


bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
piezas = construir()
scene = estudio()
vistas = [
    ("frente", (0, -24, 7.1), 4.55, 10.65),
    ("perfil", (24, 0, 7.1), 4.55, 10.65),
    ("tres_cuartos", (14, -21, 10.8), 4.55, 10.65),
    ("cenital_juego", (12, -16, 24), 4.1, 10.6),
    ("detalle_linterna", (8, -12, 11.4), 7.88, 4.65),
]
for nombre, posicion, altura, escala in (vistas[:3] if BLOCKOUT else vistas):
    scene.camera.location = posicion
    apuntar(scene.camera, (0, 0, altura))
    scene.camera.data.ortho_scale = escala
    scene.render.filepath = str(OUT / (("bloque_" if BLOCKOUT else "") + nombre + ".png"))
    bpy.ops.render.render(write_still=True)

if not BLOCKOUT:
    scene.camera.location = vistas[2][1]
    apuntar(scene.camera, (0, 0, vistas[2][2]))
    scene.camera.data.ortho_scale = vistas[2][3]
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(RAIZ / "arte" / "blender" / "faro_iguanera.blend"), copy=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in piezas:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = piezas[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = "faro_iguanera"
    obj.data.calc_loop_triangles()
    assert len(obj.data.loop_triangles) < 5000
    assert len(obj.data.materials) == 2
    assert min(v.co.z for v in obj.data.vertices) == 0
    print("Faro:", len(obj.data.loop_triangles), "triángulos; dimensiones", tuple(obj.dimensions), flush=True)
    bpy.ops.export_scene.gltf(filepath=str(RAIZ / "assets" / "models" / "faro_iguanera.glb"), use_selection=True, export_format="GLB")
