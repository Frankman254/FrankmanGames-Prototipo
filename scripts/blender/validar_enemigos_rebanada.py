# Valida los enemigos que REB-20 (tanda 2) rehízo con color por vértice: bestia (sato),
# arquero y chamán. blender --background --python scripts/blender/validar_enemigos_rebanada.py
# Contrato: un esqueleto FG_*, una malla 'Cuerpo', los clips que mapea data/assets.json, los
# huesos que el juego usa como sockets, presupuesto de la familia `criatura` de
# data/art/fabrica.json, color por vértice con variación y apoyo en el suelo.
import json
import os

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(bpy.path.abspath(__file__)), '..', '..'))
BIPEDO = {'Reposo', 'Caminar', 'Correr', 'Rodar', 'Golpeado', 'Morir'}
SPECS = {
    'bestia': ('FG_Bestia', {'Reposo', 'Correr', 'Atacar', 'Aullar', 'Esquivar', 'Golpeado', 'Morir'}, set()),
    'arquero': ('FG_Arquero', BIPEDO | {'Disparar'}, {'handL', 'handR', 'footL', 'footR', 'head'}),
    'chaman': ('FG_Chaman', BIPEDO | {'Conjurar'}, {'handL', 'handR', 'footL', 'footR', 'head'}),
}
with open(os.path.join(ROOT, 'data', 'art', 'fabrica.json'), encoding='utf-8') as f:
    fabrica = json.load(f)
fam = fabrica['familias']['criatura']
TOPE_TRIS, TOPE_HUESOS, TOPE_PRIM = fam['triangulos'], fam['huesos'], fam['primitivas']

for model, (rig_prefix, clips, sockets) in SPECS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', f'{model}.glb'))
    arms = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.parent is not None]
    assert len(arms) == 1 and arms[0].name.startswith(rig_prefix), f'{model}: esqueleto inesperado'
    assert len(meshes) == 1 and meshes[0].name == 'Cuerpo', f'{model}: nodo Cuerpo ausente'
    body, arm = meshes[0], arms[0]
    faltan = clips - {a.name for a in bpy.data.actions}
    assert not faltan, f'{model}: clips ausentes {sorted(faltan)}'
    huesos = {b.name for b in arm.data.bones}
    assert sockets <= huesos, f'{model}: faltan huesos de socket {sorted(sockets - huesos)}'
    assert len(huesos) <= TOPE_HUESOS, f'{model}: {len(huesos)} huesos (tope {TOPE_HUESOS})'
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    assert tris <= TOPE_TRIS, f'{model}: {tris} triángulos (tope {TOPE_TRIS})'
    mats = [m for m in body.data.materials if m]
    assert len(mats) <= TOPE_PRIM, f'{model}: {len(mats)} materiales (tope {TOPE_PRIM})'
    assert any(m.name.split('.')[0] in ('skin', 'cloth') for m in mats), f'{model}: sin ranura de paleta'
    assert body.data.color_attributes, f'{model}: sin color por vértice'
    ca = body.data.color_attributes[0]
    lum = [0.3 * c.color[0] + 0.59 * c.color[1] + 0.11 * c.color[2] for c in ca.data]
    assert max(lum) - min(lum) > 0.15, f'{model}: color por vértice plano'
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    lo, hi = min(p.z for p in pts), max(p.z for p in pts)
    assert -0.04 <= lo <= 0.08, f'{model}: no apoya en el suelo ({lo:.3f})'
    assert 0.85 <= hi <= 3.5, f'{model}: altura inesperada ({hi:.3f})'
    print(f'{model}.glb válido: {tris} triángulos, {len(huesos)} huesos, {len(mats)} materiales, alto {hi:.2f}')
