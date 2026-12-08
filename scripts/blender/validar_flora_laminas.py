"""Valida el catálogo de plantas de las láminas sin abrir Blender."""

import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'assets/models/flora_laminas.glb'
NAMES = {'campanilla_playa', 'caracucha', 'lantana', 'dormidera', 'boton_oro', 'paja_colorada'}

payload = SOURCE.read_bytes()
magic, version, length, header, _ = struct.unpack_from('<5I', payload)
assert (magic, version, length) == (0x46546C67, 2, len(payload))
model = json.loads(payload[20:20 + header])
ambient = json.loads((ROOT / 'data/ambient.json').read_text())
assert {n['name'] for n in model['nodes']} == NAMES | {'briznas_sabana'}
assert len(model['materials']) == 1

for node in model['nodes']:
    name = node['name']
    assert not {'scale', 'rotation', 'translation', 'matrix'}.intersection(node)
    primitive, = model['meshes'][node['mesh']]['primitives']
    a = model['accessors']
    attrs = primitive['attributes']
    assert a[attrs['COLOR_0']]['count'] == a[attrs['POSITION']]['count']
    assert 0 < a[primitive['indices']]['count'] <= 4500
    lo, hi = a[attrs['POSITION']]['min'], a[attrs['POSITION']]['max']
    assert abs(lo[1]) < .015
    if name == 'briznas_sabana':
        assert 21 <= a[primitive['indices']]['count'] // 3 <= 40
        assert .25 < hi[1] < .60
        continue
    piece = ambient['pieces'][name]
    assert piece['model'] == 'flora_laminas' and not piece['solid']
    for axis, dim in enumerate(('w', 'h', 'd')):
        assert abs(hi[axis] - lo[axis] - piece[dim]) < .012
    assert any(name in layer['pieces'] for layer in ambient['layers'])
print(f'{SOURCE.name}: {len(NAMES)} piezas con color, medidas y dispersión correctas')
