"""CDX-VIEJO-02. Lancha y catálogo de ribera de Iguanera, en work/."""
import json
import math
import random
import struct
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/codex-cdxviejo02'
sys.path.insert(0,str(ROOT/'scripts/blender'))
import fg
from pueblo_azuero import bake_palette, beam, mat, materials, masonry, poly_box, roof

TAU=math.tau
LANCHA='FG_Lancha_Casco'
REGIONAL=(
    'muelle_tramo','muelle_esquina','amarradero','puesto_mercado','caseta_abierta',
    'almacen_costero','bote_pasajeros','bote_carga','bote_angosto',
    'poste_direcciones','estandarte_plaza','baliza_costera',
)


def old_bounds(filename):
    blob=(ROOT/'assets/models'/filename).read_bytes()
    size=struct.unpack_from('<I',blob,12)[0]
    doc=json.loads(blob[20:20+size])
    result={}
    for node in doc['nodes']:
        if 'mesh' not in node:
            continue
        access=[doc['accessors'][p['attributes']['POSITION']]
                for p in doc['meshes'][node['mesh']]['primitives']]
        a=[min(q['min'][i] for q in access) for i in range(3)]
        b=[max(q['max'][i] for q in access) for i in range(3)]
        result[node['name']]=((a[0],-b[2],a[1]),(b[0],-a[2],b[1]))
    return result


def fit_export(obj,bounds):
    """Ajusta los cantos al catálogo existente sin mover el origen de montaje."""
    low,high=bounds
    pts=[v.co.copy() for v in obj.data.vertices]
    base=[min(v[i] for v in pts) for i in range(3)]
    spans=[max(v[i] for v in pts)-base[i] for i in range(3)]
    ratios=[(b-a)/span for a,b,span in zip(low,high,spans)]
    for vertex in obj.data.vertices:
        for i in range(3):
            vertex.co[i]=low[i]+(vertex.co[i]-base[i])*ratios[i]
    obj.data.update()


def marine_materials():
    m=materials()
    m.update({
        'plank':mat('Madera salpicada','ab8667'),
        'gray_wood':mat('Madera agrisada','988477'),
        'wet':mat('Madera húmeda','625341'),
        'teal':mat('Pintura de borda','317f80',rough=.68),
        'bluegray':mat('Pintura azul de ribera','4e6d7e',rough=.73),
        'hull_red':mat('Fondo rojizo','9a5140',rough=.71),
        'cream':mat('Esmalte marfil','e1d3ae',rough=.67),
        'rope':mat('Cabo de fibra','c0a374'),
        'net':mat('Red de pescador','5d7560'),
        'wine':mat('Lona vino','883e4b'),
        'patch':mat('Lona remendada','bc7867'),
        'lamp':mat('Luz de baliza','f5b861',rough=.33,glow=1.35),
    })
    return m


def cable(b,points,radius,material,sides=5):
    sweep(b,points,radius,[material]*(len(points)-1),sides)


def sweep(b,points,radius,paints,sides):
    path=list(map(Vector,points))
    rings=[]
    frame=Vector((0,0,1))
    for i,at in enumerate(path):
        tangent=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        if abs(frame.dot(tangent))>.96:
            frame=Vector((1,0,0))
        side=(frame-tangent*tangent.dot(frame)).normalized()
        up=tangent.cross(side)
        rings.append([at+radius*(side*math.cos(j*TAU/sides)+up*math.sin(j*TAU/sides))
                      for j in range(sides)])
        frame=side
    for row,(a,c) in enumerate(zip(rings,rings[1:])):
        for j in range(sides):
            k=(j+1)%sides
            b.card((a[j],a[k],c[k],c[j]),paints[row])


def rope_coil(b,at,radius,material,turns=2.25):
    x,y,z=at
    samples=math.ceil(11*turns)
    points=[]
    for i in range(samples+1):
        t=i/samples
        a=t*turns*TAU
        r=radius*(.41+.59*t)
        points.append((x+r*math.cos(a),y+r*.85*math.sin(a),z+.021*t+.008*math.sin(3*a)))
    cable(b,points,radius*.081,material,4)


