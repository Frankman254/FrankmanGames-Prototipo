"""CDX-PJ-04 · rehace el tocado sobre los seis editables del set vigente.

Blender -b --factory-startup --python scripts/blender/ajustar_tocado_diablica.py
"""
import argparse
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from ajustar_diablica_espeja import ROOT, chain_weights, geometry, surface
from diablica_espejo import Malla, catmull, cinta, pompon, rigid, rnd
from personajes_pulidos import access, add_array, glb
from validar_muelle_iguanera import read

DESIGNS = ROOT / 'arte/blender/diablica_espeja_set'
SETS = ROOT / 'assets/models/sets/diablica_espeja'
PREVIEWS = ROOT / 'work/codex-cdxpj02'
OUT = ROOT / 'work/codex-cdxpj04'
NODE = 'obj_diablica_espeja_head'
HEROES = ('centinela', 'centinela_f', 'oraculo', 'oraculo_f', 'cazador', 'cazador_f')
COLORS = ('pom_fucsia','pom_azul','pom_rojo','pom_rosa','pom_amarillo','pom_magenta','pom_crema')


def crown(arm, original, fitted=False):
    """Build the crown above the brow line, with the hanging details behind the ears."""
    rnd.seed(42)
    mesh = Malla()
    stiff = rigid('head')
    face = geometry(bpy.data.objects['Cara_0'])
    hair = geometry(bpy.data.objects['Pelo_short'])
    brow = geometry(bpy.data.objects['Ceja_natural'])
    eyebrow = max(p.z for p in brow)
    scalp = max(p.z for p in hair)
    base = eyebrow + .024
    center_y = .042
    radius_x = max(abs(p.x) for p in face if p.z > eyebrow-.02) + .013
    hairs = [surface(bpy.data.objects[name]) for name in ('Cara_0','Pelo_short')]
    angles = [math.tau*j/48 for j in range(48)]

    def band_bottom(angle):
        return base-.021*max(0., math.sin(angle))+.043*max(0., -math.sin(angle))

    def hair_radius(angle,z):
        x,y = math.cos(angle),math.sin(angle)
        direction = Vector((x,y,0))
        center = Vector((0,center_y,z))
        hits = [bvh.ray_cast(center+direction*.24,-direction,.229)[3] for bvh in hairs]
        return max((.24-hit for hit in hits if hit is not None),default=0)

    def hair_envelope(angle,z):
        # Cover the space between rings and sectors, where the tips of individual
        # locks can extend beyond a single radial ray.
        return max(hair_radius(angle+a,z+h)
                   for a in (-.063,0,.063) for h in (-.014,0,.014))

    def radial(angle):
        x,y = math.cos(angle),math.sin(angle)
        measured = hair_radius(angle,band_bottom(angle)+.007)
        base_radius = 1/math.hypot(x/radius_x,y/(.090 if y<0 else .106))
        # Let the fabric sit on the hair where locks reach the band.
        return min(base_radius+.025,max(base_radius,measured+.008))

    profiles = [radial(a) for a in angles]
    rows = []
    for lift,depth in ((.006,-.007),(0,0),(.006,.004),(.013,.008),(.028,.006),
                       (.041,.001),(.053,-.010),(.067,-.029),(.074,-.045)):
        row = []
        for angle,r in zip(angles,profiles):
            wrinkle = math.sin(7*angle+.8)*.0025 if lift>.01 else 0
            height=band_bottom(angle)+lift
            if lift>.065:
                height=max(height,scalp+.013)
            clearance = (.005 if lift <= .006 else .017) if fitted else .016
            radius=max(r+depth+wrinkle,hair_envelope(angle,height)+clearance)
            row.append(Vector((math.cos(angle)*radius,
                               center_y+math.sin(angle)*radius,
                               height)))
        rows.append(row)
    mesh.grid(rows,lambda i,j: ('turbante_osc','lavanda','oro','turbante','turbante_osc',
                                'lavanda','turbante','turbante')[i],
              stiff,cap=[(1,'turbante')])
    for index,size in ((36,.019),(31,.014),(41,.014)):
        angle=angles[index]
        normal=Vector((math.cos(angle),math.sin(angle),.18)).normalized()
        mesh.disc(rows[4][index]+normal*.003,normal,size,'espejo','oro',stiff,sides=12)

    # The red and blue temple clusters and the asymmetric arch remain recognizable
    # at game distance. Their front edge stays behind the nearest part of the face.
    cluster_z=max(base+.080,scalp+.008)
    for i in range(10):
        a=math.tau*i/10
        mesh_center=Vector((math.cos(a)*.073, center_y+.034+math.sin(a)*.063,
                            cluster_z+.016*math.sin(3*a)))
        pompon(mesh,mesh_center,.035+.003*(i%3),COLORS[i%len(COLORS)],stiff)
    for i in range(4):
        a=math.tau*i/4
        pompon(mesh,Vector((.040*math.cos(a),center_y+.035+.040*math.sin(a),cluster_z+.049)),
               .034,COLORS[(i*2+2)%len(COLORS)],stiff)

    arc = catmull([Vector(p) for p in (
        (.028,center_y+.057,cluster_z+.052),(.104,center_y+.092,cluster_z+.081),
        (.155,center_y+.132,cluster_z+.044),(.183,center_y+.156,cluster_z-.028),
        (.183,center_y+.177,cluster_z-.112),(.169,center_y+.185,cluster_z-.187),
    )],10)

    def swing(p):
        return chain_weights('de_cinta_tocado','head',(cluster_z+.006-p.z)/.44,.15)

    if fitted:
        mesh.tube(arc,.006,6,'turbante_osc',swing)
    for i,p in enumerate(arc):
        pompon(mesh,p,.032-.0010*i,COLORS[(2+i*3)%len(COLORS)],swing)
    ribbons=('cinta_rosa','cinta_amarilla','cinta_azul','cinta_lavanda','menta')
    if fitted:
        shell = surface(bpy.data.objects['Pelo_short'])
        for side, anchor in ((1,4),(-1,20)):
            for j in range(3):
                start = rows[4][anchor+j*side].lerp(rows[3][anchor+j*side],.5)
                points = []
                for t in np.linspace(0,1,17):
                    z = start.z-(.19+j*.019)*t
                    x = start.x*(1-.38*t)+side*.009*math.sin(t*3.6+j)*t
                    hit, _, _, _ = shell.ray_cast(Vector((x,.38,z)),Vector((0,-1,0)),.29)
                    y = hit.y+.014+j*.002 if hit is not None else center_y+.086+.028*t
                    y = start.y+(y-start.y)*min(1,t*6)
                    points.append(Vector((x,y,z)))
                cinta(mesh,points,.014,ribbons[j+int(side>0)],
                      lambda p: chain_weights('de_cinta_tocado','head',
                                              (start.z-p.z)/.40,.18),twist=.085)
    else:
        tails = ((arc[-1]+Vector((0,0,-.012)),1,5), (Vector((-.098,center_y+.090,base+.035)),-1,3))
        for anchor,side,count in tails:
            for j in range(count):
                length=.195+j*.025
                points=[anchor+Vector((side*(.010*j+.034*t)+.008*math.sin(t*6+j),
                                       .074*t+(j-1)*.004,-length*t))
                        for t in np.linspace(0,1,10)]
                cinta(mesh,points,.017,ribbons[j],swing,twist=.33+j*.09)

    result=mesh.object(NODE,arm)
    result.data.materials.append(original.data.materials[0])
    for key in original.keys():
        result[key]=original[key]
    return result


