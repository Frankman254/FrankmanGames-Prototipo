"""Satos originales: escultura continua, atlas de pelo y rig del sato productivo."""
from pathlib import Path
import sys, math
import bpy
import numpy as np
from mathutils import Vector
ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parents[2]/'work'/'satos'
for _sub in ['glb', 'texturas']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
sys.path.insert(0, str(ROOT/'scripts/blender'))
import fg_bicho as fb
from fg_bicho import ss, V, R

# Exact bone positions and actions from the existing in-house rig.
source = (ROOT/'scripts/blender/enemigos_rebanada.py').read_text()
exec(source[source.index('def M('):source.index('def pieza(')])
rig_source = source[source.index('    bones = [',source.index('def bestia')):source.index("    return b.exportar('bestia.glb'")]
# Model colors are original and independent of the old generic palette.
VARIANTS = [
    ('sato_cimarron', '#a5754e', '#e0c098', '#514137', 1.0),
    ('sato_aullador', '#60534d', '#b4a18d', '#302c2c', 0.97),
    ('sato_jefe', '#aa926b', '#e6cfaa', '#534c43', 1.18),
]

def coat(co, idx):
    x,y,z = co.T
    dark = ss(.48,.69,z) * (.68 + .23*np.sin(7*y+9*x))
    pale = (1-ss(.37,.55,z))*(.35+.65*ss(.095,.025,abs(x)))
    pale = np.maximum(pale,.85*(1-ss(.034,.095,abs(x)))*ss(-.19,-.32,y)*ss(.42,.50,z)*(1-ss(.70,.77,z)))
    pale = np.maximum(pale,.72*(1-ss(.13,.23,z)))
    pale = np.maximum(pale*ss(-.18,-.38,y), (1-ss(.02,.085,abs(x)))*ss(-.52,-.69,y)*.7)
    phase = 65*y+17*np.sin(15*z)+5*np.sin(24*x)
    stripe = ss(.1,.75,np.sin(phase)) * ss(.45,.62,z)
    if idx==1: dark = np.maximum(dark,.63*stripe)
    else: dark = np.maximum(dark,.30*stripe)
    mud = (1-ss(.07,.21,z)) * (.45+.35*np.sin(32*x+37*y+15*z)**2)
    base,cream,shadow=map(np.array,map(fb.lin, VARIANTS[idx][1:4]))
    color = base*(1-dark[:,None])+shadow*dark[:,None]
    color = color*(1-pale[:,None]*.84)+cream*pale[:,None]*.84
    color = color*(1-mud[:,None]*.58)
    # Directional fine hair plus mottling, not a tiled noisy texture.
    fur = np.sin(1090*x+190*z+85*y+3*np.sin(50*y))*.026 + np.sin(560*z+85*y)*.019
    mottling = .93 + .075*np.sin(53*x+41*y)*np.sin(35*z-18*y) + fur
    color *= mottling[:,None]
    if idx==2:
        scar = ss(.008,.003,abs(y+.21+.56*(z-.59))) * ss(.49,.55,z)*(1-ss(.64,.69,z))*ss(.06,.12,x)
        color = color*(1-.7*scar[:,None])+np.array(fb.lin('#bf8a77'))*.7*scar[:,None]
    return np.clip(color,0,1)

def bake_atlas(b, idx):
    ob=b.body
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active=ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=R(68), island_margin=.015)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Rasterize the anatomical coat into a real UV atlas with a separate fine-grained material.
    n=1024
    atlas=np.zeros((n,n,4),np.float32)
    uv=ob.data.uv_layers.active.data
    ob.data.calc_loop_triangles()
    co=fb.coords(ob)
    for tri in ob.data.loop_triangles:
        p=np.array([uv[k].uv[:] for k in tri.loops])*n-.5
        low=np.maximum(0,np.floor(p.min(0)).astype(int)); hi=np.minimum(n-1,np.ceil(p.max(0)).astype(int))
        xx,yy=np.meshgrid(np.arange(low[0],hi[0]+1),np.arange(low[1],hi[1]+1))
        u=p[1]-p[0]; v=p[2]-p[0]; det=u[0]*v[1]-u[1]*v[0]
        if abs(det)<1e-7: continue
        a=((xx-p[0,0])*v[1]-(yy-p[0,1])*v[0])/det
        c=(u[0]*(yy-p[0,1])-u[1]*(xx-p[0,0]))/det
        mask=(a>=-.002)&(c>=-.002)&(a+c<=1.002)
        if not mask.any(): continue
        q=co[list(tri.vertices)]
        xyz=q[0]+a[mask,None]*(q[1]-q[0])+c[mask,None]*(q[2]-q[0])
        slot=ob.data.materials[tri.material_index].name
        if slot=='pelaje': rgb=coat(xyz,idx)
        else:
            colors={'trufa':'#302622','oreja':'#886453','iris':'#a67c3b','pupila':'#1e1714','diente':'#d6cabc','labio':'#392824'}
            rgb=np.tile(fb.lin(colors[slot]),(len(xyz),1))
        atlas[yy[mask],xx[mask],:3]=rgb
        atlas[yy[mask],xx[mask],3]=1
    # Extend edges to avoid mipmap bleeding. Interior remains opaque.
    for _ in range(8):
        for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
            roll=np.roll(atlas,(dy,dx),axis=(0,1))
            mask=(atlas[:,:,3]==0)&(roll[:,:,3]>0)
            atlas[mask]=roll[mask]
    atlas[atlas[:,:,3]==0,:3]=np.array(fb.lin(VARIANTS[idx][1]))
    atlas[:,:,3]=1
    image=bpy.data.images.new('Pelaje_'+VARIANTS[idx][0],width=n,height=n,alpha=False)
    atlas[:,:,:3]=np.power(atlas[:,:,:3],.58)
    image.pixels.foreach_set(atlas.ravel())
    image.filepath_raw=str(OUT/'texturas'/(VARIANTS[idx][0]+'.png')); image.file_format='PNG'; image.save(); image.pack()
    material=bpy.data.materials.new('Sato_pelaje_original')
    material.use_nodes=True
    nt=material.node_tree; bs=nt.nodes.get('Principled BSDF')
    tex=nt.nodes.new('ShaderNodeTexImage'); tex.image=image
    nt.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.78
    ob.data.materials.clear(); ob.data.materials.append(material)
    for p in ob.data.polygons: p.material_index=0
    col=ob.data.color_attributes.get('Col')
    if col: ob.data.color_attributes.remove(col)

