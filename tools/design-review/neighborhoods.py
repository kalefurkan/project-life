"""Compose three district studies from the offline catalogue."""
from pathlib import Path
import math, sys
import bpy
from mathutils import Matrix
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from furnishings import ROOT, reset, pl

destination = ROOT/'assets/review/neighborhoods'
destination.mkdir(exist_ok=True)
districts = {
    'center': ('office','bank','cafe','nt_poplar','vh_taxi','rd_crosswalk'),
    'residential': ('home','terrace','barber','nt_broad_a','vh_bicycle','rd_straight'),
    'industrial': ('factory','k_warehouse','w_garage','nt_pine_a','vh_truck','rd_straight'),
}
def place(group, name, x, y, angle=0, scale=1):
    existing = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/review'/group/(name+'.glb')))
    roots = [o for o in set(bpy.data.objects)-existing if not o.parent]
    transform = Matrix.Translation((x,y,0)) @ Matrix.Rotation(angle,4,"Z") @ Matrix.Scale(scale,4)
    for obj in roots:
        obj.matrix_world = transform @ obj.matrix_world

for name, (first, second, third, tree, transport, road) in districts.items():
    reset()
    pl.block('Ground',pl.mat('ground',{'center':'b7b9a8','residential':'8d9c68','industrial':'9c9b89'}[name]),0,0,-.20,35,26,.20)
    for x in (-12,-4,4,12):
        place('roads',road if x==4 else 'rd_straight',x,0,math.pi/2)
    for building,x,y in ((first,-10,7),(second,6,7),(third,-2,-8)):
        place('buildings','cb_'+building,x,y,math.pi if y<0 else 0,.74)
    for x,y in ((-15,4),(13,5),(11,-5),(-10,-5)):
        place('nature',tree,x,y)
    for x in (-7,9):
        place('nature','sf_lamp',x,3.15,math.pi)
    place('nature','sf_bench',1,3.15,math.pi)
    place('vehicles',transport,1,-.99,math.pi)
    bpy.context.preferences.filepaths.save_version=0
    pl.save_source(str(destination/('nb_'+name+'.blend')))
    bpy.ops.export_scene.gltf(filepath=str(destination/('nb_'+name+'.glb')),export_format='GLB')
