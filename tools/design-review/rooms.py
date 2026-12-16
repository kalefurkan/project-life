"""Cutaway studies only. Use exported footprints without altering world or runtime data."""
from pathlib import Path
import sys
import json
import math

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0,str(ROOT/'tools/blender'))
import pl

OUTPUT = ROOT/'assets/review/rooms'
OUTPUT.mkdir(exist_ok=True,parents=True)


def fit(slot, name, rotation=0, copies=1, along='z'):
    path = ROOT/'assets/review/interiors'/('in_'+name+'.blend')
    with bpy.data.libraries.load(str(path)) as (source,data):
        data.objects = list(source.objects)
    pieces = [o for o in data.objects if o.type=='MESH']
    for o in pieces:
        bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    vertices = [o.matrix_world @ Vector(corner) for o in pieces for corner in o.bound_box]
    low = Vector(tuple(min(p[i] for p in vertices) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in vertices) for i in range(3)))
    extent = high-low
    width = slot['w']/(copies if along=='x' else 1)
    depth = slot['d']/(copies if along=='z' else 1)
    for i in range(copies):
        parent = bpy.data.objects.new(name,None)
        bpy.context.collection.objects.link(parent)
        for source in pieces:
            if i==0:
                obj=source
                obj.location -= Vector(((low.x+high.x)/2,(low.y+high.y)/2,low.z))
            else:
                obj=source.copy()
                bpy.context.collection.objects.link(obj)
            obj.parent=parent
        delta = i-(copies-1)/2
        parent.location=(slot['x']+(delta*width if along=='x' else 0),
                         -slot['z']-(delta*depth if along=='z' else 0),0)
        parent.rotation_euler.z=math.radians(rotation)
        if rotation%180: w,d=depth,width
        else: w,d=width,depth
        parent.scale=(min(1.08,w/extent.x),min(1.08,d/extent.y),1)


def room(key,colour,pieces):
    pl.reset()
    pl._mats.clear()
    bpy.context.preferences.filepaths.save_version=0
    data=json.loads((ROOT/'apps/unity-client/Assets/StreamingAssets/World/rooms'/(key+'.json')).read_text())
    x,z=data['edge']['x'],data['edge']['z']
    cream=pl.mat('Limestone','fff4d6')
    accent=pl.mat('Accent',colour)
    wood=pl.mat('Timber','b58a5e')
    tile=pl.mat('Tile','e9e4da')
    pl.block('Plinth',accent,0,0,-.31,2*x+.32,2*z+.32,.22,.04)
    pl.block('Floor',tile,0,0,-.09,2*x,2*z,.09)
    for u in range(-int(x),int(x)+1):
        pl.block('Grout',cream,u,0,0,.015,2*z,.005)
    for v in range(-int(z),int(z)+1):
        pl.block('Grout',cream,0,v,0,2*x,.015,.005)
    for a,b,w,d in [(0,z+.075,2*x+.3,.15),(-x-.075,0,.15,2*z)]:
        pl.block('Wall',cream,a,b,-.09,w,d,3.33)
        pl.block('Colour rail',accent,a,b,.02,w+.04,d+.04,1.02)
        pl.block('Coping',accent,a,b,3.19,w+.06,d+.06,.11)
        pl.block('Trim',wood,a,b,1.04,w+.08,d+.08,.055)
    for side in [-1,1]:
        pl.block('Threshold',accent,side*(x+1)/2,-z,0,x-1,.13,.09)
    pl.block('Entry mat',accent,0,-z+.5,.01,1.98,.95,.02)
    if key=='school':
        pl.block('Board frame',wood,0,z-.06,1.14,4.15,.12,1.67)
        pl.block('Chalkboard',accent,0,z-.13,1.21,4,.04,1.53)
        for a,b in [(-1.7,1.7),(-1.4,1.91),(-1.1,2.09),(-.8,2.44)]:
            pl.block('Chalk',cream,a,z-.16,b,.25,.02,.025)
    if key=='office':
        for a in (-3,0,3):
            pl.block('Frame',accent,a,z-.085,1.28,2.3,.12,1.45)
            pl.block('Pane',pl.mat('Sky','96c7da'),a,z-.16,1.36,2.16,.04,1.29)
            pl.block('Divider',cream,a,z-.19,1.36,.05,.04,1.29)
    if key=='market':
        for i in range(23):
            pl.block('Fascia',cream if i%2 else accent,(i-11)*.49,z-.34,2.63,.49,.74,.24)
    assert len(data['solids'])==len(pieces)
    for slot,args in zip(data['solids'],pieces):
        fit(slot,*args)
    # Loose chairs illustrate seating; they do not add gameplay obstacles.
    if key in ('school','office'):
        for i,slot in enumerate(data['solids'][:6]):
            for offset in ([-.37,.37] if key=='school' else [0]):
                chair={'x':slot['x']+offset,'z':slot['z']+slot['d']/2+.27,'w':.58,'d':.52}
                fit(chair,'school_chair_a' if key=='school' else 'office_chair_b',180)
    if key=='barber':
        for x in (-2.35,1.4):
            pl.block('Chair mat',accent,x,1.25,.008,1.42,1.4,.018,.008)
    bpy.context.view_layer.update()
    pl.save_source(str(OUTPUT/(key+'.blend')))
    pl.export(str(OUTPUT/(key+'.glb')),list(bpy.context.scene.objects),ao=False)


room('market','116c63',[
    ('gondola_a',0,4),('gondola_c',0,3),('gondola_a',0,3),('checkout_a',),
    ('fridge_b',0,7,'x'),('produce',90,6),('deli',-90),('drinks',-90),('baskets',)])
room('barber','603467',[
    ('station_a',),('station_c',),('barber_chair_a',),('barber_chair_c',),
    ('wait_a',),('product_stand',180),('wash',)])
room('office','31506b',[
    ('desk_a',),('desk_b',),('desk_c',),('desk_a',),('desk_a',),('desk_a',),
    ('printer',),('filing',-90),('sofa_a',)])
room('school','216258',[
    *[('class_desk_a',180)]*6,('teacher_desk',),('bookshelf',),('bookshelf',180)])
