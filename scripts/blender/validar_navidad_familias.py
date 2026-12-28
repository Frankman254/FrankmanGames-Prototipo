"""Comprueba las criaturas de la isla de Navidad (navidad_familias.py) sobre los GLB finales.

Uso: blender -b --factory-startup --python scripts/blender/validar_navidad_familias.py
"""
import os
import sys

import bpy

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BASE = {'Reposo', 'Caminar', 'Atacar', 'Golpeado', 'Morir'}
LANZA = BASE | {'Lanzar'}
CORRE = LANZA | {'Correr', 'Rodar'}
DANZA = CORRE | {'Danza_Reflejo', 'Danza_Brinco'}
# modelo: (clips, tope de triángulos, alto mínimo, alto máximo)
MODELOS = {
    'duende_nav_honda': (BASE, 14000, .8, 1.1),
    'duende_nav_monte': (BASE, 14000, .8, 1.1),
    'duende_nav_saco': (BASE, 14000, .8, 1.1),
    'don_cascabelon': (BASE, 14000, .8, 1.1),
    'regalito': (LANZA, 5000, .7, .95),
    'arbolito': (LANZA, 5000, 1.0, 1.3),
    'cubo_raspao': (LANZA, 5000, .9, 1.15),
    'bola_nieve': (LANZA, 5000, .55, .8),
    'pino_prendido': (LANZA, 14000, 3.5, 4.2),
    'espejito_escarcha': (LANZA, 5000, 1.0, 1.3),
    'vela_nochebuena': (LANZA, 5000, 1.15, 1.45),
    'muneco_montuno': (LANZA, 5000, 1.6, 2.0),
    'parrandero_tambor': (CORRE, 9000, 1.6, 1.9),
    'parrandero_acordeon': (CORRE, 9000, 1.6, 1.9),
    'papa_nico': (CORRE, 12000, 2.0, 2.4),
    'espejita_helada': (DANZA, 14000, 1.7, 2.0),
    'espeja_nochebuena': (DANZA, 22000, 1.8, 2.2),
}


def revisar(nombre, clips, tope, bajo, alto):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAIZ, 'assets', 'models', nombre + '.glb'))
    fallos = []
    esqueletos = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    if len(esqueletos) != 1:
        fallos.append(f'{len(esqueletos)} esqueletos')
    faltan = clips - {a.name for a in bpy.data.actions}
    if faltan:
        fallos.append(f'faltan clips {sorted(faltan)}')
    for o in esqueletos:
        o.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    # El importador añade una esfera para dibujar los huesos: solo cuentan las mallas con esqueleto.
    mallas = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
    tris = 0
    zs = []
    for o in mallas:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        zs += [(o.matrix_world @ v.co).z for v in o.data.vertices]
        if any(not v.groups for v in o.data.vertices):
            fallos.append(f'{o.name}: vértices sin hueso')
    if not zs:
        return fallos + ['sin malla']
    if tris > tope:
        fallos.append(f'{tris} triángulos (tope {tope})')
    if not -.06 <= min(zs) <= .10:
        fallos.append(f'no apoya: z mínima {min(zs):.3f}')
    if not bajo <= max(zs) <= alto:
        fallos.append(f'alto {max(zs):.2f}')
    print(f'{nombre}: {tris} triángulos, alto {max(zs):.2f}', 'OK' if not fallos else fallos)
    return fallos


malos = sum(1 for n, v in MODELOS.items() if revisar(n, *v))
print('RESULTADO:', 'OK' if not malos else f'{malos} con fallos')
sys.exit(1 if malos else 0)
