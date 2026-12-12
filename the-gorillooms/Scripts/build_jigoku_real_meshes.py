"""Meshes for Jigokudani (Real), built with Geometry Script from Scripts/jigoku_real_data (made by
python -m jigoku_real.prep): the terrain in 200 m tiles, the walked paths as ribbons, the river, the water channel,
the forest in 100 m patches (Nanite) plus invisible trunk collision, and a prism for the roofs' gable ends.
Run inside the Unreal Editor (Python) after build_jigoku_real_materials.py. Re-running updates the meshes in place.
All meshes are in world space: their actors stand at the origin."""
import math
import os
import random
import sys
import unreal

_P = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), "Scripts")
sys.path.insert(0, _P)
exec(open(os.path.join(_P, "build_pool2_meshes.py"), encoding="utf8").read().split("# ---------------- foliage")[0])
import jr_data as D
FOLDER = "/Game/Gorillooms/Meshes/JigokuReal"
eal.make_directory(FOLDER)
DD = D.data_dir(_P)
LAY = D.layout(DD)
HG = D.Heights(DD)
TILE = 200.0        # m
PATCH = 100.0       # m
BOX = LAY["box"]


def in_box(x0, x1, y0, y1, pad=0.0):
    return x1 > BOX["x0"] - pad and x0 < BOX["x1"] + pad and y1 > BOX["y0"] - pad and y0 < BOX["y1"] + pad


def warp_grid(nx, ny, fn, mat=0):
    """A flat nx x ny quad grid whose every vertex (column i 0..nx, row j 0..ny) is moved to fn(i, j) -> Unreal xyz."""
    dm = unreal.DynamicMesh()
    GP.append_rectangle_xy(dm, OPTS(mat), T(), 1.0, 1.0, nx, ny)
    set_pos(dm, [unreal.Vector(*fn(int(round((p.x + 0.5) * nx)), int(round((p.y + 0.5) * ny)))) for p in get_pos(dm)])
    return dm


def nanite(sm):
    try:
        ns = sm.get_editor_property("nanite_settings")
        ns.set_editor_property("enabled", True)
        sm.set_editor_property("nanite_settings", ns)
    except Exception as e:
        print("nanite: skip", e)


def save_nanite(dm, name, slots=1, collide=False):
    save(dm, name, smooth_angle=60.0, complex_collision=collide, slots=slots)
    sm = unreal.load_asset(FOLDER + "/" + name)
    nanite(sm)
    eal.save_asset(FOLDER + "/" + name)


# ---- terrain: 200 m tiles. Grid nodes every 2 m inside the playable box (+100 m), every 8 m outside it.
# Each tile has a 3 m skirt hanging from its edges, hiding the cracks where a fine tile meets a coarse one.
def terrain_tile(ti, tj):
    x0, y0 = HG.x0 + ti * TILE, HG.y0 + tj * TILE
    x1, y1 = min(x0 + TILE, HG.x0 + (HG.nx - 1) * HG.d), min(y0 + TILE, HG.y0 + (HG.ny - 1) * HG.d)
    step = 1 if in_box(x0, x1, y0, y1, 100.0) else 4
    j0, i0 = int(round((x0 - HG.x0) / HG.d)), int(round((y0 - HG.y0) / HG.d))
    nq = int(round((x1 - x0) / HG.d / step))
    mq = int(round((y1 - y0) / HG.d / step))

    def f(a, b):
        # a: 0..nq+2 along x (east); b: 0..mq+2 along Unreal Y, which runs south (local y down)
        skirt = a in (0, nq + 2) or b in (0, mq + 2)
        a2, b2 = min(max(a - 1, 0), nq), min(max(b - 1, 0), mq)
        gj = j0 + a2 * step
        gi = i0 + (mq - b2) * step
        x, y = HG.x0 + gj * HG.d, HG.y0 + gi * HG.d
        X, Y, Z = D.U(x, y, HG.node(gj, gi))
        return X, Y, Z - (300.0 if skirt else 0.0)
    dm = warp_grid(nq + 2, mq + 2, f)
    save(dm, "SMR_Terrain_%d_%d" % (ti, tj), smooth_angle=80.0, complex_collision=True)


def terrain():
    nt = int(math.ceil((HG.nx - 1) * HG.d / TILE))
    mt = int(math.ceil((HG.ny - 1) * HG.d / TILE))
    for ti in range(nt):
        for tj in range(mt):
            terrain_tile(ti, tj)


