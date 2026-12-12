"""Jigokudani (Real): the real walk from the Kanbayashi trailhead along the 1.6 km Yumichi trail to the Jigokudani
monkey pool, laid out 1:1 from survey data (OpenStreetMap footprints and paths, GSI elevation). The data comes from
Scripts/jigoku_real_data (python -m jigoku_real.prep); see docs/superpowers/specs/2026-12-12-jigokudani-real-design.md.
Run inside the Unreal Editor (Python) after build_jigokudani_materials.py, build_jigokudani_steam.py,
build_jigokudani_meshes.py, build_jigoku_real_materials.py and build_jigoku_real_meshes.py."""
import math
import os
import random
import sys
import importlib
import unreal

_P = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), "Scripts")
sys.path.insert(0, _P)
import pool2_common as pc; importlib.reload(pc)
import jr_data as D; importlib.reload(D)
import jr_kit as K; importlib.reload(K)
from pool2_common import box, rbox, mesh

LEVEL = "/Game/Gorillooms/Maps/L_JigokudaniReal"
DD = D.data_dir(_P)
LAY = D.layout(DD)
HG = D.Heights(DD)
rng = random.Random(7)


def J(n): return unreal.load_asset("/Game/Gorillooms/Materials/Jigoku/" + n)
def R(n): return unreal.load_asset("/Game/Gorillooms/Materials/JigokuReal/" + n)
def JM(n): return unreal.load_asset("/Game/Gorillooms/Meshes/Jigoku/" + n)
def RM(n): return unreal.load_asset("/Game/Gorillooms/Meshes/JigokuReal/" + n)


def UP(x, y, z=None):
    """Local metres (ground height from the grid unless z is given) -> Unreal cm."""
    return D.U(x, y, HG.h(x, y) if z is None else z)


def UYAW(local_deg):
    return -local_deg


pc.open_fresh_level(LEVEL)
snow, rock, stone, minrock = J("M3_Snow"), J("M3_Rock"), J("M3_StoneWall"), J("M3_RiverRockMin")
woodold, wooddark, woodnew, glass, tin = J("M3_WoodOld"), J("M3_WoodDark"), J("M3_WoodNew"), J("M3_Glass"), J("M3_RoofTin")
concrete, metal, bark, cedar_m = J("M3_Concrete"), J("M3_Metal"), J("M3_Bark"), J("M3_Cedar")
river_w, onsen_w = J("M3_RiverWater"), J("M3_OnsenWater")
varnish, innwood, whitewall, mortar = R("MR_Varnish"), R("MR_InnWood"), R("MR_WhiteWall"), R("MR_Mortar")
roofgrey, roofgreen, steel, galv = R("MR_RoofGrey"), R("MR_RoofGreen"), R("MR_SteelRust"), R("MR_Galv")
clamp, bannerm, signbrown, gravel = R("MR_YellowClamp"), R("MR_Banner"), R("MR_SignBrown"), R("MR_Gravel")
trailm, ice, valley = R("MR_Trail"), R("MR_IceBlue"), R("MR_Valley")
STEAM_M = (J("M3_SteamVol"), J("M3_SteamVolDense"), J("M3_SteamVolLight"))
CYL = unreal.load_asset("/Engine/BasicShapes/Cylinder")
SPHERE = unreal.load_asset("/Engine/BasicShapes/Sphere")
PATHS = LAY["paths"]

# ---- ground: terrain tiles, the walked paths, the river and the water channel
G_ = "Ground"
nt = int(math.ceil((HG.nx - 1) * HG.d / 200.0))
mt = int(math.ceil((HG.ny - 1) * HG.d / 200.0))
for ti in range(nt):
    for tj in range(mt):
        mesh("Terrain_%d_%d" % (ti, tj), G_, RM("SMR_Terrain_%d_%d" % (ti, tj)), (0, 0, 0), 0.0, mats=[valley])
PATH_MAT = {"trail": trailm, "trailhead_steps": concrete, "ramp": concrete, "pool_path": concrete, "pool_far": concrete,
            "geyser_path": gravel, "riverbed_path": gravel, "inn_path": trailm}
for name, p in PATHS.items():
    if p["kind"] == "walk":
        mesh("Path_" + name, G_, RM("SMR_Path_" + name), (0, 0, 0), 0.0, mats=[PATH_MAT[name]], shadows=False)
mesh("River", G_, RM("SMR_River"), (0, 0, 0), 0.0, mats=[river_w], shadows=False, collide=False)
mesh("Canal", G_, RM("SMR_Canal"), (0, 0, 0), 0.0, mats=[river_w], shadows=False, collide=False)


