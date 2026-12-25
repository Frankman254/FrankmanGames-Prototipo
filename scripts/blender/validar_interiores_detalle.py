# Pulido de una sola pasada: su entrada es el GLB ANTERIOR a esta entrega (assets/models en el commit 2880dc6b).
"""Contrato de la biblioteca estática y evidencia de los cinco montajes."""
import json
import struct
from pathlib import Path
from PIL import Image
import numpy as np

OUT=Path(__file__).resolve().parents[2]/'work'/'interiores_detalle'

def read(path):
    blob=path.read_bytes()
    assert struct.unpack_from('<4sII',blob)==(b'glTF',2,len(blob))
    n=struct.unpack_from('<I',blob,12)[0]
    return json.loads(blob[20:20+n]),blob[28+n:]

old,_=read(OUT.parents[1]/'assets/models/interiores.glb')
new,raw=read(OUT/'interiores.glb')
meta=json.loads((OUT/'geometria.json').read_text())
assert len(old['nodes'])==len(new['nodes'])==39
assert {x['name'] for x in old['nodes']}=={x['name'] for x in new['nodes']}==set(meta['piezas'])
assert not new.get('images')
assert not new.get('animations') and not new.get('skins')
def values(idx,kind):
    a=new['accessors'][idx];v=new['bufferViews'][a['bufferView']]
    off=v.get('byteOffset',0)+a.get('byteOffset',0)
    dtype={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
    assert v.get('byteStride',np.dtype(dtype).itemsize*kind)==np.dtype(dtype).itemsize*kind
    return np.frombuffer(raw,dtype=dtype,count=a['count']*kind,offset=off).reshape((-1,kind))
total=0
for node in new['nodes']:
    name=node['name'];g=meta['piezas'][name]
    assert not ({'translation','rotation','scale','matrix','children'}&node.keys())
    prim,=new['meshes'][node['mesh']]['primitives']
    att=prim['attributes']
    normals=values(att['NORMAL'],3)
    pos=values(att['POSITION'],3)
    assert all(np.isfinite(data).all() for data in (normals,pos,values(att['TEXCOORD_0'],2),values(att['COLOR_0'],4)))
    assert np.allclose(np.linalg.norm(normals,axis=1),1,atol=.001),name
    idx=values(prim['indices'],1).ravel()
    assert np.max(idx)<len(pos)
    tris=len(idx)//3
    assert tris==g['triangulos'],name
    total+=tris
    if name.endswith('_suelo'):
        foot=pos[:,[0,2]]
        b=next(x for x in old['nodes'] if x['name']==name)
        bprim=old['meshes'][b['mesh']]['primitives'][0]
        bounds=old['accessors'][bprim['attributes']['POSITION']]
        np.testing.assert_allclose(foot.min(0),[bounds['min'][0],bounds['min'][2]],atol=.001)
        np.testing.assert_allclose(foot.max(0),[bounds['max'][0],bounds['max'][2]],atol=.001)
        assert float(pos[:,1].max())<=.020
        at=normals[pos[:,1]>.009]
        assert np.count_nonzero(at[:,1]>.90)>=len(at)*.50
    if name in ('salida','banco_salida','banco_puerta'):
        assert np.isclose(pos[:,0].max(),-pos[:,0].min(),atol=.02)
        assert abs(float(pos[:,1].min()))<.025
    print(f'{name}: {tris} triángulos, material por nodo, pivote original')
capt=json.loads((OUT/'electron.log').read_text().splitlines()[0])
assert capt['original']==capt['mejora']==39
for group in meta['grupos']:
    before=np.asarray(Image.open(OUT/'renders'/f'{group}-34-anterior.jpg'),dtype='int16')
    after=np.asarray(Image.open(OUT/'renders'/f'{group}-34-nuevo.jpg'),dtype='int16')
    bg=after[0,0]
    drawn=np.max(abs(after-bg),axis=2)>33
    assert drawn.mean()>.08, (group,drawn.mean())
    assert np.mean(abs(before-after))>1,(group,'comparativas iguales')
    for view in ('perfil','frente','planta'):
        assert (OUT/'renders'/f'{group}-{view}-nuevo.jpg').stat().st_size>20_000
    print(f'{group}: antes/después, héroe y tres vistas de control en Electron')
print(f'OK: 39 nodos, {total} triángulos, 5 maquetas comprobadas.')
