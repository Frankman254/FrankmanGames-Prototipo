"""Cuerpos navideños secundarios, ejecutados en el espacio del generador."""
def pine(far=False):
    p=Model("pino_nevado_lejos" if far else "pino_nevado")
    p.profile((0,0,0),[(0,.21,.21),(.89,.163,.151)],GREEN,5,.75)
    for i in range(4):
        z=.82+i*1.02;r=1.78-i*.38
        if not far:
            crown(p,z,1.59,r,9,i*.28,True,low=True,mono=True)
        else:
            a=np.arange(6)*TAU/6+i*.27
            j=len(p.vertices)
            rings=[[(r*scale*(.91+.09*math.cos(t*3))*math.cos(t),r*scale*(.91+.09*math.cos(t*3))*math.sin(t),z+dz)
                    for t in a] for scale,dz in [(1,0),(.48,.62),(.032,1.60)]]
            p.vertices.extend(x for ring in rings for x in ring)
            for row in range(2):
                for k in range(6):
                    a0=j+row*6+k;a1=j+row*6+(k+1)%6
                    p.face((a0,a1,a1+6,a0+6),GREEN,srgb('e8eceb') if row==1 else .92)
    return p

def farol():
    p=Model('farol_navidad')
    p.corners((0,0,.131),(.50,.50,.262),WOOD,.051)
    p.profile((0,0,.262),[(0,.158,.158),(.203,.110,.106),(.352,.127,.127),(.476,.089,.09),(2.595,.063,.064),(2.82,.079,.079),(2.956,.119,.117),(3.087,.064,.064),(3.142,.026,.027)],WOOD,12,.97)
    p.profile((0,0,3.321),[(0,.093,.091),(.036,.11,.115),(.105,.091,.092),(.139,.019,.02)],SNOW,11)
    for a,b in zip([(0,0,3.17),(0,-.222,3.21),(0,-.490,3.169),(0,-.647,3.079)],
                   [(0,-.222,3.21),(0,-.490,3.169),(0,-.647,3.079),(0,-.70,2.946)]):
        p.rod(a,b,.045,.041,IRON,8)
    p.rod((0,-.027,2.61),(0,-.374,3.176),.030,.027,IRON,7)
    p.profile((0,-.70,2.245),[(0,.083,.083),(.028,.106,.105),(.054,.113,.107),(.61,.112,.112),(.645,.109,.107),(.679,.036,.036)],IRON,10)
    p.profile((0,-.70,2.273),[(0,.114,.114),(.052,.169,.174),(.135,.196,.206),(.387,.204,.209),(.463,.177,.183),(.537,.124,.13),(.573,.093,.092)],'papel_ambar',12)
    for i in range(6):
        t=i*TAU/6
        a=(.114*math.cos(t),-.7+.12*math.sin(t),2.28)
        b=(.192*math.cos(t),-.7+.204*math.sin(t),2.51)
        c=(.111*math.cos(t),-.7+.118*math.sin(t),2.84)
        p.rod(a,b,.013,.012,IRON,5);p.rod(b,c,.012,.013,IRON,5)
    p.rod((0,-.7,2.242),(0,-.7,2.107),.012,.010,WOOD,5)
    p.profile((0,-.70,2.056),[(0,.035,.035),(.041,.042,.042),(.104,.019,.019)],'papel_rojo',8)
    return p

def banner():
    p=Model('guirnalda')
    f=lambda x:3-.55*(1-((x-3)/3)**2)
    pts=[(i/6,0,f(i/6)) for i in range(37)]
    j=len(p.vertices)
    # Cuerda 4 lados, 36 tramos a lo largo de la curva original.
    for x,y,z in pts:
        p.vertices.extend([(x,y+.012,z),(x,y,z+.012),(x,y-.012,z),(x,y,z-.012)])
    for k in range(36):
        for i in range(4):
            a=j+k*4;u=(i+1)%4
            p.face((a+i,a+u,a+4+u,a+4+i),WOOD)
    for i in range(10):
        x=(i+.5)*.6;z=f(x)
        w=.194;bottom=z-.386
        # La tela tiene nervio central, vuelo y un extremo en dos puntas.
        pts=[(x-w,0,f(x-w)),(x,0,z),(x+w,0,f(x+w)),
             (x-.167,.038,bottom+.028),(x,.093,bottom+.085),(x+.167,.047,bottom+.011)]
        j=len(p.vertices);p.vertices.extend(pts)
        for ids in ((0,3,4,1),(1,4,5,2)):
            a=[j+k for k in ids];p.face(a,FLAGS[i%5]);p.face(a[::-1],FLAGS[i%5])
        j=len(p.vertices)
        p.vertices.extend([(x-.166,.040,bottom+.029),(x,.096,bottom+.086),(x+.168,.05,bottom+.012),
                           (x-.130,.041,bottom+.077),(x,.096,bottom+.135),(x+.126,.05,bottom+.062)])
        p.face((j,j+1,j+4,j+3),FLAGS[i%5],1.29)
        p.face((j+1,j+2,j+5,j+4),FLAGS[i%5],1.29)
    return p

