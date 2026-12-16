"""Offline review collection. Run from the repository root with Blender 5.3."""
import importlib.util
import json
import math
import re
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT/'tools/blender'))
import pl

spec = importlib.util.spec_from_file_location('city', ROOT/'tools/generators/city-building.py')
city = importlib.util.module_from_spec(spec)
spec.loader.exec_module(city)
styles = {}
for line in (ROOT/'apps/game-client/src/art/buildings.ts').read_text().splitlines():
    match = re.match(r'  (\w+):\{wall:', line)
    if match:
        styles[match[1]] = dict(re.findall(r"(\w+):(?:0x|'#)([a-fA-F0-9]{6})", line))
families = {
    'bank':'bank', 'civic':'government', 'apartment':'residence', 'house':'villa',
    'warehouse':'factory', 'silo':'factory', 'barn':'barn', 'stone':'home',
    'cabin':'barn', 'mall':'gallery', 'shop':'market', 'bakery':'restaurant',
    'firestation':'restaurant', 'fishmarket':'market', 'greenhouse':'cafe',
    'farm':'barn', 'barracks':'school', 'workshop':'factory', 'depot':'factory',
    'court':'hall', 'station':'university', 'terminal':'hospital', 'tower':'office',
    'terrace':'terrace', 'slab':'residence', 'bazaar':'cafe', 'beachbar':'market'
}
signs = dict(barber='BERBER', cafe='KAFE', restaurant='LOKANTA', bank='BANKA',
             jobs='KARİYER', estate='EMLAK', gallery='GALERİ', school='OKUL',
             university='KAMPÜS', police='POLİS', hospital='HASTANE', hall='BELEDİYE',
             government='KAMU', office='OFİS', factory='FABRİKA', w_bakery='FIRIN',
             w_fire='İTFAİYE', w_depot='DEPO', w_workshop='ATÖLYE', w_port='LİMAN',
             w_rail='GAR', w_court='ADLİYE', k_shop='DÜKKÂN', k_hotel='OTEL',
             k_clinic='KLİNİK', k_hall='MÜZE', k_lab='LAB', k_faculty='FAKÜLTE')
destination = ROOT/'assets/review/buildings'
destination.mkdir(parents=True, exist_ok=True)

def detail(obj, params, sign):
    pid = params['id']
    family = params.get('template', city.TEMPLATE.get(pid, pid))
    style = styles.get(pid, styles[families.get(family, 'office')])
    for mat in obj.data.materials:
        key = mat.name.removeprefix('cb_')
        if key == 'accent':
            key = 'sign'
        if key in style:
            rgb = pl.hexrgb(style[key].replace('ffffff','fffaf0'))
            mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = rgb
            mat.diffuse_color = rgb
    cream = pl.mat('lettering','fff4d6')
    # Use the actual outer sign plane, which includes the lot's centring offset.
    if sign and pid in signs:
        faces = [f for f in obj.data.polygons if f.normal.y < -.98 and
                 abs(f.center.z-sign['z']) < .08 and f.area > sign['w']*sign['h']*.7]
        if faces:
            face = min(faces, key=lambda f:f.center.y)
            font = bpy.data.curves.new('Fascia','FONT')
            font.body = signs[pid]
            font.align_x = 'CENTER'
            font.align_y = 'CENTER'
            font.size = min(sign['h']*1.04, sign['w']/len(font.body))
            font.space_character = 1.16
            font.extrude = .012
            font.resolution_u = 2
            text = bpy.data.objects.new('Sign',font)
            bpy.context.collection.objects.link(text)
            text.location = (face.center.x,face.center.y-.016,sign['z'])
            if family == 'bank':
                edge = min(v.co.y for v in obj.data.vertices)
                z = params['h']-.45
                pl.block('Lintel', pl.mat('navy',style['sign']),0,edge,z-.37,params['w']*.62,.25,.74)
                text.location = (0,edge-.15,z)
            text.rotation_euler.x = math.pi/2
            font.materials.append(cream)
            bpy.ops.object.select_all(action='DESELECT')
            bpy.context.view_layer.objects.active = text
            text.select_set(True)
            bpy.ops.object.convert(target='MESH')
    if family == 'shop':
        # Alternating stripes follow the slope of the existing cloth.
        width = min(params['w']-1.2,6.5)+.4
        edge = min(v.co.y for v in obj.data.vertices)
        count = 2*round(width/.8)+1
        for i in range(1,count,2):
            x = width*((i+.5)/count-.5)
            stripe = pl.block('Canvas',cream,x,edge+.53,3.35,width/count,1.1,.014)
            stripe.rotation_euler.x = .38
            pl.block('Hem',cream,x,edge-.01,2.85,width/count,.018,.3)
        door_x = (width-.4)/2-.75
        frame = pl.mat('door_frame',style['frame'])
        for dx in (-.59,.59):
            pl.block('Stile',frame,door_x+dx,edge+.86,.16,.08,.08,2.19)
        pl.block('Transom',frame,door_x,edge+.86,2.3,1.26,.08,.11)
        pl.block('Rail',frame,door_x,edge+.86,.19,1.26,.08,.12)
        pl.block('Handle',cream,door_x+.41,edge+.8,1.01,.055,.08,.41)
        if pid == 'barber':
            x = -width/2-.23
            for i in range(10):
                mat = [cream,pl.mat('red','c0503f'),cream,pl.mat('blue','3f7fb0')][i%4]
                pl.cyl('Pole',mat,x,edge+.8,1.15+.11*i,.118,.11,10)
            for z in (1.1,2.3):
                pl.ball('Finial',cream,x,edge+.8,z,.15,sub=1)

for source in sorted((ROOT/'assets/generated/buildings').glob('cb_*.json')):
    if source.stem in ('cb_market', 'cb_market_v21'):
        continue
    params = json.loads(source.read_text())['params']
    pl.reset()
    pl._mats.clear()
    bpy.context.preferences.filepaths.save_version = 0
    obj, size, sign = city.build(params)
    obj.name = source.stem
    obj.data.update()
    bpy.context.view_layer.update()
    detail(obj,params,sign)
    objects = list(bpy.context.scene.objects)
    tris = pl.tris(objects)
    if tris > 6000:
        raise ValueError((source.stem,tris))
    pl.save_source(str(destination/(source.stem+'.blend')))
    pl.export(str(destination/(source.stem+'.glb')),objects,ao=False)
    print('REVIEW',source.stem,tris)
