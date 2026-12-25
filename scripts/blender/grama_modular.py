"""Blender: genera los módulos, sus matas reutilizables y la muestra con relieve."""
import json
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2]/'work'/'grama_modular'
OUT.mkdir(parents=True, exist_ok=True)
SIDE = 4
TAU = math.tau
STYLES = {
    "baja": (180, .83, 2401),
    "densa": (260, 1.10, 2402),
    "borde": (155, .91, 2403),
}


def collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def material(name, rgba, vertex_color=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = .89
    if vertex_color:
        color = mat.node_tree.nodes.new("ShaderNodeVertexColor")
        color.layer_name = "Color"
        mat.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    return mat


def mesh_object(name, geometry, mat, col):
    vertices, faces, colors = geometry
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    attribute = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    for dst, src in zip(attribute.data, colors):
        dst.color = (*src, 1)
    if colors:
        mesh.color_attributes.active_color = attribute
    mesh.materials.append(mat)
    ob = bpy.data.objects.new(name, mesh)
    col.objects.link(ob)
    return ob


def mix(a, b, t):
    return tuple(v + (w - v) * t for v, w in zip(a, b))


def tuft(seed, count, height):
    rng = random.Random(seed)
    vertices, faces, colors = [], [], []
    hue = rng.random()
    root = mix((.024, .079, .014), (.068, .115, .021), hue)
    mid = mix((.095, .32, .037), (.23, .39, .059), hue)
    bright = mix((.32, .59, .081), (.64, .59, .122), hue)
    phase = rng.uniform(0, TAU)
    for leaf in range(count):
        angle = phase + leaf * 2.399963 + rng.uniform(-.30, .30)
        forward = Vector((math.cos(angle), math.sin(angle), 0))
        across = Vector((-forward.y, forward.x, 0))
        h = height * rng.uniform(.62, 1.13)
        bow = rng.uniform(.07, .255) * (height / .33)
        width = rng.uniform(.016, .032)
        foot = forward * rng.uniform(.007, .037) + across * rng.uniform(-.018, .018)
        dry_leaf = leaf == 0 and seed % 2
        tip_color = mix(bright, (.57, .37, .105), .72 if dry_leaf else 0)
        start = len(vertices)
        for t, breadth in [(0, .32), (.36, 1), (.72, .62)]:
            center = foot + forward * (bow * t ** 1.75) + across * (.036 * t ** 2)
            center.z = -.012 + h * t
            side = across * (width * breadth)
            ridge = forward * (width * breadth * .55)
            vertices.extend((tuple(center - side), tuple(center + ridge), tuple(center + side)))
            shade = mix(root, mid, min(t * 1.6, 1))
            shade = mix(shade, tip_color, max(0, (t - .34) * .91))
            colors.extend((shade, mix(shade, tip_color, .10 * t), mix(shade, root, .20)))
        tip = foot + forward * bow + across * .036
        tip.z = h - (.04 if bow > .17 else 0)
        vertices.append(tuple(tip))
        colors.append(tip_color)
        for row in range(2):
            base = start + row * 3
            faces.extend((base + i, base + i + 1, base + i + 4, base + i + 3) for i in range(2))
        faces.extend(((start + 6, start + 7, start + 9), (start + 7, start + 8, start + 9)))
    return vertices, faces, colors


def layout(name, count, scale, seed):
    rng = random.Random(seed)
    points = []
    for _ in range(count):
        candidates = []
        while len(candidates) < 8:
            x, y = rng.uniform(-1.965, 1.965), rng.uniform(-1.965, 1.965)
            # En el borde, la cara +Y se abre gradualmente hacia el sendero.
            edge = 1 if name != "borde" else min(1, max(.04, (.98 - y + .14 * math.sin(2.8 * x)) / 1.7))
            if rng.random() < edge:
                candidates.append((x, y))
        def nearest(point):
            def loop_distance(a, b):
                difference = abs(a - b)
                return min(difference, SIDE - difference)
            x, y = point
            return min((loop_distance(x, p[0]) ** 2 + loop_distance(y, p[1]) ** 2 for p in points), default=16)
        x, y = max(candidates, key=nearest)
        points.append((x, y))
    anchors = []
    for x, y in points:
        cluster = .95 + .15 * math.sin(x * 2.37 + y * 1.73) * math.cos(y * 2.12 - .8 * x)
        size = scale * rng.uniform(.74, 1.16) * cluster
        if name == "borde":
            size *= min(1.05, max(.48, (1.35 - y) * .47 + .43))
        anchors.append((rng.randrange(6), round(x, 5), round(y, 5), round(rng.uniform(0, TAU), 5), round(size, 5)))
    return anchors


def bake(anchors, sources):
    vertices, faces, colors = [], [], []
    for index, x, y, angle, scale in anchors:
        v, f, c = sources[index]
        s, t = math.cos(angle) * scale, math.sin(angle) * scale
        offset = len(vertices)
        vertices.extend((x + s * vx - t * vy, y + t * vx + s * vy, scale * vz) for vx, vy, vz in v)
        faces.extend(tuple(offset + vert for vert in face) for face in f)
        colors.extend(c)
    return vertices, faces, colors


def export(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / name), use_selection=True, export_format="GLB",
        export_vertex_color="ACTIVE", export_normals=True, export_yup=True,
    )


def ground_height(x, y):
    return .32 * math.sin(x * .34) * math.cos(y * .53) + .16 * math.sin(y * .69 + .3 * x)


