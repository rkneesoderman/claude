"""A rubber Claude logo and four Deep Monkeys run from the Stoker, a furnace robot, through a warehouse.

  python chase.py OUT [--worker I N] [--at T ...] [--pct 50] [--spp 2]
  python chase.py OUT --check     measure how well planted hands grip the floor
  python chase.py OUT --steps     write footfall times to OUT/steps.json for sound.py

The monkeys are ../deep-monke/unreal/DeepMonkey.glb. Everything else is built here. Every pose is worked out from
the clock, so frames can be rendered in any order.
"""
import argparse
import json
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
    S, STANCE = .33, .56                                # half stride, share of the cycle a hand is down
    STRIDE = 2 * S * K / STANCE                         # ground covered per cycle, so planted hands never slide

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
        # wrist height that puts the lowest point of the hand exactly on the floor
        h = cls.rest[cls.W[:, 3] > .95] - V3(.61, .05, .11)
        cls.FLOOR = -(h @ cls.palm(1, V3(.15, -.85, -.45)).T)[:, 2].min()

    @staticmethod
    def palm(sx, d):
        return between(V3(sx * .8, -.1, -.6), d / np.linalg.norm(d))

    def pose(self, x, y, z, yaw=0., ph=0., amp=1., pitch=0., head=(0., 0.), squash=1., reach=None, wave=0., track=None):
        """Runs on its hands, facing +x at yaw 0. head = (turn, nod). amp 0 stands still."""
        pitch = pitch + amp * (.62 + .05 * math.sin(2 * TAU * ph))
        up = mix(.10, .055 + .035 * math.cos(2 * TAU * (ph - self.STANCE / 2)), amp)
        # shoulders swing: the reaching arm goes forward and up, the weight drops onto the planted one
        swing, sway = .34 * amp * math.cos(TAU * ph), .20 * amp * math.cos(TAU * (ph - self.STANCE / 2))
        B = rotmat("Z", -swing) @ rotmat("Y", sway) @ rotmat("X", pitch)                          # tips the chest towards -y, its front
        piv = V3(0, .04, .16)
        at = lambda p: B @ (V3(*p) - piv) + piv + V3(0, 0, up)
        R, P, Q = [B], [piv], [piv + V3(0, 0, up)]      # rotation, rest pivot, posed pivot for each part
        for sx, off in ((1, 0.), (-1, .5)):
            s0, e0, h0 = V3(sx * .16, .04, .41), V3(sx * .39, .09, .27), V3(sx * .61, .05, .11)
            S = at(s0)
            f, lift = step(ph + off, self.S, .36, self.STANCE)
            f, lift = f * amp, lift * amp
            tip = V3(sx * (.38 - .11 * amp), .0 - f - .10 * amp, self.FLOOR + lift)
            if track:                                   # on a curve: pin each hand to its own spot on the floor
                (fn, dist), u_ = track, (ph + off) % 1
                def spot(n):
                    X, Y, a = fn(dist + (self.STANCE / 2 - u_ + n) * self.STRIDE)
                    lx, ly = sx * .27 * self.K, -.10 * self.K
                    a += math.pi / 2
                    X, Y = X + lx * math.cos(a) - ly * math.sin(a) - x, Y + lx * math.sin(a) + ly * math.cos(a) - y
                    a = -(yaw + math.pi / 2)
                    return V3(X * math.cos(a) - Y * math.sin(a), X * math.sin(a) + Y * math.cos(a), 0) / self.K
                q = spot(0) if u_ < self.STANCE else mix(spot(0), spot(1), ease((u_ - self.STANCE) / (1 - self.STANCE)))
                tip = mix(tip, (q[0], q[1], self.FLOOR + lift), amp)
                tip = V3(*tip)
            if reach is not None:
                tip = V3(sx * .30, -.30, .62) + V3(0, 0, .16 * math.sin(reach * 26 + sx))
            if wave and sx > 0:
                tip = tip * (1 - wave) + wave * V3(.42 + .10 * math.sin(ph * TAU), -.1, 1.02)
            E, H = ik(S, tip, np.linalg.norm(e0 - s0), np.linalg.norm(h0 - e0), V3(sx * .8, .5, .35))
            hand = V3(sx * .15, -.85, -.45) if reach is None and not wave else H - E
            R += [between(B @ (e0 - s0), E - S) @ B, between(B @ (h0 - e0), H - E) @ B, self.palm(sx, hand)]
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
        self.now = v
        self.o.data.vertices.foreach_set("co", v.astype("f").ravel())
        self.o.data.update()
        self.o.hide_render = False

    def hide(self):
        self.o.hide_render = True


# ---------------------------------------------------------------- the logo
class Logo:
    def __init__(self):
        cu = bpy.data.curves.new("logo", "CURVE")
        cu.dimensions, cu.fill_mode = "2D", "BOTH"
        p = outline(14)
        sp = cu.splines.new("POLY")
        sp.points.add(len(p) - 1)
        for q, (a, b) in zip(sp.points, p):
            q.co = (a, b, 0, 1)
        sp.use_cyclic_u = True
        cu.extrude, cu.bevel_depth, cu.bevel_resolution = .13, .05, 5
        m = plain("C2481F", .34, coat=.35).copy()
        cu.materials.append(m)
        self.o = soften(link("logo", cu), .014, 0, 3, 4., 5)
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

    def pose(self, x, y, ph=0., v=4., hands=None, pitch=.18, head=(0., 0.), hip=None, eye=14., foot_up=0., legs=True, turn=0., z=0., dive=0.):
        """ph: walk cycle; foot 0 (nearest the side camera) lands at ph 0. hands: two world points or None."""
        self.hide(False)
        S = v / (4 * .82)                               # callers advance ph by distance / (4 S)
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
            F = F * (1 - dive) + V3(x - 2.3, y + sy * .5, .05) * dive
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


