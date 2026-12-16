"""Open each saved rig and check disconnected garments and missing motion tracks."""
from pathlib import Path
import bpy

files=list((Path(__file__).resolve().parents[2]/'assets/review/characters').glob('qt_*.blend'))
assert len(files)==8
for path in files:
    bpy.ops.wm.open_mainfile(filepath=str(path))
    scene=bpy.context.scene
    rig,=[o for o in scene.objects if o.type=='ARMATURE']
    parts=[o for o in scene.objects if o.type=='MESH']
    assert len(parts)==4 and all(o.find_armature()==rig for o in parts),path
    actions={s.action.name for t in rig.animation_data.nla_tracks for s in t.strips}
    actions.add(rig.animation_data.action.name)
    assert len(actions)>=16 and {'Idle_Neutral','U_Walk_Loop','U_Jog_Fwd_Loop','U_Sitting_Idle_Loop','Interact'}<=actions,path
print('Verified',len(files),'rigs')
