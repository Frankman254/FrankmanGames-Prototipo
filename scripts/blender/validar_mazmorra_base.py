"""Valida el catálogo compatible, las huellas y la entrega de escaleras."""
import json
import math
import struct
import sys
from pathlib import Path

from validar_muelle_iguanera import mesh_bounds, read, require
from validar_objetos_azuero import accessor_bytes, replace_meshes

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxmaz00'
BASELINE=ROOT/'assets/models/mazmorra.glb'
STONE={'d_baldosa','d_muro','d_remate','d_esquina_ext','d_esquina_int'}
REPLACED=STONE-{'d_esquina_ext','d_esquina_int'} | {
    'd_antorcha','d_bajada','d_subida','d_caja','d_barril','d_barril_aros',
}
ADDED={'d_esquina_ext','d_esquina_int','d_vela','d_velas','d_candelabro',
       'd_saco','d_sacos','d_poste_farol','d_telarana'}
EMBER={'d_llama','d_llama_halo','d_llama_humo','d_llama_chispa'}
STYLES=('recta_caliza','recta_terracota','espiral_caliza','espiral_basalto')
STAIRS=tuple(f'd_escalera_{style}_{suffix}' for style in STYLES for suffix in ('subida','bajada'))
NEW=tuple(sorted(ADDED))+tuple(name+tail for name in STAIRS for tail in ('','_fondo'))
EPSILON=.001


def names(doc):
    return {n['name']:n for n in doc['nodes']}


def assemble(base,patch,out):
    replace_meshes(base,patch,out,REPLACED,NEW)


