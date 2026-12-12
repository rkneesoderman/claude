"""Building blocks for Jigokudani (Real): gabled buildings, stairs, footbridges, railings and signs, made of boxes
(pool2_common.rbox) and the SMR_Prism gable. Everything here takes Unreal centimetres and Unreal yaw (degrees;
a local-metres yaw becomes -yaw, because Unreal's Y runs south)."""
import math

import unreal
import pool2_common as pc
from pool2_common import rbox, mesh

PRISM_PATH = "/Game/Gorillooms/Meshes/JigokuReal/SMR_Prism"
_prism = []


def prism():
    if not _prism:
        _prism.append(unreal.load_asset(PRISM_PATH))
    return _prism[0]


def at(cx, cy, yaw, u, v):
    """Point u along / v across a frame at (cx, cy) turned yaw degrees (Unreal)."""
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    return cx + u * c - v * s, cy + u * s + v * c


def heading(a, b):
    return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))


def gabled(name, folder, cx, cy, z, length, width, yaw, storeys, wall_mat, roof_mat, roof_pitch=20.0, storey_h=290.0,
           glass=None, eave=45.0, hollow=None):
    """A gabled building on ground z: walls length x width, ridge along the length. hollow = (door_mat, [(u, v)
    door centres on the walls in the building's own frame]) builds walls only, with 2 m doors, for walk-through
    buildings. Returns the height of the wall tops."""
    H = storeys * storey_h
    top = z + H
    if hollow:
        floor_mat, doors = hollow
        rbox(name + "_Floor", folder, (cx, cy, z - 15), (length, width, 30), yaw, floor_mat)
        t = 20.0
        for side, (L, W, along) in (("N", (length, width, True)), ("S", (length, width, True)),
                                    ("E", (width, length, False)), ("W", (width, length, False))):
            off = (W / 2 - t / 2) * (1 if side in ("N", "E") else -1)
            ds = [(d[0] if along else d[1]) for d in doors
                  if abs((d[1] if along else d[0]) - off) < 60.0]
            cuts = sorted(ds)
            s0 = -L / 2
            pieces = []
            for dcen in cuts + [None]:
                s1 = (dcen - 100.0) if dcen is not None else L / 2
                if s1 - s0 > 1:
                    pieces.append((s0, s1, 0.0, H))
                if dcen is not None:
                    pieces.append((dcen - 100.0, dcen + 100.0, 220.0, H))       # over the door
                    s0 = dcen + 100.0
            for k, (a0, a1, z0, z1) in enumerate(pieces):
                mid = (a0 + a1) / 2
                u, v = (mid, off) if along else (off, mid)
                px, py = at(cx, cy, yaw, u, v)
                size = (a1 - a0, t, z1 - z0) if along else (t, a1 - a0, z1 - z0)
                rbox("%s_Wall%s_%d" % (name, side, k), folder, (px, py, z + (z0 + z1) / 2), size, yaw, wall_mat)
        rbox(name + "_Ceiling", folder, (cx, cy, top - 10), (length, width, 20), yaw, wall_mat)
    else:
        rbox(name + "_Walls", folder, (cx, cy, z + H / 2 - 30), (length, width, H + 60), yaw, wall_mat)
    if glass:
        for k in range(storeys):
            for side in (-1, 1):
                px, py = at(cx, cy, yaw, 0, side * (width / 2 + 2))
                rbox("%s_Win%d_%d" % (name, k, side), folder, (px, py, z + k * storey_h + 165), (length * 0.78, 4, 105), yaw,
                     glass, collide=False)
    p = math.radians(roof_pitch)
    rise = width / 2 * math.tan(p)
    mesh(name + "_Gable", folder, prism(), (cx, cy, top), yaw, (length / 100.0, width / 100.0, rise / 100.0), [wall_mat])
    w2 = width / 2 + eave
    ridge = top + rise
    sw = w2 / math.cos(p)
    for side in (-1, 1):
        px, py = at(cx, cy, yaw, 0, side * w2 / 2)
        rbox("%s_Roof_%d" % (name, side), folder, (px, py, ridge - w2 / 2 * math.tan(p) + 8), (length + 2 * eave, sw, 12),
             yaw, roof_mat, roll=side * roof_pitch)
    return top


