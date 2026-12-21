"""Sculpts a sitting Japanese macaque (snow monkey) entirely in code and writes snow_monkey.glb.

Every form is a signed-distance primitive, smooth-blended, meshed with marching cubes, then
covered in fur strands that follow a flow field.  y is up, +z is where the monkey looks.
Needs: numpy scipy scikit-image fast-simplification.   Run: python build_snow_monkey.py [out.glb]
"""
import json, struct, sys
import numpy as np
from scipy.ndimage import map_coordinates, zoom
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import fast_simplification

rng = np.random.default_rng(7)
A = lambda *v: np.array(v, np.float32)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
lin = lambda c: np.asarray(c, np.float32) ** 2.2          # sRGB -> linear
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t

_lat = rng.random((32, 32, 32)).astype(np.float32)
def noise(p, f):                                          # smooth value noise, -1..1
    q = p * f + 100.0; i = np.floor(q); t = q - i
    q = i + t * t * (3 - 2 * t)
    return map_coordinates(_lat, (q % 32).T, order=1, mode="grid-wrap") * 2 - 1
def fbm(p, f, o=4): return sum(noise(p + 7.3 * i, f * 2 ** i) * .5 ** i for i in range(o))

# ---------------------------------------------------------------- distance primitives
def ell(c, r):
    c, r = A(*c), A(*r)
    def f(p):
        q = p - c
        k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return f
def cap(a, b, ra, rb):
    a, b = A(*a), A(*b); ba = b - a; L = float(ba @ ba) + 1e-9
    def f(p):
        t = np.clip((p - a) @ ba / L, 0, 1)
        return np.linalg.norm(p - a - t[:, None] * ba, axis=1) - (ra + (rb - ra) * t)
    return f
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)

# ---------------------------------------------------------------- body
# each entry: (sdf, blend, fur flow, fur length, kind)
P = []
def add(f, k, flow, length, kind="fur"): P.append((f, k, unit(A(*flow)), length, kind))

def hand(w, f, u, side, scale=1., curl=(.35, .5, .5), palm=.062, spread=.16, fl=(.036, .026, .02), foot=False):
    """w wrist, f pointing direction, u back of the hand, side +1/-1 = which way the thumb goes."""
    f = unit(A(*f)); u = A(*u); u = unit(u - f * (u @ f)); s = np.cross(u, f) * side
    w = A(*w); S = scale
    mid = w + f * palm * .55 * S
    for o in (-.6, 0, .6):
        add(cap(w + s * o * .014 * S, w + f * palm * S + s * o * .036 * S, .015 * S, .0135 * S), .014, f, .012, "skin")
    for i, o in enumerate((1.5, .5, -.5, -1.5)):
        L = (.92, 1.05, 1., .82)[i]
        b = w + f * palm * S + s * o * .0145 * S
        a = 0.
        for j in range(3):
            a += curl[j]
            d = unit(f * np.cos(a) - u * np.sin(a) + s * o * spread * (1 - j * .35))
            e = b + d * fl[j] * L * S
            add(cap(b, e, (.0098 - .001 * j) * S, (.0092 - .0011 * j) * S), .004, f, 0, "skin")
            b = e
        up = unit(u * np.cos(a) + f * np.sin(a))
        add(ell(b + up * .0045 * S + d * .001, A(.0052, .0052, .0052) * S), .001, f, 0, "nail")
    tb = w + f * palm * (.42 if foot else .3) * S + s * .018 * S
    td = unit(f * .75 + s * .8 - u * .25)
    m = tb + td * .032 * S; e = m + unit(td + f * .5 - u * .3) * .024 * S
    add(cap(tb, m, .013 * S, .0105 * S), .01, f, 0, "skin")
    add(cap(m, e, .0102 * S, .0085 * S), .004, f, 0, "skin")
    add(ell(e + u * .005 * S, A(.0055, .005, .0055) * S), .001, f, 0, "nail")

