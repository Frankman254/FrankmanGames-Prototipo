from pathlib import Path
import sys,math
import bpy,bmesh
import numpy as np
from mathutils import Vector,Matrix
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).resolve().parents[2]/'work'/'trampero_curandero'
for _sub in ['glb', 'texturas']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(ROOT/'scripts/blender'))
import fg_bicho as fb
from fg_bicho import V,R,ss
source=(ROOT/'scripts/blender/enemigos_rebanada.py').read_text()
exec(source[source.index('def M('):source.index('def pieza(')])
exec(source[source.index('def biped_bones('):source.index('def arquero(')])
PALETTE=[{'shirt':'#77783d','pants':'#553323','leather':'#834e30','trim':'#b79760','skin':'#d4a07d','straw':'#ddbd77','wood':'#815130','bone':'#e8d4a8','sash':'#513322','vest':'#633d2c','hair':'#372a24'}, {'shirt':'#dfc8a0','pants':'#d4bb89','leather':'#714026','trim':'#d7a957','skin':'#cc936d','straw':'#d4aa60','wood':'#75462a','bone':'#e7cf9b','sash':'#396b67','vest':'#63382c','hair':'#a29a92'}]
def tint(m,color):
    bs=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if bs and not bs.inputs['Base Color'].is_linked: bs.inputs['Base Color'].default_value=(*fb.lin(color),1)
def clean_import(b,old,k):
    model='oraculo' if old else 'cazador'
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/models/heroes_h'/(model+'.glb')))
    new=[]
    keep=['Cara_0','Ojos','Ceja_thick' if old else 'Ceja_natural','Pelo_short']
    for node in list(bpy.context.scene.objects):
        if node.type!='MESH' or node.name not in keep:continue
        mesh=node.data.copy()
        bm=bmesh.new();bm.from_mesh(mesh)
        deform=bm.verts.layers.deform.active
        if deform:bm.verts.layers.deform.remove(deform)
        bm.to_mesh(mesh);bm.free()
        ob=b.link(bpy.data.objects.new('hum_'+node.name,mesh))
        for v in mesh.vertices:
            p=node.matrix_world@v.co
            p.x*=1.12 if old else 1.07
            # Facial silhouette distinguishes the two characters.
            if node.name=='Pelo_short':
                p.x*=1.12
                if p.z<1.73:p.z+=.012 if old else -.025
            if old:
                p.z+=.013*ss(1.60,1.49,p.z)
                p.x*=.94+.12*ss(1.64,1.49,p.z)
            p.z=(p.z-.145)*k
            p.y=(p.y-.025)*k
            p.x*=k
            v.co=p
        for mat in mesh.materials:
            if mat:
                # Textures remain the original license-tracked artist/VRoid inputs.
                for n in mat.node_tree.nodes:
                    if n.type=='TEX_IMAGE' and n.image:
                        im=n.image
                        if max(im.size)>1024:
                            factor=1024/max(im.size);im.scale(max(1,round(im.size[0]*factor)),max(1,round(im.size[1]*factor)))
                        im.pack()
                if 'hair' in mat.name: tint(mat,'#a6a19c' if old else '#3c2720')
                if ':skin' in mat.name:tint(mat,PALETTE[old]['skin'])
                if ':rostro' in mat.name:
                    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
                    for name in ['Metallic','Roughness']:
                        for link in list(bs.inputs[name].links):mat.node_tree.links.remove(link)
                    bs.inputs['Metallic'].default_value=0;bs.inputs['Roughness'].default_value=.76
                    for link in bs.inputs['Base Color'].links:
                        tex=link.from_node
                        if tex.type=='TEX_IMAGE' and tex.image:
                            im=tex.image;px=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32);im.pixels.foreach_get(px);px=px.reshape(-1,4)
                            r,g,bl=px[:,:3].T
                            mask=(r>g*1.08)&(g>bl*1.05)&(r>.22)&(g>.11)&(bl>.045)
                            target=np.array(fb.lin(PALETTE[old]['skin']))
                            luminance=(r+g+bl)/3
                            blend=.73*ss(.13,.22,luminance)
                            px[mask,:3]=px[mask,:3]*(1-blend[mask,None])+target[None,:]*blend[mask,None]
                            im.pixels.foreach_set(px.ravel());im.filepath_raw=str(OUT/'texturas'/f'cara_{old}.png');im.file_format='PNG';im.save();im.pack()
        if old and node.name=='Pelo_short':
            mesh.materials.clear();mesh.materials.append(b.material('hair'))
        fb.set_col(ob,np.ones(len(mesh.vertices)))
        new.append(ob)
    # Real human forearms/hands from CC0 base, transferred to lowered arm position.
    src=bpy.data.objects.get('Mangas')
    if src:
        for sign,side in [(1,'L'),(-1,'R')]:
            mesh=src.data.copy(); bm=bmesh.new();bm.from_mesh(mesh);bm.faces.ensure_lookup_table()
            dead=[f for f in bm.faces if f.material_index!=1 or sign*sum((src.matrix_world@v.co).x for v in f.verts)/len(f.verts)<0]
            bmesh.ops.delete(bm,geom=dead,context='FACES');unused=[v for v in bm.verts if not v.link_faces]
            if unused:bmesh.ops.delete(bm,geom=unused,context='VERTS')
            deform=bm.verts.layers.deform.active
            if deform:bm.verts.layers.deform.remove(deform)
            bm.to_mesh(mesh);bm.free()
            ob=b.link(bpy.data.objects.new('hum_mano_'+side,mesh));srcw=V((sign*.6571,.0629,1.3998))
            target=V((sign*.27,-.03,.82))*k
            rot=V((sign,0,0)).rotation_difference(V((sign*.02,-.03,-.21)).normalized())
            for v in mesh.vertices:
                p=src.matrix_world@v.co-srcw
                # Turn fingers slightly inward to form a natural semi-closed palm.
                length=max(0,sign*p.x-.048)
                p.x-=sign*length*.45
                p.y-=length*.63
                p.x-=sign*.026
                v.co=target+rot@(p*(k*.77))
            for mat in mesh.materials:
                if mat:tint(mat,PALETTE[old]['skin'])
            fb.set_col(ob,np.ones(len(mesh.vertices)));new.append(ob)
    for ob in list(bpy.context.scene.objects):
        if ob not in new:bpy.data.objects.remove(ob,do_unlink=True)
    for action in list(bpy.data.actions): bpy.data.actions.remove(action)
    for ob in new: b.piezas.append(ob)
    return new

