"""The nine scenes. Each builder makes a set and returns update(t, step) -> {label: world position}.
t is seconds since the scene started; step counts stop-motion poses (12 a second)."""
from kit import *

BEAT = .6
BAR = 2.4
#         name       bars
ORDER = [("wake", 3), ("title", 2), ("bracket", 4), ("puzzle", 3), ("columns", 4),
         ("answers", 4), ("paper", 3), ("dial", 2), ("price", 1.5), ("wrap", 5.5)]


def timeline():
    t = 0
    r = []
    for n, b in ORDER:
        r.append((n, t, b * BAR))
        t += b * BAR
    return r, t


def studio(bg, key=750, rim=380, fill=.25, keycol="FFE2C0", rimcol="BFD8FF", world_col="8FB3C4", back=7):
    world(world_col, fill)
    cyc(bg, back_y=back)
    k = area((-4, -4.5, 6), (0, 0, .4), 2.4, key, keycol)
    r = area((5, 3, 4.5), (0, 0, .5), 1.6, rim, rimcol)
    return k, r


# ---------------------------------------------------------------- 1. a lump wakes up
def wake():
    k, r = studio("teal")
    L = Lump()
    c = Cam(70)

    def up(t, n):
        on = 0 if t < .6 else (1 if t < .75 else (.1 if t < .92 else 1))
        k.data.energy = 850 * on + .5
        r.data.energy = 420 * on + 14
        world("8FB3C4", .012 + .24 * on)
        raw = 1 - back(seg(t, 1.7, 2.65), 1.5)
        wob = .05 * math.sin(t * 20) * seg(t, 1.2, 1.8) * (1 - seg(t, 2.4, 3.0))
        eye = back(seg(t, 2.7, 3.0), 3)
        look = keys(t, [(3.1, (0, 0)), (3.25, (-1, .1)), (3.6, (-1, .1)), (3.75, (1, .3)), (4.15, (1, .3)),
                        (4.3, (0, 0)), (6.2, (0, 0)), (6.35, (.2, 1)), (6.9, (.2, 1))], out)
        lid = max(blink(t, (3.0, 4.3, 5.5)), .06)
        wave = None
        if 4.5 < t < 6.0:
            u = ease(seg(t, 4.5, 4.75)) * (1 - ease(seg(t, 5.7, 5.95)))
            wave = (None, mix((.62, -.1, .22), (.80, -.12, .74 + .10 * math.sin(t * 13)), u))
        sq = 1 + wob + .07 * math.sin(max(0, t - 2.5) * 16) * math.exp(-max(0, t - 2.5) * 4) * (t > 2.5)
        sq *= 1 - .25 * ease(seg(t, 6.75, 7.1))
        L.pose(raw=max(-.12, raw), squash=sq, eye=eye, look=look, lid=lid, hands=wave, seed=n, wide=seg(t, 2.8, 2.9) * (1 - seg(t, 3.3, 3.6)),
               lean=(.08 * look[0], 0), yaw=.12 * look[0])
        e = ease(seg(t, 2.6, 4.0))
        d = mix(5.4, 5.2, t / 7.2) + .7 * e
        x = .74 * e
        c.set((mix(-.5, .1, t / 7.2) + x, -d, 1.0), (x, 0, .62), focus=(0, -.45, .5))
        return {}
    return up


# ---------------------------------------------------------------- 2. title
def title():
    studio("teal", key=900)
    L = Lump()
    c = Cam(50, 2.2)
    chars = []
    x = 0
    for i, ch in enumerate("Opus5.6"):
        o = text(ch, 1.45, mat=clay("terracotta" if i > 3 else "cream"), seed=i + 3)
        zmin = min(v.co.y for v in o.data.vertices)
        xs = [v.co.x for v in o.data.vertices]
        x += .34 if ch == "5" else 0
        o["x"], o["z"] = x - min(xs), (-zmin if ch != "p" else 0)
        chars.append(o)
        x += max(xs) - min(xs) + .09
    for o in chars:
        o["x"] -= x / 2
    # the p has a descender, so the word stands on a clay plinth with the tail hanging over the edge
    box(6.7, 1.1, .5, clay("mustard"), (0, .25, 0), seed=4, voxel=.05)

    def up(t, n):
        (px, py, pz), s = hop(t, .25, .85, (0, -1.1, 0), (0, -1.35, 0), 1.3)
        for i, o in enumerate(chars):
            a = .9 + i * .1
            k = back(seg(t, a, a + .34), 2.6)
            o.scale = (max(.001, k), max(.001, k), max(.001, k * (1 + .25 * (1 - seg(t, a, a + .5)))))
            o.hide_render = k <= .01
            o.location = (o["x"], -.12 if i == 1 else .15, .5 + o["z"])
            o.rotation_euler = (math.pi / 2, 0, .22 * math.sin(i * 2.1) * (1 - seg(t, a, a + .6)))
        u = seg(t, 1.0, 1.7)
        look = keys(t, [(1.0, (0, 0)), (1.2, (-.9, .8)), (1.9, (.9, .8)), (2.5, (.9, .7)), (2.7, (0, 0))], out)
        L.pose(loc=(px, py, pz), squash=s, look=look, lid=max(.1, blink(t, (2.65, 3.9))), seed=n,
               scale=.78, wide=.8 * (u > 0) * (1 - seg(t, 2.3, 2.6)))
        sh = .05 * math.exp(-6 * max(0, t - .85)) * (t > .85)
        d = mix(10.0, 9.1, out(t / 4.8, 2))
        c.set((mix(-.9, .2, ease(t / 4.8)), -d, 1.55 + sh * math.sin(n * 2.6)), (0, 0, 1.0), focus=(0, -.4, .9))
        return {}
    return up


