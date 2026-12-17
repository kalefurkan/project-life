"""Build the profession wardrobe with headwear attached to the existing CC0 skeleton."""
from pathlib import Path
import sys, re, json
import bpy
ROOT=Path(__file__).resolve().parents[2]
sys.dont_write_bytecode=True
sys.path[:0]=[str(ROOT/'tools/blender'),str(Path(__file__).resolve().parent)]
import pl
from characters import build

# `-- --other` builds the same clothes on the other body (a uniform must fit every player) in .local, for unity-characters.py only.
OTHER='--other' in sys.argv
dest=ROOT/('.local/uniforms-other' if OTHER else 'assets/review/uniforms')
dest.mkdir(parents=True,exist_ok=True)
only=[a for a in sys.argv[sys.argv.index('--')+1:] if a!='--other'] if '--' in sys.argv else []
source=(ROOT/'packages/game-config/src/professions.ts').read_text().split('export const uniforms:')[1].split('};')[0]
rows=re.findall(r"(\w+):\{name:'([^']+)',top:0x(\w+),bottom:0x(\w+),shoes:0x(\w+)(?:,role:'(\w+)')?\}",source)
assert len(rows)==source.count('name:\'') and len(rows)>=20

def attach(rig,bone,name,pieces):
    bpy.context.view_layer.update()
    obj=pl.join(name,pieces)
    bpy.context.view_layer.update()
    world=obj.matrix_world.copy()
    obj.parent=rig
    obj.parent_type='BONE'
    obj.parent_bone=bone
    bpy.context.view_layer.update()
    obj.matrix_world=world
    return [obj]

def headwear(rig,parts):
    if key in ('apron','robe'):
        pl._mats.clear()
        cloth=pl.mat('Fabric',top)
        accent=pl.mat('Trim','cfac72' if key=='apron' else '8e363e')
        if key=='apron':
            belt=pl.cyl('Belt',accent,0,-.071,1.078,.166,.031,20)
            belt.scale.y=.87
            pieces=[belt,pl.block('Panel',cloth,0,-.191,.76,.272,.014,.349,.006),
                    pl.block('Pocket',accent,0,-.202,.86,.18,.012,.092,.005),
                    pl.block('Tie',accent,0,-.194,1.08,.272,.014,.028)]
        else:
            skirt=pl.cyl('Robe',cloth,0,-.06,.59,.225,.53,20,.174)
            skirt.scale.y=.82
            pieces=[skirt]+[pl.block('Edge',accent,x,-.233,.59,.017,.012,.53) for x in (-.025,.025)]
        return attach(rig,'Hips','Garment_'+key,pieces)
    if role in ('','office','nurse'): return []
    pl._mats.clear()
    head=next(p for p in parts if p.name.endswith('_Head'))
    evaluated=head.evaluated_get(bpy.context.evaluated_depsgraph_get())
    points=[evaluated.matrix_world@v.co for v in evaluated.data.vertices]
    z=max(v.z for v in points)-.084
    crown=[v for v in points if v.z>z-.018]
    x,y=[(min(p[i] for p in crown)+max(p[i] for p in crown))/2 for i in (0,1)]
    tone=dict(worker='f2b735',fire='b73e30',farmer='d8af66',captain='eee8dc').get(role,top)
    fabric=pl.mat('Hat',tone)
    trim=pl.mat('Band','805333' if role=='farmer' else '273342')
    gold=pl.mat('Badge','e8b758')
    pieces=[]
    def disc(label,m,offset,r,h,ratio=1.12,taper=1):
        obj=pl.cyl(label,m,x,y,z+offset,r,h,20,r*taper)
        obj.scale.y=ratio
        pieces.append(obj)
    if role=='chef':
        disc('Band',fabric,0,.126,.105)
        for i in (-1,0,1):
            pieces.append(pl.ball('Toque',fabric,x+i*.077,y,z+.12,.09,.15,.082))
    elif role=='farmer':
        disc('Straw brim',fabric,0,.21,.012)
        disc('Crown',fabric,.012,.125,.102,taper=.8)
        disc('Ribbon',trim,.012,.127,.028)
    elif role in ('worker','fire'):
        disc('Rim',fabric,0,.147,.013)
        pieces.append(pl.ball('Dome',fabric,x,y,z+.009,.133,.15,.107))
        pieces.append(pl.block('Ridge',fabric,x,y,z+.084,.033,.192,.037,.012))
        disc('Reflector',gold if role=='fire' else trim,.013,.134,.016)
    else:
        pieces.append(pl.ball('Peak',trim,x,y-.126,z,.101,.082,.01))
        disc('Band',fabric,0,.126,.04)
        if role in ('police','captain','pilot','guard'):
            disc('Crown',fabric,.04,.127,.063,taper=1.12)
            disc('Braid',gold,.016,.127,.009)
            pieces.append(pl.ball('Badge',gold,x,y-.15,z+.065,.017,.009,.02))
        else:
            pieces.append(pl.ball('Cap',fabric,x,y,z+.031,.126,.14,.077))
    return attach(rig,'Head','Hat_'+key,pieces)

for i,(key,name,top,bottom,shoes,role) in enumerate(rows):
    if only and key not in only: continue
    female=key in ('apron','cleaner','garden','helmet','casual','medical','driver','army','fire','hotel')
    if OTHER: female=not female
    sex='female' if female else 'male'
    head='Adventurer' if female else 'Casual2'
    outfit='Casual' if female else 'Casual2'
    colors=dict(White=top,Orange=bottom,Grey=shoes) if female else dict(LightBrown=top,LightBlue=bottom,Red_Dark=shoes)
    if role in ('office','police','pilot','captain','guard'):
        outfit='Suit'
        colors=dict(Black=top,White='f4e8d3') if female else {'Suit':top,'Suit.001':bottom,'Black':shoes,'Tie':'b35738'}
    elif role in ('worker','fire'):
        outfit='Worker'
        colors=dict(Worker_Vest=top,Worker_Yellow='efc451',White=bottom,Brown_02=bottom,Black=shoes)
    elif role=='soldier':
        outfit='Soldier' if female else 'Suit'   # the male pack has no soldier; the web client uses the suit too
        colors=dict(Swat=top,Grey=bottom,Black=shoes) if female else {'Suit':top,'Suit.001':bottom,'Black':shoes,'Tie':top,'White':top}
    elif key=='farm':
        outfit='Worker' if female else 'Farmer'
        colors=dict(Worker_Vest=top,Worker_Yellow='d8af66',White='f4e8d3',Brown_02=bottom,Black=shoes) if female else {'LightBlue.001':bottom,'Beige':top,'Brown':shoes}
    build(key,sex,head,outfit,['bb805c','865339','e6b388'][i%3],['553326','37272a'][i%2],colors,
          destination=dest,prefix='job_',accessories=headwear)
if not OTHER: (ROOT/'tools/design-review/uniform-names.json').write_text(json.dumps({'job_'+r[0]:r[1] for r in rows},ensure_ascii=False,indent=2)+'\n')
