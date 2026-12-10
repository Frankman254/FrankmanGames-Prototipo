"""CDX-PJ-01. Remodela las superficies y el reparto de pesos de los cuerpos vigentes.

Blender -b --factory-startup --python scripts/blender/personajes_pulidos.py -- [--solo MODELO]
Los accesorios rígidos, materiales, huesos, anclas y curvas de animación se conservan.
"""
import argparse
import json
import struct
import sys
from dataclasses import dataclass
from pathlib import Path

import bmesh
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from validar_muelle_iguanera import ROOT, read
from fg_cuerpo_base import Fit, hair, hands, plain_clothes

OUT = ROOT/'work/codex-cdxpj01'
BODY = frozenset(('Mangas','Ropa','Ropa2','Cuerpo','Botas','Brazal','Hombrera',
                  'Cinto_1','Cinto_2','Armadura','Mandil','Tunica','Capa','Piel'))
SOFT = frozenset(('Cuerpo','Mangas','Ropa','Ropa2','Botas','Piel'))
HEAD = ('Cara_','Ojos','Ceja_','Pelo_','Barba')
DTYPES = {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
WIDTHS = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}


@dataclass(frozen=True)
class Shape:
    folder: str
    shoulder: float
    pelvis: float
    waist: float
    jaw: float
    cheek: float
    face_length: float
    limbs: float

    @property
    def legacy(self):
        return not self.folder


SHAPES = {
    'centinela': Shape('heroes_h', .090,.025,-.028,.194,.045,-.035,.100),
    'centinela_f': Shape('heroes_m', .058,.072,-.039,-.072,.129,-.005,.061),
    'oraculo': Shape('heroes_h', -.035,-.030,-.062,.012,-.021,.077,-.054),
    'oraculo_f': Shape('heroes_m', -.044,.036,-.037,-.150,.062,.094,-.046),
    'cazador': Shape('heroes_h', .027,.019,-.033,.099,.119,-.017,.118),
    'cazador_f': Shape('heroes_m', .028,.097,-.055,-.120,.156,-.030,.083),
    'personaje': Shape('', .046,.017,-.029,.050,.049,.030,.032),
}


def access(doc, blob, idx):
    accessor=doc['accessors'][idx]
    view=doc['bufferViews'][accessor['bufferView']]
    if 'byteStride' in view or 'sparse' in accessor:
        raise ValueError('El GLB actual debe tener accesores contiguos')
    dtype=DTYPES[accessor['componentType']]
    length=WIDTHS[accessor['type']]
    offset=view.get('byteOffset',0)+accessor.get('byteOffset',0)
    return np.frombuffer(blob,dtype=dtype,offset=offset,count=accessor['count']*length).reshape(-1,length)


def glb(path, doc, blob):
    header=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(blob),len(header),b'JSON')
                     +header+struct.pack('<I4s',len(blob),b'BIN\0')+blob)


def smooth(bottom,top,value):
    t=np.clip((value-bottom)/(top-bottom),0,1)
    return t*t*(3-2*t)


def bell(value,center,radius):
    return np.exp(-((value-center)/radius)**2)


