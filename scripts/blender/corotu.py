"""Genera los tres corotús, sus LOD y el editable de revisión en Blender."""

import math
import random
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "work" / "codex-cdxarbol01"
TEXTURES = ROOT / "assets" / "textures"
TAU = math.tau
VARIANTS = {
    "a": (72, 1.00, 1.00, 0.12, 0.04, 7),
    "b": (91, 0.69, 0.71, 0.40, -0.21, 5),
    "c": (204, 1.40, 1.36, -0.57, 0.37, 9),
}
BARK = ((0.19, 0.14, 0.10), (0.33, 0.26, 0.19), (0.49, 0.42, 0.32), (0.58, 0.53, 0.40))
LEAF = ((0.14, 0.21, 0.12), (0.23, 0.34, 0.16), (0.36, 0.46, 0.20), (0.50, 0.56, 0.25))


def point(angle, radius, height):
    return Vector((radius * math.cos(angle), radius * math.sin(angle), height))


def tone(palette, value):
    value = max(0, min(value, len(palette) - 1.001))
    i = int(value)
    weight = value - i
    return tuple((a * (1 - weight) + b * weight) ** 2.2 for a, b in zip(palette[i], palette[i + 1])) + (1,)


class Piece:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.colors = []
        self.uvs = {}

    def add(self, position, color):
        self.vertices.append(position)
        self.colors.append(color)
        return len(self.vertices) - 1

    def join(self, lower, upper):
        for i in range(len(lower)):
            j = (i + 1) % len(lower)
            self.faces.append((lower[i], lower[j], upper[j], upper[i]))

    def object(self, name, material, collection, smooth):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        if self.uvs:
            uv = mesh.uv_layers.new(name="Corteza")
            for index, coords in self.uvs.items():
                for loop, coord in zip(mesh.polygons[index].loop_indices, coords):
                    uv.uv[loop].vector = coord
        colors = mesh.color_attributes.new(name="Paleta", type='FLOAT_COLOR', domain='POINT')
        for datum, color in zip(colors.data, self.colors):
            datum.color = color
        mesh.color_attributes.active_color = colors
        for face in mesh.polygons:
            face.use_smooth = smooth
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        return obj


def bark_tube(piece, path, radii, sides, phase, flattened=1.0, palette=BARK):
    rings = []
    length = 0.0
    previous_v = phase
    frame = Vector((0, 1, 0))
    for j, (position, radius) in enumerate(zip(path, radii)):
        direction = (path[min(j + 1, len(path) - 1)] - path[max(j - 1, 0)]).normalized()
        if j == 0 and abs(direction.dot(frame)) > .85:
            frame = Vector((1, 0, 0))
        side = (frame - direction * frame.dot(direction)).normalized()
        rise = direction.cross(side)
        frame = side
        if j:
            length += (position - path[j - 1]).length
        v_coord = phase + length / 1.85
        ring = []
        for i in range(sides):
            angle = TAU * i / sides
            flute = math.sin(4 * angle + phase + j * 0.32)
            ridge = math.cos(7 * angle - phase + j * 0.58)
            width = radius * (1 + 0.20 * flute + 0.07 * ridge)
            v = position + width * (math.cos(angle) * side + flattened * math.sin(angle) * rise)
            mottling = math.sin(3 * angle + phase + j * 2.1) * 0.25
            ring.append(piece.add(v, tone(palette, 1.15 + flute * .39 + ridge * .39 + mottling)))
        if rings:
            first_face = len(piece.faces)
            piece.join(rings[-1], ring)
            for i in range(sides):
                u0, u1 = phase * .21 + i / sides, phase * .21 + (i + 1) / sides
                piece.uvs[first_face + i] = ((u0, previous_v), (u1, previous_v), (u1, v_coord), (u0, v_coord))
        previous_v = v_coord
        rings.append(ring)
    piece.faces.append(tuple(reversed(rings[0])))
    piece.faces.append(tuple(rings[-1]))


