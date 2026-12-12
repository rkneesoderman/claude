"""Trees, rocks, monkeys, snacks and signs for Jigokudani (Real): deterministic for a given seed."""
import math

import numpy as np

from . import terrain

BOX = (-1650.0, 230.0, -430.0, 280.0)
RING = (terrain.X0, terrain.X1, terrain.Y0, terrain.Y1)
CLEAR = 0.8                                  # beyond a path's half width
TREE_STEP = 5.0                              # jittered-grid cell near the paths
KEEP_BOX, KEEP_RING = 0.30, 0.13             # fraction of cells kept away from the paths (≈9 m and ≈14 m spacing)
PARK_CORE_X = -200.0                         # east of here: the park and the inn (bare trees, monkeys)

BOARDS = [  # (name, metres from the entrance, text)
    ("Board_A", 300, "A  Jigokudani Yaen-koen 1.3 km / from entrance 0.3 km"),
    ("Board_B", 600, "B  Jigokudani Yaen-koen 1.0 km / from entrance 0.6 km"),
    ("Board_C", 700, "C  Jigokudani Yaen-koen 0.9 km / from entrance 0.7 km"),
    ("Board_D", 900, "D  Jigokudani Yaen-koen 0.7 km / from entrance 0.9 km"),
    ("Board_E", 1300, "E  ALMOST THERE / from entrance 1.3 km"),
]
SIGNPOSTS = [  # (name, point key or (x, y), text) - ASCII: the editor's default font has no Japanese
    ("Sign_AlmostThere", (-445.0, 45.0), "ALMOST THERE  1.3 km"),
    ("Sign_Shelter", "shelter_board", "A day in the life of a snow monkey"),
    ("Sign_History", "history_board", "Yumichi: the old road to the hot springs"),
    ("Sign_Post07", "signpost_07", "Jigokudani hot spring / geyser / Monkey Park 0.8 km  |  Kanbayashi 0.9 km"),
    ("Sign_Map", "map_board", "120 m to the hot spring (monkey pool)"),
    ("Sign_Ticket", "ticket", "Snow Monkey Park  -  Admission"),
]


def _segs(polys):
    a, b, hw = [], [], []
    for poly, half in polys:
        for p, q in zip(poly, poly[1:]):
            a.append(p)
            b.append(q)
            hw.append(half)
    return np.array(a, float), np.array(b, float), np.array(hw, float)


def _seg_dist(px, py, A, B):
    """Distance from each point to the nearest of the segments A->B: arrays (n,) and (m, 2)."""
    best = np.full(px.shape, np.inf)
    idx = np.zeros(px.shape, int)
    for k in range(len(A)):
        ax, ay = A[k]
        bx, by = B[k]
        L2 = (bx - ax) ** 2 + (by - ay) ** 2
        if L2 == 0:
            t = np.zeros_like(px)
        else:
            t = np.clip(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / L2, 0, 1)
        d = np.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)))
        m = d < best
        best[m] = d[m]
        idx[m] = k
    return best, idx


class Blocker:
    """Exact keep-out test: every path (half width + CLEAR) and every building (footprint + pad)."""

    def __init__(self, feats):
        polys = [(p, terrain.PATH_WIDTH[n] / 2 + CLEAR) for n, p in feats["paths"].items()]
        self.A, self.B, self.hw = _segs(polys)
        self.blds = feats["buildings"]

    def on_path(self, px, py):
        out = np.zeros(px.shape, bool)
        for k in range(len(self.A)):
            ax, ay = self.A[k]
            bx, by = self.B[k]
            r = self.hw[k]
            near = (px > min(ax, bx) - r) & (px < max(ax, bx) + r) & (py > min(ay, by) - r) & (py < max(ay, by) + r)
            if not near.any():
                continue
            qx, qy = px[near], py[near]
            L2 = (bx - ax) ** 2 + (by - ay) ** 2
            t = np.zeros_like(qx) if L2 == 0 else np.clip(((qx - ax) * (bx - ax) + (qy - ay) * (by - ay)) / L2, 0, 1)
            d = np.hypot(qx - (ax + t * (bx - ax)), qy - (ay + t * (by - ay)))
            out[np.flatnonzero(near)[d < r]] = True
        return out

    def in_building(self, px, py, pad=1.0):
        out = np.zeros(px.shape, bool)
        for b in self.blds:
            a = math.radians(b["yaw_deg"])
            u = (px - b["cx"]) * math.cos(a) + (py - b["cy"]) * math.sin(a)
            v = -(px - b["cx"]) * math.sin(a) + (py - b["cy"]) * math.cos(a)
            out |= (np.abs(u) <= b["length"] / 2 + pad) & (np.abs(v) <= b["width"] / 2 + pad)
        return out

    def blocked(self, px, py, pad=1.0):
        return self.on_path(px, py) | self.in_building(px, py, pad)


