"""Árboles y palmas originales de las láminas de bosque seco, sabana y costa."""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from corotu import OUT, ROOT, TAU, TEXTURES, Piece, bark_maps, bark_tube, color_material, export, foliage, point, tone


EARTH = ((.23, .15, .10), (.39, .29, .20), (.56, .46, .34), (.67, .59, .47))
COPPER = ((.36, .13, .07), (.62, .28, .15), (.78, .46, .25), (.72, .59, .35))
PALM = ((.26, .21, .15), (.51, .43, .32), (.67, .59, .47), (.78, .73, .62))
OLIVE = ((.16, .24, .11), (.27, .36, .10), (.42, .49, .14), (.61, .63, .24))
EMERALD = ((.12, .24, .12), (.23, .40, .13), (.36, .55, .19), (.56, .66, .29))
AUTUMN = ((.28, .18, .06), (.52, .35, .10), (.73, .47, .15), (.84, .58, .24))
POD = ((.45, .12, .08), (.66, .21, .10), (.82, .35, .20), (.92, .53, .29))
FRUIT = ((.17, .08, .16), (.31, .15, .25), (.47, .26, .35), (.62, .39, .45))
PORTES = {"a": (1., 1., 0, "_detalle"), "b": (.70, .72, -2, "_pequeno"), "c": (1.42, 1.40, 2, "_grande")}
ACTIVE = {"arbol_panama", "indio_desnudo"}

# identificador de catálogo, altura, radio de copa, grosor basal, ramas medias, inclinación
BROADLEAF = {
    "guacimo": ("guacimo", 4.75, 2.25, .35, 7, .17),
    "indio_desnudo": ("indio", 5.10, 2.65, .43, 7, .32),
    "ceiba": ("ceiba", 9.50, 4.20, .80, 8, .18),
    "arbol_panama": ("panama", 7.10, 3.25, .63, 8, .41),
    "uvero": ("uvero", 3.35, 2.05, .30, 6, .93),
    "almendro_playa": ("almendro_playa", 5.35, 3.10, .40, 9, .38),
}
PALMS = {
    "palma_real": (7.10, 2.65, .28, 9, .28),
    "palma_abanico": (3.30, 1.82, .37, 8, .31),
}


def blade(piece, base, forward, width, style, palette, shade, lod):
    length = forward.length
    axis = forward.normalized()
    side = axis.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(axis)
    # Perfiles distintos: hoja redonda, lanceolada, aserrada o lobulada.
    widths = {
        "round": (.63, 1., .91, .56),
        "almond": (.34, .76, 1., .67),
        "serrated": (.49, .93, .82, .49),
        "lobed": (.70, .39, 1., .42),
        "palm": (.62, .81, .65, .33),
    }[style]
    tip = piece.add(base + forward, tone(palette, shade + .22))
    spine = piece.add(base, tone(palette, shade - .22))
    left = right = spine
    for i in (range(1, 4, 2) if lod else range(4)):
        t = (i + 1) / 5
        bend = up * (math.sin(t * math.pi) * length * .14)
        at = base + forward * t + bend
        keel = piece.add(at + up * width * .17, tone(palette, shade + .28))
        l = piece.add(at + side * width * widths[i], tone(palette, shade - .13))
        r = piece.add(at - side * width * widths[i] + up * width * .10, tone(palette, shade + .04))
        piece.faces.extend(((left, l, keel, spine), (spine, keel, r, right)) if left != spine
                           else ((left, l, keel), (spine, keel, r)))
        left, right, spine = l, r, keel
    piece.faces.extend(((left, tip, spine), (spine, tip, right)))


def seedpod(piece, center, radius, palette, phase, lobes=6):
    top = piece.add(center + Vector((0, 0, radius * .79)), tone(palette, 1.5))
    bottom = piece.add(center - Vector((0, 0, radius * 1.16)), tone(palette, .64))
    rim = [piece.add(center + point(phase + i * TAU / lobes, radius * (1 if i % 2 else .82), 0),
                     tone(palette, 1.8 + .35 * (i % 2))) for i in range(lobes)]
    for i in range(lobes):
        j = (i + 1) % lobes
        piece.faces.extend(((rim[i], rim[j], top), (rim[j], rim[i], bottom)))


