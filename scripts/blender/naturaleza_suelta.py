"""Catálogo de ambiente y estudios de suelo de CDX-VIEJO-05.

Blender en segundo plano: --python scripts/blender/naturaleza_suelta.py
Los resultados se escriben en work/codex-cdxviejo05.
"""

import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.noise import noise_vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from arboles_panama import EMERALD, OLIVE, PALM, blade, seedpod
from corotu import BARK, ROOT, TAU, Piece, bark_maps, bark_tube, color_material, export, point, tone
from muelle_iguanera import fit_export, old_bounds

OUT = ROOT / 'work/codex-cdxviejo05'
SHALE = ((.27,.25,.22),(.44,.42,.38),(.60,.57,.51),(.73,.69,.60))
LATERITE = ((.26,.18,.13),(.45,.32,.24),(.62,.47,.36),(.76,.65,.50))
MOSS = ((.25,.29,.24),(.40,.46,.35),(.53,.57,.43),(.67,.68,.53))
CUT = ((.27,.17,.10),(.53,.35,.20),(.71,.52,.34),(.85,.69,.48))
DRY = ((.25,.17,.12),(.44,.30,.20),(.65,.48,.30),(.77,.64,.44))
FLOWER = ((.39,.12,.12),(.70,.28,.28),(.91,.49,.44),(.97,.72,.59))
SEED = ((.34,.25,.12),(.52,.41,.21),(.70,.58,.33),(.83,.74,.50))

# Height and radius per ledge, shear along the exposed strata, and lateral lean.
PROFILES = {
    'baja': ((0,.80),(.09,1),(.26,.97),(.35,.99),(.52,.91),(.59,.93),(.79,.74),(.95,.39)),
    'alta': ((0,.76),(.10,.98),(.27,.86),(.40,.90),(.51,.63),(.62,.71),(.83,.55),(.96,.34)),
    'musgosa': ((0,.82),(.11,.97),(.26,.88),(.32,1),(.48,.91),(.68,.82),(.80,.66),(.97,.46)),
    'angular': ((0,.69),(.24,1),(.58,.87),(.93,.46)),
}
DETAILS = ('guijarro_anguloso','guijarros_racimo','grieta_tierra','grieta_roca')


def clamp(value):
    return max(0, min(value, 1))


def stone(piece, center, radii, profile, rng, lod, angle=0, moss=False, palette=SHALE):
    n = (7 if lod else 13) if profile != 'angular' else (5 if lod else 8)
    width, depth, height = radii
    shape = PROFILES[profile]
    if lod:
        shape = shape[::2] + (shape[-1],) if shape[-1] not in shape[::2] else shape[::2]
    s, c = math.sin(angle), math.cos(angle)
    shear, lean = {'baja':(.22,-.23),'alta':(.12,.36),'musgosa':(.16,-.18),
                   'angular':(.31,.20)}[profile]
    points = [(i*TAU/n + rng.uniform(-.13,.13),rng.uniform(.81,1.15)) for i in range(n)]
    rings = []
    coverage = {}
    for j, (level, radius) in enumerate(shape):
        ring = []
        for i, (phase, asymmetry) in enumerate(points):
            x, y = math.cos(phase), math.sin(phase)
            fault = math.sin(phase*3+.9) * .063 + math.cos(phase*5-1.9) * .042
            rad = radius*asymmetry + fault*math.cos(j*.88+phase)
            px = x*rad + lean*level
            py = y*rad + math.sin(level*3.7)*.08
            z = level + shear*x*rad*level + fault*level
            if profile == 'alta' and j >= len(shape)-2 and .9 < phase < 2.85:
                z -= .22 if j == len(shape)-1 else .11
                px += .09
            organic = noise_vector(Vector((px*3.7,py*3.6,z*4.1))).x
            crevice = max(0, math.sin(phase*4-j*.84))*max(0, .70-radius)
            moisture = .48*x - .24*y + max(0,.46-z)*1.43 + organic*.53 + crevice*.77
            mask = clamp((moisture-.31)*2.55) if moss else 0
            tint = 1.25 + .60*z + organic*.58 + (.30 if j in (2,5) else -.14)
            light = tone(palette,tint)
            green = tone(MOSS,.75+organic*.83+.82*mask)
            color = tuple(a*(1-mask)+b*mask for a,b in zip(light,green))
            ring.append(piece.add(center+Vector(((px*c-py*s)*width,(px*s+py*c)*depth,z*height)),color))
            coverage[ring[-1]] = mask
        if rings:
            last = rings[-1]
            for i in range(n):
                k = (i+1)%n
                a,b,d,e = last[i],last[k],ring[k],ring[i]
                piece.faces.extend(((a,b,d),(a,d,e)) if (i+j)%2 else ((a,b,e),(b,d,e)))
        rings.append(ring)
    piece.faces.append(tuple(reversed(rings[0])))
    crown = piece.add(center+Vector((lean*c*width,lean*s*depth,height*(.89 if profile=='alta' else 1))),tone(palette,2.04))
    coverage[crown] = 0
    for i in range(n):
        piece.faces.append((rings[-1][i],rings[-1][(i+1)%n],crown))
    return coverage


