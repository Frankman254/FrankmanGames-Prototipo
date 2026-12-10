"""Candidato del hada guía. Blender -b --python scripts/blender/hada_guia.py -- [destino]."""
import argparse
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
OUT=ROOT/'work/codex-cdxhada01'
sys.path.insert(0,str(HERE))
import fg
from muelle_iguanera import cable
from objetos_azuero import loft
from pueblo_azuero import mat

FPS=60
TAU=math.tau
HINGE=.019


def palette():
    return {
        'shell': mat('Quitina verde bronce','3d5748',rough=.41,metallic=.17),
        'high': mat('Arista verde oliva','6c7f51',rough=.52,metallic=.18),
        'shadow': mat('Quitina bajo el caparazón','23392d',rough=.68),
        'gold': mat('Cantos de quitina tostada','9e703e',rough=.42,metallic=.23),
        'leg': mat('Antenas y patas','263b33',rough=.57,metallic=.10),
        'eye': mat('Ojos de ópalo oscuro','182626',rough=.24,metallic=.13),
        'wing': mat('Membrana ocre','b6b47f',rough=.47,metallic=.03),
        'fold': mat('Membrana sombreada','7f8f65',rough=.61),
        'rib': mat('Nervadura marfil','d8c88d',rough=.55),
        'light': fg.material('Núcleo teñible · blanco cálido',(.96,.93,.86),
                             rough=.43,emit=(1.,.96,.87),strength=1.75),
    }


def stations(b,courses,sides,paints,phase=0):
    """Anillos transversales. La cabeza mira a -Y y el dorso a +Z."""
    rows=[]
    for i,(y,w,h,z) in enumerate(courses):
        row=[]
        for j in range(sides):
            a=j*TAU/sides
            t=1+.047*math.cos(a*3+i*.91+phase)
            row.append((w*math.cos(a)*t,y,z+h*math.sin(a)*t))
        rows.append(row)
    loft(b,rows,paints)


def gemstone(b,x,y,z,r,d,h,m):
    levels=[(-.60,.63),(-.32,1.00),(.56,.95),(1,.58)]
    rings=[]
    for i,(height,scale) in enumerate(levels):
        rings.append([(x+r*scale*math.cos(j*TAU/7+i*.082),
                       y+d*scale*math.sin(j*TAU/7+i*.082),z+h*height)
                      for j in range(7)])
    loft(b,rings,[m,m,m])


def core(scene,p):
    b=fg.Builder('hada_nucleo')
    # Una sola malla y material para teñir al fijar objetivo. Alterna dos
    # lucernas del pronoto y una ventana ventral del mismo núcleo.
    for s in (-1,1):
        gemstone(b,s*.011,-.008,.004,.0068,.011,.008,p['light'])
    gemstone(b,0,.028,-.006,.015,.017,.009,p['light'])
    obj=finish(scene,b)
    obj['ranura_emisiva']='blanco cálido · multiplicar por el color de estado'
    return obj


def shoulder_shell(b,p,s,rough):
    edge=[(s*.004,-.022,-.001),(s*.018,-.020,.004),(s*.029,-.007,.005),
          (s*.029,.013,.000),(s*.017,.026,-.004),(s*.005,.024,-.003)]
    top=(s*.016,.003,.010)
    for j,a in enumerate(edge):
        c=edge[(j+1)%len(edge)]
        faces=[b.bm.verts.new(v) for v in (a,c,top)]
        b._finish(faces,[b.bm.faces.new(faces)],p['high' if j in (0,1) else 'shell'],None)
    lower=[(x,y,z-.004) for x,y,z in edge]
    loft(b,(lower,edge),(p['shell'],),cap=False)
    base=[b.bm.verts.new(v) for v in reversed(lower)]
    b._finish(base,[b.bm.faces.new(base)],p['shadow'],None)
    if not rough:
        cable(b,edge+[edge[0]],.00112,p['gold'],4)
        # Media ceja de quitina tallada alrededor de cada abertura luminosa.
        crest=[(s*(.011+.0077*math.cos(a)),-.009+.0116*math.sin(a),.009+.0014*math.sin(a))
               for a in (3.34,3.78,4.24,4.70,5.15,5.62,6.04)]
        cable(b,crest,.00125,p['gold'],4)


