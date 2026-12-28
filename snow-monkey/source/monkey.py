"""python monkey.py <out folder>: a young Japanese macaque (snow monkey) sitting in its winter coat with a snowball.
Shapes follow the photographs in REFERENCES.md.
Works in centimetres while building, y up, facing +z, its left is +x; the files are written in metres.
The skin is one smooth distance field turned into triangles; the coat is real tapered locks of hair rooted in it."""
import os, sys, json, struct
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from skimage import measure
import fast_simplification as fs

OUT = sys.argv[1] if len(sys.argv) > 1 else '..'
F = np.float32
A = lambda *v: np.array(v, F)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
G = np.random.default_rng(5).random((32, 32, 32)).astype(F)
def noise(p, size):  # smooth random field, 0..1
    return map_coordinates(G, (np.asarray(p) / size + 100).T, order=1, mode='grid-wrap').astype(F)

# ---------- distance shapes ----------
def cone(p, a, b, ra, rb):
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
def ell(p, c, r):
    q = p - A(*c); r = A(*r); k = np.linalg.norm(q / r, axis=-1); g = np.linalg.norm(q / r**2, axis=-1)
    return k * (k - 1) / np.maximum(g, 1e-6)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
smax = lambda a, b, k: -smin(-a, -b, k)

# ---------- skeleton ----------
SCALE = .8  # it is built 50 cm tall, and a young one is about 40
HEAD = A(0, 37.5, 2.5)
def rot(yaw, pitch, roll):
    y, p, r = np.radians([yaw, pitch, roll]); c, s = np.cos, np.sin
    return (np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]) @ np.array([[1, 0, 0], [0, c(p), -s(p)], [0, s(p), c(p)]])
            @ np.array([[c(r), -s(r), 0], [s(r), c(r), 0], [0, 0, 1]])).astype(F)
HR = rot(8, 2, -7)
to_head = lambda p: (p - HEAD) @ HR
from_head = lambda q: q @ HR.T + HEAD
LIMB = {}  # start, end, radii, hair length
for s, x in (('L', 1), ('R', -1)):
    LIMB['arm' + s] = (A(x * 8, 27, -.5), A(x * 11.8, 18, 3.5), 4.0, 3.2, 3.4); LIMB['fore' + s] = (A(x * 11.8, 18, 3.5), A(x * 4.7, 18.8, 12.3), 2.9, 1.7, 2.6)
    LIMB['thigh' + s] = (A(x * 7, 8, 1), A(x * 10, 10.5, 9.5), 6.6, 4.2, 3.2); LIMB['shin' + s] = (A(x * 10, 10.5, 9.5), A(x * 6, 3.2, 13.5), 4, 2.2, 2.4)
LIMB['tail'] = (A(0, 8, -12), A(1.2, 7.5, -18.5), 1.8, 1.3, 2.8)
BALL = A(0, 19.3, 16.2)

def digits(wrist, d, up, side, palm, fingers, thumb):
    """Hand or foot: a list of tapered pieces, plus a nail at each tip."""
    d = unit(d); up = unit(up - d * (up @ d)); s = unit(np.cross(up, d)) * side  # s points to the thumb
    bones, nails = [], []
    for off, base, length, r, curl, fan in fingers + [thumb]:
        p = wrist + d * base + s * off + up * (-.12 * abs(off)); v = unit(d + s * fan); u = up
        if (off, base) == (thumb[0], thumb[1]): bones.append((wrist + d * base * .4 + s * off * .5, p, r * 1.3, r * 1.1))
        else: bones.append((wrist + s * off * .35, p, palm, r * 1.12))
        for k, part in enumerate((.42, .33, .25)):
            c, z = np.cos(curl[k]), np.sin(curl[k]); v, u = unit(v * c - u * z), unit(u * c + v * z)
            q = p + v * length * part; bones.append((p, q, r * (1 - .1 * k), r * (.94 - .1 * k))); p = q
        nails.append((p + u * r * .45 + v * r * .25, v, u, r * .72))
    return dict(bones=bones, nails=nails, d=d, up=up, s=s, o=wrist)
