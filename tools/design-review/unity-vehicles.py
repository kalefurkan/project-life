"""Export approved vehicle models (drivable and traffic) with Unity's +Z front and ground origin."""
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Color
from mathutils import Matrix

root = Path(__file__).resolve().parents[2]
project = root/'apps/unity-client'
config = json.loads((project/'Assets/StreamingAssets/World/config.json').read_text())
output = project/'Assets/Resources/Vehicles'
output.mkdir(exist_ok=True)
drivable = {'vh_'+spec['id'] for spec in config['vehicles']}
everything = sorted(path.stem for path in (root/'assets/review/vehicles').glob('vh_*.blend'))
assert drivable <= set(everything)
# `-- vh_bus vh_taxi` exports only those.
for name in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else everything):
    bpy.ops.wm.open_mainfile(filepath=str(root/'assets/review/vehicles'/(name+'.blend')))
    rotation = Matrix.Rotation(-math.pi/2, 4, 'Z')
    for obj in bpy.context.scene.objects:
        obj.matrix_world = rotation @ obj.matrix_world
    for material in bpy.data.materials:
        rgb = Color(material.diffuse_color[:3]).from_scene_linear_to_srgb()
        hex_color = ''.join(f'{round(max(0,min(1,value))*255):02x}' for value in rgb)
        material.name = f'{material.name}_{hex_color}'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.fbx(filepath=str(output/(name+'.fbx')),use_selection=True,
        axis_forward='-Z',axis_up='Y',apply_scale_options='FBX_SCALE_ALL',
        bake_anim=False,add_leaf_bones=False)
