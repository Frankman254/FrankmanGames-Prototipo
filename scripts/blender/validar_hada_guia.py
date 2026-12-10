"""Contrato del GLB original del hada guía, sin necesitar Blender para validarlo."""
import math
import struct
import sys
from pathlib import Path

from validar_muelle_iguanera import read, require
from validar_objetos_azuero import accessor_bytes

ROOT=Path(__file__).resolve().parents[2]
DEFAULT=ROOT/'work/codex-cdxhada01/hada_guia.glb'
CLIPS={'Revolotear':1.0,'Fijar':.50,'Reposo':1.0}
WINGS={'hada_ala_der','hada_ala_izq'}
CORE='hada_nucleo'
BODY='hada_cuerpo'
WING_ROOT='hada_alas'


def float_rows(doc,blob,number,size):
    data=doc['accessors'][number]
    require(data['componentType']==5126,'se esperaba un atributo flotante')
    rows=list(struct.iter_unpack('<'+'f'*size,accessor_bytes(doc,blob,number)))
    require(rows and all(math.isfinite(v) for row in rows for v in row),'atributo no finito')
    return rows


def geometry(doc,blob,by_name):
    tri=0
    wings=[]
    for name in (CORE,BODY,*sorted(WINGS)):
        obj=by_name[name]
        for primitive in doc['meshes'][obj['mesh']]['primitives']:
            attrs=primitive['attributes']
            count=doc['accessors'][primitive['indices']]['count']
            positions=float_rows(doc,blob,attrs['POSITION'],3)
            normals=float_rows(doc,blob,attrs['NORMAL'],3)
            require(len(positions)==len(normals),f'{name}: normales incompletas')
            index_type=doc['accessors'][primitive['indices']]['componentType']
            fmt={5123:'H',5125:'I'}[index_type]
            indices=list(struct.iter_unpack('<'+fmt,accessor_bytes(doc,blob,primitive['indices'])))
            require(count%3==0 and max(indices)[0]<len(positions),f'{name}: índices fuera de rango')
            tri+=count//3
            if name in WINGS:
                wings.extend(p[0]+obj['translation'][0] for p in positions)
            if name==CORE:
                require('COLOR_0' not in attrs,'el tono de estado del núcleo se aplica en el juego')
                mat=doc['materials'][primitive['material']]
                tint=mat['emissiveFactor']
                require(.8<=min(tint)<=max(tint)<=1 and max(tint)-min(tint)<.19,
                        'el núcleo debe ser blanco cálido')
                require(not any('Texture' in k for k in mat),'el núcleo debe teñirse sin textura')
                require(mat.get('extensions',{}).get('KHR_materials_emissive_strength',{})
                        .get('emissiveStrength',1)>=1,'emisión por debajo del blanco')
    require(0<tri<1500,f'presupuesto excedido: {tri} triángulos')
    span=max(wings)-min(wings)
    require(.24<=span<=.26,f'envergadura {span:.3f} m')
    return tri,span


def orientation_distance(a,b):
    dot=sum(x*y for x,y in zip(a,b))
    length=math.sqrt(sum(x*x for x in a)*sum(x*x for x in b))
    return 2*math.acos(min(1,abs(dot)/length))


def validate(path):
    doc,blob=read(path)
    names={node['name']:node for node in doc['nodes']}
    require(names.keys()=={CORE,BODY,WING_ROOT}|WINGS,'contrato de nodos')
    require({doc['nodes'][i]['name'] for i in names[CORE]['children']}=={BODY,WING_ROOT},
            'la anatomía no acompaña al núcleo')
    require({doc['nodes'][i]['name'] for i in names[WING_ROOT]['children']}==WINGS,
            'faltan las dos bisagras')
    require(doc['scenes'][doc.get('scene',0)]['nodes']==[doc['nodes'].index(names[CORE])],
            'origen raíz duplicado')
    require('translation' not in names[CORE] and 'scale' not in names[CORE],
            'el anclaje debe quedar en el centro (0, 0, 0)')
    require(not doc.get('images'),'el candidato usa materiales propios sin imágenes externas')
    require(len(doc['meshes'][names[CORE]['mesh']]['primitives'])==1,'núcleo con más de un material')
    tri,span=geometry(doc,blob,names)
    require({a['name'] for a in doc['animations']}==set(CLIPS),'contrato de clips')
    for clip in doc['animations']:
        d=CLIPS[clip['name']]
        targets=set()
        for channel in clip['channels']:
            target=channel['target']
            require(target['path']=='rotation','los clips son giros locales')
            joint=doc['nodes'][target['node']]['name']
            targets.add(joint)
            sampler=clip['samplers'][channel['sampler']]
            t=float_rows(doc,blob,sampler['input'],1)
            q=float_rows(doc,blob,sampler['output'],4)
            require(abs(t[0][0])<.001 and abs(t[-1][0]-d)<.001 and len(q)==len(t),
                    f'{clip["name"]}: duración o frecuencia incorrecta')
            require(orientation_distance(q[0],q[-1])<.008,f'{clip["name"]}: salto en la unión')
            movement=sum(orientation_distance(a,b) for a,b in zip(q,q[1:]))
            require(movement>.9 if joint in WINGS else movement>.15,f'{clip["name"]}: pista fija')
            if joint==CORE and clip['name']=='Fijar':
                require(movement>math.radians(320),'falta el giro de fijación')
        require(targets=={CORE}|WINGS,f'{clip["name"]}: pistas incompletas')
    print(f'Hada guía: {tri} triángulos, {span:.3f} m de envergadura, {len(names)} nodos.')
    print('Núcleo blanco cálido con una primitiva. Alas articuladas con bisagras independientes.')
    print('Revolotear 1,0 s · Fijar 0,5 s · Reposo 1,0 s. Uniones continuas y pistas animadas.')


if __name__=='__main__':
    validate(Path(sys.argv[1]) if len(sys.argv)>1 else DEFAULT)
