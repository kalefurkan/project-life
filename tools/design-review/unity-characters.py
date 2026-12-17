"""Export the approved people to Unity: one skinned mesh per look, the clips once per body, the two hand-held props.
Run uniforms.py with `-- --other` first: it dresses the other body in the same uniforms."""
import math,sys
from pathlib import Path
import bpy
from mathutils import Color
root=Path(__file__).resolve().parents[2]
out=root/'apps/unity-client/Assets/Resources/Characters'
out.mkdir(parents=True,exist_ok=True)
review=root/'assets/review'

def colour(material):
    base=material.node_tree and material.node_tree.nodes.get('Principled BSDF')
    value=list(material.diffuse_color[:3])
    if base:
        socket=base.inputs['Base Color'];value=list(socket.default_value[:3])
        for link in socket.links:
            if link.from_node.type=='MIX':
                for s in link.from_node.inputs:
                    if s.type=='RGBA' and not s.is_linked: value=list(s.default_value[:3])
    rgb=Color(value).from_scene_linear_to_srgb()
    return ''.join(f'{round(max(0,min(1,v))*255):02x}' for v in rgb)

def opened(path):
    bpy.ops.wm.open_mainfile(filepath=str(path))
    rig,=[o for o in bpy.data.objects if o.type=='ARMATURE']
    return rig

def joined(rig,keep=lambda o:True):
    """One mesh in the rest pose; hats and garments that hung on a bone get their whole weight on it."""
    rig.data.pose_position='REST'
    bpy.context.view_layer.update()
    parts=[]
    for o in [o for o in bpy.data.objects if o.type=='MESH']:
        if not keep(o): bpy.data.objects.remove(o,do_unlink=True);continue
        if o.parent_type=='BONE':
            bone,world=o.parent_bone,o.matrix_world.copy()
            o.parent_type='OBJECT';o.parent=rig;o.matrix_world=world
            o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)),1,'REPLACE')
            o.modifiers.new('Armature','ARMATURE').object=rig
        parts.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.hide_set(False);o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    if len(parts)>1: bpy.ops.object.join()
    body=bpy.context.view_layer.objects.active;body.name='Body';body.parent=rig
    while len(body.data.color_attributes): body.data.color_attributes.remove(body.data.color_attributes[0])
    for m in {m for m in body.data.materials if m}: m.name=f'{m.name.replace(".001","2")}_{colour(m)}'
    return body

def save(name,rig,anim):
    rig.name='CharacterArmature'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.fbx(filepath=str(out/(name+'.fbx')),use_selection=True,object_types={'ARMATURE','MESH'},
        axis_forward='-Z',axis_up='Y',apply_scale_options='FBX_SCALE_ALL',add_leaf_bones=False,
        bake_anim=anim,bake_anim_use_all_actions=anim,bake_anim_use_nla_strips=False,bake_anim_force_startend_keying=True,
        bake_anim_simplify_factor=.4)
    print('PEOPLE',name,sum(len(p.vertices)-2 for o in bpy.data.objects if o.type=='MESH' for p in o.data.polygons))

def still(rig):
    if rig.animation_data: rig.animation_data_clear()

def sex_of(rig): return 'f' if any(o.name.split('_')[0] in ('Casual','Adventurer','Formad','Soldier') and o.name.endswith('_Head') for o in bpy.data.objects) else 'm'
# The heads Casual and Adventurer exist on both bodies; the list of looks in characters.py says which body it is.
male_looks={'qt_neighbor','qt_manager','qt_grower','qt_mechanic'}
female_jobs={'job_'+k for k in ('apron','cleaner','garden','helmet','casual','medical','driver','army','fire','hotel')}
wanted=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
jobs=[(p.stem+('_m' if p.stem in male_looks else '_f'),p) for p in sorted((review/'characters').glob('*.blend'))]
for p in sorted((review/'uniforms').glob('*.blend')):
    first='_f' if p.stem in female_jobs else '_m'
    jobs+=[(p.stem+first,p),(p.stem+('_m' if first=='_f' else '_f'),root/'.local/uniforms-other'/p.name)]
for name,path in jobs:
    if wanted and name not in wanted: continue
    rig=opened(path);joined(rig);still(rig);save(name,rig,False)

for prop in ('eat','drink'):
    if wanted and prop not in wanted: continue
    rig=opened(review/f'motion/{prop}.blend')
    joined(rig,lambda o:o.parent_type=='BONE');still(rig);save('prop_'+prop,rig,False)

for sex,source in (('m','qt_neighbor'),('f','qt_student')):
    if wanted and 'clips_'+sex not in wanted: continue
    rig=opened(review/f'characters/{source}.blend')
    for prop in ('eat','drink'):
        with bpy.data.libraries.load(str(review/f'motion/{prop}.blend')) as (src,dst): dst.actions=['PL_'+prop]
    if sex=='f':   # both bodies share the bone names, not the bone lengths: only turn the bones
        for a in bpy.data.actions:
            if not a.name.startswith('PL_'): continue
            for layer in a.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for c in list(bag.fcurves):
                            if c.data_path.endswith('location'): bag.fcurves.remove(c)
    for a in bpy.data.actions: a.use_fake_user=True
    body=joined(rig);rig.data.pose_position='POSE'
    for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)
    rig.animation_data.use_nla=False
    # A clip file needs a mesh to keep the same object tree as a person, but not a whole one.
    import bmesh
    bm=bmesh.new();bm.from_mesh(body.data);bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=bm.faces[1:],context='FACES');bm.to_mesh(body.data);bm.free()
    save('clips_'+sex,rig,True)