def geology(piece, key, rng, lod):
    zero = Vector((0,0,0))
    if key in ('roca_baja','roca_alta','roca_musgosa'):
        name = key.split('_')[1]
        return stone(piece,zero,(1,.83,1),name,rng,lod,moss=name=='musgosa',
                     palette=LATERITE if name=='baja' else SHALE)
    if key == 'grupo_rocas':
        for position, size, form, angle in (
            ((-.41,.05,0),(.51,.40,.66),'alta',.3),
            ((.32,-.21,-.015),(.57,.35,.37),'baja',2.2),
            ((.39,.40,.005),(.34,.31,.47),'musgosa',1.1),
            ((-.43,-.31,0),(.18,.14,.14),'angular',1.9),
        ):
            stone(piece,Vector(position),size,form,rng,lod,angle)
    elif key == 'guijarro_anguloso':
        stone(piece,zero,(.14,.105,.11),'angular',rng,lod,.4,palette=LATERITE)
    else:
        # Más densidad en el núcleo y dos piedras aisladas corriente abajo.
        for i,(x,y,r) in enumerate(((-.18,-.05,.09),(.06,.01,.11),(.10,.13,.07),
                                    (-.05,-.12,.062),(-.07,.07,.083),(.21,-.08,.048),
                                    (-.29,.15,.039),(.31,.15,.033),(.05,-.18,.036))):
            stone(piece,Vector((x,y,-r*.05)),(r,r*.83,r*.89),'angular',rng,lod or i>=4,i*1.1,
                  palette=SHALE if i%3 else LATERITE)
    return {}


def fracture_field():
    main = [(-.59,-.19),(-.481,-.151),(-.40,-.105),(-.35,-.131),(-.265,-.108),
            (-.23,-.041),(-.147,-.031),(-.059,-.058),(-.022,-.013),(.009,.062),
            (.092,.084),(.161,.133),(.23,.126),(.308,.191),(.35,.238),
            (.401,.220),(.483,.269),(.60,.276)]
    branches = [main, [main[5],(-.19,-.115),(-.182,-.179),(-.125,-.198),(-.111,-.268)],
                [main[10],(.076,.17),(.025,.221),(.043,.272),(.009,.33)],
                [main[14],(.382,.149),(.443,.112),(.465,.058)]]
    return branches