# ---- ribbons along a polyline of (x, y, z) points: width w (m), lifted dz (cm)
def ribbon(name, pts, w, dz=3.0, collide=True):
    n = len(pts) - 1
    if n < 1:
        return

    def side(k):
        a, b = pts[max(k - 1, 0)], pts[min(k + 1, n)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1.0
        return -dy / L, dx / L          # left normal, local metres

    def f(a, b):
        nx_, ny_ = side(a)
        t = (0.5 - b) * w                # b = 0: left edge (Unreal Y runs the other way to local y)
        x, y, z = pts[a]
        X, Y, Z = D.U(x + nx_ * t, y + ny_ * t, z)
        return X, Y, Z + dz
    dm = warp_grid(n, 1, f)
    save(dm, name, smooth_angle=80.0, complex_collision=collide)


def paths():
    for name, p in LAY["paths"].items():
        if p["kind"] == "walk":
            ribbon("SMR_Path_" + name, p["pts"], p["width"])


def water():
    ribbon("SMR_River", LAY["river"], 9.0, dz=0.0, collide=False)
    ribbon("SMR_Canal", [(x, y, z - 0.2) for x, y, z in LAY["canal"]], 1.0, dz=0.0, collide=False)


# ---- trees (the same shapes as Jigokudani's SM3_Cedar and SM3_BareTree). Slots: bark, needles, snow.
def cedar_dm():
    dm = unreal.DynamicMesh()
    GP.append_cylinder(dm, OPTS(0), T(), 22.0, 1700.0, 10, 1, True)
    for k in range(8):
        z = 520.0 + k * 140.0
        r = 300.0 - k * 33.0
        GP.append_cone(dm, OPTS(1), T((0, 0, z)), r, r * 0.25, 230.0, 10, 1, True)
        GP.append_cone(dm, OPTS(2), T((0, 0, z + 120.0)), r * 0.62, r * 0.12, 90.0, 10, 1, True)
    GP.append_cone(dm, OPTS(1), T((0, 0, 1640)), 60.0, 2.0, 220.0, 8, 1, True)
    return dm


def bare_dm(seed=1):
    rng = random.Random(seed)
    dm = unreal.DynamicMesh()
    tube(dm, [(0, 0, 0), (rng.uniform(-20, 20), rng.uniform(-20, 20), 400), (rng.uniform(-40, 40), rng.uniform(-40, 40), 800)], r=18.0, mat=0, n=8)
    for k in range(9):
        z = 250 + k * 70.0
        a = rng.uniform(0, 2 * math.pi)
        ln = rng.uniform(150, 320) * (1.0 - k * 0.06)
        p0 = (0, 0, z)
        p1 = (math.cos(a) * ln * 0.5, math.sin(a) * ln * 0.5, z + ln * 0.35)
        p2 = (math.cos(a) * ln, math.sin(a) * ln, z + ln * 0.75)
        tube(dm, [p0, p1, p2], r=6.0 - k * 0.4, mat=0, n=6)
    return dm


def forest():
    src = {"cedar": cedar_dm(), "bare": bare_dm(1)}
    perch = {m[4] for m in LAY["monkeys"] if m[3] == "perch"}       # those stand alone, for the monkeys to climb
    patches, trunks = {}, {}
    for k, (x, y, z, kind, s, yaw) in enumerate(LAY["trees"]):
        if k in perch:
            continue
        key = (int((x - HG.x0) // PATCH), int((y - HG.y0) // PATCH))
        patches.setdefault(key, []).append((x, y, z, kind, s, yaw))
        if BOX["x0"] <= x <= BOX["x1"] and BOX["y0"] <= y <= BOX["y1"]:
            trunks.setdefault(key, []).append((x, y, z, s))
    for (i, j), trees in sorted(patches.items()):
        dm = unreal.DynamicMesh()
        for x, y, z, kind, s, yaw in trees:
            E.append_mesh(dm, src[kind], T(D.U(x, y, z), (0, 0, -yaw), (s, s, s)))
        save_nanite(dm, "SMR_Trees_%d_%d" % (i, j), slots=3)
    # invisible trunks, so you can't walk through the forest
    for (i, j), trees in sorted(trunks.items()):
        dm = unreal.DynamicMesh()
        for x, y, z, s in trees:
            GP.append_cylinder(dm, OPTS(0), T(D.U(x, y, z)), 26.0 * s, 600.0, 6, 1, True)
        save(dm, "SMR_Trunks_%d_%d" % (i, j), smooth_angle=60.0, complex_collision=True)
    print("forest patches", len(patches), "trunk patches", len(trunks))


def prism():
    """Gable-end prism: a 100 x 100 cm triangle (base on z = 0, apex at z = 100) along X, -50..50 cm."""
    dm = unreal.DynamicMesh()
    frames = [T((-50, 0, 0)), T((50, 0, 0))]
    sweep(dm, [(-50.0, 0.0), (50.0, 0.0), (0.0, 100.0)], frames)
    save(dm, "SMR_Prism", smooth_angle=10.0, complex_collision=False)


if __name__ == "__main__" or True:
    terrain()
    paths()
    water()
    prism()
    forest()
    print("Jigokudani (Real) meshes done")
