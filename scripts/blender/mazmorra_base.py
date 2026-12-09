"""Kit original de mazmorra. Blender: -b --python scripts/blender/mazmorra_base.py."""
import argparse
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
import fg
from corotu import export
from muelle_iguanera import cable, hoop
from objetos_azuero import chamfer, lathe, loft, radial
from pueblo_azuero import mat
from validar_mazmorra_base import ROOT, OUT, assemble, manifest

TAU=math.tau
PANEL_COLORS={
    'stone': ('4f5958','687875','7b897f','46524d','a5a28a'),
    'green': ('384e43','526958','657b61','3e5144','a1a783'),
    'clay': ('674333','946348','ad7c50','4c3633','bf986d'),
    'basalt': ('363940','505860','65696d','333639','a07e63'),
    'wood': ('493127','74523a','9a744b','402e29','b2885c'),
    'iron': ('282c2e','404b4c','677472','37393b','9e9c8d'),
    'jute': ('5d4e3b','897651','a69068','574638','b7a683'),
    'wax': ('988052','c6a969','e4c98a','9b7752','f1dbab'),
    'fire': ('b04f27','e3812f','ffc463','ca662a','fff0aa'),
    'web': ('757b73','a0a79a','c3c6b4','888e7f','cdcdbb'),
}
STAIRS={
    'recta_caliza': dict(style='straight',palette='stone',count=15,rise=.18,tread=.28),
    'recta_terracota': dict(style='straight',palette='clay',count=16,rise=.18,tread=.28,landing=1.08),
    'espiral_caliza': dict(style='spiral',palette='green',count=15,rise=.18,inside=.48,direction=-1),
    'espiral_basalto': dict(style='spiral',palette='basalt',count=16,rise=.18,inside=.67,direction=1),
}


def palette():
    return {name:tuple(mat(f'{name} {i}',c,rough=.77 if name=='iron' else .91)
                       for i,c in enumerate(colors)) for name,colors in PANEL_COLORS.items()}


def stone_outline(x,y,w,d,corner):
    a,b=w/2,d/2
    e=min(corner,a*.36,b*.36)
    return [(x+u,y+v) for u,v in ((-a+e,-b),(a-e,-b),(a,-b+e),(a,b-e),
                                  (a-e,b),(-a+e,b),(-a,b-e),(-a,-b+e))]


def horizontal_piece(builder, points, z0, z1, material, bevel, edge=None):
    cx=sum(x for x,_ in points)/len(points)
    cy=sum(y for _,y in points)/len(points)
    middle=min(bevel,(z1-z0)*.35)
    positions=[]
    for z,inset in ((z0,.985),(z0+middle,1),(z1-middle,1),(z1,.957)):
        positions.append([builder.bm.verts.new((cx+(x-cx)*inset,cy+(y-cy)*inset,z)) for x,y in points])
    n=len(points)
    sides=[]
    bevels=[]
    for j,(lower,upper) in enumerate(zip(positions,positions[1:])):
        for i in range(n):
            k=(i+1)%n
            face=builder.bm.faces.new((lower[i],lower[k],upper[k],upper[i]))
            (bevels if j==2 else sides).append(face)
    sides.append(builder.bm.faces.new(positions[0][::-1]))
    bevels.append(builder.bm.faces.new(positions[-1]))
    builder._finish([],sides,material,None)
    builder._finish([],bevels,edge or material,None)


def floor(b,m,rng):
    p=m['stone']
    b.box((0,0,-.0075),(1.5,1.5,.015),p[0])
    cuts_y=[-.75,-.30,.28,.75]
    cuts_x=[[-.75,-.29,.25,.75],[-.75,-.49,.06,.75],[-.75,-.13,.41,.75]]
    for j,(y0,y1) in enumerate(zip(cuts_y,cuts_y[1:])):
        for i,(x0,x1) in enumerate(zip(cuts_x[j],cuts_x[j][1:])):
            w,d=x1-x0-.013,y1-y0-.012
            points=stone_outline((x0+x1)/2,(y0+y1)/2,w,d,rng.uniform(.019,.075))
            top=rng.uniform(.009,.017)
            horizontal_piece(b,points,-.003,top,p[(i+j)%2+1],.004,p[2])
            if (i+j)%3==1:
                a,c=points[0],points[6]
                b.card(((a[0]+.08,a[1]+.06,top+.0008),(a[0]+.11,a[1]+.071,top+.0008),
                        (c[0]+.07,c[1]-.085,top+.0008),(c[0]+.045,c[1]-.08,top+.0008)),p[0])