def hoop(b,center,radius,thick,mat_,contrast=None,vertical=False,segments=16):
    x,y,z=center
    points=[]
    for i in range(segments+1):
        a=TAU*i/segments
        p,q=radius*math.cos(a),radius*math.sin(a)
        points.append((x+p,y,z+q) if vertical else (x+p,y+q,z))
    paints=[contrast if contrast and i%4==0 else mat_ for i in range(segments)]
    sweep(b,points,thick,paints,5)


def hull_shape(t,length,width,depth,narrow=False):
    x=(t-.5)*length
    # Espejo ancho, pantoque redondeado y una roda alta que cierra a proa.
    half=width/2 * math.sin(math.pi*(.17+.83*t))**(.64 if narrow else .52)
    half=max(.018,half)
    sheer=depth*(.72+.26*t**3+.070*(1-t)**3)
    keel=depth*(.044+.24*t**4)
    return x,half,keel,sheer


def shell(b,m,length,width,depth,paint,trim,lod=False,narrow=False,flagship=False):
    sections=7 if lod else 17 if flagship else 10
    bands=(0,.27,.58,.77,.87,1) if lod else (0,.16,.33,.52,.69,.79,.86,.93,1)
    curve=[hull_shape(i/(sections-1),length,width,depth,narrow) for i in range(sections)]
    def skin(i,v,side,inner=False):
        x,half,keel,sheer=curve[i]
        margin=(.037 if inner else 0)*min(1,(sections-1-i)/2)
        y=max(.004,half-margin)*v**.58*side
        z=keel+(sheer-keel)*v+(margin*.69 if inner else 0)
        return x,y,z

    for side in (-1,1):
        for i in range(sections-1):
            for v,w in zip(bands,bands[1:]):
                outer=m['hull_red'] if w<=.33 else trim if v>=.79 and w<=.93 else paint
                b.card((skin(i,v,side),skin(i+1,v,side),skin(i+1,w,side),skin(i,w,side)),outer)
                if i<sections-2:
                    b.card((skin(i,w,side,True),skin(i+1,w,side,True),
                            skin(i+1,v,side,True),skin(i,v,side,True)),m['cream'])
            b.card((skin(i,1,side),skin(i+1,1,side),
                    skin(i+1,1,side,True),skin(i,1,side,True)),m['wood'])
        wale=[(x,side*half,sheer+.012) for x,half,_,sheer in curve]
        cable(b,wale,.038 if not narrow else .027,m['wood_light'],5)
    _,_,keel,sheer=curve[0]
    for side in (-1,1):
        p=[skin(0,v,side) for v in bands]
        # Dos mitades del espejo cierran el casco y dejan libre la abertura superior.
        b.poly(p+[(p[0][0],0,sheer)],[(x+.043,y,z) for x,y,z in p]+[(p[0][0]+.043,0,sheer)],paint)
    for i in range(sections-1):
        x0,_,k0,_=curve[i]
        x1,_,k1,_=curve[i+1]
        b.tube((x0,0,k0),(x1,0,k1),.037 if not narrow else .021,.025,m['wood'],sides=5)
    crown=curve[-1]
    b.tube((crown[0],0,crown[2]),(crown[0],0,crown[3]+.015),.027,.033,trim,sides=7)
    for i in range(2,sections-2,2 if flagship and not lod else 3):
        for side in (-1,1):
            path=[skin(i,v,side,True) for v in (0,.32,.61,.85,.97)]
            cable(b,path,.019 if not narrow else .014,m['wood_light'],4 if lod else 5)


def motor(b,m,length,depth,lod):
    x=-length/2-.143
    poly_box(b,x,0,depth*.86,.42,.32,.30,.067,m['bluegray'])
    poly_box(b,x-.017,0,depth*.82,.42,.331,.056,.055,m['iron'])
    b.box((x+.13,0,depth*.77),(.29,.33,.10),m['iron'])
    beam(b,(x,0,depth*.83),(x-.063,0,-.299),.057,m['iron'])
    b.tube((x-.106,0,-.341),(x+.034,0,-.341),.051,.060,m['iron'],sides=8)
    if not lod:
        for side in (-1,1):
            for i in range(4):
                b.box((x+.04,side*.163,depth*.94+i*.044),(.154,.013,.012),m['shadow'])
        for i in range(3):
            a=TAU*i/3
            tip=(-.171*math.sin(a),.127*math.cos(a))
            p=[(x-.183,0,-.341),(x-.183,tip[0],-.341+tip[1]),
               (x-.148,tip[0]+.036,-.365+tip[1]),(x-.136,.035,-.36)]
            b.card(p,m['bronze'])
    b.tube((x+.034,0,depth*1.05),(x+.41,-.12,depth*1.08),.018,.022,m['iron'],sides=6)


