"""Verifica nodos de catálogo, aligerado y bisagra. También ensambla el GLB de catálogo."""
import json
import math
import struct
import sys
from pathlib import Path

from validar_muelle_iguanera import mesh_bounds, read, require, tracks

ROOT = Path(__file__).resolve().parents[2]
RESERVE = {'p_aro', 'p_base', 'p_cristal', 'c_corcho'}
TRANSFORM = {'matrix', 'translation', 'scale', 'rotation', 'children'}
FAMILIES = (
    ('b_bolsa', 'b_cinta'), ('b_cofre', 'b_herraje'), ('r_arbol_copa', 'r_arbol_tronco'),
    ('r_roca', 'r_veta'), ('t_alambique_madera', 't_alambique_cobre'),
    ('t_telar_madera', 't_telar_tela'), ('t_yunque_madera', 't_yunque_hierro'),
)


def replace_meshes(baseline, patch, output, names, additions=()):
    original, existing_data = read(baseline)
    update, new_data = read(patch)
    incoming = {n['name']: n for n in update['nodes']}
    expected = names | set(additions)
    require(set(incoming) == expected and len(update['nodes']) == len(expected),
            'el parche tiene nodos ajenos al encargo')
    known = {n['name'] for n in original['nodes']}
    require(not (expected & RESERVE) and names <= known and not (set(additions) & known),
            'nodos desconocidos o reservados')
    require(not any(update.get(k) for k in ('textures', 'images', 'skins', 'animations',
                                            'extensionsUsed', 'extensionsRequired')),
            'el parche estático requiere referencias externas a la malla')
    require(len(original['buffers']) == len(update['buffers']) == 1,
            'el catálogo debe usar un búfer binario por archivo')
    offset = len(existing_data)
    for view in update['bufferViews']:
        view['byteOffset'] = view.get('byteOffset', 0) + offset
    for accessor in update['accessors']:
        require('sparse' not in accessor, 'accesores dispersos en el parche')
        accessor['bufferView'] += len(original['bufferViews'])
    for mesh in update['meshes']:
        for p in mesh['primitives']:
            for key in p['attributes']:
                p['attributes'][key] += len(original['accessors'])
            p['indices'] += len(original['accessors'])
            p['material'] += len(original.get('materials', []))
    first_mesh = len(original['meshes'])
    for key in ('bufferViews', 'accessors', 'materials', 'meshes'):
        original.setdefault(key, []).extend(update[key])
    for node in original['nodes']:
        if node['name'] not in names:
            continue
        replacement = incoming[node['name']]
        require(not (TRANSFORM & replacement.keys()), f'{node["name"]}: transformación en el parche')
        node['mesh'] = replacement['mesh'] + first_mesh
    for name in additions:
        replacement = incoming[name]
        require(not (TRANSFORM & replacement.keys()), f'{name}: transformación en una pieza nueva')
        original['scenes'][original.get('scene',0)]['nodes'].append(len(original['nodes']))
        original['nodes'].append({'name':name,'mesh':replacement['mesh']+first_mesh})
    binary = existing_data.tobytes() + new_data.tobytes()
    original['buffers'][0]['byteLength'] = len(binary)
    body = json.dumps(original, separators=(',', ':'), ensure_ascii=False).encode()
    body += b' ' * (-len(body) % 4)
    output.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(body)+len(binary), len(body), b'JSON') +
                       body + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def accessor_bytes(doc, blob, number):
    accessor = doc['accessors'][number]
    view = doc['bufferViews'][accessor['bufferView']]
    components = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[accessor['type']]
    scalar = {5121:1, 5123:2, 5125:4, 5126:4}[accessor['componentType']]
    item = components * scalar
    stride = view.get('byteStride', item)
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    end = start + (accessor['count']-1)*stride+item
    require(accessor['count'] > 0 and end <= view.get('byteOffset', 0)+view['byteLength'] <= len(blob),
            f'accesor {number} traspasa su vista binaria')
    if stride==item:
        return blob[start:end]
    return b''.join(blob[i:i+item] for i in range(start,end,stride))