def joint_names(document):
    return [document['nodes'][i]['name'] for i in document['skins'][0]['joints']]


def replace_head(base_path, modeled_path, destination):
    """Merge the modeled piece and its buffers into the live catalog, preserving the other seven."""
    base_doc,base_buffer=read(base_path)
    modeled,modeled_buffer=read(modeled_path)
    payload=bytearray(base_buffer)
    old_node=next(n for n in base_doc['nodes'] if n['name']==NODE)
    new_node=next(n for n in modeled['nodes'] if n['name']==NODE)
    mesh=base_doc['meshes'][old_node['mesh']]
    source=modeled['meshes'][new_node['mesh']]['primitives']
    material,={p['material'] for p in mesh['primitives']}
    target_joints=joint_names(base_doc)
    remap=np.array([target_joints.index(name) for name in joint_names(modeled)],dtype='u1')
    primitives=[]
    for part in source:
        indices=access(modeled,modeled_buffer,part['indices']).ravel()
        attrs={}
        for label,accessor_id in part['attributes'].items():
            value=access(modeled,modeled_buffer,accessor_id)
            if label=='JOINTS_0':
                value=remap[value]
            kind=modeled['accessors'][accessor_id]['type']
            attrs[label]=add_array(base_doc,payload,value,kind,label)
        primitives.append({'attributes':attrs,'material':material,
                           'indices':add_array(base_doc,payload,indices,'SCALAR')})
    mesh['primitives']=primitives
    payload.extend(b'\0'*(-len(payload)%4))
    base_doc['buffers'][0]['byteLength']=len(payload)
    glb(destination,base_doc,payload)


def export(path, arm, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in (arm,*objects):
        obj.select_set(True)
    bpy.context.view_layer.objects.active=arm
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
                              export_animations=False,
                              export_extras=True,export_def_bones=False,export_yup=True)


def rebuild(key, output, previews):
    bpy.ops.wm.open_mainfile(filepath=str(DESIGNS/f'{key}.blend'))
    arm=next(obj for obj in bpy.context.scene.objects if obj.type=='ARMATURE')
    old=bpy.data.objects[NODE]
    arm.data.pose_position='REST'
    bpy.context.view_layer.update()
    new=crown(arm,old)
    bpy.data.objects.remove(old,do_unlink=True)
    new.name=NODE
    arm.data.pose_position='POSE'
    bpy.context.view_layer.update()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(output/f'{key}.blend'),compress=True,copy=True)
    with tempfile.TemporaryDirectory(dir=output) as workspace:
        head_path=Path(workspace)/'corona.glb'
        export(head_path,arm,[new])
        replace_head(SETS/f'{key}.glb',head_path,output/f'{key}-piezas.glb')
        if previews:
            preview=output/'vestidos'
            preview.mkdir(exist_ok=True)
            replace_head(PREVIEWS/f'{key}.glb',head_path,preview/f'{key}.glb')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--solo',choices=HEROES)
    parser.add_argument('--destino',type=Path,default=OUT)
    parser.add_argument('--sin-vistas',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    args.destino.mkdir(parents=True,exist_ok=True)
    for key in (args.solo,) if args.solo else HEROES:
        rebuild(key,args.destino,not args.sin_vistas)


if __name__=='__main__':
    main()