DOWN = (0, -1, -.12)
add(ell((0, .165, -.10), (.185, .165, .175)), .08, DOWN, .062)
add(ell((0, .33, -.075), (.172, .20, .16)), .10, DOWN, .066)
add(ell((0, .50, -.045), (.15, .16, .128)), .10, DOWN, .070)
add(cap((0, .58, -.03), (0, .72, .05), .105, .088), .08, DOWN, .070)
add(cap((0, .10, -.25), (.02, .055, -.33), .035, .022), .03, (0, -.3, -1), .045)      # stub tail
for s in (-1, 1):
    add(ell((s * .125, .565, -.03), (.078, .08, .08)), .07, (s * .5, -1, 0), .072)
    hip, knee, ank = (s * .115, .135, -.02), (s * .195, .385, .215), (s * .165, .055, .215)
    kd = np.subtract(knee, hip); sd = np.subtract(ank, knee)
    add(cap(hip, knee, .100, .062), .06, kd * .6 + A(0, -.18, 0), .056)
    add(cap(knee, ank, .058, .033), .035, sd, .046)
    add(ell(np.add(knee, (0, -.09, -.022)), (.047, .085, .05)), .04, sd, .046)          # calf
    add(cap(ank, (s * .167, .026, .185), .032, .022), .025, (0, -.5, 1), .02, "skin")   # heel
    hand((s * .168, .024, .232), (s * .16, -.045, 1), (0, 1, 0), 1. if s < 0 else -1., 1.18,
         curl=(.0, .10, .16), palm=.085, fl=(.027, .021, .016), foot=True)
# arms: his left (x>0) dangles off the knee, his right is planted on the other knee
for s, elb, wri, f, u, curl in (
    (1, (.275, .405, .035), (.168, .478, .262), (-.32, -.72, .62), (.1, .62, .78), (.22, .42, .45)),
    (-1, (-.292, .395, .01), (-.205, .474, .215), (.05, -.42, .9), (0, .9, .42), (.42, .42, .3))):
    sh = (s * .165, .565, -.02)
    ud, fd = np.subtract(elb, sh), np.subtract(wri, elb)
    add(cap(sh, elb, .066, .049), .05, ud, .066)
    add(cap(elb, wri, .050, .027), .03, fd + A(0, -.06, 0), .054)
    hand(wri, f, u, 1. if s < 0 else -1., 1.08, curl=curl)

def body(p):
    d = np.full(len(p), 9., np.float32)
    for f, k, *_ in P:
        g = f(p); d = smin(d, g, k)
    return d

# ---------------------------------------------------------------- head (own local frame)
yaw, pitch, roll = np.radians((10, 5, -4))
Ry = np.array([[np.cos(yaw), 0, np.sin(yaw)], [0, 1, 0], [-np.sin(yaw), 0, np.cos(yaw)]])
Rx = np.array([[1, 0, 0], [0, np.cos(pitch), -np.sin(pitch)], [0, np.sin(pitch), np.cos(pitch)]])
Rz = np.array([[np.cos(roll), -np.sin(roll), 0], [np.sin(roll), np.cos(roll), 0], [0, 0, 1]])
HR = (Ry @ Rx @ Rz).astype(np.float32); HC = A(0, .755, .092)
to_w = lambda p: p @ HR.T + HC
to_h = lambda p: (p - HC) @ HR