def masonry_row(b,m,rng,z,height,radius,style):
    p=m['stone']
    # El núcleo se mantiene dentro de la baldosa. El encuentro interior rellena
    # el cuadrante con un perfil en L y dos retornos cortos.
    if style=='interior':
        points=[(-.75,-.75),(.75,-.75),(.75,-.105),(.665,-.035),(.055,-.035),
                (-.035,.055),(-.035,.655),(-.10,.75),(-.75,.75)]
    else:
        points=stone_outline(0,0,1.494,1.494,radius)
    horizontal_piece(b,points,z,z+height,p[rng.randrange(1,3)],.025,p[2])
    # Juntas verticales alternadas talladas como planos oscuros pequeños.
    split=(.14,.48) if round(z*100)%2 else (-.41,.03)
    for x in split:
        width=rng.uniform(.012,.027)
        for rot in range(4):
            if style=='interior' and rot in (1,2):
                continue
            ca,sa=math.cos(rot*math.pi/2),math.sin(rot*math.pi/2)
            a=x+width*.34
            y=-.7485
            coords=((x-width,y,z+.032),(x+width,y,z+.032),
                    (a+width*.30,y,z+height-.03),(a-width*.65,y,z+height-.035))
            b.card(tuple((u*ca-v*sa,u*sa+v*ca,h) for u,v,h in coords),p[0])


def sillar_face(b,m,rng,z,height,side,phase):
    stone=m['stone']
    cuts=(-.711,-.44,.19,.711) if phase in (3,6) else (-.711,.19 if phase%2 else -.13,.711)
    ca,sa=math.cos(side*math.pi*.5),math.sin(side*math.pi*.5)
    for j,(a,c) in enumerate(zip(cuts,cuts[1:])):
        a+=rng.uniform(.009,.023)
        c-=rng.uniform(.007,.018)
        face=rng.uniform(-.7490,-.722)
        tilt=rng.uniform(-.012,.010)
        bottom=z+.033+tilt
        top=z+height-.028
        notch=rng.uniform(.031,.074)
        contour=[(a+notch,face,bottom),(c-.028,face,bottom-.005),(c,face,bottom+.035),
                 (c-.012,face,top-.058),(c-.060,face,top-.023),(a+.039,face,top)]
        paint=stone[(phase+j+side)%2+1]
        points=[(u*ca-v*sa,u*sa+v*ca,w) for u,v,w in contour]
        vertices=[b.bm.verts.new(point) for point in points]
        b._finish(vertices,[b.bm.faces.new(vertices)],paint,None)
        for k in (0,4):
            p,q=contour[k],contour[k+1]
            def rot(point):
                u,v,w=point
                return (u*ca-v*sa,u*sa+v*ca,w)
            b.card((rot(q),rot(p),rot((p[0],-.699,p[2]-.024 if k==0 else p[2]+.016)),
                    rot((q[0],-.699,q[2]-.024 if k==0 else q[2]+.016))),stone[0 if k==0 else 4])


def wall(b,m,rng,style='wall'):
    z=-.005
    for j,height in enumerate((.386,.468,.464,.453,.483,.454,.489)):
        if style=='wall':
            # Fondo, biseles y juntas reales. El saliente queda dentro de 1,50 m.
            b.box((0,0,z+height/2),(1.399,1.399,height-.014),m['stone'][0])
            for side in range(4):
                sillar_face(b,m,rng,z,height,side,j+side)
        else:
            masonry_row(b,m,rng,z,height-.012,.15,style)
        z+=height


def coping(b,m,rng):
    p=m['stone']
    for x,w in ((-.534,.425),(-.042,.547),(.494,.50)):
        horizontal_piece(b,stone_outline(x,0,w,1.49,.078),-.015,.048,p[1],.014,p[2])