def _slope_deg(grid):
    gy, gx = np.gradient(grid.z.astype(float), grid.d)
    return np.degrees(np.arctan(np.hypot(gx, gy)))


def _cell(grid, x, y):
    j = np.clip(np.round((x - grid.x0) / grid.d).astype(int), 0, grid.nx - 1)
    i = np.clip(np.round((y - grid.y0) / grid.d).astype(int), 0, grid.ny - 1)
    return i, j


def _h_many(grid, x, y):
    return np.array([grid.h(a, b) for a, b in zip(x, y)])


def _pool_r(feats, x, y):
    cx, cy = feats["points"]["pool"]
    a = math.radians(156.0)
    u = (x - cx) * math.cos(a) + (y - cy) * math.sin(a)
    v = -(x - cx) * math.sin(a) + (y - cy) * math.cos(a)
    return np.hypot(u / 5.7, v / 3.05)


def _walk(poly, s):
    """Point and unit tangent at arclength s along poly."""
    for p, q in zip(poly, poly[1:]):
        L = math.dist(p, q)
        if s <= L or q is poly[-1]:
            t = min(max(s / L, 0), 1) if L else 0
            return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t), ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
        s -= L
    return poly[-1], (1.0, 0.0)


def _length(poly):
    return sum(math.dist(p, q) for p, q in zip(poly, poly[1:]))


