"""Freestanding review pieces. Keep the game versions and Unity project untouched."""
import importlib.util
import sys
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT/'tools/blender'))
import pl


def generator(name):
    spec = importlib.util.spec_from_file_location(name, ROOT/'tools/generators'/f'city-{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def export(group, name, objects):
    out = ROOT/'assets/review'/group/name
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.view_layer.update()
    # Keep the footprint centre at the origin, and place the lowest visible point on the floor.
    low = min((o.matrix_world @ v.co).z for o in objects for v in o.data.vertices)
    for o in objects:
        o.location.z -= low
        for mat in o.data.materials:
            shader = mat.node_tree.nodes.get('Principled BSDF')
            mat.diffuse_color = shader.inputs['Base Color'].default_value
    bpy.context.view_layer.update()
    count = pl.tris(objects)
    if not 0 < count <= 2500:
        raise ValueError((name, count))
    pl.save_source(str(out.with_suffix('.blend')))
    pl.export(str(out.with_suffix('.glb')),objects,ao=False)
    print('PIECE',name,count)


def reset():
    pl.reset()
    pl._mats.clear()


def paint(obj, colour):
    for mat in obj.data.materials:
        if mat.name == 'in_paint':
            mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = pl.hexrgb(colour)


def fittings():
    retail = generator('interior')
    # The six-sided preserving jars stay under the furniture triangle budget.
    cylinder = retail.cyl
    def jar(m,x,y,z,r,h,seg=10,r2=None):
        cylinder(m,x,y,z,r,h,6 if seg == 8 else seg,r2)
    box = retail.box
    def open_case(m,x,y,z,w,h,d,bevel=0.):
        # The original solid cabinet obscures all the merchandise. Recess its back panel.
        if (w,h,d)==(1.5,2.15,.8):
            z,d = -.32,.16
        box(m,x,y,z,w,h,d,bevel)
    def wall_shelf(m,x,y,z,w,h,d,bevel=0.):
        if w in (.8,.9) and h in (1.8,1.9) and d==2.2:
            # Back, plinth, top and ends leave the front open for the displayed stock.
            box(m,-w/2+.04,0,0,.08,h,d)
            for side in (-1,1):
                box(m,0,0,side*1.08,w,h,.04)
            box(m,0,0,0,w,.16,d)
            box(m,0,h-.06,0,w,.06,d)
            return
        box(m,x,y,z,w,h,d,bevel)
    for index,kind in enumerate(retail.KINDS):
        if '--' in sys.argv and sys.argv[-1].startswith('in_') and 'in_'+kind not in sys.argv:
            continue
        retail.box = open_case if kind.startswith('fridge_') else box
        retail.cyl = jar if kind == 'gondola_b' else cylinder
        if kind in ('bookshelf','product_stand'):
            retail.box = wall_shelf
        obj,_ = retail.build('in_'+kind)
        paint(obj, '116c63' if index<14 else '603467' if index<25 else '31506b' if index<39 else '488d91')
        cream = pl.mat('edge_card','fff4d6')
        if kind == 'gondola_a':
            for side in (-1,1):
                for y in (-.45,-.15,.15,.45):
                    for z in (.14,.64,1.14):
                        pl.block('Shelf label',cream,side*.613,y,z,.009,.115,.048)
        if kind.startswith('checkout_'):
            pl.block('Card reader',pl.mat('terminal','2a3238'),.8,-.34,
                     dict(checkout_a=.83,checkout_b=.95,checkout_c=.91)[kind],.14,.19,.055,.009)
            pl.block('Display',pl.mat('status','98d9bc'),.8,-.31,
                     dict(checkout_a=.885,checkout_b=1.005,checkout_c=.965)[kind],.115,.075,.004)
        if kind.startswith('station_'):
            # A wall mirror above each station, independent of the work surface.
            pl.block('Mirror frame',pl.mat('mirror_frame','603467'),0,.305,1.23,1.64,.065,1.08,.025)
            pl.block('Mirror',pl.mat('mirror','bfe0ee'),0,.267,1.29,1.52,.02,.96)
            for x in (-.86,.86):
                pl.block('Mirror support',bpy.data.materials['mirror_frame'],x,.3,.85,.085,.065,1.46)
                for z in (1.37,1.65,1.93,2.21):
                    pl.ball('Vanity light',cream,x,.29,z,.055,sub=1)
        if kind in ('checkout_b','deli','fridge_a'):
            glass = bpy.data.materials['in_glass']
            glass.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .26
            glass.surface_render_method='BLENDED'
        if kind.startswith('fridge_'):
            end = bpy.data.materials['in_black' if kind=='fridge_b' else 'in_white']
            for side in (-1,1):
                pl.block('End panel',end,side*.73,0,0,.04,.79,2.1)
            if kind == 'fridge_a':
                for level in range(4):
                    pl.block('Display shelf',end,0,-.03,.30+level*.45,1.42,.58,.03)
        export('interiors','in_'+kind,list(bpy.context.scene.objects))


def equipment():
    work = generator('work')
    for kind in work.KINDS:
        obj,_ = work.build('wk_'+kind)
        export('workrooms','wk_'+kind,[obj])


def groceries():
    reset()
    milk=pl.mat('paper','f4f1ea')
    stripe=pl.mat('dairy','488d91')
    pl.block('Carton',milk,0,0,0,.09,.085,.17)
    pl.block('Band',stripe,0,0,.03,.091,.086,.065)
    fold=pl.prism('Gable',milk,[(-.042,.17),(.042,.17),(0,.202)],.089)
    fold.rotation_euler.z=1.57079633
    for side in (-1,1):
        roof=pl.block('Fold',stripe,0,side*.021,.183,.09,.054,.004)
        roof.rotation_euler.x=-side*.65
    pl.block('Seal',milk,0,0,.2,.09,.006,.014)
    export('interiors','in_carton',list(bpy.context.scene.objects))
    reset()
    blue=pl.mat('water','86b4cc')
    pl.cyl('Water',blue,0,0,0,.033,.15,7)
    pl.cyl('Shoulder',blue,0,0,.15,.033,.028,7,.015)
    pl.cyl('Cap',pl.mat('cap','116c63'),0,0,.178,.016,.019,7)
    pl.cyl('Paper',pl.mat('wrap','fffaf0'),0,0,.048,.034,.053,7)
    export('interiors','in_water',list(bpy.context.scene.objects))
    reset()
    fruit=pl.mat('fruit','c0503f')
    pl.ball('Apple',fruit,0,0,.04,.045,.044,.043,sub=1)
    pl.cyl('Stem',pl.mat('stem','5a3a28'),0,0,.074,.003,.019,6)
    leaf=pl.ball('Leaf',pl.mat('leaf','4f8a4b'),.014,0,.089,.023,.01,.004,sub=1)
    leaf.rotation_euler.y=-.25
    export('interiors','in_apple',list(bpy.context.scene.objects))
    reset()
    pl.cyl('Loaf',pl.mat('crust','c9803c'),0,0,0,.063,.073,10,.053).scale.x=2.5
    for x in (-.065,0,.065):
        score=pl.ball('Score',pl.mat('crumb','ffe3a4'),x,0,.073,.009,.034,.004,sub=1)
        score.rotation_euler.z=-.35
    export('interiors','in_loaf',list(bpy.context.scene.objects))


if __name__ == '__main__':
    group = sys.argv[-1] if '--' in sys.argv else 'all'
    if group in ('all','interiors') or group.startswith('in_'):
        fittings()
    if group in ('all','interiors'):
        groceries()
    if group in ('all','workrooms'):
        equipment()
