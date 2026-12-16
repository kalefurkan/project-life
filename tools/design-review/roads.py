"""Build modular road samples for the design catalogue in metres."""
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from furnishings import export, reset, pl

ROAD = 4.4
LENGTH = 8.0
WALK = 1.35

for kind in ('straight', 'crosswalk', 'corner', 'junction', 'street_sign'):
    reset()
    asphalt = pl.mat('asphalt', '46525a')
    concrete = pl.mat('pavement', 'bec1b5')
    curb = pl.mat('curb', 'd5cfc0')
    paint = pl.mat('marking', 'f3e8cd')
    iron = pl.mat('pole', '31444c')
    pieces = []

    def block(name, material, x, y, z, w, d, h):
        pieces.append(pl.block(name, material, x, y, z, w, d, h))

    def lane(x, y, width, length):
        block('Asphalt', asphalt, x, y, 0, width, length, .10)

    if kind == 'street_sign':
        pieces.append(pl.cyl('Post', iron, 0, 0, 0, .043, 2.25, 12))
        block('Base', concrete, 0, 0, 0, .25, .25, .08)
        block('Street plate', pl.mat('enamel', '28746b'), .23, 0, 1.91, .65, .055, .24)
        block('Underline', paint, .23, -.031, 1.964, .50, .008, .025)
    elif kind in ('corner', 'junction'):
        lane(0, 0, ROAD, LENGTH)
        reach = (LENGTH - ROAD) / 2
        east = ROAD / 2 + reach / 2
        lane(east, 0, reach, ROAD)
        if kind == 'junction':
            lane(-east, 0, reach, ROAD)
        for x in (-1, 1):
            for y in (-1, 1):
                block('Corner pavement', concrete, x*east, y*east, 0, reach, reach, .21)
                block('Kerb', curb, x*east, y*(ROAD/2+.055), .10, reach, .11, .12)
                block('Kerb', curb, x*(ROAD/2+.055), y*(east+.055), .10, .11, reach-.11, .12)
        if kind == 'corner':
            block('Continuous pavement', concrete, -east, 0, 0, reach, ROAD, .21)
            block('Kerb', curb, -(ROAD/2+.055), 0, .10, .11, ROAD, .12)
    else:
        lane(0, 0, ROAD, LENGTH)
        for sign in (-1, 1):
            block('Pavement', concrete, sign*(ROAD/2+WALK/2), 0, 0, WALK, LENGTH, .20)
            block('Kerb', curb, sign*(ROAD/2+.058), 0, .20, .116, LENGTH, .022)
        for y in (-3, -1, 1, 3):
            if kind == 'straight' or abs(y) > 2:
                block('Lane marking', paint, 0, y, .102, .09, .86, .004)
        if kind == 'crosswalk':
            for i in range(-4, 5):
                block('Crosswalk stripe', paint, i*.45, 0, .102, .24, 1.65, .004)

    export('roads', 'rd_'+kind, pieces)