def river_at(x, y):
    """Nearest river point (x, y, water z) and its local heading (deg)."""
    rv = LAY["river"]
    k = min(range(len(rv)), key=lambda i: (rv[i][0] - x) ** 2 + (rv[i][1] - y) ** 2)
    a, b = rv[max(k - 1, 0)], rv[min(k + 1, len(rv) - 1)]
    return rv[k], math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))


# ---- forest: 100 m patches (Nanite) + invisible trunk collision; the perch trees stand alone (below)
T_ = "Forest"
patch_keys = set()
trunk_keys = set()
perch_ids = {m[4] for m in LAY["monkeys"] if m[3] == "perch"}
box_ = LAY["box"]
for k, (x, y, z, kind, s, yaw) in enumerate(LAY["trees"]):
    if k in perch_ids:
        continue
    key = (int((x - HG.x0) // 100.0), int((y - HG.y0) // 100.0))
    patch_keys.add(key)
    if box_["x0"] <= x <= box_["x1"] and box_["y0"] <= y <= box_["y1"]:
        trunk_keys.add(key)
for (i, j) in sorted(patch_keys):
    mesh("Trees_%d_%d" % (i, j), T_, RM("SMR_Trees_%d_%d" % (i, j)), (0, 0, 0), 0.0, mats=[bark, cedar_m, snow], collide=False)
for (i, j) in sorted(trunk_keys):
    a = mesh("Trunks_%d_%d" % (i, j), T_, RM("SMR_Trunks_%d_%d" % (i, j)), (0, 0, 0), 0.0, mats=[bark], shadows=False)
    a.set_actor_hidden_in_game(True)


# the monkeys' trees: SM3_BareTree, perches at its low branch midpoints (replaying its random numbers)
def bare_branches():
    r = random.Random(1); [r.uniform(-20, 20) for _ in range(4)]
    out = []
    for k in range(9):
        z = 250 + k * 70.0; a = r.uniform(0, 2 * math.pi); ln = r.uniform(150, 320) * (1.0 - k * 0.06)
        out.append((math.cos(a) * ln * 0.5, math.sin(a) * ln * 0.5, z + ln * 0.35))
    return out


BR_PTS = bare_branches()
PERCH = {}            # tree index -> (perch xyz, trunk-foot xyz)
for k in sorted(perch_ids):
    x, y, z, kind, s, yaw = LAY["trees"][k]
    X, Y, Z = D.U(x, y, z)
    mesh("MonkeyTree_%d" % k, "MonkeyTrees", JM("SM3_BareTree"), (X, Y, Z), UYAW(yaw), (s, s, s), [bark])
    c, sn = math.cos(math.radians(UYAW(yaw))), math.sin(math.radians(UYAW(yaw)))
    bx, by, bz = BR_PTS[k % 5]
    PERCH[k] = ((X + (bx * c - by * sn) * s, Y + (bx * sn + by * c) * s, Z + bz * s + 30.0), (X, Y, Z + 60.0))

# ---- river boulders and the rocks round the pool
for k, (x, y, z, s, yaw) in enumerate(LAY["rocks"]):
    mesh("Rock_%d" % k, "Rocks", JM("SM3_RiverRock" if k % 3 else "SM3_Boulder"), D.U(x, y, z), yaw, (s, s * 0.9, s * 0.7),
         [minrock] if k % 3 else [rock, snow], collide=s > 0.7)

# ---- buildings (OSM footprints). Folder per building: Buildings/<kind>_<osm id>
STOREYS = {"520803597": 3, "520803596": 3, "1329264240": 1, "1329264241": 1}
park_doors = []
for b in LAY["buildings"]:
    F = "Buildings/%s_%s" % (b["kind"], b["id"])
    X, Y, _ = D.U(b["cx"], b["cy"], 0)
    Z = (b["z"] - 800.0) * 100.0
    L, W, yaw = b["length"] * 100.0, b["width"] * 100.0, UYAW(b["yaw_deg"])
    nm = "%s_%s" % (b["kind"], b["id"])
    k = b["kind"]
    if k == "park":
        # walk-through: in from the ramp's steps, out to the pool path; varnished cedar, low grey roof
        doors = []
        for pname, end in (("ramp", -1), ("pool_path", 0)):
            px, py, pz = PATHS[pname]["pts"][end]
            PX, PY, _ = D.U(px, py, 0)
            a = math.radians(yaw)
            u = (PX - X) * math.cos(a) + (PY - Y) * math.sin(a)
            v = -(PX - X) * math.sin(a) + (PY - Y) * math.cos(a)
            # snap the door onto the nearest wall
            if abs(u) / (L / 2) > abs(v) / (W / 2):
                doors.append((math.copysign(L / 2 - 10, u), max(min(v, W / 2 - 150), -W / 2 + 150)))
            else:
                doors.append((max(min(u, L / 2 - 150), -L / 2 + 150), math.copysign(W / 2 - 10, v)))
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, varnish, roofgrey, roof_pitch=14, storey_h=320, glass=glass, hollow=(concrete, doors))
        park_doors = doors
        # ticket window, coin lockers, the counter
        for i in range(8):
            px, py = K.at(X, Y, yaw, -L / 2 + 300 + i * 70, W / 2 - 45)
            rbox("%s_Locker_%d" % (nm, i), F, (px, py, Z + 90), (65, 50, 180), yaw, R("MR_RoofGreen") if i % 2 else J("M3_BlueTarp"))
        px, py = K.at(X, Y, yaw, L / 4, -W / 2 + 60)
        rbox(nm + "_Counter", F, (px, py, Z + 50), (300, 60, 100), yaw, woodnew)
        # the porch over the entrance steps, with its signboard
        du, dv = doors[0]
        px, py = K.at(X, Y, yaw, du * 1.12, dv * 1.12)
        K.posts_roof(nm + "_Porch", F, px, py, Z, 320, 320, yaw, woodnew, roofgrey, h=280, pitch=25)
        K.sign_board(nm + "_Sign", F, px, py, Z + 190, yaw + 180, 260, 50, "Snow Monkey Park", varnish, woodnew, legs=1,
                     color=(250, 230, 190))
    elif k == "park_hut":
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, varnish, roofgrey, roof_pitch=10, storey_h=260)
        rbox(nm + "_Base", F, (X, Y, Z - 40), (L + 60, W + 60, 100), yaw, stone)
        px, py = K.at(X, Y, yaw, 0, -W / 2 - 4)
        pc.sign(F, nm + "_Board", (px, py, Z + 160), yaw - 90, "Requests for visitors:\nDo not feed or touch the monkeys", size=8.0,
                color=(240, 240, 240))
    elif k == "korakukan":
        n = STOREYS.get(b["id"], 2)
        # the inn stands on its mortared stone wall, from the river up to its floor
        rv, _ = river_at(b["cx"], b["cy"])
        wz = (rv[2] - 800.0) * 100.0
        rbox(nm + "_StoneWall", F, (X, Y, (wz - 100 + Z) / 2), (L + 60, W + 60, Z - wz + 100), yaw, mortar)
        K.gabled(nm, F, X, Y, Z, L, W, yaw, n, innwood, tin, roof_pitch=22, storey_h=280, glass=glass)
    elif k == "shed":
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, innwood if b["id"] != "1328989775" else wooddark, tin, roof_pitch=18, storey_h=250)
    elif k == "teahouse":
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, whitewall, roofgreen, roof_pitch=28, storey_h=330, glass=glass)
        px, py = K.at(X, Y, yaw, 0, -W / 2 - 6)
        rbox(nm + "_Signboard", F, (px, py, Z + 300), (L * 0.4, 6, 60), yaw, woodnew)
    elif k == "gift_shop":
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, wooddark, roofgrey, roof_pitch=8, storey_h=360, glass=glass)
        px, py = K.at(X, Y, yaw, 0, W / 2 + 6)
        pc.sign(F, nm + "_Name", (px, py, Z + 300), yaw + 90, "SNOW MONKEY RESORTS  INFO & GIFT SHOP", size=24.0,
                color=(240, 240, 240))
    elif k == "booth":
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, wooddark, roofgrey, roof_pitch=10, storey_h=240, glass=glass)
    elif k in ("roof", "shelter"):
        K.posts_roof(nm, F, X, Y, Z, L, W, yaw, wooddark if k == "roof" else woodold, roofgrey, h=250 if k == "roof" else 230)
        if k == "shelter":
            for s in (-1, 1):
                px, py = K.at(X, Y, yaw, 0, s * (W / 2 - 50))
                rbox("%s_Bench_%d" % (nm, s), F, (px, py, Z + 22), (L - 80, 40, 44), yaw, woodold)
    elif k == "hut":
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 1, concrete, tin, roof_pitch=12, storey_h=260)
    else:  # scenery (the Shibu-side car park)
        K.gabled(nm, F, X, Y, Z, L, W, yaw, 2, woodold, tin, roof_pitch=20, storey_h=280, glass=glass)