def legacy_stairs(b,m,rng,down):
    p=m['stone']
    direction=-1 if down else 1
    if down:
        steps=[(-1.10,-.89,.45),(-.89,-.29,.36),(-.29,.20,.26),(.20,.70,.17)]
    else:
        steps=[(-1.10+i*.42,-1.10+(i+1)*.42,(i+1)*.20) for i in range(5)]
    for i,(a,c,z) in enumerate(steps):
        horizontal_piece(b,stone_outline((a+c)/2,0,c-a-.004,2.0,.04),-.005,z,
                         p[int(i<2)],.018,p[2 if i<2 else (0 if i<4 else 3)])
        for y in (-1.044,1.044):
            height=z+.34 if direction>0 else z+.001
            horizontal_piece(b,stone_outline((a+c)/2,y,c-a-.004,.11,.027),-.005,height,
                             p[1],.014,p[2 if i<2 else 0])
    if down:
        horizontal_piece(b,stone_outline(1.03,0,.14,2.14,.027),-.005,.14,p[0],.012,p[1])
    else:
        b.box((.976,0,.868),(.045,1.91,.28),p[0])


def torch(b,m,rng):
    p=m['iron']
    chamfer(b,(.027,0,.0),(.049,.177,.300),.012,p[1],p[2])
    chamfer(b,(.047,0,-.077),(.038,.085,.113),.012,p[0],p[1])
    path=[(.039,0,-.104),(.084,-.006,-.092),(.136,-.005,-.049),
          (.176,.003,.016),(.213,.003,.074),(.219,.001,.129)]
    cable(b,path,.026,p[1],7)
    for z,radius in ((.105,.052),(.141,.064)):
        lathe(b,.224,0,[(z-.012,radius*.83),(z,radius),(z+.016,radius*.83)],(p[0],p[2]),10)
    bowl=[(.109,.041),(.155,.061),(.208,.084),(.256,.096),(.267,.083),
          (.246,.077),(.192,.057),(.152,.036),(.109,.041)]
    lathe(b,.220,0,bowl,(p[0],p[1],p[1],p[2],p[1],p[0],p[0],p[0]),12,.022,cap=False)
    for z in (-.120,.121):
        for y in (-.049,.049):
            b.tube((.049,y,z),(.062,y,z),.013,.010,p[2],sides=6)
    for i in range(6):
        a=i*TAU/6
        b.blob((.220+.074*math.cos(a),.074*math.sin(a),.201),(.009,.009,.013),p[4],subdiv=1)


def flame(b,m,rng,x,y,z,h):
    p=m['fire']
    lathe(b,x,y,[(z,.011),(z+h*.27,.020),(z+h*.64,.015),(z+h,.002)],
          (p[0],p[2],p[4]),6)


def candle(b,m,rng,x,y,z,r,h):
    p=m['wax']
    lathe(b,x,y,[(z,r*.86),(z+h*.10,r),(z+h*.83,r*.92),(z+h,r*.91),
                 (z+h*.94,r*.65),(z+h*.87,r*.35)],(p[0],p[1],p[2],p[2],p[1]),9,.12)
    for i in range(3):
        a=i*TAU/3+rng.uniform(-.20,.20)
        sx,sy=x+math.cos(a)*r*.94,y+math.sin(a)*r*.94
        cable(b,[(sx,sy,z+h*.81),(sx*1.0,sy,z+h*.52),(sx,sy,z+h*rng.uniform(.21,.37))],
              r*.14,p[4 if i==0 else 1],4)
    b.tube((x,y,z+h*.91),(x+.006,y,z+h+.016),.006,.004,m['iron'][0],sides=4)
    flame(b,m,rng,x+.005,y,z+h+.010,.067)


def candle_single(b,m,rng):
    lathe(b,0,0,[(0,.053),(.017,.083),(.027,.091),(.040,.079),(.027,.057)],
          (m['iron'][0],m['iron'][1],m['iron'][2],m['iron'][1]),12)
    candle(b,m,rng,0,0,.028,.050,.161)


def candle_group(b,m,rng):
    lathe(b,0,0,[(0,.209),(.024,.216),(.035,.20)],(m['stone'][0],m['stone'][2]),12,.06)
    for x,y,r,h in ((-.104,.021,.047,.179),(.026,.076,.055,.263),(.100,-.052,.044,.194),
                    (-.027,-.082,.045,.133)):
        candle(b,m,rng,x,y,.033,r,h)


