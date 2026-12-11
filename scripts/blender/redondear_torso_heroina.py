"""Suaviza la proyección frontal de las heroínas y de la blusa de la Diablica Espeja.

Blender -b --factory-startup --python scripts/blender/redondear_torso_heroina.py
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from personajes_pulidos import ROOT, access, bone_rest, editable, glb, normal_field
from validar_muelle_iguanera import read

OUT = ROOT / 'work/codex-cdxpj01-redondeo'
HEROINES = ('centinela_f', 'oraculo_f', 'cazador_f')
HEROINES_DIR = ROOT / 'assets/models/heroes_m'
GARMENTS_DIR = ROOT / 'assets/models/sets/diablica_espeja'
BASE_PARTS = ('Ropa',)
SUIT_PARTS = ('obj_diablica_espeja_chest', 'obj_diablica_espeja_chest__costuras',
              'obj_diablica_espeja_amulet')


def round_torso(points, center):
    """Compress the peak more than its edges to keep a fuller, continuous profile."""
    x,y,z=points.T
    vertical=np.maximum(0., 1-((y-center)/.155)**2)**2
    lateral=np.maximum(0., 1-(x/.204)**2)**2
    excess=np.maximum(0.,z-.053)
    soften=1-np.exp(-(excess/.086)**2)
    result=points.copy()
    result[:,2]=z-.041*vertical*lateral*soften
    return result


def update(source, target, parts):
    document,original=read(source)
    data=bytearray(original)
    _,centers=bone_rest(document,original)
    center=centers['upperArmL'][1]-.108
    metrics={}
    for name in parts:
        node=next(n for n in document['nodes'] if n['name']==name)
        old_peak=-np.inf
        new_peak=-np.inf
        for primitive in document['meshes'][node['mesh']]['primitives']:
            attrs=primitive['attributes']
            index=attrs['POSITION']
            pos=access(document,original,index).astype('f8')
            norm=access(document,original,attrs['NORMAL']).astype('f8')
            rounded=round_torso(pos,center)
            access(document,data,index)[:]=rounded
            access(document,data,attrs['NORMAL'])[:]=normal_field(
                lambda p,_: round_torso(p,center),pos,norm,name)
            bounds=document['accessors'][index]
            bounds['min']=rounded.min(axis=0).astype('f4').tolist()
            bounds['max']=rounded.max(axis=0).astype('f4').tolist()
            old_peak=max(old_peak,float(np.max(pos[:,2])))
            new_peak=max(new_peak,float(np.max(rounded[:,2])))
        metrics[name]={'fondo_delantero_antes_mm':round(old_peak*1000,2),
                       'fondo_delantero_despues_mm':round(new_peak*1000,2)}
    glb(target,document,data)
    return metrics


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',type=Path,default=OUT)
    parser.add_argument('--sin-editables',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    reports={}
    for key in HEROINES:
        reports[key]={}
        for folder,sources,parts in (
            ('heroes_m',HEROINES_DIR,BASE_PARTS),
            ('diablica_espeja',GARMENTS_DIR,SUIT_PARTS),
            ('vestidos',ROOT/'work/codex-cdxpj04/vestidos',SUIT_PARTS),
        ):
            if folder=='vestidos' and not (sources/f'{key}.glb').is_file():
                continue
            target=args.destino/folder/f'{key}.glb'
            target.parent.mkdir(parents=True,exist_ok=True)
            reports[key][folder]=update(sources/f'{key}.glb',target,parts)
            if not args.sin_editables:
                editable(target)
    (args.destino/'medidas.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    main()
