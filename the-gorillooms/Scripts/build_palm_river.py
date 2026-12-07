"""Palm River: a lazy river looping through a tall white-tiled hall at night. Palms grow out of round blue-mosaic
planters on the banks and in the water, the oval windows and three skylights look out on a starry sky with a moon,
a big glowing lantern hangs in the middle of the hall, a low tiled vault covers one stretch, footbridges cross the
river, and coloured inner tubes float on it: push them, and the current carries them (and you) round the loop.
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
leaf, trunk, soil, tube, sky = P2("M2_PalmLeaf"), P2("M2_PalmTrunk"), P2("M2_Soil"), P2("M2_TubeBlue"), P2("M2_NightSkyBright")
steel, brass, orb, cool, towel, cush = P2("M2_Steel"), P2("M2_Brass"), P2("M2_GlowOrbHot"), P2("M2_GlowCoolHot"), P2("M2_Towel"), P2("M2_Cushion")
TUBES = [P2(n) for n in ("M2_TubeBlue", "M2_TubeRed", "M2_TubeYellow", "M2_TubeGreen", "M2_TubePink", "M2_TubeOrange")]
SPHERE = unreal.load_asset("/Engine/BasicShapes/Sphere"); CONE = unreal.load_asset("/Engine/BasicShapes/Cone")
BRIDGES = (44, 104)   # frames where footbridges cross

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
        mesh("%sGlow_%d" % (name, i), S, M2("SM2_OvalWall_Glow"), loc, yaw, (1.0, sy, 1.0), [P2("M2_NightSky")], shadows=False, collide=False)
        a = math.radians(yaw); lx, ly = loc[0] - math.cos(a) * 60.0, loc[1] - math.sin(a) * 60.0
        pc.rect_light(S, (lx, ly, 315.0), 450.0, 1100.0, 900.0 * sy, 330.0, kelvin=8000, pitch=0.0, yaw=yaw + 180.0, barn=70.0)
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
    box("SkyPortal_%d" % i, S, (h[0], h[1], H + 400), (h[2], h[3], H + 410), sky, collide=False, shadows=False)
# pilasters between the window bays and a grid of ceiling beams
for i in range(7):
    for yw in (Y0, Y1):
        x = X0 + 900.0 * i
        if X0 < x < X1: box("PilasterSN_%d_%d" % (i, int(yw)), S, (x - 40, yw - (0 if yw == Y0 else 50), 0), (x + 40, yw + (50 if yw == Y0 else 0), H), white)
for i in range(1, 5):
    for xw in (X0, X1):
        y = Y0 + 800.0 * i
        box("PilasterEW_%d_%d" % (i, int(xw)), S, (xw - (0 if xw == X0 else 50), y - 40, 0), (xw + (50 if xw == X0 else 0), y + 40, H), white)
for i in range(1, 6):
    box("BeamX_%d" % i, S, (X0 + 900.0 * i - 25, Y0, H - 70), (X0 + 900.0 * i + 25, Y1, H), white)
for i in range(1, 5):
    box("BeamY_%d" % i, S, (X0, Y0 + 800.0 * i - 25, H - 70), (X1, Y0 + 800.0 * i + 25, H - 50), white)
box("BaseBandS", S, (X0, Y0, 0), (X1, Y0 + 3, 40), blue, collide=False); box("BaseBandN", S, (X0, Y1 - 3, 0), (X1, Y1, 40), blue, collide=False)
box("BaseBandW", S, (X0, Y0, 0), (X0 + 3, Y1, 40), blue, collide=False); box("BaseBandE", S, (X1 - 3, Y0, 0), (X1, Y1, 40), blue, collide=False)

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
# (kept 6+ frames clear of the bridge stairs and the ladders on the same bank)
SPOTS = [(14, 1, W / 2 + 120, "R140", 0), (22, -1, W / 2 + 160, "R110", 2), (24, 1, W / 2 + 140, "R140", 0), (36, 1, W / 2 + 110, "R110", 2),
         (51, -1, W / 2 + 140, "R140", 1), (55, 1, W / 2 + 120, "R140", 0), (64, -1, W / 2 + 120, "R110", 2), (72, 1, W / 2 + 150, "R140", 1),
         (80, -1, W / 2 + 130, "R140", 0), (95, 1, W / 2 + 120, "R110", 2), (97, -1, W / 2 + 160, "R140", 1), (164, 1, W / 2 + 120, "R140", 0),
         (170, -1, W / 2 + 150, "R110", 2), (184, 1, W / 2 + 130, "R140", 1), (188, -1, W / 2 + 120, "R140", 0)]
for i, (kk, side, off, size, palm) in enumerate(SPOTS):
    off = max(off, W / 2 + {"R140": 140.0, "R110": 110.0}[size] + 20.0)    # the pot stands on the deck, never over the water
    planter("Bank_%d" % i, kk, side, off, size, 0.0, 70.0 if size == "R140" else 95.0, palm, 3, seed=i + 3)
# islands: planters standing in the river at the edge of the channel (like the photos)
for i, (kk, side) in enumerate(((32, -1), (60, 1), (90, -1), (112, 1), (165, -1))):
    planter("Island_%d" % i, kk, side, W / 2 - 60, "R110", F, 25.0, i % 3, 2, seed=i + 40)
# ferns along the banks
for kk in range(0, N, 5):
    for side in (-1, 1):
        if 118 <= kk <= 152 or any(abs(kk - b) <= 4 for b in BRIDGES): continue
        x, y, yaw = at(kk, side, W / 2 + 70)
        mesh("BankFern_%d_%d" % (kk, side), P, M2("SM2_Fern_B" if (kk // 5) % 2 else "SM2_Fern"), (x, y, 0.0), (kk * 37) % 360, (1.0, 1.0, 1.0), [leaf], collide=False)
# palms in the middle of the loop's island, standing on the deck in big planters
for i, (x, y) in enumerate(((1500, 1500), (2100, 1100), (3300, 1700), (2650, 2250), (3000, 1150), (1100, 1900))):
    mesh("Mid_%d" % i, P, M2("SM2_Planter_R200"), (x, y, 0.0), 0.0, (1.0, 1.0, 1.0), [white, soil])
    mesh("Mid_%d_Band" % i, P, M2("SM2_Planter_R200"), (x, y, 30.0), 0.0, (1.02, 1.02, 28.0 / 60.0), [blue, soil], shadows=False)
    sm, sc = PALMS[i % 3]
    mesh("Mid_%d_Palm" % i, P, M2(sm), (x, y, 56.0), i * 53.0, (sc, sc, sc), [trunk, leaf])
    for f in range(4):
        a = math.radians(f * 90 + i * 20)
        mesh("Mid_%d_Fern_%d" % (i, f), P, M2("SM2_Fern"), (x + 110 * math.cos(a), y + 110 * math.sin(a), 56.0), f * 90.0, (1.2, 1.2, 1.2), [leaf], collide=False)

# ---- inner tubes floating on the river: physics bodies held at the waterline (no gravity, no tipping, no rising),
# light enough to push; BP_RiverCurrent drifts them (and you, in the water) round the loop
def floater(name, sm, loc, yaw, mat_list, mass):
    a = mesh(name, "Tubes", sm, loc, yaw, (1.0, 1.0, 1.0), mat_list, collide=True)
    c = a.static_mesh_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_collision_profile_name("PhysicsActor")
    bi = c.get_editor_property("body_instance")
    for k_, v_ in (("dof_mode", unreal.DOFMode.SIX_DOF), ("lock_z_translation", True), ("lock_x_rotation", True), ("lock_y_rotation", True),
                   ("override_mass", True), ("mass_in_kg_override", mass), ("linear_damping", 2.5), ("angular_damping", 4.0), ("enable_gravity", False), ("simulate_physics", True)):
        try: bi.set_editor_property(k_, v_)
        except Exception as e: print("body", k_, e)
    c.set_editor_property("body_instance", bi)
    c.set_simulate_physics(True); c.set_enable_gravity(False)
    a.tags = ["Gen", "Floater"]
    return a
for i, kk in enumerate((6, 20, 34, 50, 64, 78, 92, 101, 116, 135, 155, 175, 186)):
    x, y, yaw = at(kk, (-1, 1, 0)[i % 3], 80.0)
    floater("InnerTube_%d" % i, M2("SM2_InnerTube"), (x, y, WZ - 2.0), yaw * 1.3 + i * 40, [TUBES[i % len(TUBES)]], 70.0)
x, y, yaw = at(70, 0, 0.0)
floater("Flamingo_River", M2("SM2_Flamingo"), (x, y, WZ - 2.0), yaw, [P2("M2_FlamingoPink"), P2("M2_Black")], 110.0)

# ---- footbridges: a flat span above head height with steps up from both banks
B = "Bridges"
for bi_, kk in enumerate(BRIDGES):
    cx_, cy_, fyaw = at(kk)
    a_ = math.radians(fyaw); nx, ny = -math.sin(a_), math.cos(a_)
    def bp(u, v=0.0): return cx_ + nx * u + math.cos(a_) * v, cy_ + ny * u + math.sin(a_) * v
    half = W / 2 + 40.0
    BZ = 30.0     # raised so the flamingo (130 cm tall) floats under the span
    x_, y_ = bp(0); rbox("Bridge%d_Span" % bi_, B, (x_, y_, 102.5 + BZ), (2 * half, 170, 15), fyaw + 90.0, white)
    for sd in (-1, 1):
        x_, y_ = bp(0, sd * 80.0)
        rbox("Bridge%d_Parapet_%d" % (bi_, sd), B, (x_, y_, 145 + BZ), (2 * half, 12, 70), fyaw + 90.0, white)
        rbox("Bridge%d_ParapetBand_%d" % (bi_, sd), B, (x_, y_, 104 + BZ), (2 * half + 2, 14, 14), fyaw + 90.0, blue, collide=False)
        x_, y_ = bp(0, sd * 80.0); rbox("Bridge%d_Rail_%d" % (bi_, sd), B, (x_, y_, 183 + BZ), (2 * half, 6, 4), fyaw + 90.0, steel, collide=False)
        for st in range(9):
            u0 = half + 35.0 * st; top = 125.0 - 15.0 * st
            x_, y_ = bp(sd * (u0 + 17.5))
            rbox("Bridge%d_Step_%d_%d" % (bi_, sd, st), B, (x_, y_, top / 2.0), (35, 170, top), fyaw + 90.0, white)
        for side_v in (-1, 1):
            x_, y_ = bp(sd * (half + 157.5), side_v * 83.0)
            rbox("Bridge%d_StairRail_%d_%d" % (bi_, sd, side_v), B, (x_, y_, 155), (330, 4, 4), fyaw + 90.0, steel, pitch=sd * -21.0, collide=False)
            for pi_, st in enumerate((0, 4, 8)):     # posts from the step tops up to the rail, so it doesn't float
                u = half + 35.0 * st + 17.5; top = 125.0 - 15.0 * st
                zr = 155.0 - (u - (half + 157.5)) * math.tan(math.radians(21.0))
                x_, y_ = bp(sd * u, side_v * 83.0)
                rbox("Bridge%d_RailPost_%d_%d_%d" % (bi_, sd, side_v, pi_), B, (x_, y_, (top + zr) / 2.0), (4, 4, zr - top), fyaw + 90.0, steel, collide=False)
    for sd in (-1, 1):    # lamps on the span
        x_, y_ = bp(sd * (half - 15), 80.0); mesh("Bridge%d_Lamp_%d" % (bi_, sd), B, SPHERE, (x_, y_, 196 + BZ), 0.0, (0.16, 0.16, 0.16), [orb], shadows=False, collide=False)
        pc.point_light(B, (x_, y_, 215 + BZ), 900.0, 700.0, kelvin=2700)

# ---- the big ring light in the middle of the hall: a glowing hoop hung flat on three cables from the ceiling,
# over a round blue-mosaic fountain. It is the main light of the room.
LX, LY, LZ = 2300.0, 1650.0, 640.0
CYL = unreal.load_asset("/Engine/BasicShapes/Cylinder")
RR, NSEG = 270.0, 36       # a thin glowing hoop made of short straight segments
for k in range(NSEG):
    a_ = 360.0 * k / NSEG; cx_, cy_ = LX + RR * math.cos(math.radians(a_)), LY + RR * math.sin(math.radians(a_))
    rbox("Ring_Light_%d" % k, "Lantern", (cx_, cy_, LZ), (22, 2 * math.pi * RR / NSEG + 2.0, 16), a_, orb, collide=False)
    rbox("Ring_Rim_%d" % k, "Lantern", (cx_, cy_, LZ + 10.0), (26, 2 * math.pi * RR / NSEG + 2.0, 4), a_, brass, collide=False)
for k in range(3):
    a_ = math.radians(120 * k + 30); cx_, cy_ = LX + 270 * math.cos(a_), LY + 270 * math.sin(a_)
    box("Ring_Cable_%d" % k, "Lantern", (cx_ - 1.5, cy_ - 1.5, LZ + 8), (cx_ + 1.5, cy_ + 1.5, H - 70), steel, collide=False)
    box("Ring_CableCap_%d" % k, "Lantern", (cx_ - 12, cy_ - 12, H - 76), (cx_ + 12, cy_ + 12, H - 70), brass, collide=False)
lt = pc.point_light("Lantern", (LX, LY, LZ - 20), 55000.0, 7000.0, kelvin=3000, shadows=True, src=150.0)
# the fountain: a wide mosaic basin, a pedestal with a bowl, a dome of falling water and a jet
FW = P2("M2_SpaSheet"); RW = P2("M2_SpaWater")
mesh("Dais", "Lantern", M2("SM2_Planter_R200"), (LX, LY, 0.0), 0.0, (1.5, 1.5, 0.6), [white, blue])
mesh("Dais_Band", "Lantern", M2("SM2_Planter_R200"), (LX, LY, 12.0), 0.0, (1.52, 1.52, 0.4), [blue, blue], shadows=False)
mesh("Fountain_Pool", "Lantern", CYL, (LX, LY, 36.0), 0.0, (5.7, 5.7, 0.03), [RW], shadows=False, collide=False)
mesh("Fountain_Pedestal", "Lantern", CYL, (LX, LY, 30.0 + 45.0), 0.0, (0.5, 0.5, 0.9), [white])
mesh("Fountain_Bowl", "Lantern", M2("SM2_Planter_R110"), (LX, LY, 118.0), 0.0, (0.8, 0.8, 0.12), [white, blue])
mesh("Fountain_BowlWater", "Lantern", CYL, (LX, LY, 137.0), 0.0, (1.66, 1.66, 0.02), [RW], shadows=False, collide=False)
mesh("Fountain_Foam", "Lantern", CYL, (LX, LY, 37.5), 0.0, (2.3, 2.3, 0.01), [P2("M2_Foam")], shadows=False, collide=False)
mesh("Fountain_BowlFoam", "Lantern", CYL, (LX, LY, 138.0), 0.0, (0.6, 0.6, 0.01), [P2("M2_Foam")], shadows=False, collide=False)
mesh("Fountain_Dome", "Lantern", CONE, (LX, LY, 165.0), 0.0, (1.7, 1.7, 0.6), [FW], shadows=False, collide=False)
mesh("Fountain_Jet", "Lantern", CYL, (LX, LY, 195.0), 0.0, (0.07, 0.07, 1.2), [FW], shadows=False, collide=False)
mesh("Fountain_Fall", "Lantern", CYL, (LX, LY, 80.0), 0.0, (1.72, 1.72, 0.9), [FW], shadows=False, collide=False)
pc.point_light("Lantern", (LX, LY, 45.0), 1500.0, 450.0, color=(0.3, 0.85, 0.9))

# ---- lights under the water in the channel walls, uplights on the big palms
for a_ in pc.eas.get_all_level_actors():
    nm_ = a_.get_actor_label()
    if a_.actor_has_tag("Gen") and nm_.endswith("_Palm"):
        p_ = a_.get_actor_location()
        for k_ in range(2):
            ang = math.radians(k_ * 180 + 30)
            pc.spot_light("Uplights", (p_.x + 70 * math.cos(ang), p_.y + 70 * math.sin(ang), p_.z + 8), 2600.0, 1200.0, 30.0, kelvin=2900, shadows=False, pitch=80.0, yaw=k_ * 180 + 210)
for i, kk in enumerate(range(3, N, 12)):
    sd = -1 if i % 2 else 1
    x_, y_, fy = at(kk, sd, W / 2 - 2.0)
    rbox("RiverLamp_%d" % i, "RiverLights", (x_, y_, -62), (4, 22, 14), fy, cool, collide=False)
    x_, y_, fy = at(kk, sd, W / 2 - 40.0)
    pc.point_light("RiverLights", (x_, y_, -60), 1800.0, 520.0, color=(0.3, 0.85, 0.9))

# ---- deck life: loungers with towels, side tables, a lifeguard chair
D = "DeckProps"
def lounger(name, x, y, yaw):
    def l2w(lx, ly): return pc._rot(x, y, yaw, lx, ly)
    cx, cy = l2w(0, 0); rbox(name + "_Frame", D, (cx, cy, 22), (190, 68, 8), yaw, white)
    for lx in (-80, 80):
        for ly in (-30, 30):
            cx, cy = l2w(lx, ly); rbox(name + "_Leg_%d_%d" % (lx, ly), D, (cx, cy, 9), (5, 5, 18), yaw, steel, collide=False)
    cx, cy = l2w(20, 0); rbox(name + "_Pad", D, (cx, cy, 30), (150, 62, 8), yaw, cush)
    cx, cy = l2w(-78, 0); rbox(name + "_Back", D, (cx, cy, 55), (62, 62, 8), yaw, cush, pitch=-38.0)
    cx, cy = l2w(30, 0); rbox(name + "_Towel", D, (cx, cy, 35), (60, 64, 2.5), yaw, TUBES[(int(x) // 7) % len(TUBES)] if False else towel, collide=False)
for i, (x, y, yaw) in enumerate(((1900, 1450, 200), (1900, 1550, 200), (2750, 1650, -20), (2750, 1750, -20), (3500, 1350, 10), (3500, 1450, 10),
                                 (1500, 2100, 170), (1600, 2190, 160))):
    lounger("Lounger_%d" % i, x, y, yaw)
x_, y_, fy = at(90, 1, W / 2 + 110)     # clear of the planters, right by the water
for lx in (-35, 35):
    for ly in (-35, 35):
        cx, cy = pc._rot(x_, y_, fy, lx, ly); rbox("Lifeguard_Leg_%d_%d" % (lx, ly), D, (cx, cy, 90), (8, 8, 180), fy, white)
rbox("Lifeguard_Seat", D, (x_, y_, 182), (80, 80, 8), fy, white)
cx, cy = pc._rot(x_, y_, fy, 0, 40); rbox("Lifeguard_Back", D, (cx, cy, 215), (80, 6, 60), fy, white)
mesh("Lifeguard_Umbrella", D, CONE, (x_, y_, 290), 0.0, (1.6, 1.6, 0.35), [P2("M2_TubeRed")], collide=False)
box("Lifeguard_Pole", D, (x_ - 2, y_ - 2, 182), (x_ + 2, y_ + 2, 292), steel, collide=False)
for k in range(6):
    cx, cy = pc._rot(x_, y_, fy, 0, -40 - 14 * k)
    rbox("Lifeguard_Rung_%d" % k, D, (cx, cy, 25 + 26 * k), (70, 4, 4), fy, steel, collide=False)

# ---- ways out of the river: chrome ladders with hidden steps
for i, (kk, sd) in enumerate(((12, -1), (30, 1), (58, -1), (86, 1), (112, -1), (158, 1))):
    x_, y_, fy = at(kk, sd, W / 2)
    into = fy - 90.0 if sd > 0 else fy + 90.0
    pc.ladder("Ladders", x_, y_, into, 0.0, F, pc.PM("M_Chrome"), white, max_steps=4)
# by the arrival lift: tiled steps down into the river along the west wall (side -1), with a handrail
SK = 177
for st in range(6):
    top = -18.0 * (st + 1)
    x_, y_, fy = at(SK, -1, W / 2 - 40.0)
    cx_, cy_ = x_ + math.cos(math.radians(fy)) * (30.0 * st + 15.0), y_ + math.sin(math.radians(fy)) * (30.0 * st + 15.0)
    rbox("RiverStep_%d" % st, "Ladders", (cx_, cy_, (F + top) / 2.0), (30, 80, top - F), fy, white)
x_, y_, fy = at(SK, -1, W / 2 - 40.0)
cx_, cy_ = x_ + math.cos(math.radians(fy)) * 90.0, y_ + math.sin(math.radians(fy)) * 90.0
pc.dry("RiverStepsDry", (cx_, cy_, F), (200.0, 90.0, 140.0), fy)
x_, y_, fy = at(SK, -1, W / 2 - 84.0)
cx_, cy_ = x_ + math.cos(math.radians(fy)) * 90.0, y_ + math.sin(math.radians(fy)) * 90.0
rbox("RiverStepRail", "Ladders", (cx_, cy_, 32.5), (210, 4, 4), fy, steel, pitch=-30.0, collide=False)
for u_, z_ in ((0.0, 0.0), (180.0, -108.0)):
    px_, py_ = x_ + math.cos(math.radians(fy)) * u_, y_ + math.sin(math.radians(fy)) * u_
    box("RiverStepRailPost_%d" % int(u_), "Ladders", (px_ - 2, py_ - 2, z_), (px_ + 2, py_ + 2, z_ + 86.0), steel, collide=False)

# ---- lifts: arrival on the west wall, the way on to the Ocean Pool on the east wall
pc.lift_core("Lifts", (-40.0, 1600.0, 0.0), 0.0, white, True, "PALM", light=1200.0, trim=blue)
pc.lift_core("Lifts", (4660.0, 1450.0, 0.0), 180.0, white, False, "PALM", next_level="L_OceanPool", next_name="OCEAN POOL", light=1200.0, trim=blue, sign_color=(18, 40, 110))

# ---- the current: a spline loop along the river centre; BP_RiverCurrent drifts floaters and a wading player along it
rc = pc.eas.spawn_actor_from_class(unreal.load_asset("/Game/Gorillooms/Blueprints/BP_RiverCurrent").generated_class(), unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
pc.tagit(rc, "RiverCurrent", "Gameplay")
sp_ = rc.get_component_by_class(unreal.SplineComponent)
sp_.set_spline_points([unreal.Vector(x_, y_, WZ) for (x_, y_) in pc.river_path(96)], unreal.SplineCoordinateSpace.WORLD, False)
sp_.set_closed_loop(True, True)
for k_ in ("spline_has_been_edited", "input_spline_points_to_construction_script"):
    try: sp_.set_editor_property(k_, True)
    except Exception as e: print("spline prop", k_, e)

# ---- light at night: the lantern, moonlight through the skylights, a little cool light from the windows
pc.sun(-58.0, 35.0, 6.0, kelvin=8500, scatter=4.0)
pc.sky(0.35, atmosphere=False)
pc.fog(0.0025, (0.06, 0.08, 0.14), volumetric=True)
pc.post([("auto_exposure_bias", 0.0), ("auto_exposure_min_brightness", 5.6), ("auto_exposure_max_brightness", 5.6), ("bloom_intensity", 0.7), ("vignette_intensity", 0.35)])
x, y, yaw = at(0)
pc.player_start((x, y, F + 100.0), -24.0)
pc.ambience(volume_mult=0.3)
pc.finish()
print("Palm River built; start", round(x), round(y), round(yaw, 1))