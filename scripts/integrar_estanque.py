"""CDX-PN1-02 (integración): el kit del estanque de Codex, como piezas estáticas y peces animados.

Entrada: `work/codex-cdxpn1-02/glb/` (entrega de Codex, autor FrankmanGames / Codex, licencia propia).

Este script:
- junta cada pieza del kit (orillas, rocas, cantos, juncos, lirios y nenúfares) en una sola malla, con
  sus transformaciones aplicadas y solo posición, normal y color por vértice. Así la leen `staticMesh`
  y las *thin instances*. Salida: `assets/models/estanque.glb`, con un nodo `est_<pieza>` por pieza;
- copia los seis peces tal cual a `assets/models/peces/` (malla con huesos, materiales y los clips
  `nadar`, `picar` y `huir`), porque los anima el cargador glTF.

    python3 scripts/integrar_estanque.py
"""

import json
import shutil
import struct
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "work" / "codex-cdxpn1-02" / "glb"
OUT = ROOT / "assets" / "models" / "estanque.glb"
FISH_DIR = ROOT / "assets" / "models" / "peces"
PIECES = [
    "orilla_recta_01", "orilla_recta_02", "orilla_curva_01", "orilla_curva_02",
    "orilla_entrante_01", "orilla_entrante_02", "piedras_cantos", "roca_musgo_01",
    "roca_musgo_02", "roca_erosionada", "juncos_ribera", "juncos_bajos", "lirios_flor",
    "nenufares_flotantes",
]
FISH = [
    "fish_silver_perch", "fish_moss_carp", "fish_storm_eel",
    "fish_moon_snook", "fish_night_snapper", "fish_lantern",
]
COMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}


def read_glb(path):
    data = path.read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20:20 + jlen])
    return doc, data[20 + jlen + 8:]


def accessor(doc, blob, i):
    a = doc["accessors"][i]
    bv = doc["bufferViews"][a["bufferView"]]
    n = COMP[a["type"]]
    dt = DT[a["componentType"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride")
    size = np.dtype(dt).itemsize * n
    if stride and stride != size:
        raw = np.frombuffer(blob, np.uint8, a["count"] * stride, start).reshape(a["count"], stride)[:, :size]
        arr = np.frombuffer(raw.tobytes(), dt).reshape(a["count"], n)
    else:
        arr = np.frombuffer(blob, dt, a["count"] * n, start).reshape(a["count"], n)
    arr = arr.astype(np.float64)
    if a.get("normalized"):
        arr /= np.iinfo(dt).max
    return arr


def local_matrix(node):
    if "matrix" in node:
        return np.array(node["matrix"], dtype=np.float64).reshape(4, 4).T
    t = node.get("translation", [0, 0, 0])
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    s = node.get("scale", [1, 1, 1])
    r = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])
    m = np.eye(4)
    m[:3, :3] = r * np.array(s)
    m[:3, 3] = t
    return m


def merged(path):
    """Todas las primitivas de todas las mallas del archivo, en coordenadas del archivo."""
    doc, blob = read_glb(path)
    parent = {}
    for i, n in enumerate(doc["nodes"]):
        for c in n.get("children", []):
            parent[c] = i

    def world(i):
        m = local_matrix(doc["nodes"][i])
        return world(parent[i]) @ m if i in parent else m

    pos, nor, col, idx = [], [], [], []
    base = 0
    for i, n in enumerate(doc["nodes"]):
        if "mesh" not in n:
            continue
        m = world(i)
        nm = np.linalg.inv(m[:3, :3]).T
        for p in doc["meshes"][n["mesh"]]["primitives"]:
            at = p["attributes"]
            P = accessor(doc, blob, at["POSITION"])
            N = accessor(doc, blob, at["NORMAL"])
            C = accessor(doc, blob, at["COLOR_0"]) if "COLOR_0" in at else np.ones((len(P), 4))
            if C.shape[1] == 3:
                C = np.hstack([C, np.ones((len(C), 1))])
            I = accessor(doc, blob, p["indices"]).astype(np.int64).ravel()
            P = P @ m[:3, :3].T + m[:3, 3]
            N = N @ nm.T
            N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
            pos.append(P); nor.append(N); col.append(C); idx.append(I + base)
            base += len(P)
    return (np.vstack(pos).astype(np.float32), np.vstack(nor).astype(np.float32),
            np.vstack(col).astype(np.float32), np.concatenate(idx).astype(np.uint32))


def write_static(pieces):
    doc = {"asset": {"version": "2.0", "generator": "scripts/integrar_estanque.py"},
           "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
           "accessors": [], "bufferViews": []}
    blob = bytearray()

    def add(arr, kind, target=None):
        blob.extend(b"\0" * (-len(blob) % 4))
        raw = arr.tobytes()
        bv = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw)}
        if target:
            bv["target"] = target
        doc["bufferViews"].append(bv)
        blob.extend(raw)
        a = {"bufferView": len(doc["bufferViews"]) - 1, "count": arr.shape[0] if arr.ndim > 1 else arr.size,
             "type": kind, "componentType": 5125 if arr.dtype == np.uint32 else 5126}
        if kind == "VEC3" and arr.dtype == np.float32:
            a["min"] = arr.min(0).tolist()
            a["max"] = arr.max(0).tolist()
        doc["accessors"].append(a)
        return len(doc["accessors"]) - 1

    report = {}
    for name, (P, N, C, I) in pieces.items():
        prim = {"attributes": {"POSITION": add(P, "VEC3", 34962), "NORMAL": add(N, "VEC3", 34962),
                               "COLOR_0": add(C, "VEC4", 34962)},
                "indices": add(I, "SCALAR", 34963)}
        doc["meshes"].append({"name": f"est_{name}", "primitives": [prim]})
        doc["nodes"].append({"name": f"est_{name}", "mesh": len(doc["meshes"]) - 1})
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]) - 1)
        report[name] = {"tris": int(len(I) // 3), "min": P.min(0).round(3).tolist(), "max": P.max(0).round(3).tolist()}
    blob.extend(b"\0" * (-len(blob) % 4))
    doc["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    OUT.write_bytes(struct.pack("<III", 0x46546C67, 2, total)
                    + struct.pack("<II", len(text), 0x4E4F534A) + text
                    + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
    return report


def main():
    report = write_static({p: merged(SRC / f"{p}.glb") for p in PIECES})
    FISH_DIR.mkdir(parents=True, exist_ok=True)
    for f in FISH:
        shutil.copyfile(SRC / f"{f}.glb", FISH_DIR / f"{f}.glb")
    print(OUT.relative_to(ROOT), OUT.stat().st_size)
    for k, v in report.items():
        print(f"  {k}: {v['tris']} tri, {v['min']} .. {v['max']}")


if __name__ == "__main__":
    main()
