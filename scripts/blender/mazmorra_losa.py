"""Original ancient-slate modular kit. One Blender mesh/primitive per publishable module."""
from pathlib import Path
import math,random,json
import bpy,bmesh
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'mazmorra_losa';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
H=.75; WALL=3.2; rng=random.Random(12319)
def lin(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def color(h):return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))
def shade(c,v):return tuple(min(1,max(0,a*v)) for a in c)
SLATE=[color(x) for x in ['676f83','758198','818998','5f6b80','707d8d','687489','838897','68737e']]
MORTAR=color('343b4d'); EDGE=color('98989b'); MOSS=color('626b49')
BRONZE=color('a47746'); DARK=color('4b3b32'); CLAY=color('915c48')
class Piece:
 def __init__(self,id):self.name='dz_losa_'+id;self.v=[];self.f=[];self.c=[]
 def face(self,i,c):self.f.append(tuple(i));self.c.append(c)
 def shell(self,rings,c,center=False):
  start=len(self.v);m=len(rings[0]);self.v.extend(p for ring in rings for p in ring)
  self.face(range(start+m-1,start-1,-1),shade(c,.62))
  for k in range(len(rings)-1):
   for i in range(m):
    j=(i+1)%m;o=start+k*m
    self.face((o+i,o+j,o+j+m,o+i+m),shade(c,(.83 if k==0 else 1.12)+.05*math.sin(i*2.4)))
  o=start+(len(rings)-1)*m
  if center:
   ctr=tuple(sum(p[j] for p in rings[-1])/m for j in range(3));ctr=(*ctr[:2],ctr[2]+.002)
   a=len(self.v);self.v.append(ctr)
   for i in range(m):self.face((o+i,o+(i+1)%m,a),shade(c,1+.045*math.sin(i*2.1)))
  else:self.face(range(o,o+m),c)
 def plane(self,x0,x1,z0,z1,dep0,dep1,c,mapping=None,bevel=.026,seed=None,chips=True):
  # Horizontal extrusion by default, or face of a wall via mapping.
  mp=mapping or (lambda x,z,d:(x,z,d));rand=random.Random(seed) if seed is not None else rng
  r=min(bevel,(x1-x0)*.18,(z1-z0)*.18)
  cx=(x0+x1)*.5;cz=(z0+z1)*.5
  k=rand.uniform(.66,1.25)*r
  contour=[(x0+k,z0),(x1-k*.79,z0),(x1,z0+k),(x1,z1-k*.9),(x1-k*.93,z1),(x0+k,z1),(x0,z1-k),(x0,z0+k)]
  fac=lambda v,a: v+(a-v)*min(.32,r/(max(.10,math.dist((v,0),(a,0)))*2.4))
  rings=[
   [mp(x,z,dep0) for x,z in contour],
   [mp(x,z,dep1-r*.42) for x,z in contour],
   [mp(fac(x,cx),fac(z,cz),dep1+(rand.uniform(-.005,.002) if chips else 0)) for x,z in contour]]
  self.shell(rings,c)
 def stone_face(self,left,right,bottom,top,back,face,mat,mp,seed):
  # Ten triangles, including four physically bevelled edges. The mortar core
  # closes the reverse of each face; each wall retains front and back cladding.
  r=random.Random(seed)
  bevel=min(.023,(right-left)*.16)
  outer=[(left,bottom),(right,bottom),(right,top),(left,top)]
  inner=[(left+bevel,bottom+bevel*.85),(right-bevel,bottom+bevel*.62),(right-bevel*.76,top-bevel*.8),(left+bevel*.55,top-bevel)]
  k=len(self.v)
  self.v.extend(mp(x,z,back) for x,z in outer)
  self.v.extend(mp(x,z,face+r.uniform(-.0035,.0035)) for x,z in inner)
  for j in range(4):
   n=(j+1)%4
   self.face((k+j,k+n,k+n+4,k+j+4),shade(mat,(.88,1.10,1.13,.95)[j]))
  self.face((k+4,k+5,k+6,k+7),mat)
 def box(self,c,size,col,bevel=.025,**opt):
  x,y,z=c;w,d,h=size;self.plane(x-w/2,x+w/2,y-d/2,y+d/2,z-h/2,z+h/2,col,bevel=bevel,**opt)
 def profile(self,x,y,z,rings,c,n=18):
  out=[]
  for zz,r in rings:
   out.append([(x+math.cos(a)*r,y+math.sin(a)*r,z+zz) for a in np.arange(n)*math.tau/n])
  self.shell(out,c)
 def splinter(self,pts,z,c):
  i=len(self.v);self.v.extend([(x,y,z) for x,y in pts]);self.face(range(i,len(self.v)),c)
 def mesh(self,mat):
  me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.f);me.validate();me.update()
  a=me.color_attributes.new(name='Piedra',type='FLOAT_COLOR',domain='CORNER')
  for f,c in zip(me.polygons,self.c):
   for l in f.loop_indices:a.data[l].color=(*c,1)
  me.color_attributes.active_color=a;me.color_attributes.render_color_index=0
  # Recalculate normals on closed shells, keeping the subtle carved facets.
  bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
  uv=me.uv_layers.new(name='UVMap')
  for f in me.polygons:
   n=f.normal;drop=max(range(3),key=lambda i:abs(n[i]));axes=[i for i in range(3) if i!=drop]
   for k in f.loop_indices:
    co=me.vertices[me.loops[k].vertex_index].co;uv.data[k].uv=(co[axes[0]]*.87,co[axes[1]]*.87)
  a=me.color_attributes['Piedra']
  for f in me.polygons:
   for l in f.loop_indices:
    vx=me.vertices[me.loops[l].vertex_index].co
    old=a.data[l].color
    phase=7.21*vx.x+6.7*vx.y+5.6*vx.z
    fac=.933+.071*math.cos(phase)+.042*math.sin(phase*1.77)
    a.data[l].color=(old[0]*fac,old[1]*fac,old[2]*fac,1)
  ob=bpy.data.objects.new(self.name,me);sc.collection.objects.link(ob);me.materials.append(mat)
  return ob
