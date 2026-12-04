# Fábrica de assets (ASSET-FACTORY-01): pasos sueltos del pipeline, repetibles uno a uno.
# Sirve igual para un modelo hecho en Blender, uno descargado (CC0) o uno generado por IA:
# todos entran como .glb/.gltf/.fbx/.obj y salen como .glb validado con su lámina.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup --python scripts/blender/fabrica.py -- laminas <modelo> <carpeta> [--ref img.png] [--clip nombre] [--frame N] [--nodo obj_x]
#   $B -b --factory-startup --python scripts/blender/fabrica.py -- limpiar <entrada> <salida.glb>
#   $B -b --factory-startup --python scripts/blender/fabrica.py -- lod <entrada.glb> <carpeta> [--ratios 0.5,0.25]
#   $B -b --factory-startup --python scripts/blender/fabrica.py -- validar <modelo.glb> --familia <familia>
#
# laminas: frente, perfil, espalda, tres cuartos y primer plano de la cabeza con la misma luz
#   y cámara para todos los modelos, más una hoja con la referencia al lado (paso 17).
# limpiar: une vértices duplicados, quita sueltos, recalcula normales y aplica escala (pasos 6 y 14).
# lod: copias reducidas con Decimate que conservan esqueleto y pesos (paso 13).
# validar: compara triángulos, huesos, materiales y texturas con el presupuesto de su familia
#   en data/art/fabrica.json (paso 16). Sale con código 1 si se pasa.
# Escribe un JSON con lo medido junto a cada salida. No toca assets/ ni data/: decide quien integra.
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SIZE = 512


def args():
    a = sys.argv[sys.argv.index('--') + 1:]
    pos, opt = [], {}
    i = 0
    while i < len(a):
        if a[i].startswith('--'):
            opt[a[i][2:]] = a[i + 1]
            i += 2
        else:
            pos.append(a[i])
            i += 1
    return pos, opt