def tree_crown(kind, leafy, at, bearing, span, rng, lod):
    if kind == "ceiba":
        foliage(leafy, at, span * 1.10, span * .94, span * .40, bearing, bearing, 1.4, lod, 8)
        return
    profile = {"guacimo": "serrated", "indio_desnudo": "serrated", "arbol_panama": "lobed",
               "uvero": "round", "almendro_playa": "almond"}[kind]
    num_leaves = 2 if kind == "indio_desnudo" else 5
    green = OLIVE if kind in ("uvero", "almendro_playa") else EMERALD
    for i in range(num_leaves):
        a = bearing + i * TAU / num_leaves + rng.uniform(-.23, .23)
        spread = 1.18 if kind == "arbol_panama" else 1.
        forward = point(a, span * spread * rng.uniform(.76, 1.37), span * rng.uniform(-.50, .35))
        shade = rng.uniform(1.0, 2.38)
        if lod and i % 2:
            continue
        broad = .38 if profile == "round" else .44 if profile == "lobed" else .25
        palette = AUTUMN if kind == "almendro_playa" and i % 5 == 4 else green
        blade(leafy, at, forward, span * broad, profile, palette, shade, lod)
    if kind in ("guacimo", "uvero", "arbol_panama") and not lod:
        for i in range(2):
            center = at + point(bearing + i * 1.2, span * (.10 + i * .03), -.11 - .12 * i)
            seedpod(leafy, center, span * (.14 if kind == "arbol_panama" else .105),
                    POD if kind == "arbol_panama" else FRUIT, bearing, 8 if kind == "guacimo" else 6)


def broadleaf(kind, config, lod, collection, materials):
    base, h, reach, girth, branch_count, lean = BROADLEAF[kind]
    width, height, more, _ = config
    h, reach = h * height, reach * width
    girth *= .52 + width * .48
    branch_count += more
    rng = random.Random(sum(map(ord, kind)) * 11 + more * 193)
    bark, leaves = Piece(), Piece()
    palette = COPPER if kind == "indio_desnudo" else EARTH

    def center(t):
        return Vector((lean * t ** 1.4 * width, .18 * math.sin(t * TAU) * width, t * h))

    t = (0., .051, .18, .36, .54, .69, .83, .96)
    path = [center(f) for f in t]
    path[0].z = -.16
    trunk = (1.25, 1.06, .80, .63, .53, .42, .25, .055)
    bark_tube(bark, path, [girth * r for r in trunk], 7 if lod else 14, .74, palette=palette)
    turn = rng.uniform(0, TAU)
    buttress = kind in ("ceiba", "arbol_panama")
    roots = 7 if buttress else 5
    for i in range(roots):
        a = turn + i * TAU / roots
        ridge = girth * (2.0 if buttress else .82)
        root = [center(.21 if buttress else .095), point(a, girth * 1.15, ridge * .30),
                point(a + .08, girth * 2.08, ridge * .07), point(a + .19, girth * 3.1, -.11)]
        bark_tube(bark, root, [girth * .49, girth * .46, girth * .23, girth * .034],
                  4 if lod else 7, a, .64, palette)

    for i in range(branch_count):
        a = turn + i * TAU / branch_count + rng.uniform(-.24, .24)
        layer = i % 3
        if kind == "almendro_playa":
            start_height = .36 + layer * .23
            end_height = start_height + .08
            r = reach * (1.03 - layer * .11)
        else:
            start_height = .59 if kind == "ceiba" else .41
            start_height += layer * .069
            end_height = .79 + layer * .078 + rng.uniform(-.025, .028)
            r = reach * rng.uniform(.68, 1.04)
        origin = center(start_height)
        end = center(end_height) + point(a, r, 0)
        elbow = origin.lerp(end, .42) + point(a - 1.4, r * .12, -.10 * height)
        wrist = origin.lerp(end, .76) + point(a + 1.1, r * .12, .05 * height)
        thick = girth * (.47 if buttress else .45) * (1 - .11 * layer)
        bark_tube(bark, [origin, elbow, wrist, end], [thick, thick * .73, thick * .43, .018],
                  5 if lod else 8, a, palette=palette)
        for arm in (-1, 1):
            angle = a + arm * .44
            tip = center(end_height + .045) + point(angle, r * (.76 if arm < 0 else 1.10), 0)
            joint = elbow if arm < 0 else wrist
            bent = joint.lerp(tip, .61) - point(angle + math.pi / 2, r * .13, height * .17)
            bark_tube(bark, [joint, bent, tip], [thick * .42, thick * .25, .012],
                      3 if lod else 5, angle, palette=palette)
            span = reach * (.30 if kind == "ceiba" else .27 if kind == "arbol_panama" else .21)
            tree_crown(kind, leaves, tip, angle, span, rng, lod)
        if kind == "indio_desnudo":
            for twig in (-1, 1):
                fork = end + point(a + .49 * twig, reach * .32, .32 * height)
                if not lod:
                    bark_tube(bark, [wrist, end, fork], [thick * .41, thick * .24, .013], 5, a + twig, palette=palette)
        else:
            tree_crown(kind, leaves, end, a, reach * .21, rng, lod)
    tree_crown(kind, leaves, path[-1], turn, reach * .27, rng, lod)
    return [bark.object(f"v_{base}_tronco", materials[0], collection, True),
            leaves.object(f"v_{base}_copa", materials[1], collection, False)]


