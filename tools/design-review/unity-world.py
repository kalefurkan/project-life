"""Export approved static world assets and their exact Unity fitting bounds."""
import bpy
import json
import sys
from pathlib import Path
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[2]
output = root/'apps/unity-client/Assets/Resources/WorldArt'
output.mkdir(parents=True, exist_ok=True)
# `-- nature roads` exports only those groups and keeps the other entries of bounds.json.
every = ('buildings','interiors','workrooms','nature','crossings','roads','evolution','landmarks')
# Street pieces keep the origin of their source (a trunk, the middle of a street) and become one mesh each.
placed = ('nature','crossings','roads','evolution')
chosen = [a for a in sys.argv[sys.argv.index('--')+1:]] if '--' in sys.argv else every
kept = json.loads((output/'bounds.json').read_text())['entries'] if chosen != every else []
entries = []
for group in chosen:
    for source in sorted((root/'assets/review'/group).glob('*.blend')):
        bpy.ops.wm.open_mainfile(filepath=str(source))
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        points = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
        low = Vector(min(p[i] for p in points) for i in range(3))
        high = Vector(max(p[i] for p in points) for i in range(3))
        center = (low+high)/2
        shift = Matrix.Identity(4) if group in placed else Matrix.Translation(Vector((-center.x,-center.y,-low.z)))
        bpy.ops.object.select_all(action='DESELECT')
        for obj in meshes:
            obj.matrix_world = shift @ obj.matrix_world
            obj.select_set(True)
        if group in placed and len(meshes) > 1:
            bpy.context.view_layer.objects.active = meshes[0]
            bpy.ops.object.convert(target='MESH')
            bpy.ops.object.join()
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
done = {e['id'] for e in entries}
entries = [e for e in kept if e['id'] not in done]+entries
(output/'bounds.json').write_text(json.dumps(dict(entries=entries),indent=2)+'\n')
