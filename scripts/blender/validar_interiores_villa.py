# Valida la iglesia y el castillo por dentro (INTERIORES-01): presupuesto, materiales, UV donde hay
# textura, medidas de la sala (iguales a src/world/interioresVilla.ts) y que haya suelo en z = 0.
#   Blender -b --factory-startup --python scripts/blender/validar_interiores_villa.py
import os
import sys

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SALAS = {'iglesia_interior.glb': (16, 25), 'castillo_interior.glb': (44, 24)}
MAX_TRI, MAX_BYTES, MAX_MAT, MURO = 60000, 4_000_000, 24, 2.0
mal = False
for nombre, (ancho, fondo) in SALAS.items():
    ruta = os.path.join(ROOT, 'assets', 'models', nombre)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=ruta)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    mats = {m.name for o in meshes for m in o.data.materials if m}
    fails = []
    if tris > MAX_TRI:
        fails.append(f'triángulos {tris} > {MAX_TRI}')
    if os.path.getsize(ruta) > MAX_BYTES:
        fails.append(f'peso {os.path.getsize(ruta)} > {MAX_BYTES}')
    if len(mats) > MAX_MAT:
        fails.append(f'materiales {len(mats)} > {MAX_MAT}')
    for eje, largo in (('x', ancho), ('y', fondo)):
        v = [getattr(p, eje) for p in pts]
        cubre = max(v) - min(v)
        if cubre < largo - 0.1 or cubre > largo + 2 * MURO:
            fails.append(f'{eje} mide {cubre:.2f} m y la sala {largo}')
    if not any(abs(p.z) < 1e-3 for p in pts):
        fails.append('no hay suelo en z = 0')
    for o in meshes:
        con_textura = any(n.type == 'TEX_IMAGE' for m in o.data.materials if m for n in m.node_tree.nodes)
        if con_textura and not o.data.uv_layers:
            fails.append(f'{o.name}: con textura y sin UV')
    mal = mal or bool(fails)
    print('INTERIOR', nombre, tris, 'tri', len(mats), 'materiales', 'FALLA: ' + '; '.join(fails) if fails else 'OK')
sys.exit(1 if mal else 0)
