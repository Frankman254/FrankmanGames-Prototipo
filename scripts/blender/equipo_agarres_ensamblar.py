# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
from pathlib import Path
import json,struct,copy,numpy as np
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'work'/'equipo_agarres';OUT.mkdir(parents=True,exist_ok=True);source=ROOT/'assets/models/equipo.glb'
def load(path):
 r=path.read_bytes();n=struct.unpack_from('<I',r,12)[0];return json.loads(r[20:20+n]),bytearray(r[28+n:])
def save(d,b,path):
 b.extend(b'\0'*((-len(b))%4));d['buffers'][0]['byteLength']=len(b);j=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*((-len(j))%4);path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)
def acc(d,b,i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);k={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];return np.ndarray((a['count'],k),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*k),dt.itemsize)).copy()
d,b=load(source);g,gb=load(OUT/'genericos.glb');old_nodes={n['name']:n for n in d['nodes']};new_nodes={n['name']:n for n in g['nodes']};original_materials={m['name']:i for i,m in enumerate(d['materials'])};amap={};vmap={}
def accessor(i):
 if i in amap:return amap[i]
 a=copy.deepcopy(g['accessors'][i]);v=a['bufferView'];view=copy.deepcopy(g['bufferViews'][v]);
 if v not in vmap:
  b.extend(b'\0'*((-len(b))%4));offset=len(b);start=view.get('byteOffset',0);b.extend(gb[start:start+view['byteLength']]);view['byteOffset']=offset;vmap[v]=len(d['bufferViews']);d['bufferViews'].append(view)
 a['bufferView']=vmap[v];amap[i]=len(d['accessors']);d['accessors'].append(a);return amap[i]
def pointcloud(doc,blob,node):return np.concatenate([acc(doc,blob,p['attributes']['POSITION']) for p in doc['meshes'][node['mesh']]['primitives']])
metrics=[]
for node in g['nodes']:
 name=node['name']
 if not name.startswith('obj_'):continue
 original=old_nodes[name];kind=original['extras']['kind'];replacement=copy.deepcopy(g['meshes'][node['mesh']]);qm=pointcloud(g,gb,node);om=pointcloud(d,b,original);metrics.append({'id':name.removeprefix('obj_'),'kind':kind,'old_bounds':[om.min(0).tolist(),om.max(0).tolist()],'new_bounds':[qm.min(0).tolist(),qm.max(0).tolist()]})
 for p in replacement['primitives']:
  p['attributes']={k:accessor(v) for k,v in p['attributes'].items()};p['indices']=accessor(p['indices']);p['material']=original_materials[g['materials'][p['material']]['name']]
 replacement['name']=d['meshes'][original['mesh']].get('name',name);d['meshes'][original['mesh']]=replacement
 marker=copy.deepcopy(new_nodes['Grip_'+name.removeprefix('obj_')]);original.setdefault('children',[]).append(len(d['nodes']));d['nodes'].append(marker)
save(d,b,OUT/'equipo.glb');(OUT/'limites.json').write_text(json.dumps(metrics,indent=2));print('Modelo final de equipo:',len(metrics),'armas con marcadores,',len(d['nodes']),'nodos,',len(d['meshes']),'mallas')