def candelabrum(b,m,rng):
    p=m['iron']
    lathe(b,0,0,[(.070,.061),(.105,.070),(.171,.043),(.250,.040),(.270,.058),
                 (.321,.045),(.875,.025),(.966,.042),(1.134,.029),(1.236,.052)],
          (p[0],p[1],p[1],p[2],p[1],p[0],p[1],p[2],p[1]),8)
    for i in range(3):
        a=i*TAU/3
        x,y=.263*math.cos(a),.231*math.sin(a)
        cable(b,[(0,0,.238),(x*.46,y*.46,.175),(x*.72,y*.72,.064),
                 (x,y,.032),(x*1.04,y*1.04,.018)],.026,p[1],5)
    for x,z in ((-.233,1.112),(.233,1.143),(0,1.246)):
        if x:
            cable(b,[(0,0,.960),(x*.44,0,.942),(x*.79,0,.984),(x,0,z)],.019,p[1],6)
        lathe(b,x,0,[(z-.032,.023),(z-.014,.063),(z,.051)],(p[1],p[2]),8)
        candle(b,m,rng,x,0,z,.034,.144 if x else .165)


def wood_mark(b,x,y,z,length,m,rng,side=False):
    bias=rng.uniform(-.022,.022)
    if side:
        coords=((x,y,z),(x,y+length*.52,z+bias),(x,y+length,z+bias*.54))
    else:
        coords=((x,y,z),(x+length*.58,y,z+bias),(x+length,y,z+bias*.63))
    cable(b,coords,.0035,m,3)


def crate(b,m,rng):
    p=m['wood']
    for i in range(4):
        x=(i-1.5)*.154
        chamfer(b,(x,0,.184),(.151,.477,.338),.012,p[i%2+1],p[4])
        for j in range(3):
            zz=.06+j*.086+rng.uniform(-.014,.014)
            wood_mark(b,x-.057,-.240,zz,rng.uniform(.064,.11),p[0],rng)
    for s in (-1,1):
        chamfer(b,(s*.298,0,.178),(.073,.51,.366),.015,p[0],p[2])
        for z in (.036,.316):
            chamfer(b,(0,s*.226,z),(.596,.062,.073),.014,p[0],p[2])
            for x in (-.264,-.219,.223,.263):
                b.tube((x,s*.258,z),(x,s*.266,z),.009,.007,m['iron'][2],sides=5)
        b.box((0,s*.252,.184),(.583,.032,.048),p[2],rot=(-s*.415,'Y'))
    for y in (-.130,-.013,.114):
        wood_mark(b,-.242,y,.354,.464,p[0],rng)


def barrel(b,m,rng):
    p=m['wood']
    profile=[(-.005,.286),(.036,.307),(.143,.329),(.369,.352),(.522,.355),
             (.712,.334),(.868,.304),(.90,.291),(.875,.267),(.851,.260)]
    rows=radial(0,0,[(r,r,z,0) for z,r in profile],16,.028)
    for j,(a,c) in enumerate(zip(rows,rows[1:])):
        for i in range(len(a)):
            k=(i+1)%len(a)
            b.card((a[i],a[k],c[k],c[i]),p[1+(i%3==1)] if j<7 else p[0])
    for coords in (rows[0],rows[-1]):
        n=len(coords)
        b.poly(coords,[(x,y,z+.003 if z<0 else z-.003) for x,y,z in coords],p[0 if coords==rows[0] else 2])
    for i in range(16):
        if i%3==0:
            cable(b,[row[i] for row in rows[1:8]],.005,p[0],3)
    for y in (-.12,.003,.131):
        length=.49-.5*abs(y)
        b.box((0,y,.855),(length,.008,.012),p[0])