def bone_rest(doc,blob):
    skin,=doc['skins']
    names=[doc['nodes'][index]['name'] for index in skin['joints']]
    bind=access(doc,blob,skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    centers=np.linalg.inv(bind)[:,:3,3]
    return names,dict(zip(names,centers))


class Sculpt:
    def __init__(self, shape, centers):
        self.style=shape
        self.centers=centers
        self.hip=centers['hips'][1]
        self.shoulder=centers['upperArmL'][1]
        self.head=centers['head'][1]
        self.wrist=centers['handL']
        self.knee=centers['shinL'][1]
        self.ankle=centers['footL'][1]

    def __call__(self, points, group):
        x,y,z=points.T
        s=self.style
        p=points.copy()
        if group.startswith(HEAD) or (s.legacy and group in ('Capucha','Yelmo','Banda')):
            return self.face(p,group)
        fullness=bell(y,self.shoulder-.052,.102)*(1-smooth(.19,.35,np.abs(x)))
        pelvis=bell(y,self.hip+.014,.103)*(1-smooth(.17,.26,np.abs(x)))
        waist=bell(y,self.hip+.158,.064)*(1-smooth(.135,.24,np.abs(x)))
        p[:,0]+=x*(s.shoulder*fullness+s.pelvis*pelvis+s.waist*waist)
        p[:,2]+=(z+.022)*(s.pelvis*.67*pelvis+s.shoulder*.53*fullness+s.waist*.45*waist)
        # A rounded knee and calf follow the leg axis, not the character centre.
        leg=(1-smooth(self.hip-.17,self.hip-.025,y))*smooth(.038,.095,np.abs(x))
        axis_x=self.centers['shinL'][0]*np.sign(x)
        axis_z=self.centers['shinL'][2]
        calf=bell(y,self.knee-.137,.105)
        knee=bell(y,self.knee-.008,.050)
        p[:,0]+=(x-axis_x)*leg*(.73*s.limbs*calf+.052*knee)
        p[:,2]+=(z-axis_z)*leg*(.82*s.limbs*calf+.080*knee)
        toe=(1-smooth(.055,.145,y))*smooth(-.015,.125,z)
        heel=(1-smooth(.04,.14,y))*(1-smooth(-.10,-.013,z))
        p[:,0]+=(x-axis_x)*leg*(.10*toe-.046*heel)
        p[:,2]+=toe*(z+.01)*leg*(-.036 if s.limbs<0 else -.021)
        if not s.legacy and group in ('Mangas','Piel','Brazal'):
            ax=np.abs(x)
            arm=smooth(self.centers['upperArmL'][0]+.027,self.centers['foreArmL'][0]-.045,ax)
            arm*=1-smooth(self.wrist[0]-.028,self.wrist[0]+.028,ax)
            p[:,1]+=(y-self.wrist[1])*arm*(.075+s.limbs*.47)
            p[:,2]+=(z-self.wrist[2])*arm*(.08+s.limbs*.52)
            hand=smooth(self.wrist[0]+.014,self.wrist[0]+.106,ax)
            wrist=bell(ax,self.wrist[0]+.015,.055)
            p[:,1]+=(y-self.wrist[1])*(.073*hand-.045*wrist)
            p[:,2]+=(z-self.wrist[2])*(.047*hand-.039*wrist)
            # Slightly fuller knuckle pads; fingertips still follow their original bones.
            p[:,1]+=.0035*bell(ax,self.wrist[0]+.091,.036)*bell(z,self.wrist[2]-.01,.048)
        if s.legacy and group=='Cuerpo':
            headmask=smooth(self.head+.015,self.head+.100,y)
            warped=self.face(points.copy(),group)
            p=p*(1-headmask[:,None])+warped*headmask[:,None]
            hand=bell(y,self.wrist[1]-.03,.064)*smooth(.20,.245,np.abs(x))
            p[:,2]+=(z-self.wrist[2])*.11*hand
        return p

    def face(self, points, group):
        x,y,z=points.T.copy()
        s=self.style
        local=y-self.head
        # Nose, jaw and brow changes stay in the facial plane. The same field moves
        # the eyes, eyebrows and hairline at their contact with the skin.
        jaw=bell(local,.075,.060)*smooth(-.035,.09,z)
        cheek=bell(local,.148,.048)*smooth(-.031,.065,z)
        crown=smooth(.142,.21,local)
        neck=1-smooth(.024,.066,local)
        mask=smooth(.024,.083,local)
        points[:,0]+=x*(s.jaw*jaw+s.cheek*cheek-.018*crown-.044*neck)
        points[:,1]+=(local-.13)*s.face_length*mask
        points[:,2]+=(.0075+s.jaw*.033)*jaw*smooth(.018,.075,z)
        points[:,2]+=.0048*cheek*bell(x,0,.030)*smooth(.019,.087,z)
        points[:,2]-=.004*neck
        return points


def normal_field(sculpt, points, normals, name):
    cardinal=np.zeros_like(normals)
    axis=np.argmin(np.abs(normals),axis=1)
    cardinal[np.arange(len(axis)),axis]=1
    u=np.cross(normals,cardinal)
    u/=np.linalg.norm(u,axis=1)[:,None]
    v=np.cross(normals,u)
    eps=.0003
    u=sculpt(points+eps*u,name)-sculpt(points-eps*u,name)
    v=sculpt(points+eps*v,name)-sculpt(points-eps*v,name)
    n=np.cross(u,v)
    return n/np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-10)


