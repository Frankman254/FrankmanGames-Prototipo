"""Comprueba contrato GLB, reconstrucción por matas y juntas entre cuadras."""
import json
import math
import struct
from itertools import product
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]/'work'/'grama_modular'  # salida de grama_modular.py, con su geometria.json


def read(name):
    data = (ROOT / name).read_bytes()
    assert struct.unpack_from("<4sII", data) == (b"glTF", 2, len(data))
    size, kind = struct.unpack_from("<I4s", data, 12)
    assert kind == b"JSON"
    doc = json.loads(data[20:20 + size])
    payload = data[28 + size:]
    positions = {}
    for node in doc["nodes"]:
        name = node["name"]
        assert not any(k in node for k in ("matrix", "translation", "rotation", "scale")), name
        primitives = doc["meshes"][node["mesh"]]["primitives"]
        assert len(primitives) == 1
        p = primitives[0]
        assert p.get("mode", 4) == 4 and doc["materials"][p["material"]]["doubleSided"]
        assert {"POSITION", "NORMAL", "COLOR_0"} <= p["attributes"].keys()
        accessor = doc["accessors"][p["attributes"]["POSITION"]]
        view = doc["bufferViews"][accessor["bufferView"]]
        assert accessor["type"] == "VEC3" and accessor["componentType"] == 5126
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        coords = [struct.unpack_from("<fff", payload, start + j * view.get("byteStride", 12))
                  for j in range(accessor["count"])]
        assert all(math.isfinite(value) for xyz in coords for value in xyz)
        triangles = doc["accessors"][p["indices"]]["count"] // 3
        positions[name] = (coords, triangles)
    assert not doc.get("images"), "Se espera color por vértice y cero texturas"
    return positions


def rotate(x, z, radians):
    c, s = math.cos(radians), math.sin(radians)
    return c * x + s * z, -s * x + c * z


def check_seam(layouts):
    allowed = ("grama_baja", "grama_densa")
    worst = 0
    for left, right, r1, r2 in product(allowed, allowed, range(4), range(4)):
        cloud = []
        for side, name, rotation in [(-2, left, r1), (2, right, r2)]:
            for _, x, z, _, _ in layouts[name]:
                px, pz = rotate(x, z, rotation * math.pi / 2)
                if abs(px + side) < .52:
                    cloud.append((px + side, pz))
        for step in range(-19, 20):
            d = min(math.hypot(x, z - step / 10) for x, z in cloud)
            worst = max(worst, d)
    assert worst < .50, worst
    print(f"64 juntas con rotación: por cada punto de la junta muestreado cada 10 cm, una mata a ≤ {worst:.3f} m")


modules = read("grama_modular.glb")
tufts = read("grama_matas.glb")
layout = json.loads((ROOT / "geometria.json").read_text())
assert set(modules) == set(layout["variantes"]) == {"grama_baja", "grama_densa", "grama_borde"}
assert set(tufts) == {f"mata_{i:02d}" for i in range(1, 7)}
assert layout["lado_m"] == 4
for name, anchors in layout["variantes"].items():
    coords, count = modules[name]
    assert 0 < count <= 16000
    assert sum(tufts[m][1] for m, *_ in anchors) == count
    grid_size = .0001
    keys = {tuple(round(a / grid_size) for a in xyz) for xyz in coords}
    for m, x, z, angle, scale in anchors:
        assert -2 < x < 2 and -2 < z < 2 and scale > 0
        for tx, ty, tz in set(tufts[m][0]):
            rx, rz = rotate(tx, tz, angle)
            key = tuple(round(value / grid_size) for value in (x + scale * rx, scale * ty, z + scale * rz))
            neighbors = product(*(range(k - 1, k + 2) for k in key))
            assert any(cell in keys for cell in neighbors), (name, m, x, z, key)
    height = max(v[1] for v in coords)
    assert .16 < height < .68
    print(f"{name}: {len(anchors)} matas, {count} triángulos, {height:.2f} m de altura máxima; reconstrucción correcta")
check_seam(layout["variantes"])
edge = layout["variantes"]["grama_borde"]
assert sum(z < -1 for _, x, z, *_ in edge) < sum(z > 1 for _, x, z, *_ in edge) / 2
print("Perfil de borde hacia -Z y material de dos caras con color por vértice confirmados.")
