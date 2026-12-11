"""Project Life Blender helpers: scene reset, palette materials, bevelled blocks, LODs, GLB export, preview render.

Runs inside Blender (background mode or the MCP session). No add-ons needed. Every generator imports this module.
Units: metres, Y-up in glTF (Blender Z-up is converted by the exporter). Feet of every asset sit on z = 0, centred on x/y.
"""
import bpy, bmesh, math, os, random, json
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = 'METRIC'
    return s


# --- materials -------------------------------------------------------------------------------------------------
_mats = {}


def hexrgb(h):
    h = h.lstrip('#') if isinstance(h, str) else f'{h:06x}'
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # sRGB -> linear, because Principled BSDF base colour is linear.
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


def mat(name, color, rough=.8, metal=0., emit=0., alpha=1.):
    """One shared material per name. Names follow ART_BIBLE: pl_<surface>_<tone>."""
    key = name
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexrgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(color)
        b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    _mats[key] = m
    return m


# --- geometry --------------------------------------------------------------------------------------------------
def _obj(name, mesh, material, parent=None):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o


def block(name, material, x, y, z, w, d, h, bevel=0., parent=None, rz=0.):
    """Box whose base sits at (x, y, z); w along X, d along Y, h up."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=min(bevel, w / 2.2, d / 2.2, h / 2.2), segments=1, affect='EDGES')
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me, material, parent)
    o.location = (x, y, z)
    o.rotation_euler[2] = rz
    return o


def cyl(name, material, x, y, z, r, h, seg=12, r2=None, parent=None, axis='Z'):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me, material, parent)
    o.location = (x, y, z)
    if axis == 'X':
        o.rotation_euler[1] = math.pi / 2
    elif axis == 'Y':
        o.rotation_euler[0] = math.pi / 2
    for p in o.data.polygons:
        p.use_smooth = seg > 8
    return o


def ball(name, material, x, y, z, rx, ry=None, rz=None, sub=2, parent=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    bmesh.ops.scale(bm, vec=(rx, ry or rx, rz or rx), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me, material, parent)
    o.location = (x, y, z)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def prism(name, material, profile, depth, parent=None):
    """Extrude a closed 2D profile [(x, z), ...] along Y by depth (centred). Used for car bodies and roofs."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front = [bm.verts.new((px, -depth / 2, pz)) for px, pz in profile]
    back = [bm.verts.new((px, depth / 2, pz)) for px, pz in profile]
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return _obj(name, me, material, parent)


def join(name, objects):
    """Merge parts into one mesh (keeps one material slot per material) — fewer draw calls at runtime."""
    objects = [o for o in objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def ground_and_centre(o):
    """Pivot at the bottom centre (ART_BIBLE pivot rule)."""
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    shift = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    o.data.transform(Matrix.Translation(-shift))
    o.data.update()
    return (mx - mn)


def lods(o, ratios=(.5, .2)):
    """Extra LOD meshes as siblings named <name>_LOD1.. (decimated copies); LOD0 is the original."""
    out = []
    for i, r in enumerate(ratios, 1):
        c = o.copy()
        c.data = o.data.copy()
        c.name = f'{o.name}_LOD{i}'
        bpy.context.collection.objects.link(c)
        m = c.modifiers.new('decimate', 'DECIMATE')
        m.ratio = r
        bpy.context.view_layer.objects.active = c
        bpy.ops.object.modifier_apply(modifier=m.name)
        c.hide_render = True
        out.append(c)
    return out


def tris(objects):
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for o in objects:
        if o.type != 'MESH':
            continue
        e = o.evaluated_get(dg)
        n += sum(len(p.vertices) - 2 for p in e.data.polygons)
    return n


# --- output ----------------------------------------------------------------------------------------------------
def bake_ao(objects, reach=1.2, rays=16, strength=.55):
    """Ambient occlusion baked into a vertex colour (Col): corners, the foot of a wall and the underside of a ledge come out
    darker. Rays leave each vertex over its normal's hemisphere; the share that hits other geometry within `reach`
    metres darkens it. The game multiplies the colour into the material, so no texture is needed."""
    from mathutils.bvhtree import BVHTree
    meshes = [o for o in objects if o.type == 'MESH' and len(o.data.vertices)]
    if not meshes:
        return
    verts, polys = [], []
    for o in meshes:
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in o.data.vertices]
        polys += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(verts, polys, epsilon=1e-5)
    rnd = random.Random(7)
    # Cosine-weighted directions around +Z, turned onto each normal.
    dirs = []
    for i in range(rays):
        u, v = (i + .5) / rays, rnd.random()
        r, t = math.sqrt(u), 2 * math.pi * v
        dirs.append(Vector((r * math.cos(t), r * math.sin(t), math.sqrt(max(0., 1 - u)))))
    for o in meshes:
        me = o.data
        normal_m = o.matrix_world.to_3x3().inverted().transposed()
        shade = []
        for v in me.vertices:
            n = (normal_m @ v.normal).normalized()
            rot = n.to_track_quat('Z', 'Y')
            origin = o.matrix_world @ v.co + n * .01
            hit = sum(1 for d in dirs if tree.ray_cast(origin, rot @ d, reach)[0] is not None)
            shade.append(1 - strength * hit / rays)
        old = me.color_attributes.get('Col')
        if old is None:
            old = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
            for c in old.data:
                c.color = (1, 1, 1, 1)
        if old.domain == 'POINT':
            for i, c in enumerate(old.data):
                k = shade[i]; r, g, b, a = c.color; c.color = (r * k, g * k, b * k, a)
        else:
            for loop in me.loops:
                c = old.data[loop.index]; k = shade[loop.vertex_index]; r, g, b, a = c.color; c.color = (r * k, g * k, b * k, a)
        me.color_attributes.active_color = old


def export(path, objects=None, animations=False, ao=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # Static set pieces get baked ambient occlusion (§28); animated characters keep plain colours.
    if ao if ao is not None else not animations:
        bake_ao(list(objects or bpy.context.scene.objects))
    bpy.ops.object.select_all(action='DESELECT')
    for o in (objects or bpy.context.scene.objects):
        o.hide_set(False)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_animations=animations, export_yup=True, export_extras=True,
                              export_vertex_color='ACTIVE')
    return path


def save_source(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)


def preview(path, size=512, target=None):
    """Quick EEVEE thumbnail: three-quarter view like the game camera, soft sun, neutral sky."""
    s = bpy.context.scene
    objs = [o for o in s.objects if o.type == 'MESH' and not o.hide_render]
    bb = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    c = (mn + mx) / 2
    r = (mx - mn).length / 2 or 1
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = r * 2.3
    d = Vector((1, -1, .9)).normalized() * (r * 4 + 5)
    cam.location = c + d
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    s.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    s.collection.objects.link(sun)
    sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(50), 0, math.radians(35))
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.62, .68, .74, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .9
    s.world = w
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    for o in (cam, sun):
        bpy.data.objects.remove(o)


def meta(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
