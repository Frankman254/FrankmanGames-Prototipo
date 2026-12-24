# Valida assets/models/templo_practica_interior.glb (SACO-01): presupuesto, UV y texturas, medidas de la
# sala (28 × 26 m más el grueso de los muros), y que el suelo quede en z = 0.
#   Blender -b --factory-startup --python scripts/blender/validar_templo_practica.py
import os
import sys

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FILE = os.path.join(ROOT, 'assets', 'models', 'templo_practica_interior.glb')
MAX_TRI, MAX_BYTES, MAX_MAT = 20000, 1_600_000, 14
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=FILE)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
fails = []
tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
mats = {m.name for o in meshes for m in o.data.materials if m}
if tris > MAX_TRI:
    fails.append(f'triángulos {tris} > {MAX_TRI}')
if os.path.getsize(FILE) > MAX_BYTES:
    fails.append(f'peso {os.path.getsize(FILE)} > {MAX_BYTES}')
if len(mats) > MAX_MAT:
    fails.append(f'materiales {len(mats)} > {MAX_MAT}')
for eje, a, b in (('x', -1.3, 29.3), ('y', -1.0, 27.1)):
    v = [getattr(p, eje) for p in pts]
    if min(v) < a or max(v) > b:
        fails.append(f'{eje} de {min(v):.2f} a {max(v):.2f}, fuera de {a}…{b}')
suelo = [o for o in meshes if o.name.startswith(('suelo', 'arena'))]
if len(suelo) != 2 or any(abs((o.matrix_world @ v.co).z) > 1e-3 for o in suelo for v in o.data.vertices):
    fails.append('el suelo y la arena deben ser planos en z = 0')
for o in meshes:
    con_textura = any(n.type == 'TEX_IMAGE' for m in o.data.materials if m for n in m.node_tree.nodes)
    if con_textura and not o.data.uv_layers:
        fails.append(f'{o.name}: con textura y sin UV')
print('TEMPLO', tris, 'tri', len(mats), 'materiales', 'FALLA: ' + '; '.join(fails) if fails else 'OK')
sys.exit(1 if fails else 0)