def fracture_distance(rock, branches, x, y):
    rng=random.Random('grieta_roca' if rock else 'grieta_tierra')
    distance=np.full(x.shape,5.)
    for branch,path in enumerate(branches):
        length=len(path)-1
        for i,((ax,ay),(bx,by)) in enumerate(zip(path,path[1:])):
            dx,dy=bx-ax,by-ay
            t=np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1)
            index=(i+t)/length
            along=np.sin(index*math.pi)**.38 if branch==0 else (1-index)**.67
            width=(.026 if rock else .020)*(1 if branch==0 else .57)
            width*=rng.uniform(.74,1.19)
            d=np.hypot(x-ax-t*dx,y-ay-t*dy) / np.maximum(width*along,.0005)
            distance=np.minimum(distance,d)
    fray=(np.sin(y*138+x*81)*np.cos(x*101-y*89))*.19
    return np.maximum(0,distance+fray),fray


def fissure(piece,rock):
    step=.009
    x,y=np.meshgrid(np.arange(-.63,.64,step),np.arange(-.29,.36,step))
    d,fray=fracture_distance(rock,fracture_field(),x,y)
    height=.0007+(.014 if rock else .009)*np.exp(-((d-1.05)/.36)**2)
    height-=.003*np.clip((.56-d)/.56,0,1)
    height+=fray*.004*np.clip((1.85-d),0,1)
    height-=.012*np.clip((d-1.23)/.46,0,1)
    opacity=np.clip((1.72-d)/.92,0,1)
    pal=SHALE if rock else LATERITE
    indices={}
    def vertex(row,col):
        location=(row,col)
        if location not in indices:
            r=d[row,col]
            tint=.30+1.87*min(1,r)**.72+.37*fray[row,col]
            color=tone(pal,tint)
            indices[location]=piece.add(Vector((x[row,col],y[row,col],height[row,col])),
                                        (*color[:3],float(opacity[row,col])))
        return indices[location]
    for row,col in np.argwhere((d[:-1,:-1]<1.85)|(d[:-1,1:]<1.85)|(d[1:,:-1]<1.85)|(d[1:,1:]<1.85)):
        piece.faces.append((vertex(row,col),vertex(row,col+1),vertex(row+1,col+1),vertex(row+1,col)))



def deadwood(piece,rng,lod):
    path=[Vector(v) for v in ((-1.1,-.02,.22),(-.58,-.028,.265),(.09,.025,.25),(.64,.075,.205),(.99,.11,.24))]
    sides=9 if lod else 18
    radii=(.25,.30,.255,.247,.235)
    bark_tube(piece,path,radii,sides,.15,flattened=.90)
    end = path[-1]
    # Replace the flat cap with exposed growth rings and a small recessed heart.
    piece.faces.pop()
    bark = list(range(len(piece.vertices)-sides,len(piece.vertices)))
    rings=[bark]
    for j,radius in enumerate((.89,.68,.53,.38,.25,.12)):
        row=[]
        for i,index in enumerate(bark):
            offset=piece.vertices[index]-end
            splinter=.033*math.sin(i*1.9)+.018*math.cos(i*2.37)
            pos=end+offset*radius+Vector((splinter*(radius+.18)-.075*(1-radius)**2,0,0))
            row.append(piece.add(pos,tone(CUT,1.75+.60*(j%2)-.45*(1-radius)+rng.uniform(-.15,.16))))
        piece.join(rings[-1],row)
        rings.append(row)
    piece.faces.append(tuple(rings[-1]))
    for i,(x,y,z) in enumerate(((-.64,.19,.26),(.22,-.16,.30),(.55,.13,.26))):
        root=Vector((x,y,z))
        end=root+Vector((-.08 if i==0 else .13,y*.85,.19 if i!=1 else .35))
        bark_tube(piece,[root,root.lerp(end,.56),end],[.129,.09,.044],7 if lod else 12,i*1.13)
    # Thin curled flakes stick out of the trunk rather than relying on stripes alone.
    if not lod:
        for i in range(24):
            x=rng.uniform(-1,.87)
            phase=rng.uniform(-1.3,1.3)
            y=math.sin(phase)*.225+x*.04
            z=.25+math.cos(phase)*.23
            vertices=[(x,y,z),(x+.15,y+.045,z-.035),(x+.29,y+.025,z+.018),(x+.05,y-.009,z+.036)]
            piece.faces.append(tuple(piece.add(Vector(p),tone(BARK,.93+(j%2)*.85)) for j,p in enumerate(vertices)))


