# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
from pathlib import Path
import json,struct,math
root=Path(__file__).resolve().parents[2];p=root/'work'/'mascoturas_pulir'
def glb(f):
 b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
def durations(d):
 return {a['name']:max(d['accessors'][x['input']]['max'][0] for x in a['samplers'] if 'max'in d['accessors'][x['input']]) for a in d['animations']}
def tri(d):return sum(d['accessors'][p['indices']]['count']//3 for m in d['meshes'] for p in m['primitives'])
for id in ['montura_tapir','montura_mula','falcopama_v2','falcopama','crestalba','diostede','falcopama_v3']:
 folder=p/id;source,raw=glb(root/'assets/models'/(id+'.glb'));d,br=glb(folder/(id+'.glb'))
 assert d['nodes']==source['nodes'] and d['skins']==source['skins'] and br.startswith(raw)
 assert tri(d)==tri(source) and [m['name'] for m in d['materials']]==[m['name'] for m in source['materials']]
 a=durations(source);b=durations(d);assert a.keys()==b.keys() and all(math.isclose(a[n],b[n],abs_tol=1e-6) for n in a)
 track_count=sum(len(x['samplers'])-len(y['samplers']) for x,y in zip(d['animations'],source['animations']))
 assert track_count>0 and (folder/(id+'.blend')).is_file()
 assert (p/'renders'/(id+'-pulido-jinete.jpg')).is_file()
 print(f'{id}: {tri(d)} triángulos; {len(a)} clips; {track_count} curvas; huesos, anclajes y ranuras originales')