C = lambda a, b, c: (a, b, c)
small = lambda rows, k, t: [(a * k, b * k, l * k, r * t, c, f) for a, b, l, r, c, f in rows]
fing = small([(-1.35, 3.7, 4.0, .50, C(.45, .6, .5), -.16), (-.45, 4.2, 5.0, .55, C(.42, .6, .5), -.05), (.45, 4.3, 5.2, .56, C(.40, .58, .5), .05), (1.35, 3.9, 4.5, .54, C(.38, .55, .45), .16), (1.75, 1.6, 3.4, .55, C(.3, .35, .3), .6)], .74, .92)
toes = small([(-1.7, 7.6, 3.9, .60, C(.0, .30, .28), -.2), (-.6, 8.3, 4.6, .64, C(-.05, .32, .3), -.06), (.5, 8.4, 4.7, .65, C(-.05, .32, .3), .06), (1.55, 7.9, 4.3, .64, C(-.02, .3, .3), .18), (2.2, 4.6, 4.2, .78, C(.02, .12, .2), .55)], .66, .88)
H = {}
for s, x in (('L', 1), ('R', -1)):
    H['hand' + s] = digits(LIMB['fore' + s][1], A(-x * .07, .02, 1), A(x, .1, 0), -x, 1.15, fing[:4], fing[4])
    H['foot' + s] = digits(A(x * 6, 1.6, 13.2), A(x * .10, -.03, 1), A(0, 1, 0), -x, 1.4, toes[:4], toes[4])

EYE = [A(x * 2.12, -.95, 6.2) for x in (1, -1)]; ER = 1.35
mouth = lambda x: -4.80 + .30 * x**2 - .055 * x**4
def head(q):
    m = np.abs(q[..., 0]); x, y, z = q[..., 0], q[..., 1], q[..., 2]; w = np.stack([m, y, z], -1)
    d = ell(q, (0, 1.3, -.8), (8.4, 8.0, 8.2))
    d = smin(d, ell(q, (0, -2.6, .4), (7.7, 5.6, 6.5)), 2)                         # cheeks
    d = smin(d, ell(w, (2.7, -3.0, 5.9), (1.5, 1.4, 1.5)), 1.2)
    d = smin(d, ell(q, (0, -4.15, 6.9), (2.2, 1.65, 2.6)), 1.1)                    # short muzzle
    d = smin(d, ell(q, (0, -5.2, 6.3), (1.55, 1.05, 2.1)), .7)                     # chin
    d = smin(d, ell(q, (0, -3.15, 8.75), (.72, .42, .62)), .55)                    # flat little nose
    front = step(5.5, 7, z)
    d = d + front * .16 * np.exp(-((y - mouth(x)) / .10)**2) * step(1.75, 1.2, m)
    d = d + .06 * np.exp(-(x / .10)**2) * step(-3.4, -3.65, y) * step(-4.7, -4.4, y) * front
    e = w - A(.33, -3.25, 9.25); c, s = np.cos(.75), np.sin(.75)                    # comma nostrils
    e = np.stack([e[..., 0] * c + e[..., 1] * s, -e[..., 0] * s + e[..., 1] * c, e[..., 2]], -1)
    d = smax(d, -ell(e, (0, 0, 0), (.23, .10, .4)), .09)
    # big round eyes with a thin lid
    c = EYE[0]; u, v = m - c[0], y - c[1]; r = np.linalg.norm(w - c, axis=-1)
    d = smin(d, r - ER - .13, .5)
    al = np.sqrt((u / 1.10)**2 + ((v - .06 * u) / 1.0)**2) - 1
    d = smax(d, np.minimum(np.minimum(-al, r - ER + .07), z - c[2] + .3), .08)
    # small ears peeking out of the fluff
    e = w - A(8.7, .9, -.6); c, s = np.cos(.45), np.sin(.45)
    e = np.stack([e[..., 0] * c + e[..., 2] * s, e[..., 1], -e[..., 0] * s + e[..., 2] * c], -1)
    ear = smax(ell(e, (.6, 0, 0), (2.1, 2.1, .75)), -ell(e, (1.0, .05, .75), (1.4, 1.45, .75)), .3)
    return smin(d, ear, .5)

