from pathlib import Path
import math,sys,json
import bpy,bmesh
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'cripta_humanos';ROOT=Path(__file__).resolve().parents[2]
for _sub in ['mallas', 'texturas']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(ROOT/'scripts/blender'))
import fg_bicho as fb
from fg_bicho import ss,V,R
RIGS=json.loads((OUT/'rigs.json').read_text())
PALETTES=[
 {'piedra':'#8b7d71','placa':'#a39380','oscura':'#544951','luz':'#ffc452','metal':'#ac8250','musgo':'#5c6652','fur':'#887060','hair':'#524242','ear':'#b88278','pata':'#ad8980'},
 {'piedra':'#587276','placa':'#71898b','oscura':'#3c5356','luz':'#7defbf','metal':'#859d79','musgo':'#6a7a45','fur':'#677989','hair':'#484f67','ear':'#8c7484','pata':'#988d9a'},
 {'piedra':'#9b734e','placa':'#be925d','oscura':'#6c4f43','luz':'#ffc86c','metal':'#d5a451','musgo':'#9f8258','fur':'#a77e55','hair':'#6d523b','ear':'#ba8a6b','pata':'#ba917a'}
]
HUMAN={'tela':'#35343f','chaleco':'#426b69','forro':'#c4ad87','faja':'#9b4333','cuerda':'#c9ac76','pantalon':'#a9967b','bota':'#67483a','piel':'#c78c62','negro':'#262029','metal':'#bd8c50','hair':'#3e281f'}
def linhex(col):return tuple(int(col[i:i+2],16)/255 for i in (1,3,5))
def material_atlas(b,kind,idx):
    ob=b.body;n=1024;arr=np.zeros((n,n,4),np.float32);uv=ob.data.uv_layers.active.data
    ob.data.calc_loop_triangles();co=fb.coords(ob); colors=dict(PALETTES[idx],**HUMAN) if kind in ('maton','sacristan') else PALETTES[idx]
    colors.update({'marfil':'#ddc594','ojo':'#261f22','nariz':'#805352','grieta':'#394349','cola':'#a78178'})
    if kind=='maton':colors['tela']='#456967'
    if kind=='sacristan':colors.update(tela='#373743',faja='#b39867')
    for tri in ob.data.loop_triangles:
        slot=ob.data.materials[tri.material_index].name
        if slot not in colors or slot in ('luz','espiritu'):continue
        pp=np.array([uv[j].uv[:] for j in tri.loops])*n-.5;lo=np.maximum(0,np.floor(pp.min(0)).astype(int));hi=np.minimum(n-1,np.ceil(pp.max(0)).astype(int))
        xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));u=pp[1]-pp[0];v=pp[2]-pp[0];det=u[0]*v[1]-u[1]*v[0]
        if abs(det)<1e-8:continue
        a=((xx-pp[0,0])*v[1]-(yy-pp[0,1])*v[0])/det;c=(u[0]*(yy-pp[0,1])-u[1]*(xx-pp[0,0]))/det;ok=(a>=-.002)&(c>=-.002)&(a+c<=1.002)
        if not ok.any():continue
        q=co[list(tri.vertices)];p=q[0]+a[ok,None]*(q[1]-q[0])+c[ok,None]*(q[2]-q[0]);x,y,z=p.T;rgb=np.tile(linhex(colors[slot]),(len(x),1))
        fac=.95+.025*np.sin(z*114+x*106)*np.cos(y*87)
        if slot in ('piedra','placa','oscura','musgo'):
            fac+=.065*np.sin(62*x+82*z)*np.sin(35*y-17*z)+.038*np.cos(205*x+41*y+18*z)
            fissure=ss(.035,.003,abs(np.sin(23*x+14*z+8*y+np.sin(14*y)*.32)))
            fac*=1-fissure*.27
            if idx==1:
                algae=ss(.56,.9,np.sin(20*x+8*z)*np.cos(24*y+13*z))
                rgb=rgb*(1-.51*algae[:,None])+np.array([.34,.45,.20])*.51*algae[:,None]
        if slot in ('fur','hair') and kind=='rata':
            fac+=.028*np.cos(x*820+z*155)+.047*np.sin(73*y+31*z)
            light=1-ss(.17,.38,z)
            rgb=rgb*(1-.45*light[:,None])+np.array([.67,.54,.44])*.45*light[:,None]
        if slot=='cola':fac*=.84+.16*ss(-.3,.5,np.sin(245*y+73*z))
        if slot in ('forro','cuerda'):fac+=.05*np.sin(z*248)*np.cos(270*x-66*y)
        arr[yy[ok],xx[ok],:3]=np.clip(rgb*fac[:,None],0,1);arr[yy[ok],xx[ok],3]=1
    for _ in range(6):
        for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
            nxt=np.roll(arr,(dy,dx),(0,1));ok=(arr[:,:,3]==0)&(nxt[:,:,3]>0);arr[ok]=nxt[ok]
    arr[arr[:,:,3]==0,:3]=.30;arr[:,:,3]=1
    im=bpy.data.images.new(b.nombre+'_atlas',n,n,alpha=False);im.pixels.foreach_set(arr.ravel());im.filepath_raw=str(OUT/'texturas'/(b.nombre+'.png'));im.file_format='PNG';im.save();im.pack()
    for m in ob.data.materials:
        if m.name not in colors or m.name in ('luz','espiritu'):continue
        nt=m.node_tree;node=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED');tex=nt.nodes.new('ShaderNodeTexImage');tex.image=im;nt.links.new(tex.outputs['Color'],node.inputs['Base Color'])
        node.inputs['Roughness'].default_value=.82 if idx!=1 else .68
        if m.name=='metal':node.inputs['Metallic'].default_value=.55;node.inputs['Roughness'].default_value=.43