# ---------------------------------------------------------------- the warehouse
def surface(color, rough=.5, metal_=0., bump=.0, scale=4., vary=.25, kind=None, color2=None, size=(1, .3), smudge=.15):
    """Painted, cast or pressed surfaces, mapped in world space. kind: None, brick or ribs."""
    m = plain(color, rough).copy()
    nt = m.node_tree
    N, L = nt.nodes, nt.links.new
    b = N["Principled BSDF"]
    b.inputs["Metallic"].default_value = metal_
    geo = N.new("ShaderNodeNewGeometry")
    n = N.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 7
    L(geo.outputs["Position"], n.inputs["Vector"])
    big = N.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value, big.inputs["Detail"].default_value = scale * .12, 4
    L(geo.outputs["Position"], big.inputs["Vector"])
    mx = N.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    c = lin(color)
    mx.inputs[6].default_value = tuple(x * (1 - vary) for x in c[:3]) + (1,)
    mx.inputs[7].default_value = tuple(min(1, x * (1 + vary)) for x in c[:3]) + (1,)
    ad = N.new("ShaderNodeMath")
    ad.operation = "MULTIPLY_ADD"
    ad.inputs[1].default_value, ad.inputs[2].default_value = .5, 0
    L(n.outputs[0], ad.inputs[0])
    ad2 = N.new("ShaderNodeMath")
    ad2.operation = "MULTIPLY_ADD"
    ad2.inputs[1].default_value = .5
    L(big.outputs[0], ad2.inputs[0])
    L(ad.outputs[0], ad2.inputs[2])
    L(ad2.outputs[0], mx.inputs[0])
    col = mx.outputs[2]
    rr = N.new("ShaderNodeMapRange")
    rr.inputs[1].default_value, rr.inputs[2].default_value = .35, .65
    rr.inputs[3].default_value, rr.inputs[4].default_value = max(.05, rough - smudge), min(1, rough + smudge)
    L(big.outputs[0], rr.inputs[0])
    L(rr.outputs[0], b.inputs["Roughness"])
    h = n.outputs[0]
    dist = .012
    if kind == "brick":
        sep, comb = N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeCombineXYZ")
        L(geo.outputs["Position"], sep.inputs[0])
        su = N.new("ShaderNodeMath")
        L(sep.outputs[0], su.inputs[0])
        L(sep.outputs[1], su.inputs[1])
        L(su.outputs[0], comb.inputs[0])
        L(sep.outputs[2], comb.inputs[1])
        br = N.new("ShaderNodeTexBrick")
        br.inputs["Scale"].default_value = 1
        br.inputs["Brick Width"].default_value, br.inputs["Row Height"].default_value = size
        br.inputs["Mortar Size"].default_value = .012
        L(comb.outputs[0], br.inputs["Vector"])
        # two-tone paint: dark dado below 1.5 m
        gt = N.new("ShaderNodeMath")
        gt.operation = "LESS_THAN"
        gt.inputs[1].default_value = 1.5
        L(sep.outputs[2], gt.inputs[0])
        pm = N.new("ShaderNodeMix")
        pm.data_type = "RGBA"
        L(gt.outputs[0], pm.inputs[0])
        L(col, pm.inputs[6])
        pm.inputs[7].default_value = lin(color2 or color)
        col = pm.outputs[2]
        inv = N.new("ShaderNodeMath")
        inv.operation = "MULTIPLY_ADD"
        inv.inputs[1].default_value = -3
        L(br.outputs["Fac"], inv.inputs[0])
        L(h, inv.inputs[2])
        h, bump = inv.outputs[0], .7
    L(col, b.inputs["Base Color"])
    if bump:
        bp = N.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = bump, dist
        L(h, bp.inputs["Height"])
        L(bp.outputs[0], b.inputs["Normal"])
    return m


def photo(name, scale=1.):
    """One of the CC0 Poly Haven scans that Deep Monke uses."""
    m = plain("FFFFFF", .75).copy()
    N, L = m.node_tree.nodes, m.node_tree.links.new
    t, tc, mp = N.new("ShaderNodeTexImage"), N.new("ShaderNodeTexCoord"), N.new("ShaderNodeMapping")
    t.image = bpy.data.images.load(os.path.join(HERE_, "..", "deep-monke", "tex", name), check_existing=True)
    t.projection, t.projection_blend = "BOX", .1
    mp.inputs["Scale"].default_value = (scale,) * 3
    L(tc.outputs["Object"], mp.inputs[0])
    L(mp.outputs[0], t.inputs[0])
    L(t.outputs[0], N["Principled BSDF"].inputs["Base Color"])
    return m


def block(sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.02):
    """Hard-edged box standing on loc."""
    def f(B, b):
        B.ops.create_cube(b, size=1)
        for v in b.verts:
            v.co = Vector((v.co.x * sx, v.co.y * sy, (v.co.z + .5) * sz))
        if bevel:
            B.ops.bevel(b, geom=b.edges[:], offset=bevel, segments=2, affect="EDGES")
    return link("block", bm_mesh(f, False), mat, loc, rot)


