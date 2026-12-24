"""Fragua volcánica original de FrankmanGames. One Blender mesh/primitive per publishable module."""
from pathlib import Path
import math,random,json
import bpy,bmesh
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'mazmorra_lava';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
H=.75; WALL=3.2; rng=random.Random(12319)
def lin(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def color(h):return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))
def shade(c,v):return tuple(min(1,max(0,a*v)) for a in c)
SLATE=[color(x) for x in ['a4a2a0','aca9a6','9e9c9b','8d9092','979595','a1a0a0','b3adab','929394']]
MORTAR=color('757477'); EDGE=color('b2a681'); MOSS=color('8b8b72')
BRONZE=color('a67f43'); DARK=color('413b36'); IRON=color('65646a'); EMBER=color('cf8d50')
class Piece:
 def __init__(self,id):self.name='dz_lava_'+id;self.v=[];self.f=[];self.c=[]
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
 m=bpy.data.materials.new('Basalto claro de fragua');m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Piedra'
 nt.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=.78
 n=512;xy=np.indices((n,n))*math.tau/n;y,x=xy
 # Isotropic mineral flecks in the normal map. Color contains mineral pigment only.
 dx=.026*np.sin(26*x+17*y+.7*np.sin(7*y))+.012*np.sin(61*x-41*y)
 dy=.023*np.sin(13*x-31*y+.8*np.cos(9*x))+.011*np.cos(53*x+66*y)
 normal=np.stack([.5+dx,.5+dy,.5+.5*np.sqrt(1-(2*dx)**2-(2*dy)**2),np.ones_like(dx)],-1).astype(np.float32)
 im=bpy.data.images.new('Basalto / veta y poro',width=n,height=n,alpha=False);im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(normal.ravel());im.filepath_raw=str(OUT/'basalto_relieve.png');im.file_format='PNG';im.save();im.pack()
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
 [(-.56,-.46),(-.03,-.47),(.52,-.49),(-.44,.28),(.11,.34),(.64,.15)],
 [(-.52,-.57),(-.02,-.54),(.52,-.54),(-.60,-.13),(.02,-.09),(.56,-.10),(-.49,.47),(.11,.47),(.59,.51)],
 [(-.52,-.42),(.16,-.59),(.54,-.10),(-.52,.20),(.01,.19),(.49,.55),(-.38,.68)],
]
for i,points in enumerate(patterns):
 p=make('suelo_'+'abc'[i])
 p.box((0,0,-.062),(1.5,1.5,.103),(.178,.169,.163),.001,chips=False)
 for j,point in enumerate(points):
  poly=[(-H,-H),(H,-H),(H,H),(-H,H)]
  for other in points:
   if point==other:continue
   dx,dy=(other[k]-point[k] for k in range(2))
   mid=tuple((other[k]+point[k])*.5 for k in range(2))
   poly=clip(poly,(dx,dy),dx*mid[0]+dy*mid[1])
  daylight=.476+.017*((j*5+i)%9)
  x,y,z=slate_cell(p,poly,210+i*17+j,(daylight,daylight*.972,daylight*.946))
  if (j+i)%3==0:
   p.splinter([(x-.087,y-.062),(x-.013,y-.011),(x+.026,y+.059),(x+.015,y+.060),(x-.022,y-.006)],z+.003,EMBER)

level=(0,.31,.78,1.24,1.78,2.28,2.77,3.20)
def wall(p,style,lo=-.75,hi=.75,rotation=0):
 ca,sa=math.cos(rotation),math.sin(rotation)
 tf=lambda x,y,z:(x*ca-y*sa,x*sa+y*ca,z)
 back=Piece('core');back.box((0,(lo+hi)/2,1.60),(.35,hi-lo,3.20),MORTAR,.003,chips=False)
 off=len(p.v);p.v.extend(tf(*v) for v in back.v)
 for face,c in zip(back.f,back.c):p.face([j+off for j in face],c)
 for side in [-1,1]:
  mp=lambda y,z,x:tf(side*x,y,z)
  for k,(d,e) in enumerate(zip(level,level[1:])):
   width=hi-lo
   cuts=[lo,lo+(.33 if k%2 else .61)*width,hi]
   if (style==2 and k in (1,2)) or (style==1 and k in (3,4)):
    cuts=[lo,lo+.28*width,lo+.67*width,hi]
   for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
    p.stone_face(a+.005,b-.005,d+.007,e-.006,.171,.205+(k%3)*.004,SLATE[(k*3+i+style+side)%8],mp,20+k*3+i+style)
  if style==1:
   p.stone_face(lo+.005,hi-.005,1.505,1.64,.207,.237,IRON,mp,101)
   for frac in (.16,.5,.84):
    x=lo+(hi-lo)*frac
    p.stone_face(x-.034,x+.034,1.53,1.614,.237,.254,BRONZE,mp,120)
  if style==2:
   for k in range(3):
    x=lo+(hi-lo)*(.31+.18*k)
    z=1.15+.125*k
    p.stone_face(x-.019,x+.019,z,z+.125,.223,.225,EMBER,mp,90+k)