EYE, ER = A(.0262, .0120, .0880), .0165
def head(p):
    x, y, z = p.T; ax = np.abs(x); q = np.stack([ax, y, z], 1)      # mirrored
    d = ell((0, .032, -.022), (.106, .100, .118))(p)
    d = smin(d, ell((0, -.012, .045), (.080, .088, .060))(p), .05)
    d = smin(d, cap((0, -.05, -.03), (0, -.13, -.06), .085, .09)(p), .05)
    d = smin(d, cap((0, .036, .102), (.050, .035, .082), .0135, .0135)(q), .018)          # brow ridge
    d = smin(d, ell((.047, -.018, .076), (.024, .024, .022))(q), .028)                   # cheekbones
    d = smin(d, ell((0, -.050, .106), (.041, .036, .062))(p), .034)                      # muzzle
    d = smin(d, ell((.016, -.058, .140), (.021, .021, .025))(q), .02)                    # lip pads
    d = smin(d, ell((0, -.083, .113), (.026, .018, .036))(p), .02)                       # chin
    d = smin(d, cap((0, .028, .106), (0, -.024, .156), .0090, .0105)(p), .018)           # nose bridge
    d = smin(d, ell((0, -.0300, .1620), (.0095, .0085, .0085))(p), .009)
    d = smin(d, ell((.0095, -.0320, .1580), (.0068, .0066, .0085))(q), .006)             # wings
    # sockets, then lids wrapped round the eyeball
    d = smax(d, -ell(EYE + A(.001, -.0005, .021), (.0185, .0145, .0155))(q), .014)
    e = q - EYE; u, v = e[:, 0], e[:, 1] - .10 * e[:, 0]
    r = np.linalg.norm(e, axis=1)
    t = np.clip(np.abs(u) / .0148, 0, 1)
    open_ = np.where(v > 0, .0060, .0072) * (1 - t ** 2.3)                               # almond opening
    lid = np.maximum(r - (ER + .0026), open_ - np.abs(v))
    lid = np.where(e[:, 2] > -.002, lid, r - (ER + .0026))
    d = smin(d, lid, .0055)
    d = np.maximum(d, np.where(e[:, 2] > 0, np.minimum(open_ - np.abs(v), ER + .006 - r), -1))
    # nostrils: slim commas facing down and out
    n = q - A(.0064, -.0375, .1665); c, s = np.cos(.6), np.sin(.6)
    n = np.stack([n[:, 0] * c + n[:, 1] * s, -n[:, 0] * s + n[:, 1] * c, n[:, 2]], 1)
    d = smax(d, -ell((0, 0, 0), (.0046, .0024, .0065))(n), .002)
    # mouth line, philtrum and skin creases as displacement
    front = sstep(.070, .092, z)
    ym = -.0675 + 5.5 * ax ** 2 - 60 * ax ** 3
    d += front * .0042 * np.exp(-((y - ym) / .0019) ** 2) * sstep(.045, .036, ax)
    d -= front * .0016 * np.exp(-((y - ym + .0055) / .004) ** 2) * sstep(.03, .02, ax)   # lower lip
    d += front * .0012 * np.exp(-(x / .0016) ** 2) * sstep(-.064, -.058, y) * sstep(-.040, -.046, y)
    under = np.hypot(e[:, 0] * .8, e[:, 1])
    for rr in (.0225, .0268):
        d += .0008 * np.exp(-((under - rr) / .0017) ** 2) * sstep(-.003, -.011, e[:, 1]) * front
    for i in range(3):                                                                   # muzzle folds
        d += .0006 * np.exp(-((ax - .0215 - i * .007 - .30 * (-.030 - y)) / .0019) ** 2) \
             * sstep(-.062, -.05, y) * sstep(-.018, -.028, y) * front
    # ears
    o = q - A(.108, .012, -.012)
    ear = smax(ell((0, 0, 0), (.020, .029, .011))(o), -ell((.007, 0, .010), (.012, .019, .009))(o), .005)
    return smin(d, ear, .01)