def leaf_form(piece, base, tip, width, palette, shade, lod, style='almond'):
    blade(piece,base,tip-base,width,style,palette,shade,lod)


def shrub(piece,rng,lod,dry=False):
    count = (6 if dry else 8) if lod else (11 if dry else 12)
    for i in range(count):
        angle=i*2.399+rng.uniform(-.13,.13)
        reach=rng.uniform(.36,.58)
        crown=rng.uniform(.39,1)
        base=point(angle,.065,.012)
        elbow=point(angle-.16,reach*.51,crown*.55)
        top=point(angle+.15,reach,crown)
        bark_tube(piece,[base,elbow,top],[.046,.024,.008],5 if lod else 7,angle,palette=DRY if dry else BARK)
        for j in range(2 if lod else 3):
            fraction=.33+j*.16
            mid=elbow.lerp(top,fraction)
            direction=angle+(-.88 if j%2 else .82)
            tip=mid+point(direction,.17 if dry else .23,.10+j*.035)
            bark_tube(piece,[mid,mid.lerp(tip,.62),tip],[.015,.009,.004],4 if lod else 6,j+i,palette=DRY if dry else BARK)
            if dry:
                if i%3!=1 and j!=1:
                    leaf_form(piece,tip,tip+point(direction+.35,.075,.035),.027,DRY,2.35,lod)
                continue
            for k in range(2 if lod else 3):
                at=mid.lerp(tip,.30+.23*k)
                tail=at+point(direction+(-.95 if k%2 else .68),rng.uniform(.13,.23),rng.uniform(-.015,.082))
                leaf_form(piece,at,tail,.053 if k<2 else .041,OLIVE,1.35+.16*j+.18*(i%3),lod or k%2==0,'round')


def fronds(piece,rng,lod,palm):
    count = (6 if lod else 11) if palm else (6 if lod else 13)
    start=Vector((-.18,.14,.96)) if palm else Vector((0,0,.02))
    if palm:
        path=[Vector(v) for v in ((.065,0,.008),(.065,0,.29),(-.024,.044,.51),(-.09,.08,.77),start)]
        bark_tube(piece,path,[.125,.097,.084,.073,.123],9 if lod else 15,1.31,palette=PALM)
        for i in range(6 if lod else 12):
            t=(i+1)/14
            center=path[0].lerp(start,t)+point(i*2.4,.082,0)
            leaf_form(piece,center,center+point(i*2.4,.13,-.13),.071,DRY,1.24,lod,'palm')
    for i in range(count):
        angle=i*2.399+rng.uniform(-.14,.14)
        reach=rng.uniform(.60,1.0) if palm else rng.uniform(.65,.99)
        arch=rng.uniform(.28,.66) if palm else rng.uniform(.082,.15)
        drop=(.45 if palm else .045)*rng.uniform(.8,1.2)
        def curve(t):
            return start+point(angle+.23*t*t,reach*t,arch*math.sin(math.pi*t*.84)-drop*t*t)
        bark_tube(piece,[curve(t) for t in (0,.28,.57,.79,1)], [.017,.013,.009,.006,.002],
                  4 if lod else 6,angle,palette=OLIVE)
        pairs=6 if lod else (13 if palm else 12)
        for j in range(1,pairs):
            t=j/pairs
            span=math.sin(math.pi*t)**.64
            for sign in (-1,1):
                base=curve(t)
                tip=base+point(angle+sign*(1.17-.54*t),reach*span*(.32 if palm else .23),
                               -span*(.12 if palm else .018))
                leaf_form(piece,base,tip,(.035 if palm else .040)*span,OLIVE if palm else EMERALD,
                          1.28+.35*t+.14*(i%4),lod or j%2==0,'palm' if palm else 'serrated')


