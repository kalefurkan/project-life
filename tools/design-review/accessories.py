"""Hair styles, hats, glasses, beards, bags and small accessories for the Quaternius bodies of the Unity client.
Shapes follow the ones of the web client (apps/game-client/src/art/character-q.ts) and are fitted to the measured head and
torso of each body. Every piece is authored in the body's own space (feet on z = 0, face towards -y), so Unity only places it
on a bone. Material names carry their colour; `Hair_` and `Stubble_` are recoloured at run time from the chosen look.
Usage: blender -b -P tools/design-review/accessories.py   ->  apps/unity-client/Assets/Resources/Characters/acc_m.fbx, acc_f.fbx"""
import math
import sys
from pathlib import Path
import bmesh
import bpy
from mathutils import Matrix, Vector
sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools/blender'))
import pl

# Measured on the bodies: skull in front/back (y), crown, eye height, torso depth.
BODY = {
    'm': dict(rx=.107, cy=-.042, ry=.117, eyeZ=1.697, crown=1.826, eyeX=.037, nose=-.175, lip=1.612, chin=1.577, neck=1.55, shoulder=1.47,
              chestY=-.055, chestDepth=.22, chestZ=1.38, hips=.98, hipX=.15, shoulderX=.29),
    'f': dict(rx=.093, cy=-.055, ry=.105, eyeZ=1.66, crown=1.789, eyeX=.033, nose=-.177, lip=1.58, chin=1.57, neck=1.55, shoulder=1.47,
              chestY=-.092, chestDepth=.20, chestZ=1.38, hips=.98, hipX=.17, shoulderX=.29),
}
HAIR = '674333'
parts = []


def M(color, rough=.8, metal=0.):
    return pl.mat('%s' % color if '_' in color else 'Acc_' + color, color.split('_')[-1], rough, metal)


def hair(): return M('Hair_' + HAIR, .9)


def add(o):
    parts.append(o)
    return o


def ell(mat, x, y, z, rx, ry=None, rz=None, sub=1, rot=(0, 0, 0)):
    o = pl.ball('e', mat, x, y, z, rx, ry, rz, sub)
    o.rotation_euler = rot
    return add(o)


def dome(mat, x, y, z, rx, ry, rz, sub=2):
    """Upper half of an ellipsoid."""
    o = pl.ball('d', mat, 0, 0, 0, rx, ry, rz, sub)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, -.001), plane_no=(0, 0, 1), clear_inner=True)
    cap = [e for e in bm.edges if e.is_boundary]
    bmesh.ops.holes_fill(bm, edges=cap)
    bm.to_mesh(o.data); bm.free()
    o.location = (x, y, z)
    return add(o)


def cyl(mat, x, y, z, r, h, seg=16, r2=None, axis='Z'):
    return add(pl.cyl('c', mat, x, y, z, r, h, seg, r2, axis=axis))


def box(mat, x, y, z, w, d, h, bevel=.0):
    o = pl.block('b', mat, x, y, z - h / 2, w, d, h, bevel)
    return add(o)


