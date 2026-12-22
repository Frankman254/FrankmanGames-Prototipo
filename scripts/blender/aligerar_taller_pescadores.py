"""CDX-PN1-03: aligera el taller de pescadores de Codex por debajo del tope de estructuras (50 000 triángulos).

Abre el editable de Codex (`arte/blender/taller_pescadores/<modelo>.blend`), pone un Decimate (colapso) en las
piezas más densas y exporta el GLB con los mismos ajustes que la entrega (`work/codex-cdxpn1-03/modelar.py`),
aplicando el modificador. Los nombres de nodo (mesas, anclajes, puerta, letrero) no cambian. El .blend no se guarda.

Uso: Blender -b arte/blender/taller_pescadores/<modelo>.blend --python scripts/blender/aligerar_taller_pescadores.py
"""
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
# Proporción de triángulos que se conserva por pieza; las demás quedan como las dejó Codex.
RATIOS = {
    'taller_pescadores_iguanera_exterior': {'cubierta': 0.45, 'utileria_porche': 0.6},
    'taller_pescadores_iguanera_interior': {
        'mesa_redes_modelo': 0.7,
        'mesa_clasificacion_modelo': 0.7,
        'mesa_preparacion_modelo': 0.7,
        'utileria_interior': 0.7,
    },
}
LIMIT = 50_000

name = Path(bpy.data.filepath).stem
ratios = RATIOS[name]
objs = [o for o in bpy.context.scene.objects if o.type in {'MESH', 'EMPTY'}]
for o in objs:
    r = ratios.get(o.name)
    if r and o.type == 'MESH':
        m = o.modifiers.new('aligerar', 'DECIMATE')
        m.decimate_type = 'COLLAPSE'
        m.ratio = r
        m.use_collapse_triangulate = True

dg = bpy.context.evaluated_depsgraph_get()
tris = 0
for o in objs:
    if o.type != 'MESH':
        continue
    me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    tris += len(me.loop_triangles)
    o.evaluated_get(dg).to_mesh_clear()
print(f'ALIGERAR {name}: {tris} triángulos')
if tris > LIMIT:
    sys.exit(f'{name}: {tris} > {LIMIT}')

bpy.ops.object.select_all(action='DESELECT')
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
out = ROOT / 'assets' / 'models' / f'{name}.glb'
bpy.ops.export_scene.gltf(
    filepath=str(out), export_format='GLB', use_selection=True, export_apply=True,
    export_animations=False, export_yup=True,
)
print(f'ALIGERAR escrito {out}')