def grasses(piece,rng,lod,flowers):
    count=10 if lod else (24 if flowers else 31)
    for i in range(count):
        angle=i*2.399
        spread=rng.uniform(.22,.58)
        height=rng.uniform(.13,.45) if flowers else rng.uniform(.35,1)
        start=point(angle,rng.uniform(.018,.17),0)
        if flowers:
            stem=start+point(angle,spread*.62,height)
            bark_tube(piece,[start,start.lerp(stem,.44),stem],[.011,.007,.004],4 if lod else 5,i,palette=OLIVE)
            for j in range(2 if lod else 4):
                base=start.lerp(stem,.18+.15*j)
                tip=base+point(angle+(-.86 if j%2 else .97),spread*.53,.095-j*.02)
                leaf_form(piece,base,tip,.051,EMERALD,1.1+j*.29,lod,'almond')
            if i%3!=0:
                size=rng.uniform(.044,.071)
                for j in range(5):
                    petal=angle+j*TAU/5
                    leaf_form(piece,stem,stem+point(petal,size,.015+size*.38),size*.43,
                              FLOWER,1.49+.23*(i%3),lod or j%2==0,'round')
                seedpod(piece,stem+Vector((0,0,.012)),size*.24,SEED,angle)
        else:
            tip=start+point(angle,spread,height)
            leaf_form(piece,start,tip,rng.uniform(.022,.043),OLIVE,1.04+.31*(i%5),lod,'palm')
            if i%4==1:
                bark_tube(piece,[start,tip+Vector((-.056,0,.06))],[.005,.002],4,i,palette=SEED)
                for j in range(3 if lod else 6):
                    base=tip+Vector((0,0,j*.014))
                    leaf_form(piece,base,base+point(angle+j*2.39,.056*(1-j*.10),.038),.011,SEED,2,lod,'almond')


def shade_tree(piece,rng,lod):
    fork=Vector((.07,-.04,1.21))
    path=[Vector(v) for v in ((-.07,0,-.04),(-.12,-.01,.21),(-.15,-.08,.56),(-.043,-.066,.91),fork)]
    bark_tube(piece,path,[.255,.202,.163,.139,.115],11 if lod else 20,.42)
    for i in range(4 if lod else 7):
        angle=i*2.399
        bark_tube(piece,[point(angle,.11,.22),point(angle,.32,.065),point(angle+.12,.60,-.013)],
                  [.113,.078,.012],5 if lod else 9,angle,flattened=.76)
    for i in range(4 if lod else 7):
        angle=i*2.399
        rise=1.66+.14*(i%4)
        arm=point(angle,.63,rise)
        tip=point(angle+.22,1.06,rise+.25)
        bark_tube(piece,[fork+point(angle,.039,-.22+.04*i),arm,tip],
                  [.112-.007*i,.063,.016],7 if lod else 13,angle)
        for j in range(4 if lod else 6):
            direction=angle+(j-2.5)*.51
            base=arm.lerp(tip,.18+.10*j)
            spray=base+point(direction,.37,.18 if j%2 else .27)
            bark_tube(piece,[base,spray],[.023,.007],4 if lod else 6,direction)
            for k in range(6 if lod else 11):
                bearing=direction+k*2.399
                leaf=spray+point(bearing,rng.uniform(.024,.38),rng.uniform(-.10,.10))
                end=leaf+point(bearing,rng.uniform(.22,.42),rng.uniform(-.034,.19))
                leaf_form(piece,leaf,end,rng.uniform(.064,.12),EMERALD,1.17+.35*(j%4),lod or k%3!=0,'round')


