from pathlib import Path
import math,sys
import bpy,bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT=Path(__file__).resolve().parents[2]/'work'/'zorro_lobo_skins';ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts/blender'))
for _sub in ['mallas', 'texturas']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
import fg_bicho as fb
from fg_bicho import V,ss
SKINS=[
 [('Ascua','#b65337','#f6d5a3','#632e31','#fbb45d','#c88049'),('Carbón','#3c3a4b','#fde3bc','#252a40','#e28e4b','#e99540'),('Ceniza azul','#6d87a5','#d9eaf1','#394867','#a6d5ec','#53a9de'),('Manglar','#5c6a3a','#f0d49b','#343f36','#c2b46c','#a8ae56'),('Lavanda','#b39acb','#f4e7d9','#715b9b','#d7b7f3','#9b6bc6'),('Noche índigo','#333f72','#f1d4cd','#272c53','#d481c8','#dc78c4')],
 [('Humo','#647589','#e2e8e7','#37435c','#91e2dd','#7ad0df'),('Violeta','#655683','#e4d4ef','#43375d','#bfa2da','#b790e0'),('Bosque','#566d5a','#e1dbb3','#334a45','#b6d1a0','#73c2aa'),('Ámbar','#a37344','#f5e1ba','#63483b','#edb775','#edb755'),('Óxido','#a35343','#f1d6bd','#703d3a','#e9a481','#e6895c'),('Hielo','#95b3ce','#f5f3e9','#5278a3','#7ec2e6','#70b9e4')]
]
SLOTS={'pelaje':'#ffffff','oreja':'#ffffff','iris':'#ffffff','ojo':'#ffffff','pupila':'#ffffff','reflejo':'#ffffff','borde':'#ffffff','nariz':'#ffffff'}
def hexrgb(s):return np.array([int(s[i:i+2],16)/255 for i in (1,3,5)])

def coat(co,idx,skin,slot):
    s=1 if idx==0 else 1.57; x,y,z=(co/s).T
    _,base,bib,dark,accent,eye=skin
    base,bib,dark,accent,eye=map(hexrgb,(base,bib,dark,accent,eye))
    if slot in ('oreja','iris','ojo','pupila','reflejo','borde','nariz'):
        col={'oreja':bib*.68+base*.28+np.array([.055,.019,.025]),'iris':eye,'ojo':np.array([.94,.91,.85]),'pupila':np.array([.054,.042,.058]),'reflejo':np.array([1,.98,.94]),'borde':dark*.58,'nariz':dark*.35+np.array([.06,.05,.05])}[slot]
        if slot=='iris':
            value=.91+.15*ss(.46,.51,z)
            return np.clip(col[None,:]*value[:,None],0,1)
        return np.tile(col,(len(x),1))
    pale=np.maximum((1-ss(.303,.421,z))*ss(-.122,-.365,y),
        (1-ss(.428,.477,z))*ss(-.365,-.524,y))
    pale=np.maximum(pale,ss(.53,.69,y))
    if idx==1:pale=np.maximum(pale,ss(-.20,-.405,y)*(1-ss(.405,.53,z))*.95)
    paws=1-ss(.075,.202,z)
    top=ss(.41,.55,z)*(1-ss(-.40,-.54,y))
    color=base*(1-top[:,None]*.46)+dark*top[:,None]*.46
    color=color*(1-pale[:,None])+bib*pale[:,None]
    mask=ss(.035,.082,abs(x))*ss(-.32,-.14,y)*(1-ss(.253,.33,y))*ss(.29,.365,z)*(1-ss(.52,.60,z))
    curve=.447+.029*np.sin(16*y)+.020*np.sin(25*y+.5)
    stripes=ss(.021,.006,abs(z-curve))*.80+ss(.014,.004,abs(z-curve+.050))*.70
    pattern=np.clip(stripes*mask,0,1)
    forehead=ss(-.415,-.48,y)*(1-ss(-.525,-.58,y))*ss(.47,.51,z)
    pattern=np.maximum(pattern,forehead*ss(.026,.006,abs(x)*.85+(.47-z)*.24))
    tail=ss(.32,.44,y)*ss(.046,.011,abs(z-(.43+.026*np.sin(y*14)+.19*(y-.35))))
    pattern=np.maximum(pattern,.8*tail)
    color=color*(1-pattern[:,None])+accent*pattern[:,None]
    color=color*(1-paws[:,None])+((bib*.87+accent*.1) if idx else dark)*paws[:,None]
    nose=ss(-.553,-.591,y)*ss(.378,.434,z)
    if idx:nose=ss(-.524,-.566,y)*ss(.412,.458,z)
    color=color*(1-nose[:,None])+(dark*.55)*nose[:,None]
    fur=.975+.019*np.sin(175*x+39*y+130*z)+.011*np.sin(758*x+110*z+88*y)
    return np.clip(color*fur[:,None],0,1)

