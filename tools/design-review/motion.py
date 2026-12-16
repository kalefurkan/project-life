"""Bake a single active clip per dressed Blender source for offline review."""
from pathlib import Path
import json,sys
import bpy

root=Path(__file__).resolve().parents[2]
out=root/'.local/motion'
out.mkdir(parents=True,exist_ok=True)
clips=[
 ('idle','Bekleme','job_pilot','Idle_Neutral'),
 ('walk','Yürüme','job_courier','U_Walk_Loop'),
 ('run','Koşma','qt_runner','U_Jog_Fwd_Loop'),
 ('sit','Oturma','qt_clerk','U_Sitting_Idle_Loop'),
 ('work','Çalışma','job_helmet','U_Fixing_Kneeling'),
 ('wave','Selamlama','job_chef','Wave'),
 ('eat','Elma yeme','eat','PL_eat'),
 ('drink','Çay içme','drink','PL_drink'),
]
entries=[]
for key,title,model,clip in clips:
    folder='characters' if model.startswith('qt_') else 'uniforms'
    if clip.startswith('PL_'): folder='motion'
    source=f'assets/review/{folder}/{model}.blend'
    entries.append(dict(id=key,title=title,source=source,action=clip))
    if '--' in sys.argv and key not in sys.argv[sys.argv.index('--')+1:]: continue
    bpy.ops.wm.open_mainfile(filepath=str(root/source))
    scene=bpy.context.scene
    rig,=[o for o in scene.objects if o.type=='ARMATURE']
    anim=rig.animation_data
    anim.use_nla=False
    action=bpy.data.actions[clip]
    anim.action=action
    anim.action_slot=action.slots[0]
    scene.frame_start,scene.frame_end=map(int,action.frame_range)
    scene.frame_set(scene.frame_start)
    bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),export_format='GLB',
                              export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
                              export_force_sampling=True,export_skins=True)
(out/'index.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2)+'\n')
