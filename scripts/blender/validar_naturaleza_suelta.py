"""Comprueba contratos de montaje, topología y datos GLB de Naturaleza suelta."""

import math
import struct

from validar_muelle_iguanera import ROOT, mesh_bounds, read, require
from validar_objetos_azuero import TRANSFORM, accessor_bytes

OUT = ROOT / 'work/codex-cdxviejo05'
MODELS = ROOT / 'assets/models'
DETAILS = {
    'natural_guijarro_anguloso', 'natural_guijarros_racimo',
    'natural_grieta_tierra', 'natural_grieta_roca',
}


def verify(name, expected, baseline=None, max_total=30000):
    doc, blob = read(OUT / f'{name}.glb')
    nodes = {node['name']: node for node in doc['nodes']}
    require(set(nodes) == expected and len(nodes) == len(doc['nodes']), f'{name}: conjunto de nodos')
    require(not any(doc.get(key) for key in ('images','animations','skins','extensionsRequired')),
            f'{name}: el catálogo requiere datos que el cargador ignora')
    counts = {}
    for key, node in nodes.items():
        require(not (node.keys() & TRANSFORM), f'{key}: transformación en exportación')
        low, high = mesh_bounds(doc, node)
        require(all(b > a for a,b in zip(low,high)), f'{key}: geometría plana')
        if baseline:
            old_low, old_high = baseline[key]
            require(all(abs(a-b) < .002 for a,b in zip(low+high,old_low+old_high)),
                    f'{key}: dimensiones u origen distintos del catálogo vigente')
        primitive, = doc['meshes'][node['mesh']]['primitives']
        attrs = primitive['attributes']
        require(primitive.get('mode',4) == 4, f'{key}: primitiva sin triángulos')
        position_values = accessor_bytes(doc,blob,attrs['POSITION'])
        normal_values = accessor_bytes(doc,blob,attrs['NORMAL'])
        vtx = doc['accessors'][attrs['POSITION']]['count']
        require(len(position_values) == len(normal_values) == vtx*12, f'{key}: atributos incompletos')
        require(all(math.isfinite(x) for (x,) in struct.iter_unpack('<f', position_values)),
                f'{key}: posición inválida')
        require(all(.94 < x*x+y*y+z*z < 1.06 for x,y,z in struct.iter_unpack('<fff',normal_values)),
                f'{key}: normal inválida')
        colors = accessor_bytes(doc,blob,attrs['COLOR_0'])
        color_access = doc['accessors'][attrs['COLOR_0']]
        require(color_access['count']==vtx and len(set(colors))>6, f'{key}: paleta ausente')
        index_access = doc['accessors'][primitive['indices']]
        index_format = {5123:'<H',5125:'<I'}[index_access['componentType']]
        indices = [i for (i,) in struct.iter_unpack(index_format,accessor_bytes(doc,blob,primitive['indices']))]
        require(max(indices) < vtx and len(indices)%3 == 0, f'{key}: rangos de índice inválidos')
        require(all(len(set(indices[i:i+3]))==3 for i in range(0,len(indices),3)),
                f'{key}: triángulo con índices repetidos')
        if 'grieta' in key:
            require('TEXCOORD_0' in attrs and low[1]<0<high[1],
                    f'{key}: la fractura debe tener UV y atravesar la superficie')
        counts[key] = len(indices)//3
    require(sum(counts.values()) <= max_total, f'{name}: supera {max_total} triángulos')
    print(f'{name}: {len(nodes)} nodos, {sum(counts.values())} triángulos',flush=True)
    return counts


def main():
    original, _ = read(MODELS / 'naturaleza_modular.glb')
    baseline = {node['name']: mesh_bounds(original,node) for node in original['nodes']}
    high = verify('naturaleza_modular',set(baseline),baseline)
    lod = verify('naturaleza_modular-lod',set(baseline),baseline,max_total=6000)
    verify('detalle_geologico',DETAILS,max_total=1400)
    for name in sorted(baseline):
        require(lod[name] < high[name]*.62, f'{name}: reducción insuficiente')
        print(f'  {name}: {high[name]} → {lod[name]}')


if __name__ == '__main__':
    main()
