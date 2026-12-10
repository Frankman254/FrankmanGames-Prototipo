"""Pulido del kit base CDX-MAZ-00b, en un directorio de trabajo.

Muros de 1,50 × 3,20 m. Los sillares que cruzan el borde del módulo
conservan cota, color y relieve. La cara suelta ocupa el plano local +X
para dibujar sólo el límite expuesto de cada celda de roca en el juego.
La antorcha conserva el ancla de pared; su copa y mecha miran a +X.

Blender -b --factory-startup --python scripts/blender/mazmorra_pulido.py -- [--bloque]
"""

import argparse
import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import fg
from corotu import export
from mazmorra_base import bake, finish, horizontal_piece, palette
from muelle_iguanera import cable
from naturaleza_suelta import tile_noise
from objetos_azuero import lathe, loft, radial
from validar_objetos_azuero import replace_meshes

ROOT = HERE.parents[1]
OUT = ROOT/'work/codex-cdxmaz00b'
BASELINE = ROOT/'assets/models/mazmorra.glb'
HALF = .75
BOTTOM = -.012
TOP = 3.2
CUP = .22
WICK = .253
REPLACE = {
    'd_muro','d_remate','d_esquina_ext','d_esquina_int',
    'd_antorcha','d_vela','d_velas','d_candelabro',
}
FACADE = 'd_muro_cara'
COURSES = (
    (.405,(-.48,.04,.48)),(.451,(-.18,.30)),(.413,(-.53,-.05,.45)),
    (.389,(-.31,.19,.56)),(.427,(-.56,-.08,.37)),(.374,(-.37,.13,.59)),
    (.434,(-.60,-.15,.42)),(.319,(-.23,.29)),
)


def masonry_face(builder, stone, orient, block):
    """Material across a tile join follows the same stone, with no bevel there."""
    grout = .713
    builder.card(tuple(orient(grout,y,z) for y,z in (
        (-HALF,BOTTOM),(HALF,BOTTOM),(HALF,TOP),(-HALF,TOP),
    )),stone[0])
    low = BOTTOM
    for row,(height,breaks) in enumerate(COURSES):
        high = low+height
        cuts = (-HALF,*breaks,HALF)
        for i,(left,right) in enumerate(zip(cuts,cuts[1:])):
            at_left,at_right = i==0,i==len(cuts)-2
            shared = at_left or at_right
            key = 0 if shared else i
            rng = random.Random(972+row*31+key)
            l = left if at_left else left+rng.uniform(.006,.013)
            r = right if at_right else right-rng.uniform(.007,.015)
            foot = low+rng.uniform(.012,.023)
            top = high-rng.uniform(.009,.019)
            ledge = .742+rng.uniform(.002,.007)
            # The outer and face contours share the exact ends at ±0.75.
            base = ((l,foot),(r,foot),(r,top),(l,top))
            dxl = 0 if at_left else rng.uniform(.019,.048)
            dxr = 0 if at_right else rng.uniform(.020,.041)
            rise = .015 if block else rng.uniform(.012,.028)
            fall = .015 if block else rng.uniform(.011,.027)
            peak = ((l+dxl,foot+rise),(r-dxr,foot+rise),(r-dxr*.67,top-fall),(l+dxl*.72,top-fall))
            outer = [orient(grout if not (at_left and j in (0,3) or at_right and j in (1,2)) else ledge,y,z)
                     for j,(y,z) in enumerate(base)]
            face = [orient(ledge,y,z) for y,z in peak]
            # The contour remains entirely within the footprint. Soften only stone edges.
            for j in range(4):
                if (j==3 and at_left) or (j==1 and at_right):
                    continue
                k=(j+1)%4
                builder.card((outer[j],outer[k],face[k],face[j]),stone[1 if j in (0,1) else 2])
            if block or shared:
                builder.card(face,stone[2 if key%2 else 1])
            else:
                center=tuple(sum(point[axis] for point in face)/4 for axis in range(3))
                dx=orient(.002,0,0)
                center=tuple(a+b for a,b in zip(center,dx))
                for j in range(4):
                    vertices=[builder.bm.verts.new(point) for point in (face[j],face[(j+1)%4],center)]
                    builder._finish(vertices,[builder.bm.faces.new(vertices)],stone[2 if (key+j)%3 else 1],None)
        low=high


def align_on(side):
    def coords(x,y,z):
        match side:
            case 0:
                return (x,y,z)
            case 1:
                return (-y,x,z)
            case 2:
                return (-x,-y,z)
            case _:
                return (y,-x,z)
    return coords


