"""Superficies ajustadas al rig de los héroes y peinados originales."""

from math import cos, pi, sin, tau

import numpy as np


class Surface:
    def __init__(self):
        self.positions=[]
        self.triangles=[]
        self.weights=[]
        self.uv=[]
        self.colors=[]

    def ring(self, points, weights, level, tone=1.0):
        start=len(self.positions)
        self.positions.extend(points)
        # Repeat the shared section with matching geometry instead of a UV seam through the front.
        self.uv.extend([(i/len(points),level) for i in range(len(points))])
        self.weights.extend([weights]*len(points))
        self.colors.extend([tone]*len(points))
        return list(range(start,len(self.positions)))

    def band(self, a, b):
        for i in range(len(a)):
            j=(i+1)%len(a)
            self.triangles.extend(((a[i],a[j],b[j]),(a[i],b[j],b[i])))

    def cap(self, ring, weights, level, reverse=False):
        center=np.mean([self.positions[i] for i in ring],axis=0)
        index=self.ring([center],weights,level)[0]
        rim=ring[::-1] if reverse else ring
        self.triangles.extend((index,rim[i],rim[(i+1)%len(rim)]) for i in range(len(rim)))

    def hull(self, rows, bottom=True, top=True, axis='y'):
        lower=None
        for i,(point,radius,weights,tone) in enumerate(rows):
            x,y,z=point
            a,b=radius
            count=16 if axis=='y' else 12
            if axis=='y':
                coords=[(x+a*cos(tau*j/count),y,z-b*sin(tau*j/count)) for j in range(count)]
            else:
                sign=axis
                coords=[(x,y+a*cos(tau*j/count),z+sign*b*sin(tau*j/count)) for j in range(count)]
            row=self.ring(coords,weights,i/(len(rows)-1),tone)
            if lower:
                self.band(lower,row)
            elif bottom:
                self.cap(row,weights,0,True)
            lower=row
        if top:
            self.cap(lower,rows[-1][2],1)

    def strand(self, entries, weights, sides=7, tone=.91):
        """A broad raised lock, with tapered ends and its own sweep."""
        current=None
        points=[np.array(entry[0]) for entry in entries]
        for i,(_,width,depth) in enumerate(entries):
            p=points[i]
            axis=points[min(i+1,len(points)-1)]-points[max(0,i-1)]
            axis/=np.linalg.norm(axis)
            outward=np.array((p[0],0,p[2]+.019))
            outward-=axis*np.dot(outward,axis)
            if np.linalg.norm(outward)<.002:
                normal=np.array((0.,1.,0.))
                outward=normal-axis*np.dot(normal,axis)
            outward/=np.linalg.norm(outward)
            cross=np.cross(outward,axis)
            coords=[p+width*cos(tau*j/sides)*cross+depth*sin(tau*j/sides)*outward
                    for j in range(sides)]
            influence=weights(p)
            ring=self.ring(coords,influence,i/(len(entries)-1),tone)
            if current:
                self.band(current,ring)
            else:
                self.cap(ring,influence,0,True)
            current=ring
        self.cap(current,weights(points[-1]),1)

    def arrays(self):
        p=np.asarray(self.positions,dtype='f4')
        faces=np.asarray(self.triangles,dtype='u2')
        normals=np.zeros_like(p)
        tri=p[faces]
        cross=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        for i in range(3):
            np.add.at(normals,faces[:,i],cross)
        normals/=np.maximum(1e-10,np.linalg.norm(normals,axis=1,keepdims=True))
        joints=np.zeros((len(p),4),dtype='u1')
        weights=np.zeros((len(p),4),dtype='f4')
        for i,skin in enumerate(self.weights):
            for j,(joint,amount) in enumerate(skin):
                joints[i,j]=joint
                weights[i,j]=amount
        colors=np.column_stack([self.colors]*3+[np.ones(len(p))])
        return {'POSITION':p,'NORMAL':normals,'TEXCOORD_0':np.asarray(self.uv,dtype='f4'),
                'COLOR_0':colors.astype('f4'),'JOINTS_0':joints,'WEIGHTS_0':weights},faces.ravel()