def posts_roof(name, folder, cx, cy, z, length, width, yaw, post_mat, roof_mat, h=250.0, pitch=12.0):
    """A roof on four posts (shelters, the trailhead roof)."""
    for su in (-1, 1):
        for sv in (-1, 1):
            px, py = at(cx, cy, yaw, su * (length / 2 - 15), sv * (width / 2 - 15))
            rbox("%s_Post_%d_%d" % (name, su, sv), folder, (px, py, z + h / 2), (14, 14, h), yaw, post_mat)
    p = math.radians(pitch)
    w2 = width / 2 + 30
    for side in (-1, 1):
        px, py = at(cx, cy, yaw, 0, side * w2 / 2)
        rbox("%s_Roof_%d" % (name, side), folder, (px, py, z + h + (w2 / 2) * math.tan(p) + 6),
             (length + 60, w2 / math.cos(p), 10), yaw, roof_mat, roll=side * pitch)


def stair(name, folder, a, b, za, zb, width, mat, rail_mat=None, steps=None, rails=(-1, 1)):
    """Solid stair from a to b (Unreal xy), ground za at a and zb at b. steps: how many (default: 18 cm risers)."""
    if zb < za:
        a, b, za, zb = b, a, zb, za
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    yaw = heading(a, b)
    n = steps or max(1, int(round((zb - za) / 18.0)))
    run, rise = L / n, (zb - za) / n
    base = za - 60.0
    for k in range(n):
        t = (k + 0.5) / n
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        top = za + (k + 1) * rise
        rbox("%s_Step_%02d" % (name, k), folder, (x, y, (top + base) / 2), (run + 1.0, width, top - base), yaw, mat)
    if rail_mat:
        pit = math.degrees(math.atan2(zb - za, L))
        for side in rails:
            for k in range(int(L // 180.0) + 2):
                t = min(k * 180.0 / L, 1.0)
                x, y = at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, yaw, 0, side * (width / 2 - 6))
                z = za + (zb - za) * t
                rbox("%s_RailPost_%d_%d" % (name, side, k), folder, (x, y, z + 50), (6, 6, 100), yaw, rail_mat)
            x, y = at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, yaw, 0, side * (width / 2 - 6))
            rbox("%s_Rail_%d" % (name, side), folder, (x, y, (za + zb) / 2 + 95), (math.hypot(L, zb - za), 6, 6), yaw,
                 rail_mat, pitch=pit)
    return n


def railing(name, folder, pts, mat, rails=2, h=105.0, post_every=180.0, post=10.0, rail=7.0):
    """Posts and rails along a polyline of Unreal (x, y, ground z) points."""
    out = [pts[0]]
    for p, q in zip(pts, pts[1:]):
        L = math.hypot(q[0] - p[0], q[1] - p[1])
        n = max(1, int(math.ceil(L / post_every)))
        out += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, p[2] + (q[2] - p[2]) * k / n) for k in range(1, n + 1)]
    for i, (x, y, z) in enumerate(out):
        rbox("%s_Post_%d" % (name, i), folder, (x, y, z + h / 2 - 10), (post, post, h + 20), 0.0, mat)
        if i == 0:
            continue
        x0, y0, z0 = out[i - 1]
        L = math.hypot(x - x0, y - y0)
        if L < 1:
            continue
        yaw = math.degrees(math.atan2(y - y0, x - x0))
        pit = math.degrees(math.atan2(z - z0, L))
        for r in range(rails):
            rz = h - 8 - r * (h - 30) / max(rails - 1, 1) if rails > 1 else h - 8
            rbox("%s_Rail_%d_%d" % (name, i, r), folder, ((x + x0) / 2, (y + y0) / 2, (z + z0) / 2 + rz),
                 (math.hypot(L, z - z0) + post, rail, rail), yaw, mat, pitch=pit)
    return len(out)