def importar(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext = os.path.splitext(path)[1].lower()
    if ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == '.fbx':
        bpy.ops.import_scene.fbx(filepath=path)
    elif ext == '.obj':
        bpy.ops.wm.obj_import(filepath=path)
    else:
        raise SystemExit(f'formato no admitido: {ext}')
    # El importador de glTF de Blender 5 crea una esfera como forma de hueso: no es del modelo
    # y, si se queda, infla la caja de encuadre de las láminas.
    formas = {pb.custom_shape for o in bpy.context.scene.objects if o.type == 'ARMATURE'
              for pb in o.pose.bones if pb.custom_shape}
    for f in formas:
        bpy.data.objects.remove(f)
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def medir():
    deps = bpy.context.evaluated_depsgraph_get()
    tris = verts = prims = 0
    mats, imgs = set(), {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        m = o.evaluated_get(deps).to_mesh()
        m.calc_loop_triangles()
        tris += len(m.loop_triangles)
        verts += len(m.vertices)
        # Primitivas = pares malla-material que llegan al GLB ≈ draw calls por copia.
        prims += max(1, len({p.material_index for p in m.polygons}))
        o.evaluated_get(deps).to_mesh_clear()
        for s in o.material_slots:
            if s.material:
                mats.add(s.material.name)
                if s.material.node_tree:
                    for n in s.material.node_tree.nodes:
                        if n.type == 'TEX_IMAGE' and n.image:
                            imgs[n.image.name] = list(n.image.size)
    arms = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    return {
        'triangles': tris,
        'vertices': verts,
        'materials': len(mats),
        'primitives': prims,
        'textures': imgs,
        'bones': max((len(a.data.bones) for a in arms), default=0),
        'clips': sorted(a.name for a in bpy.data.actions),
    }


def caja(objs):
    deps = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        e = o.evaluated_get(deps)
        pts += [e.matrix_world @ Vector(c) for c in e.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def posar(opt):
    """Deja el modelo en un fotograma de un clip (por defecto el de reposo, si lo hay)."""
    arms = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    if not arms:
        return
    clip = opt.get('clip')
    if clip is None:
        for a in bpy.data.actions:
            if 'idle' in a.name.lower() or 'reposo' in a.name.lower():
                clip = a.name
                break
    act = bpy.data.actions.get(clip) if clip else None
    for arm in arms:
        if arm.animation_data is None:
            arm.animation_data_create()
        if act is not None:
            arm.animation_data.action = act
            # Blender 4.4+: la acción por capas necesita su ranura.
            if hasattr(arm.animation_data, 'action_slot') and getattr(act, 'slots', None):
                arm.animation_data.action_slot = act.slots[0]
        else:
            arm.animation_data.action = None
            for pb in arm.pose.bones:
                pb.matrix_basis.identity()
    bpy.context.scene.frame_set(int(opt.get('frame', 1)))


def escena_foto():
    scene = bpy.context.scene
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            pass
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('fab_cielo')
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.62, 0.66, 0.70, 1)
    bg.inputs[1].default_value = 0.9
    scene.world = w
    # Luz clave, relleno y contraluz fijos: la misma para todos los modelos.
    for name, energy, rot in (('fab_clave', 3.5, (50, 0, 35)), ('fab_relleno', 1.2, (70, 0, -130)), ('fab_contra', 2.0, (120, 0, 180))):
        l = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        l.data.energy = energy
        l.rotation_euler = tuple(math.radians(v) for v in rot)
        scene.collection.objects.link(l)
    cam = bpy.data.objects.new('fab_cam', bpy.data.cameras.new('fab_cam'))
    cam.data.lens = 70
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def adelante(objs):
    """Dirección a la que mira el modelo: glTF importa con -Y o +Y según la convención.
    Los modelos del juego miran a -Y en Blender (convención +Z glTF); se respeta."""
    return Vector((0, -1, 0))


def foto(cam, target, size, direction, path, lens=70):
    cam.data.lens = lens
    fov = 2 * math.atan(18 / lens)
    dist = (size * 0.5) / math.tan(fov / 2) * 0.9
    cam.location = target + direction.normalized() * dist
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = dist * 10
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path


def leer_png(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(img)
    return px


def ajustar(px, size):
    h, w = px.shape[:2]
    s = size / max(w, h)
    nw, nh = max(1, int(w * s)), max(1, int(h * s))
    ys = (np.arange(nh) / s).astype(int).clip(0, h - 1)
    xs = (np.arange(nw) / s).astype(int).clip(0, w - 1)
    out = np.ones((size, size, 4), dtype=np.float32) * np.array([0.12, 0.12, 0.13, 1], dtype=np.float32)
    oy, ox = (size - nh) // 2, (size - nw) // 2
    out[oy:oy + nh, ox:ox + nw] = px[ys][:, xs]
    out[..., 3] = 1
    return out


def guardar_png(px, path):
    h, w = px.shape[:2]
    img = bpy.data.images.new('fab_hoja', w, h, alpha=True)
    img.pixels[:] = px.ravel()
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def cabeza(objs, lo, hi):
    """Centro y tamaño del primer plano: el hueso de cabeza si existe; si no, el 18 % superior."""
    for arm in (o for o in bpy.context.scene.objects if o.type == 'ARMATURE'):
        for pb in arm.pose.bones:
            n = pb.name.lower()
            if n in ('head', 'cabeza') or n.endswith('head') or n.endswith('.head') or 'head' == n.split('_')[-1]:
                c = arm.matrix_world @ ((pb.head + pb.tail) / 2)
                return c, max(0.22, (hi.z - lo.z) * 0.2)
    h = hi.z - lo.z
    return Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z - h * 0.09)), h * 0.22


def laminas(pos, opt):
    src, out = pos[0], pos[1]
    os.makedirs(out, exist_ok=True)
    objs = importar(src)
    if opt.get('nodo'):
        # Una pieza de un catálogo (p. ej. un arma de equipo.glb): se borra el resto.
        keep = [o for o in objs if o.name == opt['nodo'] or o.name.startswith(opt['nodo'] + '.')]
        if not keep:
            raise SystemExit(f"no hay nodo {opt['nodo']}")
        for o in list(bpy.context.scene.objects):
            if o not in keep and o.type == 'MESH':
                bpy.data.objects.remove(o)
        for o in keep:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
        objs = keep
    posar(opt)
    lo, hi = caja(objs)
    center = (lo + hi) / 2
    size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
    cam = escena_foto()
    f = adelante(objs)
    side = Vector((f.y, -f.x, 0))
    up = Vector((0, 0, 0.18))
    vistas = {
        'frente': f + up,
        'perfil': side + up,
        'espalda': -f + up,
        'tres_cuartos': (f + side * 0.8).normalized() + Vector((0, 0, 0.35)),
    }
    shots = []
    for name, d in vistas.items():
        shots.append((name, foto(cam, center, size, d, os.path.join(out, f'{name}.png'))))
    hc, hs = cabeza(objs, lo, hi)
    shots.append(('cabeza', foto(cam, hc, hs, f + Vector((0, 0, 0.05)), os.path.join(out, 'cabeza.png'), lens=85)))
    tiles = [leer_png(p) for _, p in shots]
    if opt.get('ref') and os.path.exists(opt['ref']):
        tiles.insert(0, ajustar(leer_png(opt['ref']), SIZE))
    sheet = np.concatenate(tiles, axis=1)
    sheet_path = os.path.join(out, 'hoja.png')
    guardar_png(sheet, sheet_path)
    m = medir()
    m.update({'source': os.path.relpath(src, ROOT) if src.startswith(ROOT) else src, 'size_m': [round(v, 3) for v in (hi - lo)], 'views': [n for n, _ in shots], 'reference': opt.get('ref')})
    with open(os.path.join(out, 'medida.json'), 'w') as fh:
        json.dump(m, fh, ensure_ascii=False, indent=1)
    print('FABRICA laminas', sheet_path, json.dumps({k: m[k] for k in ('triangles', 'bones', 'materials')}))


def exportar(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_skins=True, export_morph=True, export_apply=False, export_yup=True)


def limpiar(pos, opt):
    src, dst = pos[0], pos[1]
    objs = importar(src)
    before = medir()
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for s in bpy.context.selected_objects:
            s.select_set(False)
        o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=float(opt.get('umbral', 0.0001)))
        bpy.ops.mesh.delete_loose()
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    # Escala aplicada sólo a mallas sin esqueleto: aplicarla bajo una armadura rompe las poses.
    for o in objs:
        if not o.find_armature() and o.parent is None:
            for s in bpy.context.selected_objects:
                s.select_set(False)
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    after = medir()
    exportar(dst)
    rep = {'before': before, 'after': after}
    with open(os.path.splitext(dst)[0] + '.limpiar.json', 'w') as fh:
        json.dump(rep, fh, ensure_ascii=False, indent=1)
    print('FABRICA limpiar', dst, before['triangles'], '→', after['triangles'])


