"""Piedra Pintada original; exporta dos nodos para el pedestal y el cristal."""

import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'work/codex-cdxblender03'
sys.path.insert(0, str(ROOT / 'scripts/blender'))
from corotu import Piece, color_material, point, tone
from texturas_piedra_viaje import INSET, stone_material

SLATE = ((.105,.114,.111),(.214,.233,.225),(.346,.368,.340),(.473,.488,.435))
CUT = ((.074,.086,.083),(.132,.148,.134),(.217,.234,.198),(.332,.335,.281))
GEM = ((.08,.24,.34),(.12,.53,.62),(.26,.75,.79),(.72,.95,.91))
WATER = ((.043,.092,.094),(.083,.181,.179),(.164,.307,.286),(.295,.425,.368))
OCHRE = ((.104,.078,.056),(.226,.172,.116),(.373,.299,.203),(.544,.445,.314))
TAU = math.tau
CRYSTAL_OFFSET = 1.6
PILLAR_HEIGHTS = (4.05, 4.26, 4.15, 4.32)
PILLAR_RADIUS = 3.55


def tier(piece, profile, seed, sides=18, palette=SLATE, offset=(0.,0.)):
    rng = random.Random(seed)
    edges = [rng.uniform(.953,1.047) for _ in range(sides)]
    h = [rng.uniform(-.012,.012) for _ in range(sides)]
    rings = []
    for j,(z,radius) in enumerate(profile):
        ring = []
        for i in range(sides):
            a = TAU*i/sides + math.pi/18
            p = point(a,radius*edges[i]*(.99+.015*math.cos(j+i*2.19)),z+(h[i] if z>.045 else 0))
            p.x *= 1.03
            p.x += offset[0]
            p.y += offset[1]
            tint = .75 + .34*j + .78*math.sin(a*3.2-.7)**2 + rng.uniform(-.37,.38)
            if z < .09:
                tint -= .27
            ring.append(piece.add(p,tone(palette,tint)))
        if rings:
            previous=rings[-1]
            for i in range(sides):
                k=(i+1)%sides
                piece.faces.extend(((previous[i],previous[k],ring[k]),(previous[i],ring[k],ring[i])))
        rings.append(ring)
    piece.faces.extend((tuple(reversed(rings[0])),tuple(rings[-1])))


def plaza(piece, blockout):
    """Pavimento cerrado con juntas coincidentes y bandas de piedra hundidas."""
    # Los tres radios de cada banda expresan la junta y sus hombros con geometría.
    profiles = (
        (4.37,0), (4.455,.040), (4.35,.119), (4.19,.148), (3.79,.145),
        (3.66,.140), (3.59,.062), (3.47,.067), (3.38,.129), (3.17,.106),
        (2.36,.078), (1.56,.068), (1.48,.028), (1.35,.027), (1.27,.073), (.80,.080),
    )
    phase = (.012,.095,.78,.988) if not blockout else (.0,.14,.86)
    previous = None
    for ring, (radius, height) in enumerate(profiles):
        row = []
        for sector in range(10):
            for j, p in enumerate(phase):
                angular_offset = .002 * math.sin(sector*7.4)
                a = (sector + p)*TAU/10+angular_offset
                joint = j in (0,len(phase)-1)
                shape = .038*math.cos(a*5+.57) + .024*math.cos(a*11+.73)
                if 5 <= ring <= 8:
                    shape += .032*math.cos(a*6)
                radial = radius + shape * min(1,radius/3.7)
                z = height-.013*joint if 3 <= ring <= 14 else height
                if ring in (5,6,7,8):
                    z -= .009*joint
                tint = 1.12 + .51*math.sin(sector*2.7+.5)**2 + .26*math.sin(ring*.69+sector*.9)
                tint += .22 if j==1 else -.25 if joint else .03
                pal = SLATE
                if not blockout:
                    if ring in (6,7):
                        pal = OCHRE if sector%3!=2 else CUT
                        tint += .31
                    if ring in (12,13):
                        pal = WATER if sector%3!=2 else CUT
                row.append(piece.add(point(a,radial,z),tone(pal,tint)))
        if previous is None:
            piece.faces.append(tuple(reversed(row)))
        else:
            piece.join(previous, row)
        previous=row
    piece.faces.append(tuple(previous))


def pillar_profile(z, h):
    """Arranque macizo, hombro estrecho, entablamento y capitel irregular."""
    profile = (
        (.045,.57,.39),(.125,.62,.44),(.25,.60,.43),(.38,.52,.38),(.48,.51,.37),
        (.58,.46,.34),(.72,.42,.31),(1.04,.39,.30),(2.96,.32,.27),
        (h-.74,.31,.26),(h-.61,.38,.30),(h-.48,.37,.29),(h-.34,.29,.24),
        (h-.18,.265,.23),(h,.145,.151),
    )
    for a,b in zip(profile,profile[1:]):
        if z <= b[0]:
            mix=(z-a[0])/(b[0]-a[0])
            return tuple(a[i]+(b[i]-a[i])*mix for i in (1,2))
    return profile[-1][1:]


