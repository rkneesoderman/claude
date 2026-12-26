"""Clay kit: materials, set, props and the lump. Everything is generated here; there are no assets
apart from the caption font."""
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts", "Bricolage-800.ttf")

# ---------------------------------------------------------------- palette (linear-ish sRGB hex)
HEX = dict(
    terracotta="C8623F", cream="EBDDC3", ink="20242B", white="F4EFE6", mustard="D99A2B",
    teal="2C6E6B", cobalt="2F4F9E", pink="E0A597", moss="6F7F3A", slate="7C8794", brick="8E3A26",
    night="1C2540", sky="8FB3C4", sand="CDB48E",
)


def lin(h):
    h = HEX.get(h, h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


# ---------------------------------------------------------------- easing
def clamp(x, a=0., b=1.):
    return max(a, min(b, x))


def seg(t, a, b):
    return clamp((t - a) / (b - a)) if b != a else float(t >= a)


def ease(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def out(x, p=3):
    return 1 - (1 - clamp(x)) ** p


def back(x, s=1.9):
    x = clamp(x) - 1
    return 1 + (s + 1) * x ** 3 + s * x * x


def mix(a, b, x):
    if isinstance(a, (tuple, list, Vector)):
        return tuple(p + (q - p) * x for p, q in zip(a, b))
    return a + (b - a) * x


def keys(t, ks, e=ease):
    """Piecewise eased interpolation of [(time, value), ...]."""
    if t <= ks[0][0]:
        return ks[0][1]
    for (a, va), (b, vb) in zip(ks, ks[1:]):
        if t < b:
            return mix(va, vb, e((t - a) / (b - a)))
    return ks[-1][1]


# ---------------------------------------------------------------- noise used to dent meshes
def dent(co, seed, freq=2.2, octaves=3):
    rng = np.random.default_rng(seed)
    n = np.zeros(len(co))
    amp = 1.
    for o in range(octaves):
        for _ in range(5):
            d = rng.normal(size=3)
            d *= freq * (1.9 ** o) / np.linalg.norm(d)
            n += amp * np.sin(co @ d + rng.uniform(0, 6.28)) / 5
        amp *= .5
    return n


# ---------------------------------------------------------------- scene
def reset(samples=20, res=(1920, 1080), pct=100):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = .04
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.max_bounces = 4
    c.diffuse_bounces = 2
    c.glossy_bounces = 2
    c.transmission_bounces = 0
    c.volume_bounces = 0
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = res
    s.render.resolution_percentage = pct
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.world = bpy.data.worlds.new("w")
    MATS.clear()
    return s


def world(color, strength):
    w = bpy.context.scene.world
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background") or w.node_tree.nodes.new("ShaderNodeBackground")
    o = w.node_tree.nodes.get("World Output") or w.node_tree.nodes.new("ShaderNodeOutputWorld")
    w.node_tree.links.new(bg.outputs[0], o.inputs[0])
    bg.inputs[0].default_value = lin(color)
    bg.inputs[1].default_value = strength


MATS = {}


def clay(color, rough=.52, scale=1., prints=1.):
    """Plasticine: soft sheen, thumb dents, and patches of fingerprint ridges."""
    key = (color, rough, scale, prints)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new("clay_" + color)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links.new
    b = N["Principled BSDF"]
    base = lin(color)
    tc = N.new("ShaderNodeTexCoord")
    info = N.new("ShaderNodeObjectInfo")
    off = N.new("ShaderNodeVectorMath")
    off.operation = "MULTIPLY_ADD"
    off.inputs[1].default_value = (scale,) * 3
    L(tc.outputs["Object"], off.inputs[0])
    r = N.new("ShaderNodeVectorMath")
    r.operation = "SCALE"
    r.inputs[0].default_value = (37, 91, 53)
    L(info.outputs["Random"], r.inputs["Scale"])
    L(r.outputs[0], off.inputs[2])
    # each voronoi cell is one touch: rings around the cell centre make the ridges
    vor = N.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 3.1
    warp = N.new("ShaderNodeTexNoise")
    warp.inputs["Scale"].default_value = 3.
    L(off.outputs[0], warp.inputs["Vector"])
    add = N.new("ShaderNodeVectorMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = (.16,) * 3
    L(warp.outputs["Color"], add.inputs[0])
    L(off.outputs[0], add.inputs[2])
    L(add.outputs[0], vor.inputs["Vector"])
    ring = N.new("ShaderNodeMath")
    ring.operation = "MULTIPLY"
    ring.inputs[1].default_value = 95
    L(vor.outputs["Distance"], ring.inputs[0])
    sn = N.new("ShaderNodeMath")
    sn.operation = "SINE"
    L(ring.outputs[0], sn.inputs[0])
    sep = N.new("ShaderNodeSeparateColor")
    L(vor.outputs["Color"], sep.inputs[0])
    mask = N.new("ShaderNodeMapRange")
    mask.inputs[1].default_value = .5
    mask.inputs[2].default_value = .62
    L(sep.outputs[0], mask.inputs[0])
    pr = N.new("ShaderNodeMath")
    pr.operation = "MULTIPLY"
    L(sn.outputs[0], pr.inputs[0])
    L(mask.outputs[0], pr.inputs[1])
    dents = N.new("ShaderNodeTexNoise")
    dents.inputs["Scale"].default_value = 5.5
    dents.inputs["Detail"].default_value = 3
    L(off.outputs[0], dents.inputs["Vector"])
    b1 = N.new("ShaderNodeBump")
    b1.inputs["Strength"].default_value = .55
    b1.inputs["Distance"].default_value = .07
    L(dents.outputs[0], b1.inputs["Height"])
    b2 = N.new("ShaderNodeBump")
    b2.inputs["Strength"].default_value = .2 * prints
    b2.inputs["Distance"].default_value = .006
    L(pr.outputs[0], b2.inputs["Height"])
    L(b1.outputs[0], b2.inputs["Normal"])
    L(b2.outputs[0], b.inputs["Normal"])
    # slightly uneven pigment
    cr = N.new("ShaderNodeMix")
    cr.data_type = "RGBA"
    cr.inputs[6].default_value = tuple(x * .78 for x in base[:3]) + (1,)
    cr.inputs[7].default_value = tuple(min(1, x * 1.14) for x in base[:3]) + (1,)
    L(dents.outputs[0], cr.inputs[0])
    L(cr.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = .4
    MATS[key] = m
    return m


def plain(color, rough=.8, emit=0., coat=0.):
    key = ("plain", color, rough, emit, coat)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new("plain")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Emission Color"].default_value = lin(color)
    if emit:
        b.inputs["Emission Color"].default_value = lin(color)
        b.inputs["Emission Strength"].default_value = emit
    MATS[key] = m
    return m


def link(name, data, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.):
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if mat:
        data.materials.clear()
        data.materials.append(mat)
    return o


def mesh(verts, faces, smooth=True):
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if smooth:
        me.shade_smooth()
    return me


def bm_mesh(fn, smooth=True):
    import bmesh
    bm = bmesh.new()
    fn(bmesh, bm)
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
    return me


def ico(r=1., sub=4):
    return bm_mesh(lambda B, b: B.ops.create_icosphere(b, subdivisions=sub, radius=r))


def soften(o, voxel=.03, amount=.012, seed=0, freq=3., smooth=4):
    """Turn a hard object into something thumbed into shape: remesh, smooth, dent."""
    o.data = o.data.copy() if o.data.users > 1 else o.data
    for kind, props in (("REMESH", dict(mode="VOXEL", voxel_size=voxel, use_smooth_shade=True)),
                        ("SMOOTH", dict(factor=.5, iterations=smooth))):
        m = o.modifiers.new(kind, kind)
        for k, v in props.items():
            setattr(m, k, v)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    mats = list(o.data.materials)
    if o.type == "MESH":
        o.data = me
    else:
        n = link(o.name, me, None, o.location, o.rotation_euler, tuple(o.scale))
        bpy.data.objects.remove(o)
        o = n
    me.materials.clear()
    for m in mats:
        me.materials.append(m)
    co = np.empty(len(me.vertices) * 3, "f")
    no = np.empty(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", co)
    me.vertices.foreach_get("normal", no)
    co, no = co.reshape(-1, 3), no.reshape(-1, 3)
    co = co + no * (dent(co, seed, freq) * amount)[:, None]
    me.vertices.foreach_set("co", co.astype("f").ravel())
    me.shade_smooth()
    me.update()
    return o


def text(s, size=1., depth=.13, mat=None, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), voxel=None,
         seed=1, align="CENTER", bevel=.022, track=1.1):
    cu = bpy.data.curves.new("t", "FONT")
    cu.body = s
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.size = size
    cu.extrude = depth * size
    cu.bevel_depth = bevel * size
    cu.bevel_resolution = 2
    cu.align_x = align
    cu.space_character = track
    cu.offset = -.012 * size
    if mat:
        cu.materials.append(mat)
    o = link("t_" + s, cu, None, loc, rot)
    return soften(o, voxel or .013 * size, .010 * size, seed, 4 / size, 3)


def box(sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), seed=0, voxel=None, amount=None):
    """Clay slab whose origin is the centre of its base."""
    def f(B, b):
        B.ops.create_cube(b, size=1)
        for v in b.verts:
            v.co = Vector((v.co.x * sx, v.co.y * sy, (v.co.z + .5) * sz))
    o = link("box", bm_mesh(f), mat, loc, rot)
    m = min(sx, sy, sz)
    return soften(o, voxel or max(m / 9, .014), amount if amount is not None else m * .05, seed, 2.2 / max(m, .3), 5)


def boolean(o, cutter, op="DIFFERENCE"):
    m = o.modifiers.new("b", "BOOLEAN")
    m.operation = op
    m.object = cutter
    m.solver = "EXACT"
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me
    bpy.data.objects.remove(cutter)
    return o


def cyl(r, h, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), n=64):
    def f(B, b):
        B.ops.create_cone(b, cap_ends=True, segments=n, radius1=r, radius2=r, depth=h)
    return link("cyl", bm_mesh(f, False), mat, loc, rot)


def cyc(color, w=40, back_y=7, h=16, front=-14, mat=None, R=3.):
    """Seamless paper sweep."""
    pts = [(front, 0)]
    for i in range(17):
        a = i / 16 * math.pi / 2
        pts.append((back_y - R + R * math.sin(a), R - R * math.cos(a)))
    pts.append((back_y, h))
    v = [(x, y, z) for y, z in pts for x in (-w / 2, w / 2)]
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]
    return link("cyc", mesh(v, f), mat or paper(color))


def paper(color):
    key = ("paper", color)
    if key in MATS:
        return MATS[key]
    m = plain(color, .85).copy()
    nt = m.node_tree
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 60
    n.inputs["Detail"].default_value = 4
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = .12
    b.inputs["Distance"].default_value = .02
    nt.links.new(n.outputs[0], b.inputs["Height"])
    nt.links.new(b.outputs[0], nt.nodes["Principled BSDF"].inputs["Normal"])
    MATS[key] = m
    return m


def area(loc, target, size, power, color="FFFFFF", spread=math.pi):
    d = bpy.data.lights.new("a", "AREA")
    d.size = size
    d.energy = power
    d.color = lin(color)[:3]
    d.spread = spread
    o = link("light", d, None, loc)
    aim(o, target)
    return o


def aim(o, target):
    d = Vector(target) - Vector(o.location)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


class Cam:
    def __init__(self, lens=60, fstop=1.4):
        d = bpy.data.cameras.new("c")
        d.lens = lens
        d.dof.use_dof = True
        d.dof.aperture_fstop = fstop
        d.dof.aperture_blades = 7
        self.o = link("cam", d)
        self.d = d
        bpy.context.scene.camera = self.o

    def set(self, loc, target, focus=None, lens=None, roll=0., fstop=None):
        self.o.location = loc
        aim(self.o, target)
        if roll:
            self.o.rotation_euler = (self.o.rotation_euler.to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
        f = Vector(focus if focus is not None else target)
        self.d.dof.focus_distance = (f - Vector(loc)).length
        if lens:
            self.d.lens = lens
        if fstop:
            self.d.dof.aperture_fstop = fstop


# ---------------------------------------------------------------- the lump
class Lump:
    """A ball of terracotta with two eyes, two hands, and opinions."""

    def __init__(self, color="terracotta", sub=5):
        me = ico(1, sub)
        co = np.empty(len(me.vertices) * 3, "f")
        me.vertices.foreach_get("co", co)
        self.base = co.reshape(-1, 3).astype("d").copy()
        self.mat = clay(color, scale=1.3)
        self.root = link("lump_root", None)
        self.body = link("lump", me, self.mat)
        self.body.parent = self.root
        self.eyes, self.pupils, self.glints, self.lids, self.hands, self.folds = [], [], [], [], [], []
        lid_me = bm_mesh(self._hemi)
        am = ico(1, 4)
        self.arm = np.array([v.co for v in am.vertices], 'd')
        for i in range(2):
            e = link("eye", ico(1, 3), plain("white", .3, coat=.4))
            p = link("pupil", ico(1, 3), plain("ink", .2, coat=.6))
            g = link("glint", ico(1, 2), plain("FFFFFF", .3, 1.))
            li = link("lid", lid_me.copy(), clay(color, scale=.22, prints=0))
            h = link("hand", ico(1, 4), clay(color, scale=.22, prints=0))
            fo = link("fold", bm_mesh(self._crease), plain("5A2415", .7))
            self.folds.append(fo)
            for o in (e, p, g, li, h, fo):
                o.parent = self.root
            self.eyes.append(e)
            self.pupils.append(p)
            self.glints.append(g)
            self.lids.append(li)
            self.hands.append(h)
        self.pose()

    @staticmethod
    def _hemi(B, b):
        B.ops.create_uvsphere(b, u_segments=28, v_segments=20, radius=1)
        B.ops.delete(b, geom=[v for v in b.verts if v.co.z < -.05], context="VERTS")

    @staticmethod
    def _crease(B, b):
        """The line where a shut lid meets the cheek: a thin roll along the front of a unit sphere."""
        rows = []
        for i in range(19):
            x = -.86 + 1.72 * i / 18
            z = -.12 - .40 * (1 - (x / .86) ** 2)
            c = Vector((x, -math.sqrt(max(0, 1 - x * x - z * z)), z))
            r = .085 * (1 - .8 * abs(x / .86) ** 3)
            rows.append([b.verts.new(c + Vector((0, -r * math.cos(a), r * math.sin(a)))) for a in np.linspace(0, 2 * math.pi, 8, False)])
        for p, q in zip(rows, rows[1:]):
            for j in range(8):
                b.faces.new((p[j], q[j], q[(j + 1) % 8], p[(j + 1) % 8]))

    def _shape(self, p, squash, lean, twist, raw, seed):
        """Unit sphere -> body, z from 0. raw=1 is an unformed lump."""
        p = np.asarray(p, "d")
        z = p[:, 2]
        # gumdrop: heavy base, narrower top
        w = .56 * (1 - .16 * z - .05 * z * z)
        q = np.stack([p[:, 0] * w, p[:, 1] * w * .93, np.maximum(np.where(z < 0, z * .40, z * .66), -.27 - .015 * (1 + z)) + .29], 1)
        if raw > 0:
            r = p * np.array([.72, .62, .40]) * (1 + .16 * dent(p, 77, 2.4)[:, None])
            r[:, 2] = np.maximum(r[:, 2], -.33) + .33
            q = q * (1 - raw) + r * raw
        k = 1 / math.sqrt(squash)
        q *= np.array([k, k, squash])
        n = dent(p, seed, 2.6)
        q += p * (n * .011)[:, None]
        h = q[:, 2]
        q[:, 0] += lean[0] * h * h
        q[:, 1] += lean[1] * h * h
        if twist:
            a = twist * h
            c, s = np.cos(a), np.sin(a)
            q[:, 0], q[:, 1] = q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c
        return q

    def _arm(self, h, L):
        """Rolled-clay arm: a tapered capsule of length L (0 = plain nub), thicker at the hand."""
        p = self.arm.copy()
        if L:
            t = np.clip(p[:, 2] * 3, -1, 1) * .5 + .5
            r = .072 + .036 * t ** 2
            p = np.stack([p[:, 0] * r, p[:, 1] * r, p[:, 2] * r + (t - .5) * L + .05 * L * p[:, 0] * 0], 1)
            p[:, 0] += .10 * L * (1 - (2 * t - 1) ** 2)
            h.scale = (1, 1, 1)
        h.data.vertices.foreach_set("co", p.astype("f").ravel())
        h.data.update()

    def pose(self, loc=(0, 0, 0), yaw=0., squash=1., lean=(0, 0), twist=0., look=(0, 0), lid=.0,
             lids=None, eye=1., raw=0., hands=None, seed=0, scale=1., tilt=0., wide=0.):
        """look: gaze (-1..1). lid: 0 open .. 1 shut. eye: eye size 0..1. hands: two local points or None."""
        self.root.location = loc
        self.root.rotation_euler = (0, tilt, yaw)
        self.root.scale = (scale,) * 3
        me = self.body.data
        q = self._shape(self.base, squash, lean, twist, raw, 100 + seed % 7)
        me.vertices.foreach_set("co", q.astype("f").ravel())
        me.update()
        lids = lids or (lid, lid)
        for i, sx in enumerate((-1, 1)):
            r = max(.001, .135 * eye * (1 + wide * .25))
            d = Vector((sx * .36 + look[0] * .07, -.86, .42 + look[1] * .07)).normalized()
            c = Vector(self._shape([tuple(d)], squash, lean, twist, raw, 100)[0]) + Vector((0, .035, 0))
            g = Vector((look[0] * .62, -1, look[1] * .55)).normalized()
            ey = self.eyes[i]
            ey.location = c
            ey.scale = (r,) * 3
            pu = self.pupils[i]
            pr = r * (.56 - .14 * wide)
            pu.location = c + g * r * .66
            pu.scale = (pr, pr, pr)
            pu.rotation_euler = (0, 0, 0)
            gl = self.glints[i]
            gl.location = c + (g * 1.1 + Vector((-.24, 0, .26))).normalized() * r * 1.17
            gl.scale = (r * .12,) * 3
            li = self.lids[i]
            li.location = c
            shut = lids[i] > .8
            li.scale = (r * 1.13, r * 1.13, r * 1.13)
            if shut:  # hemisphere now faces forward, so its z is depth: press it flat
                li.scale = (r * 1.05, r * .92, r * .5)
            fo = self.folds[i]
            fo.location = c
            fo.scale = (r * 1.0, r * .66, r * .92)
            fo.hide_render = eye < .05 or not shut
            # hemisphere pole points back-up when open and forward-down when shut
            li.rotation_euler = (mix(-1.1, 1.5, lids[i]), 0, sx * .10)
            ey.hide_render = eye < .05 or shut
            li.hide_render = eye < .05
            for o in (pu, gl):
                o.hide_render = eye < .05 or lids[i] > .8
            h = self.hands[i]
            sh = Vector(self._shape([(sx * .93, -.2, -.05)], squash, lean, twist, raw, 100)[0])
            if hands and hands[i] is not None:
                tip = Vector(hands[i])
                v = tip - sh
                L = v.length
                h.location = sh + v * .5
                h.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
                self._arm(h, L)
            else:
                self._arm(h, 0)
                h.location = sh + Vector((sx * .03, -.03, -.06))
                h.rotation_euler = (0, sx * -.35, 0)
                h.scale = (.09, .10, .15)
            h.hide_render = raw > .6


def hop(t, a, b, p0, p1, height=.6):
    """Position, squash for a hop from p0 to p1 between times a and b with anticipation and landing."""
    d = b - a
    x = seg(t, a, b)
    p = mix(p0, p1, x)
    z = 4 * height * x * (1 - x)
    if t < a:
        s = 1 - .24 * ease(seg(t, a - .22, a - .02))
    elif t < b:
        s = 1 + .22 * abs(math.cos(math.pi * x)) ** 1.0
    else:
        k = t - b
        s = 1 - .28 * math.exp(-7 * k) * math.cos(20 * k)
    del d
    return (p[0], p[1], p[2] + z), s


def blink(t, times, dur=.17):
    return max([1. if abs(t - b) < dur / 2 else 0. for b in times] + [0.])