def barrel_bands(b,m,rng):
    p=m['iron']
    for z,r in ((.043,.316),(.258,.350),(.647,.350),(.844,.318)):
        lathe(b,0,0,[(z,r-.006),(z+.006,r),(z+.035,r),(z+.042,r-.009),
                     (z+.030,r-.018),(z,r-.018),(z,r-.006)],
              (p[1],p[1],p[2],p[0],p[0],p[0]),13,cap=False)
        for i in range(4):
            a=i*TAU/4+.24+z*.11
            b.blob((r*math.cos(a),r*math.sin(a),z+.018),(.012,.012,.010),p[2],subdiv=1)


def bag(b,m,rng,x,y,z,scale=1,crush=1,twist=0):
    p=m['jute']
    profile=[(.174,.124,.003),(.218,.161,.036),(.267,.199,.111),(.274,.207,.225),
             (.24,.174,.350),(.187,.155,.437),(.107,.080,.540),(.092,.071,.572),
             (.104,.088,.614),(.120,.107,.648)]
    shape=radial(x,y,[(w*scale,d*scale,z+h*scale*crush,twist+k*.10)
                      for k,(w,d,h) in enumerate(profile)],10,.146)
    loft(b,shape,[p[0],p[1],p[2],p[1],p[0],p[1],p[0],p[1],p[2]])
    a=twist-math.pi*.5
    seam=[]
    for w,d,h in profile[:7]:
        seam.append((x+w*.80*scale*math.cos(a),y+d*scale*math.sin(a),z+h*scale*crush))
    cable(b,seam,.0057,p[0],3)
    for j,(a,c) in enumerate(zip(seam,seam[1:])):
        q=Vector(a).lerp(Vector(c),.42)
        cable(b,[q+Vector((-.012,0,-.005)),q+Vector((.012,-.006,.003))],.0032,p[4],3)
    r=.086*scale
    for j in range(2):
        hoop(b,(x,y,z+(.553+j*.015)*scale*crush),r*.94,.0059*scale,p[4],segments=10)
    cable(b,[(x,y-r,z+.56*scale*crush),(x+.035*scale,y-r*.91,z+.516*scale*crush),
             (x+.066*scale,y-r*1.12,z+.44*scale*crush)],.009*scale,p[4],4)


def bag_pile(b,m,rng):
    bag(b,m,rng,-.177,.064,0,.95,.46,-.60)
    bag(b,m,rng,.164,-.083,.01,.95,.51,2.22)
    bag(b,m,rng,-.008,.053,.205,.91,.53,.74)


def post(b,m,rng):
    p,iron=m['wood'],m['iron']
    chamfer(b,(-.165,0,.048),(.331,.358,.096),.03,iron[0],iron[1])
    chamfer(b,(-.165,0,.803),(.135,.129,1.514),.023,p[1],p[2])
    chamfer(b,(-.005,0,1.428),(.513,.108,.089),.017,p[1],p[2])
    cable(b,[(-.143,-.072,1.113),(-.061,-.063,1.233),(.095,-.058,1.395)],.023,iron[1],5)
    cable(b,[(.191,0,1.432),(.191,.00,1.375),(.167,0,1.351)],.018,iron[1],6)
    for z in (.169,1.354):
        chamfer(b,(-.165,0,z),(.153,.149,.059),.012,iron[0],iron[2])
    x=.171
    lathe(b,x,0,[(.99,.074),(1.006,.124),(1.037,.112)],(iron[0],iron[2]),6)
    lathe(b,x,0,[(1.043,.086),(1.203,.082),(1.224,.071)],
          (m['fire'][1],m['fire'][2]),6)
    for j in range(6):
        a=j*TAU/6
        q=(x+.09*math.cos(a),.09*math.sin(a))
        b.tube((*q,1.025),(*q,1.218),.008,.009,iron[0],sides=4)
    lathe(b,x,0,[(1.207,.106),(1.236,.121),(1.277,.074),(1.309,.031)],
          (iron[0],iron[2],iron[1]),6)
    for j in range(4):
        q=-.195+j*.019
        cable(b,[(q,-.067,.34),(q+.017,-.068,.61),(q-.005,-.067,1.021)],.005,p[0],3)


