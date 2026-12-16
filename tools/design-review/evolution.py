"""Three house stages share a footprint, entrance and roofline."""
from pathlib import Path
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from furnishings import export, reset, pl

stages = [
    ('basic', 'c4aa87', '7e5241', '525d57'),
    ('renewed', 'e5d6b7', 'a35140', '306c62'),
    ('finished', 'ece0c7', '57726b', '28665e'),
]
for level, (name, wall, roof, frame) in enumerate(stages):
    reset()
    pieces = []
    def box(label, color, x, y, z, width, depth, height):
        pieces.append(pl.block(label, pl.mat(label, color), x, y, z, width, depth, height))
    box('Foundation', '999487', 0, 0, 0, 7, 5, .22)
    box('Plaster', wall, 0, 0, .22, 6.7, 4.7, 2.8)
    pieces.append(pl.prism('Roof', pl.mat('tile', roof), [(-3.5,3.02),(3.5,3.02),(0,4.3)],5))
    box('Door surround', frame, 0, -2.37, .22, 1.22, .09, 2.16)
    box('Door leaf', '423e38', 0, -2.43, .22, .98, .06, 2.01)
    box('Handle', 'd6bb79', .34, -2.47, 1.15, .09, .03, .07)
    for x in (-2.05, 2.05):
        box('Window frame', frame, x, -2.37, 1.07, 1.27, .09, 1.2)
        box('Glass', '789da3', x, -2.43, 1.18, 1.06, .05, .98)
        if level:
            box('Sill', 'dac9ae', x, -2.40, 1.04, 1.42, .19, .095)
            for dx in (-.71,.71):
                box('Shutter', frame, x+dx, -2.40, 1.12, .17, .09, 1.07)
        if level==2:
            box('Planter', 'a7664d', x, -2.46, .88, .91, .13, .16)
            for dx in (-.28,0,.28):
                pieces.append(pl.ball('Leaves', pl.mat('leaf', '679259'), x+dx, -2.46, 1.05, .12,.06,.09,sub=1))
    if level:
        box('Base trim', '9d937a', 0, 0, .22, 6.75, 4.74, .29)
    if level==2:
        box('Lintel', 'd2bd94', 0, -2.39, 2.38, 1.55, .13, .15)
        for x in (-3.19,3.19):
            box('Corner trim', 'd2bd94', x, -2.36, .52, .24, .07, 2.45)
    export('evolution', 'ev_home_'+name, pieces)
