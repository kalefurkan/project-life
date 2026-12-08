# blender -b <master.blend> -P build-character.py -- <male|female> <out.glb>
import bpy, sys, json, os
argv = sys.argv[sys.argv.index('--')+1:]
sex, out = argv[0], argv[1]
here = os.path.dirname(os.path.abspath(__file__))
hm = json.load(open(os.path.join(here, 'hair-map.json')))
heads = {v['head'] for v in hm[sex].values()}
costume = {'male': ['Swat','SpaceSuit','King','Horse'], 'female': ['Witch','Medieval','SciFi']}[sex]
keep_clips = {'Idle','Idle_Neutral','Walk','Run','Wave','Interact'}
for o in list(bpy.data.objects):
    if o.type != 'MESH': continue
    n = o.name
    drop = n in ('Pistol','Sword') or any(n.startswith(c+'_') for c in costume) or (n.endswith('_Head') and n not in heads)
    if drop: bpy.data.objects.remove(o, do_unlink=True)
for a in list(bpy.data.actions):
    if a.name not in keep_clips: bpy.data.actions.remove(a)
# The pack's materials carry several outputs (Diffuse/Principled, EEVEE/Cycles) and the exporter misses the colour.
# Rebuild each as one Principled BSDF with the pack's base colour, fully opaque.
for m in bpy.data.materials:
    col = tuple(m.diffuse_color)
    if m.use_nodes:
        for nd in m.node_tree.nodes:
            if nd.type == 'BSDF_PRINCIPLED': col = tuple(nd.inputs['Base Color'].default_value)
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); out_n = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf.inputs['Base Color'].default_value = col; bsdf.inputs['Alpha'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.8; bsdf.inputs['Metallic'].default_value = 0.0
    nt.links.new(bsdf.outputs['BSDF'], out_n.inputs['Surface'])
arm = next(o for o in bpy.data.objects if o.type=='ARMATURE')
# Mirror modifiers must be baked in (glTF export does not always apply them).
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    for md in [md for md in o.modifiers if md.type=='MIRROR']:
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.object.modifier_apply(modifier=md.name)
if arm.animation_data: arm.animation_data.action = None
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True,
    export_animation_mode='ACTIONS', export_skins=True, export_morph=False,
    export_apply=True, export_yup=True)
print('BUILT', sex, len([o for o in bpy.data.objects if o.type=='MESH']), sorted(a.name for a in bpy.data.actions))