# ---------------------------------------------------------------- meshing
def mesh(fn, lo, hi, h, faces):
    """Marching cubes, evaluated finely only near the surface."""
    lo, hi = A(*lo), A(*hi); m = 4; H = h * m
    n = np.ceil((hi - lo) / H).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + H * np.arange(n[i]) for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
    c = fn(g.astype(np.float32)).reshape(n)
    N = (n - 1) * m + 1
    F = zoom(c, N / n, order=1, grid_mode=False).astype(np.float32)
    idx = np.argwhere(np.abs(F) < H * 1.8)
    for k in range(0, len(idx), 400000):
        j = idx[k:k + 400000]; F[tuple(j.T)] = fn((lo + j * h).astype(np.float32))
    v, f, _, _ = marching_cubes(F, 0, spacing=(h,) * 3)
    v = (v + lo).astype(np.float32)
    if len(f) > faces: v, f = fast_simplification.simplify(v, f.astype(np.int32), 1 - faces / len(f), agg=3)
    v = v.astype(np.float32); f = np.asarray(f)[:, ::1]
    nr = grad(fn, v)
    fn_ = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if (fn_ * nr[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    return v, nr, f
def grad(fn, p, e=.0009):
    return unit(np.stack([fn(p + o) - fn(p - o) for o in np.eye(3, dtype=np.float32) * e], 1)).astype(np.float32)
def occl(p, n):                                           # ambient occlusion from the distance field
    o = 0
    for h, w in ((.02, .30), (.05, .30), (.10, .25), (.17, .15)):
        q = p + n * h
        o = o + w * np.clip(np.minimum(body(q), head(to_h(q))) / h, 0, 1)
    return .32 + .68 * o

# ---------------------------------------------------------------- fur description at any skin point
def bare_face(h):                                         # 1 on naked face skin, 0 in fur
    x, y, z = h.T; ax = np.abs(x)
    top = .041 - .10 * ax + .010 * np.exp(-(((ax - .03) / .018) ** 2))
    w = np.interp(y, [-.11, -.095, -.07, -.03, .01, .04, .06], [.0, .024, .044, .062, .066, .056, .03])
    e = np.minimum(w - ax, top - y) + .003 * noise(h, 90)
    return sstep(-.002, .006, e) * sstep(.028, .040, z)

def head_fur(h, n):
    x, y, z = h.T; ax = np.abs(x)
    cheek = sstep(.055, -.03, y) * sstep(-.07, .03, z)
    fl = np.stack([x * 9, (y - .0) * 5 - .55 * cheek, -.75 + .35 * cheek], 1)
    L = mix(.034, .068, cheek) * mix(.42, 1, sstep(.0, .045, np.minimum(np.hypot(ax / .066, (y + .02) / .085) - .82, .3) * .15))
    brow = sstep(.03, .06, z) * sstep(.02, .05, y); L = mix(L, .018, brow * .75)
    ear = sstep(.105, .116, ax) * sstep(.05, .035, np.abs(y - .012)); L *= 1 - ear
    crown, buff = lin((.52, .44, .345)), lin((.83, .78, .69))
    c = mix(crown, buff, np.clip(cheek * 1.1, 0, 1)[:, None])
    c = mix(c, lin((.44, .355, .28)), (brow * .45)[:, None])
    return unit(fl), L * (1 - bare_face(h)), c

def body_fur(p, n):
    W = np.zeros(len(p)); fl = np.zeros((len(p), 3)); L = np.zeros(len(p)); sk = np.zeros(len(p)); nl = np.zeros(len(p))
    for f, k, d, l, kind in P:
        w = np.exp(-np.maximum(f(p), -.02) / (.004 if kind != "fur" else .012))
        W += w; fl += w[:, None] * d; L += w * l; sk += w * (kind != "fur"); nl += w * 3 * (kind == "nail")
    sk /= W; L /= W; nl = np.clip(nl / W, 0, 1)
    seat = np.exp(-((np.abs(p[:, 0]) - .06) / .04) ** 2) * sstep(.10, .05, p[:, 1]) * sstep(-.20, -.24, p[:, 2]) * sstep(-.285, -.265, p[:, 2])
    L = L * (1 - sstep(.35, .8, sk)) * (1 - seat)
    limb = sstep(.17, .24, np.hypot(p[:, 0], np.maximum(p[:, 2], 0)))
    front = sstep(-.05, .6, n[:, 2]) * (1 - limb)
    c = mix(lin((.53, .455, .365)), lin((.595, .51, .425)), limb[:, None])
    c = mix(c, lin((.80, .735, .63)), (front * .9)[:, None])
    c = mix(c, lin((.70, .64, .545)), (.6 * sstep(0, -.7, n[:, 1]))[:, None])
    return unit(fl), L, c, np.maximum(sk, seat), nl, seat

def skin_face(h, n):
    x, y, z = h.T; ax = np.abs(x)
    c = np.tile(lin((.79, .40, .345)), (len(h), 1))
    e = np.hypot((ax - EYE[0]) * .85, y - EYE[1])
    cheeks = np.exp(-(((ax - .046) / .02) ** 2 + ((y + .022) / .024) ** 2))
    c = mix(c, lin((.80, .235, .20)), (cheeks * .85)[:, None])
    c = mix(c, lin((.83, .50, .43)), (.75 * sstep(-.036, -.056, y) * sstep(.095, .125, z))[:, None])
    c = mix(c, lin((.80, .30, .26)), (.6 * np.exp(-(ax / .012) ** 2) * sstep(-.035, -.015, y))[:, None])
    c = mix(c, lin((.88, .56, .49)), (.55 * np.exp(-((e - .023) / .004) ** 2) * (y > EYE[1]))[:, None])   # pale upper lids
    c = mix(c, lin((.30, .12, .10)), (.65 * sstep(.0172, .0135, e) * (z > .08))[:, None])                   # dark lid rims
    ym = -.0675 + 5.5 * ax ** 2 - 60 * ax ** 3
    c = mix(c, lin((.32, .11, .10)), (.85 * np.exp(-((y - ym) / .0017) ** 2) * sstep(.044, .036, ax) * (z > .085))[:, None])
    c *= (1 + .22 * fbm(h, 55) + .14 * noise(h, 380))[:, None]
    return np.clip(c, 0, 1)

# ---------------------------------------------------------------- fur strands
def strands(v, n, f, count, field, face=False):
    """field(p,n)->flow,len,col.  Each strand is a tapering 2-segment ribbon, tips gathered into clumps."""
    tri = v[f]; ar = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
    def sample(m):
        i = rng.choice(len(f), m, p=ar / ar.sum()); a, b = rng.random((2, m)); s = a + b > 1; a[s], b[s] = 1 - a[s], 1 - b[s]
        w = np.stack([1 - a - b, a, b], 1)[:, :, None]
        return (tri[i] * w).sum(1).astype(np.float32), unit((n[f[i]] * w).sum(1)).astype(np.float32)
    def shape(p, nn):
        fl, L, c = field(p, nn)
        t = unit(fl - nn * (fl * nn).sum(1, keepdims=True))
        return t, L, c
    def tip(p, nn, t, L, lift):
        d = unit(t + nn * lift[:, None])
        e = p + d * L[:, None]; e[:, 1] -= .16 * L
        return d, e
    cp, cn = sample(count // 11); ct, cL, _ = shape(cp, cn)
    cj = rng.normal(0, .20, cp.shape); _, ce = tip(cp, cn, unit(ct + cj), cL * rng.uniform(.8, 1.2, len(cp)), rng.uniform(.35, .75, len(cp)))
    p, nn = sample(count); t, L, c = shape(p, nn)
    keep = L > .005; p, nn, t, L, c = p[keep], nn[keep], t[keep], L[keep], c[keep]
    L = L * rng.uniform(.70, 1.18, len(p))
    d, e = tip(p, nn, unit(t + rng.normal(0, .13, p.shape)), L, rng.uniform(.30, .75, len(p)))
    _, ci = cKDTree(cp).query(p)
    pull = rng.uniform(.25, .72, len(p)) * (np.linalg.norm(cp[ci] - p, axis=1) < .03)
    e = mix(e, ce[ci], pull[:, None]); e = p + unit(e - p) * L[:, None]
    mid = p + (e - p) * .5 + nn * (L * .13)[:, None]
    side = unit(np.cross(e - p, nn) + rng.normal(0, .25, p.shape) * L[:, None])
    wd = (.0014 + .023 * L) * rng.uniform(.7, 1.25, len(p))
    root = p - nn * .002
    V = np.stack([root - side * wd[:, None] * .8, root + side * wd[:, None] * .8,
                  mid - side * wd[:, None] * .62, mid + side * wd[:, None] * .62, e], 1)
    nd = unit(nn + .35 * unit(e - p) + rng.normal(0, .12, p.shape))
    NN = np.stack([unit(nd + side * k) for k in (-.35, .35, -.35, .35, 0)], 1)
    ao = occl(p + nn * (L * .7)[:, None], nn)
    tone = 1 + .17 * rng.normal(0, 1, len(cp))[ci] * .8 + .10 * rng.normal(0, 1, len(p)) + .16 * noise(p, 16)
    sky = .55 if face else 1.
    c = c * (np.clip(tone, .5, 1.6) * ao)[:, None]
    # settled snow: on tips that face the sky
    s = sstep(.55, .9, nn[:, 1]) * sstep(.0, .5, noise(p, 34) + .45 * noise(p, 90) + .12) * (L > .02)
    s = np.maximum(s * sky, (rng.random(len(p)) < .02 * sstep(.0, .6, nn[:, 1])))
    white = lin((.95, .97, 1.)) * np.maximum(ao, .75)[:, None]
    ct_ = mix(np.minimum(c * 1.22, .95), white, (s * .92)[:, None]); cm = mix(c * .86, white, (s * .45)[:, None])
    C = np.stack([c * .36, c * .36, cm, cm, ct_], 1)
    k = np.arange(len(p))[:, None, None] * 5
    F = (k + np.array([[0, 1, 3], [0, 3, 2], [2, 3, 4]])[None]).reshape(-1, 3)
    # make ribbons face outward
    a = np.cross(V[:, 1] - V[:, 0], V[:, 3] - V[:, 0]); flip = (a * nn).sum(1) < 0
    F = F.reshape(-1, 3, 3); F[flip] = F[flip][:, :, ::-1]
    return V.reshape(-1, 3), NN.reshape(-1, 3), F.reshape(-1, 3), np.clip(C, 0, 1).reshape(-1, 3)

# ---------------------------------------------------------------- glb
class GLB:
    def __init__(s): s.b = bytearray(); s.j = dict(asset=dict(version="2.0", generator="build_snow_monkey.py"), scene=0,
        scenes=[dict(nodes=[0])], nodes=[dict(name="SnowMonkey", children=[], scale=[.6] * 3)], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
    def acc(s, a, typ, ct, target, norm=False, mm=False):
        while len(s.b) % 4: s.b.append(0)
        s.j["bufferViews"].append(dict(buffer=0, byteOffset=len(s.b), byteLength=a.nbytes, target=target)); s.b += a.tobytes()
        d = dict(bufferView=len(s.j["bufferViews"]) - 1, componentType=ct, count=len(a), type=typ)
        if a.ndim == 1: d["count"] = len(a)
        if norm: d["normalized"] = True
        if mm: d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
        s.j["accessors"].append(d); return len(s.j["accessors"]) - 1
    def mat(s, name, rough, double=False):
        s.j["materials"].append(dict(name=name, doubleSided=double, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=rough))); return len(s.j["materials"]) - 1
    def add(s, name, v, n, f, c, mat, translation=None, rotation=None):
        c8 = np.concatenate([np.clip(c, 0, 1) * 255, np.full((len(c), 1), 255)], 1).round().astype(np.uint8)
        # 8 bit colour is enough for fur; smooth skin keeps 16 so shadows do not band
        c16 = np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1); c16 = (c16 * 65535).round().astype(np.uint16)
        pr = dict(attributes=dict(POSITION=s.acc(v.astype("<f4"), "VEC3", 5126, 34962, mm=True), NORMAL=s.acc(unit(n).astype("<f4"), "VEC3", 5126, 34962),
             COLOR_0=s.acc(c8 if name.endswith('Fur') else c16, "VEC4", 5121 if name.endswith('Fur') else 5123, 34962, True)), indices=s.acc(f.astype("<u4").ravel(), "SCALAR", 5125, 34963), material=mat)
        s.j["meshes"].append(dict(name=name, primitives=[pr])); nd = dict(name=name, mesh=len(s.j["meshes"]) - 1)
        if translation is not None: nd["translation"] = [float(x) for x in translation]
        if rotation is not None: nd["rotation"] = [float(x) for x in rotation]
        s.j["nodes"].append(nd); s.j["nodes"][0]["children"].append(len(s.j["nodes"]) - 1)
        print(f"{name:10s} {len(v):7d} verts {len(f):7d} tris")
    def save(s, path):
        while len(s.b) % 4: s.b.append(0)
        s.j["buffers"] = [dict(byteLength=len(s.b))]; j = json.dumps(s.j, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
        with open(path, "wb") as o:
            o.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(s.b)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(s.b), b"BIN\0") + s.b)

def ball(r, nu=64, nv=48, vmax=np.pi):                    # pole along +z
    t, a = np.meshgrid(np.linspace(0, vmax, nv), np.linspace(0, 2 * np.pi, nu, endpoint=False), indexing="ij")
    n = np.stack([np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t)], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu), indexing="ij"); k = (j + 1) % nu
    a, b, c, d = i * nu + j, i * nu + k, (i + 1) * nu + j, (i + 1) * nu + k
    return n * r, n, np.concatenate([np.stack([a, c, d], -1).reshape(-1, 3), np.stack([a, d, b], -1).reshape(-1, 3)]), t.ravel(), a