def body(scene,p,rough):
    b=fg.Builder('hada_cuerpo')
    sides=8 if rough else 10
    stations(b,[(-.029,.020,.013,-.006),(-.018,.029,.017,-.005),
                (.008,.029,.019,-.006),(.027,.023,.016,-.009),(.046,.017,.012,-.010),
                (.060,.011,.008,-.010),(.068,.004,.004,-.009)],sides,
             [p['shadow'],p['shell'],p['shell'],p['shadow'],p['high'],p['shell']])
    stations(b,[(-.064,.010,.006,-.009),(-.054,.016,.010,-.008),
                (-.040,.020,.012,-.006),(-.027,.016,.011,-.004)],sides,
             [p['shadow'],p['shell'],p['high']],1.21)
    for s in (-1,1):
        shoulder_shell(b,p,s,rough)
        b.blob((s*.0135,-.047,-.003),(.0054,.0087,.0073),p['eye'],subdiv=1)
        if not rough:
            cable(b,[(s*.010,-.058,-.003),(s*.020,-.068,.008),
                      (s*.029,-.078,.018),(s*.039,-.080,.019)],.0019,p['gold'],5)
            for i,y in enumerate((-.022,-.004,.015)):
                z=-.015-i*.0007
                cable(b,[(s*.013,y,z),(s*.025,y-.006,z-.011),
                          (s*.033,y+.003,z-.024),(s*.031,y+.009,z-.031)],.0016,p['leg'],4)
    if not rough:
        for i,y in enumerate((.037,.049,.058)):
            w=.019-.004*i
            cable(b,[(-w,y,-.007),(-w*.63,y+.003,.002),(0,y+.004,.004),
                      (w*.63,y+.003,.002),(w,y,-.007)],.00105,p['gold'],3)
    return finish(scene,b)


def wing_leaf(b,sign,outline,mid,p,rough,cover):
    border=[(sign*u,v,z) for u,v,z in outline]
    center=(sign*mid[0],mid[1],mid[2])
    rings=[border,[(x,y,z-(.0027 if cover else .0014)) for x,y,z in border]]
    outer=p['gold' if cover else 'rib']
    main=p['shell' if cover else 'wing']
    low=p['shadow' if cover else 'fold']
    for j,a in enumerate(rings[0]):
        k=(j+1)%len(border)
        b.card((a,border[k],rings[1][k],rings[1][j]),outer)
        # Una nervadura real en la cara superior marca la torsión de la hoja.
        verts=[b.bm.verts.new(v) for v in (a,border[k],center)]
        b._finish(verts,[b.bm.faces.new(verts)],main if j%3 else low,None)
    reverse=[b.bm.verts.new(v) for v in rings[1][::-1]]
    b._finish(reverse,[b.bm.faces.new(reverse)],low,None)
    if not rough:
        for i in ((4,6) if cover else (2,4,6)):
            target=border[min(i,len(border)-1)]
            near=Vector(center).lerp(Vector(target),.71)+Vector((0,0,.0009))
            branch=Vector((sign*.012,.003,.002)).lerp(Vector(center),.60)
            cable(b,[branch,center,near],.00068 if cover else .00091,outer,3)