def cargo_crate(b,m,x,y,z,w,d,h,lod):
    poly_box(b,x,y,z,w,d,h,.043,m['wood_light'])
    for side in (-1,1):
        for a in (-.32,.32):
            b.box((x+w*a,y+side*(d/2+.011),z+h*.52),(.051,.026,h*.975),m['wood'])
        if not lod:
            beam(b,(x-w*.453,y+side*(d/2+.018),z+.049),
                 (x+w*.453,y+side*(d/2+.018),z+h-.049),.031,m['plank'])
    for offset in (-.17,.16):
        cable(b,[(x-w*.50,y+offset*d,z+h*.42),(x-w*.46,y+offset*d,z+h+.027),
                 (x+w*.46,y+offset*d,z+h+.021),(x+w*.50,y+offset*d,z+h*.38)],
              .013,m['rope'],4)


def deck_inside_hull(b,m,rng,length,width,depth,narrow,flagship):
    """La solera se estrecha con el casco y queda por encima de su cara interior."""
    heights=[]
    stations=(0,.08,.17,.29,.41,.54,.65,.76,.86,.94,1) if flagship else (.11,.25,.44,.61,.72)
    for t in stations:
        x,half,keel,sheer=hull_shape(t,length,width,depth,narrow)
        z=depth*((.413 if flagship else .325)+.027*t)
        ratio=(z-keel)/(sheer-keel)
        span=max(.004,half-.034)*max(.06,ratio-.027)**.58
        heights.append((x,span,z))
    if flagship:
        for (x,half,z),(xx,wide,zz) in zip(heights,heights[1:]):
            b.card(((x,-half,z-.009),(xx,-wide,zz-.009),
                    (xx,wide,zz-.009),(x,half,z-.009)),m['wet'])
    columns=3 if narrow else 5
    for j in range(columns):
        side_a=(2*j/columns-1)*.91+.017
        side_b=(2*(j+1)/columns-1)*.91-.017
        material=rng.choice((m['plank'],m['wood_light'],m['gray_wood']))
        for (x,half,z),(xx,wide,zz) in zip(heights,heights[1:]):
            b.card(((x,half*side_a,z),(xx,wide*side_a,zz),
                    (xx,wide*side_b,zz),(x,half*side_b,z)),material)


def boat(b,m,rng,key,lod=False):
    is_lancha=key=='lancha'
    cargo=key=='bote_carga'
    narrow=key=='bote_angosto'
    length=5.60 if is_lancha else 4.43 if narrow else 4.71
    width=1.74 if is_lancha else .84 if narrow else 1.40
    depth=1.098 if is_lancha else .67 if narrow else .84
    paint=m['hull_red'] if cargo else m['wet'] if narrow else m['teal']
    trim=m['plank'] if narrow else m['cream']
    shell(b,m,length,width,depth,paint,trim,lod,narrow,is_lancha)
    deck_inside_hull(b,m,rng,length,width,depth,narrow,is_lancha)
    stops=(.20,.46,.70) if not narrow else (.25,.55)
    for t in stops:
        x,half,_,sheer=hull_shape(t,length,width,depth,narrow)
        span=1.58*half
        poly_box(b,x,0,sheer-.151,.283 if not narrow else .20,span,.046,.025,m['wood_light'])
        for side in (-1,1):
            beam(b,(x,side*span*.394,sheer-.21),(x,side*span*.481,sheer-.126),.033,m['wood'])
            if not lod:
                b.blob((x+.067,side*span*.407,sheer-.096),(.019,.019,.007),m['iron'],subdiv=1)
    if is_lancha:
        motor(b,m,length,depth,lod)
        x=length/2-.173
        cable(b,[(x,0,depth*.93),(x+.27,.053,depth*.75),(x+.51,.097,depth*.40),
                 (x+.68,.141,.088)],.019,m['rope'],7)
        rope_coil(b,(x-.43,.023,depth*.436),.184,m['rope'])
        if not lod:
            hoop(b,(-.63,.598,.708),.166,.039,m['hull_red'],m['cream'],vertical=True)
            for j in range(5):
                b.tube((-.97,.232+j*.037,.49),(-.59,.238+j*.039,.52),.025,.025,m['net'],sides=5)
    if cargo:
        for x,y,z in ((-.87,-.23,.678),(-.87,.24,.678),(.15,-.24,.677),(.15,.24,.678)):
            cargo_crate(b,m,x,y,z,.73,.44,.43,lod)
    if narrow or key=='bote_pasajeros':
        a=(-length*.27,-width*.49,depth*.90)
        c=(length*.265,width*.50,depth*1.12)
        cable(b,[a,c],.023,m['wood_light'],5)
        tip=Vector(c)+Vector((.31,.057,.023))
        poly_box(b,*tip,.42,.122,.032,.021,m['wood_light'])
    if key=='bote_pasajeros':
        rope_coil(b,(-length*.275,.139,depth*.712),.128,m['rope'])
        x=-length*.452
        poly_box(b,x,0,depth*1.03,.19,.21,.132,.021,m['iron'])