def torus(mat, x, y, z, R, r, axis='Z', sx=1., sy=1., seg=20, ring=6, arc=math.tau):
    me = bpy.data.meshes.new('t'); bm = bmesh.new()
    steps = seg if arc >= math.tau - 1e-3 else seg + 1
    rows = []
    for i in range(steps):
        a = arc * i / seg
        row = []
        for j in range(ring):
            b = math.tau * j / ring
            rr = R + r * math.cos(b)
            row.append(bm.verts.new((rr * math.cos(a) * sx, rr * math.sin(a) * sy, r * math.sin(b))))
        rows.append(row)
    n = len(rows)
    for i in range(n if arc >= math.tau - 1e-3 else n - 1):
        for j in range(ring):
            bm.faces.new((rows[i][j], rows[(i + 1) % n][j], rows[(i + 1) % n][(j + 1) % ring], rows[i][(j + 1) % ring]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = pl._obj('t', me, mat)
    for p in o.data.polygons: p.use_smooth = True
    o.location = (x, y, z)
    if axis == 'Y': o.rotation_euler[0] = math.pi / 2
    if axis == 'X': o.rotation_euler[1] = math.pi / 2
    return add(o)


def tube(mat, pts, r, seg=6):
    """Round strap through points (x, y, z)."""
    for a, b in zip(pts, pts[1:]):
        va, vb = Vector(a), Vector(b); length = (vb - va).length
        if length < 1e-5: continue
        o = pl.cyl('s', mat, 0, 0, 0, r, length, seg)
        o.data.transform(Matrix.Translation((0, 0, -length / 2)))
        o.location = (va + vb) / 2
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (vb - va).to_track_quat('Z', 'Y')
        add(o)


def finish(name):
    global parts
    if parts:
        o = pl.join(name, parts)
        for p in o.data.polygons: p.use_smooth = False
    parts = []


def build(sex):
    b = BODY[sex]
    rx, cy, ry, eZ, crown, eX = b['rx'], b['cy'], b['ry'], b['eyeZ'], b['crown'], b['eyeX']
    back, front = cy + ry, cy - ry
    crownH = crown - eZ
    brimZ = eZ + crownH * .5
    hr = hair()

    # ---- hair (added on top of the short hair of the body; shaved is a colour change in Unity) ----
    ell(hr, 0, back - .012, eZ + crownH * .62, .052, .048, .048, 2); finish('hair_bun')
    cyl(M('Acc_c9533f'), 0, back + .01, eZ + .03, .02, .02, 10, axis='Y'); ring = parts[-1]
    for dz, dy, r, h in [(-.012, .038, .044, .056), (-.062, .043, .056, .056), (-.122, .035, .052, .05), (-.172, .022, .038, .04)]:
        ell(hr, 0, back + dy + .01, eZ + .03 + dz, r, r * .82, h, 1)
    finish('hair_tail')
    # fringe: lumps along the brow line
    for i in range(7):
        t = -1 + i / 3
        ell(hr, t * rx * .78, front + .012 + (1 - abs(t)) * .0, eZ + crownH * .74 - abs(t) * .012, .028, .022, .018, 1)
    finish('hair_fringe')
    # curls on the scalp, face clear
    for i in range(70):
        u = (i + .5) / 70; y = 1 - u * 1.22; r = math.sqrt(max(0, 1 - y * y)); th = i * 2.39996
        x, z = r * math.cos(th), r * math.sin(th)
        if z > .3 and y < .62: continue
        ell(hr, x * rx * 1.12, cy + z * ry * 1.12, eZ + y * crownH * 1.1, .023, .023, .023, 0, (i, i * 2, 0))
    finish('hair_curls')
    # long: a curtain behind the head down to the shoulder blades, locks beside the neck
    ell(hr, 0, back + .002, eZ - .02, rx * 1.18, .05, .17 + crownH * .5, 2)
    ell(hr, 0, back + .015, b['chestZ'] + .12, rx * 1.1, .045, .15, 1)
    for sx in (-1, 1):
        ell(hr, sx * (rx + .01), cy + .03, b['neck'] + .03, .028, .05, .12, 1)
    finish('hair_long')
    # wavy: shoulder length with a bend
    ell(hr, 0, back + .002, eZ - .015, rx * 1.15, .045, .11 + crownH * .5, 2)
    for k, (dz, dx) in enumerate([(.22, .02), (.3, -.02), (.37, .025)]):
        ell(hr, dx, back + .012, eZ - dz + .05, rx * (1.05 - k * .04), .04, .06, 1)
    for sx in (-1, 1):
        ell(hr, sx * (rx + .004), cy + .02, b['neck'] + .06, .025, .045, .09, 1)
    finish('hair_wavy')

    # ---- hats ----
    R = (rx * 1.22, ry * 1.22, crownH * 1.1)
    def hat(color, kind):
        c = M('Acc_%s' % color, .8)
        dome(c, 0, cy, brimZ, R[0], R[1], (crown - brimZ) * 1.35)
        if kind == 'beanie':
            torus(M('Acc_%s' % shade(color, .8)), 0, cy, brimZ + .008, R[0] * .98, .014, sx=1, sy=R[1] / R[0])
            ell(M('Acc_e9dcc4'), 0, cy, crown + .015 + (crown - brimZ) * .3, .024, .024, .024, 1)
        elif kind == 'brim':
            cyl(c, 0, cy, brimZ, rx * 1.75, .008, 24, axis='Z'); parts[-1].scale = (1, ry / rx * 1.0, 1)
        elif kind == 'fedora':
            cyl(M('Acc_%s' % shade(color, .9)), 0, cy, brimZ, rx * 1.45, .008, 24); parts[-1].scale = (1, ry / rx, 1)
            cyl(M('Acc_2a2f34'), 0, cy, brimZ + .004, R[0] * 1.02, .02, 20); parts[-1].scale = (1, R[1] / R[0], 1)
        elif kind == 'cap':
            peak = cyl(M('Acc_%s' % shade(color, .8)), 0, front - .02, brimZ + .004, rx * .8, .009, 16); peak.scale = (1, .62, 1)
    hat('9c3f4a', 'beanie'); finish('hat_bere')
    hat('2f5f7c', 'cap'); finish('hat_kasket')
    hat('e2c67e', 'brim'); finish('hat_hasir')
    hat('5a4a3c', 'fedora'); finish('hat_fotr')

    # ---- glasses ----
    gz, gy = eZ + .012, front - .004
    for kind, col in (('thin', '2a2f34'), ('sun', '15181b')):
        c = M('Acc_' + col, .35, .4)
        for sx in (-1, 1):
            torus(c, sx * eX, gy, gz, .022, .0028, axis='Y', seg=14, ring=4)
            if kind == 'sun': cyl(c, sx * eX, gy, gz, .021, .004, 14, axis='Y')
            tube(c, [(sx * (eX + .022), gy, gz + .004), (sx * rx * .98, cy - ry * .6, gz + .008), (sx * rx * 1.02, cy + ry * .2, gz)], .0028)
        box(c, 0, gy, gz + .006, eX * 2 - .04, .005, .005)
        finish('glasses_' + ('ince' if kind == 'thin' else 'gunes'))

    # ---- beards (men only in the game; built for both) ----
    jaw = lambda x: b['nose'] - 0
    mouthZ = b['lip']
    st = M('Stubble_' + '7a5c48', .95)
    ell(st, 0, front + .07, (mouthZ + b['chin']) / 2 - .004, rx * .92, ry * .62, (mouthZ - b['chin']) / 2 + .015, 2); finish('beard_kirli')
    ell(hr, 0, front + .062, (mouthZ + b['chin']) / 2 - .01, rx * .98, ry * .66, (mouthZ - b['chin']) / 2 + .03, 2)
    ell(hr, 0, front + .02, b['chin'] - .005, .045, .03, .03, 1); finish('beard_sakal')
    for sx in (-1, 1):
        ell(hr, sx * .015, front + .012, mouthZ + .0, .019, .0075, .007, 1, (0, sx * .22, -sx * .14))
    finish('beard_biyik')

    # ---- bags ----
    chestY, depth = b['chestY'], b['chestDepth']
    bp, bp2 = M('Acc_3f7f78', .8), M('Acc_2f625c', .85)
    backY = chestY + depth / 2 + .005
    box(bp, 0, backY + .065, b['chestZ'], .25, .13, .31, .04); box(bp2, 0, backY + .13, b['chestZ'] - .07, .19, .05, .13, .02)
    for sx in (-1, 1):
        tube(bp2, [(sx * .1, backY, b['chestZ'] - .1), (sx * .11, chestY, b['chestZ'] - .07), (sx * .095, chestY - depth / 2 - .01, b['chestZ'] + .02),
                   (sx * .085, chestY - depth / 2 + .02, b['shoulder'] - .05), (sx * .085, chestY, b['shoulder'] + .01), (sx * .085, backY, b['shoulder'] - .07)], .011)
    finish('bag_sirt')
    sh, sh2 = M('Acc_8a5a34', .8), M('Acc_6b4526', .85)
    x = b['hipX'] + .05
    box(sh, x, chestY + .02, b['hips'] + .04, .075, .21, .17, .025); box(sh2, x, chestY + .02, b['hips'] + .1, .082, .215, .065, .02)
    tube(sh2, [(x, chestY, b['hips'] + .13), (.12, chestY - depth / 2 - .008, b['chestZ'] - .1), (.02, chestY - depth / 2 - .01, b['chestZ'] - .03),
               (-.075, chestY - depth / 2 + .02, b['shoulder'] - .04), (-.1, chestY, b['shoulder'] + .012), (-.08, backY, b['shoulder'] - .06),
               (x * .55, backY, b['hips'] + .2), (x, chestY + .08, b['hips'] + .13)], .012)
    finish('bag_omuz')

    # ---- accessories ----
    nz = b['neck'] + .02
    red = M('Acc_c9533f', .85)
    torus(red, 0, cy + .02, nz, .062, .02, seg=18, ring=6, sx=1, sy=.9)
    tube(red, [(.028, chestY - depth / 2 - .015, b['neck'] + .01), (.045, chestY - depth / 2 - .01, b['shoulder'] - .07), (.05, chestY - depth / 2 - .012, b['chestZ'] - .01)], .018)
    finish('acc_atki')
    for sx in (-1, 1):
        cone = pl.cyl('w', M('Acc_9c2f3a', .8), sx * .022, chestY - depth / 2 - .02, b['neck'] - .004, .022, .04, 4, .004, axis='X')
        cone.rotation_euler[1] = sx * math.pi / 2; add(cone)
    ell(M('Acc_7f2530', .8), 0, chestY - depth / 2 - .02, b['neck'] - .004, .008, .01, .008, 1)
    finish('acc_papyon')
    gold = M('Acc_d9b447', .4, .6)
    low = b['shoulder'] - .085
    for sx in (-1, 1):
        tube(gold, [(sx * .06, cy + .02, b['neck'] + .025), (sx * .04, chestY - depth / 2 - .01, b['neck'] - .02), (0, chestY - depth / 2 - .004, low)], .0035, 4)
    ell(M('Acc_3f8fae', .3), 0, chestY - depth / 2 - .006, low - .016, .015, .01, .019, 1)
    finish('acc_kolye')
    dk, orange = M('Acc_2a2f34', .6), M('Acc_e86a4a', .6)
    torus(dk, 0, cy - .01, eZ, rx * 1.24, .012, seg=20, ring=5, arc=math.pi, sx=1, sy=1.0); band = parts[-1]
    band.rotation_euler = (math.pi / 2, 0, 0); band.location = (0, cy - .01, eZ)
    for sx in (-1, 1):
        cyl(dk, sx * rx * 1.14, cy - .01, eZ - .005, .042, .024, 14, axis='X')
        cyl(orange, sx * rx * 1.27, cy - .01, eZ - .005, .033, .014, 14, axis='X')
    finish('acc_kulaklik')


def shade(color, f):
    c = [int(color[i:i + 2], 16) for i in (0, 2, 4)]
    return ''.join('%02x' % int(max(0, min(255, v * f))) for v in c)


out = ROOT / 'apps/unity-client/Assets/Resources/Characters'
for sex in ('m', 'f'):
    pl.reset(); pl._mats.clear(); parts.clear()
    build(sex)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for mat in bpy.data.materials:
        shader = mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
        if shader:
            c = shader.inputs['Base Color'].default_value
            srgb = [12.92 * v if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055 for v in c[:3]]
            hexa = ''.join('%02x' % round(max(0, min(1, v)) * 255) for v in srgb)
            mat.name = mat.name.split('_')[0] + '_' + hexa if mat.name.startswith(('Hair_', 'Stubble_')) else 'Acc_' + hexa
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.fbx(filepath=str(out / f'acc_{sex}.fbx'), use_selection=True, object_types={'MESH'}, axis_forward='-Z', axis_up='Y',
                             apply_scale_options='FBX_SCALE_ALL', add_leaf_bones=False, bake_anim=False)
    print('ACCESSORIES', sex, [(o.name, len(o.data.polygons)) for o in meshes])
