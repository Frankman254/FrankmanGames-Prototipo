# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
"""Remodelado modular de la biblioteca de interiores original de FrankmanGames."""
import json
import math
import random
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2]/'work'/'interiores_detalle'
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parents[2]
TAU = math.tau
rng = random.Random(260306)

def srgb(c):
    v = [int(c[i:i+2], 16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)

COLORS = {
    "tablas":"a7805e", "losa":"b8a889", "revoque":"d1bf98", "piedra":"ae9780",
    "nogal":"aa8057", "laton":"c8a971", "hierro":"737778", "barro":"be8666",
    "tela":"bb8260", "manta":"6f9eaa", "lino":"ded1ae", "luz":"ffcc86",
    "techo":"689287",
}
MICRO = {}

def material(kind):
    name = "Interior · "+kind
    match = bpy.data.materials.get(name)
    if match:
        return match
    m=bpy.data.materials.new(name);m.use_nodes=True
    m.diffuse_color=(*srgb(COLORS[kind]),1)
    nodes=m.node_tree.nodes; links=m.node_tree.links
    bs=nodes.get("Principled BSDF")
    attr=nodes.new("ShaderNodeVertexColor");attr.layer_name="Tono"
    mix=nodes.new("ShaderNodeMixRGB");mix.blend_type="MULTIPLY";mix.inputs[0].default_value=1
    mix.inputs[2].default_value=m.diffuse_color
    links.new(attr.outputs["Color"],mix.inputs[1]);links.new(mix.outputs["Color"],bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value=.63 if kind in ("hierro","laton") else .88
    if kind in ("laton","hierro"):
        bs.inputs["Metallic"].default_value=.55
    if kind=="luz":
        bs.inputs["Emission Color"].default_value=(1,.56,.26,1)
        bs.inputs["Emission Strength"].default_value=.73
    else:
        family = "fibra" if kind in ("tablas","nogal") else "trama" if kind in ("tela","lino","manta") else "mineral"
        if family not in MICRO:
            g=np.arange(512,dtype=np.float32)*TAU/512
            x,y=np.meshgrid(g,g)
            if family=="fibra":
                h=.60*np.sin(y*52+1.5*np.sin(x*2+y*3))+.12*np.cos(y*69-x*2)
            elif family=="trama":
                h=.27*np.cos(x*81)+.24*np.cos(y*67)
            else:
                h=.4*np.sin(27*x+31*y+.6*np.sin(5*x))+.20*np.cos(44*x-29*y)
            dy,dx=np.gradient(h);a=np.ones((512,512,4),dtype=np.float32)
            a[:,:,0]=.5+dx*.29;a[:,:,1]=.5+dy*.29
            a[:,:,2]=.5+.5*np.sqrt(np.clip(1-(2*(a[:,:,0]-.5))**2-(2*(a[:,:,1]-.5))**2,0,1))
            im=bpy.data.images.new("Interior "+family,512,512,alpha=False)
            im.colorspace_settings.name="Non-Color";im.pixels.foreach_set(a.ravel())
            im.filepath_raw=str(OUT/f"{family}_normal.png");im.file_format='PNG';im.save();im.pack()
            MICRO[family]=im
        img=nodes.new("ShaderNodeTexImage");img.image=MICRO[family]
        nm=nodes.new("ShaderNodeNormalMap");nm.inputs["Strength"].default_value=.58
        links.new(img.outputs["Color"],nm.inputs["Color"]);links.new(nm.outputs["Normal"],bs.inputs["Normal"])
    return m

class Piece:
    def __init__(self,name,kind):
        self.name=name;self.kind=kind;self.v=[];self.f=[];self.tint=[]

    def face(self,indices,tone=1):
        self.f.append(tuple(indices))
        self.tint.append((tone,tone,tone) if isinstance(tone,(int,float)) else tone)

    def rings(self,sections,tone=1,caps=True):
        count=len(sections[0]);start=len(self.v)
        self.v.extend(v for ring in sections for v in ring)
        if caps:self.face(range(start+count-1,start-1,-1),tone)
        for i in range(len(sections)-1):
            j=start+i*count
            for k in range(count):
                m=(k+1)%count
                self.face((j+k,j+m,j+m+count,j+k+count),tone)
        if caps:self.face(range(start+(len(sections)-1)*count,start+len(sections)*count),tone)

    def slab(self,center,extent,r=.04,tone=1):
        x,y,z=center;w,d,h=(a/2 for a in extent)
        r=min(r,w*.28,d*.28,h*.7)
        c=[(-w+r,-d),(w-r,-d),(w,-d+r),(w,d-r),(w-r,d),(-w+r,d),(-w,d-r),(-w,-d+r)]
        self.rings([[(x+a*f,y+b*f,z+h*k) for a,b in c] for k,f in [(-1,.965),(.62,1),(1,.978)]],tone)

    def lathe(self,x,y,z,profile,n=12,tone=1,warp=.0):
        self.rings([[(x+rad*(1+warp*math.sin(3*a))*math.cos(a),y+rad*(1+warp*math.sin(3*a))*math.sin(a),z+h)
                     for a in np.arange(n)*TAU/n] for h,rad in profile],tone)

    def rod(self,a,b,r1,r2,n=9,tone=1):
        a,b=Vector(a),Vector(b); axis=(b-a).normalized()
        d=axis.cross(Vector((0,0,1)) if abs(axis.z)<.97 else Vector((0,1,0))).normalized()
        e=axis.cross(d).normalized()
        self.rings([[tuple(p+r*(d*math.cos(t)+e*math.sin(t))) for t in np.arange(n)*TAU/n]
                    for p,r in [(a,r1),(b,r2)]],tone)

    def oval(self,c,r,n=12,rows=5,tone=1):
        self.rings([[(c[0]+r[0]*math.cos(k)*math.cos(t),c[1]+r[1]*math.cos(k)*math.sin(t),c[2]+r[2]*math.sin(k))
                     for t in np.arange(n)*TAU/n] for k in np.linspace(-1.52,1.52,rows)],tone)

    def flat(self,points,tone):
        start=len(self.v);self.v.extend(points);self.face(range(start,len(self.v)),tone)

    def import_geometry(self,ob,bevel):
        bm=bmesh.new();bm.from_mesh(ob.data)
        if bevel:
            bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00007)
            bmesh.ops.dissolve_limit(bm,angle_limit=.018,verts=bm.verts[:],edges=bm.edges[:])
            sharp=[e for e in bm.edges if e.is_manifold and e.calc_face_angle(0)>.52]
            if sharp:
                bmesh.ops.bevel(bm,geom=sharp,offset=bevel,offset_type='OFFSET',affect='EDGES',segments=2,profile=.56,clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.verts.index_update()
        self.v.extend(tuple(v.co) for v in bm.verts)
        for face in bm.faces:
            k=face.calc_center_median()
            self.face((v.index for v in face.verts),.965+.035*math.cos(3.12*k.x+4.23*k.y+.83*k.z))
        bm.free()

    def object(self):
        m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],self.f);m.update()
        uv=m.uv_layers.new(name="UVMap")
        attr=m.color_attributes.new(name="Tono",type='FLOAT_COLOR',domain='CORNER')
        for poly,tone in zip(m.polygons,self.tint):
            axis=max(range(3),key=lambda k:abs(poly.normal[k]))
            span=[k for k in range(3) if k!=axis]
            scale=UVS.get(self.name,1.2)
            for i in poly.loop_indices:
                x=m.vertices[m.loops[i].vertex_index].co
                uv.data[i].uv=(x[span[0]]/scale,x[span[1]]/scale)
                f=.955+.045*math.cos(x.x*7.8+x.y*11.4+x.z*6.3)
                attr.data[i].color=(*(max(.46,min(1,a*f)) for a in tone),1)
        m.color_attributes.active_color=attr
        m.materials.append(material(self.kind))
        bm=bmesh.new();bm.from_mesh(m)
        if self.name not in FLOORS:
            bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if any(e.is_manifold for e in f.edges)])
        bm.to_mesh(m);bm.free()
        ob=bpy.data.objects.new(self.name,m);bpy.context.scene.collection.objects.link(ob)
        return ob

