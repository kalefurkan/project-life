"""Parametric props: furniture, electronics, shop fittings, street pieces, nature and vehicles.

Usage: blender -b -P tools/generators/props.py -- <kind> '<json params>' <out path without extension>
Kinds: chair, table, computer, shelf, tree, road, sidewalk, car
Every kind takes `seed`; see each function for its own parameters. Same seed -> same asset.
"""
import sys, os, json, math, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl


def chair(p, r):
    """seat height 0.45 m (ART_BIBLE human scale). params: wood (hex), cushion (hex|null)"""
    wood = pl.mat('pl_wood', p.get('wood', r.choice(['8a5f3a', '9b7148', '6b4a2f'])), .7)
    out = [pl.block(f'leg{i}', wood, x * .19, y * .19, 0, .04, .04, .43) for i, (x, y) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)])]
    out.append(pl.block('seat', wood, 0, 0, .43, .44, .44, .04, .01))
    out += [pl.block(f'post{i}', wood, x * .19, .19, .47, .04, .04, .45) for i, x in enumerate((-1, 1))]
    out.append(pl.block('back', wood, 0, .19, .74, .42, .03, .16, .01))
    if p.get('cushion'):
        out.append(pl.block('cushion', pl.mat('pl_fabric', p['cushion'], 1.), 0, 0, .47, .4, .4, .04, .015))
    return out


def table(p, r):
    """params: width, depth, height (0.75)"""
    w, d, h = p.get('width', 1.2), p.get('depth', .75), p.get('height', .75)
    wood = pl.mat('pl_wood_table', p.get('wood', r.choice(['b8875a', '8a5f3a', 'd8c3a0'])), .6)
    out = [pl.block('top', wood, 0, 0, h - .04, w, d, .04, .01)]
    out += [pl.block(f'leg{i}', wood, x * (w / 2 - .06), y * (d / 2 - .06), 0, .05, .05, h - .04) for i, (x, y) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)])]
    return out


def computer(p, r):
    """Desktop monitor + keyboard + tower, no brand marks. params: screen (inches, 24)"""
    inch = p.get('screen', 24) * .0254
    sw, sh = inch * .87, inch * .49
    body = pl.mat('pl_plastic_dark', '2a2e33', .45)
    screen = pl.mat('pl_screen', '1d3550', .1, 0, .6)
    return [pl.block('base', body, 0, 0, 0, .22, .16, .015, .005), pl.block('neck', body, 0, .03, .015, .04, .03, .14),
            pl.block('monitor', body, 0, .03, .14, sw + .02, .03, sh + .02, .006), pl.block('panel', screen, 0, .014, .15, sw, .004, sh),
            pl.block('keyboard', body, 0, -.22, 0, .44, .14, .02, .004), pl.block('tower', body, .42, 0, 0, .18, .38, .4, .01)]


def shelf(p, r):
    """Supermarket gondola. params: length (1.0 per module), levels (5), double (true)"""
    L, lv = p.get('length', 1.), p.get('levels', 5)
    metal = pl.mat('pl_shelf_metal', 'e9ecee', .45, .5)
    out = [pl.block('base', metal, 0, 0, 0, L, .9 if p.get('double', True) else .45, .12), pl.block('spine', metal, 0, 0, .12, L, .04, 1.6)]
    colors = ['d3542f', '2f78b0', 'e8b13a', '3f9a5a', 'f2efe8', '8f4a35']
    for i in range(lv):
        z = .12 + i * .34
        for side in ((-1, 1) if p.get('double', True) else (1,)):
            out.append(pl.block(f'plate{i}{side}', metal, 0, side * .24, z, L - .02, .42, .02))
            n = 6 + r.randint(0, 3)
            for k in range(n):  # generic packaged goods, unbranded colour blocks
                if r.random() < .15:
                    continue
                hgt = .12 + r.random() * .14
                out.append(pl.block(f'good{i}{side}{k}', pl.mat('pl_pack_' + colors[k % 6], colors[(k + i) % 6], .6), -L / 2 + (k + .5) * L / n, side * .26, z + .02, L / n * .8, .28, hgt))
    return out


def tree(p, r):
    """Broadleaf street tree. params: height (6), crown (2.4)"""
    h, c = p.get('height', 6.), p.get('crown', 2.4)
    bark = pl.mat('pl_bark', '6b4a2f', .95)
    leaf = pl.mat('pl_leaves', r.choice(['5f8f4e', '6f9a4b', '4e7f45']), .9)
    out = [pl.cyl('trunk', bark, 0, 0, 0, .18, h * .55, 8, .12)]
    for i in range(5):  # clustered crown blobs, like the in-game trees
        a = i * 2.4 + r.random()
        out.append(pl.ball(f'crown{i}', leaf, math.cos(a) * c * .3, math.sin(a) * c * .3, h * .6 + r.random() * c * .5, c * (.45 + r.random() * .15), sub=1))
    return out


