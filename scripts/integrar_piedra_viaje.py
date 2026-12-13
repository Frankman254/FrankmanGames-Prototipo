"""CDX-BLENDER-03 (integración): la Piedra de viaje revisada de Codex como pieza estática de las Piedras.

Historia: el creador eligió la versión tallada de CDX-BLENDER-02 el 2026-12-09 y pidió ponerla en todas las
Piedras. CDX-BLENDER-03 (2026-12-13) cierra los pilares con las normales hacia fuera y añade un atlas PBR
propio: ladrillo y concreto.

Este script:
- copia `work/codex-cdxblender03/piedra_viaje.glb` a `assets/models/piedra_viaje.glb`, con los nodos
  `pv_base` y `pv_cristal` y sin transformación, que es como los lee `staticMesh`;
- quita del GLB las imágenes y los materiales y deja solo la geometría, para no duplicar los 7 MB del atlas;
- guarda el color y el relieve del atlas en `assets/textures/piedra_viaje_albedo.png` y
  `assets/textures/piedra_viaje_normal.png`, que `stoneView` lee con `staticTexture`.

    python3 scripts/integrar_piedra_viaje.py
"""

import json
import shutil
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "work" / "codex-cdxblender03"
OUT = ROOT / "assets" / "models" / "piedra_viaje.glb"
TEX = ROOT / "assets" / "textures"
NAMES = {"p_base": "pv_base", "p_cristal": "pv_cristal"}


def main():
    data = (SRC_DIR / "piedra_viaje.glb").read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20:20 + jlen])
    blob = data[20 + jlen + 8:]
    for node in doc["nodes"]:
        node["name"] = NAMES.get(node.get("name"), node.get("name"))
        for k in ("translation", "rotation", "scale"):
            node.pop(k, None)
    for mesh in doc["meshes"]:
        mesh["name"] = NAMES.get(mesh.get("name"), mesh.get("name"))
        for prim in mesh["primitives"]:
            prim.pop("material", None)
    for k in ("materials", "textures", "images", "samplers", "extensionsUsed", "extensionsRequired"):
        doc.pop(k, None)
    # Rehace el búfer solo con las vistas que usan los accesores (la geometría).
    used = sorted({a["bufferView"] for a in doc["accessors"]})
    remap, out = {}, bytearray()
    for i in used:
        bv = doc["bufferViews"][i]
        out += b"\0" * (-len(out) % 4)
        start = bv.get("byteOffset", 0)
        chunk = blob[start:start + bv["byteLength"]]
        remap[i] = len(remap)
        bv["byteOffset"] = len(out)
        bv["buffer"] = 0
        out += chunk
    doc["bufferViews"] = [doc["bufferViews"][i] for i in used]
    for a in doc["accessors"]:
        a["bufferView"] = remap[a["bufferView"]]
    out += b"\0" * (-len(out) % 4)
    doc["buffers"] = [{"byteLength": len(out)}]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(out)
    OUT.write_bytes(
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(text), 0x4E4F534A) + text
        + struct.pack("<II", len(out), 0x004E4942) + bytes(out)
    )
    for name in ("albedo", "normal"):
        shutil.copyfile(SRC_DIR / f"piedra_{name}.png", TEX / f"piedra_viaje_{name}.png")
    print(OUT.relative_to(ROOT), OUT.stat().st_size, [n["name"] for n in doc["nodes"]])


if __name__ == "__main__":
    main()
