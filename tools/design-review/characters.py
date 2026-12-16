"""Review wardrobe from the repository's Quaternius CC0 rigs. Run with Blender -b -P."""
from pathlib import Path
import bpy

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets/review/characters'
OUT.mkdir(parents=True,exist_ok=True)
# id, rig, head, clothes, complexion, hair, fabric swatches
looks=[
 ('student','female','Casual','Casual','ae704e','392c32',dict(White='28756d',Orange='d5884d',Grey='653e36')),
 ('neighbor','male','Casual2','Casual2','e4ab83','674333',dict(LightBrown='d07044',LightBlue='38546e',Red_Dark='284544')),
 ('clerk','female','Formad','Suit','eec199','993f28',dict(Black='264a55',White='f7e8d2')),
 ('manager','male','Suit','Suit','8c543b','302730',{'Suit':'39465a','Suit.001':'39465a','Tie':'bb5940'}),
 ('grower','male','Casual','Farmer','bd8159','483128',{'LightBlue.001':'486580','Beige':'ecd198'}),
 ('builder','female','Soldier','Worker','cb9265','432d25',dict(Worker_Vest='de6b2d',Worker_Yellow='f4ce64',White='375976')),
 ('mechanic','male','Adventurer','Worker','dca079','603e30',dict(Worker_Vest='35665f',Worker_Yellow='f7ba53',LightBrown='374658')),
 ('runner','female','Adventurer','Casual','835139','241d21',dict(White='c85a45',Orange='374865',Grey='eedcb8')),
]

def linear(hexcode):
    return [((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1]

def build(key,sex,head,outfit,skin,hair,colors,*,destination=OUT,prefix="qt_",accessories=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.import_scene.gltf(filepath=str(ROOT/f'assets/generated/characters/qt_char_{sex}.glb'))
    scene=bpy.context.scene
    parts=[]
    for obj in list(scene.objects):
        if obj.type!='MESH': continue
        keep=obj.name==head+'_Head' if obj.name.endswith('_Head') else obj.name.startswith(outfit+'_')
        if keep: parts.append(obj)
        else: bpy.data.objects.remove(obj,do_unlink=True)
    assert len(parts)==4
    palette=dict(colors,Skin=skin,Hair=hair,Hair_Brown=hair,Hair_Blond=hair,Beard=hair,Eyebrows=hair)
    if head=='Formad': palette['Red']=hair
    for mat in bpy.data.materials:
        if mat.name in palette:
            color=linear(palette[mat.name])
            mat.diffuse_color=color
            mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=color
            # Imported glTF materials may multiply a swatch by vertex shading.
            base=mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color']
            for link in base.links:
                if link.from_node.type=='MIX':
                    for socket in link.from_node.inputs:
                        if socket.type=='RGBA' and not socket.is_linked:
                            socket.default_value=color
    rig=next(o for o in scene.objects if o.type=='ARMATURE')
    assert rig.animation_data.action.name=='Idle_Neutral' and len(bpy.data.actions)>=16
    scene.frame_set(1)
    scene.frame_end=int(rig.animation_data.action.frame_range[1])
    if accessories:
        parts.extend(accessories(rig,parts))
        bpy.context.view_layer.update()
    path=destination/(prefix+key)
    bpy.ops.wm.save_as_mainfile(filepath=str(path.with_suffix('.blend')),compress=True)
    # Freeze only the gallery copy. The Blender source retains the skeleton and NLA tracks.
    graph=bpy.context.evaluated_depsgraph_get()
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        mesh=bpy.data.meshes.new_from_object(part.evaluated_get(graph))
        copy=bpy.data.objects.new('Preview_'+part.name,mesh)
        scene.collection.objects.link(copy)
        copy.matrix_world=part.matrix_world.copy()
        copy.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path.with_suffix('.glb')),use_selection=True,
                              export_animations=False,export_skins=False,export_format='GLB')

if __name__=='__main__':
    import sys
    for look in looks:
        if '--' not in sys.argv or look[0] in sys.argv[sys.argv.index('--')+1:]:
            build(*look)