def ribbed(w, h, mat, pitch=.28, depth=.06, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Corrugated sheet in the xz plane, base centred on loc."""
    xs, ys = [], []
    x = -w / 2
    while x < w / 2 - .01:
        for dx, d in ((0, 0), (.36, 0), (.5, 1), (.86, 1)):
            xs.append(min(w / 2, x + dx * pitch))
            ys.append(-d * depth)
        x += pitch
    v = [(a, b, z) for a, b in zip(xs, ys) for z in (0, h)]
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(xs) - 1)]
    return link("ribbed", mesh(v, f, False), mat, loc, rot)


def group(objs, loc, yaw=0.):
    """Move finished parts together."""
    M_ = Matrix.Translation(loc) @ Matrix.Rotation(yaw, 4, "Z")
    for o in objs:
        o.matrix_world = M_ @ Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
    return objs


BACK, NEAR, TOP, DOOR = 4.6, -10.5, 6.6, -9.5


def warehouse():
    rng = np.random.default_rng(11)
    x0, x1 = DOOR, WALL + 24
    L_, mid = x1 - x0 + 12, (x0 + x1) / 2
    paint = surface("DAD6C8", .62, scale=5, vary=.10, kind="brick", color2="155058", size=(.46, .20))
    steel, dark = surface("8E979C", .38, .85, scale=9, vary=.2), surface("2B3036", .5, .4, scale=9)
    block(L_, BACK - NEAR + 2, .4, surface("8C8F8E", .30, scale=1.6, vary=.24, bump=.12, smudge=.17), (mid, (BACK + NEAR) / 2, -.4), bevel=0)
    block(L_, .4, TOP, paint, (mid, BACK + .2, 0), bevel=0)
    block(L_, .4, TOP, paint, (mid, NEAR - .2, 0), bevel=0)
    roof = ribbed(L_, BACK - NEAR + 1, surface("6E7780", .5, .6, scale=3), .5, .10, (mid, NEAR - .3, TOP), (-math.pi / 2, 0, 0))
    roof.location.y = NEAR - .3
    # painted lanes and expansion joints
    line = surface("E8E4D6", .5, scale=14, vary=.35)
    for y in (-2.75, 2.75):
        block(L_, .11, .006, line, (mid, y, 0), bevel=0)
    for x in np.arange(-6, x1, 6.):
        block(.025, BACK - NEAR, .003, dark, (x, (BACK + NEAR) / 2, 0), bevel=0)
    # roof beams, columns, strip lights
    tube = plain("F3F7FF", .5, 9.)
    for k, x in enumerate(np.arange(-7, x1, 6.)):
        for z, h in ((TOP - .75, .12), (TOP - .22, .10)):
            block(.16, BACK - NEAR, h, dark, (x + 3, (BACK + NEAR) / 2, z), bevel=0)
        for y in np.arange(NEAR + .5, BACK, 1.1):
            o = block(.05, .05, .75, dark, (x + 3, y, TOP - .74), (.62 if int(y * 10) % 2 else -.62, 0, 0), bevel=0)
        block(.26, .30, TOP, surface("E08A2C", .45, scale=7, vary=.15), (x + 3, BACK - .16, 0))
        block(.36, .40, .05, dark, (x + 3, BACK - .16, 0))
        for y in (0., -6.):
            block(2.6, .22, .10, steel, (x, y, TOP - 1.0))
            block(2.5, .07, .03, tube, (x, y + .05, TOP - 1.03), bevel=0)
            block(2.5, .07, .03, tube, (x, y - .05, TOP - 1.03), bevel=0)
            for dx in (-1, 1):
                block(.02, .02, .8, dark, (x + dx, y, TOP - .9), bevel=0)
            d = bpy.data.lights.new("strip", "AREA")
            d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", 2.4, .3, 125, lin("F1F5FF")[:3]
            link("striplight", d, None, (x, y, TOP - 1.08))
    # stock
    card = [surface(c, .8, scale=6, vary=.12, bump=.15) for c in ("B98B5A", "A97B4C", "C79C6C")]
    tape, wood = plain("D9C79A", .35), photo("wood.webp", .7)
    boxes = [block(1, 1, 1, c, bevel=.012).data for c in card]
    tp = block(1, 1, 1, tape, bevel=0).data
    for o in [o for o in bpy.data.objects if o.data in boxes or o.data == tp]:
        bpy.data.objects.remove(o)

    def carton(x, y, z, sx, sy, sz, yaw=0.):
        a = link("carton", boxes[rng.integers(3)], None, (0, 0, 0), (0, 0, 0), (sx, sy, sz))
        b = link("tape", tp, None, (0, 0, .002), (0, 0, 0), (sx * 1.004, .06, sz * 1.004))
        return group([a, b], (x, y, z), yaw)

    def rack(x, y, w=2.8, d=1.0, yaw=0.):
        out_ = []
        blue, org = surface("2D5E8C", .4, .2, scale=8), surface("D8742A", .4, .2, scale=8)
        for sx in (-1, 1):
            for sy in (-1, 1):
                out_.append(block(.09, .07, 4.4, blue, (sx * w / 2, sy * d / 2, 0), bevel=0))
        for z in (.35, 1.75, 3.15):
            for sy in (-1, 1):
                out_.append(block(w, .05, .12, org, (0, sy * d / 2, z), bevel=0))
            out_.append(block(w, d, .03, steel, (0, 0, z + .10), bevel=0))
            px = -w / 2 + .1
            while px < w / 2 - .45:
                sx = rng.uniform(.38, .8)
                if px + sx > w / 2:
                    break
                if rng.random() < .88:
                    out_ += carton(px + sx / 2, rng.uniform(-.08, .08), z + .13, sx * .95, rng.uniform(.5, .85), rng.uniform(.35, .95), rng.normal() * .05)
                px += sx
        return group(out_, (x, y, 0), yaw)

    def container(x, y, col, w=5.2):
        m = surface(col, .42, .15, scale=3, vary=.22, bump=.1)
        o = [ribbed(w, 2.35, m, .3, .06, (0, -.85, .12)), block(w, .12, .14, m, (0, -.83, 0)), block(w, .12, .14, m, (0, -.83, 2.45)), block(w, 1.6, .06, m, (0, 0, 2.5))]
        for sx in (-1, 1):
            o.append(block(.14, .14, 2.6, m, (sx * w / 2, -.83, 0)))
            o.append(block(.06, 1.6, 2.5, m, (sx * w / 2, 0, 0)))
        return group(o, (x, y, 0))

    def crate(x, y, z, s, yaw):
        o = [block(s, s, s, wood, bevel=.01)]
        for sx in (-1, 1):
            for sy in (-1, 1):
                o.append(block(.1 * s, .1 * s, s * 1.03, wood, (sx * s * .47, sy * s * .47, -.01)))
        for z_ in (0, s * .9):
            for sy in (-1, 1):
                o.append(block(s * 1.04, .06 * s, .12 * s, wood, (0, sy * s * .51, z_)))
                o.append(block(.06 * s, s * 1.04, .12 * s, wood, (sy * s * .51, 0, z_)))
        return group(o, (x, y, z), yaw)

    def conveyor(x, y, w=6.):
        o = [block(w, .8, .05, plain("1E2124", .6), (0, 0, .78)), block(w, .06, .16, steel, (0, -.42, .70)), block(w, .06, .16, steel, (0, .42, .70))]
        for px in np.arange(-w / 2 + .3, w / 2, 1.3):
            o += [block(.07, .07, .72, steel, (px, sy * .4, 0), bevel=0) for sy in (-1, 1)]
        for px in np.arange(-w / 2 + .5, w / 2 - .3, 1.05):
            s = rng.uniform(.4, .65)
            o += carton(px, 0, .83, s, s * .9, s * rng.uniform(.6, 1), rng.normal() * .15)
        return group(o, (x, y, 0))

    def truck(x, y, yaw):
        """A small stand-up stacker: mast, forks, counterweight, roll bar."""
        body, blk = surface("7A2E8E", .35, scale=6), plain("16181B", .6)
        o = [block(1.0, .85, .62, body, (0, 0, .16), bevel=.08), block(.45, .85, .55, body, (-.42, 0, .75), bevel=.1), block(.3, .5, .08, blk, (-.02, 0, .80))]
        for sy in (-1, 1):
            o += [block(.09, .09, 2.5, blk, (.62, sy * .32, .06), bevel=0), block(1.05, .11, .05, steel, (1.18, sy * .22, .08)), block(.06, .06, 1.25, blk, (-.50, sy * .36, 1.2), bevel=0), block(.06, .06, 1.35, blk, (.42, sy * .36, .75), bevel=0)]
            for px in (-.36, .36):
                o.append(cyl(.19, .16, blk, (px, sy * .42, .19), (math.pi / 2, 0, 0), 28))
        o += [block(1.05, .85, .05, blk, (-.04, 0, 2.1)), block(.06, .7, .1, steel, (.66, 0, .5)), block(.06, .7, .1, steel, (.66, 0, 2.3))]
        return group(o, (x, y, 0), yaw)
    px = -6.
    kinds, k = ["rack", "crates", "container", "rack", "conveyor", "truck"], 0
    cols = ["A8301C", "C08A1E", "2C6440", "B9BDBB"]
    while px < x1 - 3:
        kd = kinds[k % 6]
        if abs(px - WALL) > 4:
            if kd == "rack":
                rack(px, 3.75)
            elif kd == "container":
                container(px + 1, 3.55, cols[(k // 6) % 4])
                px += 2.6
            elif kd == "crates":
                crate(px - .6, 3.7, 0, 1.15, .1)
                crate(px + .75, 3.8, 0, .95, -.2)
                crate(px - .45, 3.75, 1.17, .8, .35)
            elif kd == "conveyor":
                conveyor(px + 1.6, 3.75)
                px += 3.2
            else:
                truck(px, 3.6, -.5)
        px += 3.7
        k += 1
    for px in np.arange(-6, x1, 4.3):                   # the camera's side of the hall
        if abs(px - WALL) > 3:
            rack(px, -9.6)
    cone, band = plain("D9450F", .45), plain("F4F2EA", .4)
    for px, py in ((-3.5, 2.9), (13, 2.95), (14.2, 3.05), (27, -3.1), (28.6, 2.95), (41, 2.95), (50, 2.95), (WALL + 2.2, 4.0), (WALL + 1.6, -4.1)):
        o = [lathe([(.17, .03), (.03, .52), (0, .52)], cone, 24), lathe([(.128, .20), (.092, .32)], band, 24), block(.42, .42, .04, cone)]
        o[1].scale = (1.03, 1.03, 1)
        group(o, (px, py, 0), px)
    # end wall and the doorway the Stoker comes through
    h, w = 4.7, 2.3
    for sy, a, b in ((1, w, BACK), (-1, -NEAR, -w)):
        ya, yb = (a, b) if sy > 0 else (-a, b)
        block(.4, yb - ya, TOP, paint, (DOOR - .2, (ya + yb) / 2, 0), bevel=0)
    block(.4, 2 * w, TOP - h, paint, (DOOR - .2, 0, h), bevel=0)
    block(6, .3, TOP, dark, (DOOR - 3.4, w + 1.2, 0), bevel=0)
    block(6, .3, TOP, dark, (DOOR - 3.4, -w - 1.2, 0), bevel=0)
    block(.3, 9, TOP, dark, (DOOR - 6.5, 0, 0), bevel=0)
    for sy in (-1, 1):
        block(.12, .16, h, dark, (DOOR + .05, sy * (w + .06), 0))
    block(.5, 2 * w + .5, .5, dark, (DOOR + .15, 0, h))
    # the low hatch they escape through
    wl = block(1.0, BACK - NEAR, TOP, paint, (0, (BACK + NEAR) / 2, 0), bevel=0)
    boolean(wl, block(4, 2.2, 2.1, None, (0, 0, -.05), bevel=0))
    wl.location.x = WALL
    for sy in (-1, 1):
        block(.14, .16, 2.05, surface("E08A2C", .45, scale=7), (WALL + .52, sy * 1.17, 0))
    block(.14, 2.5, .16, surface("E08A2C", .45, scale=7), (WALL + .52, 0, 2.05))
    block(.30, 2.6, .34, dark, (WALL + .62, 0, 2.21))
    for sy in (-1, 1):                                  # stock around the exit
        for (dx, dy, s) in ((1.2, 3.9, 1.1), (1.25, 5.2, .9)):
            if sy < 0 or dy < 4:
                crate(WALL + dx, sy * dy, 0, s, dy)


class Door:
    """A steel shutter: bulges when hit, then is knocked flat."""

    def __init__(self):
        n, m = 47, 30
        Y, Z = np.meshgrid(np.linspace(-2.3, 2.3, m), np.linspace(0, 4.7, n * 3), indexing="ij")
        X = .035 * np.abs(np.sin(Z / 4.7 * n * math.pi / 2)) ** .5
        self.v = np.stack([X, Y, Z], -1).reshape(-1, 3)
        q = n * 3
        f = [(i * q + j, i * q + j + 1, (i + 1) * q + j + 1, (i + 1) * q + j) for i in range(m - 1) for j in range(q - 1)]
        self.o = link("door", mesh(self.v, f), surface("9AA3A6", .4, .7, scale=5, vary=.25))

    def pose(self, t):
        v = self.v.copy()
        g = lambda cy_, cz: np.exp(-((v[:, 1] - cy_) ** 2 + (v[:, 2] - cz) ** 2) / .8)
        b1, b2 = back(seg(t, .30, .38)), back(seg(t, .62, .70))
        v[:, 0] += .55 * b1 * g(-.5, 2.9) + .8 * b2 * g(.5, 2.3)
        a = math.pi / 2 * min(1, seg(t, .92, 1.22) ** 1.6) - .05 * abs(math.sin(22 * max(0, t - 1.22))) * math.exp(-7 * max(0, t - 1.22))
        k = seg(t, .92, 1.22)
        c, s = math.cos(a), math.sin(a)
        X, Z = v[:, 0] * c + v[:, 2] * s, -v[:, 0] * s + v[:, 2] * c
        Z = np.maximum(Z, -.0) * (1 - k) + np.maximum(Z + .06 + np.abs(v[:, 0]) * .75, .015) * k
        q_ = np.stack([X + DOOR + .02 + .4 * k, v[:, 1], Z], 1)
        self.o.data.vertices.foreach_set("co", q_.astype("f").ravel())
        self.o.data.update()


class Puffs:
    """Chips knocked out of the floor. Each burst is (birth time, x, y, size, seed)."""

    def __init__(self, n=70):
        m = surface("7E8180", .9, scale=9)
        me = ico(1, 1)
        co = np.array([v.co for v in me.vertices])
        me.vertices.foreach_set("co", (co * (1 + .3 * dent(co, 3, 2.)[:, None]) * V3(1, .7, .45)).astype("f").ravel())
        me.shade_flat()
        self.o = [link("puff", me, m) for _ in range(n)]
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
                o.location = (x + R * math.cos(a), y + R * math.sin(a), .02 + size * 14 * v * k * (1 - k))
                o.rotation_euler = (9 * k * v, 7 * k * r, a)
                o.scale = (size * .32 * r * min(1, 4 * (1 - k)),) * 3
                o.hide_render = False
        for o in self.o[i:]:
            o.hide_render = True


ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--worker", type=int, nargs=2, default=(0, 1))
ap.add_argument("--at", type=float, nargs="*")
ap.add_argument("--pct", type=int, default=50)
ap.add_argument("--spp", type=int, default=2)
ap.add_argument("--check", action="store_true")
ap.add_argument("--steps", action="store_true")
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
scn = reset(A.spp, pct=A.pct)
cy = scn.cycles
cy.max_bounces = cy.diffuse_bounces = cy.glossy_bounces = 1
cy.use_light_tree = True
cy.denoising_prefilter, cy.denoising_quality = "FAST", "BALANCED"
if A.worker[1] > 1:
    scn.render.threads_mode, scn.render.threads = "FIXED", 1
world("C9D6E6", .34)
scn.world.light_settings.distance = 6
cy.use_fast_gi, cy.fast_gi_method, cy.ao_bounces_render = True, "ADD", 1
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE_, "..", "deep-monke", "unreal", "DeepMonkey.glb"))
new = set(bpy.data.objects) - before
src = next(o for o in new if o.name.startswith("DeepMonkey"))
Monkey.load(src)
tex = os.path.join(HERE_, "..", "deep-monke", "unreal", "T_DeepMonkey_%s.png")
M = [Monkey(src, tex % "Green"), Monkey(src, tex % "Blue"), Monkey(src, tex % "Red"), Monkey(src, tex % "Blue", .66)]
for o in new:
    bpy.data.objects.remove(o)
if not (A.check or A.steps):
    warehouse()
logo, bot, puffs, door = Logo(), Stoker(), Puffs(), Door()
key = area((0, 0, 0), (1, 0, 0), 2.5, 420, "FFE6CC")
rim = area((0, 0, 0), (1, 0, 0), 2.0, 380, "A9CBFF")
cam = Cam(35, 2.8)


def lights(c, k=(-2.5, -5.5, 5.5), r=(3.5, 3.0, 5.5)):
    for o, d in ((key, k), (rim, r)):
        o.location = V3(*c) + V3(*d)
        aim(o, V3(*c) + V3(0, 0, .8))


V_ = 4.0                                                # running speed, m/s
LANES = [(1.9, 1.15, .0), (.9, -1.35, .37), (-1.1, 1.3, .62), (-1.7, -.95, .85)]


def shake(t, hits, amp=.05):
    return sum(amp * math.exp(-8 * (t - h)) * math.sin(50 * (t - h)) for h in hits if 0 <= t - h < .6)


STR, RS = Monkey.STRIDE, 1.40                           # monkey stride; robot half step (it covers 4 RS a cycle)
RV = 4 * .82 * RS                                       # the v that gives that half step
LSTR = 1.62                                             # logo stride


def bc(t):
    """Shared path for shots B and C: where the camera's point, the logo and the robot are."""
    B = t < CUTS["C"]
    u = t - CUTS["B" if B else "C"]
    cx = (8. if B else 24.) + V_ * u
    gap = mix(-7.6, -4.4, ease(seg(u, 0, 2.6))) if B else mix(-6.6, -3.8, ease(seg(u, .2, 2.6)))
    return cx, cx - .1 + .5 * math.sin(t * 1.3), cx + gap


def bx_a(t):
    w = max(0, t - 1.35)
    return DOOR - 1.6 + 2.1 * ease(seg(t, .86, 1.2)) + 3.3 * w


def monkey_bc(t, i):
    return bc(t)[0] + LANES[i][0] + .35 * math.sin(t * 1.7 + i * 2)


def escape(i, k):
    """Monkey i, k seconds after it reaches the hatch: position, heading, distance run, how stopped it is."""
    ex, ey = [(3.4, 2.1), (2.3, -2.9), (1.8, 3.0), (3.9, -2.7)][i]
    n = 60
    d = np.linspace(0, 1, n)
    # straight through the hatch, then a curve out to its place
    X = -1.6 + (ex + 1.6) * d
    q = np.clip((X - .15) / (ex - .15), 0, 1)
    Y = ey * q ** 1.8
    D = np.r_[0, np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]
    T_ = D[-1] / V_ * 1.45
    s = V_ * k if k < 0 else D[-1] * (1 - (1 - min(1, k / T_)) ** 1.45)

    def at(s):
        def p(q):
            if q < 0:
                return X[0] + q, 0.
            e = max(0, q - D[-1])                       # run straight on past the end
            return np.interp(q, D, X) + e * (X[-1] - X[-2]) / (D[-1] - D[-2]), np.interp(q, D, Y) + e * (Y[-1] - Y[-2]) / (D[-1] - D[-2])
        (xa, ya), (xb, yb) = p(s - .35), p(s + .35)
        x, y = p(s)
        return WALL + x, y, math.atan2(yb - ya, xb - xa)
    return *at(s), s, seg(k, T_ - .12, T_ + .10), at


def crossings(fn, a, b, every, start=0.):
    """Times in [a, b] when fn passes a multiple of every."""
    ts = np.arange(a, b, 1 / 480)
    n = np.floor([(fn(t) - start) / every for t in ts])
    return [float(ts[i + 1]) for i in np.nonzero(np.diff(n))[0]]


STEPS_BC = crossings(lambda t: bc(t)[2], CUTS["B"], CUTS["C"] - .01, 2 * RS) + crossings(lambda t: bc(t)[2], CUTS["C"], CUTS["D"], 2 * RS)
RSA = 1.0
STEPS_A = crossings(bx_a, 1.36, CUTS["B"], 2 * RSA, bx_a(0) + 2.1)
HANDS = []                                              # (time, monkey) of every hand landing in B and C
for i_ in range(4):
    for a_, b_ in ((CUTS["B"], CUTS["C"] - .01), (CUTS["C"], CUTS["D"])):
        HANDS += [(t_, i_) for t_ in crossings(lambda t: monkey_bc(t, i_) + LANES[i_][2] * STR, a_, b_, STR / 2)]


def frame(t):
    puffs.ev = []
    shot = [k for k, v in CUTS.items() if t >= v][-1]
    u = t - CUTS[shot]
    door.pose(t)
    fire = bot.fire.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    fire.default_value = 9
    if shot == "A":      # bang. bang. the shutter comes down
        see, go = .62, 1.62
        for i, (m, (px, py, yaw)) in enumerate(zip(M, [(2.3, .9, -2.0), (1.2, -1.3, .9), (-.3, 1.5, -1.2), (3.3, -.7, 2.6)])):
            d = .05 * i
            turn = ease(seg(t, .34 + d, .56 + d))
            jump = math.sin(math.pi * seg(t, .95 + d, 1.25 + d)) * .30
            off = ease(seg(t, go - .22 + d, go + .06 + d))
            back_ = math.pi if yaw > 0 else -math.pi
            g = max(0, t - go - d)
            run = V_ * (g * g / .8 if g < .4 else g - .2)       # accelerate, then hold speed
            m.pose(px + run, py, jump + .10 * math.sin(math.pi * off), mix(mix(yaw, back_, turn), 0, off), run / STR + .28, amp=off,
                   head=(.25 * math.sin(t * 3 + i) * (1 - turn), 0), squash=1 - .12 * math.sin(math.pi * seg(t, 1.25 + d, 1.45 + d)))
        g = max(0, t - go)
        run = V_ * (g * g / .8 if g < .4 else g - .2)
        s = 1 + .12 * math.sin(math.pi * seg(t, .32, .5)) + .25 * math.sin(math.pi * seg(t, .94, 1.3)) - .35 * math.sin(math.pi * seg(t, go - .3, go))
        z = .12 * math.sin(math.pi * seg(t, .33, .52)) + .6 * math.sin(math.pi * seg(t, .95, 1.3))
        logo.pose(1.0 + run, -.1, z, 0, s, .25 * seg(t, go, go + .2), 1.0 * (1 - .4 * seg(t, go, go + .4)), run / LSTR, seg(t, go, go + .15))
        x = bx_a(t)
        lunge = math.exp(-5 * max(0, t - 1.0)) if t > .9 else 0
        bot.pose(x, 0, (x - bx_a(0) - 2.1) / (4 * RSA) if t > 1.35 else .0, 4 * .82 * RSA * seg(t, 1.0, 1.4), eye=16 * (.02 if t < 1.05 or 1.12 < t < 1.18 else 1),
                 pitch=.15 + .35 * lunge, head=(0, .1))
        bot.light.data.energy = 300 * seg(t, .9, 1.3)
        fire.default_value = .1 + 8.9 * seg(t, .9, 1.3)
        puffs.ev += [(1.22, DOOR + 4.4, -1.2, .16, 31), (1.22, DOOR + 4.4, 1.2, .16, 32)]
        j = shake(t, STEPS_A) + shake(t, [.30, .62], .07) + shake(t, [1.22], .13)
        cam.set((6.6 - .5 * u, -3.0, 1.25 + j), (-1.2, .1, 1.45 + j), focus=(.5, 0, .9), lens=31, fstop=5)
        lights((1.2, 0, 0), (3.5, -4.5, 4.6), (-1.5, 3.0, 4.8))
        return
    if shot in "BC":
        cx, lx, bx = bc(t)
        for i, (m, (dx, y, p)) in enumerate(zip(M, LANES)):
            x = monkey_bc(t, i)
            look = .9 * math.sin(math.pi * seg(t, *((4.2, 5.0) if shot == "B" else (7.0 + .5 * i, 7.7 + .5 * i)))) * (1 if y < 0 else -1)
            m.pose(x, y, 0, 0, x / STR + p, 1, head=(look, 0))
        ph = lx / LSTR
        tum = seg(t, 5.0, 5.55) if shot == "B" else 0
        up_ = 0 < tum < 1
        lz = .10 * abs(math.sin(TAU * ph)) + 1.0 * 4 * tum * (1 - tum)
        s = 1 + .10 * math.cos(2 * TAU * ph) * (1 - up_) - (.4 * math.exp(-7 * (t - 5.55)) * math.cos(17 * (t - 5.55)) if shot == "B" and t > 5.55 else 0)
        logo.pose(lx, -.05 if shot == "B" else 0, lz, TAU * ease(tum), s, .20, 0 if shot == "B" else 1.0, ph, 1 - up_, 0)
        grab = seg(t, 5.55, 5.85) - seg(t, 6.0, 6.3) if shot == "B" else ease(seg(u, 1.3, 1.9)) - ease(seg(u, 2.2, 2.6))
        hands = (V3(bx + 1.9, -1.0, mix(3.2, 1.3, ease(grab))) if grab > .01 else None, None)
        bot.pose(bx, .3 if shot == "B" else 0, bx / (4 * RS), RV, hands=hands, pitch=.22 + .22 * grab, head=(0, .12 + .1 * math.sin(t * 6)))
        hits = [h for h in STEPS_BC if 0 <= t - h < .6 and (h >= CUTS["C"]) == (shot == "C")]
        for h in hits:
            b = bc(h)[2]
            puffs.ev.append((h, b + RS, -.3 if round(b / (2 * RS)) % 2 == 0 else .8, .13, int(h * 1000)))
        j = shake(t, hits, .045)
        if shot == "B":
            cam.set((cx - .9 + .5 * u, -8.0, 1.7 + j), (cx - 1.4 + .12 * u, 0, 1.55 + j), focus=(cx, -.6, 1), lens=28, fstop=4)
            lights((cx, 0, 0), (-2.5, -5.0, 4.6), (3.5, 2.8, 4.8))
        else:
            cam.set((cx + 6.4 - .3 * u, -1.0 + .25 * u, .75 + j), (cx - 2, .05, 1.55 + j * .5), focus=(cx + .8, 0, 1), lens=30, fstop=4)
            lights((cx, 0, 0), (4.5, -3.5, 4.6), (-3, 2.8, 4.8))
    elif shot == "D":    # trip, stomp, pancake, spring
        xl = 45.2
        trip = 9.75
        bv = 3.4
        S = bv / (4 * .82)
        fw = .82
        run_x = lambda q: xl - .6 - V_ * .55 * (trip - q)
        if t < trip:
            lx = run_x(t)
            z, roll, s, run = .10 * abs(math.sin(TAU * lx / LSTR)), 0, 1, 1
        elif t < STOMP:
            k = seg(t, trip, STOMP - .08)
            lx, z, roll, s, run = xl - .6 + .6 * out(k, 2), .35 * math.sin(math.pi * k), TAU * .5 * k, 1 - .15 * k, 0
        elif t < FREE:
            lx, z, roll, s, run = xl, 0, math.pi, .25 + .02 * math.sin(60 * (t - STOMP)) * math.exp(-9 * (t - STOMP)), 0
        else:
            k = seg(t, FREE + .18, 11.72)
            pop = seg(t, FREE, FREE + .18)
            lx = xl + 7.0 * k + V_ * max(0, t - 11.72)
            z = 4 * 1.9 * k * (1 - k) + (.10 * abs(math.sin(TAU * lx / LSTR)) if k == 1 else 0)
            roll = math.pi + math.pi * 3 * ease(k)
            s = mix(.25, 1.35, back(pop, 2.5)) if k == 0 else 1 + .35 * abs(1 - 2 * k) ** 2 if k < 1 else 1 - .42 * math.exp(-6 * (t - 11.72)) * math.cos(17 * (t - 11.72))
            run = seg(t, 11.8, 11.95)
        logo.pose(lx, -.55 - (1.9 * math.sin(math.pi * seg(t, FREE + .18, 11.72)) if t > FREE else 0), z, roll, s, .2 * run, 0, lx / LSTR, run)
        bx = xl - S + bv * (t - STOMP)
        flat = .30 if STOMP - .02 < t < STOMP + .5 / fw else 0
        bot.pose(bx, 0, fw * (t - STOMP), bv, head=(-.25 * seg(t, STOMP, STOMP + .2), .55 * ease(seg(t, STOMP - .1, STOMP + .25)) - .75 * ease(seg(t, FREE + .15, FREE + .5))), pitch=.20, foot_up=flat)
        for i, (m, (dx, y, p)) in enumerate(zip(M, LANES)):
            x = xl + 1.5 + dx + V_ * (t - 9.6)
            m.pose(x, y + (1.0 if y < 0 else .6), 0, 0, x / STR + p, 1, head=(-.8 * seg(t, 9.8, 10.1) * (1 if y > 0 else -1), 0))
        hits = [STOMP, STOMP + .5 / fw, STOMP + 1 / fw, STOMP - .5 / fw]
        for h in hits:
            puffs.ev.append((h, xl + (h - STOMP) * bv, -.55, .15, int(h * 991)))
        puffs.ev.append((11.72, xl + 7, -.55, .10, 5))
        j = shake(t, hits[1:], .04) + shake(t, [STOMP], .13)
        c = xl - .8 + 1.0 * seg(u, 0, 1) + 6.9 * ease(seg(t, FREE + .15, 12.1))
        cam.set((c + .3, -7.9, 1.55 + j), (c, 0, 1.55 + j), focus=(lx, -.55, .8), lens=29, fstop=4)
        lights((c, 0, 0), (-2.5, -5.0, 4.6), (3.5, 2.8, 4.8))
    else:                # through the hatch; the Stoker does not fit
        w0 = CUTS["E"]
        for i, (m, t0, yw) in enumerate(zip(M, [.05, .35, .65, .95], [-2.5, 2.2, -2.0, 2.5])):
            px, py, yaw, dist, stop, path_ = escape(i, u - t0)
            cheer = seg(t, 15.0, 15.2) * (stop > .99)
            spin = math.sin(math.pi * stop)             # a small hop while it turns to look back
            m.pose(px, py, .16 * spin + .12 * abs(math.sin(t * 11 + i * 2)) * cheer, mix(yaw, yw, ease(stop)), dist / STR + LANES[i][2], 1 - ease(stop),
                   wave=cheer * .95, track=(path_, dist), squash=1 + .02 * math.sin(t * 13 + i * 5) * stop)
        t0 = w0 + 1.45                                  # the logo is last out
        k = seg(t, t0, t0 + .75)
        lx = mix(WALL - 2.6, WALL + 2.5, k)
        sq = math.exp(-((lx - WALL) / .7) ** 2)
        pk = seg(t, 15.05, 15.25) - seg(t, 15.25, 15.45)
        hopz = .55 * math.sin(math.pi * seg(t, 15.25, 15.6))
        s = 1 - .15 * sq + (-.4 * math.exp(-6 * (t - t0 - .75)) * math.cos(16 * (t - t0 - .75)) if k == 1 else 0) - .25 * pk
        logo.pose(lx, 1.25 * ease(seg(lx, WALL + .8, WALL + 2.5)), .35 * math.sin(math.pi * k) + hopz, TAU * k, clamp(s, .4, 1.4), 0, mix(.95, 1.3, ease(seg(t, t0 + .8, t0 + 1.1))), 0, 0)
        hit = w0 + 2.0                                  # CLANG
        b = seg(t, hit - .35, hit)
        x = mix(WALL - 2.6, WALL - .72, b) - V_ * max(0, hit - .35 - t) - .12 * math.exp(-7 * max(0, t - hit)) * abs(math.sin(24 * max(0, t - hit)))
        dim = 1 - .9 * ease(seg(t, 15.0, 15.5))
        reach = ease(seg(t, hit + .05, hit + .3)) * (1 - .85 * ease(seg(t, 14.95, 15.35)))
        dv = ease(b)
        bot.pose(x, 0, x / (4 * RS), RV, hands=(V3(WALL - 1.3, -1.9, 2.4), V3(WALL - 1.3, 1.9, 2.4)) if t > hit - .2 else None, pitch=mix(.25, 1.42, dv), hip=mix(1.85, .35, dv), dive=dv,
                 eye=14 * dim * (1 if t < 14.9 or int(t * 24) % 3 else .3), head=(.30 * math.sin(t * 9) * reach, -.05 + .30 * (1 - dim)))
        if t >= hit - .2:
            bot.light.location = (WALL + 1.7, 0, 1.3)
            bot.light.data.energy = 90 * dim * b
        puffs.ev += [(hit, WALL + .7, -1.1, .15, 71), (hit, WALL + .7, 1.1, .15, 72)]
        j = shake(t, [hit], .16)
        cam.set((WALL + 9.6 - .35 * u, -1.5, 1.55 + j), (WALL, .1, 1.45 + j), focus=(WALL + 2.4, 0, 1), lens=36, fstop=4)
        lights((WALL + 3, 0, 0), (4.5, -4.5, 4.6), (-.8, 3.0, 4.8))


if A.steps:
    json.dump(dict(robot=STEPS_A + STEPS_BC, hands=HANDS), open(f"{A.out}/steps.json", "w"))
    sys.exit()
if A.check:                                             # follow each palm while it should be planted
    pal = [np.nonzero(Monkey.W[:, c] > .95)[0] for c in (3, 6)]
    pal = [p[np.argsort(Monkey.rest[p, 2])[:60]] for p in pal]
    for name, a, b in (("A run", 1.95, 2.88), ("B", 2.92, 6.28), ("C", 6.32, 8.98), ("D", 9.02, 11.0), ("E run", 12.25, 13.7)):
        gapz, low, slip, none = [], [], [], 0
        prev = None
        T_ = np.arange(a, b, 1 / 48)
        for t in T_:
            frame(t)
            cur = []
            for m in M:
                hs = [m.now[p] for p in pal]
                lo = [h[:, 2].min() for h in hs]
                gapz.append(min(lo))
                low.append(m.now[:, 2].min())
                cur.append([(h.mean(0), l) for h, l in zip(hs, lo)])
            if prev:
                for p, c in zip(prev, cur):
                    slip += [np.hypot(*(y[0] - x[0])[:2]) * 48 for x, y in zip(p, c) if x[1] < .004 and y[1] < .004]
            prev = cur
        print(f"CHECK {name}: worst gap under the lower hand {max(gapz) * 100:.1f} cm, deepest point {min(low) * 100:.1f} cm, planted-hand slide median {np.median(slip):.2f} max {np.max(slip):.2f} m/s")
    sys.exit()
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
