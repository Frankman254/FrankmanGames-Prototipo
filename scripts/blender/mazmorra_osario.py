"""Osario original de FrankmanGames. One Blender mesh/primitive per publishable module."""
from pathlib import Path
import math,random,json
import bpy,bmesh
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'mazmorra_osario';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
H=.75; WALL=3.2; rng=random.Random(12319)
def lin(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def color(h):return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))
def shade(c,v):return tuple(min(1,max(0,a*v)) for a in c)
SLATE=[color(x) for x in ['ad8a66','b2916c','a6805d','997454','ad8864','c29b72','bc9c78','ab886c']]
MORTAR=color('937553'); EDGE=color('d3bd88'); MOSS=color('7d8762')
BRONZE=color('b57c47'); DARK=color('6b5141'); IRON=color('526855'); EMBER=color('dcb786')
IVORY=color('dbc592');CLAY=color('a76c47');WAX=color('e1ca9a')
class Piece:
 def __init__(self,id):self.name='dz_osario_'+id;self.v=[];self.f=[];self.c=[]
 def face(self,i,c):self.f.append(tuple(i));self.c.append(c)
 def shell(self,rings,c,center=False):
  start=len(self.v);m=len(rings[0]);self.v.extend(p for ring in rings for p in ring)
  self.face(range(start+m-1,start-1,-1),c)
  for k in range(len(rings)-1):
   for i in range(m):
    j=(i+1)%m;o=start+k*m
    self.face((o+i,o+j,o+j+m,o+i+m),c)
  o=start+(len(rings)-1)*m
  if center:
   ctr=tuple(sum(p[j] for p in rings[-1])/m for j in range(3));ctr=(*ctr[:2],ctr[2]+.002)
   a=len(self.v);self.v.append(ctr)
   for i in range(m):self.face((o+i,o+(i+1)%m,a),c)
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
   self.face((k+j,k+n,k+n+4,k+j+4),mat)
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
    fac=1+.018*math.cos(phase)+.008*math.sin(phase*1.77)
    a.data[l].color=(old[0]*fac,old[1]*fac,old[2]*fac,1)
  ob=bpy.data.objects.new(self.name,me);sc.collection.objects.link(ob);me.materials.append(mat)
  return ob

