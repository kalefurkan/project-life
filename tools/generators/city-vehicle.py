"""Project Life vehicle set (Blender Python), low-poly in the style of the city set.

One model per kind; it faces +X (the game's vehicle front) with its wheels on the ground and its centre on the origin.
The body paint is the role material `vh_paint`, repainted in the game per car (traffic colours, the player's choice);
service vehicles keep their livery colours in their own materials.

Usage: blender -b -P tools/generators/city-vehicle.py -- <kind|all> <out file or dir>
"""
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl

# kind: length, width, side profile of the body [(x, z)], cabin glass profile, wheel xs, wheel radius, extras
CAR = [(-1.8, .3), (1.8, .3), (1.85, .62), (1.2, .78), (.55, .8), (.05, 1.25), (-1.05, 1.25), (-1.6, .88), (-1.85, .82)]


def M(name, color, rough=.6, metal=0., emit=0.):
    return pl.mat(name, color, rough, metal, emit)


def build(kind):
    pl.reset()
    pl._mats.clear()
    paint, glass, dark, chrome = M('vh_paint', 'c94a3a', .35, .2), M('vh_glass', '2c3e4a', .1, .3), M('vh_tyre', '23292d', .9), M('vh_chrome', 'c9d1d5', .3, .8)
    head, tail, white, black = M('vh_head', 'fff3cf', .3, 0, 1.0), M('vh_tail', 'c4352f', .4, 0, .6), M('vh_white', 'eef0f1', .5), M('vh_trim', '2a3035', .7)
    p = []

    def body(profile, w, m=paint, y=0):
        o = pl.prism('body', m, profile, w)
        o.location.y = y
        p.append(o)
        return o

    def windows(profile, w):
        """Glass band: the cabin profile shrunk a little, slightly wider than the body so it shows on both sides."""
        body(profile, w + .04, glass)

    def wheel(x, y, r, wide, hub=None):
        """A tyre centred on (x, y) across the car, with a hub cap on its outer face."""
        t = pl.cyl('tyre', dark, 0, 0, 0, r, wide, 14, axis='Y')
        t.location = (x, y + wide / 2, r)  # axis Y cylinders run from location towards -Y
        p.append(t)
        out = y + (wide / 2 + .04 if y > 0 else -wide / 2)
        c = pl.cyl('hub', hub or chrome, 0, 0, 0, r * .55, .04, 10, axis='Y')
        c.location = (x, out, r)
        p.append(c)

    def wheels(xs, half, r=.34, wide=.26):
        for x in xs:
            for s in (-1, 1):
                wheel(x, s * half, r, wide)

    def lamps(front, back, z, half, size=.16):
        for s in (-1, 1):
            p.append(pl.block('head', head, front, s * (half - .25), z, .06, .32, size))
            p.append(pl.block('tail', tail, back, s * (half - .22), z, .06, .26, size))

    def bumpers(front, back, half, z=.3):
        for x in (front, back):
            p.append(pl.block('bumper', black, x, 0, z - .08, .12, half * 2 + .04, .16))

    def roofbar(x, y, z, w, m):
        p.append(pl.block('bar', black, x, y, z, .3, w, .06))
        p.append(pl.block('lights', m, x, y, z + .06, .26, w - .2, .1))

    W = 1.7
    if kind in ('car', 'taxi', 'police', 'cabrio', 'limo', 'sports', 'electric', 'hatch'):
        L = {'limo': 5.2, 'hatch': 3.1, 'sports': 3.6}.get(kind, 3.7)
        h = L / 2
        if kind == 'sports':
            prof = [(-h, .25), (h, .25), (h + .05, .5), (h * .4, .62), (0, .95), (-h * .45, .98), (-h + .2, .72), (-h, .66)]
            cab = [(h * .32, .64), (-.02, .93), (-h * .42, .95), (-h * .6, .7)]
        elif kind == 'hatch':
            prof = [(-h, .3), (h, .3), (h + .05, .62), (h * .45, .8), (h * .05, 1.3), (-h + .15, 1.3), (-h, .95)]
            cab = [(h * .38, .82), (h * .02, 1.24), (-h + .2, 1.24), (-h + .05, .86)]
        elif kind == 'electric':
            prof = [(-h, .3), (h, .3), (h + .08, .6), (h * .5, .78), (0, 1.3), (-h * .55, 1.3), (-h, .82)]
            cab = [(h * .42, .8), (.02, 1.25), (-h * .5, 1.25), (-h + .1, .84)]
        else:
            k = L / 3.7
            prof = [(x * k if abs(x) < 1.7 else x * k, z) for x, z in CAR]
            cab = [(.5 * k, .8), (.03 * k, 1.2), (-1.0 * k, 1.2), (-1.5 * k, .86)]
        if kind == 'cabrio':
            prof = [(x, min(z, .82)) for x, z in prof]
            cab = [(.5, .82), (.3, 1.05), (.15, 1.05), (.32, .82)]
            p.append(pl.block('seats', M('vh_leather', '6b3d2a', .7), -.55, 0, .8, .9, 1.3, .3))
        body(prof, W)
        windows(cab, W)
        wheels([h * .62, -h * .62], W / 2 - .02, .32)
        lamps(h + .02, -h - .02, .6, W / 2)
        bumpers(h + .02, -h - .02, W / 2)
        if kind == 'taxi':
            p.append(pl.block('sign', M('vh_taxi_sign', 'f8e7a0', .4, 0, .6), -.4, 0, 1.25, .5, .3, .2))
        if kind == 'police':
            for s, m in ((-1, M('vh_blue', '2f6fd0', .3, 0, 1.2)), (1, M('vh_red', 'd23a32', .3, 0, 1.2))):
                p.append(pl.block('beacon', m, -.4, s * .25, 1.2, .3, .45, .14))
            body([(x, z) for x, z in prof if z < .75] and [(-h + .05, .55), (h - .05, .55), (h - .05, .7), (-h + .05, .7)], W + .02, M('vh_stripe', '1d3f7a', .4))
        if kind == 'limo':
            body([(-.8, .8), (.4, .8), (.4, 1.18), (-.8, 1.18)], W + .04, glass)
    elif kind in ('suv', 'jeep', 'pickup'):
        L, W = (3.9, 1.85) if kind != 'jeep' else (3.4, 1.75)
        h = L / 2
        if kind == 'pickup':
            prof = [(-h, .4), (h, .4), (h + .05, .85), (h * .55, .95), (h * .3, 1.55), (-h * .15, 1.55), (-h * .2, .95), (-h, .95)]
            cab = [(h * .52, .97), (h * .3, 1.5), (-h * .12, 1.5), (-h * .14, .97)]
            p.append(pl.block('bed', black, -h * .6, 0, .9, h * .75, W - .2, .06))
        else:
            prof = [(-h, .4), (h, .4), (h + .05, .85), (h * .6, 1.0), (h * .35, 1.65), (-h + .1, 1.65), (-h, 1.0)]
            cab = [(h * .56, 1.02), (h * .33, 1.6), (-h + .2, 1.6), (-h + .08, 1.04)]
        body(prof, W)
        windows(cab, W)
        wheels([h * .62, -h * .62], W / 2 - .02, .4, .32)
        lamps(h + .02, -h - .02, .78, W / 2)
        bumpers(h + .02, -h - .02, W / 2, .42)
        p.append(pl.block('roofrack', black, -.2, 0, 1.66, 1.6, W - .3, .06))
        if kind == 'jeep':
            p.append(pl.cyl('spare', dark, -h - .1, 0, 1.0, .32, .22, 12, axis='X'))
    elif kind in ('van', 'ambulance', 'minibus', 'camper'):
        L, W = (4.6 if kind != 'van' else 4.4), 1.85
        h = L / 2
        prof = [(-h, .35), (h, .35), (h + .05, .8), (h * .72, 1.15), (h * .55, 2.1), (-h, 2.1)]
        body(prof, W, white if kind == 'ambulance' else paint)
        windows([(h * .7, 1.18), (h * .55, 1.95), (h * .3, 1.95), (h * .3, 1.18)], W)
        if kind in ('minibus', 'camper'):
            for i in range(3 if kind == 'minibus' else 2):
                body([(h * .15 - i * 1.0, 1.3), (h * .15 - i * 1.0 - .8, 1.3), (h * .15 - i * 1.0 - .8, 1.85), (h * .15 - i * 1.0, 1.85)], W, glass)
        wheels([h * .62, -h * .65], W / 2 - .02, .36, .3)
        lamps(h + .02, -h - .02, .7, W / 2)
        bumpers(h + .02, -h - .02, W / 2, .4)
        if kind == 'ambulance':
            body([(-h + .05, .9), (h * .5, .9), (h * .5, 1.15), (-h + .05, 1.15)], W + .02, M('vh_red_band', 'd23a32', .4))
            roofbar(h * .45, 0, 2.1, 1.3, M('vh_blue', '2f6fd0', .3, 0, 1.2))
            for s in (-1, 1):
                p.append(pl.block('cross', M('vh_red_band', 'd23a32', .4), -.6, s * (W / 2 + .01), 1.45, .5, .02, .14))
                p.append(pl.block('cross', M('vh_red_band', 'd23a32', .4), -.6, s * (W / 2 + .01), 1.27, .14, .02, .5))
        if kind == 'camper':
            p.append(pl.block('top', white, -.4, 0, 2.1, 2.6, W - .2, .35, .1))
    elif kind == 'bus':
        L, W = 6.4, 2.1
        h = L / 2
        body([(-h, .35), (h, .35), (h + .03, 2.75), (-h, 2.75)], W)
        body([(-h + .2, 1.25), (h - .2, 1.25), (h - .2, 2.3), (-h + .2, 2.3)], W + .04, glass)
        body([(h - .02, .9), (h + .05, .9), (h + .05, 2.4), (h - .02, 2.4)], W - .3, glass)
        body([(-h, .35), (h, .35), (h, .75), (-h, .75)], W + .02, white)
        wheels([h * .62, -h * .55], W / 2 - .02, .45, .34)
        lamps(h + .04, -h - .02, .7, W / 2)
        p.append(pl.block('route', M('vh_route', 'ffcf5a', .4, 0, .6), h + .04, 0, 2.45, .04, 1.2, .22))
    elif kind in ('truck', 'tanker', 'mixer', 'garbage', 'fire'):
        L, W = 4.8, 1.95
        h = L / 2
        cab_col = {'fire': M('vh_fire', 'c93a2f', .35, .2), 'garbage': white}.get(kind, paint)
        p.append(pl.block('chassis', black, 0, 0, .45, L, W - .3, .25))
        body([(h * .35, .55), (h, .55), (h + .05, 1.1), (h * .95, 2.3), (h * .35, 2.3)], W, cab_col)
        windows([(h * .92, 1.35), (h * .9, 2.15), (h * .5, 2.15), (h * .5, 1.35)], W)
        back = -h + .1
        if kind == 'truck':
            p.append(pl.block('box', white, (back + h * .3) / 2, 0, .7, h * .3 - back, W + .05, 2.0, .04))
        elif kind == 'tanker':
            t = pl.cyl('tank', chrome, 0, 0, 0, .85, h * .28 - back, 16, axis='X')
            t.location = (back, 0, 1.5)
            p.append(t)
        elif kind == 'mixer':
            d = pl.cyl('drum', M('vh_drum', 'e0a23a', .5), back + .2, 0, 1.55, .9, 2.4, 12, .5, axis='X')
            d.location = (back + .2, 0, 1.4)
            d.rotation_euler = (0, math.pi / 2 - .18, 0)
            p.append(d)
        elif kind == 'garbage':
            p.append(pl.block('box', M('vh_green', '3f7f4a', .5), (back + h * .3) / 2, 0, .7, h * .3 - back, W + .05, 2.0, .2))
        else:  # fire engine: red body, ladder, white band, beacons
            p.append(pl.block('box', cab_col, (back + h * .3) / 2, 0, .7, h * .3 - back, W + .05, 1.6, .06))
            p.append(pl.block('band', white, (back + h * .3) / 2, 0, 1.1, h * .3 - back + .02, W + .08, .14))
            for s in (-1, 1):
                p.append(pl.block('rail', chrome, -.3, s * .35, 2.35, 3.6, .06, .08))
            for i in range(9):
                p.append(pl.block('rung', chrome, -1.9 + i * .42, 0, 2.35, .05, .7, .05))
            roofbar(h * .7, 0, 2.3, 1.4, M('vh_blue', '2f6fd0', .3, 0, 1.2))
        wheels([h * .68, -h * .25, -h * .7], W / 2 - .02, .45, .34)
        lamps(h + .06, back - .02, .8, W / 2)
        p.append(pl.block('bumper', black, h + .04, 0, .45, .14, W + .04, .22))
    elif kind == 'tractor':
        body([(-1.2, .7), (.9, .7), (1.2, .9), (1.2, 1.3), (-.2, 1.3), (-.2, 1.1), (-1.2, 1.1)], 1.1, M('vh_tractor', '3f8f4a', .5))
        p.append(pl.block('cab', glass, -.75, 0, 1.3, 1.0, 1.2, 1.1, .03))
        p.append(pl.block('roof', M('vh_tractor', '3f8f4a', .5), -.75, 0, 2.4, 1.15, 1.35, .1))
        p.append(pl.cyl('stack', black, .6, .3, 1.3, .06, .7, 6))
        for x, r, half in ((-.75, .75, .85), (.85, .42, .7)):
            for sd in (-1, 1):
                wheel(x, sd * half, r, .38, M('vh_yellow', 'e8b13a', .5))
    elif kind in ('motorbike', 'scooter'):
        for x in (.62, -.62):
            t = pl.cyl('tyre', dark, 0, 0, 0, .32, .12, 14, axis='Y')
            t.location = (x, .06, .32)
            p.append(t)
        if kind == 'scooter':
            body([(-.75, .35), (.35, .35), (.45, .5), (-.1, .55), (-.75, .75)], .42)
            p.append(pl.block('seat', black, -.4, 0, .75, .6, .32, .1, .03))
            p.append(pl.block('stem', paint, .55, 0, .4, .1, .12, .65))
        else:
            body([(-.5, .45), (.45, .45), (.55, .8), (.2, .95), (-.3, .85), (-.75, .8)], .38)
            p.append(pl.block('seat', black, -.35, 0, .88, .55, .3, .1, .03))
            p.append(pl.block('fork', chrome, .62, 0, .32, .06, .2, .7))
        p.append(pl.block('bar', chrome, .55, 0, 1.0, .06, .62, .05))
        p.append(pl.block('head', head, .7, 0, .82, .06, .16, .14))
    else:
        raise SystemExit('unknown kind ' + kind)
    o = pl.join('vh_' + kind, p)
    bb = [v.co for v in o.data.vertices]
    size = [max(v[i] for v in bb) - min(v[i] for v in bb) for i in range(3)]
    return o, size


KINDS = ['car', 'hatch', 'suv', 'sports', 'cabrio', 'electric', 'limo', 'taxi', 'police', 'ambulance', 'van', 'minibus', 'bus', 'camper',
         'pickup', 'jeep', 'truck', 'tanker', 'mixer', 'garbage', 'fire', 'tractor', 'motorbike', 'scooter']

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    kinds, out = (KINDS, argv[1]) if argv[0] == 'all' else ([argv[0]], None)
    for kind in kinds:
        o, size = build(kind)
        path = os.path.join(out, 'vh_' + kind) if out else argv[1]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        pl.export(path + '.glb', [o])
        pl.meta(path + '.json', {'generator': 'city-vehicle', 'kind': kind, 'size': [round(v, 3) for v in size], 'triangles': pl.tris([o])})
        print('BUILT', kind, pl.tris([o]))
