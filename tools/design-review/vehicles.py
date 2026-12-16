"""Build the offline fleet. Front +X, wheel axles on Y, floor at Z=0."""
import importlib.util
import json
import math
import re
import sys
from types import SimpleNamespace
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'tools/blender'))
import pl

output = ROOT/'assets/review/vehicles'
output.mkdir(exist_ok=True,parents=True)
config = json.loads((ROOT/'apps/unity-client/Assets/StreamingAssets/World/config.json').read_text())
models = {v['id']:v for v in config['vehicles']}
traffic = (ROOT/'apps/game-client/src/art/traffic.ts').read_text()
paint = {}
for name, colour in re.findall(r"\['(\w+)',0x([\da-f]{6})\]",traffic):
    paint.setdefault(name,colour)
paint.update({k:f"{v['color']:06x}" for k,v in models.items()})
spec = importlib.util.spec_from_file_location('fleet',ROOT/'tools/generators/city-vehicle.py')
fleet = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fleet)


def rod(name,material,start,end,width):
    a,b = Vector(start),Vector(end)
    o=pl.block(name,material,*a,width,width,(b-a).length)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o


def axle(name,parts,center):
    mesh = pl.join(name,parts)
    mesh.data.transform(Matrix.Translation(-Vector(center)))
    mesh.location=center
    return mesh


def bicycle():
    pl.reset()
    pl._mats.clear()
    frame=pl.mat('vh_paint',paint['bicycle'],.42,.18)
    tyre=pl.mat('vh_tyre','23292d')
    rim=pl.mat('vh_rim','c9d1d5',.42,.4)
    saddle=pl.mat('vh_leather','633d2c')
    basket=pl.mat('vh_wicker','ba8250')
    cream=pl.mat('vh_welt','ffe3a4')
    radius=.325
    for x,name in [(-.575,'rear'),(.575,'front')]:
        center=(x,0,radius)
        bpy.ops.mesh.primitive_torus_add(major_segments=20,minor_segments=6,major_radius=.294,
            minor_radius=.031,location=center,rotation=(math.pi/2,0,0))
        wheel=bpy.context.object
        wheel.data.materials.append(tyre)
        wheel.data.materials.append(rim)
        for f in wheel.data.polygons:
            f.material_index=int(math.hypot(f.center.x,f.center.y)<.266)
        parts=[wheel,pl.cyl('Hub',rim,x,.065,radius,.044,.13,8,axis='Y')]
        for i in range(5):
            t=i*math.pi/5
            dx,dz=.277*math.cos(t),.277*math.sin(t)
            parts.append(rod('Spokes',rim,(x-dx,0,radius-dz),(x+dx,0,radius+dz),.012))
        axle('Wheel_'+name,parts,center)
    crank=(-.08,0,.29)
    post=(-.23,0,.81)
    stem=(.399,0,.78)
    for a,b in [(crank,post),(crank,(.46,0,.61)),(post,stem),(stem,(.46,0,.61))]:
        rod('Frame',frame,a,b,.05)
    for s in (-1,1):
        rear=(-.575,.063*s,radius)
        rod('Stay',frame,rear,post,.026)
        rod('Stay',frame,rear,crank,.029)
        rod('Fork',frame,(.575,s*.063,radius),(.46,0,.62),.032)
        rod('Arm',rim,(-.08,s*.07,.29),(-.08+s*.11,s*.07,.29+s*.055),.02)
        pl.block('Pedal',tyre,-.08+s*.11,s*.116,.275+s*.055,.083,.112,.03)
    pl.cyl('Gear',tyre,-.08,.07,.29,.092,.14,10,axis='Y')
    for dz in (-1,1):
        rod('Chain',tyre,(-.575,-.07,.325+.037*dz),(-.08,-.07,.29+.084*dz),.01)
    rod('Stem',rim,stem,(.36,0,1.025),.04)
    rod('Bar',rim,(.36,-.35,1.025),(.36,.35,1.025),.03)
    for s in (-1,1):
        pl.block('Grip',saddle,.36,s*.29,1.003,.052,.12,.045)
    rod('Seatpost',rim,post,(-.26,0,.89),.032)
    pl.block('Seat',saddle,-.23,0,.885,.26,.18,.063,.027)
    # Open basket with two rails, a solid foot and four corner posts.
    pl.block('Basket base',basket,.614,0,.733,.32,.365,.025)
    for s in (-1,1):
        rod('Bracket',rim,(.44,0,.686),(.57,s*.112,.74),.025)
        for t in (-1,1):
            pl.block('Upright',saddle,.614+t*.146,s*.167,.75,.022,.024,.20)
        for z in (.77,.843,.918):
            m=basket if z<.9 else cream
            pl.block('Wicker',m,.614,s*.182,z,.32,.018,.046)
            pl.block('Wicker',m,.614+s*.155,0,z,.018,.35,.046)
    pl.cyl('Lamp',pl.mat('vh_head','fff3cf',emit=.8),.65,0,.694,.044,.074,8,axis='X')
    pl.block('Reflector',pl.mat('vh_tail','c4352f',emit=.4),-.382,0,.755,.027,.087,.05)
    rod('Reflector mount',rim,(-.23,0,.79),(-.382,0,.78),.02)
    return pl.join('vh_bicycle',[o for o in bpy.context.scene.objects if not o.name.startswith('Wheel_')])


