"""Valida el reemplazo del catálogo utileria.glb y su variante reducida."""
import json
import math
import struct
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxviejo03'
sys.path.insert(0,str(ROOT/'scripts/blender'))

from validar_muelle_iguanera import mesh_bounds, read, require

WOOD={'prop_amarradero','prop_banco','prop_barril','prop_bebedero','prop_cajon','prop_carreta',
      'prop_cerca','prop_escalera','prop_mesa_larga','prop_mesa_redonda','prop_poste_camino',
      'prop_rancho_paja','prop_silla'}


def verify(path,original):
    doc,binary=read(path)
    source={n['name']:n for n in original['nodes']}
    nodes={n['name']:n for n in doc['nodes']}
    require(set(nodes)==set(source) and len(nodes)==18,'nombres de catálogo incompatibles')
    require(not any(doc.get(k) for k in ('animations','skins','images')),'catálogo no estático')
    stats={}
    for name,node in nodes.items():
        require(not {'matrix','translation','scale','children','rotation'}&node.keys(), f'{name}: origen')
        old_bounds=mesh_bounds(original,source[name])
        new_bounds=mesh_bounds(doc,node)
        require(all(math.isfinite(y) and abs(x-y)<.002 for a,b in zip(old_bounds,new_bounds)
                    for x,y in zip(a,b)),f'{name}: la huella difiere de la pieza original')
        low,high=new_bounds
        parts=doc['meshes'][node['mesh']]['primitives']
        require(1<=len(parts)<=2,f'{name}: número de materiales')
        tris=0
        wood=False
        for primitive in parts:
            attr=primitive['attributes']
            access=[doc['accessors'][attr[key]] for key in ('POSITION','NORMAL','COLOR_0')]
            n=access[0]['count']
            require(n==access[1]['count']==access[2]['count']>2,f'{name}: atributos')
            require(primitive.get('mode',4)==4,f'{name}: modo no triangular')
            wood|='madera' in doc['materials'][primitive['material']]['name']
            index=doc['accessors'][primitive['indices']]
            view=doc['bufferViews'][index['bufferView']]
            length,fmt={5123:(2,'H'),5125:(4,'I')}[index['componentType']]
            offset=view.get('byteOffset',0)+index.get('byteOffset',0)
            limit=offset+length*index['count']
            require(limit<=len(binary) and limit<=view.get('byteOffset',0)+view['byteLength'],f'{name}: búfer')
            require(index['count']%3==0 and 0<index['count'] and
                    max(idx[0] for idx in struct.iter_unpack('<'+fmt,binary[offset:limit]))<n,
                    f'{name}: índices fuera de rango')
            tris+=index['count']//3
        require(name not in WOOD or wood,f'{name}: falta la marca de veta de madera')
        require(0<tris<=5000,f'{name}: presupuesto individual')
        stats[name]={'tris':tris,'huella': [round(hi-lo,3) for lo,hi in zip(low,high)]}
    require(sum(node['tris'] for node in stats.values())<20000,'límite del catálogo regional')
    return stats


def main():
    base,_=read(ROOT/'assets/models/utileria.glb')
    full=verify(OUT/'utileria.glb',base)
    lod=verify(OUT/'utileria-lod.glb',base)
    for name in full:
        require(lod[name]['tris']<full[name]['tris'],f'{name}: el LOD no se redujo')
        print(f"{name}: {full[name]['tris']} → {lod[name]['tris']} triángulos")
    totals=(sum(a['tris'] for a in full.values()),sum(a['tris'] for a in lod.values()))
    require(totals[1]<totals[0]*.67,'reducción insuficiente del catálogo')
    print(f'18 nodos y huellas conservados; total {totals[0]} → {totals[1]} triángulos.')
    (OUT/'geometria.json').write_text(json.dumps({'completo':full,'lod':lod},indent=2)+'\n')


if __name__=='__main__':
    main()
