"""Project Life interior furniture set (Blender Python), low-poly in the style of the city set.

Several styles per piece so two markets, barbers, offices or rooms never look alike.
Coordinates below are written in game axes: x right, y up, z towards the room's door (game +Z, Blender -Y).
A piece stands on the origin; sizes are noted per kind and the game scales stretchable pieces to their footprint.
`in_paint` is the theme colour, repainted in the game per room.

Usage: blender -b -P tools/generators/city-interior.py -- <kind|all> <out file or dir>
"""
import sys, os, math, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl

P = []


def M(name, color, rough=.7, metal=0., emit=0.):
    return pl.mat('in_' + name, color, rough, metal, emit)


def box(m, x, y, z, w, h, d, bevel=0.):
    """Box with its base centre at game (x, y, z): w along x, h up, d along z."""
    P.append(pl.block('b', m, x, -z, y, w, d, h, bevel))


def cyl(m, x, y, z, r, h, seg=10, r2=None):
    P.append(pl.cyl('c', m, x, -z, y, r, h, seg, r2))


def ball(m, x, y, z, rx, ry=None, rz=None):
    P.append(pl.ball('s', m, x, -z, y, rx, rz if rz is not None else rx, ry if ry is not None else rx, 1))


def mats():
    return dict(
        paint=M('paint', '3f7fb0', .5), wood=M('wood', 'a87648', .7), dark=M('dark_wood', '5a3e2a', .7), light=M('light_wood', 'd9b98a', .7),
        white=M('white', 'eeeeea', .5), black=M('black', '2a2f33', .6), metal=M('metal', 'b9c2c7', .35, .7), glass=M('glass', 'bfe0ee', .1, .1),
        screen=M('screen', '7fc0d8', .2, 0, .8), lamp=M('lamp', 'fff1cf', .3, 0, 1.2), leaf=M('leaf', '4f8a4b', .8), leaf2=M('leaf2', '6aa557', .8),
        soil=M('soil', '4d3d2e', .9), fabric=M('fabric', 'e9dcc0', .9), pillow=M('pillow', 'fbf8f1', .9), chrome=M('chrome', 'd5dbde', .25, .9),
        goods=[M('g%d' % i, c, .6) for i, c in enumerate(['d8503f', 'e9a93b', '4f9a63', '3f7fb0', 'b75286', 'efe7d6', '7b4fa0', 'e77a35'])],
    )


def goods_row(m, x0, x1, y, z, depth, rnd, cans=True):
    """A row of packets and cans standing on a shelf from x0 to x1."""
    x = x0 + .08
    while x < x1 - .08:
        g = rnd.choice(m['goods'])
        h = .18 + rnd.random() * .14
        if cans and rnd.random() < .35:
            cyl(g, x, y, z, .065, h, 8)
            x += .16
        else:
            w = .12 + rnd.random() * .08
            box(g, x + w / 2 - .06, y, z, w, h, depth)
            x += w + .03


