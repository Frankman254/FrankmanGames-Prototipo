"""Plaza navideña de FrankmanGames: mallas originales, atlas y escena editable."""
import json
import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]/'work'/'navidad';ROOT.mkdir(parents=True,exist_ok=True)
BLOCK="--blockout" in sys.argv
TAU=math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
rng=random.Random(7419)

def srgb(s):
    c=[int(s[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in c)

PALETTE={
    "madera":"9a704c","teja":"a95d49","pared":"d5c8a4","nieve":"ecedef","pino":"527c60",
    "barro":"bb8273","metal":"8d8b87","oro":"dab77a","paja":"d5bc7d",
    "pollera_rojo":"c16b63","pollera_verde":"6e9b78","pollera_morado":"9276a0",
    "pollera_marfil":"f0dfbf","pollera_azul":"729da7",
    "luz_roja":"ff9786","luz_ambar":"ffcc7e","luz_azul":"9bd7f5","luz_verde":"a5eeb2",
    "ventana":"f4b87c","papel_rojo":"ec9971","papel_ambar":"f6c981",
}
EMIT=set(("luz_roja","luz_ambar","luz_azul","luz_verde","ventana","papel_rojo","papel_ambar"))
WOOD="madera";SNOW="nieve";WALL="pared";STRAW="paja";CLAY="barro";GREEN="pino";GOLD="oro";IRON="metal"
FLAGS=("pollera_rojo","pollera_verde","pollera_morado","pollera_marfil","pollera_azul")
BULBS=("luz_roja","luz_ambar","luz_azul","luz_verde")
TILES={key:i for i,key in enumerate(k for k in PALETTE if k not in EMIT)}
SIZE=2048
PITCH=512
materials={}

def atlas_images():
    px=np.arange(PITCH,dtype=np.float32)*TAU/PITCH
    x,y=np.meshgrid(px,px)
    cols=np.ones((SIZE,SIZE,4),dtype=np.float32)
    rough=np.ones_like(cols)
    normals=np.ones_like(cols)*.5
    normals[:,:,2:]=1
    for key,idx in TILES.items():
        f=x*4+y*3+.7*np.sin(x*2-y*3)
        grain=np.sin(y*41+.55*np.sin(x*8)+.35*np.cos(x*11+y*8))
        h=.27*np.sin(f)+.18*np.cos(x*13-y*18)+.10*np.sin(x*45+y*37)
        if key in (WOOD,"teja",STRAW):
            h=.39*grain+.12*np.sin(y*61+x*2)+.1*np.cos(f)
        if key.startswith("pollera"):
            a=np.cos(4*x)*np.cos(4*y)
            h=.29*np.cos(a*6)+.11*np.cos(61*x)+.11*np.cos(67*y)
        uv=np.s_[idx//4*PITCH:(idx//4+1)*PITCH,idx%4*PITCH:(idx%4+1)*PITCH,:]
        albedo=np.clip(.91+.105*h,.79,1)
        cols[uv][:,:,:3]=albedo[:,:,None]
        rough[uv][:,:,:3]=(.86+.08*h)[:,:,None]
        dy,dx=np.gradient(h)
        normals[uv][:,:,0]=.5+dx*.29
        normals[uv][:,:,1]=.5+dy*.29
    images=[]
    for key,pixels,is_color in (("color",cols,True),("normal",normals,False),("rugosidad",rough,False)):
        im=bpy.data.images.new("nav_atlas_"+key,SIZE,SIZE,alpha=False)
        im.colorspace_settings.name="sRGB" if is_color else "Non-Color"
        im.pixels.foreach_set(pixels.ravel())
        im.filepath_raw=str(ROOT/f"nav_atlas_{key}.png")
        im.file_format='PNG';im.save();im.pack()
        images.append(im)
    return images

atlases=atlas_images()

def material(key):
    if key in materials:
        return materials[key]
    col=srgb(PALETTE[key])
    m=bpy.data.materials.new("nav_"+key);m.diffuse_color=(*col,1);m.use_nodes=True
    nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*col,1)
    bs.inputs['Roughness'].default_value=.81
    bs.inputs['Metallic'].default_value=.64 if key in (IRON,GOLD) else 0
    if key in EMIT:
        bs.inputs['Emission Color'].default_value=(*col,1)
        bs.inputs['Emission Strength'].default_value=.31 if key in ("ventana","papel_ambar","papel_rojo") else .83
    else:
        vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Pigmento'
        tone=nt.nodes.new('ShaderNodeTexImage');tone.image=atlases[0]
        multiply=nt.nodes.new('ShaderNodeMixRGB');multiply.blend_type='MULTIPLY';multiply.inputs[0].default_value=1
        nt.links.new(vc.outputs['Color'],multiply.inputs[1]);nt.links.new(tone.outputs['Color'],multiply.inputs[2])
        nt.links.new(multiply.outputs['Color'],bs.inputs['Base Color'])
        raw=nt.nodes.new('ShaderNodeTexImage');raw.image=atlases[1]
        normal=nt.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.41
        nt.links.new(raw.outputs['Color'],normal.inputs['Color']);nt.links.new(normal.outputs['Normal'],bs.inputs['Normal'])
        rough=nt.nodes.new('ShaderNodeTexImage');rough.image=atlases[2]
        separate=nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(rough.outputs['Color'],separate.inputs['Color']);nt.links.new(separate.outputs['Green'],bs.inputs['Roughness'])
    materials[key]=m
    return m

class Model:
    def __init__(self,name):
        self.name=name
        self.vertices=[]
        self.faces=[]
        self.style=[]

    def face(self,ids,key,tone=1):
        self.faces.append(tuple(ids));self.style.append((key,tone))

    def shell(self,rings,key,tone=1,caps=True):
        n=len(rings[0]);j=len(self.vertices)
        self.vertices.extend(p for ring in rings for p in ring)
        if caps:
            self.face(range(j+n-1,j-1,-1),key,tone)
        for r in range(len(rings)-1):
            off=j+r*n
            for i in range(n):
                k=(i+1)%n
                self.face((off+i,off+k,off+n+k,off+n+i),key,tone)
        if caps:
            o=j+(len(rings)-1)*n
            self.face(range(o,o+n),key,tone)

    def corners(self,center,size,key,bev=.02,tone=1):
        x,y,z=center;w,d,h=size
        a,b,c=w/2,d/2,h/2
        f=min(bev,a*.44,b*.44,c*.45)
        if bev<.014 or min(size)<.076:
            rim=[(-a,-b),(a,-b),(a,b),(-a,b)]
            heights=[(-c,1),(c,1)]
        else:
            rim=[(-a+f,-b),(a-f,-b),(a,-b+f),(a,b-f),(a-f,b),(-a+f,b),(-a,b-f),(-a,-b+f)]
            heights=[(-c,.97),(c,1)] if min(size)<.25 else [(-c,.97),(c-f,1),(c,.96)]
        self.shell([[(x+px*s,y+py*s,z+dz) for px,py in rim] for dz,s in heights],key,tone)

    def rod(self,a,b,r1,r2,key,n=8,tone=1):
        a,b=Vector(a),Vector(b)
        ax=(b-a).normalized()
        side=ax.cross(Vector((0,0,1)) if abs(ax.z)<.94 else Vector((0,1,0))).normalized()
        up=ax.cross(side).normalized()
        rings=[[tuple(o+r*(math.cos(t)*side+math.sin(t)*up)) for t in np.arange(n)*TAU/n] for o,r in [(a,r1),(b,r2)]]
        self.shell(rings,key,tone)

    def profile(self,center,rings,key,n=14,tone=1,noise=0):
        x,y,z=center
        coords=[]
        for j,(h,rx,ry) in enumerate(rings):
            ring=[]
            for i in range(n):
                a=i*TAU/n
                f=1+noise*(.55*math.cos(5*a+.48*j)+.38*math.sin(3*a-.7*j))
                ring.append((x+rx*f*math.cos(a),y+ry*f*math.sin(a),z+h))
            coords.append(ring)
        self.shell(coords,key,tone)

    def orb(self,c,r,key,n=10,steps=5,tone=1,noise=.06):
        x,y,z=c;a,b,h=r
        levels=[(-h,.018*a,.018*b)]
        levels.extend((h*math.sin(t),a*math.cos(t),b*math.cos(t)) for t in np.linspace(-1.15,1.15,steps))
        levels.append((h,.018*a,.018*b))
        self.profile((x,y,z),levels,key,n,tone,noise)

    def bulb(self,center,r,key):
        x,y,z=center
        off=len(self.vertices)
        self.vertices.extend([(x+r,y,z),(x,y+r,z),(x-r,y,z),(x,y-r,z),(x,y,z+r*1.2),(x,y,z-r*.92)])
        for i in range(4):
            self.face((off+i,off+(i+1)%4,off+4),key)
            self.face((off+(i+1)%4,off+i,off+5),key)

    def star(self,c,outer,key,depth):
        x,y,z=c;poly=[]
        for i in range(10):
            t=math.pi/2+i*TAU/10;r=outer*(1 if i%2==0 else .46)
            poly.append((x+math.cos(t)*r,z+math.sin(t)*r))
        j=len(self.vertices)
        self.vertices.extend((u,y,v) for u,v in poly)
        self.vertices.extend([(x,y-depth,z),(x,y+depth,z)])
        for i in range(10):
            self.face((j+i,j+(i+1)%10,j+10),key,.99+(i%2)*.15)
            self.face((j+(i+1)%10,j+i,j+11),key,.87+(i%2)*.12)

    def mesh(self):
        me=bpy.data.meshes.new(self.name);me.from_pydata(self.vertices,[],self.faces);me.validate();me.update()
        used=list(dict.fromkeys(k for k,_ in self.style))
        for key in used:me.materials.append(material(key))
        col=me.color_attributes.new(name='Pigmento',type='FLOAT_COLOR',domain='CORNER')
        uv=me.uv_layers.new(name="Atlas")
        for p,(key,tone) in zip(me.polygons,self.style):
            p.material_index=used.index(key)
            values=srgb(PALETTE[key]);idx=TILES.get(key,0)
            drop=max(range(3),key=lambda k:abs(p.normal[k]))
            u,v=[i for i in range(3) if i!=drop]
            for i in p.loop_indices:
                pos=me.vertices[me.loops[i].vertex_index].co
                rgb=tone if isinstance(tone,tuple) else tuple(min(1,k*tone) for k in values)
                col.data[i].color=(*rgb,1)
                # Margen de 18 px por cuadrante y proyección estable por pieza.
                uv.data[i].uv=((idx%4+.5+.41*math.tanh(pos[u]*.31))/4,(idx//4+.5+.41*math.tanh(pos[v]*.31))/4)
        me.color_attributes.active_color=col;me.color_attributes.render_color_index=0
        bm=bmesh.new();bm.from_mesh(me)
        solid=[f for f in bm.faces if any(len(e.link_faces)>1 for e in f.edges)]
        if solid:bmesh.ops.recalc_face_normals(bm,faces=solid)
        bm.to_mesh(me);bm.free()
        ob=bpy.data.objects.new(self.name,me);scene.collection.objects.link(ob)
        return ob

def crown(p,z,rise,radius,lobes,phase,snow,low=False,mono=False):
    n=lobes*2 if not low else lobes
    a=[i*TAU/n+phase for i in range(n)]
    edge=[radius*(.86+.12*math.cos((q-phase)*lobes*.5)+.069*math.cos(3*q+.21*z)) for q in a]
    jag=[.11*rise*math.sin(3*q+phase)+.035*rise*math.cos(8*q) for q in a]
    rings=[]
    for f,d in [(.48,-.08),(1,0),(.77,.25),(.50,.55),(.16,.91),(.059,1)] if not low else [(1,0),(.65,.37),(.046,1)]:
        rings.append([(r*f*math.cos(q),r*f*math.sin(q),z+rise*d+jag[i]*(1-f*.40)) for i,(r,q) in enumerate(zip(edge,a))])
    p.shell(rings,GREEN,.91+(z%2)*.11)
    if snow:
        for i in range(n):
            if i%4==2 or low and i%2==0:continue
            j=(i+1)%n
            rows=(rings[1],rings[2],rings[3]) if not low else (rings[0],rings[1],rings[2])
            k=len(p.vertices)
            p.vertices.extend((u,v,w+.047+.026*(row==1)) for row,ring in enumerate(rows) for u,v,w in (ring[i],ring[j]))
            snow_key=GREEN if mono else SNOW
            p.face((k,k+1,k+3,k+2),snow_key,srgb('e4e8e5') if mono else .93+(.08 if i%3 else 0))
            p.face((k+2,k+3,k+5,k+4),snow_key,srgb('ecedef') if mono else .99)
    return a,edge,jag

def tree():
    p=Model('arbol_navidad')
    p.profile((0,0,0),[(0,.64,.58),(.22,.68,.56),(.69,.60,.51),(2.21,.45,.41),(4.51,.35,.32),(10.97,.13,.14)],GREEN,13,.69,noise=.15)
    for i in range(6):
        z=1.42+i*1.39;r=[4.39,3.80,3.19,2.53,1.89,1.28][i]
        a,edges,jag=crown(p,z,2.6-i*.065,r,16-i,i*.39,False)
        for k in range(16-i):
            q=k*TAU/(16-i)+i*.39
            nx,ny=math.cos(q),math.sin(q)
            vx,vy=-ny,nx
            extent=r*(.965+.039*math.cos(k*2.41+i)+.034*math.sin(k*1.61))
            width=r*(.11+.027*math.sin(k*2+i))
            locus=[(.45,0,.555),(.65,-.64,.319),(.865,-1.06,.142),(.842,-.49,.063),
                   (1.0,-.24,-.008),(1.043,.008,-.15),(.97,.29,-.041),(.88,.40,.037),
                   (.93,.73,.061),(.79,.97,.181),(.60,.59,.338)]
            foliage=[(extent*u*nx+width*v*vx,extent*u*ny+width*v*vy,z+h*(.88+r*.153))
                     for u,v,h in locus]
            start=len(p.vertices)
            p.vertices.extend(foliage+[(extent*.75*nx,extent*.75*ny,z+.249+r*.071)])
            for j in range(len(foliage)):
                p.face((start+j,start+(j+1)%len(foliage),start+len(foliage)),GREEN,.82+.32*rng.random())
            if k%4!=1:
                pos=(extent*.70*nx,extent*.70*ny,z+.246+r*.054)
                natural_snow(p,pos,width*.91,r*.193,.05+r*.026,121+4*k+17*i,7,True)
        for k in range(15):
            j=(k*2+i)%len(a);q=a[j]+.07
            radius=edges[j]*.927
            p.bulb((radius*math.cos(q),radius*math.sin(q),z+.19+jag[j]+.08*math.sin(q*2+i)),.077,BULBS[(i+k)%4])
        for j in range(7):
            q=j*TAU/7+i*.5;rad=r*.80;x,y=rad*math.cos(q),rad*math.sin(q)
            h=z+.27+.17*math.sin(j*3+i)
            if j%3==0:
                p.star((x,y,h),.224,STRAW,.072)
            elif j%3==1:
                p.profile((x,y,h),[(0,.13,.106),(.036,.192,.141),(.079,.182,.123),(.083,.093,.082),(.163,.088,.079)],STRAW,8)
            else:
                for side in (-1,1):
                    d=side*.11
                    p.shell([[(x-.066+d,y-.053,h+.092),(x+.06+d,y-.053,h+.15),
                              (x+.06+d,y+.055,h+.15),(x-.066+d,y+.055,h+.092)],
                             [(x-.098+d,y-.074,h-.09),(x+.10+d,y-.074,h-.031),
                              (x+.10+d,y+.077,h-.031),(x-.098+d,y+.077,h-.09)]],
                            FLAGS[(i+j)%2])
    p.rod((0,0,10.89),(0,0,11.65),.070,.043,STRAW)
    p.star((0,0,11.61),.74,STRAW,.177)
    return p

def panel(p,pts,key,depth=.06,tone=1):
    p.shell([[(x,y,z-depth) for x,y,z in pts],pts],key,tone)

def natural_snow(p,c,w,d,h,seed=0,segments=14,compact=False,mono=False):
    r=random.Random(seed);x,y,z=c
    radii=[r.uniform(.84,1.0) for _ in range(segments)]
    rings=[]
    for k,(f,u) in enumerate(((.96,0),(1,.21),(.49,.93)) if compact else ((.96,0),(1,.12),(.89,.69),(.61,.92),(.22,1))):
        rings.append([(x+w*r0*f*math.cos(a),y+d*r0*f*math.sin(a),z+h*(u+.045*math.sin(a*4+k)))
                      for r0,a in zip(radii,np.arange(segments)*TAU/segments)])
    p.shell(rings,GREEN if mono else SNOW,srgb("ecedef") if mono else 1)

def eaves(p,halfwidth,front,back,eave,ridge,slate,hip=False):
    ridge_x=halfwidth*(.54 if hip else .998)
    width=halfwidth*2
    for s in (-1,1):
        span=abs(front if s==-1 else back)
        z_at=lambda y: eave+(ridge-eave)*(1-abs(y)/span)
        x_at=lambda y:ridge_x+(halfwidth-ridge_x)*abs(y)/span
        for j in range(6):
            y0=s*span*j/6;y1=s*span*(j+1)/6
            z0=z_at(y0);z1=z_at(y1)
            xx0=x_at(y0);xx1=x_at(y1)
            for k in range(9):
                a,b=k/9,(k+1)/9
                p.shell([[(xx0*(2*a-1),y0,z0-.066),(xx0*(2*b-1)-.023,y0,z0-.066),(xx1*(2*b-1)-.023,y1,z1-.079),(xx1*(2*a-1),y1,z1-.079)],
                         [(xx0*(2*a-1),y0,z0),(xx0*(2*b-1)-.023,y0,z0+.030),(xx1*(2*b-1)-.023,y1,z1+.036),(xx1*(2*a-1),y1,z1+.017)]],
                        slate,.94+.18*rng.random())
        if hip:
            for u in (-1,1):
                # Main slope closes the end before the narrow hips.
                points=[(u*ridge_x,0,ridge),(u*halfwidth,front if s<0 else back,eave),
                        (u*halfwidth,0,eave)]
                panel(p,points,slate,.093)
        # Snow rides atop the ridge, and melts into scallops that leave visible rows of teja near the eaves.
        n=17
        for k in range(n):
            a,b=k/n,(k+1)/n
            xs=[2*a-1,2*b-1]
            ys=[span*(.63+.07*math.sin(8*t+1.2*s)+.06*math.cos(28*t+.92*s)) for t in (a,b)]
            if hip:ys=[min(span*.83,y) for y in ys]
            pts=[(t*ridge_x,0,ridge+.086) for t in xs]+[(xs[1]*x_at(s*ys[1]),s*ys[1],z_at(s*ys[1])+.074),
                       (xs[0]*x_at(s*ys[0]),s*ys[0],z_at(s*ys[0])+.070)]
            panel(p,pts,SNOW,.073)
    for s in (-1,1):
        for i in range(11):
            x=s*(-halfwidth+.27+i*width/12)
            p.rod((x,front+.17,eave-.203),(x,front-.022,eave-.064),.081,.067,WOOD,5)

def window(p,x,y,z,w,h,side):
    def c(u,d,v):
        if side=='front':return (x+u,y-d,z+v)
        if side=='back': return (x-u,y+d,z+v)
        if side=='left':return (x-d,y-u,z+v)
        return (x+d,y+u,z+v)
    direction=side in ('left','right')
    def box(u,d,v,sw,sd,sh,key):
        p.corners(c(u,d,v),(sd,sw,sh) if direction else (sw,sd,sh),key,.023)
    box(0,.031,0,w+.22,.13,h+.19,WOOD)
    box(0,.105,0,w-.095,.041,h-.117,"ventana")
    box(0,.153,0,.059,.055,h,WOOD)
    box(0,.147,0,w,.047,.056,WOOD)
    box(0,.185,-h*.54,w+.31,.245,.101,WOOD)
    for s in (-1,1):
        box(s*(w/2+.215),.106,0,.23,.102,h*.96,"teja")
        for i in range(3):
            box(s*(w/2+.215),.168,(i-1)*h*.235,.217,.035,.027,WOOD)

def house(style):
    p=Model('casita_nevada_'+'abc'[style])
    wd,yd=3.45,2.76
    h=[3.32,3.18,3.55][style]
    p.corners((0,0,.195),(7.47,6.57,.39),WOOD,.081)
    p.corners((0,0,h/2+.08),(wd*2,yd*2,h),WALL,.105,tone=[1.00,.97,1.04][style])
    for s in (-1,1):
        p.corners((0,s*(yd+.024),.576),(wd*2,.134,.473),"teja",.039,tone=.86+style*.06)
        p.corners((s*(wd+.02),0,.576),(.134,yd*2,.473),"teja",.036,tone=.86+style*.06)
        for t in (-1,1):
            p.rod((s*(wd-.092),t*(yd-.024),.37),(s*(wd-.092),t*(yd-.024),h+.10),.13,.12,WOOD,6)
        if style!=1:
            xr=s*wd
            top=[5.22,4.67,5.27][style]
            low=[3.89,3.44,3.99][style]
            contours=[[(u,-yd,h-.022),(u,yd,h-.022),(u,yd,low),(u,0,top),(u,-yd,low)]
                      for u in (xr-s*.07,xr)]
            p.shell(contours,WALL)
            for y in (-yd,yd):
                p.rod((xr,y,low),(xr,0,top),.061,.058,WOOD,6)
            p.rod((xr,0,h+.20),(xr,0,top),.071,.060,WOOD,6)
    window(p,-1.89,-yd,1.91,1.03,1.16,'front')
    window(p,1.84,-yd,1.91,.94,1.16,'front')
    window(p,1.24,yd,1.86,1.04,1.19,'back')
    window(p,-wd,.38,1.85,1.03,1.22,'left')
    window(p,wd,-.58,1.85,1.05,1.19,'right')
    for s in (-1,1):
        x=.077 if s==-1 else -.87
        p.corners((x,s*(yd+.025),1.29),(1.35,.164,2.23),WOOD,.042)
        p.corners((x,s*(yd+.125),1.28),(1.065,.088,2.08),"teja",.051,tone=.86)
        for j in (0,1):
            p.corners((x,s*(yd+.183),.875+j*.725),(.88,.057,.536),WOOD,.041,tone=.97)
        p.bulb((x+.319,s*(yd+.23),1.259),.071,WOOD)
        p.corners((x,s*(yd+.28),.343),(1.34,.54,.20),WOOD,.052)
    eave=[3.81,3.48,3.88][style];ridge=[5.39,4.79,5.40][style]
    eaves(p,3.89,-3.36,3.47,eave,ridge,"teja",style==1)
    if style==0:
        p.corners((0,-3.045,.372),(4.51,.79,.19),WOOD,.041)
        for s in (-1,1):
            p.rod((s*2.00,-3.25,.462),(s*2.00,-3.25,3.24),.125,.111,WOOD,6)
            p.rod((s*.68,-3.33,.50),(s*2.01,-3.33,.50),.063,.063,WOOD,6)
            p.rod((s*.68,-3.33,1.13),(s*2.01,-3.33,1.13),.057,.057,WOOD,6)
            for i in range(4):
                x=s*(.82+i*.29)
                p.rod((x,-3.33,.52),(x,-3.33,1.10),.047,.032,WOOD,6)
    if style==1:
        p.corners((1.93,.68,4.17),(.73,.64,1.39),"teja",.048)
        p.corners((1.93,.68,4.867),(.83,.70,.13),SNOW,.054)
    if style==2:
        p.corners((0,-2.23,4.39),(1.96,1.61,1.06),WALL,.053)
        p.corners((0,-3.09,3.923),(2.28,.61,.188),WOOD,.039)
        window(p,0,-3.038,4.407,.866,.645,'front')
        for i in range(7):
            x=(i-3)*.322
            p.rod((x,-3.347,4.02),(x,-3.347,4.43),.041,.036,WOOD,6)
        p.rod((-1.12,-3.349,4.435),(1.12,-3.349,4.435),.045,.045,WOOD,6)
    for s in (-1,1):
        for i in range(12):
            x=(i-5.5)*.56
            p.bulb((x,s*3.244,eave-.166-.065*math.cos(x*1.3)),.048,'ventana')
    return p

def doll(p,kind,x,y,scale):
    robe=CLAY if kind=='jose' else "pino" if kind=='maria' else CLAY
    tint=.78 if kind=='jose' else .77 if kind=='vecino' else 1.11
    def xyz(u,v,z):
        return x+u*scale,y+v*scale,.26+z*scale
    def body(u,v,z,r,key,**kw):
        p.orb(xyz(u,v,z),tuple(k*scale for k in r),key,**kw)
    kneel=kind=='maria';h=1.18 if kneel else 1.79
    lon=.32 if kneel else .29
    levels=[(0,.47,.39),(.11,.43,.40),(.36,.34,.31),(.69,.27,.19),(.88,.31,.22),(1.0,.17,.15)]
    p.profile(xyz(0,0,0),[(z*(h-.22)*scale,w*scale,depth*scale) for z,w,depth in levels],
              robe,14,tint,noise=.12)
    p.profile(xyz(0,0,.474 if kneel else .763),[(0,.32*scale,.28*scale),(.052*scale,.332*scale,.287*scale)],
              STRAW,12,.79)
    body(0,-.055,h+.015,(.199,.180,.235),CLAY,n=12,steps=4,tone=1.39)
    body(0,-.216,h-.017,(.036,.060,.050),CLAY,n=6,steps=2,tone=1.38)
    for side in (-1,1):
        p.rod(xyz(side*.247,0,h-.449),xyz(side*.385,-.237,h-.656),.112*scale,.093*scale,robe,8,tint)
        p.rod(xyz(side*.388,-.235,h-.656),xyz(side*.194,-.456,h-.685),.090*scale,.065*scale,robe,8,tint)
        body(side*.174,-.464,h-.677,(.083,.078,.101),CLAY,n=8,steps=2,tone=1.30)
        p.bulb(xyz(side*.067,-.220,h+.047),.022*scale,WOOD)
    if kind=='vecino':
        p.profile(xyz(0,0,h+.134),[(0,.344*scale,.269*scale),(.047*scale,.353*scale,.274*scale),(.07*scale,.206*scale,.158*scale),(.175*scale,.187*scale,.149*scale)],STRAW,14,.98)
        p.profile(xyz(0,0,h+.181),[(0,.21*scale,.169*scale),(.037*scale,.208*scale,.168*scale)],WOOD,12,.6)
        p.profile(xyz(0,-.465,h-.713),[(0,.093*scale,.08*scale),(.073*scale,.137*scale,.119*scale),(.114*scale,.143*scale,.128*scale)],STRAW,10,.82)
    else:
        # Mantilla o cabello: cubierta abierta por delante para que el rostro quede libre.
        for i in range(10):
            a,b=(-.05+math.pi*i/10,-.05+math.pi*(i+1)/10)
            pts=[xyz(.221*math.cos(q),.195*math.sin(q),h+z) for q,z in ((a,.11),(b,.11),(b,-.29),(a,-.29))]
            panel(p,pts,STRAW if kneel else WOOD,.022,.97 if kneel else .86)
        p.profile(xyz(0,0,h+.105),[(0,.216*scale,.197*scale),(.10*scale,.164*scale,.148*scale),(.136*scale,.065*scale,.063*scale)],STRAW if kneel else WOOD,13)
        if kind=='jose':
            p.rod(xyz(.43,-.402,.008),xyz(.466,-.418,2.04),.035*scale,.032*scale,WOOD,8)

def animal(p,x,y,side,donkey=False):
    z=.24
    def c(u,v,w):return (x+u*side,y+v,z+w)
    tone=.78 if donkey else 1.07
    p.orb(c(0,0,.77),(.657,.325,.376),CLAY,n=11,steps=4,tone=tone)
    p.orb(c(.52,-.074,.88),(.311,.252,.351),CLAY,n=9,steps=3,tone=tone)
    p.orb(c(.716,-.128,.822),(.252,.180,.158),STRAW,n=9,steps=3,tone=.83)
    for s in (-1,1):
        for t in (-1,1):
            x1=.35*s;y1=.178*t
            p.rod(c(x1,y1,.03),c(x1+.073,y1,.65),.065,.103,CLAY,7,tone)
            p.rod(c(x1,y1,.006),c(x1,y1,.082),.077,.071,WOOD,7)
        if donkey:
            p.rod(c(.54,s*.117,1.069),c(.526,s*.24,1.472),.074,.025,CLAY,8,tone)
        else:
            p.rod(c(.52,s*.164,1.071),c(.39,s*.311,1.172),.091,.025,STRAW,8)
        p.bulb(c(.615,s*.148-.066,.972),.034,WOOD)
    p.rod(c(-.565,0,.895),c(-.790,.063,.394),.066,.038,WOOD,6)

def nativity():
    p=Model('nacimiento')
    p.corners((0,0,.126),(8.90,5.50,.252),WOOD,.12)
    for y in (-2.43,2.48):p.corners((0,y,.247),(8.80,.409,.149),STRAW,.063,.84)
    for s in (-1,1):
        for y in (-.74,2.18):
            p.rod((s*3.84,y,.257),(s*3.82,y,4.46),.191,.162,WOOD,10)
        p.rod((s*3.87,2.41,3.96),(s*3.87,-.68,3.96),.135,.144,WOOD,7)
        p.rod((s*3.82,-.76,3.12),(s*3.46,-.74,3.87),.113,.125,WOOD,7)
    for j in range(15):
        x=(j-7)*.544
        p.corners((x,2.443,1.89),(.491,.120,3.24),WOOD,.021,.81+.25*rng.random())
    # Half roof to the rear. The central aperture above the figures remains clear in the overhead camera.
    for j in range(15):
        x=(j-7)*.55
        pts=[(x-.275,.083,5.231),(x+.274,.083,5.235),(x+.275,2.71,4.109),(x-.276,2.71,4.115)]
        panel(p,pts,STRAW,.164,.83+.34*rng.random())
        # Pencas gruesas que cuelgan sobre los animales, sin tapar a las figuras del frente.
        for k in range(3):
            xx=x+(k-1)*.165
            p.rod((xx,.62,5.147),(xx+.052,-.179-.133*math.cos(j*2.21+k),5.032-.105*math.sin(k+j)),.067,.018,STRAW,5,.95+.10*math.cos(j+k))
        if j%4!=2:
            yy=1.21+.12*math.sin(j)
            natural_snow(p,(x,yy,4.945),.317,.337,.068,154+j,9)
    p.rod((-4.10,.36,5.12),(4.11,.36,5.12),.147,.141,WOOD,8)
    p.star((0,.24,5.155),.294,STRAW,.083)
    doll(p,'maria',-.82,-.889,.99);doll(p,'jose',.801,-.73,1.02);doll(p,'vecino',2.55,-1.019,.840)
    animal(p,-2.53,.83,1);animal(p,2.39,1.13,-1,True)
    p.corners((0,-1.201,.407),(.871,.542,.31),WOOD,.047)
    p.orb((0,-1.201,.588),(.403,.224,.115),STRAW,n=10,steps=3,tone=1.10)
    p.orb((.096,-1.207,.645),(.23,.125,.106),SNOW,n=10,steps=3)
    p.orb((-.123,-1.218,.686),(.101,.088,.088),CLAY,n=9,steps=3,tone=1.25)
    for i in (-1,1):
        p.profile((i*3.23,-1.63,.251),[(0,.137,.125),(.079,.179,.169),(.263,.163,.148),(.349,.071,.068),(.425,.093,.085)],CLAY,12,tone=.78 if i==1 else 1.10)
    for i in range(8):
        x=rng.uniform(-1.46,1.38);y=rng.uniform(-1.9,.17)
        p.rod((x,y,.259),(x+.14,y+.074,.27+rng.uniform(0,.032)),.011,.006,STRAW,3,.82+.38*rng.random())
    return p

TARGETS={
 'arbol_navidad':(8.60,8.60,12.35),'nacimiento':(8.90,5.50,5.45),
 'casita_nevada_a':(7.80,6.90,5.53),'casita_nevada_b':(7.80,6.90,4.94),'casita_nevada_c':(7.80,6.90,5.53),
 'muneco_nieve':(2.018,1.24,2.36),'banca_nevada':(1.80,.56,.975),
 'regalo_a':(.82,.82,.9696),'regalo_b':(.62,.62,1.1297),'regalo_c':(1.02,.72,.5997),
 'pino_nevado':(3.50,3.50,5.50),'pino_nevado_lejos':(3.50,3.50,5.50)}
def conform(model):
    if model.name not in TARGETS:return
    angles=np.asarray(model.vertices)
    dims=np.ptp(angles,axis=0)
    lo=angles.min(0);hi=angles.max(0)
    center=(hi+lo)*.5;center[2]=lo[2]
    points=(angles-center)*np.asarray(TARGETS[model.name])/dims
    model.vertices=[tuple(x) for x in points]

def lamp(name,kind,pos,energy,tint,aim=(0,0,0),size=5):
    data=bpy.data.lights.new(name,kind);data.energy=energy;data.color=tint
    if kind=='AREA':data.shape='DISK';data.size=size
    if kind=='POINT':data.shadow_soft_size=size
    ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
    return ob

def camera(name):
    d=bpy.data.cameras.new(name);d.type='ORTHO'
    ob=bpy.data.objects.new(name,d);scene.collection.objects.link(ob);scene.camera=ob
    return ob

def pose(cam,at,delta,scale):
    cam.location=Vector(at)+Vector(delta)
    cam.rotation_euler=(Vector(at)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=scale

def scene_renders():
    scene.render.engine='CYCLES';scene.cycles.samples=14;scene.cycles.use_denoising=True
    scene.world=bpy.data.worlds.new('Invierno del Istmo');scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.56,.69,.88,1);bg.inputs[1].default_value=.42
    scene.view_settings.view_transform='AgX';scene.render.image_settings.file_format='PNG'
    sun=lamp('Sol de invierno','SUN',(-7,-11,15),2.4,(1,.87,.74));sun.data.angle=.28
    fill=lamp('Luz de cielo','AREA',(3,-11,17),950,(.79,.88,1),size=9)
    cam=camera('Cámara de revisión')
    scene.render.resolution_x=880;scene.render.resolution_y=750
    return cam,sun,fill,bg

def render(name):
    scene.render.filepath=str(ROOT/'laminas'/f'{name}.png')
    bpy.ops.render.render(write_still=True)

def blockout():
    models=[tree(),nativity(),house(0)]
    obs=[]
    for m in models:
        conform(m);obs.append(m.mesh())
    cam,_,_,_=scene_renders()
    for ob in obs:
        for other in obs:other.hide_render=(ob!=other)
        extent=max(ob.dimensions)
        for suffix,delta in [('frente',(0,-22,3)),('perfil',(22,0,3)),('34',(16,-19,14))]:
            pose(cam,(0,0,ob.dimensions.z*.48),delta,extent*1.21)
            render(f'blockout_{ob.name}_{suffix}')
    for ob in obs:
        ob.hide_render=False
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'navidad_bloqueo.blend'),copy=True)

if BLOCK:
    blockout()
    sys.exit(0)
"""Cuerpos navideños secundarios, ejecutados en el espacio del generador."""
def pine(far=False):
    p=Model("pino_nevado_lejos" if far else "pino_nevado")
    p.profile((0,0,0),[(0,.21,.21),(.89,.163,.151)],GREEN,5,.75)
    for i in range(4):
        z=.82+i*1.02;r=1.78-i*.38
        if not far:
            n=12
            angles=[k*TAU/n+i*.28 for k in range(n)]
            edge=[r*(.81+.18*(k%2)+.073*math.sin(k*2.2+i)) for k in range(n)]
            droop=[.11*math.sin(k*1.65+i)-.12*(k%2) for k in range(n)]
            rings=[]
            for f,h in ((.53,-.10),(1,0),(.77,.34),(.43,.75),(.045,1.59)):
                rings.append([(edge[k]*f*math.cos(t),edge[k]*f*math.sin(t),
                               z+h+droop[k]*f) for k,t in enumerate(angles)])
            p.shell(rings,GREEN,.92+i*.025)
            for k in range(n):
                if (k+2*i)%4==2:
                    continue
                j=(k+1)%n
                off=len(p.vertices)
                for row,ring in enumerate(rings[1:4]):
                    for at in (k,j):
                        x,y,h=ring[at]
                        u,v,w=rings[min(4,row+2)][at]
                        frac=(.13+.09*math.sin(k*2.3+i)) if row==0 else (.022 if row==1 else 0)
                        p.vertices.append((x+frac*(u-x),y+frac*(v-y),h+frac*(w-h)+.024))
                snow=srgb('ecedef')
                p.face((off,off+1,off+3,off+2),GREEN,snow)
                p.face((off+2,off+3,off+5,off+4),GREEN,snow)
        else:
            a=np.arange(6)*TAU/6+i*.28
            j=len(p.vertices)
            rings=[[(r*scale*(.91+.08*math.sin(k*2.2+i))*math.cos(t),r*scale*(.91+.08*math.sin(k*2.2+i))*math.sin(t),z+h+.07*scale*math.sin(k*1.65+i))
                    for k,t in enumerate(a)] for scale,h in [(1,0),(.48,.68),(.037,1.59)]]
            p.vertices.extend(x for ring in rings for x in ring)
            for row in range(2):
                for k in range(6):
                    a0=j+row*6+k;a1=j+row*6+(k+1)%6
                    p.face((a0,a1,a1+6,a0+6),GREEN,srgb('e0e4e2') if row==1 and (k+i)%3!=0 else .92)
    return p

def farol():
    p=Model('farol_navidad')
    p.corners((0,0,.131),(.50,.50,.262),WOOD,.051)
    p.profile((0,0,.262),[(0,.158,.158),(.203,.110,.106),(.352,.127,.127),(.476,.089,.09),(2.595,.063,.064),(2.82,.079,.079),(2.956,.119,.117),(3.087,.064,.064),(3.142,.026,.027)],WOOD,12,.97)
    p.profile((0,0,3.321),[(0,.093,.091),(.036,.11,.115),(.105,.091,.092),(.139,.019,.02)],SNOW,11)
    for a,b in zip([(0,0,3.17),(0,-.222,3.21),(0,-.490,3.169),(0,-.647,3.079)],
                   [(0,-.222,3.21),(0,-.490,3.169),(0,-.647,3.079),(0,-.70,2.946)]):
        p.rod(a,b,.045,.041,IRON,8)
    p.rod((0,-.027,2.61),(0,-.374,3.176),.030,.027,IRON,7)
    p.profile((0,-.70,2.245),[(0,.083,.083),(.028,.106,.105),(.054,.113,.107),(.61,.112,.112),(.645,.109,.107),(.679,.036,.036)],IRON,8)
    p.profile((0,-.70,2.273),[(0,.114,.114),(.052,.169,.174),(.135,.196,.206),(.387,.204,.209),(.463,.177,.183),(.537,.124,.13),(.573,.093,.092)],'papel_ambar',10)
    for i in range(5):
        t=i*TAU/5
        a=(.114*math.cos(t),-.7+.12*math.sin(t),2.28)
        b=(.192*math.cos(t),-.7+.204*math.sin(t),2.51)
        c=(.111*math.cos(t),-.7+.118*math.sin(t),2.84)
        p.rod(a,b,.013,.012,IRON,4);p.rod(b,c,.012,.013,IRON,4)
    p.rod((0,-.7,2.242),(0,-.7,2.107),.012,.010,WOOD,5)
    p.profile((0,-.70,2.056),[(0,.035,.035),(.041,.042,.042),(.104,.019,.019)],'papel_rojo',8)
    return p

def banner():
    p=Model('guirnalda')
    f=lambda x:3-.55*(1-((x-3)/3)**2)
    pts=[(i/6,0,f(i/6)) for i in range(37)]
    j=len(p.vertices)
    # Cuerda 4 lados, 36 tramos a lo largo de la curva original.
    for x,y,z in pts:
        p.vertices.extend([(x,y+.012,z),(x,y,z+.012),(x,y-.012,z),(x,y,z-.012)])
    for k in range(36):
        for i in range(4):
            a=j+k*4;u=(i+1)%4
            p.face((a+i,a+u,a+4+u,a+4+i),WOOD)
    for i in range(10):
        x=(i+.5)*.6;z=f(x)
        w=.194;bottom=z-.386
        # La tela tiene nervio central, vuelo y un extremo en dos puntas.
        pts=[(x-w,0,f(x-w)),(x,0,z),(x+w,0,f(x+w)),
             (x-.167,.038,bottom+.028),(x,.093,bottom+.085),(x+.167,.047,bottom+.011)]
        j=len(p.vertices);p.vertices.extend(pts)
        for ids in ((0,3,4,1),(1,4,5,2)):
            a=[j+k for k in ids];p.face(a,FLAGS[i%5]);p.face(a[::-1],FLAGS[i%5])
        j=len(p.vertices)
        p.vertices.extend([(x-.166,.040,bottom+.029),(x,.096,bottom+.086),(x+.168,.05,bottom+.012),
                           (x-.130,.041,bottom+.077),(x,.096,bottom+.135),(x+.126,.05,bottom+.062)])
        p.face((j,j+1,j+4,j+3),FLAGS[i%5],1.29)
        p.face((j+1,j+2,j+5,j+4),FLAGS[i%5],1.29)
    p.vertices=[(x,y*.286,z) for x,y,z in p.vertices]
    return p

def snowman():
    p=Model('muneco_nieve')
    natural_snow(p,(0,0,0),.846,.590,.216,4,12)
    p.orb((-.03,.008,.55),(.630,.548,.56),SNOW,n=15,steps=4,noise=.095)
    p.orb((.03,-.004,1.169),(.472,.411,.446),SNOW,n=14,steps=4,noise=.07)
    p.orb((.067,-.074,1.703),(.356,.323,.352),SNOW,n=14,steps=4,noise=.08)
    for x in (-.055,.187):
        p.bulb((x,-.371,1.751),.05,WOOD)
        p.bulb((x+.015,-.411,1.766),.018,SNOW)
    p.rod((.060,-.35,1.651),(.108,-.621,1.624),.084,.008,'teja',8)
    for i in range(5):
        p.bulb((-.084+i*.069,-.371+.014*(i-2)**2,1.544+.016*(i-2)**2),.028,WOOD)
    for i in range(3):p.bulb((.04,-.410-.08*i,1.186-.293*i),.059,WOOD)
    p.profile((.067,-.06,1.975),[(0,.381,.339),(.049,.411,.353),(.076,.393,.334),(.103,.221,.190),(.292,.214,.185),(.34,.163,.145)],STRAW,20)
    for z,r in [(2.013,.391),(2.095,.230),(2.204,.221)]:
        p.profile((.067,-.06,z),[(0,r,r*.88),(.035,r+.005,r*.88+.005),(.047,r-.004,r*.881)],WOOD,18,.67)
    p.profile((.056,-.049,1.337),[(0,.352,.364),(.063,.371,.391),(.156,.371,.388),(.207,.327,.348)],'pollera_rojo',16)
    p.orb((.260,-.304,1.396),(.143,.122,.116),'pollera_rojo',n=9,steps=3)
    for i in (-1,1):
        pts=[(.225,-.294,1.427),(.32,-.332,1.404),(.47+i*.11,-.414,.987+i*.13),(.31+i*.12,-.428,.918+i*.13)]
        panel(p,pts,'pollera_rojo',.041,.95+i*.13)
    for s in (-1,1):
        a=(s*.381,.02,1.178);b=(s*.716,.012,1.48);c=(s*.980,-.02,1.64)
        p.rod(a,b,.071,.046,WOOD,7);p.rod(b,c,.048,.023,WOOD,6)
        p.rod(b,(s*.784,-.032,1.757),.039,.013,WOOD,6)
    return p

def bench():
    p=Model('banca_nevada')
    for i in range(3):
        p.corners((0,(i-1)*.141,.433),(1.78,.136,.083),WOOD,.021,.94+.08*i)
        p.corners((0,.228+(i-1)*.023,.646+i*.142),(1.78,.084,.103),WOOD,.023,.96+.06*i)
    for s in [-1,1]:
        x=s*.745
        for a,b in [((x,-.266,.025),(x,-.174,.411)),((x,.247,.024),(x,.189,.416)),((x,.191,.419),(x,.269,.971)),
                    ((x,-.195,.435),(x,-.18,.651)),((x,-.18,.651),(x,.213,.679))]:
            p.rod(a,b,.048,.039,IRON,6)
        p.rod((x,-.218,.031),(x,.248,.033),.020,.021,IRON,6)
    natural_snow(p,(-.38,-.041,.474),.54,.22,.057,64,8,True)
    natural_snow(p,(.39,.251,.955),.405,.071,.028,73,8,True)
    return p

def gift(style):
    p=Model('regalo_'+'abc'[style])
    key=FLAGS[(style*2)%len(FLAGS)];ribbon=FLAGS[(style*2+1)%len(FLAGS)]
    w,d,z=[(.82,.82,.75),(.62,.62,.90),(1.02,.72,.448)][style]
    if style==1:
        p.profile((0,0,0),[(0,w*.49,d*.49),(.041,w*.50,d*.50),(z-.086,w*.52,d*.52),(z,w*.48,d*.48)],key,12)
        for i in range(6):
            a=i*TAU/6
            p.bulb((w*.496*math.cos(a),d*.496*math.sin(a),z*.41),.044,ribbon)
    else:
        p.corners((0,0,z*.5),(w,d,z),key,min(w,d)*.077)
        for side in (-1,1):
            p.corners((0,side*(d*.5+.003),z*.52),(w*.18,.027,z*1.027),ribbon,.007)
            p.corners((side*(w*.50+.003),0,z*.53),(.028,d*.17,z*1.020),ribbon,.007)
    for i in (-1,1):
        p.corners((0,0,z+.011),(w*.87 if i==-1 else w*.13,d*.13 if i==-1 else d*.89,.031),ribbon,.007)
        # Lazo de tela con superficie y volumen propio.
        p.shell([[(.04*i,-.033,z+.036),(.04*i,.047,z+.036),(.039*i,.069,z+.091),(.039*i,-.052,z+.089)],
                 [(.312*w*i,-.107,z+.117),(.313*w*i,.108,z+.120),(.35*w*i,.106,z+.224),(.345*w*i,-.105,z+.217)],
                 [(.359*w*i,-.065,z+.108),(.356*w*i,.07,z+.108),(.39*w*i,.056,z+.190),(.391*w*i,-.049,z+.191)]],ribbon)
    p.bulb((0,0,z+.098),.071,ribbon)
    return p

def build():
    factory=[tree(),nativity(),house(0),house(1),house(2),farol(),banner(),snowman(),bench(),gift(0),gift(1),gift(2),pine(),pine(True)]
    objects=[]
    for m in factory:
        conform(m)
        objects.append(m.mesh())
    return objects

def export(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    kwargs=dict(filepath=str(ROOT/'navidad.glb'),export_format='GLB',
                use_selection=True,export_animations=False,export_normals=True,
                export_vertex_color='ACTIVE',export_image_format='JPEG',export_jpeg_quality=87)
    bpy.ops.export_scene.gltf(**kwargs)

PLACEMENT={
 "arbol_navidad":(0,1,0),"nacimiento":(0,-6,0),"casita_nevada_a":(-11,4,0),"casita_nevada_b":(10,5,0),
 "casita_nevada_c":(-8,12,0),"farol_navidad":(-6,-6,0),"guirnalda":(-8,-9,0),"muneco_nieve":(4.4,-7.4,0),
 "banca_nevada":(7,-3.2,0),"regalo_a":(-2.9,-.55,0),"regalo_b":(3.29,-1.2,0),"regalo_c":(-2.12,-1.49,0),
 "pino_nevado":(-13.3,-4,0),"pino_nevado_lejos":(13.0,12.5,0)}

def gallery(objects,cam):
    for ob in objects:
        ob.location=PLACEMENT[ob.name]
        ob.hide_render=False
    names={o.name:o for o in objects}
    names["casita_nevada_b"].rotation_euler.z=-.28
    names["guirnalda"].rotation_euler.z=.194
    names["banca_nevada"].rotation_euler.z=.30
    pose(cam,(0,2,2.55),(18,-23,28),35)
    ground=Model('Maqueta de revisión')
    ground.corners((0,2,-.17),(31,32,.31),SNOW,.12)
    for i in range(90):
        x=rng.uniform(-12.1,12.1);y=rng.uniform(-10,13)
        if abs(x)<6 or abs(y)<3:
            ground.corners((x,y,-.012),(.40+rng.random()*.64,.36+rng.random()*.61,.058),WALL,.024,.89+.10*rng.random())
    return ground.mesh()

def metrics(objects):
    report={}
    for ob in objects:
        ob.data.calc_loop_triangles()
        coords=np.asarray([tuple(v.co) for v in ob.data.vertices])
        report[ob.name]={'triangulos':len(ob.data.loop_triangles),'dimensiones_m':np.ptp(coords,axis=0).round(4).tolist(),
                       'min_m':coords.min(0).round(4).tolist(),'max_m':coords.max(0).round(4).tolist(),
                       'materiales':[m.name for m in ob.data.materials]}
    report['ancla_farol']=[0,-.70,2.55]
    (ROOT/'geometria.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')

def export_work():
    objects=build()
    metrics(objects)
    export(objects)
    cam,sun,fill,bg=scene_renders()
    ground=gallery(objects,cam)
    # Catálogo guardado con copias vinculadas. Los originales conservan sus pivotes en su propia colección.
    library=bpy.data.collections.new("Originales con pivotes de exportación")
    scene.collection.children.link(library)
    for ob in objects:
        source=ob.copy();source.name=ob.name+' • malla exportable'
        source.location=(0,0,0);source.rotation_euler=(0,0,0)
        library.objects.link(source)
    library.hide_viewport=library.hide_render=True
    for position in [(-5.2,-6,3.0),(3.1,-6.42,2.65),(-5.4,.10,2.9),(8.2,1.22,3.22),(-9.4,8.6,3.15)]:
        lamp('Farol de la plaza','POINT',position,0,(1,.73,.43),size=.48)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'navidad.blend'),copy=True)
    return objects,ground,cam,sun,fill,bg

if "--exportar" in sys.argv:
    export_work()
