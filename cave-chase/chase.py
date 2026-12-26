"""A clay Claude logo and four Deep Monkeys run from the Stoker, a furnace robot, through a canyon mine.

  python chase.py OUT [--worker I N] [--at T ...] [--pct 50] [--spp 2]

The monkeys are ../deep-monke/unreal/DeepMonkey.glb. Everything else is built here. Every pose is worked out from
the clock, so frames can be rendered in any order.
"""
import argparse
import os
import sys
import time

HERE_ = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE_, "..", "opus-trailer"))
from kit import *

# the clay logo comes from the previous demo
exec(open(os.path.join(HERE_, "..", "logo-demo", "demo.py")).read().split("ap = argparse")[0].split('sys.path.insert')[1].split("\n", 1)[1])

FPS, END = 24, 16.0
TAU = 2 * math.pi
CUTS = dict(A=0, B=2.9, C=6.3, D=9.0, E=12.2)
WALL = 62.            # x of the wall with the hole
STOMP, FREE = 10.15, 10.80


def V3(*a):
    return np.array(a, "d")


def rotmat(axis, a):
    return np.array(Matrix.Rotation(a, 3, axis))


def between(a, b):
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())


def ik(a, b, l1, l2, bend):
    """Middle joint of a two-bone limb from a to b, folding towards bend. Returns (middle, reachable end)."""
    d = b - a
    L = np.linalg.norm(d)
    u = d / max(L, 1e-6)
    L = min(max(L, abs(l1 - l2) + .02), (l1 + l2) * .995)
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    n = bend - u * (bend @ u)
    n /= max(np.linalg.norm(n), 1e-6)
    return a + u * x + n * math.sqrt(max(0, l1 * l1 - x * x)), a + u * L


def step(ph, S, h, stance=.45):
    """Foot offset along the run and its lift. The foot is planted for the first `stance` of the cycle."""
    u = ph % 1
    if u < stance:
        return S * (1 - 2 * u / stance), 0.
    k = (u - stance) / (1 - stance)
    return -S + 2 * S * ease(k), h * math.sin(math.pi * k)


# ---------------------------------------------------------------- the monkeys
class Monkey:
    K = 1.75

    def __init__(self, src, img, hue=None):
        o = src.copy()
        o.data = src.data.copy()
        o.parent = None
        o.modifiers.clear()
        o.matrix_world = Matrix()
        bpy.context.collection.objects.link(o)
        self.o = o
        m = src.data.materials[0].copy()
        o.data.materials[0] = m
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(img, check_existing=True)
        s = t.outputs[0]
        if hue:
            h = nt.nodes.new("ShaderNodeHueSaturation")
            h.inputs["Hue"].default_value = hue
            nt.links.new(s, h.inputs["Color"])
            s = h.outputs[0]
        nt.links.new(s, b.inputs["Base Color"])

    @classmethod
    def load(cls, src):
        me = src.data
        co = np.empty(len(me.vertices) * 3, "f")
        me.vertices.foreach_get("co", co)
        cls.rest = co.reshape(-1, 3).astype("d")
        part = {}
        for g in src.vertex_groups:
            n = g.name
            side = 0 if n.endswith("_l") else 1
            part[g.index] = (1 + 3 * side if n.startswith("upperarm") else 2 + 3 * side if n.startswith("lowerarm")
                             else 3 + 3 * side if n.startswith(("hand", "thumb", "index", "middle"))
                             else 7 if n.startswith(("head", "eye")) else 0)
        W = np.zeros((len(cls.rest), 8))
        for v in me.vertices:
            for g in v.groups:
                W[v.index, part[g.group]] += g.weight
        cls.W = W / np.maximum(W.sum(1, keepdims=True), 1e-6)

    def pose(self, x, y, z, yaw=0., ph=0., amp=1., pitch=0., head=(0., 0.), squash=1., reach=None, wave=0.):
        """Runs on its hands, facing +x at yaw 0. head = (turn, nod). amp 0 stands still."""
        run = math.sin(TAU * ph)
        pitch = pitch + amp * (.50 + .20 * run)
        up = .20 + amp * (.10 + .10 * math.cos(TAU * ph + .8))
        B = rotmat("X", pitch)                          # tips the chest towards -y, its front
        piv = V3(0, .04, .16)
        at = lambda p: B @ (V3(*p) - piv) + piv + V3(0, 0, up)
        R, P, Q = [B], [piv], [piv + V3(0, 0, up)]      # rotation, rest pivot, posed pivot for each part
        for sx, off in ((1, 0.), (-1, .10)):
            s0, e0, h0 = V3(sx * .16, .04, .41), V3(sx * .39, .09, .27), V3(sx * .61, .05, .11)
            S = at(s0)
            f, lift = step(ph + off, .46 * amp, .30 * amp)
            tip = V3(sx * (.44 - .10 * amp), -.04 - f - .12 * amp, .075 + lift)
            if reach is not None:
                tip = V3(sx * .30, -.30, .62) + V3(0, 0, .16 * math.sin(reach * 26 + sx))
            if wave and sx > 0:
                tip = tip * (1 - wave) + wave * V3(.42 + .10 * math.sin(ph * TAU), -.1, 1.02)
            E, H = ik(S, tip, np.linalg.norm(e0 - s0), np.linalg.norm(h0 - e0), V3(sx * .8, .5, .35))
            hand = V3(sx * .15, -.85, -.45) if reach is None and not wave else H - E
            R += [between(B @ (e0 - s0), E - S) @ B, between(B @ (h0 - e0), H - E) @ B,
                  between(V3(sx * .8, -.1, -.6), hand / np.linalg.norm(hand))]
            P += [s0, e0, h0]
            Q += [S, E, H]
        n0 = V3(0, .03, .50)
        R.append(rotmat("Z", head[0]) @ rotmat("X", pitch * .12 + head[1]))
        P.append(n0)
        Q.append(at(n0))
        v = np.zeros_like(self.rest)
        for i in range(8):
            v += self.W[:, i:i + 1] * ((self.rest - P[i]) @ R[i].T + Q[i])
        w = 1 / math.sqrt(squash)
        v *= V3(w, w, squash) * self.K
        c, s = math.cos(yaw + math.pi / 2), math.sin(yaw + math.pi / 2)
        v = np.stack([v[:, 0] * c - v[:, 1] * s + x, v[:, 0] * s + v[:, 1] * c + y, v[:, 2] + z], 1)
        self.o.data.vertices.foreach_set("co", v.astype("f").ravel())
        self.o.data.update()
        self.o.hide_render = False

    def hide(self):
        self.o.hide_render = True


