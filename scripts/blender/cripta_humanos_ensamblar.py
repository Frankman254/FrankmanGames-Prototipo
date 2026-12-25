"""Insert Blender meshes into the unchanged in-house animation/skin contract."""
from pathlib import Path
import json,struct,copy
import numpy as np
OUT=Path(__file__).resolve().parents[2]/'work'/'cripta_humanos';ROOT=Path(__file__).resolve().parents[2]
for _sub in ['glb']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
def read(path):
    raw=path.read_bytes();n=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+n]),bytearray(raw[28+n:])
def write(path,d,b):
    j=json.dumps(d,ensure_ascii=False,separators=(',',':')).encode('utf8');j+=b' '*((-len(j))%4)
    b+=bytes((-len(b))%4);dlen=28+len(j)+len(b)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,dlen,len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)
def joints(d):return [d['nodes'][idx]['name'] for idx in d['skins'][0]['joints']]
def field(d,b,idx,n):
    a=d['accessors'][idx];v=d['bufferViews'][a['bufferView']]
    kind={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
    size=np.dtype(kind).itemsize
    return np.ndarray((a['count'],n),dtype=kind,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*size),size))
def donor(name):return 'personaje' if name.startswith(('maton_','sacristan_')) else name
for p in sorted((OUT/'mallas').glob('*.glb')):
    d,geom=read(p);o,raw=read(ROOT/'assets/models'/(donor(p.stem)+'.glb'))
    src=joints(d);dst=joints(o);assert set(src)==set(dst),(p,src,dst)
    remap=np.array([dst.index(x) for x in src]); seen=set()
    for m in d['meshes']:
        for prim in m['primitives']:
            a=prim['attributes']['JOINTS_0'];w=prim['attributes']['WEIGHTS_0']
            if a in seen:continue
            seen.add(a); vals=field(d,geom,a,4);vals[:]=remap[vals]
            weights=field(d,geom,w,4);assert np.max(abs(weights.sum(axis=1)-1))<.0001
    raw+=bytes((-len(raw))%4);at=len(raw)
    v0=len(o['bufferViews']);a0=len(o['accessors'])
    for v in d['bufferViews']:
        v['byteOffset']=v.get('byteOffset',0)+at
    o['bufferViews'].extend(d['bufferViews'])
    for a in d['accessors']:
        if 'bufferView' in a:a['bufferView']+=v0
    o['accessors'].extend(d['accessors'])
    for im in d.get('images',[]):
        if 'bufferView' in im:im['bufferView']+=v0
    for mesh in d['meshes']:
        for prim in mesh['primitives']:
            prim['attributes']={k:i+a0 for k,i in prim['attributes'].items()}
            if 'indices'in prim:prim['indices']+=a0
    for k in ['meshes','materials','textures','images','samplers']:
        if k in d:o[k]=d[k]
        else:o.pop(k,None)
    for node in o['nodes']:
        if node.get('name')=='Cuerpo':node['mesh']=0
        elif 'mesh' in node:node.pop('mesh');node.pop('skin',None)
    raw+=geom;o['buffers'][0]['byteLength']=len(raw)
    o['extensionsUsed']=sorted(set(o.get('extensionsUsed',[]))|set(d.get('extensionsUsed',[])))
    write(OUT/'glb'/p.name,o,raw)
    n=sum(o['accessors'][pr['indices']]['count']//3 for m in o['meshes'] for pr in m['primitives'])
    print(p.name,n,'tri,',len(dst),'huesos,',len(o['animations']),'clips exactos')
