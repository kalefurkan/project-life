"""Landmarks of the other neighbourhoods that stood as plain boxes in Unity: station, sunbed, yacht, fountain, windmill,
quay crane, ferris wheel, carousel, water tower, lighthouse, container gantry, monument, signal box, solar field, train stop.
Same palette as the approved buildings; Unity stretches each model to the footprint the world data gives, so only the
proportions matter. Usage: blender -b -P tools/design-review/landmarks.py [-- name ...]"""
import math
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from furnishings import export, reset, pl

WALL, ROOF, STEEL, DARK, WHITE, RED, GLASS, WOOD, STONE, WATER = 'e5d6b7', '8c4a3b', '8d9ba3', '39434a', 'f4f2ec', 'c24a3a', '789da3', 'b58a5e', 'b9b4a4', '7fb4c4'
made = []


def M(c, rough=.75, metal=0.):
    return pl.mat('lm_' + c, c, rough, metal)


def blk(c, x, y, z, w, d, h, bevel=0.):
    made.append(pl.block('b', M(c), x, y, z, w, d, h, bevel))


def cyl(c, x, y, z, r, h, seg=14, r2=None, axis='Z'):
    made.append(pl.cyl('c', M(c), x, y, z, r, h, seg, r2, axis=axis))


def ball(c, x, y, z, rx, ry=None, rz=None, sub=1):
    made.append(pl.ball('s', M(c), x, y, z, rx, ry, rz, sub))


