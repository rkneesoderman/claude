"""Palm River: a lazy river looping through a tall white-tiled hall. Palms grow out of round blue-mosaic planters
on the banks and in the water, oval openings in the walls glow with daylight, sun falls through skylights, a low
tiled vault covers one stretch, and blue inner tubes drift on the water.
Recreated from the user's three references (35.png is the start view; 36.jpg and 37.jpg are further round the loop).
Run inside the Unreal Editor (Python) after build_pool2_materials.py and build_pool2_meshes.py."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, rbox, mesh, P2, M2

LEVEL = "/Game/Gorillooms/Maps/L_PalmRiver"
X0, X1, Y0, Y1, H = -400.0, 5000.0, -350.0, 3650.0, 1000.0
W, F, WZ = pc.RIVER_W, pc.RIVER_FLOOR, pc.RIVER_WATER
FR = pc.river_frames(); N = len(FR)
pc.open_fresh_level(LEVEL)
white, mosaic, blue, water = P2("M2_WhiteTile"), P2("M2_RiverMosaic"), P2("M2_BlueMosaic"), P2("M2_RiverWater")
leaf, trunk, soil, tube, sky = P2("M2_PalmLeaf"), P2("M2_PalmTrunk"), P2("M2_Soil"), P2("M2_TubeBlue"), P2("M2_SkyPane")

def at(k, side=0.0, off=0.0):
    """Point on the river centre line at frame k, pushed sideways: side -1 = left bank, +1 = right bank (looking downstream)."""
    x, y, yaw = FR[k % N]; a = math.radians(yaw)
    return x - math.sin(a) * side * off, y + math.cos(a) * side * off, yaw

# ---- the river itself
R = "River"
for nm, mt in (("SM2_River_Deck", white), ("SM2_River_Floor", mosaic), ("SM2_River_Walls", white), ("SM2_River_Band", blue)):
    mesh(nm[4:], R, M2(nm), (0, 0, 0), 0.0, mats=[mt])
mesh("River_Water", R, M2("SM2_River_Water"), (0, 0, 0), 0.0, mats=[water], shadows=False, collide=False)
pc.swim("River", (X0, Y0, F), (X1, Y1, WZ), tint=(0.6, 0.95, 0.9))

# ---- hall: oval-window walls all round, a tiled ceiling with skylights
S = "Hall"
def wall_run(name, n, start, step, fixed, axis, yaw, sy):
    for i in range(n):
        c = start + step * (i + 0.5)
        loc = (c, fixed, 0.0) if axis == "x" else (fixed, c, 0.0)
        mesh("%s_%d" % (name, i), S, M2("SM2_OvalWall"), loc, yaw, (1.0, sy, 1.0), [white])
        mesh("%sGlow_%d" % (name, i), S, M2("SM2_OvalWall_Glow"), loc, yaw, (1.0, sy, 1.0), [sky], shadows=False, collide=False)
        a = math.radians(yaw); lx, ly = loc[0] - math.cos(a) * 60.0, loc[1] - math.sin(a) * 60.0
        pc.rect_light(S, (lx, ly, 315.0), 2600.0, 1400.0, 900.0 * sy, 330.0, kelvin=4300, pitch=0.0, yaw=yaw + 180.0, barn=70.0)
wall_run("WallS", 6, X0, 900.0, Y0 - 15.0, "x", -90.0, 1.0)
wall_run("WallN", 6, X0, 900.0, Y1 + 15.0, "x", 90.0, 1.0)
wall_run("WallE", 5, Y0, 800.0, X1 + 15.0, "y", 0.0, 800.0 / 900.0)
wall_run("WallW", 5, Y0, 800.0, X0 - 15.0, "y", 180.0, 800.0 / 900.0)
HOLES = [(1900, 300, 2500, 900), (3900, 1250, 4500, 1850), (1300, 2350, 1900, 2950)]
xs = sorted({X0 - 30, X1 + 30} | {h[0] for h in HOLES} | {h[2] for h in HOLES})
ys = sorted({Y0 - 30, Y1 + 30} | {h[1] for h in HOLES} | {h[3] for h in HOLES})
k = 0
for i in range(len(xs) - 1):
    for j in range(len(ys) - 1):
        cx, cy = (xs[i] + xs[i + 1]) / 2.0, (ys[j] + ys[j + 1]) / 2.0
        if any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in HOLES): continue
        box("Ceiling_%d" % k, S, (xs[i], ys[j], H), (xs[i + 1], ys[j + 1], H + 40), white); k += 1
for i, h in enumerate(HOLES):       # deep light wells above the skylights
    for nm, lo, hi in (("a", (h[0], h[1], H), (h[2], h[1] + 20, H + 400)), ("b", (h[0], h[3] - 20, H), (h[2], h[3], H + 400)),
                       ("c", (h[0], h[1], H), (h[0] + 20, h[3], H + 400)), ("d", (h[2] - 20, h[1], H), (h[2], h[3], H + 400))):
        box("Well_%d%s" % (i, nm), S, lo, hi, white)

# ---- the covered stretch: a low tiled vault on pillars
V = "Vault"
mesh("Vault", V, M2("SM2_River_Vault"), (0, 0, 0), 0.0, mats=[white])
mesh("VaultTrim", V, M2("SM2_River_VaultTrim"), (0, 0, 0), 0.0, mats=[blue])
for kk in range(120, 151, 6):
    for side in (-1, 1):
        x, y, yaw = at(kk, side, W / 2 + 163)
        rbox("Pillar_%d_%d" % (kk, side), V, (x, y, 165.0), (44, 44, 330), yaw, white)

# ---- planters with palms (on the banks and standing in the water) and ferns
P = "Planters"
PALMS = [("SM2_Palm_A", 1.0), ("SM2_Palm_B", 0.85), ("SM2_Palm_C", 1.0)]
def planter(name, k, side, off, size, z0, top, palm=None, ferns=3, seed=0):
    x, y, yaw = at(k, side, off)
    r = {"R200": 200.0, "R140": 140.0, "R110": 110.0}[size]; h = {"R200": 60.0, "R140": 110.0, "R110": 150.0}[size]
    mesh(name, P, M2("SM2_Planter_" + size), (x, y, z0), 0.0, (1.0, 1.0, (top - z0) / h), [white, soil])
    mesh(name + "_Band", P, M2("SM2_Planter_" + size), (x, y, top - 30.0), 0.0, (1.02, 1.02, 28.0 / h), [blue, soil], shadows=False)   # blue mosaic band round the rim
    if palm is not None:
        sm, sc = PALMS[palm % 3]
        mesh(name + "_Palm", P, M2(sm), (x, y, top - 4), (seed * 67) % 360, (sc, sc, sc), [trunk, leaf])
    for f in range(ferns):
        a = math.radians(seed * 40 + f * 360.0 / max(ferns, 1)); rr = r * 0.55
        mesh("%s_Fern_%d" % (name, f), P, M2("SM2_Fern" if f % 2 == 0 else "SM2_Fern_B"), (x + rr * math.cos(a), y + rr * math.sin(a), top - 4),
             (seed * 31 + f * 97) % 360, (1.1, 1.1, 1.1), [leaf], collide=False)
    return x, y
# the start: a big two-tier planter on the left bank, half in the water
planter("BigLow", 7, -1, W / 2 + 140, "R200", F, 32.0, None, 0)
planter("BigHigh", 7, -1, W / 2 + 140, "R140", 32.0, 140.0, 0, 4, seed=1)
SPOTS = [(14, 1, W / 2 + 120, "R140", 0), (22, -1, W / 2 + 160, "R110", 2), (27, 1, W / 2 + 140, "R140", 0), (36, 1, W / 2 + 110, "R110", 2),
         (44, -1, W / 2 + 140, "R140", 1), (55, 1, W / 2 + 120, "R140", 0), (63, -1, W / 2 + 120, "R110", 2), (72, 1, W / 2 + 150, "R140", 1),
         (84, -1, W / 2 + 130, "R140", 0), (95, 1, W / 2 + 120, "R110", 2), (104, -1, W / 2 + 160, "R140", 1), (160, 1, W / 2 + 120, "R140", 0),
         (170, -1, W / 2 + 150, "R110", 2), (180, 1, W / 2 + 130, "R140", 1), (188, -1, W / 2 + 120, "R140", 0)]
for i, (kk, side, off, size, palm) in enumerate(SPOTS):
    planter("Bank_%d" % i, kk, side, off, size, 0.0, 70.0 if size == "R140" else 95.0, palm, 3, seed=i + 3)
# islands: planters standing in the river at the edge of the channel (like the photos)
for i, (kk, side) in enumerate(((32, -1), (60, 1), (90, -1), (112, 1), (165, -1))):
    planter("Island_%d" % i, kk, side, W / 2 - 60, "R110", F, 25.0, i % 3, 2, seed=i + 40)
# ferns along the banks
for kk in range(0, N, 5):
    for side in (-1, 1):
        if 118 <= kk <= 152: continue
        x, y, yaw = at(kk, side, W / 2 + 70)
        mesh("BankFern_%d_%d" % (kk, side), P, M2("SM2_Fern_B" if (kk // 5) % 2 else "SM2_Fern"), (x, y, 0.0), (kk * 37) % 360, (1.0, 1.0, 1.0), [leaf], collide=False)
# palms in the middle of the loop's island, standing on the deck in big planters
for i, (x, y) in enumerate(((1500, 1500), (2400, 1400), (3300, 1700), (2200, 2000), (3000, 1150), (1100, 1900))):
    mesh("Mid_%d" % i, P, M2("SM2_Planter_R200"), (x, y, 0.0), 0.0, (1.0, 1.0, 1.0), [white, soil])
    mesh("Mid_%d_Band" % i, P, M2("SM2_Planter_R200"), (x, y, 30.0), 0.0, (1.02, 1.02, 28.0 / 60.0), [blue, soil], shadows=False)
    sm, sc = PALMS[i % 3]
    mesh("Mid_%d_Palm" % i, P, M2(sm), (x, y, 56.0), i * 53.0, (sc, sc, sc), [trunk, leaf])
    for f in range(4):
        a = math.radians(f * 90 + i * 20)
        mesh("Mid_%d_Fern_%d" % (i, f), P, M2("SM2_Fern"), (x + 110 * math.cos(a), y + 110 * math.sin(a), 56.0), f * 90.0, (1.2, 1.2, 1.2), [leaf], collide=False)

# ---- inner tubes drifting on the river
for i, kk in enumerate((20, 50, 78, 101, 135, 175)):
    x, y, yaw = at(kk, 1 if i % 2 else -1, 70.0)
    mesh("InnerTube_%d" % i, "Tubes", M2("SM2_InnerTube"), (x, y, WZ - 4.0), yaw * 1.3, (1.0, 1.0, 1.0), [tube], collide=False)

# ---- light: sun through the skylights and the oval windows, warm and soft
pc.sun(-58.0, 35.0, 9.0, kelvin=5400, scatter=1.5)
pc.sky(1.4, atmosphere=True)
pc.fog(0.003, (0.75, 0.85, 0.95), volumetric=True)
pc.post([("auto_exposure_bias", -0.4), ("bloom_intensity", 0.5), ("vignette_intensity", 0.3)])
x, y, yaw = at(0)
pc.player_start((x, y, F + 100.0), -24.0)
pc.ambience(volume_mult=0.3)
pc.finish()
print("Palm River built; start", round(x), round(y), round(yaw, 1))