def build(key,collection,material,lod=False):
    piece=Piece()
    rng=random.Random(key)
    coverage={}
    if key.startswith(('roca_','grupo_','guijarro')):
        coverage=geology(piece,key,rng,lod)
    elif key.startswith('grieta_'):
        fissure(piece,key.endswith('roca'))
    elif key=='tronco_caido':
        deadwood(piece,rng,lod)
    elif key.startswith('arbusto_'):
        shrub(piece,rng,lod,dry=key.endswith('seco'))
    elif key in ('helecho_ancho','palma_joven'):
        fronds(piece,rng,lod,palm=key=='palma_joven')
    elif key in ('pasto_alto','mata_flor'):
        grasses(piece,rng,lod,flowers=key=='mata_flor')
    elif key=='arbol_sombra':
        shade_tree(piece,rng,lod)
    else:
        raise ValueError(key)
    obj=piece.object('natural_'+key,material,collection,False)
    if coverage:
        attribute=obj.data.attributes.new('Cobertura',type='FLOAT',domain='POINT')
        attribute.data.foreach_set('value',[coverage.get(i,0) for i in range(len(piece.vertices))])
    return obj


def tile_noise(rng, x, y, cells):
    table = rng.random((cells,cells))
    u,v = x*cells,y*cells
    i,j = np.floor(u).astype(int),np.floor(v).astype(int)
    u,v = u-i,v-j
    u,v = u*u*(3-2*u),v*v*(3-2*v)
    a = table[j%cells,i%cells]*(1-u)+table[j%cells,(i+1)%cells]*u
    b = table[(j+1)%cells,i%cells]*(1-u)+table[(j+1)%cells,(i+1)%cells]*u
    return a*(1-v)+b*v


def moss_maps():
    edge=512
    rng=np.random.default_rng(53471)
    y,x=np.mgrid[:edge,:edge]/edge
    warp=tile_noise(rng,x,y,6)
    u,v=x+.093*warp,y+.10*np.roll(warp,101,axis=1)
    cluster=tile_noise(rng,u,v,9)
    velvet=tile_noise(rng,u,v,31)
    buds=tile_noise(rng,u,v,93)**3
    pores=tile_noise(rng,u,v,187)
    profile=.37*cluster+.25*velvet+.28*buds+.10*pores
    mask=np.clip((.60*cluster+.31*velvet+.09*pores-.29)*2.7,0,1)
    silt=np.clip(.17+.96*profile+.22*mask,0,1)
    base=np.array((.285,.313,.267))
    shade=np.array((.380,.388,.310))
    pigment=base+silt[:,:,None]*shade
    h=.52*profile+.19*mask
    dx=(np.roll(h,1,axis=1)-np.roll(h,-1,axis=1))*3.1
    dy=(np.roll(h,1,axis=0)-np.roll(h,-1,axis=0))*3.1
    normal=np.stack((dx,dy,np.ones_like(dx)),axis=-1)
    normal=.5+.5*normal/np.linalg.norm(normal,axis=-1,keepdims=True)
    maps={}
    (OUT/'texturas').mkdir(exist_ok=True)
    for key,pixels,color in (
        ('albedo',pigment,True),('normal',normal,False),('rugosidad',.99-.23*profile,False),
        ('transicion',mask,False),('altura',h,False),
    ):
        if pixels.ndim==2:
            pixels=np.repeat(pixels[:,:,None],3,axis=2)
        image=bpy.data.images.new('Musgo gris verdoso · '+key,width=edge,height=edge,alpha=False)
        if not color:
            image.colorspace_settings.name='Non-Color'
        else:
            # bpy Image stores linear pixels.
            pixels=np.where(pixels<=.04045,pixels/12.92,((pixels+.055)/1.055)**2.4)
        rgba=np.concatenate((pixels,np.ones((*pixels.shape[:2],1))),axis=-1)
        image.pixels.foreach_set(rgba.astype(np.float32).ravel())
        image.update()
        image.filepath_raw=str(OUT/'texturas'/f'musgo-gris-verdoso-{key}.png')
        image.file_format='PNG'
        image.save()
        image.pack()
        maps[key]=image
    return maps


