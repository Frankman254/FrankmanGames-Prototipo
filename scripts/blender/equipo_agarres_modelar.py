# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
"""Empuñaduras adaptadas a VRoid; FrankmanGames / Codex, licencia propia."""
from pathlib import Path
import json,struct,math
import bpy
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'work'/'equipo_agarres';OUT.mkdir(parents=True,exist_ok=True);SCRIPT=ROOT/'scripts/blender/equipo.py';scope={'__file__':str(SCRIPT)};exec(compile(SCRIPT.read_text().split('# PJ-H03: `-- --solo')[0],str(SCRIPT),'exec'),scope);fg=scope['fg'];scene=scope['scene'];ITEMS=scope['ITEMS'];Base=fg.Builder
raw=(ROOT/'assets/models/equipo.glb').read_bytes();n=struct.unpack_from('<I',raw,12)[0];original=json.loads(raw[20:20+n]);catalog={node['extras']['itemId']:node['extras']['kind'] for node in original['nodes'] if node.get('extras',{}).get('slot') in ('weapon','offhand') and 'kind' in node['extras'] and 'mesh' in node}
m={k:scope[k] for k in ('WOOD','DARK_WOOD','LIGHT_WOOD','LEATHER','DARK_LEATHER','CORAL','BRONZE','IRON')};woods={m[k] for k in ('WOOD','DARK_WOOD','LIGHT_WOOD')}
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
class NarrowBuilder(Base):
 def __init__(self,name):super().__init__(name);self.kind=catalog[name.removeprefix('obj_')]
 def tube(self,a,b,ra,rb,mat,group=None,sides=7,flat=None):
  a,b=Vector(a),Vector(b);kind=self.kind
  if kind in ('shield','buckler') or max(abs(a.x),abs(b.x))>.018 or max(abs(a.y),abs(b.y))>(.07 if kind=='bow' else .016) or abs(b.z-a.z)<1e-5 or min(a.z,b.z)>.193 or max(a.z,b.z)<-.193 or max(ra,rb)<.013:return super().tube(a,b,ra,rb,mat,group,sides,flat)
  target=(.015 if kind=='crossbow' else .0136) if mat in woods else .0174 if mat in (m['LEATHER'],m['CORAL']) else .0187
  if kind in ('sword','greatsword','dagger') and max(a.z,b.z)<-.105 and mat!=m['LEATHER']:return super().tube(a,b,ra,rb,mat,group,sides,flat)
  cuts={0.,1.};amin,amax=sorted((a.z,b.z))
  for z in (-.193,-.16,-.125,-.088,-.044,0,.044,.088,.125,.16,.193):
   if amin<z<amax:cuts.add((z-a.z)/(b.z-a.z))
  rot=Vector((0,0,1)).rotation_difference((b-a).normalized());rings=[];allverts=[]
  for t in sorted(cuts):
   c=a.lerp(b,t);r=ra+(rb-ra)*t;factor=1-smooth((abs(c.z)-.088)/.105);r+=(min(r,target)-r)*factor;ring=[]
   for i in range(sides):
    ang=math.tau*i/sides;p=Vector((r*math.cos(ang),r*math.sin(ang)*(flat or 1),0));p.rotate(rot);ring.append(self.bm.verts.new(c+p))
   rings.append(ring);allverts.extend(ring)
  faces=[]
  for first,second in zip(rings,rings[1:]):
   for i in range(sides):k=(i+1)%sides;faces.append(self.bm.faces.new((first[i],first[k],second[k],second[i])))
  faces.extend((self.bm.faces.new(rings[0][::-1]),self.bm.faces.new(rings[-1])));self._finish(allverts,faces,mat,group)
 def blob(self,center,size,mat,group=None,subdiv=2):
  c=Vector(center)
  if self.kind=='axe' and abs(c.z-.08)<.015 and .035<abs(c.x)<.07:c.z+=.13;c.x*=.72
  return super().blob(c,size,mat,group,subdiv)
def grip(builder,length=.30,radius=.032,cap=m['BRONZE']):
 orig=radius;radius=.0175;Base.tube(builder,(0,0,-length/2),(0,0,length/2),radius,radius,m['LEATHER'],sides=10);Base.tube(builder,(0,0,-length/2-.035),(0,0,-length/2),orig*1.45,radius*1.13,cap,sides=8)
 for z in (-.065,-.032,0,.032,.065):Base.tube(builder,(0,0,z-.002),(0,0,z+.002),.0182,.0182,m['LEATHER'],sides=10)
scope['grip']=grip;fg.Builder=NarrowBuilder;orig_shield=scope['shield']
def shield(builder,item_id,item,large=False):
 orig_shield(builder,item_id,item,large)
 for sign in (-1,1):
  z=.067*sign;Base.tube(builder,(0,.020,z),(0,.080,z),.014,.0135,m['IRON'],sides=8);builder.box((0,.023,z),(.059,.018,.043),m['BRONZE'])
 Base.tube(builder,(0,.080,-.067),(0,.080,.067),.0175,.0175,m['LEATHER'],sides=10)
 for z in (-.04,-.02,0,.02,.04):Base.tube(builder,(0,.080,z-.0015),(0,.080,z+.0015),.0183,.0183,m['DARK_LEATHER'],sides=10)
scope['shield']=shield;objects=[];metrics=[]
for id,kind in catalog.items():
 obj=scope['make_item'](id,ITEMS[id]);objects.append(obj);marker=bpy.data.objects.new('Grip_'+id,None);scene.collection.objects.link(marker);marker.parent=obj;marker.empty_display_type='ARROWS';marker.empty_display_size=.045;marker.location=(0,.080,0) if kind in ('shield','buckler') else (0,0,-.050) if kind=='orb' else (0,0,0);objects.append(marker);metrics.append((id,kind,len(obj.data.vertices),tuple(marker.location)))
fg.export(str(OUT/'genericos.glb'),scene,objects,imagenes='JPEG');bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mangos_genericos.blend'),copy=True);(OUT/'modelado.json').write_text(json.dumps(metrics,indent=2));print('ARMAS',len(catalog),'GRIPS',len(objects)//2,flush=True)