# ---- stairs and bridges
S_ = "Stairs"
for name in ("steps55", "inn_steps", "pool_steps"):
    p = PATHS[name]["pts"]
    A, B = UP(p[0][0], p[0][1], p[0][2]), UP(p[-1][0], p[-1][1], p[-1][2])
    nsteps = 55 if name == "steps55" else (6 if name == "pool_steps" else None)
    label = {"steps55": "Steps55", "inn_steps": "InnSteps", "pool_steps": "PoolSteps"}[name]
    K.stair(label, S_, A[:2], B[:2], A[2], B[2], PATHS[name]["width"] * 100.0, concrete, galv if name == "steps55" else steel,
            steps=nsteps)
B_ = "Bridges"
for name in ("pool_bridge_w", "pool_bridge_e", "west_bridge", "main_bridge", "canal_bridge", "pool_bridge_stair"):
    p = PATHS[name]["pts"]
    A, B = UP(p[0][0], p[0][1], p[0][2]), UP(p[-1][0], p[-1][1], p[-1][2])
    w = PATHS[name]["width"] * 100.0
    mx, my = (p[0][0] + p[-1][0]) / 2, (p[0][1] + p[-1][1]) / 2
    rv, _ = river_at(mx, my)
    near_river = math.hypot(rv[0] - mx, rv[1] - my) < 12
    if name == "pool_bridge_stair":
        # the span that is a staircase down to the riverbed, on the same rust-brown steel frame
        K.stair("Bridge_" + name, B_, A[:2], B[:2], A[2], B[2], w, woodold, steel, rails=(-1, 1))
    else:
        wood = {"west_bridge": woodold, "main_bridge": woodold, "canal_bridge": woodold}.get(name, woodold)
        frame = steel if name.startswith("pool") else (concrete if name == "main_bridge" else wooddark)
        rail = steel if name.startswith("pool") else wooddark
        K.bridge("Bridge_" + name, B_, A[:2], B[:2], A[2], B[2], w, wood, frame, rail, rails=3 if name.startswith("pool") else 2,
                 pier_z=(rv[2] - 800.0) * 100.0 - 80 if near_river and name != "canal_bridge" else None, pier_mat=concrete)