def wing(scene,p,sign,rough):
    name='hada_ala_izq' if sign<0 else 'hada_ala_der'
    b=fg.Builder(name)
    # Dos contornos independientes. El élitro es corto y grueso, el ala fina
    # se arquea hacia atrás y asoma por debajo con su propia nervadura.
    wing_leaf(b,sign,[(.001,.001,-.003),(.025,-.023,.002),(.069,-.028,.011),
                     (.102,-.012,.022),(.106,.008,.027),(.091,.038,.028),
                     (.063,.054,.015),(.028,.046,.001),(.007,.016,-.004)],
              (.061,.011,.023),p,rough,False)
    wing_leaf(b,sign,[(.002,-.006,.004),(.026,-.019,.011),(.057,-.012,.022),
                     (.084,.009,.037),(.088,.028,.040),(.073,.041,.028),
                     (.044,.033,.021),(.018,.012,.010)],
              (.048,.007,.026),p,rough,True)
    obj=finish(scene,b)
    obj.location=(HINGE*sign,-.002,.004)
    return obj


def finish(scene,b):
    bmesh.ops.remove_doubles(b.bm,verts=list(b.bm.verts),dist=.000007)
    obj=b.object(scene)
    fg.box_uv(obj,.06)
    for face in obj.data.polygons:
        face.use_smooth='ala_' not in obj.name and obj.name!='hada_nucleo'
    return obj


def poses(obj,clip,keys):
    obj.rotation_mode='XYZ'
    obj.animation_data_clear()
    for frame,x,y,z in keys:
        obj.rotation_euler=(x,y,z)
        obj.keyframe_insert('rotation_euler',frame=frame)
    action=obj.animation_data.action
    action.name=f'{clip} · {obj.name}'
    action.use_fake_user=True
    return action


def animate(root,left,right):
    for obj,sign in ((root,0),(left,-1),(right,1)):
        actions={}
        for clip,frame_count,beats in (('Revolotear',60,7),('Fijar',30,5),('Reposo',60,4)):
            keys=[]
            for f in range(frame_count+1):
                t=f/frame_count
                beat=math.sin(TAU*beats*t)
                if sign:
                    amplitude={'Revolotear':.59,'Fijar':.73,'Reposo':.28}[clip]
                    rot=(.12*beat,sign*(-.16+amplitude*beat),sign*.04*beat)
                elif clip=='Fijar':
                    rot=(.10*math.sin(TAU*t),-.13*math.sin(math.pi*t)**2,TAU*(3*t*t-2*t*t*t))
                else:
                    rot=(.075*math.sin(TAU*t),-.071*math.sin(TAU*2*t),.03*math.sin(TAU*t))
                keys.append((f+1,*rot))
            actions[clip]=poses(obj,clip,keys)
        obj.animation_data.action=None
        for clip,action in actions.items():
            track=obj.animation_data.nla_tracks.new()
            track.name=clip
            track.strips.new(clip,1,action)
        obj.rotation_euler=(0,0,0)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destino',nargs='?',type=Path,default=OUT)
    parser.add_argument('--bloque',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    dest=args.destino.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    scene=fg.fresh_scene('Hada guía',FPS)
    scene.name='Hada guía'
    scene.frame_end=61
    p=palette()
    root=core(scene,p)
    hull=body(scene,p,args.bloque)
    hull.parent=root
    hull.location.z=-.002
    wings=bpy.data.objects.new('hada_alas',None)
    scene.collection.objects.link(wings)
    wings.parent=root
    left=wing(scene,p,-1,args.bloque)
    right=wing(scene,p,1,args.bloque)
    left.parent=right.parent=wings
    if not args.bloque:
        animate(root,left,right)
    name='bloque' if args.bloque else 'hada_guia'
    bpy.ops.object.select_all(action='DESELECT')
    for obj in (root,hull,wings,left,right):
        obj.select_set(True)
    bpy.context.view_layer.objects.active=root
    bpy.ops.export_scene.gltf(filepath=str(dest/f'{name}.glb'),
                             export_format='GLB',use_selection=True,export_animations=not args.bloque,
                             export_animation_mode='NLA_TRACKS',export_anim_slide_to_zero=True,export_image_format='NONE',
                             export_apply=False,export_extras=True)
    if not args.bloque:
        for obj in (root,left,right):
            for track in obj.animation_data.nla_tracks:
                track.mute=track.name!='Revolotear'
        scene.frame_set(1)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(dest/'hada_guia.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
