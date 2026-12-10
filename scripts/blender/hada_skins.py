"""Modela vela y semilla a partir de la lámina de CDX-HADA-01.

Vela: copa de 8 cm bajo una llama de 8 cm, labios de cera y tres filamentos.
Semilla: 12 cm de cápsula, quilla partida y dos brácteas de 12 cm.
Ambas miden cerca de 25 cm de punta a punta. El centro del núcleo es el pivote.

Blender -b --factory-startup --python scripts/blender/hada_skins.py -- [--bloque]
"""
import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import fg
from hada_guia import FPS, TAU, animate, finish
from muelle_iguanera import cable
from objetos_azuero import loft

OUT = HERE.parents[1] / 'work/codex-cdxhada02'


def paints():
    return {
        'core': fg.material('Núcleo blanco', (.98,.98,.98), rough=.37, emit=(1,1,1), strength=1.75),
        'wax': fg.material('Cera mate teñible', (.78,.77,.75), rough=.58),
        'fold': fg.material('Repliegue de cera', (.56,.55,.53), rough=.71),
        'lip': fg.material('Cera lisa del borde', (.87,.86,.84), rough=.33),
        'wick': fg.material('Extremo de filamento', (.31,.31,.30), rough=.78),
        'husk': fg.material('Cáscara teñible satinada', (.65,.64,.62), rough=.54),
        'inner': fg.material('Corte interior de la cápsula', (.46,.45,.43), rough=.62),
        'rib': fg.material('Nervadura de la bráctea', (.79,.78,.75), rough=.40),
        'leaf': fg.material('Bráctea seca', (.67,.66,.64), rough=.64),
        'keel': fg.material('Envés de la bráctea', (.52,.51,.49), rough=.70),
    }


def section(rings, sides, flutes=0):
    rows = []
    for i, (cx, cy, z, width, depth, twist) in enumerate(rings):
        row = []
        for j in range(sides):
            angle = j*TAU/sides + twist
            ripple = 1+flutes*(.66*math.sin(5*angle+.3*i)+.34*math.cos(3*angle-.58*i))
            advance = (width+depth)*flutes*.5*math.sin(3*angle+.46*i)
            row.append((cx+width*ripple*math.cos(angle),cy+depth*ripple*math.sin(angle),z+advance))
        rows.append(row)
    return rows


def candle_core(scene, p, block):
    builder = fg.Builder('hada_nucleo')
    shape = (
        (-.003,.001,-.043,.007,.009,.08),(-.003,0,-.034,.016,.014,0),
        (-.004,0,-.019,.025,.020,-.08),(-.002,0,-.002,.022,.018,0),
        (.003,.001,.015,.015,.011,.12),(.010,.001,.031,.007,.006,.19),
        (.013,.002,.043,.0018,.002,.24),
    )
    if block:
        shape=shape[::2]
    loft(builder,section(shape,8 if block else 12,.09),[p['core']]*(len(shape)-1))
    obj=finish(scene,builder)
    for face in obj.data.polygons:
        face.use_smooth=not block
    return obj


def candle_body(scene, p, block):
    builder = fg.Builder('hada_cuerpo')
    # La pared vuelve hacia dentro para dejar una copa hueca bajo la llama.
    profile = (
        (0,.003,-.133,.025,.024,.12),(0,.003,-.129,.034,.030,.10),
        (0,.001,-.117,.040,.034,.06),(.002,.001,-.098,.046,.039,.03),
        (.001,.002,-.071,.042,.035,0),(-.002,.002,-.056,.036,.031,-.02),
        (-.002,.001,-.048,.044,.036,0),(-.001,.001,-.039,.043,.036,0),
        (-.001,.001,-.038,.035,.029,0),(0,.001,-.052,.028,.025,0),
        (0,0,-.069,.020,.018,0),(0,0,-.072,.007,.007,0),
    )
    bands = ['fold','lip','wax','wax','wax','wax','lip','lip','lip','fold','fold']
    if block:
        profile=tuple(profile[i] for i in (0,3,5,7,8,11))
        bands=['fold','wax','lip','lip','fold']
    loft(builder,section(profile,12 if block else 20,.085),[p[s] for s in bands])
    if not block:
        # Lágrimas de cera que nacen en el borde y se estrechan sobre la pared.
        for a, span in ((-1.9,.045),(-.9,.026),(.44,.040),(2.37,.023)):
            start=Vector((math.cos(a)*.035,math.sin(a)*.030,-.045))
            bend=Vector((math.cos(a+.06)*.039,math.sin(a+.06)*.033,-.057-span*.23))
            end=Vector((math.cos(a+.16)*.043,math.sin(a+.16)*.036,-.047-span))
            flow=[start,bend,bend.lerp(end,.58),end]
            ribbon(builder,flow,(.0037,.0041,.0025,.0008),p['lip'],6)
        cable(builder,[(0,0,-.068),(-.001,0,-.052),(-.004,0,-.040)],.0021,p['wick'],5)
    return finish(scene,builder)