def road(p, r):
    """One 10 m road tile: two lanes, kerbs left/right. params: length (10), lanes (2)"""
    L, lanes = p.get('length', 10.), p.get('lanes', 2)
    W = lanes * 3.5
    asphalt = pl.mat('pl_asphalt', '3c3f42', .95)
    paint = pl.mat('pl_road_paint', 'f2efe6', .6)
    out = [pl.block('asphalt', asphalt, 0, 0, 0, W, L, .05)]
    for k in range(int(L // 3)):
        out.append(pl.block(f'dash{k}', paint, 0, -L / 2 + 1 + k * 3, .05, .15, 1.5, .005))
    for s in (-1, 1):
        out.append(pl.block(f'kerb{s}', pl.mat('pl_kerb', 'a9a59c', .9), s * (W / 2 + .1), 0, 0, .2, L, .15))
    return out


def sidewalk(p, r):
    """10 m pavement strip with tile seams as separate slabs. params: length (10), width (2.5)"""
    L, W = p.get('length', 10.), p.get('width', 2.5)
    tiles = [pl.mat('pl_pave_a', 'c9c1b2', .9), pl.mat('pl_pave_b', 'bdb4a4', .9)]
    n = int(L // .5)
    return [pl.block(f'slab{i}', tiles[(i + r.randint(0, 1)) % 2], 0, -L / 2 + .25 + i * .5, 0, W, .48, .15, .01) for i in range(n)]


def car(p, r):
    """Side-profile extruded body + cabin + wheels. params: class ('economy'|'luxury'), color (hex)"""
    lux = p.get('class', 'economy') == 'luxury'
    L, W = (4.9, 1.9) if lux else (3.9, 1.7)
    paint = pl.mat('pl_carpaint_' + p.get('class', 'economy'), p.get('color', r.choice(['1d2530', 'e8e8e4', '8f1f25']) if lux else r.choice(['d9c34a', '3f7fb0', 'c94a3a', 'e8e8e4'])), .3 if lux else .45, .4 if lux else .1)
    glass = pl.mat('pl_carglass', '28343f', .05, .2)
    tyre = pl.mat('pl_tyre', '1c1c1c', .9)
    rim = pl.mat('pl_rim', 'c9ccd0' if lux else '8d9296', .3, .9)
    # body profile along X (length), height Z; extruded across Y (width)
    if lux:
        body = [(-L / 2, .32), (L / 2, .32), (L / 2 + .02, .7), (L / 2 - .5, .82), (-L / 2 + .3, .86), (-L / 2, .7)]
        cab = [(-1.25, .82), (1.0, .82), (.35, 1.35), (-.95, 1.35)]
    else:
        body = [(-L / 2, .3), (L / 2, .3), (L / 2, .72), (L / 2 - .45, .82), (-L / 2, .86)]
        cab = [(-L / 2 + .05, .82), (.85, .82), (.3, 1.42), (-L / 2 + .1, 1.42)]
    b = pl.prism('body', paint, body, W)
    c = pl.prism('cabin', glass, cab, W - .14)
    top = max(z for _, z in cab)
    xs = [x for x, z in cab if z == top]
    out = [b, c, pl.block('roof', paint, sum(xs) / 2, 0, top - .02, abs(xs[1] - xs[0]) + .08, W - .1, .05, .02)]
    wb = L * .31
    for i, (x, y) in enumerate([(-wb, -1), (wb, -1), (-wb, 1), (wb, 1)]):
        # cylinders on axis 'Y' run from their origin towards -Y
        out.append(pl.cyl(f'tyre{i}', tyre, x, W / 2 - .02 if y > 0 else -W / 2 + .24, .33, .33, .22, 16, axis='Y'))
        out.append(pl.cyl(f'rim{i}', rim, x, W / 2 + .01 if y > 0 else -W / 2 + .02, .33, .2, .03, 12, axis='Y'))
    for s in (-1, 1):
        out.append(pl.block(f'light{s}', pl.mat('pl_headlight', 'fff3d6', .2, 0, 1.5), L / 2, s * (W / 2 - .3), .58, .04, .3, .1))
        out.append(pl.block(f'tail{s}', pl.mat('pl_taillight', 'c2262c', .3, 0, .8), -L / 2, s * (W / 2 - .3), .62, .04, .3, .1))
    return out


KINDS = dict(chair=chair, table=table, computer=computer, shelf=shelf, tree=tree, road=road, sidewalk=sidewalk, car=car)

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    kind, params, out = argv[0], json.loads(argv[1]), os.path.abspath(argv[2])
    pl.reset()
    o = pl.join(kind, KINDS[kind](params, random.Random(params.get('seed', 1))))
    size = pl.ground_and_centre(o)
    low = pl.lods(o, tuple(params.get('lods', (.5,)))) if params.get('lods', True) else []
    rel = os.path.relpath(out, os.path.join(pl.ROOT, 'assets/generated'))
    pl.save_source(os.path.join(pl.ROOT, 'assets/source', rel + '.blend'))
    pl.export(out + '.glb', [o] + low)
    pl.preview(os.path.join(pl.ROOT, 'assets/previews', os.path.basename(out) + '.png'))
    pl.meta(out + '.json', {'generator': 'props.' + kind, 'params': params, 'size': list(size), 'triangles': pl.tris([o]), 'lods': [pl.tris([l]) for l in low]})