def torso(p):
    d = ell(p, (0, 9.2, -3.5), (12, 9.6, 10.5)); d = smin(d, ell(p, (0, 17, -2.5), (10.3, 10, 9.2)), 5)
    d = smin(d, ell(p, (0, 25, -2), (8.6, 8, 7.6)), 5)
    return smin(d, cone(p, A(0, 27, -1), A(0, 34, 1), 7.2, 7.0), 4)
def extremity(p, h):
    d = np.full(p.shape[:-1], 99, F)
    for a, b, ra, rb in h['bones']: d = smin(d, cone(p, a, b, ra, rb), .28)
    for i, (c, v, u, r) in enumerate(h['nails']):
        e = p - c; d = smin(d, ell(np.stack([e @ np.cross(u, v), e @ u, e @ v], -1), (0, 0, 0), (r * .85, r * .42, r * 1.25)), .05)
    return d
def body(p):
    p = np.asarray(p, F); d = torso(p)
    for k, (a, b, ra, rb, _) in LIMB.items(): d = smin(d, cone(p, a, b, ra, rb), 3.0 if k[:3] in ('arm', 'thi', 'tai') else 1.2)
    for s, x in (('L', 1), ('R', -1)):
        d = smin(d, cone(p, A(x * 6, 3.2, 13.5), A(x * 6, 1.8, 12.6), 2.1, 1.75), 1)   # heel
    for h in H.values():
        n = np.linalg.norm(p - h['o'] - h['d'] * 4, axis=-1) < 11
        if n.any(): d[n] = smin(d[n], extremity(p[n], h), .7)
    q = to_head(p); n = np.linalg.norm(q, axis=-1) < 15
    if n.any(): d[n] = smin(d[n], head(q[n]), 0.9)
    return np.maximum(d, -p[..., 1])                                                    # sits flat on the ground
TET = A((1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1))
def grad(p, h=.05): return many(lambda p: unit(sum(e * body(p + e * h)[:, None] for e in TET)), p, 20000)

def many(fn, p, size=60000):  # spread the work over the processor cores
    with ThreadPoolExecutor(os.cpu_count()) as ex: return np.concatenate(list(ex.map(fn, [p[i:i + size] for i in range(0, len(p), size)])))
def zoom_to(R, shape, k):
    for ax, n in enumerate(shape):
        t = np.arange(n, dtype=F) / k; i = np.minimum(t.astype(int), R.shape[ax] - 2); w = (t - i).reshape([-1 if j == ax else 1 for j in range(3)])
        R = np.take(R, i, ax) * (1 - w) + np.take(R, i + 1, ax) * w
    return R.astype(F)
def surface(lo, hi, st, tris):
    g = [np.arange(a, b, st, F) for a, b in zip(lo, hi)]
    k = 4; c = [np.arange(x[0], x[-1] + k * st, k * st, F) for x in g]                # rough pass, then exact values near the skin only
    R = many(body, np.stack(np.meshgrid(*c, indexing='ij'), -1).reshape(-1, 3)).reshape([len(x) for x in c])
    D = zoom_to(R, [len(x) for x in g], k); near = np.argwhere(np.abs(D) < 5 * st + .25)
    D[tuple(near.T)] = many(body, (near * st + [x[0] for x in g]).astype(F))
    v, f, _, _ = measure.marching_cubes(D, 0, spacing=(st,) * 3); v = (v + [x[0] for x in g]).astype(F)
    f = f[:, ::-1].astype(np.int64)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); 
    if (c * grad(v[f].mean(1))).sum() < 0: f = f[:, ::-1]
    if tris < len(f): v, f = fs.simplify(v, f.astype(np.int32), target_reduction=1 - tris / len(f), agg=3 if tris >= 7000 else 7)
    return v.astype(F), f.astype(np.int64)