def build(kind):
    global P
    P = []
    pl.reset()
    pl._mats.clear()
    m = mats()
    rnd = random.Random(kind)
    k = kind[3:]

    # ---------- market: aisle segments 1.2 wide (x) x 1.2 long (z) ----------
    if k == 'gondola_a':  # supermarket: steel gondola, coloured end strips
        box(m['metal'], 0, 0, 0, 1.2, .14, 1.2)
        box(m['metal'], 0, .14, 0, .08, 1.52, 1.2)
        for lv in range(3):
            y = .2 + lv * .5
            box(m['white'], 0, y - .04, 0, 1.2, .04, 1.2)
            box(m['paint'], 0, y - .06, 0, 1.22, .06, 1.21)
            for s in (-1, 1):
                zrow = [(-.45 + i * .3) for i in range(4)]
                for zz in zrow:
                    g = rnd.choice(m['goods'])
                    h = .2 + rnd.random() * .12
                    if rnd.random() < .3:
                        cyl(g, s * .42, y, zz, .08, h, 8)
                    else:
                        box(g, s * .42, y, zz, .22, h, .24)
        box(m['paint'], 0, 1.66, 0, .16, .12, 1.22)
    elif k == 'gondola_b':  # corner shop: dark wooden shelves with baskets and jars
        box(m['dark'], 0, 0, 0, 1.2, .1, 1.2)
        box(m['dark'], 0, .1, 0, .1, 1.6, 1.2)
        for s in (-1, 1):
            box(m['dark'], s * .58, 0, 0, .04, 1.7, 1.2)
        for lv in range(3):
            y = .22 + lv * .5
            box(m['wood'], 0, y - .05, 0, 1.2, .05, 1.2)
            for s in (-1, 1):
                for zz in (-.36, .0, .36):
                    if (lv + int(zz * 10)) % 2:
                        box(m['light'], s * .35, y, zz, .4, .14, .32, .02)
                        for f in range(4):
                            ball(rnd.choice(m['goods'][:4]), s * .35 + (f % 2 - .5) * .16, y + .17, zz + (f // 2 - .5) * .12, .07)
                    else:
                        for j in range(3):
                            cyl(m['glass'], s * .35 + (j - 1) * .12, y, zz, .05, .2, 8)
                            cyl(rnd.choice(m['goods']), s * .35 + (j - 1) * .12, y + .2, zz, .055, .04, 8)
        box(m['paint'], 0, 1.7, 0, .16, .1, 1.24)
    elif k == 'gondola_c':  # organic grocer: light wood stepped crates with produce
        for s in (-1, 1):
            for lv in range(3):
                y = .05 + lv * .42
                xo = s * (.4 - lv * .12)
                box(m['light'], xo, y, 0, .36, .3, 1.16, .015)
                box(m['wood'], xo, y + .27, 0, .37, .04, 1.17)
                for f in range(8):
                    ball(m['goods'][(lv * 2 + (s > 0)) % 4] if lv < 2 else m['leaf2'], xo + ((f % 2) - .5) * .16, y + .3, -.45 + (f // 2) * .3, .08)
        box(m['wood'], 0, 0, 0, .12, 1.65, 1.16)
        box(m['paint'], 0, 1.6, 0, .5, .12, 1.0)
    elif k == 'checkout_a':  # 2 x 1: supermarket conveyor till
        box(m['paint'], 0, 0, 0, 2, .82, 1, .04)
        box(m['black'], -.3, .82, 0, 1.3, .05, .6)
        box(m['white'], 0, .8, 0, 2.06, .03, 1.04)
        box(m['black'], .6, .85, 0, .36, .1, .32)
        box(m['black'], .6, .95, -.05, .34, .3, .05)
        box(m['screen'], .6, .97, -.02, .3, .24, .02)
        cyl(m['metal'], .9, 0, -.6, .03, 1.6, 6)
        box(m['paint'], .9, 1.6, -.6, .5, .3, .06)
    elif k == 'checkout_b':  # corner shop: wooden counter with a glass sweets case and scales
        box(m['dark'], 0, 0, 0, 2, .9, 1, .02)
        box(m['wood'], 0, .9, 0, 2.06, .05, 1.06)
        box(m['glass'], -.45, .95, 0, .9, .4, .7)
        for i in range(6):
            ball(m['goods'][i % 8], -.75 + (i % 3) * .3, 1.0, -.15 + (i // 3) * .3, .07)
        box(m['metal'], .55, .95, .1, .36, .08, .3)
        cyl(m['metal'], .55, 1.03, .1, .15, .02, 14)
        box(m['black'], .55, .95, -.3, .3, .2, .2)
        box(m['paint'], 0, .3, .51, 1.9, .3, .02)
    elif k == 'checkout_c':  # organic grocer: crate counter with a tablet till and baskets
        for i in range(3):
            box(m['light'], -.66 + i * .66, 0, 0, .62, .85, .96, .02)
            box(m['wood'], -.66 + i * .66, .35, .48, .5, .06, .02)
        box(m['wood'], 0, .85, 0, 2.06, .06, 1.04)
        box(m['black'], .6, .91, -.05, .3, .02, .22)
        box(m['screen'], .6, .93, -.05, .26, .01, .18)
        for i in range(3):
            box(m['paint'], -.7 + i * .25, .91, .15, .2, .12, .16, .02)
    # chilled wall: 1.5 wide segment, .8 deep, 2.15 tall; faces +z
    elif k == 'fridge_a':  # glass doors
        box(m['white'], 0, 0, 0, 1.5, 2.15, .8, .03)
        box(m['paint'], 0, 2.1, 0, 1.5, .24, .82)
        for s in (-1, 1):
            for lv in range(4):
                box(m['white'], s * .36, .3 + lv * .45, .3, .66, .03, .1)
                for b in range(3):
                    cyl(m['goods'][(lv * 2 + b + (s > 0)) % 8], s * .36 + (b - 1) * .2, .33 + lv * .45, .3, .06, .28, 7)
            box(m['glass'], s * .36, .15, .41, .68, 1.85, .03)
            box(m['metal'], s * .06, .8, .44, .04, .6, .05)
    elif k == 'fridge_b':  # open multideck with lit shelves
        box(m['black'], 0, 0, 0, 1.5, 2.15, .8, .03)
        box(m['paint'], 0, 2.05, .05, 1.5, .25, .8)
        for lv in range(4):
            y = .35 + lv * .42
            box(m['lamp'], 0, y + .36, -.1, 1.4, .02, .4)
            box(m['metal'], 0, y - .03, .1 - lv * .04, 1.4, .03, .56 - lv * .08)
            for b in range(6):
                box(m['goods'][(lv + b) % 8], -.55 + b * .22, y, .2 - lv * .05, .16, .22, .18)
        box(m['metal'], 0, 0, .38, 1.5, .3, .06)
    elif k == 'produce':  # .8 x .82 crate stand, tilted crate with fruit
        box(m['wood'], 0, 0, 0, .8, .55, .82)
        box(m['light'], 0, .55, 0, .78, .22, .7, .01)
        c = rnd.choice(m['goods'][:4] + [m['leaf2']])
        for f in range(12):
            ball(c, -.26 + (f % 4) * .17, .78, -.2 + (f // 4) * .2, .09)
    elif k == 'deli':  # §29 food: 1.6 x .8 glass deli counter with cheese wheels, olives, sausages and a scale
        crust, cheese, olive, salami = M('cheese_rind', 'e8c766', .6), M('cheese', 'f4e3a6', .6), M('olive', '4d4a2a', .4), M('salami', '9c3a35', .6)
        box(m['white'], 0, 0, 0, 1.6, .85, .8)
        box(m['paint'], 0, .1, .41, 1.6, .5, .02)
        box(m['metal'], 0, .85, 0, 1.6, .04, .8)
        for x in (-.55, -.15):
            cyl(crust, x, .89, .05, .17, .12, 16)
            box(cheese, x + .05, .89, .19, .14, .1, .06)
        for x in (.22, .42):
            box(m['white'], x, .89, .08, .18, .05, .26)
            for o in range(6):
                ball(olive, x - .05 + (o % 2) * .1, .96, -.01 + (o // 2) * .08, .035)
        for i in range(3):
            P.append(pl.cyl('c', salami, .45, -(-.1 + i * .1), .94, .045, .3, 10, axis='X'))
        box(m['glass'], 0, .89, .1, 1.56, .4, .02)
        box(m['glass'], 0, 1.29, -.08, 1.56, .02, .38)
        box(m['metal'], .55, .89, -.28, .26, .08, .2)
        box(m['black'], .55, .97, -.22, .14, .1, .02)
    elif k == 'drinks':  # 1 x .8 stack of drink crates: water packs, soda bottles, a juice tray
        water, soda, juice = M('water_pack', '9fd3ea', .2, .1), M('soda', 'c8322f', .4), M('juice', 'e98a2a', .5)
        box(m['wood'], 0, 0, 0, 1, .12, .8)
        for i, (c, x) in enumerate(((water, -.26), (soda, .26))):
            for lv in range(3 - i):
                box(m['paint'] if i else m['white'], x, .12 + lv * .32, 0, .46, .06, .76, .01)
                for bx in range(3):
                    for bz in range(4):
                        cyl(c, x - .15 + bx * .15, .18 + lv * .32, -.28 + bz * .19, .055, .22 if i else .24, 6)
        box(juice, .26, .82, 0, .44, .16, .7, .01)
        box(m['white'], .26, .9, .355, .3, .06, .01)
    elif k == 'bread_rack':  # 1.2 x .6 wooden bread rack: loaves, simit rings and buns in baskets, a price board
        crust, dark_crust, simit = M('crust', 'c98a45', .8), M('crust_dark', '8f5a2e', .8), M('simit', 'b8763a', .8)
        for x in (-.58, .58):
            box(m['dark'], x, 0, 0, .04, 1.6, .6)
        for lv, y in enumerate((.3, .75, 1.2)):
            box(m['dark'], 0, y, 0, 1.16, .03, .58)
            for b in range(2):
                box(m['light'], -.28 + b * .56, y + .03, 0, .5, .1, .5, .02)
                if lv == 0:
                    for i in range(3):
                        ball(crust, -.28 + b * .56 - .14 + i * .14, y + .18, 0, .06, .07, .2)
                elif lv == 1:
                    for i in range(4):
                        ball(simit, -.28 + b * .56 - .1 + (i % 2) * .2, y + .15, -.1 + (i // 2) * .2, .08, .03, .08)
                else:
                    for i in range(6):
                        ball(dark_crust if i % 2 else crust, -.28 + b * .56 - .15 + (i % 3) * .15, y + .16, -.1 + (i // 3) * .2, .065, .05, .065)
        box(m['black'], 0, 1.62, .1, .9, .3, .03)
        box(m['white'], 0, 1.7, .12, .7, .08, .01)
    elif k == 'baskets':
        for i in range(4):
            box(m['paint'], 0, i * .12, 0, .6, .16, .42, .04)
    elif k == 'trolley':
        box(m['metal'], 0, .4, 0, .5, .45, .8)
        box(m['black'], 0, .2, 0, .44, .04, .8)
        box(m['paint'], 0, .95, .42, .5, .05, .05)
        for sx in (-.2, .2):
            for sz in (-.35, .35):
                cyl(m['black'], sx, 0, sz, .05, .08, 8)

    # ---------- barber ----------
    elif k == 'barber_chair_a':  # classic leather and chrome, .8 x .8
        cyl(m['chrome'], 0, 0, 0, .44, .08, 22, .4)
        cyl(m['chrome'], 0, .08, 0, .1, .4)
        box(m['paint'], 0, .48, 0, .74, .22, .74, .06)
        box(m['paint'], 0, .7, -.34, .7, .76, .16, .06)
        box(m['paint'], 0, 1.46, -.38, .36, .2, .12, .05)
        for s in (-.43, .43):
            box(m['chrome'], s, .62, 0, .06, .3, .1)
            box(m['paint'], s, .9, 0, .12, .08, .62, .03)
        box(m['chrome'], 0, .1, .55, .5, .04, .24)
    elif k == 'barber_chair_b':  # modern: white shell on a black column
        cyl(m['black'], 0, 0, 0, .4, .06, 20)
        cyl(m['chrome'], 0, .06, 0, .08, .4)
        box(m['white'], 0, .46, 0, .7, .14, .7, .06)
        box(m['paint'], 0, .6, .02, .6, .08, .6, .04)
        box(m['white'], 0, .6, -.32, .66, .86, .12, .06)
        box(m['paint'], 0, .72, -.26, .54, .62, .04, .02)
        for s in (-.4, .4):
            box(m['white'], s, .6, 0, .1, .28, .6, .04)
        box(m['black'], 0, .12, .5, .44, .05, .2)
    elif k == 'barber_chair_c':  # retro: tufted seat, wide arms, round headrest
        cyl(m['chrome'], 0, 0, 0, .3, .05, 16)
        cyl(m['chrome'], 0, .05, 0, .12, .38, 12, .08)
        box(m['dark'], 0, .43, 0, .8, .1, .78, .03)
        box(m['paint'], 0, .53, 0, .7, .2, .7, .08)
        box(m['paint'], 0, .7, -.33, .74, .7, .2, .08)
        ball(m['paint'], 0, 1.52, -.36, .17, .12, .08)
        for s in (-.43, .43):
            box(m['dark'], s, .53, 0, .14, .42, .72, .04)
        box(m['chrome'], 0, .15, .5, .4, .03, .22)
    # station: 2.2 x .72 counter, .9 high
    elif k == 'station_a':  # wooden drawers, bottles
        box(m['dark'], 0, 0, 0, 2.2, .9, .72)
        box(m['white'], 0, .9, 0, 2.28, .06, .8, .02)
        for i in range(3):
            box(m['wood'], -.7 + i * .7, .12, .37, .6, .3, .02)
            box(m['wood'], -.7 + i * .7, .5, .37, .6, .3, .02)
            box(m['metal'], -.7 + i * .7, .3, .39, .16, .03, .03)
        for i in range(5):
            cyl(m['goods'][i % 8], -.8 + i * .2, .96, -.15, .05, .2 + (i % 3) * .06, 8)
    elif k == 'station_b':  # floating white counter on a steel frame
        for s in (-1, 1):
            box(m['metal'], s * 1.0, 0, 0, .05, .9, .6)
        box(m['white'], 0, .74, 0, 2.2, .18, .72, .02)
        box(m['paint'], 0, .74, .37, 2.2, .18, .02)
        for i in range(3):
            box(m['black'], -.6 + i * .2, .92, -.15, .12, .16, .12, .02)
        cyl(m['black'], .6, .92, -.1, .12, .05, 14)
    elif k == 'station_c':  # retro marble-top cabinet with brass edge
        box(m['paint'], 0, 0, 0, 2.2, .86, .72, .02)
        box(m['white'], 0, .86, 0, 2.3, .08, .8, .02)
        box(m['chrome'], 0, .86, .41, 2.3, .03, .02)
        for i in range(4):
            box(m['dark'], -.81 + i * .54, .15, .37, .46, .6, .02)
        for i in range(4):
            cyl(m['glass'], -.7 + i * .2, .94, -.12, .05, .18, 8)
    elif k == 'wait_a':  # chesterfield, 1 x 2 (x across, z long), back on -x
        box(m['dark'], 0, 0, 0, .96, .14, 2)
        box(m['paint'], .05, .14, 0, .86, .28, 1.9, .06)
        box(m['paint'], -.36, .14, 0, .24, .74, 2, .08)
        for s in (-1, 1):
            box(m['paint'], 0, .14, s * .9, .96, .5, .2, .08)
    elif k == 'wait_b':  # wooden bench with cushions
        box(m['wood'], 0, 0, 0, .9, .42, 2, .02)
        for s in (-.5, .5):
            box(m['paint'], .05, .42, s, .76, .12, .92, .05)
        box(m['wood'], -.4, .42, 0, .08, .55, 2)
    elif k == 'product_stand':  # .8 x 2.2 x 1.9 shelf of hair products
        box(m['dark'], 0, 0, 0, .8, 1.9, 2.2)
        for lv in range(4):
            box(m['wood'], .12, .3 + lv * .42, 0, .58, .04, 2.1)
            for i in range(7):
                cyl(m['goods'][(i + lv) % 8], .2, .34 + lv * .42, -.9 + i * .3, .06, .22, 7)
    elif k == 'wash':  # 1.3 x .6 wash basin
        box(m['white'], 0, 0, 0, 1.3, .85, .6, .06)
        ball(m['glass'], 0, .86, .05, .36, .08, .2)
        cyl(m['chrome'], 0, .85, -.2, .03, .38, 6)
        box(m['chrome'], 0, 1.2, -.12, .05, .05, .24)
    elif k == 'barber_pole':
        cyl(m['chrome'], 0, 0, 0, .14, .05, 12)
        cyl(m['white'], 0, .05, 0, .09, 1.3, 12)
        for i in range(5):
            box(m['paint'], 0, .2 + i * .24, 0, .19, .07, .19)
        ball(m['chrome'], 0, 1.38, 0, .1)

    # ---------- office: desk 1.85 x 1.15 (two seats, screens face +z) ----------
    elif k == 'desk_a':  # white bench desk, two monitors
        box(m['white'], 0, .7, 0, 1.85, .05, 1.15, .02)
        for s in (-.85, .85):
            box(m['metal'], s, 0, 0, .05, .7, 1.0)
        box(m['paint'], 0, .75, -.5, 1.8, .3, .03)
        for s in (-.4, .4):
            box(m['black'], s, .75, -.2, .2, .03, .16)
            box(m['black'], s, .78, -.22, .04, .2, .04)
            box(m['black'], s, .96, -.2, .62, .38, .04)
            box(m['screen'], s, .98, -.18, .56, .32, .01)
            box(m['black'], s, .75, .15, .42, .02, .14)
    elif k == 'desk_b':  # dark wood executive desk with a lamp
        box(m['dark'], 0, 0, 0, 1.85, .72, 1.15, .02)
        box(m['wood'], 0, .72, 0, 1.9, .05, 1.2, .02)
        box(m['paint'], 0, .77, .1, 1.2, .01, .6)
        box(m['black'], -.2, .78, -.25, .7, .42, .04)
        box(m['screen'], -.2, .8, -.23, .64, .36, .01)
        cyl(m['metal'], .7, .77, -.3, .08, .02, 10)
        cyl(m['metal'], .7, .79, -.3, .015, .4, 6)
        cyl(m['lamp'], .7, 1.12, -.3, .13, .12, 10, .06)
    elif k == 'desk_c':  # start-up standing desk, light wood, laptop
        box(m['light'], 0, 1.0, 0, 1.85, .04, 1.15, .02)
        for s in (-.8, .8):
            box(m['black'], s, 0, 0, .08, 1.0, .08)
            box(m['black'], s, 0, 0, .06, .04, .9)
        for s in (-.4, .4):
            box(m['metal'], s, 1.04, .05, .34, .02, .24)
            box(m['metal'], s, 1.06, -.06, .34, .22, .02)
            box(m['screen'], s, 1.07, -.05, .3, .18, .005)
        ball(m['leaf2'], .82, 1.1, -.45, .1)
        cyl(m['paint'], .82, 1.04, -.45, .07, .1, 8)
    elif k == 'office_chair_a':
        cyl(m['black'], 0, 0, 0, .3, .05, 5)
        cyl(m['metal'], 0, .05, 0, .04, .38)
        box(m['paint'], 0, .42, 0, .5, .09, .5, .04)
        box(m['paint'], 0, .55, -.24, .48, .56, .08, .04)
    elif k == 'office_chair_b':  # mesh chair with headrest
        cyl(m['black'], 0, 0, 0, .3, .05, 5)
        cyl(m['metal'], 0, .05, 0, .04, .38)
        box(m['black'], 0, .42, 0, .52, .08, .5, .03)
        box(m['paint'], 0, .5, -.26, .46, .7, .04, .02)
        box(m['black'], 0, 1.22, -.28, .3, .14, .05, .02)
        for s in (-.27, .27):
            box(m['black'], s, .5, 0, .04, .22, .36)
    # low cabinet 2 x .92 x .72 with binders
    elif k == 'low_cab_a':
        box(m['light'], 0, 0, 0, 2, .72, .92)
        box(m['white'], 0, .72, 0, 2.06, .04, .98)
        for i in range(3):
            box(m['goods'][i], -.62 + i * .62, .76, 0, .42, .26, .5, .02)
            box(m['wood'], -.62 + i * .62, .1, .47, .5, .5, .02)
    elif k == 'low_cab_b':
        box(m['paint'], 0, 0, 0, 2, .72, .92, .02)
        box(m['dark'], 0, .72, 0, 2.06, .04, .98)
        for i in range(8):
            box(m['goods'][i], -.8 + i * .22, .76, 0, .16, .3, .26)
    elif k == 'filing':  # 1 x 2.6 x 1.9 tall filing wall, drawers face -x... faces +z by default
        box(m['metal'], 0, 0, 0, 2.6, 1.9, 1)
        for r in range(4):
            for c in range(3):
                box(m['paint'], -.86 + c * .86, .28 + r * .45, .51, .8, .4, .02)
                box(m['black'], -.86 + c * .86, .44 + r * .45, .53, .26, .04, .02)
    elif k == 'printer':  # .9 x 1
        box(m['white'], 0, 0, 0, .9, .8, 1, .04)
        box(m['black'], 0, .8, 0, .8, .3, .9, .04)
        box(m['white'], 0, 1.1, -.1, .4, .02, .5)
        box(m['screen'], .3, .95, .46, .2, .12, .02)
    elif k == 'sofa_a':  # modular sofa 1 x 2.2, back on -x
        box(m['black'], 0, 0, 0, .9, .1, 2.2)
        box(m['paint'], .05, .1, 0, .82, .32, 2.1, .08)
        box(m['paint'], -.36, .1, 0, .22, .66, 2.2, .08)
        for s in (-1, 1):
            box(m['paint'], 0, .1, s * 1.0, .9, .44, .22, .08)
        box(m['pillow'], -.15, .42, -.5, .16, .36, .36, .06)
    elif k == 'sofa_b':  # timber-framed sofa
        box(m['wood'], 0, 0, 0, .9, .28, 2.2)
        box(m['paint'], .05, .28, 0, .78, .16, 2.0, .05)
        box(m['paint'], -.32, .3, 0, .14, .55, 2.0, .05)
        for s in (-1, 1):
            box(m['wood'], 0, .28, s * 1.05, .9, .3, .08)
    elif k == 'cooler':
        cyl(m['white'], 0, 0, 0, .2, .9, 12)
        cyl(m['glass'], 0, .9, 0, .19, .5, 12)
    elif k == 'coffee_table':
        cyl(m['wood'], 0, .38, 0, .5, .05, 22)
        cyl(m['black'], 0, 0, 0, .05, .38)

    # ---------- lodging ----------
    elif k in ('bed_a', 'bed_b', 'bed_c'):  # 1.45 x 2.2, head at -z
        if k == 'bed_a':
            box(m['wood'], 0, 0, 0, 1.45, .3, 2.2)
            box(m['wood'], 0, 0, -1.06, 1.5, 1.05, .1, .03)
        elif k == 'bed_b':
            box(m['black'], 0, 0, 0, 1.6, .16, 2.3, .02)
            box(m['paint'], 0, 0, -1.08, 1.6, .95, .16, .06)
        else:
            for s in (-1, 1):
                cyl(m['black'], s * .7, 0, -1.08, .03, 1.1, 6)
                cyl(m['black'], s * .7, 0, 1.08, .03, .7, 6)
            for y in (.3, .7, 1.05):
                box(m['black'], 0, y, -1.08, 1.4, .03, .03)
            box(m['black'], 0, .2, 0, 1.4, .06, 2.16)
        box(m['pillow'], 0, .3 if k != 'bed_c' else .26, 0, 1.36, .24, 2.1, .08)
        box(m['paint'], 0, .52, .35, 1.42, .1, 1.35, .05)
        box(m['fabric'], 0, .55, -.25, 1.42, .08, .28, .03)
        for s in (-.3, .3):
            box(m['pillow'], s, .55, -.75, .56, .16, .38, .07)
    elif k == 'nightstand':
        box(m['wood'], 0, 0, 0, .5, .5, .5)
        cyl(m['dark'], 0, .5, 0, .08, .18, 8)
        cyl(m['lamp'], 0, .66, 0, .2, .26, 10, .13)
    elif k in ('wardrobe_a', 'wardrobe_b'):  # 1.5 x 2 x .8, faces +z
        if k == 'wardrobe_a':
            box(m['wood'], 0, 0, 0, 1.5, 2, .8, .03)
            for s in (-.38, .38):
                box(m['light'], s, .12, .41, .68, 1.75, .02)
                box(m['dark'], s * .16, .95, .43, .04, .3, .03)
        else:
            box(m['white'], 0, 0, 0, 1.5, 2, .8)
            box(m['paint'], -.38, .05, .41, .7, 1.9, .02)
            box(m['glass'], .38, .05, .41, .7, 1.9, .02)
            box(m['black'], 0, .9, .43, .03, .4, .02)
    elif k in ('kitchen_a', 'kitchen_b'):  # .9 x 1.6, front +x
        box(m['paint'], 0, 0, 0, .9, .82, 1.6, .02)
        box(m['white'] if k == 'kitchen_a' else m['dark'], 0, .82, 0, .96, .06, 1.64)
        for s in (-.16, .16):
            cyl(m['black'], s, .88, -.45, .13, .02, 14)
        cyl(m['goods'][0], -.1, .9, -.45, .14, .16, 12)
        ball(m['metal'], 0, .88, .4, .26, .05, .2)
        cyl(m['metal'], -.3, .88, .4, .03, .3, 6)
        for s in (-.4, .4):
            box(m['metal'], .46, .5, s, .02, .04, .24)
        if k == 'kitchen_b':
            box(m['white'], -.2, 1.5, 0, .5, .7, 1.6)
    elif k == 'work_desk':  # 1.2 x .6, lodging desk with laptop
        box(m['wood'], 0, .7, 0, 1.2, .05, .6, .01)
        for s in (-.55, .55):
            box(m['wood'], s, 0, 0, .05, .7, .55)
        box(m['black'], 0, .75, .05, .5, .02, .34)
        box(m['black'], 0, .76, -.13, .5, .3, .02)
        box(m['screen'], 0, .77, -.12, .44, .26, .005)

    # ---------- classroom ----------
    elif k == 'class_desk_a':  # 1.5 x .7 wooden school desk
        box(m['light'], 0, .68, 0, 1.5, .05, .7, .015)
        for sx in (-.65, .65):
            for sz in (-.28, .28):
                box(m['paint'], sx, 0, sz, .05, .68, .05)
        box(m['paint'], 0, .5, -.3, 1.4, .1, .04)
    elif k == 'class_desk_b':  # white modern desk on a steel frame
        box(m['white'], 0, .7, 0, 1.5, .04, .7, .01)
        for s in (-.68, .68):
            box(m['metal'], s, 0, 0, .05, .7, .6)
            box(m['metal'], s, 0, 0, .06, .04, .66)
        box(m['paint'], 0, .45, -.3, 1.3, .25, .02)
    elif k == 'school_chair_a':  # plastic shell
        for sx in (-.2, .2):
            for sz in (-.2, .2):
                cyl(m['metal'], sx, 0, sz, .018, .44, 5)
        box(m['paint'], 0, .44, 0, .46, .05, .44, .02)
        box(m['paint'], 0, .5, -.22, .44, .4, .04, .02)
    elif k == 'school_chair_b':  # wooden chair
        for sx in (-.2, .2):
            for sz in (-.2, .2):
                box(m['wood'], sx, 0, sz, .04, .44, .04)
        box(m['light'], 0, .44, 0, .46, .05, .44)
        for sx in (-.2, .2):
            box(m['wood'], sx, .48, -.21, .04, .45, .04)
        box(m['paint'], 0, .72, -.21, .44, .18, .03)
    elif k == 'teacher_desk':  # 2.2 x .8
        box(m['paint'], 0, 0, 0, 2.2, .74, .8, .02)
        box(m['light'], 0, .74, 0, 2.3, .05, .88, .01)
        box(m['goods'][3], .5, .79, 0, .4, .1, .3)
        ball(m['goods'][0], -.7, .88, .1, .1)
    elif k == 'bookshelf':  # .9 x 2.2 x 1.8, books face +x
        box(m['paint'], 0, 0, 0, .9, 1.8, 2.2)
        for lv in range(3):
            box(m['wood'], .1, .18 + lv * .55, 0, .7, .03, 2.1)
            for i in range(8):
                box(m['goods'][(i + lv * 2) % 8], .3, .21 + lv * .55, -.85 + i * .24, .3, .34 + (i % 3) * .05, .17)

    # ---------- shared ----------
    elif k in ('plant_a', 'plant_b', 'plant_c'):
        cyl(m['paint'], 0, 0, 0, .2, .42, 10, .26)
        cyl(m['soil'], 0, .4, 0, .23, .03, 10)
        if k == 'plant_a':  # leafy bush
            for i in range(9):
                a = i * 2.4
                ball(m['leaf'] if i % 2 else m['leaf2'], math.cos(a) * .2, .6 + i * .08, math.sin(a) * .2, .2, .16, .2)
        elif k == 'plant_b':  # tall ficus
            cyl(m['dark'], 0, .42, 0, .03, .9, 6)
            for i in range(6):
                a = i * 2.1
                ball(m['leaf'] if i % 2 else m['leaf2'], math.cos(a) * .18, 1.0 + i * .12, math.sin(a) * .18, .24, .2, .24)
        else:  # snake plant
            for i in range(7):
                a = i * .9
                box(m['leaf'] if i % 2 else m['leaf2'], math.cos(a) * .08, .42, math.sin(a) * .08, .08, .6 + (i % 3) * .15, .03)
    elif k in ('floor_lamp_a', 'floor_lamp_b'):
        cyl(m['black'] if k.endswith('a') else m['chrome'], 0, 0, 0, .2, .04, 14)
        cyl(m['black'] if k.endswith('a') else m['chrome'], 0, .04, 0, .02, 1.5, 6)
        if k.endswith('a'):
            cyl(m['lamp'], 0, 1.45, 0, .22, .3, 12, .14)
        else:
            ball(m['lamp'], 0, 1.62, 0, .16)
    else:
        raise SystemExit('unknown kind ' + kind)
    o = pl.join(kind, [p for p in P if p is not None])
    bb = [v.co for v in o.data.vertices]
    size = [max(v[i] for v in bb) - min(v[i] for v in bb) for i in range(3)]
    return o, size


KINDS = ['gondola_a', 'gondola_b', 'gondola_c', 'checkout_a', 'checkout_b', 'checkout_c', 'fridge_a', 'fridge_b', 'produce', 'baskets', 'trolley', 'deli', 'drinks', 'bread_rack',
         'barber_chair_a', 'barber_chair_b', 'barber_chair_c', 'station_a', 'station_b', 'station_c', 'wait_a', 'wait_b', 'product_stand', 'wash', 'barber_pole',
         'desk_a', 'desk_b', 'desk_c', 'office_chair_a', 'office_chair_b', 'low_cab_a', 'low_cab_b', 'filing', 'printer', 'sofa_a', 'sofa_b', 'cooler', 'coffee_table',
         'bed_a', 'bed_b', 'bed_c', 'nightstand', 'wardrobe_a', 'wardrobe_b', 'kitchen_a', 'kitchen_b', 'work_desk',
         'class_desk_a', 'class_desk_b', 'school_chair_a', 'school_chair_b', 'teacher_desk', 'bookshelf',
         'plant_a', 'plant_b', 'plant_c', 'floor_lamp_a', 'floor_lamp_b']

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    kinds, out = (KINDS, argv[1]) if argv[0] == 'all' else ([argv[0]], None)
    for kind in kinds:
        o, size = build('in_' + kind)
        path = os.path.join(out, 'in_' + kind) if out else argv[1]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        pl.export(path + '.glb', [o])
        pl.meta(path + '.json', {'generator': 'city-interior', 'kind': kind, 'size': [round(v, 3) for v in size], 'triangles': pl.tris([o])})
        print('BUILT', kind, pl.tris([o]))
