import bpy,json
from pathlib import Path
out=Path(__file__).resolve().parents[2]/'work'/'cripta_humanos';root=Path(__file__).resolve().parents[2]
for _sub in ['mallas']: (out/_sub).mkdir(parents=True,exist_ok=True)
data={}
for identity in ['personaje','cripta_rata','cripta_guardian','cripta_bruto']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(root/'assets/models'/(identity+'.glb')))
 arm=next(x for x in bpy.context.scene.objects if x.type=='ARMATURE')
 bones=[]
 for bone in arm.data.bones:
  h=arm.matrix_world@bone.head_local;t=arm.matrix_world@bone.tail_local
  bones.append([bone.name,bone.parent.name if bone.parent else None,list(h),list(t)])
 print(identity,arm.name,*[(name,tuple(round(i,3) for i in h)) for name,_,h,_ in bones],sep='\n')
 data[identity]=bones
(out/'rigs.json').write_text(json.dumps(data,indent=2))
