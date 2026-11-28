# Valida los héroes de scripts/blender/heroe_hombre.py: hombre (PJ-H01, heroes_h/) y mujer con
# cabeza anime (PJ-H04, heroes_m/, `--sexo m --anime`).
#   Blender -b --factory-startup -P scripts/blender/validar_heroe_hombre.py
# Sale con código 1 si algún GLB incumple: triángulos, tamaño, ranuras de tinte, piel que
# asome bajo el cuello por detrás, peinados por debajo de la coronilla o piel sin neutralizar.
import os
import re
import sys

import bpy
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAX_TRI = 19000
# carpeta → (MB máximos, piezas obligatorias). La cabeza anime es una sola Cara_0 (el motor la
# usa para cualquier variante).
CARPETAS = {
    'heroes_h': (5.0, {'Cara_0', 'Ropa', 'Ropa2', 'Botas', 'Ojos', 'Ceja_natural', 'Pelo_short',
                       'Pelo_long'}),
    'heroes_m': (5.0, {'Cara_0', 'Ropa', 'Botas', 'Pelo_short',
                       'Pelo_long', 'Pelo_bun'}),
}
RANURAS = {'skin', 'hair', 'cloth', 'trim', 'gear', 'eyes', 'iris', 'pupila', 'rostro'}

fallos = []


def mal(clase, msg):
    fallos.append(f'{clase}: {msg}')


def revisar(path, MAX_MB, PIEZAS):
    clase = os.path.splitext(os.path.basename(path))[0]
    mb = os.path.getsize(path) / 1e6
    if mb > MAX_MB:
        mal(clase, f'{mb:.1f} MB > {MAX_MB}')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    mallas = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    nombres = {re.sub(r'\.\d+$', '', n) for n in mallas}
    for p in PIEZAS - nombres:
        mal(clase, f'falta la pieza {p}')
    tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in mallas.values()
              if not re.fullmatch(r'(Cara_[1-9]|Pelo_(long|bun)|Ceja_(thick|thin|arched)|Capucha)', o.name))
    if tri > MAX_TRI:
        mal(clase, f'{tri} triángulos visibles > {MAX_TRI}')
    for m in bpy.data.materials:
        slot = re.sub(r'\.\d+$', '', m.name.split(':')[-1])
        if slot not in RANURAS:
            mal(clase, f'material sin ranura conocida: {m.name}')
    # Piel neutra: el motor multiplica la textura por el tono elegido.
    for m in bpy.data.materials:
        if re.sub(r'\.\d+$', '', m.name.split(':')[-1]) != 'skin' or not m.use_nodes:
            continue
        for nd in m.node_tree.nodes:
            if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0]:
                a = np.array(nd.image.pixels[:]).reshape(-1, 4)[:, :3]
                media = a.mean(0)
                if media.min() < 0.7 or media.max() - media.min() > 0.05:
                    mal(clase, f'piel no neutra en {m.name}: {media.round(2)}')
    bpy.context.view_layer.update()
    cara = mallas.get('Cara_0')
    if cara:
        pts = [cara.matrix_world @ v.co for v in cara.data.vertices]
        tope = max(p.z for p in pts)
        zmin = min(p.z for p in pts)
        atras = [p for p in pts if p.z < zmin + 0.07 and p.y > 0.08]
        if atras:
            mal(clase, f'{len(atras)} vértices de piel asoman por la nuca')
        for corte in ('Pelo_short', 'Pelo_long', 'Pelo_bun'):
            o = mallas.get(corte)
            if o and max((o.matrix_world @ v.co).z for v in o.data.vertices) < tope:
                mal(clase, f'{corte} queda bajo la coronilla')
    print(f'VALIDAR {clase}: {tri} tri, {mb:.1f} MB')


for carpeta, (mb, piezas) in CARPETAS.items():
    d = os.path.join(RAIZ, 'assets', 'models', carpeta)
    for f in sorted(os.listdir(d)):
        if f.endswith('.glb'):
            revisar(os.path.join(d, f), mb, piezas)
for x in fallos:
    print('FALLO', x)
print('VALIDAR', 'OK' if not fallos else f'{len(fallos)} fallos')
sys.exit(1 if fallos else 0)