def face_piece(scene, materials, block):
    builder=fg.Builder(FACADE)
    masonry_face(builder,materials['stone'],align_on(0),block)
    return wall_finish(builder,scene)


def solid_wall(name,scene,materials,block):
    builder=fg.Builder(name)
    stone=materials['stone']
    # The legacy volume has one connected shell. Grooves wrap around its perimeter.
    # Tile boundaries remain straight, so they meet adjacent volumes edge to edge.
    rings=[]
    paints=[]
    z=BOTTOM
    for row,(height,_) in enumerate(COURSES):
        depth=.74+(.007 if row%3!=1 else .010)
        grout=.709
        levels=((z,.75 if row==0 else grout),(z+.025,depth),
                (z+height-.022,depth),(z+height,.75 if row==len(COURSES)-1 else grout))
        for level,radius in levels[1 if row else 0:]:
            r=radius
            if name=='d_esquina_ext':
                e=.024
                contour=[(-r+e,-r),(r-e,-r),(r,-r+e),(r,r-e),(r-e,r),(-r+e,r),(-r,r-e),(-r,-r+e)]
            elif name=='d_esquina_int':
                contour=[(-r,-r),(r,-r),(r,-.12),(r-.045,-.08),(.071,-.08),
                         (-.08,.071),(-.08,r-.045),(-.12,r),(-r,r)]
            else:
                contour=[(-r,-r),(r,-r),(r,r),(-r,r)]
            rings.append([(x,y,level) for x,y in contour])
        paints.extend((stone[0],stone[1 if row%2 else 2],stone[1]))
        z+=height
    loft(builder,rings,paints)
    return wall_finish(builder,scene)


def wall_finish(builder,scene):
    """Keep the winding outward even for the open review façade."""
    bmesh.ops.remove_doubles(builder.bm,verts=list(builder.bm.verts),dist=.00002)
    obj=builder.object(scene)
    colors=[tuple(m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value)
            for m in obj.data.materials]
    paint=[colors[face.material_index] for face in obj.data.polygons]
    bake(obj)
    # A loop at either side of a module gets the same periodic grain.
    mesh=obj.data
    attribute=mesh.color_attributes['Patina']
    for face,rgba in zip(mesh.polygons,paint):
        for loop in face.loop_indices:
            coord=mesh.vertices[mesh.loops[loop].vertex_index].co
            x=(coord.x+HALF)/1.5*math.tau
            y=(coord.y+HALF)/1.5*math.tau
            shade=1+.032*math.cos(x*5+y*3+coord.z*22)
            attribute.data[loop].color=tuple(min(1,c*shade) for c in rgba[:3])+(1,)
    return obj


def coping(builder, materials, block):
    # One continuous flagstone surface with edge-to-edge mortar under the crown.
    stone=materials['stone']
    builder.box((0,0,.002),(1.50,1.50,.036),stone[1])
    rim=[(-.75,-.75),(-.06,-.75),(.75,-.75),(.75,-.13),
         (.75,.75),(.32,.75),(-.75,.75),(-.75,.18)]
    ridge=[(x*.57,y*.57,.033+.004*math.cos(j*1.91)) for j,(x,y) in enumerate(rim)]
    for i,(x,y) in enumerate(rim):
        k=(i+1)%len(rim)
        a,b=rim[k]
        builder.card(((x,y,.019),(a,b,.019),ridge[k],ridge[i]),stone[2 if i%3 else 1])
    center=Vector((.04,-.08,.042))
    for i,a in enumerate(ridge):
        vs=[builder.bm.verts.new(pos) for pos in (a,ridge[(i+1)%len(ridge)],center)]
        builder._finish(vs,[builder.bm.faces.new(vs)],stone[1 if i%3 else 2],None)


