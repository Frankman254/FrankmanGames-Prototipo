"""Objetos del mundo de Azuero, franco de dependencias de arte externas.

blender -b --python scripts/blender/objetos_azuero.py -- work/codex-cdxviejo04
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fg
from corotu import Piece, bark_tube, foliage, leaflet_sprays
from muelle_iguanera import cable, fit_export, hoop, old_bounds
from pueblo_azuero import bake_palette, mat

TAU = math.tau
ROOT = Path(__file__).resolve().parents[2]
KEYS = {
    'alzador': ('a_alzador',),
    'monedas': ('b_monedas',),
    'bolsa': ('b_bolsa', 'b_cinta'),
    'cofre-botin': ('b_cofre', 'b_herraje'),
    'telar': ('t_telar_madera', 't_telar_tela'),
    'alambique': ('t_alambique_madera', 't_alambique_cobre'),
    'yunque': ('t_yunque_madera', 't_yunque_hierro'),
    'arbol': ('r_arbol_tronco', 'r_arbol_copa'),
    'planta': ('r_planta',),
    'roca': ('r_roca', 'r_veta'),
    'aro': ('r_aro',),
}
TINTS = {
    'a_alzador': '7c9098', 'b_monedas': 'ffc64c', 'b_bolsa': 'ba925c',
    'b_cinta': 'efbd5a', 'b_cofre': '9b6941', 'b_herraje': 'efb95c',
    't_telar_madera': 'a17a53', 't_telar_tela': 'bd5a52',
    't_alambique_madera': 'a17a53', 't_alambique_cobre': 'c57b52',
    't_yunque_madera': 'a17a53', 't_yunque_hierro': '83888f',
    'r_arbol_tronco': '92724b', 'r_arbol_copa': '72894a', 'r_planta': '8ba450',
    'r_roca': '96928a', 'r_veta': 'b6a173', 'r_aro': 'fada86',
}


def palette():
    return {key: tuple(mat(f'{key} · {i + 1}', color, rough=rough, metallic=metal)
                       for i, color in enumerate(colors))
            for key, (colors, rough, metal) in {
        'wood': (('a06c49', 'b58356', '634433', 'd4a577'), .89, 0),
        'copper': (('c78856', 'dcaa76', '865343', 'efd4a3'), .59, .24),
        'steel': (('687178', 'a2acac', '414954', 'c4c7bc'), .68, .15),
        'gold': (('dab578', 'ffdb90', '946939', 'ffebae'), .62, .2),
        'cloth': (('c29968', 'd5b07e', '8c6954', 'e0c4a1'), .96, 0),
        'weave': (('a75754', 'd2a191', '733e3c', 'e3c3a0'), .93, 0),
        'stone': (('909991', 'adafa3', '575e60', 'c3b9a0'), .92, 0),
        'bark': (('87664b', 'ae8961', '573e31', 'cca480'), .97, 0),
        'leaf': (('829557', 'a7a868', '526744', 'bdba77'), .94, 0),
        'ore': (('b4a373', 'd4c08c', '7d745e', 'e2d0a4'), .70, .10),
    }.items()}


def loft(b, rows, colors, cap=True):
    """Anillos del mismo orden, con caras laterales y extremos opcionales."""
    for a, c, color in zip(rows[:-1], rows[1:], colors):
        for j, p in enumerate(a):
            k = (j + 1) % len(a)
            b.card((p, a[k], c[k], c[j]), color)
    if cap:
        for row, color in ((rows[0], colors[0]), (rows[-1], colors[-1])):
            center = tuple(sum(p[i] for p in row) / len(row) for i in range(3))
            for j, p in enumerate(row):
                vs = [b.bm.verts.new(q) for q in (center, p, row[(j + 1) % len(row)])]
                b._finish(vs, [b.bm.faces.new(vs)], color, None)


def radial(x, y, layers, sides, relief=0):
    result = []
    for radius, depth, z, angle in layers:
        row = []
        for j in range(sides):
            a = j * TAU / sides
            r = 1 + relief * (.62 * math.sin(3 * a + z * 2) + .38 * math.cos(7 * a))
            row.append((x + r * radius * math.cos(a + angle),
                        y + r * depth * math.sin(a + angle), z))
        result.append(row)
    return result


def lathe(b, x, y, profile, colors, sides, relief=0, cap=True):
    loft(b, radial(x, y, [(r, r, z, 0) for z, r in profile], sides, relief), colors, cap)


def chamfer(b, center, size, edge, base, highlight):
    x, y, z = center
    w, d, h = (s / 2 for s in size)
    e = min(edge, w*.46, d*.46, h*.46)
    rows = []
    for z0, inset in ((z-h,e), (z-h+e,0), (z+h-e,0), (z+h,e)):
        a, c = w-inset*.5, d-inset*.5
        rows.append([(x+u,y+v,z0) for u,v in ((-a+e,-c),(a-e,-c),(a,-c+e),
                     (a,c-e),(a-e,c),(-a+e,c),(-a,c-e),(-a,-c+e))])
    loft(b, rows, (base, base, highlight))


def plank(b, center, size, m, rng, lod, turned=False):
    x, y, z = center
    w, d, h = size
    chamfer(b, center, size, .021, m[rng.randrange(2)], m[3])
    for _ in range(2 if lod else 6):
        x0 = x + rng.uniform(-.29,.04) * w
        z0 = z + rng.uniform(-.37,.37) * h
        length = rng.uniform(.21,.50) * w
        if turned:
            y0 = y + rng.uniform(-.3,.04)*d
            cable(b, [(x+w*.493,y0,z0),(x+w*.497,y0+.15*d,z0+.11*h),
                      (x+w*.494,y0+.27*d,z0+.16*h)], min(.009,d*.03), m[2], 3)
        else:
            cable(b, [(x0,y-d*.50,z0),(x0+.45*length,y-d*.508,z0+.055*h),
                      (x0+length,y-d*.501,z0+.017*h)], min(.007,h*.08), m[2], 3)


def rivet(b, x, y, z, size, material):
    b.tube((x,y,z),(x,y-size*.42,z),size,size*.73,material,sides=6)


def alzador(b, m, rng, lod):
    stone, metal = m['stone'], m['gold']
    lathe(b, 0, 0, [(0,.88),(.06,1.025),(.16,1.035),(.21,.92),(.28,.87),(.33,.69)],
          (stone[2],stone[0],stone[1],stone[0],stone[1]), 12, .06)
    lathe(b, 0, 0, [(.32,.64),(.44,.62),(.48,.53),(.59,.53),(.63,.40)],
          (stone[0],stone[2],stone[0],stone[1]), 10, .03)
    for j in range(6 if lod else 12):
        a=j*TAU/(6 if lod else 12)
        cable(b, [(.71*math.cos(a), .71*math.sin(a), .333),
                  (.78*math.cos(a+.08), .78*math.sin(a+.08), .324),
                  (.89*math.cos(a+.04), .89*math.sin(a+.04), .288)], .018, stone[2], 3)
    rows = radial(0, 0, [(.38,.29,.60,.39),(.32,.26,.79,.39),(.29,.25,1.06,.39),
                         (.24,.22,2.15,.39),(.20,.17,2.44,.39),(.09,.09,2.69,.39),
                         (.02,.02,2.75,.39)], 8, .095)
    loft(b,rows,(stone[0],stone[1],stone[0],stone[1],stone[0],stone[3]))
    plaque=[(-.125,-.233,1.12),(.125,-.233,1.12),(.123,-.212,2.08),
            (0,-.204,2.24),(-.12,-.215,2.08)]
    b.poly(plaque,[(x,y-.037,z) for x,y,z in plaque],stone[2])
    for z in (1.36,1.57,1.79,1.99):
        cable(b,[(-.095,-.272,z),(0,-.278,z+.093),(.092,-.273,z)],.021,stone[3],4)
    b.blob((0,-.269,1.22),(.052,.038,.059),metal[1],subdiv=1)


def coins(b, m, rng, lod):
    gold=m['gold']
    locations=[(-.072,.065,.014),(.065,.069,.015),(.073,-.049,.012),
               (-.045,-.044,.048),(-.048,-.046,.081),(.036,.014,.109)]
    for i,(x,y,z) in enumerate(locations):
        if lod and i in (2,4):
            continue
        r=.065 + .009*(i%3)
        lathe(b,x,y,[(z,r*.87),(z+.005,r),(z+.018,r),(z+.025,r*.85)],
              (gold[2],gold[i%2],gold[1]),10 if lod else 16)
        if not lod:
            hoop(b,(x,y,z+.025),r*.73,.0028,gold[2],segments=12)
        b.blob((x,y,z+.026),(.019,.013,.0038),gold[3],subdiv=1)
        for a in range(4):
            ang=a*TAU/4
            b.blob((x+.03*math.cos(ang),y+.03*math.sin(ang),z+.026),
                   (.004,.004,.0028),gold[0],subdiv=1)


def sack(b, m, rng, lod):
    cloth=m['cloth']
    rows=radial(0,0,[(.1,.11,0,.03),(.153,.165,.046,.01),(.17,.18,.12,.06),
                      (.154,.148,.204,-.06),(.123,.139,.249,.015),(.053,.052,.299,0),
                      (.067,.063,.381,-.06),(.083,.086,.398,.025)],(10 if lod else 18),.15)
    loft(b, rows, (cloth[2],cloth[0],cloth[1],cloth[0],cloth[1],cloth[2],cloth[0]))
    seams=[(-.029,-.108,.01),(-.053,-.149,.048),(-.066,-.179,.121),
           (-.033,-.148,.207),(-.032,-.112,.257),(-.016,-.050,.299)]
    cable(b,seams,.006,cloth[2],4)
    for a,c in zip(seams[::2] if lod else seams, seams[2::2] if lod else seams[1:]):
        p=[(a[i]+c[i])/2 for i in range(3)]
        cable(b,[(p[0]-.013,p[1]-.009,p[2]-.005),(p[0]+.014,p[1]-.009,p[2]+.006)],.003,cloth[3],3)


def drawstring(b, m, rng, lod):
    gold=m['gold']
    for shift in (.298,.310):
        hoop(b,(0,0,shift),.050,.0049,gold[0],gold[1],segments=10 if lod else 18)
    cable(b,[(-.017,-.047,.309),(.011,-.057,.304),(.018,-.045,.295),(.009,-.041,.311)],
          .0058,gold[2],5)
    cable(b,[(.012,-.049,.307),(.041,-.053,.303),(.049,-.043,.289)],.0048,gold[1],4)


def chest_base(b, w, d, h, m, rng, lod, large):
    wood, steel=m['wood'],m['steel']
    chamfer(b,(0,0,.045*h),(w*.99,d*.99,h*.09),.028*w,wood[2],wood[1])
    for s in (-1,1):
        for j in range(3):
            z=(.18+j*.232)*h
            plank(b,(0,s*d*.439,z),(w*.91,d*.118,.228*h),wood,rng,lod or large)
        for x in (-w*.453,w*.453):
            chamfer(b,(x,s*d*.438,h*.46),(w*.08,d*.126,h*.84),.026*w,wood[2],wood[1])
        if large:
            for j in range(3):
                z=(.18+j*.232)*h
                plank(b,(s*w*.444,0,z),(w*.112,d*.79,.227*h),wood,rng,True,turned=s>0)
    if large:
        b.box((0,0,h*.09),(w*.85,d*.84,h*.12),wood[1])
        for side in (-1,1):
            b.box((0,side*d*.372,h*.48),(w*.84,d*.035,h*.77),wood[2])
            b.box((side*w*.383,0,h*.48),(w*.04,d*.79,h*.77),wood[2])
    else:
        b.box((0,0,h*.32),(w*.86,d*.84,h*.64),wood[0])
    chamfer(b,(0,-d*.442,h*.924),(w*.94,d*.112,h*.125),.027*w,wood[2],wood[1])
    chamfer(b,(0,d*.442,h*.924),(w*.94,d*.112,h*.125),.027*w,wood[2],wood[1])
    for sign in (-1,1):
        chamfer(b,(sign*w*.452,0,h*.925),(w*.09,d*.89,h*.124),.024*w,wood[2],wood[1])
        if large:
            z=h*.97
            b.tube((sign*w*.31-w*.082,d*.505,z),(sign*w*.31+w*.082,d*.505,z),
                   .045,.045,steel[2],sides=10)


def lid_shell(b, w, d, h, z, colors, lod):
    thick = w*.040
    span = 8 if lod else 12
    # La cara inferior sigue el arco: se ve el espesor de las duelas al abrir.
    curve=[(d*.49*t,z+h*(max(0,1-t*t)**.66)-thick*.32)
           for i in range(span+1) for t in (-1+2*i/span,)]
    cap=[(-d*.486,z-thick*.84),(.486*d,z-thick*.84),*reversed(curve)]
    for side in (-1,1):
        b.poly([(side*w*.433,y,v) for y,v in cap],[(side*w*.474,y,v) for y,v in cap],colors[2])
        if not lod:
            rail=[(side*w*.477,y*.89,z+(v-z)*.78) for y,v in curve]
            cable(b,rail,w*.008,colors[1],4)
    for i in range(span):
        points=[]
        for j in (i,i+1):
            t=-1+2*j/span
            points.append((t*d*.49,z+h*(max(0,1-t*t)**.66)))
        (y1,z1),(y2,z2)=points
        chamfered = .003*w
        template=[(y1+chamfered,z1),(y2-chamfered,z2),(y2-chamfered,z2-thick),
                  (y1+chamfered,z1-thick)]
        b.poly([(-w*.482,y,q) for y,q in template],[(w*.482,y,q) for y,q in template],
               colors[(i//2+i)%2])
        if not lod:
            cable(b,[(-w*.43,y1*.6+y2*.4,z1*.6+z2*.4+.001*w),
                     (-w*.16,y1*.55+y2*.45,z1*.55+z2*.45+.002*w),
                     (w*.27,y1*.64+y2*.36,z1*.64+z2*.36+.001*w)],.0035*w,colors[2],3)


def straps(b, w, d, h, z, material, lod, large):
    bands = (-.375,.375)
    for x in bands:
        x *= w
        band=.078*w
        for j in range(10 if lod else 14):
            div=10 if lod else 14
            t1=-1+2*j/div
            t2=-1+2*(j+1)/div
            arc=lambda t: z+h*(max(0,1-t*t)**.66)+.013*w
            y1,y2=t1*d*.50,t2*d*.50
            b.card(((x-band/2,y1,arc(t1)),(x+band/2,y1,arc(t1)),
                    (x+band/2,y2,arc(t2)),(x-band/2,y2,arc(t2))),
                   material[0])
            if not lod and j%3==1:
                b.blob((x,(y1+y2)/2,arc((t1+t2)/2)+.005),
                       (.013*w,.012*w,.006*w),material[1],subdiv=1)
        chamfer(b,(x,-d*.502,z-.037*w),(band,.027*w,.102*w),.006*w,material[0],material[1])
        if not large:
            chamfer(b,(x,-d*.505,z*.42),(band,.025*w,z*.78),.007*w,material[2],material[0])
    y=-d*.54
    chamfer(b,(0,y,z+.016*w),(.192*w,.063*w,.187*w),.017*w,material[2],material[1])
    chamfer(b,(0,y-.041*w,z+.018*w),(.129*w,.026*w,.139*w),.013*w,material[0],material[1])
    for x in (-.064*w,.064*w):
        rivet(b,x,y-.029*w,z+.076*w,.011*w,material[1])


def small_chest(b, m, rng, lod):
    chest_base(b,.42,.28,.208,m,rng,lod,False)
    lid_shell(b,.42,.28,.112,.217,m['wood'],lod)


def small_hardware(b, m, rng, lod):
    gold=m['gold']
    straps(b,.42,.30,.115,.216,gold,lod,False)
    for x in (-.151,.151):
        for y in (-.118,.118):
            chamfer(b,(x,y,.032),(.018,.028,.070),.003,gold[0],gold[1])
    b.blob((0,-.175,.218),(.012,.007,.015),gold[2],subdiv=1)


def loom(b, m, rng, lod):
    wood, steel=m['wood'],m['steel']
    for s in (-1,1):
        x=s*.82
        chamfer(b,(x,0,.088),(.215,.80,.176),.038,wood[2],wood[1])
        plank(b,(x,0,.86),(.16,.20,1.54),wood,rng,lod)
        b.tube((x,.316,.134),(x,.082,.74),.073,.055,wood[0],sides=5)
        chamfer(b,(x,0,1.625),(.229,.214,.206),.031,wood[2],wood[1])
        for z in (.40,.59,1.39,1.59):
            rivet(b,x,-.113,z,.032,steel[1])
    for y,z,diam in ((.18,.23,.14),(0,.54,.074),(-.021,1.58,.093),(.045,1.69,.096)):
        b.tube((-.947,y,z),(.947,y,z),diam*.51,diam*.51,wood[0],sides=9)
        for x in (-.856,.857):
            b.tube((x-.026,y,z),(x+.026,y,z),diam*.65,diam*.65,steel[1],sides=9)
    handle=[(.87,-.014,.564),(.914,-.18,.505),(.944,-.181,.435)]
    cable(b,handle,.022,steel[0],6)


def textile(b, m, rng, lod):
    weave=m['weave']
    nx,nz=(16,21) if lod else (24,29)
    for i in range(nx):
        x1,x2=-.70+1.4*i/nx,-.70+1.4*(i+1)/nx
        for j in range(nz):
            z1,z2=.56+.99*j/nz,.56+.99*(j+1)/nz
            stripe=(j+abs(i-nx//2)*2)%(nz//3)
            pattern=weave[0]
            if stripe in (0,1):
                pattern=weave[1]
            if (i%9==1 and j%3==1) or min(i,nx-i-1)<2:
                pattern=weave[2]
            if (j<3 or j>=nz-3) and i%4==1:
                pattern=weave[3]
            y=lambda x,z: -.035+.010*math.sin(x*9+z*4)*math.sin((z-.54)*3)
            b.card(((x1,y(x1,z1),z1),(x2,y(x2,z1),z1),
                    (x2,y(x2,z2),z2),(x1,y(x1,z2),z2)),pattern)
    for i in range(12):
        x1,x2=-.70+1.4*i/12,-.70+1.4*(i+1)/12
        b.card(((x2,-.022,.56),(x1,-.022,.56),(x1,-.022,1.55),(x2,-.022,1.55)),weave[2])
    for i in range(16 if lod else 33):
        n=16 if lod else 33
        x=-.66+1.32*i/(n-1)
        for z,s in ((.56,-1),(1.55,1)):
            cable(b,[(x,-.037,z),(x+.009*math.sin(i),-.039,z+s*.052)],
                  .0039,weave[3 if i%3 else 2],3)


def still_base(b, m, rng, lod):
    wood,steel=m['wood'],m['steel']
    for x in (-.41,.47,1.01):
        for y in (-.35,.35):
            chamfer(b,(x,y,.25),(.16,.16,.50),.025,wood[2],wood[1])
    for i in range(6):
        y=(i-2.5)*.181
        plank(b,(.30,y,.554),(1.70,.171,.102),wood,rng,True)
        for x in (-.42,1.01):
            b.tube((x,y,.592),(x,y,.607),.021,.017,steel[2],sides=5)
    for y in (-.375,.375):
        chamfer(b,(.30,y,.32),(1.55,.097,.106),.019,wood[0],wood[1])
        b.tube((-.36,y,.19),(.425,y,.46),.048,.046,wood[1],sides=5)
    for i in range(3):
        chamfer(b,(.82,.074+.143*i,.161),(.47,.133,.070),.017,wood[0],wood[1])


def still(b, m, rng, lod):
    copper, gold=m['copper'],m['gold']
    sides=11 if lod else 16
    lathe(b,0,0,[(.42,.33),(.48,.393),(.57,.405),(.64,.425),(.78,.44),(.92,.425),
                   (1.035,.376),(1.12,.286),(1.18,.168),(1.25,.100),(1.27,.088)],
          (copper[2],copper[0],copper[1],copper[0],copper[0],
           copper[1],copper[0],copper[1],copper[1],copper[2]),sides,.025)
    for z,r,c in ((.552,.411,0),(.705,.441,2),(1.054,.363,0),(1.25,.112,1)):
        hoop(b,(0,0,z),r,.012,copper[c],copper[3],segments=8 if lod else 11)
    for i in range(8 if lod else 12):
        a=i*TAU/(8 if lod else 12)
        b.blob((.443*math.cos(a),.443*math.sin(a),.711),(.015,.015,.016),gold[1],subdiv=1)
    path=[(0,0,1.26),(.015,0,1.38),(.111,0,1.48),(.261,0,1.49),
          (.453,-.008,1.43),(.599,-.028,1.33),(.738,-.077,1.20),
          (.854,-.113,1.13),(.879,-.145,1.03),(.888,-.145,.87)]
    cable(b,path,.058,copper[1],6 if lod else 12)
    b.tube((.888,-.145,.86),(.888,-.145,.97),.066,.066,copper[2],sides=10)
    lathe(b,.865,-.14,[(.32,.102),(.345,.125),(.477,.127),(.49,.116)],
          (copper[2],copper[0],copper[1]),9 if lod else 14)
    b.tube((0,-.382,.972),(0,-.454,.972),.070,.058,copper[2],sides=8)
    rivet(b,0,-.458,.969,.034,gold[1])


def anvil_log(b, m, rng, lod):
    wood, steel=m['bark'],m['steel']
    sides=12 if lod else 18
    treads=radial(.039,0,[(.377,.434,-.03,.03),(.408,.459,.025,-.02),
                   (.347,.396,.119,.025),(.325,.367,.325,-.03),
                   (.338,.375,.482,.025),(.307,.351,.548,.025)],sides,.123)
    loft(b,treads,(wood[2],wood[0],wood[2],wood[0],wood[3]))
    for j in range(9 if lod else 18):
        a=j*TAU/(9 if lod else 18)
        cable(b,[(.039+.399*math.cos(a),.453*math.sin(a),.069),
                 (.039+.341*math.cos(a+.04),.402*math.sin(a+.04),.192),
                 (.039+.337*math.cos(a-.03),.389*math.sin(a-.03),.42)],
              .011,wood[1 if j%3 else 2],4)
    hoop(b,(.039,0,.112),.399,.021,steel[2],segments=sides)
    for r in (.125,.194,.26):
        hoop(b,(.04,0,.547),r,.005,wood[2],segments=sides)


def anvil(b, m, rng, lod):
    steel=m['steel']
    for z,w,d,h,e in ((.594,.89,.51,.103,.044),(.68,.57,.42,.13,.041),
                      (.813,.74,.46,.17,.049),(.942,.91,.515,.141,.039)):
        chamfer(b,(.006,.015,z),(w,d,h),e,steel[0],steel[1])
    for x in (-.392,.396):
        chamfer(b,(x,.015,.556),(.117,.55,.068),.020,steel[2],steel[0])
    points=[(.407,.84),(.523,.849),(.766,.889),(.916,.934),(.868,.972),
            (.678,.998),(.446,1.006)]
    rows=[[(x,-.20*(1-(x-.40)*1.8),z) for x,z in points],
          [(x,.235*(1-(x-.40)*1.8),z) for x,z in points]]
    b.poly(*rows,steel[1])
    chamfer(b,(-.144,-.093,1.012),(.105,.105,.012),.006,steel[2],steel[0])
    for x in (-.27,-.11,.166):
        cable(b,[(x,-.214,.843),(x+.035,-.221,.868),(x+.057,-.222,.862)],
              .009,steel[2],3)


def tree_trunk(b, m, rng, lod):
    bark=m['bark']
    paths=[
       ([(0,0,0),(-.052,.014,.59),(.037,-.028,1.28),(-.072,.04,2.12),(.04,.004,2.73)],
        [.31,.263,.192,.106,.061]),
       ([(.01,-.023,1.20),(.21,.011,1.59),(.42,.17,1.88),(.56,.28,2.24)],
        [.16,.12,.068,.026]),
       ([(-.032,.037,1.39),(-.225,-.149,1.81),(-.392,-.24,2.15),(-.513,-.34,2.50)],
        [.145,.116,.070,.027]),
       ([(-.09,.059,1.67),(-.148,.28,1.86),(-.248,.497,2.21),(-.36,.58,2.49)],
        [.102,.079,.052,.022]),
    ]
    mesh=Piece()
    for index,(way,radii) in enumerate(paths):
        points=list(map(Vector,way))
        if not lod and index==0:
            refined=[]
            for a,c,ra,rc in zip(points,points[1:],radii,radii[1:]):
                refined.append((a,ra))
                mid=a.lerp(c,.5)
                mid.x+=rng.uniform(-.027,.027)
                mid.y+=rng.uniform(-.024,.024)
                refined.append((mid,(ra+rc)*.5))
            refined.append((points[-1],radii[-1]))
            points,radii=zip(*refined)
        bark_tube(mesh,points,radii,8 if lod else 12,index*1.7,flattened=.92)
    for i in range(6 if lod else 9):
        a=i*TAU/(6 if lod else 9)
        c,s=math.cos(a),math.sin(a)
        bark_tube(mesh,[Vector((.12*c,.12*s,.44)),Vector((.31*c,.25*s,.13)),
                        Vector((.53*c,.40*s,.017))],[.107,.075,.022],6 if lod else 9,a)
    copy_colored_faces(b,mesh,bark,.20)


def copy_colored_faces(b, piece, colors, peak):
    vertices=[b.bm.verts.new(co) for co in piece.vertices]
    tones=(colors[2],colors[0],colors[1],colors[3])
    for corners in piece.faces:
        face=b.bm.faces.new([vertices[i] for i in corners])
        light=sum(max(piece.colors[i][:3]) for i in corners)/len(corners)/peak
        slot=min(3,int(light*3.0))
        b._finish(list(face.verts),[face],tones[slot],None)


def canopy(b, m, rng, lod):
    leaf=m['leaf']
    mesh=Piece()
    crowns=[(-.72,.28,2.54,.50,.51,.53),(.64,-.26,2.75,.61,.47,.52),
            (-.45,-.55,3.14,.74,.55,.50),(.62,.42,3.18,.76,.59,.49),
            (.03,-.22,3.97,.70,.66,.56),(-.45,.32,3.62,.61,.58,.51),
            (.46,.25,4.13,.48,.51,.49),(.64,-.37,3.60,.48,.46,.38)]
    for i,(x,y,z,w,d,h) in enumerate(crowns):
        center=Vector((x,y,z))
        foliage(mesh,center,w,d,h,i*.64,i*.83,(i%4)*.23-.37,lod,contour=13)
        if not lod:
            for j in range(2):
                a=j*2.4+i
                shoot=center+Vector((w*.84*math.cos(a),d*.77*math.sin(a),rng.uniform(-.17,.22)))
                foliage(mesh,shoot,w*.29,d*.28,h*.54,a,j+i,-.17,True,contour=8)
            leaflet_sprays(mesh,rng,center,w,d,i*.64,i*.83,.07,count=2)
    copy_colored_faces(b,mesh,leaf,.26)


def leaf_blade(b, p, direction, reach, height, width, colors, lod):
    c,s=math.cos(direction),math.sin(direction)
    x,y,z=p
    steps=4 if lod else 7
    rows=[]
    for i in range(steps+1):
        t=i/steps
        w=width*max(.025,math.sin(math.pi*t)**.86)
        q=(x+c*reach*t,y+s*reach*t,z+math.sin(t*1.9)*height)
        rows.append(((q[0]+s*w,q[1]-c*w,q[2]-.43*w),q,
                     (q[0]-s*w,q[1]+c*w,q[2]-.54*w)))
    for a,e in zip(rows,rows[1:]):
        b.card((a[0],a[1],e[1],e[0]),colors[0])
        b.card((a[1],a[2],e[2],e[1]),colors[1])
        underneath=lambda points: tuple((x,y,z-.0016) for x,y,z in points)
        b.card(underneath((a[2],a[1],e[1],e[2])),colors[2])
        b.card(underneath((a[1],a[0],e[0],e[1])),colors[2])
    cable(b,[row[1] for row in rows],.0045,colors[2],3)


def plant(b, m, rng, lod):
    leaf=m['leaf']
    lathe(b,0,0,[(0,.12),(.08,.15),(.208,.081)],(leaf[2],leaf[0]),8)
    for k,(n,reach,high,width) in enumerate(((8,.81,.25,.147),(6,.59,.50,.108),(4,.34,.78,.077))):
        n=n-2 if lod else n
        for i in range(n):
            a=i*TAU/n+k*.7
            leaf_blade(b,(0,0,.068+k*.044),a,reach*rng.uniform(.87,1.1),
                       high*rng.uniform(.75,1.1),width,
                       (leaf[i%2],leaf[(i+1)%2],leaf[2]),lod)
    for i in range(3):
        a=i*TAU/3
        tip=(.08*math.cos(a),.08*math.sin(a),.82+rng.uniform(-.04,.07))
        b.tube((0,0,.18),tip,.017,.010,leaf[1],sides=5)
        b.blob(tip,(.034,.028,.063),leaf[3],subdiv=1)


def rock(b, m, rng, lod):
    stone=m['stone']
    sides=8 if lod else 12
    layers=[(.51,.42,-.09,.12),(.65,.55,.05,.13),(.74,.60,.25,.16),(.68,.57,.34,.18),
            (.65,.54,.40,.18),(.58,.49,.63,.24),(.45,.42,.811,.21),(.28,.29,.935,.27)]
    rows=radial(.025,0,layers,sides,.16)
    for i,row in enumerate(rows):
        rows[i]=[(x,y,z+.092*math.sin(x*2.1+y*3.4)+.031*math.cos(j*6+i*.22))
                 for j,(x,y,z) in enumerate(row)]
    loft(b,rows,(stone[2],stone[0],stone[1],stone[2],stone[0],stone[1],stone[0]))
    for x,y,z,r in ((-.38,-.36,.43,.19),(.52,.16,.45,.15),(.21,.37,.60,.124)):
        b.blob((x,y,z),(r*1.35,r,r*.47),stone[1],subdiv=1 if lod else 2)


def ore(b, m, rng, lod):
    ore=m['ore']
    nodes=[(-.32,-.36,.50,.14,.13,.15),(-.13,-.41,.64,.18,.12,.20),
           (.12,-.38,.80,.15,.12,.22),(.26,-.38,.68,.20,.13,.13),
           (.48,-.34,.49,.16,.16,.21),(.60,.22,.44,.13,.18,.16),
           (.32,.42,.57,.19,.19,.22),(-.36,.32,.55,.15,.15,.12),
           (-.47,-.10,.34,.08,.09,.11),(.15,.57,.42,.11,.09,.10)]
    for i,(x,y,z,w,d,h) in enumerate(nodes):
        if lod and i in (1,3,8,9):
            continue
        rings=radial(x,y,[(w*.66,d*.66,z-h,.2),(w,d,z-h*.15,.2),
                          (w*.69,d*.59,z+h*.45,.68),(w*.11,d*.16,z+h,.86)],
                     5 if lod else 7,.14)
        sx=.095*(1 if i%3 else -1)
        for j,row in enumerate(rings):
            rings[j]=[(px+sx*j/3,py-.059*j/3,pz+.034*math.sin(k*2+j))
                      for k,(px,py,pz) in enumerate(row)]
        loft(b,rings,(ore[2],ore[i%2],ore[3]))


def ring(b, m, rng, lod):
    gold=m['gold']
    lathe(b,0,0,[(-.011,.48),(-.010,.513),(.003,.513),(.013,.499),(.008,.469),
                (.002,.456),(-.011,.48)],(gold[2],gold[0],gold[1],gold[3],gold[1],gold[2]),
          28 if lod else 56,cap=False)


def clean_mesh(builder):
    import bmesh
    bmesh.ops.remove_doubles(builder.bm, verts=list(builder.bm.verts), dist=.00002)
    bmesh.ops.recalc_face_normals(builder.bm, faces=list(builder.bm.faces))


def runtime_shades(obj):
    """El cargador aplica un tinte propio; COLOR_0 aporta el desgaste y el relieve."""
    mesh=obj.data
    colors=mesh.color_attributes.new(name='Desgaste',type='FLOAT_COLOR',domain='CORNER')
    tones=(.80,1.0,.43,1.0)
    index={i:int(material.name.split(' · ')[-1].split('.')[0])-1
           for i,material in enumerate(mesh.materials)}
    for face in mesh.polygons:
        tone=tones[index[face.material_index]]
        for i in face.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[i].vertex_index].co
            shade=tone*(.92+.055*math.sin(x*23+y*31+z*19)+.025*math.sin(x*91-y*72+z*63))
            colors.data[i].color=(shade,shade,shade,1)
    mesh.materials.clear()
    material=mat('Desgaste mate','ffffff')
    shader=material.node_tree.nodes.get('Principled BSDF')
    attr=material.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name=colors.name
    material.node_tree.links.new(attr.outputs['Color'], shader.inputs['Base Color'])
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.material_index=0
    mesh.color_attributes.active_color=colors


def preview_tint(obj):
    material=mat(obj.name+' · previsualización',TINTS[obj.name],rough=.81)
    shader=material.node_tree.nodes.get('Principled BSDF')
    source=material.node_tree.nodes.new('ShaderNodeVertexColor')
    source.layer_name='Desgaste'
    mix=material.node_tree.nodes.new('ShaderNodeMixRGB')
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=1
    mix.inputs[2].default_value=shader.inputs['Base Color'].default_value
    material.node_tree.links.new(source.outputs['Color'],mix.inputs[1])
    material.node_tree.links.new(mix.outputs['Color'],shader.inputs['Base Color'])
    obj.data.materials[0]=material


BUILDERS = dict(zip((node for group in KEYS.values() for node in group),
    (alzador,coins,sack,drawstring,small_chest,small_hardware,loom,textile,still_base,
     still,anvil_log,anvil,tree_trunk,canopy,plant,rock,ore,ring), strict=True))


def export(path, objects, animated):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
                             export_animations=animated,export_animation_mode='NLA_TRACKS',
                             export_apply=False,export_texcoords=False,
                             export_vertex_color='ACTIVE',export_all_vertex_colors=False)


def save_editable(path):
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,copy=True)


def static_catalog(out, lod):
    from validar_objetos_azuero import replace_meshes
    scene=fg.fresh_scene('Objetos del mundo')
    materials=palette()
    bounds=old_bounds('objetos.glb')
    objects=[]
    for i,(name,build) in enumerate(BUILDERS.items()):
        b=fg.Builder(name)
        build(b,materials,random.Random(9044+i),lod)
        clean_mesh(b)
        obj=b.object(scene)
        fit_export(obj,bounds[name])
        runtime_shades(obj)
        objects.append(obj)
    suffix='-lod' if lod else ''
    patch=out/f'piezas{suffix}.glb'
    export(patch,objects,False)
    replace_meshes(ROOT/'assets/models/objetos.glb',patch,out/f'objetos{suffix}.glb',set(BUILDERS))
    for group,names in KEYS.items():
        collection=bpy.data.collections.new(group)
        scene.collection.children.link(collection)
        for name in names:
            obj=bpy.data.objects[name]
            preview_tint(obj)
            collection.objects.link(obj)
            scene.collection.objects.unlink(obj)
            # El editable abre como inventario de trabajo. El GLB conserva la posición neutra.
            idx=list(KEYS).index(group)
            obj.location=(3.9*(idx%4)-5.85,3.25*(idx//4)-3.25,0)
    if not lod:
        bpy.ops.object.select_all(action='DESELECT')
        save_editable(out/'objetos.blend')


def animated_chest(out):
    scene=fg.fresh_scene('Cofre de bisagra',30)
    m=palette()
    rng=random.Random(301)
    bounds=old_bounds('cofre.glb')
    bottom=fg.Builder('FG_Cofre')
    lid=fg.Builder('FG_Cofre_Tapa')
    w,d,h=1.24,.79,.51
    chest_base(bottom,w,d,h,m,rng,False,True)
    for x in (-.463,.463):
        for y in (-.322,.322):
            chamfer(bottom,(x,y,.06),(.15,.147,.115),.022,m['steel'][2],m['steel'][1])
        chamfer(bottom,(x,-.399,.25),(.112,.040,.423),.015,m['steel'][2],m['steel'][1])
        for z in (.115,.453):
            rivet(bottom,x,-.423,z,.019,m['gold'][1])
    lid_shell(lid,w,d,.252,.54,m['wood'],True)
    straps(lid,w,d,.252,.54,m['steel'],False,True)
    gem=mat('Piedra azul del cerrojo','76cce9',rough=.37,glow=.12)
    lid.blob((0,-.50,.561),(.064,.039,.084),gem,subdiv=1)
    for b in (bottom,lid):
        clean_mesh(b)
    body=bottom.object(scene)
    flap=lid.object(scene,parent=body,location=(0,.388,.5))
    for obj in (body,flap):
        fit_export(obj,bounds[obj.name])
    bake_palette((body,flap))
    clips={
        'Abrir':[(1,0),(5,2.5),(9,0),(12,1.5),(15,0),(28,108),(33,97),(38,100)],
        'Cerrar':[(1,100),(6,104),(20,0),(23,1.8),(26,0)],
    }
    actions=[fg.key_rotation(flap,name,keys,scale=-1) for name,keys in clips.items()]
    fg.to_tracks(flap,actions)
    scene.frame_set(1)
    flap.rotation_euler=(0,0,0)
    export(out/'cofre.glb',[body,flap],True)
    for track in flap.animation_data.nla_tracks:
        track.mute=track.name=='Cerrar'
    scene.frame_set(1)
    save_editable(out/'cofre.blend')


if __name__=='__main__':
    arguments=sys.argv[sys.argv.index('--')+1:]
    out=Path(arguments[0]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    static_catalog(out,False)
    static_catalog(out,True)
    animated_chest(out)
