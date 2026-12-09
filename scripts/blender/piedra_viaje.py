"""Piedra Pintada original; exporta dos nodos para el pedestal y el cristal."""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'work/codex-cdxblender02/tallada'
sys.path.insert(0, str(ROOT / 'scripts/blender'))
from corotu import Piece, color_material, export, point, tone

SLATE = ((.21,.25,.27),(.32,.39,.41),(.46,.51,.49),(.60,.60,.53))
CUT = ((.18,.19,.18),(.29,.32,.30),(.47,.49,.41),(.66,.61,.47))
GEM = ((.08,.24,.34),(.12,.53,.62),(.26,.75,.79),(.72,.95,.91))
WATER = ((.08,.28,.34),(.16,.46,.52),(.27,.61,.64),(.50,.72,.69))
OCHRE = ((.25,.19,.14),(.43,.30,.18),(.68,.48,.25),(.79,.65,.37))
TAU = math.tau
CRYSTAL_OFFSET = 1.6
PILLAR_HEIGHTS = (4.05, 4.26, 4.15, 4.32)
PILLAR_RADIUS = 3.66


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
    """Continúa los surcos desde el suelo de piedra hasta sus bordes."""
    sides = 40 if blockout else 60
    profiles = (
        # Radio, cota, amplitud del contorno, variación cromática.
        (4.39, 0, 1, -.24), (4.29, .038, 1, .05), (4.10, .140, 1, .20),
        (3.83, .145, .9, .02), (3.68, .143, .65, .15),
        (3.60, .081, .6, -.53), (3.48, .084, .5, -.45),
        (3.39, .126, .45, .10), (2.96, .072, .35, .02),
        (2.08, .057, .25, .08), (1.55, .063, .13, .16),
        (1.47, .022, .10, -.38), (1.34, .024, .08, -.35),
        (1.26, .072, .06, .16), (.80, .080, .05, 0),
    )
    previous = None
    for ring_index, (radius, height, roughness, shade) in enumerate(profiles):
        row = []
        for column in range(sides):
            angle = column * TAU / sides
            wave = math.sin(4 * angle + .10) + .46 * math.sin(11 * angle + .82)
            ripple = math.cos(17 * angle + ring_index * .57)
            # Profundidad fina que aparece también sin color por vértice.
            joint = max(0, (math.cos(12 * angle + .42) - .60) / .40)
            outer_motif = 4 <= ring_index <= 7
            wave_cut = .036 * math.sin(4 * angle + .17) if outer_motif else 0
            z = height + .007 * ripple if ring_index else 0
            z -= .015 * joint if ring_index > 2 else 0
            z -= .025 * joint if outer_motif else 0
            radial = radius + (.12 * wave + .044 * ripple) * roughness + wave_cut
            tint = 1.42 + shade + .29 * wave + .17 * ripple - .38 * joint
            palette = SLATE
            if not blockout and ring_index in (5, 6):
                palette = OCHRE if math.sin(8 * angle + .4) > .02 else CUT
            if not blockout and ring_index in (11, 12):
                palette = WATER if math.cos(6 * angle) > -.30 else CUT
            row.append(piece.add(point(angle, radial, z), tone(palette, tint)))
        if previous is None:
            piece.faces.append(tuple(reversed(row)))
        else:
            piece.join(previous, row)
        previous = row
    piece.faces.append(tuple(previous))


def pillar(piece, index, blockout):
    """Bisel y canal tallado en la sección del monolito, de pie a remate."""
    height = PILLAR_HEIGHTS[index]
    angle = index * math.pi / 2 + .06
    radial = point(angle, 1, 0)
    tangent = point(angle + math.pi / 2, 1, 0)
    center = radial * PILLAR_RADIUS
    rng = random.Random(1009 + index)
    courses = (
        (.04,.62,.54), (.17,.68,.56), (.32,.62,.54), (.42,.53,.50),
        (.51,.55,.51), (.61,.45,.45), (.83,.42,.42), (1.15,.41,.40),
        (1.56,.39,.38), (2.04,.37,.36), (2.46,.36,.34), (2.90,.34,.32),
        (height-.69,.32,.30), (height-.53,.37,.34), (height-.40,.36,.35),
        (height-.25,.29,.28), (height-.12,.24,.23), (height,.14,.16),
    )
    # Las dos caras anchas incluyen la sección en V del grabado. Las tres
    # cotas centrales están hundidas dentro del contorno de la propia piedra.
    corner_scales = [rng.uniform(.95, 1.05) for _ in range(8)]
    crown = [rng.uniform(-.11, .035) for _ in range(8)]
    previous = None
    for course, (z, width, depth) in enumerate(courses):
        row = []
        active = 6 <= course <= 12 and not blockout
        groove = math.sin((course - 6) / 6 * math.pi)**.7 if active else 0
        drift = .29 * math.sin(z * 3.1 + .9 + index * .16)
        notch = groove * .086
        half_width = .14 + .055 * groove
        cut = ((-.72, 0), (drift-half_width-.065, 0), (drift-half_width, notch*.72),
               (drift, notch), (drift+half_width, notch*.72), (drift+half_width+.065, 0), (.72, 0))
        section = (
            [(u, -1, inset) for u, inset in cut]
            + [(1, -.72, 0), (1, .72, 0)]
            + [(u, 1, inset) for u, inset in reversed(cut)]
            + [(-1, .72, 0), (-1, -.72, 0)]
        )
        for corner, (u, v, inset) in enumerate(section):
            rock_corner = corner * 8 // len(section)
            bevel = corner_scales[rock_corner]
            lean = z / height * .19
            fracture = max(0, z - (height - .46)) * (-.33 if index % 2 else .29)
            xy = center + tangent * (u * width * bevel + lean * .25 + fracture)
            xy += radial * (v * (depth * bevel - inset) - lean)
            chipped = crown[rock_corner] if z > height - .27 else rng.uniform(-.017, .017)
            tint = 1.58 + .32 * math.sin(u * 3.4 + v * 2.4 + index)
            tint += rng.uniform(-.18, .20) + .085 * z
            if course in (3, 5, 12, 15):
                tint -= .36
            palette = CUT if course == 14 else SLATE
            if inset > .01:
                palette = WATER
                tint -= .47 * inset / .086
            row.append(piece.add(xy + Vector((0, 0, z + chipped)), tone(palette, tint)))
        if previous is None:
            piece.faces.append(tuple(reversed(row)))
        else:
            piece.join(previous, row)
        previous = row
    piece.faces.append(tuple(previous))


def pedestal(piece, blockout=False):
    plaza(piece, blockout)
    for index in range(len(PILLAR_HEIGHTS)):
        pillar(piece, index, blockout)
    tier(piece,[(.098,.99),(.178,1.00),(.365,.91)],440,16)
    tier(piece,[(.364,1.01),(.406,.943),(.448,.837),(.463,.85),(.546,.76)],440,16)
    tier(piece,[(.49,.74),(.548,.71),(.568,.74),(.648,.62),(.712,.50)],400,16)
    tier(piece,[(.676,.51),(.733,.54),(.776,.425),(.725,.34)],415,16,palette=CUT)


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
    pedestal(base,blockout)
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
    gem_node=gem.object('p_cristal',blue,collection,False)
    export([base_node,gem_node],OUT / ('bloque.glb' if blockout else 'piedra_viaje.glb'))
    if not blockout:
        gem_node.location.z=CRYSTAL_OFFSET
        gem_node['offset_juego_m']=CRYSTAL_OFFSET
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'piedra_viaje.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
