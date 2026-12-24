"""Casona original de FrankmanGames. One Blender mesh/primitive per publishable module."""
from pathlib import Path
import math,random,json
import bpy,bmesh
import numpy as np
from mathutils import Vector
OUT=Path(__file__).resolve().parents[2]/'work'/'mazmorra_casona';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
H=.75; WALL=3.2; rng=random.Random(12319)
def lin(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def color(h):return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))
def shade(c,v):return tuple(min(1,max(0,a*v)) for a in c)
SLATE=[color(x) for x in ['b4a1ae', 'c5adb9', 'b6a1a8', 'b59a84', 'cabdab', 'a88e79', '90746a', 'cbb3b7']]
MORTAR=color('757477'); EDGE=color('b2a681'); MOSS=color('a191ad')
BRONZE=color('b28d57'); DARK=color('5b403b'); IRON=color('65646a'); EMBER=color('765369')
class Piece:
 def __init__(self,id):self.name='dz_casona_'+id;self.v=[];self.f=[];self.c=[]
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
  i=len(self.v);self.v.extend([(x,y,z) for x,y in pts]);ids=range(i,len(self.v))
  winding=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))
  self.face(ids if winding>0 else reversed(ids),c)
 def mesh(self,mat):
  me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.f);me.validate();me.update()
  a=me.color_attributes.new(name='Piedra',type='FLOAT_COLOR',domain='CORNER')
  for f,c in zip(me.polygons,self.c):
   for l in f.loop_indices:a.data[l].color=(*c,1)
  me.color_attributes.active_color=a;me.color_attributes.render_color_index=0
  # Recalculate normals on closed shells, keeping the subtle carved facets.
  bm=bmesh.new();bm.from_mesh(me)
  bounded=[f for f in bm.faces if any(len(e.link_faces)>1 for e in f.edges)]
  if bounded:bmesh.ops.recalc_face_normals(bm,faces=bounded)
  bm.to_mesh(me);bm.free()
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
 m=bpy.data.materials.new('Casona');m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Piedra'
 nt.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=.78
 n=512;xy=np.indices((n,n))*math.tau/n;y,x=xy
 # Microrrelieve de veta. Los pliegues y juntas se modelan.
 dx=.026*np.sin(39*x+3*y+.7*np.sin(3*y))+.012*np.sin(61*x-41*y)
 dy=.023*np.sin(17*x-2*y+.8*np.cos(3*x))+.011*np.cos(53*x+66*y)
 normal=np.stack([.5+dx,.5+dy,.5+.5*np.sqrt(1-(2*dx)**2-(2*dy)**2),np.ones_like(dx)],-1).astype(np.float32)
 im=bpy.data.images.new('Casona / microrelieve',width=n,height=n,alpha=False);im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(normal.ravel());im.filepath_raw=str(OUT/'casona_relieve.png');im.file_format='PNG';im.save();im.pack()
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

THEME='casona'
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


PALE=(.648,.570,.486)
STONE=(.551,.533,.483)
IVORY=color('d9c99a')
WOOD=color('967452')
LEAF=color('80966b')
BLACK=color('504538')
PLASTER=color('d0bfaa')
METAL=color('696d69')

def ribbon(p, points, width, pigment):
 j=len(p.v)
 for k,(x,y,z) in enumerate(points):
  a,b=points[max(0,k-1)],points[min(len(points)-1,k+1)]
  d=Vector((b[0]-a[0],b[1]-a[1],0)).normalized()
  p.v.extend([(x-d.y*width,y+d.x*width,z),(x+d.y*width,y-d.x*width,z)])
 for i in range(len(points)-1):
  a=j+2*i
  p.face((a,a+1,a+3,a+2),pigment)