def build(kind,idx=0):
    variant=['','_cueva','_huaca'][idx]
    base='cripta_'+kind if kind in ('rata','guardian','bruto') else 'personaje'
    name=('cripta_'+kind+variant) if base!='personaje' else ('maton_tulivieja' if kind=='maton' else 'sacristan_sin_cabeza')
    palette=PALETTES[idx] if base!='personaje' else HUMAN
    colors=dict(palette,marfil='#ddc594',ojo='#261f22',nariz='#805352',grieta='#394349',cola='#a78178')
    fixed={'luz':(linhex(PALETTES[idx]['luz']),.36,.55),'espiritu':((.25,.78,.68),.47,.62)}
    b=fb.Bicho(name,colors,fixed);weights={};human=[]
    def link(o,w):weights[o.name]=w;return o
    def ell(n,c,r,m,w,seg=14,rings=8):return link(b.ellipsoid(n,c,r,m,seg=seg,rings=rings),w)
    def tube(n,p,r,m,w,seg=10,**kk):return link(b.tube(n,p,r,m,seg=seg,**kk),w)
    def loft(n,rr,m,w,seg=16,fold=.007,open_top=False):
        vv=[];fs=[]
        for i,(x,y,z,rx,ry) in enumerate(rr):
            for j in range(seg):
                a=math.tau*j/seg;d=fold*math.sin(a*6+i*.79)
                vv.append((x+(rx+d)*math.cos(a),y+(ry+d)*math.sin(a),z))
        for i in range(len(rr)-1):
            for j in range(seg):
                a=i*seg+j;c=i*seg+(j+1)%seg;fs.append((a,c,c+seg,a+seg))
        fs.append(tuple(reversed(range(seg))))
        if not open_top:fs.append(tuple(range((len(rr)-1)*seg,len(rr)*seg)))
        return link(b.obj(n,vv,fs,m),w)
    def stone(n,c,r,m,w,rot=0):
        # Chamfered asymmetric hewn block. Rings give split planes around each edge.
        x,y,z=c;rx,ry,rz=r;vv=[];ff=[]
        outline=[(-.76,-1),(.72,-1),(1,-.70),(1,.70),(.74,1),(-.72,1),(-1,.76),(-1,-.73)]
        for i,(dz,fac) in enumerate([(-1,.68),(-.72,1),(.71,1),(1,.73)]):
            for j,(dx,dy) in enumerate(outline):
                xx=dx*rx*fac;zz=dz*rz*(1+.055*math.sin(j*4+i))
                vv.append((x+xx*math.cos(rot)+zz*math.sin(rot),y+dy*ry*fac,z+zz*math.cos(rot)-xx*math.sin(rot)))
        for i in range(3):
            for j in range(8):
                a=i*8+j;c=i*8+(j+1)%8;ff.append((a,c,c+8,a+8))
        ff.extend([tuple(reversed(range(8))),tuple(range(24,32))])
        ob=link(b.obj(n,vv,ff,m),w)
        for f in ob.data.polygons:f.use_smooth=False
        return ob
    def ring(n,c,rx,ry,rad,m,w,ztilt=0):
        pts=[(c[0]+rx*math.cos(t),c[1]+ry*math.sin(t),c[2]+ztilt*math.cos(t)) for t in np.linspace(0,math.tau,25)]
        return tube(n,pts,[rad]*len(pts),m,w,seg=6,caps=(False,False))
    if kind=='rata':
        m=fb.Meta('rata_sculp',res=.006)
        m.ell((0,.17,.335),.142,.212,.159)
        m.ell((0,-.044,.338),.128,.176,.122)
        m.ell((0,-.195,.372),.093,.141,.096)
        m.ell((0,-.291,.40),.095,.126,.088)
        m.ell((0,-.38,.371),.061,.096,.049)
        m.ell((0,-.442,.37),.036,.046,.036)
        for s in [-1,1]:
            m.ell((s*.069,.189,.251),.074,.111,.121)
            m.ell((s*.067,-.13,.255),.052,.069,.092)
            m.ell((s*.072,-.164,.111),.037,.060,.107)
            m.ell((s*.073,.195,.102),.035,.060,.102)
        body=link(b.esculpir('pelaje',m,'fur',voxel=.0067,smooth=(.45,4),tris=5350),'rata_body')
        from mathutils.bvhtree import BVHTree
        bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
        ell('nariz',(0,-.475,.373),(.027,.021,.024),'nariz','head')
        ell('quijada',(0,-.347,.349),(.041,.095,.029),'hair','jaw')
        for s,side in [(1,'L'),(-1,'R')]:
            ell('oreja_'+side,(s*.072,-.245,.47),(.050,.022,.054),'fur','head',18,12)
            ell('interior_'+side,(s*.075,-.262,.475),(.036,.010,.041),'ear','head',16,10)
            ell('orbita_'+side,(s*.058,-.345,.408),(.013,.022,.020),'hair','head')
            ell('ojo_'+side,(s*.066,-.349,.413),(.012,.014,.016),'ojo','head')
            ell('brillo_'+side,(s*.076,-.352,.419),(.0035,.004,.004),'marfil','head',8,5)
            tube('incisivo_'+side,[(s*.015,-.422,.357),(s*.015,-.436,.331),(s*.015,-.434,.326)],[.010,.008,.004],'marfil','jaw',seg=8)
            for j in range(3):
                a=(s*.033,-.431,.363+.008*j);q=(s*(.094+.007*j),-.466-.007*j,.346+.015*j)
                tube('bigote_'+side+str(j),[a,q],[.0023,.0007],'marfil','head',seg=5)
            for pos,label,bone in [(-.162,'F','shinF'+side),(.193,'B','foot'+side)]:
                ell('palma_'+side+label,(s*.073,pos-.028,.056),(.036,.050,.039),'pata',bone,14,8)
                for j in range(3):
                    xxx=s*.073+(j-1)*.018
                    tube('dedo_'+side+label+str(j),[(xxx,pos-.05,.041),(xxx+s*.007,pos-.085,.024),(xxx+s*.009,pos-.104,.021)],[.009,.006,.003],'pata',bone,seg=6)
        tube('cola',[(0,.276,.364),(.007,.348,.351),(.023,.438,.313),(.077,.522,.269),(.142,.566,.257),(.21,.59,.277),(.25,.576,.303),(.267,.539,.318)],[.032,.028,.023,.018,.015,.013,.009,.0035],'cola','tail',seg=14)
        for j in range(8):
            y=.012+j*.037;x=.032*(-1)**j
            hit=bvh.ray_cast(V((x,y,.8)),V((0,0,-1)),.7)[0]
            if not hit:continue
            q=bvh.ray_cast(V((x,y+.046,.8)),V((0,0,-1)),.7)[0]
            if not q:continue
            tube('mechon_'+str(j),[hit-V((0,0,.016)),hit.lerp(q,.56)+V((0,0,.011)),q+V((0,0,.007))],[.015,.014,.002],'musgo' if idx==1 and j%2==0 else 'hair','chest' if y<.11 else 'hips',seg=8,flat=.66)
    elif kind in ('guardian','bruto'):
        brute=kind=='bruto';k=1.15 if brute else .85
        def u(x,y,z):return x*k,y*k,z*k
        def block(n,c,r,m,w,rot=0):return stone(n,u(*c),u(*r),m,w,rot)
        block('pelvis',(0,.01,.825),(.177,.125,.128),'oscura','hips')
        block('vientre',(0,.015,.976),(.169,.107,.13),'piedra','spine')
        block('coraza',(0,.013,1.184),((.285 if brute else .188),(.173 if brute else .115),.19),'piedra','chest')
        block('pecho_frontal',(0,-.138 if brute else -.10,1.177),(.171 if brute else .099,.05,.112),'placa','chest')
        block('craneo',(0,.003,1.44),(.125 if brute else .103,.111,.13),'piedra','head')
        block('mandibula',(0,-.047,1.355),(.084,.079,.081),'placa','head')
        block('frente',(0,-.094,1.503),(.088,.049,.064),'placa','head')
        block('barbilla',(0,-.116,1.38),(.059,.027,.032),'oscura','head')
        for s,side in [(1,'L'),(-1,'R')]:
            block('cuenca_'+side,(s*.055,-.112,1.467),(.042,.021,.033),'oscura','head',R(7*s))
            block('ojo_'+side,(s*.055,-.132,1.466),(.029,.014,.016),'luz','head',R(7*s))
            block('cejo_'+side,(s*.061,-.123,1.498),(.052,.026,.021),'placa','head',R(12*s))
            block('sien_'+side,(s*.109,-.014,1.437),(.040,.075,.072),'oscura','head')
            shoulder=.30 if brute else .206;rad=.139 if brute else .078
            block('hombro_'+side,(s*shoulder,.008,1.255),(rad,.137 if brute else .076,.102 if brute else .069),'placa','upperArm'+side,R(15*s))
            block('acento_'+side,(s*shoulder,-.12 if brute else -.073,1.258),(rad*.69,.026,.054),'metal','upperArm'+side,R(15*s))
            bx=s*shoulder
            pts=[u(bx-.049,-.151 if brute else -.105,1.284),u(bx+.049,-.151 if brute else -.105,1.284),u(bx+.049,-.151 if brute else -.105,1.225),u(bx-.027,-.151 if brute else -.105,1.225),u(bx-.027,-.151 if brute else -.105,1.265),u(bx+.026,-.151 if brute else -.105,1.265)]
            tube('grabado_'+side,pts,[.006*k]*len(pts),'grieta','upperArm'+side,seg=6)
            block('brazo_'+side,(s*(.26 if brute else .214),.005,1.102),(.10 if brute else .052,.087 if brute else .048,.143),'piedra','upperArm'+side)
            block('codo_'+side,(s*.25,0,1.027),(.076 if brute else .049,.063,.064),'oscura','foreArm'+side)
            block('antebrazo_'+side,(s*(.308 if brute else .265),-.014,.935),(.142 if brute else .069,.108 if brute else .057,.131),'piedra','foreArm'+side,R(-8*s))
            block('brazal_'+side,(s*(.31 if brute else .272),-.019,.861),(.137 if brute else .071,.111 if brute else .063,.050),'placa','foreArm'+side)
            block('puno_'+side,(s*(.324 if brute else .275),-.042,.764),(.133 if brute else .059,.105 if brute else .047,.097 if brute else .062),'piedra','hand'+side)
            for j in range(3):
                block('nudillo_'+side+str(j),(s*(.327 if brute else .276)+(j-1)*(.066 if brute else .028),-.109 if brute else -.075,.744),(.050 if brute else .021,.04 if brute else .019,.047),'placa','hand'+side)
            block('muslo_'+side,(s*.105,.01,.657),(.107 if brute else .072,.097 if brute else .067,.169),'piedra','thigh'+side,R(-7*s))
            block('rodilla_'+side,(s*.108,-.042,.462),(.099 if brute else .071,.081,.077),'placa','shin'+side)
            block('pantorrilla_'+side,(s*.107,.035,.283),(.101 if brute else .066,.077,.153),'piedra','shin'+side)
            block('bota_'+side,(s*.109,-.062,.078),(.118 if brute else .079,.138 if brute else .111,.075),'oscura','foot'+side)
            block('puntera_'+side,(s*.109,-.132,.089),(.099 if brute else .070,.064,.05),'placa','foot'+side)
            if idx==1:
                for j in range(3):
                    cen=(s*(shoulder+.024*(j-1)),.036+.025*j,1.335+.012*(j%2))
                    ell('musgo_hombro_'+side+str(j),u(*cen),u(.05,.039,.019),'musgo','upperArm'+side,10,6)
            if idx==2:
                block('incrustacion_'+side,(s*.065,-.136 if brute else -.105,.991),(.034,.014,.059),'metal','spine')
        block('placa_faja',(0,-.132,.83),(.09,.039,.046),'metal','hips')
        block('losa_frontal',(0,-.119,.709),(.082,.028,.087),'placa','hips')
    else:
        # Anime anatomy from the project, including the actual UV-face, for the living Matón.
        if kind=='maton':
            path=OUT.parent/'codex-cdxviejo08/modelar.py';src=path.read_text()
            ns=dict(globals());exec(src[src.index('PALETTE='):src.index('def model(old):')],ns)
            human=ns['clean_import'](b,0,1)
            for ob in human:
                for v in ob.data.vertices:
                    if ob.name.startswith('hum_mano'): v.co.x*=1.07
                    else:
                        v.co.x*=1.14
                        if ob.name=='hum_Pelo_short' and v.co.z>1.60:v.co.z=1.60+(v.co.z-1.60)*.5
                weights[ob.name]='hand'+ob.name[-1] if ob.name.startswith('hum_mano') else 'head'
        h=kind=='maton'
        loft('pecho',[(0,0,.80,.173,.119),(0,0,.91,.19,.123),(0,0,1.05,.181,.134),(0,0,1.20,.217 if h else .194,.144),(0,0,1.27,.241 if h else .185,.126),(0,0,1.32,.086,.066)],'chaleco' if h else 'tela',{'hips':.6,'spine':1,'chest':1},seg=24,open_top=not h)
        if h:
            tube('nuca',[(0,0,1.25),(0,0,1.33),(0,0,1.42)],[.066,.068,.053],'piel',{'head':1,'chest':1},seg=13)
            # open V lapels over the chest
            for s in [-1,1]:
                tube('solapa_'+str(s),[(s*.071,-.056,1.322),(s*.105,-.108,1.265),(s*.058,-.145,1.214),(s*.013,-.144,1.159)],[.016,.026,.022,.008],'tela','chest',seg=9,flat=.38,up=(0,1,0))
            ell('escote',(0,-.108,1.25),(.07,.037,.085),'piel','chest')
            ring('faja',(0,0,.912),.188,.135,.026,'faja','hips')
            tube('faja_cabo',[(.087,-.125,.935),(.086,-.145,.842),(.064,-.143,.699)],[.042,.034,.028],'faja','hips',seg=10,flat=.23,up=(0,1,0))
            ring('panuelo',(0,.005,1.616),.127,.112,.017,'faja','head',.008)
            loft('panuelo_copa',[(0,.015,1.61,.118,.106),(0,.024,1.66,.111,.10),(0,.033,1.70,.081,.066),(0,.04,1.718,.027,.027)],'faja','head',seg=20,fold=.003)
            tube('panuelo_caida',[(-.074,.085,1.624),(-.12,.125,1.595),(-.14,.17,1.553)],[.023,.031,.007],'faja','head',seg=10,flat=.39)
        else:
            loft('habito',[(0,.018,.09,.299,.211),(0,.017,.20,.286,.189),(0,.010,.42,.26,.166),(0,.010,.61,.224,.145),(0,.003,.80,.174,.122),(0,0,.93,.176,.122)],'tela',{'hips':1,'thighL':.32,'thighR':.32,'shinL':.12,'shinR':.12},seg=24,fold=.017)
            loft('borde_habito',[(0,.018,.097,.301,.212),(0,.018,.135,.304,.214),(0,.018,.174,.294,.2)],'forro',{'hips':1,'thighL':.24,'thighR':.24,'shinL':.10,'shinR':.10},seg=24,fold=.013)
            # Hollow dark well and exposed inner rim, with teal spectral volumes.
            loft('cuello_vacio',[(0,0,1.292,.096,.078),(0,0,1.341,.104,.083),(0,0,1.364,.094,.076)],'forro','chest',seg=22,fold=.003,open_top=True)
            ell('fondo_cuello',(0,0,1.333),(.092,.073,.016),'negro','chest')
            tube('vaho',[(0,0,1.341),(.018,.002,1.401),(-.031,.01,1.461),(-.043,.018,1.513),(.009,.016,1.558),(.055,.010,1.588),(.042,.005,1.626),(.006,.002,1.651)],[.065,.058,.049,.042,.038,.027,.017,.002],'espiritu','head',seg=16,flat=.62,up=(0,1,0))
            tube('vaho_fino',[(.026,0,1.374),(.067,-.012,1.425),(.076,-.021,1.472),(.049,-.03,1.507)],[.031,.026,.012,.002],'espiritu','head',seg=11)
            ring('cuerda',(0,0,.928),.18,.129,.015,'cuerda','hips')
            ell('nudo',(-.055,-.137,.922),(.032,.022,.022),'cuerda','hips')
            tube('cabo',[(-.056,-.139,.922),(-.06,-.14,.82),(-.073,-.151,.701)],[.011,.01,.01],'cuerda','hips',seg=10)
            keys=[(-.11,-.154,.825),(-.065,-.159,.807)]
            for j,(x,y,z) in enumerate(keys):
                ring('aro_llave_'+str(j),(x,y,z),.026,.012,.005,'metal','hips')
                tube('llave_'+str(j),[(x,y,z-.02),(x+.007,y,z-.062),(x+.008,y,z-.086)],[.008,.007,.006],'metal','hips',seg=8)
                stone('diente_llave_'+str(j),(x+.018,y,z-.077),(.015,.005,.008),'metal','hips')
            for j in range(3):
                stone('boton_'+str(j),(0,-.138,1.254-j*.053),(.016,.01,.018),'forro','chest')
        for s,side in [(1,'L'),(-1,'R')]:
            if h:
                tube('brazo_'+side,[(s*.181,0,1.27),(s*.239,0,1.227),(s*.266,0,1.126),(s*.274,0,1.027),(s*.289,-.013,.938),(s*.288,-.03,.821)],[.089,.082,.072,.054,.06,.037],'piel',{'upperArm'+side:1,'foreArm'+side:1,'hand'+side:.08},seg=16)
                ell('muneca_'+side,(s*.284,-.03,.82),(.037,.037,.044),'piel','hand'+side)
                loft('pantalon_'+side,[(s*.101,0,.85,.115,.12),(s*.106,0,.71,.123,.126),(s*.106,0,.56,.101,.114),(s*.106,0,.4,.103,.106),(s*.105,0,.291,.091,.086),(s*.10,0,.214,.071,.071)],'pantalon',{'hips':.18,'thigh'+side:1,'shin'+side:1},seg=18,fold=.013)
            else:
                tube('manga_'+side,[(s*.167,0,1.27),(s*.21,0,1.188),(s*.243,0,1.061),(s*.261,-.015,.932),(s*.27,-.025,.831)],[.067,.088,.091,.104,.119],'tela',{'upperArm'+side:1,'foreArm'+side:1},seg=17)
                tube('punos_'+side,[(s*.267,-.022,.875),(s*.272,-.026,.827)],[.12,.119],'forro','foreArm'+side,seg=17)
                ell('mano_'+side,(s*.27,-.034,.786),(.042,.046,.055),'piel','hand'+side,14,8)
            ell('bota_'+side,(s*.108,-.059,.058),(.079,.124,.057),'bota','foot'+side,15,9)
            if h:loft('cana_bota_'+side,[(s*.109,0,.071,.073,.078),(s*.109,0,.14,.077,.079),(s*.108,0,.237,.083,.082)],'bota',{'foot'+side:1,'shin'+side:.5},seg=14)
    # Dirty materials and clothing are baked independently of the head's original UVs.
    new=[ob for ob in b.piezas if ob not in human]
    count=sum(fb.ntris(o) for o in new)
    cap=9770-sum(fb.ntris(o) for o in human)
    for o in new:
        if count>cap and fb.ntris(o)>32:fb.mod(o,'DECIMATE',ratio=cap/count,use_collapse_triangulate=True)
    b.piezas=new;b.uv();b.piezas=new+human
    b.esqueleto(RIGS[base])
    for o in b.piezas:
        w=weights[o.name]
        if w=='rata_body':
            x,y,z=fb.coords(o).T
            frontal=ss(-.03,-.17,y)*(1-ss(.22,.33,z));rear=ss(.04,.18,y)*(1-ss(.22,.34,z))
            mask={'hips':ss(.04,.21,y)+.025,'chest':ss(.16,-.11,y)+.025,'head':ss(-.18,-.31,y)*2}
            for side,s in [('L',1),('R',-1)]:
                lat=ss(-.015,.034,s*x);mask['legF'+side]=frontal*lat;mask['shinF'+side]=frontal*lat*(1-ss(.13,.23,z));mask['legB'+side]=rear*lat;mask['shinB'+side]=rear*lat*(1-ss(.11,.23,z));mask['foot'+side]=rear*lat*(1-ss(.07,.132,z))*2
            b.pesar(o,mask,suave=2,caida=4,margen=.028)
        elif isinstance(w,str):b.rigido(o,w)
        else:b.pesar(o,w,caida=4,margen=.035)
    b.unir();b.body.name='Cuerpo'
    # Resolve all weights after merging, preserving original or adapted human hand groups.
    ob=b.body
    if human:
        hands=set();head=set()
        for poly in ob.data.polygons:
            mat=ob.data.materials[poly.material_index]
            if mat.name.startswith(('heroe_','cuerpo_')):
                hands.update(j for j in poly.vertices if ob.data.vertices[j].co.z<1.05)
                head.update(j for j in poly.vertices if ob.data.vertices[j].co.z>=1.05)
        for vg in ob.vertex_groups:vg.remove(list(hands|head))
        for j in hands:ob.vertex_groups['handL' if ob.data.vertices[j].co.x>0 else 'handR'].add([j],1,'REPLACE')
        ob.vertex_groups['head'].add(list(head),1,'REPLACE')
    for v in ob.data.vertices:
        entries=[(g.group,g.weight) for g in v.groups if ob.vertex_groups[g.group].name in b.rig.data.bones and g.weight>1e-6]
        if not entries:ob.vertex_groups['hips'].add([v.index],1,'REPLACE')
    material_atlas(b,kind,idx)
    for a in list(ob.data.color_attributes):ob.data.color_attributes.remove(a)
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);b.rig.select_set(True);bpy.context.view_layer.objects.active=b.rig
    bpy.ops.export_scene.gltf(filepath=str(OUT/'mallas'/(name+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_apply=False,export_vertex_color='NONE')
    print(name,fb.ntris(ob),len(b.rig.data.bones),flush=True)
for kind in ['maton','sacristan','rata','guardian','bruto']:
    for idx in (range(3) if kind in ['rata','guardian','bruto'] else [0]):build(kind,idx)