def rolling_chassis(kind):
    # Capture the generator's separate tyre and hub primitives before it combines the body.
    combine=pl.join
    def split(name,parts):
        shell=[]
        pair=[]
        for item in parts:
            if item.name.split('.')[0]=='tyre':
                pair.append([item])
            elif item.name.split('.')[0]=='hub':
                pair[-1].append(item)
            elif (kind in ('minibus','camper') and item.name.startswith('body')
                  and item.data.materials[0].name=='vh_glass' and item.dimensions.z < .6):
                # Replace flush glass prisms with inset panes clear of the rear corner.
                bpy.data.objects.remove(item,do_unlink=True)
            elif kind=='pickup' and item.name.startswith('roofrack'):
                bpy.data.objects.remove(item,do_unlink=True)
            else:
                shell.append(item)
        if kind in ('minibus','camper'):
            for i in range(3 if kind=='minibus' else 2):
                shell.append(pl.block('Pane',bpy.data.materials['vh_glass'],-.06-.9*i,0,1.30,.74,1.89,.55))
        for i,wheel in enumerate(pair):
            bpy.context.view_layer.update()
            bounds=[wheel[0].matrix_world@Vector(p) for p in wheel[0].bound_box]
            center=sum(bounds,Vector())/len(bounds)
            if len(wheel)==1:
                wheel.append(pl.cyl('Hub',pl.mat('hub','c9d1d5'),center.x,.076,center.z,.18,.152,12,axis='Y'))
            axle('Wheel_'+str(i),wheel,center)
        return combine(name,shell)
    fleet.pl=SimpleNamespace(**{**vars(pl),"join":split})
    obj,_=fleet.build(kind)
    mat=bpy.data.materials.get('vh_paint')
    if mat and kind in paint:
        mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=pl.hexrgb(paint[kind])
    return obj