def mat():
 m=bpy.data.materials.new('Losa antigua - piedra, arcilla y metal');m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Piedra';nt.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=.84
 n=512;x,y=np.meshgrid(np.arange(n),np.arange(n));xx=x*math.tau/n;yy=y*math.tau/n
 # Seamless mineral pitting in normal map; geometry carries major erosion.
 sx=.027*np.sin(17*xx+11*yy+.9*np.sin(7*yy))+.013*np.cos(39*xx+23*yy)+.013*np.sin(73*xx-63*yy)
 sy=.022*np.sin(13*xx-19*yy+.8*np.cos(9*xx))+.016*np.cos(41*xx-31*yy)
 normal=np.stack([.5+sx,.5+sy,.5+.5*np.sqrt(1-(2*sx)**2-(2*sy)**2),np.ones_like(sx)],-1).astype(np.float32)
 i=bpy.data.images.new('Losa - mineral 512',width=n,height=n,alpha=False);i.colorspace_settings.name='Non-Color';i.pixels.foreach_set(normal.ravel());i.filepath_raw=str(OUT/'losa_microdetalle.png');i.file_format='PNG';i.save();i.pack()
 image=nt.nodes.new('ShaderNodeTexImage');image.image=i;normal=nt.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.66;nt.links.new(image.outputs['Color'],normal.inputs['Color']);nt.links.new(normal.outputs['Normal'],bs.inputs['Normal'])
 mottle=(.91+.032*np.sin(2*xx+3*yy+.9*np.sin(5*yy))+.025*np.cos(3*yy-2*xx+.5*np.cos(4*xx))
         +.019*np.sin(13*xx-17*yy+.6*np.sin(5*xx+3*yy))+.012*np.cos(21*xx+13*yy)
         +.013*np.sin(41*xx+35*yy+.55*np.cos(11*xx-15*yy))+.010*np.cos(81*xx+39*yy)).clip(.75,.99)
 rgba=np.stack([mottle,mottle*.987,mottle*.984,np.ones_like(mottle)],-1).astype(np.float32)
 alb=bpy.data.images.new('Losa - pátina 512',width=n,height=n,alpha=False);alb.pixels.foreach_set(rgba.ravel());alb.filepath_raw=str(OUT/'losa_patina.png');alb.file_format='PNG';alb.save();alb.pack()
 tex=nt.nodes.new('ShaderNodeTexImage');tex.image=alb
 mix=nt.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
 nt.links.new(vc.outputs['Color'],mix.inputs[1]);nt.links.new(tex.outputs['Color'],mix.inputs[2]);nt.links.new(mix.outputs['Color'],bs.inputs['Base Color'])
 return m