def weights(points,joints,loaded,names,centers,group):
    original=loaded.copy()
    joints=joints.copy()
    table={name:i for i,name in enumerate(names)}
    x,y,z=points.T
    # Broad, gentle envelopes keep existing hand and armor weights stable.
    pairs=[]
    for side in 'LR':
        upper,elbow,wrist=(centers[k+side] for k in ('upperArm','foreArm','hand'))
        hip,knee,ankle=(centers[k+side] for k in ('thigh','shin','foot'))
        if group in ('Cuerpo','Mangas','Ropa','Piel'):
            parent='clavicle'+side if 'clavicle'+side in table else 'chest'
            pairs.extend((
                (parent,'upperArm'+side,upper,elbow-upper,.079,.172,.32),
                ('upperArm'+side,'foreArm'+side,elbow,wrist-elbow,.066,.130,.28),
            ))
        if group in ('Cuerpo','Ropa','Ropa2','Piel','Botas'):
            pairs.extend((
                ('hips','thigh'+side,hip,knee-hip,.098,.146,.15),
                ('thigh'+side,'shin'+side,knee,ankle-knee,.086,.133,.35 if group!='Botas' else .23),
            ))
    for parent,child,point,direction,width,radius,strength in pairs:
        direction=direction/np.linalg.norm(direction)
        local=points-point
        distance=np.linalg.norm(local,axis=1)
        along=local@direction
        alpha=(1-smooth(radius*.51,radius,distance))*strength
        amount_a=np.sum(np.where(joints==table[parent],original,0),axis=1)
        amount_b=np.sum(np.where(joints==table[child],original,0),axis=1)
        candidates=np.flatnonzero((alpha>.015)&(amount_a>0.002)&(amount_b>0.002)&(amount_a+amount_b>.34))
        goal=smooth(-width,width,along)
        for i in candidates:
            first=np.flatnonzero((joints[i]==table[parent])&(original[i]>.001))
            second=np.flatnonzero((joints[i]==table[child])&(original[i]>.001))
            if len(first)!=1 or len(second)!=1:
                continue
            a,b=first[0],second[0]
            total=original[i,a]+original[i,b]
            child_weight=original[i,b]+alpha[i]*(goal[i]*total-original[i,b])
            original[i,a]=total-child_weight
            original[i,b]=child_weight
    return original


def sections(sculpt,parts):
    names={
        'pecho': (('Ropa','Cuerpo'),sculpt.shoulder-.065,.035),
        'cintura': (('Ropa','Cuerpo'),sculpt.hip+.147,.033),
        'cadera': (('Ropa','Ropa2','Cuerpo'),sculpt.hip+.004,.045),
        'rodillas': (('Ropa2','Botas','Cuerpo'),sculpt.knee,.04),
        'pie': (('Botas','Cuerpo'),.066,.04),
        'hombro': (('Mangas','Ropa','Cuerpo'),sculpt.shoulder,.04),
        'cara': (('Cara_0','Cuerpo'),sculpt.head+.138,.061),
    }
    result={}
    for field,(keys,level,delta) in names.items():
        chosen=[(a,b) for name,a,b in parts if name in keys]
        if not chosen:
            continue
        before=np.concatenate([a for a,_ in chosen])
        after=np.concatenate([b for _,b in chosen])
        band=np.abs(before[:,1]-level)<delta
        if field in ('pecho','hombro'):
            band&=np.abs(before[:,0])<.33
        if not np.any(band):
            continue
        ranges=lambda p: np.round(np.ptp(p[band][:,[0,2]],axis=0)*1000,2).tolist()
        result[field]={'altura_m':round(float(level),4),'media_franja_m':delta,
                       'ancho_fondo_antes_mm':ranges(before),'ancho_fondo_despues_mm':ranges(after)}
    hands=[(a,b) for name,a,b in parts if name==('Cuerpo' if sculpt.style.legacy else 'Mangas')]
    if hands:
        before=np.concatenate([a for a,_ in hands])
        after=np.concatenate([b for _,b in hands])
        mask=before[:,0]>float(sculpt.wrist[0])+.025
        if sculpt.style.legacy:
            mask&=np.abs(before[:,1]-sculpt.wrist[1])<.12
        if np.any(mask):
            size=lambda array: np.round(np.ptp(array[mask],axis=0)*1000,2).tolist()
            result['mano_izquierda']={'caja_xyz_antes_mm':size(before),'caja_xyz_despues_mm':size(after)}
    return result


