"""Base humanoid on the Project Life game skeleton, with clothing layers and walk / run / sit clips.

The in-game characters come from the MakeHuman pipeline (.local/makehuman, see ART_BIBLE). This generator makes a
light stand-in body on the SAME bone names and proportions, so clothing, accessories and animation clips can be
built and tested in Blender without the MakeHuman sources. Height 1.75 m, feet on z = 0, facing -Y (glTF +Z).

Usage: blender -b -P tools/generators/humanoid.py -- '{"outfit":"casual","seed":1}' <out>
outfit: 'casual' (t-shirt + jeans) | 'worker' (high-vis overalls) | 'none'
"""
import sys, os, json, math, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import bpy, bmesh
from mathutils import Vector
import pl

# bone: (head, tail, parent) in metres — matches apps/game-client/src/art/human-body.ts `bones`
B = {
    'root': ((0, 0, 0), (0, 0, .1), None), 'hips': ((0, 0, .95), (0, 0, 1.08), 'root'),
    'spine': ((0, 0, 1.08), (0, 0, 1.25), 'hips'), 'chest': ((0, 0, 1.25), (0, 0, 1.45), 'spine'),
    'neck': ((0, 0, 1.45), (0, 0, 1.55), 'chest'), 'head': ((0, 0, 1.55), (0, 0, 1.75), 'neck'),
}
for s, x in (('L', 1), ('R', -1)):
    B[f'arm{s}'] = ((x * .19, 0, 1.43), (x * .24, 0, 1.15), 'chest')
    B[f'fore{s}'] = ((x * .24, 0, 1.15), (x * .27, -.02, .9), f'arm{s}')
    B[f'hand{s}'] = ((x * .27, -.02, .9), (x * .28, -.03, .78), f'fore{s}')
    B[f'leg{s}'] = ((x * .1, 0, .93), (x * .1, 0, .5), 'hips')
    B[f'shin{s}'] = ((x * .1, 0, .5), (x * .1, .02, .08), f'leg{s}')
    B[f'foot{s}'] = ((x * .1, .02, .08), (x * .1, -.14, .02), f'shin{s}')

# body segments: bone -> list of (radius x, radius y, shape) capsules along the bone
SEG = {'hips': (.17, .12), 'spine': (.15, .11), 'chest': (.18, .12), 'neck': (.055, .055), 'head': (.1, .115),
       'armL': (.055, .055), 'armR': (.055, .055), 'foreL': (.045, .045), 'foreR': (.045, .045), 'handL': (.04, .025), 'handR': (.04, .025),
       'legL': (.08, .085), 'legR': (.08, .085), 'shinL': (.06, .062), 'shinR': (.06, .062), 'footL': (.045, .1), 'footR': (.045, .1)}


def armature():
    a = bpy.data.armatures.new('skeleton')
    o = bpy.data.objects.new('skeleton', a)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, par) in B.items():
        e = a.edit_bones.new(n)
        e.head, e.tail = Vector(h), Vector(t)
        if par:
            e.parent = a.edit_bones[par]
            e.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def segment(name, material, bone, inflate=0., only=None):
    """A capsule-ish mesh around one bone, weighted 100% to it."""
    h, t, _ = B[bone]
    h, t = Vector(h), Vector(t)
    rx, ry = SEG[bone]
    rx, ry = rx + inflate, ry + inflate
    if bone == 'head':
        o = pl.ball(name, material, 0, -.01, 1.66, rx, ry, .125, sub=2)
    elif bone.startswith('foot'):
        o = pl.block(name, material, (h.x + t.x) / 2, -.04, 0, rx * 2, .26, .09, .03)
    else:
        L = (t - h).length
        o = pl.cyl(name, material, 0, 0, 0, 1, 1, 10)
        o.scale = (rx, ry, L + .04)
        d = (t - h).normalized()
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
        o.location = h - d * .02
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    g = o.vertex_groups.new(name=bone)
    g.add(range(len(o.data.vertices)), 1., 'REPLACE')
    return o


def skinned(name, parts, arm):
    o = pl.join(name, parts)
    o.parent = arm
    m = o.modifiers.new('skin', 'ARMATURE')
    m.object = arm
    return o


def key(arm, action, frames):
    """frames: {frame: {bone: (rx, ry, rz) degrees}} -> one action on the armature."""
    act = bpy.data.actions.new(action)
    arm.animation_data_create()
    arm.animation_data.action = act
    for f, pose in frames.items():
        for n, (x, y, z) in pose.items():
            pb = arm.pose.bones[n]
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
            pb.keyframe_insert('rotation_euler', frame=f)
        if 'lift' in pose:
            pass
    act.use_fake_user = True
    # keep it as an NLA strip so the exporter writes every clip
    tr = arm.animation_data.nla_tracks.new()
    tr.name = action
    tr.strips.new(action, 1, act)
    arm.animation_data.action = None
    return act