def root(p, pts, widths, color):
 # Raíz irregular de sección radial; las ramas se unen por diámetro.
 rings=[]
 for i,(pt,r) in enumerate(zip(pts,widths)):
  v=Vector(pt)
  axis=(Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(i-1,0)])).normalized()
  guide=Vector((0,1,0)) if abs(axis.z)>.9 else Vector((0,0,1))
  u=axis.cross(guide).normalized();w=axis.cross(u).normalized()
  rings.append([tuple(v+r*(u*math.cos(q)+w*math.sin(q))) for q in np.arange(7)*math.tau/7])
 p.shell(rings,color)

def plank(p,x0,x1,y0,y1,h,seed):
 r=random.Random(seed)
 col=tuple(v+r.uniform(-.022,.04) for v in PALE)
 p.plane(x0+.005,x1-.005,y0+.006,y1-.006,-.035,h,col,bevel=.017,seed=seed)
 if THEME=='bodega':
  for x in (x0+.06,x1-.06):
   y=(y0+y1)*.5
   p.splinter([(x-.018,y),(x,y-.019),(x+.018,y),(x,y+.019)], h+.003,METAL)

def rock_floor(p,variant):
 pivots=[
  [(-.53,-.48),(.11,-.52),(.54,-.23),(-.56,.15),(.09,.21),(.57,.47),(-.34,.61)],
  [(-.52,-.48),(-.06,-.59),(.46,-.48),(-.47,-.03),(.15,-.04),(.55,.16),(-.41,.59),(.22,.52)],
  [(-.60,-.13),(-.36,-.56),(.10,-.39),(.56,-.22),(-.50,.41),(-.09,.21),(.38,.41)],
 ]
 for i,pt in enumerate(pivots[variant]):
  poly=[(-H,-H),(H,-H),(H,H),(-H,H)]
  for other in pivots[variant]:
   if other==pt:continue
   n=(other[0]-pt[0],other[1]-pt[1]);m=tuple((other[k]+pt[k])/2 for k in range(2))
   poly=clip(poly,n,n[0]*m[0]+n[1]*m[1])
  col=tuple(v+.014*((variant+3*i)%7-3) for v in STONE)
  if THEME=='bosque': col=(col[0]+.018,col[1]-.021,col[2]-.084)
  if THEME=='pantano': col=(col[0]-.026,col[1]+.015,col[2]-.025)
  if THEME=='tunel': col=(col[0]-.018,col[1]-.009,col[2]+.018)
  if THEME=='mina': col=(col[0]+.020,col[1]+.007,col[2]-.026)
  x,y,z=slate_cell(p,poly,90+i+variant*13,col)
  if THEME=='bosque':
   for k in range(3):
    x1=x+.07*k-.06;y1=y+.014*k
    p.splinter([(x1-.033,y1),(x1,y1-.029),(x1+.039,y1+.012),(x1,y1+.029)],z+.006,LEAF if k%2 else EDGE)
  if THEME=='mina' and variant!=1 and i%3==1:
   ribbon(p,[(x-.13,y-.057,z+.004),(x-.023,y-.036,z+.004),(x+.054,y+.068,z+.004),(x+.122,y+.107,z+.004)],.010,BRONZE)
  if THEME=='tunel' and i==2 and variant!=2:
   p.splinter([(x-.12,y-.06),(x+.14,y-.043),(x+.15,y+.014),(x+.054,y+.108),(x-.12,y+.060)],z+.003,MOSS)
  if THEME=='huaca' and i in (0,3,5):
   for s in (-1,1):
    ribbon(p,[(x+s*.095,y-.05,z+.006),(x+s*.021,y-.012,z+.006),(x+s*.021,y+.056,z+.006),(x+s*.063,y+.079,z+.006)],.009,BRONZE)

