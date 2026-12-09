"""Comprueba la entrega de Piedra Pintada y el contrato del cargador estático."""

import json
import math
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_GLB = ROOT / "work/codex-cdxblender02/piedra_viaje.glb"
FORMATS = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}
COMPONENTS = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}


def validate(path):
    data = path.read_bytes()
    magic, version, size, json_size, json_type = struct.unpack_from("<4sIII4s", data)
    assert (magic, version, size, json_type) == (b"glTF", 2, len(data), b"JSON")
    bin_offset = 20 + json_size + 8
    bin_size, bin_type = struct.unpack_from("<I4s", data, bin_offset - 8)
    assert bin_type == b"BIN\0" and bin_offset + bin_size == size
    doc = json.loads(data[20:bin_offset - 8])
    assert [node["name"] for node in doc["nodes"]] == ["p_base", "p_cristal"]
    assert len(doc["meshes"]) == len(doc["materials"]) == 2
    assert not any(doc.get(key) for key in ("animations", "skins", "images"))

    def read(accessor_id):
        accessor = doc["accessors"][accessor_id]
        view = doc["bufferViews"][accessor["bufferView"]]
        layout = struct.Struct("<" + FORMATS[accessor["componentType"]] * COMPONENTS[accessor["type"]])
        assert view.get("byteStride", layout.size) == layout.size
        start = accessor.get("byteOffset", 0) + view.get("byteOffset", 0)
        end = start + accessor["count"] * layout.size
        assert view.get("byteOffset", 0) + view["byteLength"] >= end and end <= bin_size
        return list(layout.iter_unpack(data[bin_offset + start:bin_offset + end]))

    triangles = 0
    bounds = {}
    for node in doc["nodes"]:
        assert not {"translation", "rotation", "scale", "matrix", "children"} & node.keys()
        (primitive,) = doc["meshes"][node["mesh"]]["primitives"]
        assert primitive.get("mode", 4) == 4
        attributes = primitive["attributes"]
        positions, normals, colors = (read(attributes[key]) for key in ("POSITION", "NORMAL", "COLOR_0"))
        assert len(positions) == len(normals) == len(colors)
        assert all(math.isfinite(value) for row in positions + normals + colors for value in row)
        assert len(set(colors)) > 6, f'{node["name"]}: paleta plana'
        indices = read(primitive["indices"])
        assert len(indices) % 3 == 0 and max(indices)[0] < len(positions)
        triangles += len(indices) // 3
        axes = list(zip(*positions))
        bounds[node["name"]] = [(min(axis), max(axis)) for axis in axes]

    assert 0 < triangles <= 5000, f"{triangles} triángulos"
    (x_min, x_max), (floor, top), (z_min, z_max) = bounds["p_base"]
    width, depth = x_max - x_min, z_max - z_min
    assert abs(floor) < 0.001 and 0.75 <= top <= 0.82
    assert 2.9 <= width <= 3.25 and 2.9 <= depth <= 3.25
    # StoneView coloca el cristal a 1,6 m y oscila hasta 0,12 m.
    bottom, tip = bounds["p_cristal"][1]
    clearance = 1.6 - 0.12 + bottom - top
    assert 0.05 <= clearance <= 0.15 and 0.68 <= tip <= 0.82
    print(f"Piedra Pintada: {triangles} triángulos, 2 nodos, 2 materiales")
    print(f"Pedestal: {width:.2f} × {depth:.2f} × {top:.2f} m. Luz mínima al cristal: {clearance:.3f} m")


if __name__ == "__main__":
    validate(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_GLB)