def foliage(piece, center, width, depth, height, angle, phase, shade, lod, contour=15):
    # Extended horizontal shoulders, scalloped perimeter and a raised interior.
    rings = ((.56, -.45), (1, -.06), (.63, .61)) if lod else (
    (.48, -.54), (.86, -.40), (1, -.08), (.90, .28), (.66, .58), (.28, .78),
    )
    sides = (6 if contour < 15 else 9) if lod else contour
    previous = None
    for row, (r, z) in enumerate(rings):
        ring = []
        for i in range(sides):
            a = TAU * (i + (row % 2) * .45) / sides + phase * .13
            ripple = math.sin(5 * a + phase) * .16 + math.sin(3 * a - phase) * .13
            offset = point(angle, width * math.cos(a) * r * (1 + ripple), 0)
            offset += point(angle + math.pi / 2, depth * math.sin(a) * r * (1 + ripple), 0)
            terraces = math.sin(3 * a + phase + r * 2) * .23 + math.cos(7 * a + phase) * .14
            offset.z = height * (z + terraces * r)
            tint = shade + z * .9 + math.cos(2 * a + phase) * .29 + ripple * 1.3
            ring.append(piece.add(center + offset, tone(LEAF, tint)))
        if previous is None:
            base = piece.add(center + Vector((0, 0, -.62 * height)), tone(LEAF, shade - .73))
            for i in range(sides):
                piece.faces.append((base, ring[(i + 1) % sides], ring[i]))
        else:
            for i in range(sides):
                j = (i + 1) % sides
                if row % 2:
                    piece.faces.extend(((previous[i], previous[j], ring[i]), (previous[j], ring[j], ring[i])))
                else:
                    piece.faces.extend(((previous[i], previous[j], ring[j]), (previous[i], ring[j], ring[i])))
        previous = ring
    top = piece.add(center + Vector((.19 * math.cos(phase), .22 * math.sin(phase), .86 * height)),
                    tone(LEAF, shade + .88))
    for i in range(sides):
        piece.faces.append((previous[i], previous[(i + 1) % sides], top))


def leaflet_sprays(piece, rng, center, width, depth, angle, phase, shade, count=3):
    for i in range(count):
        a = i * TAU / count + phase
        tip = center + point(angle, math.cos(a) * width * .88, -.05)
        tip += point(angle + math.pi / 2, math.sin(a) * depth * .88, 0)
        bearing = angle + a
        spine = point(bearing, rng.uniform(.31, .57), rng.uniform(-.15, .08))
        for pair in range(3):
            at = tip + spine * (pair + .15) / 3
            for sign in (-1, 1):
                wing = point(bearing + sign * .77, .25 - pair * .039, -.025)
                center_leaf = at + wing * .46 + Vector((0, 0, .04))
                color = tone(LEAF, shade + rng.uniform(-.27, .36))
                indices = [piece.add(pos, color) for pos in (
                    at, center_leaf + spine * .13, at + wing, center_leaf - spine * .13,
                )]
                if sign < 0:
                    indices.reverse()
                piece.faces.append(tuple(indices))


