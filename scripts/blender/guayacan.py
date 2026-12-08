"""Guayacán florecido, tres portes, editable y mallas de distancia."""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from corotu import OUT, ROOT, TAU, Piece, bark_maps, bark_tube, color_material, export, point, tone


BARK = ((.23, .19, .14), (.41, .34, .26), (.53, .47, .38), (.63, .58, .46))
FLOWER = ((.48, .23, .025), (.79, .46, .035), (.98, .70, .07), (1, .89, .36))
VARIANTS = {"a": (130, 1., 1., .19), "b": (152, .88, 1.06, -.62), "c": (314, 1.15, .93, .34)}


def blossom(piece, at, axis, size, phase, warm, lod):
    """Corola abierta: garganta ámbar, pétalos lobulados y base estrecha."""
    axis.normalize()
    u = axis.cross(Vector((0, 1, 0))).normalized()
    v = axis.cross(u)
    sides = 5 if lod else 10
    rings = []
    shape = ((0, .18), (.49, .31), (1, .74)) if not lod else ((0, .18), (1, .73))
    for h, radius in shape:
        ring = []
        for i in range(sides):
            angle = phase + TAU * i / sides
            rim = h == 1 and (lod or i % 2 == 0)
            radial = u * math.cos(angle) + v * math.sin(angle)
            out = at + size * ((h + .07 * math.sin(angle * 3)) * axis + radius * (1.17 if rim else .81) * radial)
            ring.append(piece.add(out, tone(FLOWER, .35 + 2.10 * h + warm + (.28 if rim else 0))))
        if rings:
            piece.join(rings[-1], ring)
        rings.append(ring)
    # Interior de la garganta visible desde arriba y desde el borde rasante.
    throat = piece.add(at + axis * (size * .54), tone(FLOWER, .72 + warm))
    rim = rings[-1]
    for i in range(sides):
        piece.faces.append((rim[i], rim[(i + 1) % sides], throat))


def bouquet(piece, tip, bearing, rng, lod):
    phase = rng.uniform(0, TAU)
    width = rng.uniform(.27, .44)
    warm = rng.uniform(-.13, .22)
    for i in range(4):
        a = phase + i * TAU / 4
        offset = point(a, width * rng.uniform(.58, 1.2), rng.uniform(-.06, .24))
        size = rng.uniform(.23, .35)
        axis = point(a + bearing * .18, rng.uniform(.25, .69), rng.uniform(.48, .94))
        if lod and i == 1:
            continue
        blossom(piece, tip + offset, axis, size, phase + i, warm, lod)
        if not lod:
            stem = tone(BARK, 1.2)
            rim = [piece.add(tip + point(a + j * TAU / 3, .035, .01), stem) for j in range(3)]
            end = piece.add(tip + offset + axis.normalized() * .03, stem)
            for j in range(3):
                piece.faces.append((rim[j], rim[(j + 1) % 3], end))


def tree(config, lod, collection, materials):
    seed, width, height, lean = config
    rng = random.Random(seed)
    flowers_rng = random.Random(seed + 1)
    bark, flowers = Piece(), Piece()

    def drift(h):
        return Vector((lean * (h / 4.3) ** 1.3, -.14 * math.sin(h), 0))

    def trunk_tube(path, radii, sides, phase, flat=1.0):
        bark_tube(bark, path, radii, sides, phase, flat, BARK)

    main = [
        Vector((0, 0, -.17)), Vector((-.04, .02, .27)), Vector((.05, 0, .95)),
        Vector((-.10, -.05, 1.62)), Vector((.07, .09, 2.26)),
        Vector((.22, .09, 2.94)), Vector((.05, .16, 3.67)), Vector((.19, .13, 4.68)),
    ]
    main = [Vector((v.x, v.y, v.z * height)) + drift(max(0, v.z)) for v in main]
    trunk_tube(main, [.44, .385, .31, .29, .225, .16, .11, .031], 8 if lod else 13, .65)
    phase = rng.uniform(0, TAU)
    for i in range(5):
        a = phase + i * TAU / 5
        bend = rng.uniform(.74, 1.15)
        root = [main[1], point(a, .40, .12), point(a + .17, bend, -.105)]
        trunk_tube(root, [.23, .16, .02], 4 if lod else 7, a, .66)

    for i in range(8):
        a = phase + i * TAU / 8 + rng.uniform(-.27, .27)
        reach = rng.uniform(1.86, 2.87) * width
        if i >= 5:
            reach *= .64
        z = rng.uniform(3.79, 4.54) + (.57 if i >= 5 else 0)
        start = main[3 + i // 2]
        elbow = point(a - .17, reach * .42, (z - 1.03) * height) + drift(z) * .6
        wrist = point(a + .07, reach * .68, (z - .54) * height) + drift(z)
        tip = point(a - .04, reach, z * height) + drift(z)
        base_radius = .19 - .015 * min(i, 6)
        trunk_tube([start, elbow, wrist, tip], [base_radius, base_radius * .73, base_radius * .47, .018],
                   5 if lod else 8, a)
        fork_a = a + (.38 if i % 2 == 0 else -.46)
        fork = point(fork_a, reach * .84, (z + rng.uniform(.29, .54)) * height) + drift(z)
        fork_mid = elbow.lerp(fork, .56) + point(a, -.09, -.20)
        trunk_tube([elbow, fork_mid, fork], [base_radius * .66, base_radius * .37, .014], 4 if lod else 6, fork_a)
        twig = wrist.lerp(tip, .54) + point(a + 1.01, .36, .31)
        if not lod:
            trunk_tube([wrist, twig], [base_radius * .38, .009], 4, fork_a)
        bouquet(flowers, tip, a, flowers_rng, lod)
        bouquet(flowers, fork, fork_a, flowers_rng, lod)

    bouquet(flowers, main[-1], phase, flowers_rng, lod)
    return [
        bark.object("v_guayacan_tronco", materials[0], collection, True),
        flowers.object("v_guayacan_copa", materials[1], collection, False),
    ]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    materials = [
        color_material("Corteza · guayacán", bark_maps("guayacan", 238431, 24, (.83, .84, .79))),
        color_material("Corola · guayacán"),
    ]
    for key, config in VARIANTS.items():
        for lod in (False, True):
            stem = f"guayacan-{key}" + ("-lod" if lod else "")
            collection = bpy.data.collections.new(stem)
            scene.collection.children.link(collection)
            objects = tree(config, lod, collection, materials)
            if stem == "guayacan-a":
                for obj in objects:
                    obj.name += "_detalle"
                export(objects, ROOT / "assets" / "models" / "guayacan.glb")
                for obj in objects:
                    obj.name = obj.name.removesuffix("_detalle")
            export(objects, OUT / f"{stem}.glb")
            for obj in objects:
                obj.name += f" · {stem}"
            collection.hide_viewport = stem != "guayacan-a"
            collection.hide_render = stem != "guayacan-a"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "arte" / "blender" / "guayacan.blend"), compress=True)


if __name__ == "__main__":
    main()