# ---------------------------------------------------------------- the logo
class Logo:
    def __init__(self):
        self.o = build()
        co = np.empty(len(self.o.data.vertices) * 3, "f")
        self.o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3).astype("d") * .80
        self.v = np.stack([co[:, 0], -co[:, 2] * 1.15, co[:, 1]], 1)
        self.r = np.hypot(self.v[:, 0], self.v[:, 2])
        self.th = np.arctan2(self.v[:, 2], self.v[:, 0])
        # find the rays, then take the two nearest to straight down as legs
        h = [self.r[np.abs((self.th - a + math.pi) % TAU - math.pi) < .03].max() for a in np.linspace(-math.pi, math.pi, 180, False)]
        tips = [-math.pi + TAU * i / 180 for i in range(180) if h[i] > .55 and h[i] == max(h[(i + k) % 180] for k in range(-5, 6))]
        self.legs = sorted(tips, key=lambda a: abs(a + math.pi / 2))[:2]

    def pose(self, x, y, z=0., roll=0., s=1., lean=0., yaw=0., ph=0., run=0., bend=0.):
        v, r, th = self.v, self.r, self.th.copy()
        rr = r.copy()
        for i, a in enumerate(self.legs):
            d = np.abs((th - a + math.pi) % TAU - math.pi)
            w = np.clip(1.6 - d / .16, 0, 1) * np.clip((r - .2) / .3, 0, 1) * run
            p = TAU * (ph + i * .5)
            th = th + w * .62 * math.sin(p)
            rr = rr * (1 + w * (.12 - .20 * max(0, math.cos(p))))
        th = th - roll - bend * (r / .7) ** 1.6
        X, Y, Z = rr * np.cos(th), v[:, 1].copy(), rr * np.sin(th)
        w = 1 / math.sqrt(s)
        X, Y, Z = X * w ** 1.25, Y * w ** .75, Z * s + .70 * s + z
        X = X + lean * (Z - z)
        low = np.maximum(0, .10 - Z)                    # press into the ground instead of through it
        Z = np.where(low > 0, .10 * np.exp(-low / .10), Z)
        X, Y = X + np.sign(X) * .3 * low, Y * (1 + 1.2 * low)
        c, n = math.cos(yaw), math.sin(yaw)
        q = np.stack([X * c - Y * n + x, X * n + Y * c + y, Z], 1)
        self.o.data.vertices.foreach_set("co", q.astype("f").ravel())
        self.o.data.update()


