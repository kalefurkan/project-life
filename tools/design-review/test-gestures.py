"""Verify the saved hand path, object grip, mouth contact and return to rest."""
from pathlib import Path
import bpy
from mathutils import Vector
folder=Path(__file__).resolve().parents[2]/'assets/review/motion'
for key,prop in [('drink','TeaCup'),('eat','Apple')]:
    bpy.ops.wm.open_mainfile(filepath=str(folder/(key+'.blend')))
    scene=bpy.context.scene
    rig=bpy.data.objects['CharacterArmature']
    item=bpy.data.objects[prop]
    assert item.parent==rig and item.parent_bone=='Wrist.R'
    assert rig.animation_data.action.name=='PL_'+key
    assert scene.frame_end==72 and scene.render.fps==24
    points=[]
    for frame in range(73):
        scene.frame_set(frame)
        p=item.matrix_world.translation.copy()
        wrist=rig.matrix_world@rig.pose.bones['Wrist.R'].head
        assert .123<(p-wrist).length<.129
        if points: assert (points[-1]-p).length<.04
        points.append(p)
    assert (points[0]-points[-1]).length<.002
    assert points[36].z-points[0].z>.39
    scene.frame_set(36)
    mouth=rig.matrix_world@rig.pose.bones['Head'].head+Vector((0,-.112,.026))
    if key=='drink':
        local=item.matrix_world.inverted()@mouth
        local.z=0
        contact=item.matrix_world@(local.normalized()*.054+Vector((0,0,.069)))
    else:
        contact=points[36]+Vector((0,.055,0))
    assert (contact-mouth).length<.03,(key,contact,mouth)
    print(key,'verified')