def model(old):
    k=.95 if old else .8
    id='curandero_huesos' if old else 'trampero_matorral'
    b=fb.Bicho('FG_Chaman' if old else 'FG_Arquero',PALETTE[old])
    human=clean_import(b,old,k)
    def u(x,y,z):return V((x*k,y*k,z*k))
    def loft(name,sections,slot,seg=16,fold=.008):
        verts=[];faces=[];colors=[]
        for i,(x,y,z,rx,ry) in enumerate(sections):
            for j in range(seg):
                a=2*math.pi*j/seg
                wav=fold*math.sin(a*5+i*.9)*(0.4+0.6*math.sin(math.pi*i/max(1,len(sections)-1)))
                verts.append(u(x+(rx+wav)*math.cos(a),y+(ry+wav)*math.sin(a),z))
                colors.append(.86+.11*math.sin(a*5+i*.9)**2)
        for i in range(len(sections)-1):
            for j in range(seg):
                a=i*seg+j;c=i*seg+(j+1)%seg;faces.append((a,c,c+seg,a+seg))
        faces.append(tuple(reversed(range(seg))));faces.append(tuple((len(sections)-1)*seg+j for j in range(seg)))
        ob=b.obj(name,verts,faces,slot,colors)
        return ob
    shirt=loft('camisa',[(0,0,.84,.17,.125),(0,0,.91,.174,.12),(0,0,1.0,.15,.116),(0,0,1.1,.17,.14),(0,0,1.21,.205,.13),(0,0,1.27,.201,.10),(0,0,1.32,.07,.065)],'shirt',seg=20,fold=.008)
    # Collar pieces follow shoulder and neck. Hem and front seams have modeled relief.
    for s in (-1,1):
        b.tube(f'cuello_{s}',[u(s*.066,-.04,1.31),u(s*.10,-.087,1.26),u(s*.055,-.119,1.19)],[.019*k,.024*k,.004*k],'shirt',seg=7,flat=.38,up=(0,1,0))
        if old:
            # Vest wraps from front opening to back, open armhole; thick edges.
            pts=[];faces=[];N=14
            for j,z in enumerate([.96,1.06,1.16,1.23,1.28]):
                for i in range(N+1):
                    t=math.radians(-66+(246*i/N))
                    x=s*(.18+.012*math.sin(j*.9))*math.cos(t); y=.148*math.sin(t)
                    pts.append(u(x,y,z))
            for j in range(4):
                for i in range(N):
                    a=j*(N+1)+i;faces.append((a,a+1,a+N+2,a+N+1))
            ob=b.obj(f'chaleco_{s}',pts,faces,'vest');fb.mod(ob,'SOLIDIFY',thickness=.012*k)
            # Defined golden lapel and hem.
            b.tube(f'ribete_{s}',[u(s*.08,-.139,.96),u(s*.065,-.152,1.1),u(s*.06,-.133,1.21),u(s*.095,-.094,1.29)],[.009*k]*4,'trim',seg=6)
        else:
            # Pocket body with a raised flap and metal button.
            b.ellipsoid(f'bolsillo_{s}',u(s*.10,-.13,1.14),(.046*k,.014*k,.05*k),'shirt',seg=10,rings=6,gray=.85)
            b.tube(f'solera_{s}',[u(s*.055,-.149,1.18),u(s*.10,-.153,1.17),u(s*.145,-.145,1.18)],[.009*k]*3,'shirt',seg=6)
        b.ellipsoid(f'boton_{s}',u(s*.10,-.154,1.176),(.009*k,.005*k,.009*k),'trim',seg=8,rings=4)
    for z in [1.14,1.06,.98]:
        b.ellipsoid('boton_'+str(z),u(0,-.134,z),(.009*k,.005*k,.009*k),'trim',seg=8,rings=4)
    for s,side in [(1,'L'),(-1,'R')]:
        # Long rolled sleeves with actual folded cuffs and anatomical forearms.
        b.tube('manga_'+side,[u(s*.18,0,1.26),u(s*.213,0,1.18),u(s*.236,0,1.10),u(s*.252,0,1.03)],[.082*k,.076*k,.062*k,.052*k],'shirt',seg=14,cols=[.95,.83,.93,.80])
        b.tube('manga_ribete_'+side,[u(s*.25,0,1.06),u(s*.255,-.001,1.025)],[.061*k,.058*k],'shirt',seg=14,cols=[.95,.85])
        b.tube('brazo_'+side,[u(s*.25,0,1.045),u(s*.255,-.008,.98),u(s*.264,-.016,.89),u(s*.27,-.03,.815)],[.044*k,.047*k,.035*k,.032*k],'skin',seg=12)
        b.ellipsoid('muneca_real_'+side,u(s*.27,-.031,.82),(.033*k,.035*k,.047*k),'skin',seg=10,rings=6)
        # Baggy trouser leg with shaped folds and tapered ankle cuff.
        loft('pantalon_'+side,[(s*.09,0,.87,.086,.10),(s*.095,0,.78,.09,.108),(s*.10,0,.65,.096,.092),(s*.102,-.01,.52,.085,.086),(s*.1,-.005,.40,.085,.083),(s*.1,0,.29,.091,.08),(s*.1,0,.20,.070,.068),(s*.1,0,.17,.051,.051)],'pants',seg=16,fold=.012)
        loft('vuelta_'+side,[(s*.1,0,.16,.057,.06),(s*.1,0,.20,.066,.067),(s*.1,0,.23,.066,.065)],'pants',seg=12,fold=.004)
        b.tube('tobillo_'+side,[u(s*.1,0,.09),u(s*.1,0,.19)],[.043*k,.043*k],'skin',seg=10)
        b.ellipsoid('pie_'+side,u(s*.1,-.05,.043),(.064*k,.122*k,.044*k),'leather',seg=14,rings=8)
        loft('bota_'+side,[(s*.1,0,.035,.057,.079),(s*.1,0,.08,.057,.06),(s*.1,0,.14,.060,.061),(s*.1,0,.17,.068,.067)],'leather',seg=12,fold=.004)
        b.ellipsoid('suela_'+side,u(s*.1,-.06,.014),(.066*k,.125*k,.015*k),'wood',seg=12,rings=5)
    # Neck skin bridges the head to the shirt opening.
    b.tube('nuca',[u(0,0,1.25),u(0,0,1.36)],[.062*k,.058*k],'skin',seg=12)
    if old:
        # Short angular anime beard, with sculpted point and moustache around the lips.
        b.tube('barba',[u(0,-.070,1.40),u(0,-.083,1.372),u(0,-.077,1.33)],[.075*k,.050*k,.004*k],'hair',seg=11,flat=.45,up=(0,1,0))
        for s in [-1,1]:
            b.tube('bigote_'+str(s),[u(s*.008,-.108,1.433),u(s*.034,-.104,1.422),u(s*.054,-.088,1.418)],[.009*k,.013*k,.002*k],'hair',seg=7,flat=.5,up=(0,1,0))
    # Handmade wide brim, low dome, alternating woven strips.
    hat=loft('sombrero',[(0,.01,1.58,.26,.245),(0,.01,1.59,.31,.275),(0,.01,1.607,.315,.28),(0,.01,1.665,.135,.128),(0,.02,1.72,.137,.125),(0,.025,1.775,.12,.11),(0,.026,1.80,.08,.07)],'straw',seg=40,fold=.001)
    for j,(radx,rady,z) in enumerate([(.30,.267,1.605),(.25,.225,1.617),(.145,.135,1.668),(.135,.125,1.715)]):
        pts=[u(radx*math.cos(t),.012+rady*math.sin(t),z+.004*math.sin(t*20)) for t in np.linspace(0,2*math.pi,65)]
        b.tube('trenza_'+str(j),pts,[.0035*k]*len(pts),'wood' if j in (1,2) else 'trim',seg=4,caps=(False,False))
    # Belt/sash and distinctive rural accessories.
    belt=loft('cinto',[(0,0,.88,.178,.137),(0,0,.925,.177,.136),(0,0,.955,.169,.127)],'sash',seg=20,fold=.005)
    if old:
        for j in range(2):
            loft('faja_'+str(j),[(0,0,.87+j*.034,.182,.142),(0,0,.903+j*.034,.183,.143)],'sash',seg=16,fold=.004)
        b.tube('faja_caida',[u(.035,-.145,.91),u(.06,-.15,.75),u(.08,-.12,.59)],[.044*k,.046*k,.04*k],'sash',seg=8,flat=.19,up=(0,1,0))
        for j in range(3):
            x=-.13+j*.058;y=-.15+.01*j;z=.82-.022*(j%2)
            b.tube('totuma_lazo_'+str(j),[u(x,y,.92),u(x,y,z+.045)],[.004*k,.004*k],'trim',seg=5)
            b.ellipsoid('totuma_'+str(j),u(x,y,z),(.038*k,.033*k,.046*k),'trim',seg=12,rings=7)
            b.ellipsoid('totuma_tapon_'+str(j),u(x,y,z+.038),(.015*k,.015*k,.02*k),'wood',seg=8,rings=5)
        for j in range(5):
            t=math.radians(-60+j*30);p=u(.14*math.sin(t),-.135*math.cos(t)-.025,1.26-.12*math.cos(t))
            b.tube('amuleto_'+str(j),[p+u(0,0,.023),p,p-u(0,0,.025)],[.011*k,.006*k,.011*k],'bone',seg=7)
        hx=u(-.29,-.075,.79)
        staff=[hx+u(.06,0,-.66),hx+u(0,0,0),hx+u(-.09,0,.48),hx+u(-.16,0,.72),hx+u(-.21,-.025,.77),hx+u(-.24,-.06,.70)]
        b.tube('baston',staff,[.024*k,.025*k,.028*k,.037*k,.035*k,.024*k],'wood',seg=10)
        b.ellipsoid('baston_totuma',hx+u(-.15,-.025,.56),(.055*k,.053*k,.068*k),'trim',seg=14,rings=8)
    else:
        b.ellipsoid('hebilla',u(0,-.148,.921),(.041*k,.013*k,.028*k),'trim',seg=8,rings=5)
        for j in range(2):
            pts=[u(-.12+.043*math.cos(t),-.158-.011*j,.78+.105*math.sin(t)) for t in np.linspace(0,2*math.pi,28)]
            b.tube('lazo_'+str(j),pts,[.0065*k]*len(pts),'trim',seg=5,caps=(False,False))
        for x in [.10,.18]:
            b.tube('trampa_palo_'+str(x),[u(x,-.155,.78),u(x,-.155,.88)],[.008*k]*2,'wood',seg=5)
        for j,z in enumerate([.78,.82,.88]):
            b.tube('trampa_travesano_'+str(j),[u(.095,-.158,z),u(.185,-.158,z)],[.008*k]*2,'wood',seg=5)
        b.tube('carcaj',[u(.10,.14,.92),u(.02,.17,1.12),u(-.07,.17,1.3)],[.05*k,.055*k,.062*k],'leather',seg=12)
        for j in range(5):
            a=u(-.10+j*.018,.17,1.24);c=a+u(-.04,.02,.25)
            b.tube('flecha_'+str(j),[a,c],[.005*k,.005*k],'wood',seg=5)
            b.tube('pluma_'+str(j),[c-u(0,0,.07),c-u(0,0,.02)],[.014*k,.011*k],'trim',seg=4,flat=.36,up=(1,0,0))
        b.tube('correa',[u(-.16,-.08,1.26),u(-.10,-.13,1.19),u(0,-.15,1.09),u(.15,-.12,.91)],[.022*k]*4,'leather',seg=6,flat=.3,up=(0,1,0))
        hand=u(.27,-.06,.78);arc=[hand+u(0,.135*t*t,.51*t) for t in np.linspace(-1,1,15)]
        b.tube('arco',arc,[.007*k+.01*k*(1-abs(t)) for t in np.linspace(-1,1,15)],'wood',seg=8)
        b.tube('cuerda',[arc[0],arc[-1]],[.003*k]*2,'trim',seg=4)
    for ob in b.piezas:
        if ob.name.startswith(('sombrero','trenza')):
            for v in ob.data.vertices:v.co.z+=.045*k
    new=[o for o in b.piezas if o not in human]
    # UV the new clothes without disturbing anime face/eye/hair UVs.
    budget=9700-sum(fb.ntris(o) for o in human)
    count=sum(fb.ntris(o) for o in new);ratio=min(1,budget/count)
    for o in new:
        if fb.ntris(o)>36:fb.mod(o,'DECIMATE',ratio=max(.15,ratio),use_collapse_triangulate=True)
    b.piezas=new;b.uv();b.piezas=human+new
    # A real 512px subtle style-compatible texture per material family.
    for family,slots in [('tejido',['shirt','pants','sash','vest']),('paja',['straw']),('cuero',['leather','wood'])]:
        n=512;yy,xx=np.mgrid[0:n,0:n]
        pattern=.91+.025*np.sin(2*np.pi*xx/8)*np.sin(2*np.pi*yy/8)
        if family=='paja':pattern=.85+.10*np.sin(2*np.pi*(xx+yy*.5)/12)
        if family=='cuero':pattern=.91+.04*np.sin(xx*.13)*np.cos(yy*.17)
        rgba=np.stack([pattern,pattern,pattern,np.ones_like(pattern)],-1).astype(np.float32)
        image=bpy.data.images.new(f'{id}_{family}',n,n,alpha=False);image.pixels.foreach_set(rgba.ravel());image.filepath_raw=str(OUT/'texturas'/f'{id}_{family}.png');image.file_format='PNG';image.save();image.pack()
        for slot in slots:
            mat=b.mats.get(slot)
            if not mat:continue
            nt=mat.node_tree;bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');tex=nt.nodes.new('ShaderNodeTexImage')
            colored=bpy.data.images.new(f'{id}_{slot}',n,n,alpha=False)
            px=rgba.copy();px[:,:,:3]*=np.array([int(PALETTE[old][slot][i:i+2],16)/255 for i in (1,3,5)])[None,None,:]
            colored.pixels.foreach_set(px.ravel());colored.filepath_raw=str(OUT/'texturas'/f'{id}_{slot}.png');colored.file_format='PNG';colored.save();colored.pack();tex.image=colored
            nt.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    b.esqueleto(biped_bones(k))
    for ob in b.piezas:
        nm=ob.name
        side=nm[-1]
        if nm.startswith('hum_mano'):b.rigido(ob,'hand'+side)
        elif nm.startswith(('hum_','sombrero','trenza','barba','bigote')):b.rigido(ob,'head')
        elif nm=='nuca':b.pesar(ob,{'head':1,'chest':1},caida=5)
        elif nm.startswith('muneca_real_'):b.rigido(ob,'hand'+side)
        elif nm.startswith(('manga_','brazo_')):b.pesar(ob,{'upperArm'+side:1,'foreArm'+side:1,'hand'+side:(1-ss(.82*k,.91*k,fb.coords(ob)[:,2])),'chest':.05},caida=5,margen=.025)
        elif nm.startswith(('pantalon_','vuelta_','tobillo_')):b.pesar(ob,{'thigh'+side:1,'shin'+side:1,'hips':.13},caida=5,margen=.025)
        elif nm.startswith(('pie_','bota_','suela_')):b.rigido(ob,'foot'+side)
        elif nm.startswith(('arco','cuerda')):b.rigido(ob,'handL')
        elif nm.startswith('baston'):b.rigido(ob,'handR')
        elif nm.startswith(('cinto','faja','totuma','hebilla','lazo','trampa')):b.rigido(ob,'hips')
        elif nm.startswith(('carcaj','flecha','pluma','correa','amuleto')):b.rigido(ob,'chest')
        else:b.pesar(ob,{'hips':.5,'spine':1,'chest':1},caida=4,margen=.04)
    b.unir();b.body.name='Cuerpo'
    for v in b.body.data.vertices:
        valid=[g for g in v.groups if g.group<len(b.body.vertex_groups) and b.body.vertex_groups[g.group].name in b.rig.data.bones]
        allsum=sum(g.weight for g in valid)
        if allsum<1e-6:
            co=v.co;b.body.vertex_groups['head' if co.z>1.3*k else 'hips'].add([v.index],1,'REPLACE')
        else:
            for g in valid: b.body.vertex_groups[g.group].add([v.index],g.weight/allsum,'REPLACE')
    # The source hands are copied as plain geometry, explicitly bind the
    # resulting vertices to the donor hand joints after merging.
    hand_vertices=set();head_vertices=set()
    for poly in b.body.data.polygons:
        mat=b.body.data.materials[poly.material_index]
        if not mat or not mat.name.startswith(('cuerpo_','heroe_')):continue
        if ':skin' in mat.name:
            hand_vertices.update(i for i in poly.vertices if b.body.data.vertices[i].co.z<1.04*k)
        head_vertices.update(i for i in poly.vertices if b.body.data.vertices[i].co.z>1.23*k)
    imported=list(hand_vertices|head_vertices)
    for group in b.body.vertex_groups:group.remove(imported)
    for i in hand_vertices:
        v=b.body.data.vertices[i]
        b.body.vertex_groups['handL' if v.co.x>0 else 'handR'].add([i],1,'REPLACE')
    b.body.vertex_groups['head'].add(list(head_vertices),1,'REPLACE')
    # Keep the original UV textures; color attributes from disparate import meshes are not needed.
    for a in list(b.body.data.color_attributes): b.body.data.color_attributes.remove(a)
    # Keep the original enemy animation names and key durations.
    start=source.index("    base = M(",source.index('def '+('chaman' if old else 'arquero')+'():'))
    end=source.index('    return b.exportar(',start)
    exec(source[start:end][4:].replace('\n    ','\n'),dict(globals(),b=b,k=k))
    ad=b.rig.animation_data_create();ad.action=None
    for act in b.actions:
        tr=ad.nla_tracks.new();tr.name=act.name;tr.strips.new(act.name,int(act.frame_range[0]),act)
    for pb in b.rig.pose.bones:
        pb.rotation_quaternion=(1,0,0,0);pb.location=(0,0,0);pb.scale=(1,1,1)
    b.scene.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT');b.rig.select_set(True);b.body.select_set(True)
    bpy.context.view_layer.objects.active=b.rig
    # Budget optimization of merged garment mesh, preserving material seams and skinning.
    tri=fb.ntris(b.body)
    if tri>=9850:
        fb.mod(b.body,'DECIMATE',ratio=9750/tri,use_collapse_triangulate=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/'glb'/(id+'.glb')),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_apply=False,export_vertex_color='NONE')
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(id+'.blend')))
    print(id,fb.ntris(b.body),len(b.rig.data.bones),[a.name for a in b.actions],flush=True)
for old in [0,1]:model(old)
