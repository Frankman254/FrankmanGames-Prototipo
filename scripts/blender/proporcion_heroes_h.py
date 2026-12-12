"""CDX-PJ-10 · cara, cuello y silueta de los tres héroes masculinos.

Blender -b --factory-startup --python scripts/blender/proporcion_heroes_h.py
"""
import argparse
import json
import sys
from pathlib import Path

import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from personajes_pulidos import ROOT, access, add_array, editable, glb, normal_field, smooth
from diablica_espejo import NOMBRES
from validar_muelle_iguanera import read

OUT=ROOT/'work/codex-cdxpj10'
BASE=ROOT/'assets/models/heroes_h'
SETS=ROOT/'assets/models/sets/diablica_espeja'
PREVIEW=ROOT/'work/codex-cdxpj09/vestidos'
HEROES=('centinela','oraculo','cazador')
HEAD_PARTS=('Cara_','Ojos','Ceja_','Pelo_','Barba','Banda','Yelmo','Capucha')
TUNIC=('Ropa','obj_diablica_espeja_chest','obj_diablica_espeja_chest__costuras',
       'obj_diablica_espeja_amulet')
HAT='obj_diablica_espeja_head'


def matrices(doc,buffer):
    skin=doc['skins'][0]
    joints=skin['joints']
    raw=access(doc,buffer,skin['inverseBindMatrices'])
    bind=np.linalg.inv(raw.reshape(-1,4,4).transpose(0,2,1).astype('f8'))
    return joints,dict(zip(joints,bind))


class Shape:
    def __init__(self,head,neck,shoulder,chin,crown,floor,width):
        self.head=head
        self.neck=neck
        self.shoulder=shoulder
        axis=head-neck
        self.shift=axis*(.060/np.linalg.norm(axis)-1)
        # Measure actual skin from chin to crown; hair volume is independent.
        self.scale_y=(head[1]+self.shift[1]-floor)/(6.80*(crown-chin)-(crown-head[1]))
        self.scale=np.array((width,self.scale_y,1.19))
        self.chin=chin
        self.crown=crown
        self.floor=floor

    def __call__(self,points,part):
        x,y,z=points.T
        if part.startswith(HEAD_PARTS) or part==HAT:
            if part==HAT:
                high=smooth(self.head[1]-.08,self.head[1]+.065,y)
                # The crown follows the skull and its hanging ribbons keep their length.
                offset=(points-self.head)*(self.scale-1)
                offset[:,1]=np.maximum(y-self.head[1],0)*(self.scale_y-1)+np.minimum(y-self.head[1],0)*.065
                return points+offset*high[:,None]+self.shift
            influence=smooth(self.neck[1]-.013,self.head[1]+.015,y)
            result=points+((points-self.head)*(self.scale-1)+self.shift)*influence[:,None]
            if part.startswith('Cara_'):
                nape=np.exp(-((y-self.head[1]+.026)/.034)**2)*smooth(.026,.075,-z)
                result[:,2]+=.006*nape
            return result
        # Ease the deltoid bulge and preserve torso mass. Fade well before
        # the forearm, collar and waist, to keep those contacts in place.
        value=points.copy()
        top=np.exp(-((y-self.shoulder)/.127)**2)
        side=smooth(.137,.245,np.abs(x))*(1-smooth(.268,.430,np.abs(x)))
        value[:,0]*=1-.043*top*side
        chest=np.exp(-((y-(self.shoulder-.119))/.115)**2)*(1-smooth(.108,.218,np.abs(x)))
        value[:,2]+=.008*chest*smooth(.032,.106,z)
        collar=smooth(self.neck[1]+.007,self.neck[1]+.042,y)*(1-smooth(.040,.084,np.abs(x)))
        value[:,1]+=.008*collar
        return value

    def measure(self):
        y=self(np.array([[0,self.chin,0],[0,self.crown,0]]),'Cara_0')[:,1]
        return {'cuello_antes_mm':round(np.linalg.norm(self.head-self.neck)*1000,2),
                'cuello_después_mm':round(np.linalg.norm(self.head+self.shift-self.neck)*1000,2),
                'altura_en_cabezas_antes':round(float((self.crown-self.floor)/(self.crown-self.chin)),3),
                'altura_en_cabezas_después':round((y[1]-self.floor)/(y[1]-y[0]),3),
                'altura_cabeza_mm':round((y[1]-y[0])*1000,2)}


def primitive(doc,name):
    node=next(n for n in doc['nodes'] if n['name']==name)
    return doc['meshes'][node['mesh']]['primitives'][0]


def analyze(doc,buffer,width):
    _,bind=matrices(doc,buffer)
    points={doc['nodes'][j]['name']:v[:3,3] for j,v in bind.items()}
    face=primitive(doc,'Cara_0')
    use=np.unique(access(doc,buffer,face['indices']))
    vertices=access(doc,buffer,face['attributes']['POSITION'])[use]
    x,y,z=vertices.T
    chin=y[(np.abs(x)<.055)&(z>.032)].min()
    crown=y.max()
    boots=primitive(doc,'Botas')
    floor=access(doc,buffer,boots['attributes']['POSITION'])[:,1].min()
    return Shape(points['head'],points['neck'],points['upperArmL'][1],chin,crown,floor,width)