for variant in range(3):
 p=make('suelo_'+'abc'[variant])
 p.box((0,0,-.062),(1.5,1.5,.103),(.196,.170,.145),.001,chips=False)
 if THEME in ('casona','bodega') or THEME=='pantano' and variant==1:
  for i in range(6):
   y=-H+i*.25
   b=-.36+((i+variant*2)%4)*.23
   if (i+variant)%2==0:
    plank(p,-H,b,y,y+.25,.011+(.006 if i%3==0 else 0),59+i+variant*23)
    plank(p,b,H,y,y+.25,.010+(i%3)*.004,122+i+variant*29)
   else:
    plank(p,-H,H,y,y+.25,.010+(i%3)*.004,188+i+variant*29)
  if THEME=='casona' and variant==2:
   runner=(.493,.418,.503)
   p.plane(-.702,.702,-.25,.25,-.012,.035,runner,bevel=.013,seed=156)
   for s in (-1,1):
    ribbon(p,[(-.686,s*.193,.039),(-.24,s*.193,.039),(.22,s*.193,.039),(.688,s*.193,.039)],.013,EDGE)
    for k in range(4):
     x=(k-1.5)*.29
     p.splinter([(x-.04,s*.10),(x,s*.151),(x+.04,s*.102),(x,s*.075)],.040,BRONZE)
 else:
  rock_floor(p,variant)
  if THEME=='mina' and variant==1:
   for x in (-.246,.246):
    p.box((x,0,.024),(.063,1.5,.071),METAL,.007,chips=False)
   for y in (-.58,-.20,.20,.58):
    p.box((0,y,.013),(.67,.081,.04),WOOD,.009)
  if THEME=='bosque' and variant==1:
   root(p,[(-.56,-.68,-.041),(-.38,-.32,.02),(-.21,-.04,.05),(.115,.24,.031),(.18,.59,-.025)],[.02,.082,.096,.049,.014],MOSS)
  if THEME=='pantano' and variant==2:
   ribbon(p,[(-.63,-.37,.018),(-.21,-.52,.015),(.08,-.44,.019),(.34,-.54,.017),(.64,-.46,.021)],.11,MOSS)
  if THEME=='tunel' and variant==2:
   p.box((.18,0,.014),(.34,.81,.045),METAL,.006)
   for i in range(5):
    p.splinter([(.05,(i-2)*.124),(.31,(i-2)*.124),(.31,(i-2)*.124+.048),(.05,(i-2)*.124+.048)],.039,BLACK)