def quat(R):
    from scipy.spatial.transform import Rotation
    return Rotation.from_matrix(R).as_quat()

# ---------------------------------------------------------------- the seat: a snowed-over rock
def rock(p):
    q = p + .035 * np.stack([noise(p, 5), noise(p + 9, 5), noise(p + 21, 5)], 1)
    d = ell((0, -.30, .05), (.60, .34, .56))(q)
    d = smax(d, p[:, 1] + .075, .06); d = smax(d, -(p[:, 1] + .42), .05)
    cell = np.abs(noise(p, 7)) * .035 + np.abs(noise(p + 3, 17)) * .014 + .004 * noise(p, 60)
    return d + cell - .012
def snow(p):
    x, y, z = p.T
    q = p + .075 * np.stack([noise(p, 5), .4 * noise(p + 4, 7), noise(p + 9, 5)], 1)
    d = ell((0, -.105, .08), (.575, .135, .55))(q)
    d = smax(d, y - .012 - .014 * noise(p * A(1, 0, 1), 9) - .022 * sstep(.33, .55, np.hypot(x, z - .10)), .05)
    return d + .003 * noise(p, 38) + .006 * noise(p, 15)

LID = np.array([[1, 0, 0], [0, np.cos(1.75), np.sin(1.75)], [0, -np.sin(1.75), np.cos(1.75)]])
def main(out):
    g = GLB()
    mskin, mfur, meye, mrock, msnow = g.mat("Skin", .52), g.mat("Fur", .88, True), g.mat("Eye", .06), g.mat("Rock", .85), g.mat("Snow", .8)
    v, n, f = mesh(body, (-.42, -.03, -.42), (.42, .84, .48), .0034, 56000)
    _, L, c, sk, nl, seat = body_fur(v, n)
    hs = lin((.60, .40, .36)) * (1 + .18 * fbm(v, 45) + .08 * noise(v, 300))[:, None]
    hs = mix(hs, lin((.78, .27, .23)), seat[:, None])
    c = mix(c * .35, hs, sstep(.3, .75, sk)[:, None]); c = mix(c, lin((.20, .15, .14)), nl[:, None])
    g.add("Body", v, n, f, c * occl(v, n)[:, None], mskin)
    g.add("BodyFur", *[(a) for a in strands(v, n, f, 88000, lambda p, nn: body_fur(p, nn)[:3])], mfur)

    v, n, f = mesh(head, (-.15, -.16, -.17), (.15, .16, .17), .0015, 80000)
    b = bare_face(v)[:, None]; ear = (sstep(.104, .114, np.abs(v[:, 0])) * (np.abs(v[:, 1] - .012) < .04))[:, None]
    c = mix(head_fur(v, n)[2] * .4, skin_face(v, n), np.maximum(b, 0)); c = mix(c, lin((.72, .42, .37)), ear)
    vw, nw = to_w(v), n @ HR.T
    g.add("Head", vw, nw, f, c * mix(occl(vw, nw), 1, .35)[:, None], mskin)
    def hf(p, nn):
        a, L, c = head_fur(to_h(p), nn @ HR); return a @ HR.T, L, c
    g.add("HeadFur", *strands(vw, nw, f, 38000, hf, True), mfur)

    for s, nm in ((1, "L"), (-1, "R")):
        p, nn, ff, t, _ = ball(ER, 72, 64)
        r = np.sin(t) * (t < 1.57) + (t >= 1.57)
        ang = np.arctan2(nn[:, 1], nn[:, 0])
        fib = .5 + .5 * np.sin(ang * 23 + 3 * np.sin(ang * 7)) * np.sin(r * 30)
        iris = mix(lin((.80, .47, .16)), lin((.50, .24, .07)), np.clip(sstep(.28, .62, r) + .25 * fib, 0, 1)[:, None])
        cc = mix(iris, lin((.13, .06, .03)), sstep(.56, .64, r)[:, None])
        cc = mix(lin((.012, .010, .010)), cc, sstep(.31, .35, r)[:, None])
        cc = mix(cc, lin((.36, .22, .16)), sstep(.72, .86, r)[:, None])
        gz = np.radians(-2 * s)
        R = np.array([[np.cos(gz), 0, np.sin(gz)], [0, 1, 0], [-np.sin(gz), 0, np.cos(gz)]])
        g.add("Eye" + nm, p, nn, ff, cc, meye, to_w((EYE * A(s, 1, 1))[None])[0], quat(HR @ R))
        # blink lid: a skin cap parked open inside the skull; rotate +1.75 rad about its local X to close
        p, nn, ff, t, _ = ball(ER + .0009, 40, 20, 1.15)
        g.add("Lid" + nm, p, nn, ff, np.tile(lin((.82, .46, .40)), (len(p), 1)), mskin, to_w((EYE * A(s, 1, 1))[None])[0], quat(HR @ LID))

    v, n, f = mesh(rock, (-.75, -.5, -.68), (.75, .1, .78), .007, 22000)
    c = lin((.33, .335, .35)) * np.clip(1 + .55 * fbm(v, 9) + .2 * noise(v, 70), .3, 2)[:, None] * mix(.45, 1, sstep(-.45, -.05, v[:, 1]))[:, None]
    g.add("Rock", v, n, f, c, mrock)
    v, n, f = mesh(snow, (-.72, -.30, -.62), (.72, .08, .78), .006, 26000)
    g.add("SnowCap", v, n, f, lin((.93, .955, .985)) * mix(1, occl(v, n), .75)[:, None], msnow)
    g.save(out)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "snow_monkey.glb")