# ---- check dams in the river: concrete with a curtain of water falling over
for wname in ("weir_a", "weir_pool"):
    x, y, _ = LAY["points"][wname]
    rv, hd = river_at(x, y)
    X, Y, Z = D.U(rv[0], rv[1], rv[2])
    rbox("Weir_" + wname, "River", (X, Y, Z - 60), (150, 1400, 160), UYAW(hd), concrete)
    px, py = K.at(X, Y, UYAW(hd), -80, 0)
    rbox("WeirFall_" + wname, "River", (px, py, Z - 60), (8, 1300, 150), UYAW(hd), river_w, collide=False)

# ---- railings
F_ = "Fences"


def poly_offset(pts, off, every=1):
    """Polyline of (x, y, z) offset sideways by off metres (left +) -> Unreal points."""
    out = []
    n = len(pts)
    for i in range(0, n, every):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1.0
        x, y, z = pts[i]
        out.append(D.U(x - dy / L * off, y + dx / L * off, z))
    if (n - 1) % every:
        x, y, z = pts[-1]
        out.append(D.U(x, y, z))
    return out


def valley_side(pts):
    """+1 if the left of the path is lower than the right (sampled along it), else -1."""
    s = 0.0
    for i in range(0, len(pts), 5):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1.0
        x, y, _ = pts[i]
        s += HG.h(x + dy / L * 3, y - dx / L * 3) - HG.h(x - dy / L * 3, y + dx / L * 3)
    return 1 if s > 0 else -1


# the pool path: a brown wooden fence of posts and two rails on the river side
pp = PATHS["pool_path"]["pts"]
K.railing("PoolPathFence", F_, poly_offset(pp, valley_side(pp) * (PATHS["pool_path"]["width"] / 2 + 0.2), every=3), wooddark, rails=2)
# the ramp along the cliff: dark-brown steel pipe handrail on the valley side
rp = PATHS["ramp"]["pts"]
K.railing("RampRail", F_, poly_offset(rp, valley_side(rp) * (PATHS["ramp"]["width"] / 2 + 0.1), every=3), steel, rails=2,
          h=100.0, post=6.0, rail=5.0)
# the trailhead ramp-steps: galvanised pipe rail with yellow clamp joints, and the central step strip
tp = PATHS["trailhead_steps"]["pts"]
pts = poly_offset(tp, -(PATHS["trailhead_steps"]["width"] / 2 + 0.1), every=3)
n_posts = K.railing("TrailheadRail", F_, pts, galv, rails=2, h=95.0, post=6.0, rail=5.0)
for i, (x, y, z) in enumerate(pts):
    rbox("TrailheadClamp_%d" % i, F_, (x, y, z + 88), (10, 10, 10), 0.0, clamp, collide=False)