pieces={}
def make(id):pieces[id]=Piece(id);return pieces[id]
# Common border guarantees one square footprint even with deep, asymmetric cuts inside.
for i,rows in enumerate([((-H,-.01,H),((-.20,.36),(-.37,.31))),((-H,-.29,.26,H),((-.28,.40),(-.42,.17),(-.19,.47))),((-H,-.18,.23,H),((-.31,.20),(-.11,.42),(-.46,.13)))]):
 p=make('suelo_'+'abc'[i]);p.box((0,0,-.058),(1.5,1.5,.092),MORTAR,0.001,chips=False)
 cuts,cols=rows
 for iy,(y0,y1) in enumerate(zip(cuts,cuts[1:])):
  xcuts=(-H,*cols[iy],H)
  for ix,(x0,x1) in enumerate(zip(xcuts,xcuts[1:])):
   col=SLATE[(i*5+iy*3+ix)%len(SLATE)]
   p.plane(x0+.009,x1-.010,y0+.011,y1-.009,-.025,.008+(ix%2)*.012,col,bevel=.027+(iy%2)*.009,seed=30+i*21+iy*4+ix)
 # Sediment below the face plane in wide interior seams, not around every tile.
 y=cuts[1];p.splinter([(-.12,y-.006),(.18,y-.007),(.31,y+.009),(.02,y+.016)],-.008,shade(MOSS,.83+i*.1))
# Wall modules have recessed joints with continuous backing. Both sides are finished.
levels=(0,.36,.76,1.14,1.53,1.96,2.35,2.74,3.2)
def wall(p,style,start=-.75,end=.75,x0=-.23,x1=.23,rotation=0):
 # The rendered room uses +X as the inner face of a wall strip.
 def tf(x,y,z):
  return (x*math.cos(rotation)-y*math.sin(rotation),x*math.sin(rotation)+y*math.cos(rotation),z)
 def side(s):return lambda y,z,x:tf(x if s==1 else -x,y,z)
 fixed=min(abs(x0),abs(x1))
 def strip(sign):return side(sign)
 base=Piece('_base')
 base.box((0,(start+end)/2,1.60),(fixed*2-.056,end-start,3.20),MORTAR,0.006,chips=False)
 o=len(p.v);p.v.extend(tf(*v) for v in base.v)
 for face,c in zip(base.f,base.c):p.face([f+o for f in face],c)
 for sign in (-1,1):
  for j,(lo,hi) in enumerate(zip(levels,levels[1:])):
   rowwidth=end-start
   if style==1 and j in (3,4,5):
    breaks=[start,start+.32*rowwidth,start+.68*rowwidth,end]
   elif style==2 and j in (3,4,5,6):
    breaks=[start,start+.27*rowwidth,start+.73*rowwidth,end]
   else:
    breaks=[start,start+(.31+(j%2)*.14)*rowwidth,end] if j%3 else [start,start+.26*rowwidth,start+.66*rowwidth,end]
   for k,(u,v) in enumerate(zip(breaks,breaks[1:])):
    depth=fixed-.005
    if style==2 and k==1 and j in (3,4,5,6):depth=fixed-.073
    col=SLATE[(j*3+k+style*2+(sign<0))%len(SLATE)]
    if j==0 and k==0:col=tuple(.77*a+.23*b for a,b in zip(col,MOSS))
    p.stone_face(u+.008,v-.008,lo+.009,hi-.009,fixed-.044,depth,col,strip(sign),15+j+k*4)
# Mesh budgets are more important than cracks around invisible ends; two bands fill the same wall span.
for i in range(3):
 p=make('muro_'+'abc'[i]);wall(p,i)
 # Original small meander studs at the center of the decorated module.
 if i==1:
  for j in range(3):
   p.stone_face(-.145+j*.082,-.103+j*.082,1.44+.085*j,1.49+.085*j,.222,.236,shade(EDGE,.72),lambda y,z,x:(x,y,z),215+j)
# Visible corners: masonry in two perpendicular runs with a rounded bonded center.
for i,id in enumerate(('esquina_ext','esquina_int')):
 p=make(id);wall(p,i,-.75,-.17);wall(p,1-i,.17,.75,rotation=math.pi/2 if i==0 else -math.pi/2)
 for k,(lo,hi) in enumerate(zip(levels,levels[1:])):
  p.box((0,0,(lo+hi)/2),(.45,.45,hi-lo-.015),SLATE[(k+2*i)%8],.034)