def torch(builder, materials, block):
    iron=materials['iron']
    fire=materials['fire']
    # Hoja de hierro, brazo remachado y un cuenco profundo con carbón y mecha.
    lip=[(.031,-.101,-.099),(.031,-.079,-.147),(.031,.078,-.147),(.031,.101,-.076),
         (.031,.088,.121),(.031,.041,.162),(.031,-.038,.174),(.031,-.089,.092)]
    builder.poly([(0.001,y,z) for _,y,z in lip],lip,iron[0])
    cable(builder,[Vector(point)+Vector((.003,0,0)) for point in lip+[lip[0]]],.0036,iron[2],5)
    path=[(.035,0,-.110),(.082,-.002,-.091),(.151,-.005,-.047),
          (.200,-.003,.023),(.225,0,.100),(.22,0,.155)]
    cable(builder,path,.022,iron[1],7)
    bowl=((.102,.040),(.124,.066),(.170,.083),(.222,.095),(.249,.099),
          (.261,.091),(.252,.079),(.223,.070),(.190,.052))
    lathe(builder,CUP,0,bowl,(iron[0],iron[1],iron[1],iron[0],iron[2],iron[2],iron[1],iron[0]),12,.035,cap=False)
    lathe(builder,CUP,0,((.183,.049),(.195,.053),(.211,.038)),(fire[0],iron[0]),9,.10)
    builder.tube((CUP,0,.207),(CUP,.001,WICK),.010,.006,iron[0],sides=5)
    if block:
        return
    for z in (-.105,.107):
        for y in (-.057,.057):
            builder.tube((.027,y,z),(.049,y,z),.014,.010,iron[2],sides=6)
    for i in range(7):
        angle=i*math.tau/7
        x,y=math.cos(angle),math.sin(angle)
        cable(builder,[Vector((CUP+r*x,r*y,z)) for z,r in ((.132,.069),(.183,.087),(.223,.095))],
              .0049,iron[2 if i%3 else 3],4)
        builder.blob((CUP+.044*x,.044*y,.213),(.013,.012,.010),fire[0 if i%2 else 1],subdiv=1)


def candle(builder,materials,x,y,base,r,h,rng,block,small=False):
    wax,iron,fire=(materials[k] for k in ('wax','iron','fire'))
    lip=base+h
    shift=rng.uniform(-.16,.17)
    profile=((.0,.76),(.05,.96),(.21,1),(.66,.93),(.88,.86),(1,.92),
             (1.014,.86),(.985,.74),(.947,.49),(.944,.29))
    rings=radial(x,y,[(r*w,r*w,base+h*z,shift+i*.047) for i,(z,w) in enumerate(profile)],
                 8 if block or small else 12,.105)
    loft(builder,rings,[wax[i] for i in (0,1,1,1,2,4,2,2,0)])
    if not block:
        for i in range(1 if small else 2):
            angle=shift+i*2.076
            start=Vector((x+math.cos(angle)*r*.83,y+math.sin(angle)*r*.83,lip-.015*h))
            middle=Vector((x+math.cos(angle+.12)*r*.9,y+math.sin(angle+.12)*r*.9,lip-h*.24))
            end=Vector((x+math.cos(angle+.28)*r*.98,y+math.sin(angle+.28)*r*.98,lip-h*rng.uniform(.38,.66)))
            cable(builder,[start,middle,end],r*.116,wax[4],4)
    wick_h=lip+.009
    builder.tube((x,y,lip-.007),(x+.003,y-.002,wick_h),.005,.003,iron[0],sides=4)
    flame_x=x+.003
    height=rng.uniform(.046,.070)
    flare=[
        (.005,.005,wick_h,0),(.014,.011,wick_h+.012,.11),
        (.012,.009,wick_h+height*.56,.14),(.0011,.001,wick_h+height,.21),
    ]
    fire_rings=radial(flame_x,y-.002,flare,7,.06)
    fire_rings[-1]=[(a+.007,b-.003,c) for a,b,c in fire_rings[-1]]
    loft(builder,fire_rings,[fire[0],fire[2],fire[4]])
    return (flame_x,y-.002,wick_h)


def candles(builder,materials,rng,kind,block):
    iron=materials['iron']
    if kind=='d_vela':
        lathe(builder,0,0,((0,.064),(.011,.083),(.026,.091),(.040,.076),(.034,.056)),
              (iron[0],iron[1],iron[2],iron[1]),12)
        layout=((0,0,.036,.050,.156),)
    elif kind=='d_velas':
        slab=[(-.202,-.105),(-.139,-.193),(.081,-.206),(.207,-.051),
              (.164,.163),(.020,.213),(-.177,.113)]
        stone=materials['stone']
        horizontal_piece(builder,slab,0,.033,stone[0],.008,stone[2])
        layout=((-0.103,.025,.032,.048,.170),(.038,.081,.032,.052,.254),
                (.107,-.060,.032,.046,.196),(-.039,-.097,.032,.039,.128))
    else:
        lay=((.0,.149),(.024,.179),(.058,.121),(.098,.069),(.163,.030),(.392,.022),
             (.453,.045),(.484,.037),(.911,.027),(1.10,.022),(1.15,.051))
        lathe(builder,0,0,lay,[iron[i%3] for i in range(len(lay)-1)],10)
        arms=[]
        for j in range(3):
            angle=j*math.tau/3+.44
            x,y=math.cos(angle),math.sin(angle)
            arm=[(0,0,.86),(x*.108,y*.108,.79),(x*.192,y*.192,.83),
                 (x*.211,y*.211,.929)]
            cable(builder,arm,.016,iron[1],6)
            lathe(builder,x*.211,y*.211,((.922,.033),(.941,.060),(.964,.048)),(iron[0],iron[2]),8)
            arms.append((x*.211,y*.211,.961,.033,.116+.017*j))
        layout=((0,0,1.144,.041,.163),*arms)
    return [candle(builder,materials,*entry,rng,block,small=kind=='d_candelabro') for entry in layout]