# fine patches replace the coarse body where detail matters
PATCH = {'head': (HEAD + A(0, 0, .5), 12.2)}
for k, h in H.items(): PATCH[k] = (h['o'] + h['d'] * 4, 5.6 if k[:2] == 'ha' else 6.4)
def skin(level):
    head_n, hand_n, body_n = level; V, I, n = [], [], 0
    def add(v, f, keep):
        nonlocal n
        f = f[keep(v[f].mean(1))]; u, i = np.unique(f, return_inverse=True); V.append(v[u]); I.append(i.reshape(-1, 3) + n); n += len(u)
    done = []
    for k, (c, r) in PATCH.items():
        v, f = surface(c - r - .3, c + r + .3, .125 if k == 'head' else .10, head_n if k == 'head' else hand_n)
        add(v, f, lambda m: (np.linalg.norm(m - c, axis=1) < r) & np.all([np.linalg.norm(m - a, axis=1) > b - .08 for a, b in done] + [np.ones(len(m), bool)], 0)); done.append((c, r))
    v, f = surface(A(-22, -1, -27), A(22, 58, 28), .33, body_n)
    add(v, f, lambda m: np.min([np.linalg.norm(m - c, axis=1) - r for c, r in PATCH.values()], 0) > -np.interp(body_n, [1300, 4500, 10000], [2, 1, .5]))   # overlap, so no gaps show
    return np.concatenate(V), np.concatenate(I)

# ---------- what grows where ----------
def bare(p): return many(bare_, p)
def bare_(p):  # 1 on naked skin, 0 in the coat
    q = to_head(p); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    half = np.interp(y, [-6.3, -5.7, -4.8, -3.4, -2.2, -.8, .4, 1.1], [.3, 1.35, 2.05, 2.45, 3.05, 3.65, 3.1, .7])
    b = step(.25, -.25, x - half + .4 * (noise(p, .7) - .5)) * step(3.6, 4.6, z) * (y > -6.3) * (y < 1.2)
    ear = (np.linalg.norm(np.stack([x - 10, y - .9, z + .1], -1), axis=1) < 2.3) & (x > 8.9); b = np.maximum(b, ear * .9)
    for k, h in H.items():
        e = p - h['o']; t = e @ h['d']; n = grad(p) @ h['up'] if (np.linalg.norm(e - h['d'] * 4, axis=1) < 7.5).any() else np.zeros(len(p), F); end = 3.6 if k[:2] == 'ha' else 6.0
        near = (np.linalg.norm(e - h['d'] * 4, axis=1) < 7.5) & (t > -.5) & (extremity(p, h) < .45)
        b = np.where(near, np.maximum(b, np.maximum(step(end - 1, end + .6, t), step(.15, -.25, n) * step(-1.2, .3, t))), b)
    return b