def gait(arm, name, swing, knee, arm_swing, length):
    """Two-step cycle (frames 1..length+1): legs swing opposite, arms counter-swing."""
    a, b = {}, {}
    h = length // 2
    a = {1: {'legL': (swing, 0, 0), 'legR': (-swing, 0, 0), 'shinL': (0, 0, 0), 'shinR': (knee, 0, 0), 'armL': (-arm_swing, 0, 0), 'armR': (arm_swing, 0, 0), 'foreL': (-arm_swing * .6, 0, 0), 'foreR': (-arm_swing * .6, 0, 0)},
         1 + h // 2: {'shinL': (knee * .5, 0, 0), 'shinR': (knee * .5, 0, 0)},
         1 + h: {'legL': (-swing, 0, 0), 'legR': (swing, 0, 0), 'shinL': (knee, 0, 0), 'shinR': (0, 0, 0), 'armL': (arm_swing, 0, 0), 'armR': (-arm_swing, 0, 0), 'foreL': (-arm_swing * .6, 0, 0), 'foreR': (-arm_swing * .6, 0, 0)},
         1 + h + h // 2: {'shinL': (knee * .5, 0, 0), 'shinR': (knee * .5, 0, 0)}}
    a[1 + length] = a[1]
    return key(arm, name, a)


def build(p):
    r = random.Random(p.get('seed', 1))
    arm = armature()
    skin = pl.mat('pl_skin_' + str(p.get('seed', 1)), r.choice(['e0b496', 'c68e6a', '8d5a3c', 'f1cdb0']), .6)
    hair = pl.mat('pl_hair', r.choice(['2b1d14', '5a3a22', '161210']), .7)
    body = [segment(f'b_{n}', skin, n) for n in SEG]
    body.append(pl.ball('hair', hair, 0, .0, 1.70, .107, .12, .08, sub=2))
    body[-1].vertex_groups.new(name='head').add(range(len(body[-1].data.vertices)), 1., 'REPLACE')
    meshes = [skinned('body', body, arm)]
    outfit = p.get('outfit', 'casual')
    if outfit != 'none':
        if outfit == 'casual':
            top, bottom, shoe = pl.mat('pl_cloth_tee', r.choice(['3f7f8f', 'c94a3a', 'e8e3d8', '4f7a5a']), 1.), pl.mat('pl_cloth_jeans', '34495e', 1.), pl.mat('pl_shoe', 'f2efe8', .6)
        else:  # profession: high-visibility overalls
            top, bottom, shoe = pl.mat('pl_cloth_hivis', 'e8b13a', .9), pl.mat('pl_cloth_overall', '2f4f7c', .95), pl.mat('pl_boot', '3a2a1c', .7)
        shirt = [segment(f'c_{n}', top, n, .012) for n in ('hips', 'spine', 'chest', 'armL', 'armR')]
        if outfit == 'worker':
            shirt += [segment(f'c_{n}', top, n, .01) for n in ('foreL', 'foreR')]
        pants = [segment(f'p_{n}', bottom, n, .014) for n in ('legL', 'legR', 'shinL', 'shinR')]
        shoes = [segment(f's_{n}', shoe, n, .012) for n in ('footL', 'footR')]
        meshes.append(skinned('top_' + outfit, shirt, arm))
        meshes.append(skinned('bottom_' + outfit, pants + shoes, arm))
    gait(arm, 'walk', 22, 30, 16, 32)
    gait(arm, 'run', 38, 70, 40, 20)
    sit = {f: {'legL': (85, 0, 0), 'legR': (85, 0, 0), 'shinL': (-85, 0, 0), 'shinR': (-85, 0, 0), 'armL': (25, 0, 0), 'armR': (25, 0, 0), 'foreL': (35, 0, 0), 'foreR': (35, 0, 0)} for f in (1, 30)}
    key(arm, 'sit', sit)
    return arm, meshes


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    params, out = json.loads(argv[0]), os.path.abspath(argv[1])
    pl.reset()
    arm, meshes = build(params)
    rel = os.path.relpath(out, os.path.join(pl.ROOT, 'assets/generated'))
    pl.save_source(os.path.join(pl.ROOT, 'assets/source', rel + '.blend'))
    bpy.ops.object.select_all(action='DESELECT')
    for o in [arm] + meshes:
        o.select_set(True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out + '.glb', export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True)
    pl.preview(os.path.join(pl.ROOT, 'assets/previews', os.path.basename(out) + '.png'))
    pl.meta(out + '.json', {'generator': 'humanoid', 'params': params, 'triangles': pl.tris(meshes), 'bones': list(B), 'clips': ['walk', 'run', 'sit']})