# ---------------------------------------------------------------- 3. a bracket, built up
def bracket():
    studio("cobalt", key=950, rimcol="FFC9A3")
    L = Lump()
    c = Cam(62, 1.8)
    tt = cyl(1.42, .16, clay("cream"), (0, 0, .08))
    tt = soften(tt, .035, .012, 2)
    piv = link("piv", None, None, (0, 0, .16))
    M = clay("mustard")

    def slab(holes):
        o = link("s", bm_mesh(lambda B, b: [B.ops.create_cube(b, size=1), [setattr(v, "co", Vector((v.co.x * 1.9, v.co.y * 1.05, v.co.z * .24 + .12))) for v in b.verts]], False), M)
        if holes:
            for hx, hy in ((.68, .3), (.68, -.3), (-.02, -.3), (-.02, .3)):
                boolean(o, cyl(.12, 1, loc=(hx, hy, .1)))
        return soften(o, .028, .008, 5, smooth=3)

    def wall(holes):
        def f(B, b):
            pts = [(-.52, 0), (.52, 0), (.52, .75)] + [(.52 * math.cos(a), .75 + .52 * math.sin(a)) for a in np.linspace(.15, math.pi - .15, 14)] + [(-.52, .75)]
            fr = b.faces.new([b.verts.new((-.12, y, z)) for y, z in pts])
            e = B.ops.extrude_face_region(b, geom=[fr])
            for v in e["geom"]:
                if isinstance(v, B.types.BMVert):
                    v.co.x += .26
            B.ops.recalc_face_normals(b, faces=b.faces)
        o = link("w", bm_mesh(f, False), M)
        if holes:
            boolean(o, cyl(.27, 2, loc=(0, 0, .78), rot=(0, math.pi / 2, 0)))
        o.data.transform(Matrix.Translation((-.8, 0, .12)))
        return soften(o, .028, .008, 6, smooth=3)

    def rib(y):
        def f(B, b):
            fr = b.faces.new([b.verts.new((px, y - .07, pz)) for px, pz in ((-.72, .2), (.32, .2), (.32, .28), (-.6, .98), (-.72, .98))])
            e = B.ops.extrude_face_region(b, geom=[fr])
            for v in e["geom"]:
                if isinstance(v, B.types.BMVert):
                    v.co.y += .14
            B.ops.recalc_face_normals(b, faces=b.faces)
        return soften(link("r", bm_mesh(f, False), clay("terracotta")), .026, .006, 7, smooth=3)
    parts = [(slab(False), .5, 2.6), (slab(True), 2.6, 99), (wall(False), 1.1, 3.2), (wall(True), 3.2, 99),
             (rib(.40), 1.7, 99), (rib(-.40), 2.0, 99)]
    ring = soften(link("ring", bm_mesh(lambda B, b: _torus(b, .32, .085)), clay("cream")), .024, .005, 9)
    ring.rotation_euler = (0, math.pi / 2, 0)
    parts.append((ring, 3.8, 99))
    for o, _, _ in parts:
        o.parent = piv
    # crumbs left by punching the holes
    crumbs = [link("cr", ico(.07, 2), M) for _ in range(9)]

    def up(t, n):
        spin = -.55 + .0 * t + 2 * math.pi * 1.0 * ease(seg(t, 4.3, 9.4)) * .92
        piv.rotation_euler = tt.rotation_euler = (0, 0, spin)
        for i, (o, a, b) in enumerate(parts):
            on = a <= t < b
            o.hide_render = not on
            if a in (2.6, 3.2):
                k = 1 - .06 * math.exp(-8 * (t - a)) * math.cos(18 * (t - a))
                o.scale = (1 / k, 1 / k, k) if on else (1, 1, 1)
            else:
                x = seg(t, a, a + .25)
                z = (1 - x * x) * 1.5
                q = 1 - .2 * math.exp(-8 * (t - a - .25)) * math.cos(20 * (t - a - .25)) if x >= 1 else 1.08
                o.scale = (q, 1 / math.sqrt(q), 1 / math.sqrt(q)) if o is ring else (1 / math.sqrt(q), 1 / math.sqrt(q), q)
                o.location = (-.70, 0, .90 + z) if o is ring else (0, 0, z)
        for i, cr in enumerate(crumbs):
            a = 2.6 if i < 5 else 3.2
            x = t - a
            cr.hide_render = x < 0
            an = i * 2.4
            v = 1.5 + .5 * (i % 3)
            z = max(.05, .5 + 2.2 * x - 7 * x * x) if x > 0 else 0
            rr = min(1.1 + .15 * (i % 4) + .55, .3 + v * x)
            if rr > 1.4 or z <= .05:
                z = max(.05, z)
            cr.location = (rr * math.cos(an), rr * math.sin(an), z if rr > 1.45 else max(z, .22))
        hits = [.75, 1.35, 1.95, 2.25, 2.6, 3.2, 4.05]
        s = 1.
        for h in hits:
            if t > h:
                s -= .09 * math.exp(-9 * (t - h)) * math.cos(17 * (t - h))
        up_ = max([math.exp(-((t - h + .22) / .11) ** 2) for h in hits] + [0])
        hands = [mix((-.62, -.12, .2), (-.66, -.25, .95), up_), mix((.62, -.12, .2), (.70, -.2, .98), up_)]
        look = keys(t, [(.2, (0, 0)), (.45, (.9, .7)), (4.4, (1, .2)), (5.4, (1, .2)), (5.55, (0, 0)), (6.6, (0, 0)), (6.8, (1, .3)), (8.4, (1, .3)), (8.6, (0, .1))], out)
        L.pose(loc=(-2.25, -.35, 0), yaw=.35, squash=s * (1 + .10 * up_), look=look, lid=max(.06, blink(t, (.3, 3.6, 5.45, 7.4)), .35 * seg(t, 5.6, 5.8) * (1 - seg(t, 6.6, 6.7))),
               hands=hands, seed=n, scale=.95)
        e = ease(seg(t, 3.6, 9.0))
        c.set((mix(-1.2, .5, e), mix(-9.4, -8.6, e), mix(2.5, 2.0, e)), (mix(-.65, -.75, e), 0, mix(1.2, 1.15, e)), focus=(-.3, -.6, .8))
        return {}
    return up