def coat(p, n):  # direction and length of the hair
    keys = ['torso'] + list(LIMB); D = np.stack([torso(p)] + [cone(p, a, b, ra, rb) for a, b, ra, rb, _ in LIMB.values()], 1)
    W = np.exp(-(D - D.min(1, keepdims=True)) / 1.1); W /= W.sum(1, keepdims=True)
    y = p[:, 1]; back = step(2, -6, p[:, 2])
    L = W[:, 0] * (2.7 + 1.3 * back + .7 * step(20, 30, y)); down = np.stack([p[:, 0] * .025, -np.ones(len(p)), -.25 + .1 * back], -1); V = W[:, :1] * unit(down)
    for i, (a, b, ra, rb, l) in enumerate(LIMB.values()): L = L + W[:, i + 1] * l; V = V + W[:, i + 1:i + 2] * unit(b - a + A(0, {'arm': -7, 'for': -3, 'thi': -13}.get(list(LIMB)[i][:3], 0), 0))
    for k, h in H.items():
        t = (p - h['o']) @ h['d']; w = step(-2, 1.5, t) * (extremity(p, h) < .8); L = L * (1 - w) + w * (1.0 if k[:2] == 'ha' else 1.1); V = V * (1 - w)[:, None] + w[:, None] * h['d']
    q = to_head(p); r = np.linalg.norm(q, axis=1); w = step(12, 9.8, r)
    x, qy, z = q.T; side = step(2, 6, np.abs(x)) * step(3, -2, qy); low = step(-3, -6, qy); away = np.linalg.norm((q - A(0, -2.2, 7.5)) * A(1, .95, .8), axis=1)
    f = unit(q - A(0, -2.2, 7.0)) + np.stack([np.sign(x) * .3 * side, -.25 * side - .45 * low, -.15 * np.ones(len(p))], -1)
    f = unit(f) * step(-8, -1, z)[:, None] + A(0, -1.1, 0) * step(1, -6, z)[:, None]             # combed down at the back
    l = .45 + 1.75 * step(3.2, 7.5, away) + 1.2 * side * step(4.5, 8, away) + .9 * low * step(3.5, 6, away)
    L = L * (1 - w) + w * l; V = V * (1 - w)[:, None] + w[:, None] * (unit(f) @ HR.T)
    V = V + .40 * np.stack([noise(p + 7 * k, 4.5) - .5 for k in (1, 2, 3)], -1)
    return unit(V - n * (V * n).sum(1, keepdims=True)), L * (.78 + .44 * noise(p + 50, 3)), W
def shade(p, n, reach=1.):  # soft contact shadow
    o = np.zeros(len(p), F)
    for d, w in ((.6, .5), (1.6, .3), (3.5, .2), (7, .12)): o += w * np.clip(1 - many(body, p + n * d * reach) / (d * reach), 0, 1.3)
    return np.clip(1 - .85 * o, .16, 1)
srgb = lambda c: np.asarray(c, F)**2.2
def pelt(p, n):
    y = p[:, 1]; q = to_head(p); front = step(-1, 6, p[:, 2] + n[:, 2] * 4) * step(.1, .7, n[:, 2]) * step(12, 6, np.abs(p[:, 0])); hd = step(12.5, 10.5, np.linalg.norm(q, axis=1))
    c = srgb((.63, .55, .455)) * np.ones((len(p), 1), F); x, qy, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    mix = lambda c, t, w: c + (srgb(t) - c) * np.clip(w, 0, 1)[:, None]
    c = mix(c, (.85, .80, .73), .85 * front * (1 - hd)); c = mix(c, (.70, .60, .48), .5 * step(.5, .85, noise(p + 20, 5)))
    c = mix(c, (.80, .73, .63), hd * step(2.5, -2, qy) * .8); c = mix(c, (.60, .475, .335), hd * step(1.5, 5, qy) * step(7.5, 3, x) * step(-7, 1, z) * .85)
    c = mix(c, (.40, .30, .22), .8 * hd * np.exp(-((x - 4.5) / .95)**2 - ((qy + 1.6) / 2.0)**2) * step(2.5, 4, z))        # dark beside the eyes
    c = mix(c, (.96, .92, .87), .9 * step(3.4, 2.6, np.hypot(x, (qy + 4.6) * 1.0)) * step(-2.8, -4, qy) * step(4, 5.2, z))   # white round the mouth
    for h in H.values(): c = mix(c, (.52, .43, .34), .5 * step(6, 2, np.linalg.norm(p - h['o'] - h['d'] * 2, axis=1)))
    return c