for i in range(0, len(tp) - 1, 2):
    x, y, z = tp[i]
    X, Y, Z = D.U(x, y, z)
    a, b = tp[i], tp[min(i + 1, len(tp) - 1)]
    rbox("TrailheadStepStrip_%d" % i, F_, (X, Y, Z + 5), (90, 120, 10), UYAW(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))),
         concrete, collide=False)
# the trail: a low wooden post rail on the downhill edge where it drops away steeply
tr = PATHS["trail"]["pts"]
run, k = [], 0
for i in range(0, len(tr), 3):
    a, b = tr[max(i - 1, 0)], tr[min(i + 1, len(tr) - 1)]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1.0
    x, y, z = tr[i]
    l, r = HG.h(x - dy / L * 4, y + dx / L * 4), HG.h(x + dy / L * 4, y - dx / L * 4)
    side = 1 if l < r else -1
    drop = z - min(l, r)
    if drop > 1.8:
        run.append(D.U(x - dy / L * side * 1.6, y + dx / L * side * 1.6, z))
    else:
        if len(run) > 3:
            K.railing("TrailRail_%d" % k, F_, run, woodold, rails=1, h=75.0, post_every=240.0)
            k += 1
        run = []
if len(run) > 3:
    K.railing("TrailRail_%d" % k, F_, run, woodold, rails=1, h=75.0, post_every=240.0)

# ---- the monkey pool: stone-block oval, milky water, viewing railing, the live camera
P_ = "MonkeyPool"
pool = LAY["pool"]
PX, PY, PW = D.U(pool["x"], pool["y"], pool["water_z"])
PF = (pool["floor_z"] - 800.0) * 100.0
PG = (pool["ground_z"] - 800.0) * 100.0
pyaw = UYAW(pool["yaw"])
rx, ry = pool["rx"] * 100.0, pool["ry"] * 100.0
mesh("PoolWater", P_, CYL, (PX, PY, PW - 2), pyaw, (rx * 2 / 100.0, ry * 2 / 100.0, 0.02), [onsen_w], shadows=False, collide=False)
for i in range(26):
    t = 2 * math.pi * i / 26
    u, v = (rx + 45) * math.cos(t), (ry + 45) * math.sin(t)
    bx, by = K.at(PX, PY, pyaw, u, v)
    tang = math.degrees(math.atan2(ry * math.cos(t), -rx * math.sin(t))) + pyaw
    h = rng.uniform(60, 95)
    rbox("PoolRim_%d" % i, P_, (bx, by, PF + h / 2 + (PG - PF) / 2 - 20), (rng.uniform(95, 140), rng.uniform(70, 95), PG - PF + h * 0.5),
         tang, stone)
for i in range(30):
    t, r = rng.uniform(0, 2 * math.pi), math.sqrt(rng.uniform(0, 1)) * 0.9
    bx, by = K.at(PX, PY, pyaw, rx * r * math.cos(t), ry * r * math.sin(t))
    s = rng.uniform(0.1, 0.22)
    mesh("PoolStone_%d" % i, P_, JM("SM3_RiverRock"), (bx, by, PF + 4), rng.uniform(0, 360), (s, s, s * 0.6), [minrock],
         shadows=False, collide=False)
rbox("PoolFloor", P_, (PX, PY, PF - 15), (rx * 2 + 60, ry * 2 + 60, 30), pyaw, stone)
# the viewing railing on the river side, clear of the pool edge
rv, _ = river_at(pool["x"], pool["y"])
to_river = math.atan2(-(rv[1] - pool["y"]) * 100.0, (rv[0] - pool["x"]) * 100.0) - math.radians(pyaw)
rail_pts = []
for i in range(9):
    t = to_river + (i - 4) * 0.22
    bx, by = K.at(PX, PY, pyaw, (rx + 260) * math.cos(t), (ry + 260) * math.sin(t))
    rail_pts.append((bx, by, (HG.h(bx / 100.0, -by / 100.0) - 800.0) * 100.0))
K.railing("PoolViewRail", P_, rail_pts, steel, rails=3, h=110.0, post=6.0, rail=5.0)
cx_, cy_ = K.at(PX, PY, pyaw, -(rx + 320), 0)
cz_ = (HG.h(cx_ / 100.0, -cy_ / 100.0) - 800.0) * 100.0
rbox("LiveCam_Post", P_, (cx_, cy_, cz_ + 120), (10, 10, 240), 0.0, steel)
rbox("LiveCam_Box", P_, (cx_, cy_, cz_ + 255), (40, 30, 30), pyaw, steel)


