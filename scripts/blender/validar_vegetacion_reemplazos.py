"""Valida los 54 GLB candidatos contra los nodos de vegetación del juego."""
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'work/codex-cdxveg02'
SPECIES = ('roble', 'cipres', 'platano', 'cafeto', 'cana', 'arbusto', 'flor', 'cuipo', 'heliconia')
BARK = {'roble', 'cipres', 'platano', 'cuipo'}
TYPES = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}
WIDTHS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate(path, nodes, bark, budget):
    data = path.read_bytes()
    magic, version, size, json_size, tag = struct.unpack_from('<4sIII4s',data)
    require((magic,version,size,tag)==(b'glTF',2,len(data),b'JSON'), 'cabecera GLB')
    offset = 20 + json_size + 8
    bin_size, bin_tag = struct.unpack_from('<I4s',data,offset-8)
    require(bin_tag == b'BIN\0' and offset + bin_size == size, 'búfer GLB')
    doc = json.loads(data[20:offset-8])
    require(not any(doc.get(k) for k in ('animations','skins','images')), 'recursos sin soporte')
    require({n['name'] for n in doc['nodes']} == nodes and len(doc['nodes']) == len(nodes), 'nombres de nodo')
    require(len(doc['materials']) <= budget['materiales'], 'presupuesto de materiales')

    def read(index):
        accessor=doc['accessors'][index]
        view=doc['bufferViews'][accessor['bufferView']]
        layout=struct.Struct('<'+TYPES[accessor['componentType']]*WIDTHS[accessor['type']])
        start=view.get('byteOffset',0)+accessor.get('byteOffset',0)
        end=start+accessor['count']*layout.size
        require(end<=bin_size and end<=view.get('byteOffset',0)+view['byteLength']
                and layout.size==view.get('byteStride',layout.size),'acceso fuera de los límites')
        return list(layout.iter_unpack(data[offset+start:offset+end]))

    points=[]
    tris=0
    for node in doc['nodes']:
        require(not {'matrix','translation','rotation','scale','children'} & node.keys(), 'transformaciones')
        primitive, = doc['meshes'][node['mesh']]['primitives']
        require(primitive.get('mode',4)==4, 'modo de geometría')
        attr=primitive['attributes']
        positions,normals,colors=(read(attr[k]) for k in ('POSITION','NORMAL','COLOR_0'))
        require(len(positions)==len(normals)==len(colors)>2, 'atributos con longitudes diferentes')
        require(all(math.isfinite(value) for row in positions+normals+colors for value in row), 'valor no finito')
        require(len(set(colors))>3, 'color por vértice plano')
        node_name=node['name']
        if bark and node_name.endswith(('_tronco','_tallo')):
            require(len(read(attr['TEXCOORD_0']))==len(positions), 'corteza sin UV')
        indices=read(primitive['indices'])
        require(len(indices)%3==0 and 0<len(indices) and max(indices)[0]<len(positions), 'índices inválidos')
        tris+=len(indices)//3
        points.extend(positions)
    require(0<tris<=budget['triangulos'] and len(nodes)<=budget['primitivas'], 'presupuesto de geometría')
    floor=min(p[1] for p in points)
    height=max(p[1] for p in points)
    require(-.32<=floor<=.08 and height>.15, 'modelo sin apoyo o escala impropia')
    return tris,height


def main():
    kinds=json.loads((ROOT/'data/vegetation.json').read_text())['kinds']
    factory=json.loads((ROOT/'data/art/fabrica.json').read_text())
    budget=next(value['escenario'] for value in factory.values()
                if isinstance(value,dict) and 'escenario' in value)
    summary={}
    for species in SPECIES:
        nodes={piece['piece'] for piece in kinds[species]['pieces']}
        bark=species in BARK
        path=OUT/species
        if bark:
            for suffix in ('corteza','corteza_normal'):
                png=(path/f'{species}_{suffix}.png').read_bytes()
                require(png[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',png,16)==(512,512),
                        f'{species}: mapa de corteza inválido')
        variants={}
        for key in ('b','a','c'):
            stem=f'{species}-{key}'
            try:
                tris,height=validate(path/f'{stem}.glb',nodes,bark,budget)
                lod_tris,lod_height=validate(path/f'{stem}-lod.glb',nodes,bark,budget)
                require(lod_tris <= tris*.62, 'LOD sin reducción suficiente')
                require(.80<=lod_height/height<=1.16, 'el LOD cambia la escala percibida')
            except ValueError as error:
                raise ValueError(f'{stem}: {error}') from error
            variants[key]={'metros':round(height,3),'triangulos':tris,'triangulos_lod':lod_tris}
        heights=[entry['metros'] for entry in variants.values()]
        require(heights[0]<heights[1]<heights[2], f'{species}: los tres portes deben diferenciarse')
        summary[species]=variants
        print(f'{species:10s}  '+ ' · '.join(f"{v['metros']:.2f} m / {v['triangulos']}→{v['triangulos_lod']} tri"
                                            for v in variants.values()))
    (OUT/'medidas.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
    print(f'{len(summary)} especies, {len(summary)*6} GLB comprobados.')


if __name__=='__main__':
    main()
