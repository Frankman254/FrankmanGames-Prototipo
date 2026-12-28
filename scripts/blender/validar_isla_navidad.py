"""Comprueba las piezas grandes de la isla de Navidad (isla_navidad.py) sobre el GLB final.

Uso: blender -b --factory-startup --python scripts/blender/validar_isla_navidad.py
"""
import os
import sys

import bpy

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
# pieza: (tope de triángulos, alto mínimo, alto máximo)
PIEZAS = {
    'isla_taller': (5000, 4, 7), 'isla_tren': (6000, .8, 2.5), 'isla_baston': (2000, 3, 4.5),
    'isla_regalos': (4000, 1, 4), 'isla_gran_pino': (9000, 14, 18), 'isla_bola': (2500, 2.5, 4),
    'isla_estrella': (400, 3, 4.5), 'isla_espejo': (1500, 3, 5), 'isla_arco_hielo': (1200, 5, 7.5),
    'isla_candelabro': (2000, 2.5, 4.5), 'isla_cristales': (800, 1, 4), 'isla_chiva': (6500, 3, 5),
    'isla_tarima': (4000, 3, 5), 'isla_pena': (800, 3, 5.5), 'isla_palma': (1800, 4, 6.5),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(RAIZ, 'assets', 'models', 'isla_navidad.glb'))
fallos = []
for nombre, (tope, bajo, alto) in PIEZAS.items():
    raiz = bpy.data.objects.get(nombre)
    if raiz is None:
        fallos.append(f'{nombre}: falta')
        continue
    mallas = [o for o in (raiz, *raiz.children_recursive) if o.type == 'MESH']
    tris, zs = 0, []
    for o in mallas:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        zs += [(o.matrix_world @ v.co).z - raiz.matrix_world.translation.z for v in o.data.vertices]
    if not zs:
        fallos.append(f'{nombre}: sin malla')
        continue
    if tris > tope:
        fallos.append(f'{nombre}: {tris} triángulos (tope {tope})')
    if not bajo <= max(zs) <= alto:
        fallos.append(f'{nombre}: mide {max(zs):.2f} m')
    if abs(min(zs)) > .7:  # las piezas se hincan un poco en la nieve
        fallos.append(f'{nombre}: no apoya en el suelo ({min(zs):.2f})')
print('VALIDADOR', 'OK' if not fallos else 'FALLA: ' + '; '.join(fallos))
sys.exit(1 if fallos else 0)
