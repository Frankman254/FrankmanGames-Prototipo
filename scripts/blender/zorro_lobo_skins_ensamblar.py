from pathlib import Path
import json,struct,copy
import numpy as np
OUT=Path(__file__).resolve().parents[2]/'work'/'zorro_lobo_skins';ROOT=Path(__file__).resolve().parents[2]
for _sub in ['glb']: (OUT/_sub).mkdir(parents=True,exist_ok=True)
module=(OUT.parent/'codex-cdxviejo11/ensamblar.py').read_text()
exec(module[module.index('def read('):module.index('def donor(')])
PALETTES=[['Ascua','Carbón','Ceniza azul','Manglar','Lavanda','Noche índigo'],['Humo','Violeta','Bosque','Ámbar','Óxido','Hielo']]
for identity,names in zip(['zorro','lobo_espiritual'],PALETTES):
    p=OUT/'mallas'/(identity+'.glb')
    d,blob=read(p);o,raw=read(ROOT/'assets/models'/p.name)
    joint_names=joints(d);old_names=joints(o);assert set(joint_names)==set(old_names)
    remap=np.array([old_names.index(n) for n in joint_names])
    dm=field(d,blob,d['skins'][0]['inverseBindMatrices'],16)
    om=field(o,raw,o['skins'][0]['inverseBindMatrices'],16)
    assert np.max(abs(dm-om[remap]))<2e-5
    mesh=d['meshes'][0];assert len(mesh['primitives'])==1
    prim=mesh['primitives'][0]
    j=field(d,blob,prim['attributes']['JOINTS_0'],4);j[:]=remap[j]
    raw+=bytes((-len(raw))%4);offset=len(raw)
    a0=len(o['accessors']);v0=len(o['bufferViews'])
    for v in d['bufferViews']:v['byteOffset']=v.get('byteOffset',0)+offset
    o['bufferViews'].extend(d['bufferViews'])
    for a in d['accessors']:
        if 'bufferView' in a:a['bufferView']+=v0
    o['accessors'].extend(d['accessors'])
    raw+=blob
    for im in d['images']:im['bufferView']+=v0
    for k in ['meshes','materials','textures','images','samplers']:o[k]=copy.deepcopy(d[k])
    first=o['meshes'][0]['primitives'][0]
    first['attributes']={k:v+a0 for k,v in first['attributes'].items()};first['indices']+=a0
    default=o['materials'][0];tex0=default['pbrMetallicRoughness']['baseColorTexture']['index']
    for i in range(1,6):
        im=(OUT/'texturas'/f'{identity}_{i+1}.png').read_bytes()
        raw+=bytes((-len(raw))%4);off=len(raw);raw+=im
        v=len(o['bufferViews']);o['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(im)})
        imidx=len(o['images']);o['images'].append({'bufferView':v,'mimeType':'image/png','name':names[i]})
        t=len(o['textures']);tex=copy.deepcopy(o['textures'][tex0]);tex['source']=imidx;o['textures'].append(tex)
        m=copy.deepcopy(default);m['pbrMetallicRoughness']['baseColorTexture']['index']=t
        o['materials'].append(m)
    for i,m in enumerate(o['materials']):m['name']=f'{identity}_{names[i]}'
    ext='KHR_materials_variants'
    o.setdefault('extensions',{})[ext]={'variants':[{'name':n} for n in names]}
    first.setdefault('extensions',{})[ext]={'mappings':[{'material':i,'variants':[i]} for i in range(6)]}
    o['extensionsUsed']=sorted(set(o.get('extensionsUsed',[]))|set(d.get('extensionsUsed',[]))|{ext})
    o['buffers'][0]['byteLength']=len(raw)
    write(OUT/'glb'/p.name,o,raw)
    print(p.name,len(old_names),'joints',len(o['animations']),'clips',o['accessors'][first['indices']]['count']//3,'triangles',names)