def add_array(doc,payload,data,kind,attribute=None):
    types={np.dtype('u1'):5121,np.dtype('u2'):5123,np.dtype('f4'):5126}
    data=np.ascontiguousarray(data)
    payload.extend(b'\0'*(-len(payload)%4))
    size=data.nbytes
    view=len(doc['bufferViews'])
    doc['bufferViews'].append({'buffer':0,'byteOffset':len(payload),'byteLength':size,
                               'target':34963 if kind=='SCALAR' else 34962})
    payload.extend(data.astype(data.dtype.newbyteorder('<'),copy=False).tobytes())
    accessor={'bufferView':view,'componentType':types[data.dtype],'type':kind,'count':len(data)}
    if attribute=='POSITION':
        accessor.update(min=data.min(axis=0).tolist(),max=data.max(axis=0).tolist())
    doc['accessors'].append(accessor)
    return len(doc['accessors'])-1


def shirt_skin(fit,point):
    x,y,_=point
    side='L' if x>=0 else 'R'
    ax=abs(x)
    upper=abs(fit.bone['upperArm'+side][0])
    elbow=abs(fit.bone['foreArm'+side][0])
    wrist=abs(fit.bone['hand'+side][0])
    arm=float(smooth(upper-.054,upper+.101,ax)*smooth(fit.shoulder_y-.138,fit.shoulder_y-.043,y))
    elbow_mix=float(smooth(elbow-.086,elbow+.105,ax))
    wrist_mix=float(smooth(wrist-.071,wrist+.025,ax))*.57
    up=float(smooth(fit.hip+.012,fit.chest-.036,y))
    chest=float(smooth(fit.chest-.111,fit.chest+.054,y))
    neck=float(smooth(fit.neck[1]-.015,fit.neck[1]+.053,y))*.25
    return {
        'hips':(1-arm)*(1-neck)*(1-up),
        'spine':(1-arm)*(1-neck)*up*(1-chest),
        'chest':(1-arm)*(1-neck)*up*chest,
        'neck':(1-arm)*neck,
        'upperArm'+side:arm*(1-elbow_mix),
        'foreArm'+side:arm*elbow_mix*(1-wrist_mix),
        'hand'+side:arm*elbow_mix*wrist_mix,
    }


