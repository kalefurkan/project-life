"""Project Life nature and street furniture set (Blender Python), low-poly in the style of the city building set.

One model per kind with its colours baked in (trees, bushes and rocks come in variants, so a street of them is not
uniform). Pivot at the bottom centre, front (bench seat, lamp arm) on glTF +Z. The game places them as instanced
meshes (apps/game-client/src/art/photo-props.ts), so a whole neighbourhood of trees costs a few draw calls.
Lamp glass is named *glass* so it lights up at night.

Usage: blender -b -P tools/generators/city-nature.py -- <kind> <out without .glb>
       blender -b -P tools/generators/city-nature.py -- all <out dir>
"""
import sys, os, math, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl
from mathutils import Matrix

LEAF = {'green': ('4f7d3c', '5f9147', '75a552'), 'deep': ('3f7050', '4e8560', '66a074'), 'lime': ('6f8f38', '86a545', 'a0ba58'),
        'autumn': ('b1702f', 'cb8a37', 'dda648'), 'red': ('9b4a32', 'b55c3a', 'c97848'), 'pine': ('2f5d46', '366a4e', '46825f')}


def M(name, color, rough=.85, metal=0., emit=0.):
    return pl.mat(name, color, rough, metal, emit)


def broad(parts, r, tone, tall=1., shape='round'):
    bark = M('nt_bark', '6b4f3a')
    parts.append(pl.cyl('trunk', bark, 0, 0, 0, .2, 1.8 * tall, 7, .13))
    leaves = [M('nt_leaf_%s_%d' % (tone, i), c) for i, c in enumerate(LEAF[tone])]
    if shape == 'round':
        blobs = [(0, 0, 2.6, 1.1), (.75, .2, 2.3, .75), (-.7, -.2, 2.35, .78), (.1, -.7, 2.2, .7), (-.2, .75, 2.25, .68), (.1, .05, 3.25, .8)]
    elif shape == 'oval':
        blobs = [(0, 0, 2.5, .9), (0, 0, 3.3, .85), (0, 0, 4.0, .6), (.35, .2, 2.2, .6), (-.3, -.25, 2.9, .6)]
    else:  # wide, low crown
        blobs = [(0, 0, 2.3, 1.25), (1.0, .2, 2.1, .85), (-1.0, -.1, 2.15, .9), (.2, .9, 2.1, .75), (-.1, -.9, 2.2, .8)]
    for n, (x, y, z, s) in enumerate(blobs):
        s *= r.uniform(.92, 1.08)
        parts.append(pl.ball('crown%d' % n, leaves[n % 3], x * r.uniform(.9, 1.1), y * r.uniform(.9, 1.1), z * tall, s, s, s * .86, sub=1))


def pine(parts, r, tall=1.):
    parts.append(pl.cyl('trunk', M('nt_bark', '654a36'), 0, 0, 0, .16, 1.0, 6))
    cols = LEAF['pine'] + ('3d7656',)
    for t in range(4):
        parts.append(pl.cyl('tier%d' % t, M('nt_needle_%d' % t, cols[t]), 0, 0, (.65 + t * .72) * tall, 1.15 - t * .25, 1.2 * tall, 8, .04))


def poplar(parts, r):
    parts.append(pl.cyl('trunk', M('nt_bark', '6b4f3a'), 0, 0, 0, .14, 1.4, 6, .1))
    for n, z in enumerate((2.0, 3.0, 3.9, 4.6)):
        s = (.62, .7, .58, .38)[n]
        parts.append(pl.ball('crown%d' % n, M('nt_leaf_deep_%d' % (n % 3), LEAF['deep'][n % 3]), 0, 0, z, s, s, s * 1.5, sub=1))


