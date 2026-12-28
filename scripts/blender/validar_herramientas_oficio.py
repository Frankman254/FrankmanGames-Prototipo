"""Comprueba las herramientas de oficio y los clips que las usan (CDX-ANIM-OFI-01). Sin Blender:

    python3 scripts/blender/validar_herramientas_oficio.py [otro.glb]
"""

import json
import struct
import sys
from pathlib import Path

MODELS = Path(__file__).resolve().parents[2] / "assets/models"
# Alto en metros de cada herramienta y su presupuesto de triángulos.
TOOLS = {"herr_pico": (0.6, 1.0), "herr_hacha": (0.5, 0.9), "herr_hoz": (0.25, 0.6), "herr_cana": (1.2, 1.6)}
MAX_TRIANGLES = 700
HEROES = ("cazador", "cazador_f", "centinela", "centinela_f", "oraculo", "oraculo_f")
CLIPS = {"Minar", "Talar", "Recolectar", "Pescar_Espera", "Pescar_Tirar"}


def read(path):
    data = path.read_bytes()
    assert data[:4] == b"glTF", f"{path.name} no es un GLB"
    return json.loads(data[20 : 20 + struct.unpack_from("<I", data, 12)[0]])


def check_tools(path):
    gltf = read(path)
    nodes = {n["name"]: n for n in gltf["nodes"]}
    assert not gltf.get("images"), "las herramientas van con color por vértice, sin texturas"
    for name, (low, high) in TOOLS.items():
        assert name in nodes, f"falta {name}"
        tris, bottom, top = 0, [], []
        for child in (gltf["nodes"][i] for i in nodes[name].get("children", [])):
            assert not {"rotation", "scale", "translation", "matrix"} & set(child), f"{name}: transformación sin aplicar"
            for prim in gltf["meshes"][child["mesh"]]["primitives"] if "mesh" in child else []:
                pos = gltf["accessors"][prim["attributes"]["POSITION"]]
                tris += gltf["accessors"][prim["indices"]]["count"] // 3
                bottom.append(pos["min"][1])
                top.append(pos["max"][1])
                assert "NORMAL" in prim["attributes"], f"{name}: sin normales"
        assert 0 < tris <= MAX_TRIANGLES, f"{name}: {tris} triángulos"
        assert min(bottom) < 0 < max(top), f"{name}: el agarre no está en el mango"
        assert low <= max(top) - min(bottom) <= high, f"{name}: mide {max(top) - min(bottom):.2f} m"
        print(f"{name}: {tris} triángulos, {max(top) - min(bottom):.2f} m")


def check_heroes():
    for hero in HEROES:
        missing = CLIPS - {a["name"] for a in read(MODELS / "heroes_vroid" / f"{hero}.glb")["animations"]}
        assert not missing, f"{hero}: faltan {sorted(missing)}"
    print(f"{len(HEROES)} héroes con sus {len(CLIPS)} clips de oficio")


if __name__ == "__main__":
    check_tools(Path(sys.argv[1]) if len(sys.argv) > 1 else MODELS / "herramientas_oficio.glb")
    check_heroes()