def tree(config, lod, collection, materials):
    seed, width, height, lean_x, lean_y, branches = config
    rng = random.Random(seed)
    detail_rng = random.Random(seed + 1)
    bark, greens = Piece(), Piece()

    def center(z):
        return Vector((lean_x * (z / 3.8) ** 1.3, lean_y * (z / 3.8) ** 1.3, z * height))

    main = [Vector((0, 0, -.19)), center(.32), center(.85), center(1.48), center(2.25), center(3.25), center(4.69)]
    main[3].x -= .13
    main[4].y += .16
    radii = [.64, .56, .44, .40, .30, .22, .055]
    if not lod:
        main.insert(4, main[3].lerp(main[4], .48) + Vector((-.05, -.02, 0)))
        radii.insert(4, .39)
    girth = 1 + (width - 1) * .62
    bark_tube(bark, main, [r * girth for r in radii], 7 if lod else 14, .7)
    turn = rng.uniform(0, TAU)
    for i in range(6 if lod else 7):
        a = turn + TAU * i / (6 if lod else 7)
        root = [center(.48), point(a, .56, .20), point(a + .14, 1 + .18 * math.sin(i * 4), .025),
                point(a + .31, 1.58 + .24 * math.cos(i * 3), -.11)]
        bark_tube(bark, root, [.29, .245, .135, .023], 4 if lod else 8, a, .62)

    contour = 10 if branches > 7 else 15
    for i in range(branches):
        angle = turn + i * TAU / branches + rng.uniform(-.24, .24)
        reach = rng.uniform(2.57, 3.41) * width
        z = (3.62 + rng.uniform(-.20, .34)) * height
        drift = Vector((lean_x * .75, lean_y * .75, 0))
        start = center(1.55 + (i % 3) * .37)
        elbow = point(angle - .15, reach * .39, z - .78) + drift * .49
        outer = point(angle + .08, reach * .73, z - .39) + drift * .8
        tip = point(angle + .12, reach, z + .11) + drift
        radius = (.285 - (i % 3) * .034) * girth
        bark_tube(bark, [start, start.lerp(elbow, .47), elbow, outer, tip],
                  [radius, radius * .88, radius * .69, radius * .42, .039], 5 if lod else 9, angle)
        fork_angle = angle + (-.52 if i % 2 else .53)
        fork_tip = point(fork_angle, reach * .77, z + .83) + drift
        bark_tube(bark, [elbow, elbow.lerp(fork_tip, .52) - Vector((0, 0, .13)), fork_tip],
                  [radius * .63, radius * .4, .027], 4 if lod else 7, fork_angle)
        shade = rng.uniform(.94, 1.73)
        for location, size, depth, rise, bearing in (
            (tip, rng.uniform(1.24, 1.55), rng.uniform(1.06, 1.35), rng.uniform(.49, .76), angle),
            (fork_tip, rng.uniform(1.10, 1.37), rng.uniform(.97, 1.24), rng.uniform(.55, .78), fork_angle),
        ):
            lobe = width ** .45
            foliage(greens, location, size * lobe, depth * lobe, rise * lobe, bearing, angle, shade, lod, contour)
            if not lod:
                leaflet_sprays(greens, detail_rng, location, size * lobe, depth * lobe, bearing, angle, shade,
                               2 if branches > 7 else 3)

    foliage(greens, center(4.67), 1.46 * width, 1.18 * width, .90 * height, turn, 1.9, 1.87, lod, contour)
    return [
        bark.object("v_corotu_tronco", materials[0], collection, True),
        greens.object("v_corotu_copa", materials[1], collection, False),
    ]


