"""Project Life city building set (Blender Python), low-poly in the Kenney City Kit spirit, one model per place.

Every model is built for its lot exactly (width x depth x height from @life/world-system), so the game places it
without scaling. Materials are named by role and painted in the game with the place's style colours
(apps/game-client/src/art/buildings.ts `styles`): cb_wall, cb_trim, cb_frame, cb_roof, cb_plinth, cb_accent.
Glass, doors and metal keep their own colours.

Templates (by place id): shop, bank, civic, apartment, office, house, terrace, showroom, factory.
Usage: blender -b -P tools/generators/city-building.py -- '{"id":"market","w":9,"d":7,"h":4}' <out without .glb>
Writes <out>.glb and <out>.json (size, triangles, sign anchor: where the game hangs the name board).
"""
import sys, os, json, math, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl
from mathutils import Matrix

TEMPLATE = {
    'market': 'shop', 'barber': 'shop', 'cafe': 'shop', 'restaurant': 'shop', 'jobs': 'shop', 'estate': 'shop',
    'bank': 'bank', 'hall': 'civic', 'government': 'civic', 'police': 'civic', 'hospital': 'civic', 'school': 'civic',
    'university': 'civic', 'home': 'apartment', 'residence': 'apartment', 'office': 'office', 'villa': 'house',
    'terrace': 'terrace', 'gallery': 'showroom', 'factory': 'factory',
}
G, F = 3.4, 2.9  # ground floor and upper floor heights


