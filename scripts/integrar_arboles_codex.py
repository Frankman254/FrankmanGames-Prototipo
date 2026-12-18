"""CDX-VEG-02 (integración): junta los árboles de Codex en assets/models/arboles_costa.glb.

Codex modela y exporta cada especie en tres portes (a, b, c) a work/ (scripts/blender/cocotero.py,
mangle.py y arboles_panama.py). Este script, de la parte de integración, solo une esos GLB en uno:
renombra cada nodo con el sufijo de porte que espera src/render/vegetationView.ts
(_detalle, _pequeno, _grande) y copia la corteza a assets/textures/.

No toca geometría ni color: concatena los buffers y desplaza los índices.

    python3 scripts/integrar_arboles_codex.py            # arboles_costa.glb
    python3 scripts/integrar_arboles_codex.py interior   # vegetacion_codex.glb (PN1-22)
"""

import json
import shutil
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORTES = {"a": "_detalle", "b": "_pequeno", "c": "_grande"}

# especie de Codex -> (carpeta de work/, prefijo de nodo en el juego, nombre de la corteza en el juego)
ESPECIES = {
    "cocotero": ("work/codex-cdxcocotero", "cocotero"),
    "mangle": ("work/codex-cdxmangle", "mangle"),
    "guacimo": ("work/codex-cdxarbol01/lote", "guacimo"),
    "ceiba": ("work/codex-cdxarbol01/lote", "ceiba"),
    "uvero": ("work/codex-cdxarbol01/lote", "uvero"),
    "almendro_playa": ("work/codex-cdxarbol01/lote", "almendro_playa"),
    "palma_real": ("work/codex-cdxarbol01/lote", "palma_real"),
    "palma_abanico": ("work/codex-cdxarbol01/lote", "palma_abanico"),
}
SALIDA = ROOT / "assets" / "models" / "arboles_costa.glb"

# PN1-22: las nueve especies que aún usaban las piezas genéricas de vegetacion.glb (CDX-VEG-02,
# segundo lote de Codex). Se integran tal cual, con la corteza de las que la traen.
LOTE_INTERIOR = {e: ("work/codex-cdxveg02/" + e, e) for e in (
    "roble", "cipres", "platano", "cafeto", "cana", "arbusto", "flor", "cuipo", "heliconia")}
SALIDA_INTERIOR = ROOT / "assets" / "models" / "vegetacion_codex.glb"


def leer(path):
    data = path.read_bytes()
    magic, version, _ = struct.unpack("<III", data[:12])
    assert magic == 0x46546C67 and version == 2, path
    jlen = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20:20 + jlen])
    rest = data[20 + jlen:]
    blen = struct.unpack("<I", rest[:4])[0]
    return doc, rest[8:8 + blen]


def unir(especies=ESPECIES, salida=SALIDA):
    out = {"asset": {"version": "2.0", "generator": "integrar_arboles_codex.py"},
           "scene": 0, "scenes": [{"name": "Scene", "nodes": []}],
           "nodes": [], "materials": [], "meshes": [], "accessors": [], "bufferViews": [], "buffers": []}
    binario = bytearray()
    for especie, (carpeta, _) in especies.items():
        for porte, sufijo in PORTES.items():
            doc, blob = leer(ROOT / carpeta / f"{especie}-{porte}.glb")
            assert not doc.get("images") and not doc.get("textures"), f"{especie}-{porte}: trae imágenes"
            while len(binario) % 4:
                binario.append(0)
            base_buf, base_bv = len(binario), len(out["bufferViews"])
            base_acc, base_mat, base_mesh = len(out["accessors"]), len(out["materials"]), len(out["meshes"])
            binario += blob
            for bv in doc["bufferViews"]:
                bv = dict(bv, buffer=0, byteOffset=bv.get("byteOffset", 0) + base_buf)
                out["bufferViews"].append(bv)
            for acc in doc["accessors"]:
                out["accessors"].append(dict(acc, bufferView=acc["bufferView"] + base_bv))
            out["materials"].extend(doc.get("materials", []))
            for mesh in doc["meshes"]:
                prims = []
                for p in mesh["primitives"]:
                    p = dict(p, attributes={k: v + base_acc for k, v in p["attributes"].items()})
                    if "indices" in p:
                        p["indices"] += base_acc
                    if "material" in p:
                        p["material"] += base_mat
                    prims.append(p)
                out["meshes"].append(dict(mesh, name=mesh.get("name", "") + sufijo, primitives=prims))
            for node in doc["nodes"]:
                assert set(node) <= {"name", "mesh"}, f"{especie}-{porte}: nodo con transformación {node}"
                nombre = node["name"]
                if especie == "cocotero":
                    nombre = nombre.replace("v_palma_", "v_cocotero_")
                out["scenes"][0]["nodes"].append(len(out["nodes"]))
                out["nodes"].append({"name": nombre + sufijo, "mesh": node["mesh"] + base_mesh})
    while len(binario) % 4:
        binario.append(0)
    out["buffers"] = [{"byteLength": len(binario)}]
    texto = json.dumps(out, separators=(",", ":")).encode()
    texto += b" " * (-len(texto) % 4)
    total = 12 + 8 + len(texto) + 8 + len(binario)
    salida.write_bytes(struct.pack("<III", 0x46546C67, 2, total)
                       + struct.pack("<II", len(texto), 0x4E4F534A) + texto
                       + struct.pack("<II", len(binario), 0x004E4942) + bytes(binario))
    print(salida.relative_to(ROOT), len(out["nodes"]), "nodos,", total // 1024, "KiB")


def cortezas(especies=ESPECIES):
    for especie, (carpeta, nombre) in especies.items():
        for sufijo in ("_corteza", "_corteza_normal"):
            src = ROOT / carpeta / f"{especie}{sufijo}.png"
            if not src.exists():
                src = ROOT / "work/codex-cdxarbol01/lote" / f"{especie}{sufijo}.png"
            if not src.exists() and especies is LOTE_INTERIOR:
                continue  # matas y flores sin corteza
            shutil.copyfile(src, ROOT / "assets" / "textures" / f"{nombre}{sufijo}.png")


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["interior"]:
        unir(LOTE_INTERIOR, SALIDA_INTERIOR)
        cortezas(LOTE_INTERIOR)
    else:
        unir()
        cortezas()