def ribbon(builder, path, radii, material, sides):
    """Tubo de sección variable con extremos cerrados."""
    rings=[]
    for i,(center,radius) in enumerate(zip(path,radii)):
        direction=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        tangent=direction.cross(Vector((0,1,0))).normalized()
        normal=direction.cross(tangent)
        rings.append([center+radius*(math.cos(j*TAU/sides)*tangent+math.sin(j*TAU/sides)*normal)
                      for j in range(sides)])
    loft(builder,rings,[material]*(len(rings)-1))


def candle_wing(scene, p, sign, block):
    obj_name='hada_ala_izq' if sign<0 else 'hada_ala_der'
    builder=fg.Builder(obj_name)
    hinge=Vector((sign*.035,.002,-.073))
    whip=[
        (0,0,0),(.024,-.006,-.009),(.057,-.013,-.018),(.075,-.016,-.008),
        (.088,-.014,.013),(.085,-.013,.035+.004*sign),(.074,-.012,.051+.005*sign),
        (.063,-.013,.057),(.058,-.012,.051),
    ]
    plumes=[[(sign*x,y,z) for x,y,z in whip]]
    if sign==1:
        plumes.append([(-.026,.021,-.001),(-.010,.044,-.006),(.018,.069,.006),
                       (.036,.080,.027),(.042,.081,.052),(.039,.072,.069),
                       (.031,.064,.078),(.024,.058,.075),(.019,.057,.067)])
    for points in plumes:
        path=list(map(Vector,points))
        if block:
            path=path[::2]
        else:
            for corner in (6,4):
                last,inner,next_point=path[corner-1:corner+2]
                path[corner:corner+1]=[last.lerp(inner,.76),inner.lerp(next_point,.28)]
        radii=[.0057*(1-.89*(i/(len(path)-1))**.92) for i in range(len(path))]
        ribbon(builder,path,radii,p['wax'],5 if block else 7)
        if not block:
            stem=path[-4:]
            ridge=[point+Vector((0,-.002,0)) for point in stem]
            cable(builder,ridge,.00093,p['lip'],4)
    obj=finish(scene,builder)
    obj.location=hinge
    for face in obj.data.polygons:
        face.use_smooth=not block
    return obj


def seed_core(scene, p, block):
    builder=fg.Builder('hada_nucleo')
    shape=(
        (0,.001,-.025,.004,.004,.2),(-.002,0,-.016,.012,.007,.2),
        (-.001,0,-.001,.015,.009,0),(.001,0,.015,.010,.008,-.13),
        (.004,.002,.025,.003,.004,-.12),
    )
    if block:
        shape=shape[::2]
    loft(builder,section(shape,8 if block else 11,.024),[p['core']]*(len(shape)-1))
    obj=finish(scene,builder)
    for face in obj.data.polygons:
        face.use_smooth=not block
    return obj


def husk_panel(builder, p, sign, block):
    # Cada mitad tiene un canto interior cerrado. La ventana existe entre las dos valvas.
    profiles=(
        (-.071,.002,.012,.003,.015),(-.060,.010,.018,.008,.13),
        (-.037,.022,.018,.018,.41),(-.013,.033,.016,.022,.60),
        (.014,.036,.016,.026,.59),(.034,.025,.016,.019,.37),
        (.054,.013,.016,.013,.15),(.065,.003,.016,.003,.03),
    )
    if block:
        profiles=tuple(profiles[i] for i in (0,2,4,6,7))
    rings=[]
    front=[]
    slices=8 if block else 13
    for j,(z,x,y,depth,start) in enumerate(profiles):
        row=[]
        for i in range(slices):
            t=i/(slices-1)
            a=start+(math.pi-start+.035)*t
            facet=1+.07*math.sin(a*5+j*.47)
            pos=(sign*x*math.sin(a)*facet,y-depth*math.cos(a),z+.003*math.sin(a*2)*(j%2))
            row.append(pos)
        front.append(row[0])
        row.extend([(sign*.001,y+.009,z),(sign*.001+(sign*.001),y-depth*.19,z)])
        rings.append(row)
    loft(builder,rings,[p['husk'] if i%3 else p['inner'] for i in range(len(rings)-1)])
    if not block:
        cable(builder,front,.0015,p['rib'],5)
        for column in (4,8):
            branch=[ring[column] for ring in rings[1:-1]]
            cable(builder,[(x+sign*.0007,y,z) for x,y,z in branch],.00106,p['inner'],4)