def deck_board(b,m,rng,x,y,width,depth,lod):
    # Los tablones tienen testas gastadas y juntas visibles a escala de juego.
    poly_box(b,x,y,.753,width,depth,.137,.039,
             rng.choice((m['wood'],m['wood_light'],m['plank'],m['gray_wood'],m['plank'])))
    if not lod:
        for end in (-1,1):
            yb=y+end*(depth/2-.126)
            d=.015
            b.card(((x-d,yb,.893),(x,yb-d,.893),(x+d,yb,.893),(x,yb+d,.893)),m['iron'])


def pier(b,m,rng,key,lod=False):
    corner=key=='muelle_esquina'
    # La cubierta está a z=0,89 en ambos módulos; se empalman sin escalón.
    n=7 if lod else 12
    step=3.52/n
    for i in range(n):
        deck_board(b,m,rng,-1.76+(i+.5)*step,0,step-.024,2.69,lod)
    for y in (-1.335,1.335):
        b.box((0,y,.666),(3.42,.124,.173),m['wet'])
        b.box((0,y,.758),(3.49,.131,.076),m['wood'])
    columns=[(x,y) for x in (-1.47,1.47) for y in (-1.105,1.105)]
    if corner:
        for i in range(7 if lod else 10):
            part=(3.117/(7 if lod else 10))
            y=-1.270+(i+.5)*part
            deck_board(b,m,rng,2.130,y,.809,part-.024,lod)
        b.box((2.43,.299,.663),(.126,3.10,.171),m['wet'])
        b.box((1.89,.299,.755),(.105,3.10,.071),m['wood'])
        columns.extend(((2.44,-1.246),(2.44,1.744)))
    for x,y in columns:
        b.tube((x,y,0),(x,y,.35),.112,.107,m['wet'],sides=9)
        b.tube((x,y,.35),(x,y,1.188),.107,.092,m['wood'],sides=9)
        b.tube((x,y,1.188),(x,y,1.22),.092,.081,m['wood_light'],sides=9)
        if not lod:
            hoop(b,(x,y,1.044),.104,.014,m['rope'],segments=8)
    for side in (-1,1):
        beam(b,(-1.47,side*1.07,.18),(1.47,side*1.30,.659),.068,m['wet'])
        if corner:
            beam(b,(2.43,-1.246,.34 if side>0 else .13),(1.75,1.59,.667),.057,m['wood'])
    if not lod:
        rope_coil(b,(-.92,-.91,.897),.214,m['rope'])
        b.box((-.33,1.349,.66),(.44,.091,.193),m['wet'])