def web(b,m,rng):
    p=m['web']
    hub=Vector((-.097,.06,.371))
    ends=list(map(Vector,((-.56,-.20,.022),(-.53,-.20,.609),(-.28,-.13,.82),
                         (.09,.08,.79),(.45,.30,.72),(.50,.38,.19),(.12,.20,.009))))
    for tip in ends:
        mid=hub.lerp(tip,.51)
        mid.z-=.016
        cable(b,[hub,mid,tip],.0035,p[1],4)
    for ratio in (.20,.36,.53,.71,.89):
        for a,c in zip(ends,ends[1:]+ends[:1]):
            pa,pc=hub.lerp(a,ratio),hub.lerp(c,ratio)
            mid=pa.lerp(pc,.52)
            mid.z-=.024*ratio
            cable(b,[pa,mid,pc],.0022,p[2 if ratio<.55 else 1],3)


SHORT = {
    'd_baldosa':floor,'d_muro':wall,'d_remate':coping,
    'd_esquina_ext':lambda b,m,r: wall(b,m,r,'exterior'),
    'd_esquina_int':lambda b,m,r: wall(b,m,r,'interior'),
    'd_subida':lambda b,m,r:legacy_stairs(b,m,r,False),
    'd_bajada':lambda b,m,r:legacy_stairs(b,m,r,True),
    'd_antorcha':torch,'d_vela':candle_single,'d_velas':candle_group,'d_candelabro':candelabrum,
    'd_caja':crate,'d_barril':barrel,'d_barril_aros':barrel_bands,
    'd_saco':lambda b,m,r:bag(b,m,r,0,0,0),'d_sacos':bag_pile,
    'd_poste_farol':post,'d_telarana':web,
}


def dark_stone(paints, progress):
    """Pérdida de luz horneada en los últimos escalones. Cada canto conserva relieve."""
    shift=max(0,min(1,(progress-.57)/.43))
    strength=1-.96*(shift*shift*(3-2*shift))
    if strength>.99:
        return paints
    result=[]
    for i,source in enumerate(paints):
        rgba=source.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
        result.append(fg.material(f'{source.name} · fondo {strength:.3f}',
                                  tuple(k*strength for k in rgba[:3]),rough=.94))
    return tuple(result)


def sloped_stone(b, path, thickness, top, side):
    a,c=path
    sides=[]
    for tx,side_vector,z in (a,c):
        pos=Vector((tx[0],tx[1],z))
        n=Vector((side_vector[0],side_vector[1],0))*thickness
        sides.append([pos-n, pos+n, pos+n+Vector((0,0,.225)),pos-n+Vector((0,0,.225))])
    b.poly(*sides,side)
    b.card((sides[0][3],sides[0][2],sides[1][2],sides[1][3]),top)


