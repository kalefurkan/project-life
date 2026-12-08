# Blender: argv sonrası "giriş çıkış" çiftleri; FBX/glTF içe al, tek GLB dışa ver (animasyonlar dahil)
import bpy, sys
a = sys.argv[sys.argv.index('--')+1:]
for i in range(0, len(a), 2):
    src, dst = a[i], a[i+1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if src.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=src)
    else: bpy.ops.import_scene.gltf(filepath=src)
    for m in bpy.data.materials:  # eski FBX: saydamlık 0 gelir
        if m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED': n.inputs['Alpha'].default_value=1.0
        if hasattr(m,'surface_render_method'): m.surface_render_method='DITHERED'
        m.blend_method='OPAQUE' if hasattr(m,'blend_method') else None
    bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=True)