# ---- steam (volumetric, see build_jigokudani_steam.py: the material assumes a 48 x 48 x 60 voxel grid)
def steam_vol(name, folder, cx, cy, z0, sx, sy, sz, yaw=0.0, dense=False, light=False):
    c, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    mx_, my_ = cx - (sx / 2 * c - sy / 2 * s_), cy - (sx / 2 * s_ + sy / 2 * c)
    a = pc.eas.spawn_actor_from_class(unreal.HeterogeneousVolume, unreal.Vector(mx_, my_, z0), unreal.Rotator(0, 0, yaw))
    hv = a.get_component_by_class(unreal.HeterogeneousVolumeComponent)
    hv.set_editor_property("volume_resolution", unreal.IntVector(48, 48, 60))
    a.set_actor_scale3d(unreal.Vector(sx / 48.0, sy / 48.0, sz / 60.0))
    hv.set_material(0, STEAM_M[1 if dense else (2 if light else 0)])
    pc.tagit(a, name, folder)
    return a


steam_vol("Pool_Steam", P_, PX, PY, PW + 20, 1400.0, 900.0, 700.0, pyaw)

# ---- the geyser: concrete basin, a continuous 5 m jet, its winter ice dome and a big plume
Gy_ = "Geyser"
gx, gy, gz = LAY["points"]["geyser"]
GX, GY, GZ = UP(gx, gy)
rbox("Geyser_Basin", Gy_, (GX, GY, GZ + 20), (320, 220, 60), 0.0, concrete)
rbox("Geyser_BasinFrame", Gy_, (GX, GY, GZ + 52), (340, 240, 8), 0.0, metal, collide=False)
mesh("Geyser_IceDome", Gy_, SPHERE, (GX, GY, GZ + 20), 0.0, (3.0, 2.6, 1.6), [ice])
for i in range(5):
    mesh("Geyser_Jet_%d" % i, Gy_, CYL, (GX, GY, GZ + 80 + i * 100), 0.0, (0.25 - i * 0.03, 0.25 - i * 0.03, 1.0),
         [onsen_w], shadows=False, collide=False)
steam_vol("Geyser_Steam", Gy_, GX - 200, GY, GZ + 100, 900.0, 900.0, 1800.0, dense=True)
x, y, z = LAY["points"]["memorial"]
X, Y, Z = UP(x, y)
rbox("Geyser_Memorial", Gy_, (X, Y, Z + 60), (60, 40, 130), 20.0, rock)
K.sign_board("Geyser_Board", Gy_, X + 120, Y, Z, 160.0, 120, 80, "Jigokudani Geyser\nA hot-spring jet that never stops",
             signbrown, wooddark)
for k in range(5):
    rbox("Geyser_ViewPost_%d" % k, Gy_, (GX + 350 * math.cos(k * 0.5 + 1.0), GY + 350 * math.sin(k * 0.5 + 1.0), GZ + 50), (12, 12, 110),
         0.0, wooddark)

# ---- Korakukan's outdoor bath: a long narrow tub at river level below the inn's east end, and its changing hut
O_ = "KorakukanBath"
bx_, by_ = -64.0, 10.0
rv, hd = river_at(bx_, by_)
OX, OY, OZ = D.U(bx_, by_, rv[2] + 0.6)
rbox("InnBath_Tub", O_, (OX, OY, OZ - 30), (620, 220, 80), UYAW(hd), minrock)
rbox("InnBath_Water", O_, (OX, OY, OZ + 8), (560, 160, 6), UYAW(hd), onsen_w, collide=False)
hx, hy = K.at(OX, OY, UYAW(hd), 0, -260)
K.gabled("InnBath_Hut", O_, hx, hy, OZ, 260, 200, UYAW(hd), 1, innwood, tin, storey_h=230)
steam_vol("InnBath_Steam", O_, OX, OY, OZ + 20, 700.0, 400.0, 600.0, UYAW(hd), light=True)
# steam off the river by the springs
for i, (sx, sy) in enumerate(((-30.0, 18.0), (10.0, 60.0), (60.0, 80.0), (115.0, 62.0))):
    rv, hd = river_at(sx, sy)
    X, Y, Z = D.U(rv[0], rv[1], rv[2])
    steam_vol("River_Steam_%d" % i, "River", X, Y, Z, 1200.0, 900.0, 600.0, UYAW(hd), light=True)

