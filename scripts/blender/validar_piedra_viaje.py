"""Comprueba la entrega de Piedra Pintada y el contrato del cargador estático."""

import json
import math
import struct
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_GLB = ROOT / "work/codex-cdxblender03/piedra_viaje.glb"
FORMATS = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}
COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def shell_volumes(positions, flat_indices):
    """Reconstruye las aristas soldadas tras la separación de normales en glTF."""
    unique = {}
    vertex_ids = [unique.setdefault(v, len(unique)) for v in positions]
    points=list(unique)
    faces=[]
    links=defaultdict(set)
    edge_uses=defaultdict(list)
    for i in range(0,len(flat_indices),3):
        a,b,c=(vertex_ids[index] for index in flat_indices[i:i+3])
        assert len({a,b,c})==3, 'Triángulo degenerado'
        faces.append((a,b,c))
        for u,v in ((a,b),(b,c),(c,a)):
            links[u].add(v)
            links[v].add(u)
            edge_uses[min(u,v),max(u,v)].append(u<v)
    assert all(sorted(uses)==[False,True] for uses in edge_uses.values()), (
        'Hay aristas abiertas o caras de orientación incoherente')
    components={}
    for root in links:
        if root in components:
            continue
        components[root]=root
        queue=[root]
        for at in queue:
            for other in links[at]:
                if other not in components:
                    components[other]=root
                    queue.append(other)
    volumes=dict.fromkeys(components.values(),0.0)
    heights=dict.fromkeys(components.values(),0.0)
    for a,b,c in faces:
        p,q,r=points[a],points[b],points[c]
        cross=(q[1]*r[2]-q[2]*r[1],q[2]*r[0]-q[0]*r[2],q[0]*r[1]-q[1]*r[0])
        root=components[a]
        volumes[root] += sum(x*y for x,y in zip(p,cross))/6
        heights[root]=max(heights[root],p[1],q[1],r[1])
    return [(heights[root],volume) for root,volume in volumes.items()]


def validate(path, legacy=False):
    data = path.read_bytes()
    magic, version, size, json_size, json_type = struct.unpack_from("<4sIII4s", data)
    assert (magic, version, size, json_type) == (b"glTF", 2, len(data), b"JSON")
    bin_offset = 20 + json_size + 8
    bin_size, bin_type = struct.unpack_from("<I4s", data, bin_offset - 8)
    assert bin_type == b"BIN\0" and bin_offset + bin_size == size
    doc = json.loads(data[20:bin_offset - 8])
    names = [node["name"] for node in doc["nodes"]]
    assert names == ["pv_base", "pv_cristal"] or legacy and names == ["p_base", "p_cristal"]
    assert len(doc["meshes"]) == len(doc["materials"]) == 2
    assert not any(doc.get(key) for key in ("animations", "skins"))
    if legacy:
        assert not doc.get("images")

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
    shells = {}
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
        name=node["name"]
        if not legacy:
            material = doc["materials"][primitive["material"]]
            assert not material.get("doubleSided"), f"{name}: material a dos caras"
            assert material.get("alphaMode", "OPAQUE") == "OPAQUE"
            pbr = material["pbrMetallicRoughness"]
            if name == "pv_base":
                uv = read(attributes["TEXCOORD_0"])
                assert len(uv) == len(positions)
                assert all(0 < value < 1 for pair in uv for value in pair)
                assert min(u for u, _ in uv) < .05 and max(u for u, _ in uv) > .95
                slots = (pbr["baseColorTexture"], material["normalTexture"], pbr["metallicRoughnessTexture"])
                sources = {doc["textures"][slot["index"]]["source"] for slot in slots}
                assert len(sources) == len(doc["images"]) == 3
                assert all("bufferView" in doc["images"][source] for source in sources)
            else:
                assert pbr["roughnessFactor"] < .18 and max(material["emissiveFactor"]) > .10
        meshes[name] = positions
        shells[name]=shell_volumes(positions,[v[0] for v in indices])
        inward=[(round(h,3),round(v,4)) for h,v in shells[name] if v<=0]
        assert not inward, f'{name}: componentes con normales hacia dentro (altura, volumen) {inward}'

    assert 0 < triangles <= 5000, f"{triangles} triángulos"
    base, crystal = (meshes[name] for name in names)
    assert sum(h>3.1 for h,_ in shells[names[0]])==4, "Cuatro pilares sólidos e independientes"
    x, y, z = zip(*base)
    x_min, x_max = min(x), max(x)
    z_min, z_max = min(z), max(z)
    floor, top = min(y), max(y)
    width, depth = x_max - x_min, z_max - z_min
    assert abs(floor) < 0.001
    assert 8.7 <= width <= 9.1 and 8.7 <= depth <= 9.1

    # Cuatro siluetas altas separadas y entrada despejada entre los pilares.
    pillars = {}
    feet = []
    for vx, vy, vz in base:
        radius = math.hypot(vx, vz)
        if vy > 0.17 and radius > 1.12:
            feet.append(radius)
        if vy > 3.1:
            major, minor = sorted((abs(vx), abs(vz)), reverse=True)
            assert major > 2.75 and minor < 0.70
            direction = round(math.atan2(vz, vx) / (math.pi / 2)) % 4
            pillars[direction] = max(pillars.get(direction, 0), vy)
    assert len(pillars) == 4
    assert all(3.95 <= height <= 4.40 for height in pillars.values())
    # La llegada nominal está a 2,5 m del centro; el radio del jugador es 0,45 m.
    assert min(feet) > 2.95

    # El borde y el fondo del surco exterior son geometría del pavimento.
    rim = [vy for vx, vy, vz in base if 3.30 <= math.hypot(vx, vz) <= 3.75 and vy < .16]
    assert max(rim) - min(rim) >= .05

    # StoneView coloca el cristal a 1,6 m y oscila hasta 0,12 m.
    crystal_y = [vy for _, vy, _ in crystal]
    sweep_radius = max(math.hypot(vx, vz) for vx, _, vz in crystal)
    altar_top = max(vy for vx, vy, vz in base if math.hypot(vx, vz) <= sweep_radius + 0.12)
    clearance = 1.6 - 0.12 + min(crystal_y) - altar_top
    assert 0.05 <= clearance <= 0.15 and 1.0 <= max(crystal_y) <= 1.13
    print(f"Piedra Pintada: {triangles} triángulos, 2 nodos, 2 materiales")
    print(f"Monumento: {width:.2f} × {depth:.2f} × {top:.2f} m, cuatro pilares")
    print(f"Diámetro despejado entre pilares: {2 * min(feet):.2f} m en torno al altar")
    print("Todas las envolventes son cerradas y tienen normales hacia fuera.")
    print(f"Volúmenes de los cuatro pilares: {[round(v, 4) for h, v in shells[names[0]] if h > 3.1]} m³")
    if not legacy:
        print("Materiales opacos a una cara, tres mapas PBR embebidos y cristal pulido emisivo.")
    print(f"Relieve presente en el anillo exterior: {max(rim) - min(rim):.3f} m")
    print(f"Luz mínima del cristal al oscilar: {clearance:.3f} m. Radio de giro: {sweep_radius:.3f} m")


if __name__ == "__main__":
    args = [arg for arg in sys.argv[1:] if arg != "--sin-texturas"]
    validate(Path(args[0]) if args else DEFAULT_GLB, legacy="--sin-texturas" in sys.argv)
