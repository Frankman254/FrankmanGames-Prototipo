from pathlib import Path
import sys,math
import bpy
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'diablico_sucio';ROOT=Path(__file__).resolve().parents[2]
for _sub in ['glb', 'texturas']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(ROOT/'scripts/blender'))
import fg_bicho as fb
import fg_rig
from fg_bicho import ss,V,R
from fg_rig import p
K=.58
colors={'tela':'#ffffff','carbon':'#392c2b','cuerno':'#423431','madera':'#9f5538','roja':'#ae4c3f','sombra':'#271a1b','hueso':'#e7cd9c','fibra':'#cfb58c','laton':'#ac7441','bota':'#4d3432'}
fixed={'ambar':((.99,.58,.15),.47,.36),'pupila':((.15,.043,.026),.38),'brillo':((1,.87,.57),.3,.25)}
# Material parameters explain polished wood, fabric, horn and worn brass.
b=fb.Bicho('FG_Diablillo',colors,fixed)
def ell(n,c,r,mat,seg=14,rings=8):return b.ellipsoid(n,c,r,mat,seg=seg,rings=rings)
def tube(n,p,r,mat,seg=10,**kw):return b.tube(n,p,r,mat,seg=seg,**kw)
def loft(name,rings,mat,seg=20,fold=.005):
    vv=[];ff=[];cc=[]
    for i,(x,y,z,rx,ry) in enumerate(rings):
        for j in range(seg):
            a=2*math.pi*j/seg
            d=fold*math.sin(a*6+i*.8)
            vv.append((x+(rx+d)*math.cos(a),y+(ry+d)*math.sin(a),z))
            cc.append(.94+.05*math.sin(a*6+i))
    for i in range(len(rings)-1):
        for j in range(seg):
            a=i*seg+j; C=i*seg+(j+1)%seg;ff.append((a,C,C+seg,a+seg))
    ff.extend([tuple(reversed(range(seg))),tuple((len(rings)-1)*seg+j for j in range(seg))])
    return b.obj(name,vv,ff,mat,cc)
def plate(name,outline,center,mat,back=.012):
    # Beveled closed carved panel, with a domed center and real thickness.
    a=np.array(outline);c=np.array(center)
    mid=a*.69+c*.31;mid[:,1]-=.006
    rear=a.copy();rear[:,1]+=back
    verts=[*rear,*a,*mid,c]
    n=len(a);faces=[]
    for i in range(n):
        j=(i+1)%n
        faces.extend([(i,j,j+n,i+n),(i+n,j+n,j+2*n,i+2*n),(i+2*n,j+2*n,n*3)])
    faces.append(tuple(reversed(range(n))))
    ob=b.obj(name,verts,faces,mat)
    if np.mean([q.normal.y for q in list(ob.data.polygons)[2:2*n:3]])>0:
        for face in ob.data.polygons:face.flip()
    return ob
def spiral(n,c,sgn,diam,mat='hueso'):
    pts=[]
    for i,t in enumerate(np.linspace(0,1,16)):
        a=(1-t)*math.pi*1.65
        r=diam*(1-.81*t)
        pts.append((c[0]+sgn*r*math.cos(a),c[1]-.002*math.sin(t*math.pi),c[2]+r*math.sin(a)))
    tube(n,pts,np.linspace(.0030,.0012,len(pts)),mat,5)
def bell(n,center,r):
    ell(n,center,(r,r,r*.83),'laton',10,6)
    p=V(center);pts=[p+V((math.cos(t)*r*.91,math.sin(t)*r*.91,-r*.26)) for t in np.linspace(0,math.tau,13)]
    tube(n+'_ranura',pts,[r*.09]*len(pts),'sombra',5,caps=(False,False))
    ell(n+'_boca',p+V((0,-r*.92,-r*.17)),(r*.43,r*.10,r*.13),'sombra',8,4)
