"""Ocean Pool: a deep diving pool on a platform in a calm violet-blue sea, pink coping, one chair at the far edge.
Recreated from the user's reference (blue water and tiles, magenta coping, armchair on the edge, open horizon) - that
is the start view. Invented around it (behind the start): 4.2 m deep with racing lines on the floor, a 3 m diving
tower and a springboard, walk-in steps and ladders, a flamingo float and rings, a pavilion with loungers and
umbrellas, potted palms, and the lift house (arrival, and the lift on to the Lap Hall).
Run inside the Unreal Editor (Python) after build_pool2_materials.py, build_pool2_meshes.py and the extras scripts."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, rbox, mesh, P2, M2, MESH

LEVEL = "/Game/Gorillooms/Maps/L_OceanPool"
# pool interior x 0..2000, y 0..2000; coping top z=0; the far corner (2000, 2000) is what the start view looks at
X1, Y1, WZ, DEEP, SHELF = 2000.0, 2000.0, -6.0, -420.0, -16.0
PX0, PY0 = -1500.0, -1500.0          # the platform reaches out behind the start for the pavilion, tower and lift house
CAM = (574.0, 1074.0)                # start: on a small shelf, 17 m from the far corner, looking 33 deg (UE: +Y is to the right)
pc.open_fresh_level(LEVEL)
tile, cop, water, chairm = P2("M2_OceanPoolTile"), P2("M2_PinkCoping"), P2("M2_OceanPoolWater"), P2("M2_ChairWhite")
navy, steel, white, pink = P2("M2_NavyLine"), P2("M2_Steel"), P2("M2_UmbrellaWhite"), P2("M2_UmbrellaPink")
cush, towel, leaf, trunk = P2("M2_Cushion"), P2("M2_Towel"), P2("M2_PalmLeaf"), P2("M2_PalmTrunk")
CYL = MESH("SM_Cyl32")
F = "Pool"
# basin: floor, four walls (tiles inside), sun shelf where the player starts
box("Floor", F, (0, 0, DEEP - 30), (X1, Y1, DEEP), tile)
for nm, lo, hi in (("WallW", (-40, -40, DEEP - 30), (0, Y1 + 40, -2)), ("WallE", (X1, -40, DEEP - 30), (X1 + 40, Y1 + 40, -2)),
                   ("WallS", (0, -40, DEEP - 30), (X1, 0, -2)), ("WallN", (0, Y1, DEEP - 30), (X1, Y1 + 40, -2))):
    box(nm, F, lo, hi, tile)
# (start shelf removed: the player now starts on the south deck)
box("Water", F, (0, 0, WZ - 1), (X1, Y1, WZ), water, collide=False, shadows=False)
pc.swim("Pool", (0, 0, DEEP), (X1, Y1, WZ), tint=(0.55, 0.6, 1.0))
# racing lines on the floor, with T ends, and targets on the end walls
for k in range(4):
    y = 400.0 + 400.0 * k
    box("Lane_%d" % k, F, (200, y - 12, DEEP), (1800, y + 12, DEEP + 1), navy, collide=False, shadows=False)
    for x in (200.0, 1800.0):
        box("LaneT_%d_%d" % (k, int(x)), F, (x - 12, y - 50, DEEP), (x + 12, y + 50, DEEP + 1), navy, collide=False, shadows=False)
    box("TargetW_%d" % k, F, (0, y - 12, -150), (1, y + 12, -90), navy, collide=False, shadows=False)
# pink coping: 40 cm bands round the rim (a hair above the deck so it reads as a separate stone)
C_ = 40.0
for nm, lo, hi in (("CopingN", (-C_, Y1, -2), (X1 + C_, Y1 + C_, 4)), ("CopingS", (-C_, -C_, -2), (X1 + C_, 0, 4)),
                   ("CopingW", (-C_, 0, -2), (0, Y1, 4)), ("CopingE", (X1, 0, -2), (X1 + C_, Y1, 4))):
    box(nm, F, lo, hi, cop)
# walk-in steps in the near (south-west) corner, behind the start, and a dry column over them so you can walk out
NST, RISE, RUN = 12, 35.0, 50.0       # all the way down to the floor (12 x 35 cm = 4.2 m)
for k in range(NST):
    box("Step_%d" % k, F, (60, 0, DEEP), (660, RUN * (k + 1), -RISE * (k + 1)), tile)
pc.dry("StepsDry", (360, NST * RUN / 2.0, DEEP), (600, NST * RUN, WZ + 60 - DEEP))
SL = math.hypot(NST * RUN, NST * RISE); SA = math.degrees(math.atan2(RISE, RUN))
for nm, x in (("A", 55.0), ("B", 665.0)):   # handrails that follow the steps down, posts at both ends
    box("StepRailPost" + nm, F, (x - 3, 0, 0), (x + 3, 6, 92), steel, collide=False)
    rbox("StepRail" + nm, F, (x, NST * RUN / 2.0, 92 - NST * RISE / 2.0), (6, SL + 8, 6), 0.0, steel, roll=SA, collide=False)
    box("StepRailFoot" + nm, F, (x - 3, NST * RUN - 6, DEEP), (x + 3, NST * RUN, DEEP + 92), steel, collide=False)
# ladders on the walls behind the start (out of the start view)
chrome = pc.PM("M_Chrome")
for (x, y, into) in ((0.0, 500.0, 0.0), (0.0, 1500.0, 0.0), (1300.0, 0.0, 90.0), (350.0, Y1, -90.0)):
    pc.ladder("Ladders", x, y, into, 0.0, DEEP, chrome, tile)
# deck: a narrow ledge on the sea side (east), wider elsewhere; the platform drops into the sea
D = "Deck"
box("DeckE", D, (X1 + C_, PY0, DEEP - 30), (X1 + 110, Y1 + 300, 0), cop)          # the narrow sea-side ledge the chair stands on
box("DeckN", D, (PX0, Y1 + C_, DEEP - 30), (X1 + C_, Y1 + 300, 0), cop)
box("DeckW", D, (PX0, PY0, DEEP - 30), (-C_, Y1 + C_, 0), cop)
box("DeckS", D, (-C_, PY0, DEEP - 30), (X1 + C_, -C_, 0), cop)
box("Platform", D, (PX0, PY0, -900), (X1 + 110, Y1 + 300, DEEP - 30), cop)
# invisible railing round the platform edge (the sea below is not swimmable)
for nm, lo, hi in (("EdgeE", (X1 + 110, PY0, 0), (X1 + 130, Y1 + 300, 300)), ("EdgeW", (PX0 - 20, PY0, 0), (PX0, Y1 + 300, 300)),
                   ("EdgeN", (PX0, Y1 + 300, 0), (X1 + 130, Y1 + 320, 300)), ("EdgeS", (PX0, PY0 - 20, 0), (X1 + 130, PY0, 300))):
    e = box(nm, D, lo, hi, cop); e.set_actor_hidden_in_game(True); e.static_mesh_component.set_visibility(False)
# the chair on the far edge, facing the pool
mesh("Armchair", "Props", M2("SM2_Armchair"), (X1 + 72.0, 1891.0, 0.0), 200.0, mats=[chairm])

# ---- diving: a 3 m tower with stairs, and a 1 m springboard, both on the west deck
T = "Diving"
box("TowerTop", T, (-260, 1180, 290), (-40, 1420, 305), cop)
for (x, y) in ((-250, 1190), (-250, 1410), (-50, 1190), (-50, 1410)):
    box("TowerLeg_%d_%d" % (x, y), T, (x - 10, y - 10, 0), (x + 10, y + 10, 290), white)
box("TowerBoard", T, (-40, 1240, 296), (180, 1360, 305), white)
for k in range(15):   # stairs up the tower's south side
    box("TowerStair_%d" % k, T, (-260, 1180 - 30.0 * (k + 1), 0), (-140, 1180 - 30.0 * k, 290.0 - 20.0 * (k + 1) + 20.0 - 5.0), cop)
for (y0, y1, z0, z1) in ((1180 - 450.0, 1180, 100, 390),):
    rbox("TowerStairRail", T, (-262, (y0 + y1) / 2, (z0 + z1) / 2), (5, 545, 5), 0.0, steel, pitch=0.0, roll=-32.0, collide=False)
for k, y in enumerate((735.0, 880.0, 1030.0)):   # posts from the ground / steps up to the rail, so it doesn't float
    zr = 100.0 + (y - 730.0) * math.tan(math.radians(32.0))
    box("TowerStairRailPost_%d" % k, T, (-265, y - 3, 0), (-259, y + 3, zr), steel, collide=False)
for nm, lo, hi in (("TowerRailN", (-260, 1416, 305), (-40, 1420, 400)), ("TowerRailW", (-262, 1180, 305), (-258, 1420, 400))):
    box(nm, T, lo, hi, steel, collide=False)
# (tower sign removed)
box("SpringBase", T, (-140, 760, 0), (-40, 840, 95), cop)
box("SpringBoard", T, (-40, 755, 95), (230, 845, 101), white)
box("SpringRollers", T, (-30, 750, 85), (-10, 850, 95), steel, collide=False)

# ---- floats: a flamingo and rings (push them about)
pc.floater("Flamingo", "Floats", M2("SM2_Flamingo"), (1300, 1300, WZ - 2.0), 150.0, [P2("M2_FlamingoPink"), P2("M2_Black")], 110.0)
for i, (x, y, m) in enumerate(((800, 700, "M2_TubePink"), (1500, 600, "M2_TubeYellow"), (420, 1700, "M2_TubeBlue"))):
    pc.floater("Ring_%d" % i, "Floats", M2("SM2_InnerTube"), (x, y, WZ - 2.0), i * 50.0, [P2(m)], 70.0)

for a_ in pc.eas.get_all_level_actors():      # a crisp shadow 4 m down on the floor made the water look empty
    if a_.actor_has_tag("Floater"): a_.static_mesh_component.set_cast_shadow(False)

# ---- south deck: loungers under umbrellas
L = "Loungers"
def lounger(name, x, y, yaw, pad):
    def l2w(lx, ly): return pc._rot(x, y, yaw, lx, ly)
    cx, cy = l2w(0, 0); rbox(name + "_Frame", L, (cx, cy, 22), (190, 68, 8), yaw, white)
    for lx in (-80, 80):
        for ly in (-30, 30):
            cx, cy = l2w(lx, ly); rbox(name + "_Leg_%d_%d" % (lx, ly), L, (cx, cy, 9), (5, 5, 18), yaw, steel, collide=False)
    cx, cy = l2w(20, 0); rbox(name + "_Pad", L, (cx, cy, 30), (150, 62, 8), yaw, pad)
    cx, cy = l2w(-78, 0); rbox(name + "_Back", L, (cx, cy, 55), (62, 62, 8), yaw, pad, pitch=-38.0)
    cx, cy = l2w(30, 0); rbox(name + "_Towel", L, (cx, cy, 35), (60, 64, 2.5), yaw, towel, collide=False)
for k in range(5):
    x = 250.0 + 330.0 * k
    lounger("Lounger_%dA" % k, x - 45, -400, 90.0, pink if k % 2 else cush)
    lounger("Lounger_%dB" % k, x + 45, -400, 90.0, cush if k % 2 else pink)
    pc.umbrella("Umbrella_%d" % k, L, x, -560, pink if k % 2 == 0 else white, pole=steel)
    mesh("SideTable_%d" % k, L, CYL, (x, -470, 0), 0.0, (0.25, 0.25, 0.45), [white])

# ---- pavilion on the west platform: pink columns, a flat white roof, daybeds, palms
V = "Pavilion"
VX0, VX1, VY0, VY1 = -1300.0, -800.0, 200.0, 1400.0
for x in (VX0, VX1):
    for y in (VY0, (VY0 + VY1) / 2, VY1):
        mesh("Column_%d_%d" % (x, y), V, CYL, (x, y, 0), 0.0, (0.5, 0.5, 3.2), [cop])
box("Roof", V, (VX0 - 80, VY0 - 80, 320), (VX1 + 80, VY1 + 80, 345), white)
box("RoofBand", V, (VX0 - 82, VY0 - 82, 320), (VX1 + 82, VY1 + 82, 328), cop, collide=False)
for k in range(3):
    y = VY0 + 200 + 400 * k
    box("Daybed_%d" % k, V, (VX0 + 60, y - 90, 0), (VX0 + 260, y + 90, 40), white)
    box("DaybedPad_%d" % k, V, (VX0 + 65, y - 85, 40), (VX0 + 255, y + 85, 52), cush)
    box("DaybedPillow_%d" % k, V, (VX0 + 70, y - 60, 52), (VX0 + 95, y + 60, 75), pink)
for k, (x, y) in enumerate(((VX1 + 150, VY0 - 120), (VX1 + 150, VY1 + 120), (-500, -900), (1900, -900), (-1300, -900))):
    mesh("PalmPot_%d" % k, "Palms", CYL, (x, y, 0), 0.0, (0.9, 0.9, 0.7), [white])
    mesh("Palm_%d" % k, "Palms", M2("SM2_Palm_C" if k % 2 else "SM2_Palm_A"), (x, y, 68), k * 70.0, (0.8, 0.8, 0.8), [trunk, leaf])
pc.point_light(V, ((VX0 + VX1) / 2, (VY0 + VY1) / 2, 300), 3000.0, 900.0, kelvin=3500)

# ---- lift house on the south-west platform: arrival lift, and the lift on to the Lap Hall
pc.lift_core("Lifts", (-900.0, -500.0, 0.0), 0.0, white, True, "OCEAN", trim=cop, light=1500.0)
pc.lift_core("Lifts", (-900.0, -1050.0, 0.0), 0.0, white, False, "OCEAN", next_level="L_LapHall", next_name="LAP HALL", trim=cop, light=1500.0, sign_color=(200, 40, 120))
box("LiftHouseRoof", "Lifts", (-1300, -1300, 360), (-860, -250, 380), cop)
pc.point_light("Lifts", (-780.0, -775.0, 300.0), 4000.0, 900.0, kelvin=5000)   # the doorway out of the lifts isn't a dark hole

# the sea, and a sky dome
mesh("Ocean", "Sea", unreal.load_asset("/Engine/BasicShapes/Plane"), (1000, 1000, -40), 0.0, (4000.0, 4000.0, 1.0), [P2("M2_Ocean")], shadows=False, collide=False)
mesh("SkyDome", "Sea", unreal.load_asset("/Engine/BasicShapes/Sphere"), (1000, 1000, 0), 0.0, (5000.0, 5000.0, 5000.0), [P2("M2_SkySea") if unreal.EditorAssetLibrary.does_asset_exist("/Game/Gorillooms/Materials/Pool2/M2_SkySea") else P2("M2_SkyOcean")], shadows=False, collide=False)
# light: high sun behind the camera, a sky light from the dome
pc.sun(-48.0, 50.0, 7.0, kelvin=6800)              # from behind the camera: the chair is front-lit
pc.sky(1.2, atmosphere=False)
pc.post([("auto_exposure_bias", 0.6), ("auto_exposure_min_brightness", 1.0), ("auto_exposure_max_brightness", 1.0),
         ("auto_exposure_speed_up", 20.0), ("auto_exposure_speed_down", 20.0),     # no slow fade-in on arrival
         ("scene_color_tint", unreal.LinearColor(0.95, 0.86, 1.10, 1.0)), ("color_saturation", unreal.Vector4(1.05, 1.05, 1.05, 1.0)),
         ("bloom_intensity", 0.3), ("vignette_intensity", 0.25)])
pc.player_start((360.0, -260.0, 98.0), 60.0)
pc.ambience(volume_mult=0.2)
pc.finish()
print("Ocean Pool built")