WALL_LEVELS=(0,.35,.72,1.11,1.56,1.98,2.39,2.79,3.20)
def styled_wall(p,style,lo=-.75,hi=.75,rotation=0):
 ca,sa=math.cos(rotation),math.sin(rotation)
 tf=lambda x,y,z:(x*ca-y*sa,x*sa+y*ca,z)
 back=Piece('core');back.box((0,(lo+hi)/2,1.60),(.34,hi-lo,3.2),MORTAR,.004,chips=False)
 off=len(p.v);p.v.extend(tf(*v) for v in back.v)
 for face,c in zip(back.f,back.c):
  p.face((j+off for j in face),c)
 w=hi-lo
 for s in (-1,1):
  mp=lambda y,z,x:tf(s*x,y,z)
  if THEME in ('casona','bodega'):
   if THEME=='casona':
    for k in range(5):
     p.stone_face(lo+.007+k*w/5,lo-.007+(k+1)*w/5,.075,1.13,.169,.223,SLATE[(k+2)%8],mp,21+k)
    p.stone_face(lo+.012,hi-.012,1.115,3.14,.169,.199,SLATE[style],mp,61)
    for z in (.115,1.116,1.27,3.11):
     p.stone_face(lo+.004,hi-.004,z-.044,z+.044,.196,.244,SLATE[4],mp,85)
    for i in range(3 if style==1 else 2):
     u=lo+(i+1)*w/4
     v=1.61+.49*(i%2)
     k=len(p.v)
     p.v.extend(mp(x,z,d) for x,z,d in [(u-.10,v,.203),(u+.11,v+.09,.208),(u+.09,v+.27,.222),(u-.034,v+.165,.209)])
     p.face(range(k,k+4),PLASTER)
   else:
    for k,(a,b) in enumerate(zip(WALL_LEVELS,WALL_LEVELS[1:])):
     p.stone_face(lo+.004,hi-.004,a+.006,b-.007,.170,.216,SLATE[(k+style)%8],mp,61+k)
    for frac in (.11,.89):
     u=lo+w*frac
     beam(p,mp(u,.44,.223),mp(u,3.18,.223),.143,.11,WOOD)
    if style==2:
     beam(p,mp(lo+.06,.49,.225),mp(hi-.07,2.76,.225),.102,.081,DARK)
  else:
   for k,(a,b) in enumerate(zip(WALL_LEVELS,WALL_LEVELS[1:])):
    factor=.34 if k%2 else .61
    cuts=[lo,lo+factor*w,hi]
    if THEME in ('tunel','huaca') and k%3==style:
     cuts=[lo,lo+.25*w,lo+.62*w,hi]
    for i,(u,v) in enumerate(zip(cuts,cuts[1:])):
     pigment=SLATE[(i+3*k+style+s)%8]
     depth=.205+.009*((i+k)%3)
     if THEME in ('bosque','pantano') and s==1 and i==0 and k in (1,3,5):
      # Piedra erosionada: cada banda se corta en planos inclinados y sale de la tierra sellada.
      p.plane(u+.011,v-.009,a+.007,b-.006,.166,depth+.025,pigment,mapping=mp,bevel=.050,seed=36+k+i)
     else:
      p.stone_face(u+.007,v-.007,a+.005,b-.007,.168,depth,pigment,mp,53+k+i)
   if THEME=='mina':
    for f in (.15,.85):
     x=lo+w*f
     beam(p,mp(x,.09,.23),mp(x,3.17,.24),.13,.13,WOOD)
    if style:
     beam(p,mp(lo+.05,2.86,.247),mp(hi-.05,2.86,.247),.17,.14,DARK)
   if THEME in ('bosque','pantano') and style:
    root(p,[mp(lo+.13*w,.16,.24),mp(lo+.48*w,.70,.32),mp(lo+.49*w,1.14,.30),mp(lo+.62*w,1.53,.28),mp(lo+.79*w,1.92,.32),mp(lo+.76*w,2.45,.28),mp(hi-.078*w,2.97,.24)],
         [min(.100,w*.105),min(.126,w*.14),min(.111,w*.14),.087,.062,.046,.026],WOOD)
    if style==2:
     root(p,[mp(lo+.35*w,.92,.229),mp(lo+.57*w,.68,.25),mp(hi-.061*w,.28,.23)],[min(.068,w*.14),min(.051,w*.14),.02],MOSS)
   if THEME=='tunel' and style:
    beam(p,mp(lo+.006,1.107,.278),mp(hi-.006,1.107,.278),.11,.115,METAL)
    if style==2:
     for u in (lo+.16*w,hi-.16*w):
      p.stone_face(u-.062,u+.062,1.026,1.20,.224,.339,BRONZE,mp,20)
   if THEME=='huaca':
    p.stone_face(lo+.006,hi-.006,1.54,1.737,.21,.236,EDGE,mp,20)
    if style:
     for j in range(3):
      x=lo+(j+.5)*w/3
      p.stone_face(x-.052,x+.052,1.57+.039*(j%2),1.649+.039*(j%2),.232,.259,BRONZE,mp,40+j)
for style in range(3):
 styled_wall(make('muro_'+'abc'[style]),style)

for i,key in enumerate(('esquina_ext','esquina_int')):
 p=make(key)
 styled_wall(p,i,-.75,-.187)
 styled_wall(p,i,.187,.75,math.pi/2 if i==0 else -math.pi/2)
 for k,(a,b) in enumerate(zip(WALL_LEVELS,WALL_LEVELS[1:])):
  p.box((0,0,(a+b)/2),(.47,.47,b-a-.012),SLATE[(k+i)%8],.040)

p=make('remate')
p.box((0,0,.072),(.52,1.50,.144),WOOD if THEME in ('casona','bodega','mina') else SLATE[3],.037)
p.box((0,0,.173),(.57,1.49,.090),SLATE[6],.024)
for i in range(3):
 p.box((0,(i-1)*.48,.049),(.548,.113,.077),MOSS if THEME not in ('mina','tunel') else METAL,.010)