def retarget(doc,original,buffer,shape):
    joints,bind=matrices(doc,original)
    by_name={node['name']:i for i,node in enumerate(doc['nodes'])}
    head=by_name['head']
    ancestors={c:j for j,node in enumerate(doc['nodes']) for c in node.get('children',[])}
    shifts={head:shape.shift}
    stack=list(doc['nodes'][head].get('children',[]))
    while stack:
        j=stack.pop()
        old_center=bind[j][:3,3]
        new_center=shape(old_center[None,:],HAT)[0]
        shifts[j]=new_center-old_center
        stack.extend(doc['nodes'][j].get('children',[]))
    local={}
    rows=access(doc,buffer,doc['skins'][0]['inverseBindMatrices'])
    for joint,shift in shifts.items():
        parent=ancestors[joint]
        old=shift-shifts.get(parent,0)
        delta=np.linalg.solve(bind[parent][:3,:3],old)
        local[joint]=delta
        node=doc['nodes'][joint]
        node['translation']=(np.array(node.get('translation',(0,0,0)))+delta).tolist()
        adjusted=bind[joint].copy()
        adjusted[:3,3]+=shift
        rows[joints.index(joint)]=np.linalg.inv(adjusted).T.ravel()
    del rows

    for animation in doc.get('animations',()):
        for channel in animation['channels']:
            target=channel['target']
            joint=target['node']
            if joint not in local or target['path']!='translation':
                continue
            source=animation['samplers'][channel['sampler']]
            vectors=access(doc,original,source['output']).copy()
            # With cubic interpolation glTF stores incoming and outgoing tangents
            # around each sample. They are vectors and must not be shifted.
            if source.get('interpolation')=='CUBICSPLINE':
                vectors[1::3]+=local[joint]
            else:
                vectors+=local[joint]
            output=add_array(doc,buffer,vectors,'VEC3')
            doc['bufferViews'][-1].pop('target')
            channel['sampler']=len(animation['samplers'])
            animation['samplers'].append({**source,'output':output})
        needed=sorted({ch['sampler'] for ch in animation['channels']})
        animation['samplers']=[animation['samplers'][i] for i in needed]
        mapping={i:j for j,i in enumerate(needed)}
        for channel in animation['channels']:
            channel['sampler']=mapping[channel['sampler']]


def adjust(source,destination,shape):
    doc,original=read(source)
    buffer=bytearray(original)
    retarget(doc,original,buffer,shape)
    touched=set()
    for node in doc['nodes']:
        label=node['name']
        if 'mesh' not in node or not (label.startswith(HEAD_PARTS) or label in (*TUNIC,HAT)):
            continue
        for p in doc['meshes'][node['mesh']]['primitives']:
            a=p['attributes']
            index=a['POSITION']
            if index in touched:
                continue
            touched.add(index)
            pos=access(doc,original,index).astype('f8')
            normals=access(doc,original,a['NORMAL']).astype('f8')
            deform=shape
            if label==HAT:
                uv=access(doc,original,a['TEXCOORD_0'])
                palette=np.clip((uv[:,0]*8).astype(int),0,7)+8*np.clip(((1-uv[:,1])*8).astype(int),0,7)
                ribbons=[i for i,n in enumerate(NOMBRES) if n.startswith('cinta_') or n=='menta']
                left=(pos[:,0]<-.07)&np.isin(palette,ribbons)
                if np.any(left):
                    anchor=float(pos[left,1].max())

                    def deform(points,part):
                        result=shape(points,part)
                        root=left*smooth(anchor-.123,anchor-.018,points[:,1])
                        result+=root[:,None]*np.array((.032,.021,.023))
                        return result
            points=deform(pos,label).astype('f4')
            access(doc,buffer,index)[:]=points
            access(doc,buffer,a['NORMAL'])[:]=normal_field(deform,pos,normals,label)
            doc['accessors'][index].update(min=points.min(axis=0).tolist(),max=points.max(axis=0).tolist())
    doc['buffers'][0]['byteLength']=len(buffer)
    glb(destination,doc,buffer)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',type=Path,default=OUT)
    parser.add_argument('--equipo',type=Path,default=SETS)
    parser.add_argument('--sin-editables',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    report={}
    for key,width in zip(HEROES,(1.23,1.21,1.24)):
        filename=f'{key}.glb'
        shape=analyze(*read(BASE/filename),width)
        report[key]=shape.measure()
        gear=args.equipo/filename
        if not gear.is_file():
            gear=args.equipo/f'{key}-piezas.glb'
        for folder,source in (('heroes_h',BASE/filename),('diablica_espeja',gear),('vestidos',PREVIEW/filename)):
            if folder=='vestidos' and not source.is_file():
                continue
            target=args.destino/folder/filename
            target.parent.mkdir(parents=True,exist_ok=True)
            adjust(source,target,shape)
            if not args.sin_editables:
                editable(target)
    (args.destino/'medidas.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    main()