def _torus(b, R, r, n=40, m=14):
    vs = [[b.verts.new(((R + r * math.cos(v)) * math.cos(u), (R + r * math.cos(v)) * math.sin(u), r * math.sin(v)))
           for v in np.linspace(0, 2 * math.pi, m, False)] for u in np.linspace(0, 2 * math.pi, n, False)]
    for i in range(n):
        for j in range(m):
            b.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))


# ---------------------------------------------------------------- 4. jigsaw, by mouse
def puzzle():
    studio("mustard", key=900, rimcol="FFFFFF", world_col="EBDDC3")
    L = Lump()
    c = Cam(55, 2.2)
    piv = link("board", None, None, (.75, .9, .28), (-.2, 0, 0))
    NX, NY, S = 4, 3, .74
    W, H = NX * S, NY * S
    fr = box(W + .34, .16, H + .34, clay("brick"), (0, .15, -.17), seed=3, voxel=.035)
    fr.parent = piv
    rng = np.random.default_rng(5)
    sv = {(i, j): rng.choice((-1, 1)) for i in range(1, NX) for j in range(NY)}
    sh = {(i, j): rng.choice((-1, 1)) for i in range(NX) for j in range(1, NY)}

    def edge(p, q, s):
        """Points from p to q with a knob on side s (0 = flat)."""
        p, q = np.array(p), np.array(q)
        d, nrm = q - p, np.array([-(q - p)[1], (q - p)[0]])
        if s == 0:
            return [p]
        prof = [(0, 0), (.36, 0)] + [(.5 - .125 * math.cos(a), .115 + .125 * math.sin(a)) for a in np.linspace(-.6, math.pi + .6, 11)] + [(.64, 0)]
        return [p + d * u + nrm * v * s for u, v in prof]

    def col(x, z):
        """The picture on the puzzle: a self-portrait."""
        px, pz = (x - W / 2) / .92, (z - .1) / 1.75
        if pz > 0 and abs(px) < .98 * math.sqrt(max(0, 1 - pz ** 2.2)) * (1.04 - .1 * pz):
            for ex in (-.3, .3):
                dd = math.hypot(px - ex, (pz - .55) * 1.9)
                if dd < .13:
                    return lin("ink")
                if dd < .24:
                    return lin("white")
            return lin("terracotta")
        return lin("moss") if z < .42 + .08 * math.sin(x * 2.5) else lin("sky")
    M = clay("white", scale=1.0).copy()
    nt = M.node_tree
    at = nt.nodes.new("ShaderNodeVertexColor")
    at.layer_name = "Col"
    nt.links.new(at.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
    pcs = {}
    for i in range(NX):
        for j in range(NY):
            x0, z0, x1, z1 = i * S, j * S, (i + 1) * S, (j + 1) * S
            pts = edge((x0, z0), (x1, z0), sh.get((i, j), 0)) + edge((x1, z0), (x1, z1), sv.get((i + 1, j), 0)) + \
                edge((x1, z1), (x0, z1), -sh.get((i, j + 1), 0)) + edge((x0, z1), (x0, z0), -sv.get((i, j), 0))
            cx, cz = (x0 + x1) / 2, (z0 + z1) / 2

            def f(B, b):
                fc = b.faces.new([b.verts.new((p[0] - cx, 0, p[1] - cz)) for p in pts])
                e = B.ops.extrude_face_region(b, geom=[fc])
                for v in e["geom"]:
                    if isinstance(v, B.types.BMVert):
                        v.co.y -= .17
                B.ops.triangulate(b, faces=b.faces)
                B.ops.recalc_face_normals(b, faces=b.faces)
            o = soften(link("pc", bm_mesh(f, False), M), .017, .006, i * 7 + j, smooth=3)
            a = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
            for v, d in zip(o.data.vertices, a.data):
                q = [col(v.co.x + cx + dx, v.co.z + cz + dz) for dx in (-.012, 0, .012) for dz in (-.012, 0, .012)]
                d.color = [sum(k) / 9 for k in zip(*q)]
            o.parent = piv
            pcs[i, j] = (o, (cx - W / 2, 0, cz))
    late = [((0, 2), 1.0, (-2.0, -.5, 2.4)), ((3, 0), 2.3, (2.05, -.5, .2)), ((2, 1), 3.6, (2.1, -.5, 1.7))]
    # cursor
    A = [(0, 0), (0, -1), (.235, -.78), (.40, -1.14), (.56, -1.07), (.40, -.72), (.72, -.72)]

    def f(B, b):
        fc = b.faces.new([b.verts.new((x * .72, 0, z * .72)) for x, z in A])
        e = B.ops.extrude_face_region(b, geom=[fc])
        for v in e["geom"]:
            if isinstance(v, B.types.BMVert):
                v.co.y -= .15
        B.ops.triangulate(b, faces=b.faces)
        B.ops.recalc_face_normals(b, faces=b.faces)
    cur = soften(link("cur", bm_mesh(f, False), clay("ink", .4)), .02, .006, 4, smooth=3)
    cur.parent = piv
    mouse = link("mouse", ico(1, 4), clay("cream"), scale=(.2, .29, .13))
    cable = soften(link("cable", bm_mesh(lambda B, b: B.ops.create_cube(b, size=.02)), clay("ink")), .01, 0)
    cable.hide_render = True
    # cursor path in board space: travel -> grab -> drag -> drop, on the beat
    path = [(0, (-.2, 1.2))]
    for (k, a, st) in late:
        h = pcs[k][1]
        path += [(a - .1, (st[0], st[2])), (a + .05, (st[0], st[2])), (a + .8, (h[0], h[2])), (a + .95, (h[0], h[2]))]
    path += [(5.3, (1.95, .75))]

    def up(t, n):
        cx, cz = keys(t, path)
        cl = 0
        for (k, a, st) in late:
            o, h = pcs[k]
            if t < a:
                o.location, rz = st, .5 * math.sin(k[0] * 3 + 1)
            elif t < a + .8:
                o.location = (cx, -.5 if t < a + .7 else -.2, cz)
                rz = .5 * math.sin(k[0] * 3 + 1) * (1 - ease(seg(t, a, a + .6)))
                cl = 1
            else:
                o.location, rz = h, 0
            o.rotation_euler = (0, rz, 0)
        for k, (o, h) in pcs.items():
            if k not in [q[0] for q in late]:
                o.location = h
            # celebrate: ripple when finished
            x = t - 4.6 - (k[0] + k[1]) * .06
            if x > 0:
                o.location = (o.location[0], -.16 * math.exp(-5 * x) * abs(math.sin(9 * x)), o.location[2])
        cur.location = (cx, -.80 + .1 * cl, cz)
        mx, my = -2.05 + (cx) * .16, -1.5 + (cz - 1.1) * .16
        mouse.location = (mx, my, .12 - .015 * cl)
        done = seg(t, 4.5, 4.7)
        look = keys(t, [(0, (.9, .6)), (4.5, (1, .7)), (4.95, (1, .7)), (5.1, (0, 0))], out)
        lx, ly = -2.0, -.55
        inv = lambda p: ((p[0] - lx) / .9, (p[1] - ly) / .9, p[2] / .9)
        a, b = 5.0, 5.4
        (px, py, pz), s = hop(t, a, b, (lx, ly, 0), (lx, ly, 0), .5) if t > a - .25 else ((lx, ly, 0), 1 + .02 * math.sin(t * 5))
        hands = [None, inv((mx, my + .05, .27))] if t < a - .1 else [(-.72, -.2, .95), (.72, -.2, .95)]
        L.pose(loc=(px, py, pz), scale=.9, squash=s, look=look, seed=n, hands=hands, lid=max(.12 + .25 * (t < 4.4), blink(t, (2.0, 5.05, 6.4))),
               lean=(.10 if t < 4.5 else 0, -.06 if t < 4.5 else 0), wide=done * .5)
        e = ease(t / 7.2)
        c.set((mix(-1.3, .1, e), mix(-10.4, -9.8, e), 2.0), (.12, 0, 1.2), focus=(.3, .3, 1.1))
        return {}
    return up


# ---------------------------------------------------------------- 5. columns, to scale from zero
BENCH = [("FrontierCode 2.0", 47.3, 57.6), ("Terminal-Bench 4.1", 69.2, 73.0), ("Terminal-Bench-Science", 58.7, 79.3)]


def columns():
    k, _ = studio("pink", key=3000, rimcol="BFD8FF", world_col="F4EFE6")
    k.location = (-4.5, -9.5, 9.5)
    k.data.size = 3.6
    aim(k, (.4, 0, .8))
    L = Lump()
    c = Cam(52, 2.8)
    U = 2.6 / 100
    cols = []
    for i, (_, a, b) in enumerate(BENCH):
        gx = (i - 1) * 2.25 + .3
        for k, (v, m) in enumerate(((a, "slate"), (b, "terracotta"))):
            x = gx + (k - .5) * .78
            o = box(.70, .70, v * U, clay(m), (x, .3, 0), seed=i * 2 + k, voxel=.035, amount=.012)
            top = max(q.co.z for q in o.data.vertices)
            o.data.transform(Matrix.Diagonal((1, 1, v * U / top, 1)))
            cols.append((o, x, v, .9 + i * 1.8 + k * .3, i, k))

    def h(o, t):
        return out(seg(t, o[3], o[3] + .5), 2) + .05 * math.sin(max(0, t - o[3] - .5) * 18) * math.exp(-max(0, t - o[3] - .5) * 7) * (t > o[3] + .5)

    def up(t, n):
        lab = {}
        tops = {}
        for o in cols:
            k = h(o, t)
            o[0].hide_render = k < .02
            o[0].scale = (1 + .06 * (1 - k), 1 + .06 * (1 - k), max(.01, k))
            z = o[2] * U * k
            if o[5]:
                tops[o[4]] = (o[1], .3, z)
            if k > .3:
                lab[f"v{o[4]}{o[5]}"] = (o[1], -.05, z)
            lab[f"n{o[4]}"] = ((o[4] - 1) * 2.25 + .3, -.5, 0)
        # ride each terracotta column up, then hop to the next
        st = (-3.55, -.2, 0)
        lx = tops[0]
        if t < 1.15:
            p, s = hop(t, .6, 1.1, st, (lx[0], .3, 0), .8)
            p = (p[0], p[1], max(p[2], lx[2]))
        elif t < 2.45:
            p, s = lx, hop(t, .6, 1.1, st, st)[1] if t < 2.2 else hop(t, 2.45, 2.95, st, st)[1]
        elif t < 2.95:
            p, s = hop(t, 2.45, 2.95, lx, (tops[1][0], .3, max(tops[1][2], .1)), .75)
        elif t < 4.25:
            p, s = tops[1], hop(t, 2.45, 2.95, st, st)[1] if t < 4.0 else hop(t, 4.25, 4.75, st, st)[1]
        elif t < 4.75:
            p, s = hop(t, 4.25, 4.75, tops[1], (tops[2][0], .3, max(tops[2][2], .1)), .75)
        else:
            p, s = tops[2], hop(t, 4.25, 4.75, st, st)[1]
        look = keys(t, [(.3, (0, 0)), (.5, (1, .2)), (5.3, (1, 0)), (5.5, (-1, -.7)), (6.6, (-1, -.7)), (6.75, (0, 0))], out)
        cheer = ease(seg(t, 6.8, 7.0)) * (1 - ease(seg(t, 8.4, 8.7)))
        hd = [mix((-.62, -.12, .2), (-.74, -.2, .96 + .06 * math.sin(t * 14)), cheer), mix((.62, -.12, .2), (.74, -.2, .96 - .06 * math.sin(t * 14)), cheer)]
        L.pose(loc=p, squash=s, look=look, scale=.62, seed=n, hands=hd, lid=max(.06, blink(t, (.4, 3.5, 5.4, 6.7, 8.2))))
        e = ease(t / 9.6)
        c.set((mix(-1.0, .7, e), mix(-12.2, -11.7, e), 2.2), (0, 0, 1.45), focus=(0, -.1, 1.4))
        return lab
    return up


# ---------------------------------------------------------------- 6. the answer key
def answers():
    studio("moss", key=800, rim=260, keycol="FFD9A8", fill=.2, world_col="EBDDC3")
    L = Lump()
    c = Cam(66, 1.5)
    # tent card
    ang = .30
    card = link("card", None)

    def slab(s):
        def f(B, b):
            B.ops.create_cube(b, size=1)
            for v in b.verts:
                v.co = Vector((v.co.x * 1.5, v.co.y * .035, (v.co.z - .5) * .92))
        o = link("cd", bm_mesh(f, False), paper("cream"), (0, 0, .87), (s * ang, 0, 0))
        o.parent = card
        return o
    slab(1)
    slab(-1)
    w = text("ANSWERS", .27, mat=clay("brick"), depth=.05, track=1.0)
    w.parent = card
    w.rotation_euler = (math.pi / 2 - ang, 0, 0)
    w.location = (0, -.185, .33)
    # the honest work: a half-built tower of blocks
    cs = ["mustard", "cobalt", "cream", "terracotta", "sky", "mustard"]
    blocks = [box(.34, .34, .34, clay(q), seed=i + 1, voxel=.03, amount=.014) for i, q in enumerate(cs)]
    place = [(-2.02, -.1, 0), (-1.62, -.1, 0), (-1.82, -.1, .34), (-2.02, -.1, .68), (-1.66, -.1, .68), (-1.84, -.1, 1.02)]
    rot = [.1, -.12, .2, -.08, .1, .3]
    drop = [None, None, None, .5, 6.9, 7.8]
    L0 = (-.55, .15, 0)

    def up(t, n):
        for i, b in enumerate(blocks):
            a = drop[i]
            x, y, z = place[i]
            if a is None or t >= a + .5:
                k = t - a - .5 if a is not None else 9
                b.location = (x, y, z)
                b.scale = (1, 1, 1 - .15 * math.exp(-10 * k) * math.cos(20 * k))
                b.rotation_euler = (0, 0, rot[i])
            elif t >= a:
                u = ease(seg(t, a, a + .5))
                b.location = mix((-1.0, -.45, .5), (x, y, z), u)[:2] + (mix(.5, z, u) + .26 * math.sin(math.pi * u),)
                b.rotation_euler = (0, 0, rot[i] + 1 - u)
            else:
                b.location = ((-.95, -1.0, 0), (-2.35, -1.0, 0), (-1.55, -1.3, 0))[i - 3] if a - t > .35 else (-1.0, -.45, .5 * seg(t, a - .35, a))
                b.rotation_euler = (0, 0, i)
        # notice (1.4), stare, look at us, look back, shove it out of frame (4.6-5.9), back to work
        push = ease(seg(t, 4.75, 5.95))
        cx = 1.35 + push * 3.6
        card.location = (cx, .1, 0)
        card.rotation_euler = (0, 0, -.18 - .25 * push + .03 * math.sin(t * 24) * (0 < push < 1))
        go = ease(seg(t, 4.3, 4.7))
        ret = ease(seg(t, 6.1, 6.7))
        lx = mix(mix(L0[0], .18, go) + push * 1.75, L0[0], ret)
        gait = abs(math.sin(t * 11)) * .06 * (0 < push < 1 or 0 < ret < 1)
        look = keys(t, [(0, (-.9, -.1)), (1.3, (-.9, -.1)), (1.45, (1, .1)), (2.5, (1, .1)), (2.62, (0, .05)), (3.5, (0, .05)),
                        (3.62, (1, 0)), (4.0, (1, 0)), (6.0, (1, 0)), (6.15, (-.9, 0)), (8.4, (-.9, .3)), (8.6, (0, 0))], out)
        lid = keys(t, [(0, .15), (1.3, .15), (1.45, 0), (2.5, 0), (2.62, .4), (3.5, .4), (3.65, .28), (6.1, .28), (6.2, .15), (8.4, .15)])
        hands = [None, None]
        if 4.3 < t < 6.05:
            r = max(.62, (cx - .78 - lx))
            hands = [(min(r, .9), -.42, .42), (min(r, .95), -.12, .45)]
        for a in (.5, 6.9, 7.8):
            if a - .35 < t < a + .4:
                hands = [(-.72, -.4, .5 + .2 * seg(t, a, a + .3)), hands[1]]
        lean = (.28 * go * (1 - seg(t, 5.9, 6.1)), 0)
        lean = (lean[0] + .14 * seg(t, 1.45, 1.7) * (1 - seg(t, 2.45, 2.6)), 0)
        L.pose(loc=(lx, .05, gait), yaw=keys(t, [(0, -.35), (1.3, -.35), (1.5, .4), (2.5, .4), (2.65, .05), (3.5, .05), (3.65, .35), (6, .35), (6.2, -.35), (8.4, -.35), (8.6, 0)]),
               look=look, lid=max(lid, blink(t, (2.0, 3.0, 3.25, 5.0, 7.6, 8.55, 9.1))), hands=hands, lean=lean, seed=n,
               squash=1 + .015 * math.sin(t * 4) - .06 * (0 < push < 1), wide=.7 * seg(t, 1.4, 1.5) * (1 - seg(t, 2.4, 2.5)))
        e = ease(t / 9.6)
        c.set((mix(.35, -.35, e), mix(-9.6, -9.0, e), 1.5), (mix(-.1, -.3, e), 0, 1.0), focus=(mix(0, lx, .7), -.45, .55))
        return {}
    return up


# ---------------------------------------------------------------- 7. a lot of paper
def paperwork():
    world("4A6AA8", .22)
    cyc("night", w=160, back_y=46, h=40, front=-30)
    area((-9, -7, 13), (0, 4, 0), 3.5, 6500, "FFD9A8")
    area((12, 16, 12), (0, 4, 0), 5, 5200, "7FA6FF")
    L = Lump()
    c = Cam(38, 1.6)
    rng = np.random.default_rng(12)
    pm, ink = plain("white", .8), plain("slate", .8)
    protos = []
    for k in range(7):
        n = 26

        def f(B, b):
            z = 0
            for i in range(n):
                th = .085
                a = rng.normal(0, .07)
                M = Matrix.Translation((rng.normal(0, .025), rng.normal(0, .025), z + th / 2)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Diagonal((.98, 1.3, th * .72, 1))
                B.ops.create_cube(b, size=1, matrix=M)
                z += th
            for r in range(8):
                ww = .74 if r % 4 != 3 else .4
                B.ops.create_cube(b, size=1, matrix=M @ Matrix.Translation((-(.74 - ww) / 2, .38 - r * .105, .55)) @ Matrix.Diagonal((ww, .032, .12, 1)))
            for fc in b.faces[-48:]:
                fc.material_index = 1
        me = bm_mesh(f, False)
        me.materials.append(pm)
        me.materials.append(ink)
        protos.append(me)
    H = 26 * .085
    for i in range(-15, 16):
        for j in range(0, 24):
            if abs(i) < 1 and j < 3:
                continue
            x, y = i * 1.55 + rng.normal(0, .08), j * 1.85 + rng.normal(0, .08)
            d = math.hypot(i, j)
            s = clamp(.16 + d * .055 + rng.uniform(-.1, .28), .12, 1.7)
            if j < 1:
                s = min(s, .18 + .05 * abs(i))
            o = bpy.data.objects.new("st", protos[rng.integers(7)])
            bpy.context.collection.objects.link(o)
            o.location = (x, y, 0)
            o.scale = (1, 1, s)
            o.rotation_euler = (0, 0, rng.normal(0, .06) + math.pi * rng.integers(2))
    page = bpy.data.objects.new("pg", bm_mesh(lambda B, b: B.ops.create_cube(b, size=1, matrix=Matrix.Diagonal((.62, .02, .8, 1))), False))
    page.data.materials.append(pm)
    bpy.context.collection.objects.link(page)

    def up(t, n):
        look = keys(t, [(0, (-.35, -.8)), (.45, (.35, -.8)), (.55, (-.35, -.95)), (1.0, (.35, -.95)), (1.2, (0, 0)), (1.6, (0, 0)), (1.8, (.7, 1)), (3, (-.7, 1))], out)
        page.location = (0, -.80, .27)
        page.rotation_euler = (-.5, 0, 0)
        L.pose(loc=(0, 0, 0), look=look, seed=n, lid=max(.15, blink(t, (1.1, 2.6, 4.2))), hands=[(-.36, -.78, .34), (.36, -.78, .34)],
               squash=1 + .02 * math.sin(t * 5), wide=seg(t, 1.6, 1.9))
        e = ease(seg(t, .9, 7.4))
        d = mix(3.6, 17.5, e)
        c.set((mix(.25, -2.2, e), -d, mix(1.15, 9.2, e)), (0, mix(0, 4.6, e), mix(.60, .0, e)), focus=(0, -.4, .5), fstop=mix(1.6, .9, e))
        return {}
    return up


# ---------------------------------------------------------------- 8. effort dial
LEVELS = ["low", "medium", "high", "xhigh", "max"]


def dial():
    studio("sky", key=850, rimcol="FFE2C0", world_col="F4EFE6")
    L = Lump()
    c = Cam(50, 2.4)
    d = soften(cyl(1.25, .3, clay("cream"), (0, 0, .15)), .04, .014, 3)
    knob = soften(cyl(.36, .3, clay("ink", .4), (0, 0, .38)), .03, .01, 4)
    needle = box(1.02, .15, .13, clay("ink", .4), seed=5, voxel=.022, amount=.006)
    needle.data.transform(Matrix.Translation((.62, 0, 0)))
    ticks = []
    for i in range(5):
        a = math.pi * (1 - i / 4)
        ticks.append((link("tk", ico(1, 4), clay(["sky", "moss", "mustard", "terracotta", "brick"][i])), a))
    stops = [(0, 0), (.5, 0), (.85, 1), (1.2, 1), (1.55, 2), (1.8, 2), (2.15, 3), (2.4, 3), (2.75, 4)]

    def up(t, n):
        v = keys(t, stops)
        a = math.pi * (1 - v / 4)
        moving = any(p[1] != q[1] and p[0] < t < q[0] for p, q in zip(stops, stops[1:]))
        needle.location = (0, 0, .31)
        needle.rotation_euler = knob.rotation_euler = (0, 0, a)
        lab = {}
        for i, (o, b) in enumerate(ticks):
            on = v >= i - .1
            k = .11 + .022 * i + (.05 if on else 0)
            o.scale = (k,) * 3
            R = 1.56
            o.location = (R * math.cos(b), R * math.sin(b), k * .9)
            lab[f"L{i}"] = (2.32 * math.cos(b), 2.05 * math.sin(b), .1)
        R = 1.0
        # the lump stands on the dial and shoves the needle round
        b = a + .52
        end = t > 2.9
        L.pose(loc=(R * math.cos(b) * .98, R * math.sin(b) * .98, .3 + (abs(math.sin(t * 15)) * .05 if moving else 0)), scale=.56,
               yaw=clamp((a - math.pi / 2) * -.35, -.6, .6) if not end else 0, squash=(1.0 - .05 * moving) * (1 + (.03 * math.sin(t * 30) if end else 0)),
               look=(1, -.1) if not end else (0, 0), lid=max(.3 if moving else .06, blink(t, (1.0, 3.0))), seed=n, lean=(.25 if moving else .05, 0),
               hands=[(.45, -.5, .45), (.72, -.25, .45)] if not end else [(-.72, -.2, .95), (.72, -.2, .95)], wide=.9 if end else 0)
        e = ease(t / 4.8)
        c.set((mix(-.8, .5, e), -6.9, mix(4.0, 3.5, e)), (0, .1, .75), focus=(0, -.2, .5))
        return lab
    return up


# ---------------------------------------------------------------- 9. price
def price():
    studio("sky", key=850, rimcol="FFE2C0", world_col="F4EFE6")
    c = Cam(50, 2.6)
    a = text("$4", 1.7, mat=clay("brick"), seed=2)
    b = text("$20", 1.7, mat=clay("brick"), seed=5)
    L = Lump()
    items = [(a, -2.05, .15, .5), (b, 1.5, .75, .5)]
    for o, *_ in items:
        o["z"] = .02  # digits sit on the table; the tail of the $ is pressed into it

    def up(t, n):
        for o, x, at, _ in items:
            u = seg(t, at - .3, at)
            z = 3.5 * (1 - u * u)
            q = 1 - .16 * math.exp(-8 * (t - at)) * math.cos(20 * (t - at)) if t >= at else 1.06
            o.location = (x, .1, z + o["z"] * q)
            o.scale = (1 / math.sqrt(q), q, 1)
        s = 1.
        for at in (.15, .75):
            if t > at:
                s -= .14 * math.exp(-8 * (t - at)) * math.cos(18 * (t - at))
        look = keys(t, [(0, (-1, .5)), (.45, (-1, .3)), (.6, (1, .5)), (1.2, (1, .3)), (1.4, (0, 0))], out)
        L.pose(loc=(-.55, -1.0, 0), scale=.5, squash=s, look=look, seed=n, lid=max(.06, blink(t, (.55, 1.35, 2.6))))
        e = out(t / 3.6, 2)
        c.set((mix(-.5, .3, e), mix(-10.9, -10.2, e), 1.8), (0, 0, 1.0), focus=(0, -.2, .7))
        return {"in": (-2.05, -.1, 0), "out": (1.5, -.1, 0)}
    return up


# ---------------------------------------------------------------- 10. that's a wrap
def wrap():
    k = area((-2.6, -2.2, 4.6), (0, 0, .4), 1.2, 700, "FFDDB0")
    r = area((5, 4, 5), (0, 0, .5), 2, 260, "8FB4FF")
    world("4A6AA8", .06)
    floor = cyc("20242B", w=60, back_y=14, h=20, front=-20)
    floor.location = (0, 0, -2.6)
    # the table the whole film was shot on, with its paper sweep
    box(6.6, 3.6, .22, clay("sand", .6), (0, .2, -.22), seed=3, voxel=.06, amount=.01)
    for x in (-2.9, 2.9):
        for y in (-1.2, 1.6):
            box(.24, .24, 2.4, clay("sand", .6), (x, y, -2.6), seed=4, voxel=.04, amount=.01)
    sw = cyc("teal", w=6, back_y=1.75, h=2.9, front=-1.45, R=.7)
    sw.data.transform(Matrix.Translation((0, 0, .035)))
    # lamp on a stand and a clay film camera
    dk = clay("ink", .45)
    box(.09, .09, 6.6, dk, (-3.9, -1.9, -2.6), voxel=.03, amount=.004)
    lamp = soften(link("lamp", bm_mesh(lambda B, b: B.ops.create_cone(b, segments=40, radius1=.55, radius2=.2, depth=.7, cap_ends=True), False), dk), .04, .01)
    lamp.location = (-3.75, -1.85, 4.05)
    aim(lamp, (0, 0, .4))
    bulb = link("bulb", ico(.36, 3), plain("FFE2B8", .5, 9.), Vector(lamp.location) + (Vector((0, 0, .4)) - Vector(lamp.location)).normalized() * .26)
    bm = bulb.data.materials[0].node_tree.nodes["Principled BSDF"]
    camb = link("camb", None, None, (1.75, -3.6, .55), (0, 0, .42))
    for o in (box(.62, 1.0, .72, dk, seed=2, voxel=.04, amount=.012),
              soften(cyl(.24, .5, clay("slate"), (0, .68, .38), (math.pi / 2, 0, 0)), .03, .006),
              soften(cyl(.36, .2, clay("terracotta"), (0, -.18, 1.02), (0, math.pi / 2, 0)), .03, .008),
              soften(cyl(.28, .2, clay("terracotta"), (0, .40, .94), (0, math.pi / 2, 0)), .03, .008)):
        o.parent = camb
    for q in range(3):
        an = q * 2.094 + .5
        lg = box(.09, .09, 3.3, dk, voxel=.03, amount=.004)
        lg.location = (1.75 + math.cos(an) * .95, -3.6 + math.sin(an) * .95, -2.6)
        aim(lg, (1.75, -3.6, .6))
        lg.rotation_euler = (Vector((1.75, -3.6, .6)) - Vector(lg.location)).to_track_quat("Z", "Y").to_euler()
    # the cast
    box(.42, .42, 1.25, clay("slate"), (1.55, .75, 0), seed=1)
    box(.42, .42, 1.6, clay("terracotta"), (2.05, .75, 0), seed=2)
    for i, (x, z, q) in enumerate(((-1.95, 0, "mustard"), (-1.55, 0, "cobalt"), (-1.74, .34, "cream"), (-1.78, .68, "sky"))):
        box(.34, .34, .34, clay(q), (x, .55, z), (0, 0, .2 * math.sin(i * 3)), seed=i, voxel=.03, amount=.014)
    cu = text("$4", .55, mat=clay("cream"), loc=(1.35, -.35, .02), rot=(math.pi / 2, 0, -.2))
    cu.location.z = -min(v.co.y for v in cu.data.vertices)
    L = Lump()
    c = Cam(60, 1.6)

    def up(t, n):
        off = t >= 7.3
        amb = seg(t, 7.3, 7.35)
        k.data.energy = 700 * (1 - amb) + .02
        r.data.energy = 260 * (1 - amb) + 10 * amb
        world("4A6AA8", .06 * (1 - amb) + .012 * amb)
        plain("white", .3, coat=.4).node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .16 * amb
        bm.inputs["Emission Strength"].default_value = 9 * (1 - amb) + .01
        bow = ease(seg(t, 4.9, 5.3)) * (1 - ease(seg(t, 5.9, 6.25)))
        look = keys(t, [(0, (0, 0)), (1.2, (0, 0)), (1.4, (-.9, .5)), (2.2, (-.9, .5)), (2.4, (.9, .3)), (3.2, (.9, .3)), (3.4, (0, 0)), (6.6, (0, 0)), (6.8, (-.8, 1)), (7.9, (-.8, 1)), (8.05, (0, 0))], out)
        lid = max(.06, blink(t, (1.3, 3.3, 4.6, 8.4, 8.75)), .95 * bow, 1. if t > 12.2 else 0)
        L.pose(loc=(0, -.15, 0), squash=1 - .12 * bow + .012 * math.sin(t * 4), lean=(0, -.42 * bow), look=look, lid=lid, seed=n,
               hands=[(-.5, -.45, .3), (.9, -.05, .55)] if bow > .3 else None, wide=.9 * (off and t < 9.3))
        e = ease(seg(t, .5, 4.6))
        loc = mix((0, -3.9, .95), (-2.2, -15.5, 3.0), e)
        tgt = mix((0, 0, .6), (-.4, 0, .95), e)
        c.set(loc, tgt, focus=(0, -.6, .5), lens=mix(60, 50, e), fstop=mix(1.6, 1.3, e))
        return {}
    return up


BUILD = dict(wake=wake, title=title, bracket=bracket, puzzle=puzzle, columns=columns, answers=answers,
             paper=paperwork, dial=dial, price=price, wrap=wrap)