UVS={'casa_suelo':2,'casa_paredes':3,'casa_vigas':1.5,'hogar_alfombra':1.2,'hogar_cenefa':.6,
     'salon_suelo':3,'salon_paredes':3,'salon_piedra':2,'salon_alfombra':1.8,'salon_cenefa':1,
     'salon_estandartes':.9,'banco_suelo':3,'banco_paredes':2,'banco_alfombra':1.7,'banco_muros':2,
     'taller_alfombra':1.2,'taller_fragua':1.5,'taller_toneles':.7}

def open_shelf(p,x,y,w,d,h):
    for a in (-1,1):
        p.slab((x+a*(w*.5-.049),y,h*.5),(.098,d,h),.023,.89)
    for z in (.104,h*.29,h*.56,h*.80,h-.063):
        p.slab((x,y,z),(w,d,.11),.033,.99)
        p.slab((x,y-d*.49,z+.031),(w-.04,.05,.078),.013,.87)
    p.slab((x,y+d*.45,h*.48),(w*.95,.061,h*.94),.024,.74)
    for j in range(4):
        for i in range(4):
            xx=x+(i-1.5)*w*.145
            if (j+i)%3==1:
                p.slab((xx,y-.1,.2+j*h*.20),(w*.13,d*.5,.16),.018,(.90,.81,.71))
                p.slab((xx,y-.1,.286+j*h*.20),(w*.14,d*.52,.032),.012,1)
    for k in (-1,1):
        p.slab((x+k*(w*.5-.049),y,h-.13),(.14,d+.015,.12),.023,.94)

