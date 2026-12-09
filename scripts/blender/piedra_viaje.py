"""Piedra Pintada original; exporta dos nodos para el pedestal y el cristal."""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'work/codex-cdxblender02/monumental'
sys.path.insert(0, str(ROOT / 'scripts/blender'))
from corotu import Piece, color_material, export, point, tone

SLATE = ((.21,.25,.27),(.32,.39,.41),(.46,.51,.49),(.60,.60,.53))
CUT = ((.18,.19,.18),(.29,.32,.30),(.47,.49,.41),(.66,.61,.47))
GEM = ((.08,.24,.34),(.12,.53,.62),(.26,.75,.79),(.72,.95,.91))
WATER = ((.08,.28,.34),(.16,.46,.52),(.27,.61,.64),(.50,.72,.69))
OCHRE = ((.25,.19,.14),(.43,.30,.18),(.68,.48,.25),(.79,.65,.37))
TAU = math.tau
BASE_SPREAD = 1.72
CRYSTAL_OFFSET = 1.6
PILLAR_HEIGHTS = (3.38, 3.58, 3.46, 3.65)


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


def segment_distance(x, z, p, q):
    dx, dz = q[0]-p[0], q[1]-p[1]
    t = min(1,max(0,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz)))
    return math.hypot(x-p[0]-t*dx,z-p[1]-t*dz)


def path(points,palette):
    return [(p,q,palette) for p,q in zip(points,points[1:])]


def engravings():
    route = [(-.52,-.54),(-.37,-.29),(-.17,-.16),(.18,-.02),(.33,.17),(.04,.29),(-.14,.43),(.12,.53),(.45,.54)]
    tracks = path(route,OCHRE)
    for dx,dz in [(-.06,-.04),(.04,.18)]:
        tracks += path([(-.83+dx,-.52+dz),(-.64+dx,-.41+dz),(-.49+dx,-.37+dz)],WATER)
        tracks += path([(.45+dx,-.46+dz),(.60+dx,-.36+dz),(.83+dx,-.32+dz)],WATER)
    beacon = [(.56+.11*math.cos(j*TAU/9),.54+.29*math.sin(j*TAU/9)) for j in range(10)]
    tracks += path(beacon,OCHRE)
    return tracks


def panel(piece,angle,index):
    tracks = engravings()
    d = point(angle,1,0)
    tangent = point(angle+math.pi/2,1,0)
    rows, cols = 9, 21
    first_face = len(piece.faces)
    vertices = []
    for row in range(rows+1):
        v = row/rows*2-1
        ring = []
        for col in range(cols+1):
            u = col/cols*2-1
            du=u + .027*math.sin(v*13+u*11+index)
            dv=v + .024*math.sin(u*18-v*4+index)
            distance,colormap=min(((segment_distance(du,dv,p,q),palette) for p,q,palette in tracks),
                                   key=lambda pair:pair[0])
            groove=max(0,1-distance/.105)
            outer=max(abs(u),abs(v))
            trim=max(0,1-abs(outer-.90)/.067)
            relief = -.030*groove-.021*trim+.008*math.cos(u*13+v*9)*math.sin(v*7+u*6)
            z = .240+.130*v
            if z < .164:
                host = 1.37 + (z-.105)/.059*.05
            elif z < .343:
                host = 1.42 - (z-.164)/.179*.15
            else:
                host = 1.27 - (z-.343)/.049*.20
            radial = host + .037 + relief
            p = (d*radial + tangent*u*.51) * BASE_SPREAD + Vector((0,0,z))
            tint = 1.18 + .32*math.sin(u*13+v*9+index) + .49*math.cos(u*6-v*14)**2
            ring.append(piece.add(p,tone(colormap if groove>.30 else CUT,tint-.32*trim+.38*groove)))
        vertices.append(ring)
        if row:
            previous = vertices[-2]
            for i in range(cols):
                piece.faces.append((previous[i],previous[i+1],ring[i+1],ring[i]))
    border=vertices[0] + [row[-1] for row in vertices[1:]] + vertices[-1][-2::-1]
    border += [row[0] for row in vertices[-2:0:-1]]
    last_face = len(piece.faces)
    back=[piece.add(piece.vertices[vertex] - d*.24,tone(CUT,.75)) for vertex in border]
    piece.join(back,border)
    return range(first_face, last_face)


