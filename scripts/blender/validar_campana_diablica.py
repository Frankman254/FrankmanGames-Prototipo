"""Controla el contrato de CDX-PJ-09 sin Blender."""
import argparse
from pathlib import Path

from validar_muelle_iguanera import ROOT, read
from validar_personajes_pulidos import rows
from validar_ajuste_diablica_espeja import KEYS

OUT=ROOT/'work/codex-cdxpj09'
SETS=ROOT/'assets/models/sets/diablica_espeja'
NODE='obj_diablica_espeja_waist'


def validate(source,target):
    old,a=read(source)
    new,b=read(target)
    assert len(a)==len(b)
    assert {k:v for k,v in old.items() if k!='accessors'}=={k:v for k,v in new.items() if k!='accessors'}
    names=[new['nodes'][i]['name'] for i in new['skins'][0]['joints']]
    node=next(n for n in old['nodes'] if n['name']==NODE)
    ranges=[]
    for part in old['meshes'][node['mesh']]['primitives']:
        attrs=part['attributes']
        for label in ('POSITION','NORMAL','JOINTS_0','WEIGHTS_0'):
            accessor=old['accessors'][attrs[label]]
            view=old['bufferViews'][accessor['bufferView']]
            begin=view.get('byteOffset',0)
            ranges.append((begin,begin+view['byteLength']))
        lo,hi=new['accessors'][attrs['POSITION']]['min'],new['accessors'][attrs['POSITION']]['max']
        ratio=(hi[0]-lo[0])/(hi[2]-lo[2])
        assert .98<ratio<1.02,(target,ratio)
        positions=rows(new,b,attrs['POSITION'])
        for p,joints,weights in zip(positions,rows(new,b,attrs['JOINTS_0']),rows(new,b,attrs['WEIGHTS_0'])):
            assert abs(sum(weights)-1)<.003
            used={names[i] for i,w in zip(joints,weights) if w>.0001}
            assert all(n=='hips' or n.startswith(('de_falda_','de_alza_')) for n in used)
            if p[1] < lo[1]+.075:
                assert all(n.startswith('de_falda_') for n in used)
    cursor=0
    for start,end in sorted(ranges):
        assert a[cursor:start]==b[cursor:start]
        cursor=end
    assert a[cursor:]==b[cursor:]
    print(target.name,'campana circular, pesos normalizados y otras piezas conservadas')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directorio',type=Path,nargs='?',default=OUT)
    args=parser.parse_args()
    for key in KEYS:
        validate(SETS/f'{key}.glb',args.directorio/f'{key}-piezas.glb')


if __name__=='__main__':
    main()
