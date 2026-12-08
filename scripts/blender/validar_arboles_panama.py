"""Valida los 48 GLB de revisión y su correspondencia con el catálogo activo."""

import argparse
import json
import struct

from validar_corotu import OUT, PORTES, ROOT, inspect_glb


CATALOG = {"guacimo": "guacimo", "indio_desnudo": "indio", "ceiba": "ceiba", "arbol_panama": "panama",
           "uvero": "uvero", "almendro_playa": "almendro_playa", "palma_real": "palma_real",
           "palma_abanico": "palma_abanico"}
ACTIVE = ("arbol_panama", "indio_desnudo")


def gltf(path):
    payload = path.read_bytes()
    return json.loads(payload[20:20 + struct.unpack_from("<I", payload, 12)[0]])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--variantes", action="store_true", help="Valida también los 48 GLB generados en work/.")
    args = parser.parse_args()
    baked = gltf(ROOT / "assets" / "models" / "arboles_bosque.glb")
    nodes = {node["name"]: node for node in baked["nodes"]}
    expected = {f"v_{CATALOG[kind]}_{part}{size}" for kind in ACTIVE for part in ("tronco", "copa") for size in PORTES}
    assert set(nodes) == expected, set(nodes).symmetric_difference(expected)
    catalog = {}
    for kind in ACTIVE:
        for variant, suffix in zip("abc", PORTES):
            total = 0
            for part in ("tronco", "copa"):
                node = nodes[f"v_{CATALOG[kind]}_{part}{suffix}"]
                assert not ({"translation", "rotation", "scale", "matrix"} & node.keys())
                primitive, = baked["meshes"][node["mesh"]]["primitives"]
                attributes = primitive["attributes"]
                assert "COLOR_0" in attributes and (part != "tronco" or "TEXCOORD_0" in attributes)
                total += baked["accessors"][primitive["indices"]]["count"] // 3
            assert 0 < total <= 5000
            catalog[kind, variant] = total
    print(f"Catálogo activo válido: {len(nodes)} nodos, seis portes con UV y color")

    for kind in CATALOG if args.variantes else ACTIVE:
        for suffix in ("", "_normal"):
            folder = ROOT / "assets" / "textures" if kind in ACTIVE else OUT / "lote"
            png = (folder / f"{kind}_corteza{suffix}.png").read_bytes()
            assert png.startswith(b"\x89PNG\r\n\x1a\n") and struct.unpack_from(">2I", png, 16) == (512, 512)

    for kind, prefix in CATALOG.items() if args.variantes else ():
        sizes, triangles = [], []
        for variant in "abc":
            path = OUT / "lote" / f"{kind}-{variant}"
            spec = {"species": prefix, "width_range": (1.2, 18.5), "height_range": (1.8, 16)}
            high, bounds = inspect_glb(path.with_suffix(".glb"), **spec)
            low, lod = inspect_glb(path.with_name(path.name + "-lod.glb"), **spec)
            assert high <= 5000 and low < high * .53, (kind, variant, high, low)
            assert abs(bounds[1][1] - lod[1][1]) < .65, (kind, variant)
            sizes.append(bounds[1][1])
            triangles.append(f"{high}/{low}")
            if kind in ACTIVE:
                assert catalog[kind, variant] == high
        assert sizes[1] < sizes[0] * .82 and sizes[2] > sizes[0] * 1.25, (kind, sizes)
        print(f"{kind}: {', '.join(triangles)} (cercano/LOD)")