def framed(p,center,width,height,face,tone=(.97,.86,.75)):
    # Aro de cuatro piezas; deja la superficie interior a fondo para que el relieve lea bajo luz lateral.
    x,y,z=center
    for s in (-1,1):
        if face=='y':
            p.slab((x+s*width*.5,y,z),(.076,.057,height),.014,tone)
            p.slab((x,y,z+s*height*.5),(width,.057,.085),.015,tone)
        else:
            p.slab((x,y+s*width*.5,z),(.057,.076,height),.014,tone)
            p.slab((x,y,z+s*height*.5),(.057,width,.085),.015,tone)

def textile(p,lo,hi,vertical=False):
    x0,y0,z0=lo;x1,y1,z1=hi
    nx=14;ny=7
    start=len(p.v)
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx,j/ny
            x=x0+u*(x1-x0)
            wave=math.sin(u*TAU*3.7+.23*math.cos(v*TAU))*.5+.5
            if vertical:
                y=y0+.015+(y1-y0+.07)*(.12+.78*wave)
                z=z1-(z1-z0)*v+.06*(v**8)*math.sin(u*TAU*2)
            else:
                y=y0+v*(y1-y0)
                z=z0+(z1-z0)*(.62+.21*wave+.13*math.cos(v*TAU)*math.cos(u*TAU))
            p.v.append((x,y,z))
    shell_size=(nx+1)*(ny+1)
    if vertical:
        p.v.extend((x,y+.022,z) for x,y,z in p.v[start:start+shell_size])
    for j in range(ny):
        for i in range(nx):
            k=start+j*(nx+1)+i
            ids=(k,k+1,k+nx+2,k+nx+1)
            tone=.99 if i in (0,nx-1) or j in (0,ny-1) else .93+.055*math.sin(i*2.1)
            p.face(ids,tone)
            if vertical:p.face((v+shell_size for v in ids[::-1]),tone)
    if vertical:
        edges=[]
        for i in range(nx):
            edges += [(start+i,start+i+1),(start+ny*(nx+1)+i,start+ny*(nx+1)+i+1)]
        for j in range(ny):
            start_row=start+j*(nx+1)
            edges += [(start_row,start_row+nx+1),(start_row+nx,start_row+nx+nx+1)]
        for a,b in edges:
            p.face((a,b,b+shell_size,a+shell_size),.92)
        return
    # Orilla dentro de la huella del tejido.
    for y in (y0+.043,y1-.043):
        p.slab(((x0+x1)/2,y,z0+(z1-z0)*.61),(x1-x0,.051,max(.008,(z1-z0)*.59)),.008,(1,.91,.83))
    for i in range(19):
        x=x0+(i+.5)*(x1-x0)/19
        for y in (y0+.013,y1-.013):
            p.rod((x,y,z0+.017),(x+.017,y+(.041 if y<y1-.03 else -.041),z0+.021),.008,.005,4,.94)

