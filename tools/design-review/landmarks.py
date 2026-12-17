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


only = set(sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else set()
for n, f in list(globals().items()):
    if n in ('station', 'sunbed', 'yacht', 'fountain', 'windmill', 'quaycrane', 'ferris', 'carousel', 'watertower', 'lighthouse', 'gantry', 'monument', 'signalbox', 'solar', 'trainstop'):
        build(n, f)