p=make('remate')
for i,(a,b) in enumerate(zip([-.75,-.23,.21],[-.23,.21,.75])):
 p.plane(-.257,.257,a+.006,b-.006,0,.23,SLATE[(i+4)%8],bevel=.061)
# Portal perpendicular to Y like an entrance. Jamb inner faces are at x=±2.25.
p=make('marco_puerta')
for sign in [-1,1]:
 for j,(lo,hi) in enumerate(zip((0,.30,.70,1.12,1.52,1.91),( .30,.70,1.12,1.52,1.91,2.20))):
  p.box((sign*2.43,0,(lo+hi)/2),(.36,.59,hi-lo-.009),SLATE[(j+2)%8],.033)
 p.box((sign*2.46,0,.13),(.42,.68,.25),SLATE[3],.049)
# Low elliptical voussoirs. Inner passage width: 4.50 m at the spring line.
for i in range(11):
 a=.006+(math.pi-.012)*i/11;b=.006+(math.pi-.012)*(i+1)/11
 ti=(a,b)
 cont=[(r*math.cos(q),2.20+z*math.sin(q)) for r,z,q in [(2.25,.69,a),(2.25,.69,b),(2.57,.96,b),(2.57,.96,a)]]
 rings=[[(x,y,z) for x,z in cont] for y in [-.28,.27]]
 p.shell(rings,SLATE[(i+2)%8])
p.box((0,0,3.02),(.28,.68,.34),shade(SLATE[5],.87),.046)
p.box((0,-.355,3.03),(.06,.038,.12),shade(EDGE,.91),.012)
for sign in [-1,1]:
 for j in range(4):
  z=.48+j*.39
  p.stone_face(sign*2.44-.052,sign*2.44+.052,z-.073,z+.073,.284,.311,shade(EDGE,.66+j*.053),lambda x,z,de:(x,-de,z),50+j)
 for j in range(1,5):
  a=j*math.pi/10
  x=2.42*math.cos(a)*sign;z=2.20+.83*math.sin(a)
  p.stone_face(x-.054,x+.054,z-.029,z+.029,.280,.308,shade(EDGE,.80),lambda x,z,de:(x,-de,z),80+j)

# 10 tread transition, 3.20 m run, 1.65 m rise, 1.5 m footprint width.
for descending in (False,True):
 p=make('bajada' if descending else 'subida');d=-1 if descending else 1
 # Continuous side supports prevent visible floating treads when viewed from the opening.
 for sign in (-1,1):
  outline=[(-1.60,min(0,d*1.65)-.16),(1.60,min(0,d*1.65)-.16),(1.60,d*1.65+.10),(-1.60,.10)]
  p.shell([[(sign*.596,y,z) for y,z in outline],[(sign*.742,y,z) for y,z in outline]],SLATE[3])
 for i in range(10):
  front=-1.60+i*.32;back=front+.32;top=d*(i+1)*.165
  p.plane(-.612,.612,front+.003,back-.003,top-.24,top,shade(SLATE[(2+i)%8],1-.49*(i/9)**1.6 if descending else 1),bevel=.027,seed=28+i)
  for sign in (-1,1):
   p.box((sign*.675,(front+back)/2,top+.095),(.15,.313,.19),SLATE[(3+i)%8],.027)
 for sign in (-1,1):
  p.box((sign*.674,-1.51,.12 if not descending else -.04),(.15,.18,.31),SLATE[4],.026)
# Facing +X from panel center, burner has real thickness and an open cup.
p=make('luz');mp=lambda y,z,x:(x,y,z)
p.plane(-.285,.285,0,.58,-.16,.015,SLATE[3],mapping=mp,bevel=.045)
p.plane(-.11,.11,.20,.31,.014,.20,SLATE[4],mapping=mp,bevel=.019)
for side in (-1,1):
 p.plane(side*.232-.047,side*.232+.047,.15,.48,.012,.079,SLATE[5],mapping=mp,bevel=.019)
for j in range(7):
 a=.01+(math.pi-.02)*j/7;c=.01+(math.pi-.02)*(j+1)/7
 contour=[(r*math.cos(t),.414+r*math.sin(t)) for t,r in [(a,.179),(c,.179),(c,.247),(a,.247)]]
 p.shell([[(d,y,z) for y,z in contour] for d in [.012,.083]],SLATE[(j+2)%8])