def mooring(b,m,rng,key,lod):
    for z0,z1,r0,r1,paint in ((0,.18,.155,.149,m['wet']),
                              (.18,1.164,.149,.12,m['wood']),
                              (1.164,1.25,.129,.104,m['wood_light'])):
        b.tube((0,0,z0),(0,0,z1),r0,r1,paint,sides=10)
    b.tube((-.405,0,.822),(.405,0,.822),.067,.067,m['wood_light'],sides=8)
    for x in (-.368,.368):
        b.tube((x-.048,0,.822),(x+.048,0,.822),.080,.080,m['iron'],sides=8)
    for z in (.271,.318,1.086):
        b.tube((0,0,z),(0,0,z+.041),.147 if z<.5 else .133,.143 if z<.5 else .131,m['iron'],sides=10)
    if not lod:
        track=[]
        for i in range(25):
            a=i/24*TAU*1.35
            track.append((.32*math.sin(a),.119*math.cos(a),.746+.106*math.sin(2*a)+i*.003))
        cable(b,track,.023,m['rope'],5)
        cable(b,[track[-1],(.357,-.048,.711),(.412,-.056,.625)],.022,m['rope'],5)


def beacon(b,m,rng,key,lod):
    poly_box(b,0,0,0,1.10,1.10,.333,.068,m['stone'])
    poly_box(b,0,0,.27,.99,.98,.114,.024,m['joint'])
    for z0,z1,r0,r1,paint in ((.355,.52,.278,.258,m['stone']),
                              (.52,1.54,.258,.226,m['lime']),
                              (1.54,1.82,.227,.209,m['hull_red']),
                              (1.82,2.49,.209,.176,m['lime'])):
        b.tube((0,0,z0),(0,0,z1),r0,r1,paint,sides=13 if not lod else 9)
    poly_box(b,0,0,2.417,.799,.799,.148,.093,m['iron'])
    b.tube((0,0,2.56),(0,0,2.88),.202,.184,m['lamp'],sides=10)
    for j in range(6):
        a=(j+.5)*TAU/6
        x,y=.252*math.cos(a),.252*math.sin(a)
        b.tube((x,y,2.536),(x*.89,y*.89,2.955),.026,.023,m['iron'],sides=6)
        if not lod:
            b.tube((x,y,2.680),(x*.96,y*.96,2.801),.033,.032,m['bronze'],sides=6)
    b.tube((0,0,2.909),(0,0,2.974),.353,.355,m['iron'],sides=10)
    b.tube((0,0,2.981),(0,0,3.090),.351,.048,m['hull_red'],sides=10)
    b.blob((0,0,3.086),(.047,.046,.044),m['bronze'],subdiv=1)


def coastal_building(b,m,rng,key,lod):
    store=key=='almacen_costero'
    w,d=(4.35,3.20) if store else (3.50,2.28)
    floor=.51 if store else .131
    eave,peak=(2.63,3.70) if store else (2.14,3.007)
    alero_w,alero_d=(5.082,3.98) if store else (3.98,2.78)
    if store:
        poly_box(b,0,0,.005,4.60,3.41,.52,.114,m['joint'])
        b.box((0,0,1.54),(w,d,2.23),m['lime'])
        for x in (-1.79,1.79):
            b.box((x,-1.603,1.71),(.69,.059,.70),m['shadow'])
            b.box((x,-1.654,2.081),(.78,.137,.105),m['teal'])
            b.box((x,-1.663,1.328),(.75,.165,.101),m['stone'])
            for n in range(4):
                b.box((x,-1.688,1.432+n*.145),(.62,.056,.072),m['teal'],
                      rot=(.16,'X'))
        for i in range(7):
            x=(i-3)*.177
            poly_box(b,x,-1.651,.48,.170,.077,1.97,.014,
                     m['wood'] if i%3 else m['plank'])
        b.box((0,-1.705,2.498),(1.45,.219,.149),m['wood'])
        for x in (-.693,.693):
            b.box((x,-1.672,1.444),(.132,.172,2.014),m['wood'])
        b.box((0,-1.748,1.439),(1.153,.051,.126),m['wet'])
        poly_box(b,0,-1.819,.064,1.87,.388,.244,.035,m['stone'])
        if not lod:
            masonry(b,rng,-2.16,-.96,-1.743,.068,.34,m['stone'],1)
            masonry(b,rng,.96,2.16,-1.743,.068,.34,m['stone'],1)
    else:
        b.box((0,1.085,1.056),(3.49,.126,1.975),m['lime'])
        for x in (-1.698,1.698):
            b.box((x,.32,.942),(.131,1.45,1.74),m['lime'])
            b.box((x,.32,.309),(.146,1.49,.378),m['teal'])
        if lod:
            b.box((0,.805,.55),(2.80,.389,.061),m['wood_light'])
        else:
            for i in range(4):
                b.box((0,.660+i*.098,.55),(2.80,.083,.061),m['wood_light'])
        for x in (-1.06,1.06):
            b.box((x,.79,.326),(.158,.248,.421),m['wood'])
        b.box((0,-.98,.057),(3.46,.36,.113),m['stone'])
    for x in (-w*.474,w*.474):
        for y in (-d*.463,d*.463):
            poly_box(b,x,y,floor,.180,.179,eave-floor,.033,m['wood'])
            if not lod:
                beam(b,(x,y,eave-.35),(x-math.copysign(.38,x),y,eave-.061),.043,m['plank'])
    for y in (-d*.474,d*.474):
        b.box((0,y,eave-.040),(w,.187,.146),m['wet'])
        for i in range(3 if lod else 5):
            x=-w*.44+i*w*(.44 if lod else .22)
            b.box((x,y+math.copysign(.191,y),eave-.049),(.109,.324,.088),m['wood_light'])
    roof(b,0,0,alero_w,alero_d,eave,peak,m,rng,True)