def pillar(piece, index, blockout):
    """Talla continua en una envolvente cerrada, con dos caras labradas."""
    height = PILLAR_HEIGHTS[index]
    angle = index * math.pi / 2 + (.009 if index%2 else -.013)
    radial = point(angle,1,0)
    tangent = point(angle + math.pi/2,1,0)
    center = radial * PILLAR_RADIUS
    rng = random.Random(4220+index)
    z_rows = (.045,.125,.25,.38,.58,.79,1.04,1.31,1.55,1.79,2.05,2.30,2.56,2.83,3.08,
              height-.74,height-.61,height-.48,height-.34,height-.18,height)
    edge_factors = [rng.uniform(.965,1.025) for _ in range(16)]
    previous = None
    for row_index,z in enumerate(z_rows):
        width,depth = pillar_profile(z,height)
        mask = min(1,max(0,(z-.76)*4),max(0,(3.18-z)*4)) if not blockout else 0
        drift = (.19*math.sin((z-.76)*5.3+index*.24)+.12*math.sin((z-.83)*10.9))*mask
        notch = max(0.,math.sin((z-.85)*7.3+index*.31))**1.8 * mask
        cuts = [(-.76,0),(drift-.16,(.013+.033*notch)*mask),
                (drift-.062,.093*mask),(drift+.040,.121*mask),
                (drift+.155,.035*mask),(.56,(.018+.058*notch)*mask),(.76,0)]
        # La base tangente/radial invierte la mano. Se recorre la sección hacia el exterior.
        section = ([(u,1,inset) for u,inset in cuts] + [(1,.58,0),(1,-.58,0)] +
                   [(u,-1,inset) for u,inset in reversed(cuts)] + [(-1,-.58,0),(-1,.58,0)])
        result=[]
        for i,(u,v,inset) in enumerate(section):
            break_edge = .029*math.sin(i*2.7 + index*.88) if row_index > 18 else .011*math.sin(i*2.64+row_index*2.1)
            lean = (z/height)**1.5 * .098
            local_u = u*width*edge_factors[i%len(edge_factors)] + .023*math.sin(z*2+index)
            local_v = v*(depth-inset+break_edge) - lean
            xy = center+tangent*local_u+radial*local_v
            crown = -.07*(abs(u)-.12) + .035*math.sin(i*2.3+index) if row_index==len(z_rows)-1 else .010*math.sin(i+row_index*.44)
            tint = (1.40 + .31*math.sin(i*.76+index*.23) +
                    .24*math.sin(row_index*.91+i*.51) + .09*z)
            pal=SLATE
            if inset > .062:
                pal=WATER
                tint -= .18
            elif inset > .034 or row_index in (3,4,16,19):
                pal=CUT
                tint -= .24
            result.append(piece.add(xy+Vector((0,0,z+crown)),tone(pal,tint)))
        if previous is None:
            piece.faces.append(tuple(reversed(result)))
        else:
            piece.join(previous,result)
        previous=result
    piece.faces.append(tuple(previous))


def altar(piece):
    """Capas torcidas con cantos, rebajes y encastre para el cristal."""
    tier(piece,[(.077,.93),(.130,1.00),(.249,.99),(.295,.91)],440,14)
    tier(piece,[(.290,.91),(.321,.95),(.364,.88),(.452,.84),(.48,.71)],440,14)
    tier(piece,[(.473,.71),(.512,.76),(.585,.72),(.626,.59),(.66,.53)],400,14)
    tier(piece,[(.655,.51),(.718,.56),(.765,.461),(.723,.38)],415,14,palette=CUT)


def crystal(piece, blockout=False):
    rng=random.Random(18818)
    sides=7
    rings=[]
    tint=[1.34,1.97,.89,2.55,1.16,2.18,2.65]
    profile=[(-.60,.052),(-.37,.212),(.15,.327),(.43,.245),(.72,.046)]
    for z, radius in profile:
        row=[]
        for i in range(sides):
            a=TAU*i/sides+.11
            p=point(a,radius*(1+.09*math.sin(3*i+z)),z+rng.uniform(-.026,.026))
            p.x += .10*z
            p.y -= .047*z
            row.append(piece.add(p,tone(GEM,tint[i]+.39*z)))
        if rings:
            previous=rings[-1]
            for i in range(sides):
                j=(i+1)%sides
                piece.faces.extend(((previous[i],previous[j],row[j]),(previous[i],row[j],row[i])))
        rings.append(row)
    piece.faces.extend((tuple(reversed(rings[0])),tuple(rings[-1])))
    if not blockout:
        for offset, tilt in ((Vector((.31,-.05,-.27)),-.17),(Vector((-.26,.10,-.19)),.22)):
            top=piece.add(offset+Vector((tilt*.18,0,.28)),tone(GEM,2.74))
            bottom=piece.add(offset-Vector((tilt*.12,0,.19)),tone(GEM,1.09))
            rim=[piece.add(offset+point(i*TAU/5,.070,.044),tone(GEM,tint[i])) for i in range(5)]
            for i in range(5):
                j=(i+1)%5
                piece.faces.extend(((rim[i],rim[j],top),(rim[j],rim[i],bottom)))


