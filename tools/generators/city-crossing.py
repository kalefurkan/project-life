"""Project Life border crossings (Blender Python): tunnel portal in a hill, bridge over the border canal, raised
viaduct with stairs, and the sign gantry over every crossing road.

Built for the fixed crossing size of @life/world-system (opening 5.4 m, road 4.4 m, border strip 6 m). glTF frame:
the crossing road runs along Z with the border (outward) on +Z; X runs along the border. Pivot on the ground at the
centre of the piece (tunnel: the portal face). Colours are baked in.

Usage: blender -b -P tools/generators/city-crossing.py -- <kind|all> <out file or dir>
"""
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
import pl
from mathutils import Matrix

ROAD, OPEN, STRIP = 4.4, 5.4, 6.0
# Blender +Y is glTF -Z, so "outward" (glTF +Z) is Blender -Y.


def M(name, color, rough=.85, metal=0., emit=0.):
    return pl.mat(name, color, rough, metal, emit)


def stone_courses(parts, m, m2, x, y, z, w, d, h, course=.45):
    """A wall of alternating stone courses: reads as masonry without textures."""
    n = max(1, round(h / course))
    for i in range(n):
        parts.append(pl.block('course', m if i % 2 else m2, x, y, z + i * h / n, w, d, h / n))


def tunnel(p):
    stone, stone2, dark = M('cx_stone', '9a9184'), M('cx_stone_light', 'aea595'), M('cx_dark', '15191c', .95)
    rock, rock2, grass, grass2 = M('cx_rock', '857d72'), M('cx_rock_dark', '6f685f'), M('cx_grass', '6b9a45'), M('cx_grass_light', '82ad55')
    trim, pine, pine2, bark = M('cx_trim', 'c9c0ae'), M('nt_needle_0', '2f5d46'), M('nt_needle_2', '46825f'), M('nt_bark', '654a36')
    hw = OPEN / 2 + 1.3
    # Portal: two piers, a round arch of voussoirs and a keystone, a cornice on top.
    for s in (-1, 1):
        stone_courses(p, stone, stone2, s * (OPEN / 2 + .65), -.2, 0, 1.3, 1.6, 3.2)
        p.append(pl.block('plinth', trim, s * (OPEN / 2 + .65), -.2, 0, 1.5, 1.8, .35))
    n = 11
    for i in range(n):
        a = math.pi * (i + .5) / n
        o = pl.block('voussoir', trim if i % 2 else stone2, 0, 0, 0, .62, 1.3, .55)
        o.data.transform(Matrix.Translation((0, 0, -.275)))
        o.rotation_euler = (0, -(a - math.pi / 2), 0)
        o.location = (math.cos(a) * (OPEN / 2 + .3), .15, 3.2 + math.sin(a) * (OPEN / 2 + .3) * .62)
        p.append(o)
    p.append(pl.block('key', trim, 0, .2, 3.2 + (OPEN / 2 + .3) * .62 - .1, .7, 1.6, .75))
    stone_courses(p, stone, stone2, 0, -.6, 3.2, OPEN + 2.6, 1.0, 2.6)
    p.append(pl.block('cornice', trim, 0, -.2, 5.8, OPEN + 3.0, 1.9, .3))
    # Dark tunnel mouth (an arch-shaped plug behind the portal).
    p.append(pl.block('mouth', dark, 0, -1.4, 0, OPEN, 1.2, 3.2))
    mouth = pl.cyl('mouth_top', dark, 0, .5, 3.2, OPEN / 2, 1.6, 16, axis='Y')
    mouth.scale = (1, .62, 1)
    p.append(mouth)
    # Wing walls stepping down at both sides.
    for s in (-1, 1):
        for j, h in enumerate((4.2, 3.0, 1.8)):
            stone_courses(p, stone, stone2, s * (hw + 1.1 + j * 1.4), .1 - j * .1, 0, 1.4, 1.0, h)
    # The hill: a faceted mound of rock blobs behind the portal with grassy caps; flat shaded like the rest of the set.
    for i, (x, y, z, rx, ry, rz, m) in enumerate([(0, -4.2, 0, 9.5, 4.6, 6.2, rock2), (-6.5, -3.6, 0, 5.2, 3.6, 4.4, rock), (6.6, -3.8, 0, 5.4, 3.4, 4.6, rock),
                                                  (-2.8, -5.2, 3.6, 5, 3.4, 4.6, rock), (3.2, -5.0, 3.4, 4.6, 3.2, 4.2, rock2)]):
        o = pl.ball('rock%d' % i, m, x, y, z, rx, ry, rz, sub=2)
        for f in o.data.polygons:
            f.use_smooth = False
        p.append(o)
    for i, (x, y, z, rx, ry, rz, m) in enumerate([(0, -4.6, 4.3, 7.8, 3.8, 2.6, grass), (-6.4, -3.8, 2.9, 4.4, 3.0, 1.9, grass2), (6.5, -4.0, 3.1, 4.6, 2.9, 1.9, grass2),
                                                  (-2.8, -5.4, 6.9, 3.9, 2.8, 1.8, grass2), (3.2, -5.2, 6.5, 3.6, 2.6, 1.7, grass)]):
        o = pl.ball('grass%d' % i, m, x, y, z, rx, ry, rz, sub=2)
        for f in o.data.polygons:
            f.use_smooth = False
        p.append(o)
    # Cut the mound flat at the ground and at the portal face (nothing may stick into the road or below ground).
    for i, (x, y, z) in enumerate([(-7.2, -3.6, 4.4), (7.0, -4.0, 4.6), (-3.4, -5.4, 8.2), (3.8, -5.0, 7.8), (0.4, -4.6, 8.3)]):
        p.append(pl.cyl('pt%d' % i, bark, x, y, z, .12, .5, 6))
        for t in range(3):
            p.append(pl.cyl('pc%d%d' % (i, t), pine if t % 2 else pine2, x, y, z + .4 + t * .55, .85 - t * .22, .8, 7, .03))