# ---- shrines
for nm_ in ("shrine_a", "shrine_b"):
    x, y, z = LAY["points"][nm_]
    X, Y, Z = UP(x, y)
    rbox(nm_ + "_Base", "Shrines", (X, Y, Z + 30), (80, 70, 60), 0.0, stone)
    K.gabled(nm_ + "_House", "Shrines", X, Y, Z + 60, 60, 50, 0.0, 1, wooddark, tin, roof_pitch=30, storey_h=60)

# ---- signs: the trailhead banner, the arch over the 55 steps, boards A-E and the signposts
Sg_ = "Signs"
p0, p1 = PATHS["trailhead_steps"]["pts"][0], PATHS["trailhead_steps"]["pts"][1]
dx, dy = p1[0] - p0[0], p1[1] - p0[1]
L = math.hypot(dx, dy) or 1.0
wa = D.U(p0[0] - dy / L * 1.8, p0[1] + dx / L * 1.8, p0[2])
wb = D.U(p0[0] + dy / L * 1.8, p0[1] - dx / L * 1.8, p0[2])
K.banner("TrailheadBanner", Sg_, wa[:2], wb[:2], (p0[2] - 800.0) * 100.0,
         "JIGOKUDANI YAEN-KOEN ENTRANCE   1.6 km (25 min)   Korakukan Inn entrance", wooddark, bannerm)
s0, s1 = PATHS["steps55"]["pts"][0], PATHS["steps55"]["pts"][1]
dx, dy = s1[0] - s0[0], s1[1] - s0[1]
L = math.hypot(dx, dy) or 1.0
aa = D.U(s0[0] - dy / L * 1.5, s0[1] + dx / L * 1.5, s0[2])
ab = D.U(s0[0] + dy / L * 1.5, s0[1] - dx / L * 1.5, s0[2])
K.arch_sign("Arch55", Sg_, aa[:2], ab[:2], (s0[2] - 800.0) * 100.0, "Snow Monkey Park", wooddark, varnish)
px, py, pz = D.U(s0[0] - dy / L * 2.6, s0[1] + dx / L * 2.6, s0[2])
K.sign_board("MonkeyParkPost", Sg_, px, py, pz, UYAW(math.degrees(math.atan2(-dy, -dx))), 30, 160, "MONKEY\nPARK", wooddark, wooddark,
             legs=1, size=7.0)
for g in LAY["signs"]:
    X, Y, Z = UP(g["x"], g["y"], g["z"])
    if g["kind"] == "board":
        K.sign_board(g["name"], Sg_, X, Y, Z, UYAW(g["yaw"]), 150, 100, g["text"].replace(" / ", "\n"), signbrown, wooddark, size=8.0)
    else:
        K.sign_board(g["name"], Sg_, X, Y, Z, UYAW(g["yaw"]), 130, 45, g["text"].replace("  |  ", "\n"), signbrown, wooddark, legs=1,
                     size=6.0)

# ---- edges: invisible walls round the playable box
E_ = "Edges"
zlo, zhi = (690.0 - 800.0) * 100.0, (1450.0 - 800.0) * 100.0
bx0, bx1, by0, by1 = box_["x0"] * 100.0, box_["x1"] * 100.0, -box_["y1"] * 100.0, -box_["y0"] * 100.0
for nm_, lo, hi in (("Edge_W", (bx0 - 100, by0, zlo), (bx0, by1, zhi)), ("Edge_E", (bx1, by0, zlo), (bx1 + 100, by1, zhi)),
                    ("Edge_N", (bx0, by0 - 100, zlo), (bx1, by0, zhi)), ("Edge_S", (bx0, by1, zlo), (bx1, by1 + 100, zhi))):
    pc.volume(unreal.BlockingVolume, nm_, lo, hi, E_)

# ---- the snow monkeys (BP_Monkey), and the navigation they walk on (the park and the inn, x -300..230 m)
eas = pc.eas
NX0, NX1, NY0, NY1 = -300.0, 230.0, -100.0, 160.0
nav = eas.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector((NX0 + NX1) * 50.0, -(NY0 + NY1) * 50.0, 4500.0),
                                 unreal.Rotator(0, 0, 0))
nav.set_actor_scale3d(unreal.Vector((NX1 - NX0) * 100.0 / 200.0, (NY1 - NY0) * 100.0 / 200.0, 6000.0 / 200.0))
pc.tagit(nav, "NavBounds", "Gameplay")
k = 0
for i in range(0, len(LAY["river"]) - 1, 2):
    x, y, z = LAY["river"][i]
    if not (NX0 <= x <= NX1):
        continue
    rv, hd = river_at(x, y)
    X, Y, Z = D.U(x, y, z)
    nm = eas.spawn_actor_from_class(unreal.NavModifierVolume, unreal.Vector(X, Y, Z - 50), unreal.Rotator(0, 0, UYAW(hd)))
    nm.set_actor_scale3d(unreal.Vector(900.0 / 200.0, 800.0 / 200.0, 300.0 / 200.0))
    nm.set_editor_property("area_class", unreal.NavArea_Null.static_class())
    pc.tagit(nm, "NoNavRiver_%d" % k, "Gameplay")
    k += 1
