"""Project Life work-room furniture (Blender Python): one model per piece of work equipment.

Each piece keeps the footprint of the place the server reserves for it (packages/world-system workRooms spots) and
is centred on the origin. Coordinates are game axes: x right, y up, z towards the room's door (Blender -Y).
Vehicles are not here: the rooms use the vehicle set (city-vehicle.py).

Usage: blender -b -P tools/generators/city-work.py -- <kind|all> <out file or dir>
"""
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl

P = []
WOOD, STEEL, DARK, WHITE = 0xb58a5e, 0x8d9ba3, 0x2a3238, 0xf4f2ec
COLORS = [0xd8503f, 0xe9a93b, 0x4f9a63, 0x3f7fb0, 0x8c5a9e]
SPECIAL = {}


def C(color):
    """Material for a colour; metals shine, glass and lamps are their own kinds."""
    if isinstance(color, str):
        return SPECIAL[color]
    key = 'wk_%06x' % color
    metal = color in (STEEL, 0xc6d0d4, 0xe2e6e8, 0x8f999e, 0xc49a4a, 0xd9dee1, 0x70797f)
    return pl.mat(key, '%06x' % color, .35 if metal else .7, .7 if metal else 0.)


def _rot(o, rx=0., ry=0., rz=0.):
    o.rotation_euler = (rx, -rz, ry)
    return o


def block(c, x, y, z, w, h, d, bevel=0., ry=0.):
    """Box with its base at y (like Kit.block)."""
    o = pl.block('b', C(c), x, -z, y, w, d, h, bevel)
    o.rotation_euler[2] = ry
    P.append(o)
    return o


def box(c, x, y, z, w, h, d, bevel=0., rx=0., ry=0., rz=0.):
    """Box centred at y (like Kit.box)."""
    o = pl.block('b', C(c), 0, 0, 0, w, d, h, bevel)
    o.data.transform(__import__('mathutils').Matrix.Translation((0, 0, -h / 2)))
    o.location = (x, -z, y)
    _rot(o, rx, ry, rz)
    P.append(o)
    return o


def cyl(c, x, y, z, r, h, seg=14, top=1.):
    """Upright cylinder from y up (like Kit.cyl)."""
    o = pl.cyl('c', C(c), x, -z, y, r, h, seg, r * top)
    P.append(o)
    return o


def cylx(c, x0, y, z, r, length, seg=14):
    """Lying cylinder along x from x0, centred on (y, z)."""
    o = pl.cyl('c', C(c), 0, 0, 0, r, length, seg)
    o.location = (x0, -z, y)
    o.rotation_euler = (0, math.pi / 2, 0)
    P.append(o)
    return o


def cylz(c, x, y, z, r, length, seg=14):
    """Lying cylinder along z, centred on (x, y, z)."""
    o = pl.cyl('c', C(c), 0, 0, 0, r, length, seg)
    o.location = (x, -z + length / 2, y)
    o.rotation_euler = (math.pi / 2, 0, 0)
    P.append(o)
    return o


def ball(c, x, y, z, rx, ry=None, rz=None):
    o = pl.ball('s', C(c), x, -z, y, rx, rz if rz is not None else rx, ry if ry is not None else rx, 1)
    P.append(o)
    return o


# ---------- shared pieces ----------
def legs(w, d, h, c=0x4a545b):
    for sx in (-1, 1):
        for sz in (-1, 1):
            block(c, sx * (w / 2 - .08), 0, sz * (d / 2 - .08), .06, h, .06)


def top(w, d, c=WOOD):
    legs(w, d, .72)
    block(c, 0, .72, 0, w, .06, d, .02)
    block(0x4a545b, 0, .5, -d / 2 + .1, w - .2, .05, .04)


def cabinet(w, d, c, lid=0xe9e4da):
    block(c, 0, .06, 0, w, .78, d, .03)
    block(DARK, 0, 0, 0, w - .08, .06, d - .08)
    block(lid, 0, .84, 0, w + .06, .06, d + .05, .01)
    n = max(1, round(w / .6))
    for i in range(n):
        x = -w / 2 + (i + .5) * w / n
        box(c, x, .46, d / 2 + .01, w / n - .06, .66, .02)
        box(0xc6d0d4, x, .72, d / 2 + .03, .18, .03, .02)


def chair(x, z, ry, seat, leg=0x2f363b):
    o = []
    cyl(leg, x, 0, z, .26, .04, 5)
    cyl(leg, x, .04, z, .03, .38, 8)
    block(seat, x, .42, z, .5, .09, .5, .03)
    b = box(seat, x, .78, z - .24 * math.cos(ry), .48, .5, .07, .03)
    b.rotation_euler[2] = ry


def crate(x, y, z, s):
    block(0xb88a56, x, y, z, s, s * .85, s, .02)
    for f in (-1, 1):
        box(0x8d6a48, x, y + s * .42, z + f * (s / 2 + .005), s * .96, .06, .02)
        box(0x8d6a48, x + f * (s / 2 + .005), y + s * .42, z, .02, .06, s * .96)


def screen(x=0.):
    block(DARK, x, .78, -.16, .08, .12, .08)
    block(DARK, x, .78, .14, .46, .02, .16)
    box(DARK, x, 1.05, -.16, .6, .38, .04, .01)
    box('screen', x, 1.05, -.135, .55, .33, .01)


def board(w, c):
    for sx in (-1, 1):
        block(0x6b5a4b, sx * (w / 2 - .05), 0, 0, .06, 1.8, .1)
    block(0x6b5a4b, 0, .45, 0, w, 1.35, .06)
    box(c, 0, 1.12, .04, w - .14, 1.2, .02)


def rack(w, d, colors, h=1.8):
    for sx in (-1, 1):
        for sz in (-1, 1):
            block(STEEL, sx * (w / 2 - .03), 0, sz * (d / 2 - .03), .05, h, .05)
    for lv in range(4):
        block(STEEL, 0, .1 + lv * .56, 0, w, .04, d)
    for lv in range(3):
        for i in range(6):
            c = colors[(i + lv) % len(colors)]
            hgt = .22 + ((i * 7 + lv) % 3) * .06
            block(c, -w / 2 + .22 + i * (w - .36) / 5.4, .14 + lv * .56, 0, .26, hgt, d - .14, .02)