def bridge(p):
    deck, girder, rail, stone, stone2, lamp = M('cx_deck', 'c9c2b4'), M('cx_girder', '3f6f7f', .5, .4), M('cx_rail', 'e9e4d8', .5, .3), M('cx_stone', '9a9184'), M('cx_stone_light', 'aea595'), M('cx_lamp', 'ffe2a0', .4, 0, .8)
    L = STRIP + .6
    p.append(pl.block('deck', deck, 0, 0, 0, OPEN, L, .14))
    for s in (-1, 1):
        # Edge beam, a shallow arch truss and railings.
        p.append(pl.block('beam', girder, s * (OPEN / 2 + .08), 0, -.25, .22, L, .4))
        for i in range(9):
            t = i / 8
            y = (t - .5) * L
            hgt = .25 + math.sin(t * math.pi) * .75
            p.append(pl.block('hanger', girder, s * (OPEN / 2 + .08), y, .14, .12, .12, hgt))
        for i in range(8):
            t0, t1 = i / 8, (i + 1) / 8
            y0, y1 = (t0 - .5) * L, (t1 - .5) * L
            z0, z1 = .39 + math.sin(t0 * math.pi) * .75, .39 + math.sin(t1 * math.pi) * .75
            o = pl.block('arch', girder, 0, 0, 0, .2, math.hypot(y1 - y0, z1 - z0) + .05, .16)
            o.rotation_euler = (math.atan2(z1 - z0, y1 - y0), 0, 0)
            o.location = (s * (OPEN / 2 + .08), (y0 + y1) / 2, (z0 + z1) / 2 - .08)
            p.append(o)
        p.append(pl.block('handrail', rail, s * (OPEN / 2 - .1), 0, .95, .08, L, .06))
        for i in range(11):
            p.append(pl.block('baluster', rail, s * (OPEN / 2 - .1), (i / 10 - .5) * L, .14, .05, .05, .82))
        # Stone abutments at both ends of the canal, with lamp posts.
        for e in (-1, 1):
            stone_courses(p, stone, stone2, s * (OPEN / 2 + .35), e * (L / 2 - .2), -.3, .8, .9, 1.5, .3)
            p.append(pl.cyl('post', girder, s * (OPEN / 2 + .35), e * (L / 2 - .2), 1.2, .05, 1.6, 6))
            p.append(pl.ball('globe', lamp, s * (OPEN / 2 + .35), e * (L / 2 - .2), 2.85, .16, sub=1))


