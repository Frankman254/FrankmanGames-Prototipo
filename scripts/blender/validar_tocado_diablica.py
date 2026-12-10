"""Verifica que la entrega de CDX-PJ-04 sólo reemplace la malla del tocado."""
import argparse
from pathlib import Path

from validar_muelle_iguanera import ROOT, read
from validar_personajes_pulidos import rows
from validar_ajuste_diablica_espeja import ITEMS, KEYS, gear

OUT=ROOT/'work/codex-cdxpj04'
SETS=ROOT/'assets/models/sets/diablica_espeja'
HEAD='obj_diablica_espeja_head'
CORDS={f'de_cinta_tocado_{i}' for i in (1,2,3)}


def check(original_path, updated_path):
    old,original=read(original_path)
    new,updated=read(updated_path)
    assert updated[:len(original)] == original, updated_path
    mutable={'meshes','accessors','bufferViews','buffers'}
    assert {k:v for k,v in old.items() if k not in mutable} == {
        k:v for k,v in new.items() if k not in mutable}, updated_path
    assert set(gear(new))==ITEMS
    i=next(n['mesh'] for n in old['nodes'] if n['name']==HEAD)
    assert all(a==b for j,(a,b) in enumerate(zip(old['meshes'],new['meshes'])) if j!=i)
    assert old['accessors']==new['accessors'][:len(old['accessors'])]
    assert old['bufferViews']==new['bufferViews'][:len(old['bufferViews'])]
    names=[new['nodes'][n]['name'] for n in new['skins'][0]['joints']]
    used=set()
    triangles=0
    for p in new['meshes'][i]['primitives']:
        attrs=p['attributes']
        indices=list(rows(new,updated,p['indices']))
        triangles+=len(indices)//3
        assert max(v[0] for v in indices)<new['accessors'][attrs['POSITION']]['count']
        for joint, weight in zip(rows(new,updated,attrs['JOINTS_0']),rows(new,updated,attrs['WEIGHTS_0'])):
            assert abs(sum(weight)-1)<.003
            used.update(names[index] for index,w in zip(joint,weight) if w>.0001)
    assert used==CORDS|{'head'},used
    return triangles


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directorio',type=Path,nargs='?',default=OUT)
    args=parser.parse_args()
    for key in KEYS:
        triangles=check(SETS/f'{key}.glb',args.directorio/f'{key}-piezas.glb')
        print(f'{key}: {triangles} triángulos, cabeza y tres huesos de cinta. Las otras siete piezas coinciden byte a byte.')


if __name__=='__main__':
    main()
