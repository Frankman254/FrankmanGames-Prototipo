# Ayudas para criaturas esculpidas por código (REB-17, Claude 2026-12-04).
# Método de MOD-01 y de la Falcopama v3: masas con metabolas → vóxel → suavizado → reducción
# simétrica, piezas finas como tubos, color por vértice (oclusión y bandas) que multiplica el
# material de la ranura de paleta (skin, cloth, trim, hair, gear), así `applyPalette` del juego
# tiñe sin perder el volumen. Esqueleto propio, pesos por distancia a los huesos y clips en NLA.
#
# Convenciones de la casa: mira a -Y, +Z arriba, metros, apoyo en z = 0 en el reposo.
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

V = Vector
R = math.radians
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SLOTS = ['skin', 'cloth', 'trim', 'hair', 'gear']


def ss(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def lin(c):
    """Color sRGB (hex o tupla 0–1) a lineal."""
    if isinstance(c, str):
        h = c.lstrip('#')
        c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


class Bicho:
    """Escena de un modelo: materiales, piezas, esqueleto, clips y exportación."""

    def __init__(self, nombre, colores, fijos=None, fps=30):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.scene.render.fps = fps
        self.nombre = nombre
        self.colores = colores            # ranura -> color sRGB (el del modelo sin paleta)
        self.fijos = fijos or {}          # nombre -> (color, rugosidad, emisión): no se tiñen
        self.mats = {}
        self.piezas = []
        self.actions = []
        self.rig = None
        self.body = None
        self.extras = []

    # ------------------------------------------------------------ materiales y mallas
    def link(self, ob):
        self.scene.collection.objects.link(ob)
        return ob

    def material(self, slot):
        if slot in self.mats:
            return self.mats[slot]
        m = bpy.data.materials.new(slot)
        nt = m.node_tree
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        if slot in self.fijos:
            c, rough, emit = (tuple(self.fijos[slot]) + (0.0,))[:3]
        else:
            c, rough, emit = self.colores[slot], 0.72, 0.0
        col = lin(c)
        bsdf.inputs['Roughness'].default_value = rough
        if emit:
            bsdf.inputs['Emission Color'].default_value = col + (1,)
            bsdf.inputs['Emission Strength'].default_value = emit
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs['Factor'].default_value = 1.0
        mx.inputs[6].default_value = col + (1,)
        nt.links.new(vc.outputs['Color'], mx.inputs[7])
        nt.links.new(mx.outputs[2], bsdf.inputs['Base Color'])
        self.mats[slot] = m
        return m

    def obj(self, name, verts, faces, slots, cols=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in verts], [], faces)
        me.validate()
        ob = self.link(bpy.data.objects.new(name, me))
        if isinstance(slots, str):
            slots = [slots] * len(me.polygons)
        uniq = list(dict.fromkeys(slots))
        for s in uniq:
            me.materials.append(self.material(s))
        me.polygons.foreach_set('material_index', [uniq.index(s) for s in slots])
        for p in me.polygons:
            p.use_smooth = True
        set_col(ob, np.full(len(me.vertices), 0.95) if cols is None else cols)
        self.piezas.append(ob)
        return ob

    def adopt(self, ob, slot):
        """Malla ya hecha (p. ej. esculpida): un solo material y gris claro."""
        if ob.name not in self.scene.collection.objects:
            self.link(ob)
        ob.data.materials.clear()
        ob.data.materials.append(self.material(slot))
        for p in ob.data.polygons:
            p.use_smooth = True
        set_col(ob, np.full(len(ob.data.vertices), 0.95))
        self.piezas.append(ob)
        return ob

    def tube(self, name, pts, radii, slot, seg=8, flat=1.0, up=(0, 0, 1), cols=None, caps=(True, True)):
        """Tubo por secciones. `cols`: gris por sección."""
        pts = [V(p) for p in pts]
        up = V(up)
        n = len(pts)
        verts, faces, cc = [], [], []
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            s = t.cross(up)
            if s.length < 1e-6:
                s = t.cross(V((0, 1, 0)))
            s.normalize()
            u = s.cross(t).normalized()
            r = radii[i]
            for k in range(seg):
                a = 2 * math.pi * k / seg
                verts.append(p + s * (r * math.cos(a)) + u * (r * flat * math.sin(a)))
                g = cols[i] if cols else 0.95
                cc.append(g * (0.86 + 0.14 * max(math.sin(a), 0)))
        for i in range(n - 1):
            for k in range(seg):
                a, b = i * seg + k, i * seg + (k + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        if caps[0]:
            c0 = len(verts)
            verts.append(pts[0] - (pts[1] - pts[0]).normalized() * radii[0] * 0.5)
            cc.append(cc[0])
            for k in range(seg):
                faces.append((c0, (k + 1) % seg, k))
        if caps[1]:
            c1 = len(verts)
            verts.append(pts[-1] + (pts[-1] - pts[-2]).normalized() * radii[-1] * 0.6)
            cc.append(cc[(n - 1) * seg])
            last = (n - 1) * seg
            for k in range(seg):
                faces.append((c1, last + k, last + (k + 1) % seg))
        return self.obj(name, verts, faces, slot, cc)

    def ellipsoid(self, name, c, r, slot, rot=(0, 0, 0), seg=14, rings=9, gray=0.95):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
        M = Matrix.Translation(V(c)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal(V(r)).to_4x4()
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        ob = self.link(bpy.data.objects.new(name, me))
        ob.data.materials.append(self.material(slot))
        for p in me.polygons:
            p.use_smooth = True
        co = coords(ob)
        set_col(ob, gray(co) if callable(gray) else np.full(len(co), gray))
        self.piezas.append(ob)
        return ob

    # ------------------------------------------------------------ escultura
    def esculpir(self, name, meta, slot, voxel=0.012, smooth=(0.5, 6), tris=1500, centro=True):
        """Metabolas → vóxel → suavizado → reducción simétrica → espejo (si `centro`)."""
        ob = meta.mesh(name, voxel)
        self.link(ob)
        f, it = smooth
        if it:
            mod(ob, 'SMOOTH', factor=f, iterations=it)
        if centro:
            corta_x(ob)
        n = ntris(ob)
        target = tris / (2 if centro else 1)
        if n > target:
            mod(ob, 'DECIMATE', ratio=target / n, use_collapse_triangulate=True)
        if centro:
            espejo(ob, True)
        return self.adopt(ob, slot)

    # ------------------------------------------------------------ oclusión y UV
    def oclusion(self, fuerza=0.5, alcance=0.25, por_pieza=None):
        bm_all = bmesh.new()
        for ob in self.piezas:
            tmp = bmesh.new()
            tmp.from_mesh(ob.data)
            tmp.transform(ob.matrix_world)
            me = bpy.data.meshes.new('tmp')
            tmp.to_mesh(me)
            tmp.free()
            bm_all.from_mesh(me)
            bpy.data.meshes.remove(me)
        tree = BVHTree.FromBMesh(bm_all)
        bm_all.free()
        rng = np.random.default_rng(7)
        dirs = rng.normal(size=(16, 3))
        dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
        dirs = [V(d) for d in dirs]
        for ob in self.piezas:
            co = coords(ob)
            nr = np.empty(len(ob.data.vertices) * 3, np.float32)
            ob.data.vertices.foreach_get('normal', nr)
            nr = nr.reshape(-1, 3)
            occ = np.zeros(len(co))
            for i in range(len(co)):
                p, nv = V(co[i]), V(nr[i])
                hits = 0
                for d in dirs:
                    dd = d if d.dot(nv) >= 0 else -d
                    if tree.ray_cast(p + nv * 0.004, dd, alcance)[0] is not None:
                        hits += 1
                occ[i] = hits / len(dirs)
            k = fuerza
            if por_pieza:
                for pre, f in por_pieza.items():
                    if ob.name.startswith(pre):
                        k = f
            c = get_col(ob)
            c *= (1 - k * occ)[:, None]
            set_col(ob, c)

    def uv(self):
        bpy.ops.object.select_all(action='DESELECT')
        for ob in self.piezas:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = self.piezas[0]
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=R(66), island_margin=0.01)
        bpy.ops.object.mode_set(mode='OBJECT')
        bpy.ops.object.select_all(action='DESELECT')

    # ------------------------------------------------------------ esqueleto, pesos y unión
    def esqueleto(self, bones):
        """bones: (nombre, padre, cabeza, cola). El primero es la raíz."""
        arm = bpy.data.armatures.new(f'{self.nombre}_huesos')
        self.rig = self.link(bpy.data.objects.new(f'{self.nombre}_rig', arm))
        bpy.context.view_layer.objects.active = self.rig
        bpy.ops.object.mode_set(mode='EDIT')
        for b, parent, h, t in bones:
            eb = arm.edit_bones.new(b)
            eb.head, eb.tail = h, t
            if parent:
                eb.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        for pb in self.rig.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        self.root = bones[0][0]
        self.seg = {b: (np.array(h, float), np.array(t, float)) for b, _, h, t in bones}

    def pesar(self, ob, cand, suave=0, caida=5, margen=0.04):
        """cand: hueso -> máscara por vértice (array o escalar). Peso ∝ máscara / distancia^caida."""
        co = coords(ob)
        names = list(cand)
        W = np.zeros((len(co), len(names)))
        for j, b in enumerate(names):
            a, t = self.seg[b]
            ab = t - a
            u = np.clip(((co - a) @ ab) / (ab @ ab), 0, 1)
            d = np.linalg.norm(co - (a + u[:, None] * ab), axis=1)
            m = cand[b]
            W[:, j] = (m if np.ndim(m) else np.full(len(co), float(m))) / (d + margen) ** caida
        W /= W.sum(1, keepdims=True) + 1e-12
        if suave:
            e = np.empty(len(ob.data.edges) * 2, np.int32)
            ob.data.edges.foreach_get('vertices', e)
            e = e.reshape(-1, 2)
            deg = np.bincount(e.ravel(), minlength=len(co)).astype(float)[:, None] + 1e-9
            for _ in range(suave):
                acc = np.zeros_like(W)
                np.add.at(acc, e[:, 0], W[e[:, 1]])
                np.add.at(acc, e[:, 1], W[e[:, 0]])
                W = 0.5 * W + 0.5 * acc / deg
        if W.shape[1] > 4:
            cut = -np.sort(-W, axis=1)[:, 3:4]
            W[W < cut] = 0
        W[W < 0.03] = 0
        W /= W.sum(1, keepdims=True) + 1e-12
        for j, b in enumerate(names):
            idx = np.nonzero(W[:, j])[0]
            if not len(idx):
                continue
            g = ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)
            for i in idx:
                g.add([int(i)], float(W[i, j]), 'REPLACE')

    def rigido(self, ob, bone):
        g = ob.vertex_groups.new(name=bone)
        g.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')

    def unir(self):
        bpy.ops.object.select_all(action='DESELECT')
        for o in self.piezas:
            o.select_set(True)
        bpy.context.view_layer.objects.active = self.piezas[0]
        bpy.ops.object.join()
        body = bpy.context.view_layer.objects.active
        body.name = body.data.name = self.nombre
        names = [m.name for m in body.data.materials]
        uniq = list(dict.fromkeys(names))
        idx = [uniq.index(names[p.material_index]) for p in body.data.polygons]
        body.data.materials.clear()
        for n in uniq:
            body.data.materials.append(bpy.data.materials[n])
        body.data.polygons.foreach_set('material_index', idx)
        body.parent = self.rig
        body.modifiers.new('Huesos', 'ARMATURE').object = self.rig
        self.body = body
        return body

    # ------------------------------------------------------------ clips
    def _key(self, frame, pose, off):
        for pb in self.rig.pose.bones:
            rest = pb.bone.matrix_local.to_3x3()
            r = Euler([math.radians(a) for a in pose.get(pb.name, (0, 0, 0))]).to_matrix()
            pb.rotation_quaternion = (rest.inverted() @ r @ rest).to_quaternion()
            pb.keyframe_insert('rotation_quaternion', frame=frame)
            s = pose.get('S:' + pb.name)
            if s is not None or self._escala:
                pb.scale = s if s is not None else (1, 1, 1)
                pb.keyframe_insert('scale', frame=frame)
        root = self.rig.pose.bones[self.root]
        root.location = root.bone.matrix_local.to_3x3().inverted() @ V(off)
        root.keyframe_insert('location', frame=frame)

    def _lowest(self):
        dg = bpy.context.evaluated_depsgraph_get()
        ev = self.body.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
        return float(co.reshape(-1, 3)[:, 2].min())

    def clip(self, name, keys, plant=True):
        """keys: (fotograma, pose[, desplazamiento]). pose: hueso -> grados XYZ (ejes del modelo);
        'S:hueso' -> escala. `plant`: lo más bajo de la malla toca z = 0 en cada fotograma."""
        self.rig.animation_data_clear()
        self._escala = any(k.startswith('S:') for _, p, *_ in keys for k in p)
        for frame, pose, *off in keys:
            self._key(frame, pose, off[0] if off else (0, 0, 0))
        if plant:
            root = self.rig.pose.bones[self.root]
            rest = root.bone.matrix_local.to_3x3()
            # en cada fotograma, no solo en las claves: un giro grande atraviesa el suelo entre claves
            for frame in range(keys[0][0], keys[-1][0] + 1):
                self.scene.frame_set(frame)
                lo = self._lowest()
                root.location = rest.inverted() @ (rest @ root.location + V((0, 0, -lo)))
                root.keyframe_insert('location', frame=frame)
        act = self.rig.animation_data.action
        act.name = name
        act.use_fake_user = True
        self.actions.append(act)

    # ------------------------------------------------------------ salida
    def exportar(self, glb, blend=None):
        ad = self.rig.animation_data_create()
        ad.action = None
        for act in self.actions:
            tr = ad.nla_tracks.new()
            tr.name = act.name
            tr.strips.new(act.name, int(act.frame_range[0]), act)
        for pb in self.rig.pose.bones:
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
            pb.scale = (1, 1, 1)
        self.scene.frame_set(1)
        bpy.ops.object.select_all(action='DESELECT')
        for o in [self.rig, self.body] + self.extras:
            o.select_set(True)
        bpy.context.view_layer.objects.active = self.rig
        out = os.path.join(ROOT, 'assets', 'models', glb)
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True,
                                  export_animations=True, export_animation_mode='NLA_TRACKS',
                                  export_apply=False, export_vertex_color='ACTIVE')
        tris = ntris(self.body)
        print(f'BICHO {glb}: {tris} tri, {len(self.rig.data.bones)} huesos, '
              f'{os.path.getsize(out)} bytes, materiales {[m.name for m in self.body.data.materials]}, '
              f'clips {[a.name for a in self.actions]}')
        if blend:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'arte', 'blender', blend))
        return tris


