"""River, carving and the 2 m height grid for Jigokudani (Real)."""
import json
import math
import os

import numpy as np


X0, X1, Y0, Y1, D = -1950.0, 530.0, -730.0, 580.0, 2.0
BASE_M = 690.0
SCALE_M = 0.02        # heights.bin unit: 2 cm (the ring reaches 1,400 m, beyond a cm uint16)


PATH_WIDTH = {"trailhead_steps": 2.6, "trail": 2.8, "ramp": 2.2, "pool_path": 2.2, "riverbed_path": 1.8,
              "geyser_path": 1.8, "pool_far": 1.6, "inn_path": 2.4,
              "steps55": 2.0, "inn_steps": 1.6, "pool_steps": 1.4,
              "pool_bridge_w": 1.8, "pool_bridge_stair": 1.4, "pool_bridge_e": 1.8, "west_bridge": 1.5,
              "main_bridge": 1.8, "canal_bridge": 1.2}
STEPS = ("steps55", "inn_steps", "pool_steps")
WALK_ORDER = ("trail", "trailhead_steps", "ramp", "geyser_path", "pool_path", "pool_far", "riverbed_path", "inn_path")
FLAT_EXTRA = 0.8      # flat shoulder beyond the half width (small: switchback legs run 3 m apart)
BLEND = 3.0           # then blend back to the terrain over this distance
MAX_GRADE = 0.3       # m per m along a walked path
KORAKUKAN_ABOVE_RIVER = 7.0


class Grid:
    def __init__(self, x0, y0, d, nx, ny, z):
        self.x0, self.y0, self.d, self.nx, self.ny, self.z = x0, y0, d, nx, ny, z

    def xs(self):
        return self.x0 + np.arange(self.nx) * self.d

    def ys(self):
        return self.y0 + np.arange(self.ny) * self.d

    def h(self, x, y):
        fx = min(max((x - self.x0) / self.d, 0), self.nx - 1.000001)
        fy = min(max((y - self.y0) / self.d, 0), self.ny - 1.000001)
        j, i = int(fx), int(fy)
        tx, ty = fx - j, fy - i
        z = self.z
        return float(z[i, j] * (1 - tx) * (1 - ty) + z[i, j + 1] * tx * (1 - ty)
                     + z[i + 1, j] * (1 - tx) * ty + z[i + 1, j + 1] * tx * ty)


def resample(poly, step):
    out = [tuple(poly[0])]
    for a, b in zip(poly, poly[1:]):
        L = math.dist(a, b)
        n = max(1, int(math.ceil(L / step)))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return out


def _smooth(v, win):
    if win <= 1 or len(v) < 3:
        return np.asarray(v, float)
    v = np.asarray(v, float)
    k = int(win) | 1
    pad = np.pad(v, k // 2, mode="edge")
    return np.convolve(pad, np.ones(k) / k, mode="valid")


def river_centreline(dem, feats, step=4.0):
    """[(x, y, z_water)] from downstream (west) to upstream (east), every <= step metres."""
    # The OSM river line matches both park bridges and both weirs within 4 m; the 5 m elevation model is too
    # coarse for the gorge and wanders into side valleys, so it only gives the water height.
    pts = [p for p in feats["river_osm"] if X0 - 20 <= p[0] <= X1 + 20]
    pts = pts[::-1]                                   # west -> east
    xy = np.array(resample(pts, step / 2))
    # light smoothing of the line itself, keeping the ends
    for _ in range(2):
        xy[1:-1] = 0.25 * xy[:-2] + 0.5 * xy[1:-1] + 0.25 * xy[2:]
    xy = np.array(resample([tuple(p) for p in xy], step))
    # the water: the lowest ground within 8 m across, 0.5 m below it, smoothed and never falling upstream
    t = np.diff(xy, axis=0, prepend=xy[:1])
    t[0] = xy[1] - xy[0]
    t /= np.maximum(np.hypot(t[:, 0], t[:, 1])[:, None], 1e-9)
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)
    offs = np.linspace(-8, 8, 9)
    lows = np.min([dem.h_many(xy[:, 0] + nrm[:, 0] * o, xy[:, 1] + nrm[:, 1] * o) for o in offs], axis=0)
    z = _smooth(lows, 9) - 0.5
    z = np.maximum.accumulate(z)                      # west -> east never goes down
    return [(round(float(x), 2), round(float(y), 2), round(float(w), 3)) for (x, y), w in zip(xy, z)]