def atlas_uv(u, v, tile):
    return ((tile + INSET + u * (1 - 2 * INSET)) / 2,
            INSET + v * (1 - 2 * INSET))


def map_surface(piece, tile, center=None, height=1):
    for index, face in enumerate(piece.faces):
        points = [piece.vertices[i] for i in face]
        if tile == 0:
            uv = [(p.x / 9.4 + .5, p.y / 9.4 + .5) for p in points]
        elif center is None or len(face) > 4:
            origin = center if center is not None else Vector((0, 0, 0))
            uv = [((p.x - origin.x) / 2.1 + .5, (p.y - origin.y) / 2.1 + .5) for p in points]
        else:
            # La columna 0 tiene dos coordenadas UV para cerrar el atlas sin cruzar la junta.
            columns = [i % 18 for i in face]
            if 17 in columns:
                columns = [18 if column == 0 else column for column in columns]
            uv = [(column / 18, max(0, min(1, p.z / height))) for column, p in zip(columns, points)]
        piece.uvs[index] = [atlas_uv(u, v, tile) for u, v in uv]
    for index, color in enumerate(piece.colors):
        tint = .88 + min(.12, sum(color[:3]) * .27)
        piece.colors[index] = (tint, tint, tint, 1)


def orient_shells(obj):
    mesh = bmesh.new()
    try:
        mesh.from_mesh(obj.data)
        assert all(edge.is_manifold for edge in mesh.edges), f'Envolvente abierta: {obj.name}'
        bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
        mesh.to_mesh(obj.data)
    finally:
        mesh.free()


def main():
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destino',nargs='?',type=Path,default=OUT)
    parser.add_argument('--bloque',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    destination=args.destino.resolve()
    destination.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    collection=bpy.data.collections.new('Piedra Pintada')
    scene.collection.children.link(collection)
    stone=stone_material(destination)
    blue=color_material('Cristal de viaje · facetas pulidas')
    blue.use_backface_culling=True
    shader=blue.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.105
    shader.inputs['Metallic'].default_value=.14
    shader.inputs['Coat Weight'].default_value=.32
    shader.inputs['Emission Color'].default_value=(.014,.17,.25,1)
    shader.inputs['Emission Strength'].default_value=.65

    deck=Piece()
    plaza(deck,args.bloque)
    map_surface(deck,0)
    pedestal=Piece()
    altar(pedestal)
    map_surface(pedestal,1)
    components=[deck.object('Pavimento',stone,collection,False),
                pedestal.object('Altar',stone,collection,False)]
    for i,name in enumerate(('este','norte','oeste','sur')):
        single=Piece()
        pillar(single,i,args.bloque)
        angle = i * math.pi / 2 + (.009 if i%2 else -.013)
        map_surface(single,1,point(angle,PILLAR_RADIUS,0),PILLAR_HEIGHTS[i])
        components.append(single.object(f'Pilar · {name}',stone,collection,False))
    gem=Piece()
    crystal(gem,args.bloque)
    for vertex in gem.vertices:
        vertex.x *= 1.34
        vertex.y *= 1.34
        if vertex.z > 0:
            vertex.z *= 1.45
    gem_node=gem.object('pv_cristal',blue,collection,False)
    for obj in [*components, gem_node]:
        orient_shells(obj)
    if not args.bloque:
        gem_node.location.z=CRYSTAL_OFFSET
        gem_node['offset_juego_m']=CRYSTAL_OFFSET
        bpy.ops.wm.save_as_mainfile(filepath=str(destination/'piedra_viaje.blend'),compress=True,copy=True)
    gem_node.location.z=0

    bpy.ops.object.select_all(action='DESELECT')
    for obj in components:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=components[0]
    bpy.ops.object.join()
    base_node=bpy.context.object
    base_node.name='pv_base'
    base_node.data.name='pv_base'
    # El runtime estático exige una sola primitiva con COLOR_0 por nodo.
    base_node.data.materials.clear()
    base_node.data.materials.append(stone)
    for face in base_node.data.polygons:
        face.material_index=0
    gem_node.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(destination/('bloque.glb' if args.bloque else 'piedra_viaje.glb')),
        export_format='GLB', use_selection=True, export_texcoords=True,
        export_image_format='AUTO', export_vertex_color='ACTIVE',
    )


if __name__=='__main__':
    main()