# ---------------------------------------------------------------- the Stoker
def metal(color, rough=.45, rust=.5):
    m = plain(color, rough).copy()
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Metallic"].default_value = .75
    n, tc, mx = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMix")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 3.2, 6
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value, mr.inputs[2].default_value = .62 - .2 * rust, .72 - .1 * rust
    mx.data_type = "RGBA"
    mx.inputs[6].default_value, mx.inputs[7].default_value = lin(color), lin("7A3E22")
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs[0], mr.inputs[0])
    nt.links.new(mr.outputs[0], mx.inputs[0])
    nt.links.new(mx.outputs[2], b.inputs["Base Color"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = .03
    nt.links.new(n.outputs[0], bp.inputs["Height"])
    nt.links.new(bp.outputs[0], b.inputs["Normal"])
    return m


def lathe(prof, mat, n=40):
    """Turned shape from [(radius, height), ...], up the z axis."""
    v = [(r * math.cos(TAU * j / n), r * math.sin(TAU * j / n), z) for r, z in prof for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)]
    o = link("lathe", mesh(v, f), mat)
    o.data.set_sharp_from_angle(angle=.6)
    return o


class Stoker:
    L1, L2, HIP = 1.05, 1.05, 1.85

    def __init__(self):
        iron, dark, brass = metal("4D5A5E"), metal("2A2E33", .5, .2), metal("B98A3A", .35, .15)
        self.body, self.head = link("body", None), link("head", None)
        self.all = []

        def put(o, parent, loc=(0, 0, 0), rot=(0, 0, 0)):
            o.parent, o.location, o.rotation_euler = parent, loc, rot
            self.all.append(o)
            return o
        # barrel body, bolted hoops, furnace mouth
        put(lathe([(0, -.80), (.45, -.80), (.72, -.62), (.84, -.2), (.86, .25), (.76, .62), (.42, .80), (0, .82)], iron), self.body)
        for z, r in ((-.5, .80), (.02, .885), (.52, .815)):
            put(lathe([(r - .06, z - .06), (r + .03, z - .06), (r + .03, z + .06), (r - .06, z + .06)], brass), self.body)
            for k in range(14):
                put(link("rivet", ico(.035, 2), brass), self.body, (math.cos(TAU * k / 14) * (r + .03), math.sin(TAU * k / 14) * (r + .03), z))
        front = (0, math.pi / 2, 0)
        put(lathe([(.36, 0), (.52, 0), (.52, .16), (.36, .16), (.36, 0)], dark), self.body, (.76, 0, -.12), front)
        self.fire = plain("FF6A1E", .5, 9.)
        put(cyl(.38, .05, self.fire), self.body, (.80, 0, -.12), front)
        for y in (-.22, -.075, .075, .22):              # grate, like teeth
            put(cyl(.03, .72 * math.cos(y * 3), dark, n=12), self.body, (.92, y, -.12))
        for y, h in ((-.30, .95), (.16, .70)):          # chimneys
            put(lathe([(.10, 0), (.12, h), (.18, h), (.18, h + .12), (.09, h + .12), (.09, h - .2)], dark, 20), self.body, (-.42, y, .5), (0, -.25, 0))
        # head: a bucket lamp with one big and one small eye
        put(lathe([(0, .34), (.22, .32), (.34, .18), (.37, -.18), (.30, -.24), (0, -.24)], iron), self.head)
        put(lathe([(.36, -.03), (.42, -.03), (.42, .04), (.36, .04)], brass), self.head)
        self.glow = plain("FFD36B", .5, 14.).copy()
        for y, r in ((-.15, .16), (.19, .10)):
            put(lathe([(r, 0), (r + .05, 0), (r + .05, .20), (r, .20), (r, 0)], dark, 24), self.head, (.24, y, .03), front)
            put(cyl(r, .03, self.glow, n=24), self.head, (.40, y, .03), front)
        put(cyl(.16, .5, dark), self.body, (.05, 0, .95))
        self.head.parent = self.body
        # limbs: (rod, joint) pairs moved every frame
        rod = lambda r, m: self.keep(cyl(r, 1, m, n=20))
        ball = lambda r, m: self.keep(link("ball", ico(r, 3), m))
        self.legs = [(rod(.15, iron), rod(.11, dark), ball(.21, brass), ball(.17, brass), self.keep(lathe([(0, .30), (.18, .30), (.24, .20), (.42, .12), (.46, 0), (0, 0)], iron, 28))) for _ in (0, 1)]
        self.arms = [(rod(.12, iron), rod(.15, iron), ball(.24, brass), ball(.17, brass), [(rod(.055, dark), rod(.045, dark)) for _ in range(3)]) for _ in (0, 1)]
        d = bpy.data.lights.new("fire", "POINT")
        d.energy, d.shadow_soft_size, d.color = 420, .35, lin("FF7A2A")[:3]
        self.light = link("fire", d)

    def keep(self, o):
        self.all.append(o)
        return o

    @staticmethod
    def rod(o, a, b):
        d = Vector(b) - Vector(a)
        o.matrix_world = Matrix.Translation((Vector(a) + Vector(b)) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, d.length, 1))

    def hide(self, h=True):
        for o in self.all:
            o.hide_render = h
        self.light.hide_render = h

    def pose(self, x, y, ph=0., v=4., hands=None, pitch=.18, head=(0., 0.), hip=None, eye=14., foot_up=0., legs=True, turn=0., z=0.):
        """ph: walk cycle; foot 0 (nearest the side camera) lands at ph 0. hands: two world points or None."""
        self.hide(False)
        S = v / (4 * .82)
        hz_ = (hip or self.HIP) + .07 * math.cos(2 * TAU * (ph - .06))
        hz_ += z
        c = V3(x, y, hz_ + .78)
        sway = .07 * math.sin(TAU * ph)
        self.body.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(sway, 4, "X") @ Matrix.Rotation(pitch, 4, "Y")
        self.head.rotation_euler = (0, head[1] - pitch * .9, head[0])
        self.head.location = (.18, 0, 1.18)
        bm = self.body.matrix_world
        for i, sy in enumerate((-1, 1)):
            t1, t2, j1, j2, foot = self.legs[i]
            H = np.array(bm @ Vector((-.05, sy * .50, -.62)))
            f, lift = step(ph + .5 * i, S, .75, .5)
            F = V3(x + f, y + sy * .55, z + lift + (foot_up if i == 0 else 0))
            K, A = ik(H, F + V3(-.05, 0, .28), self.L1, self.L2, V3(1, sy * .15, .2))
            for o, p in ((t1, (H, K)), (t2, (K, A))):
                self.rod(o, *p)
            j1.location, j2.location = K, H
            foot.location = A - V3(0, 0, .28)
            foot.rotation_euler = (0, .5 * lift, 0)
            for o in (t1, t2, j1, j2, foot):
                o.hide_render = not legs
            a1, a2, s1, s2, claw = self.arms[i]
            Sh = np.array(bm @ Vector((.05, sy * 1.0, .34)))
            sw = math.sin(TAU * ph + (0 if i else math.pi))
            tip = V3(x + 1.15 + .45 * sw, y + sy * 1.15, hz_ + .55 + .25 * sw) if hands is None or hands[i] is None else V3(*hands[i])
            E, W = ik(Sh, tip, 1.05, 1.0, V3(-.5, sy * 1., -.5))
            self.rod(a1, Sh, E)
            self.rod(a2, E, W)
            s1.location, s2.location = Sh, E
            d = (W - E) / np.linalg.norm(W - E)
            n1 = np.cross(d, V3(0, 0, 1))
            n1 /= np.linalg.norm(n1) + 1e-6
            n2 = np.cross(d, n1)
            op = .24 + .09 * math.sin(TAU * ph * 2 + i)
            for k, (p, q) in enumerate(claw):
                o_ = n1 * math.cos(TAU * k / 3 + .5) + n2 * math.sin(TAU * k / 3 + .5)
                m_ = W + d * .20 + o_ * op
                self.rod(p, W, m_)
                self.rod(q, m_, W + d * .52 + o_ * op * .35)
        self.light.location = bm @ Vector((1.35, 0, -.1))
        self.light.data.energy = 420 * (.85 + .15 * math.sin(x * 9))
        self.glow.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = eye


