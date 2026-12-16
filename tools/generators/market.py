"""One Çınar Market, front at Blender -Y. Keep all levels on the same foundation."""
import sys, json, math
from pathlib import Path
import bpy
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'blender'))
import pl

params = json.loads(sys.argv[-2])
out = Path(sys.argv[-1])
assert params == dict(w=9, d=7, h=4)
root = out.parents[3]
pl.reset()
bpy.context.preferences.filepaths.save_version=0
palette = dict(wall='eab45f', cream='ffe3a4', frame='116c63', roof='488d91',
               sign='0d635a', glass='86b4cc', light='f4f1ea', wood='5a3a28',
               apple='c0503f', stone='8b8a85', metal='b7c0c4', leaf='488d91')
materials = {k: pl.mat(k+'_'+v,v) for k,v in palette.items()}

def build(level):
    parts = []
    def box(m,x,y,z,w,d,h,angle=0):
        o = pl.block(m,materials[m],x,y,z-h/2,w,d,h)
        o.rotation_euler.x = angle
        parts.append(o)
        return o
    box('wall',0,.06,1.85,8.86,6.74,3.7)
    box('stone',0,.06,.14,8.94,6.8,.28)
    box('roof',0,0,3.76,9,7,.28)
    for y in (-3.42,3.42):
        box('frame',0,y,3.94,9,.16,.12)
    for x in (-4.42,4.42):
        box('frame',x,0,3.94,.16,6.68,.12)
    box('cream',0,0,3.56,8.98,6.96,.12)
    box('sign',0,-3.4,3.07,8.84,.17,.83)
    box('frame',0,-3.39,1.15,1.94,.2,2.30)
    for side in (-1,1):
        box('glass',side*.439,-3.5,1.13,.822,.04,2.14)
        box('cream',side*.439,-3.54,.83,.82,.04,.085)
        box('wood',side*.103,-3.59,1.09,.045,.09,.44)
        x = side*2.62
        box('frame',x,-3.37,1.41,2.98,.16,1.98)
        box('glass',x,-3.46,1.41,2.8,.04,1.8)
        box('cream',x,-3.5,.39,3.12,.34,.13)
        box('cream',side*4.28,-3.34,1.45,.23,.22,2.9)
        for u in (-.48,.48):
            box('frame',x+u,-3.5,1.41,.064,.06,1.8)
        for y in (-1.83,0,1.83):
            box('frame',side*4.445,y,1.65,.06,1.5,1.6)
            box('glass',side*4.48,y,1.65,.04,1.34,1.42)
            if level<2:
                box('cream',side*4.5,y,.82,.12,1.62,.09)
                box('frame',side*4.51,y,1.65,.04,.06,1.42)
        if level<2:
            for j in range(3):
                bx=x+(j-1)*.89
                box('wood',bx,-3.72,.61,.82,.47,.34)
                for k in range(2):
                    box('wall',bx,-3.965,.54+.14*k,.79,.04,.092)
                if level==0:
                    for dx in (-.25,0,.25):
                        for dy in (-.11,.11):
                            parts.append(pl.ball('fruit',materials[['apple','cream','frame'][j]],bx+dx,-3.72+dy,.8,.133,sub=1))
            for j in range(4):
                box('light',x+(j-1.5)*.77,-3.49,1.68,.065,.02,.66).rotation_euler.y=.48
    # Striped awning and hem, in two layers so the edge reads from above.
    for i in range(23):
        color='cream' if i%2 else 'frame'
        x=(i-11)*.38
        box(color,x,-3.84,2.51,.38,1.01,.07,.30)
        box(color,x,-4.31,2.28,.38,.075,.18)
    font=bpy.data.curves.new('Fascia','FONT')
    font.body='M A R K E T'
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.size=.69
    font.extrude=.018
    font.resolution_u=2
    obj=bpy.data.objects.new('Fascia',font)
    bpy.context.collection.objects.link(obj)
    obj.location=(0,-3.498,3.09)
    obj.rotation_euler.x=math.pi/2
    font.materials.append(materials['cream'])
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    parts.append(bpy.context.object)
    if level<2:
        for x in (-3.12,3.12):
            box('cream',x,-3.5,3.09,1.47,.04,.048)
        for x in (-2.52,-1.34):
            box('metal',x,1.8,4.1,1,.92,.4)
            box('frame',x,1.8,4.31,.82,.74,.04)
            if level==0:
                for j in range(6):
                    box('metal',x,1.5+j*.12,4.35,.78,.052,.045)
    bpy.context.view_layer.update()
    if level==0:
        pl.save_source(str(root/'assets/source/buildings'/out.with_suffix('.blend').name))
    return pl.join('Market_LOD'+str(level),parts)

models=[build(i) for i in range(3)]
counts=[pl.tris([m]) for m in models]
assert max(counts)<=6000, counts
models[0].name="Market"
models[0].data.name="Market"
pl.export(str(out)+'.glb',[models[0]],ao=False)
models[0].name="Market_LOD0"
pl.meta(str(out)+'.json',dict(generator='market',params=params,size=[9,4,7],triangles=counts[0],
                              lodLevels=3,trianglesByLevel=counts,qualityStatus='draft'))
fbx=root/'apps/unity-client/Assets/Resources/Buildings'/out.with_suffix('.fbx').name
fbx.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
for m in models:
    m.select_set(True)
bpy.ops.export_scene.fbx(filepath=str(fbx),use_selection=True,axis_forward='-Z',axis_up='Y',
                         apply_scale_options='FBX_SCALE_ALL',bake_anim=False,add_leaf_bones=False)
for m in models[1:]:
    m.hide_render=True
pl.preview(str(root/'assets/previews'/out.with_suffix('.png').name))
