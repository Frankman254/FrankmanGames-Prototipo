"""Comprueba el retarget, las proporciones y las superficies de CDX-PJ-10."""
import argparse
import math
from pathlib import Path

from validar_muelle_iguanera import ROOT, read
from validar_personajes_pulidos import rows

OUT=ROOT/'work/codex-cdxpj10'
ASSETS=ROOT/'assets/models'
HEROES=('centinela','oraculo','cazador')


def bones(doc,payload):
    skin=doc['skins'][0]
    return {doc['nodes'][i]['name']:m for i,m in zip(skin['joints'],rows(doc,payload,skin['inverseBindMatrices']))}


def cross(a,b):
    return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])


def dot(a,b):
    return sum(x*y for x,y in zip(a,b))


def center(m):
    a,b,c,t=m[:3],m[4:7],m[8:11],m[12:15]
    adj=(cross(b,c),cross(c,a),cross(a,b))
    determinant=dot(a,adj[0])
    return tuple(-dot(t,col)/determinant for col in adj)


def animated(doc,payload):
    data={}
    for clip in doc.get('animations',()):
        for ch in clip['channels']:
            s=clip['samplers'][ch['sampler']]
            target=ch['target']
            node=doc['nodes'][target['node']]['name']
            data[clip['name'],node,target['path']]=(list(rows(doc,payload,s['input'])),
                list(rows(doc,payload,s['output'])),s.get('interpolation','LINEAR'))
    return data


def parts(doc,n):
    node=next(node for node in doc['nodes'] if node['name']==n)
    return doc['meshes'][node['mesh']]['primitives']


def measure(doc,b):
    face=parts(doc,'Cara_0')[0]
    vertices=list(rows(doc,b,face['attributes']['POSITION']))
    used=[vertices[i] for i, in rows(doc,b,face['indices'])]
    top=max(v[1] for v in used)
    chin=min(v[1] for v in used if abs(v[0])<.068 and v[2]>.04)
    floor=min(v[1] for v in rows(doc,b,parts(doc,'Botas')[0]['attributes']['POSITION']))
    return (top-floor)/(top-chin)


def check(source,candidate,hero):
    old,a=read(source)
    new,b=read(candidate)
    assert old['skins']==new['skins']
    assert old['materials']==new['materials']
    assert old['meshes']==new['meshes']
    assert old['scenes']==new['scenes']
    nodes=old['nodes']
    descendants=[next(i for i,n in enumerate(nodes) if n['name']=='head')]
    for joint in descendants:
        descendants.extend(nodes[joint].get('children',()))
    permitted={nodes[i]['name'] for i in descendants}
    for u,v in zip(old['nodes'],new['nodes'],strict=True):
        if u['name'] not in permitted:
            assert u==v,(candidate,u['name'])
        else:
            assert {k:p for k,p in u.items() if k!='translation'}=={k:p for k,p in v.items() if k!='translation'}
    first,second=bones(old,a),bones(new,b)
    assert first.keys()==second.keys()
    for name,x in first.items():
        assert x[:12]==second[name][:12],name
        if name not in permitted:
            assert x==second[name],name
    neck=math.dist(center(second['head']),center(second['neck']))
    assert abs(neck-.060)<.0001,neck

    for label in (('Botas','Ropa2','Mangas') if hero else ('obj_diablica_espeja_waist','obj_diablica_espeja_staff')):
        for p in parts(old,label):
            for idx in p['attributes'].values():
                assert list(rows(old,a,idx))==list(rows(new,b,idx)),label
    if hero:
        clips_a,clips_b=animated(old,a),animated(new,b)
        assert clips_a.keys()==clips_b.keys()
        for ident,(times,values,interpolation) in clips_a.items():
            new_times,new_values,new_interpolation=clips_b[ident]
            assert times==new_times and interpolation==new_interpolation
            if ident[2]!='translation' or ident[1] not in permitted:
                assert values==new_values,ident
            else:
                shift=tuple(q-p for p,q in zip(values[0],new_values[0]))
                for l0,l1 in zip(values,new_values,strict=True):
                    assert math.dist(tuple(q-p for p,q in zip(l0,l1)),shift)<.00001,ident
        assert 6.5 <= measure(new,b) <= 7.0,measure(new,b)
        print(candidate.name,round(neck*1000,1),'mm de cuello,',round(measure(new,b),2),'cabezas, 18 clips')
    return second


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destino',nargs='?',type=Path,default=OUT)
    opts=parser.parse_args()
    for key in HEROES:
        name=f'{key}.glb'
        base=check(ASSETS/'heroes_h'/name,opts.destino/'heroes_h'/name,True)
        gear=check(ASSETS/'sets/diablica_espeja'/name,opts.destino/'diablica_espeja'/name,False)
        for bone in ('head','neck','chest'):
            assert math.dist(center(base[bone]),center(gear[bone]))<.0001,bone
        print(name,'cabeza, cuello y pecho alineados con el set')


if __name__=='__main__':
    main()
