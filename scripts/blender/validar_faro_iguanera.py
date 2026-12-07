# Valida assets/models/faro_iguanera.glb (CDX-BLENDER-01, faro viejo de Iguanera).
# blender --background --python scripts/blender/validar_faro_iguanera.py
# Comprueba el nodo único, el presupuesto, los dos materiales, el apoyo en el suelo,
# la altura de 9,5 m y que la huella coincide con la de data/ambient.json.
import json
import os

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(bpy.path.abspath(__file__)), '..', '..'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'faro_iguanera.glb'))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert [o.name for o in meshes] == ['faro_iguanera'], [o.name for o in meshes]
obj = meshes[0]
obj.data.calc_loop_triangles()
tris = len(obj.data.loop_triangles)
assert tris <= 5000, f'{tris} triángulos (tope 5000)'
assert len(obj.data.materials) == 2, f'{len(obj.data.materials)} materiales'
zs = [(obj.matrix_world @ v.co).z for v in obj.data.vertices]
xs = [(obj.matrix_world @ v.co).x for v in obj.data.vertices]
ys = [(obj.matrix_world @ v.co).y for v in obj.data.vertices]
assert abs(min(zs)) < 1e-3, f'no apoya en el suelo: {min(zs)}'
assert abs(max(zs) - 9.5) < 0.05, f'alto {max(zs)}'
with open(os.path.join(ROOT, 'data', 'ambient.json'), encoding='utf-8') as f:
    piece = json.load(f)['pieces']['faro_iguanera']
w, d = max(xs) - min(xs), max(ys) - min(ys)
assert abs(w - piece['w']) < 0.05 and abs(d - piece['d']) < 0.05, f'huella {w:.3f}×{d:.3f} frente a {piece}'
print(f'VALIDAR OK faro_iguanera: {tris} triángulos, {w:.2f}×{d:.2f}×{max(zs):.2f} m')
