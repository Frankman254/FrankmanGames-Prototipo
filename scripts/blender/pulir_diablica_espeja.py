"""CDX-PJ-11: campana entallada, blusón, tocado y piel del cuello de los seis héroes."""

import argparse
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ajustar_diablica_espeja import (PREFIX, bone_head, export_gear, geometry, skirt,
                                    surface, tag, transferred, trims)
from ajustar_tocado_diablica import crown
from diablica_espejo import bind, rigid
from personajes_pulidos import ROOT, access, bone_rest, editable, glb, normal_field, smooth
from validar_ajuste_diablica_espeja import KEYS
from validar_muelle_iguanera import read

OUT = ROOT / 'work/codex-cdxpj11'
PJ10 = ROOT / 'work/codex-cdxpj10'
SET = ROOT / 'assets/models/sets/diablica_espeja'
PREVIEW = ROOT / 'work/codex-cdxpj04/vestidos'
NPC = ROOT / 'assets/models/diablica_espejo.glb'
GEAR_HEAD = PREFIX + 'head'
GEAR_CHEST = PREFIX + 'chest'


def match_skin(face):
    material = next(mat for mat in face.data.materials if mat.name.endswith(':rostro'))
    skin = next(mat for mat in face.data.materials if mat.name.endswith(':skin'))
    image = next(n.image for n in material.node_tree.nodes
                 if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name == 'sRGB')
    pixels = np.empty(len(image.pixels), dtype='f4')
    image.pixels.foreach_get(pixels)
    width, height = image.size
    pixels = pixels.reshape((height, width, 4))
    uv = face.data.uv_layers.active.data
    positions = geometry(face)
    samples = [(positions[face.data.loops[i].vertex_index], uv[i].uv[:])
               for polygon in face.data.polygons if face.data.materials[polygon.material_index] == material
               for i in polygon.loop_indices]
    chin = min(p.z for p, _ in samples if abs(p.x) < .055 and p.y < -.013)
    coords = np.unique([t for p, t in samples
                        if chin+.008 < p.z < chin+.047 and .020 < abs(p.x) < .060 and p.y < -.027], axis=0)
    assert len(coords) > 6, face.name
    coords = (coords * (width-1, height-1)).astype(int)
    srgb = np.median(pixels[coords[:, 1], coords[:, 0], :3], axis=0)
    linear = np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055) / 1.055)**2.4)
    color = (*np.round(linear, 4).tolist(), 1)
    shader = next(n for n in skin.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    # El material flat se exporta como factor; se conserva el color por vértice.
    shader.inputs['Base Color'].default_value = color
    return color


def slope(points, shoulder, neck, garment=False):
    """Suaviza el arco del deltoides y ciñe un cuello bajo sobre la misma tela base."""
    x, y, z = points.T
    span = np.abs(x)
    cap = smooth(.088,.174,span)*(1-smooth(.232,.335,span))
    top = smooth(shoulder-.039,shoulder+.047,y)
    collar = (1-smooth(.044,.075,span))*smooth(neck+.006,neck+.051,y)
    result = points.copy()
    result[:, 0] = x-np.sign(x)*.008*cap*top
    result[:, 1] = y-.024*cap*top
    result[:, 2] = z*(1-.10*cap*top)
    if garment:
        result[:, 0] += x*.023*cap*top
        result[:, 1] += .004*cap*top+.017*collar
        result[:, 2] += z*.024*cap*top
    return result


def skin_body(source, target, color, female):
    doc, raw = read(source)
    binary = bytearray(raw)
    for material in doc['materials']:
        if material['name'].startswith('cuerpo_') and material['name'].endswith('_skin:skin'):
            material['pbrMetallicRoughness']['baseColorFactor'] = list(color)
    if female:
        _, centers = bone_rest(doc, raw)
        node = next(n for n in doc['nodes'] if n['name'] == 'Ropa')
        for primitive in doc['meshes'][node['mesh']]['primitives']:
            attrs = primitive['attributes']
            index = attrs['POSITION']
            old = access(doc, raw, index).astype('f8')
            normals = access(doc, raw, attrs['NORMAL']).astype('f8')

            def deform(p, _):
                return slope(p, centers['upperArmL'][1], centers['neck'][1])

            points = deform(old, None)
            access(doc, binary, index)[:] = points
            access(doc, binary, attrs['NORMAL'])[:] = normal_field(deform, old, normals, 'Ropa')
            doc['accessors'][index].update(min=points.min(axis=0).tolist(), max=points.max(axis=0).tolist())
    glb(target, doc, binary)


def refit_blouse(arm, obj):
    inverse = obj.matrix_world.inverted()
    positions = np.array([(p.x, p.z, -p.y) for p in geometry(obj)])
    shoulder, neck = (bone_head(arm, name).z for name in ('upperArmL', 'neck'))
    core = slope(positions, shoulder, neck)
    fitted = slope(positions, shoulder, neck, garment=True)
    orientation = obj.matrix_world.to_3x3()
    inverse_orientation = orientation.inverted()
    loop_points = positions[[loop.vertex_index for loop in obj.data.loops]]
    loop_normals = [orientation @ corner.vector for corner in obj.data.corner_normals]
    normals = np.array([(n.x,n.z,-n.y) for n in loop_normals])

    def contour(points, _):
        return slope(points,shoulder,neck,garment=True)

    normals = normal_field(contour,loop_points,normals,obj.name)
    for vertex, (x, z, y) in zip(obj.data.vertices, fitted):
        vertex.co = inverse @ Vector((x,-y,z))
    obj.data.normals_split_custom_set([inverse_orientation @ Vector((x,-y,z)) for x,z,y in normals])
    obj.data.update()
    band = ((positions[:, 1] > shoulder+.014) & (np.abs(positions[:, 0])>.105) &
            (np.abs(positions[:, 0])<.264))
    widths = [float(np.ptp(points[band, 0])) for points in (positions, core, fitted)]
    return {
        'ancho_original_mm': round(widths[0]*1000,2),
        'ancho_base_mm': round(widths[1]*1000,2),
        'ancho_tela_mm': round(widths[2]*1000,2),
        'holgura_max_mm': round(float(np.linalg.norm(fitted[band]-core[band],axis=1).max())*1000,2),
    }


def import_glb(path):
    old = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False)
    return set(bpy.context.scene.objects)-old