def _dist_field(grid, poly, reach):
    """Per cell within reach: distance to the polyline and the arclength of the nearest point."""
    X, Y = np.meshgrid(grid.xs(), grid.ys())
    dist = np.full(X.shape, np.inf)
    s_at = np.zeros(X.shape)
    s0 = 0.0
    for (ax, ay), (bx, by) in zip(poly, poly[1:]):
        L = math.hypot(bx - ax, by - ay)
        if L < 1e-9:
            continue
        j0 = max(int((min(ax, bx) - reach - grid.x0) / grid.d), 0)
        j1 = min(int((max(ax, bx) + reach - grid.x0) / grid.d) + 2, grid.nx)
        i0 = max(int((min(ay, by) - reach - grid.y0) / grid.d), 0)
        i1 = min(int((max(ay, by) + reach - grid.y0) / grid.d) + 2, grid.ny)
        if j0 >= j1 or i0 >= i1:
            s0 += L
            continue
        px, py = X[i0:i1, j0:j1], Y[i0:i1, j0:j1]
        u = np.clip(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (L * L), 0, 1)
        dd = np.hypot(px - (ax + u * (bx - ax)), py - (ay + u * (by - ay)))
        sub_d, sub_s = dist[i0:i1, j0:j1], s_at[i0:i1, j0:j1]
        m = dd < sub_d
        sub_d[m] = dd[m]
        sub_s[m] = s0 + u[m] * L
        s0 += L
    return dist, s_at


def _clamp_grade(z, ds, g):
    z = z.copy()
    for _ in range(4):
        for i in range(1, len(z)):
            z[i] = min(max(z[i], z[i - 1] - g * ds), z[i - 1] + g * ds)
        for i in range(len(z) - 2, -1, -1):
            z[i] = min(max(z[i], z[i + 1] - g * ds), z[i + 1] + g * ds)
    return z


def _flatten(grid, poly, half, profile_s, profile_z):
    dist, s = _dist_field(grid, poly, half + FLAT_EXTRA + BLEND)
    near = dist <= half + FLAT_EXTRA + BLEND
    zp = np.interp(s[near], profile_s, profile_z)
    w = np.clip(1 - (dist[near] - half - FLAT_EXTRA) / BLEND, 0, 1)
    w = w * w * (3 - 2 * w)
    grid.z[near] = grid.z[near] * (1 - w) + zp * w


def carve_path(grid, poly, width, smooth_m=15.0, grade=MAX_GRADE):
    pts = resample(poly, 1.0)
    s = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(pts, pts[1:])])])
    raw = np.array([grid.h(x, y) for x, y in pts])
    z = _smooth(raw, max(3, int(smooth_m)))
    z += (raw[0] - z[0]) + ((raw[-1] - z[-1]) - (raw[0] - z[0])) * s / max(s[-1], 1e-9)   # keep the junctions
    z = _clamp_grade(z, 1.0, grade)          # resample() spacing is <= 1 m, so this bounds the grade
    _flatten(grid, poly, width / 2, s, z)
    return s, z


def carve_steps(grid, poly, width):
    za, zb = grid.h(*poly[0]), grid.h(*poly[-1])
    L = sum(math.dist(a, b) for a, b in zip(poly, poly[1:]))
    _flatten(grid, poly, width / 2, np.array([0.0, L]), np.array([za, zb]))
    return za, zb


def _rect_mask(grid, cx, cy, L, W, yaw_deg, pad):
    X, Y = np.meshgrid(grid.xs(), grid.ys())
    a = math.radians(yaw_deg)
    u = (X - cx) * math.cos(a) + (Y - cy) * math.sin(a)
    v = -(X - cx) * math.sin(a) + (Y - cy) * math.cos(a)
    return (np.abs(u) <= L / 2 + pad) & (np.abs(v) <= W / 2 + pad)


def river_z_near(river, x, y):
    p = min(river, key=lambda q: (q[0] - x) ** 2 + (q[1] - y) ** 2)
    return p[2]


def pad_height(grid, b, river):
    z = grid.h(b["cx"], b["cy"])
    if b["kind"] == "korakukan":
        z = max(z, river_z_near(river, b["cx"], b["cy"]) + KORAKUKAN_ABOVE_RIVER)
    return z


