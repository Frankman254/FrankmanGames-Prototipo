"""Comprueba la anatomía femenina común y el rig original de cada clase."""
from pathlib import Path
import json
import struct

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / 'assets/models'
ATTRIBUTES = ('POSITION', 'JOINTS_0', 'WEIGHTS_0')


def read_glb(path):
    blob = path.read_bytes()
    magic, version, length = struct.unpack_from('<4sII', blob)
    assert (magic, version, length) == (b'glTF', 2, len(blob)), path
    size, kind = struct.unpack_from('<I4s', blob, 12)
    assert kind == b'JSON', path
    return json.loads(blob[20:20 + size]), blob[28 + size:]


def accessor_bytes(doc, binary, index):
    accessor = doc['accessors'][index]
    view = doc['bufferViews'][accessor['bufferView']]
    assert not view.get('byteStride') and not accessor.get('sparse'), index
    components = {'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[accessor['type']]
    bytes_per_component = {5121: 1, 5123: 2, 5126: 4}[accessor['componentType']]
    size = accessor['count'] * components * bytes_per_component
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return binary[start:start + size]


def body(doc, binary):
    node = next(node for node in doc['nodes'] if node['name'] == 'Cuerpo')
    primitives = doc['meshes'][node['mesh']]['primitives']
    assert len(primitives) == 1
    attributes = primitives[0]['attributes']
    assert doc['accessors'][attributes['POSITION']]['count'] == 5356
    return tuple(accessor_bytes(doc, binary, attributes[name]) for name in ATTRIBUTES)


def main():
    reference = None
    for name in ('cazador_f', 'centinela_f', 'oraculo_f'):
        doc, binary = read_glb(MODELS / 'heroes_vroid' / f'{name}.glb')
        original, original_binary = read_glb(MODELS / 'heroes_m' / f'{name}.glb')
        skin = doc['skins'][0]
        assert len(skin['joints']) == 68 and len(doc['animations']) == 18, name
        assert doc['skins'] == original['skins'] and doc['animations'] == original['animations'], name
        assert all(doc['nodes'][i] == original['nodes'][i] for i in skin['joints']), name
        assert binary[:len(original_binary)] == original_binary, name
        current = body(doc, binary)
        if reference is None:
            reference = current
        assert current == reference, f'Anatomía o pesos diferentes en {name}'
        print(f'{name}: 5.356 vértices y pesos idénticos; rig y 18 animaciones originales')


if __name__ == '__main__':
    main()
