"""Valida los diez kits de mazmorra por tema (CDX-MAZ-01…10). Uso: python3 scripts/blender/validar_mazmorras_tema.py

Comprueba lo que el juego da por hecho al montarlos (`src/render/dungeonKit.ts`): las 19 piezas, el color
por vértice, medidas de baldosa y muro, los 4,5 m de paso del marco y la claridad del suelo.
"""
import json
import struct
import sys
from pathlib import Path

MODELOS = Path(__file__).resolve().parents[2] / 'assets' / 'models'
TEMAS = ['losa', 'osario', 'casona', 'bodega', 'bosque', 'mina', 'tunel', 'pantano', 'huaca', 'lava']
FIJAS = ['suelo_a', 'suelo_b', 'suelo_c', 'muro_a', 'muro_b', 'muro_c', 'esquina_ext', 'esquina_int',
         'remate', 'marco_puerta', 'bajada', 'subida', 'luz']
TIPOS = {5121: ('B', 1, 255), 5123: ('H', 2, 65535), 5126: ('f', 4, 1)}
CAMPOS = {'VEC3': 3, 'VEC4': 4}


def leer(doc, raw, i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    letra, ancho, tope = TIPOS[a['componentType']]
    n = CAMPOS[a['type']]
    ini = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    paso = v.get('byteStride', ancho * n)
    return [[x / tope for x in struct.unpack_from(f'<{n}{letra}', raw, ini + paso * k)] for k in range(a['count'])]


def cerca(a, b, tol=0.003):
    return abs(a - b) <= tol


def validar(tema):
    datos = (MODELOS / f'mazmorra_{tema}.glb').read_bytes()
    largo = struct.unpack_from('<I', datos, 12)[0]
    doc = json.loads(datos[20:20 + largo])
    raw = datos[28 + largo:]
    fallos = []
    nodos = {n['name']: n for n in doc['nodes']}
    faltan = [p for p in FIJAS if f'dz_{tema}_{p}' not in nodos]
    if faltan:
        return [f'faltan piezas: {faltan}']
    if sum('_prop_' in n for n in nodos) != 6:
        fallos.append('se esperaban seis adornos')
    if doc.get('animations'):
        fallos.append('son piezas fijas: sobran animaciones')
    claridad = []
    for nombre, nodo in nodos.items():
        if {'translation', 'rotation', 'scale', 'matrix'} & nodo.keys():
            fallos.append(f'{nombre}: transformación sin aplicar')
        prims = doc['meshes'][nodo['mesh']]['primitives']
        if len(prims) != 1 or not {'POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'} <= prims[0]['attributes'].keys():
            fallos.append(f'{nombre}: falta color, normal o UV')
            continue
        at = prims[0]['attributes']
        pos = leer(doc, raw, at['POSITION'])
        ejes = [(min(p[i] for p in pos), max(p[i] for p in pos)) for i in range(3)]
        if '_suelo_' in nombre:
            if not all(cerca(ejes[i][0], -0.75) and cerca(ejes[i][1], 0.75) for i in (0, 2)):
                fallos.append(f'{nombre}: la baldosa no mide 1,5 m')
            normales, color = leer(doc, raw, at['NORMAL']), leer(doc, raw, at['COLOR_0'])
            arriba = [c for c, n, p in zip(color, normales, pos) if n[1] >= 0.7 and p[1] >= -0.02]
            claridad.append(sum(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] for c in arriba) / len(arriba))
        elif '_muro_' in nombre and not (cerca(ejes[1][1], 3.2) and cerca(ejes[2][1] - ejes[2][0], 1.5)):
            fallos.append(f'{nombre}: el muro no mide 1,5 × 3,2 m')
        elif nombre.endswith('marco_puerta') and not cerca(2 * min(abs(p[0]) for p in pos if p[1] < 1.5), 4.5):
            fallos.append(f'{nombre}: el paso no mide 4,5 m')
    media = sum(claridad) / len(claridad)
    nota = '' if media >= 0.39 else '  (oscuro: el juego lo aclara hasta 0,39 al leerlo)'
    print(f'{tema}: {len(nodos)} piezas, claridad del suelo {media:.2f}{nota}')
    return fallos


if __name__ == '__main__':
    malos = {t: f for t in TEMAS if (f := validar(t))}
    for t, f in malos.items():
        print(f'FALLO {t}:', *f, sep='\n  ')
    sys.exit(1 if malos else 0)
