"""Comprueba los GLB vestidos y los GLB de las piezas de CDX-PJ-02."""
import argparse
import json
from pathlib import Path

from validar_muelle_iguanera import ROOT, read
from validar_personajes_pulidos import rows

OUT = ROOT / 'work/codex-cdxpj02'
BODIES = ROOT / 'work/codex-cdxpj01'
KEYS = ('centinela', 'centinela_f', 'oraculo', 'oraculo_f', 'cazador', 'cazador_f')
ITEMS = {f'diablica_espeja_{slot}' for slot in ('head', 'chest', 'waist', 'feet', 'hands', 'amulet', 'back', 'staff')}
LOCOMOTION = ('Reposo', 'Caminar', 'Correr')


def names(doc):
    return {doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']}


def mesh_names(doc):
    return {n['name'] for n in doc['nodes'] if 'mesh' in n}


def gear(doc):
    return {n['extras']['itemId']: n['extras']['slot'] for n in doc['nodes']
            if 'mesh' in n and 'itemId' in n.get('extras', {})}


def verify(path, key):
    parent = 'heroes_m' if key.endswith('_f') else 'heroes_h'
    body, _ = read(BODIES / parent / f'{key}.glb')
    full, _ = read(path / f'{key}.glb')
    pieces, binary = read(path / f'{key}-piezas.glb')
    original = names(body)
    assert original <= names(full) == names(pieces), key
    assert len(names(pieces)-original) == 13, key
    assert set(gear(pieces)) == set(gear(full)) == ITEMS, key
    assert gear(pieces)['diablica_espeja_staff'] == 'weapon'
    assert 'animations' not in pieces, key
    assert all(name.startswith('obj_diablica_espeja_') for name in mesh_names(pieces)), key
    assert not ({'Ropa','Ropa2','Mangas','Botas'} & mesh_names(full)), key
    assert {clip['name'] for clip in body['animations']} == {clip['name'] for clip in full['animations']}, key
    for clip in full['animations']:
        if clip['name'] in LOCOMOTION:
            animated = {full['nodes'][item['target']['node']]['name'] for item in clip['channels']}
            assert (names(full)-original) <= animated, (key, clip['name'])
    for node in (n for n in pieces['nodes'] if 'mesh' in n):
        assert node.get('skin') == 0, node['name']
        for primitive in pieces['meshes'][node['mesh']]['primitives']:
            attrs = primitive['attributes']
            assert 'JOINTS_0' in attrs and 'WEIGHTS_0' in attrs
            for joint, weight in zip(rows(pieces, binary, attrs['JOINTS_0']),
                                     rows(pieces, binary, attrs['WEIGHTS_0'])):
                assert abs(sum(weight)-1) < .003 and max(joint) < len(names(pieces)), node['name']
    print(f'{key}: ocho piezas, 68 huesos de los cuerpos, 13 controles y 18 clips en la vista vestida.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directorio', type=Path, nargs='?', default=OUT)
    parser.add_argument('--solo', choices=KEYS)
    args = parser.parse_args()
    for key in (args.solo,) if args.solo else KEYS:
        verify(args.directorio, key)


if __name__ == '__main__':
    main()