def fracture_masks():
    y,x=np.mgrid[:256,:512]
    x=x/511 * 1.27-.63
    y=y/255 * .65-.29
    for key in ('tierra','roca'):
        rock=key=='roca'
        distance,_=fracture_distance(rock,fracture_field(),x,y)
        # Darkness of the recessed centre, feathered into the existing ground tile.
        center=np.clip((.87-distance)/.71,0,1)**.68
        mask=np.repeat(center[:,:,None],3,axis=2)
        rgba=np.concatenate((mask,np.ones((*mask.shape[:2],1))),axis=-1)
        image=bpy.data.images.new('Máscara · grieta de '+key,width=512,height=256,alpha=False,is_data=True)
        image.pixels.foreach_set(rgba.astype(np.float32).ravel())
        image.filepath_raw=str(OUT/'texturas'/f'grieta-{key}-mascara.png')
        image.file_format='PNG'
        image.save()
        image.pack()
        # A packed image without node users must opt into saving.
        image.use_fake_user=True


def wet_material(images, covered):
    mat=bpy.data.materials.new('Roca · musgo de umbría' if covered else 'Roca · control limpio')
    mat.use_nodes=True
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.90
    coord=nodes.new('ShaderNodeTexCoord').outputs['Object']
    small=nodes.new('ShaderNodeVectorMath')
    small.operation='SCALE'
    small.inputs['Scale'].default_value=3.3
    links.new(coord,small.inputs[0])
    def texture(key):
        node=nodes.new('ShaderNodeTexImage')
        node.image=images[key]
        node.projection='BOX'
        node.projection_blend=.24
        links.new(small.outputs['Vector'],node.inputs['Vector'])
        return node.outputs['Color']
    mineral=nodes.new('ShaderNodeTexNoise')
    mineral.inputs['Scale'].default_value=29
    mineral.inputs['Detail'].default_value=3.2
    links.new(coord,mineral.inputs['Vector'])
    rock=nodes.new('ShaderNodeValToRGB')
    rock.color_ramp.elements[0].position=.17
    rock.color_ramp.elements[0].color=(.096,.086,.077,1)
    rock.color_ramp.elements[1].position=.86
    rock.color_ramp.elements[1].color=(.36,.328,.277,1)
    links.new(mineral.outputs['Fac'],rock.inputs[0])
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value=.047
    bump.inputs['Strength'].default_value=.38
    links.new(bump.outputs['Normal'],shader.inputs['Normal'])
    links.new(mineral.outputs['Fac'],bump.inputs['Height'])
    links.new(rock.outputs['Color'],shader.inputs['Base Color'])
    if covered:
        attribute=nodes.new('ShaderNodeAttribute')
        attribute.attribute_name='Cobertura'
        breakup=nodes.new('ShaderNodeMapRange')
        breakup.inputs['To Min'].default_value=-.27
        breakup.inputs['To Max'].default_value=.18
        links.new(texture('transicion'),breakup.inputs[0])
        total=nodes.new('ShaderNodeMath')
        total.operation='ADD'
        links.new(attribute.outputs['Fac'],total.inputs[0])
        links.new(breakup.outputs[0],total.inputs[1])
        mask=nodes.new('ShaderNodeMapRange')
        mask.interpolation_type='SMOOTHSTEP'
        mask.clamp=True
        mask.inputs['From Min'].default_value=.19
        mask.inputs['From Max'].default_value=.72
        links.new(total.outputs[0],mask.inputs[0])
        factor=mask.outputs[0]
        def mix(a,b,default=None):
            node=nodes.new('ShaderNodeMixRGB')
            links.new(factor,node.inputs[0])
            if a is None:
                node.inputs[1].default_value=(default,default,default,1)
            else:
                links.new(a,node.inputs[1])
            links.new(b,node.inputs[2])
            return node.outputs[0]
        links.new(mix(rock.outputs['Color'],texture('albedo')),shader.inputs['Base Color'])
        links.new(mix(None,texture('rugosidad'),.9),shader.inputs['Roughness'])
        links.new(mix(mineral.outputs['Fac'],texture('altura')),bump.inputs['Height'])
        bump.inputs['Distance'].default_value=.050
    return mat