def bar(c, a, b, t=.12):
    """A square beam between two points (x, y, z)."""
    ax, ay, az = a; bx, by, bz = b
    length = math.dist(a, b); o = pl.block('beam', M(c, .5, .5), 0, 0, 0, t, t, length)
    o.data.transform(__import__('mathutils').Matrix.Translation((0, 0, -length / 2)))
    d = __import__('mathutils').Vector((bx - ax, by - ay, bz - az)); o.location = ((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); made.append(o)


def build(name, fn):
    if only and name not in only:
        return
    reset(); made.clear(); fn(); export('landmarks', 'cb_k_' + name, list(made)); print('LANDMARK', name)


def station():                      # small stop building: platform, canopy, clock, bench
    blk('999487', 0, 0, 0, 3.6, 2.4, .2)
    blk(WALL, 0, .35, .2, 3.0, 1.5, 2.2, .04); blk(ROOF, 0, 0, 2.4, 3.6, 2.4, .22, .05)
    blk(GLASS, -.8, -.45, .75, .8, .06, 1.0); blk(GLASS, .8, -.45, .75, .8, .06, 1.0); blk('423e38', 0, -.45, .2, .7, .06, 1.7)
    cyl(WHITE, 0, -.5, 2.0, .26, .06, 16, axis='Y'); blk(WOOD, 0, -.8, .2, 1.6, .4, .06); blk(DARK, 0, -.8, .26, 1.6, .4, .04)
    cyl(STEEL, 1.55, -.95, 0, .06, 3.0, 8)


def sunbed():
    blk(WHITE, 0, .15, .28, 1.8, .8, .1, .03); blk(WHITE, 0, .62, .28, 1.8, .36, .1, .03)
    o = pl.block('back', M(WHITE), 0, .55, .36, 1.8, .06, .55); o.rotation_euler[0] = -.9; made.append(o)
    for x in (-.8, .8):
        blk(STEEL, x, .1, 0, .06, .06, .3); blk(STEEL, x, 1.0, 0, .06, .06, .3)
    blk(RED, 0, -.2, .28, 1.8, .6, .12, .04)


def yacht():                        # hull along y, bow at +y
    blk(WHITE, 0, 0, .0, 2.4, 6.2, .9, .35)
    ball(WHITE, 0, 3.0, .45, 1.2, 1.2, .45)
    blk('2f4a5c', 0, 0, .9, 2.45, 6.3, .12, .2)
    blk(WHITE, 0, -.6, 1.0, 1.7, 2.8, .9, .15); blk(GLASS, 0, -.6, 1.35, 1.75, 2.4, .35)
    blk(WHITE, 0, -.6, 1.9, 1.5, 2.2, .12, .04)
    cyl(STEEL, 0, 1.2, .98, .05, 3.4, 8); blk(RED, 0, 1.25, 3.5, .04, 1.2, .6)


def fountain():
    cyl(STONE, 0, 0, 0, 1.7, .5, 24); cyl(WATER, 0, 0, .46, 1.5, .06, 24)
    cyl(STONE, 0, 0, .5, .35, 1.4, 12, .25); cyl(STONE, 0, 0, 1.8, 1.0, .25, 20, .7); cyl(WATER, 0, 0, 2.03, .85, .05, 20)
    cyl(STONE, 0, 0, 2.05, .16, .8, 10, .1); ball(WATER, 0, 0, 3.0, .28, .28, .36)


def windmill():                     # tower, nacelle, three blades (front is -y)
    cyl(WHITE, 0, 0, 0, .9, 9.5, 12, .45)
    blk(WHITE, 0, 0, 9.5, .9, 1.7, .9, .15); cyl(DARK, 0, -.95, 10.0, .32, .3, 10, axis='Y')
    for k in range(3):
        a = k * math.tau / 3 + .3
        bar(WHITE, (0, -1.05, 10.0), (math.cos(a) * 6.5, -1.05, 10.0 + math.sin(a) * 6.5), .38)
    cyl(STEEL, 0, 0, 0, 1.1, .3, 12)


def quaycrane():                    # container crane over the water side (-y), legs along x
    for x in (-3, 3):
        for y in (-.9, .9):
            bar(RED, (x, y, 0), (x, y, 11), .3)
    blk(RED, 0, 0, 11, 7.2, 2.4, .5); blk(RED, 0, -4.5, 11.3, 1.2, 9.0, .6)
    bar(STEEL, (0, -9, 11.6), (0, 0, 15.4), .2); bar(STEEL, (0, 0, 15.4), (0, 3, 11.6), .2)
    blk(DARK, 0, -2.5, 8.8, 1.4, 1.2, 2.4); bar(DARK, (0, -2.5, 9), (0, -2.5, 11), .06)
    blk(STEEL, -3.5, 1.0, 0, 7.0, .3, .35)


def ferris():                       # wheel standing in the x-z plane, thin along y
    R, hub = 5.6, 6.6
    cyl(STEEL, 0, 0, hub, .35, 1.0, 10, axis='Y')
    for k in range(12):
        a = k * math.tau / 12
        p = (math.cos(a) * R, 0, hub + math.sin(a) * R)
        bar(STEEL, (0, 0, hub), p, .1)
        q = (math.cos(a + math.tau / 12) * R, 0, hub + math.sin(a + math.tau / 12) * R); bar(WHITE, p, q, .14)
        blk([RED, 'e9a93b', '4f9a63', '3f7fb0'][k % 4], p[0] - .4, -.45, p[2] - .75, .8, .9, .75, .08)
    for s in (-1, 1):
        bar(DARK, (s * 2.2, -.9, 0), (0, 0, hub), .3); bar(DARK, (s * 2.2, .9, 0), (0, 0, hub), .3)


def carousel():
    cyl('999487', 0, 0, 0, 2.3, .3, 24); cyl(WOOD, 0, 0, .3, .3, 2.3, 10)
    cyl(RED, 0, 0, 2.6, 2.3, .15, 24, .3); cyl('e9a93b', 0, 0, 2.75, 1.6, .5, 24, .05)
    for k in range(6):
        a = k * math.tau / 6; x, y = math.cos(a) * 1.5, math.sin(a) * 1.5
        cyl(STEEL, x, y, .3, .05, 2.3, 6); blk(WHITE if k % 2 else 'dac9ae', x - .3, y - .15, .75, .6, .3, .55, .08)


def watertower():
    for x in (-1.3, 1.3):
        for y in (-1.3, 1.3):
            bar(STEEL, (x * 1.1, y * 1.1, 0), (x * .8, y * .8, 6.2), .22)
    bar(STEEL, (-1.2, -1.2, 3.0), (1.2, 1.2, 3.0), .1); bar(STEEL, (1.2, -1.2, 3.0), (-1.2, 1.2, 3.0), .1)
    cyl(STEEL, 0, 0, 6.1, 2.0, .25, 20); cyl('e9eef0', 0, 0, 6.35, 2.0, 2.2, 20); cyl(RED, 0, 0, 8.55, 2.0, .9, 20, .05)


def lighthouse():
    cyl('c8b89a', 0, 0, 0, 2.3, .8, 16)
    cyl(WHITE, 0, 0, .8, 1.9, 5.4, 16, 1.2); cyl(RED, 0, 0, 6.2, 1.55, 1.8, 16, 1.2); cyl(WHITE, 0, 0, 8.0, 1.35, 3.6, 16, 1.05)
    cyl(DARK, 0, 0, 11.6, 1.8, .3, 16); cyl(GLASS, 0, 0, 11.9, 1.0, 1.6, 12); cyl(RED, 0, 0, 13.5, 1.25, .9, 12, .05)
    ball('f6d77a', 0, 0, 12.7, .5, .5, .5); cyl(DARK, 0, 0, 14.4, .06, 1.4, 6)


def gantry():                       # container gantry: two portal frames and a beam
    for x in (-4, 4):
        for y in (-1.1, 1.1):
            bar('e9a93b', (x, y, 0), (x, y, 11.5), .3)
        bar('e9a93b', (x, -1.1, 6), (x, 1.1, 11.5), .12)
    blk('e9a93b', 0, 0, 11.5, 9.0, 2.6, .55); blk(DARK, 1.0, 0, 9.6, 1.3, 1.6, 1.9)
    for y in (-.9, .9):
        blk(STEEL, -4.4, y - .15, 0, 8.8, .3, .3)


def monument():
    blk('c8b89a', 0, 0, 0, 3.2, 3.2, .45, .05); blk(STONE, 0, 0, .45, 2.3, 2.3, .7, .05); blk('c8b89a', 0, 0, 1.15, 1.5, 1.5, 1.4, .04)
    pl_ = pl.prism('top', M(STONE), [(-.55, 2.55), (.55, 2.55), (0, 4.4)], 1.1); made.append(pl_)
    pl_.location = (0, 0, 0); blk('d6bb79', 0, -.77, 1.7, .6, .04, .5)


def signalbox():
    blk(WALL, 0, 0, 0, 3.6, 3.6, 3.0, .06); blk(GLASS, 0, -1.9, 1.6, 3.0, .08, 1.0); blk(ROOF, 0, 0, 3.0, 4.0, 4.0, .3, .08)
    blk('423e38', -1.1, -1.82, 0, .8, .08, 1.5); blk(STEEL, 1.5, -1.5, 0, .3, .3, 3.0)
    for k, c in enumerate((RED, 'e9a93b', '4f9a63')):
        ball(c, 1.5, -1.7, 3.35 + k * .4, .12)


def solar():                        # a row of tilted panels (front is -y)
    for k in range(4):
        x = -4.5 + k * 3.0
        o = pl.block('panel', M('2f4a5c', .3, .5), x, 0, 1.0, 2.7, 3.6, .08); o.rotation_euler[0] = .5; made.append(o)
        blk(STEEL, x + .5, .9, 0, .1, .1, 1.3); blk(STEEL, x + 2.2, .9, 0, .1, .1, 1.3)


def trainstop():                    # long platform with a shelter
    blk('999487', 0, 0, 0, 14, 1.2, .5); blk('f0d36a', 0, -.52, .5, 14, .1, .02)
    for x in (-3.4, 3.4):
        cyl(STEEL, x, .1, .5, .07, 2.1, 8)
    blk(ROOF, 0, .1, 2.6, 8.4, 1.1, .16, .04); blk(WOOD, 0, .35, .5, 4.2, .4, .08)
    cyl(DARK, 6, 0, .5, .05, 1.9, 8); blk(WHITE, 5.5, -.1, 2.1, 1.0, .08, .5)


def airliner():                     # fuselage along y (nose at -y), wings along x
    cyl(WHITE, 0, 5.6, 1.5, .95, 11.2, 16, axis='Y')
    cyl(WHITE, 0, -5.6, 1.5, .95, 1.5, 16, r2=.15, axis='Y'); ball(WHITE, 0, -5.8, 1.5, .5, .6, .5)
    cyl(WHITE, 0, 5.6, 1.5, .95, 1.5, 16, r2=.3, axis='Y')
    cyl(RED, 0, 5.6, 1.5, .965, .3, 16, axis='Y'); blk(GLASS, 0, -4.9, 1.9, 1.3, .5, .3, .08)
    for s in (-1, 1):
        o = pl.block('w', M(WHITE), s * 3.2, .6, 1.35, 6.6, 2.2, .14); o.rotation_euler[2] = s * .5; made.append(o)
        cyl(STEEL, s * 2.5, -.6, 1.0, .42, 1.5, 12, axis='Y'); cyl(DARK, s * 2.5, -2.05, 1.0, .3, .12, 12, axis='Y')
        blk(WHITE, s * 1.3, 8.0 - 2.7, 1.9, 2.4, 1.0, .1)
        blk(STEEL, s * .6, -3.4, 0, .12, .12, .75); cyl(DARK, s * .6, -3.4, 0, .2, .18, 10, axis='X')
    blk(RED, 0, 5.8 - 1.3, 2.3, .14, 1.8, 2.2, .03)
    blk(STEEL, 0, -4.4, 0, .12, .12, .75); blk(STEEL, -2.2, .6, 0, .12, .12, 1.0); blk(STEEL, 2.2, .6, 0, .12, .12, 1.0)


def propplane():                    # small single-engine plane, nose at -y
    cyl(WHITE, 0, 1.6, .9, .45, 4.4, 12, r2=.18, axis='Y'); cyl(RED, 0, -2.8, .9, .47, .3, 12, axis='Y')
    ball(WHITE, 0, -.4, 1.05, .5, 1.1, .38); blk(GLASS, 0, -.5, 1.2, .6, .9, .25, .08)
    blk(WHITE, 0, -.3, 1.45, 7.0, 1.1, .1, .03); blk(RED, 0, -.3, 1.43, 7.0, .2, .12)
    blk(WHITE, 0, 3.0, 1.1, 2.5, .7, .08); blk(RED, 0, 3.15, 1.1, .1, .6, .9, .02)
    blk(DARK, 0, -3.0, .52, 1.8, .06, .12); blk(DARK, 0, -3.02, .5, .14, .14, 1.0)
    blk(STEEL, -.8, -.6, 0, .08, .08, .8); blk(STEEL, .8, -.6, 0, .08, .08, .8); blk(STEEL, 0, 2.6, 0, .08, .08, .5)


def helicopter():                   # body along x, tail to +x, rotor on top
    ball(RED, -.7, 0, 1.0, 1.3, .8, .85); blk(GLASS, -1.55, 0, 1.0, .5, .9, .6, .1)
    cyl(RED, .3, 0, 1.05, .22, 2.6, 8, r2=.1, axis='X'); blk(RED, 2.6, 0, 1.0, .1, .1, .9); blk(DARK, 2.55, .08, 1.15, .06, .04, .5)
    cyl(DARK, -.7, 0, 1.8, .1, .35, 8)
    for a in (0, math.pi / 2):
        o = pl.block('rotor', M(DARK), -.7, 0, 2.15, 5.8, .22, .05); o.rotation_euler[2] = a * 0 + (0.0 if a == 0 else math.pi / 2); made.append(o)
    for y in (-.55, .55):
        blk(STEEL, -.9, y, .1, 2.4, .08, .08); blk(STEEL, -1.4, y, .1, .06, .06, .45); blk(STEEL, -.3, y, .1, .06, .06, .45)


def baggage():                      # baggage cart train: low trolley with cases
    blk(DARK, 0, 0, .25, 4.0, 1.3, .12, .02)
    for x in (-1.6, 0, 1.6):
        cyl(DARK, x - .5, -.55, .0, .22, .1, 10, axis='Y'); cyl(DARK, x + .5, -.55, .0, .22, .1, 10, axis='Y')
    for x, c in ((-1.4, RED), (-.5, '3c5a7a'), (.4, WOOD), (1.3, RED)):
        blk(c, x, 0, .37, .75, .9, .5, .06)
    blk(STEEL, 2.15, 0, .3, .5, .1, .06)


def controltower():                 # shaft, wide glass cab, roof, mast
    cyl(WALL, 0, 0, 0, 1.5, 12.0, 14, r2=1.0); cyl(WHITE, 0, 0, 12.0, 1.9, .35, 14, r2=2.3)
    cyl(GLASS, 0, 0, 12.35, 2.35, 2.6, 14, r2=2.5); cyl(WHITE, 0, 0, 14.95, 2.7, .3, 14)
    cyl(DARK, 0, 0, 15.25, 1.2, .5, 12, r2=.8); cyl(STEEL, 0, 0, 15.75, .05, 1.8, 6)
    blk(RED, 0, -1.45, 6.0, 1.0, .1, .5); blk(DARK, 0, -1.55, 0, 1.0, .1, 2.0)


def hangarhall():                   # hall with a curved roof and a big door on the front (-y)
    blk(WALL, 0, 0, 0, 13, 10, 5.4, .05)
    blk(STEEL, 0, 0, 5.4, 13.2, 10.2, 1.2, .5); blk('bfc4c8', 0, 0, 6.5, 11.5, 9.8, .9, .45); blk('bfc4c8', 0, 0, 7.2, 8.5, 9.4, .8, .35)
    blk(DARK, 0, -5.02, 0, 9.5, .12, 4.4); blk(STEEL, 0, -5.1, 4.4, 9.8, .14, .18)
    for x in (-4.6, -2.3, 0, 2.3, 4.6):
        blk('5d6870', x, -5.12, 0, .06, .06, 4.4)
    blk(RED, 5.9, -5.08, 1.2, .6, .08, .6)


def tanker():                       # oil tanker along x, bridge aft (+x)
    blk('2f4a5c', 0, 0, 0, 22, 6.2, 2.0, .6); blk(RED, 0, 0, 2.0, 22, 6.2, 1.0, .4); blk(WHITE, 0, 0, 0, 21.8, 6.25, .4, .3)
    blk('6a7a82', -1.5, 0, 3.0, 17, 5.4, .3, .1)
    for x in (-8, -4, 0, 4):
        cyl(STEEL, x, 0, 3.2, .34, 1.1, 10, axis='Y'); blk(STEEL, x, 0, 3.2, .1, 4.8, .1)
    blk(WHITE, 8.2, 0, 3.0, 4.4, 5.2, 2.6, .1); blk(GLASS, 8.2, -2.62, 4.3, 3.6, .05, .5); blk(WHITE, 8.4, 0, 5.6, 3.2, 4.4, 1.2, .1)
    blk(GLASS, 8.4, -2.22, 6.2, 3.0, .05, .4); cyl(RED, 9.6, 0, 5.6, .6, 1.6, 10); cyl(DARK, 9.6, 0, 7.0, .62, .2, 10)
    blk(WHITE, -9.8, 0, 3.0, .5, .5, 1.2)


def cargoship():                    # container ship along x, containers fore, bridge aft
    blk('2f4a5c', 0, 0, 0, 40, 7.4, 3.0, 1.0); blk(RED, 0, 0, 3.0, 40, 7.4, 1.2, .5); blk('2f4a5c', -19, 0, 0, 3, 3, 3.0, .3)
    cols = ('c24a3a', '3c5a7a', '5a8a5a', 'd2a23a', 'b0b6ba', '8c4a3b')
    for i, x in enumerate(range(-15, 8, 3)):
        for j, y in enumerate((-2.3, -.75, .75, 2.3)):
            hgt = 3 if (i + j) % 3 else 2
            for lv in range(hgt):
                blk(cols[(i * 2 + j + lv) % 6], x, y, 4.2 + lv * 1.3, 2.9, 1.45, 1.25)
    blk(WHITE, 15.2, 0, 4.2, 6.0, 6.2, 3.6, .1); blk(GLASS, 15.2, -3.12, 6.5, 5.0, .05, .6)
    blk(WHITE, 15.4, 0, 7.8, 4.4, 5.4, 1.3, .1); blk(GLASS, 15.4, -2.72, 8.4, 3.6, .05, .5)
    cyl(RED, 16.8, 0, 7.8, .8, 1.3, 10); cyl(DARK, 16.8, 0, 9.0, .82, .2, 10)


def hull():                         # ship hull being built: keel, frames along x, planking on the left half, scaffolding
    blk('6a5a4a', 0, 0, 0, 24, 1.4, .5); blk('2f4a5c', 0, 0, .5, 22, 2.4, .5, .2)
    for k in range(13):
        x = -11 + k * 22 / 12
        t = 1 - (abs(x) / 11.0) ** 2.2 * .55
        for s in (-1, 1):
            blk(STEEL, x, s * (1.0 + 2.1 * t), .6, .22, .22, 2.2 + 4.2 * t)
            blk(STEEL, x, s * (.5 + 1.2 * t), .6, .22, 1.0 * t + .4, .22)
        blk(STEEL, x, 0, 3.4 + 3.0 * t, .22, 5.2 * t + 1.0, .2)
    for side in (-1, 1):
        for z in (1.0, 2.2, 3.4):
            blk(RED if side < 0 else '2f4a5c', -5.5, side * 2.2, z, 11, .14, 1.0)
    for y in (-3.8, 3.8):
        for x in (-9, -3, 3, 9):
            blk(WOOD, x, y, 0, .3, .3, 6.5)
        blk(WOOD, 0, y, 3.2, 20, .25, .14); blk(WOOD, 0, y, 5.6, 20, .25, .14)


def plates():                       # stack of steel plates on a pallet
    blk(WOOD, 0, 0, 0, 3.0, 1.6, .2)
    for k in range(5):
        blk('7c8a92' if k % 2 else '939fa6', 0, 0, .2 + k * .16, 2.8, 1.5, .14, .03)


def headframe():                    # mine headframe: A-frame tower with wheels on top and a hut
    for x in (-1.5, 1.5):
        bar(STEEL, (x, -1.4, 0), (x * .3, -.2, 11), .35); bar(STEEL, (x, 1.4, 0), (x * .3, .2, 11), .35)
    for z in (3, 6, 8.5):
        bar(DARK, (-1.2 + (z / 11) * .8, 0, z), (1.2 - (z / 11) * .8, 0, z), .2)
    cyl(DARK, 0, .55, 11.2, 1.1, .3, 18, axis='Y'); cyl(DARK, 0, -.25, 11.2, 1.1, .3, 18, axis='Y'); cyl(RED, 0, .15, 11.2, .2, .7, 10, axis='Y')
    blk('8a8f93', 0, 0, 0, 3.6, 3.6, .3); blk(WOOD, 0, 1.4, 0, 2.2, 1.4, 2.0, .06); blk(ROOF, 0, 1.4, 2.0, 2.4, 1.6, .15)


def conveyor():                     # sloped belt on trestles, rising to +x
    o = pl.block('belt', M(DARK), 0, 0, 1.6, 7.6, .8, .3); o.rotation_euler[1] = -.28; made.append(o)
    o = pl.block('rail', M(STEEL), 0, -.45, 1.7, 7.6, .08, .5); o.rotation_euler[1] = -.28; made.append(o)
    o = pl.block('rail', M(STEEL), 0, .45, 1.7, 7.6, .08, .5); o.rotation_euler[1] = -.28; made.append(o)
    for x, z in ((-3, .8), (-.5, 1.6), (2, 2.5), (3.4, 3.0)):
        blk(STEEL, x, -.4, 0, .12, .12, z + .9); blk(STEEL, x, .4, 0, .12, .12, z + .9)
    cyl(RED, 3.7, 0, 2.7, .45, .0, 8); blk(RED, -3.4, 0, .0, .9, 1.1, 1.0, .1)


def spoil():                        # spoil heap of rock, with a path
    ball('7a6a58', 0, 0, 0, 4.7, 3.8, 4.4, 2); ball('8a7a66', -1.6, .8, 0, 2.6, 2.4, 3.0, 2); ball('6a5b4c', 2.0, -.6, 0, 2.2, 2.0, 2.4, 2)
    for p in ((-3, -2), (3, 2), (0, -3), (1, 3)):
        ball('5a4d40', p[0], p[1], 0, .6, .55, .35, 1)


def damwall():                      # concrete gravity dam along x; the water side (-y) slopes
    blk('b7b9b5', 0, 1.1, 0, 90, 2.8, 7.0, .1); blk('a6a9a4', 0, -.9, 0, 90, 1.4, 5.6, .1)
    blk('8f938f', 0, -2.0, 0, 90, 1.0, 3.0, .1); blk('c6c8c4', 0, 1.1, 7.0, 90, 3.0, .5, .1)
    for x in range(-42, 43, 12):
        blk('939792', x, 1.1, 7.5, .25, 3.1, .08); blk(DARK, x, 2.5, 7.5, .1, .1, 1.1)
    blk(STEEL, 0, 2.5, 8.55, 90, .1, .08)
    for x in (-24, -8, 8, 24):
        blk(STEEL, x, -2.0, 0, 5.6, .3, 3.4); blk(DARK, x, -2.05, 2.8, 5.8, .4, .3)


def powerhouse():                   # turbine hall with a high roof and penstocks to the dam side (-y)
    blk(WALL, 0, 1.2, 0, 16, 3.6, 3.8, .06); blk(ROOF, 0, 1.2, 3.8, 16.4, 3.9, .25, .06)
    for x in range(-6, 7, 3):
        blk(GLASS, x, -.6, 1.7, 1.5, .06, 1.2)
    blk(DARK, 6.4, -.62, 0, 1.4, .06, 2.0); blk(STEEL, 0, 1.2, 4.05, 13, .6, .35)
    for x in (-5, 0, 5):
        cyl('7c8a92', x, -2.8, 2.0, .9, 3.2, 14, axis='Y'); blk(STEEL, x, -3.2, 0, 1.0, .4, 2.0)


def substation():                   # fenced yard: transformers and a gantry frame
    for x in (-4.5, 0, 4.5):
        blk('6f7e86', x, -.3, .3, 2.0, 1.6, 1.6, .06); cyl(WHITE, x - .5, -.3, 1.9, .14, .7, 8); cyl(WHITE, x, -.3, 1.9, .14, .7, 8); cyl(WHITE, x + .5, -.3, 1.9, .14, .7, 8)
        blk(DARK, x, -.3, 0, 2.2, 1.8, .3)
    for x in (-6, -1.5, 3, 6.4):
        blk(STEEL, x, 1.8, 0, .14, .14, 3.6)
    blk(STEEL, 0, 1.8, 3.4, 13.0, .14, .14); blk(STEEL, 0, 1.8, 2.5, 13.0, .1, .1)
    for x in (-4.5, 0, 4.5):
        cyl(WHITE, x, 1.8, 3.0, .12, .4, 8)
    for x in (-6.8, 6.8):
        blk(STEEL, x, 0, 0, .06, 5.4, 1.5)
    blk(STEEL, 0, -2.7, 0, 13.8, .06, 1.5); blk(STEEL, 0, 2.7, 0, 13.8, .06, 1.5)
    blk(WALL, 5.6, -1.6, 0, 2.4, 1.6, 2.2, .04); blk(ROOF, 5.6, -1.6, 2.2, 2.6, 1.8, .12)


def nets():                         # fishing nets hung on poles to dry
    for x in (-1.8, 1.8):
        blk(WOOD, x, 0, 0, .12, .12, 1.4)
    blk(WOOD, 0, 0, 1.3, 4.0, .1, .1)
    for k in range(7):
        blk('8a9a9a', -1.6 + k * .55, 0, .2, .06, .05, 1.1)
    blk('7a8a8a', 0, 0, .75, 3.6, .04, .06); blk('7a8a8a', 0, 0, .45, 3.6, .04, .06)
    blk(WOOD, 0, .7, 0, 1.2, .5, .28); blk(RED, -.7, .7, .28, .3, .3, .12)


def pen():                          # animal pen: posts, rails and a little shelter
    for x in (-2.8, -1, 1, 2.8):
        for y in (-1.6, 1.6):
            blk(WOOD, x, y, 0, .14, .14, 1.0)
    for z in (.4, .8):
        blk(WOOD, 0, -1.6, z, 5.8, .06, .08); blk(WOOD, 0, 1.6, z, 5.8, .06, .08)
        blk(WOOD, -2.8, 0, z, .06, 3.2, .08); blk(WOOD, 2.8, 0, z, .06, 3.2, .08)
    blk('c8b27a', 0, 0, 0, 5.6, 3.0, .04); blk(WOOD, 1.6, .6, 0, 1.6, 1.2, .8); blk(ROOF, 1.6, .6, .8, 1.8, 1.4, .12)


def platform():                     # long low platform with a yellow safety edge
    blk('999487', 0, 0, 0, 60, 4, .4); blk('f0d36a', 0, -1.75, .4, 60, .22, .02)
    for x in range(-27, 28, 9):
        blk(STEEL, x, .8, .4, .08, .08, 1.6); blk(WHITE, x, .8, 1.4, .6, .06, .3)
    blk(ROOF, 0, 1.2, 2.2, 10, 1.6, .12, .04); blk(WOOD, 0, 1.4, .4, 4, .4, .08)


def stadium():                      # oval bowl: stepped stands, pitch, roof ring, floodlights
    n = 32
    for k in range(n):
        a = 2 * math.pi * k / n; ca, sa = math.cos(a), math.sin(a)
        rot = math.atan2(15 * ca, -17.5 * sa) - math.pi / 2
        for step, (rr, hgt, col) in enumerate(((16.2, 8.2, 'd9d3c6'), (14.6, 6.6, 'c9c3b4'), (13.0, 5.0, 'd9d3c6'), (11.6, 3.4, 'c9c3b4'))):
            f = rr / 16.2
            o = pl.block('st', M(col), 17.9 * f * ca * 1.0, 15.4 * f * sa * 1.0, 0, 1.6, 2 * math.pi * 17 * f / n * 1.2, hgt, 0); o.rotation_euler[2] = rot; made.append(o)
    blk('5a8a4a', 0, 0, 0, 22, 17, .2); blk('f4f2ec', 0, 0, .21, .12, 17, .01); blk('f4f2ec', 0, 0, .21, 22, .12, .01)
    for k in range(n):
        a = 2 * math.pi * k / n
        o = pl.block('roof', M('8d9ba3'), 15.4 * math.cos(a) * 1.0, 13.2 * math.sin(a), 8.3, 2.6, 2 * math.pi * 16 / n * 1.25, .3, 0)
        o.rotation_euler[2] = math.atan2(15 * math.cos(a), -17.5 * math.sin(a)) - math.pi / 2; made.append(o)
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        cyl(STEEL, sx * 16, sy * 13.4, 0, .22, 9.0, 8); blk(WHITE, sx * 16, sy * 13.4, 9.0, 1.6, .5, .6)
    blk(DARK, 0, -15.2, 0, 3.0, .3, 2.0)


only = set(sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else set()
for n, f in list(globals().items()):
    if n in ('station', 'sunbed', 'yacht', 'fountain', 'windmill', 'quaycrane', 'ferris', 'carousel', 'watertower', 'lighthouse', 'gantry', 'monument', 'signalbox', 'solar', 'trainstop', 'airliner', 'propplane', 'helicopter', 'baggage', 'controltower', 'hangarhall', 'tanker', 'cargoship', 'hull', 'plates', 'headframe', 'conveyor', 'spoil', 'damwall', 'powerhouse', 'substation', 'nets', 'pen', 'platform', 'stadium'):
        build(n, f)