def fit_mask(arm, face, eyes):
    """Adapta la careta del PNJ en reposo y conserva su material y UV."""
    prior_actions = set(bpy.data.actions)
    source = import_glb(NPC)
    npc_arm = next(obj for obj in source if obj.type == 'ARMATURE')
    npc_arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    mesh = next(obj for obj in source if obj.name == 'Mascara')
    head, npc_head = (bone_head(rig,'head') for rig in (arm,npc_arm))
    facial = [p for p in geometry(face) if p.z > head.z+.055 and p.y < head.y+.03]
    width = max(abs(p.x-head.x) for p in facial)
    centers = [np.mean([tuple(p) for p in geometry(eyes) if p.x*side>.008],axis=0)
               for side in (-1,1)]
    eye_x = .5*(centers[1][0]-centers[0][0])
    eye_z = .5*(centers[0][2]+centers[1][2])
    # Centros de las aberturas medidos en el GLB del PNJ.
    source_eye_x, source_eye_z = .040, 1.473
    surface_face = surface(face)
    # La careta del PNJ se anima en su propio hueso; aquí se pesa al tocado del héroe.
    mesh.vertex_groups.clear()
    mask = transferred(mesh,arm,mesh.matrix_world,rigid('head'))
    for vertex in mask.data.vertices:
        npc_pos = vertex.co.copy()
        offset = npc_pos-npc_head
        tip = max(0,npc_pos.z-1.551)
        vertex.co = Vector((head.x+offset.x*eye_x/source_eye_x,
                            head.y+offset.y*width/.098-tip*.36,
                            eye_z+(npc_pos.z-source_eye_z-tip*.49)*width/.098))
        p = vertex.co
        hit, _, _, _ = surface_face.ray_cast(Vector((p.x,-.42,p.z)),Vector((0,1,0)),.47)
        if hit is not None:
            # Conserva el alto relieve del hocico y el espejo por delante del rostro.
            p.y = min(p.y,hit.y-.009)
    mask.data.update()
    tag(mask,'head','careta')
    for obj in source:
        bpy.data.objects.remove(obj,do_unlink=True)
    for action in set(bpy.data.actions)-prior_actions:
        bpy.data.actions.remove(action)
    return mask


