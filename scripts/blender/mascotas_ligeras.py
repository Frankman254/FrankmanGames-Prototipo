# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
"""CDX-PUL-01d: downsample texture atlases and preserve rig, UV, weights and six variants.
All mip levels included in conservative RGBA8 memory estimate. FrankmanGames / Codex.
"""
from pathlib import Path
import json,struct,io,math,hashlib,numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'work'/'mascotas_ligeras'
def load(p):
 r=p.read_bytes();n=struct.unpack_from('<I',r,12)[0];return json.loads(r[20:20+n]),r[28+n:]
def save(d,b,p):
 b.extend(b'\0'*((-len(b))%4));d['buffers'][0]['byteLength']=len(b);j=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*((-len(j))%4);p.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)
def mip(w,h):
 total=0
 while True:
  total+=w*h*4
  if w==h==1:return total
  w=max(1,w//2);h=max(1,h//2)
def resize_normal(im,size):
 a=np.asarray(im.convert('RGB').resize((size,size),Image.Resampling.LANCZOS),np.float32)/127.5-1;a/=np.maximum(np.linalg.norm(a,axis=2,keepdims=True),1e-8);return Image.fromarray(np.clip(np.rint((a+1)*127.5),0,255).astype('uint8'),'RGB')
for pet in ('buho','tortuga'):
 old,ob=load(ROOT/'assets/models'/f'{pet}_skins.glb');d=json.loads(json.dumps(old));replaced={};measure=[];folder=OUT/'texturas'/pet;folder.mkdir(exist_ok=True)
 for i,img in enumerate(d['images']):
  view=old['bufferViews'][img['bufferView']];off=view.get('byteOffset',0);data=ob[off:off+view['byteLength']];im=Image.open(io.BytesIO(data));before=im.size;normal='normal' in img['name'].lower();size=1024 if normal else 864
  if normal:out=resize_normal(im,size)
  else:out=im.convert('RGB').resize((size,size),Image.Resampling.LANCZOS)
  dest=folder/(img['name']+'.png');out.save(dest,optimize=True);buf=io.BytesIO();
  if normal or i==1:out.save(buf,'PNG',optimize=True);img['mimeType']='image/png'
  else:out.save(buf,'JPEG',quality=92,subsampling=0,optimize=True);img['mimeType']='image/jpeg'
  replaced[img['bufferView']]=buf.getvalue();measure.append({'image':img['name'],'before':before,'after':out.size,'before_bytes':mip(*before),'after_bytes':mip(*out.size),'file_before':len(data),'file_after':len(buf.getvalue())})
 b=bytearray()
 for i,view in enumerate(d['bufferViews']):
  orig=old['bufferViews'][i];start=orig.get('byteOffset',0);payload=replaced.get(i,ob[start:start+orig['byteLength']]);b.extend(b'\0'*((-len(b))%4));view['byteOffset']=len(b);view['byteLength']=len(payload);b.extend(payload)
 save(d,b,OUT/'glb'/f'{pet}_skins.glb');before=sum(x['before_bytes'] for x in measure);after=sum(x['after_bytes'] for x in measure);assert after<30_000_000
 (OUT/f'{pet}_memoria.json').write_text(json.dumps({'textures':measure,'before_bytes':before,'after_bytes':after},indent=2));print(pet,round(before/1e6,2),'MB ->',round(after/1e6,2),'MB; ahorro',round((1-after/before)*100,2),'%',flush=True)