monkey_cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Monkey").generated_class()
BATH = unreal.Vector(PX, PY, PW - 12.0)
STATE = {"ground": 0, "bath": 3, "perch": 6}
near_perch = sorted(PERCH.values(), key=lambda q: q[1][0])
for i, (x, y, z, state, tree) in enumerate(LAY["monkeys"]):
    X, Y, Z = D.U(x, y, z)
    if state == "perch":
        loc, pr = PERCH[tree][0], PERCH[tree]
    else:
        loc = (X, Y, Z + (45.0 if state == "ground" else 0.0))
        pr = min(near_perch, key=lambda q: (q[1][0] - X) ** 2 + (q[1][1] - Y) ** 2) if near_perch else None
    m = eas.spawn_actor_from_class(monkey_cls, unreal.Vector(*loc), unreal.Rotator(0, 0, rng.uniform(0, 360)))
    m.set_editor_property("BathSpot", BATH)
    m.set_editor_property("StartState", STATE[state])
    m.set_editor_property("StartDur", rng.uniform(8.0, 45.0) if state == "bath" else (rng.uniform(4.0, 40.0) if state == "perch" else 0.0))
    if pr and (state != "ground" or rng.random() < 0.7):
        m.set_editor_property("PerchSpot", unreal.Vector(*pr[0]))
        m.set_editor_property("PerchBase", unreal.Vector(*pr[1]))
    pc.tagit(m, "Monkey_%02d" % i, "Monkeys")
ew = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
unreal.SystemLibrary.execute_console_command(ew, "RebuildNavigation")
recast = [a for a in eas.get_all_level_actors() if isinstance(a, unreal.RecastNavMesh)]
if not recast:
    recast = [eas.spawn_actor_from_class(unreal.RecastNavMesh, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))]
for rn in recast:
    rn.set_editor_property("runtime_generation", unreal.RuntimeGenerationType.DYNAMIC)

# ---- the three snacks (placed here, not by place_collectibles.py: its search only reaches 60 m from the start)
ITEMS = [("SM_Cryman", 0.6, 40.0, "You found the CRYMAN BALL!"),
         ("SM_LemonadeCan", 3.0, 14.0, "You found MINUTE MADE LEMONADE!"),
         ("SM_ScoopersBag", 1.4, 18.0, "You found MEJOR TORTILLA SCOOPERS!")]
COLL = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Collectible").generated_class()
for (x, y, z), (mname, sc, dz, msg) in zip(LAY["snacks"], ITEMS):
    X, Y, Z = D.U(x, y, z)
    a = eas.spawn_actor_from_class(COLL, unreal.Vector(X, Y, Z + dz), unreal.Rotator(0, 0, 0))
    c = a.static_mesh_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_static_mesh(unreal.load_asset("/Game/Gorillooms/Meshes/Collectibles/" + mname))
    c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    a.set_actor_scale3d(unreal.Vector(sc, sc, sc))
    a.set_editor_property("Message", msg)
    a.set_editor_property("Reach", 130.0)
    a.set_actor_label("Coll_" + mname[3:])
    a.set_folder_path("Collectibles")
    a.tags = ["Gen"]

# ---- the player starts at the trailhead, facing up the ramp-steps
sx, sy, sz = LAY["points"]["start"]
nx_, ny_ = PATHS["trailhead_steps"]["pts"][3][:2]
pc.player_start(D.U(sx, sy, sz)[:2] + ((sz - 800.0) * 100.0 + 130.0,), UYAW(math.degrees(math.atan2(ny_ - sy, nx_ - sx))))

# ---- light: a bright overcast winter day (as Jigokudani)
pc.sun(-32.0, 150.0, 2.6, kelvin=7200, scatter=1.0)
pc.sky(1.6, atmosphere=True)
pc.fog(0.02, (0.80, 0.83, 0.88), volumetric=False, start=3000.0)     # thinner than Jigokudani's: the views are long here
pc.post([("auto_exposure_bias", 0.8), ("auto_exposure_speed_up", 20.0), ("auto_exposure_speed_down", 20.0), ("bloom_intensity", 0.25),
         ("vignette_intensity", 0.2)])
pc.finish()
print("Jigokudani (Real) built")