def actor(key, output):
    female = key.endswith('_f')
    body_path = (ROOT/'assets/models/heroes_m' if female else PJ10/'heroes_h')/f'{key}.glb'
    gear_path = (SET if female else PJ10/'diablica_espeja')/f'{key}.glb'
    dressed_path = (PREVIEW if female else PJ10/'vestidos')/f'{key}.glb'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    # La vista vestida conserva las pistas existentes de 81 huesos.
    preview = import_glb(dressed_path)
    arm = next(obj for obj in preview if obj.type == 'ARMATURE')
    arm.data.pose_position = 'REST'
    for obj in preview:
        if obj.type == 'MESH' and obj.name.startswith(PREFIX):
            bpy.data.objects.remove(obj,do_unlink=True)
    skin = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
    color = match_skin(bpy.data.objects['Cara_0'])
    parts = import_glb(gear_path)
    source_arm = next(obj for obj in parts if obj.type == 'ARMATURE')
    source_arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    gear = {obj.name: obj for obj in parts if obj.type == 'MESH'}
    for obj in gear.values():
        world = obj.matrix_world.copy()
        for modifier in list(obj.modifiers):
            if modifier.type == 'ARMATURE':
                obj.modifiers.remove(modifier)
        bind(obj, arm)
        obj.matrix_world = world
    for obj in parts-set(gear.values()):
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.context.view_layer.update()

    info = {'piel_lineal': color}
    blouse = gear[GEAR_CHEST]
    material = blouse.data.materials[0]
    waist = bone_head(arm,'de_falda_1')
    height = waist.z-bone_head(arm,'shinL').z-(.054 if female else .073)
    if female:
        info['hombros'] = refit_blouse(arm, blouse)
        bpy.data.objects.remove(gear.pop(GEAR_CHEST+'__costuras'),do_unlink=True)
        bpy.data.objects.remove(gear.pop(PREFIX+'amulet'),do_unlink=True)
        for obj in trims(arm,blouse,material,waist.z):
            gear[obj.name] = obj
    old = gear.pop(PREFIX+'waist')
    bpy.data.objects.remove(old,do_unlink=True)
    new = tag(skirt(arm,blouse,material,waist.z,waist.y,height,campana=True), 'waist')
    gear[new.name] = new
    old = gear.pop(GEAR_HEAD)
    new = crown(arm,old,fitted=True)
    bpy.data.objects.remove(old,do_unlink=True)
    new.name = GEAR_HEAD
    gear[new.name] = new
    mask = fit_mask(arm,bpy.data.objects['Cara_0'],bpy.data.objects['Ojos'])
    arm.data.pose_position = 'POSE'
    mask.hide_set(True)
    mask.hide_render = True
    bpy.ops.wm.save_as_mainfile(filepath=str(output/f'{key}.blend'),compress=True,copy=True)
    export_gear(output/f'{key}.glb', arm, skin, list(gear.values()))
    mask_output = output/'con-careta'
    mask_output.mkdir(exist_ok=True)
    mask.hide_set(False)
    mask.hide_render = False
    export_gear(mask_output/f'{key}.glb', arm, skin, [*gear.values(),mask])
    bodies = output/('heroes_m' if female else 'heroes_h')
    bodies.mkdir(exist_ok=True)
    skin_body(body_path,bodies/f'{key}.glb',color,female)
    editable(bodies/f'{key}.glb')
    return info


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--solo',choices=KEYS)
    parser.add_argument('--destino',type=Path,default=OUT)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    args.destino.mkdir(parents=True,exist_ok=True)
    measures = {key: actor(key,args.destino) for key in ((args.solo,) if args.solo else KEYS)}
    (args.destino/'ajuste.json').write_text(json.dumps(measures,indent=2)+'\n')


if __name__ == '__main__':
    main()