def build(p):
    pid, W, D, H = p['id'], float(p['w']), float(p['d']), float(p['h'])
    r = random.Random(p.get('seed', sum(map(ord, pid))))
    kind = p.get('template', TEMPLATE.get(pid, 'shop'))
    pid = p.get('flavor', pid)  # civic details (columns, cross, clock) follow the flavour
    M = dict(  # role colours are neutral placeholders; the game repaints them per place
        wall=pl.mat('cb_wall', 'f4f1ea', .9), trim=pl.mat('cb_trim', 'e3dccd', .8), frame=pl.mat('cb_frame', '3b4a55', .6),
        roof=pl.mat('cb_roof', '6f777c', .85), plinth=pl.mat('cb_plinth', '8b8a85', .9), accent=pl.mat('cb_accent', 'c0503f', .8),
        glass=pl.mat('cb_glass', '86b4cc', .1, .1), dark=pl.mat('cb_door', '5a3a28', .6), metal=pl.mat('cb_metal', 'b7c0c4', .45, .5),
        lamp=pl.mat('cb_lamp', 'ffe2a0', .5, 0, 1.2))
    parts, sign = [], None
    fy = D / 2  # front face (+Y here; turned to glTF +Z at the end)

    def B(name, m, x, y, z, w, d, h, bev=0.):
        parts.append(pl.block(name, M[m], x, y, z, w, d, h, bev))

    def on(side, u, z, w, h, depth, m, out=0., name='p'):
        """Box on a facade: side 0 front, 1 back, 2 right (+X), 3 left; u runs along the facade."""
        if side == 0: B(name, m, u, fy + out + depth / 2, z, w, depth, h)
        elif side == 1: B(name, m, -u, -fy - out - depth / 2, z, w, depth, h)
        elif side == 2: B(name, m, W / 2 + out + depth / 2, u, z, depth, w, h)
        else: B(name, m, -W / 2 - out - depth / 2, -u, z, depth, w, h)

    def window(side, u, z, w=1., h=1.3, sill=True):
        on(side, u, z - .08, w + .18, h + .16, .08, 'frame')
        on(side, u, z, w, h, .1, 'glass')
        if w > 1.3: on(side, u, z, .08, h, .12, 'frame')  # mullion
        if sill: on(side, u, z - .16, w + .34, .1, .2, 'trim')

    def rows(sides, z0, floors, bay=2.4, w=1., h=1.3, skip=lambda s, f, u: False):
        for s in sides:
            length = W if s < 2 else D
            n = max(1, int((length - .8) / bay))
            for f in range(floors):
                z = z0 + f * F
                for i in range(n):
                    u = (i - (n - 1) / 2) * (length - .8) / n
                    if not skip(s, f, u): window(s, u, z, w, h)

    def body(top, cornice=True):
        B('wall', 'wall', 0, 0, 0, W, D, top, .03)
        B('plinth', 'plinth', 0, 0, 0, W + .1, D + .1, .45, .02)
        if cornice:
            B('cornice', 'trim', 0, 0, top - .28, W + .22, D + .22, .28, .03)

    def flat_roof(top, extras=True):
        B('roofdeck', 'roof', 0, 0, top, W - .3, D - .3, .06)
        for x, y, w, d in [(0, D / 2 - .15, W, .3), (0, -D / 2 + .15, W, .3), (W / 2 - .15, 0, .3, D), (-W / 2 + .15, 0, .3, D)]:
            B('parapet', 'trim', x, y, top, w, d, .38)
        if extras:
            B('hvac', 'metal', W * .22 * r.choice([-1, 1]), -D * .18, top, min(1.6, W * .2), 1.1, .75, .05)
            if W * D > 60: B('hatch', 'roof', -W * .25, D * .1, top, 1., 1., .5, .03)

    def door(u, w=1.1, h=2.3, glass=False, canopy=None, z=0.):
        on(0, u, z, w + .26, h + .16, .1, 'frame')
        on(0, u, z, w, h, .14, 'glass' if glass else 'dark')
        if w > 1.4: on(0, u, z, .08, h, .16, 'frame')
        if not glass: on(0, u + w * .3, z + 1.05, .08, .08, .2, 'metal')
        on(0, u, 0, w + .9, .16, .7, 'plinth', -.05)  # step
        if canopy: on(0, u, z + h + .2, w + canopy, .14, 1.2, canopy_mat[0])

    canopy_mat = ['trim']

    def sign_band(z, w, h=.7, out=.06):
        nonlocal sign
        on(0, 0, z, w + .2, h + .2, .12, 'frame', out)
        on(0, 0, z + .1, w, h, .06, 'accent', out + .12)
        sign = dict(z=z + .1 + h / 2, w=w * .92, h=h * .8, out=out + .18)

    def awning(u, w, z, depth=1.1):
        rf = pl.prism('awning', M['accent'], [(-w / 2, 0), (w / 2, 0), (w / 2, .45), (-w / 2, .45)], .1)
        # a sloped canvas: a thin slab tilted down from the wall
        slab = pl.block('awning', M['accent'], u, fy + depth / 2, z, w, depth, .1)
        slab.rotation_euler[0] = -.38
        slab.location.z = z + depth * .18
        parts.append(slab)
        parts.append(pl.block('awningfront', M['accent'], u, fy + depth - .02, z - .2, w, .06, .3))
        bpy_remove(rf)

    floors = max(1, round((H - G - .3) / F) + 1) if H > G + 1.2 else 1

    if kind in ('shop', 'showroom'):
        top = H
        body(top)
        flat_roof(top)
        shop_w = min(W - 1.2, 6.5 if kind == 'shop' else W - 1.)
        du = -shop_w / 2 + .75 if kind == 'shop' else 0
        # shop window: big panes with mullions and a stall riser
        on(0, 0, .45, shop_w + .3, 2.55, .1, 'frame')
        on(0, 0, .45, shop_w, .5, .14, 'plinth')
        on(0, 0, .95, shop_w, 1.9, .14, 'glass')
        n = max(2, int(shop_w / 1.6))
        for i in range(1, n):
            on(0, -shop_w / 2 + i * shop_w / n, .95, .09, 1.9, .17, 'frame')
        door(du, 1.2 if kind == 'shop' else 2., 2.35, glass=True)
        awning(0, shop_w + .4, 3.05) if kind == 'shop' else on(0, 0, 3.05, W - .3, .18, 1.4, 'trim')
        sign_band(3.35 if kind == 'shop' else 3.3, min(shop_w, 5.4))
        if floors > 1 or H > 4.6:
            rows([0], G + 1.2, max(1, floors - 1), skip=lambda s, f, u: False)
        rows([1, 2, 3], 1., floors, bay=2.6)
        # lamps beside the shop window
        for s in (-1, 1): on(0, s * (shop_w / 2 + .35), 2.5, .2, .3, .2, 'lamp')
    elif kind == 'bank':
        top = H
        body(top)
        flat_roof(top, False)
        B('pediment', 'trim', 0, fy + .5, top - .9, W * .7, 1., .9, .03)
        for i in range(4):  # portico columns
            x = (i - 1.5) * W * .7 / 4
            parts.append(pl.cyl('col', M['trim'], x, fy + .75, .45, .22, top - 1.35, 10))
        B('portico', 'plinth', 0, fy + .5, 0, W * .74, 1.2, .45, .02)
        door(0, 1.7, 2.6, glass=True)
        sign_band(top - 1.6, min(W * .55, 4.5), .55, .02)
        rows([0], 1.2, 1, bay=2.8, w=1., h=2., skip=lambda s, f, u: abs(u) < 1.6)
        rows([1, 2, 3], 1.2, max(1, floors), bay=2.6, h=1.6)
    elif kind == 'civic':
        top = H
        body(top)
        flat_roof(top)
        pillars = pid in ('hall', 'government', 'civic', 'court', 'museum')
        canopy_mat[0] = 'accent' if pid in ('hospital', 'police', 'clinic') else 'trim'
        dw = 2.2 if W > 10 else 1.8
        door(0, dw, 2.5, glass=True, canopy=1.8)
        if pillars:
            for s in (-1, 1):
                for k in (1, 2):
                    parts.append(pl.cyl('col', M['trim'], s * (dw / 2 + .5 * k + .2), fy + .35, .45, .2, G - .1, 10))
        # central bay rises above the roof with the name band
        B('tower', 'wall', 0, fy - 1., 0, dw + 2.4, 2., top + 1.1, .03)
        B('towercap', 'trim', 0, fy - 1., top + 1.1, dw + 2.6, 2.2, .25, .02)
        sign_band(top - .2, dw + 1.6, .6, 0)
        rows([0], 1.1, floors, bay=2.2, w=1.2 if pid != 'school' else 1.6, skip=lambda s, f, u: abs(u) < dw / 2 + 1.3)
        rows([1, 2, 3], 1.1, floors, bay=2.4)
        for f in range(1, floors):
            B('band', 'trim', 0, 0, G + (f - 1) * F - .08, W + .08, D + .08, .14)
        if pid in ('hospital', 'clinic'):
            for w, h in ((1.4, .45), (.45, 1.4)):
                on(0, 0, top + .5 - h / 2 + .25, w, h, .08, 'accent', .02)
        if pid == 'police':
            for s in (-1, 1): on(0, s * (dw / 2 + .5), 2.2, .25, .35, .2, 'lamp')
        if pid in ('school', 'faculty'):
            parts.append(pl.cyl('clock', M['trim'], 0, fy + .02, top + .45, .45, .08, 16, axis='Y'))
    elif kind in ('apartment', 'office'):
        top = H
        body(top)
        flat_roof(top)
        office = kind == 'office'
        door(0, 1.6, 2.4, glass=True, canopy=.8)
        sign_band(2.85, min(W * .45, 3.2), .45, .04)
        for f in range(1, floors):
            B('band', 'trim', 0, 0, G + (f - 1) * F - .08, W + .08, D + .08, .14)
        if office:  # glass ribbons
            for f in range(floors):
                z = 1. if f == 0 else G + (f - 1) * F + .55
                for s in (0, 1, 2, 3):
                    length = (W if s < 2 else D) - .8
                    if f == 0 and s == 0:
                        for sx in (-1, 1): on(0, sx * (length / 4 + .7), z, length / 2 - 1.6, 1.5, .1, 'glass')
                        continue
                    on(s, 0, z - .08, length + .1, 1.76, .06, 'frame')
                    on(s, 0, z, length, 1.6, .1, 'glass')
        else:
            rows([0], G + .8, floors - 1, bay=2.5)
            rows([0], 1., 1, bay=2.5, skip=lambda s, f, u: abs(u) < 1.5)
            rows([1, 2, 3], 1., floors, bay=2.5)
            for f in range(1, floors):  # balconies on the front
                z = G + (f - 1) * F
                for u in (-W / 4, W / 4):
                    on(0, u, z, 2., .14, .9, 'trim')
                    on(0, u, z + .14, 2., .7, .05, 'frame', .85)
    elif kind in ('house', 'terrace'):
        wall_h = min(H - 1.6, G + F - .2) if H > 5.4 else H - 1.8
        B('wall', 'wall', 0, 0, 0, W, D, wall_h, .03)
        B('plinth', 'plinth', 0, 0, 0, W + .1, D + .1, .4, .02)
        rh = H - wall_h
        prof = [(-W / 2 - .35, 0), (W / 2 + .35, 0), (0, rh)]
        rf = pl.prism('roof', M['roof'], prof, D + .5)
        rf.rotation_euler[2] = 0
        rf.location.z = wall_h
        parts.append(rf)
        B('eave', 'trim', 0, 0, wall_h - .14, W + .3, D + .3, .16)
        two = wall_h > G + 1.
        units = 2 if kind == 'terrace' else 1
        for k in range(units):
            cx = (k - (units - 1) / 2) * W / units
            door(cx - (W / units) * .18, 1., 2.2, canopy=.6)
            window(0, cx + (W / units) * .22, 1., 1.1, 1.2)
            if two:
                window(0, cx - (W / units) * .18, G + .6, 1., 1.1)
                window(0, cx + (W / units) * .22, G + .6, 1., 1.1)
            if kind == 'terrace' and k: B('divider', 'trim', cx - W / units / 2, fy + .1, 0, .2, .3, wall_h)
        rows([1, 2, 3], 1., 2 if two else 1, bay=2.6, w=.9, h=1.2)
        B('chimney', 'plinth', W * .25, -D * .15, wall_h + rh * .3, .6, .6, rh * .75, .02)
        if kind == 'house':  # porch and garden path
            B('porch', 'trim', -W * .18, fy + .6, 0, 1.8, 1.2, .22)
    elif kind == 'factory':
        top = H - 1.2
        body(top, False)
        n = max(2, int(W / 3.2))
        for i in range(n):  # sawtooth roof with glazing on the steep side
            x0 = -W / 2 + i * W / n
            rf = pl.prism('saw', M['roof'], [(x0, 0), (x0 + W / n, 0), (x0 + W / n, 1.2)], D)
            rf.location.z = top
            parts.append(rf)
            parts.append(pl.block('sawglass', M['glass'], x0 + W / n - .05, 0, top + .1, .06, D - .4, 1.))
        on(0, W * .18, 0, 3.4, 3.5, .1, 'frame')
        for k in range(8): on(0, W * .18, .1 + k * .42, 3.2, .36, .14, 'metal')  # roller door slats
        door(-W * .25, 1., 2.2)
        sign_band(top - 1.1, min(W * .4, 5.), .6, .02)
        rows([1, 2, 3], 2.6, 1, bay=2.8, w=1.6, h=1.)
        parts.append(pl.cyl('stack', M['plinth'], -W * .35, -D * .3, top, .45, 4., 10))
        parts.append(pl.cyl('stackband', M['accent'], -W * .35, -D * .3, top + 3.2, .48, .4, 10))
    elif kind == 'tower':
        # glass office tower: podium, ribbon floors, setback crown; 'twin' adds a second shaft, 'spire' a mast
        twin, spire = pid == 'twin', pid == 'spire'
        B('podium', 'wall', 0, 0, 0, W, D, G + .4, .03)
        B('podiumcap', 'trim', 0, 0, G + .4, W + .2, D + .2, .25, .02)
        on(0, 0, .45, W - 1.4, 2.6, .1, 'glass')
        door(0, 2., 2.5, glass=True, canopy=1.)
        sign_band(G - .45, min(W * .5, 4.), .5, .1)
        shafts = [(-W * .24, W * .42), (W * .24, W * .42)] if twin else [(0, W - 1.)]
        top = H - (2.2 if spire else 1.)
        for sx, sw in shafts:
            sd = D - 1.
            B('shaft', 'wall', sx, 0, G + .65, sw, sd, top - G - .65, .03)
            f, z = 0, G + 1.2
            while z + 1.9 < top:
                for side, length in ((0, sw), (1, sw)):
                    yy = sd / 2 + .04 if side == 0 else -sd / 2 - .04
                    B('rib', 'glass', sx, yy, z, length - .5, .1, 1.9)
                for xx in (sx + sw / 2 + .04, sx - sw / 2 - .04):
                    B('rib', 'glass', xx, 0, z, .1, sd - .5, 1.9)
                B('floorband', 'frame', sx, 0, z + 1.95, sw + .06, sd + .06, .12)
                z += F
            B('crown', 'trim', sx, 0, top, sw - .8, sd - .8, 1., .03)
            B('crowncap', 'roof', sx, 0, top + 1., sw - .6, sd - .6, .18)
        if twin: B('bridge', 'glass', 0, 0, top * .55, W * .1 + .4, 2.2, 2.4)
        if spire: parts.append(pl.cyl('mast', M['metal'], 0, 0, top + 1.18, .12, H - top - 1.2, 8, r2=.03))
    elif kind == 'mall':
        top = H
        body(top)
        flat_roof(top)
        on(0, 0, .45, W - 1.2, top - 1.4, .1, 'frame')
        on(0, 0, .55, W - 1.4, top - 1.6, .14, 'glass')
        for i in range(1, int(W / 2.2)):
            on(0, -W / 2 + .7 + i * (W - 1.4) / int(W / 2.2), .55, .1, top - 1.6, .17, 'frame')
        B('midband', 'trim', 0, fy + .1, G, W - 1., .3, .3)
        door(0, 2.4, 2.6, glass=True, canopy=1.6)
        sign_band(top - .95, min(W * .5, 6.), .7, .05)
        rows([1, 2, 3], 1.2, 2, bay=3.)
    elif kind == 'warehouse':
        top = H - 1.2
        body(top, False)
        rf = pl.prism('roof', M['roof'], [(-W / 2 - .2, 0), (W / 2 + .2, 0), (W / 2 + .2, .2), (0, 1.3), (-W / 2 - .2, .2)], D + .3)
        rf.location.z = top
        parts.append(rf)
        docks = max(1, int(W / 4.))
        for i in range(docks):
            u = (i - (docks - 1) / 2) * W / docks
            on(0, u, .9, 2.6, 2.9, .1, 'frame')
            for k in range(6): on(0, u, 1. + k * .46, 2.4, .4, .14, 'metal')
            on(0, u, 0, 3., .9, 1.2, 'plinth')  # loading dock
            on(0, u, 4., 3., .14, 1., 'accent')
        on(1, W * .3, 0, 1., 2.2, .12, 'dark')
        sign_band(top - .9, min(W * .5, 5.), .55, .02)
        rows([2, 3], 3., 1, bay=3., w=1.4, h=.8)
    elif kind == 'silo':
        B('shed', 'wall', -W * .2, D * .15, 0, W * .55, D * .6, 3.2, .03)
        rf = pl.prism('shedroof', M['roof'], [(-W * .2 - W * .3, 0), (-W * .2 + W * .3, 0), (-W * .2, 1.)], D * .66)
        rf.location = (0, D * .15, 3.2)
        parts.append(rf)
        door(-W * .2, 1.6, 2.4)
        for sx, sy in ((W * .25, -D * .2), (-W * .25, -D * .25)):
            rr = min(W, D) * .22
            parts.append(pl.cyl('silo', M['wall'], sx, sy, 0, rr, H - 1.2, 14))
            parts.append(pl.cyl('silocap', M['roof'], sx, sy, H - 1.2, rr + .05, 1.2, 14, r2=.15))
            for k in range(1, 4): parts.append(pl.cyl('ring', M['trim'], sx, sy, k * (H - 1.2) / 4, rr + .04, .14, 14))
        sign_band(2.55, 2.2, .4, .02)
    elif kind in ('barn', 'greenhouse'):
        glass = kind == 'greenhouse'
        wall_h = H * (.4 if not glass else .55)
        B('wall', 'glass' if glass else 'wall', 0, 0, 0, W, D, wall_h, .02)
        B('plinth', 'plinth', 0, 0, 0, W + .1, D + .1, .4, .02)
        prof = [(-W / 2 - .2, 0), (W / 2 + .2, 0), (W * .22, (H - wall_h) * .7), (0, H - wall_h), (-W * .22, (H - wall_h) * .7)]
        rf = pl.prism('roof', M['glass' if glass else 'roof'], prof, D + .3)
        rf.location.z = wall_h
        parts.append(rf)
        if glass:
            for i in range(int(W / 1.2) + 1): B('mull', 'frame', -W / 2 + i * W / int(W / 1.2), fy, 0, .08, .12, wall_h)
            for i in range(int(D / 1.2) + 1): B('mullr', 'frame', 0, -D / 2 + i * D / int(D / 1.2), wall_h - .06, W + .1, .08, .12)
            door(0, 1.4, 2.2, glass=True)
        else:
            on(0, 0, 0, 3.2, 3.2, .1, 'trim')
            on(0, 0, .05, 2.9, 3., .14, 'accent')
            for a in (1, -1): on(0, 0, 1.5, 2.9 * 1.25, .16, .18, 'trim')  # cross brace (flat look)
            window(0, 0, 3.6 if H > 5.6 else 3.4, .9, .8, sill=False)
            rows([2, 3], 1.4, 1, bay=3., w=.9, h=.9)
        sign = None
    elif kind == 'cabin':
        wall_h = H - 1.7
        for i in range(int(wall_h / .32)):  # log courses
            B('log', 'wall' if i % 2 == 0 else 'trim', 0, 0, i * .32, W + (.18 if i % 2 else 0), D + (0 if i % 2 else .18), .32)
        rf = pl.prism('roof', M['roof'], [(-W / 2 - .45, 0), (W / 2 + .45, 0), (0, H - wall_h)], D + .6)
        rf.location.z = wall_h
        parts.append(rf)
        door(-W * .18, 1., 2.1)
        window(0, W * .22, 1., 1., 1.)
        B('porch', 'trim', 0, fy + .7, 0, W - .4, 1.4, .25)
        for s in (-1, 1): B('post', 'trim', s * (W / 2 - .4), fy + 1.25, .25, .18, .18, wall_h - .25)
        B('porchroof', 'roof', 0, fy + .75, wall_h - .05, W, 1.6, .14)
        rows([1, 2, 3], 1., 1, bay=2.6, w=.9, h=1.)
        B('chimney', 'plinth', -W * .3, -D * .1, wall_h * .5, .7, .7, H - wall_h * .5 + .3, .02)
    elif kind == 'stone':
        # old-town stone house: heavy ground floor, timber-framed upper floor jutting out, small shuttered windows
        g = min(G, H * .5)
        B('ground', 'plinth', 0, 0, 0, W, D, g, .04)
        B('upper', 'wall', 0, .25, g, W + .3, D + .5, H - g - 1.3, .03)
        for i in range(int(W / 1.1) + 1): on(0, -W / 2 + i * W / int(W / 1.1), g, .12, H - g - 1.3, .08, 'frame', .25)
        rf = pl.prism('roof', M['roof'], [(-W / 2 - .45, 0), (W / 2 + .45, 0), (W / 2 + .1, .6), (0, 1.3), (-W / 2 - .1, .6)], D + .9)
        rf.location = (0, .25, H - 1.3)
        parts.append(rf)
        on(0, -W * .2, 0, 1.4, 2.4, .1, 'trim')  # arched door frame (low-poly)
        on(0, -W * .2, 0, 1.1, 2.2, .14, 'dark')
        window(0, W * .22, 1., .8, 1.)
        for u in (-W * .22, W * .22):
            window(0, u, g + .6, .8, 1.1)
            for sx in (-1, 1): on(0, u + sx * .62, g + .52, .36, 1.26, .08, 'accent', .3)  # shutters
        rows([1, 2, 3], 1., 1, bay=2.6, w=.7, h=.9)
    elif kind == 'slab':
        top = H
        body(top)
        flat_roof(top)
        door(0, 1.8, 2.4, glass=True, canopy=1.)
        sign_band(2.9, min(W * .3, 3.), .45, .04)
        n_f = max(1, int((top - G) / F))
        for f in range(1, n_f + 1):
            B('band', 'trim', 0, 0, G + (f - 1) * F - .08, W + .08, D + .08, .14)
        rows([0], G + .8, n_f, bay=2.2, w=1.1)
        rows([0], 1., 1, bay=2.2, skip=lambda s, f, u: abs(u) < 1.6)
        rows([1, 2, 3], 1., n_f + 1, bay=2.4)
        for f in range(1, n_f + 1):  # continuous balcony strips
            z = G + (f - 1) * F
            on(0, 0, z, W - 1., .14, .8, 'trim')
            on(0, 0, z + .14, W - 1., .7, .05, 'frame', .76)
    elif kind == 'barracks':
        top = H - 1.2
        B('wall', 'wall', 0, 0, 0, W, D, top, .03)
        B('plinth', 'plinth', 0, 0, 0, W + .1, D + .1, .45, .02)
        rf = pl.prism('roof', M['roof'], [(-W / 2 - .3, 0), (W / 2 + .3, 0), (0, 1.2)], D + .5)
        rf.rotation_euler[2] = 0
        rf.location.z = top
        parts.append(rf)
        door(0, 1.8, 2.3, canopy=.8)
        sign_band(top - .75, min(W * .4, 4.), .45, .02)
        rows([0, 1], 1.1, 1, bay=2., w=.9, h=1.1, skip=lambda s, f, u: s == 0 and abs(u) < 1.6)
        rows([2, 3], 1.1, 1, bay=2.4, w=.9, h=1.1)
        parts.append(pl.cyl('flagpole', M['metal'], W / 2 - .6, fy + 1.2, 0, .06, 6., 8))
        B('flag', 'accent', W / 2 - .6 + .5, fy + 1.2, 5.1, 1., .04, .65)
    elif kind == 'fishmarket':
        # Martı fish hall: open stalls under a deep roof, ice house at the back, crates and a fish board
        top = H - 1.3
        B('icehouse', 'wall', 0, -D * .25, 0, W, D * .5, top, .03)
        B('plinth', 'plinth', 0, 0, 0, W + .1, D + .1, .3, .02)
        rf = pl.prism('roof', M['roof'], [(-W / 2 - .3, 0), (W / 2 + .3, 0), (0, 1.3)], D + .6)
        rf.location.z = top
        parts.append(rf)
        for s in (-1, 1):
            for yy in (fy - .2, 0):
                B('post', 'trim', s * (W / 2 - .2), yy, 0, .25, .25, top)
        for i, u in enumerate((-W * .3, 0, W * .3)):  # stalls with ice and fish
            B('stall', 'trim', u, D * .18, 0, W * .26, 1.2, .9)
            B('ice', 'glass', u, D * .18, .9, W * .24, 1.05, .1)
            for k in range(4): B('fish', 'metal', u - W * .09 + k * W * .06, D * .18, 1., .3, .12, .08)
            B('crate', 'accent', u + W * .1, fy - .3, 0, .6, .45, .4)
        on(1, 0, 0, 1.2, 2.2, .12, 'metal')  # cold room door at the back of the stalls
        B('coldroomdoor', 'metal', 0, -.02, .3, 1.6, .1, 2.2)
        sign_band(top - .35, min(W * .6, 4.), .55, .02)
    elif kind == 'harbour':
        # port office with a control room on top, mooring bollards along the front
        top = H - 3.
        body(top)
        flat_roof(top, False)
        door(-W * .2, 1.6, 2.4, glass=True, canopy=1.)
        sign_band(top - .9, min(W * .5, 4.), .55, .03)
        rows([0], 1.1, max(1, int(top / F)), bay=2.4, skip=lambda s, f, u: f == 0 and abs(u + W * .2) < 1.4)
        rows([1, 2, 3], 1.1, max(1, int(top / F)), bay=2.4)
        B('ctrl', 'wall', W * .2, 0, top, W * .35, D * .5, 1., .03)
        B('ctrlglass', 'glass', W * .2, 0, top + 1., W * .38, D * .53, 1.5)
        B('ctrlroof', 'roof', W * .2, 0, top + 2.5, W * .42, D * .58, .25)
        parts.append(pl.cyl('mast', M['metal'], W * .3, 0, top + 2.75, .06, 1.6, 6))
        for u in (-W * .35, 0, W * .35): parts.append(pl.cyl('bollard', M['frame'], u, fy + 1.2, 0, .18, .55, 8))
    elif kind == 'minehead':
        top = H * .45
        body(top)
        flat_roof(top, False)
        door(-W * .25, 1.4, 2.3)
        sign_band(top - .9, min(W * .45, 3.6), .5, .02)
        rows([0, 1, 2, 3], 1.2, 1, bay=2.6, w=1.2, h=1.1, skip=lambda s, f, u: s == 0 and abs(u + W * .25) < 1.2)
        # head frame: two legs, a cross beam and a pulley wheel
        hx = W * .2
        for s in (-1, 1):
            leg = pl.block('leg', M['accent'], hx + s * 1.2, 0, top, .25, .25, H - top)
            parts.append(leg)
        B('beam', 'accent', hx, 0, H - .3, 2.8, .3, .3)
        parts.append(pl.cyl('wheel', M['frame'], hx, 0, H - .9, .9, .2, 16, axis='Y'))
        brace = pl.block('brace', M['accent'], hx, -1.4, top, .2, .2, (H - top) * 1.05)
        brace.rotation_euler[0] = .45
        parts.append(brace)
    elif kind == 'station':
        top = H - 1.4
        body(top)
        rf = pl.prism('roof', M['roof'], [(-W / 2 - .3, 0), (W / 2 + .3, 0), (W / 2 - 1., 1.4), (-W / 2 + 1., 1.4)], D + .5)
        rf.location.z = top
        parts.append(rf)
        for u in (-W * .3, 0, W * .3):
            on(0, u, .45, 1.6, 2.6, .1, 'frame')
            on(0, u, .45, 1.4, 2.4, .14, 'glass')
        B('canopy', 'roof', 0, fy + 1.3, 2.9, W - .4, 2.6, .16)
        for s in (-1, 1): B('cpost', 'frame', s * (W / 2 - .6), fy + 2.4, 0, .16, .16, 2.9)
        parts.append(pl.cyl('clock', M['trim'], 0, fy + .02, top - .2, .5, .1, 16, axis='Y'))
        sign_band(3.25, min(W * .5, 5.), .5, 1.2)
        rows([1, 2, 3], 1.2, 1, bay=2.6, w=1.2, h=1.6)
    elif kind == 'firestation':
        top = H
        body(top)
        flat_roof(top, False)
        bays = 2 if W < 12 else 3
        for i in range(bays):
            u = -W * .12 + (i - (bays - 1) / 2) * 3.4
            on(0, u, 0, 3.1, 3.4, .1, 'frame')
            for k in range(7): on(0, u, .1 + k * .45, 2.9, .4, .14, 'accent')
        door(W / 2 - 1.2, 1., 2.2, glass=True)
        sign_band(3.75, min(W * .55, 5.), .55, .03)
        B('hosetower', 'wall', -W / 2 + 1.3, -D / 2 + 1.3, 0, 2.4, 2.4, H + 3.5, .03)
        B('hosetowercap', 'roof', -W / 2 + 1.3, -D / 2 + 1.3, H + 3.5, 2.7, 2.7, .3)
        rows([1, 2, 3], 1.4, 2, bay=2.6)
        on(0, W / 2 - 1.2, 2.7, .3, .3, .2, 'lamp')
    elif kind == 'terminal':
        top = H - 1.
        body(top)
        flat_roof(top, False)
        on(0, 0, .45, W - 1., top - 1.2, .14, 'glass')
        for i in range(1, int(W / 2.)): on(0, -W / 2 + .5 + i * (W - 1.) / int(W / 2.), .45, .1, top - 1.2, .17, 'frame')
        B('wing', 'roof', 0, fy + .8, top - .1, W + 1., 2.4, .3)  # wing-like canopy
        door(0, 2.4, 2.6, glass=True)
        sign_band(top + .25, min(W * .5, 5.), .55, 1.4)
        tx = W / 2 - 1.6
        B('towershaft', 'wall', tx, -D / 2 + 1.6, 0, 1.8, 1.8, H + 4.)
        B('cab', 'glass', tx, -D / 2 + 1.6, H + 4., 3., 3., 1.6)
        B('cabroof', 'roof', tx, -D / 2 + 1.6, H + 5.6, 3.3, 3.3, .3)
    elif kind == 'workshop':
        top = H
        body(top)
        flat_roof(top)
        on(0, -W * .15, 0, 3.4, 3.3, .1, 'frame')
        for k in range(7): on(0, -W * .15, .1 + k * .44, 3.2, .4, .14, 'metal')
        door(W * .3, 1., 2.2, glass=True)
        window(0, W * .3, 2.7, 1.2, .7, sill=False)
        sign_band(3.6, min(W * .55, 4.5), .55, .04)
        awning(W * .3, 1.8, 2.5, .8)
        rows([1, 2, 3], 1.4, 1, bay=2.8, w=1.4, h=1.)
    elif kind == 'bakery':
        top = H
        body(top)
        flat_roof(top, False)
        shop_w = W - 2.4
        on(0, -.6, .45, shop_w + .3, 2.55, .1, 'frame')
        on(0, -.6, .95, shop_w, 1.9, .14, 'glass')
        door(W / 2 - 1., 1.1, 2.35, glass=True)
        awning(0, W - .4, 3.05)
        sign_band(3.35, min(W * .7, 5.), .7)
        B('oven', 'plinth', -W * .25, -D * .25, top, 1.2, 1.2, 2.4, .03)  # wood-fired oven chimney
        B('ovencap', 'trim', -W * .25, -D * .25, top + 2.4, 1.5, 1.5, .2)
        if H > 4.8: rows([0], G + 1.2, 1)
        rows([1, 2, 3], 1., 1, bay=2.6)
        for k in range(3): B('bread', 'accent', -2. + k * .7, fy + .5, .85, .5, .3, .2)
    elif kind == 'depot':
        top = H
        body(top)
        flat_roof(top, False)
        for i in range(max(2, int(W / 3.6))):
            u = (i - (max(2, int(W / 3.6)) - 1) / 2) * 3.6
            on(0, u, .9, 2.8, 2.9, .1, 'frame')
            for k in range(6): on(0, u, 1. + k * .46, 2.6, .4, .14, 'metal')
            on(0, u, 0, 3.2, .9, 1.4, 'plinth')
            for s in (-1, 1): on(0, u + s * 1.5, 0, .3, .9, .3, 'frame', 1.4)  # dock bumpers
        B('stripe', 'accent', 0, fy + .03, top - 1.4, W, .08, .5)
        sign_band(top - .9, min(W * .45, 5.), .55, .03)
        rows([1, 2, 3], 3.6, 1, bay=3., w=1.6, h=.8)
    elif kind == 'busgarage':
        top = H - 1.5
        B('wall', 'wall', 0, 0, 0, W, D, top, .03)
        B('plinth', 'plinth', 0, 0, 0, W + .1, D + .1, .4, .02)
        n = 12
        prof = [(-W / 2 - .2, 0)] + [(-(W / 2 + .2) * math.cos(math.pi * i / n), 1.5 * math.sin(math.pi * i / n)) for i in range(1, n)] + [(W / 2 + .2, 0)]
        rf = pl.prism('vault', M['roof'], prof, D + .3)
        rf.location.z = top
        parts.append(rf)
        for i in range(2):
            u = (i - .5) * W * .45
            on(0, u, 0, 3.8, 3.9, .1, 'frame')
            for k in range(8): on(0, u, .1 + k * .46, 3.6, .42, .14, 'metal')
        door(W / 2 - .9, .9, 2.2)
        sign_band(top - .95, min(W * .5, 5.), .55, .03)
        rows([2, 3], 2.4, 1, bay=2.8, w=1.6, h=1.)
    elif kind == 'beachbar':
        top = H - 1.
        B('deck', 'trim', 0, 0, 0, W + .6, D + .6, .3)
        B('bar', 'wall', 0, -D * .2, .3, W * .8, D * .5, 1.1)
        B('counter', 'accent', 0, -D * .2 + D * .25 + .1, 1.4, W * .85, .4, .1)
        for s in (-1, 1):
            for yy in (fy - .2, -fy + .2): B('post', 'trim', s * (W / 2 - .15), yy, .3, .18, .18, top - .3)
        rf = pl.prism('thatch', M['roof'], [(-W / 2 - .6, 0), (W / 2 + .6, 0), (0, 1.1)], D + 1.)
        rf.location.z = top
        parts.append(rf)
        for k in range(5): B('bottle', 'glass', -W * .3 + k * W * .15, -D * .2, 1.4, .12, .12, .35)
        sign_band(top - .55, min(W * .6, 3.), .4, .1)
    elif kind == 'bazaar':
        top = H - 1.6
        body(top, False)
        B('cornice', 'trim', 0, 0, top - .3, W + .2, D + .2, .3, .03)
        arches = max(3, int(W / 2.2))
        for i in range(arches):
            u = (i - (arches - 1) / 2) * W / arches
            on(0, u, 0, W / arches - .5, 2.7, .1, 'frame')
            on(0, u, 0, W / arches - .75, 2.5, .14, 'dark' if i % 2 else 'glass')
            on(0, u, 2.75, W / arches - .3, .25, .2, 'accent')
        for dx in (-W * .25, W * .25):
            parts.append(pl.cyl('drum', M['trim'], dx, 0, top, 1.7, .5, 12))
            parts.append(pl.ball('dome', M['roof'], dx, 0, top + .5, 1.65, 1.65, 1.2, 1))
        sign_band(top - 1.2, min(W * .45, 5.), .5, .02)
        rows([1, 2, 3], 1.2, 1, bay=2.6, w=.8, h=1.2)
    o = pl.join('building', parts)
    o.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))  # entrance on +Y -> -Y in Blender = +Z in glTF (game front)
    size = pl.ground_and_centre(o)
    return o, size, sign


def bpy_remove(o):
    import bpy
    bpy.data.objects.remove(o, do_unlink=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    params = json.loads(argv[0])
    out = argv[1]
    pl.reset()
    o, size, sign = build(params)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pl.export(out + '.glb', [o])
    pl.meta(out + '.json', {'generator': 'city-building', 'params': params, 'size': [round(v, 3) for v in size], 'triangles': pl.tris([o]), 'sign': sign})
