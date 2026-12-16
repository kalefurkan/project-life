"""Export approved static world assets and their exact Unity fitting bounds."""
import bpy
import json
from pathlib import Path
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[2]
output = root/'apps/unity-client/Assets/Resources/WorldArt'
output.mkdir(parents=True, exist_ok=True)
entries = []
for group in ('buildings','interiors','workrooms'):
    for source in sorted((root/'assets/review'/group).glob('*.blend')):
        bpy.ops.wm.open_mainfile(filepath=str(source))
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        points = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
        low = Vector(min(p[i] for p in points) for i in range(3))
        high = Vector(max(p[i] for p in points) for i in range(3))
        center = (low+high)/2
        shift = Matrix.Translation(Vector((-center.x,-center.y,-low.z)))
        bpy.ops.object.select_all(action='DESELECT')
        for obj in meshes:
            obj.matrix_world = shift @ obj.matrix_world
            obj.select_set(True)
        for material in bpy.data.materials:
            shader = material.node_tree.nodes.get('Principled BSDF') if material.node_tree else None
            if shader:
                color = shader.inputs['Base Color'].default_value
                material.diffuse_color = color
                rgb = color[:3]
                srgb = [12.92*c if c <= .0031308 else 1.055*c**(1/2.4)-.055 for c in rgb]
                material.name += '_' + ''.join(f'{round(max(0,min(1,c))*255):02x}' for c in srgb)
        bpy.ops.export_scene.fbx(filepath=str(output/(source.stem+'.fbx')),use_selection=True,
            axis_forward='-Z',axis_up='Y',apply_scale_options='FBX_SCALE_ALL',bake_anim=False)
        extent = high-low
        entries.append(dict(id=source.stem,w=extent.x,h=extent.z,d=extent.y))
(output/'bounds.json').write_text(json.dumps(dict(entries=entries),indent=2)+'\n')
