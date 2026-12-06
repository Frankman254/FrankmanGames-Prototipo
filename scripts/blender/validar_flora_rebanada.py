# Valida los catálogos de REB-20: flora_rebanada.glb y piedra_rebanada.glb.
# blender --background --python scripts/blender/validar_flora_rebanada.py
# Comprueba nombres, origen, apoyo en el suelo, triángulos por pieza, un solo material
# y color por vértice con variación (nada de color plano).
import json
import os

import bpy

ROOT = os.path.normpath(os.path.join(os.path.dirname(bpy.path.abspath(__file__)), '..', '..'))
EXPECTED = {
    'flora_rebanada': {
        'pasto_mata_a', 'pasto_mata_b', 'pasto_mata_c', 'pasto_alto_a', 'pasto_alto_b', 'pasto_seco_a', 'pasto_seco_b',
        'flores_amarillas_a', 'flores_amarillas_b', 'flores_moradas_a', 'flores_moradas_b', 'flores_blancas_a',
        'flores_rojas_a', 'helecho_a', 'helecho_b', 'helecho_c', 'heliconia_a', 'heliconia_b', 'heliconia_c',
        'matorral_seco_a', 'matorral_seco_b', 'matorral_seco_c', 'matorral_verde_a',
        'cactus_columna_a', 'cactus_columna_b', 'cactus_columna_c', 'cactus_bajo_a', 'uvero_a', 'uvero_b', 'uvero_c',
        'palma_joven_a', 'palma_joven_b', 'palma_joven_c',
    },
    'piedra_rebanada': {
        'roca_lisa_a', 'roca_lisa_b', 'roca_lisa_c', 'pena_a', 'pena_b', 'roca_musgo_a', 'roca_costa_a', 'roca_costa_b',
        'piedras_borde_a', 'piedras_borde_b', 'piedras_borde_c', 'piedrita_suelta_a', 'piedrita_suelta_b',
        'piedrita_suelta_c', 'raiz_suelo_a', 'raiz_suelo_b', 'raiz_suelo_c', 'tronco_seco_a', 'tronco_seco_b',
        'tocon_viejo_a',
    },
}
# Topes por pieza: pasto y detalle bajo ligeros; matas, palmas y peñas más cargadas.
LIMITE = {'pasto': 300, 'flores': 500, 'piedrita': 400, 'piedras': 500, 'raiz': 400}
LIMITE_GENERAL = 2000

with open(os.path.join(ROOT, 'data', 'ambient.json'), encoding='utf-8') as f:
    ambient = json.load(f)['pieces']

for model, names in EXPECTED.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', f'{model}.glb'))
    objects = {o.name: o for o in bpy.context.scene.objects if o.type == 'MESH'}
    assert set(objects) == names, f'{model}: faltan {sorted(names - set(objects))}; sobran {sorted(set(objects) - names)}'
    mats = {m.name for o in objects.values() for m in o.data.materials if m}
    assert len(mats) == 1, f'{model}: {len(mats)} materiales'
    total = 0
    for name, obj in objects.items():
        assert obj.location.length < 1e-5, f'{name}: origen trasladado'
        pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
        lo = min(p.z for p in pts)
        assert abs(lo) < 0.03, f'{name}: no apoya en el suelo ({lo:.3f})'
        cx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2
        cy = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
        assert abs(cx) < 0.02 and abs(cy) < 0.02, f'{name}: huella descentrada'
        tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
        tope = next((v for k, v in LIMITE.items() if name.startswith(k)), LIMITE_GENERAL)
        assert tris <= tope, f'{name}: {tris} triángulos (tope {tope})'
        total += tris
        assert obj.data.color_attributes, f'{name}: sin color por vértice'
        ca = obj.data.color_attributes[0]
        lum = [0.3 * c.color[0] + 0.59 * c.color[1] + 0.11 * c.color[2] for c in ca.data]
        assert max(lum) - min(lum) > 0.02, f'{name}: color plano'
        assert ambient.get(name, {}).get('model') == model, f'{name}: falta en data/ambient.json'
    print(f'{model}.glb válido: {len(objects)} piezas, {total} triángulos, un material, color por vértice')