def birch(parts, r):
    parts.append(pl.cyl('trunk', M('nt_birch', 'ece6da'), 0, 0, 0, .13, 3.1, 7, .08))
    for z in (.6, 1.3, 2.1):
        parts.append(pl.block('mark', M('nt_bark_dark', '3b3530'), 0, -.13, z, .14, .03, .06))
    for n, (x, y, z, s) in enumerate([(0, 0, 3.1, .8), (.45, .2, 2.7, .55), (-.4, -.15, 2.8, .55), (.05, -.1, 3.7, .5)]):
        parts.append(pl.ball('crown%d' % n, M('nt_leaf_lime_%d' % (n % 3), LEAF['lime'][n % 3]), x, y, z, s, s, s, sub=1))


def palm(parts, r):
    bark = M('nt_palm_bark', '8c6a48')
    for i in range(6):  # a slightly bent trunk of stacked rings
        parts.append(pl.cyl('ring%d' % i, bark, i * .06, 0, i * .62, .2 - i * .015, .64, 7, .17 - i * .015))
    frond = M('nt_frond', '4e8a3c')
    top = (.36, 0, 3.7)
    for i in range(7):
        a = i / 7 * math.tau
        o = pl.block('frond%d' % i, frond, 0, 0, 0, .34, 1.9, .05)
        o.data.transform(Matrix.Translation((0, .95, 0)))
        o.rotation_euler = (-.55, 0, a)
        o.location = top
        parts.append(o)
    parts.append(pl.ball('nut', M('nt_coconut', '6b4a2a'), top[0], top[1], top[2] - .1, .22, sub=1))


def fruit(parts, r):
    broad(parts, r, 'green', .8, 'wide')
    red = M('nt_fruit', 'd2483a', .6)
    for i in range(9):
        a = r.uniform(0, math.tau)
        rad = r.uniform(.7, 1.3)
        parts.append(pl.ball('fruit%d' % i, red, math.cos(a) * rad, math.sin(a) * rad, r.uniform(1.6, 2.6), .1, sub=1))


def bush(parts, r, flower=False):
    for n in range(3):
        parts.append(pl.ball('b%d' % n, M('nt_leaf_green_%d' % n, LEAF['green'][n]), (n - 1) * .32, r.uniform(-.1, .1), .3, .4, .36, .34, sub=1))
    if flower:
        cols = ('e58a9a', 'f2d06b', 'f4f0f0')
        for i in range(9):
            parts.append(pl.ball('f%d' % i, M('nt_flower_%d' % (i % 3), cols[i % 3], .6), r.uniform(-.7, .7), r.uniform(-.3, .3), r.uniform(.45, .62), .07, sub=1))


def rock(parts, r, big=False):
    s = 1.3 if big else .7
    stone = (M('nt_rock', '8f8a82'), M('nt_rock_light', 'a8a399'))
    for n in range(3 if big else 2):
        o = pl.ball('r%d' % n, stone[n % 2], r.uniform(-.4, .4) * s, r.uniform(-.3, .3) * s, .2 * s, r.uniform(.45, .7) * s, r.uniform(.4, .6) * s, r.uniform(.3, .45) * s, sub=1)
        for p in o.data.polygons:
            p.use_smooth = False
        parts.append(o)


def lamp(parts, r):
    iron, glass = M('sf_iron', '2f3b40', .5, .4), M('sf_lamp_glass', 'ffe2a0', .3, 0, .4)
    parts += [pl.cyl('base', iron, 0, 0, 0, .16, .35, 8, .11), pl.cyl('pole', iron, 0, 0, .35, .06, 3.4, 8, .045)]
    arm = pl.block('arm', iron, 0, .3, 3.62, .07, .7, .07)
    parts.append(arm)
    parts += [pl.cyl('hood', iron, 0, .65, 3.42, .26, .18, 8, .08), pl.cyl('glass', glass, 0, .65, 3.18, .17, .24, 8, .2)]


