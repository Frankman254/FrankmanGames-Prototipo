"""Contrato del kit pulido y continuidad en las juntas. No necesita Blender."""
import argparse
import json
import math
import struct

from validar_muelle_iguanera import ROOT, mesh_bounds, read, require
from validar_objetos_azuero import TRANSFORM, accessor_bytes

OUT = ROOT/'work/codex-cdxmaz00b'
BASE = ROOT/'assets/models/mazmorra.glb'
WALLS = {'d_muro','d_esquina_ext','d_esquina_int','d_remate','d_muro_cara'}
LIGHTS = {'d_antorcha','d_vela','d_velas','d_candelabro'}
TARGETS = WALLS|LIGHTS


def vertices(doc,blob,primitive,key):
    data=accessor_bytes(doc,blob,primitive['attributes'][key])
    return list(struct.iter_unpack('<fff',data))


def verify(out):
    old,old_binary=read(BASE)
    doc,blob=read(out/'mazmorra.glb')
    old_by_name={n['name']:n for n in old['nodes']}
    nodes={n['name']:n for n in doc['nodes']}
    require(set(nodes)==set(old_by_name)|{'d_muro_cara'},'cambió el catálogo ajeno al pulido')
    require(blob[:len(old_binary)]==old_binary,'se reemplazó el búfer original del kit')
    for name in set(old_by_name)-TARGETS:
        original=old_by_name[name]
        require(nodes[name]==original,'cambió el nodo '+name)
        require(doc['meshes'][original['mesh']]==old['meshes'][original['mesh']],
                'cambió la malla '+name)
    anchors=json.loads((out/'anclas.json').read_text())
    for name in sorted(TARGETS):
        node=nodes[name]
        require(not TRANSFORM & node.keys(),name+': transformaciones de montaje')
        primitive,=doc['meshes'][node['mesh']]['primitives']
        require({'POSITION','NORMAL','COLOR_0','TEXCOORD_0'}<=primitive['attributes'].keys(),
                name+': faltan datos del cargador')
        positions=vertices(doc,blob,primitive,'POSITION')
        norms=vertices(doc,blob,primitive,'NORMAL')
        require(all(math.isfinite(val) for row in positions+norms for val in row),'posición o normal no finita')
        require(all(.94<sum(v*v for v in row)<1.06 for row in norms),name+': normales degeneradas')
        idx=doc['accessors'][primitive['indices']]
        triangles=idx['count']//3
        require(0<triangles<=(600 if name in WALLS else 1500),name+f': presupuesto ({triangles})')
        lo,hi=mesh_bounds(doc,node)
        if name in WALLS:
            require(hi[0]-lo[0]<=1.501 and hi[2]-lo[2]<=1.501,name+': huella fuera de la rejilla')
            if name!='d_remate':
                require(abs(hi[1]-3.2)<.002 and -.016<lo[1]<=0,name+': altura de muro')
        if name=='d_muro_cara':
            require(.712<lo[0]<hi[0]<=.753,'la cara ocupa más que la piel del muro')
            def seam(side):
                return {(round(x,5),round(y,5)) for x,y,z in positions if abs(z-side*.75)<.00001}
            require(seam(-1)==seam(1) and len(seam(1))>=17,
                    'las hiladas no se encuentran a ambos lados del módulo')
        if name=='d_antorcha':
            require(lo[0]>=.0009,'el soporte cruza el plano de mampostería')
            x,y,z=anchors['antorcha']['mecha']
            require(any(math.dist((x,z,-y),v)<.009 for v in positions),'mecha fuera de la malla')
        if name in anchors['mechas_de_velas']:
            for x,y,z in anchors['mechas_de_velas'][name]:
                require(any(math.dist((x,z,-y),v)<.008 for v in positions),name+': falta una mecha')
        print(name,triangles,'triángulos')
    print('Juntas coincidentes, 4 efectos y recorridos de escalera originales preservados.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directorio',nargs='?',type=type(OUT),default=OUT)
    verify(parser.parse_args().directorio)