# ---------------------------------------------------------------- utilidades sueltas
def sobre(ob, pts, hund, eje=(0.0, 0.0)):
    """Pega cada punto a la cara exterior de `ob`: rayo desde fuera hacia el eje vertical."""
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())
    out = []
    for p, h in zip(pts, hund):
        d = V((p.x - eje[0], p.y - eje[1], 0.0))
        d = d.normalized() if d.length > 1e-6 else V((1, 0, 0))
        hit, n, _, _ = t.ray_cast(V((eje[0], eje[1], p.z)) + d * 4.0, -d)
        out.append(hit + n * h if hit else p)
    return out


class Meta:
    def __init__(self, name, res=0.012):
        self.mb = bpy.data.metaballs.new(name)
        self.mb.resolution = self.mb.render_resolution = res
        self.mb.threshold = 0.6
        self.obj = bpy.data.objects.new(name, self.mb)
        bpy.context.scene.collection.objects.link(self.obj)

    def ell(self, c, rx, ry, rz, rot=(0, 0, 0), neg=False):
        e = self.mb.elements.new(type='ELLIPSOID')
        e.co, e.radius, e.stiffness = V(c), 1.19, 2.0
        e.size_x, e.size_y, e.size_z = rx, ry, rz
        e.rotation = Euler(rot).to_quaternion()
        e.use_negative = neg
        return e

    def ball(self, c, r, neg=False):
        return self.ell(c, r, r, r, neg=neg)

    def mesh(self, name, voxel):
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(self.obj.evaluated_get(dg))
        bpy.data.objects.remove(self.obj)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        me.remesh_voxel_size = voxel
        me.remesh_voxel_adaptivity = 0
        with bpy.context.temp_override(object=ob, active_object=ob):
            bpy.ops.object.voxel_remesh()
        bpy.context.scene.collection.objects.unlink(ob)
        return ob


