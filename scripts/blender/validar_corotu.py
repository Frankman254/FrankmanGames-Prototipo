"""Valida los seis GLB con el contrato del lector estático del juego."""

import argparse
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "work" / "codex-cdxarbol01"
COMPONENTS = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def inspect_glb(path, suffix="", species="corotu", width_range=(7, 11)):
    blob = path.read_bytes()
    magic, version, size, json_size, json_type = struct.unpack_from("<5I", blob)
    assert (magic, version, size, json_type) == (0x46546C67, 2, len(blob), 0x4E4F534A), path
    spec = json.loads(blob[20:20 + json_size])
    bin_at = 20 + json_size
    bin_size, bin_type = struct.unpack_from("<2I", blob, bin_at)
    assert bin_type == 0x004E4942 and bin_at + 8 + bin_size == len(blob), path

    def read(index):
        accessor = spec["accessors"][index]
        view = spec["bufferViews"][accessor["bufferView"]]
        assert not view.get("byteStride") and view["buffer"] == 0 and "sparse" not in accessor
        fmt = "<" + COMPONENTS[accessor["componentType"]] * WIDTHS[accessor["type"]]
        offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        length = struct.calcsize(fmt) * accessor["count"]
        assert offset % struct.calcsize(COMPONENTS[accessor["componentType"]]) == 0
        assert length + accessor.get("byteOffset", 0) <= view["byteLength"] and offset + length <= bin_size
        return list(struct.iter_unpack(fmt, blob[bin_at + 8 + offset:bin_at + 8 + offset + length]))

    assert not any(spec.get(key) for key in ("images", "skins", "animations", "extensionsRequired")), path
    names = {f"v_{species}_{part}{suffix}" for part in ("copa", "tronco")}
    assert len(spec["nodes"]) == 2 and {node["name"] for node in spec["nodes"]} == names, path
    assert len(spec["materials"]) == 2, path
    triangles = 0
    extents = []
    for node in spec["nodes"]:
        assert not ({"translation", "rotation", "scale", "matrix"} & node.keys()), path
        primitive, = spec["meshes"][node["mesh"]]["primitives"]
        assert primitive.get("mode", 4) == 4, path
        attributes = primitive["attributes"]
        positions = read(attributes["POSITION"])
        if node["name"].removesuffix(suffix).endswith("_tronco"):
            uvs = read(attributes["TEXCOORD_0"])
            assert len(uvs) == len(positions) and len(set(uvs)) > 100, path
        normals = read(attributes["NORMAL"])
        colors = read(attributes["COLOR_0"])
        indices = [value for value, in read(primitive["indices"])]
        assert len(positions) == len(normals) == len(colors), path
        assert all(all(map(math.isfinite, values)) for values in positions + normals + colors), path
        assert all(.95 <= math.hypot(*normal) <= 1.05 for normal in normals), path
        assert len(set(colors)) > 15 and all(color[-1] in (1, 255, 65535) for color in colors), path
        assert len(indices) % 3 == 0 and 0 <= min(indices) <= max(indices) < len(positions), path
        assert all(len(set(indices[i:i + 3])) == 3 for i in range(0, len(indices), 3)), path
        triangles += len(indices) // 3
        extents.extend(positions)

    limits = [(min(axis), max(axis)) for axis in zip(*extents)]
    assert -.31 <= limits[1][0] < 0 and 4.9 < limits[1][1] < 6.2, path
    assert all(width_range[0] < limits[axis][1] - limits[axis][0] < width_range[1] for axis in (0, 2)), path
    return triangles, limits


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--variantes", action="store_true", help="Valida también los seis GLB de revisión en work/.")
    args = parser.parse_args()
    live, _ = inspect_glb(ROOT / "assets" / "models" / "corotu.glb", "_detalle")
    assert live <= 5000
    for name in ("corotu_corteza.png", "corotu_corteza_normal.png"):
        png = (ROOT / "assets" / "textures" / name).read_bytes()
        assert png.startswith(b"\x89PNG\r\n\x1a\n") and struct.unpack_from(">2I", png, 16) == (768, 768), name
    print(f"Corotú del juego: {live} triángulos; copa y tronco, UV y mapas válidos")
    for key in ("abc" if args.variantes else ""):
        main, limits = inspect_glb(OUT / f"corotu-{key}.glb")
        lod, lod_limits = inspect_glb(OUT / f"corotu-{key}-lod.glb")
        assert main <= 5000 and lod <= main * .35, key
        assert all(abs(a - b) < .55 for p, q in zip(limits, lod_limits) for a, b in zip(p, q)), key
        print(f"{key.upper()}: {main} triángulos; LOD {lod} ({1 - lod/main:.0%} menos); nodos y COLOR_0 válidos")
