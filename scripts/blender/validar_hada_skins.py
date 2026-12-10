"""Comprueba que los GLB de vela y semilla admiten tinte y conservan el contrato del hada."""
import argparse
from pathlib import Path

from validar_hada_guia import BODY, CORE, validate
from validar_muelle_iguanera import ROOT, read, require

OUT = ROOT / 'work/codex-cdxhada02'


def validate_tint(path):
    doc, _ = read(path)
    nodes = {node['name']: node for node in doc['nodes']}
    materials = doc['materials']
    core, = doc['meshes'][nodes[CORE]['mesh']]['primitives']
    light = materials[core['material']]
    require(light['emissiveFactor'] == [1,1,1], 'el núcleo de la skin debe ser blanco neutro')
    shell = doc['meshes'][nodes[BODY]['mesh']]['primitives']
    require(len(shell) > 1, 'el cuerpo debe conservar el acabado de sus superficies')
    for part in shell:
        require(part['material'] != core['material'], 'el cuerpo y el núcleo comparten material')
        require('COLOR_0' not in part['attributes'], 'el cuerpo lleva un tinte horneado')
        mat = materials[part['material']]
        require(not any(mat.get('emissiveFactor', [])), 'emisión aplicada al cuerpo')
        pbr = mat.get('pbrMetallicRoughness', {})
        require('baseColorTexture' not in pbr, 'el cuerpo lleva imagen de color')
        rgb = pbr.get('baseColorFactor',[1,1,1])[:3]
        require(min(rgb) >= .25 and max(rgb)-min(rgb) <= .045, 'base de color insuficiente para teñir')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directorio', nargs='?', type=Path, default=OUT)
    args = parser.parse_args()
    for key in ('vela','semilla'):
        path = args.directorio / f'hada_{key}.glb'
        print(path.name)
        validate(path)
        validate_tint(path)
        print('Cuerpo neutro teñible y núcleo blanco con material independiente.')


if __name__ == '__main__':
    main()
