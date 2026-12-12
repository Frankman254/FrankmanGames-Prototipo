"""CDX-PJ-09. Ajusta la campana y sus pesos sobre el set vigente.

Blender -b --factory-startup --python scripts/blender/ajustar_campana_diablica.py
"""
import argparse
import json
import sys
from pathlib import Path

import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from personajes_pulidos import ROOT, access, bone_rest, glb, normal_field, smooth
from validar_muelle_iguanera import read
from validar_ajuste_diablica_espeja import KEYS

OUT=ROOT/'work/codex-cdxpj09'
SETS=ROOT/'assets/models/sets/diablica_espeja'
EDITABLES=ROOT/'arte/blender/diablica_espeja_set'
PREVIEWS=ROOT/'work/codex-cdxpj04/vestidos'
SKIRT='obj_diablica_espeja_waist'
PANELS=('de_alza_delanteraL_1','de_alza_delanteraR_1','de_alza_trasera_1')
CHAIN=('hips','de_falda_1','de_falda_2','de_falda_3')


class Campana:
    def __init__(self,waist,height,depth_center):
        self.waist=waist
        self.height=height
        self.depth_center=depth_center

    def level(self,points):
        return (self.waist-points[:,1])/self.height

    def shape(self,points):
        new=points.copy()
        t=self.level(points)
        # Leave the belt at its fitted width and open the middle and lower gores.
        new[:,0]*=1+.302*smooth(.400,.683,t)
        flare=1+.31*smooth(.41,.745,t)
        new[:,0]*=flare
        new[:,2]=self.depth_center+(new[:,2]-self.depth_center)*flare
        new[:,1]+=.105*smooth(.45,.98,t)
        # The rear hem rises above the trailing toe. It keeps the same footprint
        # as the front hem, so clearance does not pull the bell into an oval.
        rear=smooth(.12,.41,self.depth_center-new[:,2])
        new[:,1]+=.095*rear*smooth(.41,.78,t)
        return new

    def weights(self,points,joints,weights,names):
        result=np.zeros((len(points),len(names)),dtype='f8')
        t=self.level(points)
        # Keep the knee release in the upper petal layer; the lower bell travels
        # with the hips and the delayed chain, without the panel translations.
        panel_keep=.90*(1-smooth(.35,.67,t))
        for name in PANELS:
            j=names.index(name)
            result[:,j]=np.sum(np.where(joints==j,weights,0),axis=1)*panel_keep
        shift=np.clip(np.interp(t,(.018,.163,.53,.89),(0,1,2,3)),0,3)
        start=np.minimum(np.floor(shift).astype(int),2)
        blend=smooth(0.,1.,shift-start)
        common=1-result.sum(axis=1)
        chain=np.array([names.index(n) for n in CHAIN])
        rows=np.arange(len(points))
        result[rows,chain[start]]=common*(1-blend)
        result[rows,chain[start+1]]=common*blend
        selected=np.argsort(-result,axis=1)[:,:4]
        values=np.take_along_axis(result,selected,axis=1)
        return selected.astype(joints.dtype), (values/values.sum(axis=1)[:,None]).astype(weights.dtype)


def update(source,target):
    doc,original=read(source)
    payload=bytearray(original)
    names,centers=bone_rest(doc,original)
    waist=centers['de_falda_1'][1]
    height=(waist-centers['de_falda_2'][1])/.30
    skirt=Campana(waist,height,centers['de_falda_1'][2])
    node=next(n for n in doc['nodes'] if n['name']==SKIRT)
    weights_by_bone={}
    measure={}
    for primitive in doc['meshes'][node['mesh']]['primitives']:
        attrs=primitive['attributes']
        pos=access(doc,original,attrs['POSITION']).astype('f8')
        norm=access(doc,original,attrs['NORMAL']).astype('f8')
        source_joints=access(doc,original,attrs['JOINTS_0'])
        source_weights=access(doc,original,attrs['WEIGHTS_0'])
        changed=skirt.shape(pos)
        joints,weights=skirt.weights(pos,source_joints,source_weights,names)
        for label,values in (('POSITION',changed),('JOINTS_0',joints),('WEIGHTS_0',weights),
                             ('NORMAL',normal_field(lambda p,_:skirt.shape(p),pos,norm,SKIRT))):
            access(doc,payload,attrs[label])[:]=values
        entry=doc['accessors'][attrs['POSITION']]
        entry['min']=changed.min(axis=0).astype('f4').tolist()
        entry['max']=changed.max(axis=0).astype('f4').tolist()
        measure['diámetros_antes_mm']=np.round(np.ptp(pos[:,[0,2]],axis=0)*1000,2).tolist()
        measure['diámetros_después_mm']=np.round(np.ptp(changed[:,[0,2]],axis=0)*1000,2).tolist()
        for name in names:
            j=names.index(name)
            peak=float(np.max(np.where(source_joints==j,source_weights,0)))
            if peak>.0001:
                weights_by_bone[name]=round(peak,3)
    measure['pesos_originales_máximos']=weights_by_bone
    glb(target,doc,payload)
    return measure


def editable(key,output):
    # Preserve the rest of the dressed scene and the saved pose in the artist's file.
    bpy.ops.wm.open_mainfile(filepath=str(EDITABLES/f'{key}.blend'))
    old=bpy.data.objects[SKIRT]
    original_objects=set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(output/f'{key}-piezas.glb'),merge_vertices=False)
    imported=set(bpy.context.scene.objects)-original_objects
    updated=next(o for o in imported if o.type=='MESH' and o.name.startswith(SKIRT))
    groups=[g.name for g in updated.vertex_groups]
    old.vertex_groups.clear()
    for name in groups:
        old.vertex_groups.new(name=name)
    old.data=updated.data
    for obj in imported:
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(output/f'{key}.blend'),compress=True,copy=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',type=Path,default=OUT)
    parser.add_argument('--solo',choices=KEYS)
    opts=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    output=opts.destino
    output.mkdir(parents=True,exist_ok=True)
    report={}
    for key in (opts.solo,) if opts.solo else KEYS:
        report[key]=update(SETS/f'{key}.glb',output/f'{key}-piezas.glb')
        if (PREVIEWS/f'{key}.glb').is_file():
            previews=output/'vestidos'
            previews.mkdir(exist_ok=True)
            update(PREVIEWS/f'{key}.glb',previews/f'{key}.glb')
        editable(key,output)
    (output/'medidas.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    main()