def market(b,m,rng,key,lod):
    for x in (-1.242,1.242):
        for y in (-.738,.738):
            poly_box(b,x,y,0,.132,.132,2.332,.029,m['wood'])
            beam(b,(x,y,1.87),(x-math.copysign(.38,x),y,2.26),.038,m['plank'])
    for j in range(5):
        b.box((0,-.588+j*.294,.927),(2.69,.276,.136),
              rng.choice((m['plank'],m['wood'],m['wood_light'])))
    b.box((0,.691,1.29),(2.58,.135,.53),m['wood'])
    for side in (-1,1):
        beam(b,(-1.35,.68*side,2.11),(1.35,.68*side,2.11),.054,m['wet'])
    # Un paño continuo con nervios cosidos y un borde levemente caído.
    nx,ny=(8,5) if lod else (16,8)
    def at(i,j):
        u=i/nx
        v=j/ny*2-1
        return (-1.478+2.956*u,v*.94,2.49-.386*abs(v)+.027*math.sin(6*TAU*u)*abs(v)**2)
    for i in range(nx):
        for j in range(ny):
            tint=m['cream'] if i%4 in (0,1) else m['teal']
            b.card((at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)),tint)
        lo=at(i,0)
        hi=at(i+1,0)
        b.card((lo,hi,(hi[0],hi[1],hi[2]-.182),(lo[0],lo[1],lo[2]-.153)),m['wine'])
    for j in range(10):
        x=-1.326+j*.265
        depth=-.740+.014*math.cos(j*1.43)
        flap=.423+.037*math.sin(j*1.39)
        b.card(((x,depth,flap),(x+.261,depth,flap-.013),
                (x+.261,depth,.863),(x,depth,.863)),m['wine' if j%3 else 'patch'])
    if not lod:
        cargo_crate(b,m,-.79,.27,1.005,.39,.49,.247,True)
        cargo_crate(b,m,.51,.29,1.005,.41,.46,.253,True)


def signpost(b,m,rng,key,lod):
    b.tube((0,0,0),(0,0,2.084),.093,.072,m['wood'],sides=8)
    b.tube((0,0,2.084),(0,0,2.15),.082,.047,m['plank'],sides=8)
    b.tube((0,0,.17),(0,0,.263),.095,.092,m['iron'],sides=8)
    for z,direction,paint in ((1.72,1,m['teal']),(1.32,-1,m['wine'])):
        def arrow(size,level):
            outline=((-0.64,-.152),(.52,-.152),(.82,0),(.52,.152),(-.64,.152))
            return [(direction*x*size,level,z+f*size) for x,f in outline]
        b.poly(arrow(1,-.084),arrow(1,.047),m['wood_light'])
        b.card(arrow(.943,-.086)[:4],paint)
        b.card((arrow(.943,-.086)[0],*arrow(.943,-.086)[3:]),paint)
        for face in ((-1,) if lod else (-1,1)):
            for x in (-.473,.226):
                y=-.092 if face==-1 else .058
                b.blob((direction*x,y,z),(.029,.014,.028),m['iron'],subdiv=1)


