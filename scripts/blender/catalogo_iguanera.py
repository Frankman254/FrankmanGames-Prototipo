"""Agrega dos piezas rígidas de respaldo al catálogo, conservando sus nodos originales."""
import argparse
import json
import struct
from pathlib import Path


def load(path):
    data = path.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + size]), data[28 + size:]


def add_catalog_pieces(catalog, gear, output):
    d, db = load(catalog)
    s, sb = load(gear)
    if any(n.get('name') == 'obj_iguanera_head' for n in d['nodes']):
        raise ValueError('El catálogo ya contiene las piezas de Iguanera')
    base = len(db)
    offsets = {key: len(d.get(key, [])) for key in ('bufferViews', 'accessors', 'materials', 'images', 'textures', 'samplers')}
    for view in s['bufferViews']:
        view['byteOffset'] = base + view.get('byteOffset', 0)
    for accessor in s['accessors']:
        accessor['bufferView'] += offsets['bufferViews']
    for image in s['images']:
        image['bufferView'] += offsets['bufferViews']
    for texture in s['textures']:
        texture['source'] += offsets['images']
        texture['sampler'] += offsets['samplers']
    for material in s['materials']:
        for prop in ('baseColorTexture', 'metallicRoughnessTexture'):
            if prop in material.get('pbrMetallicRoughness', {}):
                material['pbrMetallicRoughness'][prop]['index'] += offsets['textures']
        for prop in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if prop in material:
                material[prop]['index'] += offsets['textures']
    for key in offsets:
        d.setdefault(key, []).extend(s.get(key, []))
    # The old wear anchors apply translation and scale. The child undoes the
    # Centinela rest-space anchor so the existing rigid attachment still fits.
    for part, at, scale in [('head', (0, 1.705, -.025), .6), ('back', (0, 1.4, -.15), .85)]:
        item = 'iguanera_' + part
        source = next(n for n in s['nodes'] if n['name'] == 'obj_' + item)
        mesh = s['meshes'][source['mesh']]
        for primitive in mesh['primitives']:
            primitive['attributes'] = {k: v + offsets['accessors'] for k, v in primitive['attributes'].items() if not k.startswith(('JOINTS_', 'WEIGHTS_'))}
            primitive['indices'] += offsets['accessors']
            primitive['material'] += offsets['materials']
        mesh_index = len(d['meshes'])
        d['meshes'].append(mesh)
        root = len(d['nodes'])
        d['nodes'].extend([
            {'name': 'obj_' + item, 'children': [root + 1], 'extras': {'itemId': item, 'slot': part}},
            {'name': 'respaldo_' + item, 'mesh': mesh_index, 'translation': [-x / scale for x in at], 'scale': [1 / scale] * 3},
        ])
        d['scenes'][d.get('scene', 0)]['nodes'].append(root)
    binary = db + sb
    d['buffers'][0]['byteLength'] = len(binary)
    raw = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
    raw += b' ' * (-len(raw) % 4)
    output.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(raw) + len(binary)) + struct.pack('<I4s', len(raw), b'JSON') + raw + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('catalog', type=Path)
    parser.add_argument('gear', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    add_catalog_pieces(args.catalog, args.gear, args.output)
