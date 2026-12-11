"""Comprueba que el redondeo sólo toca las superficies previstas."""
import argparse
from pathlib import Path

from validar_muelle_iguanera import ROOT, read


def surfaces(doc, names):
    return [geometry for node in doc['nodes'] if node['name'] in names
            for geometry in doc['meshes'][node['mesh']]['primitives']]


def validate(source, candidate, names):
    old,a=read(source)
    new,b=read(candidate)
    assert len(a)==len(b)
    changed_accessors={part['attributes'][k] for part in surfaces(old,names) for k in ('POSITION','NORMAL')}
    changed_positions={part['attributes']['POSITION'] for part in surfaces(old,names)}
    assert changed_positions
    assert {k:v for k,v in old.items() if k!='accessors'}=={k:v for k,v in new.items() if k!='accessors'}
    ranges=[]
    for i,(previous,current) in enumerate(zip(old['accessors'],new['accessors'])):
        if i in changed_positions:
            unchanged=lambda item:{k:v for k,v in item.items() if k not in ('min','max')}
            assert unchanged(previous)==unchanged(current)
            assert current['max'][2]<previous['max'][2]
        else:
            assert current==previous
        if i in changed_accessors:
            view=old['bufferViews'][previous['bufferView']]
            start=view.get('byteOffset',0)
            ranges.append((start,start+view['byteLength']))
    end=0
    for start,next_end in sorted(ranges):
        assert a[end:start]==b[end:start]
        end=next_end
    assert a[end:]==b[end:]
    print(candidate.name, candidate.parent.name, 'superficies ajustadas y rig intacto')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directorio',type=Path,nargs='?',default=ROOT/'work/codex-cdxpj01-redondeo')
    output=parser.parse_args().directorio
    sources=(('heroes_m','heroes_m',('Ropa',)),
             ('sets/diablica_espeja','diablica_espeja',('obj_diablica_espeja_chest',
              'obj_diablica_espeja_chest__costuras','obj_diablica_espeja_amulet')))
    for key in ('centinela_f','oraculo_f','cazador_f'):
        for source,dest,names in sources:
            validate(ROOT/'assets/models'/source/f'{key}.glb',output/dest/f'{key}.glb',names)


if __name__=='__main__':
    main()