def snowman():
    p=Model('muneco_nieve')
    natural_snow(p,(0,0,0),.846,.590,.216,4,12)
    p.orb((-.03,.008,.55),(.630,.548,.56),SNOW,n=15,steps=4,noise=.095)
    p.orb((.03,-.004,1.169),(.472,.411,.446),SNOW,n=14,steps=4,noise=.07)
    p.orb((.067,-.074,1.703),(.356,.323,.352),SNOW,n=14,steps=4,noise=.08)
    for x in (-.055,.187):
        p.bulb((x,-.371,1.751),.05,WOOD)
        p.bulb((x+.015,-.411,1.766),.018,SNOW)
    p.rod((.060,-.35,1.651),(.108,-.621,1.624),.084,.008,'teja',8)
    for i in range(5):
        p.bulb((-.084+i*.069,-.371+.014*(i-2)**2,1.544+.016*(i-2)**2),.028,WOOD)
    for i in range(3):p.bulb((.04,-.410-.08*i,1.186-.293*i),.059,WOOD)
    p.profile((.067,-.06,1.975),[(0,.381,.339),(.049,.411,.353),(.076,.393,.334),(.103,.221,.190),(.292,.214,.185),(.34,.163,.145)],STRAW,20)
    for z,r in [(2.013,.391),(2.095,.230),(2.204,.221)]:
        p.profile((.067,-.06,z),[(0,r,r*.88),(.035,r+.005,r*.88+.005),(.047,r-.004,r*.881)],WOOD,18,.67)
    p.profile((.056,-.049,1.337),[(0,.352,.364),(.063,.371,.391),(.156,.371,.388),(.207,.327,.348)],'pollera_rojo',16)
    p.orb((.260,-.304,1.396),(.143,.122,.116),'pollera_rojo',n=9,steps=3)
    for i in (-1,1):
        pts=[(.225,-.294,1.427),(.32,-.332,1.404),(.47+i*.11,-.414,.987+i*.13),(.31+i*.12,-.428,.918+i*.13)]
        panel(p,pts,'pollera_rojo',.041,.95+i*.13)
    for s in (-1,1):
        a=(s*.381,.02,1.178);b=(s*.716,.012,1.48);c=(s*.980,-.02,1.64)
        p.rod(a,b,.071,.046,WOOD,7);p.rod(b,c,.048,.023,WOOD,6)
        p.rod(b,(s*.784,-.032,1.757),.039,.013,WOOD,6)
    return p

def bench():
    p=Model('banca_nevada')
    for i in range(3):
        p.corners((0,(i-1)*.141,.433),(1.78,.136,.083),WOOD,.021,.94+.08*i)
        p.corners((0,.228+(i-1)*.023,.646+i*.142),(1.78,.084,.103),WOOD,.023,.96+.06*i)
    for s in [-1,1]:
        x=s*.745
        for a,b in [((x,-.266,.025),(x,-.174,.411)),((x,.247,.024),(x,.189,.416)),((x,.191,.419),(x,.269,.971)),
                    ((x,-.195,.435),(x,-.18,.651)),((x,-.18,.651),(x,.213,.679))]:
            p.rod(a,b,.048,.039,IRON,6)
        p.rod((x,-.218,.031),(x,.248,.033),.020,.021,IRON,6)
    natural_snow(p,(-.38,-.041,.474),.54,.22,.057,64,11)
    natural_snow(p,(.39,.251,.955),.405,.071,.028,73,11)
    return p

def gift(style):
    p=Model('regalo_'+'abc'[style])
    key=FLAGS[(style*2)%len(FLAGS)];ribbon=FLAGS[(style*2+1)%len(FLAGS)]
    w,d,z=[(.82,.82,.75),(.62,.62,.90),(1.02,.72,.448)][style]
    if style==1:
        p.profile((0,0,0),[(0,w*.49,d*.49),(.041,w*.50,d*.50),(z-.134,w*.49,d*.49),(z-.097,w*.52,d*.52),(z-.036,w*.51,d*.51),(z,w*.48,d*.48)],key,18)
        for i in range(10):
            a=i*TAU/10
            p.bulb((w*.496*math.cos(a),d*.496*math.sin(a),z*.41),.044,ribbon)
    else:
        p.corners((0,0,z*.5),(w,d,z),key,min(w,d)*.077)
        for side in (-1,1):
            p.corners((0,side*(d*.5+.003),z*.52),(w*.18,.027,z*1.027),ribbon,.007)
            p.corners((side*(w*.50+.003),0,z*.53),(.028,d*.17,z*1.020),ribbon,.007)
    for i in (-1,1):
        p.corners((0,0,z+.011),(w*.87 if i==-1 else w*.13,d*.13 if i==-1 else d*.89,.031),ribbon,.007)
        # Lazo de tela con superficie y volumen propio.
        p.shell([[(.04*i,-.033,z+.036),(.04*i,.047,z+.036),(.039*i,.069,z+.091),(.039*i,-.052,z+.089)],
                 [(.312*w*i,-.107,z+.117),(.313*w*i,.108,z+.120),(.35*w*i,.106,z+.224),(.345*w*i,-.105,z+.217)],
                 [(.359*w*i,-.065,z+.108),(.356*w*i,.07,z+.108),(.39*w*i,.056,z+.190),(.391*w*i,-.049,z+.191)]],ribbon)
    p.bulb((0,0,z+.098),.071,ribbon)
    return p
