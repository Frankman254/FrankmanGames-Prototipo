"""Verifica las dimensiones, el contrato del catálogo y el balanceo de la lancha."""
import json
import math
import struct
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxviejo02'
CATALOGS={'lancha':5000,'escenografia_regional':14000}


def require(condition,message):
    if not condition:
        raise ValueError(message)


def read(path):
    data=path.read_bytes()
    magic,version,length,size,tag=struct.unpack_from('<4sIII4s',data)
    require((magic,version,length,tag)==(b'glTF',2,len(data),b'JSON'),'cabecera GLB')
    offset=20+size+8
    amount,tag=struct.unpack_from('<I4s',data,offset-8)
    require(tag==b'BIN\0' and offset+amount==length,'sección binaria')
    return json.loads(data[20:offset-8]),memoryview(data)[offset:]


def mesh_bounds(doc,node):
    parts=doc['meshes'][node['mesh']]['primitives']
    access=[doc['accessors'][p['attributes']['POSITION']] for p in parts]
    return ([min(a['min'][i] for a in access) for i in range(3)],
            [max(a['max'][i] for a in access) for i in range(3)])


def tracks(doc):
    data={}
    for clip in doc.get('animations',[]):
        for channel in clip['channels']:
            target=channel['target']
            sampler=clip['samplers'][channel['sampler']]
            timing=doc['accessors'][sampler['input']]
            data[(clip['name'],doc['nodes'][target['node']]['name'],target['path'])]=(
                timing['min'][0],timing['max'][0],timing['count'])
    return data


def verify(delivery,origin,budget):
    doc,buffer=read(delivery)
    baseline,_=read(origin)
    old={node['name']:node for node in baseline['nodes']}
    require({node['name'] for node in doc['nodes']}==set(old) and len(doc['nodes'])==len(old),
            'nombres de nodo distintos')
    require(tracks(doc)==tracks(baseline),'duración o destino del balanceo distinto')
    require(not doc.get('skins'),'el catálogo debe ser rígido')
    wood_nodes=set()
    tris={}
    for node in doc['nodes']:
        name=node['name']
        low,high=mesh_bounds(doc,node)
        old_low,old_high=mesh_bounds(baseline,old[name])
        require(all(abs(a-b)<.002 for a,b in zip(low+high,old_low+old_high)),
                f'{name}: huella fuera de la cota original')
        require(not {'matrix','translation','scale','children','rotation'}&node.keys(),
                f'{name}: origen o ejes desplazados')
        primitives=doc['meshes'][node['mesh']]['primitives']
        require(1<=len(primitives)<=2,f'{name}: número de materiales')
        count=0
        for primitive in primitives:
            attrs=primitive['attributes']
            positions,normals,color=(doc['accessors'][attrs[key]] for key in ('POSITION','NORMAL','COLOR_0'))
            n=positions['count']
            require(n==normals['count']==color['count']>2 and all(math.isfinite(v) for v in low+high),
                    f'{name}: atributos inválidos')
            if doc['materials'][primitive['material']]['name'].lower().startswith('madera'):
                wood_nodes.add(name)
            index=doc['accessors'][primitive['indices']]
            view=doc['bufferViews'][index['bufferView']]
            item,form={5123:(2,'H'),5125:(4,'I')}[index['componentType']]
            start=view.get('byteOffset',0)+index.get('byteOffset',0)
            end=start+index['count']*item
            require(end<=len(buffer) and end<=view.get('byteOffset',0)+view['byteLength'],
                    f'{name}: búfer de índices inválido')
            require(0<index['count'] and index['count']%3==0 and
                    max(p[0] for p in struct.iter_unpack('<'+form,buffer[start:end]))<n,
                    f'{name}: geometría triangular inválida')
            count+=index['count']//3
        require(0<count<=5000,f'{name}: fuera del presupuesto por pieza')
        tris[name]=count
    wood={'escena_muelle_tramo','escena_muelle_esquina','escena_amarradero'}
    require((wood if len(old)>1 else {'FG_Lancha_Casco'})<=wood_nodes,'faltan marcas de madera')
    require(sum(tris.values())<=budget,'fuera del presupuesto del archivo')
    return tris


def main():
    summary={}
    for key,budget in CATALOGS.items():
        origin=ROOT/'assets/models'/f'{key}.glb'
        full=verify(OUT/f'{key}.glb',origin,budget)
        lod=verify(OUT/f'{key}-lod.glb',origin,budget)
        require(sum(lod.values())<=sum(full.values())*.67,f'{key}: reducción de LOD insuficiente')
        require(all(lod[name]<triangles for name,triangles in full.items()),
                f'{key}: una pieza no se simplificó en el LOD')
        summary[key]={'completo':full,'lod':lod}
        print(f'{key}: {len(full)} nodos, {sum(full.values())} → {sum(lod.values())} triángulos')
    (OUT/'geometria.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
    print('4 GLB validados. Cotas, madera y balanceo comprobados.')


if __name__=='__main__':
    main()