def stone_grain(directory):
    """Texture repeats in both axes. Stone joints are already in the mesh."""
    rng=np.random.default_rng(97288)
    edge=512
    y,x=np.mgrid[:edge,:edge]/edge
    waves=tile_noise(rng,x,y,6)
    u=x+.04*waves
    v=y+.03*np.roll(waves,edge//3,axis=0)
    fine=tile_noise(rng,u,v,64)
    grains=tile_noise(rng,u,v,137)
    plates=tile_noise(rng,u,v,17)
    spots=np.maximum(0,.33-tile_noise(rng,x,y,105))**1.4
    value=np.clip(.69+.13*waves+.096*plates+.09*fine+.06*grains-.61*spots,.58,.97)
    rgba=np.stack((value,value*.98,value*.955,np.ones_like(value)),axis=-1)
    image=bpy.data.images.new('Grano neutro de piedra',width=edge,height=edge,alpha=False)
    image.pixels.foreach_set(rgba.astype(np.float32).ravel())
    image.filepath_raw=str(directory/'muro-piedra-micro.png')
    image.file_format='PNG'
    image.save()
    image.pack()
    return image


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bloque',action='store_true')
    parser.add_argument('--destino',type=Path,default=OUT)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    dest=args.destino.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    block=args.bloque
    scene=fg.fresh_scene('Mampostería y luminarias · kit base')
    materials=palette()
    objects=[solid_wall(name,scene,materials,block)
             for name in ('d_muro','d_esquina_ext','d_esquina_int')]
    objects.append(face_piece(scene,materials,block))
    for name,build in (('d_antorcha',torch),('d_remate',coping)):
        builder=fg.Builder(name)
        build(builder,materials,block)
        objects.append(finish(builder,scene))
    anchors={}
    for i,name in enumerate(('d_vela','d_velas','d_candelabro')):
        builder=fg.Builder(name)
        anchors[name]=candles(builder,materials,random.Random(55221+i),name,block)
        objects.append(finish(builder,scene))
    patch=dest/('bloque.glb' if block else 'pulido.glb')
    export(objects,patch)
    if block:
        return
    replace_meshes(BASELINE,patch,dest/'mazmorra.glb',REPLACE,(FACADE,))
    grain=stone_grain(dest)
    for obj in (obj for obj in objects if obj.name in {'d_muro','d_remate',FACADE,'d_esquina_ext','d_esquina_int'}):
        obj.data.materials[0]=obj.data.materials[0].copy()
        tree=obj.data.materials[0].node_tree
        slot=tree.nodes.get('Principled BSDF').inputs['Base Color']
        palette_color=slot.links[0].from_socket
        texture=tree.nodes.new('ShaderNodeTexImage')
        texture.image=grain
        mix=tree.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=.75
        tree.links.new(palette_color,mix.inputs[1])
        tree.links.new(texture.outputs['Color'],mix.inputs[2])
        tree.links.new(mix.outputs['Color'],slot)
    (dest/'anclas.json').write_text(json.dumps({
        'ejes':'Blender X, Y, Z; Babylon X, Z, Y',
        'muro':{'cara':FACADE,'normal':[1,0,0],'plano_x':HALF,'altura':TOP,'paso':1.5},
        'antorcha':{'cazoleta':[CUP,0,.249],'mecha':[CUP,.001,WICK],
                    'prueba_llama':[CUP,.001,.274],'frente':[1,0,0]},
        'mechas_de_velas':anchors,
    },indent=2,ensure_ascii=False)+'\n')
    for i,obj in enumerate(objects):
        # El GLB mantiene los orígenes; en el editable, las piezas están en una mesa de revisión.
        obj.location=(2.8*(i%4),2.5*(i//4),0)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/'mazmorra_pulido.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
