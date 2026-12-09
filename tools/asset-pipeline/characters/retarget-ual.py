# blender -b -P retarget-ual.py -- <char.glb> <UAL.glb> <out.glb> [refclip|rest]
import bpy, sys
from mathutils import Matrix
a = sys.argv[sys.argv.index('--')+1:]
char, ual, out = a[0], a[1], a[2]
ref = a[3] if len(a) > 3 else 'A_TPose'
CLIPS = ['Idle_Talking_Loop','Sitting_Enter','Sitting_Idle_Loop','Sitting_Talking_Loop','Sitting_Exit',
 'Driving_Loop','Fixing_Kneeling','PickUp_Table','Push_Loop','Dance_Loop',
 'Jog_Fwd_Loop','Walk_Loop','Sprint_Loop','Idle_Loop']
M = {'Body':'pelvis','Hips':'pelvis','Abdomen':'spine_01','Torso':'spine_02','Chest':'spine_03',
 'Neck':'neck_01','Head':'Head','UpperLeg.L':'thigh_l','LowerLeg.L':'calf_l','Foot.L':'foot_l',
 'UpperLeg.R':'thigh_r','LowerLeg.R':'calf_r','Foot.R':'foot_r'}
for s,u in (('L','l'),('R','r')):
    M.update({f'Shoulder.{s}':f'clavicle_{u}',f'UpperArm.{s}':f'upperarm_{u}',f'LowerArm.{s}':f'lowerarm_{u}',f'Wrist.{s}':f'hand_{u}'})
# Quaternius bodies are wider than the UAL mannequin, so arms swung on the mannequin's line cut into the torso.
# Open each whole arm chain outward a little (world rotation about the forward axis).
ABDUCT = 0.1
ARM_SIDE = {}
for s_,sign in (('L',-1),('R',1)):
    for n in [f'UpperArm.{s_}',f'LowerArm.{s_}',f'Wrist.{s_}']+[f'{f}{i}.{s_}' for f in ('Index','Middle','Ring','Pinky','Thumb') for i in (1,2,3)]:
        ARM_SIDE[n]=sign
VIRTUAL_PARENT = {'Foot.L':'LowerLeg.L','Foot.R':'LowerLeg.R'}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=char)
tgt = next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
keep = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=ual)
src = next(o for o in bpy.context.scene.objects if o.type=='ARMATURE' and o not in keep)
ual_objs = [o for o in bpy.data.objects if o not in keep]
ual_actions = {x.name: x for x in bpy.data.actions if x.name in CLIPS or x.name == ref}
scene = bpy.context.scene

def src_world():
    bpy.context.view_layer.update()
    return {pb.name: src.matrix_world @ pb.matrix for pb in src.pose.bones}

def set_src(act, f):
    src.animation_data_create(); src.animation_data.action = act
    if act.slots: src.animation_data.action_slot = act.slots[0]
    scene.frame_set(int(f))

# source reference posture
if ref in ual_actions:
    set_src(ual_actions[ref], ual_actions[ref].frame_range[0]); SR = src_world()
else:
    SR = {b.name: src.matrix_world @ b.matrix_local for b in src.data.bones}
TW = tgt.matrix_world
TR = {b.name: TW @ b.matrix_local for b in tgt.data.bones}   # target rest, world
TRa = {b.name: b.matrix_local for b in tgt.data.bones}
hip_ratio = TR['Hips'].translation.z / max(SR['pelvis'].translation.z, 1e-4)
order = [b for b in tgt.data.bones]  # bones are listed parents-first
tgt.animation_data_create()

for name in CLIPS:
    act = ual_actions.get(name)
    if not act: print('MISSING', name); continue
    new = bpy.data.actions.new('U_' + name)
    tgt.animation_data.action = new
    f0, f1 = map(int, act.frame_range)
    for f in range(f0, f1 + 1):
        set_src(act, f); S = src_world()
        D = {}  # desired armature-space matrices of target
        for b in order:
            n = b.name; p = b.parent
            vp = VIRTUAL_PARENT.get(n)
            par = vp or (p.name if p else None)
            if par:
                loc = (D[par] @ (TRa[par].inverted() @ TRa[n])).translation
            else:
                loc = TRa[n].translation.copy()
            sname = M.get(n)
            if sname:
                rw = S[sname].to_3x3() @ SR[sname].to_3x3().inverted() @ TR[n].to_3x3()
                if n in ARM_SIDE: rw = Matrix.Rotation(ARM_SIDE[n]*ABDUCT, 3, 'Y') @ rw
                rot = (TW.to_3x3().inverted() @ rw).normalized()
            else:
                rot = (D[p.name].to_3x3() @ (TRa[p.name].to_3x3().inverted() @ TRa[n].to_3x3())) if p else TRa[n].to_3x3()
            if n == 'Body':
                dw = (S['pelvis'].translation - SR['pelvis'].translation) * hip_ratio
                loc = loc + TW.to_3x3().inverted() @ dw
            D[n] = Matrix.Translation(loc) @ rot.to_4x4()
        for pb in tgt.pose.bones:
            n = pb.name; b = pb.bone
            if b.parent:
                pm = D[b.parent.name]; rel = TRa[b.parent.name].inverted() @ TRa[n]
                basis = rel.inverted() @ pm.inverted() @ D[n]
            else:
                basis = TRa[n].inverted() @ D[n]
            pb.rotation_mode = 'QUATERNION'
            pb.location = basis.to_translation(); pb.rotation_quaternion = basis.to_quaternion()
            pb.keyframe_insert('location', frame=f - f0); pb.keyframe_insert('rotation_quaternion', frame=f - f0)
    print('RETARGET', name, f1 - f0 + 1)
    tgt.animation_data.action = None

for o in ual_objs: bpy.data.objects.remove(o, do_unlink=True)
for x in list(ual_actions.values()): bpy.data.actions.remove(x)
for x in list(bpy.data.actions):
    if not x.users and not x.name.startswith('U_') and x.name not in ('Idle','Idle_Neutral','Walk','Run','Wave','Interact'):
        bpy.data.actions.remove(x)
for x in bpy.data.actions: x.use_fake_user = True
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True,
    export_animation_mode='ACTIONS', export_skins=True, export_yup=True)
print('DONE', sorted(x.name for x in bpy.data.actions))