# Soporte común y anclaje conservado. Perfil y material de la copa propios del tema.
p=make('luz')
p.plane(-.163,.163,.024,.49,0,.07,WOOD if THEME in ('bosque','pantano','bodega') else SLATE[4],mapping=lambda y,z,x:(x,y,z),bevel=.032)
beam(p,(.052,0,.18),(.265,0,.442),.089,.076,BRONZE)
p.profile(.265,0,.445,[(0,.071),(.020,.10),(.045,.144),(.067,.140),(.067,.110),(.050,.074)],METAL if THEME in ('mina','tunel') else BRONZE,14)
p.profile(.265,0,.486,[(0,.056),(.034,.044),(.058,.021)],DARK,10)
for d in (-1,1):
 if THEME in ('bodega','mina','pantano'):
  beam(p,(.265,d*.125,.492),(.265,d*.097,.699),.026,.028,METAL)
 else:
  p.box((.081,d*.103,.418),(.024,.043,.043),BRONZE,.01)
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


MAHOGANY=color('946d55')
FABRIC=color('bfb0b6')
GLASS=color('7b8f93')
p=make('prop_candelabro')
p.profile(0,0,0,[(0,.13),(.055,.15),(.09,.105),(.18,.06),(.27,.066),(.36,.038),(1.06,.038),(1.18,.068)],METAL,12)
for i in range(3):
 a=i*math.tau/3
 x,y=.245*math.cos(a),.245*math.sin(a)
 beam(p,(.05*math.cos(a),.05*math.sin(a),.28),(x,y,.056),.052,.046,BRONZE)
 h=1.03 if i%2 else 1.18
 root(p,[(0,0,.91),(x*.61,y*.61,.86),(x,y,h)], [.026,.034,.025],METAL)
 p.profile(x,y,h,[(0,.035),(.024,.067),(.046,.053),(.070,.039),(.205,.029)],IVORY,12)
 p.profile(x,y,h+.205,[(0,.008),(.012,.006)],DARK,6)

p=make('prop_aparador')
p.box((0,0,.45),(1.28,.62,.81),MAHOGANY,.066)
p.box((0,0,.865),(1.39,.69,.087),WOOD,.034)
for x in (-.51,.51):
 for y in (-.225,.225):
  beam(p,(x*1.09,y*1.15,.020),(x,y,.27),.15,.15,WOOD)
for z in (.30,.49,.68):
 p.box((0,-.324,z),(1.15,.065,.146),SLATE[4],.023)
 for x in (-.27,.27):
  p.box((x,-.375,z),(.085,.042,.036),BRONZE,.010)
p.box((0,0,.161),(1.29,.63,.068),WOOD,.022)

p=make('prop_baul')
p.box((0,0,.23),(.94,.61,.45),MAHOGANY,.063)
n=9
for i in range(n):
 a,b=i*math.pi/n,(i+1)*math.pi/n
 line=[(.313*math.cos(q),.422+.20*math.sin(q)) for q in (a,b)]
 p.shell([[(x,y,z) for y,z in line]+[(x,y,z-.042) for y,z in reversed(line)] for x in (-.469,.469)],WOOD)
for x in (-.30,.30):
 for i in range(n):
  a,b=i*math.pi/n,(i+1)*math.pi/n
  beam(p,(x,.316*math.cos(a),.425+.205*math.sin(a)),(x,.316*math.cos(b),.425+.205*math.sin(b)),.065,.023,BRONZE)
p.box((0,-.335,.442),(.13,.082,.12),BRONZE,.019)

p=make('prop_silla')
p.box((.047,-.022,.376),(.55,.52,.065),FABRIC,.042)
for s in (-1,1):
 for t in (-1,1):
  beam(p,(s*.28,t*.21,.015),(s*.208,t*.19,.36),.078,.075,WOOD)
for s in (-1,1):
 beam(p,(s*.25,.20,.25),(s*.25,.27,.99),.088,.074,MAHOGANY)
 p.profile(s*.25,.27,.984,[(0,.039),(.05,.054),(.08,.018)],WOOD,6)
