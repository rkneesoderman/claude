"""python monkey.py <out folder>: a Japanese macaque (snow monkey) sitting in its winter coat.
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
HEAD = A(0, 49.5, 5.5)
def rot(yaw, pitch, roll):
    y, p, r = np.radians([yaw, pitch, roll]); c, s = np.cos, np.sin
    return (np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]) @ np.array([[1, 0, 0], [0, c(p), -s(p)], [0, s(p), c(p)]])
            @ np.array([[c(r), -s(r), 0], [s(r), c(r), 0], [0, 0, 1]])).astype(F)
HR = rot(9, 4, -3)
to_head = lambda p: (p - HEAD) @ HR
from_head = lambda q: q @ HR.T + HEAD
LIMB = {  # start, end, radii, hair length
    'armL': (A(9, 36.5, .5), A(14.2, 25.5, 2.5), 4.3, 3.1, 3.6), 'foreL': (A(14.2, 25.5, 2.5), A(11.2, 26.3, 14), 2.9, 1.75, 2.7),
    'armR': (A(-9, 36.5, .5), A(-14.4, 25.2, 2.8), 4.3, 3.1, 3.6), 'foreR': (A(-14.4, 25.2, 2.8), A(-9.4, 26, 14), 2.9, 1.75, 2.7)}
for s, x in (('L', 1), ('R', -1)):
    LIMB['thigh' + s] = (A(x * 7, 9.5, -3), A(x * 11, 19, 12), 7, 4.2, 3.2)
    LIMB['shin' + s] = (A(x * 11, 19, 12), A(x * 9, 4.2, 11.5), 4, 2.1, 2.6)
LIMB['tail'] = (A(0, 11, -14), A(1.5, 8.5, -22.5), 1.8, 1.2, 2.6)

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
fing = [(-1.35, 3.7, 4.0, .50, C(.30, .45, .35), -.22), (-.45, 4.2, 5.0, .55, C(.28, .5, .3), -.07), (.45, 4.3, 5.2, .56, C(.22, .42, .32), .06), (1.35, 3.9, 4.5, .54, C(.16, .36, .3), .2)]
fing2 = [(a, b, l, r, C(c[0] + .15, c[1] + .1, c[2] + .1), f * .7) for a, b, l, r, c, f in fing]
toes = [(-1.7, 7.6, 3.9, .60, C(.0, .30, .28), -.2), (-.6, 8.3, 4.6, .64, C(-.05, .32, .3), -.06), (.5, 8.4, 4.7, .65, C(-.05, .32, .3), .06), (1.55, 7.9, 4.3, .64, C(-.02, .3, .3), .18)]
H = {}
for s, x in (('L', 1), ('R', -1)):
    a = LIMB['fore' + s][1]
    H['hand' + s] = digits(a, A(-.05, -.2, 1) if x > 0 else A(.3, -.42, .9), A(0, 1, .2), -x if x > 0 else 1, 1.35, fing if x > 0 else fing2, (1.75, 1.6, 3.0, .55, C(.25, .2, .2), .75))
    H['foot' + s] = digits(A(x * 9, 1.75, 11.3), A(x * .16, -.035, 1), A(0, 1, 0), -x, 1.6, toes, (2.2, 4.6, 4.2, .78, C(.02, .12, .2), .65))

EYE = [A(x * 1.85, .55, 5.42) for x in (1, -1)]; ER = .86
def head(q):
    m = np.abs(q[..., 0]); x, y, z = q[..., 0], q[..., 1], q[..., 2]; w = np.stack([m, y, z], -1)
    d = ell(q, (0, 1.2, -1.2), (5.9, 5.5, 6.8))
    d = smin(d, ell(q, (0, -1.7, 2.2), (4.4, 5.0, 4.1)), 1.5)
    d = smin(d, cone(w, A(0, 1.75, 6.15), A(2.9, 1.62, 5.35), .80, .74), .7)        # brow
    d = smin(d, ell(w, (2.75, -1.1, 4.5), (1.35, 1.3, 1.4)), 1.2)                  # cheekbone
    d = smin(d, ell(q, (0, -2.75, 6.7), (2.2, 1.75, 2.9)), 1.1)                  # muzzle
    d = smin(d, cone(q, A(0, 1.0, 6.0), A(0, -1.55, 8.8), .66, .56), .9)          # bridge of the nose
    d = smin(d, ell(w, (.50, -1.75, 9.05), (.50, .46, .55)), .35)
    d = smin(d, ell(q, (0, -4.4, 6.0), (1.75, 1.15, 2.5)), .6)                  # jaw
    ym = -3.72 - .05 * x**2 + .12 * np.exp(-(x / .5)**2)
    front = step(4.6, 6.2, z)
    d = d + front * (.30 * np.exp(-((y - ym) / .13)**2) - .07 * np.exp(-((y - ym - .38) / .26)**2) - .06 * np.exp(-((y - ym + .4) / .27)**2)) * step(2.9, 2.3, m)
    d = d + .10 * np.exp(-(x / .11)**2) * step(-2.25, -2.6, y) * step(-3.6, -3.2, y) * front   # groove under the nose
    e = w - A(.42, -1.98, 9.5); c, s = np.cos(.6), np.sin(.6)                       # slanted nostrils
    e = np.stack([e[..., 0] * c + e[..., 1] * s, -e[..., 0] * s + e[..., 1] * c, e[..., 2]], -1)
    d = smax(d, -ell(e, (0, 0, 0), (.33, .15, .55)), .12)
    # lids: a bulge over the eyeball, opened with an almond
    c = EYE[0]; u, v = m - c[0], y - c[1]; r = np.linalg.norm(w - c, axis=-1)
    d = smin(d, r - ER - .15, .45)
    v2 = v - .10 * u
    al = np.maximum(np.sqrt(u**2 + (v2 + .915)**2) - 1.215, np.sqrt(u**2 + (v2 - .77)**2) - 1.11)
    d = smax(d, np.minimum(np.minimum(-al, r - ER + .07), z - c[2] + .3), .07)
    # creases: below the eyes, across the brow, down the cheeks
    f = step(3.6, 5.2, z) * step(3.5, 2.9, m)
    for off, dep in ((1.3, .065), (1.6, .05), (1.95, .035)): d = d + f * dep * np.exp(-((np.sqrt((u * .85)**2 + (v * 1.05)**2) - off) / .075)**2) * step(-.1, -.7, v)
    d = d + f * .06 * np.exp(-((np.sqrt((u * .8)**2 + v**2) - 1.32) / .08)**2) * step(.2, .6, v)
    d = d + f * .012 * np.sin(m * 7.5 + y * 1.6 + 1.5 * np.sin(y * 1.3)) * step(2.3, 3.0, m) * step(.2, -1, y)
    # ears
    e = w - A(5.75, -.2, -1.3); c, s = np.cos(.38), np.sin(.38)
    e = np.stack([e[..., 0] * c + e[..., 2] * s, e[..., 1], -e[..., 0] * s + e[..., 2] * c], -1)
    ear = smax(ell(e, (0.3, 0, 0), (.7, 1.6, 1.35)), -ell(e, (.85, .1, .2), (.6, 1.15, .9)), .25)
    return smin(d, ear, .4)

def torso(p):
    d = ell(p, (0, 10, -6), (12, 10, 10.5)); d = smin(d, ell(p, (0, 19, -5), (11.3, 11.5, 10)), 5)
    d = smin(d, ell(p, (0, 31, -3.8), (9.8, 10.5, 8.2)), 5); d = smin(d, cone(p, A(-6.5, 37.5, -1.5), A(6.5, 37.5, -1.5), 4.6, 4.6), 4)
    return smin(d, cone(p, A(0, 38, -1), A(0, 47, 2.8), 6.4, 5.4), 4)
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
        d = smin(d, cone(p, A(x * 9, 4.2, 11.5), A(x * 8.9, 1.9, 10.4), 2.1, 1.85), 1)   # heel
    for h in H.values():
        n = np.linalg.norm(p - h['o'] - h['d'] * 6, axis=-1) < 13
        if n.any(): d[n] = smin(d[n], extremity(p[n], h), .7)
    q = to_head(p); n = np.linalg.norm(q, axis=-1) < 13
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
PATCH = {'head': (HEAD + A(0, 0, 1), 10.4)}
for k, h in H.items(): PATCH[k] = (h['o'] + h['d'] * 6, 7.6 if k[:2] == 'ha' else 8.8)
def skin(level):
    head_n, hand_n, body_n = level; V, I, n = [], [], 0
    def add(v, f, keep):
        nonlocal n
        f = f[keep(v[f].mean(1))]; u, i = np.unique(f, return_inverse=True); V.append(v[u]); I.append(i.reshape(-1, 3) + n); n += len(u)
    for k, (c, r) in PATCH.items():
        v, f = surface(c - r - .3, c + r + .3, .11 if k == 'head' else .115, head_n if k == 'head' else hand_n)
        add(v, f, lambda m: np.linalg.norm(m - c, axis=1) < r)
    v, f = surface(A(-22, -1, -27), A(22, 58, 28), .33, body_n)
    add(v, f, lambda m: np.min([np.linalg.norm(m - c, axis=1) - r for c, r in PATCH.values()], 0) > -.5)
    return np.concatenate(V), np.concatenate(I)

# ---------- what grows where ----------
def bare(p): return many(bare_, p)
def bare_(p):  # 1 on naked skin, 0 in the coat
    q = to_head(p); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    half = np.interp(y, [-5.4, -4.5, -3, -1, .8, 1.9, 2.7], [.6, 1.9, 2.9, 3.6, 3.45, 2.5, .5])
    b = step(.35, -.35, x - half + .5 * (noise(p, .7) - .5)) * step(2.4, 3.4, z) * (y > -5.5) * (y < 2.8)
    ear = (x > 5.6) & (np.abs(y + .2) < 1.7) & (np.abs(z + 1.2) < 1.7); b = np.maximum(b, ear * .9)
    for k, h in H.items():
        e = p - h['o']; t = e @ h['d']; n = grad(p) @ h['up'] if (np.linalg.norm(e - h['d'] * 6, axis=1) < 9.5).any() else np.zeros(len(p), F); end = 4.6 if k[:2] == 'ha' else 8.5
        near = (np.linalg.norm(e - h['d'] * 6, axis=1) < 9.5) & (t > -.5) & (extremity(p, h) < .45)
        b = np.where(near, np.maximum(b, np.maximum(step(end - 1, end + .6, t), step(.15, -.25, n) * step(-1.2, .3, t))), b)
    return b
def coat(p, n):  # direction and length of the hair
    keys = ['torso'] + list(LIMB); D = np.stack([torso(p)] + [cone(p, a, b, ra, rb) for a, b, ra, rb, _ in LIMB.values()], 1)
    W = np.exp(-(D - D.min(1, keepdims=True)) / 1.1); W /= W.sum(1, keepdims=True)
    y = p[:, 1]; back = step(2, -6, p[:, 2])
    L = W[:, 0] * (2.7 + 1.3 * back + .7 * step(28, 38, y)); down = np.stack([p[:, 0] * .025, -np.ones(len(p)), -.25 + .1 * back], -1); V = W[:, :1] * unit(down)
    for i, (a, b, ra, rb, l) in enumerate(LIMB.values()): L = L + W[:, i + 1] * l; V = V + W[:, i + 1:i + 2] * unit(b - a + A(0, {'arm': -7, 'for': -3, 'thi': -13}.get(list(LIMB)[i][:3], 0), 0))
    for k, h in H.items():
        t = (p - h['o']) @ h['d']; w = step(-2, 1.5, t) * (extremity(p, h) < .8); L = L * (1 - w) + w * (1.0 if k[:2] == 'ha' else 1.1); V = V * (1 - w)[:, None] + w[:, None] * h['d']
    q = to_head(p); r = np.linalg.norm(q - A(0, -.5, 0), axis=1); w = step(9.2, 7.2, r)
    x, qy, z = q.T; side = step(1.5, 4.5, np.abs(x)) * step(2.2, -1.5, qy); low = step(-2, -5, qy)
    f = unit(q - A(0, .3, 7.5)) + np.stack([np.sign(x) * .75 * side, -.45 * side - .5 * low, -.35 * np.ones(len(p))], -1)
    l = .65 + 1.35 * step(4.5, -3, z) + 2.7 * side * step(4.9, 1.8, z) + 1.0 * low * step(5.5, 2, z)
    L = L * (1 - w) + w * l; V = V * (1 - w)[:, None] + w[:, None] * (unit(f) @ HR.T)
    V = V + .55 * np.stack([noise(p + 7 * k, 4.5) - .5 for k in (1, 2, 3)], -1)
    return unit(V - n * (V * n).sum(1, keepdims=True)), L * (.78 + .44 * noise(p + 50, 3)), W
def shade(p, n, reach=1.):  # soft contact shadow
    o = np.zeros(len(p), F)
    for d, w in ((.6, .5), (1.6, .3), (3.5, .2), (7, .12)): o += w * np.clip(1 - many(body, p + n * d * reach) / (d * reach), 0, 1.3)
    return np.clip(1 - .85 * o, .16, 1)
srgb = lambda c: np.asarray(c, F)**2.2
def pelt(p, n):
    y = p[:, 1]; q = to_head(p); front = step(-1, 6, p[:, 2] + n[:, 2] * 4) * step(.1, .7, n[:, 2]) * step(12, 6, np.abs(p[:, 0])); hd = step(9.5, 7.5, np.linalg.norm(q, axis=1))
    c = srgb((.565, .49, .405)) * np.ones((len(p), 1), F)
    mix = lambda c, t, w: c + (srgb(t) - c) * np.clip(w, 0, 1)[:, None]
    c = mix(c, (.755, .71, .65), .85 * front * (1 - hd)); c = mix(c, (.55, .47, .375), hd * step(.5, 4, q[:, 1]) * .8)
    c = mix(c, (.71, .65, .575), hd * step(1.5, -2, q[:, 1]) * .75); c = mix(c, (.67, .585, .475), .6 * step(.5, .85, noise(p + 20, 5)))
    c = mix(c, (.47, .40, .33), .5 * step(.55, .9, noise(p + 80, 3.5)))
    for h in H.values(): c = mix(c, (.47, .40, .34), .6 * step(8, 2, np.linalg.norm(p - h['o'] - h['d'] * 3, axis=1)))
    return c
def skin_colour(p, n, b):
    q = to_head(p); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; hd = np.linalg.norm(q, axis=1) < 11
    red = srgb((.76, .385, .335)) * np.ones((len(p), 1), F); mix = lambda c, t, w: c + (srgb(t) - c) * np.clip(w, 0, 1)[:, None]
    e = np.sqrt((x - 1.85)**2 + ((y - .55) * 1.1)**2)
    red = mix(red, (.87, .56, .49), .75 * np.exp(-((e - .95) / .3)**2)); red = mix(red, (.70, .31, .275), .7 * step(1.2, 2.2, e) * step(3.9, 2.8, e) * step(-2.6, -1, y))
    red = mix(red, (.80, .52, .46), .7 * step(-1.9, -2.8, y)); red = mix(red, (.60, .27, .25), .55 * step(.45, .75, noise(p, 1.1)) * (y > -2.5)); red = mix(red, (.90, .60, .53), .3 * noise(p + 9, .35))
    red = mix(red, (.33, .15, .14), .85 * np.exp(-((y + 3.72 + .05 * x**2) / .10)**2) * (x < 2.5) * (z > 5.5)); red = mix(red, (.17, .08, .08), step(.5, .2, np.sqrt((x - .42)**2 * 1.4 + (y + 1.98)**2 * 4)) * (z > 8.8))
    red = mix(red, (.24, .13, .11), step(.24, .05, np.abs(np.linalg.norm(np.stack([x - 1.85, y - .55, z - 5.42], -1), axis=1) - ER)) * step(1.12, .95, e) * .8)
    hand = srgb((.50, .37, .33)) * np.ones((len(p), 1), F); hand = mix(hand, (.62, .45, .40), .6 * noise(p, .8))
    for h in H.values():
        for c, v, u, r in h['nails']:
            k = p - c; hand = mix(hand, (.20, .16, .15), step(1.25, 1.0, np.sqrt((k @ v / (r * 1.3))**2 + (k @ np.cross(u, v) / (r * .95))**2 + (k @ u / (r * .7))**2)))
    c = np.where(hd[:, None], red, hand); c = c * (.55 + .45 * b[:, None]) + (1 - b[:, None]) * 0
    return c * b[:, None] + pelt(p, n) * .30 * (1 - b[:, None])

def hair(v, f, count, wide, segs, long=1.):
    rng = np.random.default_rng(3); a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
    m = v[f].mean(1); n = grad(m); L = coat(m, n)[1]; dens = a * (1 / np.clip(L, .7, 4))**.9 * (1 + 1.2 * (np.linalg.norm(to_head(m), axis=1) < 9)) * (m[:, 1] > .25)
    t = rng.choice(len(f), count, p=dens / dens.sum()); r = rng.random((count, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r)
    p = (v[f[t, 0]] + (v[f[t, 1]] - v[f[t, 0]]) * r[:, :1] + (v[f[t, 2]] - v[f[t, 0]]) * r[:, 1:]).astype(F)
    p = p[rng.random(count) > bare(p) * 1.02 + .0]; n = grad(p); V, L, _ = coat(p, n); N = len(p)
    L = L * long * rng.uniform(.62, 1.12, N); edge = bare(p); L *= 1 - .5 * edge
    lift = .42 + .25 * rng.random(N); g = A(0, -1, 0)
    pts = [p - n * .12]; d = unit(V * np.cos(lift)[:, None] + n * np.sin(lift)[:, None] + rng.normal(0, .10, (N, 3)))
    for k in range(segs):
        q = pts[-1] + d * (L / segs)[:, None]; s = many(body, q); q = q + n * np.maximum(.10 + .10 * k - s, 0)[:, None]; q[:, 1] = np.maximum(q[:, 1], .06); pts.append(q)
        d = unit(d + (V * .35 + g * .22) / segs * 2)
    # neighbouring hairs draw together at the tips into locks
    pick = rng.choice(N, max(N // 34, 1), replace=False); tree = cKDTree(p[pick]); dist, near = tree.query(p + rng.normal(0, .12, (N, 3)))
    pull = .62 * step(2.2, .3, dist) * step(.8, 2, L)
    for k in range(1, segs + 1): pts[k] = pts[k] + (pts[k][pick][near] - pts[k]) * (pull * (k / segs)**1.4)[:, None]
    P = np.stack(pts, 1).astype(F); w = wide * np.clip(L / 2.6, .32, 1.15)**.8 * rng.uniform(.7, 1.25, N)
    ax = unit(P[:, -1] - P[:, 0]); side = unit(np.cross(ax, n) + rng.normal(0, .28, (N, 3))); side = unit(side - ax * (side * ax).sum(1, keepdims=True))
    prof = np.array([1., 1., .72, .4])[:segs] if segs > 2 else np.array([1., .75])[:segs]
    rows = [P[:, k] + side * (w * prof[k] / 2 * j)[:, None] for k in range(segs) for j in (1, -1)] + [P[:, segs]]
    X = np.stack(rows, 1); m = X.shape[1]; face = np.cross(ax, side); face *= np.sign((face * n).sum(1, keepdims=True))
    tone = pelt(p, n) * rng.normal(1, .13, (N, 1)).clip(.6, 1.4).astype(F); ao = shade(P[:, -1], n)
    u = np.array([k / segs for k in range(segs) for _ in (1, -1)] + [1.]); ramp = .30 + .78 * u**.8
    col = tone[:, None] * (ramp[None, :, None] * (.30 + .70 * ao)[:, None, None]) * (1 + np.array([.05, .0, -.08])[None, None] * u[None, :, None])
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
        a = T.ravel(); fibre = noise(np.stack([np.cos(Q.ravel()) * 3, np.sin(Q.ravel()) * 3, a * 0], -1) * 4, 1); k = np.zeros((a.size, 3), F)
        iris = srgb((.50, .29, .12)) * (.6 + .7 * fibre[:, None]) * (1 - .35 * step(.45, .62, a))[:, None]; white = srgb((.40, .27, .20))
        k = np.where((a < .24)[:, None], srgb((.03, .02, .02)), np.where((a < .64)[:, None], iris, np.where((a < .70)[:, None], srgb((.10, .06, .05)), white)))
        lid = step(.75, .15, (v[..., 1].ravel() - c[1])); k = k * (.45 + .55 * lid)[:, None]
        m = res * 2 + 1; i = np.array([(a * m + b, (a + 1) * m + b, a * m + b + 1, a * m + b + 1, (a + 1) * m + b, (a + 1) * m + b + 1) for a in range(res - 1) for b in range(m - 1)]).reshape(-1, 3)
        out.append((from_head(v.reshape(-1, 3)), n.reshape(-1, 3) @ HR.T, k, i))
    n = len(out[0][0]); return [np.concatenate([out[0][j], out[1][j] + (n if j == 3 else 0)]) for j in range(4)]

def glb(path, parts):
    blob = b''; views, acc, meshes, nodes, mats = [], [], [], [], []
    def put(a, comp, typ, target, **k):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob += a.tobytes()
        acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' else a.size, type=typ, **k)); return len(acc) - 1
    for name, (v, n, c, i), rough, two in parts:
        v = (v / 100).astype('<f4'); at = dict(POSITION=put(v, 5126, 'VEC3', 34962, min=v.min(0).tolist(), max=v.max(0).tolist()), NORMAL=put(unit(n).astype('<f4'), 5126, 'VEC3', 34962))
        c = np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1); at['COLOR_0'] = put(np.round(c * 65535).astype('<u2'), 5123, 'VEC4', 34962, normalized=True)
        ix = put(i.astype('<u4').reshape(-1), 5125, 'SCALAR', 34963); mats.append(dict(name=name, doubleSided=two, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=rough)))
        meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=ix, material=len(mats) - 1)])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
    blob += b'\0' * (-len(blob) % 4); nodes.append(dict(name='snow_monkey', children=list(range(len(nodes)))))
    j = json.dumps(dict(asset=dict(version='2.0', generator='snow-monkey/source/monkey.py'), scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, meshes=meshes, materials=mats, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    t = sum(len(p[1][3]) for p in parts); lo = np.min([p[1][0].min(0) for p in parts], 0); hi = np.max([p[1][0].max(0) for p in parts], 0)
    print(path, t, 'triangles', round((28 + len(j) + len(blob)) / 1e6, 1), 'MB, size cm', np.round(hi - lo, 1))

LEVELS = dict(high=((50000, 7000, 10000), 135000, .19, 2, 1., 24), game=((14000, 2600, 4500), 36000, .37, 2, 1.03, 14), light=((3200, 700, 1300), 11000, .82, 2, 1.05, 8))
for name in sys.argv[2:] or LEVELS:
    lv, count, wide, segs, long, er = LEVELS[name]
    v, f = skin(lv); n = grad(v); b = bare(v); c = skin_colour(v, n, b) * (shade(v, n) * .6 + .4)[:, None]
    print(name, 'skin', len(f))
    glb(f'{OUT}/snow-monkey-{name}.glb', [('skin', (v, n, c, f), .58, False), ('coat', hair(v, f, count, wide, segs, long), .85, True), ('eyes', eyes(er), .08, False)])