def sculpt(idx):
    id,_,_,_,scale=VARIANTS[idx]
    b=fb.Bicho('FG_Bestia',{k:'#ffffff' for k in ('pelaje','trufa','oreja','iris','pupila','diente','labio')})
    lean=[1,.87,1.16][idx]
    m=fb.Meta('sato_meta',res=.007)
    m.ell((0,-.20,.535),.146*lean,.190,.168)
    m.ell((0,-.07,.516),.132*lean,.167,.132)
    m.ell((0,.11,.555),.105*lean,.175,.105)
    m.ell((0,.30,.545),.125*lean,.145,.125)
    m.ell((0,-.34,.635),.125*lean,.145,.132,rot=(R(-31),0,0))
    m.ell((0,-.43,.708),.117*lean,.115,.111,rot=(R(-26),0,0))
    m.ell((0,-.51,.762),.113*lean,.124,.102)
    m.ell((0,-.60,.735),.072*lean,.116-(.012 if idx==2 else 0),.058)
    m.ell((0,-.674,.735),.055*lean,.068,.040)
    for s in (-1,1):
        m.ell((.048*s,-.568,.726),.054*lean,.069,.052)
        m.ell((.080*s,-.22,.515),.064*lean,.089,.13)
        m.ell((.083*s,.315,.475),.069*lean,.102,.137,rot=(R(-17),0,0))
        def leg(pts,rs):
            for k in range(len(pts)-1):
                a,c=V(pts[k]),V(pts[k+1])
                n=max(2,int((a-c).length/(min(rs[k:k+2])*.52)))
                for j in range(n):
                    t=j/n
                    m.ball(a.lerp(c,t),rs[k]*(1-t)+rs[k+1]*t)
            m.ball(V(pts[-1]),rs[-1])
        leg([(s*.085,-.238,.45),(s*.088,-.20,.29),(s*.085,-.225,.075),(s*.085,-.233,.045)],[.052*lean,.032*lean,.022*lean,.029*lean])
        leg([(s*.085,.32,.43),(s*.09,.25,.30),(s*.088,.367,.15),(s*.085,.35,.06)],[.063*lean,.041*lean,.022*lean,.026*lean])
        for y in (-.262,.322):
            m.ell((s*.085,y,.033),.036*lean,.052,.027)
    tr=b.esculpir('tronco',m,'pelaje',voxel=.0065,smooth=(.45,5),tris=6200)
    # Scapula and ribs, subtle sculpts under a short coat.
    co=fb.coords(tr); x,y,z=co.T
    ribs=ss(.065,.11,abs(x))*ss(-.29,-.20,y)*(1-ss(.02,.11,y))*ss(.40,.47,z)*(1-ss(.58,.63,z))
    co[:,0]+=np.sign(x)*ribs*.0035*np.cos((y+.2)*105)
    fb.set_coords(tr,co)
    from mathutils.bvhtree import BVHTree
    bvh=BVHTree.FromObject(tr,bpy.context.evaluated_depsgraph_get())
    nosehit=bvh.ray_cast(V((0,-1,.739)),V((0,1,0)),1)[0]
    noseY=nosehit.y if nosehit else -.69
    b.ellipsoid('trufa',(0,noseY,.744),(.027*lean,.019,.017),'trufa',seg=16,rings=9)
    b.ellipsoid('quijada',(0,-.615,.706),(.048*lean,.106,.024),'pelaje',seg=18,rings=10)
    b.ellipsoid('boca',(0,-.628,.723),(.030*lean,.069,.007),'labio',seg=10,rings=5)
    for s in (-1,1):
        hit=bvh.ray_cast(V((s*.5,-.565,.786)),V((-s,0,0)),1)[0]
        ex=hit.x if hit else s*.063*lean
        b.ellipsoid(f'ojo_{s}',(ex,-.565,.786),(.008,.017,.010),'labio',rot=(0,0,R(-25*s)),seg=12,rings=8)
        b.ellipsoid(f'iris_{s}',(ex+s*.007,-.570,.786),(.005,.010,.009),'iris',seg=12,rings=8)
        b.ellipsoid(f'pupila_{s}',(ex+s*.010,-.573,.786),(.0025,.004,.006),'pupila',seg=10,rings=6)
        b.ellipsoid(f'colmillo_{s}',(s*.023,-.679,.705),(.004,.004,.008),'diente',seg=8,rings=6)
        # Tapered cartilage with a curved fold and modeled depression. A single
        # closed surface, with dark inner faces following the ear's contour.
        erect=idx==1 and s==1
        if erect:
            pts=[(s*.052*lean,-.473,.786),(s*.065*lean,-.475,.823),(s*.084*lean,-.477,.865),(s*.092*lean,-.482,.900),(s*.091*lean,-.487,.915)]
            widths=[.034,.044,.031,.014,.001]
        else:
            shift=.008 if idx==2 and s<0 else 0
            pts=[(s*.053*lean,-.47,.786),(s*.074*lean,-.468,.826),(s*.101*lean,-.485,.856),(s*.117*lean,-.514,.854-shift),(s*.119*lean,-.542,.833-shift),(s*.110*lean,-.556,.816-shift)]
            widths=[.034,.043,.036,.027,.013,.001]
        path=[V(p) for p in pts]
        verts=[];faces=[];slots=[];seg=12
        for i,pt in enumerate(path):
            tangent=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
            axis=tangent.cross(V((0,1,0))).normalized()
            normal=axis.cross(tangent).normalized()
            for j in range(seg):
                angle=2*math.pi*j/seg
                v=pt+axis*(widths[i]*math.cos(angle))+normal*(max(.002,widths[i]*.32)*math.sin(angle))
                if 0<i<len(path)-1 and math.sin(angle)>0:
                    v-=normal*(.006*math.sin(angle))
                verts.append(tuple(v))
        for i in range(len(path)-1):
            for j in range(seg):
                k=i*seg+j;n=i*seg+(j+1)%seg
                faces.append((k,n,n+seg,k+seg))
                slots.append('oreja' if 0<i<len(path)-2 and 2<=j<=4 else 'pelaje')
        faces.extend([tuple(reversed(range(seg))),tuple(range((len(path)-1)*seg,len(path)*seg))])
        slots.extend(['pelaje','pelaje'])
        ear=b.obj(f'oreja_{s}',verts,faces,slots)
        fb.mod(ear,'SUBSURF',levels=1)
    for s,side in [(1,'L'),(-1,'R')]:
        for front,y in [('F',-.288),('B',.296)]:
            for k in (-1,0,1):
                b.ellipsoid(f'una_{front}{side}_{k}',(s*.085+k*.015,y,.022),(.006,.012,.005),'trufa',seg=8,rings=5)
    b.tube('cola',[(0,.346,.55),(0,.445,.574),(0,.549,.610),(0,.62,.645),(0,.682,.677),(0,.729,.696)],[.037*lean,.033*lean,.025,.019,.012,.004],'pelaje',seg=12)
    # Same weighting algorithm and clips, with head appendages mapped to the original joint.
    local=rig_source.replace("nm in ('quijada',)","nm in ('quijada','boca')").replace("        elif nm == 'cola':", "        elif nm.startswith('una_'):\n            b.rigido(ob, ('pawF' if nm[4]=='F' else 'foot')+nm[5])\n        elif nm == 'cola':").replace("('ojo', 'pupila', 'oreja', 'trufa')","('ojo', 'iris', 'pupila', 'oreja', 'trufa')")
    # Run up to the union, then create the texture before animations.
    before,after=local.split("    def pata(n,")
    exec(before[4:].replace("\n    ","\n"),dict(globals(),b=b))
    bake_atlas(b,idx)
    # Root scale is uniform; all variants retain the same skeletal rest coordinates.
    b.rig.scale=(scale,scale,scale)
    exec(("    def pata(n,"+after)[4:].replace("\n    ","\n"),dict(globals(),b=b))
    fb.ROOT=str(OUT)
    # Export directly to review folder.
    ad=b.rig.animation_data_create(); ad.action=None
    for action in b.actions:
        track=ad.nla_tracks.new(); track.name=action.name
        track.strips.new(action.name,int(action.frame_range[0]),action)
    for pb in b.rig.pose.bones:
        pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0); pb.scale=(1,1,1)
    b.scene.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT'); b.rig.select_set(True); b.body.select_set(True)
    bpy.context.view_layer.objects.active=b.rig
    bpy.ops.export_scene.gltf(filepath=str(OUT/'glb'/(id+'.glb')),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_apply=False,export_vertex_color='NONE')
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(id+'.blend')))
    print(id,fb.ntris(b.body),len(b.rig.data.bones),[a.name for a in b.actions],flush=True)

for i in range(3): sculpt(i)