class Fit:
    def __init__(self, key, sculpt, bones):
        self.key=key
        self.fem=key.endswith('_f')
        self.sculpt=sculpt
        self.bone=sculpt.centers
        self.ids={name:i for i,name in enumerate(bones)}
        self.hip=self.bone['hips'][1]
        self.shoulder_y=self.bone['upperArmL'][1]
        self.chest=self.bone['chest'][1]
        self.wrist=self.bone['handL']
        self.knee=self.bone['shinL'][1]
        self.foot=self.bone['footL'][1]
        self.neck=self.bone.get('neck',self.bone['head'])
        style=sculpt.style
        self.span=(.155 if self.fem else .204)*(1+.42*style.shoulder)
        self.pelvis=(.158 if self.fem else .154)*(1+.28*style.pelvis)
        self.waist=(.102 if self.fem else .151)*(1+.26*style.waist)
        self.depth=.097 if self.fem else .121

    def mix(self, a,b,t):
        a=self.ids[a]
        b=self.ids[b]
        t=float(np.clip(t,0,1))
        if t<=.001 or a==b:
            return ((a,1),)
        if t>=.999:
            return ((b,1),)
        return ((a,1-t),(b,t))

    def torso(self):
        h,s,c,d=self.hip,self.shoulder_y,self.chest,self.depth
        n=self.neck[1]
        spine='spine'
        hem=self.pelvis*(.96 if self.fem else 1.025)
        return [
            ((0,h+.008,-.023),(hem,d*.98),self.mix('hips',spine,.03),.88),
            ((0,h+.026,-.021),(hem,d*.96),self.mix('hips',spine,.10),.91),
            ((0,h+.051,-.018),(hem*.94,d*.90),self.mix('hips',spine,.29),.99),
            ((0,h+.083,-.015),(hem*.53+self.waist*.47,d*.86),self.mix('hips',spine,.48),1),
            ((0,h+.116,-.013),(self.waist*1.04,d*.82),self.mix('hips',spine,.66),1),
            ((0,h+.148,-.013),(self.waist,d*.78),self.mix('hips',spine,.75),1),
            ((0,c-.054,-.016),(self.waist*.44+self.span*.49,d*.90),self.mix(spine,'chest',.52),1),
            ((0,c-.015,-.014),(self.span*.88,d*.97),self.mix(spine,'chest',.69),1),
            ((0,c+.020,-.013),(self.span*.94,d),self.mix(spine,'chest',.84),1),
            ((0,s-.055,-.011),(self.span,d*.94),self.mix('chest','chest',1),.99),
            ((0,s+.020,-.018),(self.span*.88,d*.78),self.mix('chest','chest',1),.94),
            ((0,n+.014,-.020),(.094,.058),self.mix('chest','neck',.13),.96),
            ((0,n+.046,-.017),(.047,.041),self.mix('chest','neck',.22),.97),
            ((0,n+.043,-.018),(.039,.034),self.mix('chest','neck',.22),.86),
        ]

    def sleeve(self, side):
        sign=1 if side=='L' else -1
        u,e,h=(self.bone[key+side] for key in ('upperArm','foreArm','hand'))
        f=.80 if self.fem else 1.14
        upper=(.85 if self.fem else 1.19)*(1+.25*self.sculpt.style.limbs)
        wrist=.89 if self.fem else 1.0
        fore=.047*f
        shoulder=self.mix('chest','upperArm'+side,.66)
        return [
            ((u[0]-sign*.054,u[1],u[2]),(.047*f,.054*f),self.mix('chest','upperArm'+side,.22),.91),
            ((u[0]-sign*.018,u[1]-.014,u[2]),(.058*upper,.064*upper),shoulder,.99),
            ((u[0]+sign*.035,u[1]-.006,u[2]),(.062*upper,.064*upper),self.mix('chest','upperArm'+side,.91),1),
            ((e[0]-sign*.057,e[1],e[2]),(.051*f,.054*f),self.mix('upperArm'+side,'foreArm'+side,.08),1),
            ((e[0],e[1],e[2]),(.048*f,.047*f),self.mix('upperArm'+side,'foreArm'+side,.49),.94),
            ((e[0]+sign*.059,e[1],e[2]),(fore,fore),self.mix('upperArm'+side,'foreArm'+side,.92),.98),
            ((h[0]-sign*.040,h[1]-.003,h[2]),(.034*wrist,.038*wrist),self.mix('foreArm'+side,'hand'+side,.07),1),
            ((h[0]+sign*.009,h[1]-.002,h[2]),(.032*wrist,.036*wrist),self.mix('foreArm'+side,'hand'+side,.49),.91),
        ]

    def trouser(self, side):
        p,k,f=(self.bone[key+side] for key in ('thigh','shin','foot'))
        wide=.073 if self.fem else .096
        knee=.92 if self.fem else 1.04
        thigh_depth=.076 if self.fem else .090
        labels=('foot'+side,'shin'+side,'thigh'+side,'hips')
        return [
            ((f[0],.087,f[2]),(.050,.050),self.mix(labels[0],labels[1],.56),.80),
            ((f[0],.144,-.060),(.049,.055),self.mix(labels[0],labels[1],.93),.88),
            ((k[0],k[1]-.143,-.044),(.057*knee,.065*knee),self.mix(labels[1],labels[2],.03),.94),
            ((k[0],k[1]-.052,k[2]),(.056*knee,.056*knee),self.mix(labels[1],labels[2],.07),1),
            ((k[0],k[1]+.015,k[2]+.005),(.057*knee,.061*knee),self.mix(labels[1],labels[2],.55),.95),
            ((p[0],k[1]+.081,p[2]+.006),(.066*knee,.069*knee),self.mix(labels[1],labels[2],.95),.99),
            ((p[0],p[1]-.135,p[2]+.011),(wide,thigh_depth),self.mix(labels[2],labels[3],.10),1),
            ((p[0]*.79,p[1]-.045,p[2]+.015),(wide*.90,thigh_depth*.95),self.mix(labels[2],labels[3],.34),1),
            ((p[0]*.69,p[1]+.042,p[2]+.021),(wide*.73,.075),self.mix(labels[2],labels[3],.86),.96),
        ]

    def boot(self, side):
        f=self.bone['foot'+side]
        x=f[0]
        bone='foot'+side
        return [
            ((x,.003,.022),(.060,.126),self.mix(bone,bone,1),.57),
            ((x,.020,.024),(.062,.128),self.mix(bone,bone,1),.68),
            ((x,.032,.020),(.059,.121),self.mix(bone,bone,1),.81),
            ((x,.051,.005),(.057,.106),self.mix(bone,bone,1),.95),
            ((x,.081,-.052),(.054,.072),self.mix(bone,'shin'+side,.12),1),
            ((x,.152,-.061),(.057,.061),self.mix(bone,'shin'+side,.86),.93),
            ((x,.164,-.059),(.057,.059),self.mix(bone,'shin'+side,.92),.77),
        ]

    def collar(self):
        # Start inside the collar, then taper into the original jaw and nape.
        s=self.neck[1]
        last=self.bone['head'][1]
        lower=self.neck[2]
        return [
            ((0,s-.017,lower),(.052,.045),self.mix('chest','neck',.44),.88),
            ((0,s+.038,lower+.009),(.041,.038),self.mix('neck','head',.24),.95),
            ((0,last+.001,lower+.020),(.036,.034),self.mix('neck','head',.53),1),
            ((0,last+.025,lower+.019),(.029,.026),self.mix('neck','head',.93),1),
        ]