def skin_colour(p, n, b):
    q = to_head(p); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; hd = np.linalg.norm(q, axis=1) < 12.5
    red = srgb((.89, .545, .50)) * np.ones((len(p), 1), F); mix = lambda c, t, w: c + (srgb(t) - c) * np.clip(w, 0, 1)[:, None]
    e = np.sqrt((x - EYE[0][0])**2 + (y - EYE[0][1])**2)
    red = mix(red, (.84, .42, .40), .75 * step(1.0, 1.5, e) * step(2.8, 1.7, e)); red = mix(red, (.90, .47, .45), .6 * np.exp(-((x - 2.5)**2 + (y + 3.1)**2) / .9))
    red = mix(red, (.95, .74, .68), .8 * step(2.5, 1.5, np.hypot(x, (y + 4.5) * 1.1)) * (z > 6)); red = mix(red, (.92, .62, .56), .25 * noise(p + 9, .5))
    red = mix(red, (.46, .20, .19), .9 * np.exp(-((y - mouth(x)) / .085)**2) * step(1.75, 1.35, x) * (z > 6.5)); red = mix(red, (.86, .50, .48), .55 * np.exp(-((x / .75)**2 + ((y + 3.15) / .42)**2)) * (z > 8))
    red = mix(red, (.30, .13, .13), step(.30, .12, np.sqrt((x - .33)**2 * 1.2 + (y + 3.25)**2 * 3)) * (z > 8.4))
    red = mix(red, (.27, .14, .12), step(1.22, 1.08, e) * (z > 5.8))
    hand = srgb((.60, .43, .38)) * np.ones((len(p), 1), F); hand = mix(hand, (.74, .54, .48), .6 * noise(p, .8))
    for h in H.values():
        for c, v, u, r in h['nails']:
            k = p - c; hand = mix(hand, (.30, .23, .21), step(1.25, 1.0, np.sqrt((k @ v / (r * 1.3))**2 + (k @ np.cross(u, v) / (r * .95))**2 + (k @ u / (r * .7))**2)))
    c = np.where(hd[:, None], red, hand); c = c * (.55 + .45 * b[:, None]) + (1 - b[:, None]) * 0
    return c * b[:, None] + pelt(p, n) * .30 * (1 - b[:, None])

