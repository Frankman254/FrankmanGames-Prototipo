"""Valida los cuerpos de CDX-PJ-01 contra los GLB vigentes y sus anclas."""
import argparse
import math
import struct
from pathlib import Path

from validar_muelle_iguanera import ROOT, mesh_bounds, read, require

MODELS=ROOT/'assets/models'
OUT=ROOT/'work/codex-cdxpj01'
FILES=('heroes_h/centinela','heroes_m/centinela_f','heroes_h/oraculo',
       'heroes_m/oraculo_f','heroes_h/cazador','heroes_m/cazador_f','personaje')
WIDTH={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
FORMAT={5121:'B',5123:'H',5125:'I',5126:'f'}
COLORS=('COLOR_0','COLOR_1','COLOR_2','COLOR_3','COLOR_4','COLOR_5','COLOR_6')


def rows(doc, body, index):
    accessor=doc['accessors'][index]
    view=doc['bufferViews'][accessor['bufferView']]
    fmt='<'+FORMAT[accessor['componentType']]*WIDTH[accessor['type']]
    offset=view.get('byteOffset',0)+accessor.get('byteOffset',0)
    length=struct.calcsize(fmt)*accessor['count']
    require(offset+length<=len(body),'accesor fuera del GLB')
    return struct.iter_unpack(fmt,body[offset:offset+length])


def primitives(doc,key):
    node=next(n for n in doc['nodes'] if n['name']==key)
    return doc['meshes'][node['mesh']]['primitives']


def verify(key, directory):
    old,a=read(MODELS/f'{key}.glb')
    new,b=read(directory/f'{key}.glb')
    require(new['nodes']==old['nodes'],key+': nombres, jerarquía o transformaciones distintos')
    require(old['skins']==new['skins'],key+': cambió el esqueleto')
    require(old['animations']==new['animations'],key+': cambió la lista o las curvas de los clips')
    require(old['scenes']==new['scenes'],key+': cambió el origen de la escena')
    preserved={skin['inverseBindMatrices'] for skin in old['skins']}
    preserved.update(sampler[field] for clip in old['animations']
                     for sampler in clip['samplers'] for field in ('input','output'))
    for index in preserved:
        require(old['accessors'][index]==new['accessors'][index],key+': cambió un acceso del rig')
        accessor=old['accessors'][index]
        v=old['bufferViews'][accessor['bufferView']]
        start=v.get('byteOffset',0)
        require(new['bufferViews'][accessor['bufferView']]==v and
                a[start:start+v['byteLength']]==b[start:start+v['byteLength']],
                key+': cambió un fotograma o una matriz inversa')
    triangles=0
    joint_count=len(new['skins'][0]['joints'])
    for node in (n for n in new['nodes'] if 'mesh' in n):
        name=node['name']
        parts=new['meshes'][node['mesh']]['primitives']
        for primitive in parts:
            attributes=primitive['attributes']
            positions=list(rows(new,b,attributes['POSITION']))
            normals=list(rows(new,b,attributes['NORMAL']))
            require(len(positions)==len(normals),name+': normales incompletas')
            require(all(math.isfinite(x) for row in positions for x in row),name+': vértice inválido')
            require(all(.96<sum(x*x for x in vec)<1.04 for vec in normals),name+': normal inválida')
            indices=[i[0] for i in rows(new,b,primitive['indices'])]
            require(len(indices)%3==0 and max(indices)<len(positions),name+': índices que no cuadran')
            triangles+=len(indices)//3
            for joints,weights in zip(rows(new,b,attributes['JOINTS_0']),rows(new,b,attributes['WEIGHTS_0'])):
                require(all(0<=w<=1.0001 for w in weights) and abs(sum(weights)-1)<.003,
                        name+': pesos sin normalizar')
                require(max(joints)<joint_count,name+': peso hacia un hueso inexistente')
        if name in ('Ojos', 'Cara_0'):
            original=primitives(old,name)[0]['attributes']
            face=parts[0]['attributes']
            for attr in ('TEXCOORD_0',*COLORS):
                if attr in original:
                    require(original[attr]==face[attr] and list(rows(old,a,original[attr]))==list(rows(new,b,face[attr])),
                            name+': cambió una máscara de apariencia')
    require(triangles <= (24000 if key=='personaje' else 30000),key+': presupuesto de triángulos')
    if key!='personaje':
        require(len(primitives(new,'Cara_0'))==2,key+': falta la continuidad de piel del cuello')
        require(len(primitives(new,'Mangas'))==2,key+': deben conservarse tela y manos')
        hair=next(n for n in new['nodes'] if n['name']=='Pelo_short')
        earlier=next(n for n in old['nodes'] if n['name']=='Pelo_short')
        if key.endswith('_f'):
            require(mesh_bounds(old,earlier)[0][1]-mesh_bounds(new,hair)[0][1]>.074,
                    key+': el peinado de salida debe llegar más abajo del cuello')
    print(f'{key}: {joint_count} huesos, {len(new["animations"])} clips idénticos y {triangles} triángulos.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('directorio',nargs='?',type=Path,default=OUT)
    directory=p.parse_args().directorio
    for key in FILES:
        verify(key,directory)


if __name__=='__main__':
    main()
