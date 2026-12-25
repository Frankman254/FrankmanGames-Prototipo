# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
"""Polish the published rigs in their original mesh coordinates, keeping skin indices and sockets."""
from pathlib import Path
import sys, math, struct, json, io, zlib
import numpy as np
import bpy
from mathutils import Vector,Quaternion,Matrix
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'work'/'mascoturas_pulir';OUT.mkdir(parents=True,exist_ok=True)
ORDER=['montura_tapir','montura_mula','falcopama_v2','falcopama','crestalba','diostede','falcopama_v3']
def read(p):
 b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),bytearray(b[28+n:])
def save(p,d,b):
 d['buffers'][0]['byteLength']=len(b);j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
 b+=bytes((-len(b))%4);p.write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(j)+len(b)+28,len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)
def access(d,b,i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
 dt=np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
 n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
 return np.ndarray((a['count'],n),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*dt.itemsize),dt.itemsize))
def append_view(d,b,blob,target=None):
 b.extend(bytes((-len(b))%4));v=dict(buffer=0,byteOffset=len(b),byteLength=len(blob))
 if target:v['target']=target
 b.extend(blob);d['bufferViews'].append(v);return len(d['bufferViews'])-1
def append(d,b,arr,kind,target=None,bounds=False):
 # NumPy views into b are short-lived; allocate a replacement b before callers append.
 arr=np.asarray(arr,np.float32);v=append_view(d,b,arr.astype('<f4').tobytes(),target)
 a=dict(bufferView=v,componentType=5126,count=len(arr),type=kind)
 if bounds:a.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
 d['accessors'].append(a);return len(d['accessors'])-1
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def quat(r):return Quaternion((r[3],r[0],r[1],r[2]))
def png(arr):
 h,w,c=arr.shape
 def chunk(t,x):return struct.pack('>I',len(x))+t+x+struct.pack('>I',zlib.crc32(t+x)&0xffffffff)
 packed=b''.join(b'\0'+r.tobytes() for r in arr)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(packed,6))+chunk(b'IEND',b'')
def bones(d,skin):
 return [d['nodes'][i]['name'] for i in skin['joints']]
def by_weight(j,w,names,predicate):
 ids=[i for i,n in enumerate(names) if predicate(n)]
 return (np.isin(j,ids)*w).sum(1)
def shape(id,mesh,slot,v,j,w,names):
 x,y,z=v.T;dx=np.zeros(len(v));dy=np.zeros(len(v));dz=np.zeros(len(v))
 head=by_weight(j,w,names,lambda n:n.lower()=='head')
 skin=by_weight(j,w,names,lambda n:('ear' in n.lower()) or n.lower()=='head')
 bird=not id.startswith('montura')
 if not bird:
  tap=id=='montura_tapir'; torso=smooth(.28,.71,y)*(1-smooth(.91 if tap else 1.05,1.18 if tap else 1.39,y))*smooth(.92,.57,abs(z));ears=by_weight(j,w,names,lambda n:n.startswith('Ear'))
  if tap:
   snout=smooth(.89,1.20,z)*head;dx=x*(.19*torso+.29*snout+.08*head)
   dz=-.17*snout-.04*head*ears;dy=-.033*snout+.048*torso
   dx+=x*.12*smooth(.26,.06,y)
   # Tapir ears should be round and compact; preserve their expressive rest pivot.
   dx*=1-.4*ears;dy-=.024*ears*smooth(1.06,1.20,y)
  else:
   dx=x*(.11*torso+.06*head);dy=.035*torso+.031*ears*smooth(1.26,1.53,y)
   dz=-.034*head*smooth(.86,1.1,z)+.030*torso*smooth(-.18,-.55,z)
 else:
  wing=by_weight(j,w,names,lambda n:n.startswith(('wing','prim_')))
  tail=by_weight(j,w,names,lambda n:n.startswith('tail'))
  core=by_weight(j,w,names,lambda n:n in ('body','chest','neck'))
  # Keep eye and beak volume coordinated, so their meshes stay seated when turned.
  core_face=smooth(.36,.98,y)*head
  c={'falcopama_v2':(.12,.08,.09),'falcopama':(.09,.065,.07),'falcopama_v3':(.055,.035,.04),'diostede':(.07,.055,.03),'crestalba':(.06,.06,.035)}[id]
  dx+=x*c[0]*(.7*core+core_face)-x*.025*tail
  dy-=.018*smooth(.87,.3,y)*core
  dz-=c[1]*head*smooth(.74,1.42,z) if id=='diostede' else .024*head*smooth(.54,.98,z)
  dx+=np.sign(x)*wing*np.maximum(0,abs(x)-.30)*c[2]
  if id in ('diostede','crestalba'):
   center=1.03 if id=='diostede' else 1.12
   dy-=wing*.21*(y-center)
  # Gentle split of tail tips, increasing outward only away from the saddle.
  dz+=z*.035*tail
 delta=np.stack([dx,dy,dz],1)
 return (v+delta).astype(np.float32)

