"""Comprueba la entrega de Piedra Pintada y el contrato del cargador estático."""

import json
import math
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_GLB = ROOT / "work/codex-cdxblender02/monumental/piedra_viaje.glb"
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
    meshes = {}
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
        meshes[node["name"]] = positions

    assert 0 < triangles <= 5000, f"{triangles} triángulos"
    base = meshes["p_base"]
    crystal = meshes["p_cristal"]
    x, y, z = zip(*base)
    x_min, x_max = min(x), max(x)
    z_min, z_max = min(z), max(z)
    floor, top = min(y), max(y)
    width, depth = x_max - x_min, z_max - z_min
    assert abs(floor) < 0.001
    assert 5.0 <= width <= 5.6 and 5.0 <= depth <= 5.6

    # Cuatro siluetas altas separadas y entrada despejada entre los pilares.
    pillars = {}
    for vx, vy, vz in base:
        if vy > 2.8:
            major, minor = sorted((abs(vx), abs(vz)), reverse=True)
            assert major > 1.2 and minor < 0.55
            direction = round(math.atan2(vz, vx) / (math.pi / 2)) % 4
            pillars[direction] = max(pillars.get(direction, 0), vy)
    assert len(pillars) == 4
    assert all(3.25 <= height <= 3.75 for height in pillars.values())

    # StoneView coloca el cristal a 1,6 m y oscila hasta 0,12 m.
    crystal_y = [vy for _, vy, _ in crystal]
    sweep_radius = max(math.hypot(vx, vz) for vx, _, vz in crystal)
    altar_top = max(vy for vx, vy, vz in base if math.hypot(vx, vz) <= sweep_radius + 0.12)
    clearance = 1.6 - 0.12 + min(crystal_y) - altar_top
    assert 0.05 <= clearance <= 0.15 and 1.0 <= max(crystal_y) <= 1.13
    print(f"Piedra Pintada: {triangles} triángulos, 2 nodos, 2 materiales")
    print(f"Monumento: {width:.2f} × {depth:.2f} × {top:.2f} m, cuatro pilares")
    print(f"Luz mínima del cristal al oscilar: {clearance:.3f} m. Radio de giro: {sweep_radius:.3f} m")


if __name__ == "__main__":
    validate(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_GLB)