def floor_surface(p,x0,y0,x1,y1,z,tint):
    b=min(.047,(x1-x0)*.25,(y1-y0)*.25)
    outer=[(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0)]
    top=[(x0+b,y0+b,z),(x1-b,y0+b,z),(x1-b,y1-b,z),(x0+b,y1-b,z)]
    off=len(p.v)
    p.v.extend(outer+top)
    p.face(range(off+4,off+8),tint)
    for i in range(4):
        j=(i+1)%4
        p.face((off+i,off+j,off+j+4,off+i+4),tint)

def floor(p,w,d,wood=False):
    # Sótano del piso a cota 0; el relieve visible mide menos de 15 mm.
    p.flat([(0,0,0),(w,0,0),(w,d,0),(0,d,0)],(.79,.75,.67))
    stride=.43 if wood else 1.08
    length=3.18 if wood else 1.58
    rows=math.ceil(d/stride)
    for row in range(rows):
        y0=row*stride;y1=min(d,(row+1)*stride)
        offset=(row%3)*length*.31
        edges=sorted([0,w]+[k*length+offset for k in range(30) if .21<k*length+offset<w-.21])
        for a,b in zip(edges,edges[1:]):
            if b-a<.05:continue
            t=rng.uniform(.82,1.05)
            tint=(t,t*(.956+.048*rng.random()),t*(.90+.125*rng.random()))
            z=.006+(.003*math.sin(row*3+a))
            if wood:
                # Costados de tabla, clavos contienen su propia lectura geométrica a corta distancia.
                floor_surface(p,a+.006,y0+.004,b-.006,y1-.004,z+.006,tint)
                if b-a>1.3 and row%3==0:
                    for xx in (a+.08,b-.08):
                        yy=(y0+y1)*.5
                        p.flat([(xx-.018,yy,.016),(xx,yy-.018,.016),(xx+.018,yy,.016),(xx,yy+.018,.016)],.72)
            else:
                floor_surface(p,a+.012,y0+.011,b-.012,y1-.011,z+.006,tint)
        if not wood and row%3==1:
            for x in np.linspace(.45,w-.45,10):
                y=(y0+y1)*.5
                p.flat([(x-.034,y,.014),(x,y-.031,.014),(x+.036,y,.014),(x,y+.043,.014)],(.91,.84,.70))

def trim(p,w,d,h,accent):
    for z,hh,depth in ((.27,.34,.049),(.88,.095,.066),(h-.32,.22,.063),(h-.08,.09,.047)):
        tint=accent if z<1 else (.99,.96,.88)
        p.slab((w*.5,d-.35,z),(w-.61,depth,hh),.016,tint)
        p.slab((.35,d*.51,z),(depth,d-.54,hh),.016,tint)
        p.slab((w-.35,d*.51,z),(depth,d-.54,hh),.016,tint)
    amount=math.ceil(w/2.1)
    for i in range(amount):
        x=(i+.50)*w/amount
        # Piezas enrasadas por debajo de cada vano.
        p.slab((x,d-.349,.56),(w/amount-.14,.042,.29),.023,accent)
        if i%2==0 and d>13:
            p.slab((x,d-.385,h*.54),(.14,.109,h*.60),.028,(.91,.83,.74))

