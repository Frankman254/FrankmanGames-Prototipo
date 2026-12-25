from pathlib import Path
import sys,math
import bpy
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'gallotes_talingo';ROOT=Path(__file__).resolve().parents[2]
for _sub in ['glb', 'texturas']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(ROOT/'scripts/blender'))
import fg_bicho as fb,fg_rig
from fg_bicho import ss,V,R
source=(ROOT/'scripts/blender/ave.py').read_text()
exec(source[source.index('def wing_bones'):source.index('# ============================================================\n# Mallas.')])
exec(source[source.index('def wing_poses'):source.index('\ndef ',source.index("rig.clip('Morir'"))])
PRESETS=[
 ('gallote_pelon',1.0,{'cuerpo':'#433943','ala':'#4e424b','primaria':'#49414c','clara':'#9b9ca4','piel':'#776d88','cresta':'#9690a8','pico':'#b69a7b','pata':'#8e7974','punta':'#31292d','iris':'#c5ae8a','gola':'#362e3a','sombra':'#241d29'}),
 ('talingo_carterista',.65,{'cuerpo':'#292d50','ala':'#345b79','primaria':'#262e51','clara':'#3e638e','piel':'#303457','cresta':'#425587','pico':'#302d42','pata':'#5b5872','punta':'#26263c','iris':'#f7cb48','gola':'#353a63','sombra':'#191a2c'}),
 ('gallote_rey',1.21,{'cuerpo':'#dbbf99','ala':'#ede1bc','primaria':'#403644','clara':'#f5deb6','piel':'#7d426f','cresta':'#fa9a42','pico':'#b74d3d','pata':'#a18a78','punta':'#322a33','iris':'#efe1bb','gola':'#46343c','sombra':'#261c24'})
]
def bird(idx):
    identity,scale,palette=PRESETS[idx];talingo=idx==1;rey=idx==2
    b=fb.Bicho('FG_AveGallote',palette,{'iris':(tuple(int(palette['iris'][i:i+2],16)/255 for i in (1,3,5)),.39,.17)})
    weights={}
    def add(o,bone): weights[o.name]=bone;return o
    def ell(n,c,r,mat,bone,seg=16,rings=10):return add(b.ellipsoid(n,c,r,mat,seg=seg,rings=rings),bone)
    def tube(n,p,r,mat,bone,seg=10,**kw):return add(b.tube(n,p,r,mat,seg=seg,**kw),bone)
    def feather(n,start,end,w,mat,bone,up=(0,0,1),bend=.022):
        p=V(start);q=V(end);d=(q-p).normalized()
        side=d.cross(V(up)).normalized();normal=side.cross(d).normalized()
        vv=[];ff=[];cc=[]
        sections=[(0,.34),(.23,.84),(.48,1),(.72,.79),(.90,.43),(1,.016)]
        seg=8
        for i,(t,frac) in enumerate(sections):
            center=p.lerp(q,t)+normal*(math.sin(t*math.pi)*bend)
            for j in range(seg):
                a=math.tau*j/seg
                vv.append(center+side*(w*frac*math.cos(a))+normal*(w*.22*frac*math.sin(a)))
                cc.append((.83+.17*max(0,math.sin(a)))*(.88+.12*t))
        for i in range(len(sections)-1):
            for j in range(seg):
                a=i*seg+j;c=i*seg+(j+1)%seg;ff.append((a,c,c+seg,a+seg))
        ff.extend([tuple(reversed(range(seg))),tuple(range((len(sections)-1)*seg,len(sections)*seg))])
        return add(b.obj(n,vv,ff,mat,cc),bone)
    narrow=.74 if talingo else (1.13 if rey else 1)
    m=fb.Meta('masa_plumaje',res=.008)
    m.ell((0,.015,.51),.181*narrow,.247,.174*narrow,rot=(R(-12),0,0))
    m.ell((0,-.151,.526),.166*narrow,.16,.175*narrow)
    m.ell((0,.167,.513),.107*narrow,.158,.10*narrow)
    m.ell((0,-.199,.564),.115*narrow,.116,.12*narrow)
    body=add(b.esculpir('cuerpo',m,'cuerpo',voxel=.008,smooth=(.43,5),tris=1600),'deform_body')
    # Elongated bare throat on both vultures; shorter feathered head on the grackle.
    m=fb.Meta('masa_cuello',res=.007)
    m.ell((0,-.21,.585),.105*narrow,.126,.104)
    m.ell((0,-.29,.653),.076*narrow,.131,.105,rot=(R(-33),0,0))
    m.ell((0,-.358,.713),.069*narrow,.100,.081)
    m.ell((0,-.419,.76),(.092 if not talingo else .081),.105 if not talingo else .123,.085 if not talingo else .075)
    neck=add(b.esculpir('cuello_y_cabeza',m,'piel',voxel=.007,smooth=(.46,4),tris=1450),'deform_neck')
    from mathutils.bvhtree import BVHTree
    face_bvh=BVHTree.FromObject(neck,bpy.context.evaluated_depsgraph_get())
    # Throat skin folds add a stylized scallop rather than photo wrinkles.
    if not talingo:
        for j in range(4):
            s0=.63+j*.025;y=-.29-j*.021
            pts=[(.048*math.sin(t),y-.044*math.cos(t),s0+.009*math.cos(t)) for t in np.linspace(-math.pi*.42,math.pi*.42,9)]
            tube('pliegue_'+str(j),pts,[.006]*len(pts),'piel','neck',7)
    # Hook-bill versus the grackle's straight pointed bill.
    if talingo:
        tube('pico_superior',[(0,-.48,.769),(0,-.537,.767),(0,-.607,.758),(0,-.641,.753)],[.032,.025,.010,.0015],'pico','head',12,flat=.58)
        tube('pico_inferior',[(0,-.48,.744),(0,-.542,.748),(0,-.615,.75)],[.024,.017,.002],'pico','head',12,flat=.54)
    else:
        tube('pico_superior',[(0,-.479,.771),(0,-.527,.766),(0,-.563,.759),(0,-.589,.743),(0,-.588,.716),(0,-.575,.701)],[.043,.040,.035,.027,.016,.002],'pico','head',14,flat=.86)
        tube('pico_inferior',[(0,-.474,.736),(0,-.526,.727),(0,-.561,.726)],[.035,.029,.003],'pico','head',12,flat=.54)
    for side,s in [('L',1),('R',-1)]:
        hit=face_bvh.ray_cast(V((s*.4,-.455,.773)),V((-s,0,0)),.8)[0]
        x=hit.x if hit else s*(.053 if not talingo else .049)
        if rey:ell('carne_ojo_'+side,(x-s*.002,-.449,.774),(.012,.034,.033),'pico','head')
        ell('cuenca_'+side,(x,-.455,.774),(.009,.027,.023),'sombra','head')
        ell('ojo_'+side,(x+s*.005,-.463,.778),(.008,.019,.016),'iris','head',14,9)
        ell('pupila_'+side,(x+s*.011,-.469,.780),(.003,.007,.010),'punta','head',10,7)
        ell('luz_'+side,(x+s*.014,-.472,.785),(.0017,.003,.003),'clara','head',8,5)
        tube('cejo_'+side,[(x-s*.006,-.478,.792),(x+s*.006,-.462,.795),(x+s*.002,-.44,.799)],[.004,.007,.004],'cresta','head',9)
        ell('narina_'+side,(s*.031,-.535,.769),(.004,.008,.004),'sombra','head',8,5)
        if rey:
            for j in range(3):
                ell('caruncula_'+side+str(j),(s*(.016+.015*j),-.482+.011*j,.815+.007*j),(.022,.025,.023),'cresta','head',12,8)
        if talingo:
            for j in range(4):
                feather('mechon_'+side+str(j),(s*.056,-.43+.02*j,.794),(s*.073,-.353+.021*j,.789-.015*j),.023,'cresta','head',bend=.008)
        # Hock, toes and hooked claws.
        lx=.11*s
        width=.013 if talingo else .025
        tube('pierna_'+side,[(lx,.02,.434),(lx,.057,.356),(lx,.10,.285)],[.043*narrow,.034*narrow,.029*narrow],'cuerpo','leg'+side,12)
        tube('tarso_'+side,[(lx,.10,.315),(lx,.06,.24),(lx,.02,.175),(lx,-.015,.12)],[width*1.21,width,width*.87,width*1.02],'pata','shin'+side,12)
        ell('planta_'+side,(lx,-.037,.100),(width*1.52,.051,.024),'pata','foot'+side)
        for j in range(3):
            dx=(j-1)*(.047 if not talingo else .035)
            pts=[(lx+(j-1)*.009,-.045,.102),(lx+dx*.64,-.105,.058),(lx+dx,-.151+.011*abs(j-1),.039)]
            tube('dedo_'+side+str(j),pts,[width*.64,width*.56,width*.42],'pata','foot'+side,9)
            a=V(pts[-1]);tube('garra_'+side+str(j),[a,a+V((dx*.13,-.019,.002)),a+V((dx*.16,-.033,-.009))],[width*.50,width*.35,.002],'punta','foot'+side,8)
        tube('dedo_posterior_'+side,[(lx,-.015,.095),(lx+.02*s,.022,.052),(lx+.026*s,.050,.041)],[width*.68,width*.50,width*.28],'pata','foot'+side,8)
        # Closed primary feathers and overlapping covert tiers, with a continuous muscular leading edge.
        wing='wing'+side;tip='wingTip'+side
        ws=.86 if talingo else (1.12 if rey else 1)
        tube('hombro_'+side,[(s*.117,-.112,.606),(s*.241,-.11,.606),(s*.386,-.103,.609),(s*.48,-.099,.600)],[.112*narrow,.112*narrow,.083*narrow,.044*narrow],'ala',wing,16,flat=.26)
        for j in range(8):
            f=j/7;x=.188+.029*j
            feather('secundaria_'+side+str(j),(s*x,-.114,.599),(s*(x+.055*ws),.202+.048*math.sin(f*math.pi),.559+.026*f),.045*narrow,'ala' if rey else 'primaria',wing,bend=.025)
        for j in range(8):
            f=j/7
            a=(s*(.425+.052*f),-.083+.106*f,.604-.014*f)
            q=(s*(.72*ws+.276*f*ws),.258-.191*f,.552+.03*f)
            feather('primaria_'+side+str(j),a,q,.048*narrow,'primaria' if rey or talingo or j<3 else 'clara',tip,bend=.024)
        for j in range(9):
            f=j/8;x=.171+.042*j
            feather('cobertera_'+side+str(j),(s*x,-.153+.072*f,.637),(s*(x+.071),.057+.064*f,.61),.035*narrow,'clara' if rey or (talingo and j%3==0) else 'ala',wing if x<.415 else tip,bend=.014)
    # Neck cape of real layered feathers and scalloped front chest.
    for row in range(2):
        for j in range(11):
            a=math.tau*j/11;p=(.075*narrow*math.cos(a),-.197+.061*math.sin(a),.645+.021*row)
            q=((.131+.016*row)*narrow*math.cos(a),-.174+.113*math.sin(a),.56-.028*row)
            feather('gola_'+str(row)+'_'+str(j),p,q,.037*narrow,'gola','chest',up=(0,0,1),bend=.012)
    for j in range(7):
        s=(j-3)/3
        length=.47 if talingo else .245
        feather('cola_'+str(j),(s*.053,.132,.515),(s*(.064 if talingo else .132),.16+length*(1-.29*abs(s)),.478+.022*abs(s)),.030 if talingo else .046,'primaria','tail',bend=.013)
    b.esqueleto(bones_for(GALLOTE))
    for ob in b.piezas:
        bone=weights[ob.name]
        if bone=='deform_body': b.pesar(ob,{'hips':1,'chest':1,'neck':.12},caida=4,margen=.03)
        elif bone=='deform_neck':
            y=fb.coords(ob)[:,1]
            b.pesar(ob,{'chest':ss(-.32,-.18,y),'neck':.95,'head':ss(-.31,-.41,y)*1.75},caida=4,margen=.035)
        else:b.rigido(ob,bone)
    b.unir();b.body.name='Cuerpo';b.rig.name='FG_AveGallote'
    if fb.ntris(b.body)>=9900:fb.mod(b.body,'DECIMATE',ratio=9800/fb.ntris(b.body),use_collapse_triangulate=True)
    b.piezas=[b.body];b.uv()
    # Atlas provides crafted stylized gradients and feather barbs, not a flat palette.
    ob=b.body;n=1024;atlas=np.zeros((n,n,4),np.float32);uv=ob.data.uv_layers.active.data
    ob.data.calc_loop_triangles();co=fb.coords(ob)
    rgbslots={m:np.array([int(v[i:i+2],16)/255 for i in (1,3,5)]) for m,v in palette.items()}
    for tri in ob.data.loop_triangles:
        slot=ob.data.materials[tri.material_index].name
        if slot=='iris':continue
        pp=np.array([uv[i].uv[:] for i in tri.loops])*n-.5
        lo=np.maximum(0,np.floor(pp.min(0)).astype(int));hi=np.minimum(n-1,np.ceil(pp.max(0)).astype(int))
        xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1))
        u=pp[1]-pp[0];v=pp[2]-pp[0];det=u[0]*v[1]-u[1]*v[0]
        if abs(det)<1e-7:continue
        a=((xx-pp[0,0])*v[1]-(yy-pp[0,1])*v[0])/det;c=(u[0]*(yy-pp[0,1])-u[1]*(xx-pp[0,0]))/det
        ok=(a>=-.002)&(c>=-.002)&(a+c<=1.002)
        if not ok.any():continue
        q=co[list(tri.vertices)];p0=q[0]+a[ok,None]*(q[1]-q[0])+c[ok,None]*(q[2]-q[0]);x,y,z=p0.T
        rgb=np.tile(rgbslots[slot],(len(x),1))
        v0=.94+.05*np.sin(71*z+33*y)*np.cos(32*x-26*y)
        if slot in ['ala','primaria','clara','cuerpo','gola']:
            v0+=.026*np.sin(365*y+180*x+109*z)+.035*np.sin(119*z-35*x)
            if talingo:
                ir=ss(.17,.88,np.sin(9*x+14*z-4*y))
                rgb=rgb*(1-.46*ir[:,None])+np.array([.11,.44,.57])*.46*ir[:,None]
        if slot=='piel' and not talingo:
            v0+=.06*np.cos(205*z+8*np.sin(45*y))
            if rey:rgb+=np.array([.19,.045,.019])[None,:]*ss(-.37,-.48,y)[:,None]
        if slot=='pata':v0+=.057*np.cos(262*z)
        atlas[yy[ok],xx[ok],:3]=np.clip(rgb*v0[:,None],0,1);atlas[yy[ok],xx[ok],3]=1
    for _ in range(6):
        for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
            tmp=np.roll(atlas,(dy,dx),(0,1));ok=(atlas[:,:,3]==0)&(tmp[:,:,3]>0);atlas[ok]=tmp[ok]
    atlas[atlas[:,:,3]==0,:3]=.25;atlas[:,:,3]=1
    im=bpy.data.images.new(identity+'_color',n,n,alpha=False);im.pixels.foreach_set(atlas.ravel())
    im.filepath_raw=str(OUT/'texturas'/(identity+'.png'));im.file_format='PNG';im.save();im.pack()
    for mat in ob.data.materials:
        nt=mat.node_tree;bs=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
        if mat.name=='iris':continue
        tex=nt.nodes.new('ShaderNodeTexImage');tex.image=im;nt.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value=.48 if talingo and mat.name in ('cuerpo','ala','clara') else .78
    for a in list(ob.data.color_attributes):ob.data.color_attributes.remove(a)
    rig=object.__new__(fg_rig.Rig);rig.obj=b.rig;rig.pose=b.rig.pose.bones;rig.root='hips';rig.actions=[]
    clips(GALLOTE,rig)
    ad=b.rig.animation_data_create();ad.action=None
    for act in rig.actions:
        tr=ad.nla_tracks.new();tr.name=act.name;tr.strips.new(act.name,int(act.frame_range[0]),act)
    for pb in b.rig.pose.bones:pb.rotation_quaternion=(1,0,0,0);pb.location=(0,0,0)
    b.rig.scale=(scale,scale,scale);b.scene.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT');b.rig.select_set(True);ob.select_set(True);bpy.context.view_layer.objects.active=b.rig
    bpy.ops.export_scene.gltf(filepath=str(OUT/'glb'/(identity+'.glb')),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_apply=False,export_vertex_color='NONE')
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(identity+'.blend')))
    print(identity,fb.ntris(ob),len(b.rig.data.bones),[a.name for a in rig.actions],flush=True)
for i in range(3):bird(i)