def hands(fit):
    model=Surface()
    for side in 'LR':
        sign=1 if side=='L' else -1
        wrist=fit.bone['hand'+side]
        index=fit.bone[f'index_01{side}']
        ring=fit.bone[f'ring_01{side}']
        center=(index+ring)*.5
        scale=.85 if fit.fem else 1.0
        fore='foreArm'+side
        palm='hand'+side
        rows=[
            ((wrist[0]-sign*.047,wrist[1],wrist[2]),(.026*scale,.031*scale),fit.mix(fore,palm,.12),.93),
            ((wrist[0]-sign*.016,wrist[1],wrist[2]),(.022*scale,.028*scale),fit.mix(fore,palm,.28),.96),
            ((wrist[0]+sign*.010,wrist[1]-.004,wrist[2]),(.021*scale,.030*scale),fit.mix(fore,palm,.83),.98),
            ((center[0]-sign*.045,center[1]-.004,center[2]),(.022*scale,.044*scale),fit.mix(palm,palm,1),1),
            ((center[0]-sign*.012,center[1],center[2]),(.019*scale,.044*scale),fit.mix(palm,palm,1),1),
            ((center[0]+sign*.006,center[1],center[2]),(.014*scale,.039*scale),fit.mix(palm,palm,1),.93),
        ]
        model.hull(rows,axis=sign)
        for finger in ('index','middle','ring','pinky','thumb'):
            names=[f'{finger}_{i:02}{side}' for i in (1,2,3)]+[f'{finger}_04_leaf{side}']
            a,b,c,d=(fit.bone[name] for name in names)
            base_width=(.014 if finger=='thumb' else .0098 if finger=='pinky' else .0115)*scale
            entries=[
                (a+(a-b)*.19,base_width*.92,base_width*.9),(a,base_width,base_width),
                ((a+b)*.5,base_width*.89,base_width*.9),(b,base_width*.85,base_width*.88),
                (c,base_width*.76,base_width*.78),((c+d)*.5,base_width*.72,base_width*.64),
                (d,base_width*.51,base_width*.48),
            ]
            mixes=(fit.mix(palm,names[0],.55),fit.mix(palm,names[0],.83),
                   fit.mix(names[0],names[1],.08),fit.mix(names[0],names[1],.52),
                   fit.mix(names[1],names[2],.58),fit.mix(names[2],names[3],.15),
                   fit.mix(names[2],names[3],.69))
            position=[entry[0] for entry in entries]
            def influence(p):
                i=min(range(len(position)),key=lambda j:np.linalg.norm(position[j]-p))
                return mixes[i]
            model.strand(entries,influence,sides=8)
    return model