def viaduct(p):
    conc, conc2, rail, metal, step = M('cx_concrete', 'c3c6c4'), M('cx_concrete_dark', 'a6aaa9'), M('cx_rail', 'e9e4d8', .5, .3), M('cx_girder', '3f6f7f', .5, .4), M('cx_step', 'b8b3a8')
    H, span, W, run, steps = 6.2, OPEN + 3, 4.2, 7.0, 14
    # Deck with an overhanging edge and a steel parapet; it runs along the border (X).
    p.append(pl.block('deck', conc, 0, 0, H - .7, span + .4, W, .7))
    p.append(pl.block('soffit', conc2, 0, 0, H - .95, span - .6, W - .8, .25))
    for s in (-1, 1):
        p.append(pl.block('curb', conc2, 0, s * (W / 2 - .12), H, span + .4, .24, .25))
        p.append(pl.block('rail', metal, 0, s * (W / 2 - .12), H + 1.0, span + .4, .08, .07))
        for i in range(9):
            p.append(pl.block('post', metal, (i / 8 - .5) * (span + .2), s * (W / 2 - .12), H + .25, .07, .07, .8))
    # Piers: tapered columns on footings with a hammerhead cap.
    for s in (-1, 1):
        x = s * (span / 2 - .7)
        p.append(pl.block('footing', conc2, x, 0, 0, 1.8, 2.8, .3))
        p.append(pl.cyl('pier', conc, x, 0, .3, .55, H - 1.5, 12, .45))
        p.append(pl.block('cap', conc2, x, 0, H - 1.25, 1.4, W - .2, .35))
    # Stairs down at both ends, with stringers and a handrail.
    for s in (-1, 1):
        for i in range(steps):
            x = s * (span / 2 + (i + .5) * run / steps)
            p.append(pl.block('step', step, x, 0, 0, run / steps + .02, 2.2, H - .7 - i * (H - .7) / steps + .02))
        for side in (-1, 1):
            o = pl.block('handrail', metal, 0, 0, 0, math.hypot(run, H - .7) + .2, .06, .06)
            o.rotation_euler = (0, s * math.atan2(H - .7, run), 0)
            o.location = (s * (span / 2 + run / 2), side * 1.1, (H - .7) / 2 + .95)
            p.append(o)
            for i in range(0, steps + 1, 2):
                x = s * (span / 2 + i * run / steps)
                p.append(pl.block('rpost', metal, x, side * 1.1, (H - .7) * (1 - i / steps), .05, .05, .95))


def gantry(p):
    steel, steel2, base = M('cx_gantry', '46525a', .5, .5), M('cx_gantry_dark', '343d43', .5, .5), M('cx_concrete', 'c3c6c4')
    for s in (-1, 1):
        x = s * 3.4
        p.append(pl.block('footing', base, x, 0, 0, .7, .7, .25))
        p.append(pl.block('plate', steel2, x, 0, .25, .45, .45, .06))
        p.append(pl.cyl('post', steel, x, 0, .3, .13, 4.5, 10, .11))
        p.append(pl.block('arm', steel2, x, 0, 4.25, .3, .3, .6))
    # Two-chord truss beam.
    for z in (4.35, 4.85):
        p.append(pl.block('chord', steel, 0, 0, z, 7.2, .12, .12))
    for i in range(12):
        x0 = -3.3 + i * .55
        o = pl.block('web', steel2, 0, 0, 0, .06, .06, .7)
        o.rotation_euler = (0, .78 if i % 2 else -.78, 0)
        o.location = (x0 + .27, 0, 4.36)
        p.append(o)


KINDS = {'cx_tunnel': tunnel, 'cx_bridge': bridge, 'cx_viaduct': viaduct, 'cx_gantry': gantry}


def build(kind):
    pl.reset()
    pl._mats.clear()
    parts = []
    KINDS[kind](parts)
    o = pl.join(kind, parts)
    if kind == 'cx_tunnel':
        import bmesh
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, .6, 0), plane_no=(0, 1, 0), clear_outer=True)
        bm.to_mesh(o.data); bm.free()
    if kind == 'cx_bridge':  # the deck top, not the beams under it, sits at the road level of the bridge
        pass
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free()
    bb = [v.co for v in o.data.vertices]
    size = [max(v[i] for v in bb) - min(v[i] for v in bb) for i in range(3)]
    return o, size


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    kinds, out = (list(KINDS), argv[1]) if argv[0] == 'all' else ([argv[0]], None)
    for kind in kinds:
        o, size = build(kind)
        path = os.path.join(out, kind) if out else argv[1]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        pl.export(path + '.glb', [o])
        pl.meta(path + '.json', {'generator': 'city-crossing', 'kind': kind, 'size': [round(v, 3) for v in size], 'triangles': pl.tris([o])})
        print('BUILT', kind, pl.tris([o]))