def bridge(name, folder, a, b, za, zb, width, deck_mat, frame_mat, rail_mat, rails=3, pier_z=None, pier_mat=None):
    """Footbridge from a to b (Unreal xy) with deck ends at za and zb: plank deck, two side beams, railings."""
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    yaw = heading(a, b)
    pit = math.degrees(math.atan2(zb - za, L))
    mx, my, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (za + zb) / 2
    span = math.hypot(L, zb - za)
    rbox(name + "_Deck", folder, (mx, my, mz - 6), (span + 40, width, 12), yaw, deck_mat, pitch=pit)
    for side in (-1, 1):
        x, y = at(mx, my, yaw, 0, side * (width / 2 - 8))
        rbox("%s_Beam_%d" % (name, side), folder, (x, y, mz - 34), (span + 40, 16, 44), yaw, frame_mat, pitch=pit)
    for side in (-1, 1):
        pa = at(a[0], a[1], yaw, 0, side * (width / 2 - 4)) + (za,)
        pb = at(b[0], b[1], yaw, 0, side * (width / 2 - 4)) + (zb,)
        railing("%s_Rail%d" % (name, side), folder, [pa, pb], rail_mat, rails=rails, h=110.0, post=7.0, rail=5.0)
    if pier_z is not None and mz - pier_z > 50:
        rbox(name + "_Pier", folder, (mx, my, (mz - 50 + pier_z) / 2), (60, width + 40, mz - 50 - pier_z), yaw,
             pier_mat or frame_mat)


def sign_board(name, folder, x, y, z, yaw, w, h, text, board_mat, post_mat, legs=2, size=9.0, color=(240, 235, 220)):
    """A board on posts facing yaw (its text faces that way)."""
    top = z + 110 + h
    for k in range(legs):
        v = 0.0 if legs == 1 else (k - (legs - 1) / 2) * (w - 12)
        px, py = at(x, y, yaw, -6, v)
        rbox("%s_Leg%d" % (name, k), folder, (px, py, (z - 30 + top) / 2), (10, 10, top - z + 30), yaw, post_mat)
    rbox(name + "_Board", folder, (x, y, z + 110 + h / 2), (6, w, h), yaw, board_mat)
    tx, ty = at(x, y, yaw, 4, 0)
    pc.sign(folder, name + "_Text", (tx, ty, z + 110 + h / 2), yaw, text, size=size, color=color)


def arch_sign(name, folder, a, b, z, text, post_mat, board_mat, h=330.0):
    """Two posts at a and b, a cross beam and a signboard with the text on both faces."""
    for k, p in enumerate((a, b)):
        rbox("%s_Post%d" % (name, k), folder, (p[0], p[1], z + h / 2 - 20), (22, 22, h + 40), 0.0, post_mat)
    yaw = heading(a, b)
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    rbox(name + "_Beam", folder, (mx, my, z + h + 10), (L + 80, 26, 26), yaw, post_mat)
    rbox(name + "_Board", folder, (mx, my, z + h - 45), (L * 0.8, 8, 60), yaw, board_mat)
    for s in (-1, 1):
        tx, ty = at(mx, my, yaw, 0, s * 5)
        pc.sign(folder, "%s_Text%d" % (name, s), (tx, ty, z + h - 45), yaw + (90 if s < 0 else -90), text, size=13.0,
                color=(250, 225, 170))


def banner(name, folder, a, b, z, text, post_mat, cloth_mat):
    """The trailhead's white banner between two posts, the text on both faces."""
    for k, p in enumerate((a, b)):
        rbox("%s_Post%d" % (name, k), folder, (p[0], p[1], z + 160), (12, 12, 340), 0.0, post_mat)
    yaw = heading(a, b)
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    rbox(name + "_Cloth", folder, (mx, my, z + 260), (L, 2, 90), yaw, cloth_mat, collide=False)
    for s in (-1, 1):
        tx, ty = at(mx, my, yaw, 0, s * 3)
        pc.sign(folder, "%s_Text%d" % (name, s), (tx, ty, z + 260), yaw + (90 if s < 0 else -90), text, size=10.0,
                color=(25, 60, 25))