# Main garments flow from chest to hip, on the existing rig.
loft('cuello',[(0,0,.705,.055,.043),(0,0,.741,.066,.052),(0,.005,.776,.074,.056),(0,.004,.804,.071,.053)],'tela',18,.003)
loft('torso',[(0,.005,.44,.117,.086),(0,.003,.49,.122,.09),(0,.0,.54,.115,.089),(0,.0,.60,.121,.091),(0,.005,.665,.127,.082),(0,.005,.71,.114,.075),(0,.005,.75,.068,.053)],'tela',24,.005)
for s,side in [(1,'L'),(-1,'R')]:
    loft('pierna_'+side,[(s*.056,0,.48,.061,.069),(s*.063,0,.42,.083,.088),(s*.068,.002,.37,.081,.086),(s*.069,.004,.28,.079,.078),(s*.061,0,.20,.067,.068),(s*.06,0,.145,.041,.047)],'tela',20,.006)
    loft('vuelta_'+side,[(s*.06,0,.12,.048,.051),(s*.06,0,.146,.054,.056),(s*.06,0,.167,.047,.049)],'fibra',14,.003)
    tube('bota_'+side,[(s*.06,-.067,.028),(s*.06,-.036,.037),(s*.059,-.008,.055),(s*.06,0,.084),(s*.06,0,.150)],[.016,.037,.043,.043,.047],'bota',12,flat=.86)
    tube('punta_'+side,[(s*.06,-.068,.029),(s*.066,-.103,.028),(s*.071,-.117,.044),(s*.075,-.119,.057)],[.033,.025,.012,.0015],'bota',10)
    bell('cascabel_pie_'+side,(s*.099,-.018,.133),.012)
    tube('manga_'+side,[(s*.10,0,.72),(s*.137,.001,.675),(s*.147,-.006,.604),(s*.152,-.011,.549),(s*.157,-.016,.486)],[.05,.057,.047,.042,.044],'tela',16)
    tube('puno_'+side,[(s*.154,-.013,.506),(s*.157,-.016,.480),(s*.158,-.017,.459)],[.047,.051,.048],'fibra',16)
    ell('mano_'+side,(s*.158,-.019,.449),(.037,.026,.038),'carbon',14,8)
    for i in range(3):
        x=s*.157+(.019*(i-1));z=.421-.005*(i==1)
        pts=[(x,-.025,z+.01),(x+s*.014,-.040,z-.018),(x+s*.017,-.056,z-.016),(x+s*.017,-.062,z-.006)]
        tube('dedo_'+side+str(i),pts,[.012,.010,.006,.002],'carbon',8)
    tube('pulgar_'+side,[(s*.139,-.026,.447),(s*.117,-.041,.437),(s*.113,-.05,.419)],[.013,.009,.003],'carbon',8)
# Loose pointed panels cut from the collar and the lower tunic.
for i in range(7):
    a=i*math.tau/7
    def point(offset,r,z):return (r*math.cos(a+offset),r*.73*math.sin(a+offset),z)
    c=point(0,.133,.678)
    plate('esclavina_'+str(i),[point(-.41,.079,.743),point(.42,.079,.743),point(.47,.135,.685),point(.02,.178,.649),point(-.48,.135,.68)],c,'tela')
    plate('faldon_'+str(i),[point(-.46,.109,.499),point(.46,.112,.499),point(.50,.145,.447),point(.05,.163,.366+.025*(i%2)),point(-.50,.143,.447)],point(0,.139,.43),'tela')
belt=[]
for j in range(2):
    pts=[(.116*math.cos(t),.09*math.sin(t),.489+j*.018+.004*math.sin(t*12)) for t in np.linspace(0,math.tau,45)]
    tube('soga_'+str(j),pts,[.011]*len(pts),'fibra',7,caps=(False,False))