def summary(path):
    doc,blob=read(path)
    result={}
    for n in doc['nodes']:
        name=n['name']
        require(not {'translation','rotation','scale','matrix','children'} & n.keys(),
                f'{name}: se movió el origen de montaje')
        primitives=doc['meshes'][n['mesh']]['primitives']
        require(len(primitives)==1,f'{name}: staticMesh exige una sola primitiva')
        p=primitives[0]
        require(p.get('mode',4)==4,f'{name}: malla no triangular')
        idx=doc['accessors'][p['indices']]
        count=idx['count']//3
        lo,hi=mesh_bounds(doc,n)
        require(len(lo)==len(hi)==3 and all(math.isfinite(v) for v in lo+hi),
                f'{name}: cotas inválidas')
        if name in REPLACED or name in NEW:
            attrs=p['attributes']
            require({'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}<=attrs.keys(),
                    f'{name}: faltan UV, normales o pátina')
            for key in ('POSITION','NORMAL','TEXCOORD_0','COLOR_0'):
                require(doc['accessors'][attrs[key]]['count']==doc['accessors'][attrs['POSITION']]['count'],
                        f'{name}: longitud inconsistente en {key}')
                accessor_bytes(doc,blob,attrs[key])
            fmt={5123:'H',5125:'I'}[idx['componentType']]
            indices=accessor_bytes(doc,blob,p['indices'])
            verts=doc['accessors'][attrs['POSITION']]['count']
            require(idx['count']%3==0 and max(struct.iter_unpack('<'+fmt,indices))[0]<verts,
                    f'{name}: índices fuera de rango')
            require(0<count<=(600 if name in STONE else 1500),f'{name}: presupuesto ({count})')
        result[name]={'triangulos':count,'min':lo,'max':hi,
                      'ancho':hi[0]-lo[0],'alto':hi[1]-lo[1],'fondo':hi[2]-lo[2]}
    return result


def manifest(out,paths):
    info=summary(out/'mazmorra.glb')
    payload={'ejes_geometria':'glTF X+ ancho, Y+ altura, Z+ fondo',
             'ejes_recorrido':'Blender X/Y plano, Z altura. Babylon X,Y,Z = Blender X,Z,Y.',
             'nodos':{n:info[n] for n in (*sorted(REPLACED),*NEW)},
             'escaleras_altas':paths}
    (out/'geometria.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')


def validate_catalog(out):
    doc,blob=read(out/'mazmorra.glb')
    baseline,old_blob=read(BASELINE)
    info=summary(out/'mazmorra.glb')
    old,new=names(baseline),names(doc)
    require(set(new)==set(old)|set(NEW),'nombres antiguos o nuevos incorrectos')
    require(blob[:len(old_blob)]==old_blob,'se alteró el búfer de partida')
    for name,n in old.items():
        if name in REPLACED:
            continue
        require(new[name]==n and doc['meshes'][new[name]['mesh']]==baseline['meshes'][n['mesh']],
                f'{name}: se alteró una pieza fuera del encargo')
    require(EMBER <= set(new) and not EMBER & (REPLACED|set(NEW)),
            'las cuatro capas animadas de fuego deben permanecer intactas')
    for name in ('d_baldosa','d_muro','d_remate'):
        require(info[name]['ancho']<=1.501 and info[name]['fondo']<=1.501,
                f'{name}: se desborda de la celda')
    require(3.16<=info['d_muro']['max'][1]<=3.201,'altura de montaje del muro')
    require(info['d_antorcha']['min'][0]>=.001, 'soporte atraviesa el muro')
    for name in ('d_caja','d_barril','d_subida','d_bajada'):
        require(info[name]['ancho']<=2.205 and info[name]['fondo']<=2.205,f'{name}: huella de legado alterada')
    require(info['d_baldosa']['max'][1]<.02,'las losas ocultan la boca de bajada del juego')

    paths=json.loads((out/'geometria.json').read_text())['escaleras_altas']
    require(set(paths)==set(STAIRS),'faltan trayectorias')
    for name,path in paths.items():
        points=path['recorrido_xyz']
        dz=path['contrahuella_m']
        sign=-1 if path['tipo']=='bajada' else 1
        require(points[0]==[0,0,0] and points[-1][2]==points[-2][2] and len(points)>=17,
                f'{name}: origen o meseta de salida')
        require(path['fondo'] in new and path['paso_util_m']>=1.79,f'{name}: ancho o fondo')
        require(points[1][0]>0 and abs(points[1][1])<.06, f'{name}: entrada fuera del eje +X')
        cut=path['recorte_xy']
        require((sign>0 and cut is None) or (sign<0 and len(cut)==(len(points)-1)*2),
                f'{name}: contorno del hueco incompleto')
        require(all(abs(sign*(b[2]-a[2])-dz)<EPSILON for a,b in zip(points[:-2],points[1:-1])),
                f'{name}: cambio de altura irregular')
        require(abs(points[-1][2])>=2.70 and math.dist(points[0],points[-1])>2.0,
                f'{name}: recorrido no es una escalera alta')
        p,q=path['borde_salida_xyz']
        center=[(a+b)/2 for a,b in zip(p,q)]
        normal=path['normal_salida_xy']
        require(math.dist(center,points[-1])<EPSILON and abs(math.hypot(*normal)-1)<EPSILON,
                f'{name}: borde de salida incoherente')
        require(math.dist(p,q)>=1.86 and abs(sum((b-a)*n for a,b,n in zip(p,q,normal)))<.032,
                f'{name}: el borde no cruza el sentido de marcha')
        attrs=doc['meshes'][new[name]['mesh']]['primitives'][0]['attributes']
        points_glb=list(struct.iter_unpack('<fff',accessor_bytes(doc,blob,attrs['POSITION'])))
        colors=doc['accessors'][attrs['COLOR_0']]
        unit={5121:('B',255),5123:('H',65535),5126:('f',1)}[colors['componentType']]
        channels=4 if colors['type']=='VEC4' else 3
        rgb=list(struct.iter_unpack('<'+unit[0]*channels,accessor_bytes(doc,blob,attrs['COLOR_0'])))
        def local_light(p):
            x,y,z=p
            samples=[max(c[:3])/unit[1] for (u,v,w),c in zip(points_glb,rgb)
                     if abs(v-z)<.021 and math.hypot(u-x,-w-y)<1.42]
            require(samples,f'{name}: faltan muestras sobre la huella')
            return sum(samples)/len(samples)
        first=local_light(points[2])
        last=local_light(points[-2])
        require(last<first*.15,f'{name}: el último peldaño no se pierde en penumbra')
    print(f'Mazmorra: {len(old)} nodos anteriores, {len(REPLACED)} rehechos y {len(NEW)} añadidos.')
    print('Montaje de antorcha y cuatro capas de llama preservados. Escaleras antiguas en su huella.')
    print('Ocho recorridos altos: cuatro diseños, cada uno con subida y bajada, boca oscura y borde de salida.')
    print(f'Presupuestos máximos: piedra {max(info[n]["triangulos"] for n in STONE)}, '
          f'escaleras altas {max(info[n]["triangulos"] for n in STAIRS)} triángulos por pieza.')


if __name__=='__main__':
    validate_catalog(Path(sys.argv[1]) if len(sys.argv)>1 else OUT)