def scatter(grid, feats, river, seed=7):
    rng = np.random.default_rng(seed)
    blk = Blocker(feats)
    slope = _slope_deg(grid)
    walked = [(feats["paths"][n], 0) for n in terrain.WALK_ORDER]
    WA, WB, _ = _segs(walked)
    rpoly = [(x, y) for x, y, _ in river]
    rdist, _ = terrain._dist_field(grid, rpoly, 30.0)

    # ---- trees: a jittered grid, thinned away from the paths
    xs = np.arange(RING[0] + TREE_STEP / 2, RING[1], TREE_STEP)
    ys = np.arange(RING[2] + TREE_STEP / 2, RING[3], TREE_STEP)
    X, Y = np.meshgrid(xs, ys)
    px = (X + rng.uniform(-0.38, 0.38, X.shape) * TREE_STEP).ravel()
    py = (Y + rng.uniform(-0.38, 0.38, X.shape) * TREE_STEP).ravel()
    keep_roll = rng.uniform(0, 1, px.shape)
    kind_roll = rng.uniform(0, 1, px.shape)
    scale = rng.uniform(0.8, 1.25, px.shape)
    yaw = rng.uniform(0, 360, px.shape)
    inbox = (px > BOX[0]) & (px < BOX[1]) & (py > BOX[2]) & (py < BOX[3])
    # distance to walked paths, coarse first then exact where it matters
    pd = np.full(px.shape, np.inf)
    cand = inbox | (keep_roll < KEEP_RING)
    pd[cand], _ = _seg_dist(px[cand], py[cand], WA, WB)
    near_path = pd < 70
    keep = np.where(near_path, True, np.where(inbox, keep_roll < KEEP_BOX, keep_roll < KEEP_RING))
    ci, cj = _cell(grid, px, py)
    keep &= slope[ci, cj] < 50
    keep &= rdist[ci, cj] > 5.5
    keep &= _pool_r(feats, px, py) > 2.2
    idx = np.flatnonzero(keep)
    bad = blk.blocked(px[idx], py[idx], 1.0)
    idx = idx[~bad]
    trees = []
    for k in idx:
        x, y = float(px[k]), float(py[k])
        bare_p = 0.8 if (rdist[ci[k], cj[k]] < 25 or x > PARK_CORE_X) else (0.3 if near_path[k] else 0.15)
        kind = "bare" if kind_roll[k] < bare_p else "cedar"
        trees.append((round(x, 2), round(y, 2), round(grid.h(x, y) - 0.2, 3), kind,
                      round(float(scale[k]), 3), round(float(yaw[k]), 1)))

    # ---- rocks: boulders in the river through the park stretch, and around the pool
    rocks = []
    acc = 0.0
    for (x0, y0, z0), (x1, y1, _) in zip(river, river[1:]):
        L = math.dist((x0, y0), (x1, y1))
        acc += L
        if not (-600 <= x0 <= 200) or acc < 5.0:
            continue
        acc = 0.0
        nx, ny = -(y1 - y0) / L, (x1 - x0) / L
        o = rng.uniform(-3.5, 3.5)
        rocks.append((x0 + nx * o, y0 + ny * o, z0 - 0.15, rng.uniform(0.5, 1.6), rng.uniform(0, 360)))
    pcx, pcy = feats["points"]["pool"]
    for k in range(18):
        r = rng.uniform(1.75, 2.3)
        u, v = 5.7 * r * math.cos(2 * math.pi * k / 18), 3.05 * r * math.sin(2 * math.pi * k / 18)
        c, s = math.cos(math.radians(156.0)), math.sin(math.radians(156.0))
        x, y = pcx + u * c - v * s, pcy + u * s + v * c
        rocks.append((x, y, grid.h(x, y) - 0.1, rng.uniform(0.6, 1.2), rng.uniform(0, 360)))
    if rocks:
        R = np.array([r[:2] for r in rocks])
        ok = ~blk.blocked(R[:, 0], R[:, 1], 1.0)
        rocks = [tuple(round(float(v), 3) for v in r) for r, o in zip(rocks, ok) if o]

    # ---- monkeys
    pg = feats["pool_ground"]
    monkeys = []

    def ground_ok(x, y):
        if blk.in_building(np.array([x]), np.array([y]), 0.3)[0]:
            return False
        z = grid.h(x, y)
        i, j = _cell(grid, np.array([x]), np.array([y]))
        return (z > terrain.river_z_near(river, x, y) + 0.1 and slope[i[0], j[0]] < 35
                and _pool_r(feats, np.array([x]), np.array([y]))[0] > 1.7
                and BOX[0] <= x <= BOX[1] and BOX[2] <= y <= BOX[3])

    def place_ground(n, sample):
        got, tries = 0, 0
        while got < n and tries < 5000:
            tries += 1
            x, y = sample()
            if ground_ok(x, y):
                monkeys.append((round(x, 2), round(y, 2), round(grid.h(x, y), 3), "ground", -1))
                got += 1
        assert got == n, "could not place monkeys"

    # in the pool
    c, s = math.cos(math.radians(156.0)), math.sin(math.radians(156.0))
    bath = []
    while len(bath) < 22:
        u, v = rng.uniform(-1, 1, 2)
        if u * u + v * v > 0.8 ** 2:
            continue
        x, y = pcx + 5.7 * u * c - 3.05 * v * s, pcy + 5.7 * u * s + 3.05 * v * c
        if all(math.dist((x, y), b) >= 0.8 for b in bath):
            bath.append((x, y))
    monkeys += [(round(x, 2), round(y, 2), round(pg - 0.7, 3), "bath", -1) for x, y in bath]

    def disc(cx, cy, r):
        def f():
            a, d = rng.uniform(0, 2 * math.pi), r * math.sqrt(rng.uniform(0, 1))
            return cx + d * math.cos(a), cy + d * math.sin(a)
        return f

    place_ground(30, disc(pcx, pcy, 60.0))
    gx, gy = feats["points"]["geyser"]
    half = [disc(gx, gy, 22.0), disc(-72.0, 30.0, 25.0)]
    place_ground(7, half[0])
    place_ground(7, half[1])
    trail = feats["paths"]["trail"]
    L = _length(trail)

    def on_trail():
        (x, y), (tx, ty) = _walk(trail, L - rng.uniform(0, 150))
        o = rng.uniform(-1.2, 1.2)
        return x - ty * o, y + tx * o

    place_ground(10, on_trail)
    bare = [k for k, t in enumerate(trees) if t[3] == "bare" and math.dist(t[:2], (40.0, 35.0)) < 90]
    pick = rng.choice(len(bare), size=10, replace=False)
    for k in sorted(pick):
        t = trees[bare[k]]
        monkeys.append((t[0], t[1], t[2], "perch", bare[k]))

    # ---- snacks
    def settle(x, y, dx, dy):
        for r in np.arange(0, 25, 0.5):
            for a in np.linspace(0, 2 * math.pi, 16, endpoint=False):
                qx, qy = x + dx * r + math.cos(a) * r * 0.5, y + dy * r + math.sin(a) * r * 0.5
                X_, Y_ = np.array([qx]), np.array([qy])
                i, j = _cell(grid, X_, Y_)
                if (not blk.blocked(X_, Y_, 0.5)[0] and slope[i[0], j[0]] < 30
                        and grid.h(qx, qy) > terrain.river_z_near(river, qx, qy) + 0.3):
                    return (round(float(qx), 2), round(float(qy), 2), round(grid.h(qx, qy), 3))
        raise RuntimeError("no snack spot")

    def unit(dx, dy):
        n = math.hypot(dx, dy) or 1.0
        return dx / n, dy / n

    snacks = []
    sh = next(b for b in feats["buildings"] if b["kind"] == "shelter")
    near_t = min(trail, key=lambda p: math.dist(p, (sh["cx"], sh["cy"])))
    snacks.append(settle(sh["cx"], sh["cy"], *unit(sh["cx"] - near_t[0], sh["cy"] - near_t[1])))
    th = next(b for b in feats["buildings"] if b["kind"] == "teahouse")
    rp = min(rpoly, key=lambda p: math.dist(p, (th["cx"], th["cy"])))
    d = unit(rp[0] - th["cx"], rp[1] - th["cy"])
    snacks.append(settle(th["cx"] + d[0] * (th["length"] / 2 + 2), th["cy"] + d[1] * (th["length"] / 2 + 2), *d))
    up = unit(grid.h(pcx + 1, pcy) - grid.h(pcx - 1, pcy), grid.h(pcx, pcy + 1) - grid.h(pcx, pcy - 1))
    snacks.append(settle(pcx + up[0] * 9, pcy + up[1] * 9, *up))

    # ---- signs
    signs = []
    entrance = feats["paths"]["trailhead_steps"] + trail[1:]
    hw = terrain.PATH_WIDTH["trail"] / 2
    for name, dist, text in BOARDS:
        (x, y), (tx, ty) = _walk(entrance, dist)
        nx, ny = -ty, tx
        side = 1 if grid.h(x + nx * 3, y + ny * 3) < grid.h(x - nx * 3, y - ny * 3) else -1
        sx, sy = x + nx * side * (hw + 1.0), y + ny * side * (hw + 1.0)
        signs.append({"name": name, "x": round(sx, 2), "y": round(sy, 2), "z": round(grid.h(sx, sy), 3),
                      "yaw": round(math.degrees(math.atan2(y - sy, x - sx)), 1), "text": text, "kind": "board"})
    for name, where, text in SIGNPOSTS:
        x, y = feats["points"][where] if isinstance(where, str) else where
        near_t = min((p for n in terrain.WALK_ORDER for p in terrain.resample(feats["paths"][n], 2.0)),
                     key=lambda p: math.dist(p, (x, y)))      # face the nearest walked path
        signs.append({"name": name, "x": x, "y": y, "z": round(grid.h(x, y), 3),
                      "yaw": round(math.degrees(math.atan2(near_t[1] - y, near_t[0] - x)), 1), "text": text,
                      "kind": "post"})
    return {"trees": trees, "rocks": rocks, "monkeys": monkeys, "snacks": snacks, "signs": signs}