def flag(b,m,rng,key,lod):
    for x in (-.721,.721):
        b.tube((x,0,0),(x,0,3.199),.072,.056,m['wood'],sides=9)
        b.tube((x,0,3.195),(x,0,3.25),.057,.030,m['plank'],sides=8)
        for z in (.218,3.109):
            hoop(b,(x,0,z),.072,.010,m['rope'],segments=8)
    b.tube((-.774,.006,3.11),(.774,.006,3.11),.046,.046,m['wood_light'],sides=8)
    cols,rows=(12,9) if lod else (18,12)
    def at(i,j):
        u=i/cols
        v=j/rows
        return ((u-.5)*1.337,.031*math.sin(3*TAU*u)*(.3+.7*v),
                3.064-1.398*v+.14*(1-abs(u-.5)*2)*v**3)
    for j in range(rows):
        v=(j+.5)/rows
        for i in range(cols):
            u=(i+.5)/cols
            scallop=.038*math.sin(TAU*u*2)
            emblem=abs(u-.50)+.77*abs(v-.42)
            paint=m['wine']
            if u<.073 or u>.927 or v<.075 or v>.923:
                paint=m['thread']
            elif abs(v-.64-scallop)<.061:
                paint=m['teal']
            elif emblem<.151:
                paint=m['thread'] if emblem>.076 else m['cream']
            b.card((at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)),paint)
    if not lod:
        for x in (-.47,0,.47):
            b.tube((x,0,3.041),(x,0,3.144),.016,.014,m['rope'],sides=5)


BUILDERS={
    'muelle_tramo':pier, 'muelle_esquina':pier, 'amarradero':mooring, 'puesto_mercado':market,
    'caseta_abierta':coastal_building,'almacen_costero':coastal_building,
    'bote_pasajeros':boat,'bote_carga':boat,'bote_angosto':boat,
    'poste_direcciones':signpost, 'estandarte_plaza':flag, 'baliza_costera':beacon,
}


def marine_mesh(builder,scene):
    bmesh.ops.remove_doubles(builder.bm,verts=list(builder.bm.verts),dist=.000028)
    obj=builder.object(scene)
    for face in obj.data.polygons:
        name=obj.data.materials[face.material_index].name
        if name in ('Pintura de borda','Fondo rojizo','Esmalte marfil','Madera húmeda'):
            face.use_smooth=True
    return obj


def make_lancha(lod):
    scene=fg.reset()
    bpy.context.preferences.filepaths.save_version=0
    b=fg.Builder(LANCHA)
    boat(b,marine_materials(),random.Random(782),'lancha',lod)
    root=marine_mesh(b,scene)
    fit_export(root,old_bounds('lancha.glb')[LANCHA])
    # Giro de banda original, con la misma fase, amplitud y duración.
    frames=72
    keys=[(f,2.6*math.sin(TAU*(f-1)/frames)) for f in range(1,frames+2,4)]
    act=fg.key_rotation(root,'Reposo',keys,axis=0)
    fg.to_tracks(root,[act])
    root.rotation_euler=(0,0,0)
    bake_palette([root],keep_wood=True)
    fg.MODELS=str(OUT)
    fg.export('lancha-lod.glb' if lod else 'lancha.glb',scene,[root])
    if not lod:
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'lancha.blend'),compress=True,copy=True)


def make_catalog(lod):
    scene=fg.reset()
    bpy.context.preferences.filepaths.save_version=0
    bounds=old_bounds('escenografia_regional.glb')
    m=marine_materials()
    objects=[]
    for key in REGIONAL:
        name='escena_'+key
        b=fg.Builder(name)
        BUILDERS[key](b,m,random.Random(385+sum(map(ord,key))),key,lod)
        obj=marine_mesh(b,scene)
        fit_export(obj,bounds[name])
        objects.append(obj)
    bake_palette(objects,keep_wood=True)
    fg.MODELS=str(OUT)
    fg.export('escenografia_regional-lod.glb' if lod else 'escenografia_regional.glb',scene,objects)
    if not lod:
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'escenografia_regional.blend'),compress=True,copy=True)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    keys=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ('lancha','ribera')
    for key in keys:
        factory={'lancha':make_lancha,'ribera':make_catalog}[key]
        for lod in (False,True):
            factory(lod)


if __name__=='__main__':
    main()