def pillar(piece, index, blockout):
    """Asienta un monolito biselado y talla dos franjas en la misma malla."""
    height = PILLAR_HEIGHTS[index]
    # La cámara inicial mira en diagonal, entre los dos pilares delanteros.
    angle = index * math.pi / 2 + .06
    radial = point(angle, 1, 0)
    tangent = point(angle + math.pi / 2, 1, 0)
    center = radial * 1.86
    rng = random.Random(1009 + index)
    # Cada cara ancha conserva el mismo marco, con roturas distintas por pilar.
    section = ((-.72,-1), (.72,-1), (1,-.72), (1,.72),
               (.72,1), (-.72,1), (-1,.72), (-1,-.72))
    courses = (
        (.10,.49,.52), (.26,.53,.53), (.43,.51,.49), (.53,.42,.42),
        (.61,.43,.43), (.71,.34,.36), (1.06,.33,.35), (1.48,.31,.33),
        (1.97,.29,.31), (2.42,.28,.28), (height-.65,.25,.26),
        (height-.54,.30,.30), (height-.43,.31,.31),
        (height-.30,.28,.26), (height-.17,.23,.24), (height,.13,.19),
    )
    edges = [rng.uniform(.93, 1.07) for _ in section]
    crown = [rng.uniform(-.11, .035) for _ in section]
    previous = None
    for course, (z, width, depth) in enumerate(courses):
        row = []
        for corner, (u, v) in enumerate(section):
            bevel = edges[corner] + rng.uniform(-.022, .022)
            lean = z/height * .16
            fracture = max(0, z - (height - .4)) * (-.35 if index % 2 else .33)
            xy = center + tangent*(u*width*bevel + lean*.25 + fracture)
            xy += radial*(v*depth*bevel - lean)
            chipped = crown[corner] if z > height-.30 else rng.uniform(-.035, .035)
            tint = 1.47 + .36*math.sin(corner*2.61 + index)
            tint += rng.uniform(-.23, .27) + .16*z
            if course in (3, 5, 10, 13):
                tint -= .53
            palette = CUT if course == 12 else SLATE
            row.append(piece.add(xy + Vector((0,0,z+chipped)), tone(palette,tint)))
        if previous is None:
            piece.faces.append(tuple(reversed(row)))
        else:
            piece.join(previous, row)
        previous = row
    piece.faces.append(tuple(previous))
    if blockout:
        return
    # Sobre la cara exterior e interior, teselas con bordes achaflanados y
    # un recorrido partido en tres segmentos, legible a distancia.
    for sign in (1, -1):
        track = ((-.052, .94, .355, .07), (.10, 1.19, .341, .10),
                 (.10, 1.57, .327, .08), (-.08, 1.81, .318, .09),
                 (-.08, 2.11, .300, .10), (.06, 2.32, .289, .062))
        for (u0,z0,d0,w0),(u1,z1,d1,w1) in zip(track, track[1:]):
            corners = ((u0-w0/2,z0,d0), (u0+w0/2,z0,d0),
                       (u1+w1/2,z1,d1), (u1-w1/2,z1,d1))
            tile = []
            backing = []
            for u, z, d in corners:
                xy = center + tangent*(u*sign + z/height*.04)
                xy -= radial*(z/height*.16)
                front = xy + radial*sign*(d+.026) + Vector((0,0,z))
                tile.append(piece.add(front, tone(WATER, 2.15 + u*3 + z*.28)))
                backing.append(piece.add(front-radial*sign*.07, tone(CUT, .68)))
            piece.faces.append(tuple(reversed(tile)))
            piece.join(tile, backing)


def pedestal(piece, blockout=False):
    apron = [(0,1.49),(.028,1.50),(.061,1.52),(.13,1.45),(.15,1.36)]
    platform = [(.105,1.37),(.164,1.42),(.343,1.27),(.392,1.07)]
    tier(piece,[(z,r*BASE_SPREAD) for z,r in apron],430,24)
    tier(piece,[(z,r*BASE_SPREAD) for z,r in platform],43)
    tier(piece,[(.364,1.01),(.406,.943),(.448,.837),(.463,.85),(.546,.76)],440,16)
    tier(piece,[(.49,.74),(.548,.71),(.568,.74),(.648,.62),(.712,.50)],400,16)
    tier(piece,[(.676,.51),(.733,.54),(.776,.425),(.725,.34)],415,16,palette=CUT)
    for index in range(len(PILLAR_HEIGHTS)):
        pillar(piece, index, blockout)
    if blockout:
        return []
    smooth_faces = []
    for i in range(4):
        smooth_faces.extend(panel(piece,-math.pi/2+i*math.pi/2,i))
    # Dientes de borde: roturas y apoyos asimétricos integrados en el zócalo.
    rng=random.Random(631)
    for i in range(12):
        a=(i+.5)*TAU/12
        r=rng.uniform(.046,.097)
        c=point(a,rng.uniform(1.38,1.47)*BASE_SPREAD,0)
        h=rng.uniform(.086,.155)
        tier(piece,[(0,r*.99),(.046,r),(h,r*.66)],600+i,5,offset=(c.x,c.y))
    # Pequeñas teselas enclavadas alrededor de la cavidad de la piedra.
    for i in range(9):
        a=i*TAU/9 + .05
        t=point(a,.773,0)
        tier(piece,[(.494,.049),(.535,.072),(.555,.047)],671+i,5,palette=WATER,offset=(t.x,t.y))
    return smooth_faces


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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    blockout='--bloque' in args
    scene=bpy.context.scene
    collection=bpy.data.collections.new('Piedra Pintada')
    scene.collection.children.link(collection)
    base, gem=Piece(),Piece()
    smooth_faces = pedestal(base,blockout)
    crystal(gem,blockout)
    for vertex in gem.vertices:
        vertex.x *= 1.34
        vertex.y *= 1.34
        if vertex.z > 0:
            vertex.z *= 1.45
    stone=color_material('Andesita azul grisácea · color por vértice')
    blue=color_material('Cristal de viaje · color por faceta')
    shader=blue.node_tree.nodes.get("Principled BSDF")
    shader.inputs['Roughness'].default_value=.30
    shader.inputs['Metallic'].default_value=.17
    shader.inputs['Emission Color'].default_value=(.014,.17,.20,1)
    shader.inputs['Emission Strength'].default_value=.26
    base_node=base.object('p_base',stone,collection,False)
    for index in smooth_faces:
        base_node.data.polygons[index].use_smooth = True
    gem_node=gem.object('p_cristal',blue,collection,False)
    export([base_node,gem_node],OUT / ('bloque.glb' if blockout else 'piedra_viaje.glb'))
    if not blockout:
        gem_node.location.z=CRYSTAL_OFFSET
        gem_node['offset_juego_m']=CRYSTAL_OFFSET
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'piedra_viaje.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