beam(p,(-.25,.266,.943),(.25,.266,.943),.073,.082,WOOD)
for z in (.611,.750,.881):
 beam(p,(-.24,.259,z),(.24,.259,z),.027,.026,FABRIC)
for i,(x,y,z) in enumerate(p.v):
 p.v[i]=(x,.76*y+.657*z-.25,-.657*y+.76*z+.16)

p=make('prop_espejo')
p.box((0,0,.084),(.68,.34,.168),MAHOGANY,.046)
beam(p,(-.309,.066,.10),(-.309,.066,1.29),.076,.061,WOOD)
beam(p,(.309,.066,.10),(.309,.066,1.29),.076,.061,WOOD)
for i in range(24):
 a,b=i*math.tau/24,(i+1)*math.tau/24
 beam(p,(.34*math.cos(a),0,.827+.49*math.sin(a)),(.34*math.cos(b),0,.827+.49*math.sin(b)),.065,.055,BRONZE)
points=[(.316*math.cos(a),-.015,.83+.462*math.sin(a)) for a in np.arange(24)*math.tau/24]
p.shell([[(x,y+.024,z) for x,y,z in points],points],GLASS)
base=len(p.v)
for j in range(8):
 t=j/7
 for i in range(10):
  u=i/9
  x=(u-.5)*(.27+.77*t)
  p.v.append((x+.12*t,-.045-.156*t-.051*math.cos(u*math.tau*4)*t,
              1.334-1.25*t+.047*math.cos(u*math.tau*2)*t))
for j in range(7):
 for i in range(9):
  a=base+j*10+i
  face=(a,a+1,a+11,a+10)
  p.face(face,FABRIC);p.face(face[::-1],FABRIC)

p=make('prop_maleta')
p.box((0,0,.27),(.62,.27,.54),MAHOGANY,.054)
p.box((0,-.148,.275),(.60,.039,.508),SLATE[5],.025)
for x in (-.183,.183):
 p.box((x,0,.265),(.04,.327,.541),BRONZE,.009)
 p.box((x,-.18,.32),(.073,.037,.060),METAL,.012)
for a,b in [((-.089,0,.535),(-.071,0,.604)),((-.071,0,.604),(.071,0,.604)),((.071,0,.604),(.089,0,.535))]:
 beam(p,a,b,.036,.03,DARK)
material=mat()
objects=[p.mesh(material) for p in pieces.values()]
bpy.ops.object.select_all(action='DESELECT')
for ob in objects:ob.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
out=OUT/'mazmorra_casona.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_animations=False,export_apply=False,export_vertex_color='ACTIVE')
bpy.context.preferences.filepaths.save_version=0

geo={}
for ob in objects:
 me=ob.data;me.calc_loop_triangles()
 p=np.array([tuple(v.co) for v in me.vertices]);lo=p.min(0);hi=p.max(0)
 geo[ob.name]={'huella_m':[round(float(x),4) for x in (hi-lo)[:2]],'altura_m':round(float(hi[2]-lo[2]),4),'min_m':lo.round(4).tolist(),'max_m':hi.round(4).tolist(),'triangulos':len(me.loop_triangles)}
geo['dz_casona_marco_puerta']['paso_libre_m']=4.50
geo['dz_casona_luz']['llama_local_blender_m']=[.265,0,.545]
geo['dz_casona_luz']['llama_local_gltf_m']=[.265,.545,0]
geo['dz_casona_luz']['color_llama_rgb']=[1,.82,.58]
for id in ['subida','bajada']:
 geo['dz_casona_'+id]['desnivel_m']=1.65 if id=='subida' else -1.65
 geo['dz_casona_'+id]['peldaños']=10
 geo['dz_casona_'+id]['recorrido_gltf_m']=[[0,0,1.60],[0,geo['dz_casona_'+id]['desnivel_m'],-1.60]]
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
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mazmorra_casona.blend'),copy=True)
