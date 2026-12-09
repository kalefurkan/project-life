# blender -b -P simplify-furniture.py -- <in.glb> <out.glb> <target_tris>
# Hand-tuned 'low' version of a furniture GLB: runs of books become one box per run, then the rest is decimated.
import bpy, bmesh, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--')+1:]
src, out, target = a[0], a[1], int(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']

def tris():
    return sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')

# 1. Books: loose parts whose material is a cover or pages.
for o in meshes:
    names = [m.name if m else '' for m in o.data.materials]
    book_idx = {i for i, n in enumerate(names) if n.startswith(('Cover', 'Pages'))}
    if not book_idx: continue
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    seen, parts = set(), []
    for f in bm.faces:
        if f.index in seen or f.material_index not in book_idx: continue
        stack, part = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop(); part.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen: seen.add(h.index); stack.append(h)
        parts.append(part)
    # bounding box per book, then join neighbours on the same shelf into runs
    books = []
    for part in parts:
        vs = {v for f in part for v in f.verts}
        lo = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
        hi = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
        cov = max(book_idx, key=lambda i: sum(1 for f in part if f.material_index == i))
        books.append([lo, hi, cov])
    # shelf floors: cluster book bottoms (a lying book or a gold band sits a little higher than the floor)
    # shelf floors: the heights where most book pieces start (histogram peaks at least 30 cm apart)
    from collections import Counter
    hist = Counter(round(b[0].z / .02) for b in books)
    floors = []
    for k, c in hist.most_common():
        if c < 15: break
        z = k * .02
        if all(abs(z - f) > .3 for f in floors): floors.append(z - .01)
    floors.sort()
    shelf = lambda b: max(i for i, f in enumerate(floors) if f <= b[0].z + .01) if any(f <= b[0].z + .01 for f in floors) else 0
    books.sort(key=lambda b: (shelf(b), b[0].x))
    runs = []
    for b in books:
        r = runs[-1] if runs else None
        if r and r[3] == shelf(b) and b[0].x - r[1].x < .06:
            r[0] = Vector(map(min, r[0], b[0])); r[1] = Vector(map(max, r[1], b[1])); r[4].append(b[1].z - b[0].z)
        else: runs.append([b[0].copy(), b[1].copy(), b[2], shelf(b), [b[1].z - b[0].z]])
    bmesh.ops.delete(bm, geom=list({f for p in parts for f in p}), context='FACES')
    bm.to_mesh(o.data); bm.free()
    # Books go into their own object (kept out of decimation): each run is cut into ~10 cm blocks of
    # alternating cover colours, height from the run's typical book, so a shelf still reads as books.
    covers = sorted(book_idx - {i for i, n in enumerate(names) if n.startswith('Pages')}) or sorted(book_idx)
    bb = bmesh.new(); k = 0
    for lo, hi, cov, _, hs in runs:
        med = sorted(hs)[int(len(hs)*.9)]
        si = _; lo = lo.copy(); lo.z = floors[si]
        if si+1 < len(floors): med = min(med, floors[si+1] - floors[si] - .06)
        w = hi.x - lo.x; n = max(1, round(w / .18))
        for j in range(n):
            x0 = lo.x + w*j/n; x1 = lo.x + w*(j+1)/n - .004
            h = min(hi.z - lo.z, med) * (.85 + .15*((k*7) % 5)/4)
            r = bmesh.ops.create_cube(bb, size=1)
            for v in r['verts']:
                v.co = Vector((x0 if v.co.x < 0 else x1, lo.y if v.co.y < 0 else hi.y, lo.z if v.co.z < 0 else lo.z + h))
            for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = covers[k % len(covers)]
            k += 1
    me = bpy.data.meshes.new('Books')
    for m in o.data.materials: me.materials.append(m)
    bb.to_mesh(me); bb.free()
    books_obj = bpy.data.objects.new('Books', me); books_obj.matrix_world = o.matrix_world
    bpy.context.scene.collection.objects.link(books_obj)
    print('books', len(parts), '-> runs', len(runs), 'blocks', k)

# 2. Decimate what is left until the target is met.
# Flat panels first: planar dissolve removes detail without opening holes.
for o in meshes:
    m = o.modifiers.new('pl', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = .09; m.delimit = {'MATERIAL'}
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='pl')
before = tris()
fixed = sum(len(o.data.polygons)*2 for o in bpy.data.objects if o.name.startswith('Books'))
if before > target:
    ratio = (target - fixed) / (before - fixed) * .95
    for o in meshes:
        m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='dec')
print('tris', before, '->', tris())
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True)
