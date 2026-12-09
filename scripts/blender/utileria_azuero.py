"""CDX-VIEJO-03. Dieciocho piezas de utilería y sus LOD, exportadas a work/."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxviejo03'
sys.path.insert(0,str(ROOT/'scripts/blender'))

import fg
from muelle_iguanera import cable, fit_export, hoop, old_bounds
from pueblo_azuero import bake_palette, beam, mat, materials, poly_box

TAU=math.tau
KEYS=('amarradero','banco','barril','bebedero','cajon','carreta','cerca','chimenea','escalera',
      'farol_poste','fogata','mesa_larga','mesa_redonda','poste_camino','rancho_paja','silla',
      'tinaja_alta','tinaja_redonda')


def palette():
    m=materials()
    m.update({
        'mud':mat('Madera oscura de pie','6d5442'), 'plank':mat('Madera rubia','b3936f'),
        'painted':mat('Madera pintada verde','5a8178'), 'paint_rust':mat('Madera pintada ocre','a76347'),
        'rope':mat('Cabuya','b4996a'), 'straw':mat('Fibra de asiento','b59a64'),
        'straw_dark':mat('Penca oscura','8d7952'), 'straw_light':mat('Penca soleada','c9ad77'),
        'clay':mat('Barro de horno','aa644a'), 'clay_light':mat('Barro engobado','c18a62'),
        'clay_dark':mat('Barro sin cocer','8f5340'), 'inside':mat('Barro interior','633e33'),
        'ocher':mat('Óxido de barro','b78457'), 'glaze':mat('Engobe verde','587b68'),
        'coal':mat('Carbón apagado','40302a'), 'ash':mat('Ceniza','75665a'),
        'flame':mat('Lumbre','e99645',.48,glow=1.12),
        'water':mat('Agua del bebedero','688f8c',.32),
    })
    return m


def grain(m,rng):
    return rng.choice((m['wood'],m['wood_light'],m['plank'],m['wood_light']))


def nail(b,m,x,y,z,front=False):
    r=.018
    if front:
        b.card(((x-r,y,z),(x,y,z-r),(x+r,y,z),(x,y,z+r)),m['iron'])
    else:
        b.card(((x-r,y,z),(x,y-r,z),(x+r,y,z),(x,y+r,z)),m['iron'])


def upright(b,m,x,y,top,width,lod):
    poly_box(b,x,y,0,width*1.06,width*1.03,top*.23,.024,m['mud'])
    poly_box(b,x+.013,y,top*.23,width,width*.94,top*.74,.024,m['wood'])
    b.poly([(x-width*.5,y-.071,top*.965),(x+width*.51,y-.071,top*.965),
            (x+width*.27,y-.071,top)],[(x-width*.5,y+.071,top*.965),
            (x+width*.51,y+.071,top*.965),(x+width*.27,y+.071,top)],m['plank'])


def hitch(b,m,rng,key,lod):
    for x in (-1.035,1.035):
        poly_box(b,x,0,0,.549,.545,.124,.099,m['stone'])
        upright(b,m,x,0,1.25,.229,lod)
        for z in (.967,1.107) if not lod else (1.02,):
            hoop(b,(x,0,z),.153,.015,m['rope'],segments=8 if not lod else 6)
    beam(b,(-1.218,.003,1.02),(1.218,.003,1.008),.097,m['wood_light'])
    for x in (-.46,.46):
        hoop(b,(x,-.045,.890),.110,.019,m['rope'],vertical=True,segments=12 if not lod else 7)
    if not lod:
        beam(b,(-1.028,.105,.797),(-.712,.102,1.029),.039,m['mud'])
        beam(b,(1.028,.105,.797),(.712,.102,1.029),.039,m['mud'])


def bench(b,m,rng,key,lod):
    for x in (-.708,.708):
        poly_box(b,x,0,.002,.14,.435,.128,.028,m['mud'])
        for y in (-.186,.171):
            beam(b,(x,y,.054),(x,y*.83,.508),.073,m['wood'])
        b.box((x,0,.242),(.113,.405,.076),m['wood'])
        beam(b,(x,.178,.44),(x+.023,.209,1.297),.059,m['wood'])
    for y in (-.167,0,.167):
        poly_box(b,0,y,.486,1.898,.158,.103,.028,grain(m,rng))
        for x in (-.72,.72):
            nail(b,m,x,y,.590)
    for z,index in ((.831,0),(1.052,1),(1.249,2)):
        front=.157+.025*index
        poly_box(b,0,front,z,1.88,.093,.110 if index!=2 else .105,.024,
                 m['painted'] if index==1 else m['wood_light'])
        if not lod:
            for side in (-1,1):
                nail(b,m,side*.706,front-.048,z+.042,front=True)
    if not lod:
        for x in (-.70,.70):
            beam(b,(x,.141,.537),(x-.14*math.copysign(1,x),.154,.301),.035,m['mud'])


def stave_heights(b,m,rng,lod):
    columns=14 if lod else 23
    profile=((0,.416),(.071,.433),(.240,.477),(.468,.494),(.711,.471),(.879,.421),(.958,.410))
    if lod:
        profile=profile[::2]
    for col in range(columns):
        a=(col+.067)*TAU/columns
        c=(col+.954)*TAU/columns
        material=grain(m,rng)
        for (z,r),(zz,rr) in zip(profile,profile[1:]):
            b.card(((r*math.cos(a),r*math.sin(a),z),(r*math.cos(c),r*math.sin(c),z),
                    (rr*math.cos(c),rr*math.sin(c),zz),(rr*math.cos(a),rr*math.sin(a),zz)),material)
    for z,r in ((.071,.443),(.354,.492),(.639,.494),(.861,.438)):
        hoop(b,(0,0,z),r,.021,m['iron'],segments=18 if not lod else 12)
        if not lod:
            b.blob((r,0,z),(.014,.021,.021),m['bronze'],subdiv=1)
    b.tube((0,0,.878),(0,0,.929),.385,.388,m['wood'],sides=18 if not lod else 12)
    for u in (-.207,0,.207):
        w=2*math.sqrt(.371**2-u*u)
        b.box((u,0,.929),(.186,w,.026),grain(m,rng))
    b.tube((.135,-.127,.937),(.136,-.126,.965),.051,.043,m['mud'],sides=8)


def barrel(b,m,rng,key,lod):
    stave_heights(b,m,rng,lod)


def trough(b,m,rng,key,lod):
    for x in (-.953,.953):
        poly_box(b,x,0,0,.247,.752,.227,.064,m['mud'])
    for side in (-1,1):
        y=side*.446
        shell=[(-1.216,y*.87,.199),(1.216,y*.87,.199),(1.182,y,.733),(-1.182,y,.733)]
        b.poly(shell,[(x,v-side*.092,z) for x,v,z in shell],m['wood'])
        for z in (.394,.569):
            b.box((0,y*.98,z),(2.31,.042,.036),m['wood_light'])
        beam(b,(-1.25,y,.744),(1.25,y,.744),.053,m['plank'])
        for x in (-.807,.807):
            beam(b,(x,y*.88,.234),(x,y*1.04,.722),.043,m['iron'])
            if not lod:
                for z in (.345,.610):
                    nail(b,m,x,y-.018 if side<0 else y+.019,z,front=True)
    for x in (-1.196,1.196):
        poly_box(b,x,0,.205,.113,.807,.523,.027,m['wood_light'])
    b.box((0,0,.232),(2.28,.729,.041),m['mud'])
    b.card(((-1.10,-.344,.612),(1.10,-.344,.612),(1.10,.344,.612),(-1.10,.344,.612)),m['water'])
    if not lod:
        for x in (-.587,.313):
            b.card(((x-.21,-.288,.614),(x+.13,-.271,.614),
                    (x+.45,-.254,.614),(x-.17,-.265,.614)),m['glaze'])


def crate(b,m,rng,key,lod):
    poly_box(b,0,0,.034,.94,.921,.115,.041,m['mud'])
    for side in (-1,1):
        for row in range(3 if lod else 5):
            height=(.722/(3 if lod else 5))
            z=.16+row*height
            b.box((0,side*.420,z+height/2),(.918,.087,height-.018),grain(m,rng))
            b.box((side*.422,0,z+height/2),(.082,.831,height-.018),grain(m,rng))
        for x in (-.431,.431):
            poly_box(b,x,side*.414,.061,.141,.142,.839,.031,m['wood'])
        b.box((0,side*.468,.811),(1.02,.080,.108),m['wood'])
        for z in (.121,.787):
            b.box((side*.462,0,z),(.108,.913,.077),m['wood_light'])
    for side in (-1,1):
        y=side*.478
        cable(b,[(-.18,y,.636),(-.105,y+side*.061,.561),(0,y+side*.098,.539),
                 (.105,y+side*.061,.561),(.18,y,.636)],.028,m['rope'],5)
        if not lod:
            for x in (-.421,.421):
                for z in (.255,.717):
                    nail(b,m,x,y+side*.032,z,front=True)


def wheel(b,m,x,y,z,r,lod):
    spokes=6 if lod else 10
    segments=14 if lod else 24
    for i in range(segments):
        a=i*TAU/segments
        c=(i+1)*TAU/segments
        rings=((r-.132,m['wood_light']),(r-.057,m['wood']),(r,m['iron']))
        for ((lo,paint),(hi,_)) in zip(rings,rings[1:]):
            row=[(x-.046,y+v*math.cos(t),z+v*math.sin(t))
                 for v,t in ((lo,a),(hi,a),(hi,c),(lo,c))]
            b.poly(row,[(u+.092,v,w) for u,v,w in row],paint if lo==rings[0][0] else m['iron'])
    for i in range(spokes):
        a=i*TAU/spokes
        beam(b,(x,y+.09*math.cos(a),z+.09*math.sin(a)),
             (x,y+(r-.111)*math.cos(a),z+(r-.111)*math.sin(a)),.044,m['plank'])
    b.tube((x-.143,y,z),(x+.143,y,z),.124,.124,m['wood'],sides=10)
    b.tube((x-.153,y,z),(x+.153,y,z),.091,.092,m['iron'],sides=9)
    if not lod:
        for a in (0,TAU/3,TAU*2/3):
            b.blob((x+.154,y+.057*math.cos(a),z+.057*math.sin(a)),(.012,.017,.017),m['bronze'],subdiv=1)


def cart(b,m,rng,key,lod):
    z=.65
    b.tube((-1.41,.207,z),(1.41,.207,z),.071,.071,m['iron'],sides=8)
    for x in (-1.391,1.391):
        wheel(b,m,x,.207,z,.696,lod)
    for i in range(5 if lod else 7):
        step=2.048/(5 if lod else 7)
        x=-1.024+(i+.5)*step
        poly_box(b,x,.183,.863,step-.020,1.566,.103,.018,grain(m,rng))
    for x in (-.920,.920):
        for z0 in (1.038,1.278,1.516):
            b.box((x,.185,z0),(.112,1.584,.216),grain(m,rng))
        for y in (-.537,.179,.91):
            poly_box(b,x,y,.837,.188,.134,.881,.025,m['wood'])
        beam(b,(x,-.491,1.02),(x,.880,1.689),.065,m['painted'])
    for z0 in (1.039,1.278,1.519):
        b.box((0,.900,z0),(1.92,.087,.211),m['wood_light'])
    for x in (-.423,.423):
        beam(b,(x,-.52,.884),(x*1.23,-2.192,.403),.062,m['wood'])
    beam(b,(-.53,-2.161,.413),(.53,-2.161,.416),.046,m['iron'])
    b.box((0,.908,1.665),(1.95,.099,.109),m['painted'])
    if not lod:
        for x in (-.897,.897):
            for y in (-.53,.91):
                hoop(b,(x,y,1.634),.096,.012,m['rope'],segments=8)
        for i in range(4):
            x=-.733+i*.485
            nail(b,m,x,.946,1.526,front=True)


def fence(b,m,rng,key,lod):
    for x in (-1.422,0,1.422):
        upright(b,m,x,0,1.36,.218,lod)
    for i,z in enumerate((.481,.968)):
        for side in (-1,1):
            vertices=[(side*.027,-.069,z-.060),(side*1.548,-.069,z-.083+i*.020),
                      (side*1.548,-.069,z+.053),(side*.027,-.069,z+.063)]
            b.poly(vertices,[(x,.058,y) for x,_,y in vertices],m['plank'] if i else m['wood_light'])
    if not lod:
        for x in (-1.422,0,1.422):
            for z in (.496,.969):
                hoop(b,(x,0,z),.103,.011,m['rope'],segments=6)


def fireplace(b,m,rng,key,lod):
    # Los laterales dejan un hueco real y el fondo se coloca retrasado de la embocadura.
    b.box((0,.078,.086),(1.29,.996,.173),m['joint'])
    b.box((0,.373,.530),(1.21,.113,.842),m['shadow'])
    for x in (-.478,.478):
        poly_box(b,x,.006,.148,.318,.847,.853,.046,m['stone'])
        b.box((x,-.135,.581),(.285,.442,.187),m['joint'])
    b.box((0,.012,1.038),(1.214,.857,.211),m['stone'])
    poly_box(b,0,-.307,1.094,1.30,.722,.141,.039,m['clay_light'])
    b.poly([(-.606,-.46,1.237),(.606,-.46,1.237),(.606,.397,1.237),(-.606,.397,1.237)],
           [(-.357,-.31,1.748),(.357,-.31,1.748),(.357,.336,1.748),(-.357,.336,1.748)],m['stone'])
    poly_box(b,0,.022,1.737,.706,.650,.181,.036,m['stone'])
    for side in (-1,1):
        b.box((side*.382,.022,1.932),(.158,.724,.091),m['clay'])
        b.box((0,side*.309,1.932),(.643,.115,.091),m['clay'])
    arch_steps=7 if lod else 11
    for i in range(arch_steps):
        a=(i+.036)*math.pi/arch_steps
        c=(i+.962)*math.pi/arch_steps
        uv=[(r*math.cos(t),-.479,.623+r*math.sin(t))
            for r,t in ((.309,a),(.431,a),(.431,c),(.309,c))]
        b.poly(uv,[(x,-.366,z) for x,_,z in uv],m['clay' if i%3 else 'clay_light'])
    for x in (-.373,.373):
        for i in range(3):
            b.box((x,-.444,.241+i*.153),(.132,.099,.145),m['clay'])
    if not lod:
        for z in (.31,.49,.99):
            for x in (-.518,.502):
                b.box((x,-.439,z),(.163,.048,.013),m['joint'])
        cable(b,[(-.21,-.132,.22),(.28,-.143,.277)],.063,m['coal'],7)
        cable(b,[(-.234,.031,.234),(.199,-.243,.298)],.049,m['ash'],7)


def ladder(b,m,rng,key,lod):
    h=2.70
    for x in (-.432,.432):
        dx=math.copysign(.064,x)
        b.poly([(x-.062,-.066,0),(x+.062,-.066,0),(x+.062,.062,0),(x-.062,.062,0)],
               [(x-dx-.048,-.050,h),(x-dx+.048,-.050,h),
                (x-dx+.048,.054,h),(x-dx-.048,.054,h)],m['wood'])
        if not lod:
            for z in (.276,1.265,2.514):
                b.box((x-dx*z/h,.068,z),(.105,.031,.066),m['iron'])
    for i in range(8):
        z=.262+i*.296
        w=.893-.129*z/h
        poly_box(b,0,-.002,z,w,.10,.075,.022,grain(m,rng))
        if not lod:
            for x in (-w*.445,w*.445):
                nail(b,m,x,-.052,z+.031,front=True)


def lantern(b,m,rng,key,lod):
    poly_box(b,0,0,0,.66,.626,.143,.097,m['stone'])
    b.tube((0,0,.14),(0,0,.405),.133,.094,m['iron'],sides=10)
    b.tube((0,0,.388),(0,0,2.45),.095,.053,m['iron'],sides=10)
    for z in (.445,.521,2.284,2.386):
        b.tube((0,0,z),(0,0,z+.036),.111 if z<1 else .071,.111 if z<1 else .071,m['bronze'],sides=8)
    path=((0,0,2.221),(.122,0,2.355),(.271,0,2.398),(.440,0,2.390),(.503,0,2.295))
    cable(b,path,.028,m['iron'],7 if not lod else 5)
    if not lod:
        curled=[(.166+.080*math.cos(i*.415),0,2.246+.079*math.sin(i*.415)) for i in range(11)]
        cable(b,curled,.016,m['iron'],5)
    x=.486
    b.tube((x,0,1.642),(x,0,1.704),.122,.169,m['iron'],sides=8)
    b.tube((x,0,1.718),(x,0,2.101),.109,.124,m['lamp'],sides=8)
    for j in range(4 if lod else 8):
        a=j*TAU/(4 if lod else 8)
        p,q=math.cos(a),math.sin(a)
        b.tube((x+.135*p,.135*q,1.682),(x+.152*p,.152*q,2.105),.014,.012,m['iron'],sides=5)
    b.tube((x,0,2.083),(x,0,2.142),.170,.151,m['iron'],sides=8)
    b.tube((x,0,2.136),(x,0,2.281),.153,.046,m['iron'],sides=8)
    b.tube((x,0,2.253),(x,0,2.320),.052,.021,m['bronze'],sides=8)


def fire(b,m,rng,key,lod):
    stones=7 if lod else 11
    for j in range(stones):
        a=j*TAU/stones+.04*rng.random()
        x=.533*math.cos(a)
        y=.475*math.sin(a)
        b.blob((x,y,.117+rng.uniform(-.012,.022)),
               (.204+rng.uniform(-.026,.031),.181+rng.uniform(-.023,.017),.134),
               m['stone'] if j%3 else m['joint'],subdiv=1)
    b.tube((0,0,.026),(0,0,.061),.438,.408,m['ash'],sides=12)
    count=3 if lod else 5
    for j in range(count):
        a=j*2.4
        z=.095+j*.032
        b.tube((-.356*math.cos(a),-.356*math.sin(a),z),(.356*math.cos(a),.356*math.sin(a),z+.067),
               .061,.050,m['coal'],sides=6)
        if not lod:
            b.blob((-.119*math.cos(a),-.119*math.sin(a),z+.044),(.058,.041,.039),m['flame'],subdiv=1)
    tongues=3 if lod else 6
    for j in range(tongues):
        a=j*2.41
        x=.102*math.cos(a)
        y=.110*math.sin(a)
        height=.88 if j==0 else rng.uniform(.47,.77)
        options=((0,.087),(.32,.133),(.65,.081),(.84,.040),(1,.006))
        previous=None
        for t,r in options:
            cx=x+.126*t*t*math.cos(a)
            cy=y+.092*t*math.sin(a+.4)
            z=.145+height*t
            ring=[(cx+r*math.cos(k*TAU/6),cy+r*.79*math.sin(k*TAU/6),z) for k in range(6)]
            if previous:
                for side in range(6):
                    k=(side+1)%6
                    b.card((previous[side],previous[k],ring[k],ring[side]),m['flame'])
            previous=ring


def tables(b,m,rng,key,lod):
    round_=key=='mesa_redonda'
    if not round_:
        for j in range(3):
            y=(j-1)*.341
            poly_box(b,0,y,.714,2.350,.326,.137,.039,grain(m,rng))
        for side in (-1,1):
            x=side*.941
            for y in (-.374,.374):
                poly_box(b,x,y,0,.134,.134,.731,.028,m['wood'])
                if not lod:
                    beam(b,(x,y,.361),(x-side*.357,y,.691),.050,m['plank'])
            b.box((x,0,.665),(.122,.846,.097),m['wood'])
            b.box((x,0,.241),(.112,.826,.08),m['mud'])
        for y in (-.342,.342):
            b.box((0,y,.683),(2.010,.129,.115),m['wood'])
        return
    b.tube((0,0,.075),(0,0,.661),.19,.136,m['wood'],sides=9)
    b.tube((0,0,.211),(0,0,.357),.144,.207,m['mud'],sides=10)
    for j in range(4):
        a=j*TAU/4+.46
        beam(b,(0,0,.216),(.576*math.cos(a),.576*math.sin(a),.042),.068,m['wood'])
        if not lod:
            beam(b,(0,0,.238),(.351*math.cos(a),.351*math.sin(a),.185),.038,m['plank'])
    b.tube((0,0,.695),(0,0,.800),.760,.760,m['wood'],sides=19 if lod else 28)
    boards=4 if lod else 7
    for j in range(boards):
        x0=-.753+1.506*j/boards
        x1=-.753+1.506*(j+1)/boards-.016
        y0=math.sqrt(max(.0004,.755**2-x0*x0))
        y1=math.sqrt(max(.0004,.755**2-x1*x1))
        b.card(((x0,-y0,.807),(x1,-y1,.807),(x1,y1,.807),(x0,y0,.807)),grain(m,rng))
    hoop(b,(0,0,.820),.270,.016,m['painted'],segments=16 if lod else 22)
    if not lod:
        for x in (-.101,.101):
            for y in (-.13,.13):
                nail(b,m,x,y,.815)


def sign(b,m,rng,key,lod):
    poly_box(b,0,0,0,.561,.591,.095,.089,m['stone'])
    upright(b,m,0,0,2.15,.187,lod)
    for z,side,paint in ((1.741,1,m['painted']),(1.270,-1,m['paint_rust'])):
        coords=((-0.61,-.154),(.526,-.154),(.875,0),(.526,.154),(-.61,.154))
        points=[(side*x,-.114,z+height) for x,height in coords]
        b.poly(points,[(x,.077,w) for x,_,w in points],m['wood_light'])
        detail=[(side*x*.942,-.116,z+height*.88) for x,height in coords]
        b.card(detail[:4],paint)
        b.card((detail[0],detail[3],detail[4]),paint)
        if not lod:
            for u in (-.484,.119):
                nail(b,m,u,-.117,z,front=True)


def shelter(b,m,rng,key,lod):
    for x in (-1.425,1.425):
        for y in (-1.041,1.041):
            poly_box(b,x,y,0,.21,.215,.201,.040,m['stone'])
            upright(b,m,x,y,2.125,.159,lod)
            if not lod:
                hoop(b,(x,y,1.981),.114,.013,m['rope'],segments=8)
            beam(b,(x,y,1.662),(x-math.copysign(.43,x),y,2.033),.050,m['wood'])
    beam(b,(0,-1.28,2.51),(0,1.28,2.62),.097,m['mud'])
    for side in (-1,1):
        beam(b,(side*1.48,-1.23,1.989),(side*1.48,1.23,1.993),.081,m['wood'])
        for y in (-1.17,0,1.17):
            beam(b,(side*1.67,y,1.896),(0,y,2.598),.063,m['wood'])
        n=12 if lod else 23
        layers=5 if lod else 8
        for row in range(layers):
            xo=1.8*(1-row/layers)
            xi=1.8*max(0,1-(row+1.25)/layers)
            zo=2.692-.807*xo/1.8
            zi=2.692-.807*xi/1.8
            for i in range(n):
                y=-1.346+i*2.692/n
                dy=2.692/n
                shake=rng.uniform(-.055,.047)
                m0=rng.choice((m['straw'],m['straw_dark'],m['straw_light'],m['straw_light']))
                b.card(((side*xo,y,zo+shake),(side*xo,y+dy,zo+shake*.77),
                        (side*xi,y+dy,zi),(side*xi,y,zi)),m0)
                if not lod and row==0:
                    b.card(((side*(xo-.025),y,zo-.113),(side*(xo-.025),y+dy,zo-.096),
                            (side*xo,y+dy,zo+shake*.77),(side*xo,y,zo+shake)),m['straw_dark'])
    for i in range(6 if lod else 11):
        y=-1.304+i*2.61/(6 if lod else 11)
        b.tube((0,y,2.637),(0,y+.264,2.640),.070,.061,m['straw_light'],sides=6)


def chair(b,m,rng,key,lod):
    for x in (-.351,.351):
        for y in (-.322,.312):
            beam(b,(x,y,0),(x*.956,y*.958,.516),.069,m['wood'])
        back=((x,.303,.405),(x*.978,.336,.835),(x*1.034,.371,1.493))
        cable(b,back,.054,m['wood'],7 if not lod else 5)
        beam(b,(x,-.311,.218),(x,.314,.218),.035,m['mud'])
    for z in (.802,1.026,1.238):
        poly_box(b,0,.342+(z-.8)*.035,z,.714,.083,.121,.022,
                 m['painted'] if z==1.026 else m['wood_light'])
    poly_box(b,0,.368,1.468,.896,.112,.152,.032,m['wood_light'])
    for y in (-.341,.341):
        b.box((0,y,.466),(.823,.099,.116),m['wood'])
    for x in (-.354,.354):
        b.box((x,0,.466),(.102,.753,.116),m['wood'])
    n=7 if lod else 17
    for side in (0,1):
        for i in range(n):
            r=-.306+i*.612/n
            f=(.476 if side else .491)+(.02 if i%2 else .008)
            p=((r,-.34,f),(r+.035,-.34,f+.002),(r+.034,.342,f+.012),(r,.342,f+.013))
            b.card(p if side==0 else tuple((y,x,z) for x,y,z in p),
                   m['straw_light'] if i%3 else m['straw'])


def jar(b,m,rng,key,lod):
    round_=key=='tinaja_redonda'
    if round_:
        profile=((0,.278),(.055,.303),(.153,.386),(.272,.455),(.405,.449),(.543,.388),
                 (.630,.275),(.685,.213),(.723,.204),(.760,.219),(.760,.183),
                 (.716,.167),(.652,.189),(.573,.266),(.484,.338),(.172,.275),(.098,.141))
    else:
        profile=((0,.248),(.054,.267),(.164,.337),(.341,.370),(.519,.350),(.672,.286),
                 (.801,.215),(.889,.169),(.956,.167),(1.017,.181),(1.02,.144),
                 (.968,.135),(.901,.135),(.827,.180),(.648,.246),(.186,.257),(.111,.147))
    sides=14 if lod else 24
    for i,((z,r),(zz,rr)) in enumerate(zip(profile,profile[1:])):
        for j in range(sides):
            a=j*TAU/sides
            c=(j+1)*TAU/sides
            if i>9:
                paint=m['inside'] if i>11 else m['clay_dark']
            elif i in (2,6):
                paint=m['glaze'] if i==6 else m['ocher']
            elif j in (0,1,7,8) and i%3==1:
                paint=m['clay_light']
            else:
                paint=m['clay']
            b.card(((r*math.cos(a),r*math.sin(a),z),(r*math.cos(c),r*math.sin(c),z),
                    (rr*math.cos(c),rr*math.sin(c),zz),(rr*math.cos(a),rr*math.sin(a),zz)),paint)
    b.tube((0,0,.011),(0,0,.102),.235,.143,m['inside'],sides=sides)
    if round_:
        for sign in (-1,1):
            path=[(sign*x,0,z) for x,z in ((.253,.657),(.426,.679),(.503,.622),(.484,.527),(.411,.429))]
            cable(b,path,.043,m['clay_light'],8 if not lod else 5)
    if not lod:
        for t,rad in (((.096,.314),(.693,.211)) if round_ else ((.107,.300),(.927,.167))):
            hoop(b,(0,0,t),rad,.014,m['clay_light'],segments=20)


BUILDERS=dict(zip(KEYS,(hitch,bench,barrel,trough,crate,cart,fence,fireplace,ladder,lantern,fire,
                          tables,tables,sign,shelter,chair,jar,jar)))


def generate(lod):
    scene=fg.reset()
    bpy.context.preferences.filepaths.save_version=0
    source=old_bounds('utileria.glb')
    m=palette()
    output=[]
    for key in KEYS:
        name='prop_'+key
        builder=fg.Builder(name)
        BUILDERS[key](builder,m,random.Random(328+sum(map(ord,key))),key,lod)
        bmesh.ops.remove_doubles(builder.bm,verts=list(builder.bm.verts),dist=.000022)
        obj=builder.object(scene)
        fit_export(obj,source[name])
        if key.startswith('tinaja') or key=='barril':
            for face in obj.data.polygons:
                face.use_smooth=True
        output.append(obj)
    bake_palette(output,keep_wood=True)
    fg.MODELS=str(OUT)
    fg.export('utileria-lod.glb' if lod else 'utileria.glb',scene,output)
    if not lod:
        # En el editable se escoge una colección sin mover el pivote de la pieza.
        bpy.ops.object.select_all(action='DESELECT')
        for obj in output:
            collection=bpy.data.collections.new(obj.name)
            scene.collection.children.link(collection)
            collection.objects.link(obj)
            scene.collection.objects.unlink(obj)
            visible=obj.name=='prop_carreta'
            collection.hide_viewport=not visible
            collection.hide_render=not visible
            if visible:
                obj.select_set(True)
                bpy.context.view_layer.objects.active=obj
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'utileria.blend'),compress=True,copy=True)


if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    for lod in (False,True):
        generate(lod)