for i in range(3):
 wall(make('muro_'+'abc'[i]),i)
for i,key in enumerate(('esquina_ext','esquina_int')):
 p=make(key)
 wall(p,i,-.75,-.18)
 wall(p,i,.18,.75,math.pi/2 if i==0 else -math.pi/2)
 for k,(lo,hi) in enumerate(zip(level,level[1:])):
  p.box((0,0,(lo+hi)/2),(.45,.45,hi-lo-.011),SLATE[(k+i)%8],.045)
p=make('remate')
p.box((0,0,.08),(.51,1.5,.16),SLATE[6],.033)
p.box((0,0,.184),(.57,1.49,.09),SLATE[1],.026)
for k in range(3):
 p.box((0,(k-1)*.49,.027),(.555,.13,.054),IRON,.014)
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
p.box((.027,0,.245),(.09,.31,.49),IRON,.023)
beam(p,(.055,0,.15),(.264,0,.44),.083,.076,BRONZE)
beam(p,(.055,0,.431),(.265,0,.44),.12,.085,IRON)
p.profile(.265,0,.436,[(0,.071),(.024,.104),(.060,.144),(.074,.143),(.074,.117),(.040,.079),(.026,.052)],BRONZE,16)
p.profile(.265,0,.476,[(0,.051),(.028,.032),(.069,.028)],DARK,10)
for side in (-1,1):
 p.box((.076,side*.105,.41),(.022,.043,.043),BRONZE,.010)
 p.box((.076,side*.105,.092),(.022,.043,.043),BRONZE,.010)

p=make('prop_yunque')
p.box((0,0,.17),(.76,.61,.34),SLATE[2],.081)
p.box((0,0,.333),(.71,.56,.06),IRON,.014)
outline=[(-.64,-.028),(-.46,-.106),(-.31,-.186),(.33,-.191),(.48,-.133),(.48,.137),(.34,.191),(-.31,.183),(-.46,.099)]
p.shell([[(x*.66,y,.38) for x,y in outline],[(x*.66,y*.74,.51) for x,y in outline],[(x,y,.66+(.08 if x<-.45 else 0)) for x,y in outline],[(x*.985,y*.97,.725+(.054 if x<-.45 else 0)) for x,y in outline]],IRON)
p.box((.268,-.047,.730),(.077,.07,.011),DARK,.002)

p=make('prop_brasero')
p.box((0,0,.12),(.95,.72,.24),SLATE[3],.058)
p.box((0,0,.255),(.96,.73,.043),IRON,.011)
for sign in [-1,1]:
 p.box((sign*.449,0,.355),(.16,.76,.237),SLATE[5],.04)
 p.box((0,sign*.333,.345),(.76,.14,.205),SLATE[1],.038)
 p.box((sign*.29,-.41,.25),(.086,.06,.25),BRONZE,.012)
for i in range(10):
 x,y=rng.uniform(-.34,.34),rng.uniform(-.22,.22)
 p.box((x,y,.302),(rng.uniform(.075,.15),.101,.063),EMBER if i%3 else DARK,.016)

p=make('prop_cadena')
p.box((0,0,.135),(.73,.61,.27),SLATE[3],.023)
beam(p,(0,0,.23),(0,0,1.36),.155,.15,IRON)
beam(p,(0,0,1.36),(.328,0,1.45),.102,.106,BRONZE)
for i in range(7):
 link(p,(.33,0,1.33-i*.116),.060,.014,math.pi/2*(i%2))