def mat():
 m=bpy.data.materials.new('Adobe, cal y cerámica');m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Piedra'
 nt.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=.78
 n=512;xy=np.indices((n,n))*math.tau/n;y,x=xy
 # Isotropic mineral flecks in the normal map. Color contains mineral pigment only.
 dx=.020*np.sin(15*x+21*y+.7*np.sin(7*y))+.012*np.sin(61*x-41*y)
 dy=.019*np.sin(19*x-27*y+.8*np.cos(9*x))+.011*np.cos(53*x+66*y)
 normal=np.stack([.5+dx,.5+dy,.5+.5*np.sqrt(1-(2*dx)**2-(2*dy)**2),np.ones_like(dx)],-1).astype(np.float32)
 im=bpy.data.images.new('Adobe / grano de arena',width=n,height=n,alpha=False);im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(normal.ravel());im.filepath_raw=str(OUT/'adobe_relieve.png');im.file_format='PNG';im.save();im.pack()
 tex=nt.nodes.new('ShaderNodeTexImage');tex.image=im
 nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.83
 nt.links.new(tex.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
 return m

pieces={}
def make(id):pieces[id]=Piece(id);return pieces[id]

def clip(poly,n,b):
 result=[]
 for a,c in zip(poly,poly[1:]+poly[:1]):
  da=a[0]*n[0]+a[1]*n[1]-b
  dc=c[0]*n[0]+c[1]*n[1]-b
  if da<=0:result.append(a)
  if (da<0)!=(dc<0):
   t=da/(da-dc)
   result.append(tuple(a[i]+(c[i]-a[i])*t for i in range(2)))
 return result

def slate_cell(p,poly,seed,pigment):
 r=random.Random(seed)
 x,y=np.asarray(poly).mean(0)
 rings=[]
 base_height=r.uniform(.003,.014)
 for d,z in [( .964,-.022),(.967,base_height-.015),(.929,base_height)]:
  rings.append([(x+(a-x)*d,y+(b-y)*d,z+r.uniform(-.002,.002)) for a,b in poly])
 p.shell(rings,pigment,center=True)
 return x,y,base_height


patterns=[
 [(-.56,-.48),(-.03,-.49),(.52,-.47),(-.44,.30),(.11,.38),(.64,.16)],
 [(-.52,-.58),(-.02,-.55),(.52,-.56),(-.60,-.12),(.02,-.10),(.56,-.10),(-.49,.47),(.11,.47),(.59,.51)],
 [(-.48,-.47),(.25,-.62),(.63,-.16),(-.53,.14),(-.03,.12),(.54,.54),(-.23,.61)],
]
for i,points in enumerate(patterns):
 p=make('suelo_'+'abc'[i])
 p.box((0,0,-.062),(1.5,1.5,.103),(.25,.166,.111),.001,chips=False)
 for j,point in enumerate(points):
  poly=[(-H,-H),(H,-H),(H,H),(-H,H)]
  for other in points:
   if point==other:continue
   dx,dy=(other[k]-point[k] for k in range(2))
   mid=tuple((other[k]+point[k])*.5 for k in range(2))
   poly=clip(poly,(dx,dy),dx*mid[0]+dy*mid[1])
  daylight=.583+.013*((j*3+i)%8)
  x,y,z=slate_cell(p,poly,310+i*17+j,(daylight,daylight*.86,daylight*.68))
  if ((i+j*2)%5)==1:
   for k in range(2):
    p.plane(x-.049+k*.082,x-.003+k*.082,y-.01,y+.019,-.022,z+.006,IVORY,bevel=.007,chips=False)

levels=(0,.26,.63,1.06,1.54,2.01,2.58,2.94,3.2)

def niche_face(p,center,base,r,span,back,front,mp):
 # Negative space open in the front cladding. The adobe behind forms the sealed cavity floor.
 top=base+r*1.45
 height=lambda a:base+r*math.sin(a)
 x=lambda a:center+r*math.cos(a)
 p.stone_face(center-span,center-r,base-r*.62,top,back,front,SLATE[4],mp,81)
 p.stone_face(center+r,center+span,base-r*.62,top,back,front,SLATE[4],mp,82)
 for k in range(8):
  a,b=k*math.pi/8,(k+1)*math.pi/8
  outline=[(x(a),height(a)),(x(b),height(b)),(x(b),top),(x(a),top)]
  p.shell([[mp(u,z,d) for u,z in outline] for d in (back,front)],SLATE[3+k%4])
  arc=[(center+r*f*math.cos(q),base+r*f*math.sin(q)) for f,q in ((1,a),(1,b),(1.16,b),(1.16,a))]
  start=len(p.v)
  p.v.extend(mp(u,z,front+.013) for u,z in arc)
  p.face(range(start,start+4),EDGE)
 p.stone_face(center-r,center+r,base-r*.71,base-r*.615,back,front+.045,EDGE,mp,86)

def adobe_wall(p,style,lo=-.75,hi=.75,rotation=0):
 ca,sa=math.cos(rotation),math.sin(rotation)
 tf=lambda x,y,z:(x*ca-y*sa,x*sa+y*ca,z)
 back=Piece('Core');back.box((0,(lo+hi)/2,1.6),(.285,hi-lo,3.2),MORTAR,.004,chips=False)
 off=len(p.v);p.v.extend(tf(*v) for v in back.v)
 for face,c in zip(back.f,back.c):p.face((f+off for f in face),c)
 for side in [-1,1]:
  mp=lambda y,z,x:tf(side*x,y,z)
  for k,(a,b) in enumerate(zip(levels,levels[1:])):
   if style==2 and k in (3,4) and side==1:continue
   cuts=(lo,lo+(hi-lo)*(.72 if k%2 else .32),hi)
   for i,(x,y) in enumerate(zip(cuts,cuts[1:])):
    p.stone_face(x+.004,y-.004,a+.004,b-.004,.137,.216+(i%2)*.008,SLATE[(k+3*i+style+side)%8],mp,43+k)
  if style==1:
   for i in range(3):
    x=lo+(hi-lo)*(i+.5)/3
    p.stone_face(x-.11,x+.11,2.18+.06*(i%2),2.29+.06*(i%2),.212,.239,MOSS,mp,60+i)
  if style==2 and side==1:
   at=(hi+lo)/2
   r=(hi-lo)*.21
   floor=1.32
   p.stone_face(lo+.005,hi-.005,1.065,floor-.005,.137,.221,SLATE[3],mp,80)
   p.stone_face(lo+.005,hi-.005,1.544+r*1.45,2.006,.137,.221,SLATE[3],mp,80)
   niche_face(p,at,1.544,r,(hi-lo)/2-.005,.147,.224,mp)
   # Sculpted ceramic votive medallion with three dark recessed marks.
   p.profile(.184,at,1.319,[(0,.074),(.044,.088),(.116,.104),(.169,.097),(.182,.064)],CLAY,8)
   for y,z in ((at-.039,1.423),(at+.039,1.423),(at,1.39)):
    p.stone_face(y-.014,y+.014,z-.01,z+.01,.269,.281,DARK,mp,68)
for i in range(3):
 adobe_wall(make('muro_'+'abc'[i]),i)
for i,key in enumerate(('esquina_ext','esquina_int')):
 p=make(key)
 adobe_wall(p,i,-.75,-.17)
 adobe_wall(p,i,.17,.75,math.pi/2 if i==0 else -math.pi/2)
 for k,(a,b) in enumerate(zip(levels,levels[1:])):
  p.box((0,0,(a+b)/2),(.45,.45,b-a-.014),SLATE[(k+i)%8],.038)
p=make('remate')
p.box((0,0,.07),(.52,1.5,.14),SLATE[4],.032)
p.box((0,0,.171),(.57,1.5,.101),SLATE[6],.036)
for i in range(4):
 p.box((0,(i-1.5)*.36,.047+.025*(i%2)),(.54,.26,.043),MOSS,.012)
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
  p.plane(-.612,.612,front+.003,back-.003,top-.24,top,SLATE[(2+i)%8],bevel=.027,seed=28+i)
  for sign in (-1,1):
   p.box((sign*.675,(front+back)/2,top+.095),(.15,.313,.19),SLATE[(3+i)%8],.027)
 for sign in (-1,1):
  p.box((sign*.674,-1.51,.12 if not descending else -.04),(.15,.18,.31),SLATE[4],.026)

def beam(p, a, b, width, depth, pigment):
 a,b=Vector(a),Vector(b);d=(b-a).normalized()
 up=Vector((0,0,1)) if abs(d.z)<.98 else Vector((0,1,0))
 u=d.cross(up).normalized()*width/2;v=d.cross(u).normalized()*depth/2
 bevel=.78
 p.shell([[tuple(q + u*x + v*y) for x,y in [(-bevel,-1),(bevel,-1),(1,-bevel),(1,bevel),(bevel,1),(-bevel,1),(-1,bevel),(-1,-bevel)]]
          for q in (a,b)],pigment)

def link(p, center, radius, thickness, angle=0):
 x,y,z=center
 points=[(x+radius*math.cos(k*math.tau/12)*math.cos(angle),
          y+radius*math.cos(k*math.tau/12)*math.sin(angle),
          z+radius*1.37*math.sin(k*math.tau/12)) for k in range(12)]
 # Closed torus surface with shared indices, one object with the bracket or hanging chain.
 start=len(p.v)
 for k,pt in enumerate(points):
  u=Vector(pt)-Vector(center);u.normalize()
  v=Vector((-math.sin(angle),math.cos(angle),0))
  p.v.extend(tuple(Vector(pt)+thickness*(u*math.cos(j*math.tau/6)+v*math.sin(j*math.tau/6))) for j in range(6))
 for k in range(12):
  for j in range(6):
   u=(j+1)%6;r=(k+1)%12
   p.face((start+k*6+j,start+r*6+j,start+r*6+u,start+k*6+u),IRON)

p=make('luz')
p.plane(-.162,.162,.03,.489,-.005,.052,SLATE[4],mapping=lambda y,z,x:(x,y,z),bevel=.036)
beam(p,(.050,0,.21),(.265,0,.41),.085,.081,MOSS)
p.profile(.265,0,.405,[(0,.071),(.019,.105),(.053,.139),(.069,.134),(.069,.106)],CLAY,16)
p.profile(.265,0,.452,[(0,.060),(.064,.056),(.085,.048),(.092,.050)],WAX,12)
p.profile(.265,0,.536,[(0,.007),(.010,.005)],DARK,6)

p=make('prop_urna')
p.profile(0,0,0,[(0,.139),(.033,.175),(.092,.224),(.22,.292),(.41,.323),(.55,.299),(.69,.192),(.745,.157),(.786,.166),(.811,.147)],CLAY,22)
p.profile(0,0,.794,[(0,.154),(.028,.193),(.051,.183),(.103,.099),(.126,.07),(.152,.071),(.176,.045)],SLATE[5],18)
for z,r in [(.233,.299),(.371,.328),(.43,.327),(.49,.313),(.688,.199)]:
 p.profile(0,0,z,[(0,r),(.021,r+.003),(.031,r-.002)],MOSS if z in (.233,.49) else EDGE,20)
for j in range(8):
 a=j*math.tau/8
 beam(p,(.320*math.cos(a),.320*math.sin(a),.301),(.334*math.cos(a),.334*math.sin(a),.386),.032,.016,MOSS)

def bone(p,a,b,rad):
 beam(p,a,b,rad,rad,IVORY)
 for x,y,z in (a,b):
  for h in (-.46,.46):
   p.profile(x,y+h*rad,z-rad*.52,[(0,rad*.46),(.018,rad*.68),(.039,rad*.48)],IVORY,8)

p=make('prop_fragmentos')
for a,b,r in [
 ((-.27,.18,.05),(.17,.089,.053),.055),((-.082,-.20,.045),(.35,.12,.042),.043),
 ((-.26,-.04,.05),(.03,-.16,.041),.047),((.13,.045,.088),(.31,-.21,.061),.039)]:
 bone(p,a,b,r)
p.profile(-.14,.06,0,[(0,.073),(.045,.116),(.109,.112),(.148,.089),(.16,.027)],IVORY,12)
p.box((-.14,-.034,.044),(.148,.096,.084),IVORY,.025)
for x in [-.172,-.101]:
 p.box((x,-.088,.076),(.036,.015,.033),DARK,.008)

p=make('prop_relicario')
p.box((0,0,.085),(.82,.58,.17),SLATE[3],.041)
p.box((0,0,.53),(.73,.37,.77),SLATE[4],.031)
mp=lambda x,z,y:(x,-y,z)
niche_face(p,0,.632,.242,.338,.202,.267,mp)
p.box((0,0,.133),(.76,.57,.104),MOSS,.023)
p.profile(0,-.233,.42,[(0,.074),(.070,.108),(.152,.109),(.192,.078)],CLAY,12)
for x in [-.042,.042]:
 p.box((x,-.342,.538),(.040,.014,.030),DARK,.007)
p.box((0,-.34,.48),(.08,.021,.027),MOSS,.009)

p=make('prop_velas')
for x,y,h,r in [(-.11,0,.282,.058),(.074,-.067,.155,.071),(.16,.092,.214,.048)]:
 p.profile(x,y,0,[(0,r*1.4),(.023,r*1.4),(.035,r),(.20*h,r*.94),(.92*h,r*.89),(h,r*.71)],WAX,14)
 p.profile(x,y,h-.004,[(0,.011),(.013,.007)],DARK,6)
 for i in range(3):
  a=(i+.17)*math.tau/3
  p.profile(x+r*.74*math.cos(a),y+r*.74*math.sin(a),h*(.48+.12*i),[(0,.007),(.03,.018),(h*.36,.016),(h*.47,.012)],WAX,6)

p=make('prop_cofre')
p.box((0,0,.191),(.90,.62,.38),SLATE[3],.05)
p.box((0,0,.418),(.97,.671,.105),SLATE[6],.036)
p.box((0,0,.075),(.96,.65,.11),SLATE[7],.023)
for side in (-1,1):
 for i in range(3):
  x=(i-1)*.25
  p.box((x,side*.317,.203),(.183,.032,.077),MOSS if i!=1 else CLAY,.015)
p.box((0,-.349,.333),(.148,.072,.092),BRONZE,.023)

p=make('prop_ofrenda')
p.profile(0,0,0,[(0,.165),(.025,.18),(.074,.249),(.114,.263),(.122,.241),(.093,.227),(.057,.178)],CLAY,22)
p.profile(0,0,.107,[(0,.244),(.006,.246),(.009,.243)],MOSS,22)
for i,(x,y) in enumerate([(-.092,.006),(.097,.064),(.065,-.083)]):
 p.box((x,y,.075),(.101,.068,.051),IVORY if i!=1 else MOSS,.012)
material=mat()
objects=[p.mesh(material) for p in pieces.values()]
bpy.ops.object.select_all(action='DESELECT')
for ob in objects:ob.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
out=OUT/'mazmorra_osario.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_animations=False,export_apply=False,export_vertex_color='ACTIVE')
bpy.context.preferences.filepaths.save_version=0

geo={}
for ob in objects:
 me=ob.data;me.calc_loop_triangles()
 p=np.array([tuple(v.co) for v in me.vertices]);lo=p.min(0);hi=p.max(0)
 geo[ob.name]={'huella_m':[round(float(x),4) for x in (hi-lo)[:2]],'altura_m':round(float(hi[2]-lo[2]),4),'min_m':lo.round(4).tolist(),'max_m':hi.round(4).tolist(),'triangulos':len(me.loop_triangles)}
geo['dz_osario_marco_puerta']['paso_libre_m']=4.50
geo['dz_osario_luz']['llama_local_blender_m']=[.265,0,.545]
geo['dz_osario_luz']['llama_local_gltf_m']=[.265,.545,0]
geo['dz_osario_luz']['color_llama_rgb']=[1,.82,.58]
geo['dz_osario_prop_velas']['llama_local_gltf_m']=[-.11,.291,0]
geo['dz_osario_prop_fragmentos']['decorativo']=True
for id in ['subida','bajada']:
 geo['dz_osario_'+id]['desnivel_m']=1.65 if id=='subida' else -1.65
 geo['dz_osario_'+id]['peldaños']=10
 geo['dz_osario_'+id]['recorrido_gltf_m']=[[0,0,1.60],[0,geo['dz_osario_'+id]['desnivel_m'],-1.60]]
(OUT/'geometria.json').write_text(json.dumps({'ejes':'Blender: X ancho (muros: grosor), Y fondo, Z altura, origen al piso','piezas':geo},indent=2,ensure_ascii=False)+'\n')

# Copias vinculadas para poder inspeccionar las piezas sin cambiar sus orígenes de exportación.
source=bpy.data.collections.new('Origen de exportación · 19 piezas')
gallery=bpy.data.collections.new('Galería editable')
sc.collection.children.link(source)
sc.collection.children.link(gallery)
for i,ob in enumerate(objects):
 sc.collection.objects.unlink(ob)
 source.objects.link(ob)
 preview=ob.copy()
 preview.name=ob.name+' • vista'
 gallery.objects.link(preview)
 if i<12:preview.location=((i%4-1.5)*3.5,(i//4-1)*4.1,1.65 if ob.name.endswith('bajada') else 0)
 else:preview.location=((i-15)*1.8,-7.63,0)
source.hide_viewport=True
source.hide_render=True
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   v=area.spaces.active
   v.shading.color_type='VERTEX'
   v.region_3d.view_location=(0,-1.7,1.1)
   v.region_3d.view_distance=24
   v.region_3d.view_rotation=Vector((9,-15,13)).to_track_quat('Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mazmorra_osario.blend'),copy=True)
