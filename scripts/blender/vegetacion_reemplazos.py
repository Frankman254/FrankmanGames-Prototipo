"""CDX-VEG-02. Regenera en work/ los portes y LOD de la vegetación pendiente."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/blender'))
from arboles_panama import blade, seedpod
from corotu import ROOT, TAU, Piece, bark_maps, bark_tube, color_material, export, foliage, point, tone

OUT = ROOT / 'work/codex-cdxveg02'
PORTES = {'a': (1., 1., 0), 'b': (.72, .69, -1), 'c': (1.34, 1.33, 1)}
# Nombres de las piezas, altura objetivo, radio o semiancho, color primario.
SPECIES = {
    'roble': (('v_roble_tronco', 'v_roble_copa'), 8.0, 2.40, 'wood'),
    'cipres': (('v_cipres_tronco', 'v_cipres_copa'), 6.5, 1.275, 'wood'),
    'platano': (('v_platano_tallo', 'v_platano_hojas'), 2.90, 1.675, 'stalk'),
    'cafeto': (('v_cafeto_mata', 'v_cafeto_bayas'), 1.65, .81, 'leaf'),
    'cana': (('v_cana_mata',), 2.55, .70, 'leaf'),
    'arbusto': (('v_arbusto_mata',), .95, .64, 'leaf'),
    'flor': (('v_flor_tallo', 'v_flor_petalos'), .49, .295, 'leaf'),
    'cuipo': (('v_cuipo_tronco', 'v_cuipo_copa'), 20.8, 3.85, 'wood'),
    'heliconia': (('v_heliconia_hojas', 'v_heliconia_bracteas'), 1.78, .98, 'leaf'),
}

BROWN = ((.20,.14,.12),(.35,.27,.22),(.52,.45,.37),(.65,.58,.51))
GRAY = ((.23,.21,.18),(.39,.35,.29),(.56,.51,.43),(.65,.62,.55))
CEDAR = ((.24,.14,.10),(.38,.24,.18),(.56,.36,.27),(.67,.48,.35))
SHEATH = ((.28,.21,.13),(.42,.40,.20),(.53,.56,.27),(.68,.68,.40))
FOREST = ((.10,.21,.14),(.20,.36,.21),(.35,.52,.29),(.53,.64,.37))
FROND = ((.15,.26,.11),(.34,.47,.18),(.53,.65,.24),(.66,.73,.35))
NEEDLES = ((.09,.20,.14),(.16,.31,.23),(.26,.43,.29),(.39,.54,.31))
PINK = ((.42,.16,.28),(.61,.27,.44),(.79,.45,.60),(.95,.67,.78))
YELLOW = ((.47,.24,.06),(.77,.48,.11),(.94,.67,.19),(.99,.82,.41))
ORANGE = ((.42,.12,.11),(.68,.22,.12),(.88,.38,.15),(.96,.62,.22))
CHERRY = ((.31,.095,.095),(.52,.14,.13),(.76,.23,.16),(.85,.37,.23))
PURPLE = ((.28,.13,.18),(.40,.19,.33),(.59,.30,.42),(.68,.42,.51))


def stalk(piece, points, radius, a, lod, palette=SHEATH):
    radii = [radius * (1 - .88 * i/(len(points)-1)) for i in range(len(points))]
    bark_tube(piece, points, radii, 4 if lod else 7, a, .88, palette)


def rosette(piece, at, radius, rng, lod, petals=PINK, center=YELLOW):
    start = rng.random()*TAU
    count = 4 if lod else 5
    hub = piece.add(at, tone(petals, 1.1))
    for p in range(count):
        a = start + p*TAU/count
        left = piece.add(at + point(a-.38,radius*.69,radius*.12), tone(petals,1.72))
        tip = piece.add(at + point(a,radius*(.79+.15*rng.random()),radius*.26),
                        tone(petals,rng.uniform(2.12,2.68)))
        right = piece.add(at + point(a+.38,radius*.69,radius*.15), tone(petals,1.95))
        piece.faces.append((hub,left,tip,right))
    if not lod:
        seedpod(piece, at+Vector((0,0,radius*.05)), radius*.18, center, start, 5)


def ribbon(piece, at, angle, length, rise, width, sag, lod, palette, rng, torn=False):
    """Hoja combada, con costilla y roturas de borde propias del platanal."""
    rows = 5 if lod else 11
    side = point(angle+math.pi/2,1,0)
    previous = None
    shade = rng.uniform(1.20,2.16)
    for i in range(rows):
        t = i/(rows-1)
        span = max(.055,math.sin(math.pi*t)**.70)*width
        center = at + point(angle,length*t, rise*t + sag*math.sin(t*math.pi))
        # Los cortes alternados abren la silueta sin quitar la costilla.
        left = .48 if torn and not lod and i in (4,7,9) else 1.
        right = .48 if torn and not lod and i in (5,8) else 1.
        ridge = max(.002,span*.20)
        row = (piece.add(center - side*span*left, tone(palette,shade-.14)),
               piece.add(center + Vector((0,0,ridge)), tone(palette,shade+.32)),
               piece.add(center + side*span*right + Vector((0,0,ridge*.20)),
                         tone(palette,shade+(.20 if i%3==0 else -.04))))
        if previous:
            piece.faces.extend(((previous[0],row[0],row[1],previous[1]),
                                (previous[1],row[1],row[2],previous[2])))
        previous=row


def leaflet(piece, at, angle, length, shape, shade):
    """Hoja de cuatro caras con nervio levantado, para racimos de copa."""
    middle = at + point(angle,length*.52,length*.14)
    side = point(angle+math.pi/2,length*.27*shape,0)
    base = piece.add(at,tone(FOREST,shade-.3))
    left = piece.add(middle+side,tone(FOREST,shade))
    right = piece.add(middle-side,tone(FOREST,shade+.11))
    ridge = piece.add(middle+Vector((0,0,length*.11)),tone(FOREST,shade+.37))
    tip = piece.add(at+point(angle,length,length*.13),tone(FOREST,shade+.18))
    piece.faces.extend(((base,ridge,left),(left,ridge,tip),(base,right,ridge),(ridge,right,tip)))


def tree(kind, wood, crown, h, r, age, rng, lod):
    cuipo = kind == 'cuipo'
    conifer = kind == 'cipres'
    girth = r*(.30 if cuipo else .15 if conifer else .14)
    lean = rng.uniform(-.19,.23)*r
    phase = rng.random()*TAU
    bark = GRAY if cuipo else CEDAR if conifer else BROWN

    def axis(t):
        return Vector((lean*t**1.4, r*.065*math.sin(t*6.4+phase)*t, h*t))

    samples = (.0,.032,.10,.20,.35,.55,.70,.83,.94) if not lod else (.0,.08,.27,.54,.76,.94)
    path = [axis(t) for t in samples]
    path[0].z = -.14 if h>5 else -.05
    radii = [girth*(.95 + .33*math.sin(math.pi*t*1.9))*(1-.96*t**1.55) for t in samples]
    bark_tube(wood, path, radii, 8 if lod else 16, phase, .93, bark)
    for i in range(3 if lod else 5):
        a = phase+i*TAU/(3 if lod else 5)
        root = [axis(.086), point(a,girth*.84,girth*.45),
                point(a+.1,girth*rng.uniform(1.43,1.80),-.075)]
        stalk(wood, root, girth*.31, a, lod, bark)

    if conifer:
        layers = 10+age*2
        arms = 5
        for layer in range(layers):
            t = layer/(layers-1)
            origin = axis(.20+t*.76)
            for j in range(arms):
                a = phase+layer*.69+j*TAU/arms+rng.uniform(-.16,.16)
                length = r * ((1-t)*.83+.12)
                elbow = origin+point(a,length*.44,-length*.10)
                tip = origin+point(a,length,length*.21)
                if not lod or j%2==0:
                    stalk(wood,[origin,elbow,tip],girth*.16*(1-.70*t),a,True,bark)
                for blade_index in range(4):
                    along = (blade_index+1)/5
                    anchor = elbow.lerp(tip,along)
                    bearing = a + (-1 if blade_index%2 else 1)*rng.uniform(.42,1.02)
                    spread = length * (.44 + .30*rng.random())*(1-.31*along)
                    forward = point(bearing,spread,spread*rng.uniform(.19,.48))
                    shade = rng.uniform(.94,2.14)
                    if not lod or blade_index%3==0:
                        blade(crown,anchor,forward,spread*.52,'serrated',NEEDLES,shade,True)
                    if not lod and blade_index==0 and layer%2==0:
                        blade(crown,anchor,point(bearing+.48,spread*.83,spread*.31),
                              spread*.22,'serrated',NEEDLES,shade+.21,True)
                if not lod:
                    blade(crown,origin.lerp(elbow,.44),point(a+.56,length*.69,length*.28),
                          length*.25,'serrated',NEEDLES,1.30+.32*t,True)
        for j in range(5):
            a=phase+j*TAU/5
            blade(crown,axis(.91),point(a,r*.14,h*.078),r*.065,'serrated',NEEDLES,2.,lod)
        return

    # Roble escalonado y abierto frente a la copa terminal, más compacta, del cuipo.
    boughs = (6 if cuipo else 8) + age*2
    for b in range(boughs):
        a=phase+b*TAU/boughs+rng.uniform(-.24,.24)
        low=(.77 if cuipo else .38)+(b%3)*(.035 if cuipo else .083)
        origin=axis(low)
        reach=r*rng.uniform(.62,.98)*(1-.10*(b%3))
        elbow=origin+point(a+.19,reach*.39,h*(.054 if cuipo else .103))
        wrist=origin+point(a-.11,reach*.71,h*(.082 if cuipo else .194))
        tip=origin+point(a,reach,h*(.102 if cuipo else .29))
        stalk(wood,[origin,elbow,wrist,tip],girth*(.27 if cuipo else .41),a,lod,bark)
        for j in range(4):
            angle = a+rng.uniform(-1.22,1.22)
            twig = elbow.lerp(tip,(j+1)/5)
            end = twig+point(angle,reach*rng.uniform(.20,.36),h*rng.uniform(.027,.066))
            span = r*rng.uniform(.22,.36)
            detail_rng = random.Random(rng.randrange(1000000))
            if lod and j in (1,2):
                continue
            if not lod or j==3:
                stalk(wood,[twig,twig.lerp(end,.55),end],girth*.105,angle,True,bark)
            if cuipo or (b+j)%2==0:
                bulk = .76 if cuipo else .52
                foliage(crown,end,span*bulk,span*.72*bulk,span*.64*bulk,
                        angle,j+a,1.15+j*.15,True,9)
            count = (3 if lod else 5) if cuipo else (5 if lod else 9)
            for k in range(count):
                leaf_angle=angle+k*TAU/count+detail_rng.uniform(-.22,.22)
                at=end+point(leaf_angle,span*detail_rng.uniform(.20,.66),
                             span*detail_rng.uniform(-.18,.35))
                length=span*detail_rng.uniform(.68,1.25)
                if cuipo:
                    blade(crown,at,point(leaf_angle,length,span*.38),span*.19,
                          'lobed',FOREST,detail_rng.uniform(1.10,2.18),True)
                else:
                    leaflet(crown,at,leaf_angle,length,.87,detail_rng.uniform(1.16,2.41))
            if not cuipo and (j+b)%3 != 1:
                for k in range(1 if lod else 3):
                    bloom_angle=angle+k*2.40
                    at=end+point(bloom_angle,span*.52,span*(.34+k*.14))
                    rosette(crown,at,span*detail_rng.uniform(.25,.34),detail_rng,True)

    if cuipo and not lod:
        for t in (.046,.108,.162,.238,.321):
            at=axis(t)
            circ=girth*(.95+.33*math.sin(math.pi*t*1.9))*(1-.96*t**1.55)
            # Cicatrices parciales discretas, típicas del tronco abombado.
            for i in range(6):
                a = phase+i*TAU/7
                start=at+point(a,circ*.94,0)
                finish=at+point(a+.39,circ*.94,girth*.04)
                stalk(wood,[start,(start+finish)*.5,finish],girth*.035,a,True,GRAY)


def plantain(wood, leaves, h, r, age, rng, lod):
    phase=rng.random()*TAU
    at=point(phase,r*.11,h*.64)
    trunk=[Vector((0,0,-.07)),at*.32,at*.72,at]
    bark_tube(wood,trunk,[r*.154,r*.139,r*.121,r*.057],7 if lod else 13,
              phase,.85,SHEATH)
    for i in range(10+age*2):
        leaf_rng = random.Random(rng.randrange(1000000))
        if lod and i%3==1:
            continue
        a=phase+i*2.40+leaf_rng.uniform(-.11,.11)
        base=at-Vector((0,0,h*.022*(i%4)))
        petiole=base+point(a,r*.25,h*leaf_rng.uniform(.055,.113))
        tip=petiole+point(a,r*rng.uniform(.45,.76),h*.12)
        stalk(leaves,[base,petiole,petiole.lerp(tip,.15)],r*.029,a,lod,FROND)
        ribbon(leaves,petiole,a,r*leaf_rng.uniform(.62,1.0),h*leaf_rng.uniform(-.12,.07),
               r*.19,h*leaf_rng.uniform(.08,.20),lod,FROND,leaf_rng,torn=True)
    elbow=at+point(phase+.81,r*.31,-h*.11)
    low=elbow+Vector((0,0,-h*.26))
    stalk(wood,[at,elbow,low],r*.036,phase,lod,FROND)
    for level in range(2 if lod else 4):
        center=elbow.lerp(low,.12+level*.19)
        for i in range(3 if lod else 6):
            a=phase+i*TAU/(3 if lod else 6)
            start=center+point(a,r*.057,0)
            fruit=[start,start+point(a,r*.096,-r*.041),start+point(a,r*.162,r*.028)]
            stalk(leaves,fruit,r*.030,a,lod,FROND)
    seedpod(leaves,low,r*.070,PURPLE,phase,5 if lod else 7)


def shrub(kind, branches, blooms, h, r, age, rng, lod):
    coffee=kind=='cafeto'
    phase=rng.random()*TAU
    count=(7 if coffee else 8)+age*2
    main=point(phase,r*.11,h*.87)
    stalk(branches,[Vector((0,0,-.03)),main*.48,main],r*.054,phase,lod,BROWN)
    for i in range(count):
        branch_rng = random.Random(rng.randrange(1000000))
        if lod and i%3==2:
            continue
        a=phase+i*2.40+branch_rng.uniform(-.18,.18)
        layer=(i%4)/3
        node=main*(.16+.65*layer if coffee else .11+.30*layer)
        tip=point(a,r*branch_rng.uniform(.60,1.0)*(1-.16*layer),
                  h*(.48+.46*layer if coffee else branch_rng.uniform(.59,.99)))
        bend=node.lerp(tip,.56)+point(a-.8,r*.13,h*.02)
        stalk(branches,[node,bend,tip],r*.026,a,lod,BROWN)
        for j in range(3 if lod else 5):
            t=(j+1)/(4 if lod else 6)
            at=node.lerp(tip,t)+point(a-.8,r*.08*math.sin(t*math.pi),h*.025)
            for k in range(2 if coffee or lod else 3):
                bearing=a+(k-.5)*math.pi*.78+(j%2)*.19
                length=r*branch_rng.uniform(.24,.39)*(1-.29*t)
                blade(branches,at,point(bearing,length,length*rng.uniform(.1,.45)),
                      length*.26,'almond',FOREST,branch_rng.uniform(1.28,2.44),lod)
            if coffee and (j+i)%3:
                for k in range(2 if lod else 4):
                    fruit=at+point(a+k*TAU/4,r*.041,-h*.014)
                    seedpod(blooms,fruit,r*.022,CHERRY if (k+i)%4 else FROND,a,5)
        if not coffee:
            for k in range(2 if lod else 5):
                bearing = a+k*TAU/5
                stalk(blooms,[tip,tip+point(bearing,r*.086,h*.052),
                               tip+point(bearing,r*.106,h*.115)],
                      r*.013,bearing,lod,ORANGE)


def cane(piece, h, r, age, rng, lod):
    phase = rng.random()*TAU
    count = 7+age
    for i in range(count):
        cane_rng = random.Random(rng.randrange(1000000))
        if lod and i%3==2:
            continue
        a=phase+i*2.40
        at=point(a,r*cane_rng.uniform(.12,.34),-.040)
        height=h*cane_rng.uniform(.76,1.0)
        lean=r*cane_rng.uniform(.21,.53)
        thickness=r*cane_rng.uniform(.038,.059)
        nodes=5 if lod else 9
        spine = [at+point(a,lean*(j/nodes)**1.5,height*j/nodes) for j in range(nodes+1)]
        radii=[thickness*(1-.57*j/nodes)*(1.14 if j%2 else .94) for j in range(nodes+1)]
        bark_tube(piece,spine,radii,5 if lod else 8,a,.92,SHEATH)
        for j in range(nodes//3,nodes+1):
            bearing=a+j*2.52
            length=r*cane_rng.uniform(.64,1.22)
            ribbon(piece,spine[j],bearing,length,-length*.53,length*.055,length*.40,
                   lod,FROND,cane_rng)
        if i%3==0:
            for k in range(3 if lod else 7):
                bearing=a+k*TAU/7
                blade(piece,spine[-1],point(bearing,r*.27,h*.098),r*.032,
                      'serrated',SHEATH,2.6,True)


def flowers(stems, petals, h, r, age, rng, lod):
    phase=rng.random()*TAU
    for i in range(5+age):
        flower_rng = random.Random(rng.randrange(1000000))
        if lod and i%3==1:
            continue
        a = phase+i*2.4
        root=point(a,r*.25,-.015)
        elbow=root+point(a,r*.17,h*flower_rng.uniform(.31,.50))
        tip=root+point(a,r*flower_rng.uniform(.16,.47),h*flower_rng.uniform(.66,1.0))
        stalk(stems,[root,elbow,tip],r*.027,a,lod,FROND)
        for j in range(2 if lod else 4):
            angle=a+j*2.4
            at=elbow.lerp(tip,.12+j*.14)
            blade(stems,at,point(angle,r*flower_rng.uniform(.23,.38),h*.12),r*.095,
                  'serrated',FOREST,1.6+j*.17,lod)
        rosette(petals,tip,r*flower_rng.uniform(.25,.35),flower_rng,lod, YELLOW, ORANGE)


def heliconia(leaves, bracts, h, r, age, rng, lod):
    phase=rng.random()*TAU
    for i in range(7+age):
        leaf_rng = random.Random(rng.randrange(1000000))
        if lod and i%3==1:
            continue
        a=phase+i*2.40
        base=point(a,r*.17,-.033)
        elbow=base+point(a,r*leaf_rng.uniform(.10,.23),h*leaf_rng.uniform(.31,.51))
        hub=elbow+point(a,r*.11,h*.12)
        stalk(leaves,[base,elbow,hub],r*.032,a,lod,FROND)
        ribbon(leaves,hub,a,r*leaf_rng.uniform(.39,.78),h*leaf_rng.uniform(.13,.28),
               r*.135,h*.143,lod,FROND,leaf_rng,torn=False)
    for stem in range((1 if lod else 2) + (age>0)):
        a=phase+stem*2.7
        base=point(a,r*.06,-.04)
        height=h*(1-.14*stem)
        seq=[base,base+point(a,r*.055,height*.51),base+point(a,r*.14,height*.98)]
        stalk(bracts,seq,r*.030,a,lod,FROND)
        for i in range(4 if lod else 6):
            t=i/(3 if lod else 5)
            anchor=seq[1].lerp(seq[2],t)
            bearing=a+(-1 if i%2 else 1)*1.39+.16*i
            length=r*(.42-.21*t)
            ribbon(bracts,anchor,bearing,length,length*.64,length*.26,
                   length*.36,lod,ORANGE,rng)
            if not lod:
                bud=anchor+point(bearing,length*.53,length*.43)
                blade(bracts,bud,point(bearing,length*.45,length*.41),length*.079,
                      'almond',YELLOW,2.12,True)


def build(kind, config, lod, collection, materials):
    names, h, r, _ = SPECIES[kind]
    t, w, age = config
    rng = random.Random(241+sum(map(ord,kind))*17+age*251)
    pieces=[Piece() for _ in names]
    h *= t
    r *= w
    if kind in ('roble','cipres','cuipo'):
        tree(kind,*pieces,h,r,age,rng,lod)
    elif kind == 'platano':
        plantain(*pieces,h,r,age,rng,lod)
    elif kind in ('cafeto','arbusto'):
        detail = pieces[-1]
        shrub(kind,pieces[0],detail,h,r,age,rng,lod)
    elif kind == 'cana':
        cane(pieces[0],h,r,age,rng,lod)
    elif kind == 'flor':
        flowers(*pieces,h,r,age,rng,lod)
    else:
        heliconia(*pieces,h,r,age,rng,lod)
    # Los lados del tronco se suavizan sin borrar las acanaladuras geométricas.
    return [piece.object(name,mat,collection, i==0 and kind in ('roble','cipres','cuipo','platano'))
            for i,(piece,name,mat) in enumerate(zip(pieces,names,materials))]


def main():
    keys=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(SPECIES)
    for kind in keys:
        names,_,_,primary=SPECIES[kind]
        folder=OUT/kind
        folder.mkdir(parents=True,exist_ok=True)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version=0
        color=color_material('Follaje y flores · '+kind)
        wood=None
        if primary in ('wood','stalk'):
            maps=bark_maps(kind,seed=1281+sum(map(ord,kind)),size=512,bands=kind in ('platano','cuipo'),
                           peeling=kind=='platano',output=folder)
            wood=color_material('Corteza · '+kind,maps)
        materials=([wood,color] if wood else [color, color])[:len(names)]
        scenes=[]
        for key,config in PORTES.items():
            for lod in (False,True):
                stem=f'{kind}-{key}'+('-lod' if lod else '')
                layer=bpy.data.collections.new(stem)
                bpy.context.scene.collection.children.link(layer)
                objects=build(kind,config,lod,layer,materials)
                export(objects,folder/f'{stem}.glb')
                for obj in objects:
                    obj.name += ' · '+stem
                scenes.append((layer,key=='a' and not lod))
        for layer,visible in scenes:
            layer.hide_viewport=not visible
            layer.hide_render=not visible
        bpy.ops.wm.save_as_mainfile(filepath=str(folder/f'{kind}.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