tube('soga_nudo',[(.024,-.099,.51),(.043,-.106,.488),(.047,-.109,.454),(.028,-.106,.416)],[.016,.018,.011,.008],'fibra',9)
tube('soga_cabo',[(.039,-.109,.486),(.07,-.12,.459),(.084,-.119,.41)],[.011,.01,.011],'fibra',8)
bell('cascabel_pecho',(0,-.086,.657),.018)
# Rounded cloth cowl and flexible pointed back flaps.
ell('capucha',(0,.025,.878),(.145,.117,.141),'tela',26,16)
for j in range(6):
    a=(j/5)*math.pi
    x=.126*math.cos(a);y=.06+.049*math.sin(a);z=.835+.035*math.sin(a)
    tube('pico_capucha_'+str(j),[(x*.73,y*.63,z+.061),(x,y,z+.015),(x*1.18,y+.028,z-.022),(x*1.18,y+.038,z-.046)],[.034,.038,.023,.005],'tela',10,flat=.51,up=(0,1,0))
    bell('cascabel_cabeza_'+str(j),(x*1.18,y+.039,z-.05),.014)
# Fitted mask with a sculpted forehead, brow arches, pointed nose and rim.
outline=[(-.123,-.061,.927),(-.105,-.087,.977),(-.063,-.106,1.008),(0,-.113,1.024),(.063,-.106,1.008),(.105,-.087,.977),(.123,-.061,.927),(.124,-.079,.856),(.092,-.102,.803),(.047,-.124,.773),(0,-.135,.76),(-.047,-.124,.773),(-.092,-.102,.803),(-.124,-.079,.856)]
mask=plate('mascara',outline,(0,-.143,.894),'madera',.027)
# Thin integrated rim follows the carved edge.
tube('mascara_canto',outline+[outline[0]],[.0055]*(len(outline)+1),'carbon',6,caps=(False,False))
for s in [-1,1]:
    eye=[(s*.018,-.153,.876),(s*.028,-.154,.899),(s*.059,-.147,.927),(s*.100,-.120,.926),(s*.103,-.122,.897),(s*.079,-.145,.869),(s*.047,-.152,.859)]
    plate('cuenca_'+str(s),eye,(s*.063,-.155,.893),'sombra',.008)
    iris=[(s*(.062+(x*s-.062)*.79),y-.006,.89+(z-.89)*.73) for x,y,z in eye]
    plate('ojo_'+str(s),iris,(s*.064,-.165,.894),'ambar',.004)
    ell('pupila_'+str(s),(s*.059,-.166,.894),(.011,.006,.019),'pupila',12,8)
    ell('brillo_'+str(s),(s*.054,-.171,.902),(.0045,.0025,.0065),'brillo',9,6)
    tube('ceja_'+str(s),[(s*.013,-.153,.914),(s*.043,-.157,.944),(s*.083,-.137,.951),(s*.106,-.108,.938)],[.010,.018,.015,.009],'carbon',12,flat=.54,up=(0,1,0))
    cheek=[(s*.091,-.125,.852),(s*.115,-.098,.887),(s*.178,-.067,.919),(s*.164,-.065,.859),(s*.14,-.08,.82),(s*.102,-.101,.807)]
    plate('orejera_'+str(s),cheek,(s*.128,-.118,.858),'roja',.025)
    spiral('voluta_oreja_'+str(s),(s*.133,-.121,.857),s,.02)
    spiral('voluta_frente_'+str(s),(s*.041,-.148,.966),s,.020)
    pts=[(s*.100,.019,.967),(s*.139,.021,1.002),(s*.169,.028,1.047),(s*.176,.029,1.080),(s*.162,.027,1.110),(s*.137,.024,1.135),(s*.132,.021,1.166),(s*.146,.02,1.195)]
    tube('cuerno_'+str(s),pts,[.047,.044,.037,.029,.022,.016,.009,.0015],'cuerno',18)