def mod(ob, kind, **kw):
    m = ob.modifiers.new(kind.lower(), kind)
    for k, v in kw.items():
        setattr(m, k, v)
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=m.name)


def ntris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def coords(ob):
    co = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get('co', co)
    return co.reshape(-1, 3).astype(float)


def set_coords(ob, co):
    ob.data.vertices.foreach_set('co', np.asarray(co, np.float32).ravel())
    ob.data.update()


def set_col(ob, c):
    me = ob.data
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = me.color_attributes['Col']
    c = np.asarray(c, float)
    if c.ndim == 1:
        c = np.stack([c, c, c], 1)
    rgba = np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1).astype(np.float32)
    me.color_attributes['Col'].data.foreach_set('color', rgba.ravel())


def get_col(ob):
    a = ob.data.color_attributes['Col']
    c = np.empty(len(a.data) * 4, np.float32)
    a.data.foreach_get('color', c)
    return c.reshape(-1, 4)[:, :3].astype(float)


def corta_x(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5,
                           plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    for v in bm.verts:
        if abs(v.co.x) < 1e-4:
            v.co.x = 0.0
    bm.to_mesh(ob.data)
    bm.free()


def espejo(ob, centro):
    """Mitad +X replicada en −X; `centro`: pieza cortada por x = 0 que se suelda."""
    m = ob.modifiers.new('Espejo', 'MIRROR')
    m.use_axis = (True, False, False)
    m.use_clip = centro
    m.use_mirror_merge = centro
    m.merge_threshold = 0.0015
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def regiones(ob, slot_de_cara, mats):
    """Asigna material por cara según su centro: slot_de_cara(centros Nx3) -> lista de ranuras."""
    me = ob.data
    cs = np.empty(len(me.polygons) * 3, np.float32)
    me.polygons.foreach_get('center', cs)
    slots = slot_de_cara(cs.reshape(-1, 3).astype(float))
    uniq = list(dict.fromkeys(slots))
    me.materials.clear()
    for s in uniq:
        me.materials.append(mats(s))
    me.polygons.foreach_set('material_index', [uniq.index(s) for s in slots])


def corta_plano(ob, co, no):
    """Corta la malla por un plano (sin borrar nada): bordes de color limpios."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5,
                           plane_co=co, plane_no=no)
    bm.to_mesh(ob.data)
    bm.free()
