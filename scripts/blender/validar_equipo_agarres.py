# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
from pathlib import Path
import json,struct,numpy as np
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'work'/'equipo_agarres';OUT.mkdir(parents=True,exist_ok=True)
def load(p):
 r=p.read_bytes();l=struct.unpack_from('<I',r,12)[0];return json.loads(r[20:20+l]),r[28+l:]
def acc(d,b,i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);k={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];return np.ndarray((a['count'],k),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*k),dt.itemsize))
def cloud(d,b,n):return np.concatenate([acc(d,b,p['attributes']['POSITION']) for p in d['meshes'][n['mesh']]['primitives']])
def diameter(d,b,node,y,center_z=0):
 hits=[]
 for p in d['meshes'][node['mesh']]['primitives']:
  v=acc(d,b,p['attributes']['POSITION']);tri=acc(d,b,p['indices']).reshape(-1,3);
  for a,c in ((0,1),(1,2),(2,0)):
   x,z=v[tri[:,a]],v[tri[:,c]];m=((x[:,1]<=y)&(z[:,1]>=y)|(x[:,1]>=y)&(z[:,1]<=y))&(abs(z[:,1]-x[:,1])>1e-7);x,z=x[m],z[m];q=x+(z-x)*((y-x[:,1])/(z[:,1]-x[:,1]))[:,None];hits.extend(q[:,[0,2]].tolist())
 if not hits:return 0
 q=np.array(hits);q[:,1]-=center_z
 if center_z:q=q[np.linalg.norm(q,axis=1)<.025]
 else:q=q[np.linalg.norm(q,axis=1)<.055]
 if not len(q):return 0
 return float(2*np.max(np.linalg.norm(q,axis=1)))
old,ob=load(ROOT/'assets/models/equipo.glb');new,nb=load(OUT/'equipo.glb');assert nb[:len(ob)]==ob;assert new['materials']==old['materials'];assert new.get('images')==old.get('images');lookup={n['name']:n for n in new['nodes']};rows=[];kindstats={}
for original in old['nodes']:
 n=lookup[original['name']];ex=original.get('extras',{});kind=ex.get('kind');weapon=ex.get('slot') in ('weapon','offhand') and kind and 'mesh' in original
 if not weapon:
  assert original==n
  if 'mesh' in original:assert old['meshes'][original['mesh']]==new['meshes'][n['mesh']]
  continue
 marker=new['nodes'][n['children'][-1]];assert marker['name']=='Grip_'+ex['itemId'];assert original['mesh']==n['mesh'];assert new['meshes'][n['mesh']]['name']==old['meshes'][original['mesh']]['name'];
 y=-.05 if kind=='orb' else 0;shield=kind in ('shield','buckler');before=diameter(old,ob,original,y) if not shield else 0;after=diameter(new,nb,n,y,-.08 if shield else 0);rows.append((ex['itemId'],kind,round(before*100,2),round(after*100,2)));kindstats.setdefault(kind,[]).append(after*100)
 assert 2.2<=after*100<=4.05,(ex['itemId'],after*100)
 # Outer blade/head geometry, beyond the edited grip, keeps coordinates. Shields also add rear attachment only.
 op=cloud(old,ob,original);np_=cloud(new,nb,n);axis=.245;outer=op[(op[:,1]>axis)|(op[:,1]<-axis)];ns={tuple(x) for x in np.round(np_,5)};unchanged=sum(tuple(x) in ns for x in np.round(outer,5));
 if len(outer):assert unchanged/len(outer)>.99,(ex['itemId'],unchanged,len(outer))
print('148 grip nodes, all other 280 original nodes preserved; textures/materials unchanged; grip diameters by kind (cm)')
for k,a in sorted(kindstats.items()):print(k,len(a),round(min(a),2),round(max(a),2))
(OUT/'medidas.json').write_text(json.dumps(rows,indent=2));print('Total',len(rows))