def geometry(doc, blob, node, static):
    primitives = doc['meshes'][node['mesh']]['primitives']
    name=node['name']
    require(len(primitives)==1 if static else 1<=len(primitives)<=2,
            f'{name}: partición inesperada por material')
    tris = 0
    for p in primitives:
        attrs = p['attributes']
        require({'POSITION','NORMAL','COLOR_0'} <= attrs.keys(), f'{name}: atributos incompletos')
        positions, normals, colors = [doc['accessors'][attrs[key]] for key in ('POSITION','NORMAL','COLOR_0')]
        n = positions['count']
        require(n==normals['count']==colors['count']>2, f'{name}: atributos con longitudes distintas')
        for key in ('POSITION','NORMAL'):
            require(all(math.isfinite(v) for (v,) in struct.iter_unpack('<f',accessor_bytes(doc,blob,attrs[key]))),
                    f'{name}: coordenada no finita')
        if static:
            raw = accessor_bytes(doc, blob, attrs['COLOR_0'])
            unpack = {5121:'B',5123:'H',5126:'f'}[colors['componentType']]
            require(len(set(raw)) > 2 and all(r==g==b for r,g,b,*_ in
                    struct.iter_unpack('<'+unpack*(4 if colors['type']=='VEC4' else 3),raw)),
                    f'{name}: COLOR_0 debe dar relieve sin competir con el color del juego')
        idx = doc['accessors'][p['indices']]
        raw = accessor_bytes(doc,blob,p['indices'])
        form = {5123:'H',5125:'I'}[idx['componentType']]
        require(idx['count']%3==0 and max(v[0] for v in struct.iter_unpack('<'+form,raw))<n,
                f'{name}: índices inválidos')
        require(p.get('mode',4)==4, f'{name}: la malla no es triangular')
        tris += idx['count']//3
    require(0<tris<=6500, f'{name}: no cumple el presupuesto')
    return tris


def compare(origin, candidate, static):
    baseline, old_binary=read(origin)
    doc, blob=read(candidate)
    old_nodes={n['name']:n for n in baseline['nodes']}
    require(len(doc['nodes'])==len(old_nodes) and {n['name'] for n in doc['nodes']}==set(old_nodes),
            f'{candidate.name}: faltan o sobran nodos')
    require(tracks(doc)==tracks(baseline), f'{candidate.name}: cambió el contrato de animación')
    info={}
    for node in doc['nodes']:
        name=node['name']
        old_node=old_nodes[name]
        for key in TRANSFORM-{'children'}:
            old=old_node.get(key,[])
            new=node.get(key,[])
            require(len(old)==len(new) and all(abs(a-b)<.0001 for a,b in zip(old,new)),
                    f'{name}: cambió {key}')
        children=lambda d,n:[d['nodes'][i]['name'] for i in n.get('children',[])]
        require(children(baseline,old_node)==children(doc,node), f'{name}: cambió la jerarquía')
        lo,hi=mesh_bounds(doc,node)
        old_lo,old_hi=mesh_bounds(baseline,old_node)
        require(all(abs(a-b)<.001 for a,b in zip(lo+hi,old_lo+old_hi)), f'{name}: cambiaron las cotas')
        if static and name in RESERVE:
            same_mesh = doc['meshes'][node['mesh']]==baseline['meshes'][old_node['mesh']]
            same_binary = blob[:len(old_binary)]==old_binary
            require(same_mesh and same_binary and node==old_node, f'{name}: cambió una pieza reservada')
        else:
            info[name]=geometry(doc,blob,node,static)
    return info


if __name__=='__main__':
    out=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'work/codex-cdxviejo04'
    assets=ROOT/'assets/models'
    full=compare(assets/'objetos.glb',out/'objetos.glb',True)
    lod=compare(assets/'objetos.glb',out/'objetos-lod.glb',True)
    chest=compare(assets/'cofre.glb',out/'cofre.glb',False)
    limits=json.loads((ROOT/'data/art/fabrica.json').read_text())['familias']['objeto']
    budget=limits['triangulos']
    for names in FAMILIES:
        require(sum(full[name] for name in names)<=budget,f'{names}: excede {budget} triángulos')
    require(max(full.values())<=budget and sum(chest.values())<=budget,
            f'un objeto excede {budget} triángulos')
    require(all(lod[n]<=full[n] for n in full), 'una pieza aumentó en el LOD')
    require(sum(lod.values())<=sum(full.values())*.69, 'la reducción total es insuficiente')
    require(lod['r_arbol_copa'] < full['r_arbol_copa']*.60 and lod['r_planta'] < full['r_planta']*.60,
            'las piezas de recolección necesitan un LOD claramente más económico')
    print(f'Objetos: {len(full)} nodos rehechos, {len(RESERVE)} intactos.')
    print(f'Geometría rehecha: {sum(full.values()):,} → {sum(lod.values()):,} triángulos.')
    print(f'Cofre: {sum(chest.values()):,} triángulos, pivote, jerarquía y pistas conservados.')
    (out/'geometria.json').write_text(json.dumps({'objetos':full,'lod':lod,'cofre':chest},indent=2)+'\n')