# ---------------------------------------------------------------- the canyon mine
def canyon():
    nx, ns = 420, 80
    x = np.linspace(-14, WALL + 26, nx)
    s = np.linspace(-1, 1, ns)
    X, S = np.meshgrid(x, s, indexing="ij")
    A = np.abs(S)
    half = np.where(S > 0, 4.4, 9.5)
    Y = np.sign(S) * np.minimum(A / .55, 1) * half + np.sign(S) * np.clip((A - .55) / .45, 0, 1) ** 1.5 * 2.2
    Z = np.clip((A - .53) / .47, 0, 1) ** .8 * 9
    P = np.stack([X, Y, Z], -1).reshape(-1, 3)
    n = dent(P, 5, .55, 4).reshape(nx, ns)
    wall = np.clip((A - .42) / .16, 0, 1)
    ledge = np.round(Z / 1.3) * 1.3
    Z = Z * .55 + ledge * .45 * wall + Z * .45 * (1 - wall) + n * (.05 + .30 * wall)
    Y = Y + np.sign(S) * n * 1.0 * wall
    f = [(i * ns + j, i * ns + j + 1, (i + 1) * ns + j + 1, (i + 1) * ns + j) for i in range(nx - 1) for j in range(ns - 1)]
    link("canyon", mesh(np.stack([X, Y, Z], -1).reshape(-1, 3), f), clay("5B4A78", .7, .55))
    rng = np.random.default_rng(4)
    rocks = []
    for k in range(5):
        me = ico(1, 3)
        co = np.array([v.co for v in me.vertices])
        co *= (1 + .22 * dent(co, 20 + k, 1.7))[:, None]
        me.vertices.foreach_set("co", co.astype("f").ravel())
        me.materials.append(clay(("6A5688", "4C4470", "7B5F86")[k % 3], .7, .8))
        rocks.append(me)
    for _ in range(170):
        far = rng.random() < .55
        r = rng.uniform(.12, .55) if far else rng.uniform(.10, .38)
        px = rng.uniform(-13, WALL + 20)
        if abs(px - WALL) < 1.5:
            continue
        link("rock", rocks[rng.integers(5)], None, (px, rng.uniform(3.3, 4.6) if far else rng.uniform(-9, -3.4), r * .3), tuple(rng.uniform(0, 6, 3)), r)
    cap, stem = clay("3FB8A8", .4), clay("EBDDC3", .6)
    for _ in range(60):                                 # teal mushrooms along the wall
        px, h, py = rng.uniform(-12, WALL + 18), rng.uniform(.25, .9), rng.uniform(3.2, 4.1)
        o = lathe([(.05 * h, 0), (.06 * h + .02, h * .8), (0, h * .8)], stem, 10)
        o.location = (px, py, 0)
        o = lathe([(0, h * .78), (.34 * h, h * .72), (.36 * h, h * .82), (.2 * h, h * 1.02), (0, h * 1.08)], cap, 18)
        o.location = (px, py, 0)
    wood, lamp = clay("8A5A34", .7), plain("FFC46B", .5, 11.)
    post = box(.30, .30, 1, wood, seed=3)
    beam = post.data
    bpy.data.objects.remove(post)
    for k, px in enumerate(np.arange(-9, WALL + 18, 6.)):  # hoists leaning over the track, each with a lantern
        if abs(px - WALL) < 2:
            continue
        link("post", beam, None, (px, 3.75, -.1), (.05, 0, 0), (1, 1, 5.0))
        link("arm", beam, None, (px, 4.0, 4.45), (1.45, 0, 0), (.8, .8, 2.9))
        link("rope", cyl(.02, .8).data, plain("3A2A20"), (px, 1.35, 4.35))
        link("lamp", ico(.17, 3), lamp, (px, 1.35, 3.85))
        for z in (3.66, 4.04):
            c = cyl(.15, .06, plain("2A2E33", .5))
            c.location = (px, 1.35, z)
        d = bpy.data.lights.new("lamp", "POINT")
        d.energy, d.shadow_soft_size, d.color = 210, .2, lin("FFB45A")[:3]
        link("lamplight", d, None, (px, 1.35, 3.5))
    star = plain("DCE6FF", .5, 3.)
    for _ in range(70):
        link("star", ico(1, 1), star, (-60, rng.uniform(-45, 45), rng.uniform(6, 42)), scale=rng.uniform(.05, .16))
    # the wall with the hole they escape through
    w = box(1.0, 26, 10, clay("6B5488", .7, .55), (0, 0, -.3), seed=8, voxel=.16, amount=.14)
    hole = cyl(1.0, 6, None, (0, 0, 1.25), (0, math.pi / 2, 0))
    boolean(w, hole)
    w.location.x = WALL
    for k in range(13):                                 # stones around the hole
        a = math.pi * (k / 12)
        link("rim", rocks[k % 5], None, (WALL + .5, 1.18 * math.cos(a), 1.2 + 1.18 * math.sin(a)), (k, k * 2, k * 3), .24 + .05 * (k % 3))