def anim_updates(id,d,blob):
 updates=[];nodes=d['nodes'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
 world={}
 def rest(i):
  if i not in world:
   q=quat(nodes[i].get('rotation',[0,0,0,1]));world[i]=rest(parents[i])@q if i in parents else q
  return world[i]
 def lerp(t,ts,qs):
  if len(ts)==1:return quat(qs[0])
  m=int(np.clip(np.searchsorted(ts,t),1,len(ts)-1));return quat(qs[m-1]).slerp(quat(qs[m]),float(np.clip((t-ts[m-1])/max(1e-7,ts[m]-ts[m-1]),0,1)))
 for anim in d['animations']:
  clip=anim['name'];bird=not id.startswith('montura');land=clip in ('Reposo','walk','run','idle_ground','Trotar')
  used=[access(d,blob,s['input']).ravel() for s in anim['samplers']]
  end=max(float(t[-1]) for t in used);start=min(float(t[0]) for t in used)
  if end<=start:continue
  for channel in anim['channels']:
   dest=channel['target'];idx=dest.get('node');path=dest.get('path');node=nodes[idx]['name']
   if path!='rotation':continue
   side=-1 if (node.endswith(('_R','.R')) or '_R_' in node) else 1
   ff=node.startswith(('wing_L','wing_R','wingTip','prim_'))
   if bird:
    if not ff and not node.lower().startswith(('crest','tail','neck')):continue
   elif not node.startswith(('Tail','Ear','Neck','Head')):continue
   sp=anim['samplers'][channel['sampler']];old=access(d,blob,sp['input']).ravel().copy();q0=access(d,blob,sp['output']).copy()
   if len(q0)!=len(old):continue
   times=np.linspace(start,end,max(17,min(43,len(old))),dtype=np.float32);qr=[]
   for t in times:
    u=float((t-start)/(end-start));s=math.sin(2*math.pi*u);motion=1 if clip in ('walk','Reposo','idle_ground','fly_idle') else 1.45
    base=lerp(float(t),old,q0)
    if bird and ff:
     coast=id.startswith('falcopama')
     # At ground contact close the visible wing fan without disturbing the leg or rider tracks.
     closure=((.83 if id=='falcopama_v2' else 1.02) if coast else .16)*(1 if land else (1-u)**3 if clip=='takeoff' else u**3 if clip=='land' else 0)
     strength=1 if node.startswith(('wing_L','wing_R')) else .35 if node.startswith('wingTip') else .085
     a=-side*(closure*strength+.024*strength*motion*math.sin(2*math.pi*(u-.10)))
     axis=Vector((0,0,1))
     if node.startswith(('wingTip','prim_')):a+=-.024*side*math.sin(2*math.pi*(u-.19))
    else:
     phase=.06 if node.lower().startswith(('head','neck')) else .16
     if node.startswith('Tail') and node[-1].isdigit():phase+=int(node[-1])*.037
     a=(.026 if node.lower().startswith(('neck','head')) else .047)*motion*math.sin(2*math.pi*(u-phase))
     if clip in ('takeoff','land'):a*=math.sin(math.pi*u)
     axis=Vector((1,0,0)) if node.lower().startswith(('neck','head','crest')) else Vector((0,1,0))
    local=rest(parents[idx]).inverted() if idx in parents else Quaternion()
    r=local@axis
    q=Quaternion(r,a)@base
    if bird and ff and node.startswith(('wing_L','wing_R')):
     q=Quaternion(local@Vector((0,1,0)),side*closure*(.55 if coast else .30))@q
    if bird and node=='tail' and id.startswith('falcopama'):
     grounded=1 if land else (1-u)**3 if clip=='takeoff' else u**3 if clip=='land' else 0
     q=Quaternion(local@Vector((1,0,0)),-.35*grounded)@q
    q.normalize()
    if qr and sum(a*b for a,b in zip(qr[-1],(q.x,q.y,q.z,q.w)))<0:q.negate()
    qr.append((q.x,q.y,q.z,q.w))
   updates.append((anim,channel,times,np.array(qr,np.float32)))
 return updates

def process(id):
 d,blob=read(ROOT/'assets/models'/(id+'.glb'));dest=OUT/id;dest.mkdir(exist_ok=True)
 nodes=d['nodes'];names=bones(d,d['skins'][0]);bird=not id.startswith('montura');prims=[]
 for node in nodes:
  if 'mesh' not in node or 'skin' not in node:continue
  for pr in d['meshes'][node['mesh']]['primitives']:
   if pr in [p[0] for p in prims]:continue
   at=pr['attributes'];slot=d['materials'][pr['material']]['name'];p=access(d,blob,at['POSITION']).copy();norm=access(d,blob,at['NORMAL']).copy();j=access(d,blob,at['JOINTS_0']).copy();w=access(d,blob,at['WEIGHTS_0']).copy()
   nv=shape(id,node['name'],slot,p,j,w,names)
   x,y,z=p.T;gray=.95+.042*np.sin(17*y+13*z)*np.cos(11*x-8*z)+.013*np.sin(79*y+44*x)
   color=np.ones((len(p),4),np.float32)
   if 'COLOR_0' in at:
    orig=access(d,blob,at['COLOR_0']).copy();info=d['accessors'][at['COLOR_0']]
    color[:,:orig.shape[1]]=orig/(np.iinfo(orig.dtype).max if info.get('normalized') else 1)
   color[:,:3]*=gray[:,None]
   if id=='montura_tapir':
    # Replace the light donkey stripe with warm, diffuse tapir coloring at nose and cheek.
    head=by_weight(j,w,names,lambda n:n=='Head')
    profile=smooth(.44,.76,z)*np.maximum(head,by_weight(j,w,names,lambda n:n.startswith('Neck'))*.67)
    palette=np.array([.115,.083,.069]); muzzle=smooth(.89,1.15,z)
    color[:,:3]=color[:,:3]*(1-profile[:,None]*.89)+(palette+np.array([.057,.045,.042])*muzzle[:,None])*profile[:,None]*.89
   if id in ('montura_mula','montura_tapir'):
    hooves=smooth(.17,.028,y);color[:,:3]*=(1-.15*hooves[:,None])
    rgb=color[:,:3]
    textile=(np.linalg.norm(orig[:,:3]/65535-np.array([9445,4611,1790])/65535,axis=1)<.012) if id=='montura_tapir' else (np.linalg.norm(orig[:,:3]/65535-np.array([18001,12754,5953])/65535,axis=1)<.012)
    weave=.89+.08*np.cos(35*z+12*abs(x))*np.cos(86*y)
    trim=(smooth(.22,.32,abs(x)) if id=='montura_tapir' else smooth(.15,.22,abs(x)))*(.48+.52*(np.cos(41*z)**2))
    main=np.array([.051,.196,.167] if id=='montura_tapir' else [.35,.103,.057]);gold=np.array([.52,.26,.08])
    rgb[textile]=main*weave[textile,None]*(1-trim[textile,None]*.73)+gold*trim[textile,None]*.73
    # Introduce UVs to the old vertex-painted quadrupeds without removing their coat colors.
    tex=np.stack([z*.47+.5+x*.22,y*.65+.14+abs(x)*.18],1)
   else:tex=None
   # Adjust normals by a small numerical derivative of each axis to avoid a painted-on silhouette change.
   basis=[]
   for i in range(3):
    q=p.copy();q[:,i]+=.002;basis.append((shape(id,node['name'],slot,q,j,w,names)-nv)/.002)
   m=np.stack(basis,2);inverse=np.linalg.pinv(m);norm=np.einsum('nji,nj->ni',inverse,norm);norm/=np.maximum(1e-8,np.linalg.norm(norm,axis=1,keepdims=True))
   prims.append((pr,nv,norm,np.clip(color,0,1),tex))
 edits=anim_updates(id,d,blob)
 for pr,p,n,c,uv in prims:
  at=pr['attributes'];at['POSITION']=append(d,blob,p,'VEC3',34962,True);at['NORMAL']=append(d,blob,n,'VEC3',34962);at['COLOR_0']=append(d,blob,c,'VEC4',34962)
  if uv is not None:at['TEXCOORD_0']=append(d,blob,uv,'VEC2',34962)
 has_uv=all('TEXCOORD_0' in pr['attributes'] for pr,*_ in prims)
 if has_uv:
  n=512;y,x=np.mgrid[0:n,0:n];a=.027*np.sin(x*.37+y*.24)+.014*np.cos(x*.22-y*.57);c=.018*np.sin(x*.14+y*.48)
  normals=np.clip(np.stack([.5+a,.5+c,np.sqrt(1-(2*a)**2-(2*c)**2)*.5+.5],-1)*255,0,255).astype(np.uint8)
  normal=png(normals);mapfile=dest/'microdetalle.png';mapfile.write_bytes(normal)
  i=len(d.setdefault('images',[]));d['images'].append(dict(bufferView=append_view(d,blob,normal),mimeType='image/png',name=id+'_microdetalle'))
  t=len(d.setdefault('textures',[]));d['textures'].append({'source':i})
 for m in d['materials']:
  mat=m.get('name','');p=m.setdefault('pbrMetallicRoughness',{})
  if 'herrajes' in mat:p.update(metallicFactor=.44,roughnessFactor=.43)
  elif any(k in mat for k in ('cuero','silla')):p['roughnessFactor']=.68
  elif not any(k in mat for k in ('ojo','pupila','brillo')):p['roughnessFactor']=.77
  if has_uv and 'normalTexture' not in m and not any(k in mat for k in ('ojo','pupila','brillo')):m['normalTexture']={'index':t,'scale':.25 if bird else .28}
 for anim,ch,ts,qs in edits:
  ti=append(d,blob,ts[:,None],'SCALAR',bounds=True);oi=append(d,blob,qs,'VEC4')
  ch['sampler']=len(anim['samplers']);anim['samplers'].append(dict(input=ti,output=oi,interpolation='LINEAR'))
 path=dest/(id+'.glb');save(path,d,blob)
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(path))
 bpy.ops.wm.save_as_mainfile(filepath=str(dest/(id+'.blend')))
 print(id,len(prims),'primitivas,',len(edits),'curvas secundarias ajustadas',flush=True)

targets=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ORDER
for id in targets:process(id)