def bark_maps(name="corotu", seed=88242, grain_count=19, tint=(.91, .86, .77),
              size=768, bands=False, peeling=False, output=TEXTURES):
    """Mapa repetible con veta longitudinal y normal de las placas de corteza."""
    rng = np.random.default_rng(seed)
    v, u = np.mgrid[:size, :size].astype(np.float32) / size

    def noise(columns, rows, x=u, y=v):
        grid = rng.random((rows, columns), dtype=np.float32)
        px, py = (x % 1) * columns, (y % 1) * rows
        ix, iy = np.floor(px).astype(int), np.floor(py).astype(int)
        tx, ty = px - ix, py - iy
        tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
        left, right = ix % columns, (ix + 1) % columns
        top, bottom = iy % rows, (iy + 1) % rows
        upper = grid[top, left] * (1 - tx) + grid[top, right] * tx
        lower = grid[bottom, left] * (1 - tx) + grid[bottom, right] * tx
        return upper * (1 - ty) + lower * ty

    warp = u + .06 * (noise(7, 5) - .5) + .017 * (noise(17, 11) - .5)
    plate = noise(21, 6, warp, v)
    fibre = noise(136, 19, warp, v)
    grain = noise(265, 159)
    ridges = np.abs(np.sin(TAU * (grain_count * warp + .23 * noise(15, 8))))
    fissures = np.exp(-ridges * 9) * (.52 + .48 * noise(22, 12))
    cracks = np.maximum(0, .31 - noise(34, 16, warp, v)) * 2.8
    patina = np.clip((noise(12, 14) * .64 + noise(38, 34) * .36 - .57) * 4.6, 0, 1)
    height = .39 * plate + .12 * fibre + .058 * grain - .33 * fissures - .19 * cracks
    shade = np.clip(.78 + .33 * plate + .14 * fibre + .07 * grain - .57 * fissures - .26 * cracks, .33, 1.22)
    if bands:
        band = np.exp(-np.abs(np.sin(TAU * (4 * v + .06 * noise(10, 8)))) * 6)
        height = .62 * height - .26 * band
        shade -= .28 * band
    albedo = shade[:, :, None] * np.array(tint)
    albedo = albedo * (1 - .30 * patina[:, :, None]) + .30 * patina[:, :, None] * [.88, .92, .74]
    if peeling:
        peel = np.clip((noise(9, 12, warp, v) + .19 * noise(44, 20) - .64) * 10, 0, 1)
        height += peel * .21
        albedo = albedo * (1 - peel[:, :, None]) + peel[:, :, None] * [.86, .67, .47]
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 2.2
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 2.2
    normal = np.stack((-dx, -dy, np.ones_like(dx)), axis=2)
    normal = normal / np.linalg.norm(normal, axis=2, keepdims=True) * .5 + .5

    def save(name, rgb, data=False):
        image = bpy.data.images.new(name, width=size, height=size, alpha=False, is_data=data)
        pixels = np.concatenate((np.clip(rgb, 0, 1), np.ones((size, size, 1))), axis=2)
        image.pixels.foreach_set(pixels.astype(np.float32).ravel())
        image.filepath_raw = str(output / f"{name}.png")
        image.file_format = 'PNG'
        image.save()
        image.pack()
        return image

    return save(f"{name}_corteza", albedo), save(f"{name}_corteza_normal", normal, data=True)


def color_material(name, bark=None):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    attribute = material.node_tree.nodes.new('ShaderNodeVertexColor')
    attribute.layer_name = 'Paleta'
    shader = material.node_tree.nodes.get("Principled BSDF")
    links = material.node_tree.links
    if bark:
        albedo = material.node_tree.nodes.new('ShaderNodeTexImage')
        normal = material.node_tree.nodes.new('ShaderNodeTexImage')
        albedo.image, normal.image = bark
        mix = material.node_tree.nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        links.new(attribute.outputs["Color"], mix.inputs[1])
        links.new(albedo.outputs["Color"], mix.inputs[2])
        links.new(mix.outputs["Color"], shader.inputs["Base Color"])
        bump = material.node_tree.nodes.new('ShaderNodeNormalMap')
        bump.inputs["Strength"].default_value = .78
        links.new(normal.outputs["Color"], bump.inputs["Color"])
        links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    else:
        links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = .91
    return material


def export(objects, path):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_yup=True,
                              export_texcoords=True, export_image_format='NONE', export_vertex_color='ACTIVE')


def export_tree_variants(species, variants, make_tree, materials):
    scene = bpy.context.scene
    playable = []
    collections = []
    suffixes = {"a": "_detalle", "b": "_pequeno", "c": "_grande"}
    for key, config in variants.items():
        for lod in (False, True):
            stem = f"{species}-{key}" + ("-lod" if lod else "")
            collection = bpy.data.collections.new(stem)
            scene.collection.children.link(collection)
            objects = make_tree(config, lod, collection, materials)
            export(objects, OUT / f"{stem}.glb")
            for obj in objects:
                obj.name += f" · {stem}" if lod else suffixes[key]
            if not lod:
                playable.extend(objects)
            collections.append((collection, stem == f"{species}-a"))
    export(playable, ROOT / "assets" / "models" / f"{species}.glb")
    for collection, visible in collections:
        collection.hide_viewport = not visible
        collection.hide_render = not visible
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "arte" / "blender" / f"{species}.blend"), compress=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    materials = [color_material("Corteza · corotú", bark_maps()), color_material("Follaje · corotú")]
    bpy.context.preferences.filepaths.save_version = 0
    export_tree_variants("corotu", VARIANTS, tree, materials)


if __name__ == "__main__":
    main()
