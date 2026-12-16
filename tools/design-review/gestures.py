"""Author two looping hand-to-mouth gestures on the local CC0 neighbour rig."""
from pathlib import Path
import sys, math
import bpy
from mathutils import Vector, Quaternion, Matrix
root=Path(__file__).resolve().parents[2]
sys.dont_write_bytecode=True
sys.path.insert(0,str(root/'tools/blender'))
import pl
out=root/'assets/review/motion'
out.mkdir(exist_ok=True)
def rot(axis,angle):
    return Quaternion(Vector(axis),angle)
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
def build(drink):
    bpy.ops.wm.open_mainfile(filepath=str(root/'assets/review/characters/qt_neighbor.blend'))
    pl._mats.clear()
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    scene.frame_start=0
    scene.frame_end=72
    scene.frame_set(0)
    rig=bpy.data.objects['CharacterArmature']
    bones=rig.pose.bones
    key='drink' if drink else 'eat'
    if drink:
        paper=pl.mat('Paper','f2dfba')
        sleeve=pl.mat('Sleeve','277368')
        pieces=[pl.cyl('Cup',paper,0,0,-.069,.039,.137,20,.052),
                pl.cyl('Band',sleeve,0,0,-.047,.043,.077,20,.05),
                pl.cyl('Lip',paper,0,0,.061,.055,.008,20),
                pl.cyl('Tea',pl.mat('Tea','67331f'),0,0,.069,.049,.001,20)]
    else:
        pieces=[pl.ball('Apple',pl.mat('Apple red','c34534'),0,0,0,.055,.055,.053),
                pl.cyl('Stem',pl.mat('Stem','774237'),0,0,.04,.004,.031,8),
                pl.ball('Leaf',pl.mat('Leaf','689642'),.015,0,.058,.022,.012,.006)]
    prop=pl.join('TeaCup' if drink else 'Apple',pieces)
    rig.animation_data.use_nla=False
    rig.animation_data.action=rig.animation_data.action.copy()
    rig.animation_data.action.name='PL_'+key
    action=rig.animation_data.action
    # Replace idle channels only for the reaching limb. Keep the torso's breathing loop.
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in list(bag.fcurves):
                    if '.R"' in curve.data_path and any(s in curve.data_path for s in ('Arm','Wrist','Index','Pinky','Ring','Middle','Thumb')):
                        bag.fcurves.remove(curve)
                    else:
                        for point in curve.keyframe_points:
                            point.co.x*=72/40
                        curve.update()
    upper,lower,hand=[bones[n+'.R'] for n in ('UpperArm','LowerArm','Wrist')]
    initial={b.name:b.matrix.to_quaternion() for b in (upper,lower,hand)}
    prev={}
    def pose(b,q):
        b.matrix=Matrix.Translation(b.head)@q.to_matrix().to_4x4()
        if b.name in prev and b.rotation_quaternion.dot(prev[b.name])<0:
            b.rotation_quaternion.negate()
        prev[b.name]=b.rotation_quaternion.copy()
        b.keyframe_insert(data_path='rotation_quaternion',frame=f)
        bpy.context.view_layer.update()
    def point(b,v):
        q=initial[b.name]
        pose(b,(q@Vector(Y)).rotation_difference(v)@q)
    def ramp(t):
        t=max(0,min(t,1))
        return t*t*(3-2*t)
    for f in range(73):
        scene.frame_set(f)
        t=ramp((f-6)/24)*ramp((66-f)/24)
        tilt=(.61 if drink else .19)*ramp((f-19)/16)*ramp((54-f)/16)
        center=Vector((-.146,-.401,1.162)).lerp(Vector((-.004,-.248,1.577) if drink else (-.014,-.217,1.60)),t)
        center.y-=.071*math.sin(math.pi*t)
        orient=rot(X,-tilt)@rot(Z,.23+.41*t)
        wrist=center-orient@Vector((.056,-.113,0))
        # Solve the two-link chain analytically with an outward and downward elbow pole.
        delta=wrist-upper.head
        d=delta.length
        assert abs(upper.length-lower.length)<d<upper.length+lower.length,(f,d)
        axis=delta.normalized()
        pole=Vector((-.85,-.58,-1))
        normal=(pole-axis*pole.dot(axis)).normalized()
        along=(upper.length**2-lower.length**2+d*d)/(2*d)
        elbow=upper.head+axis*along+normal*math.sqrt(upper.length**2-along**2)
        point(upper,elbow-upper.head)
        point(lower,wrist-lower.head)
        pose(hand,orient@rot(X,-math.pi/2)@initial[hand.name])
        assert (hand.head-wrist).length<.002
        for name in ('Index','Middle','Ring','Pinky'):
            for i,angle in enumerate((.12,.63,.48,.19),1):
                b=bones[f'{name}{i}.R']
                base=b.parent.matrix.to_quaternion()@b.parent.bone.matrix_local.to_quaternion().inverted()@b.bone.matrix_local.to_quaternion()
                pose(b,rot(orient@Vector(Z),angle)@base)
        thumb=bones['Thumb1.R']
        base=hand.matrix.to_quaternion()@hand.bone.matrix_local.to_quaternion().inverted()@thumb.bone.matrix_local.to_quaternion()
        pose(thumb,orient@rot(Y,.58)@rot(X,.48)@orient.inverted()@base)
        if f==0:
            prop.parent=rig
            prop.parent_type='BONE'
            prop.parent_bone=hand.name
            bpy.context.view_layer.update()
            prop.matrix_world=Matrix.Translation(center)@orient.to_matrix().to_4x4()
        bpy.context.view_layer.update()
        assert (prop.matrix_world.translation-center).length<.003
    scene.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(key+'.blend')),compress=True)
for drink in (True,False): build(drink)
