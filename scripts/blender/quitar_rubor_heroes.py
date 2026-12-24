"""CREADOR-02: quita de las texturas de cara de las heroínas VRoid el rubor que venía pintado.

El rubor pasa a ser una opción del creador de personaje (src/render/characters/faceDetails.ts), así
que la textura debe quedar limpia. Se mide en la cara 0 cuánto tiñe el rubor cada píxel y se
divide en las cuatro caras, de modo que pecas, cicatriz y jagua se conservan.

Uso (sin Blender): python3 scripts/blender/quitar_rubor_heroes.py assets/models/heroes_vroid/*_f.glb
Pasarlo dos veces no cambia nada: sin rubor, la división es por uno.
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image


def cargar(ruta):
    b = open(ruta, 'rb').read()
    n = struct.unpack_from('<I', b, 12)[0]
    return json.loads(b[20:20 + n]), b[28 + n:]


def guardar(ruta, d, vistas):
    datos = bytearray()
    for v, crudo in zip(d['bufferViews'], vistas):
        datos.extend(b'\0' * (-len(datos) % 4))
        v['byteOffset'] = len(datos)
        v['byteLength'] = len(crudo)
        datos.extend(crudo)
    datos.extend(b'\0' * (-len(datos) % 4))
    d['buffers'][0]['byteLength'] = len(datos)
    j = json.dumps(d, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    with open(ruta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(datos)))
        f.write(struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(datos), b'BIN\0') + datos)


def imagen_de(d, cara):
    nodo = next(n for n in d['nodes'] if n.get('name') == f'Cara_{cara}')
    for p in d['meshes'][nodo['mesh']]['primitives']:
        m = d['materials'][p['material']]
        if ':skin' in m['name']:
            return d['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    raise SystemExit('sin piel')


for ruta in sys.argv[1:]:
    d, b = cargar(ruta)
    vistas = [b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in d['bufferViews']]
    imgs = {c: imagen_de(d, c) for c in range(4)}
    abrir = lambda i: Image.open(io.BytesIO(vistas[d['images'][i]['bufferView']])).convert('RGBA')
    base = np.asarray(abrir(imgs[0]), np.float32)
    h, w = base.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    zona = np.zeros((h, w), np.float32)
    for lado in (-1, 1):
        q = ((x / w - 0.5 - lado * 0.15) / 0.12) ** 2 + ((y / h - 0.665) / 0.085) ** 2
        zona = np.maximum(zona, np.clip((1 - q) * 4, 0, 1))
    maxi = base[:, :, :3].max(axis=2, keepdims=True)
    tinte = base[:, :, :3] / np.maximum(maxi, 1)
    tinte = 1 + (tinte - 1) * zona[:, :, None]
    for i in sorted(set(imgs.values())):
        a = np.asarray(abrir(i), np.float32).copy()
        a[:, :, :3] = np.clip(a[:, :, :3] / np.maximum(tinte, 0.2), 0, 255)
        out = io.BytesIO()
        Image.fromarray(np.round(a).astype('uint8'), 'RGBA').save(out, 'PNG', optimize=True)
        vistas[d['images'][i]['bufferView']] = out.getvalue()
    guardar(ruta, d, vistas)
    print(ruta, 'rubor máximo retirado:', round(float((1 - tinte).max()), 3), 'imágenes:', len(set(imgs.values())))
