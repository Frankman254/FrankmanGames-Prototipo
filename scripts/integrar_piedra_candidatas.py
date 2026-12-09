"""CDX-BLENDER-02 (integración provisional): las tres Piedras Pintadas de Codex, para compararlas en Iguanera.

Codex dejó tres versiones en work/codex-cdxblender02/: la primera (raíz), `monumental/` y `tallada/`.
Este script copia cada GLB a assets/models/piedra_candidata_<n>.glb y sube el cristal a la altura a la
que lo pone el juego (1,6 m), porque como hito se ven quietas. Los colores de vértice vienen lineales: se
pasan a gamma (^1/2,2), como hace staticModels con los árboles de Codex, para que no salgan casi negras.
El creador elige una y se borran las demás.

    python3 scripts/integrar_piedra_candidatas.py
"""

import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "work" / "codex-cdxblender02"
# El creador eligió la tallada el 2026-12-09; la primera (1) y la monumental (2) se retiraron.
CANDIDATAS = {3: SRC / "tallada" / "piedra_viaje.glb"}
CRYSTAL_OFFSET = 1.6


def gamma_colors(doc, rest):
    """COLOR_0 (VEC4 u16 normalizado) a gamma, en el trozo BIN que sigue al JSON."""
    base = 8  # cabecera del trozo BIN
    for mesh in doc["meshes"]:
        for prim in mesh["primitives"]:
            c = prim["attributes"].get("COLOR_0")
            if c is None:
                continue
            acc = doc["accessors"][c]
            assert acc["type"] == "VEC4" and acc["componentType"] == 5123
            view = doc["bufferViews"][acc["bufferView"]]
            off = base + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
            stride = view.get("byteStride", 8)
            for i in range(acc["count"]):
                at = off + i * stride
                r, g, b, a = struct.unpack_from("<4H", rest, at)
                fix = [round(65535 * (v / 65535) ** (1 / 2.2)) for v in (r, g, b)]
                struct.pack_into("<4H", rest, at, *fix, a)


def main():
    for n, path in CANDIDATAS.items():
        data = path.read_bytes()
        jlen = struct.unpack("<I", data[12:16])[0]
        doc = json.loads(data[20:20 + jlen])
        rest = bytearray(data[20 + jlen:])
        gamma_colors(doc, rest)
        for node in doc["nodes"]:
            if node.get("name") == "p_cristal":
                t = node.get("translation", [0, 0, 0])
                node["translation"] = [t[0], CRYSTAL_OFFSET, t[2]] if abs(t[1]) < 0.01 else t
        text = json.dumps(doc, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        total = 12 + 8 + len(text) + len(rest)
        out = ROOT / "assets" / "models" / f"piedra_candidata_{n}.glb"
        out.write_bytes(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<II", len(text), 0x4E4F534A) + text + bytes(rest))
        print(out.relative_to(ROOT))


if __name__ == "__main__":
    main()
