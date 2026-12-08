"""Comprueba los nodos, materiales, medidas y presupuesto del guayacán."""

import argparse
import struct

from validar_corotu import OUT, ROOT, inspect_glb, validate_playable


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--variantes", action="store_true", help="Valida también las seis mallas de revisión.")
    options = parser.parse_args()
    spec = {"species": "guayacan", "width_range": (3.8, 8)}
    validate_playable(**spec)
    for name in ("guayacan_corteza.png", "guayacan_corteza_normal.png"):
        data = (ROOT / "assets" / "textures" / name).read_bytes()
        assert data.startswith(b"\x89PNG\r\n\x1a\n") and struct.unpack_from(">2I", data, 16) == (768, 768), name
    for variant in ("abc" if options.variantes else ""):
        near, bounds = inspect_glb(OUT / f"guayacan-{variant}.glb", **spec)
        far, lod_bounds = inspect_glb(OUT / f"guayacan-{variant}-lod.glb", **spec)
        assert far < near * .35 and near <= 5000
        assert all(abs(a - b) < .35 for pair, lod_pair in zip(bounds, lod_bounds) for a, b in zip(pair, lod_pair))
        print(f"{variant.upper()}: {near} triángulos; LOD {far} triángulos")