FLOORS={'casa_suelo': (14,12,True), 'banco_suelo':(20,16,False),'salon_suelo':(24,22,False)}
GROUPS={
    'banco':['banco_suelo','banco_paredes','banco_estantes','banco_mostrador','banco_laton_int',
             'banco_alfombra','banco_alfombra_borde','banco_lamparas'],
    'hogar':['casa_suelo','casa_paredes','casa_vigas','casa_ventanas','hogar_madera','hogar_barro',
             'hogar_alfombra','hogar_cenefa','hogar_manta','hogar_almohada','hogar_lampara'],
    'taller':['casa_suelo','casa_paredes','casa_vigas','casa_ventanas','taller_madera','taller_alfombra','taller_hierro',
              'taller_toneles','taller_fragua','taller_brasas'],
    'salon':['salon_suelo','salon_paredes','salon_piedra','salon_alfombra','salon_cenefa',
             'salon_estandartes','salon_dorado','salon_brasas'],
    'fachada':['banco_muros','banco_techo','banco_laton','banco_puerta'],
}
def theme(n):
    if n in FLOORS:return "tablas" if n=='casa_suelo' else "losa"
    if n=='casa_paredes':return "revoque"
    if n=='banco_techo':return "techo"
    if any(k in n for k in ("_paredes","_piedra","_muros","_fragua")):return "piedra"
    if any(k in n for k in ("_lampara","_ventanas","_brasas")):return "luz"
    if n=='hogar_manta':return "manta"
    if n=='hogar_almohada':return "lino"
    if n=='hogar_barro':return "barro"
    if n=='banco_alfombra_borde' or any(k in n for k in ("laton","dorado")):return "laton"
    if "hierro" in n:return "hierro"
    if any(k in n for k in ("alfombra","cenefa","estandartes")):return "tela"
    return "nogal"

