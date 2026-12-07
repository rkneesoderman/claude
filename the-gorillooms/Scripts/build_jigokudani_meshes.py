"""Procedural meshes for Jigokudani, built with Geometry Script (reuses the helpers of build_pool2_meshes.py).
Run inside the Unreal Editor (Python) after build_jigokudani_materials.py. Re-running updates the meshes in place."""
import unreal, math, random, sys, importlib
_P = r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts"
sys.path.insert(0, _P)
exec(open(_P + r"\build_pool2_meshes.py", encoding="utf8").read().split("# ---------------- foliage")[0])
import jigoku_layout as L; importlib.reload(L)
FOLDER = "/Game/Gorillooms/Meshes/Jigoku"
eal.make_directory(FOLDER)


def warp_grid(nx, ny, fn, mat=0):
    """A flat nx x ny grid whose every vertex (u, v in 0..1) is moved to fn(u, v) -> (x, y, z)."""
    dm = unreal.DynamicMesh()
    GP.append_rectangle_xy(dm, OPTS(mat), T(), 1.0, 1.0, nx, ny)
    set_pos(dm, [unreal.Vector(*fn(p.x + 0.5, p.y + 0.5)) for p in get_pos(dm)])
    return dm


def valley():
    sx, sy = L.X1 - L.X0, L.Y1 - L.Y0
    def f(u, v):
        x, y = L.X0 + u * sx, L.Y0 + v * sy
        return x, y, L.height(x, y)
    dm = warp_grid(int(sx / 150), int(sy / 150), f)
    save(dm, "SM3_Valley", smooth_angle=70.0)


def ribbon(name, xa, xb, d_fn, z_fn, width, step=150.0, mat_slots=1):
    n = int((xb - xa) / step)
    def f(u, v):
        x = xa + u * (xb - xa); d = d_fn(x) + (v - 0.5) * width
        y = L.river_y(x) + d
        return x, y, z_fn(x, y)
    dm = warp_grid(n, 3, f)
    save(dm, name, smooth_angle=80.0, complex_collision=False)


def cedar():
    """Japanese cedar: a tall straight trunk, layered dark boughs, snow lying on each layer. Slots: bark, needles, snow."""
    dm = unreal.DynamicMesh()
    GP.append_cylinder(dm, OPTS(0), T(), 22.0, 1700.0, 10, 1, True)
    for k in range(8):
        z = 520.0 + k * 140.0; r = 300.0 - k * 33.0
        GP.append_cone(dm, OPTS(1), T((0, 0, z)), r, r * 0.25, 230.0, 10, 1, True)
        GP.append_cone(dm, OPTS(2), T((0, 0, z + 120.0)), r * 0.62, r * 0.12, 90.0, 10, 1, True)
    GP.append_cone(dm, OPTS(1), T((0, 0, 1640)), 60.0, 2.0, 220.0, 8, 1, True)
    save(dm, "SM3_Cedar", smooth_angle=45.0, complex_collision=False, slots=3)


def bare_tree(seed=1):
    rng = random.Random(seed); dm = unreal.DynamicMesh()
    tube(dm, [(0, 0, 0), (rng.uniform(-20, 20), rng.uniform(-20, 20), 400), (rng.uniform(-40, 40), rng.uniform(-40, 40), 800)], r=18.0, mat=0, n=8)
    for k in range(9):
        z = 250 + k * 70.0; a = rng.uniform(0, 2 * math.pi); ln = rng.uniform(150, 320) * (1.0 - k * 0.06)
        p0 = (0, 0, z); p1 = (math.cos(a) * ln * 0.5, math.sin(a) * ln * 0.5, z + ln * 0.35); p2 = (math.cos(a) * ln, math.sin(a) * ln, z + ln * 0.75)
        tube(dm, [p0, p1, p2], r=6.0 - k * 0.4, mat=0, n=6)
    save(dm, "SM3_BareTree", smooth_angle=60.0, complex_collision=False)


