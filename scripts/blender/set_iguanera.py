"""Conjunto Iguanera original, ajustado a los seis GLB VRoid productivos.
Blender 5.2: --background --python modelar.py -- [clave(s)]."""
from pathlib import Path
import bpy,bmesh,math,sys,random
import numpy as np
from mathutils import Vector,Quaternion
from mathutils.kdtree import KDTree
from math import pi,sin,cos,sqrt,atan2
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxpn1-04';OUT.mkdir(parents=True,exist_ok=True)
GLB=OUT/'glb';REN=OUT/'renders'
GLB.mkdir(exist_ok=True);REN.mkdir(exist_ok=True)
KEYS=['centinela','centinela_f','cazador','cazador_f','oraculo','oraculo_f']
R=random.Random(83)
def rgb(h):
    v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in v)+(1,)
def mix(a,b,t):return tuple(a[i]*(1-t)+b[i]*t for i in range(4))
def shade(a,k):return tuple(max(0,min(1,v*k)) for v in a[:3])+(1,)
def material(name,h,rough=.64,metal=0,vertex=False):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=rgb(h);p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgb(h);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if vertex:
        a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Color';m.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color'])
    return m
def woven(name,h,kind):
    m=material(name,h,.81 if kind=='fiber' else .66)
    if any(n.type=='TEX_IMAGE' for n in m.node_tree.nodes):return m
    size=256;y,x=np.mgrid[0:size,0:size]/size
    if kind=='fiber':
        wf=(sinp:=np.sin(x*2*pi*22))*.09+np.cos(y*2*pi*29)*.07+np.sin((x+y)*2*pi*11)*.08
    else:
        wf=.05*np.sin(x*2*pi*15+np.sin(y*2*pi*4)*3)+.06*np.sin(y*2*pi*7+x*19)
    wf+=np.random.default_rng(31).normal(0,.012,(size,size))
    base=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
    p=np.ones((size,size,4),np.float32);p[:,:,:3]=np.clip(base[None,None,:]*(.96+wf[:,:,None]),0,1)
    img=bpy.data.images.new(name+'_albedo',size,size,alpha=False);img.colorspace_settings.name='sRGB';img.pixels.foreach_set(p.ravel());img.pack()
    t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=img;m.node_tree.links.new(t.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return m
FIBER=woven('Iguanera fibra de palma','c4a168','fiber')
LEATHER=woven('Iguanera cuero','805838','leather')
DARK=woven('Iguanera cuero oscuro','4b3a30','leather')
GREEN=woven('Iguanera piel curtida','506b3a','leather')
CLOTH=material('Iguanera paño de hojas','ffffff',.72,0,True)
SCALE=material('Iguanera escamas','ffffff',.57,0,True)
BRASS=material('Iguanera bronce mate','bf984e',.45,.55)
JADE=material('Iguanera jade','759c50',.33,.11)
JADE_DARK=material('Iguanera jade profundo','355d38',.46,.05)
STITCH=material('Iguanera costura','c8ad75',.86)
def clear():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    # Remove orphan data after each independent hero to avoid material/name suffix churn.
    bpy.data.orphans_purge(do_recursive=True)
def uv(me):
    layer=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n=p.normal;d=max(range(3),key=lambda q:abs(n[q]));axes=[i for i in range(3) if i!=d]
        for i in p.loop_indices:
            co=me.vertices[me.loops[i].vertex_index].co;layer.data[i].uv=(co[axes[0]]*4,co[axes[1]]*4)
def mesh(name,v,f,mat,colors=None,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
    me.materials.append(mat);uv(me)
    if colors:
        a=me.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        for c,p in zip(a.data,colors):c.color=p
    for p in me.polygons:p.use_smooth=smooth
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def ring_surface(name,center,profile,mat,n=48,colors=None,angle=0):
    # profile is a closed sequence of (radius x, radius y, z offset) cross-sections.
    v=[];f=[];cs=[];cx,cy,cz=center
    for j,(rx,ry,z) in enumerate(profile):
        for i in range(n):
            a=2*pi*i/n+angle;v.append((cx+rx*cos(a),cy+ry*sin(a),cz+z))
            if colors:cs.append(shade(colors[j],.92+.09*cos(a*3)))
    for j in range(len(profile)):
        k=(j+1)%len(profile)
        for i in range(n):f.append((j*n+i,j*n+(i+1)%n,k*n+(i+1)%n,k*n+i))
    return mesh(name,v,f,mat,cs if colors else None)
def tube(name,pts,r,mat,sides=8):
    P=[Vector(p) for p in pts];v=[];f=[]
    for i,p in enumerate(P):
        ax=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();u=ax.cross(Vector((0,0,1)))
        if u.length<.1:u=ax.cross(Vector((0,1,0)))
        u.normalize();w=ax.cross(u).normalized();r0=r[i] if isinstance(r,list) else r
        for j in range(sides):
            a=2*pi*j/sides;v.append(p+r0*(u*cos(a)+w*sin(a)))
    for i in range(len(P)-1):
        for j in range(sides):f.append((i*sides+j,i*sides+(j+1)%sides,(i+1)*sides+(j+1)%sides,(i+1)*sides+j))
    f.extend([tuple(range(sides-1,-1,-1)),tuple((len(P)-1)*sides+j for j in range(sides))])
    return mesh(name,v,f,mat)
def gem(name,c,normal,rx,rz,depth,mat,edges=6):
    c=Vector(c);normal=Vector(normal).normalized();u=normal.cross(Vector((0,0,1)))
    if u.length<.1:u=normal.cross(Vector((0,1,0)))
    u.normalize();w=u.cross(normal).normalized()
    v=[];f=[]
    for scale,h in [(.90,-depth*.5),(1,-depth*.20),(.92,depth*.20),(.47,depth*.62)]:
        for i in range(edges):
            a=2*pi*i/edges+pi/2;v.append(c+u*rx*cos(a)*scale+w*rz*sin(a)*scale+normal*h)
    for k in range(3):
        for i in range(edges):f.append((k*edges+i,k*edges+(i+1)%edges,(k+1)*edges+(i+1)%edges,(k+1)*edges+i))
    f.extend([tuple(range(edges-1,-1,-1)),tuple(3*edges+i for i in range(edges))])
    return mesh(name,v,f,mat,smooth=False)
def bind(o,arm,weight):
    groups={}
    for v in o.data.vertices:
        ws=weight(v.co)
        for name,w in ws.items():
            if w<=.00001:continue
            if name not in groups:groups[name]=o.vertex_groups.new(name=name)
            groups[name].add([v.index],w,'REPLACE')
    o.parent=arm;o.matrix_parent_inverse=arm.matrix_world.inverted()
    o.modifiers.new('Piel','ARMATURE').object=arm
    return o
def join_piece(name,objects,arm,weight):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();o=objects[0];o.name=name
    bind(o,arm,weight);o['itemId']=name[4:].split('__')[0];return o
def world_points(o):
    return [o.matrix_world@v.co for v in o.data.vertices]
def bone(arm,n):return arm.matrix_world@arm.data.bones[n].head_local
def bounds(objs):
    ps=[p for o in objs for p in world_points(o)]
    return Vector(tuple(min(p[d] for p in ps) for d in range(3))),Vector(tuple(max(p[d] for p in ps) for d in range(3)))
def lerp(a,b,t):return a+(b-a)*t
def range_stat(points,z,side,center=(0,0),band=.06):
    p=[p for p in points if abs(p.z-z)<band and abs(p.x-center[0])<side]
    if not p:return []
    return p
def hat(arm,parts,key):
    face=parts['Cara_0'];lo,hi=bounds([face]);hair=[o for n,o in parts.items() if n.startswith('Pelo_')];hl,hh=bounds(hair)
    # The brim lies above eyebrows; the crown clears all three original hairstyles.
    z=hi.z-.015;cx=(lo.x+hi.x)/2;cy=(lo.y+hi.y)/2+.015
    rx=max(.148,(hh.x-hl.x)/2+.010);ry=max(.13,(hh.y-hl.y)/2+.015)
    # Let the long hair trail out beneath the rear rim by keeping the crown center close to the scalp.
    ry=min(ry,.184)
    height=max(.135,hh.z-z+.025)
    c=(cx,cy,z)
    brim=[(rx*.98,ry*.95,-.005),(rx*1.22,ry*1.14,-.010),(rx*1.53,ry*1.44,-.027),(rx*1.56,ry*1.46,-.012),(rx*1.50,ry*1.42,.006),(rx*1.18,ry*1.12,.020),(rx*.98,ry*.95,.016)]
    objs=[ring_surface('Ala de palma',c,brim,FIBER)]
    crown=[(rx*.91,ry*.92,.0),(rx,ry,.012),(rx*.98,ry*.98,height*.55),(rx*.85,ry*.84,height*.86),(rx*.56,ry*.56,height),(.0001,.0001,height*1.015),(.0001,.0001,height*.94),(rx*.52,ry*.52,height*.94),(rx*.80,ry*.80,height*.84),(rx*.92,ry*.92,height*.55),(rx*.90,ry*.9,.014)]
    objs.append(ring_surface('Copa tejida',c,crown,FIBER))
    band=[(rx*.99,ry*.99,.025),(rx*1.025,ry*1.025,.028),(rx*1.021,ry*1.021,.081),(rx*.97,ry*.97,.080)]
    objs.append(ring_surface('Cinta',c,band,GREEN))
    for i in range(13):
        a=-pi/2+i*2*pi/13;normal=Vector((cos(a),sin(a),0));pos=Vector((cx+rx*1.025*cos(a),cy+ry*1.025*sin(a),z+.055))
        objs.append(gem('Escama de banda',pos,normal,.015,.021,.008,JADE if i%2 else JADE_DARK,6))
    # Small stylised iguana crest at rear: layered rounded scutes, no towering ornament.
    for i in range(4):
        pos=(cx,cy+ry*.65+i*.008,z+height*.69+i*.013)
        objs.append(gem('Cresta de iguana',pos,(0,1,.25),.023-i*.003,.025-i*.003,.012,GREEN,5))
    return join_piece('obj_iguanera_head',objs,arm,lambda v:{'head':1})
def cape(arm,parts):
    points=[x for n in ('Cuerpo','Ropa','Ropa2') if n in parts for x in world_points(parts[n])]
    top=bone(arm,'neck').z-.021;bottom=bone(arm,'hips').z+.05;h=top-bottom
    # Back-only mantle. Shoulders follow the chest, hem follows the spine.
    nr=17;nc=27;v=[];f=[];colors=[]
    for side in (-1,1):
        for i in range(nr):
            t=i/(nr-1);z=top-h*t
            width=.105+.11*sin(pi*t*.75)
            for j in range(nc):
                u=-1+2*j/(nc-1);x=u*width
                zz=z-.028*(u*u)*(1-t)-.024*sin(pi*t)*cos(u*pi)
                near=[p.y for p in points if abs(p.z-zz)<.052 and abs(p.x-x)<.052 and abs(p.x)<.25]
                back=max(near,default=.10)
                # Increasing slack toward rounded hem; gentle sewn folds.
                yy=back+.021+.023*t+.014*sin(u*pi*3.1+t*.8)*sin(pi*t)+side*.005
                v.append((x,yy,zz))
                col=mix(rgb('687e47'),rgb('324e32'),t*.55+u*u*.18)
                col=shade(col,.95+.07*cos(u*pi*5+t*5))
                colors.append(col)
    N=nr*nc
    for s in (0,1):
        for i in range(nr-1):
            for j in range(nc-1):
                a=s*N+i*nc+j;f.append((a,a+nc,a+nc+1,a+1))
    per=list(range(nc))+[i*nc+nc-1 for i in range(1,nr)]+list(range(N-2,N-nc-1,-1))+[i*nc for i in range(nr-2,0,-1)]
    for i,a in enumerate(per):
        b=per[(i+1)%len(per)];f.append((a,b,b+N,a+N))
    objs=[mesh('Paño dorsal',v,f,CLOTH,colors)]
    # Rolled leather edge, green scales at upper shoulder and hem.
    edge=[Vector(v[N+k])+Vector((0,.003,0)) for k in per];edge.append(edge[0]);objs.append(tube('Ribete de cuero',edge,.008,LEATHER,7))
    for i in [3,6,12,14]:
        t=i/(nr-1)
        for j in range(3,nc-3,4):
            if i%2:j0=j+1
            else:j0=j
            p=Vector(v[N+i*nc+j0])+Vector((0,.009,0));s=.016 if i<8 else .014
            objs.append(gem('Escama dorsal',p,(0,1,0),s,.020,.006,JADE if (i+j)%3 else JADE_DARK,5))
    # small clasp at the back collar, based on garment surface
    center=Vector(v[N+nc//2])+Vector((0,.015,0))
    objs.append(gem('Broche de capa',center,(0,1,0),.031,.021,.009,BRASS,6))
    def weights(p):
        t=max(0,min(1,(top-p.z)/max(h,.1)))
        if t<.42:
            a=t/.42;return {'chest':1-a,'spine_02':a}
        a=(t-.42)/.58;return {'spine_02':1-a,'spine':a}
    return join_piece('obj_iguanera_back',objs,arm,weights)
def torso_radii(points,z,band=.08):
    vs=[p for p in points if abs(p.z-z)<band and abs(p.x)<.32]
    if not vs:return (.14,.13,0.0)
    ymin=min(p.y for p in vs);ymax=max(p.y for p in vs)
    return max(abs(p.x) for p in vs)+.014,(ymax-ymin)/2+.016,(ymax+ymin)/2
def belt(arm,parts):
    pts=[p for name in ('Cuerpo','Ropa') if name in parts for p in world_points(parts[name])]
    old=parts.get('Cinto_1');z=bone(arm,'hips').z+.09
    if old:
        lo,hi=bounds([old]);z=hi.z-.045
    _,_,cy=torso_radii(pts,z,.045)
    def radius(a,zz):
        candidates=[sqrt(p.x*p.x+(p.y-cy)**2) for p in pts if abs(p.z-zz)<.04 and abs((atan2(p.y-cy,p.x)-a+pi)%(2*pi)-pi)<.20]
        return float(np.percentile(candidates,97)) if candidates else .12
    profile=[(-.002,-.03),(.006,-.035),(.015,-.025),(.015,.025),(.006,.035),(-.002,.03)]
    v=[];f=[];n=64
    for dr,dz in profile:
        for i in range(n):
            a=2*pi*i/n;r=radius(a,z+dz)+dr;v.append((r*cos(a),cy+r*sin(a),z+dz))
    for j in range(len(profile)):
        k=(j+1)%len(profile)
        for i in range(n):f.append((j*n+i,j*n+(i+1)%n,k*n+(i+1)%n,k*n+i))
    objs=[mesh('Cinturón de cuero',v,f,LEATHER)]
    for i in range(14):
        a=2*pi*i/14
        if abs((a+pi/2+pi)%(2*pi)-pi)<.25:continue
        r=radius(a,z)+.012;p=(r*cos(a),cy+r*sin(a),z)
        objs.append(gem('Escama de cinturón',p,(cos(a),sin(a),0),.015,.019,.007,JADE_DARK if i%2 else GREEN,6))
    front=(0,cy-radius(-pi/2,z)-.016,z)
    objs.append(gem('Hebilla de bronce',front,(0,-1,0),.040,.031,.014,BRASS,6))
    objs.append(gem('Piedra de hebilla',(0,front[1]-.012,z),(0,-1,0),.024,.023,.014,JADE,6))
    return join_piece('obj_iguanera_waist',objs,arm,lambda v:{'hips':.75,'spine':.25})
def amulet(arm,parts):
    pts=[p for name in ('Cuerpo','Ropa') if name in parts for p in world_points(parts[name])]
    top=bone(arm,'neck').z+.015;bottom=top-.16
    p=[]
    for i in range(33):
        a=2*pi*i/32;x=.088*cos(a);z=top-(.055+.10*(max(0,-sin(a))**1.2))
        near=[v.y for v in pts if abs(v.z-z)<.045 and abs(v.x-x)<.045]
        y=(min(near,default=-.08)-.022) if sin(a)<0 else (max(near,default=.07)+.020)
        p.append((x,y,z))
    # front half cord with stable collar curve (avoid crossing through the neck at the sides)
    frontpts=[]
    for i in range(17):
        a=pi+i*pi/16;x=.097*cos(a);z=top-.047-.105*(-sin(a))
        near=[v.y for v in pts if abs(v.z-z)<.042 and abs(v.x-x)<.055]
        y=min(near,default=-.08)-.018;frontpts.append((x,y,z))
    # back section of the cord follows neck, then joins the two front endpoints.
    backpts=[]
    for i in range(1,16):
        a=i*pi/16;x=.097*cos(a);z=top-.045+.018*sin(a)
        near=[v.y for v in pts if abs(v.z-z)<.04 and abs(v.x-x)<.039]
        y=max(near,default=.06)+.012;backpts.append((x,y,z))
    cord=frontpts+list(backpts)+[frontpts[0]]
    center=Vector(frontpts[8]);center.z-=.033;center.y-=.008
    objs=[tube('Cordón de fibra',cord,.006,STITCH,7),
          gem('Montura del amuleto',center,(0,-1,0),.036,.043,.010,BRASS,6),
          gem('Escama de jade',center+Vector((0,-.013,0)),(0,-1,0),.029,.034,.015,JADE,6)]
    return join_piece('obj_iguanera_amulet',objs,arm,lambda v:{'chest':1})
def boots(arm,parts):
    src=parts['Botas'];obj=src.copy();obj.data=src.data.copy();bpy.context.collection.objects.link(obj);obj.name='obj_iguanera_feet';obj.data.name=obj.name
    wp=world_points(src)
    obj.data.materials.clear()
    for m in [LEATHER,GREEN,DARK,BRASS]:obj.data.materials.append(m)
    lo,hi=bounds([src]);height=hi.z-lo.z
    for poly in obj.data.polygons:
        p=obj.matrix_world@poly.center;h=(p.z-lo.z)/height
        poly.material_index=2 if h<.18 else 1 if h>.79 else 0
    if not obj.data.uv_layers:uv(obj.data)
    # Use the original fitted boot geometry and weights, with separate ankle and cuff appliques.
    # Overlay a single skinned piece by transferring nearest boot skin weights to the trims.
    kd=KDTree(len(wp))
    for i,p in enumerate(wp):kd.insert(p,i)
    kd.balance();inverse={g.index:g.name for g in src.vertex_groups}
    def weights(p):
        _,i,_=kd.find(p); ws={inverse[g.group]:g.weight for g in src.data.vertices[i].groups if g.group in inverse and g.weight>1e-5}
        top=sorted(ws.items(),key=lambda q:q[1],reverse=True)[:4];s=sum(w for _,w in top) or 1
        return {n:w/s for n,w in top} or {'footL' if p.x>0 else 'footR':1}
    adorn=[]
    for s in [-1,1]:
        pp=[p for p in wp if p.x*s>0];z=max(p.z for p in pp)-.047
        near=[p for p in pp if abs(p.z-z)<.045]
        if not near:continue
        cx=(min(p.x for p in near)+max(p.x for p in near))/2;cy=(min(p.y for p in near)+max(p.y for p in near))/2
        rx=(max(p.x for p in near)-min(p.x for p in near))/2+.005;ry=(max(p.y for p in near)-min(p.y for p in near))/2+.005
        adorn.append(ring_surface('Puño de bota',(cx,cy,z),[(rx-.008,ry-.008,-.02),(rx+.005,ry+.005,-.025),(rx+.004,ry+.004,.026),(rx-.008,ry-.008,.022)],GREEN,n=32))
        for j in [-1,0,1]:
            p=(cx+j*.019,cy-ry-.012,z)
            adorn.append(gem('Escama de bota',p,(0,-1,0),.013,.018,.006,JADE,5))
        adorn.append(gem('Hebilla lateral',(cx+s*(rx+.014),cy-.012,z-.014),(s,0,0),.014,.014,.008,BRASS,6))
    trim=join_piece('obj_iguanera_feet__ribete',adorn,arm,weights)
    obj['itemId']='iguanera_feet';return [obj,trim]
def finger_ring(arm,parts):
    a=bone(arm,'ring_01R');b=bone(arm,'ring_02R');d=(b-a).normalized();c=a.lerp(b,.55)
    u=d.cross(Vector((0,0,1)))
    if u.length<.1:u=d.cross(Vector((0,1,0)))
    u.normalize();w=u.cross(d).normalized()
    if w.z<0:w=-w
    verts=[];faces=[];segments=48;sides=10
    for i in range(segments):
        angle=2*pi*i/segments;radial=u*cos(angle)+w*sin(angle)
        center=c+u*.012*cos(angle)+w*.0115*sin(angle)
        for j in range(sides):
            t=2*pi*j/sides;verts.append(center+.0028*(radial*cos(t)+d*sin(t)))
    for i in range(segments):
        k=(i+1)%segments
        for j in range(sides):
            l=(j+1)%sides;faces.append((i*sides+j,i*sides+l,k*sides+l,k*sides+j))
    objs=[mesh('Anillo de bronce',verts,faces,BRASS)]
    top=c+w*.014
    objs.append(gem('Engaste pequeño',top,w,.008,.007,.005,BRASS,6))
    objs.append(gem('Jade pequeño',top+w*.003,w,.006,.006,.006,JADE,6))
    return join_piece('obj_iguanera_ring',objs,arm,lambda v:{'ring_01R':1})
def actor(key):
    for old in list(bpy.data.objects):bpy.data.objects.remove(old,do_unlink=True)
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/models/heroes_vroid'/(key+'.glb')))
    imported=[o for o in bpy.data.objects if o not in before]
    arm=next(o for o in imported if o.type=='ARMATURE')
    # use neutral bind pose to construct pieces; exact original donor bones are kept.
    if arm.animation_data:
        arm.animation_data.action=None
        for t in arm.animation_data.nla_tracks:t.mute=True
    for p in arm.pose.bones:p.matrix_basis.identity()
    bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
    parts={o.name:o for o in imported if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)}
    # Only use the actual face/garments; skin names and hair variants are unchanged in game.
    assert all(n in parts for n in ['Cara_0','Cuerpo','Botas','Ropa','Ropa2']),(key,parts.keys())
    objs=[hat(arm,parts,key),cape(arm,parts),belt(arm,parts),amulet(arm,parts),*boots(arm,parts),finger_ring(arm,parts)]
    for o in objs:o.hide_render=False
    bpy.ops.object.select_all(action='DESELECT');arm.select_set(True)
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=arm
    bpy.ops.export_scene.gltf(filepath=str(GLB/(key+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_extras=True,export_yup=True,export_def_bones=False)
    # Reference bodies are kept in the editable for fitting. Hide competing pieces only in the review.
    for n,o in parts.items():
        if n.startswith(('Cara_1','Cara_2','Cara_3','Ceja_arched','Ceja_thick','Ceja_thin','Pelo_bun','Pelo_long')) or n in ['Botas','Cinto_1','Cinto_2']:
            o.hide_render=True;o.hide_viewport=True
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(key+'.blend')),copy=True)
    return arm,parts,objs
if __name__=='__main__':
    bpy.context.scene.render.fps=24
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else KEYS
    for key in (args or KEYS):actor(key)