def plain_clothes(fit, name):
    model=Surface()
    if name=='Ropa':
        model.hull(fit.torso())
        if fit.fem:
            # Fullness follows the front of the shirt, tapering into the ribs and collar.
            center=fit.shoulder_y-.105
            for i,(x,y,z) in enumerate(model.positions):
                height=np.exp(-((y-center)/.087)**2)
                width=np.exp(-((abs(x)-.058)/.094)**2)
                front=float(np.clip((z-.009)/.062,0,1))
                model.positions[i]=(x,y,z+.094*height*width*front)
        for side in 'LR':
            model.hull(fit.sleeve(side),axis=1 if side=='L' else -1)
    elif name=='Mangas':
        # A wrist lining remains with the skin when a chest item occupies the shirt.
        for side in 'LR':
            rows=fit.sleeve(side)[-2:]
            model.hull([(point,(a*.81,b*.82),skin,tone) for point,(a,b),skin,tone in rows],
                       top=False,axis=1 if side=='L' else -1)
    elif name=='Ropa2':
        for side in 'LR':
            model.hull(fit.trouser(side))
        h=fit.hip
        model.hull([
            ((0,h-.039,-.020),(fit.pelvis*.82,.066),fit.mix('hips','hips',1),.96),
            ((0,h-.014,-.019),(fit.pelvis*.91,.072),fit.mix('hips','hips',1),.99),
            ((0,h+.050,-.014),(fit.pelvis*.83,.071),fit.mix('hips','spine',.38),.98),
        ])
    elif name=='Botas':
        for side in 'LR':
            model.hull(fit.boot(side))
    elif name=='Brazal':
        for side in 'LR':
            rows=fit.sleeve(side)[-2:]
            model.hull([((x,y,z),(a*.96,b*.96),w,.91) for (x,y,z),(a,b),w,_ in rows],
                       bottom=False,top=False,axis=1 if side=='L' else -1)
    elif name.startswith('Cinto_'):
        rows=fit.torso()[1:3] if name.endswith('2') else fit.torso()[2:4]
        model.hull([(point,(a*.78,b*.78),skin,.80) for point,(a,b),skin,_ in rows],
                   bottom=False,top=False)
    elif name=='Hombrera':
        rows=fit.sleeve('L')[1:3]
        model.hull([(point,(a*.72,b*.72),skin,.84) for point,(a,b),skin,_ in rows],
                   bottom=False,top=False,axis=1)
    elif name=='Cuello':
        model.hull(fit.collar(),top=True)
    else:
        raise ValueError(name)
    if fit.fem and name in ('Ropa','Ropa2'):
        # Shape both sides of the clothing seam with the same pelvic contour.
        for i,(x,y,z) in enumerate(model.positions):
            hip=np.exp(-((y-fit.hip+.030)/.105)**2)
            back=float(np.clip((-.015-z)/.070,0,1))
            model.positions[i]=(x*(1+.23*hip),y,z-.030*hip*back)
    return model


