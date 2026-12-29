"""Valida los vecinos de Villa Raspadura (CDX-PNJ-01). Uso: python3 scripts/blender/validar_vecinos.py

Cada uno debe conservar los huesos y los clips del cuerpo del que sale y no pasar de 18.000 triángulos.
"""
import json
import struct
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


def leer(ruta):
    datos = (RAIZ / ruta).read_bytes()
    return json.loads(datos[20:20 + struct.unpack_from('<I', datos, 12)[0]])


def huesos(doc):
    return {doc['nodes'][i]['name'] for s in doc['skins'] for i in s['joints']}


def main():
    datos = json.loads((RAIZ / 'data' / 'assets.json').read_text())
    entradas = {k: v for k, v in datos['assets'].items() if 'models/vecinos/' in str(v.get('file', ''))}
    mal = 0
    for nombre, e in entradas.items():
        doc, base = leer(e['file']), leer(datos['templates'][e['template']]['file'])
        tri = sum(doc['accessors'][p['indices']]['count'] // 3 for m in doc['meshes'] for p in m['primitives'])
        fallos = []
        if {a['name'] for a in doc['animations']} != {a['name'] for a in base['animations']}:
            fallos.append('clips distintos de los de su cuerpo')
        if not huesos(base) <= huesos(doc):
            fallos.append('faltan huesos')
        if tri > 18000:
            fallos.append('demasiados triángulos')
        mal += bool(fallos)
        print(f'{nombre}: {tri} triángulos', '; '.join(fallos) or 'bien')
    sys.exit(1 if mal or len(entradas) != 8 else 0)


main()