plate('nariz',[(-.026,-.152,.979),(0,-.16,1.019),(.026,-.152,.979),(.018,-.158,.887),(.029,-.158,.863),(0,-.182,.830),(-.029,-.158,.863),(-.018,-.158,.887)],(0,-.18,.890),'roja',.012)
mouth=[(-.088,-.137,.861),(-.054,-.154,.822),(0,-.163,.808),(.054,-.154,.822),(.088,-.137,.862),(.075,-.143,.811),(.041,-.151,.786),(0,-.157,.781),(-.041,-.151,.786),(-.075,-.143,.811)]
plate('sonrisa',mouth,(0,-.166,.808),'sombra',.006)
tube('colmillo',[(.06,-.156,.834),(.047,-.169,.813),(.036,-.17,.802)],[.012,.009,.0025],'hueso',10)
ell('diente',( -.056,-.155,.822),(.008,.004,.01),'hueso',10,6)
# The existing wing bones drive two back cloth tabs and the tail bone drives the trailing ribbon.
for s,side in [(1,'L'),(-1,'R')]:
    plate('tela_dorso_'+side,[(s*.055,.068,.745),(s*.109,.089,.756),(s*.201,.142,.704),(s*.169,.16,.639),(s*.107,.119,.656)],(s*.127,.12,.696),'tela',.012)
tube('cola',[(0,.064,.49),(.008,.13,.475),(.04,.21,.456),(.075,.284,.434),(.093,.335,.427),(.079,.39,.411)],[.021,.019,.016,.015,.02,.003],'tela',10,flat=.39,up=(0,0,1))
# One atlas packs material families and gives the suit its diagonal weave.
bone=fg_rig.biped_bones(K)
cz=1.25*K
bone += [('wingL','chest',(.08,.08,cz),(.4,.14,cz+.12)),('wingR','chest',(-.08,.08,cz),(-.4,.14,cz+.12)),('tail','hips',(0,.08,.84*K),(0,.4,.74*K))]
b.esqueleto(bone);b.rig.name='FG_Diablillo'
for ob in b.piezas:
    nm=ob.name
    if nm.startswith(('pierna_','vuelta_')):
        side=nm[-1];b.pesar(ob,{'thigh'+side:1,'shin'+side:1,'hips':.12},caida=4,margen=.02)
    elif nm.startswith(('bota_','punta_','cascabel_pie_')):b.rigido(ob,'foot'+nm.split('_')[2 if nm.startswith('cascabel') else 1])
    elif nm.startswith(('manga_','puno_')):
        side=nm[-1];b.pesar(ob,{'upperArm'+side:1,'foreArm'+side:1,'hand'+side:.2},caida=4,margen=.02)
    elif nm.startswith(('mano_','dedo_','pulgar_')):b.rigido(ob,'hand'+nm.split('_')[1][0])
    elif nm.startswith('tela_dorso_'):b.rigido(ob,'wing'+nm[-1])
    elif nm=='cola':b.rigido(ob,'tail')
    elif nm.startswith(('soga_','faldon')):b.rigido(ob,'hips')
    elif nm=='cuello':b.pesar(ob,{'chest':1,'head':1},caida=3,margen=.055)
    elif nm.startswith(('torso','esclavina','cascabel_pecho')):b.pesar(ob,{'hips':.2,'spine':1,'chest':1},caida=4,margen=.035)
    else:b.rigido(ob,'head')
b.unir();b.body.name='Cuerpo'
if fb.ntris(b.body)>9900:
    fb.mod(b.body,'DECIMATE',ratio=9800/fb.ntris(b.body),use_collapse_triangulate=True)
