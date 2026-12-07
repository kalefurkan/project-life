"""Parametric modular building generator (Blender Python).

Parameters (all optional, JSON):
  width, depth        footprint in metres (default 8 x 7)
  floors              storeys, 2.9 m each (ground floor 3.2 m)
  windows             window bays per long side per floor
  balconies           true/false (residential only)
  roof                'flat' | 'gable' | 'hip'
  door                'single' | 'double' | 'shopfront'
  facade              'plaster' | 'brick' | 'stone' | 'glass'
  use                 'residential' | 'commercial'
  segment             'economy' | 'mid' | 'luxury'   (trim, materials, details)
  seed                integer; colours and small details vary per seed
  lods                LOD ratios, default [0.5, 0.2]

Usage: blender -b -P tools/generators/building.py -- '{"floors":4,"seed":7}' out/name
"""
import sys, os, json, math, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl

FACADE = {  # base colours per facade; the seed picks one tone (ART_BIBLE palette)
    'plaster': ['e8d7bd', 'dcc3a1', 'efe3cf', 'd9b49a', 'c9b8a2', 'e6cfa8'],
    'brick': ['b0644a', 'a45a44', 'c07a5a', '9b5a46'],
    'stone': ['dcd2c0', 'cfc3ad', 'e2d6bd'],
    'glass': ['52687a', '3f5566', '6d7f8b'],
}
ROUGH = {'plaster': .9, 'brick': .85, 'stone': .8, 'glass': .25}
SEGMENT = {  # how a segment changes the same building: trim colour, frame, detail level
    'economy': dict(trim='d8d0c2', frame='6b6f72', ledge=False, cornice=1),
    'mid': dict(trim='f3ece0', frame='3d5a6e', ledge=True, cornice=1),
    'luxury': dict(trim='fffaf0', frame='2f3b44', ledge=True, cornice=2),
}


