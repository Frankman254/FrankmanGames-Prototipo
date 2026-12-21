import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import set_iguanera as m
import bpy
from math import pi,sin,cos
for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
# The simplified geometry is used only for older non-VRoid actors. Coordinates are
# the same as the fitted Centinela gear, so the ordinary wear anchors work.
profile=[(.15,.15,1.68),(.23,.23,1.66),(.23,.23,1.69),(.15,.15,1.71),(.15,.15,1.76),(.12,.12,1.82),(.0001,.0001,1.83),(.0001,.0001,1.69)]
v=[];f=[];n=12
for rx,ry,z in profile:
    for i in range(n):a=2*pi*i/n;v.append((rx*cos(a),ry*sin(a),z))
for j in range(len(profile)):
    for i in range(n):f.append((j*n+i,j*n+(i+1)%n,((j+1)%len(profile))*n+(i+1)%n,((j+1)%len(profile))*n+i))
hat=m.mesh('obj_iguanera_head',v,f,m.FIBER);hat.data.materials.append(m.GREEN)
for p in hat.data.polygons:
    if p.index//n==3:p.material_index=1
v=[];f=[]
for i in range(5):
    t=i/4
    for j in range(5):u=(j-2)/2;v.append((u*(.115+.095*sin(pi*t*.7)),.115+.045*t+.018*(1-u*u),1.44-.48*t-.022*u*u))
for i in range(4):
    for j in range(4):a=i*5+j;f.append((a,a+5,a+6,a+1))
cape=m.mesh('obj_iguanera_back',v,f,m.GREEN)
bpy.ops.object.select_all(action='DESELECT')
for o in [hat,cape]:o.select_set(True)
bpy.context.view_layer.objects.active=hat
bpy.ops.export_scene.gltf(filepath=str(m.OUT/'respaldo.glb'),export_format='GLB',use_selection=True,export_animations=False)
