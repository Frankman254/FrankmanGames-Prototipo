"""Valida los GLB de scripts/blender/animales_cc0.py: montura_caballo, montura_mula, montura_tapir y
lobo_espiritual (contrato de src/render/mountView.ts y de la plantilla `lobo_espiritual`).

  Blender -b --factory-startup --python scripts/blender/validar_animales_cc0.py
Sale con código 1 si algo falla.
"""
import os
import sys

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
CASOS = {
    # archivo: (clips obligatorios, materiales permitidos, altura min–max en m, máx. triángulos, rider_root)
    "montura_caballo": ({"Reposo", "walk", "Trotar"}, {"montura_cuerpo"}, (1.6, 1.9), 18000, True),
    "montura_mula": ({"Reposo", "walk", "Trotar"}, {"montura_cuerpo"}, (1.4, 1.7), 18000, True),
    "montura_tapir": ({"Reposo", "walk", "Trotar"}, {"montura_cuerpo"}, (1.0, 1.4), 18000, True),
    "lobo_espiritual": ({"Reposo", "Correr", "Atacar", "Golpeado", "Morir", "Aullar", "Esquivar"},
                        {"skin", "cloth", "hair", "trim", "gear", "brillo_gear", "brillo_trim"}, (0.85, 1.05), 4000, False),
}

fallos = []
for nombre, (clips, mats, (hmin, hmax), tmax, rider) in CASOS.items():
    path = os.path.join(ROOT, "assets", "models", f"{nombre}.glb")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    mallas = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Icosphere")]
    tris, zs, usados = 0, [], set()
    for o in mallas:
        ev = o.evaluated_get(dg)
        tris += sum(len(p.vertices) - 2 for p in ev.data.polygons)
        zs += [(ev.matrix_world @ v.co).z for v in ev.data.vertices]
        usados |= {m.name.split(".")[0] for m in o.data.materials if m}
    alto = max(zs) - min(zs)
    tiene = {a.name for a in bpy.data.actions}
    faltan = clips - tiene
    sobran = usados - mats
    hay_rider = any(o.name == "rider_root" for o in bpy.data.objects)
    res = []
    if faltan:
        res.append(f"faltan clips {sorted(faltan)}")
    if sobran:
        res.append(f"materiales fuera de contrato {sorted(sobran)}")
    if not hmin <= alto <= hmax:
        res.append(f"alto {alto:.2f} m fuera de {hmin}–{hmax}")
    if tris > tmax:
        res.append(f"{tris} triángulos > {tmax}")
    if rider and not hay_rider:
        res.append("sin rider_root")
    if not any(o.type == "ARMATURE" for o in bpy.data.objects):
        res.append("sin esqueleto")
    print(f"{'OK ' if not res else 'MAL'} {nombre}: {tris} tris, alto {alto:.2f} m, mats {sorted(usados)}, clips {sorted(tiene & clips)}"
          + ("" if not res else " — " + "; ".join(res)))
    fallos += [f"{nombre}: {r}" for r in res]

if fallos:
    print("VALIDAR_ANIMALES_CC0 FALLA", fallos)
    sys.exit(1)
print("VALIDAR_ANIMALES_CC0 OK")
