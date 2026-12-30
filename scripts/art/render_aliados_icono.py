"""Retrato de un aliado para el icono de su hechizo, a partir de su propio GLB.

blender -b -P scripts/art/render_aliados_icono.py -- <carpeta de salida>
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

RAIZ = Path(__file__).parents[2]
SALIDA = Path(sys.argv[-1])
# hechizo: (modelo, giro de la cámara, altura de la cámara, porción de alto que entra)
ALIADOS = {
    'call_diablico': ('diablico_sucio', -62, 0.08, 1.0),
    'call_crab': ('cangrejo', -90, 1.3, 1.0),
    'call_heron': ('garza', -40, 0.1, 1.0),
}
for hechizo, (modelo, giro, alto, parte) in ALIADOS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(RAIZ / f'assets/models/{modelo}.glb'))
    e = bpy.context.scene
    # Su pose de reposo: las piezas de algunos modelos solo encajan con la animación puesta.
    for o in e.objects:
        if o.type == 'ARMATURE' and o.animation_data:
            pose = next((a for a in bpy.data.actions if a.name.startswith('Reposo')), None)
            if pose:
                for t in list(o.animation_data.nla_tracks):
                    o.animation_data.nla_tracks.remove(t)
                o.animation_data.action = pose
                o.animation_data.action_slot = pose.slots[0]
    e.frame_set(2)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in e.objects:
        # Las formas de los huesos que añade el importador no son del modelo.
        if o.type != 'MESH' or o.name.startswith('Icosphere'):
            if o.type == 'MESH':
                o.hide_render = True
            continue
        ev = o.evaluated_get(dg)
        pts += [ev.matrix_world @ v.co for v in ev.to_mesh().vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    c = (lo + hi) / 2
    a = math.radians(giro)
    # Los modelos miran a −Y al importarlos.
    d = Vector((math.cos(a), math.sin(a), alto)).normalized()
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    e.collection.objects.link(cam)
    cam.location = c + d * 10
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO'
    bpy.context.view_layer.update()
    inv = cam.matrix_world.inverted()
    l = [inv @ p for p in pts]
    w = max(p.x for p in l) - min(p.x for p in l)
    h = max(p.y for p in l) - min(p.y for p in l)
    cam.location += cam.matrix_world.to_3x3() @ Vector(
        ((max(p.x for p in l) + min(p.x for p in l)) / 2, (max(p.y for p in l) + min(p.y for p in l)) / 2, 0)
    )
    cam.data.ortho_scale = max(w, h) * parte * 1.04
    e.camera = cam
    for dir_, fuerza, col in (((1, 0.6, 1.2), 4.5, (1, 0.94, 0.85)), ((-0.6, -1, 0.7), 3.0, (0.6, 0.8, 1)), ((1, -1, 0.2), 1.2, (1, 1, 1))):
        s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN'))
        s.data.energy = fuerza
        s.data.color = col
        s.rotation_euler = (-Vector(dir_)).to_track_quat('-Z', 'Y').to_euler()
        e.collection.objects.link(s)
    e.render.film_transparent = True
    e.render.resolution_x = e.render.resolution_y = 768
    e.view_settings.view_transform = 'Standard'
    e.render.filepath = str(SALIDA / f'{hechizo}.png')
    bpy.ops.render.render(write_still=True)