def route_piece(b,bg,key,spec,descending,materials):
    theme=materials[spec['palette']]
    count,rise=spec['count'],spec['rise']
    is_spiral=spec['style']=='spiral'
    segments=[]
    if is_spiral:
        radius=spec['inside']+.895
        outer=radius+.895
        total=math.pi*1.44
        step=spec['direction']*total/count
        a=-math.pi/2*spec['direction']
        center_y=-radius*math.sin(a)
        def radial_pos(angle,r):
            return (r*math.cos(angle),r*math.sin(angle)+center_y)
        for i in range(count):
            aa,cc=a+step*i,a+step*(i+1)
            offsets=(aa,(aa+cc)/2,cc)
            outline=[radial_pos(t,outer) for t in offsets]
            outline += [radial_pos(t,spec['inside']) for t in reversed(offsets)]
            segments.append((outline,radial_pos(aa,radius),radial_pos(cc,radius),
                             (math.cos(aa),math.sin(aa)),(math.cos(cc),math.sin(cc))))
    else:
        a=0.
        for i in range(count):
            d=spec['tread']+(spec.get('landing',0.) if i==7 else 0.)
            end=a+d
            segments.append((stone_outline((a+end)/2,0,d+.002,2,.034),(a,0),(end,0),(0,1),(0,1)))
            a=end

    path=[]
    entry=segments[0][1]
    path.append((entry[0],entry[1],0))
    for i,(outline,a,c,na,nc) in enumerate(segments):
        z=-(i+1)*rise if descending else (i+1)*rise
        paints=dark_stone(theme,i/(count-1))
        # Las gradas no flotan: cada tramo está tallado sobre un núcleo de piedra.
        bottom=-(count*rise+.176) if descending else -.014
        horizontal_piece(b,outline,bottom,z,paints[(i*7)%2+1],.018,paints[4])
        width=1.89 if is_spiral else 2.0
        for sign in (-1,1):
            if is_spiral and sign==1:
                # En el exterior basta un pretil segmentado. El eje interior
                # usa el mismo contorno con radio menor en la espiral abierta.
                thickness=.076
            else:
                thickness=.094
            q1=(a[0]+sign*na[0]*width/2,a[1]+sign*na[1]*width/2)
            q2=(c[0]+sign*nc[0]*width/2,c[1]+sign*nc[1]*width/2)
            sloped_stone(b,((q1,na,z),(q2,nc,z)),thickness,paints[2],paints[0])
        path.append(((a[0]+c[0])/2,(a[1]+c[1])/2,z))
    _,a,end,_,normal=segments[-1]
    edge=Vector(end)
    last=Vector(a)
    if is_spiral:
        outward=Vector((-normal[1],normal[0]))*spec['direction']
    else:
        outward=(edge-last).normalized()
    z=path[-1][2]
    path.append((*edge,z))
    # La boca tiene espesor, pretil bajo y una bóveda alta. El panel del
    # fondo está detrás del umbral de transición y nunca corta el trayecto.
    width=1.87 if is_spiral else 2.08
    side=Vector(normal)*width/2
    dark=fg.material('Pizarra oscura del fondo',(.0015,.0020,.0025),rough=.98)
    late=dark_stone(theme,.87)
    face=lambda t,s,h:(*(edge+outward*t+Vector(normal)*s),z+h)
    for low,high,half in ((-.04,.52,width*.5),(.52,1.60,width*.5),(1.60,2.46,width*.5)):
        for sx in (-1,1):
            shell=[face(.01,sx*half,low),face(.87,sx*half,low),
                   face(.87,sx*half,high),face(.01,sx*half,high)]
            bg.card(shell,late[0])
            outer=[face(.00,sx*(half+.19),low),face(.91,sx*(half+.19),low),
                   face(.91,sx*(half+.19),high),face(.00,sx*(half+.19),high)]
            bg.card(outer[::-1],late[1])
            bg.card((shell[0],outer[0],outer[3],shell[3]),late[2])
    # Remate redondeado en cinco sillares sobre una luz de paso libre.
    arc_bounds=[(-1.18,2.39),(-.90,2.53),(-.55,2.67),(0,2.76),
                (.55,2.67),(.90,2.53),(1.18,2.39)]
    for i,((sa,za),(sc,zc)) in enumerate(zip(arc_bounds,arc_bounds[1:])):
        s_factor=width/2.08
        shape=[face(.0,sa*s_factor,za),face(.0,sc*s_factor,zc),
               face(.0,sc*s_factor,zc+.27),face(.0,sa*s_factor,za+.29)]
        shape2=[face(.91,sa*s_factor,za),face(.91,sc*s_factor,zc),
                face(.91,sc*s_factor,zc+.27),face(.91,sa*s_factor,za+.29)]
        bg.poly(shape,shape2,late[1+i%2])
    bg.card((face(.86,-width/2,-.033),face(.86,width/2,-.033),
             face(.86,width/2,2.74),face(.86,-width/2,2.74)),dark)
    bg.card((face(.0,-width/2,-.012),face(.0,width/2,-.012),
             face(.875,width/2,-.012),face(.875,-width/2,-.012)),dark)
    if key=='espiral_caliza':
        # La columna acompaña la altura del extremo próximo. Se separa del paso útil.
        bottom,top=sorted((0,z))
        p=dark_stone(theme,.35)
        lathe(b,0,center_y,[(bottom-.07,.38),(bottom+.07,.42),
                                     (top+.22,.36),(top+.26,.40)],(p[0],p[1],p[2]),12)
    unit=lambda values: [round(float(v),4) for v in values]
    edge_points=[edge-side,edge+side]
    boundaries=[(a,na) for _,a,_,na,_ in segments]+[(end,normal)]
    inner_width=1.79 if is_spiral else 2.0
    left=[Vector(a)-Vector(n)*inner_width/2 for a,n in boundaries]
    right=[Vector(a)+Vector(n)*inner_width/2 for a,n in boundaries]
    return {
        'revision':'propuesta-visual',
        'tipo':'bajada' if descending else 'subida',
        'nodo':b.name,'fondo':bg.name,'contrahuella_m':rise,
        'paso_util_m':inner_width,
        'borde_entrada_xyz':[unit((*left[0],0)),unit((*right[0],0))],
        'recorte_xy':[unit(p) for p in left+right[::-1]] if descending else None,
        'recorrido_xyz': [unit(p) for p in path],
        'borde_salida_xyz':[unit((*p,z)) for p in edge_points],
        'normal_salida_xy':unit(outward),
        'entrada_xyz':unit(path[0]),
        'inicio_penumbra_fraccion':.57,
        'montaje':'+X hacia primer peldaño; +Z altura (Blender). Reorientar con el yaw de cada escalera.',
    }