b.piezas=[b.body];b.uv()
# Bake color to a UV atlas, retaining polished eyes and independent metal properties.
ob=b.body;n=1024;atlas=np.zeros((n,n,4),np.float32);uv=ob.data.uv_layers.active.data
ob.data.calc_loop_triangles();co=fb.coords(ob)
material_colors={k:np.array([int((v if len(v)==7 else '#ffffff')[i:i+2],16)/255 for i in (1,3,5)]) for k,v in colors.items()}
for tri in ob.data.loop_triangles:
    slot=ob.data.materials[tri.material_index].name
    if slot in fixed:continue
    pp=np.array([uv[i].uv[:] for i in tri.loops])*n-.5
    low=np.maximum(0,np.floor(pp.min(0)).astype(int));hi=np.minimum(n-1,np.ceil(pp.max(0)).astype(int))
    xx,yy=np.meshgrid(np.arange(low[0],hi[0]+1),np.arange(low[1],hi[1]+1))
    u=pp[1]-pp[0];v=pp[2]-pp[0];det=u[0]*v[1]-u[1]*v[0]
    if abs(det)<1e-7:continue
    a=((xx-pp[0,0])*v[1]-(yy-pp[0,1])*v[0])/det;c=(u[0]*(yy-pp[0,1])-u[1]*(xx-pp[0,0]))/det
    ok=(a>=-.002)&(c>=-.002)&(a+c<=1.002)
    if not ok.any():continue
    q=co[list(tri.vertices)];xyz=q[0]+a[ok,None]*(q[1]-q[0])+c[ok,None]*(q[2]-q[0]);x,y,z=xyz.T
    rgb=np.tile(material_colors[slot],(len(x),1))
    if slot=='tela':
        phase=math.tau*(z*7.7+x*7.9+y*1.2)+.12*np.sin(y*36)
        red=ss(-.14,.16,np.sin(phase))
        rgb=np.array([.195,.142,.144])*(1-red[:,None])+np.array([.70,.229,.195])*red[:,None]
    elif slot=='cuerno':
        band=np.zeros(len(z))
        for h in (1.002,1.04,1.072,1.11):band=np.maximum(band,ss(.005,.001,abs(z-h+.15*(abs(x)-.14))))
        rgb=rgb*(1-.35*band[:,None])+.095*band[:,None]
    elif slot in ('roja','madera'):
        rgb*= (1+.05*np.sin(140*x+5*np.sin(27*z))+.04*np.cos(z*45+x*51))[:,None]
    wear=.97+.027*np.sin(121*x+27*z)*np.sin(128*y+61*z)+.012*np.cos(640*x+278*z)
    atlas[yy[ok],xx[ok],:3]=np.clip(rgb*wear[:,None],0,1);atlas[yy[ok],xx[ok],3]=1
for _ in range(6):
    for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
        tmp=np.roll(atlas,(dy,dx),(0,1));ok=(atlas[:,:,3]==0)&(tmp[:,:,3]>0);atlas[ok]=tmp[ok]
atlas[atlas[:,:,3]==0,:3]=.30;atlas[:,:,3]=1
image=bpy.data.images.new('Diablico_Sucio_color',n,n,alpha=False);image.pixels.foreach_set(atlas.ravel())
image.filepath_raw=str(OUT/'texturas/diablico_color.png');image.file_format='PNG';image.save();image.pack()
for mat in ob.data.materials:
    nt=mat.node_tree;bs=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
    if mat.name in fixed:continue
    image_node=nt.nodes.new('ShaderNodeTexImage');image_node.image=image;nt.links.new(image_node.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value={'laton':.46,'madera':.62,'roja':.58,'carbon':.72,'tela':.93}.get(mat.name,.8)
    if mat.name=='laton':bs.inputs['Metallic'].default_value=.63
for a in list(ob.data.color_attributes):ob.data.color_attributes.remove(a)
rig=object.__new__(fg_rig.Rig)
rig.obj=b.rig;rig.pose=b.rig.pose.bones;rig.root='hips';rig.actions=[]
src=(ROOT/'scripts/blender/enemigos.py').read_text();a=src.index('    def flap(',src.index('def diablillo'));z=src.index("    rig.export('diablillo.glb')",a)
exec(src[a:z][4:].replace('\n    ','\n'),dict(globals(),rig=rig,k=K))
ad=b.rig.animation_data_create();ad.action=None
for action in rig.actions:
    tr=ad.nla_tracks.new();tr.name=action.name;tr.strips.new(action.name,int(action.frame_range[0]),action)
for pb in b.rig.pose.bones:pb.rotation_quaternion=(1,0,0,0);pb.location=(0,0,0)
b.scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT');b.rig.select_set(True);ob.select_set(True);bpy.context.view_layer.objects.active=b.rig
bpy.ops.export_scene.gltf(filepath=str(OUT/'glb/diablico_sucio.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_apply=False,export_vertex_color='NONE')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'diablico_sucio.blend'))
print('Diablico Sucio:',fb.ntris(ob),len(b.rig.data.bones),[a.name for a in rig.actions])