def build(p):
    r = random.Random(p.get('seed', 1))
    W, D = p.get('width', 8.), p.get('depth', 7.)
    floors = max(1, int(p.get('floors', 3)))
    facade = p.get('facade', 'plaster')
    use = p.get('use', 'residential')
    seg = SEGMENT[p.get('segment', 'mid')]
    roof = p.get('roof', 'flat')
    bays = max(1, int(p.get('windows', max(2, round(W / 2.4)))))
    g, fh = 3.2, 2.9
    H = g + (floors - 1) * fh
    wall = pl.mat(f'pl_{facade}_{p.get("seed", 1)}', r.choice(FACADE[facade]), ROUGH[facade], .1 if facade == 'glass' else 0)
    trim = pl.mat('pl_trim_' + seg['trim'], seg['trim'], .7)
    frame = pl.mat('pl_frame_' + seg['frame'], seg['frame'], .5, .3)
    glass = pl.mat('pl_glass', '7fa3b8', .08, .2)
    plinth = pl.mat('pl_plinth', '8b8a85', .9)
    roofm = pl.mat('pl_roof_' + roof, {'flat': '6f777c', 'gable': 'b5533c', 'hip': '8a4a3a'}[roof], .85)
    parts = [pl.block('wall', wall, 0, 0, 0, W, D, H, .04), pl.block('plinth', plinth, 0, 0, 0, W + .12, D + .12, .5, .02)]
    # floor ledges and cornice
    if seg['ledge'] and facade != 'glass':
        for i in range(1, floors):
            parts.append(pl.block(f'ledge{i}', trim, 0, 0, g + (i - 1) * fh - .06, W + .1, D + .1, .12, .02))
    for i in range(seg['cornice']):
        parts.append(pl.block(f'cornice{i}', trim, 0, 0, H - .3 + i * .16, W + .16 + i * .1, D + .16 + i * .1, .16, .03))
    # windows on all four sides; ground floor front gets the door instead of the middle bay
    for side, (length, out, _ry) in enumerate([(W, D / 2, 0), (W, -D / 2, math.pi), (D, W / 2, math.pi / 2), (D, -W / 2, -math.pi / 2)]):
        n = bays if side < 2 else max(1, round(bays * D / W))
        for f in range(floors):
            y0 = .9 if f == 0 else g + (f - 1) * fh + .8
            for i in range(n):
                t = (i - (n - 1) / 2) * length / n
                if f == 0 and side == 0 and abs(t) < length / n * .6:
                    continue
                ww, wh = (1.6, 2.0) if (f == 0 and use == 'commercial') else (.95, 1.35)
                for o, (dx, dy, w_, d_, h_, m_) in enumerate([(0, .03, ww + .16, .1, wh + .16, frame), (0, .07, ww, .04, wh, glass)]):
                    b = pl.block(f'win{side}{f}{i}{o}', m_, 0, 0, y0 - .08 if o == 0 else y0, w_, d_, h_ if o else wh + .16)
                    if side >= 2:
                        b.location = ((out + dy) if side == 2 else (out - dy), t, b.location.z)
                    elif side == 1:
                        b.location = (-t, out - dy, b.location.z)
                    else:
                        b.location = (t, out + dy, b.location.z)
                    b.rotation_euler[2] = 0 if side < 2 else math.pi / 2
                    parts.append(b)
                if p.get('balconies') and use == 'residential' and f > 0 and side == 0 and i % 2 == 0:
                    parts.append(pl.block(f'balc{f}{i}', trim, t, D / 2 + .45, y0 - .95, ww + .8, .9, .12, .02))
                    parts.append(pl.block(f'rail{f}{i}', frame, t, D / 2 + .87, y0 - .83, ww + .8, .05, .9))
    # door
    door = p.get('door', 'shopfront' if use == 'commercial' else 'single')
    dw = {'single': 1.0, 'double': 1.7, 'shopfront': min(W * .6, 4.)}[door]
    parts.append(pl.block('doorframe', frame, 0, D / 2 + .02, .5, dw + .2, .1, 2.35))
    parts.append(pl.block('door', glass if door == 'shopfront' else pl.mat('pl_door', '5a3a28', .6), 0, D / 2 + .06, .5, dw, .06, 2.2))
    if use == 'commercial':
        parts.append(pl.block('awning', pl.mat('pl_awning_' + str(p.get('seed', 1)), r.choice(['2b8a67', 'b2353f', 'c9803c', '2f5fa8']), .8), 0, D / 2 + .55, 2.9, dw + .6, 1.1, .12))
    parts.append(pl.block('step', plinth, 0, D / 2 + .35, 0, dw + .6, .7, .5))
    # roof
    if roof == 'flat':
        parts.append(pl.block('roof', roofm, 0, 0, H, W - .3, D - .3, .08))
        parts.append(pl.block('hvac', pl.mat('pl_metal', 'b7c0c4', .5, .6), W * .2, -D * .15, H, 1.4, 1., .8, .04))
    else:
        rh = min(W, D) * .32
        prof = [(-W / 2 - .3, 0), (W / 2 + .3, 0), (0, rh)] if roof == 'gable' else [(-W / 2 - .3, 0), (W / 2 + .3, 0), (W * .2, rh), (-W * .2, rh)]
        rf = pl.prism('roof', roofm, prof, D + .6)
        rf.location.z = H
        parts.append(rf)
    o = pl.join('building', parts)
    # modelled with the entrance on +Y; turn so it faces -Y in Blender = +Z in glTF, the game's front (kit.ts front=d/2)
    o.data.transform(__import__('mathutils').Matrix.Rotation(math.pi, 4, 'Z'))
    size = pl.ground_and_centre(o)
    return o, size, H


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    params = json.loads(argv[0]) if argv else {}
    out = argv[1] if len(argv) > 1 else os.path.join(pl.ROOT, 'assets/generated/buildings/test_building')
    pl.reset()
    o, size, H = build(params)
    low = pl.lods(o, tuple(params.get('lods', (.5, .2))))
    pl.save_source(os.path.join(pl.ROOT, 'assets/source', os.path.relpath(out, os.path.join(pl.ROOT, 'assets/generated')) + '.blend'))
    pl.export(out + '.glb', [o] + low)
    pl.preview(os.path.join(pl.ROOT, 'assets/previews', os.path.basename(out) + '.png'))
    pl.meta(out + '.json', {'generator': 'building', 'params': params, 'size': list(size), 'triangles': pl.tris([o]), 'lods': [pl.tris([l]) for l in low]})
