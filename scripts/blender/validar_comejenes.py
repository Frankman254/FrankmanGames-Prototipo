# Valida los modelos de la rebanada hechos con fg_bicho.py (REB-17, creador 2026-12-04):
# los cuatro comejenes y, con `-- duendes`, los tres duendes. Comprueba los cinco clips, el presupuesto
# de data/art/fabrica.json (criatura o jefe), UV, pesos, materiales por ranura de paleta, la altura
# prevista y que la malla apoye en el suelo (z mínima cerca de 0) en cada clip.
#   Blender -b --factory-startup --python scripts/blender/validar_comejenes.py [-- comejenes|duendes|practica]
import json
import os
import sys

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FAB = json.load(open(os.path.join(ROOT, 'data', 'art', 'fabrica.json'), encoding='utf-8'))
CLIPS = {'Reposo', 'Caminar', 'Atacar', 'Golpeado', 'Morir'}
SLOTS = {'skin', 'cloth', 'trim', 'hair', 'gear'}
# id: (familia de presupuesto, altura mínima, altura máxima en metros)
GRUPOS = {
    'comejenes': {
        'comejen_raso': ('criatura', 0.25, 0.45),
        'comejen_soldado': ('criatura', 0.30, 0.55),
        'comejen_nido': ('criatura', 1.0, 1.35),
        'comejenal_mayor': ('jefe', 2.3, 3.2),
    },
    'duendes': {
        'duende_tirapiedras_reb17': ('criatura', 0.75, 1.05),
        'duende_escondedor': ('criatura', 0.70, 1.00),
        'duende_ladron': ('criatura', 0.72, 1.02),
    },
    # SACO-01: el saco del templo de práctica.
    'practica': {'saco_practica': ('criatura', 1.7, 2.0)},
}
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
grupo = args[0] if args else 'comejenes'


def presupuesto(fam):
    f = FAB['familias'][fam]
    return f.get('triangulos'), f.get('huesos'), f.get('primitivas')


fallos_total = 0
for nombre, (fam, hmin, hmax) in GRUPOS[grupo].items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # fg_bicho anima a 30 fps; a los 24 por defecto el importador remuestrea las muestras y el
    # giro de Morir parece atravesar el suelo entre ellas, cosa que no pasa en el juego.
    bpy.context.scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', f'{nombre}.glb'))
    objs = bpy.context.scene.objects
    arm = next(o for o in objs if o.type == 'ARMATURE')
    mesh = next(o for o in objs if o.type == 'MESH')
    actions = {a.name for a in bpy.data.actions}
    fails = []
    if actions != CLIPS:
        fails.append(f'clips {sorted(actions)} ≠ {sorted(CLIPS)}')
    tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    max_tri, max_bones, max_prim = presupuesto(fam)
    if max_prim and len(mesh.data.materials) > max_prim:
        fails.append(f'primitivas {len(mesh.data.materials)} > {max_prim} ({fam})')
    if max_tri and tris > max_tri:
        fails.append(f'triángulos {tris} > {max_tri} ({fam})')
    if max_bones and len(arm.data.bones) > max_bones:
        fails.append(f'huesos {len(arm.data.bones)} > {max_bones} ({fam})')
    if not mesh.data.uv_layers:
        fails.append('sin UV')
    if not mesh.data.color_attributes:
        fails.append('sin color por vértice')
    sin_peso = sum(1 for v in mesh.data.vertices if not any(g.weight > 0 for g in v.groups))
    if sin_peso:
        fails.append(f'{sin_peso} vértices sin peso')
    mats = {m.name.split('.')[0] for m in mesh.data.materials if m}
    if not (mats & SLOTS):
        fails.append(f'ningún material con ranura de paleta: {sorted(mats)}')

    arm.animation_data_create()
    for t in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(t)
    report = []
    for clip in sorted(CLIPS & actions):
        act = bpy.data.actions[clip]
        arm.animation_data.action = act
        if hasattr(arm.animation_data, 'action_slot') and act.slots:
            arm.animation_data.action_slot = act.slots[0]
        f0, f1 = (int(x) for x in act.frame_range)
        lo, hi = 1e9, -1e9
        for f in range(f0, f1 + 1):
            bpy.context.scene.frame_set(f)
            ev = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
            me = ev.to_mesh()
            zs = [(mesh.matrix_world @ v.co).z for v in me.vertices]
            ev.to_mesh_clear()
            lo, hi = min(lo, min(zs)), max(hi, max(zs))
        report.append(f'{clip}: {f1 - f0 + 1} fotogramas, z {lo:+.3f}…{hi:.2f}')
        if not (-0.05 <= lo <= 0.05):
            fails.append(f'{clip}: no apoya en el suelo (z mínima {lo:+.3f})')
        if clip == 'Reposo' and not (hmin <= hi <= hmax):
            fails.append(f'altura {hi:.2f} m fuera de {hmin}…{hmax}')
    print(f'VALIDACION {nombre}.glb ({fam})')
    print(f'  {tris} triángulos, {len(arm.data.bones)} huesos, materiales {sorted(mats)}')
    for r in report:
        print('  ' + r)
    print('  RESULTADO:', 'OK' if not fails else 'FALLA')
    for f in fails:
        print('  - ' + f)
    fallos_total += len(fails)
if fallos_total:
    raise SystemExit(1)