def bench(parts, r):
    wood, iron = M('sf_bench_wood', 'b9824e'), M('sf_iron', '2f3b40', .5, .4)
    for y in (-.15, 0, .15):
        parts.append(pl.block('seat', wood, 0, y, .44, 1.7, .12, .05, .01))
    for z in (.62, .78):
        parts.append(pl.block('back', wood, 0, -.27, z, 1.7, .05, .11, .01))
    for x in (-.72, .72):
        parts += [pl.block('leg', iron, x, 0, 0, .06, .46, .44), pl.block('post', iron, x, -.27, .44, .06, .05, .44), pl.block('arm', iron, x, -.02, .62, .06, .5, .05)]


def bin_(parts, r):
    body, rim = M('sf_bin', '3e6f5a', .6, .2), M('sf_iron', '2f3b40', .5, .4)
    parts += [pl.cyl('body', body, 0, 0, .05, .26, .78, 10, .24), pl.cyl('rim', rim, 0, 0, .8, .28, .06, 10), pl.cyl('foot', rim, 0, 0, 0, .2, .06, 10)]


def hydrant(parts, r):
    red, cap = M('sf_hydrant', 'c9402f', .5, .2), M('sf_iron', '2f3b40', .5, .4)
    parts += [pl.cyl('base', cap, 0, 0, 0, .17, .08, 8), pl.cyl('body', red, 0, 0, .08, .12, .5, 8, .11), pl.ball('dome', red, 0, 0, .6, .12, .12, .09, sub=1),
              pl.cyl('nozzle', cap, 0, 0, .38, .05, .32, 6, axis='X')]
    parts[-1].location = (-.16, 0, .4)


KINDS = {
    'nt_broad_a': lambda p, r: broad(p, r, 'green'), 'nt_broad_b': lambda p, r: broad(p, r, 'deep', 1.1, 'oval'),
    'nt_broad_c': lambda p, r: broad(p, r, 'lime', .95, 'wide'), 'nt_autumn': lambda p, r: broad(p, r, 'autumn'),
    'nt_autumn_red': lambda p, r: broad(p, r, 'red', 1.05, 'oval'), 'nt_pine_a': lambda p, r: pine(p, r),
    'nt_pine_b': lambda p, r: pine(p, r, 1.3), 'nt_poplar': poplar, 'nt_birch': birch, 'nt_palm': palm, 'nt_fruit': fruit,
    'nt_bush': lambda p, r: bush(p, r), 'nt_bush_flower': lambda p, r: bush(p, r, True),
    'nt_rock_a': lambda p, r: rock(p, r), 'nt_rock_b': lambda p, r: rock(p, r, True),
    'sf_lamp': lamp, 'sf_bench': bench, 'sf_bin': bin_, 'sf_hydrant': hydrant,
}


def build(kind):
    pl.reset()
    pl._mats.clear()  # reset() drops the materials; forget the cached handles too
    parts = []
    KINDS[kind](parts, random.Random(sum(map(ord, kind))))
    o = pl.join(kind, parts)
    size = pl.ground_and_centre(o) if kind != 'sf_lamp' else None
    if kind == 'sf_lamp':  # the pole, not the arm, stands on the spot
        bb = [o.matrix_world @ v.co for v in o.data.vertices]
        o.data.transform(Matrix.Translation((0, 0, -min(v.z for v in bb))))
        size = (0, 0, max(v.z for v in bb) - min(v.z for v in bb))
    # Built with the front on +Y; turn it to glTF +Z (Blender -Y becomes glTF +Z).
    o.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
    return o, size


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    kinds, out = (list(KINDS), argv[1]) if argv[0] == 'all' else ([argv[0]], None)
    for kind in kinds:
        o, size = build(kind)
        path = os.path.join(out, kind) if out else argv[1]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        pl.export(path + '.glb', [o])
        pl.meta(path + '.json', {'generator': 'city-nature', 'kind': kind, 'size': [round(v, 3) for v in size], 'triangles': pl.tris([o])})
        print('BUILT', kind, pl.tris([o]))