def bumpy(dm, seed, amp):
    rng = random.Random(seed); ph = [rng.uniform(0, 6.28) for _ in range(6)]
    pts = []
    for p in get_pos(dm):
        r = math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z) + 1e-3
        k = 1.0 + amp * (math.sin(p.x / 23.0 + ph[0]) * math.sin(p.y / 31.0 + ph[1]) + 0.5 * math.sin(p.z / 17.0 + ph[2] + p.x / 40.0))
        pts.append(unreal.Vector(p.x * k, p.y * k, max(p.z * k, -40.0)))
    set_pos(dm, pts)


def boulder(name, seed, snow=True):
    dm = unreal.DynamicMesh()
    GP.append_sphere_lat_long(dm, OPTS(0), T(scale=(1.0, 0.8, 0.62)), 100.0, 10, 16)
    bumpy(dm, seed, 0.16)
    if snow:
        cap = unreal.DynamicMesh()
        GP.append_sphere_lat_long(cap, OPTS(1), T((0, 0, 30), scale=(0.95, 0.76, 0.32)), 100.0, 8, 16)
        bumpy(cap, seed, 0.12)
        E.append_mesh(dm, cap, T())
    save(dm, name, smooth_angle=60.0, slots=2 if snow else 1)


def monkey_parts():
    """Japanese macaque, ~55 cm long, facing +X. Body (torso, head, tail), face (red face + black eyes), one limb."""
    dm = unreal.DynamicMesh()
    GP.append_sphere_lat_long(dm, OPTS(0), T((0, 0, 0), scale=(1.0, 0.7, 0.72)), 24.0, 10, 14)        # torso
    GP.append_sphere_lat_long(dm, OPTS(0), T((24, 0, 12)), 12.0, 8, 12)                                 # head
    GP.append_sphere_lat_long(dm, OPTS(0), T((28, 0, 15), scale=(0.7, 1.15, 0.9)), 11.0, 8, 12)        # fluffy cheeks/ruff
    GP.append_capsule(dm, OPTS(0), T((-22, 0, 6), (0, 60, 0)), 3.0, 6.0, 3, 6)                          # stubby tail
    save(dm, "SM3_MonkeyBody", smooth_angle=80.0, complex_collision=False)
    fm = unreal.DynamicMesh()
    GP.append_sphere_lat_long(fm, OPTS(0), T((33.5, 0, 12), scale=(0.35, 0.8, 0.9)), 8.0, 8, 12)       # the red face
    for s in (-1, 1):
        GP.append_sphere_lat_long(fm, OPTS(1), T((36.0, s * 3.0, 14.5)), 1.4, 6, 8)                     # eyes
    GP.append_sphere_lat_long(fm, OPTS(0), T((-21, 0, -4), scale=(0.5, 1.0, 0.8)), 7.0, 6, 10)         # red bottom
    save(fm, "SM3_MonkeyFace", smooth_angle=80.0, complex_collision=False, slots=2)
    lm = unreal.DynamicMesh()
    GP.append_capsule(lm, OPTS(0), T((0, 0, -26)), 4.5, 17.0, 3, 6)                                     # hangs down from its pivot
    save(lm, "SM3_MonkeyLimb", smooth_angle=80.0, complex_collision=False)


if __name__ == "__main__" or True:
    valley()
    ribbon("SM3_River", L.X0, L.X1, lambda x: 0.0, lambda x, y: L.WATER_Z, 2 * L.RW + 60.0)
    ribbon("SM3_Path", -1200.0, 21800.0, lambda x: L.path_d(x) - 0.25 * L.path_w(x), lambda x, y: L.height(x, y) + 2.5, 240.0)
    ribbon("SM3_Road", L.X0, -800.0, lambda x: L.path_d(x), lambda x, y: L.height(x, y) + 2.5, 560.0)
    cedar(); bare_tree(1)
    boulder("SM3_Boulder", 3); boulder("SM3_BoulderB", 11); boulder("SM3_RiverRock", 7, snow=False)
    monkey_parts()
    print("Jigokudani meshes done")