def seed_body(scene,p,block):
    builder=fg.Builder('hada_cuerpo')
    for sign in (-1,1):
        husk_panel(builder,p,sign,block)
    if not block:
        cable(builder,[(0,.025,.056),(.006,.023,.068),(.012,.020,.074),(.013,.015,.081)],
              .0017,p['inner'],5)
        cable(builder,[(0,.014,-.067),(-.003,.012,-.074),(-.008,.011,-.077)],
              .0014,p['inner'],5)
    return finish(scene,builder)


def bract(builder,p,sign,block):
    sections=(
        (0,0,-.008,.002,.002),(.018,.006,-.001,.016,.013),
        (.038,.016,.011,.025,.019),(.063,.023,.025,.023,.022),
        (.085,.029,.049,.021,.017),(.099,.032,.065,.015,.015),
        (.105,.031,.080,.006,.009),(.106,.028,.091,.0005,.0005),
    )
    if block:
        sections=tuple(sections[i] for i in (0,2,4,7))
    rings=[]
    for k,(x,y,z,front,back) in enumerate(sections):
        def at(dx,dy,dz):
            # En reposo una bráctea queda un poco más alta que la otra.
            tilt=sign*x*.076
            return (sign*(x+dx),y+dy,z+dz+tilt)
        ridge=.0055*math.sin(math.pi*k/(len(sections)-1))
        vein_fold=.004*math.sin(k*1.89+.24)
        rings.append([at(0,0,ridge),at(-front*.12,-front*.61,ridge*.37),at(0,-front,vein_fold),
                      at(0,-front,-.0017+vein_fold),at(0,0,-.0028),at(0,back,-.0017),
                      at(0,back,-vein_fold*.61),at(-back*.14,back*.59,ridge*.34)])
    for a,b in zip(rings,rings[1:]):
        for i,mat in enumerate(('rib','leaf','inner','keel','keel','inner','leaf','rib')):
            j=(i+1)%len(a)
            builder.card((a[i],a[j],b[j],b[i]),p[mat])
    for row in (rings[0],rings[-1]):
        verts=[builder.bm.verts.new(v) for v in row]
        builder._finish(verts,[builder.bm.faces.new(verts)],p['rib'],None)
    if not block:
        cable(builder,[ring[0] for ring in rings[1:-1]],.00118,p['rib'],4)
        for j in (2,3,4,5):
            for side in (1,7):
                a,b=rings[j][0],rings[j+1][side]
                middle=Vector(a).lerp(Vector(b),.62)+Vector((sign*.001,0,.0015))
                cable(builder,(a,middle,b),.00067,p['rib'],3)


def seed_wing(scene,p,sign,block):
    builder=fg.Builder('hada_ala_izq' if sign<0 else 'hada_ala_der')
    bract(builder,p,sign,block)
    obj=finish(scene,builder)
    obj.location=(sign*.019,.015,-.023)
    return obj


def build(kind,components,block):
    core,body,wing=components
    scene=fg.fresh_scene('Hada · '+kind,FPS)
    scene.frame_end=61
    p=paints()
    root=core(scene,p,block)
    shell=body(scene,p,block)
    group=bpy.data.objects.new('hada_alas',None)
    scene.collection.objects.link(group)
    left=wing(scene,p,-1,block)
    right=wing(scene,p,1,block)
    shell.parent=group.parent=root
    left.parent=right.parent=group
    root['emision']='Blanco. Material aislado del tinte del cuerpo.'
    shell['tinte']='Materiales base neutros sin texturas ni color por vértice.'
    if not block:
        animate(root,left,right)
    return scene,(root,shell,group,left,right)


def export(kind,components,block,destination):
    scene,objects=build(kind,components,block)
    name=('bloque-' if block else 'hada_')+kind
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.export_scene.gltf(filepath=str(destination/f'{name}.glb'),
                             export_format='GLB',use_selection=True,export_animations=not block,
                             export_animation_mode='NLA_TRACKS',export_anim_slide_to_zero=True,
                             export_image_format='NONE',export_extras=True)
    if not block:
        for obj in (objects[0],objects[3],objects[4]):
            for track in obj.animation_data.nla_tracks:
                track.mute=track.name!='Revolotear'
        scene.frame_set(1)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(destination/f'{name}.blend'),compress=True,copy=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bloque',action='store_true')
    parser.add_argument('--destino',type=Path,default=OUT)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    dest=args.destino.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    for key,parts in (
        ('vela',(candle_core,candle_body,candle_wing)),
        ('semilla',(seed_core,seed_body,seed_wing)),
    ):
        export(key,parts,args.bloque,dest)


if __name__=='__main__':
    main()