p.profile(.208,0,.29,[(0,.078),(.035,.132),(.068,.149),(.079,.149),(.079,.114),(.062,.100),(.027,.052)],BRONZE,20)
p.profile(.208,0,.321,[(0,.068),(.009,.068)],DARK,20)
# Worn dressing props. Closed meshes, sculpted edges and measured footprint.
p=make('prop_lapida')
for i,(c,s) in enumerate([((-.04,0,.093),(.83,.56,.186)),((.06,.01,.323),(.56,.35,.56))]):
 before=len(p.v);p.box(c,s,SLATE[i+3],.079)
 if i==1:
  for j in range(before,len(p.v)):
   x,y,z=p.v[j];p.v[j]=(x,y+z*.36,z*.86)
for i in range(3):
 p.box((.04,.263,.245+i*.062),(.22-i*.039,.027,.021),shade(EDGE,.67),.009)
p=make('prop_columna')
p.profile(0,0,0,[(0,.355),(.105,.355),(.161,.257),(.50,.224),(.86,.235),(1.13,.23),(1.19,.184)],SLATE[5],14)
for j in range(8):
 a=j*math.tau/8;p.box((.217*math.cos(a),.217*math.sin(a),.61),(.064,.068,.85),SLATE[(j+4)%8],.023)
p=make('prop_brasero')
p.profile(0,0,0,[(0,.18),(.11,.24),(.22,.20),(.38,.42),(.47,.46),(.52,.45),(.52,.36),(.45,.35),(.22,.13)],SLATE[3],22)
p.profile(0,0,.345,[(0,.237),(.025,.262),(.031,.256)],DARK,20)
p=make('prop_cascotes')
for i in range(8):
 x,y=rng.uniform(-.45,.45),rng.uniform(-.39,.39);w=rng.uniform(.13,.48);h=rng.uniform(.08,.32)
 p.box((x,y,h/2),(w,w*rng.uniform(.64,1.3),h),SLATE[i%8],min(.057,h*.2))
p=make('prop_urna')
p.profile(0,0,0,[(0,.167),(.067,.205),(.17,.242),(.36,.271),(.51,.221),(.60,.178),(.637,.21),(.665,.219),(.668,.177),(.62,.153),(.44,.113)],CLAY,20)
for j,(z,r) in enumerate([(.14,.232),(.34,.278),(.58,.185)]):
 p.profile(0,0,z,[(0,r),(.018,r+.004),(.03,r)],shade(CLAY,.77+j*.17),20)
p=make('prop_osario')
p.box((0,0,.22),(.84,.55,.43),SLATE[3],.064);p.box((0,0,.48),(.936,.62,.16),SLATE[4],.061)
for j in range(5):
 a=-.295+j*.147
 p.box((a,-.288,.238),(.10,.03,.143),shade(EDGE,.78+j*.015),.022)
material=mat()
objects=[p.mesh(material) for p in pieces.values()]
bpy.ops.object.select_all(action='DESELECT')
for ob in objects:ob.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
out=OUT/'mazmorra_losa.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_animations=False,export_apply=False,export_vertex_color='ACTIVE')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mazmorra_losa.blend'))
geo={}
for ob in objects:
 me=ob.data;me.calc_loop_triangles()
 p=np.array([tuple(v.co) for v in me.vertices]);lo=p.min(0);hi=p.max(0)
 geo[ob.name]={'huella_m':[round(float(x),4) for x in (hi-lo)[:2]],'altura_m':round(float(hi[2]-lo[2]),4),'min_m':lo.round(4).tolist(),'max_m':hi.round(4).tolist(),'triangulos':len(me.loop_triangles)}
geo['dz_losa_marco_puerta']['paso_libre_m']=4.50
geo['dz_losa_luz']['llama_local_blender_m']=[.208,0,.381]
geo['dz_losa_luz']['llama_local_gltf_m']=[.208,.381,0]
for id in ['subida','bajada']:
 geo['dz_losa_'+id]['desnivel_m']=1.65 if id=='subida' else -1.65
 geo['dz_losa_'+id]['peldaños']=10
(OUT/'geometria.json').write_text(json.dumps({'ejes':'Blender: X ancho (muros: grosor), Y fondo, Z altura, origen al piso','piezas':geo},indent=2,ensure_ascii=False)+'\n')