def collection(name):
    group=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    return group


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    bounds=old_bounds('naturaleza_modular.glb')
    for lod in (True,False):
        reset()
        root=collection('Naturaleza · LOD' if lod else 'Naturaleza · catálogo')
        material=color_material('Tonos de suelo y sotobosque')
        catalog=[]
        for name,limits in bounds.items():
            obj=build(name.removeprefix('natural_'),root,material,lod)
            fit_export(obj,limits)
            catalog.append(obj)
        suffix='-lod' if lod else ''
        export(catalog,OUT/f'naturaleza_modular{suffix}.glb')
        if lod:
            bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'naturaleza_modular-lod.blend'))
    detail=collection('Suelo · guijarros y fracturas')
    geology_nodes=[build(key,detail,material) for key in DETAILS]
    for suffix in ('tierra','roca'):
        obj=next(obj for obj in geology_nodes if obj.name.endswith(suffix))
        # Collapse the flat apron while retaining the crease and a single continuous branch junction.
        bpy.context.view_layer.objects.active=obj
        modifier=obj.modifiers.new('Simplificar el relieve', 'DECIMATE')
        modifier.ratio=.116
        modifier.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        # Uniform UV in metres so integrators can reproduce the soil under the lips.
        uv=obj.data.uv_layers.new(name='Suelo')
        for loop in obj.data.loops:
            x,y,_=obj.data.vertices[loop.vertex_index].co
            uv.uv[loop.index].vector=((x+.7)*.72,(y+.36)*.72)
    export(geology_nodes,OUT/'detalle_geologico.glb')
    studies=collection('Estudio · roca limpia y roca húmeda')
    images=moss_maps()
    fracture_masks()
    wet_mat, dry_mat=(wet_material(images,covered) for covered in (True,False))
    base=next(obj for obj in catalog if obj.name=='natural_roca_musgosa')
    for i,mat in enumerate((dry_mat,wet_mat)):
        obj=base.copy()
        obj.data=base.data.copy()
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        obj.name=('Piedra limpia','Piedra con musgo')[i]
        obj.location.x=(i-.5)*1.85
        studies.objects.link(obj)
    # The editable retains its longitudinal bark maps. Exported catalogues use vertex colors.
    bark = color_material('Corteza de bosque seco',bark_maps('sotobosque',seed=26902,grain_count=16,
                          tint=(.91,.84,.73),size=512,peeling=True,output=OUT/'texturas'))
    palm = color_material('Cicatrices de pecíolo',bark_maps('palma-joven',seed=68272,grain_count=8,
                          tint=(.89,.86,.76),size=512,bands=True,output=OUT/'texturas'))
    for obj in catalog:
        if not obj.name.endswith(('tronco_caido','arbol_sombra','arbusto_redondo','arbusto_seco','palma_joven')):
            continue
        obj.data.materials.append(palm if obj.name.endswith('palma_joven') else bark)
        uv = obj.data.uv_layers.active
        for face in obj.data.polygons:
            if any(uv.uv[loop].vector.length_squared>1e-8 for loop in face.loop_indices):
                face.material_index=1
    # Independent collections share local origins for export. Display only the material study on open.
    root.hide_viewport=detail.hide_viewport=True
    root.hide_render=detail.hide_render=True
    bpy.ops.object.select_all(action='DESELECT')
    for obj in studies.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=studies.objects['Piedra con musgo']
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'naturaleza_suelta.blend'))


if __name__=='__main__':
    main()