def paint_model(idx):
    identity=['zorro','lobo_espiritual'][idx]
    b=fb.Bicho(identity,SLOTS);bn=[]
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/models'/(identity+'.glb')))
    body=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.name in ('Fox','Wolf'))
    arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    # Work in meters with the source transform restored on export.
    W=body.matrix_world.copy(); inv=W.inverted();s=1 if idx==0 else 1.57
    me=body.data;bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table()
    remove=[]
    for f in bm.faces:
        name=me.materials[f.material_index].name
        y=sum((W@v.co).y for v in f.verts)/len(f.verts)
        if name in ('trim','brillo_gear') or (name=='brillo_trim' and y<.50*s) or (idx==0 and y>.302):remove.append(f)
    bmesh.ops.delete(bm,geom=remove,context='FACES')
    unused=[v for v in bm.verts if not v.link_faces]
    if unused:bmesh.ops.delete(bm,geom=unused,context='VERTS')
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000018)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(me);bm.free()
    if me.has_custom_normals:
        bpy.context.view_layer.objects.active=body
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    me.materials.clear();me.materials.append(b.material('pelaje'))
    for v in me.vertices:
        p=W@v.co
        fx=ss(-.36*s,-.47*s,p.y)*ss(.27*s,.47*s,p.z)
        p.x*=1+(0.235 if idx==0 else .13)*fx
        p.y+=max(0,(-.48*s-p.y))*(.205 if idx==0 else .079)
        p.z+=(p.z-.448*s)*(.07 if idx==0 else .035)*fx
        # Broader tail plume and a flowing lower wolf tail.
        t=ss(.23*s,.54*s,p.y)
        zw=(.431 if idx==0 else .421)*s
        p.x*=1+t*(.54 if idx==0 else .29)
        p.z=zw+(p.z-zw)*(1+t*(.52 if idx==0 else .35))
        p.z+=t*(.044 if idx==0 else -.084)*s
        v.co=inv@p
    for f in me.polygons:f.material_index=0;f.use_smooth=True
    fb.mod(body,'SUBSURF',levels=1)
    for f in body.data.polygons:f.use_smooth=True
    fb.mod(body,'DECIMATE',ratio=min(1,6900/fb.ntris(body)),use_collapse_triangulate=True)
    # Use actual body surface for inset eyes before adding the cheek tufts.
    dg=bpy.context.evaluated_depsgraph_get();tree=BVHTree.FromObject(body,dg)
    def hit(x,y,z,sign):
        a=inv@V((x,y,z));direction=(inv.to_3x3()@V((-sign,0,0))).normalized()
        q=tree.ray_cast(a,direction)[0]
        return W@q if q else None
    def add(o,job):
        bn.append((o,job));return o
    for sign,side in [(1,'L'),(-1,'R')]:
        y=(-.478 if idx==0 else -.457)*s;z=(.474 if idx==0 else .492)*s
        q=hit(sign*.42*s,y,z,sign)
        if q is None:q=V((sign*.060*s,y,z))
        # Almond eyes: shallow layered bevels and a wide side/front viewing angle.
        normal=V((sign*.68,-.72,.027)).normalized();tangent=V((sign*.72,.68,0)).normalized();vertical=normal.cross(tangent)
        if vertical.z<0:vertical=-vertical
        def lens(name,center,wide,high,depth,mat,rings=9):
            verts=[];faces=[]
            for f,t in [(0,0),(.45,.80),(.86,1.0),(1.0,.88)]:
                for j in range(16):
                    a=math.tau*j/16; c=math.cos(a);si=math.sin(a)
                    verts.append(center+tangent*(wide*t*c)+vertical*(high*t*(si*(.78+.22*abs(si))+.17*c))+normal*(depth*(1-f*f)))
            for k in range(3):
                for j in range(16):
                    a=k*16+j;r=k*16+(j+1)%16;faces.append((a,r,r+16,a+16))
            faces.append(tuple(reversed(range(48,64))))
            return add(b.obj(name,verts,faces,mat),'Head')
        lens('linea_'+side,q-normal*.0038*s,.039*s,.028*s,.0065*s,'borde')
        lens('blanco_'+side,q-normal*.001*s,.033*s,.023*s,.0058*s,'ojo')
        iris=q+normal*.0035*s-tangent*.0055*s
        lens('iris_'+side,iris,.018*s,.021*s,.0051*s,'iris')
        lens('pupila_'+side,iris+normal*.007*s,.007*s,.016*s,.0027*s,'pupila')
        lens('luz_'+side,iris+normal*.009*s+vertical*.008*s-tangent*.004*s,.0039*s,.0049*s,.0017*s,'reflejo')
        for i in range(3 if idx else 2):
            yy=(-.409+.028*i)*s;zz=(.427-.021*i)*s
            root=hit(sign*.4*s,yy,zz,sign)
            if root is None:root=V((sign*.075*s,yy,zz))
            p2=root+V((sign*(.021+.005*i)*s,.036*s,(-.009-.004*i)*s))
            p3=root+V((sign*(.040+.004*i)*s,.068*s,(-.020-.005*i)*s))
            add(b.tube('mechon_mejilla_'+side+str(i),[root-normal*.016*s,root.lerp(p2,.66),p2,p3],[.026*s,.029*s,.020*s,.0018*s],'pelaje',seg=10,flat=.48,up=(0,0,1)),'Neck3' if i>=2 else 'Head')
        n=5 if idx else 3
        for i in range(n):
            yy=(-.24+.021*i)*s;zz=(.385-.027*i)*s
            q=hit(sign*.40*s,yy,zz,sign)
            if not q:continue
            add(b.tube('gola_'+side+str(i),[q-V((sign*.018*s,0,0)),q+V((sign*.010*s,.028*s,-.026*s)),q+V((sign*.024*s,.059*s,-.040*s))],[.028*s,.029*s,.0016*s],'pelaje',seg=10,flat=.52),'Neck2' if i<3 else 'Neck1')
        # Sculpted inner ear fits the original joint chain and rotates with it.
        c1=arm.matrix_world@arm.data.bones['Ear1.'+side].head_local
        c4=arm.matrix_world@arm.data.bones['Ear4.'+side].head_local
        p1=c1.lerp(c4,.24)+V((0,-.012*s,.011*s));p2=c1.lerp(c4,.56)+V((0,-.019*s,.020*s));p3=c1.lerp(c4,.86)+V((0,-.017*s,.022*s))
        add(b.tube('interior_'+side,[p1,p2,p3],[.021*s,.021*s,.0018*s],'oreja',seg=11,flat=.26,up=(0,0,1)),'Ear2.'+side)
    # Fit a modeled nose directly to the shortened muzzle.
    z=(.404 if idx==0 else .449)*s
    origin=inv@V((0,-1.3*s,z));direction=(inv.to_3x3()@V((0,1,0))).normalized()
    q=tree.ray_cast(origin,direction)[0]
    np0=W@q if q else V((0,-.56*s,z))
    add(b.ellipsoid('nariz',np0+V((0,-.006*s,.005*s)),(.021*s,.014*s,.014*s),'nariz',seg=14,rings=8),'Head')
    if idx==0:
        pts=[(0,.205,.414),(0,.25,.415),(0,.308,.419),(0,.375,.423),(.001,.435,.427),(.007,.502,.445),(.011,.565,.468),(.012,.621,.476),(.005,.664,.487),(-.006,.713,.494)]
        radii=[.040,.048,.066,.084,.103,.099,.083,.058,.032,.002]
        tail=b.tube('cola_plumosa',pts,radii,'pelaje',seg=20,flat=1.25)
        bn.append((tail,'cola'))
    for ob,bone in bn:
        if bone=='cola':
            axis=[(arm.matrix_world@arm.data.bones['Tail'+str(i)].head_local).y for i in range(1,9)]
            groups=[ob.vertex_groups.new(name='Tail'+str(i)) for i in range(1,9)]
            for v in ob.data.vertices:
                j=max(0,min(6,int(np.searchsorted(axis,v.co.y)-1)))
                t=float(np.clip((v.co.y-axis[j])/(axis[j+1]-axis[j]),0,1))
                if 1-t>0:groups[j].add([v.index],1-t,'REPLACE')
                if t>0:groups[j+1].add([v.index],t,'REPLACE')
        else:b.rigido(ob,bone)
        for v in ob.data.vertices:v.co=inv@v.co
        ob.matrix_world=W
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    for ob,_ in bn:ob.select_set(True)
    bpy.context.view_layer.objects.active=body
    bpy.ops.object.join()
    body=bpy.context.view_layer.objects.active;body.matrix_world=W
    # Ensure no empty skin slots after seam merge.
    for v in body.data.vertices:
        if not any(g.weight>.001 for g in v.groups):body.vertex_groups['Torso'].add([v.index],1,'REPLACE')
    for a in list(body.data.color_attributes):body.data.color_attributes.remove(a)
    b.piezas=[body];b.uv()
    # Rasterize surface position and slot once. The six textures reuse exactly one mesh and UV.
    n=864;uv=body.data.uv_layers.active.data
    body.data.calc_loop_triangles()
    co=np.array([W@v.co for v in body.data.vertices])
    xyz=np.zeros((n,n,3),np.float32);labels=np.zeros((n,n),np.int8)-1
    slots=[m.name for m in body.data.materials]
    for tri in body.data.loop_triangles:
        pp=np.array([uv[i].uv[:] for i in tri.loops])*n-.5;lo=np.maximum(0,np.floor(pp.min(0)).astype(int));hi=np.minimum(n-1,np.ceil(pp.max(0)).astype(int))
        xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));u=pp[1]-pp[0];v=pp[2]-pp[0];det=u[0]*v[1]-u[1]*v[0]
        if abs(det)<1e-8:continue
        a=((xx-pp[0,0])*v[1]-(yy-pp[0,1])*v[0])/det;c=(u[0]*(yy-pp[0,1])-u[1]*(xx-pp[0,0]))/det
        ok=(a>=-.002)&(c>=-.002)&(a+c<=1.002)
        if not ok.any():continue
        q=co[list(tri.vertices)];xyz[yy[ok],xx[ok]]=q[0]+a[ok,None]*(q[1]-q[0])+c[ok,None]*(q[2]-q[0]);labels[yy[ok],xx[ok]]=tri.material_index
    for _ in range(7):
        for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
            l0=np.roll(labels,(dy,dx),(0,1));p0=np.roll(xyz,(dy,dx),(0,1));ok=(labels<0)&(l0>=0);labels[ok]=l0[ok];xyz[ok]=p0[ok]
    for i,skin in enumerate(SKINS[idx]):
        atlas=np.zeros((n,n,4),np.float32);atlas[:,:,:3]=hexrgb(skin[1]);atlas[:,:,3]=1
        for j,slot in enumerate(slots):
            ok=labels==j
            if ok.any():atlas[ok,:3]=coat(xyz[ok],idx,skin,slot)
        im=bpy.data.images.new(identity+'_aspecto_'+str(i+1),n,n,alpha=False);im.pixels.foreach_set(atlas.ravel())
        im.filepath_raw=str(OUT/'texturas'/f'{identity}_{i+1}.png');im.file_format='PNG';im.save();im.pack()
        if i==0:base_image=im
    n2=1024;x,y=np.meshgrid(np.arange(n2),np.arange(n2))
    detail=.080*np.sin(.25*x+.39*y)+.025*np.sin(.94*x+.28*y)
    normal=np.stack([.5+detail,.5+.032*np.sin(.43*y-.19*x),np.sqrt(np.maximum(0,1-(detail*2)**2))*.5+.5,np.ones_like(detail)],axis=-1).astype(np.float32)
    normal_image=bpy.data.images.new(identity+'_normal',n2,n2,alpha=False);normal_image.colorspace_settings.name='Non-Color'
    normal_image.pixels.foreach_set(normal.ravel());normal_image.filepath_raw=str(OUT/'texturas'/f'{identity}_normal.png');normal_image.file_format='PNG';normal_image.save();normal_image.pack()
    material=bpy.data.materials.new(identity+'_pelaje');material.use_nodes=True
    nt=material.node_tree;bs=nt.nodes.get('Principled BSDF');t=nt.nodes.new('ShaderNodeTexImage');t.image=base_image;nt.links.new(t.outputs['Color'],bs.inputs['Base Color'])
    nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.16;tn=nt.nodes.new('ShaderNodeTexImage');tn.image=normal_image;nt.links.new(tn.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
    bs.inputs['Roughness'].default_value=.71
    body.data.materials.clear();body.data.materials.append(material)
    for p in body.data.polygons:p.material_index=0;p.use_smooth=True
    bpy.ops.object.select_all(action='DESELECT');arm.select_set(True);body.select_set(True);bpy.context.view_layer.objects.active=arm
    # Mesh export retains the original transform; the donor clips are grafted unchanged.
    bpy.ops.export_scene.gltf(filepath=str(OUT/'mallas'/(identity+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_apply=False,export_vertex_color='NONE')
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(identity+'_escultura.blend')))
    print(identity,fb.ntris(body),flush=True)
for i in range(2):paint_model(i)