def hair(v, f, count, wide, segs, long=1.):
    rng = np.random.default_rng(3); a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
    m = v[f].mean(1); n = grad(m); L = coat(m, n)[1]; dens = a * (1 / np.clip(L, .7, 4))**.9 * (1 + 1.2 * (np.linalg.norm(to_head(m), axis=1) < 11)) * (m[:, 1] > .25)
    t = rng.choice(len(f), count, p=dens / dens.sum()); r = rng.random((count, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r)
    p = (v[f[t, 0]] + (v[f[t, 1]] - v[f[t, 0]]) * r[:, :1] + (v[f[t, 2]] - v[f[t, 0]]) * r[:, 1:]).astype(F)
    p = p[rng.random(count) > bare(p) * 1.02 + .0]; n = grad(p); V, L, _ = coat(p, n); N = len(p)
    L = L * long * rng.uniform(.62, 1.12, N); edge = bare(p); L *= 1 - .5 * edge
    lift = .42 + .25 * rng.random(N) + .42 * step(12, 10, np.linalg.norm(to_head(p), axis=1)) * step(.6, 1.6, L); g = A(0, -1, 0)
    pts = [p - n * .12]; d = unit(V * np.cos(lift)[:, None] + n * np.sin(lift)[:, None] + rng.normal(0, .10, (N, 3)))
    for k in range(segs):
        q = pts[-1] + d * (L / segs)[:, None]; s = many(body, q); q = q + n * np.maximum(.10 + .10 * k - s, 0)[:, None]; q[:, 1] = np.maximum(q[:, 1], .06); pts.append(q)
        d = unit(d + (V * .35 + g * .22) / segs * 2)
    # neighbouring hairs draw together at the tips into locks
    pick = rng.choice(N, max(N // 34, 1), replace=False); tree = cKDTree(p[pick]); dist, near = tree.query(p + rng.normal(0, .12, (N, 3)))
    pull = .42 * step(2.2, .3, dist) * step(.8, 2, L)
    for k in range(1, segs + 1): pts[k] = pts[k] + (pts[k][pick][near] - pts[k]) * (pull * (k / segs)**1.4)[:, None]
    P = np.stack(pts, 1).astype(F); w = wide * np.clip(L / 2.6, .32, 1.15)**.8 * rng.uniform(.7, 1.25, N)
    ax = unit(P[:, -1] - P[:, 0]); side = unit(np.cross(ax, n) + rng.normal(0, .28, (N, 3))); side = unit(side - ax * (side * ax).sum(1, keepdims=True))
    prof = np.array([1., 1., .72, .4])[:segs] if segs > 2 else np.array([1., .75])[:segs]
    rows = [P[:, k] + side * (w * prof[k] / 2 * j)[:, None] for k in range(segs) for j in (1, -1)] + [P[:, segs]]
    X = np.stack(rows, 1); m = X.shape[1]; face = np.cross(ax, side); face *= np.sign((face * n).sum(1, keepdims=True))
    tone = pelt(p, n) * rng.normal(1, .085, (N, 1)).clip(.6, 1.4).astype(F); ao = shade(P[:, -1], n)
    u = np.array([k / segs for k in range(segs) for _ in (1, -1)] + [1.]); ramp = .42 + .68 * u**.8
    col = tone[:, None] * (ramp[None, :, None] * (.42 + .58 * ao)[:, None, None]) * (1 + np.array([.05, .0, -.08])[None, None] * u[None, :, None])
    nor = unit(n[:, None] * .85 + face[:, None] * .3 + side[:, None] * np.array([.28 if i % 2 == 0 else -.28 for i in range(m - 1)] + [0])[None, :, None] + ax[:, None] * (.15 * u)[None, :, None])
    tri = [];
    for k in range(segs - 1): a = 2 * k; tri += [(a, a + 1, a + 2), (a + 1, a + 3, a + 2)]
    tri.append((2 * segs - 2, 2 * segs - 1, 2 * segs)); T = np.array(tri)
    I = T[None] + (np.arange(N) * m)[:, None, None]; e = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); I[(e * n).sum(1) < 0] = I[(e * n).sum(1) < 0][:, :, ::-1]
    return X.reshape(-1, 3), nor.reshape(-1, 3), col.reshape(-1, 3), I.reshape(-1, 3)

def eyes(res):
    out = []
    for c in EYE:
        th = np.linspace(0, np.pi * .62, res); ph = np.linspace(0, 2 * np.pi, res * 2 + 1); T, Q = np.meshgrid(th, ph, indexing='ij')
        look = unit(A(-.10 * np.sign(c[0]) + .03, -.02, 1)); r = unit(np.cross(A(0, 1, 0), look)); u = np.cross(look, r)
        n = np.cos(T)[..., None] * look + (np.sin(T) * np.cos(Q))[..., None] * r + (np.sin(T) * np.sin(Q))[..., None] * u; v = c + n * ER * .985
        a = T.ravel(); fibre = noise(np.stack([np.cos(Q.ravel()) * 3, np.sin(Q.ravel()) * 3, a * 0], -1) * 4, 1)
        low = step(.4, -.9, v[..., 1].ravel() - c[1]); iris = (srgb((.26, .14, .08)) + low[:, None] * (srgb((.47, .27, .13)) - srgb((.26, .14, .08)))) * (.8 + .4 * fibre[:, None])
        k = np.where((a < .46)[:, None], srgb((.03, .02, .02)), np.where((a < .80)[:, None], iris, srgb((.09, .05, .04))))
        for way, size in ((A(-.36, .40, 1), .19), (A(.30, -.34, 1), .085)): k = np.maximum(k, step(size, size * .75, np.arccos(np.clip(n.reshape(-1, 3) @ unit(way), -1, 1)))[:, None])   # catchlights
        m = res * 2 + 1; i = np.array([(a * m + b, (a + 1) * m + b, a * m + b + 1, a * m + b + 1, (a + 1) * m + b, (a + 1) * m + b + 1) for a in range(res - 1) for b in range(m - 1)]).reshape(-1, 3)
        out.append((from_head(v.reshape(-1, 3)), n.reshape(-1, 3) @ HR.T, k, i))
    n = len(out[0][0]); return [np.concatenate([out[0][j], out[1][j] + (n if j == 3 else 0)]) for j in range(4)]

def snowball(n):
    v, f = [], []; g = np.arange(-3.6, 3.6, .22, F); P = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1)
    fn = lambda p: np.linalg.norm(p, axis=-1) - 2.95 - .35 * (noise(p.reshape(-1, 3), 1.7).reshape(p.shape[:-1]) - .5) - .16 * noise(p.reshape(-1, 3), .5).reshape(p.shape[:-1])
    v, f, m, _ = measure.marching_cubes(fn(P), 0, spacing=(.22,) * 3, gradient_direction='ascent'); v = (v - 3.6).astype(F)
    if n < len(f): v, f = fs.simplify(v, f.astype(np.int32), target_reduction=1 - n / len(f))
    if (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * v[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    e = np.eye(3, dtype=F) * .15; m = unit(np.stack([fn(v + d) - fn(v - d) for d in e], -1))
    return v + BALL, m, srgb((.93, .96, .99)) * np.ones((len(v), 1), F) * (.75 + .25 * step(-2.5, 1, v[:, 1:2])), f
def glb(path, parts):
    blob = b''; views, acc, meshes, nodes, mats = [], [], [], [], []
    def put(a, comp, typ, target, **k):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob += a.tobytes()
        acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' else a.size, type=typ, **k)); return len(acc) - 1
    for name, (v, n, c, i), rough, two in parts:
        v = (v / 100 * SCALE).astype('<f4'); at = dict(POSITION=put(v, 5126, 'VEC3', 34962, min=v.min(0).tolist(), max=v.max(0).tolist()), NORMAL=put(unit(n).astype('<f4'), 5126, 'VEC3', 34962))
        c = np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1); at['COLOR_0'] = put(np.round(c * 65535).astype('<u2'), 5123, 'VEC4', 34962, normalized=True)
        ix = put(i.astype('<u4').reshape(-1), 5125, 'SCALAR', 34963); mats.append(dict(name=name, doubleSided=two, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=rough)))
        meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=ix, material=len(mats) - 1)])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
    blob += b'\0' * (-len(blob) % 4); nodes.append(dict(name='snow_monkey', children=list(range(len(nodes)))))
    j = json.dumps(dict(asset=dict(version='2.0', generator='snow-monkey/source/monkey.py'), scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, meshes=meshes, materials=mats, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    t = sum(len(p[1][3]) for p in parts); lo = np.min([p[1][0].min(0) for p in parts], 0); hi = np.max([p[1][0].max(0) for p in parts], 0)
    print(path, t, 'triangles', round((28 + len(j) + len(blob)) / 1e6, 1), 'MB, size cm', np.round((hi - lo) * SCALE, 1))

LEVELS = dict(high=((50000, 7000, 10000), 150000, .17, 2, 1., 40), game=((14000, 2600, 4500), 40000, .33, 2, 1.03, 26), light=((3200, 700, 1300), 13000, .66, 2, 1.05, 14))
for name in sys.argv[2:] or LEVELS:
    lv, count, wide, segs, long, er = LEVELS[name]
    v, f = skin(lv); n = grad(v); b = bare(v); c = skin_colour(v, n, b) * (shade(v, n) * .6 + .4)[:, None]
    print(name, 'skin', len(f))
    glb(f'{OUT}/snow-monkey-{name}.glb', [('skin', (v, n, c, f), .58, False), ('coat', hair(v, f, count, wide, segs, long), .85, True), ('eyes', eyes(er), .08, False), ('snowball', snowball(lv[1]), .9, False)])