def bake(obj):
    # Una primitiva para staticMesh. Los tintes originales se entregan como color
    # por vértice y las UV siguen las texturas de piedra y madera ya publicadas.
    mesh=obj.data
    attr=mesh.color_attributes.new(name='Patina',type='FLOAT_COLOR',domain='CORNER')
    paints=[tuple(m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value)
            for m in mesh.materials]
    for face in mesh.polygons:
        color=paints[face.material_index]
        for i in face.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[i].vertex_index].co
            grain=.93+.046*math.sin(x*39+y*83+z*77)+.020*math.cos(x*137-y*25+z*52)
            attr.data[i].color=tuple(v*grain for v in color[:3])+(1,)
    mesh.materials.clear()
    material=fg.material('Pátina original',(1,1,1),rough=.88)
    shader=material.node_tree.nodes.get('Principled BSDF')
    node=material.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name=attr.name
    material.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.material_index=0
    mesh.color_attributes.active_color=attr
    fg.box_uv(obj,1.5 if obj.name in ('d_muro','d_baldosa','d_remate') or 'escalera' in obj.name else .50)


def finish(builder,scene,opaque=True):
    bmesh.ops.remove_doubles(builder.bm,verts=list(builder.bm.verts),dist=.00002)
    obj=builder.object(scene)
    bake(obj)
    if not opaque:
        # El fondo tiene caras orientadas a ambos lados mediante el material
        # para su vista independiente. El runtime le debe asignar material negro.
        obj.data.materials[0].use_backface_culling=False
    return obj


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destino',nargs='?',type=Path,default=OUT)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    out=args.destino.resolve()
    out.mkdir(parents=True,exist_ok=True)
    scene=fg.fresh_scene('Kit base de mazmorra')
    bpy.context.preferences.filepaths.save_version=0
    materials=palette()
    groups={}
    for i,(name,build) in enumerate(SHORT.items()):
        builder=fg.Builder(name)
        build(builder,materials,random.Random(71544+i))
        groups[name]=[finish(builder,scene)]
    paths={}
    for key,spec in STAIRS.items():
        for down in (False,True):
            suffix='bajada' if down else 'subida'
            id_='d_escalera_'+key+'_'+suffix
            builder=fg.Builder(id_)
            darkness=fg.Builder(id_+'_fondo')
            paths[id_]=route_piece(builder,darkness,key,spec,down,materials)
            groups[id_]=[finish(builder,scene),finish(darkness,scene,False)]
    pieces=[obj for objects in groups.values() for obj in objects]
    patch=out/'kit-base.glb'
    export(pieces,patch)
    assemble(ROOT/'assets/models/mazmorra.glb',patch,out/'mazmorra.glb')
    manifest(out,paths)
    # Los originales empiezan todos en el origen para el runtime. El editable
    # queda en colecciones separadas, dispuestas como inventario de modelado.
    for i,(name,objects) in enumerate(groups.items()):
        collection=bpy.data.collections.new(name)
        scene.collection.children.link(collection)
        for obj in objects:
            collection.objects.link(obj)
            scene.collection.objects.unlink(obj)
            obj.location=(7.5*(i%5),6.5*(i//5),3.1 if name.endswith('_bajada') else 0)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'mazmorra_base.blend'),compress=True,copy=True)


if __name__=='__main__':
    main()
