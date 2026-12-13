"""CDX-PJ-02 · viste los cuerpos medidos de CDX-PJ-01, con piezas separadas.

Blender -b --factory-startup --python scripts/blender/ajustar_diablica_espeja.py -- [--solo centinela_f]
La exportación es de revisión y sólo escribe en work/codex-cdxpj02/.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from diablica_espejo import Malla, bind, cell_uv, rigid
from personajes_pulidos import SHAPES

ROOT = HERE.parents[1]
OUT = ROOT / 'work/codex-cdxpj02'
BODIES = ROOT / 'work/codex-cdxpj01'
CATALOG = ROOT / 'assets/models/equipo.glb'
LEGACY_FIT = ROOT / 'data/art/ajusteEquipo.json'
PREFIX = 'obj_diablica_espeja_'
SLOTS = ('head', 'chest', 'waist', 'feet', 'hands', 'amulet', 'back', 'staff')
CLIPS = ('Reposo', 'Caminar', 'Correr')
TO_GLTF = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def ease(value):
    value = min(1, max(0, value))
    return value * value * (3 - 2 * value)


def bone_head(arm, name):
    return arm.matrix_world @ arm.data.bones[name].head_local


def geometry(obj):
    return [obj.matrix_world @ v.co for v in obj.data.vertices]


def surface(obj):
    return BVHTree.FromPolygons(geometry(obj), [tuple(p.vertices) for p in obj.data.polygons])


def decorate(obj, material, pattern):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name='UVMap')
    for poly in obj.data.polygons:
        color = cell_uv(pattern(obj.matrix_world @ poly.center))
        for i in poly.loop_indices:
            uv.data[i].uv = color
    for attribute in list(obj.data.color_attributes):
        obj.data.color_attributes.remove(attribute)


def copy_fit(source, material, pattern):
    obj = source.copy()
    obj.data = source.data.copy()
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    decorate(obj, material, pattern)
    return obj


def model(mesh, arm, material):
    obj = mesh.object('adorno', arm)
    obj.data.materials.append(material)
    return obj


def transferred(source, arm, matrix, influence):
    obj = bpy.data.objects.new(source.name + '_ajuste', source.data.copy())
    bpy.context.scene.collection.objects.link(obj)
    groups = {}
    for v in obj.data.vertices:
        v.co = matrix @ v.co
        for bone, weight in influence(v.co).items():
            if bone not in groups:
                groups[bone] = obj.vertex_groups.new(name=bone)
            groups[bone].add([v.index], weight, 'REPLACE')
    obj.data.update()
    bind(obj, arm)
    return obj


def legacy_transform(record):
    x, y, z, w = record['rot']
    gltf = Matrix.LocRotScale(Vector(record['at']), Quaternion((w, x, y, z)), Vector(record['scale']))
    return TO_GLTF.inverted() @ gltf @ TO_GLTF


def tag(obj, slot, label=''):
    name = f'{PREFIX}{slot}'
    obj.name = name + (f'__{label}' if label else '')
    obj['itemId'] = 'diablica_espeja_' + slot
    obj['slot'] = 'weapon' if slot == 'staff' else slot
    return obj


def define_chain(arm, family, parent, points):
    inverse = arm.matrix_world.inverted()
    for i, (start, end) in enumerate(zip(points, points[1:]), 1):
        name = f'{family}_{i}'
        bone = arm.data.edit_bones.new(name)
        bone.head, bone.tail = inverse @ Vector(start), inverse @ Vector(end)
        bone.parent = arm.data.edit_bones[parent]
        parent = name


def add_chains(arm, waist, center_y, height, ribbon_top, bow, grip):
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    define_chain(arm, 'de_falda', 'hips',
                 [(0, center_y, waist-height*f) for f in (0, .30, .62, 1.0)])
    for name, x, direction in (('delanteraL',.035,-1),('delanteraR',-.035,-1),('trasera',0,1)):
        p = Vector((x,center_y+direction*.011,waist))
        define_chain(arm, 'de_alza_'+name, 'de_falda_1',[p,p-Vector((0,0,.12))])
    define_chain(arm, 'de_cinta_tocado', 'head',
                 [ribbon_top + Vector((0, i*.022, -i*.112)) for i in range(4)])
    define_chain(arm, 'de_cinta_lazo', 'hips',
                 [bow + Vector((0, i*.042, -i*.105)) for i in range(4)])
    define_chain(arm, 'de_baston', 'handR', [grip, grip+Vector((0,0,.13))])
    bpy.ops.object.mode_set(mode='OBJECT')


def chain_weights(family, parent, distance, onset):
    if distance <= onset:
        return {parent: 1.0}
    level = min(3, (distance-onset) / (1-onset) * 3.25)
    groups = (parent, *(f'{family}_{i}' for i in range(1, 4)))
    index = min(2, int(level))
    blend = ease(level-index)
    return {groups[index]: 1-blend, groups[index+1]: blend}


def skirt(arm, fitted_shirt, material, waist, center_y, height, campana=False):
    mesh = Malla()
    rays = surface(fitted_shirt)
    sections = 48
    angles = [-math.tau*j/sections for j in range(sections)]

    def belt(angle):
        outward = Vector((math.cos(angle), math.sin(angle), 0))
        origin = Vector((0, center_y, waist))
        hit, _, _, distance = rays.ray_cast(origin+outward*.34, -outward, .34)
        return .34-distance+.010 if hit is not None else .124

    radii = [belt(a) for a in angles]

    def point(angle, t, offset=0, zshift=0):
        ix = (-angle/math.tau*sections) % sections
        i = int(ix)
        first = radii[i]*(1-ix+i)+radii[(i+1) % sections]*(ix-i)
        a, b = math.cos(angle), math.sin(angle)
        if campana:
            # Desarrollo de gajos desde una cintura entallada hasta un bajo de 0,96 m.
            t = max(0, t)
            front = abs(b)**3
            fall = t**1.47*(1-front) + (t+.17*t*(1-t))*front
            # Los laterales de los gajos pasan por dentro de las manos y el bastón.
            opening = ease(t/.08)*(1-ease((t-.38)/.30))
            pleat = (.008*math.cos(angle*8) + .003*math.sin(angle*16))*ease(t/.32)
            radius = first + (.452-first)*fall + pleat + offset - .067*abs(a)**3*opening
            back = .093*max(0, b)**2*ease((t-.64)/.33)
            front_clearance = .019*max(0,-b)**4*ease((t-.62)/.38)
            return Vector((a*radius, center_y+b*radius,
                           waist-height*t+back+front_clearance+zshift))
        side = .122+.220*ease((t-.365)/.30)
        depth = .424+.026*ease((t-.45)/.26)
        peak = 1 / math.hypot(a/side, b/depth)
        opening = min(1, t/.68)
        rounded = math.sin(opening*math.pi/2)**.73
        rounded *= 1-.061*ease((t-.72)/.28)
        folds = .013*math.cos(angle*8)*ease(t/.26)
        front = abs(b)**3
        opening = rounded+(1-rounded)*front*.52*ease(t/.28)
        r = first + (peak-first)*opening + folds + offset
        return Vector((a*r, center_y+b*r, waist-height*t+zshift))

    def weights(p):
        if campana:
            distance = math.hypot(p.x,p.y-center_y)
            rear = max(0,p.y-center_y)/max(.01,distance)
            front = max(0,center_y-p.y)/max(.01,distance)
            lift_shape = (.093*rear**2+.019*front**4)*ease((distance-.29)/.16)
            t = (waist-p.z+lift_shape)/height
            chains = chain_weights('de_falda','hips',t,.025)
            lift = .89*front**1.42*ease((t-.16)/.15)*(1-ease((t-.72)/.23))
            side = ease((p.x+.042)/.084)
            return {**{name: value*(1-lift) for name,value in chains.items()},
                    'de_alza_delanteraL_1': lift*side,
                    'de_alza_delanteraR_1': lift*(1-side)}
        t = (waist-p.z)/height
        level = float(np.interp(t, (.018,.163,.53,.89), (0,1,2,3)))
        chains = chain_weights('de_falda', 'hips', level/3.25, 0)
        dy = p.y-center_y
        side = abs(dy)/max(.001,math.hypot(p.x,dy))
        lift = ease((side-.25)/.45)*ease((t-.04)/.148)
        weights={n:v*(1-lift) for n,v in chains.items()}
        if dy<0:
            u=ease((p.x+.052)/.104)
            weights.update(de_alza_delanteraL_1=lift*u,de_alza_delanteraR_1=lift*(1-u))
        else:
            weights['de_alza_trasera_1']=lift
        return weights

    main = [[point(a,t) for a in angles] for t in np.linspace(0, 1, 19)]
    mesh.grid(main, lambda i,j: 'rosa_claro' if j % 6==2 else ('rosa_osc' if j % 6==5 else 'rosa'), weights)
    underside = [[point(a,1,-.008,-.006) for a in angles],
                 [point(a,.88,-.009) for a in angles]]
    mesh.grid(underside, 'rosa_osc', weights)
    for k in range(8):
        a = -math.tau*k/8
        path = [point(a,t,.004) for t in np.linspace(.21,.96,13)]
        mesh.tube(path,.0034,5,'oro',weights)
        mirror_angle = a-math.tau/16
        normal = (math.cos(mirror_angle),math.sin(mirror_angle),0)
        mesh.disc(point(mirror_angle,.71,.005),normal,.026,'espejo','plata',weights,sides=12)
    for start, end, first, last, color in (
        (.886,.941,.004,.014,'volante_lav'),(.938,.983,.009,.018,'volante_lav'),
        (.975,1.015,.014,.023,'encaje'),
    ):
        rows = [[point(a,t,off,math.sin(a*16)*.006*i/3) for a in angles]
                for i,(t,off) in enumerate(zip(np.linspace(start,end,4),np.linspace(first,last,4)))]
        mesh.grid(rows,color,weights)
    petals = [.38+.066*math.cos(a*8) for a in angles]
    upper = [[point(a,f*t,.009+f*.012) for a,t in zip(angles,petals)] for f in np.linspace(.03,1,10)]
    mesh.grid(upper,lambda i,j:'lavanda' if j%6==2 else 'menta',weights)
    lace = [upper[-1], [point(a,t+.025,.021) for a,t in zip(angles,petals)]]
    mesh.grid(lace,'encaje',weights)
    for i in range(8):
        a = -math.tau*i/8 - math.tau/16
        mesh.disc(point(a,.198,.013),(math.cos(a),math.sin(a),.26),.019,'espejo','rojo',weights)
    belt_rows = [[point(a,0,.003,z) for a in angles] for z in (.025,.019,.007,-.005)]
    mesh.grid(belt_rows,lambda i,j:('oro','menta_osc','lavanda')[i],weights)
    return model(mesh, arm, material)


def cut_conforming(arm, shirt, stockings, shoes, hands, material):
    socks = copy_fit(stockings,material,lambda p: 'medias')
    # The bell covers the upper leg. Keep the stocking and its rounded knee under
    # the hem, without retaining the trouser bridge or its loose fabric in the skirt.
    bm = bmesh.new()
    bm.from_mesh(socks.data)
    cut_world = bone_head(arm,'shinL').z+.044
    cut = socks.matrix_world.inverted() @ Vector((0,0,cut_world))
    seam=bmesh.ops.bisect_plane(bm, geom=[*bm.verts,*bm.edges,*bm.faces],dist=.0001,
                               plane_co=cut,plane_no=(0,0,1),clear_outer=True)
    boundary=[edge for edge in seam['geom_cut'] if isinstance(edge,bmesh.types.BMEdge) and edge.is_boundary]
    bmesh.ops.holes_fill(bm,edges=boundary,sides=0)
    bm.to_mesh(socks.data)
    bm.free()
    world = socks.matrix_world
    inverse = world.inverted()
    for vertex in socks.data.vertices:
        p=world @ vertex.co
        leg=bone_head(arm,'thighL' if p.x>0 else 'thighR')
        taper = 1-.43*ease((p.z-cut_world+.137)/.137)
        p.x=leg.x+(p.x-leg.x)*taper
        p.y=leg.y+(p.y-leg.y)*(.94+.06*taper)
        vertex.co=inverse @ p
    socks.data.update()
    return [
        tag(copy_fit(shirt,material,lambda p: 'blusa'), 'chest'),
        tag(socks,'feet','medias'),
        tag(copy_fit(shoes,material,lambda p: 'zapato'),'feet','zapatos'),
        tag(copy_fit(hands,material,lambda p: 'guante'),'hands'),
    ]


def trims(arm, shirt, material, waist):
    mesh = Malla()
    skin = surface(shirt)
    neck = bone_head(arm,'neck')
    chest = bone_head(arm,'chest')

    def front(x,z,gap=.007):
        p,_,_,_ = skin.ray_cast(Vector((x,-.8,z)),Vector((0,1,0)),1.02)
        return p+Vector((0,-gap,0)) if p is not None else None

    def weight(p):
        blend = ease((p.z-waist-.13)/.15)
        return {'chest': blend, 'spine': 1-blend}

    for side in (-1,1):
        path = [front(side*x,z) for x,z in zip(np.linspace(.060,.105,11),
                                               np.linspace(waist+.035,chest.z+.065,11))]
        path = [p for p in path if p is not None]
        mesh.tube(path,.0045,6,'lavanda',weight)
    for z in np.linspace(waist+.11, min(neck.z-.07,waist+.316),5):
        p = front(0,z,.007)
        if p is not None:
            mesh.disc(p,(0,-1,0),.012,'boton','plata',weight,sides=8)

    choker = Malla()
    y = neck.y-.005
    z = neck.z+.025
    angles = [-math.tau*i/24 for i in range(24)]
    rings = [[Vector((math.cos(a)*rx,y+math.sin(a)*ry,z+dz)) for a in angles]
             for rx,ry,dz in ((.049,.044,.006),(.052,.047,.002),(.053,.047,-.012),(.050,.046,-.017))]
    choker.grid(rings,lambda i,j: ('oro','volante_lav','encaje')[i],rigid('neck'))
    p = front(0,min(neck.z-.04,chest.z+.125),.011)
    if p is not None:
        choker.disc(p,(0,-1,0),.022,'espejo','oro',rigid('chest'),sides=12)
    return [tag(model(mesh,arm,material),'chest','costuras'), tag(model(choker,arm,material),'amulet')]


def shoe_details(arm, material):
    mesh = Malla()
    for side in 'LR':
        p = bone_head(arm,'foot'+side)
        w = rigid('foot'+side)
        path = [Vector((p.x+dx, p.y+y, z)) for dx,y,z in
                ((-.040,-.111,.056),(-.034,-.128,.079),(0,-.133,.088),(.034,-.128,.079),(.040,-.111,.056))]
        mesh.tube(path,.009,7,'lavanda',w)
        mesh.disc(Vector((p.x,p.y-.131,.091)),(0,-.65,.76),.014,'espejo','rosa',w,sides=10)
    return tag(model(mesh,arm,material),'feet','broches')


def cuffs(arm, material):
    mesh = Malla()
    for side in 'LR':
        hand = bone_head(arm,'hand'+side)
        forearm = bone_head(arm,'foreArm'+side)
        sign = 1 if side=='L' else -1
        for x,r,color in ((.011,.043,'lavanda'),(.044,.055,'rosa'),(.074,.046,'menta')):
            p = hand.lerp(forearm,x/(hand-forearm).length)
            angles = [sign*math.tau*i/24 for i in range(24)]
            rings = [[p+Vector((sign*(dx+.005*math.sin(8*a)),math.cos(a)*r*s,math.sin(a)*r*s))
                      for a in angles] for dx,s in ((-.013,.82),(0,1),(.013,.84))]
            mesh.grid(rings,color,rigid('foreArm'+side))
    return tag(model(mesh,arm,material), 'hands','volantes')


def cane(arm, material, grip):
    """Original green and pink spiral, resized around the fingers and with a shorter butt."""
    mesh = Malla()
    weight = rigid('de_baston_1')
    rings = []
    for angle_index in range(85):
        t=angle_index/84
        radius=.012 if t<.94 else .012+.007*ease((t-.94)/.06)
        ring=[grip+Vector((radius*math.cos(a),radius*math.sin(a),-.044+t*.963))
              for a in (math.tau*j/12 for j in range(12))]
        rings.append(ring)
    mesh.grid(rings,lambda i,j:'oro' if i<3 or i>79 else
              ('baston_rosa' if (i//2-j)%12<5 else 'baston_verde'),weight,
              cap=[(0,'oro'),(1,'oro')])
    mesh.disc(grip+Vector((0,0,.914)),(0,0,1),.015,'espejo','oro',weight,sides=12)
    return model(mesh,arm,material)


def make_parts(arm, body, catalog, fit):
    shirt, stockings, shoes, hands = (body[k] for k in ('Ropa','Ropa2','Botas','Mangas'))
    material = catalog[f'{PREFIX}head@head'].data.materials[0]
    hip = bone_head(arm,'hips')
    waist = hip.z+.136
    center_y = hip.y-.018
    height = waist-(bone_head(arm,'shinL').z-.039)

    head_matrix = legacy_transform(fit['head'])
    head = bone_head(arm,'head')
    ribbon_top = Vector((.02,head.y+.107,head.z+.108))
    bow = Vector((0,center_y+.170,waist-.071))
    grip = bone_head(arm,'handR')+Vector((-.061,-.026,-.013))
    add_chains(arm,waist,center_y,height,ribbon_top,bow,grip)

    def head_ribbons(p):
        if p.y < ribbon_top.y-.010:
            return {'head':1.0}
        return chain_weights('de_cinta_tocado','head',(ribbon_top.z-p.z)/.49,.06)

    tocado = transferred(catalog[f'{PREFIX}head@head'],arm,head_matrix,head_ribbons)
    # The original bow is oriented in the hip frame. Anchor the knot against the fitted back.
    bow_matrix = legacy_transform(fit['hips'])
    src = catalog[f'{PREFIX}back@hips']
    sample = [bow_matrix @ v.co for v in src.data.vertices]
    high = max(p.z for p in sample)
    knot = [p for p in sample if abs(p.x)<.065 and p.z>high-.135]
    at = sum(knot,Vector())/max(1,len(knot))
    bow_matrix = Matrix.Translation(bow-at) @ bow_matrix
    back = transferred(src,arm,bow_matrix,
                       lambda p:chain_weights('de_cinta_lazo','hips',(bow.z-p.z)/.49,.10))

    # Position the original handle inside the curled fingers on the right-hand bone.
    staff = cane(arm,material,grip)

    falda = skirt(arm,shirt,material,waist,center_y,height)
    return (cut_conforming(arm,shirt,stockings,shoes,hands,material)
            + trims(arm,shirt,material,waist) + [cuffs(arm,material),shoe_details(arm,material),
               tag(falda,'waist'),tag(tocado,'head'),tag(back,'back'),tag(staff,'staff')])


def use_action(arm, action):
    arm.animation_data.action = action
    if action.slots:
        arm.animation_data.action_slot = action.slots[0]


def animate_cords(arm, actions):
    for track in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(track)
    arm.data.pose_position = 'POSE'
    for clip in actions:
        action = actions[clip]
        use_action(arm,action)
        first,last = map(round,action.frame_range)
        travel = {'Reposo': .24,'Caminar': .61,'Correr': 1.0}.get(clip,0)
        if not travel:
            continue
        for frame in sorted(set(range(first,last+1,2))|{last}):
            bpy.context.scene.frame_set(frame)
            phase = math.tau*(frame-first)/max(1,last-first)
            for family, angles in (('de_falda',(1.0,1.45,1.65)),
                                   ('de_cinta_tocado',(2.6,4.0,5.0)),
                                   ('de_cinta_lazo',(3.2,4.7,5.4))):
                for i,amp in enumerate(angles,1):
                    bone = arm.pose.bones[f'{family}_{i}']
                    bone.rotation_mode = 'QUATERNION'
                    lag = .33*i
                    angle = math.radians(amp)*travel
                    bone.rotation_quaternion = Euler((angle*math.sin(phase-lag),
                                                      angle*.41*math.cos(phase-lag),
                                                      angle*.62*math.sin(2*phase-lag))).to_quaternion()
                    bone.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=bone.name)
            flare = arm.pose.bones['de_falda_1']
            flare.scale = {'Reposo':(1,1,1),'Caminar':(1,1,1.10),'Correr':(1.08,.90,1.42)}[clip]
            flare.keyframe_insert(data_path='scale',frame=frame,group=flare.name)
            hip=arm.pose.bones['hips']
            hip_space=(arm.matrix_world @ hip.matrix @ hip.bone.matrix_local.inverted()
                       @ arm.matrix_world.inverted()).inverted()
            origin=bone_head(arm,'hips')
            for k, panel_name in enumerate(('delanteraL','delanteraR','trasera')):
                panel=arm.pose.bones[f'de_alza_{panel_name}_1']
                lift={'Reposo':0,'Caminar':.09,'Correr':.43}[clip]
                step=.92+.08*math.cos(phase+(math.pi if k==2 else 0)-.4)
                panel.scale=(1,1-lift*step,1+lift*.58*step)
                panel.keyframe_insert(data_path='scale',frame=frame,group=panel.name)
                # Each front gore clears its own knee. The opposite hand keeps its corridor.
                forward=0
                if clip=='Correr' and k<2:
                    knee=hip_space @ arm.matrix_world @ arm.pose.bones['shin'+'LR'[k]].head
                    forward=.33*ease((knee.z-origin.z+.134)/.107)
                rest_axes=(arm.matrix_world @ panel.bone.matrix_local).to_3x3()
                side=(1 if k==0 else -1)*forward*.32
                panel.location=rest_axes.inverted() @ Vector((side,-forward,forward*.13))
                panel.keyframe_insert(data_path='location',frame=frame,group=panel.name)
            staff = arm.pose.bones['de_baston_1']
            staff.rotation_mode = 'QUATERNION'
            staff.rotation_quaternion = Quaternion((1,0,0,0))
            bpy.context.view_layer.update()
            local = (arm.matrix_world @ staff.matrix).to_quaternion().inverted()
            aim = Vector((-.68-.10*travel,.14+.13*math.sin(phase)*travel,.86)).normalized()
            staff.rotation_quaternion = Vector((0,1,0)).rotation_difference(local @ aim)
            staff.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=staff.name)
    use_action(arm,actions['Reposo'])
    bpy.context.scene.frame_set(round(actions['Reposo'].frame_range[0]))


def actor(path, source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False)
    imported = set(bpy.context.scene.objects)-before
    arm = next(o for o in imported if o.type=='ARMATURE')
    arm.data.pose_position = 'REST'
    body = {o.name:o for o in imported if o.type=='MESH'}
    actions = {a.name:a for a in bpy.data.actions}
    bpy.ops.import_scene.gltf(filepath=str(source),merge_vertices=False)
    catalog = {o.name:o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith(PREFIX)}
    sources = set(bpy.context.scene.objects)-imported
    bpy.context.view_layer.update()
    return arm,body,actions,catalog,sources


def export_gear(path, arm, skin, gear):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in (arm,*skin,*gear):
        obj.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
                              export_animation_mode='ACTIONS',export_extras=True,
                              export_def_bones=False,export_yup=True)
    for obj in skin:
        obj.select_set(False)
    pieces = path.with_name(path.stem+'-piezas.glb')
    bpy.ops.export_scene.gltf(filepath=str(pieces),export_format='GLB',use_selection=True,
                              export_animations=False,export_extras=True,
                              export_def_bones=False,export_yup=True)


def run(key, output, source, no_export):
    path = BODIES / SHAPES[key].folder / (key+'.glb')
    arm,body,actions,catalog,sources = actor(path,source)
    fit = json.loads(LEGACY_FIT.read_text())[key]
    gear = make_parts(arm,body,catalog,fit)
    for obj in sources:
        bpy.data.objects.remove(obj,do_unlink=True)
    for obj in gear:
        obj.name = obj.name.removesuffix('.001')
    keep = ('Cara_0','Ojos','Ceja_natural','Pelo_short')
    skin = [body[k] for k in keep]
    for name,obj in body.items():
        obj.hide_render = name not in keep
        if obj.hide_render:
            obj.hide_set(True)
    animate_cords(arm,actions)
    output.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output/f'{key}.blend'),compress=True,copy=True)
    if not no_export:
        export_gear(output/f'{key}.glb',arm,skin,gear)
    print(key,sorted({o['slot'] for o in gear}),flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--solo',choices=[k for k in SHAPES if not SHAPES[k].legacy])
    parser.add_argument('--destino',type=Path,default=OUT)
    parser.add_argument('--catalogo',type=Path,default=CATALOG)
    parser.add_argument('--sin-glb',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    keys = [args.solo] if args.solo else [k for k in SHAPES if not SHAPES[k].legacy]
    for key in keys:
        run(key,args.destino,args.catalogo,args.sin_glb)


if __name__=='__main__':
    main()
