"""Construcciones de CDX-VIEJO-01. Exporta candidatos en work/."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'work/codex-cdxviejo01'
sys.path.insert(0,str(ROOT / 'scripts/blender'))
import fg

TAU = math.tau
MODELS = ('casa','casa_dorada','iglesia','pozo','trapiche','farola',
          'estandarte','estandarte_castillo','castillo')
LOD = {'casa','casa_dorada','farola','estandarte','estandarte_castillo'}


def rgb(hex_color):
    return tuple((int(hex_color[i:i+2],16)/255)**2.2 for i in (0,2,4))


def mat(name, color, rough=.88, metallic=0., glow=0.):
    c = rgb(color)
    return fg.material(name,c,metallic=metallic,rough=rough,emit=c if glow else None,strength=glow)


def materials():
    return {
        'lime':mat('Cal marfil','e6d9b7'), 'ochre':mat('Cal ocre','dcc086'),
        'blue':mat('Zócalo verde azulado','477374'), 'gold':mat('Ocre profundo','bb8647'),
        'wood':mat('Madera curtida','7f533a'), 'dark':mat('Madera de sombra','452a20'),
        'wood_light':mat('Madera soleada','a5714a'),
        'stone':mat('Piedra coralina','a59b82'), 'joint':mat('Mortero','766f62'),
        'shadow':mat('Hueco oscuro','342d28'), 'water':mat('Agua','3c6462',.24),
        'penca':mat('Penca seca','b09a6e'), 'cane':mat('Caña','778044'),
        'tile':mat('Teja curva','a95b40'), 'tile1':mat('Teja clara','b97150'),
        'tile2':mat('Teja usada','8d4939'), 'tile3':mat('Teja tostada','a86448'),
        'iron':mat('Hierro forjado','475556',.51,.18),
        'bronze':mat('Bronce','a77d48',.46,.18),
        'glass':mat('Ventana','d0a86b',.36,glow=.43),
        'lamp':mat('Luz de farol','f2b86b',.33,glow=1.4),
        'indigo':mat('Lino índigo','414e78'), 'petrol':mat('Lino verde petróleo','30766f'),
        'thread':mat('Hilo de ribete','d3aa69'), 'rust':mat('Detalle almagre','a15344'),
        'hide':mat('Pelaje del buey','a07c5e'),
        'horn':mat('Cuerno','d0bc97'), 'syrup':mat('Melado','aa6c28',.32),
    }


def poly_box(b, x, y, z, w, d, h, change, material):
    """Prisma biselado con caras de canto visibles."""
    c=min(change,w*.24,d*.24)
    outline=((-w/2+c,-d/2),(w/2-c,-d/2),(w/2,-d/2+c),(w/2,d/2-c),
             (w/2-c,d/2),(-w/2+c,d/2),(-w/2,d/2-c),(-w/2,-d/2+c))
    b.poly([(x+u,y+v,z) for u,v in outline],[(x+u,y+v,z+h) for u,v in outline],material)


def beam(b,a,c,width,material):
    b.tube(a,c,width,width*.87,material,sides=4,flat=.84)


def roof(b, cx, cy, width, depth, eave, peak, m, rng, lod=False, along_y=False):
    """Cubre la armadura con canales curvos, hiladas solapadas y cumbrera."""
    half=depth/2
    def at(x,y,z):
        return (cx+y,cy+x,z) if along_y else (cx+x,cy+y,z)
    def height(y):
        return peak-(peak-eave)*abs(y)/half
    for sign in (-1,1):
        bottom=[at(-width/2,0,peak-.064),at(-width/2,sign*half,eave-.094),
                at(-width/2,sign*half,eave-.021),at(-width/2,0,peak+.006)]
        b.poly(bottom, [at(width/2,(p[0]-cx if along_y else p[1]-cy),p[2]) for p in bottom], m['tile2'])
    columns=max(4,round(width/(.50 if lod else .352)))
    rows=max(3,round(half/(.68 if lod else .57)))
    pitch=width/columns
    tejas=(m['tile'],m['tile1'],m['tile2'],m['tile3'],m['tile'])
    profile=(-.47,-.25,0,.25,.47) if not lod else (-.47,0,.47)
    for sign in (-1,1):
        for row in range(rows):
            outer=sign*half*(1-row/rows)
            inner=sign*half*max(0,1-(row+1.17)/rows)
            for col in range(columns):
                center=-width/2+(col+.5)*pitch
                shade=rng.choice(tejas)
                outer_y=outer+sign*rng.uniform(-.021,.021)
                front=[]
                back=[]
                for f in profile:
                    x=center+f*pitch
                    dome=.028+.071*max(0,1-(f/.48)**2)
                    if row==0:
                        dome+=.008
                    front.append(at(x,outer_y,height(outer)+dome))
                    back.append(at(x,inner,height(inner)+dome*.79))
                for i in range(len(profile)-1):
                    b.card((front[i],front[i+1],back[i+1],back[i]),shade)
                    if row==0 and not lod:
                        lower_a=at(center+profile[i]*pitch,outer_y,height(outer)-.027)
                        lower_b=at(center+profile[i+1]*pitch,outer_y,height(outer)-.027)
                        b.card((lower_a,lower_b,front[i+1],front[i]),shade)
    for i in range(max(4,round(width/(.52 if lod else .36)))):
        length=width/max(4,round(width/(.52 if lod else .36)))
        x=-width/2+i*length
        b.tube(at(x,0,peak+.035),at(min(width/2,x+length*1.027),0,peak+.035),
               .092,.087,rng.choice(tejas),sides=5 if lod else 7)


def arch(b,x,y,base,radius,height,thickness,stone,wood,shadow,m):
    """Portada de dovelas, con el hueco y el portón retrasados."""
    spring=base+height-radius
    b.box((x,y+.025,(base+spring)/2),(2*radius,.049,spring-base),wood)
    pts=[(x-radius,y+.021,spring),(x+radius,y+.021,spring)]
    pts.extend((x+radius*math.cos(i*math.pi/12),y+.021,spring+radius*math.sin(i*math.pi/12))
               for i in range(1,12))
    b.poly(pts,[(u,v+.082,z) for u,v,z in pts],shadow)
    for side in (-1,1):
        b.box((x+side*(radius+thickness*.5),y,(base+spring)/2),
              (thickness,.26,spring-base),stone)
    for i in range(11):
        a=(i+.027)*math.pi/11
        c=(i+.974)*math.pi/11
        inner,outer=radius,radius+thickness
        vertices=[(x+r*math.cos(v),y-.082,spring+r*math.sin(v))
                  for r,v in ((inner,a),(outer,a),(outer,c),(inner,c))]
        b.poly(vertices,[(u,y+.115,z) for u,_,z in vertices],
               m['stone'] if i%4 else m['joint'])


def masonry(b, rng, x0, x1, center, base, height, material, rows, along_y=False, large=False):
    """Juntas retraídas y piezas irregulares en las zonas expuestas del muro."""
    course=height/rows
    for row in range(rows):
        x=x0
        while x1-x>.07:
            stride=course*(2.45 if large else 1)
            w=min(x1-x,rng.uniform(stride*1.25,stride*2.60))
            d=rng.uniform(.088,.124)
            z=base+row*course+rng.uniform(.018,.035)
            center_x=x+w/2
            if large:
                position=(center,center_x,z+course*.44) if along_y else (center_x,center,z+course*.44)
                size=(d,max(w-.065,.04),course*.88) if along_y else (max(w-.065,.04),d,course*.88)
                b.box(position,size,material,rot=(rng.uniform(-.021,.021),'Z'))
            elif along_y:
                poly_box(b,center,center_x,z,d,max(w-.025,.04),course*.88,.027,material)
            else:
                poly_box(b,center_x,center,z,max(w-.025,.04),d,course*.88,.027,material)
            x+=w


def signal(scene,builder,body,pivot,clips):
    obj=builder.object(scene,parent=body,location=pivot)
    actions=[]
    for name,axis,keys,linear in clips:
        act=fg.key_rotation(obj,name,keys,axis=axis)
        if linear:
            for layer in act.layers:
                for strip_ in layer.strips:
                    for channel in strip_.channelbags:
                        for curve in channel.fcurves:
                            for key in curve.keyframe_points:
                                key.interpolation='LINEAR'
        actions.append(act)
    fg.to_tracks(obj,actions)
    obj.rotation_euler=(0,0,0)
    return obj


def shutters(b,m,x,y,z,paint,lod=False):
    b.box((x,y,z),(1.07,.21,1.14),paint)
    b.box((x,y-.118,z),(.77,.039,.84),m['glass'])
    for side in (-1,1):
        u=x+side*.46
        b.box((u+side*.11,y-.149,z),(.20,.053,1.02),m['wood'])
        b.box((x+side*.12,y-.151,z),(.052,.067,.91),m['dark'])
        if not lod:
            for j in range(5):
                b.box((u+side*.11,y-.180,z-.38+j*.18),(.19,.046,.061),m['wood_light'])
    b.box((x,y-.161,z-.56),(1.16,.245,.101),m['stone'])
    b.box((x,y-.151,z+.53),(1.12,.15,.092),m['wood_light'])


def house(scene,m,rng,key,lod):
    golden=key=='casa_dorada'
    paint=m['gold' if golden else 'blue']
    plaster=m['ochre' if golden else 'lime']
    b=fg.Builder('FG_Casa')
    b.box((0,0,-.478),(7.12,6.13,1.445),m['joint'])
    # La puerta queda centrada al borde de la huella de 7 × 6 m.
    for side in (-1,1):
        b.box((side*2.04,-2.92,1.50),(2.88,.17,2.40),plaster)
        b.box((side*2.04,-3.018,.49),(2.88,.033,.58),paint)
        b.box((side*3.41,0,1.50),(.18,6.,2.42),plaster)
        b.box((side*3.518,0,.49),(.034,6.,.58),paint)
        b.box((side*3.396,0,2.72),(.29,6.0,.17),m['wood'])
        shutters(b,m,side*1.76+(.09 if golden else -.08),-3.02,1.58,paint,lod)
    b.box((0,2.92,1.50),(7.,.17,2.40),plaster)
    b.box((0,3.019,.49),(7.,.03,.58),paint)
    b.box((0,-2.92,2.42),(1.22,.18,.58),plaster)
    for sy in (-1,1):
        b.box((0,sy*3.03,2.72),(7.19,.19,.18),m['wood'])
        for x in (-2.82,-1.43,0,1.45,2.84):
            b.box((x,sy*3.185,2.71),(.11,.45,.13),m['wood_light'])
    for x in (-2.95,2.95):
        poly_box(b,x,-3.255,.11,.185,.18,2.55,.027,m['wood'])
        beam(b,(x,-3.25,2.38),(x-math.copysign(.27,x),-3.28,2.68),.055,m['wood_light'])
        poly_box(b,x,-3.255,.029,.28,.24,.132,.03,m['stone'])
    for x in (-.622,.622):
        b.box((x,-3.04,1.055),(.142,.22,2.10),m['dark'])
    b.box((0,-3.05,2.113),(1.41,.24,.153),m['wood_light'])
    b.box((0,-3.29,.075),(1.63,.649,.15),m['stone'])
    b.box((0,-2.65,1.04),(1.11,.14,1.91),m['shadow'])
    for side in (-1,1):
        ring=[(side*3.46,-3.02,2.70),(side*3.46,3.02,2.70),(side*3.46,0,4.54)]
        b.poly(ring,[(x-side*.15,y,z) for x,y,z in ring],plaster)
    if not lod:
        masonry(b,rng,-3.31,-.78,-3.09,.035,.20,m['stone'],1)
        masonry(b,rng,.78,3.31,-3.09,.035,.20,m['stone'],1)
    for side in (-1,1):
        x=side*3.538
        y=.38 if golden else -.43
        b.box((x,y,1.64),(.122,1.063,.97),paint)
        b.box((x+side*.066,y,1.64),(.029,.81,.727),m['shadow'])
        b.box((x+side*.116,y,1.16),(.226,1.16,.094),m['stone'])
        b.box((x+side*.092,y,2.11),(.135,1.11,.132),m['wood_light'])
        for offset in (-.325,0,.325):
            b.box((x+side*.092,y+offset,1.65),(.072,.07,.807),m['wood'])
        if not lod:
            for j in range(5):
                b.box((x+side*.139,y,1.333+j*.141),(.077,.79,.075),
                      m['wood_light' if j%3 else 'wood'],rot=(side*.21,'Y'))
    roof(b,0,0,7.81,6.87,2.76,4.70,m,rng,lod)
    body=b.object(scene)
    d=fg.Builder('FG_Casa_Puerta')
    for i in range(5):
        x=-.55+(i+.5)*.22
        poly_box(d,x,-2.981,.06,.213,.071,1.978,.012,m['wood_light' if i%2 else 'wood'])
    for z in (.44,1.72):
        d.box((0,-3.031,z),(1.059,.048,.093),m['iron'])
    d.blob((.408,-3.083,1.073),(.052,.042,.052),m['bronze'],subdiv=1)
    return [body,signal(scene,d,body,(-.55,-2.98,0),[
        ('Abrir',2,[(1,0),(5,-8),(16,112),(21,100),(25,104)],False),
        ('Cerrar',2,[(1,104),(14,-3),(17,1.5),(20,0)],False)])]


def iglesia(scene,m,rng,key,lod):
    b=fg.Builder('FG_Iglesia')
    b.box((0,0,-.425),(7.96,11.86,1.15),m['joint'])
    b.box((0,.12,2.72),(7.56,11.38,5.42),m['lime'])
    b.box((0,-5.72,3.37),(7.72,.33,6.71),m['lime'])
    profile=((-3.84,6.64),(-2.92,7.00),(-1.91,7.48),(-.72,7.96),(0,8.02),
             (.72,7.96),(1.91,7.48),(2.92,7.00),(3.84,6.64))
    b.poly([(x,-5.95,z) for x,z in profile],[(x,-5.63,z) for x,z in profile],m['lime'])
    b.box((0,-5.84,6.62),(7.8,.38,.25),m['stone'])
    b.box((0,-5.84,4.93),(4.5,.34,.19),m['blue'])
    for x in (-2.15,2.15,-3.53,3.53):
        b.box((x,-5.95,2.52),(.33,.33,4.78),m['stone'])
        b.box((x,-6.018,1.04),(.47,.28,.22),m['joint'])
        b.box((x,-6.014,4.78),(.48,.32,.27),m['stone'])
    arch(b,0,-5.99,.15,1.04,3.29,.22,m['stone'],m['dark'],m['wood'],m)
    arch(b,0,-6.015,3.83,.37,.81,.13,m['stone'],m['glass'],m['glass'],m)
    for x in (-2.75,2.75):
        arch(b,x,-5.95,1.58,.43,1.81,.135,m['stone'],m['shadow'],m['shadow'],m)
    for side in (-1,1):
        for y in (-3.62,-.69,2.24,5.06):
            poly_box(b,side*3.83,y,.03,.57,.49,3.10,.105,m['lime'])
            b.box((side*3.865,y,3.15),(.58,.58,.17),m['stone'])
        for y in (-2.37,.64,3.46):
            b.box((side*3.792,y,3.79),(.085,.86,1.33),m['blue'])
            b.box((side*3.843,y,3.79),(.033,.56,1.01),m['shadow'])
    roof(b,0,.36,11.36,8.20,5.46,7.94,m,rng,True,True)
    tx,ty=4.85,-4.70
    poly_box(b,tx,ty,-1.,2.46,2.46,1.35,.105,m['joint'])
    poly_box(b,tx,ty,.31,2.10,2.10,6.37,.094,m['lime'])
    for z in (2.93,5.88,6.66,9.54):
        poly_box(b,tx,ty,z,2.29,2.29,.23,.11,m['stone'])
    for dx in (-.81,.81):
        for dy in (-.81,.81):
            poly_box(b,tx+dx,ty+dy,6.83,.41,.41,2.74,.041,m['lime'])
            poly_box(b,tx+dx,ty+dy,6.87,.54,.54,.18,.041,m['stone'])
    # Las caras laterales y frontal dejan visible la campana.
    for side in (-1,1):
        arch(b,tx,ty+side*1.03,8.65,.72,.83,.12,m['stone'],m['shadow'],m['shadow'],m)
    b.tube((tx,ty,9.75),(tx,ty,11.10),1.27,.052,m['tile'],sides=8)
    for k in range(1,5):
        z=9.75+.24*k
        rad=1.27-(z-9.75)*.902
        b.tube((tx,ty,z-.038),(tx,ty,z),rad+.066,rad+.052,m['tile1'],sides=8)
    body=b.object(scene)
    bell=fg.Builder('FG_Iglesia_Campana')
    for z0,z1,r0,r1 in ((8.31,8.41,.49,.47),(8.41,8.61,.47,.34),(8.61,8.86,.34,.29),(8.86,9.09,.29,.20),(9.09,9.27,.20,.09)):
        bell.tube((tx,ty,z0),(tx,ty,z1),r0,r1,m['bronze'],sides=14)
    bell.tube((tx,ty,8.24),(tx,ty,8.92),.047,.046,m['iron'],sides=6)
    return [body,signal(scene,bell,body,(tx,ty,9.25),[
        ('Reposo',0,[(1,-10),(31,10),(61,-10)],False)])]


def pozo(scene,m,rng,key,lod):
    b=fg.Builder('FG_Pozo')
    sides=14
    # El mortero interior cierra las juntas visibles sin tapar el fondo del pozo.
    for i in range(sides):
        a=TAU*i/sides
        c=TAU*(i+1)/sides
        p=(.549*math.cos(a),.549*math.sin(a))
        q=(.549*math.cos(c),.549*math.sin(c))
        b.card(((*q,.25),(*p,.25),(*p,.790),(*q,.790)),m['joint'])
    for row in range(4):
        for i in range(sides):
            a=TAU*(i+row*.48)/sides
            a1=a+TAU/sides*.94
            r=.83+rng.uniform(-.028,.029)
            z=.01+row*.194
            points=[(rho*math.cos(t),rho*math.sin(t),z)
                    for rho,t in ((.55,a),(r,a),(r,a1),(.55,a1))]
            b.poly(points,[(x*.981,y*.981,z+.182) for x,y,z in points],
                   m['stone'] if (i+row*2)%5 else m['joint'])
    b.tube((0,0,.28),(0,0,.304),.554,.554,m['water'],sides=16)
    for i in range(sides):
        a=TAU*i/sides
        a1=a+TAU/sides*.94
        slab=[(rho*math.cos(t),rho*math.sin(t),.77)
              for rho,t in ((.50,a),(.886,a),(.886,a1),(.50,a1))]
        b.poly(slab,[(x,y,z+.138) for x,y,z in slab],m['stone'])
    for x in (-.747,.747):
        poly_box(b,x,0,.653,.174,.17,1.64,.027,m['wood'])
        beam(b,(x,0,1.64),(x-math.copysign(.36,x),0,2.218),.049,m['wood_light'])
    b.tube((-.84,0,1.917),(.82,0,1.917),.065,.059,m['wood'],sides=9)
    b.tube((.81,0,1.917),(.81,-.25,1.76),.032,.032,m['iron'],sides=6)
    b.tube((.81,-.25,1.76),(1.008,-.25,1.76),.038,.042,m['wood_light'],sides=7)
    for n in range(7):
        b.tube((-.105+n*.031,0,1.917),(-.081+n*.031,0,1.917),.086,.086,m['penca'],sides=8)
    roof(b,0,0,2.08,1.54,2.21,2.79,m,rng)
    body=b.object(scene)
    d=fg.Builder('FG_Pozo_Cubo')
    d.tube((0,0,1.40),(0,0,1.88),.013,.012,m['penca'],sides=6)
    for j in range(10):
        a=TAU*j/10
        a1=a+TAU/10*.96
        points=[(.132*math.cos(t),.132*math.sin(t),1.133) for t in (a,a1)]
        points.extend((.160*math.cos(t),.160*math.sin(t),1.376) for t in (a1,a))
        d.poly(points,[(x*.928,y*.928,z) for x,y,z in points],m['wood_light' if j%3 else 'wood'])
    for z,r in ((1.159,.142),(1.329,.16)):
        for j in range(10):
            a=TAU*j/10
            a1=TAU*(j+1)/10
            d.card(((r*math.cos(a),r*math.sin(a),z),(r*math.cos(a1),r*math.sin(a1),z),
                    (r*math.cos(a1),r*math.sin(a1),z+.025),(r*math.cos(a),r*math.sin(a),z+.025)),m['iron'])
    d.tube((0,0,1.131),(0,0,1.146),.133,.133,m['dark'],sides=10)
    return [body,signal(scene,d,body,(0,0,1.88),[
        ('Reposo',0,[(1,0),(46,4),(91,0),(136,-4),(181,0)],False)])]


def farola(scene,m,rng,key,lod):
    b=fg.Builder('FG_Farola')
    for z0,z1,r0,r1,sides in ((0,.086,.197,.197,8),(.086,.153,.197,.142,8),
                               (.153,.26,.141,.105,8),(.26,.96,.071,.064,8),
                               (.96,2.61,.064,.047,8),(2.61,2.94,.047,.037,8)):
        b.tube((0,0,z0),(0,0,z1),r0,r1,m['stone'] if z0<.153 else m['iron'],sides=sides)
    if not lod:
        for z in (.22,.33,.92,1.01,2.58,2.72):
            b.tube((0,0,z),(0,0,z+.037),.084 if z<1 else .069,
                   .081 if z<1 else .065,m['bronze'],sides=8)
    path=((0,0,2.55),(.07,0,2.70),(.18,0,2.825),(.32,0,2.898),(.47,0,2.896),(.50,0,2.80))
    for a,c in zip(path,path[1:]):
        b.tube(a,c,.031,.029,m['iron'],sides=6 if lod else 8)
    if not lod:
        curve=[(.05+.052*math.cos(t*.58),0,2.74+.052*math.sin(t*.58)) for t in range(12)]
        for a,c in zip(curve,curve[1:]):
            b.tube(a,c,.014,.014,m['iron'],sides=5)
    body=b.object(scene)
    lantern=fg.Builder('FG_Farola_Farol')
    for z0,z1,r0,r1,material in ((2.449,2.50,.086,.135,m['iron']),
                                (2.50,2.528,.135,.134,m['bronze']),
                                (2.534,2.756,.099,.075,m['lamp']),
                                (2.757,2.809,.136,.058,m['iron']),
                                (2.80,2.835,.064,.015,m['bronze'])):
        lantern.tube((.5,0,z0),(.5,0,z1),r0,r1,material,sides=6)
    for j in range(6 if not lod else 3):
        a=TAU*j/(6 if not lod else 3)
        lantern.tube((.5+.119*math.cos(a),.119*math.sin(a),2.515),
                     (.5+.099*math.cos(a),.099*math.sin(a),2.78),.013,.012,m['iron'],sides=5)
    return [body,signal(scene,lantern,body,(.5,0,2.8),[
        ('Reposo',1,[(1,0),(31,5),(61,0),(91,-5),(121,0)],False)])]


def trapiche(scene,m,rng,key,lod):
    b=fg.Builder('FG_Trapiche')
    b.tube((0,0,-.4),(0,0,.22),1.13,1.07,m['joint'],sides=12)
    b.tube((0,0,.19),(0,0,.25),1.10,1.10,m['stone'],sides=12)
    for x in (-.365,.365):
        b.tube((x,0,.27),(x,0,1.43),.327,.32,m['wood_light'],sides=12)
        for z in (.29,.58,1.12,1.41):
            b.tube((x,0,z),(x,0,z+.053),.337,.337,m['iron'],sides=10)
        for j in range(10):
            a=j*TAU/10
            b.box((x+.319*math.cos(a),.319*math.sin(a),.852),(.023,.021,1.04),
                  m['wood'],rot=(a,'Z'))
    for side in (-1,1):
        x=side*.98
        poly_box(b,x,0,.07,.23,.49,1.82,.044,m['dark'])
        b.box((x,-.252,1.08),(.11,.037,.18),m['iron'])
    b.box((0,0,1.72),(2.18,.47,.29),m['wood'])
    for x in (-.94,.94):
        b.blob((x,-.259,1.71),(.042,.041,.041),m['bronze'],subdiv=1)
    # Canal hueco con un fondo continuo hacia la boca de la paila.
    b.box((.75,-1.44,.34),(.243,1.88,.051),m['dark'],rot=(-.063,'X'))
    for x in (.61,.89):
        b.box((x,-1.44,.412),(.048,1.94,.111),m['wood_light'],rot=(-.063,'X'))
    for i in range(13):
        a=i*TAU/13
        if i in (9,10):
            continue
        p=[(.75+r*math.cos(t),-2.65+r*math.sin(t),.018)
           for r,t in ((.51,a),(.743,a),(.743,a+.43),(.51,a+.43))]
        b.poly(p,[(x,y,z+.475) for x,y,z in p],m['joint'] if i%3 else m['stone'])
    for z0,z1,r0,r1 in ((.466,.535,.56,.665),(.535,.67,.665,.817),(.674,.729,.815,.817)):
        b.tube((.75,-2.65,z0),(.75,-2.65,z1),r0,r1,m['iron'],sides=16)
    b.tube((.75,-2.65,.723),(.75,-2.65,.733),.748,.748,m['syrup'],sides=16)
    for x in (-2.28,2.28):
        for y in (1.12,3.06):
            poly_box(b,x,y,-.16,.161,.171,2.49,.029,m['wood'])
            beam(b,(x,y,1.83),(x-math.copysign(.48,x),y,2.29),.069,m['wood_light'])
            b.box((x,y,.01),(.32,.31,.15),m['stone'])
    for y in (1.14,3.03):
        b.box((0,y,2.249),(4.65,.152,.143),m['wood'])
    # Penca escalonada con faldones ondulados, visible también desde la cámara alta.
    for sign in (-1,1):
        for row in range(6):
            for col in range(15):
                y=.74+col*.178
                q0=2.75*(1-row/6)
                q1=2.75*(1-(row+1.23)/6)
                z0=3.18-1.03*q0/2.75
                z1=3.18-1.03*q1/2.75
                wobble=rng.uniform(-.044,.047)
                b.card(((sign*q0,y,z0+wobble),(sign*q0,y+.17,z0+wobble+.021),
                        (sign*q1,y+.184,z1),(sign*q1,y,z1)),m['penca' if col%4 else 'wood_light'])
        for col in range(16):
            y=.75+col*.17
            b.tube((sign*2.74,y,2.142),(sign*2.74,y+.055,2.232),.040,.020,m['penca'],sides=4)
    for k in range(12):
        x=-1.67+(k%4)*.191
        z=.14+(k//4)*.15
        b.tube((x,1.20,z),(x+.1,2.70+rng.uniform(-.13,.16),z+.02),.073,.051,m['cane'],sides=7)
        b.tube((x+.05,1.83,z),(x+.056,1.88,z),.083,.083,m['penca'],sides=7)
    body=b.object(scene)
    yunta=fg.Builder('FG_Trapiche_Yunta')
    beam(yunta,(0,0,1.73),(3.24,0,1.19),.083,m['dark'])
    yunta.tube((0,0,1.42),(0,0,1.95),.15,.15,m['iron'],sides=10)
    yunta.blob((3.19,.063,.826),(.35,.70,.374),m['hide'],subdiv=2)
    yunta.blob((3.21,-.43,1.029),(.28,.37,.30),m['hide'],subdiv=2)
    yunta.blob((3.23,-.737,1.07),(.225,.235,.254),m['hide'],subdiv=2)
    yunta.blob((3.23,-.89,.969),(.178,.143,.130),m['horn'],subdiv=1)
    yunta.box((3.22,-.39,1.257),(.60,.14,.115),m['wood_light'])
    for side in (-1,1):
        x=3.19+side*.212
        for y in (-.411,.449):
            foot=(x+.014,y+.047,.075)
            beam(yunta,foot,(x,y,.455),.092,m['hide'])
            beam(yunta,(x,y,.445),(x,y,.777),.117,m['hide'])
            yunta.box((foot[0],foot[1]-.028,.079),(.129,.159,.121),m['dark'])
        horn=[(3.23+side*.145,-.698,1.254),(3.23+side*.28,-.675,1.318),
              (3.23+side*.371,-.747,1.448)]
        yunta.tube(horn[0],horn[1],.056,.038,m['horn'],sides=7)
        yunta.tube(horn[1],horn[2],.038,.006,m['horn'],sides=7)
        yunta.blob((3.23+side*.174,-.852,1.106),(.025,.025,.022),m['dark'],subdiv=1)
    beam(yunta,(3.2,.65,.93),(3.17,.84,.49),.049,m['dark'])
    return [body,signal(scene,yunta,body,(0,0,0),[
        ('Reposo',2,[(1,0),(121,120),(241,240),(361,360)],True)])]


def banner(scene,m,rng,key,lod):
    castle=key=='estandarte_castillo'
    cloth=m['indigo' if castle else 'petrol']
    b=fg.Builder('FG_Estandarte')
    b.tube((0,.058,0),(0,.058,3.97),.066,.045,m['wood'],sides=8)
    for z in (.24,.34,3.48,3.65,3.89):
        b.tube((0,.058,z),(0,.058,z+.053),.089,.083,m['bronze'],sides=8)
    b.tube((-.664,.059,3.60),(.664,.059,3.60),.042,.042,m['wood_light'],sides=8)
    b.blob((0,.059,4.019),(.098,.096,.106),m['bronze'],subdiv=2 if not lod else 1)
    for x in (-.46,0,.46):
        b.tube((x,.03,3.50),(x,.029,3.644),.017,.017,m['bronze'],sides=6)
    root=b.object(scene)
    result=[root]
    parent=root
    cols=16 if not lod else 10
    rows=5 if not lod else 3
    for strip in range(6):
        cloth_builder=fg.Builder(f'Tela_{strip}')
        def cloth_point(col,row):
            u=col/cols
            v=(strip+row/rows)/6
            x=(u-.5)*1.10
            y=.033*math.sin(TAU*u*2.0)*math.sin(math.pi*v*.9)
            z=-.4*row/rows
            if strip==5:
                z+=.13*max(0,1-3.2*abs(u-.5))*(row/rows)**3
            return (x,y,z)

        for col in range(cols):
            for row in range(rows):
                u=(col+.5)/cols
                v=(strip+(row+.5)/rows)/6
                a=abs(u-.5)
                b=abs(v-.49)
                stepped=a+b*1.3 if castle else a+.072*math.floor(b*16)
                paint=cloth
                if .345<a<.461 or v<.068 or v>.943:
                    paint=m['thread'] if a>.415 or (strip in (0,5) and v%0.944<.042) else m['rust']
                elif stepped <(.23 if castle else .26) and b<.205:
                    paint=m['thread'] if a+b>.126 else m['rust']
                else:
                    paint=cloth
                cloth_builder.card((cloth_point(col,row),cloth_point(col+1,row),
                                    cloth_point(col+1,row+1),cloth_point(col,row+1)),paint)
        obj=cloth_builder.object(scene,parent=parent)
        obj.location.z=3.6 if strip==0 else -.4
        amplitude=2.5+strip*1.6
        keys=[(frame,amplitude*math.sin(TAU*(frame-1)/60-strip*.7)) for frame in range(1,62,5)]
        act=fg.key_rotation(obj,f'Reposo_{strip}',keys)
        obj.animation_data.action=None
        track=obj.animation_data.nla_tracks.new()
        track.name='Reposo'
        track.strips.new(act.name,1,act)
        result.append(obj)
        parent=obj
    return result


def castle(scene,m,rng,key,lod):
    b=fg.Builder('FG_Castillo')
    inset=10.80
    for x,y,w,d in ((0,inset,21.6,1.5),(-inset,0,1.5,21.6),(inset,0,1.5,21.6),
                    (-6.5,-inset,8.6,1.5),(6.5,-inset,8.6,1.5)):
        b.box((x,y,3.23),(w,d,6.54),m['stone'])
        b.box((x,y,.42),(w+.08,d+.17,.92),m['joint'])
        b.box((x,y,6.40),(w+.18,d+.34,.31),m['joint'])
    for j in range(13):
        r=-9.75+j*1.62
        b.box((r,inset,6.945),(.88,1.45,.79),m['stone'])
        if abs(r)>2.89:
            b.box((r,-inset,6.945),(.88,1.44,.79),m['stone'])
        for side in (-1,1):
            b.box((side*inset,r,6.945),(1.48,.88,.79),m['stone'])
    masonry(b,rng,-10.09,-2.56,-11.59,.92,1.16,m['joint'],2,large=True)
    masonry(b,rng,2.56,10.09,-11.59,.92,1.16,m['joint'],2,large=True)
    for side in (-1,1):
        masonry(b,rng,-9.85,9.85,side*11.61,.90,.78,m['joint'],1,along_y=True,large=True)
    for side in (-1,1):
        for sy in (-1,1):
            x,y=side*inset,sy*inset
            b.tube((x,y,0),(x,y,7.63),2.60,2.15,m['stone'],sides=14)
            b.tube((x,y,1.25),(x,y,1.56),2.567,2.54,m['joint'],sides=14)
            b.tube((x,y,7.44),(x,y,7.91),2.38,2.38,m['joint'],sides=14)
            b.tube((x,y,7.90),(x,y,8.17),2.29,2.18,m['stone'],sides=14)
            b.tube((x,y,8.12),(x,y,9.62),1.12,1.05,m['stone'],sides=12)
            b.tube((x,y,9.58),(x,y,10.38),1.28,.18,m['stone'],sides=12)
            for j in range(4):
                a=TAU*j/4+.40
                px=x+math.cos(a)*1.069
                py=y+math.sin(a)*1.069
                b.box((px,py,8.86),(.325,.207,.69),m['shadow'],rot=(a+math.pi/2,'Z'))
    # Portón centrado, sin mover la cara del acceso original.
    arch(b,0,-11.69,.02,2.18,6.27,.36,m['stone'],m['dark'],m['wood'],m)
    for u in (-1.22,0,1.22):
        b.box((u,-11.773,2.09),(.128,.099,4.03),m['iron'])
        for z in (.59,1.53,2.49,3.35):
            b.blob((u,-11.829,z),(.069,.035,.069),m['bronze'],subdiv=1)
    for x in (-3.35,3.35):
        b.tube((x,-11.39,0),(x,-11.39,7.65),1.29,1.04,m['stone'],sides=12)
        b.tube((x,-11.39,7.35),(x,-11.39,7.68),1.15,1.15,m['joint'],sides=12)
    b.box((0,3.,5.98),(11,11,11.96),m['stone'])
    b.box((0,3.,11.99),(11.8,11.8,.43),m['joint'])
    for side in (-1,1):
        for j in range(7):
            u=-5.44+j*1.816
            b.box((u,3+side*5.55,12.68),(.87,.87,.90),m['stone'])
            if j not in (0,6):
                b.box((side*5.55,3+u,12.68),(.87,.87,.90),m['stone'])
    for x in (-3,0,3):
        arch(b,x,-2.59,7.37,.41,1.93,.17,m['joint'],m['shadow'],m['shadow'],m)
    b.tube((0,3,11.96),(0,3,17),3.21,3.07,m['stone'],sides=16)
    b.tube((0,3,16.76),(0,3,17.41),3.46,3.46,m['joint'],sides=16)
    b.tube((0,3,17.27),(0,3,19.12),1.70,1.51,m['stone'],sides=14)
    b.tube((0,3,19.04),(0,3,20.00),1.81,.28,m['stone'],sides=14)
    b.tube((0,3,19.83),(0,3,26.89),.075,.058,m['dark'],sides=8)
    b.box((0,0,-.016),(21.47,21.47,.164),m['joint'])
    body=b.object(scene)
    fabric=fg.Builder('FG_Castillo_Bandera')
    for j in range(12):
        x=.05+j*.132
        y=3.+.059*math.sin(j*.69)
        v=y+.042*math.sin(j*.80+.6)
        paint=m['thread'] if j in (0,11) else m['indigo']
        fabric.card(((x,y,25.80),(x+.132,v,25.80),
                     (x+.132,v,26.80),(x,y,26.80)),paint)
    return [body,signal(scene,fabric,body,(0,3,25.8),[
        ('Reposo',2,[(1,-12),(21,14),(41,-6),(61,18),(81,-12)],False)])]


FACTORY={'casa':house,'casa_dorada':house,'iglesia':iglesia,'pozo':pozo,'trapiche':trapiche,
         'farola':farola,'estandarte':banner,'estandarte_castillo':banner,'castillo':castle}


def bake_palette(objects, keep_wood=False):
    """Consolida materiales mates en color por vértice sin perder las luces."""
    shared={}
    for obj in objects:
        mesh=obj.data
        palette=mesh.color_attributes.new(name='Acabado',type='FLOAT_COLOR',domain='CORNER')
        old=list(mesh.materials)
        names=[]
        paints=[]
        for source in old:
            shader=source.node_tree.nodes.get('Principled BSDF')
            c=tuple(shader.inputs['Base Color'].default_value)
            power=shader.inputs['Emission Strength'].default_value
            if power:
                names.append(source.name)
            elif keep_wood and source.name.lower().startswith('madera'):
                names.append('madera de ribera')
            else:
                names.append('Acabado mate')
            paints.append((c,power))
            if names[-1] not in shared:
                dest=fg.material(names[-1],(1.,1.,1.),rough=.82)
                dest_shader=dest.node_tree.nodes.get('Principled BSDF')
                tint=dest.node_tree.nodes.new('ShaderNodeVertexColor')
                tint.layer_name=palette.name
                dest.node_tree.links.new(tint.outputs['Color'],dest_shader.inputs['Base Color'])
                if power:
                    dest_shader.inputs['Emission Color'].default_value=(*c[:3],1.)
                    dest_shader.inputs['Emission Strength'].default_value=power
                shared[names[-1]]=dest
        ordered=list(dict.fromkeys(names))
        indices=[]
        for face in mesh.polygons:
            index=face.material_index
            indices.append(ordered.index(names[index]))
            c,power=paints[index]
            grain=math.sin(face.center.x*4.6+face.center.y*3.3+face.center.z*6.2)
            fine=math.sin(face.center.x*28.7-face.center.y*35.2+face.center.z*15.3)
            wear=1. if power else 1.+.08*grain+.048*fine
            for li in face.loop_indices:
                co=mesh.vertices[mesh.loops[li].vertex_index].co
                patina=1. if power else .97+.065*math.sin(co.x*6.9+co.y*4.1+co.z*3.7)
                palette.data[li].color=tuple(min(1.,x*wear*patina) for x in c[:3])+(1.,)
        mesh.materials.clear()
        for name in ordered:
            mesh.materials.append(shared[name])
        for face,index in zip(mesh.polygons,indices):
            face.material_index=index
        mesh.color_attributes.active_color=palette


def main():
    keys=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else MODELS
    for key in keys:
        for lod in ((False,True) if key in LOD else (False,)):
            scene=fg.reset()
            bpy.context.preferences.filepaths.save_version=0
            stem=key+('-lod' if lod else '')
            folder=OUT/key
            folder.mkdir(parents=True,exist_ok=True)
            objects=FACTORY[key](scene,materials(),random.Random(493+sum(map(ord,key))),key,lod)
            bake_palette(objects)
            fg.MODELS=str(folder)
            fg.export(f'{stem}.glb',scene,objects)
            if not lod:
                bpy.ops.wm.save_as_mainfile(filepath=str(folder/f'{key}.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