def palm(kind, config, lod, collection, materials):
    h, reach, girth, count, bend = PALMS[kind]
    width, height, more, _ = config
    h, reach = h * height, reach * width
    girth *= .65 + width * .35
    count += more
    fan = kind == "palma_abanico"
    bark, leaves = Piece(), Piece()
    top = Vector((bend * width, -.10, h))
    rings = 9 if lod else 17
    trunk = [Vector((top.x * (i / rings) ** 1.8, top.y * i / rings, h * i / rings)) for i in range(rings + 1)]
    trunk[0].z = -.13
    radii = [girth * (.75 + .54 * math.exp(-i * .54) + .12 * math.cos(i * math.pi)) for i in range(rings + 1)]
    bark_tube(bark, trunk, radii, 6 if lod else 12, 1.4, palette=PALM)
    # Vainas viejas en el abanico y cuello verde en la palma real.
    for i in range(8 if fan else 3):
        a = i * 2.399
        root = top + point(a, girth * .79, -girth * (1.5 + .46 * i))
        tip = root + point(a, girth * .78, girth * 1.33)
        blade(leaves, root, tip - root, girth * .55, "almond", EARTH if fan else EMERALD, 1.5, lod)
    for i in range(count):
        a = i * TAU / count + .17 * more
        span = reach * (.82 + .18 * math.cos(i * 2.3))
        shoulder = top + point(a, span * .47, span * (.35 if i % 3 == 0 else .16))
        if fan:
            hub = top + point(a, span * .84, span * (.32 + .38 * (i % 3)))
            bark_tube(bark, [top, shoulder, hub], [.055, .043, .022], 4 if lod else 6, a, palette=PALM)
            rays = 6 if lod else 11
            for j in range(rays):
                bearing = a + (j / (rays - 1) - .5) * 2.7
                forward = point(bearing, span * (.49 + .19 * math.sin(j * math.pi / (rays - 1))), span * .15)
                blade(leaves, hub, forward, span * .112, "palm", OLIVE, 1.18 + .09 * j, lod)
        else:
            end = top + point(a, span * 1.12, -span * (.35 + .21 * (i % 2)))
            bark_tube(bark, [top, shoulder, shoulder.lerp(end, .43), end], [.055, .047, .028, .009],
                      4 if lod else 6, a, palette=PALM)
            pairs = 5 if lod else 10
            for j in range(pairs):
                t = .12 + .85 * j / pairs
                at = top * (1 - t) ** 2 + shoulder * (2 * (1 - t) * t) + end * t ** 2
                # La costilla sobresale de la lámina en ambos flancos.
                for side in (-1, 1):
                    bearing = a + side * (1.25 - .5 * t)
                    length = span * (.27 + .26 * math.sin(t * math.pi))
                    blade(leaves, at, point(bearing, length, -length * .44), span * .061,
                          "palm", EMERALD, 1.12 + .81 * t, lod)
    return [bark.object(f"v_{kind}_tronco", materials[0], collection, True),
            leaves.object(f"v_{kind}_copa", materials[1], collection, False)]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    root = OUT / "lote"
    root.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    playable, collections = [], []
    for kind in (*BROADLEAF, *PALMS):
        seed = sum(map(ord, kind)) * 193
        output = TEXTURES if kind in ACTIVE else root
        tint = (.92, .71, .59) if kind == "indio_desnudo" else (.90, .85, .72)
        materials = [
            color_material(f"Corteza · {kind}", bark_maps(kind, seed, 18 + seed % 13, tint,
                           size=512, bands=kind in PALMS, peeling=kind == "indio_desnudo", output=output)),
            color_material(f"Copa · {kind}"),
        ]
        factory = palm if kind in PALMS else broadleaf
        for variant, config in PORTES.items():
            for lod in (False, True):
                stem = f"{kind}-{variant}" + ("-lod" if lod else "")
                collection = bpy.data.collections.new(stem)
                scene.collection.children.link(collection)
                nodes = factory(kind, config, lod, collection, materials)
                export(nodes, root / f"{stem}.glb")
                for obj in nodes:
                    obj.name += f" · {stem}" if lod else config[-1]
                if kind in ACTIVE and not lod:
                    playable.extend(nodes)
                collections.append((collection, kind == "arbol_panama" and variant == "a" and not lod))
    export(playable, ROOT / "assets" / "models" / "arboles_bosque.glb")
    for collection, visible in collections:
        collection.hide_render = collection.hide_viewport = not visible
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "arte" / "blender" / "arboles_bosque.blend"), compress=True)


if __name__ == "__main__":
    main()
