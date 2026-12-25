from pathlib import Path
import bpy
out=Path(__file__).resolve().parents[2]/'work'/'zorro_lobo_skins'
for p in sorted((out/'glb').glob('*.glb')):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p))
 for im in bpy.data.images:
  if im.has_data and im.source=='FILE' and not im.packed_file:im.pack()
 bpy.ops.wm.save_as_mainfile(filepath=str(out/(p.stem+'.blend')))
