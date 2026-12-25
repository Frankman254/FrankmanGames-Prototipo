"""Valida las criaturas rehechas por Codex (CDX-VIEJO-07…12). Uso: python3 scripts/blender/validar_criaturas_codex.py

Comprueba lo que el juego da por hecho: los clips que nombra `data/assets.json`, pesos normalizados,
menos de 10.000 triángulos, texturas de 1024 px como mucho y, en las mascotas, seis aspectos por malla.
"""
import json
import struct
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
PLANTILLAS = [
    'sato_cimarron', 'sato_aullador', 'sato_jefe', 'trampero', 'curandero', 'diablico_sucio', 'gallote_pelon',
    'gallote_rey', 'talingo', 'maton_tulivieja', 'sacristan', 'zorro_skins', 'lobo_skins', 'cripta_rata',
    'cripta_rata_cueva', 'cripta_rata_huaca', 'cripta_guardian', 'cripta_guardian_cueva', 'cripta_guardian_huaca',
    'cripta_bruto', 'cripta_bruto_cueva', 'cripta_bruto_huaca',
]


def leer(doc, raw, i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    letra, ancho, tope = {5121: ('B', 1, 255), 5123: ('H', 2, 65535), 5126: ('f', 4, 1)}[a['componentType']]
    n = {'VEC3': 3, 'VEC4': 4}[a['type']]
    ini = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    paso = v.get('byteStride') or ancho * n
    return [[x / tope for x in struct.unpack_from(f'<{n}{letra}', raw, ini + paso * k)] for k in range(a['count'])]


def lado(png):
    if png[:8] == b'\x89PNG\r\n\x1a\n':
        return max(struct.unpack_from('>II', png, 16))
    i = 2
    while i < len(png):
        marca, largo = png[i + 1], struct.unpack_from('>H', png, i + 2)[0]
        if 0xC0 <= marca <= 0xCF and marca not in (0xC4, 0xC8, 0xCC):
            return max(struct.unpack_from('>HH', png, i + 5))
        i += 2 + largo
    return 0


def validar(plantilla):
    datos = (RAIZ / plantilla['file']).read_bytes()
    largo = struct.unpack_from('<I', datos, 12)[0]
    doc = json.loads(datos[20:20 + largo])
    raw = datos[28 + largo:]
    fallos = []
    clips = {a['name'] for a in doc['animations']}
    faltan = set(plantilla['clips'].values()) - clips
    if faltan:
        fallos.append(f'faltan clips {sorted(faltan)}')
    prims = [p for m in doc['meshes'] for p in m['primitives']]
    tri = sum(doc['accessors'][p['indices']]['count'] // 3 for p in prims)
    if tri >= 10000:
        fallos.append(f'{tri} triángulos')
    for p in prims:
        if any(abs(sum(w) - 1) > 0.01 for w in leer(doc, raw, p['attributes']['WEIGHTS_0'])):
            fallos.append('pesos sin normalizar')
            break
    for im in doc.get('images', []):
        v = doc['bufferViews'][im['bufferView']]
        ini = v.get('byteOffset', 0)
        if lado(raw[ini:ini + v['byteLength']]) > 1024:
            fallos.append('textura mayor de 1024')
    if plantilla['file'].endswith('_skins.glb'):
        n = len(doc['extensions']['KHR_materials_variants']['variants'])
        if n != 6 or any(len(p['extensions']['KHR_materials_variants']['mappings']) != 6 for p in prims):
            fallos.append('se esperaban seis aspectos en cada malla')
    return tri, fallos


def main():
    plantillas = json.loads((RAIZ / 'data' / 'assets.json').read_text())['templates']
    mal = 0
    for nombre in PLANTILLAS:
        tri, fallos = validar(plantillas[nombre])
        mal += bool(fallos)
        print(f'{nombre}: {tri} triángulos', '; '.join(fallos) or 'bien')
    sys.exit(1 if mal else 0)


main()
