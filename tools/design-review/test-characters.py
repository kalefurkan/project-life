"""Open each saved rig and check disconnected garments and missing motion tracks."""
from pathlib import Path
import bpy

files=list((Path(__file__).resolve().parents[2]/'assets/review/characters').glob('qt_*.blend'))
assert len(files)==8
import json
names=json.loads(Path(__file__).with_name('uniform-names.json').read_text())
jobs=list((files[0].parents[1]/'uniforms').glob('job_*.blend'))
assert {f.stem for f in jobs}==set(names)
files.extend(jobs)
for path in files:
    bpy.ops.wm.open_mainfile(filepath=str(path))
    scene=bpy.context.scene
    rig,=[o for o in scene.objects if o.type=='ARMATURE']
    parts=[o for o in scene.objects if o.type=='MESH']
    extras=[o for o in parts if o.parent_type=='BONE']
    for item in extras:
        assert item.parent==rig and item.parent_bone in rig.pose.bones,path
    parts=[o for o in parts if o not in extras]
    assert len(parts)==4 and all(o.find_armature()==rig for o in parts),path
    actions={s.action.name for t in rig.animation_data.nla_tracks for s in t.strips}
    actions.add(rig.animation_data.action.name)
    assert len(actions)>=16 and {'Idle_Neutral','U_Walk_Loop','U_Jog_Fwd_Loop','U_Sitting_Idle_Loop','Interact'}<=actions,path
print('Verified',len(files),'rigs')