def carve_river(grid, river):
    poly = [(x, y) for x, y, _ in river]
    s = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(poly, poly[1:])])])
    wz = np.array([p[2] for p in river])
    dist, sa = _dist_field(grid, poly, 12.0)
    near = dist <= 12.0
    water = np.interp(sa[near], s, wz)
    bed = water - 0.4
    target = bed + np.clip(dist[near] - 4.0, 0, None) * 0.8
    grid.z[near] = np.minimum(grid.z[near], target)


def carve_pool(grid, pool, ground):
    """Oval basin: floor 1.1 m below the surrounding ground."""
    cx, cy = pool
    X, Y = np.meshgrid(grid.xs(), grid.ys())
    a = math.radians(156.0)
    u = (X - cx) * math.cos(a) + (Y - cy) * math.sin(a)
    v = -(X - cx) * math.sin(a) + (Y - cy) * math.cos(a)
    r = np.hypot(u / 5.7, v / 3.05)
    grid.z[r <= 1.0] = ground - 1.1
    ring = (r > 1.0) & (r <= 1.6)
    grid.z[ring] = ground


def build_grid(dem, feats, river):
    nx = int(round((X1 - X0) / D)) + 1
    ny = int(round((Y1 - Y0) / D)) + 1
    X, Y = np.meshgrid(X0 + np.arange(nx) * D, Y0 + np.arange(ny) * D)
    z = dem.h_many(X.ravel(), Y.ravel()).reshape(ny, nx)
    # 3x3 box smoothing
    zp = np.pad(z, 1, mode="edge")
    z = sum(zp[i:i + ny, j:j + nx] for i in range(3) for j in range(3)) / 9.0
    grid = Grid(X0, Y0, D, nx, ny, z.astype(np.float64))
    carve_river(grid, river)
    canal = feats.get("canal") or []
    if len(canal) > 1:
        carve_path(grid, canal, 1.2, smooth_m=9)
    for b in feats["buildings"]:
        zb = pad_height(grid, b, river)
        grid.z[_rect_mask(grid, b["cx"], b["cy"], b["length"], b["width"], b["yaw_deg"], 1.0)] = zb
        b["z"] = round(zb, 3)
    pool = feats["points"]["pool"]
    pool_ground = grid.h(*pool)
    feats["pool_ground"] = round(pool_ground, 3)
    carve_pool(grid, pool, pool_ground)
    profiles = {}
    for name in WALK_ORDER:
        profiles[name] = carve_path(grid, feats["paths"][name], PATH_WIDTH[name], smooth_m=21 if name == "trail" else 9)
    for name in STEPS:
        carve_steps(grid, feats["paths"][name], PATH_WIDTH[name])
    # walked paths win where a stair pad's shoulder spills onto them: re-apply their own profiles
    for name in WALK_ORDER:
        _flatten(grid, feats["paths"][name], PATH_WIDTH[name] / 2, *profiles[name])
    # the walking surface: each walked path is a ribbon mesh on this profile (every metre), so hairpins and
    # junctions that a 2 m grid cannot resolve still walk smoothly
    grid.profiles = {}
    for name in WALK_ORDER:
        s_, z_ = profiles[name]
        pts = resample(feats["paths"][name], 1.0)
        grid.profiles[name] = [(round(x, 2), round(y, 2), round(float(z), 3)) for (x, y), z in zip(pts, z_)]
    grid.z = grid.z.astype(np.float32)
    return grid


def write_grid(grid, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    cm = np.clip(np.round((grid.z.astype(np.float64) - BASE_M) / SCALE_M), 0, 65535).astype("<u2")
    cm.tofile(os.path.join(out_dir, "heights.bin"))
    with open(os.path.join(out_dir, "heights.json"), "w") as f:
        json.dump({"x0": grid.x0, "y0": grid.y0, "d": grid.d, "nx": grid.nx, "ny": grid.ny, "base_m": BASE_M, "scale_m": SCALE_M,
                   "rows": "row 0 = southmost (y0); little-endian uint16, height = base_m + value * scale_m"}, f, indent=1)


def read_grid(in_dir):
    with open(os.path.join(in_dir, "heights.json")) as f:
        h = json.load(f)
    cm = np.fromfile(os.path.join(in_dir, "heights.bin"), dtype="<u2").reshape(h["ny"], h["nx"])
    return Grid(h["x0"], h["y0"], h["d"], h["nx"], h["ny"], (cm * h["scale_m"] + h["base_m"]).astype(np.float32))