def build(p,bounds):
    n=p.name;lo,hi=bounds
    if n in FLOORS:
        return floor(p,*FLOORS[n])
    if n=='banco_estantes':
        # Dos cuerpos longitudinales: rote las caras nuevas en el mismo hueco de los estantes originales.
        for x,sgn in ((.9,1),(19.1,-1)):
            start=len(p.v)
            open_shelf(p,0,0,4.34,.88,2.20)
            p.v[start:]=[(x-sgn*y,13+sgn*u,z) for u,y,z in p.v[start:]]
    elif n=='casa_paredes':
        trim(p,14,12,4,(.64,.87,.84))
    elif n=='banco_paredes':
        trim(p,20,16,5,(.90,.78,.59))
        for x,y in ((4,3.5),(16,3.5),(3,9)):
            p.slab((x,y,.39),(.91,.91,.28),.105,(.98,.88,.75))
            for s in (-1,1):
                p.slab((x+s*.4,y,2.52),(.053,.36,3.64),.034,(.92,.85,.80))
    elif n=='salon_paredes':
        trim(p,24,22,7,(.91,.66,.62))
        for x in (3.2,10,14,20.8):
            for j in range(5):
                p.slab((x,21.638,1.04+j*.80),(.54,.184,.73),.081,(.98,.80,.75))
    elif n=='casa_vigas':
        for x in (5.25,8.75):
            framed(p,(x,11.54,2.30),1.07,1.29,'y')
            p.slab((x,11.48,1.61),(1.42,.30,.105),.039,1)
            p.slab((x,11.53,2.26),(1.1,.053,.09),.02,.91)
            p.slab((x,11.53,2.31),(.09,.053,1.29),.018,.92)
    elif n=='casa_ventanas':
        for x in (5.25,8.75):
            for i in range(4):
                p.slab((x+(i-1.5)*.221,11.586,2.31),(.21,.023,1.16),.009,(1,.89+.025*i,.67+.065*i))
    elif n=='banco_mostrador':
        for x in (6,8,10,12,14):
            framed(p,(x,10.441,.667),1.48,.835,'y')
            p.slab((x,10.413,.67),(.29,.033,.256),.035,(.98,.875,.73))
        p.slab((10,10.432,1.335),(10.18,.123,.091),.025,1)
    elif n=='banco_laton_int':
        for x in (6,7,8,12,13,14):
            p.lathe(x,10.8,1.41,[(0,.071),(.091,.047),(.39,.033),(.76,.056),(.93,.042),(1.21,.052),(1.25,.071)],8,.99)
        for x in (.9,19.1):
            s=1 if x<10 else -1
            for y in (11.5,13,14.5):
                p.rod((x+s*.46,y,1.31),(x+s*.511,y,1.31),.115,.112,12,.83)
                p.rod((x+s*.51,y,1.31),(x+s*.55,y,1.31),.096,.091,12,1)
    elif n=='banco_laton':
        for x in (-3,3):
            for h in (.19,.39,3.45,3.69):
                p.lathe(x,-3.3,h,[(0,.236),(.048,.34),(.095,.302),(.13,.228)],12,.92)
        p.rod((0,-3.39,3.30),(0,-3.45,3.30),.336,.306,20,1)
        for i in range(8):
            a=i*TAU/8
            p.rod((.135*math.cos(a),-3.45,3.3+.135*math.sin(a)),(.281*math.cos(a),-3.45,3.3+.281*math.sin(a)),.022,.024,5,.79)
    elif n=='banco_techo':
        for s in (-1,1):
            for i in range(14):
                x=(i-6.5)*.59
                p.rod((x,s*3.355,4.29),(x,s*2.542,5.08),.067,.057,8,(.86,.98,.96))
            p.slab((0,s*3.375,4.17),(8.75,.09,.123),.037,1)
    elif n=='banco_muros':
        for x in (-2.36,2.36):
            framed(p,(x,-3.018,2.03),1.04,1.41,'y',(.92,.79,.67))
            p.slab((x,-3.11,1.29),(1.31,.24,.144),.041,1)
            p.slab((x,-3.056,2.02),(.97,.132,1.27),.071,(.63,.69,.68))
        for z in (.36,.93,3.92):
            p.slab((0,-3.02,z),(7.97,.129,.204),.046,(1,.93,.83))
    elif n in ('banco_puerta','banco_salida','salida'):
        width=min(abs(lo[0]),hi[0])*1.28
        for side in (-1,1):
            for x in (-width*.235,width*.235):
                framed(p,(x,side*.076,1.52),width*.42,.81,'y')
                framed(p,(x,side*.075,.64),width*.42,.52,'y',(.93,.82,.69))
            for x in (-.19,.19):
                p.rod((x,side*.078,1.19),(x,side*.138,1.19),.062,.079,9,1)
                p.rod((x,side*.138,1.11),(x,side*.138,1.28),.023,.023,7,.90)
    elif n=='hogar_madera':
        # Cabecero tallado y husillos de las patas, dentro de los bloqueos existentes.
        framed(p,(2.2,10.86,1.05),2.41,.54,'y')
        for x in (1.08,3.32):
            p.lathe(x,8.24,.03,[(0,.095),(.08,.09),(.21,.073),(.31,.134),(.41,.107),(.52,.074)],10,.98)
            p.lathe(x,10.94,.82,[(0,.094),(.42,.091),(.55,.129),(.62,.075)],10,.94)
        for x in (6,8):
            for y in (6.1,7.1):
                p.lathe(x,y,0,[(0,.081),(.08,.094),(.32,.073),(.59,.114),(.69,.084),(.74,.11)],9,.94)
        for x in (5,9):
            p.lathe(x,6.60,.487,[(0,.236),(.046,.297),(.075,.277),(.087,.25)],14,1)
    elif n=='hogar_barro':
        for x in (10.67,12.33):
            for z in (.76,1.60):
                p.lathe(x,10.55,z,[(0,.104),(.05,.149),(.159,.217),(.258,.208),(.335,.126),(.45,.099),(.47,.135),
                                   (.504,.141),(.504,.112),(.449,.088),(.387,.073)],14,.99,.039)
                for h,r in ((.143,.213),(.213,.221),(.289,.180)):
                    p.lathe(x,10.55,z+h,[(0,r),(.022,r+.006),(.034,r-.009)],14,(1,.89,.77))
    elif n=='hogar_almohada':
        p.oval((2.2,10.45,.659),(.763,.304,.133),20,7,1)
        for s in (-1,1):
            p.rod((1.48,10.45+s*.23,.642),(2.93,10.45+s*.23,.642),.014,.014,6,(1,.95,.89))
    elif n in ('banco_alfombra','hogar_alfombra','hogar_manta','taller_alfombra'):
        textile(p,lo,hi)
        if 'alfombra' in n:
            for j in range(6):
                x=lo[0]+(hi[0]-lo[0])*(j+.5)/6
                for side in (-1,1):
                    y=lo[1]+(hi[1]-lo[1])*(.18 if side==-1 else .82)
                    z=hi[2]+.001
                    p.flat([(x-.142,y,z),(x,y-.126,z),(x+.142,y,z),(x,y+.126,z)],(.98,.85,.67))
    elif n=='salon_alfombra':
        textile(p,(10.2,1.50,.004),(13.80,17,.037))
    elif n=='salon_estandartes':
        for x in (7,17):
            textile(p,(x-.9,21.59,2.53),(x+.9,21.64,6.19),True)
    elif n in ('hogar_cenefa','salon_cenefa'):
        for z in (lo[2]+.024,hi[2]-.034):
            p.slab(((lo[0]+hi[0])*.5,lo[1]-.013,z),(hi[0]-lo[0],.033,.092),.01,(.98,.88,.67))
    elif n=='salon_piedra':
        for x in (6,18):
            for y in (6,11,16):
                for z,rad in ((.196,.715),(.493,.601),(6.30,.48),(6.49,.59),(6.78,.654)):
                    p.lathe(x,y,z,[(0,rad*.93),(.041,rad),(.108,rad*.98),(.14,rad*.87)],14,(.99,.94,.86))
                for i in range(10):
                    a=i*TAU/10
                    p.rod((x+.474*math.cos(a),y+.474*math.sin(a),.69),(x+.443*math.cos(a),y+.443*math.sin(a),6.31),.044,.033,6,.91)
        for x in range(5,20):
            p.slab((x,17.025,.115),(.84,.089,.124),.025,(1,.92,.78))
    elif n=='salon_dorado':
        framed(p,(12,20.753,2.28),1.23,1.95,'y')
        for x in (11.30,12.70):
            p.lathe(x,20.82,1.47,[(0,.074),(.15,.096),(.34,.067),(.57,.081),(.73,.068),(.94,.103),(1.08,.087)],11,.96)
        for x in (3,21):
            for y in (6,11,16):
                p.lathe(x,y,1.042,[(0,.144),(.061,.211),(.135,.298),(.20,.317),(.226,.299),(.225,.268),(.174,.248),(.096,.087)],16,.96)
    elif n=='taller_madera':
        for x in (3.8,7,10.2):
            framed(p,(x,10.28,.70),.96,.35,'y')
            p.slab((x,10.281,1.003),(1.73,.073,.073),.021,.83)
        for z in (2.04,2.40,2.76):
            p.slab((7,11.5,z),(4.48,.13,.103),.016,(.96,.86,.74))
    elif n=='taller_fragua':
        for i in range(3):
            z=.14+i*.321
            for j in range(5):
                x=1.049+j*.476
                p.slab((x,8.805,z),(.447,.104,.269),.039,(.98,.81,.70))
        for x in (.97,3.03):
            p.rod((x,8.85,1.12),(x,8.85,2.42),.124,.105,9,.82)
        p.slab((2,8.83,2.40),(2.36,.15,.13),.031,.93)
    elif n=='taller_hierro':
        for x in (5.6,6.6,7.6,8.4):
            p.rod((x,11.47,1.94),(x,11.47,2.65),.044,.048,7,.95)
            p.rod((x-.125,11.46,2.65),(x+.126,11.46,2.67),.077,.059,8,.88)
    elif n=='taller_toneles':
        for y in (4.5,6.5):
            for i in range(12):
                a,b=(i+.04)*TAU/12,(i+.96)*TAU/12
                p.rings([[(11.8+rr*math.cos(t),y+rr*math.sin(t),h) for rr,t in [(rad,a),(rad,b),(rad-.026,b),(rad-.026,a)]]
                         for h,rad in [(0,.45),(.29,.525),(.62,.563),(.91,.530),(1.28,.455)]],
                         (.91+.09*rng.random(),.86+.11*rng.random(),.82+.10*rng.random()))
            p.lathe(11.8,y,1.264,[(0,.448),(.031,.453),(.041,.401)],16,.91)
    elif n in ('hogar_lampara','banco_lamparas'):
        for x,y,z in [(7,6.60,.84)] if n=='hogar_lampara' else [(1,14.9,3.34),(19,14.9,3.34),(7,15.5,3.34),(13,15.5,3.34)]:
            r=.131 if n=='hogar_lampara' else .225
            p.lathe(x,y,z,[(0,.59*r),(.059,r),(.099,.93*r),(.248,.66*r),(.328,.56*r),(.36,.41*r)],10,(1,.91,.76))
    elif n in ('salon_brasas','taller_brasas'):
        # La geometría mantiene el lugar de la llama que anima el juego.
        pts=[(x,y,1.22,.18) for x in (3,21) for y in (6,11,16)] if n=='salon_brasas' else [(1.42+i*.29,9.45+(i%3)*.38,1.10,.157) for i in range(5)]
        for x,y,z,r in pts:
            p.lathe(x,y,z,[(0,r*.61),(.052,r),(.108,r*.73),(.213,r*.36),(.293,r*.033)],8,(1,.93,.79),.11)