def windshield(kind,obj):
    # The original generator only shows glass on the sides. Follow the sloped roof profile.
    glass=bpy.data.materials.get('vh_glass')
    dark=pl.mat('review_trim','243541')
    heavy=('truck','fire','tanker','mixer','garbage')
    if kind in ('motorbike','scooter'):
        pl.block('Tail',pl.mat('stop','c4352f',emit=.5),-.735,0,.68,.045,.23,.055)
        for s in (-1,1):
            rod('Fork',dark,(.62,s*.081,.32),(.55,s*.08,.96),.033)
            rod('Swingarm',dark,(-.62,s*.08,.32),(-.27,s*.08,.52),.034)
            pl.block('Handle',dark,.55,s*.269,.994,.071,.084,.06)
        return
    if kind in ('tractor','bus'): return
    if kind in heavy: a,b,width=(2.45,1.1),(2.28,2.3),1.75
    elif kind in ('van','ambulance','camper','minibus'):
        h=2.2 if kind=='van' else 2.3
        a,b,width=(h*.72,1.15),(h*.55,2.1),1.63
    elif kind in ('jeep','suv','pickup'):
        h=1.7 if kind=='jeep' else 1.95
        if kind=='pickup': a,b,width=(h*.55,.95),(h*.3,1.55),1.62
        else: a,b,width=(h*.6,1),(h*.35,1.65),1.54
    elif kind=='electric': a,b,width=(.925,.78),(0,1.3),1.5
    elif kind=='sports': a,b,width=(.72,.62),(0,.95),1.5
    elif kind=='hatch': a,b,width=(.6975,.8),(.0775,1.3),1.5
    elif kind=='cabrio': a,b,width=(.5,.82),(.3,1.05),1.62
    else:
        k=5.2/3.7 if kind=='limo' else 1
        a,b,width=(.55*k,.8),(.05*k,1.25),1.5
    dx,dz=b[0]-a[0],b[1]-a[1]
    glass_panel=pl.block('Windscreen',glass,a[0]+.012+.085*dx,0,a[1]+.085*dz,
                         .024,width,math.hypot(dx,dz)*.83)
    glass_panel.rotation_euler.y=math.atan2(dx,dz)
    if kind in heavy:
        pl.block('Grille',dark,2.45,0,.865,.05,1,.205)
    elif kind not in ('sports','hatch','electric'):
        forward=max(v.co.x for v in obj.data.vertices)
        pl.block('Plate',pl.mat('number_plate','f4f1ea'),forward+.004,0,.32,.026,.41,.114)
    if kind in ('suv','jeep'):
        for y in (-.63,.63):
            for x in (-.8,.35):
                pl.block('Roof mount',dark,x,y,1.63,.12,.08,.061)
    if kind=='pickup':
        for y in (-.87,.87):
            pl.block('Bed rail',dark,-1.185,y,.94,1.51,.07,.075)


def save(kind):
    obj=bicycle() if kind=='bicycle' else rolling_chassis(kind)
    if kind!='bicycle': windshield(kind,obj)
    bpy.context.view_layer.update()
    objects=list(bpy.context.scene.objects)
    wheels=[o for o in objects if o.name.startswith('Wheel_')]
    assert len(wheels) in (2,4,6),kind
    vertices=[o.matrix_world@v.co for o in objects for v in o.data.vertices]
    lo=Vector(tuple(min(p[i] for p in vertices) for i in range(3)))
    hi=Vector(tuple(max(p[i] for p in vertices) for i in range(3)))
    dims=hi-lo
    target=models.get(kind)
    sx=target['length']/dims.x if target else 1
    sy=target['width']/dims.y if target else 1
    shift=Vector(((hi.x+lo.x)/2,(hi.y+lo.y)/2,lo.z))
    # Use the longitudinal scale vertically too, so the rolling surfaces stay round.
    transform=Matrix.Diagonal((sx,sy,sx,1))
    for o in objects:
        origin=transform@(o.location-shift)
        o.data.transform(transform@Matrix.Translation(-shift)@o.matrix_world)
        o.data.transform(Matrix.Translation(-origin))
        o.matrix_world=Matrix.Translation(origin)
        for m in o.data.materials:
            m.diffuse_color=m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
    bpy.context.view_layer.update()
    count=pl.tris(objects)
    assert count<=(1500 if kind in ('bicycle','scooter','motorbike') else 3000),(kind,count)
    bpy.context.preferences.filepaths.save_version=0
    path=output/('vh_'+kind)
    pl.save_source(str(path.with_suffix('.blend')))
    pl.export(str(path.with_suffix('.glb')),objects,ao=False)
    print('FLEET',kind,len(wheels),count)


if __name__=='__main__':
    for kind in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['bicycle',*fleet.KINDS]):
        save(kind)