class Puffs:
    """Balls of clay dust. Each is (birth time, x, y, size, seed)."""

    def __init__(self, n=70):
        m = clay("9C86AC", .8)
        self.o = [link("puff", ico(1, 2), m) for _ in range(n)]
        self.ev = []

    def show(self, t):
        i = 0
        for b, x, y, size, seed in self.ev:
            k = (t - b) / .55
            if not 0 <= k < 1:
                continue
            rng = np.random.default_rng(seed)
            for _ in range(9 if size > .12 else 3):
                if i >= len(self.o):
                    break
                a, v, r = rng.uniform(0, TAU), rng.uniform(.4, 1.1), rng.uniform(.6, 1.2)
                o = self.o[i]
                i += 1
                R = size * 9 * v * out(k, 2)
                o.location = (x + R * math.cos(a), y + R * math.sin(a), size + size * 5 * v * k * (1.3 - k))
                o.scale = (size * r * (1 - k ** 2),) * 3
                o.hide_render = False
        for o in self.o[i:]:
            o.hide_render = True


ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--worker", type=int, nargs=2, default=(0, 1))
ap.add_argument("--at", type=float, nargs="*")
ap.add_argument("--pct", type=int, default=50)
ap.add_argument("--spp", type=int, default=2)
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
scn = reset(A.spp, pct=A.pct)
cy = scn.cycles
cy.max_bounces = cy.diffuse_bounces = cy.glossy_bounces = 1
cy.use_light_tree = True
cy.denoising_prefilter, cy.denoising_quality = "FAST", "BALANCED"
if A.worker[1] > 1:
    scn.render.threads_mode, scn.render.threads = "FIXED", 1
world("4C5FA8", .55)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE_, "..", "deep-monke", "unreal", "DeepMonkey.glb"))
new = set(bpy.data.objects) - before
src = next(o for o in new if o.name.startswith("DeepMonkey"))
Monkey.load(src)
tex = os.path.join(HERE_, "..", "deep-monke", "unreal", "T_DeepMonkey_%s.png")
M = [Monkey(src, tex % "Green"), Monkey(src, tex % "Blue"), Monkey(src, tex % "Red"), Monkey(src, tex % "Blue", .66)]
for o in new:
    bpy.data.objects.remove(o)
canyon()
logo, bot, puffs = Logo(), Stoker(), Puffs()
key = area((0, 0, 0), (1, 0, 0), 2.5, 900, "FFE2C0")
rim = area((0, 0, 0), (1, 0, 0), 2.0, 700, "7FB2FF")
cam = Cam(35, 2.8)


