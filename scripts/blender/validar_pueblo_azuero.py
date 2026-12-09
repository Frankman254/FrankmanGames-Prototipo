"""Comprueba huellas, nodos y clips de los edificios nuevos contra los originales."""
import json
import math
import struct
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxviejo01'
MODELS=('casa','casa_dorada','iglesia','pozo','trapiche','farola',
        'estandarte','estandarte_castillo','castillo')
LOD={'casa','casa_dorada','farola','estandarte','estandarte_castillo'}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def glb(path):
    blob=path.read_bytes()
    magic, version, length, size, kind=struct.unpack_from('<4sIII4s',blob)
    require((magic,version,length,kind)==(b'glTF',2,len(blob),b'JSON'),'cabecera GLB')
    offset=20+size+8
    count,tag=struct.unpack_from('<I4s',blob,offset-8)
    require(tag==b'BIN\0' and offset+count==length,'sección binaria')
    doc=json.loads(blob[20:offset-8])
    return doc,memoryview(blob)[offset:]


def tracks(doc):
    result={}
    for anim in doc['animations']:
        channels={}
        for channel in anim['channels']:
            target=channel['target']
            key=(doc['nodes'][target['node']]['name'],target['path'])
            timing=doc['accessors'][anim['samplers'][channel['sampler']]['input']]
            channels[key]=timing['max'][0]-timing['min'][0]
        result[anim['name']]=channels
    return result


def geometry(doc, binary):
    triangles=0
    for mesh in doc['meshes']:
        for geom in mesh['primitives']:
            require(geom.get('mode',4)==4,'modo de geometría')
            attrs=geom['attributes']
            position,normal,color=(doc['accessors'][attrs[key]] for key in ('POSITION','NORMAL','COLOR_0'))
            require(position['count']==normal['count']==color['count']>2,'atributos con tamaños distintos')
            require(all(math.isfinite(x) for x in position['max']+position['min']),'posiciones no finitas')
            ix=doc['accessors'][geom['indices']]
            view=doc['bufferViews'][ix['bufferView']]
            first=view.get('byteOffset',0)+ix.get('byteOffset',0)
            fmt={5123:'H',5125:'I'}[ix['componentType']]
            size=struct.calcsize('<'+fmt)
            last=first+ix['count']*size
            require(last<=len(binary) and last<=view.get('byteOffset',0)+view['byteLength'],'índices fuera del búfer')
            require(ix['count']%3==0 and max(x[0] for x in struct.iter_unpack('<'+fmt,binary[first:last]))
                    <position['count'],'índices fuera de la malla')
            triangles+=ix['count']//3
    return triangles


def bounds(doc):
    root=doc['nodes'][doc['scenes'][doc.get('scene',0)]['nodes'][0]]
    acc=[doc['accessors'][prim['attributes']['POSITION']] for prim in doc['meshes'][root['mesh']]['primitives']]
    lo=[min(item['min'][i] for item in acc) for i in range(3)]
    hi=[max(item['max'][i] for item in acc) for i in range(3)]
    return lo,hi


def verify(candidate, old):
    doc,binary=glb(candidate)
    old_nodes={n['name']:n for n in old['nodes']}
    nodes={n['name']:n for n in doc['nodes']}
    require(set(nodes)==set(old_nodes) and len(nodes)==len(doc['nodes']),'nombres de nodos incompatibles')
    for name,node in nodes.items():
        original=old_nodes[name]
        require([doc['nodes'][j]['name'] for j in node.get('children',[])]==
                [old['nodes'][j]['name'] for j in original.get('children',[])],
                f'{name}: jerarquía distinta')
        for key,default in (('translation',(0,0,0)),('scale',(1,1,1)),('rotation',(0,0,0,1))):
            new,prev=node.get(key,default),original.get(key,default)
            require(all(abs(x-y)<.002 for x,y in zip(new,prev)),f'{name}: {key} distinta')
    current=tracks(doc)
    baseline=tracks(old)
    require(current.keys()==baseline.keys(),'nombres de animación distintos')
    for name,channels in current.items():
        expected=baseline[name]
        require(channels.keys()==expected.keys(),f'{name}: destinos de animación distintos')
        require(all(abs(t-expected[c])<.004 for c,t in channels.items()),f'{name}: duración distinta')
    old_lo,old_hi=bounds(old)
    lo,hi=bounds(doc)
    for i,threshold in enumerate((.33,.41,.36)):
        require(abs(lo[i]-old_lo[i])<threshold and abs(hi[i]-old_hi[i])<threshold,
                f'huella o altura fuera del margen en eje {i}')
    require(not doc.get('skins') and len(doc['materials'])<=2,'materiales o rig fuera de alcance')
    count=geometry(doc,binary)
    require(0<count<=5000,'límite de 5000 triángulos')
    return count


def main():
    for key in MODELS:
        old,_=glb(ROOT/'assets/models'/f'{key}.glb')
        try:
            count=verify(OUT/key/f'{key}.glb',old)
            suffix=''
            if key in LOD:
                low=verify(OUT/key/f'{key}-lod.glb',old)
                require(low<count*.63,'LOD con ahorro insuficiente')
                suffix=f' → {low} en LOD'
        except (ValueError,KeyError) as error:
            raise ValueError(f'{key}: {error}') from error
        print(f'{key}: {count} triángulos{suffix}')
    print('9 edificios y piezas, 14 GLB, escalas y animaciones comprobadas.')


if __name__=='__main__':
    main()