CLEAN={'banco_estantes','hogar_almohada','hogar_manta','hogar_barro','banco_alfombra','hogar_alfombra',
       'taller_alfombra','salon_estandartes','taller_toneles','hogar_lampara','banco_lamparas','salon_brasas','taller_brasas'}
def main():
    assert (OUT/'laminas/interiores_anime.png').exists()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/models/interiores.glb'))
    old=sorted(bpy.context.scene.objects,key=lambda x:x.name)
    assert len(old)==39
    pieces=[];data={}
    for ob in old:
        coords=np.array([v.co[:] for v in ob.data.vertices])
        bounds=(coords.min(0),coords.max(0))
        p=Piece(ob.name,theme(ob.name))
        if ob.name not in CLEAN and ob.name not in FLOORS:
            bevel=0 if ob.name.endswith('_paredes') else .019 if ob.name in ('salon_piedra','banco_muros','taller_fragua','hogar_madera','banco_mostrador') else .009
            p.import_geometry(ob,bevel)
        build(p,bounds)
        mesh=ob.data
        bpy.data.objects.remove(ob,do_unlink=True)
        if not mesh.users:bpy.data.meshes.remove(mesh)
        obj=p.object();pieces.append(obj)
        obj.data.calc_loop_triangles()
        points=np.array(p.v)
        data[obj.name]=dict(material=p.kind,triangulos=len(obj.data.loop_triangles),min_m=points.min(0).round(5).tolist(),
                            max_m=points.max(0).round(5).tolist(),base_min_m=bounds[0].round(5).tolist(),base_max_m=bounds[1].round(5).tolist())
    (OUT/'geometria.json').write_text(json.dumps({"autor":"FrankmanGames / Codex","licencia":"Arte original del proyecto",
                "grupos":GROUPS,"piezas":data},indent=2,ensure_ascii=False)+'\n')
    bpy.ops.object.select_all(action='DESELECT')
    for p in pieces:p.select_set(True)
    bpy.context.view_layer.objects.active=pieces[0]
    bpy.ops.export_scene.gltf(filepath=str(OUT/'interiores.glb'),export_format='GLB',use_selection=True,
                              export_animations=False,export_vertex_color='ACTIVE',export_normals=True,export_materials='NONE',export_texcoords=True)
    # Presentación editable separada de los nodos que conservan el pivote de exportación.
    scene=bpy.context.scene
    lib=bpy.data.collections.new('Piezas originales · origen de exportación');scene.collection.children.link(lib)
    previews=[]
    for j,(group,names) in enumerate(GROUPS.items()):
        col=bpy.data.collections.new(group.capitalize());scene.collection.children.link(col)
        anchor=(j%3*25,-j//3*24,0)
        for name in names:
            src=bpy.data.objects[name];copy=src.copy();copy.name=f"{group} · {name}";copy.location=anchor
            if name=='banco_puerta':copy.location.y+=-3.08
            col.objects.link(copy);previews.append(copy)
    for ob in pieces:
        scene.collection.objects.unlink(ob);lib.objects.link(ob)
    lib.hide_render=lib.hide_viewport=True
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active;v.shading.color_type='MATERIAL'
                v.region_3d.view_distance=42
                v.region_3d.view_location=(8,6,1.6)
                v.region_3d.view_rotation=Vector((10,-17,16)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'interiores.blend'),copy=True)
main()