p.profile(.33,0,.44,[(0,.058),(.053,.097),(.127,.072)],IRON,12)

p=make('prop_escoria')
for i in range(11):
 a=rng.uniform(0,math.tau);r=rng.uniform(.08,.45);z=rng.uniform(.08,.29)
 x,y=r*math.cos(a),r*math.sin(a)
 poly=[(x+math.cos(q)*z,y+math.sin(q)*z*.78) for q in np.arange(5)*math.tau/5+a]
 rings=[[(u,v,0) for u,v in poly],[(x+(u-x)*.91,y+(v-y)*.91,z*.49) for u,v in poly],
        [(x+(u-x)*.48,y+(v-y)*.48,z*.95+rng.uniform(-.035,.035)) for u,v in poly]]
 p.shell(rings,SLATE[(i+2)%8])
 if i%2:
  p.splinter([(x-.039,y-.035),(x+.027,y-.024),(x+.067,y+.013),(x+.051,y+.014)],z*.97,EMBER)

p=make('prop_canal')
p.box((0,0,.057),(1.24,.77,.114),SLATE[3],.035)
p.box((0,0,.122),(1.08,.63,.015),EMBER,.005)
for side in [-1,1]:
 p.box((0,side*.343,.166),(1.24,.156,.14),IRON,.020)
 p.box((side*.555,0,.165),(.13,.58,.133),IRON,.020)
for x in np.linspace(-.456,.456,7):
 p.box((float(x),0,.174),(.05,.625,.073),IRON,.012)
 for y in (-.238,.238):
  p.box((float(x),y,.214),(.056,.056,.019),BRONZE,.006)

p=make('prop_crisol')
for i in range(3):
 a=i*math.tau/3
 beam(p,(.34*math.cos(a),.34*math.sin(a),0),(.257*math.cos(a),.257*math.sin(a),.66),.091,.091,IRON)
p.profile(0,0,.35,[(0,.13),(.042,.21),(.142,.28),(.30,.295),(.332,.287),(.332,.256),(.286,.247),(.125,.17),(.071,.095)],IRON,20)
p.profile(0,0,.548,[(0,.267),(.031,.273),(.05,.278)],BRONZE,16)
p.profile(0,0,.502,[(0,.197),(.014,.212),(.027,.202)],EMBER,15)
for s in [-1,1]:
 beam(p,(s*.25,0,.57),(s*.38,0,.62),.07,.06,BRONZE)
 link(p,(s*.385,0,.595),.066,.013,math.pi/2)

material=mat()
objects=[p.mesh(material) for p in pieces.values()]
bpy.ops.object.select_all(action='DESELECT')
for ob in objects:ob.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
out=OUT/'mazmorra_lava.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_animations=False,export_apply=False,export_vertex_color='ACTIVE')
bpy.context.preferences.filepaths.save_version=0

geo={}
for ob in objects:
 me=ob.data;me.calc_loop_triangles()
 p=np.array([tuple(v.co) for v in me.vertices]);lo=p.min(0);hi=p.max(0)
 geo[ob.name]={'huella_m':[round(float(x),4) for x in (hi-lo)[:2]],'altura_m':round(float(hi[2]-lo[2]),4),'min_m':lo.round(4).tolist(),'max_m':hi.round(4).tolist(),'triangulos':len(me.loop_triangles)}
geo['dz_lava_marco_puerta']['paso_libre_m']=4.50
geo['dz_lava_luz']['llama_local_blender_m']=[.265,0,.545]
geo['dz_lava_luz']['llama_local_gltf_m']=[.265,.545,0]
geo['dz_lava_luz']['color_llama_rgb']=[1,.82,.58]
geo['dz_lava_prop_canal']['decorativo']=True
geo['dz_lava_prop_brasero']['llama_local_gltf_m']=[0,.339,0]
for id in ['subida','bajada']:
 geo['dz_lava_'+id]['desnivel_m']=1.65 if id=='subida' else -1.65
 geo['dz_lava_'+id]['peldaños']=10
 geo['dz_lava_'+id]['recorrido_gltf_m']=[[0,0,1.60],[0,geo['dz_lava_'+id]['desnivel_m'],-1.60]]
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
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mazmorra_lava.blend'),copy=True)
