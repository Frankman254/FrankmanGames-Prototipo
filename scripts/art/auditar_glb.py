#!/usr/bin/env python3
"""Auditoría de modelos GLB sin dependencias (ASSET-FACTORY-01, paso 16 del pipeline).

Lee el chunk JSON de cada .glb y cuenta, por archivo:
triángulos, vértices, mallas, primitivas (≈ draw calls sin instancias),
materiales, texturas con su tamaño en píxeles, pieles con sus huesos,
clips de animación y peso en disco. Cruza el resultado con data/assets.json
para decir qué modelos usa el juego y con qué plantilla.

Uso:
  python3 -I scripts/art/auditar_glb.py [carpeta|archivo ...] [--json salida.json] [--md salida.md]
Sin argumentos audita assets/ entero.
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# Modo de primitiva glTF → triángulos por número de índices/vértices.
TRI = {4: lambda n: n // 3, 5: lambda n: max(0, n - 2), 6: lambda n: max(0, n - 2)}


def png_size(b: bytes) -> tuple[int, int] | None:
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", b[16:24])
    return None


def jpg_size(b: bytes) -> tuple[int, int] | None:
    if b[:2] != b"\xff\xd8":
        return None
    i = 2
    while i < len(b) - 9:
        if b[i] != 0xFF:
            i += 1
            continue
        m = b[i + 1]
        if m in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack(">HH", b[i + 5 : i + 9])
            return w, h
        i += 2 + struct.unpack(">H", b[i + 2 : i + 4])[0]
    return None


def webp_size(b: bytes) -> tuple[int, int] | None:
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        kind = b[12:16]
        if kind == b"VP8X":
            w = int.from_bytes(b[24:27], "little") + 1
            h = int.from_bytes(b[27:30], "little") + 1
            return w, h
        if kind == b"VP8 ":
            w, h = struct.unpack("<HH", b[26:30])
            return w & 0x3FFF, h & 0x3FFF
        if kind == b"VP8L":
            v = int.from_bytes(b[21:25], "little")
            return (v & 0x3FFF) + 1, ((v >> 14) & 0x3FFF) + 1
    return None


def read_glb(path: Path) -> tuple[dict, bytes]:
    data = path.read_bytes()
    magic, _version, _length = struct.unpack("<III", data[:12])
    if magic != 0x46546C67:
        raise ValueError("no es GLB")
    off = 12
    gltf: dict = {}
    binchunk = b""
    while off < len(data):
        clen, ctype = struct.unpack("<II", data[off : off + 8])
        chunk = data[off + 8 : off + 8 + clen]
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            binchunk = chunk
        off += 8 + clen
    return gltf, binchunk


def audit(path: Path) -> dict:
    g, binchunk = read_glb(path)
    acc = g.get("accessors", [])
    views = g.get("bufferViews", [])
    tris = verts = prims = 0
    for mesh in g.get("meshes", []):
        for p in mesh.get("primitives", []):
            prims += 1
            mode = p.get("mode", 4)
            pos = p.get("attributes", {}).get("POSITION")
            nv = acc[pos]["count"] if pos is not None else 0
            verts += nv
            n = acc[p["indices"]]["count"] if "indices" in p else nv
            tris += TRI.get(mode, lambda _n: 0)(n)
    # Una malla instanciada por varios nodos cuenta una vez: es el coste de memoria,
    # no el de dibujo. El de dibujo depende de cuántas veces la pinte el juego.
    textures = []
    for img in g.get("images", []):
        size = None
        if "bufferView" in img:
            v = views[img["bufferView"]]
            s = v.get("byteOffset", 0)
            b = binchunk[s : s + min(v["byteLength"], 4096)]
            size = png_size(b) or jpg_size(b) or webp_size(b)
        textures.append(
            {"name": img.get("name", ""), "mime": img.get("mimeType", ""), "px": list(size) if size else None}
        )
    skins = [len(s.get("joints", [])) for s in g.get("skins", [])]
    anims = [a.get("name", f"anim{i}") for i, a in enumerate(g.get("animations", []))]
    morphs = sum(len(p.get("targets", [])) for m in g.get("meshes", []) for p in m.get("primitives", []))
    return {
        "file": str(path.relative_to(ROOT)) if path.is_relative_to(ROOT) else str(path),
        "bytes": path.stat().st_size,
        "triangles": tris,
        "vertices": verts,
        "meshes": len(g.get("meshes", [])),
        "nodes": len(g.get("nodes", [])),
        "primitives": prims,
        "materials": len(g.get("materials", [])),
        "textures": textures,
        "texturePixels": sum(t["px"][0] * t["px"][1] for t in textures if t["px"]),
        "skins": skins,
        "bones": max(skins) if skins else 0,
        "animations": anims,
        "morphTargets": morphs,
        "generator": g.get("asset", {}).get("generator", ""),
    }


def catalog_usage() -> dict[str, list[str]]:
    """archivo → ids de data/assets.json que lo usan (plantillas y assets)."""
    try:
        d = json.loads((ROOT / "data/assets.json").read_text("utf-8"))
    except FileNotFoundError:
        return {}
    used: dict[str, list[str]] = {}
    for group in ("templates", "assets"):
        for key, entry in d.get(group, {}).items():
            if isinstance(entry, dict) and isinstance(entry.get("file"), str):
                used.setdefault(entry["file"], []).append(f"{group}.{key}")
    return used


def main(argv: list[str]) -> int:
    out_json = out_md = None
    targets: list[Path] = []
    it = iter(argv)
    for a in it:
        if a == "--json":
            out_json = Path(next(it))
        elif a == "--md":
            out_md = Path(next(it))
        else:
            targets.append(Path(a).resolve())
    if not targets:
        targets = [ROOT / "assets"]
    files: list[Path] = []
    for t in targets:
        files += sorted(t.rglob("*.glb")) if t.is_dir() else [t]
    used = catalog_usage()
    rows = []
    for f in files:
        try:
            r = audit(f)
        except Exception as e:  # un archivo roto no tumba la auditoría
            r = {"file": str(f), "error": str(e)}
        r["usedBy"] = used.get(r["file"], [])
        rows.append(r)
    if out_json:
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps(rows, ensure_ascii=False, indent=1), "utf-8")
    lines = [
        "| Archivo | Tri | Prim | Mat | Tex (px) | Huesos | Clips | MB | Usado por |",
        "|---|---:|---:|---:|---|---:|---:|---:|---|",
    ]
    for r in rows:
        if "error" in r:
            lines.append(f"| {r['file']} | ERROR: {r['error']} |||||||")
            continue
        tex = ", ".join(f"{t['px'][0]}²" if t["px"] and t["px"][0] == t["px"][1] else (f"{t['px'][0]}×{t['px'][1]}" if t["px"] else "?") for t in r["textures"]) or "—"
        lines.append(
            f"| {r['file']} | {r['triangles']:,} | {r['primitives']} | {r['materials']} | {tex} | {r['bones']} | {len(r['animations'])} | {r['bytes'] / 1e6:.2f} | {len(r['usedBy'])} |".replace(",", ".")
        )
    text = "\n".join(lines) + "\n"
    if out_md:
        out_md.parent.mkdir(parents=True, exist_ok=True)
        out_md.write_text(text, "utf-8")
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