def lights(c, k=(-2.5, -5.5, 5.5), r=(3.5, 3.0, 5.5)):
    for o, d in ((key, k), (rim, r)):
        o.location = V3(*c) + V3(*d)
        aim(o, V3(*c) + V3(0, 0, .8))


V_, VB = 5.2, 4.6                                       # running and stomping speeds, m/s
GAL, WALK = 2.3, VB / (4 * VB / (4 * .82))              # strides per second
LANES = [(1.9, 1.15, .0), (.9, -1.35, .37), (-1.1, 1.3, .62), (-1.7, -.95, .85)]


def shake(t, hits, amp=.05):
    return sum(amp * math.exp(-8 * (t - h)) * math.sin(50 * (t - h)) for h in hits if 0 <= t - h < .6)


def frame(t):
    puffs.ev = []
    shot = [k for k, v in CUTS.items() if t >= v][-1]
    u = t - CUTS[shot]
    if shot == "A":      # quiet, then two eyes open in the dark
        see, go = .95, 1.75
        g = max(0, t - go)
        for i, (m, (px, py, yaw)) in enumerate(zip(M, [(2.3, .9, -2.0), (1.2, -1.2, .9), (-.1, 1.35, -1.2), (3.3, -.5, 2.6)])):
            d = .05 * i
            turn = ease(seg(t, see + d, see + d + .22))
            hopz = .35 * math.sin(math.pi * seg(t, see + .3 + d, see + .62 + d))
            away = ease(seg(t, go - .2 + d, go + .12 + d))
            back_ = math.pi if yaw > 0 else -math.pi
            y_ = mix(mix(yaw, back_, turn), 0, away)
            gg = max(0, g - d)
            m.pose(px + V_ * gg ** 1.35, py, hopz, y_, t * GAL + i * .3, amp=.12 * (1 - turn) + away * .95, head=(.25 * math.sin(t * 3 + i) * (1 - turn), 0),
                   squash=1 - .12 * math.sin(math.pi * seg(t, see + .6 + d, see + .8 + d)))
        s = 1 + .03 * math.sin(t * 7)
        z = 0.
        if t > see:
            s = 1 + .25 * math.sin(math.pi * seg(t, see + .1, see + .5)) - .35 * math.sin(math.pi * seg(t, go - .4, go))
            z = .55 * math.sin(math.pi * seg(t, see + .12, see + .5))
        logo.pose(1.0 + V_ * g ** 1.35, -.1, z, 0, s, .25 * seg(t, go, go + .2), 1.0 * (1 - .4 * seg(t, go, go + .4)), t * 3.2, seg(t, go, go + .15))
        eye = 16 * (.02 if t < 1.12 or 1.18 < t < 1.25 else 1)
        w = max(0, t - 1.5)
        drop = 9 * (1 - seg(t, .55, .92) ** 2)       # it falls out of the sky behind them
        land = math.exp(-5 * (t - .92)) * math.cos(12 * (t - .92)) if t > .92 else 0
        bot.pose(-6.5 + 3.4 * w, .5, .5 + WALK * w, 1.5 + 1.9 * seg(t, 1.5, 1.8), eye=eye, pitch=.15 + .35 * max(0, land), head=(-.05, .1), z=drop, hip=1.85 - .6 * max(0, land))
        puffs.ev += [(.92, -6.2, -.2, .16, 31), (.92, -6.2, 1.1, .16, 32)]
        bot.light.data.energy = 420 * seg(t, 1.1, 1.5)
        bot.fire.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .1 + 8.9 * seg(t, 1.1, 1.5)
        hits = [1.5 + (k * .5) / WALK for k in (1, 2, 3)]
        j = shake(t, hits) + shake(t, [.92], .12)
        cam.set((6.6 - .5 * u, -3.0, 1.25 + j), (-.6, .2, 1.35 + j), focus=(1.2, 0, .8), lens=32, fstop=4)
        lights((1.2, 0, 0), (3.5, -4.5, 5.5), (-1.5, 3.2, 6))
        return
    bot.fire.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 9
    if shot in "BC":
        x0 = 8. if shot == "B" else 24.
        cx = x0 + V_ * u
        for i, (m, (dx, y, p)) in enumerate(zip(M, LANES)):
            ph = t * GAL + p
            look = .9 * math.sin(math.pi * seg(t, *((4.2, 5.0) if shot == "B" else (7.0 + .5 * i, 7.7 + .5 * i)))) * (1 if y < 0 else -1)
            dx = dx + .35 * math.sin(t * 1.7 + i * 2)
            m.pose(cx + dx, y, 0, .06 * math.sin(t * 5 + i), ph, 1, head=(look, 0))
            for k in range(1, 3):
                n = math.floor(ph) - k + 1
                b = (n - p) / GAL
                puffs.ev.append((b, x0 + V_ * (b - CUTS[shot]) + dx + .6, y, .05, 1000 + n * 7 + i))
        # the logo: runs, tumbles once, runs on
        ph = t * 3.2
        tum = seg(t, 5.0, 5.55) if shot == "B" else 0
        lz = .14 * abs(math.sin(TAU * ph)) + 1.0 * 4 * tum * (1 - tum)
        s = 1 + .10 * math.cos(2 * TAU * ph) * (1 - (0 < tum < 1)) - (.4 * math.exp(-7 * (t - 5.55)) * math.cos(17 * (t - 5.55)) if shot == "B" and t > 5.55 else 0)
        lx = -.1 + .5 * math.sin(t * 1.3)
        logo.pose(cx + lx, -.05 if shot == "B" else 0, lz, TAU * ease(tum), s, .20, 0 if shot == "B" else 1.0, ph, 1 - (0 < tum < 1), 0)
        gap = mix(-7.6, -4.2, ease(seg(u, 0, 2.0))) if shot == "B" else mix(-6.6, -3.6, ease(seg(u, .2, 2.6)))
        wp = WALK * 1.1 * t
        bx = cx + gap
        grab = seg(t, 5.55, 5.85) - seg(t, 6.0, 6.3) if shot == "B" else ease(seg(u, 1.3, 1.9)) - ease(seg(u, 2.2, 2.6))
        hands = (V3(bx + 1.9, -1.0, mix(3.2, 1.3, ease(grab))) if grab > .01 else None, None)
        bot.pose(bx, .3 if shot == "B" else 0, wp, VB, hands=hands, pitch=.22 + .22 * grab, head=(0, .12 + .1 * math.sin(t * 6)))
        hits = [n / (2 * WALK * 1.1) for n in range(int(t * 2 * WALK * 1.1) - 2, int(t * 2 * WALK * 1.1) + 1)]
        for h in hits:
            puffs.ev.append((h, x0 + V_ * (h - CUTS[shot]) + gap + 1.0, -.3 if round(h * 2 * WALK * 1.1) % 2 == 0 else .8, .13, int(h * 1000)))
        j = shake(t, hits, .045)
        if shot == "B":
            cam.set((cx - .9 + .5 * u, -8.3, 1.7 + j), (cx - 1.4 + .12 * u, 0, 1.55 + j), focus=(cx, -.6, 1), lens=29, fstop=4)
            lights((cx, 0, 0))
        else:
            cam.set((cx + 6.4 - .3 * u, -1.0 + .25 * u, .75 + j), (cx - 2, .05, 1.55 + j * .5), focus=(cx + .8, 0, 1), lens=30, fstop=4)
            lights((cx, 0, 0), (4.5, -3.5, 5), (-3, 3, 6))
    elif shot == "D":    # trip, stomp, pancake, spring
        xl = 45.2
        trip = 9.75
        bv = 3.4
        S = bv / (4 * .82)
        fw = .82
        if t < trip:
            lx, z, roll, s, run = xl - V_ * (trip - t) * .55 - .6, .14 * abs(math.sin(TAU * t * 3.2)), 0, 1, 1
        elif t < STOMP:
            k = seg(t, trip, STOMP - .08)
            lx, z, roll, s, run = xl - .6 + .6 * out(k, 2), .35 * math.sin(math.pi * k), TAU * .5 * k, 1 - .15 * k, 0
        elif t < FREE:
            lx, z, roll, s, run = xl, 0, math.pi, .25 + .02 * math.sin(60 * (t - STOMP)) * math.exp(-9 * (t - STOMP)), 0
        else:
            k = seg(t, FREE + .18, 11.72)
            pop = seg(t, FREE, FREE + .18)
            lx = xl + 7.0 * k + V_ * max(0, t - 11.72)
            z = 4 * 1.9 * k * (1 - k) + (.14 * abs(math.sin(TAU * t * 3.2)) if k == 1 else 0)
            roll = math.pi + math.pi * 3 * ease(k)
            s = mix(.25, 1.35, back(pop, 2.5)) if k == 0 else 1 + .35 * abs(1 - 2 * k) ** 2 if k < 1 else 1 - .42 * math.exp(-6 * (t - 11.72)) * math.cos(17 * (t - 11.72))
            run = seg(t, 11.8, 11.95)
        logo.pose(lx, -.55 - (1.9 * math.sin(math.pi * seg(t, FREE + .18, 11.72)) if t > FREE else 0), z, roll, s, .2 * run, 0, t * 3.2, run)
        bx = xl - S + bv * (t - STOMP)
        flat = .30 if STOMP - .02 < t < STOMP + .5 / fw else 0
        bot.pose(bx, 0, fw * (t - STOMP), bv, head=(-.25 * seg(t, STOMP, STOMP + .2), .55 * ease(seg(t, STOMP - .1, STOMP + .25)) - .75 * ease(seg(t, FREE + .15, FREE + .5))), pitch=.20, foot_up=flat)
        for i, (m, (dx, y, p)) in enumerate(zip(M, LANES)):
            m.pose(xl + 1.5 + dx + V_ * (t - 9.6) * (.8 if t < STOMP else 1) - (.8 * .0), y + (1.0 if y < 0 else .6), 0, 0, t * GAL + p, 1, head=(-.8 * seg(t, 9.8, 10.1) * (1 if y > 0 else -1), 0))
        hits = [STOMP, STOMP + .5 / fw, STOMP + 1 / fw, STOMP - .5 / fw]
        for h in hits:
            puffs.ev.append((h, xl + (h - STOMP) * bv, -.55, .15, int(h * 991)))
        puffs.ev.append((11.72, xl + 7, -.55, .10, 5))
        j = shake(t, hits[1:], .04) + shake(t, [STOMP], .13)
        c = xl - .8 + 1.0 * seg(u, 0, 1) + 6.9 * ease(seg(t, FREE + .15, 12.1))
        cam.set((c + .3, -7.9, 1.55 + j), (c, 0, 1.55 + j), focus=(lx, -.55, .8), lens=30, fstop=4)
        lights((c, 0, 0))
    else:                # through the hole; the Stoker does not fit
        w0 = CUTS["E"]
        order = [.25, .55, .95, 1.25]
        ends = [(3.4, 2.1, -2.5), (2.3, -2.9, 2.2), (1.6, 3.1, -2.0), (3.9, -2.7, 2.5)]
        for m, t0, (ex, ey, yw), (_, _, p) in zip(M, order, ends, LANES):
            k = (u - t0)
            d = max(0, min(1, k / 1.15))
            px = WALL - 1.6 + (ex + 1.6) * (d * .55 + .45 * out(d, 2)) + min(0, k) * V_
            py = ey * ease(seg(px, WALL + .8, WALL + ex))
            stop = ease(seg(k, .95, 1.35))
            cheer = seg(t, 15.0, 15.2)
            m.pose(px, py, .10 * abs(math.sin(t * 11 + p * 6)) * cheer, yw * stop, t * GAL + p, 1 - stop, head=(0, 0), wave=cheer * (.95 if stop > .9 else 0),
                   squash=1 + .03 * math.sin(t * 13 + p * 9) * stop)
        # the logo is last out, squeezing through
        t0 = w0 + 1.45
        k = seg(t, t0, t0 + .75)
        lx = mix(WALL - 2.6, WALL + 2.5, k)
        sq = math.exp(-((lx - WALL) / .7) ** 2)
        pk = seg(t, 15.05, 15.25) - seg(t, 15.25, 15.45)
        hopz = .55 * math.sin(math.pi * seg(t, 15.25, 15.6))
        s = 1 - .15 * sq + (-.4 * math.exp(-6 * (t - t0 - .75)) * math.cos(16 * (t - t0 - .75)) if k == 1 else 0) - .25 * pk
        yaw = mix(.95, 1.3, ease(seg(t, t0 + .8, t0 + 1.1)))
        logo.pose(lx, 1.25 * ease(seg(lx, WALL + .8, WALL + 2.5)), .45 * math.sin(math.pi * k) + hopz, TAU * k, clamp(s, .4, 1.4), 0, yaw, 0, 0)
        # CLANG
        hit = w0 + 2.0
        b = seg(t, hit - .35, hit)
        x = mix(WALL - 4.2, WALL - .72, b * b) - .12 * math.exp(-7 * max(0, t - hit)) * abs(math.sin(24 * max(0, t - hit)))
        dim = 1 - .9 * ease(seg(t, 15.0, 15.5))
        fl = t * 9
        reach = ease(seg(t, hit + .05, hit + .3)) * (1 - .85 * ease(seg(t, 14.95, 15.35)))
        hands = (V3(WALL - 1.3, -1.9, 2.4), V3(WALL - 1.3, 1.9, 2.4))
        bot.pose(x, 0, .1, 1., hands=hands, pitch=1.42, hip=.55, legs=False, eye=14 * dim * (1 if t < 14.9 or int(t * 24) % 3 else .3),
                 head=(.30 * math.sin(fl) * reach, -.05 + .30 * (1 - dim)))
        bot.light.location = (WALL + 1.7, 0, 1.5)
        bot.light.data.energy = 160 * dim * b
        puffs.ev += [(hit, WALL + .7, -1.1, .13, 71), (hit, WALL + .7, 1.1, .13, 72), (t0 + .75, WALL + 2.5, 1.25, .08, 73)]
        j = shake(t, [hit], .16)
        cam.set((WALL + 9.6 - .35 * u, -1.5, 1.55 + j), (WALL, .1, 1.45 + j), focus=(WALL + 2.4, 0, 1), lens=36, fstop=4)
        lights((WALL + 3, 0, 0), (4.5, -4.5, 5.5), (-.8, 3.5, 6))


for f in [round(t * FPS) for t in A.at] if A.at else range(round(END * FPS))[A.worker[0]::A.worker[1]]:
    path = f"{A.out}/{f:04d}.png"
    if os.path.exists(path) and not A.at:
        continue
    t0 = time.time()
    frame(f / FPS)
    puffs.show(f / FPS)
    cy.seed = f
    scn.render.filepath = path + ".tmp.png"
    bpy.ops.render.render(write_still=True)
    os.replace(path + ".tmp.png", path)
    print("FRAME", f, round(time.time() - t0, 1), flush=True)