def hair(fit, name, head_points):
    surface=Surface()
    upper=float(head_points[:,1].max())
    eye=fit.bone['head'][1]+.092
    cy=eye+.052
    cz=-.019
    skull=head_points[head_points[:,1]>cy]
    rx=min(.082,float(np.max(np.abs(skull[:,0]))))+.013
    rz=max(.089,float(np.max(np.abs(skull[:,2]-cz)))+.013)
    ry=upper-cy+.021
    class_id=fit.key.split('_')[0]
    cut=('long' if name.endswith('long') else 'bun' if name.endswith('bun') else 'short')
    phase={'centinela':-.45,'oraculo':.77,'cazador':.19}[class_id]

    def pin(p):
        y=p[1]
        amount=np.clip((eye-.076-y)/.28,0,.50)
        return fit.mix('head','chest',amount if fit.fem else amount*.34)

    previous=None
    for i in range(9):
        f=(i+.35)/8.35
        coords=[]
        for j in range(38):
            a=j*tau/38
            brow=cos(a)
            tip=1.42+.58*(1-brow)*.5
            if not fit.fem:
                tip+= {'centinela':-.01,'oraculo':.145,'cazador':-.18}[class_id]
            side_part=.10*cos(2*a+phase)+.074*cos(4*a-phase)
            angle=(tip+side_part)*f
            taper=(sin(angle)**.87)
            ribs=1+sin(a*9+phase+i*.31)*.042*(.42+.58*f)
            x=sin(a)*rx*taper*ribs
            z=cz+cos(a)*rz*taper*ribs
            y=cy+ry*cos(angle)+.006*sin(a*7+.64*i)*f
            coords.append((x,y,z))
        current=surface.ring(coords,pin(coords[0]),f,.90+i*.007)
        if previous:
            surface.band(previous,current)
        else:
            surface.cap(current,pin(coords[0]),0,True)
        previous=current
    surface.cap(previous,pin(coords[0]),1)
    surface.triangles=[(a,c,b) for a,b,c in surface.triangles]

    for side in (-1,1):
        for j in range(3):
            along=.034+j*.018
            back=cz+.074-j*.029
            # Layered swept locks on the crown. Each class parts in a different direction.
            tip_z=back-.048-j*.016+phase*.022
            end_y=eye+.018+(j%2)*.015+(side*phase*.015)
            if fit.fem:
                end_y-=.021
            if not fit.fem and class_id=='centinela':
                tip_z-=.034
                end_y+=.022
            if not fit.fem and class_id=='cazador':
                end_y+=.037
                along*=.82
            ridge=[
                ((side*along*.37,upper+.011,back-.025),.012,.009),
                ((side*along*.76,upper+(.019 if class_id=='cazador' else .014)-j*.008,back+.002),.019,.015),
                ((side*(along+.011),eye+.068,back+.003),.020,.012),
                ((side*(along+.008),end_y,tip_z),.0045,.005),
            ]
            surface.strand(ridge,pin,tone=.83+.068*(j%3))
    if not fit.fem and class_id=='oraculo':
        for i in range(2):
            side=-1+2*i
            surface.strand([
                ((side*.030,upper+.013,cz+.040),.017,.011),
                ((side*.063,eye+.085,cz+.065),.018,.013),
                ((side*.074,eye+.042,cz+.043),.015,.012),
                ((side*.072,eye-.010+.023*i,cz+.039),.004,.004),
            ],pin,tone=.91-i*.05)
    if fit.fem or cut=='long':
        # Longer silhouettes stay close to the head and leave the collar and equipment sockets free.
        for j in range(9):
            f=j/8
            a=pi*.56+pi*.88*f
            x=sin(a)*rx
            z=cz+cos(a)*rz
            center=sin(pi*f)**1.7
            fall={'centinela':.204,'oraculo':.272,'cazador':.228}[class_id]
            if cut=='long':
                fall+=.103
            if cut=='bun':
                fall*=.47
            if not fit.fem:
                fall*=.74
            y=eye-fall*(.72+.27*center)+.025*sin(j*1.9)
            curve=[
                ((x*.75,cy+.050,z*.87),.021,.018),
                ((x*1.10,eye+.002,z-.008),.025,.018),
                ((x*1.045,eye-fall*.39,z-.030-.017*sin(j)),.025,.017),
                ((x*1.12,eye-fall*.67,z-.038-.018*cos(j)),.020,.014),
                ((x*(.89+center*.20),y,z-.044-.025*center),.006,.005),
            ]
            surface.strand(curve,pin,tone=.78+.06*(j%4))
        if fit.fem and cut!='bun':
            for side in (-1,1):
                end=eye-(.218 if class_id=='oraculo' else .158)
                path=[
                    ((side*.068,eye+.066,cz+.018),.014,.018),
                    ((side*.080,eye+.006,cz+.037),.018,.014),
                    ((side*.082,eye-.046,cz+.028),.017,.011),
                    ((side*(.095+side*.008),end+.051,cz+.021),.016,.010),
                    ((side*.104,end,cz+.038),.002,.003),
                ]
                surface.strand(path,pin,tone=.94)
    if cut=='bun' or (fit.fem and class_id=='cazador'):
        height=upper-.044
        for j in range(5):
            a=j*tau/5
            surface.strand([
                ((.029*cos(a),height+.025*sin(a),cz-.068),.014,.014),
                ((.039*cos(a+.34),height+.041*sin(a+.34),cz-.108),.023,.020),
                ((.010*cos(a+.58),height+.014*sin(a+.58),cz-.133),.009,.008),
            ],pin,tone=.77+j*.045)
    return surface