def make_demo(layouts, sources, mat, col):
    grid = [
        ["baja", "densa", "baja", "densa"],
        ["borde", "borde", "borde", "borde"],
        ["borde", "borde", "borde", "borde"],
        ["densa", "baja", "densa", "baja"],
    ]
    for j, row in enumerate(grid):
        for i, name in enumerate(row):
            angle = math.pi if j == 2 else (i % 2 * math.pi / 2 if j in (0, 3) else 0)
            c, s = math.cos(angle), math.sin(angle)
            tx, ty = (i - 1.5) * SIDE, (j - 1.5) * SIDE
            anchors = [(k, tx + x*c - y*s, ty + x*s + y*c, a + angle, size)
                       for k, x, y, a, size in layouts[name]]
            vertices, faces, colors = [], [], []
            for anchor in anchors:
                v, f, t = bake([anchor], sources)
                root = ground_height(anchor[1], anchor[2])
                faces.extend(tuple(len(vertices) + k for k in face) for face in f)
                vertices.extend((x, y, z + root) for x, y, z in v)
                colors.extend(t)
            mesh_object(f"Cuadra {i + 1}.{j + 1} • {name}", (vertices, faces, colors), mat, col)
    n = 100
    coords = [(-8 + i * 16 / n, -8 + j * 16 / n) for j in range(n + 1) for i in range(n + 1)]
    vertices = [(x, y, ground_height(x, y) - .004) for x, y in coords]
    faces = [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(n) for i in range(n)]
    colors = []
    for x, y in coords:
        track = math.exp(-((y - .26 * math.sin(x * .85)) / 1.27)**4)
        noise = .50 + .23 * math.cos(x*3.86 + y*1.71)*math.sin(y*4.59 - x*3.75) + .15 * math.cos(x*12 + y*8)
        moss = mix((.085, .137, .043), (.14, .185, .064), noise)
        earth = mix((.32, .163, .075), (.42, .248, .128), noise)
        colors.append(mix(moss, earth, track))
    soil = mesh_object("Maqueta • relieve de suelo", (vertices, faces, colors), mat, col)
    for face in soil.data.polygons:
        face.use_smooth = True


def camera(name, pos, target, size):
    data = bpy.data.cameras.new(name)
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = pos
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()
    data.type = "ORTHO"
    data.ortho_scale = size
    return ob


def light(name, kind, pos, target, energy, color, size):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    if kind == "AREA":
        data.shape = "DISK"
        data.size = size
    else:
        data.angle = size
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = pos
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 94
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.world = bpy.data.worlds.new("Cielo claro")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.60, .73, 1, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .42
scene.view_settings.view_transform = "AgX"
mat = material("Grama · pigmento y nervadura", (.46, .62, .17, 1), vertex_color=True)
mat.use_backface_culling = False
mat.use_transparency_overlap = False
modules = collection("Módulos de 4 × 4 m")
library = collection("Matas editables")
demo = collection("Muestra • 16 cuadras")
sources = [tuft(98 + i, 5 + i % 3, h) for i, h in enumerate((.29, .34, .26, .34, .41, .32))]
tufts = [mesh_object(f"mata_{i + 1:02d}", data, mat, library) for i, data in enumerate(sources)]
layouts = {name: layout(name, *opts) for name, opts in STYLES.items()}
tiles = [mesh_object("grama_" + name, bake(anchors, sources), mat, modules) for name, anchors in layouts.items()]
export("grama_modular.glb", tiles)
export("grama_matas.glb", tufts)
manifest = {
    "autor": "FrankmanGames / Codex",
    "licencia": "Arte original del proyecto FrankmanGames",
    "lado_m": SIDE,
    "origen": "centro al nivel de suelo",
    "espacio": "glTF (Y arriba); borde de sendero hacia -Z. Paso entre centros 4 m.",
    "campos_mata": ["nodo", "x_m", "z_m", "giro_y_rad", "escala"],
    "variantes": {
        "grama_" + name: [[f"mata_{k + 1:02d}", x, -y, a, s] for k, x, y, a, s in anchors]
        for name, anchors in layouts.items()
    },
}
(OUT / "geometria.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
make_demo(layouts, sources, mat, demo)
for i, ob in enumerate(tiles):
    ob.location.x = (i - 1) * 4.8
for i, ob in enumerate(tufts):
    ob.location = ((i - 2.5) * .8, -3, 0)
modules.hide_render = modules.hide_viewport = True
library.hide_render = library.hide_viewport = True
light("Sol", "SUN", (-3, -6, 9), (0, 0, 0), 2.2, (1, .88, .69), .21)
hero = camera("Vista general", (10, -16, 15), (0, 0, -.12), 24)
cameras = [
    ("cuadras", hero, 1560, 1080),
    ("sendero", camera("Vista baja", (-7.50, -4.70, 2.05), (.5, .5, .10), 9.1), 1400, 820),
    ("planta", camera("Vista de planta", (0, -.001, 18), (0, 0, 0), 17.4), 1200, 1200),
    ("detalle", camera("Briznas de cerca", (2.75, -7.3, 1.52), (1.9, -5.67, .19), 2.35), 1100, 800),
]
scene.camera = hero
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            region = area.spaces.active.region_3d
            region.view_perspective = "CAMERA"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "grama_modular.blend"), copy=True)
for name, cam, width, height in cameras:
    scene.camera = cam
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = str(OUT / "renders" / f"{name}.jpg")
    bpy.ops.render.render(write_still=True)