def lod(pos, opt):
    src, out = pos[0], pos[1]
    ratios = [float(r) for r in opt.get('ratios', '0.5,0.25').split(',')]
    base = os.path.splitext(os.path.basename(src))[0]
    os.makedirs(out, exist_ok=True)
    rep = {}
    for i, r in enumerate(ratios, start=1):
        objs = importar(src)
        for o in objs:
            # Decimate antes que la armadura: el modificador de esqueleto sigue deformando la malla reducida.
            md = o.modifiers.new('fab_lod', 'DECIMATE')
            md.ratio = r
            md.use_collapse_triangulate = True
            while o.modifiers.find('fab_lod') > 0:
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_move_up(modifier='fab_lod')
            bpy.context.view_layer.objects.active = o
            # Con shape keys no se puede aplicar un modificador: se conservan y se reduce sin ellas.
            if o.data.shape_keys is None:
                bpy.ops.object.modifier_apply(modifier='fab_lod')
        m = medir()
        dst = os.path.join(out, f'{base}_lod{i}.glb')
        exportar(dst)
        rep[f'lod{i}'] = {'ratio': r, 'file': dst, **{k: m[k] for k in ('triangles', 'bones', 'clips')}}
        print('FABRICA lod', dst, m['triangles'])
    with open(os.path.join(out, f'{base}.lod.json'), 'w') as fh:
        json.dump(rep, fh, ensure_ascii=False, indent=1)


def validar(pos, opt):
    src = pos[0]
    fam = opt.get('familia')
    cfg = json.load(open(os.path.join(ROOT, 'data', 'art', 'fabrica.json')))
    if fam not in cfg['familias']:
        raise SystemExit(f'familia desconocida: {fam}; hay {sorted(cfg["familias"])}')
    b = cfg['familias'][fam]
    importar(src)
    m = medir()
    fallos = []
    if m['triangles'] > b['triangulos']:
        fallos.append(f"triángulos {m['triangles']} > {b['triangulos']}")
    if m['primitives'] > b['primitivas']:
        fallos.append(f"primitivas {m['primitives']} > {b['primitivas']}")
    if m['bones'] > b['huesos']:
        fallos.append(f"huesos {m['bones']} > {b['huesos']}")
    if m['materials'] > b['materiales']:
        fallos.append(f"materiales {m['materials']} > {b['materiales']}")
    for name, (w, h) in m['textures'].items():
        if max(w, h) > b['texturaMax']:
            fallos.append(f'textura {name} {w}×{h} > {b["texturaMax"]}')
    falta = [c for c in b.get('clips', []) if not any(c.lower() in k.lower() for k in m['clips'])]
    if falta:
        fallos.append('sin clips: ' + ', '.join(falta))
    print('FABRICA validar', src, fam, 'OK' if not fallos else 'FALLA', json.dumps({k: m[k] for k in ('triangles', 'primitives', 'bones', 'materials')}))
    for f in fallos:
        print('  -', f)
    sys.exit(1 if fallos else 0)


PASOS = {'laminas': laminas, 'limpiar': limpiar, 'lod': lod, 'validar': validar}

if __name__ == '__main__':
    p, o = args()
    if not p or p[0] not in PASOS:
        raise SystemExit(f'paso: {sorted(PASOS)}')
    PASOS[p[0]](p[1:], o)
