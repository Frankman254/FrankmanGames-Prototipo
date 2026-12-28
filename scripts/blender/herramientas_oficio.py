"""Herramientas de oficio (CDX-ANIM-OFI-01, Codex). Agarre en el origen, eje +Y después de exportar.

    Blender -b --factory-startup --python scripts/blender/herramientas_oficio.py

Escribe en work/herramientas_oficio/; el juego usa assets/models/herramientas_oficio.glb.
"""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'work/herramientas_oficio'
OUT.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(ROOT/'scripts/blender'))
import fg_bicho as fb

def p(x,y,z):
    return Vector((x,-z,y))

palette={'skin':'#ab7751','cloth':'#c29c70','trim':'#73828b','hair':'#424b52','gear':'#d4bb86'}
b=fb.Bicho('Herramientas de campo',palette,{'cuerda':('#bca163',.88,0.),'corcho':('#b15540',.84,0.)})

def tube(name,points,sizes,mat,seg=10,flat=1):
    return b.tube(name,[p(*pt) for pt in points],sizes,mat,seg=seg,flat=flat,up=(0,0,1))

def ferrule(y,length,r,material='hair'):
    tube('Casquillo',[(0,y-length/2,0),(0,y+length/2,0)],[r,r*.99],material)

def handle(low,high,width):
    tube('Mango de madera tallado',[(0,low,-.006),(0,-.052,0),(0,.078,0),(0,high,.012)],
         [width*1.22,width,width*.92,width*.77],'skin',12)
    for i in range(5):
        y=-.068+i*.029
        ferrule(y,.010,width*(1.13-i*.016),'cloth')

def finish(id):
    root=bpy.data.objects.new(id,None)
    b.link(root)
    root.empty_display_size=.04
    marker=bpy.data.objects.new('Grip_'+id,None)
    b.link(marker)
    marker.parent=root
    bpy.ops.object.select_all(action='DESELECT')
    for obj in b.piezas:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=b.piezas[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=id+'_malla'
    obj.parent=root
    print(id,fb.ntris(obj),flush=True)
    b.piezas.clear()

handle(-.269,.461,.018)
ferrule(.432,.089,.037)
tube('Punta curva de hierro',[(-.213,.395,0),(-.127,.459,0),(0,.474,0),
     (.108,.463,0),(.195,.416,0)],[.003,.026,.044,.025,.003],'trim',10,.64)
tube('Arista de forja',[(-.206,.397,.005),(-.096,.475,.019),(0,.509,.019),(.10,.480,.016),(.188,.416,.005)],
     [.002,.007,.009,.007,.002],'hair',7,.56)
finish('herr_pico')

handle(-.275,.358,.020)
ferrule(.322,.087,.037)
tube('Vientre del hacha',[(0,.322,0),(.043,.326,0),(.100,.328,0),(.157,.322,0)],
     [.034,.043,.087,.093],'hair',12,.26)
tube('Filo abierto',[(.149,.233,0),(.173,.251,0),(.179,.314,0),(.171,.377,0),(.144,.412,0)],
     [.004,.016,.018,.015,.003],'trim',8,.40)
tube('Contrapeso',[(-.074,.322,0),(-.052,.322,0),(0,.325,0)],[.027,.031,.032],'trim',10,.81)
finish('herr_hacha')

handle(-.074,.125,.015)
ferrule(.109,.041,.026)
tube('Hoja de hoz',[(0,.127,0),(.035,.178,0),(.050,.231,0),(.032,.278,0),(-.043,.295,0),(-.105,.274,0)],
     [.021,.027,.034,.025,.017,.0025],'trim',9,.30)
tube('Filo interior',[(.014,.145,-.008),(.006,.197,-.009),(.013,.244,-.008),(-.028,.274,-.006),(-.102,.274,0)],
     [.004,.010,.012,.010,.0025],'gear',7,.38)
finish('herr_hoz')

tube('Caña de junco',[(0,-.239,0),(0,-.095,0),(0,.18,.006),(0,.43,.037),
                      (0,.72,.093),(0,.97,.213),(0,1.137,.366)],
     [.028,.022,.016,.012,.009,.006,.003],'skin',11)
for j,z in enumerate((.03,.24,.47,.70,.95)):
    bend=.008+.19*z*z
    tube('Atado de cáñamo',[(0,z-.009,bend),(0,z+.009,bend)],[.023-.016*z]*2,'cloth',8)
tube('Sedal',[(0,1.135,.366),(0,1.071,.383),(0,.933,.403),(0,.773,.420)],
     [.0021,.0017,.0017,.0012],'cuerda',6)
tube('Flotador',[(0,.889,.405),(0,.874,.410),(0,.850,.415),(0,.830,.417)],
     [.004,.014,.015,.004],'corcho',9)
finish('herr_cana')

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'herramientas_oficio.blend'),copy=True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'herramientas_oficio.glb'),export_format='GLB',export_animations=False,
                           export_vertex_color='ACTIVE')
