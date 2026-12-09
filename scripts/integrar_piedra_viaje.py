"""CDX-BLENDER-02 (integración): la Piedra Pintada tallada de Codex como pieza estática de las Piedras de viaje.

El creador comparó en Iguanera las tres versiones de Codex (la primera, `monumental/` y `tallada/`) y eligió la
tallada el 2026-12-09 («me gusta el modelo mas grande»), y después pidió ponerla en todas las Piedras. Este script
copia `work/codex-cdxblender02/tallada/piedra_viaje.glb` a `assets/models/piedra_viaje.glb` con los nodos
renombrados a `pv_base` y `pv_cristal`, que lee `staticMesh`. Así no chocan con las `p_*` viejas de objetos.glb.
El cristal queda sin traslación: `stoneView` lo pone a 1,6 m y lo hace girar. Los colores de vértice se dejan
lineales, porque `staticModels` los pasa a gamma como a los árboles de Codex.

    python3 scripts/integrar_piedra_viaje.py
"""

import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "work" / "codex-cdxblender02" / "tallada" / "piedra_viaje.glb"
OUT = ROOT / "assets" / "models" / "piedra_viaje.glb"
NAMES = {"p_base": "pv_base", "p_cristal": "pv_cristal"}


def main():
    data = SRC.read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20:20 + jlen])
    rest = data[20 + jlen:]
    for node in doc["nodes"]:
        if node.get("name") in NAMES:
            node["name"] = NAMES[node["name"]]
            for k in ("translation", "rotation", "scale"):
                node.pop(k, None)
    for mesh in doc["meshes"]:
        mesh["name"] = NAMES.get(mesh.get("name"), mesh.get("name"))
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + len(rest)
    OUT.write_bytes(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<II", len(text), 0x4E4F534A) + text + rest)
    print(OUT.relative_to(ROOT), [n["name"] for n in doc["nodes"]])


if __name__ == "__main__":
    main()