def stitched_shirt(model,fit):
    """Join overlapping garment patterns into a continuous surface in Blender."""
    arrays,indices=model.arrays()
    points=arrays['POSITION']
    mesh=bpy.data.meshes.new('Camisa ajustada')
    mesh.from_pydata(points.tolist(),[],indices.reshape(-1,3).tolist())
    obj=bpy.data.objects.new('Camisa ajustada',mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    mesh.remesh_voxel_size=.009
    bpy.ops.object.voxel_remesh()
    surface=obj.data
    bm=bmesh.new()
    bm.from_mesh(surface)
    for _ in range(5):
        bmesh.ops.smooth_vert(bm,verts=list(bm.verts),factor=.76,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(surface)
    bm.free()
    modifier=obj.modifiers.new('Retopología de camisa','DECIMATE')
    modifier.ratio=min(1.,3950/len(surface.polygons))
    modifier.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    surface.update()
    new_positions=np.array([v.co[:] for v in surface.vertices],dtype='f4')
    if len(new_positions)<100:
        raise ValueError('El cierre de hombros perdió la superficie de la camisa')
    norms=np.array([v.normal[:] for v in surface.vertices],dtype='f4')
    new_uv=np.column_stack((new_positions[:,0]*1.9+.5,new_positions[:,1]*1.9)).astype('f4')
    new_joints=np.zeros((len(new_positions),4),dtype='u1')
    new_weights=np.zeros_like(new_joints,dtype='f4')
    for i,point in enumerate(new_positions):
        distribution=shirt_skin(fit,point)
        keep=sorted(distribution.items(),key=lambda v:v[1],reverse=True)[:4]
        total=sum(amount for _,amount in keep)
        for j,(bone,amount) in enumerate(keep):
            new_joints[i,j]=fit.ids[bone]
            new_weights[i,j]=amount/total
    colors=np.ones((len(new_positions),4),dtype='f4')
    polygons=np.asarray([list(face.vertices) for face in surface.polygons],dtype='u2').ravel()
    bpy.data.objects.remove(obj,do_unlink=True)
    return {'POSITION':new_positions,'NORMAL':norms,'TEXCOORD_0':new_uv,'COLOR_0':colors,
            'JOINTS_0':new_joints,'WEIGHTS_0':new_weights},polygons


def primitive(doc, payload, model, material, fit, name):
    arrays,indices=stitched_shirt(model,fit) if name=='Ropa' else model.arrays()
    before=arrays['POSITION'].astype('f8')
    if name not in ('Cuello','Manos') and not name.startswith('Pelo_'):
        arrays['POSITION']=fit.sculpt(before,name).astype('f4')
        arrays['NORMAL']=normal_field(fit.sculpt,before,arrays['NORMAL'],name).astype('f4')
    attrs={key:add_array(doc,payload,array,{2:'VEC2',3:'VEC3',4:'VEC4'}[array.shape[1]],key)
           for key,array in arrays.items()}
    return {'attributes':attrs,'indices':add_array(doc,payload,indices,'SCALAR'),'material':material}


def tailored_surfaces(doc, payload, original, fit):
    style=fit.key
    textiles={
        'centinela':((.085,.148,.123),(.106,.089,.063)),
        'oraculo':((.126,.133,.204),(.089,.092,.141)),
        'cazador':((.138,.157,.092),(.112,.109,.070)),
    }
    cloth,legs=textiles[style.split('_')[0]]
    hair_tone={'centinela':(.070,.036,.018),'oraculo':(.027,.039,.049),'cazador':(.099,.056,.033)}
    paint={}
    for tag,rgb,rough in (
        ('cloth',cloth,.84),('trousers',legs,.89),('gear',(.104,.071,.047),.72),
        ('trim',(.158,.105,.068),.82),('hair',hair_tone[style.split('_')[0]],.61),
        ('skin',(.61,.392,.289),.63),
    ):
        # The last colon-delimited component remains the palette slot.
        suffix='cloth' if tag=='trousers' else tag
        paint[tag]=len(doc['materials'])
        doc['materials'].append({'name':f'cuerpo_{style}_{tag}:{suffix}',
            'pbrMetallicRoughness':{'baseColorFactor':[*rgb,1],'metallicFactor':0,'roughnessFactor':rough}})
    wants={'Ropa':'cloth','Ropa2':'trousers','Mangas':'cloth','Botas':'gear',
           'Brazal':'trim','Cinto_1':'trim','Cinto_2':'trim','Hombrera':'cloth'}
    face_node=next(n for n in doc['nodes'] if n['name']=='Cara_0')
    face_mesh=doc['meshes'][face_node['mesh']]
    face_points=np.concatenate([access(doc,payload,p['attributes']['POSITION']).copy()
                                for p in face_mesh['primitives']])
    # Remove the old collar stump on the face; the new tapered skin has rigged overlap.
    old_face=face_mesh['primitives'][0]
    positions=access(doc,payload,old_face['attributes']['POSITION']).copy()
    indices=access(doc,payload,old_face['indices']).reshape(-1,3).copy()
    keep=positions[indices,1].max(axis=1)>fit.bone['head'][1]+.006
    old_face['indices']=add_array(doc,payload,indices[keep].astype('u2').ravel(),'SCALAR')
    # Append the neck to the existing face node so the skin persists when Ropa is hidden.
    neck=primitive(doc,payload,plain_clothes(fit,'Cuello'),paint['skin'],fit,'Cuello')
    face_mesh['primitives'].append(neck)
    new_parts=[]
    for node in doc['nodes']:
        if 'mesh' not in node:
            continue
        name=node['name']
        mesh=doc['meshes'][node['mesh']]
        if name.startswith('Pelo_'):
            model=hair(fit,name,face_points)
            mesh['primitives']=[primitive(doc,payload,model,paint['hair'],fit,name)]
        elif name in wants:
            part=primitive(doc,payload,plain_clothes(fit,name),paint[wants[name]],fit,name)
            mesh['primitives']=[part]
            if name=='Mangas':
                mesh['primitives'].append(primitive(doc,payload,hands(fit),paint['skin'],fit,'Manos'))
        else:
            continue
        positions=np.concatenate([access(doc,payload,p['attributes']['POSITION']).copy()
                                  for p in mesh['primitives']])
        new_parts.append((name,positions))
    new_parts.append(('Cuello',access(doc,payload,neck['attributes']['POSITION']).copy()))
    return new_parts


def measures_new(sculpt,parts,new_parts):
    result={}
    for name,after in sorted(new_parts):
        initial=[before for old,before,_ in parts if old==name]
        before=np.concatenate(initial) if initial else None
        entry={}
        for key,points in (('antes',before),('despues',after)):
            if points is None:
                continue
            entry[key]={'min_xyz_mm':np.round(points.min(axis=0)*1000,2).tolist(),
                        'max_xyz_mm':np.round(points.max(axis=0)*1000,2).tolist()}
        result[name]=entry
    if new_parts:
        # Resample the visible, dressed silhouette where the outfit sits, keeping all
        # bin origins in rig space. The separate part boxes above include the neckline.
        for key,level in (('pecho',sculpt.shoulder-.067),('cintura',sculpt.hip+.14),('cadera',sculpt.hip+.013)):
            keep=('Ropa','Ropa2')
            before=np.concatenate([p for name,p,_ in parts if name in keep])
            after=np.concatenate([p for name,p in new_parts if name in keep])
            for name,p in (('antes',before),('despues',after)):
                ring=p[(np.abs(p[:,1]-level)<.057)&(np.abs(p[:,0])<.245)]
                if len(ring):
                    result.setdefault(key,{'altura_m':round(float(level),3)})[f'ancho_fondo_{name}_mm']=np.round(
                        np.ptp(ring[:,[0,2]],axis=0)*1000,2).tolist()
    return result


def remodel(key,shape,out,base=True):
    src=ROOT/'assets/models'/shape.folder/f'{key}.glb'
    doc,original=read(src)
    payload=bytearray(original)
    names,centers=bone_rest(doc,original)
    sculpt=Sculpt(shape,centers)
    parts=[]
    changed=set()
    weighted=set()
    max_delta=0.
    for node in [n for n in doc['nodes'] if 'mesh' in n and 'skin' in n]:
        name=node['name']
        if name not in BODY and not name.startswith(HEAD+('Capucha','Yelmo','Banda')):
            continue
        for primitive in doc['meshes'][node['mesh']]['primitives']:
            attrs=primitive['attributes']
            index=attrs['POSITION']
            if index in changed:
                continue
            points=access(doc,original,index).astype('f8')
            normals=access(doc,original,attrs['NORMAL']).astype('f8')
            new=sculpt(points,name)
            access(doc,payload,index)[:]=new
            access(doc,payload,attrs['NORMAL'])[:]=normal_field(sculpt,points,normals,name)
            doc['accessors'][index]['min']=new.min(axis=0).astype('f4').tolist()
            doc['accessors'][index]['max']=new.max(axis=0).astype('f4').tolist()
            max_delta=max(max_delta,float(np.linalg.norm(points-new,axis=1).max()))
            changed.add(index)
            parts.append((name,points,new))
            if name in SOFT:
                i=attrs['WEIGHTS_0']
                current=access(doc,original,i)
                updated=weights(points,access(doc,original,attrs['JOINTS_0']),current,names,centers,name)
                if np.max(np.abs(current-updated))>.0001:
                    access(doc,payload,i)[:]=updated
                    weighted.add(name)
    new_parts=tailored_surfaces(doc,payload,original,Fit(key,sculpt,names)) if base and not shape.legacy else []
    payload.extend(b'\0'*(-len(payload)%4))
    doc['buffers'][0]['byteLength']=len(payload)
    target=out/shape.folder/f'{key}.glb'
    target.parent.mkdir(parents=True,exist_ok=True)
    glb(target,doc,payload)
    metrics={'fuente':str(src.relative_to(ROOT)),'desplazamiento_escultura_max_mm':round(max_delta*1000,2),
             'mallas_con_pesos_pulidos':sorted(weighted),'secciones':sections(sculpt,parts),
             'cajas_de_mallas_nuevas':measures_new(sculpt,parts,new_parts)}
    print(key, metrics['desplazamiento_escultura_max_mm'], 'mm', sorted(weighted), flush=True)
    return target,metrics


def editable(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(path.with_suffix('.blend')),compress=True,copy=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',type=Path,default=OUT)
    parser.add_argument('--solo',choices=tuple(SHAPES))
    parser.add_argument('--sin-editables',action='store_true')
    parser.add_argument('--solo-escultura',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    args.destino.mkdir(parents=True,exist_ok=True)
    measurements={}
    for key,shape in SHAPES.items():
        if args.solo and key!=args.solo:
            continue
        candidate,data=remodel(key,shape,args.destino,not args.solo_escultura)
        if not args.sin_editables:
            editable(candidate)
        measurements[key]=data
    path=args.destino/('medidas.json' if not args.solo else f'medidas-{args.solo}.json')
    path.write_text(json.dumps({
        'ejes':'glTF X ancho, Y altura, Z fondo; secciones de las superficies jugables con ropa base',
        'modelos':measurements,
    },indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    main()