def wheel(x, y, z, r, wide=.2, hub=STEEL):
    cylz(DARK, x, y, z, r, wide, 16)
    cylz(hub, x, y, z + (wide / 2 + .01) * (1 if z >= 0 else -1), r * .5, .03, 12)


def fence_x(cx, z, length):
    n = max(2, round(length / 1.0))
    for i in range(n + 1):
        block(0x8d6a48, cx - length / 2 + i * length / n, 0, z, .08, .9, .08)
    for y in (.35, .7):
        block(0xb58a5e, cx, y, z, length, .08, .04)


def build(kind):
    global P
    P = []
    pl.reset()
    pl._mats.clear()
    SPECIAL.update(glass=pl.mat('wk_glass', 'bfe0ee', .08, .1), screen=pl.mat('wk_screen', '7fc0d8', .2, 0, .8),
                   lamp=pl.mat('wk_lamp', 'fff1cf', .3, 0, 1.2), red_lamp=pl.mat('wk_red_lamp', 'd8503f', .3, 0, 1.2),
                   green_lamp=pl.mat('wk_green_lamp', '4f9a63', .3, 0, 1.2), amber_lamp=pl.mat('wk_amber_lamp', 'e9a93b', .3, 0, 1.2),
                   fire=pl.mat('wk_fire', 'ff9a3c', .3, 0, 1.6))
    k = kind[3:]
    if k == 'table':  # cafe table for two
        cyl(0x4a545b, 0, 0, 0, .3, .04, 16)
        cyl(0x4a545b, 0, .04, 0, .05, .68, 8)
        cyl(WOOD, 0, .72, 0, .62, .05, 22)
        for x in (-.3, .3):
            cyl(WHITE, x, .77, 0, .14, .02, 16)
            cyl(0xe58a3a, x, .79, 0, .06, .1, 10, .8)
        chair(0, -.85, 0, 0xb4543f)
    elif k == 'counter':
        cabinet(2, .8, 0x4d6a63)
        block(DARK, -.5, .9, 0, .42, .06, .34)
        box(DARK, -.5, 1.1, -.12, .4, .28, .04)
        box('screen', -.5, 1.1, -.1, .35, .23, .01)
        block(0xe9a93b, .5, .9, .1, .3, .06, .4)
        block(0xc6d0d4, .2, .9, -.2, .16, .2, .16, .02)
    elif k == 'desk':
        top(1.8, .8)
        block(WHITE, -.2, .78, .08, .3, .02, .4)
        block(0x3f7fb0, .5, .78, 0, .34, .12, .3)
        cyl(0xe9a93b, -.6, .78, -.1, .06, .16, 10)
        cyl(DARK, .7, .78, -.25, .07, .02, 10)
        cyl(DARK, .7, .8, -.25, .012, .35, 6)
        cyl('lamp', .7, 1.12, -.25, .1, .1, 10, .5)
        chair(0, -.6, 0, 0x3a5068)
    elif k == 'computer':
        top(1.8, .8, 0xdfe3e2)
        screen(-.3)
        screen(.35)
        block(WHITE, .65, .78, .15, .28, .02, .36)
        block(DARK, 0, .78, .2, .5, .02, .16)
    elif k == 'shelf':
        rack(2.2, .6, COLORS)
    elif k == 'sink':
        cabinet(1.8, .7, 0x9fb3b8, 0xc6d0d4)
        block(0x7d8b91, -.25, .86, 0, .8, .05, .5)
        ball(0xc6d0d4, -.25, .88, 0, .34, .06, .2)
        cyl(0xc6d0d4, -.25, .9, -.24, .025, .32, 8)
        box(0xc6d0d4, -.25, 1.22, -.14, .04, .04, .22)
        for i in range(4):
            cyl(WHITE, .55, .9 + i * .03, 0, .15, .02, 16)
    elif k == 'stove':
        cabinet(1.8, .8, 0x3a4046, 0x22262a)
        for x in (-.5, .5):
            cyl(0x8a3a2a, x, .9, 0, .22, .02, 16)
            cyl(STEEL, x, .92, 0, .2, .2, 16)
            cyl(STEEL, x, 1.12, 0, .21, .02, 16)
        box('fire', 0, .45, .41, 1.0, .25, .02)
        block(STEEL, 0, 1.95, -.1, 1.8, .3, .8, .06)
        block(STEEL, 0, 2.25, -.3, .3, .8, .3)
    elif k == 'coffee':
        cabinet(2, .8, 0x6b4a33)
        block(STEEL, -.4, .9, 0, .8, .5, .5, .05)
        block(DARK, -.4, 1.1, .26, .5, .1, .06)
        for i in range(2):
            cylz(DARK, -.6 + i * .4, 1.0, .28, .04, .12, 8)
        for i in range(4):
            cyl(WHITE, .3 + i * .17, .9, .1, .06, .1, 10)
        cyl(0x6b4a33, .55, .9, -.2, .12, .3, 12)
    elif k == 'pastry':
        cabinet(2, .8, 0x8d6a48)
        box('glass', 0, 1.15, 0, 1.9, .5, .7)
        block(WHITE, 0, .9, 0, 1.86, .02, .66)
        for i in range(5):
            ball(0xd9a45a, -.7 + i * .35, .96, .05, .13, .08, .13)
            ball(0xa8653a, -.7 + i * .35, 1.04, .05, .07)
        block(WHITE, 0, 1.18, 0, 1.86, .02, .66)
        for i in range(6):
            ball([0xe8b4c8, 0xd9a45a, 0x8a5a3c][i % 3], -.75 + i * .3, 1.24, 0, .08, .06, .08)
    elif k == 'parcels':
        top(1.8, 1.2)
        crate(-.4, .78, 0, .55)
        crate(.4, .78, .1, .45)
        block(0xe9dcc0, .5, .78, -.4, .5, .02, .3)
        cyl(0xc49a4a, .75, .78, -.35, .05, .12, 8)
    elif k == 'van':  # delivery van in the bay, front +x
        block(DARK, 0, .3, 0, 3.3, .15, 1.4)
        block(0xe9e4da, -.3, .4, 0, 2.5, 1.55, 1.5, .1)
        block(0xe9e4da, 1.15, .4, 0, .9, .75, 1.5, .1)
        box('glass', 1.1, 1.36, 0, .5, .5, 1.36, rz=.35)
        box(0xe9a93b, -.4, 1.1, 0, 2.2, .3, 1.53)
        for x in (-.95, 1):
            for z in (-.72, .72):
                wheel(x, .32, z, .32)
        box('lamp', 1.6, .72, .5, .02, .14, .24)
        box('lamp', 1.6, .72, -.5, .02, .14, .24)
        crate(-1.7, 0, .2, .4)
    elif k == 'bed':  # hospital bed
        for sx in (-.55, .55):
            for sz in (-.9, .9):
                cyl(STEEL, sx, .05, sz, .03, .2, 6)
                cylz(DARK, sx, .05, sz, .05, .04, 8)
        block(STEEL, 0, .2, 0, 1.3, .14, 2.05)
        box(WHITE, 0, .45, 0, 1.24, .24, 2, .08)
        box(0x8fbfc9, 0, .55, .35, 1.28, .1, 1.2, .05)
        box(WHITE, 0, .64, -.75, .8, .16, .4, .07, rx=-.15)
        box(STEEL, 0, .7, -1.02, 1.3, .6, .06, .02)
        box(STEEL, 0, .55, 1.02, 1.3, .3, .05, .02)
        cyl(STEEL, .6, .05, -.8, .02, 1.8, 6)
        box(0xcfe6ea, .6, 1.75, -.8, .2, .3, .08, .03)
    elif k == 'luggage':
        block(0xc49a4a, 0, .1, 0, 1.5, .06, .9)
        for x, c in ((-.4, 0x7a2f3d), (.05, 0x2f7f78), (.5, 0x3f7fb0)):
            block(c, x, .16, 0, .36, .7, .5, .06)
            box(DARK, x, .9, 0, .14, .04, .04)
        for x in (-.72, .72):
            cyl(0xc49a4a, x, .1, -.4, .03, 1.4, 8)
        box(0xc49a4a, 0, 1.5, -.4, 1.47, .04, .04)
        for x in (-.55, .55):
            for z in (-.38, .38):
                cylz(DARK, x, .06, z, .06, .04, 8)
    elif k == 'keys':
        board(1.6, 0xe9dcc0)
        for i in range(8):
            x, y = -.5 + i % 4 * .33, 1.4 - i // 4 * .45
            cylz(0xc49a4a, x, y + .12, .07, .02, .05, 6)
            box(0xc49a4a, x, y, .08, .08, .2, .02)
            box(COLORS[i % 5], x, y - .14, .08, .07, .05, .02)
    elif k == 'gate':
        for x in (-.9, .9):
            block(STEEL, x, 0, 0, .16, 2.1, .4, .02)
            box(DARK, x, 1.2, .21, .1, .3, .02)
        block(STEEL, 0, 2, 0, 2, .16, .4, .02)
        box('green_lamp', 0, 2.08, .21, .4, .08, .02)
        block(DARK, 0, 0, 0, 1.7, .02, .5)
    elif k == 'safe':
        block(0x566169, 0, 0, 0, 1.8, 1.7, .9, .06)
        box(0x4a545b, 0, .85, .455, 1.6, 1.5, .02, .02)
        cylz(0xc49a4a, 0, .9, .5, .3, .08, 22)
        cylz(DARK, 0, .9, .55, .12, .04, 12)
        for i in range(4):
            box(0xc49a4a, math.cos(i * math.pi / 2) * .22, .9 + math.sin(i * math.pi / 2) * .22, .55, .05, .05, .06)
        box(DARK, .6, 1, .47, .2, .3, .05)
    elif k == 'meeting':
        legs(2.4, 1.3, .72, DARK)
        block(0x8d6a48, 0, .72, 0, 2.4, .06, 1.3, .03)
        for x in (-.8, 0, .8):
            block(WHITE, x, .78, .2, .26, .02, .34)
            chair(x, -.95, 0, 0x3a5068)
        cyl(DARK, 0, .78, -.3, .1, .08, 12)
    elif k == 'lift':  # two-post car lift; the car is the vehicle set's
        for x in (-1.1, 1.1):
            block(0xe0b84a, x, 0, -.95, .22, 2.2, .18, .02)
            block(DARK, x, 0, -.95, .4, .04, .35)
            box(STEEL, x * .6, .45, -.6, .9, .06, .1)
        block(STEEL, 0, 2.2, -.95, 2.4, .1, .12)
        block(0x4a545b, 0, 0, 0, 3.2, .02, 1.8)
    elif k == 'tyres':
        for x, n in ((-.55, 4), (.1, 3), (.65, 2)):
            for i in range(n):
                cyl(DARK, x, i * .22, 0, .32, .2, 20)
                cyl(0x3a3f44, x, i * .22 + .2, 0, .17, .005, 14)
    elif k == 'panel':
        block(0x9aa6a0, 0, 0, 0, 1.4, 1.9, .5, .04)
        box(0x8a9690, 0, .95, .26, 1.3, 1.8, .02)
        for i in range(6):
            box(['green_lamp', 'red_lamp', 'amber_lamp'][i % 3], -.4 + i % 3 * .4, 1.45 - i // 3 * .4, .28, .16, .16, .04)
        box(0xe9c34a, 0, .55, .28, .3, .26, .03)
        box(DARK, -.55, .3, .28, .06, .5, .04)
    elif k == 'bench':  # workbench with vice and pegboard
        top(2, .9, 0xa87648)
        block(0x9c4c3b, -.6, .78, 0, .4, .22, .3, .02)
        box(STEEL, .2, .82, .1, .5, .06, .1)
        box(0x7a5a3a, .6, .82, -.1, .1, .06, .5)
        block(STEEL, 0, .2, 0, 1.8, .06, .7)
        block(0xc9b48a, 0, .78, -.44, 2, 1.0, .03)
        for i in range(6):
            box([STEEL, 0xd8503f, 0xe9a93b][i % 3], -.75 + i * .3, 1.3, -.41, .06, .3 + (i % 2) * .1, .03)
    elif k == 'pipes':
        block(0xc9d6d4, 0, 0, -.26, 1.8, 1.7, .12)
        for y, c in ((.5, 0xb86b4b), (.9, 0x3f7fb0), (1.3, STEEL)):
            cylx(c, -.85, y, -.1, .06, 1.7, 10)
            for x in (-.6, .6):
                box(DARK, x, y, -.16, .06, .16, .06)
        cylz(0xd8503f, .2, .9, .04, .16, .05, 14)
        box(0xd8503f, .2, .9, .08, .3, .04, .04)
    elif k == 'saw':
        cabinet(1.8, .9, 0x566169, STEEL)
        cylz(0xe2e6e8, 0, 1.02, 0, .3, .03, 24)
        box(0xe9a93b, 0, 1.28, 0, .5, .12, .2, .03)
        block(WOOD, -.4, .9, .2, 1, .06, .2)
    elif k == 'paint':
        board(2.2, 0xe9dcc0)
        box(0x3f9a8a, -.4, 1.1, .06, .9, 1.2, .02)
        box(0xe9a93b, -.6, 1.3, .07, .3, .3, .02)
        for x, c in ((.4, 0xd8503f), (.7, 0x3f7fb0), (1, 0xe9a93b)):
            cyl(c, x - .1, 0, .35, .12, .26, 14)
            cyl(STEEL, x - .1, .26, .35, .125, .01, 14)
    elif k == 'weld':
        cabinet(1.8, .9, 0x4a545b, 0x70797f)
        block(0xd86a2a, .5, .9, 0, .5, .4, .4, .05)
        box(DARK, .5, 1.1, .21, .3, .14, .02)
        box(STEEL, -.3, 1.1, 0, .6, .06, .06)
        box(STEEL, -.3, 1, 0, .06, .4, .06)
        ball('fire', -.3, 1.14, .04, .06)
        cyl(0x3f7f78, .75, 0, -.35, .1, 1.1, 12)
        ball(0x3f7f78, .75, 1.1, -.35, .1)
    elif k == 'hvac':
        block(0xe2e6e4, 0, 0, 0, 2, 2, .14)
        block(WHITE, 0, 1.4, .14, 1.3, .4, .24, .06)
        box(DARK, 0, 1.46, .27, 1.1, .05, .02)
        cyl(0xb86b4b, .8, .2, .12, .04, 1.3, 8)
        block(0xc6d0d4, -.5, .1, .14, .8, .6, .5, .04)
        cylz(DARK, -.5, .4, .4, .2, .02, 18)
    elif k == 'sewing':
        top(1.6, .8)
        block(DARK, 0, .78, 0, .5, .1, .24, .02)
        block(DARK, .18, .88, 0, .12, .24, .18, .02)
        block(DARK, 0, 1.08, 0, .5, .1, .18, .02)
        block(0xc05a6b, -.5, .78, 0, .4, .04, .6)
        cyl(0x3f7fb0, .5, .78, .2, .04, .08, 8)
        cyl(0xe9a93b, .6, .78, .2, .04, .08, 8)
    elif k == 'press':
        block(0x3f7f78, 0, 0, 0, 2, .9, 1.3, .05)
        for x in (-.7, .7):
            block(0x3f7f78, x, .9, 0, .4, 1.1, 1.1, .03)
        block(0x2f5f5a, 0, 1.8, 0, 2, .4, 1.2, .05)
        block(STEEL, 0, 1.1, 0, .7, .5, .7, .02)
        for i in range(8):
            box(0xe9c34a if i % 2 else DARK, -.7 + i * .2, .6, .66, .2, .1, .02)
        box('red_lamp', .8, 2.0, .61, .1, .1, .02)
    elif k == 'conveyor':
        block(STEEL, 0, .5, 0, 3, .14, .9)
        block(DARK, 0, .64, 0, 2.96, .05, .7)
        for i in range(9):
            cylz(STEEL, -1.4 + i * .35, .6, 0, .05, .74, 8)
        for x in (-1.2, 0, 1.2):
            block(STEEL, x, 0, 0, .1, .5, .8)
        for x in (-1, -.2, .7):
            crate(x, .69, 0, .4)
    elif k == 'crates':  # pallet of crates
        block(0xa87648, 0, 0, 0, 2, .12, 1.1)
        crate(-.5, .12, 0, .9)
        crate(.5, .12, 0, .9)
        crate(0, 1.0, 0, .7)
    elif k == 'forklift':
        block(0xe9b23a, -.2, .25, 0, 1.3, .6, 1, .08)
        block(DARK, -.4, .85, 0, .5, .2, .6, .04)
        block(DARK, -.75, .3, 0, .3, .5, .9, .03)
        for x in (-.6, .3):
            for z in (-.5, .5):
                wheel(x, .22, z, .22, .16)
        for z in (-.3, .3):
            block(STEEL, .6, 0, z, .1, 1.8, .08)
            block(STEEL, .9, .1, z, .6, .06, .12)
        block(0xe9b23a, -.2, 1.8, 0, 1.1, .08, .9)
        for x in (-.6, .2):
            for z in (-.4, .4):
                block(DARK, x, .85, z, .06, .95, .06)
        box('amber_lamp', -.2, 1.92, 0, .1, .08, .1)
    elif k == 'dough':
        cabinet(2, .9, 0xa87648, 0xe3c799)
        ball(0xf0dfb8, -.4, .96, 0, .28, .14, .22)
        ball(0xf0dfb8, .2, .94, .1, .2, .1, .18)
        cylx(WOOD, .3, .96, -.15, .05, .6, 10)
        for i in range(3):
            ball(0xf6efe0, -.75 + i * .15, .91, .28, .04, .02, .04)
    elif k == 'oven':  # stone oven
        block(0xa9573f, 0, 0, 0, 2, 1.0, 1.1)
        block(0xb8673f, 0, 1.0, 0, 2, 1.0, 1.1, .1)
        ball(0x8a4630, 0, 1.6, -.05, .9, .5, .5)
        box('fire', 0, .95, .56, .9, .5, .03)
        cylz(DARK, 0, 1.2, .56, .45, .02, 16)
        block(0x3a4046, 0, .66, .58, 1.2, .06, .16)
        block(0x6b4a3a, 0, 2.0, 0, .5, .7, .5, .02)
    elif k == 'materials':
        block(0xa87648, 0, 0, 0, 2.4, .08, 1.2)
        for i in range(4):
            block(0xcfc8b8, -.6, .08 + i * .16, 0, .8, .15, .5, .05)
        for i in range(5):
            block(WOOD, .5, .08 + i * .1, -.2, 1.1, .09, .3)
        for i in range(3):
            block(0xb9573f, .5, .08 + i * .2, .4, .9, .19, .4)
    elif k == 'mixer':
        block(0x4a545b, 0, 0, 0, 1.4, .2, .9)
        for x in (-.5, .5):
            block(0x4a545b, x, .2, 0, .1, .7, .1)
        d = cyl(0xe07f2d, 0, 0, 0, .5, .8, 18, .6)
        d.location = (-.35, 0, .7)
        d.rotation_euler = (0, -.9, 0)
        wheel(.6, .28, .4, .24, .1)
        wheel(.6, .28, -.4, .24, .1)
    elif k == 'wall':  # bricklaying
        for row in range(6):
            for i in range(7 - (row // 3) * 3):
                x = -1.2 + i * .4 + (row % 2) * .2
                if x < 1.3:
                    block(0xb9573f, x, row * .2, 0, .38, .18, .38, .01)
        block(0xc9c4bb, .9, 0, .6, .5, .25, .4, .02)
    elif k == 'formwork':
        for x in (-.5, .5):
            block(WOOD, x, 0, 0, .08, 1.8, 1)
        for z in (-.5, .5):
            block(WOOD, 0, 0, z, 1, 1.8, .08)
        for y in (.4, 1, 1.6):
            block(0x7b5a3c, 0, y, .56, 1.3, .1, .06)
        for x in (-.3, 0, .3):
            cyl(0x8a5a44, x, 1.5, 0, .02, .6, 6)
    elif k == 'plans':
        top(1.8, .9, 0xe3c799)
        block(0x3f7fb0, 0, .78, 0, 1.1, .02, .7)
        block(WHITE, 0, .8, 0, .9, .01, .5)
        cylz(WHITE, .75, .82, 0, .05, .6, 10)
        ball(0xf0b62f, -.7, .86, 0, .16, .12, .18)
    elif k == 'rebar':
        for x in (-.9, .9):
            block(0x4a545b, x, 0, 0, .12, .6, .8)
        for i in range(7):
            cylx(0x8a5a44, -1.2, .64 + (i % 2) * .06, -.3 + i * .1, .03, 2.4, 6)
    elif k == 'excavator':
        for z in (-.6, .6):
            block(DARK, -.3, 0, z, 1.9, .5, .4, .18)
            for i in range(4):
                cylz(0x4a545b, -1.0 + i * .46, .25, z, .16, .42, 10)
        block(0xe9b23a, -.4, .5, 0, 1.5, .6, 1.2, .1)
        block(0xe9b23a, -.2, 1.1, -.3, .7, .7, .6, .04)
        box('glass', -.2, 1.45, -.3, .72, .5, .62)
        box(0xe9b23a, .7, 1.5, .2, 1.3, .2, .2, rz=.6)
        box(0xe9b23a, 1.35, 1.2, .2, 1.3, .18, .18, rz=-1)
        block(0x4a545b, 1.5, .2, .2, .5, .5, .6, .1)
    elif k == 'crane':
        block(0x8b857a, 0, 0, 0, 1.4, .3, 1.4)
        for i in range(8):
            for sx in (-1, 1):
                for sz in (-1, 1):
                    block(0xe9b23a, sx * .15, .3 + i * .6, sz * .15, .05, .6, .05)
            block(0xe9b23a, 0, .3 + i * .6, 0, .34, .04, .34)
        block(0xe9b23a, .7, 5, 0, 3.2, .2, .3)
        block(0x8b857a, -.8, 4.8, 0, .6, .5, .5)
        cyl(DARK, 1.8, 2, 0, .02, 3, 5)
        block(0x4a545b, 1.8, 1.8, 0, .3, .3, .3)
    elif k == 'drawing':
        legs(1.8, .9, .8)
        box(WHITE, 0, 1, 0, 1.8, .05, 1, rx=.5)
        box(0x3f7fb0, -.2, 1.04, 0, .9, .02, .5, rx=.5)
        block(WOOD, 0, .76, .36, 1.8, .06, .1)
        cyl(DARK, .75, .85, -.3, .02, .5, 6)
        cyl('lamp', .75, 1.3, -.3, .09, .1, 10, .5)
    elif k == 'server':
        block(DARK, 0, 0, 0, 1.6, 2, .7, .03)
        for i in range(7):
            box(0x3a444b, 0, .3 + i * .26, .36, 1.4, .18, .02)
            for j in range(4):
                box('green_lamp' if j % 2 else 'lamp', -.5 + j * .14, .3 + i * .26, .38, .05, .05, .02)
            box(0x5a646b, .4, .3 + i * .26, .37, .4, .1, .02)
    elif k in ('lectern', 'podium'):
        block(0x8d6a48, 0, 0, 0, .9, 1.05, .5, .04)
        block(0x6b4a33, 0, 0, 0, 1.0, .06, .6)
        box(0x6b4a33, 0, 1.14, 0, 1, .06, .6, rx=.25)
        block(WHITE, 0, 1.16, 0, .4, .02, .3)
        if k == 'podium':
            cyl(DARK, .2, 1.15, -.1, .02, .35, 6)
            ball(DARK, .2, 1.52, -.1, .05)
            box(0xd8503f, 0, .6, .27, .4, .4, .02)
            box(0xc49a4a, 0, .6, .28, .2, .2, .01)
    elif k == 'court':
        block(0x6b4a33, 0, 0, 0, 2.8, 1.1, .9, .04)
        block(0x8d6a48, 0, 1.1, 0, 3, .08, 1)
        for i in range(5):
            box(0x5a3e2a, -1.12 + i * .56, .55, .46, .48, .9, .02)
        block(WOOD, .6, 1.18, 0, .2, .06, .2)
        cylx(WOOD, .5, 1.3, 0, .07, .2, 10)
        cylz(0xc49a4a, 0, .6, .48, .28, .04, 20)
        block(DARK, -.7, 1.18, -.1, .5, .02, .35)
    elif k == 'ballot':
        # §29 politics: a see-through ballot box with a slot, on a small table, and the seal on its front.
        block(WOOD, 0, 0, 0, 1.2, .72, .6, .02)
        for x in (-.55, .55):
            for z in (-.25, .25):
                cyl(0x4a545b, x, 0, z, .025, .72, 6)
        block('glass', 0, .74, 0, .5, .46, .4, .01)
        block(0x2f5f8a, 0, 1.2, 0, .54, .05, .44, .01)
        box(DARK, 0, 1.23, 0, .26, .02, .03)
        box(0xc8322f, 0, .97, .205, .2, .2, .01)
        for i in range(4):
            box(WHITE, -.12 + i * .08, .8 + (i % 2) * .05, -.02 + i * .03, .14, .003, .1, rz=.3 * (i - 1.5))
    elif k == 'booth':
        # A voting booth: three grey panels around a shelf, a curtain at the front and a pen on a string.
        for x in (-.45, .45):
            block(0xb8c0c5, x, 0, 0, .03, 1.9, .9)
        block(0xb8c0c5, 0, 0, -.44, .93, 1.9, .03)
        block(WOOD, 0, 1.0, -.25, .86, .04, .4)
        block(0x2f5f8a, 0, 1.6, .44, .93, .3, .03)
        block(0x6c8ea8, 0, .25, .44, .9, 1.3, .015)
        box(WHITE, 0, 1.75, .46, .5, .12, .01)
        cyl(DARK, .2, 1.04, -.2, .006, .14, 6)
    elif k == 'posters':
        # The election board: numbered party posters behind a frame.
        for x in (-1.1, 1.1):
            cyl(0x4a545b, x, 0, 0, .04, 2.1, 8)
        block(0x39566b, 0, .8, 0, 2.3, 1.3, .06, .01)
        cols = [0xc8322f, 0x2f6fb0, 0xe0a23a, 0x3f8f5a, 0x7a4fa0]
        for i, c in enumerate(cols):
            x = -.88 + i * .44
            box(WHITE, x, 1.45, .04, .38, 1.05, .01)
            box(c, x, 1.62, .05, .34, .58, .01)
            ball(0xf1d9b8, x, 1.66, .055, .08, .1, .01)
            box(c, x, 1.12, .05, .3, .1, .01)
        box(WHITE, 0, 2.02, .04, 1.4, .14, .01)
    elif k == 'lab':
        cabinet(2, .8, 0xe2e8e8)
        for x, c in ((-.7, 0x5fb6d3), (-.4, 0x8fd06a), (-.1, 0xd8503f)):
            cyl('glass', x, .9, 0, .09, .26, 12, .5)
            cyl(c, x, .9, 0, .08, .1, 12, .8)
        block(DARK, .5, .9, 0, .3, .08, .34)
        cyl(DARK, .5, .96, -.1, .04, .34, 8)
        box(DARK, .5, 1.34, 0, .08, .28, .08, rx=.5)
        for i in range(4):
            cyl('glass', .1 + i * .05, .9, .28, .015, .14, 6)
    elif k == 'pharmacy':
        rack(2.2, .6, [WHITE, 0x8fd0c0, 0xe58a8a, 0xbfd6f0])
        box('green_lamp', 0, 1.95, 0, .3, .1, .1)
        box('green_lamp', 0, 1.95, 0, .1, .3, .1)
    elif k == 'wash':  # car wash wall
        board(2, 0xbfe0ee)
        cylz(0x3f7fb0, .6, .6, .2, .2, .1, 16)
        cyl(0x3a86a8, -.6, 0, .4, .2, .34, 12, 1.2)
        for i in range(5):
            ball(WHITE, -.6 + i * .06, .38 + (i % 2) * .04, .4, .06)
    elif k == 'bus':  # city bus, front +x
        block(DARK, 0, .3, 0, 3.8, .14, 1.5)
        block(0x3f8f7a, 0, .4, 0, 3.8, 1.9, 1.7, .16)
        block(WHITE, 0, .85, 0, 3.83, .2, 1.73)
        for i in range(3):
            box('glass', -1.1 + i * 1.1, 1.7, 0, .95, .7, 1.74)
        box('glass', 1.91, 1.5, 0, .02, .9, 1.4)
        box(0xffcf5a, 1.92, 2.1, 0, .02, .2, 1.0)
        for x in (-1.2, 1.2):
            for z in (-.8, .8):
                wheel(x, .36, z, .36)
    elif k == 'train':
        block(DARK, 0, .3, 0, 4, .3, 1.5)
        block(0xb4412f, 0, .6, 0, 4, 1.7, 1.7, .2)
        block(0xf0e4cd, 0, 1, 0, 4.03, .2, 1.73)
        box('glass', 1.2, 1.75, 0, 1.3, .6, 1.74)
        box('glass', -.8, 1.75, 0, 1.8, .6, 1.74)
        box('lamp', 2.01, .9, 0, .02, .16, .5)
        for x in (-1.3, -.4, .5, 1.4):
            for z in (-.7, .7):
                wheel(x, .3, z, .3, .14)
        block(0x8f999e, 0, 0, .7, 4.6, .08, .1)
        block(0x8f999e, 0, 0, -.7, 4.6, .08, .1)
    elif k == 'signal':
        cyl(DARK, 0, 0, 0, .07, 2.6, 8)
        block(DARK, 0, 2.3, 0, .36, .8, .24, .04)
        ball('red_lamp', 0, 2.9, .13, .1)
        ball('green_lamp', 0, 2.6, .13, .1)
        for y in (2.9, 2.6):
            box(DARK, 0, y + .1, .18, .26, .03, .12)
    elif k == 'track':
        for i in range(7):
            block(0x5f4a38, -1.5 + i * .5, 0, 0, .22, .05, 1.5)
        for z in (-.55, .55):
            block(0x8f999e, 0, .05, z, 3.4, .08, .08)
        block(0x9a948a, 0, -.02, 0, 3.6, .03, 1.8)
    elif k == 'plane':  # small aircraft, nose +x
        cylx(WHITE, -1.9, 1.1, 0, .62, 3.4, 18)
        ball(WHITE, 1.5, 1.1, 0, .8, .62, .62)
        block(0x3f7fb0, -.1, .95, 0, 1, .1, 4.2, .04)
        block(0x3f7fb0, -1.75, 1.5, 0, .5, 1.1, .1)
        block(0x3f7fb0, -1.75, 1.2, 0, .5, .08, 1.6)
        box('glass', 1.65, 1.35, 0, .5, .25, .7)
        for i in range(5):
            box('glass', -1.2 + i * .5, 1.3, .6, .2, .2, .06)
        for x, z in ((1.2, 0), (-.4, .5), (-.4, -.5)):
            wheel(x, .2, z, .2, .14)
            cyl(STEEL, x, .2, z, .04, .5, 6)
        cylx(DARK, 2.25, 1.1, 0, .08, .08, 8)
        box(DARK, 2.34, 1.1, 0, .03, .9, .08)
    elif k == 'ship':
        block(0x27517a, 0, 0, 0, 3.8, 1, 1.8, .3)
        block(0xb4412f, 0, 0, 0, 3.6, .3, 1.7, .12)
        block(0xc79a68, 0, 1, 0, 3.4, .06, 1.5)
        block(WHITE, -.8, 1.06, 0, 1.2, 1, 1.1, .06)
        box('glass', -.8, 1.7, 0, 1.23, .4, 1.13)
        cyl(0xb4412f, -.9, 2.06, 0, .2, .5, 12)
        cyl(WOOD, 1, 1.06, 0, .05, 2, 6)
        for x in (.6, 1.4):
            cyl(DARK, x, 1.06, .55, .06, .2, 8)
    elif k == 'boat':
        block(0x3f9a8a, 0, 0, 0, 3, .6, 1.2, .28)
        block(0xc79a68, 0, .55, 0, 2.5, .06, .8)
        cyl(WOOD, .4, .6, 0, .04, 1.8, 6)
        box(0xe9dcc0, .75, 1.4, 0, .7, 1.2, .03)
        block(WHITE, -.8, .6, 0, .6, .5, .6, .05)
        cylz(0xe9a93b, -1.2, .7, .62, .12, .06, 12)
    elif k == 'containers':
        for y, c, x in ((0, 0xb4412f, 0), (1.1, 0x3f7fb0, -.1)):
            block(c, x, y, 0, 2.4 if y == 0 else 2.2, 1.1 if y == 0 else 1, 1.2, .02)
            for i in range(9):
                box(c, x - 1.0 + i * .25, y + .5, .61, .06, .9, .02)
            box(DARK, x + 1.0, y + .5, .62, .04, .8, .02)
    elif k == 'field':
        block(0x6b4a2f, 0, -.01, 0, 3.4, .04, 2.4)
        for j in range(3):
            block(0x5a3e2a, 0, .02, -.8 + j * .8, 3.3, .06, .3)
        for i in range(5):
            for j in (0, 2):
                ball(0x5f9c53, -1.3 + i * .65, .2, -.8 + j * .8, .18, .2, .16)
                ball(0xd8503f, -1.2 + i * .65, .28, -.75 + j * .8, .05)
    elif k == 'seedlings':
        top(2.2, .9)
        for i in range(8):
            x, z = -.8 + i % 4 * .52, -.2 + i // 4 * .4
            cyl(0xb86b4b, x, .78, z, .1, .14, 10, 1.2)
            ball(0x5f9c53, x, 1.02, z, .14, .16, .14)
    elif k == 'tractor':
        block(0xc4453c, .4, .5, 0, 1.2, .5, .7, .08)
        block(0xc4453c, -.5, .5, 0, .8, .4, 1, .04)
        block(DARK, -.5, 1.9, 0, 1, .08, 1)
        for x in (-.9, -.1):
            for z in (-.4, .4):
                block(DARK, x, .9, z, .06, 1, .06)
        box('glass', -.5, 1.4, 0, .9, .9, .02)
        for z in (-.6, .6):
            wheel(-.6, .6, z, .6, .3, 0xe9c34a)
            wheel(.8, .32, z * .8, .32, .22, 0xe9c34a)
        cyl(DARK, .5, 1, 0, .05, .7, 6)
    elif k == 'animals':
        for x, z, c in ((-.6, -.2, 0xf2efe6), (.6, .2, 0x8a5a3c)):
            box(c, x, .75, z, 1, .5, .5, .14)
            box(c, x + .6, .95, z, .36, .34, .3, .1)
            box(0xe0a9a0, x + .78, .88, z, .08, .2, .24, .03)
            for a in (-.35, .35):
                for b in (-.16, .16):
                    block(c, x + a, 0, z + b, .12, .55, .12, .03)
            box(DARK, x - .1, .86, z + .22, .4, .26, .12, .05)
            for s in (-.1, .1):
                box(c, x + .65, 1.14, z + s, .06, .06, .12)
        fence_x(0, -.7, 2.2)
    elif k == 'lamp':
        rack(1.6, .5, [0xf0b62f, 0xe9c34a])
        for i in range(3):
            ball('lamp', -.5 + i * .5, .5, 0, .08)
    elif k == 'seam':  # coal seam wall
        for i in range(9):
            ball([0x3a3d40, 0x2c2f33, 0x4d5054][i % 3], -1 + i % 5 * .5, .4 + i // 5 * .7, -.1, .5, .5, .4)
        for i in range(4):
            ball(0x8fd0e0, -.7 + i * .45, .7 + (i % 2) * .4, .28, .09)
        cyl(0x8d6a48, -1.2, 0, .3, .08, 1.8, 6)
        cyl(0x8d6a48, 1.2, 0, .3, .08, 1.8, 6)
        block(0x8d6a48, 0, 1.8, .3, 2.6, .14, .16)
        ball('lamp', 0, 1.7, .38, .08)
    elif k == 'cart':
        for z in (-.45, .45):
            block(0x8f999e, 0, 0, z, 2.6, .08, .08)
        block(0x566169, 0, .4, 0, 1.5, .7, 1, .06)
        for x in (-.5, .5):
            for z in (-.45, .45):
                wheel(x, .24, z, .2, .1)
        for i in range(6):
            ball(0x2c2f33, -.5 + i * .2, 1.1, (i % 2) * .4 - .2, .24)
    elif k == 'timber':
        for i in range(6):
            cylx(0x8d6a48, -1.1, .12 + i // 3 * .24, -.26 + i % 3 * .26, .12, 2.2, 10)
            cylx(0xd9b98a, 1.1, .12 + i // 3 * .24, -.26 + i % 3 * .26, .1, .01, 10)
        for x in (-.8, .8):
            block(DARK, x, 0, 0, .1, .5, .9)
    elif k == 'tools':
        rack(2.2, .6, [0xd8503f, 0x566169, 0xe9a93b])
    elif k == 'planter':
        block(0x8d6a48, 0, 0, 0, 2, .5, .9, .02)
        block(0x4d3d2e, 0, .46, 0, 1.8, .06, .7)
        for i in range(8):
            x, z = -.8 + i % 4 * .52, -.18 + i // 4 * .36
            cyl(0x437a44, x, .5, z, .02, .2, 5)
            ball(COLORS[i % 5], x, .72, z, .12)
            ball(0x5f9c53, x + .08, .6, z, .07)
    elif k == 'radio':
        top(1.6, .8)
        block(DARK, 0, .78, 0, .8, .4, .3, .04)
        box('green_lamp', -.15, 1.02, .16, .3, .14, .02)
        for i in range(3):
            cylz(STEEL, .15 + i * .1, .95, .16, .03, .03, 8)
        cyl(STEEL, .34, 1.18, -.1, .015, .6, 6)
        box(DARK, -.55, .82, .1, .2, .04, .3)
        chair(0, -.6, 0, 0x3a5068)
    elif k == 'flag':
        cyl(STEEL, 0, 0, 0, .05, 4, 8)
        ball(0xc49a4a, 0, 4.02, 0, .07)
        box(0xc8322f, .62, 3.6, 0, 1.2, .75, .03)
        ball(WHITE, .45, 3.6, .02, .14, .14, .02)
        cyl(DARK, 0, 0, 0, .3, .1, 12)
    elif k == 'course':  # obstacle course hurdles
        for x in (-1.1, 0, 1.1):
            block(WOOD, x, 0, 0, .14, 1.2, .14, .02)
        block(WOOD, 0, 1.1, 0, 2.5, .12, .12)
        block(WOOD, 0, .6, 0, 2.5, .12, .12)
        block(0xd8503f, 0, 1.12, .07, 2.4, .06, .01)
    elif k == 'map':
        board(2, 0xbcd69a)
        box(0xe9dcc0, -.3, 1.2, .06, .5, .3, .02)
        box(0x5fb6d3, .5, .9, .06, .4, .4, .02)
        box(0xd8503f, .1, 1.3, .07, .1, .1, .02)
        for i in range(4):
            ball(COLORS[i], -.6 + i * .35, 1.5 - (i % 2) * .5, .08, .04)
    elif k == 'hose':
        cylz(0xd8503f, 0, .6, 0, .45, .3, 22)
        cylz(0xe9dcc0, 0, .6, .02, .36, .34, 22)
        block(STEEL, 0, 0, -.2, .2, 1.1, .12)
        cyl(0x3f7fb0, .5, 0, .1, .16, .8, 12)
        ball(0x3f7fb0, .5, .8, .1, .16)
    elif k == 'ladder':
        for x in (-.3, .3):
            box(0xc9a06a, x, 1.2, 0, .07, 2.5, .07, rx=-.18)
        for i in range(7):
            box(0xc9a06a, 0, .25 + i * .32, .14 - i * .06 + .08, .6, .05, .05)
    else:
        raise SystemExit('unknown kind ' + kind)
    o = pl.join(kind, [p for p in P if p is not None])
    bb = [v.co for v in o.data.vertices]
    size = [max(v[i] for v in bb) - min(v[i] for v in bb) for i in range(3)]
    return o, size


KINDS = ['table', 'counter', 'desk', 'computer', 'shelf', 'sink', 'stove', 'coffee', 'pastry', 'parcels', 'van', 'bed', 'luggage', 'keys', 'gate', 'safe',
         'meeting', 'lift', 'tyres', 'panel', 'bench', 'pipes', 'saw', 'paint', 'weld', 'hvac', 'sewing', 'press', 'conveyor', 'crates', 'forklift', 'dough',
         'oven', 'materials', 'mixer', 'wall', 'formwork', 'plans', 'rebar', 'excavator', 'crane', 'drawing', 'server', 'lectern', 'podium', 'court', 'lab',
         'pharmacy', 'wash', 'bus', 'train', 'signal', 'track', 'plane', 'ship', 'boat', 'containers', 'field', 'seedlings', 'tractor', 'animals', 'lamp',
         'seam', 'cart', 'timber', 'tools', 'planter', 'radio', 'flag', 'course', 'map', 'hose', 'ladder', 'ballot', 'booth', 'posters']

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    kinds, out = (KINDS, argv[1]) if argv[0] == 'all' else ([argv[0]], None)
    for kind in kinds:
        o, size = build('wk_' + kind)
        path = os.path.join(out, 'wk_' + kind) if out else argv[1]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        pl.export(path + '.glb', [o])
        pl.meta(path + '.json', {'generator': 'city-work', 'kind': kind, 'size': [round(v, 3) for v in size], 'triangles': pl.tris([o])})
        print('BUILT', kind, pl.tris([o]))
