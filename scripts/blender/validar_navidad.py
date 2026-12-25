"""Se ejecuta sobre el GLB recién abierto en un Blender limpio."""
import json
import math
from pathlib import Path
import struct
import bpy

ROOT=Path(__file__).resolve().parents[2]/'assets/models'
limits={
    "arbol_navidad":(9000,8.6,8.6,12.35),
    "nacimiento":(7000,8.9,5.5,5.45),
    "casita_nevada_a":(4500,7.8,6.9,5.53),"casita_nevada_b":(4500,7.8,6.9,4.94),"casita_nevada_c":(4500,7.8,6.9,5.53),
    "farol_navidad":(900,.50,1.195,3.46),
    "guirnalda":(500,6,.03,.94),
    "muneco_nieve":(1800,2.018,1.24,2.36),
    "banca_nevada":(500,1.8,.56,.975),
    "regalo_a":(260,.82,.82,.9696),"regalo_b":(260,.62,.62,1.1297),"regalo_c":(260,1.02,.72,.5997),
    "pino_nevado":(700,3.5,3.5,5.5),"pino_nevado_lejos":(120,3.5,3.5,5.5),
}
lit_to_mesh={
    "nav_luz_roja":{"arbol_navidad"},"nav_luz_ambar":{"arbol_navidad"},"nav_luz_azul":{"arbol_navidad"},
    "nav_luz_verde":{"arbol_navidad"},"nav_ventana":{"casita_nevada_a","casita_nevada_b","casita_nevada_c"},
    "nav_papel_rojo":{"farol_navidad"},"nav_papel_ambar":{"farol_navidad"},
}
raw=(ROOT/'navidad.glb').read_bytes()
assert len(raw)<6_000_000
size=struct.unpack_from("<I",raw,12)[0];gltf=json.loads(raw[20:20+size])
assert set(limits)=={node["name"] for node in gltf["nodes"]}
assert not gltf.get("skins") and not gltf.get("animations")
assert not any(key in node for node in gltf["nodes"] for key in ('matrix','scale','translation','rotation','children'))
assert len(gltf['images'])==3
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'navidad.glb'))
assert all(tuple(im.size)==(2048,2048) for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result')
assert all(obj.type=='MESH' for obj in bpy.context.scene.objects)
usage={}
for m in bpy.data.materials:
    if m.name.startswith("nav_"):
        usage[m.name]=set()
assert len(usage)<=22
total=0
for obj in sorted(bpy.context.scene.objects,key=lambda ob:ob.name):
    cap,*dims=limits[obj.name]
    obj.data.calc_loop_triangles();tris=len(obj.data.loop_triangles)
    assert tris<=cap,(obj.name,tris,cap)
    assert all(math.isclose(obj.dimensions[i],v,rel_tol=.05) for i,v in enumerate(dims)),(obj.name,tuple(obj.dimensions),dims)
    assert max(abs(v) for v in obj.location)<.0001
    count=len(obj.data.materials)
    assert count<=(9 if obj.name=="arbol_navidad" else 1 if obj.name.startswith('pino_') else 6)
    for material in obj.data.materials:usage[material.name].add(obj.name)
    zmin=min(v.co.z for v in obj.data.vertices)
    if obj.name=='guirnalda':
        assert abs(min(v.co.x for v in obj.data.vertices))<.001
        center=min(obj.data.vertices,key=lambda v:abs(v.co.x-3)+abs(v.co.z-2.45))
        assert abs(center.co.z-2.45)<.02
    else:
        assert abs(zmin)<.02,(obj.name,zmin)
    print(f"{obj.name}: {tris}/{cap} tríangulos, {count} materiales, {tuple(round(v,3) for v in obj.dimensions)} m")
    total+=tris
assert all(usage.get(mat)==meshes for mat,meshes in lit_to_mesh.items()),usage
print(f"OK: 14 mallas; {total} triángulos; {len(raw)/1e6:.2f} MB; {len(usage)} materiales, 3 imágenes de atlas 2048².")

# Captura desde la escena recién importada, sin el archivo editable ni los nodos de Blender originales.
from mathutils import Vector
scene=bpy.context.scene
placements={"arbol_navidad":(1.3,1.85,0),"nacimiento":(-1.1,-4.2,0),
            "casita_nevada_a":(-7.8,2.0,0),"casita_nevada_b":(9.0,2.0,0),
            "casita_nevada_c":(-1.3,9.9,0),"farol_navidad":(-5.0,-3.6,0),
            "guirnalda":(-5.5,-8,0),"muneco_nieve":(4.7,-4.8,0),"banca_nevada":(5.5,-6.5,0),
            "regalo_a":(2.8,.45,0),"regalo_b":(3.18,-.40,0),"regalo_c":(4.2,-.57,0),
            "pino_nevado":(10.3,7.6,0),"pino_nevado_lejos":(-10.5,7.8,0)}
for obj in scene.objects:
    obj.location=placements[obj.name]
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,1,-.091))
ground=bpy.context.object;ground.scale=(28,24,.16)
snow=bpy.data.materials.new('Suelo de verificación')
snow.diffuse_color=(.75,.77,.74,1);ground.data.materials.append(snow)
world=bpy.data.worlds.new('Cielo de verificación');world.use_nodes=True
bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.52,.67,.86,1);bg.inputs[1].default_value=.51
scene.world=world
sun_data=bpy.data.lights.new('Sol','SUN');sun_data.energy=2.1;sun_data.color=(1,.90,.81);sun_data.angle=.315
sun=bpy.data.objects.new('Sol',sun_data);scene.collection.objects.link(sun)
sun.rotation_euler=Vector((.39,.52,-1)).to_track_quat('-Z','Y').to_euler()
cam_data=bpy.data.cameras.new('Cámara');cam_data.type='ORTHO';cam_data.ortho_scale=31.5
cam=bpy.data.objects.new('Cámara',cam_data);scene.collection.objects.link(cam);scene.camera=cam
cam.location=(17,-24,26);cam.rotation_euler=(Vector((.5,1.1,2.72))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.engine='CYCLES';scene.cycles.samples=9;scene.cycles.use_denoising=True
scene.render.resolution_x=1040;scene.render.resolution_y=880
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(ROOT.parents[1]/'work/navidad/GLB_reabierto.png')
bpy.ops.render.render(write_still=True)
print("Captura del GLB reabierto: work/navidad/GLB_reabierto.png")
