"""Night Spa: a dark hotel spa. Black glass-mosaic and black stone, a deep pool lit blue from inside, a steel
handrail stepping down into it, a bubbling jet, a steel spout pouring a sheet of water onto a round stone seat,
a glowing water wall in the back, a raised lounger deck and a white ceiling washed by hidden warm coves.
Through a doorway behind the start, on the left: a sauna and a cold plunge (invented; not in the references).
Recreated from the user's two references of the same spa (34.png is the start view).
Run inside the Unreal Editor (Python) after build_pool2_materials.py and build_pool2_meshes.py."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, rbox, mesh, P2, M2, MESH

LEVEL = "/Game/Gorillooms/Maps/L_NightSpa"
X0, X1, Y0, Y1, H = -250.0, 950.0, -320.0, 700.0, 330.0
WZ, DEEP = -8.0, -140.0
pc.open_fresh_level(LEVEL)
mos, stone, ptile, water, steel = P2("M2_SpaMosaic"), P2("M2_SpaStone"), P2("M2_SpaPoolTile"), P2("M2_SpaWater"), P2("M2_Steel")
led, blue, wash, sheet, foam = P2("M2_LEDWarm"), P2("M2_SpaBlueLight"), P2("M2_WallWash"), P2("M2_SpaSheet"), P2("M2_SpaFoam")
wood, cush, white = P2("M2_LoungerWood"), P2("M2_Cushion"), P2("M2_PlasterWhite")

# ---- pool (three rectangles) and the deck around it; deck blocks go down to the pool floor so they are its walls
POOL = [(70, -170, 280, 640), (280, -320, 760, 640), (760, -320, 900, 420)]
DECK = [(X0, Y0, 70, Y1), (70, Y0, 280, -170), (70, 640, 760, Y1), (760, 420, 900, Y1), (900, Y0, X1, Y1)]
S = "Shell"
for i, (a, b, c, d) in enumerate(DECK):
    box("Deck_%d" % i, S, (a, b, DEEP - 20), (c, d, 0), stone)
P = "Pool"
for i, (a, b, c, d) in enumerate(POOL):
    box("PoolFloor_%d" % i, P, (a, b, DEEP - 20), (c, d, DEEP), ptile)
    box("Water_%d" % i, P, (a, b, WZ - 1), (c, d, WZ), water, collide=False, shadows=False)
    pc.swim("Spa_%d" % i, (a, b, DEEP), (c, d, WZ), tint=(0.35, 0.6, 1.0))
for k in range(3):   # steps under the handrail, going down away from the start
    box("Step_%d" % k, P, (70 + 60 * k, 120, DEEP), (130 + 60 * k, 360, -35 - 32 * k), ptile)

# ---- walls (doorway to the side rooms in the left wall, behind the start) and a white ceiling
box("BackWall", S, (X1, Y0 - 30, DEEP), (X1 + 30, Y1 + 30, H + 30), stone)   # big glossy black slabs
box("FrontWall", S, (X0 - 30, Y0 - 30, -30), (X0, Y1 + 30, H + 30), mos)
box("RightWall", S, (X0, Y1, -30), (X1, Y1 + 30, H + 30), stone)
box("LeftWallA", S, (X0, Y0 - 30, -30), (-180, Y0, H + 30), mos)
box("LeftWallB", S, (-40, Y0 - 30, DEEP), (X1, Y0, H + 30), mos)
box("LeftWallHead", S, (-180, Y0 - 30, 240), (-40, Y0, H + 30), mos)
box("Ceiling", S, (X0, Y0, H), (X1, Y1, H + 30), white)
# cove: a dark soffit round the edge, a warm strip on top of its lip throwing light up onto the ceiling
C = "Cove"
SW, SZ = 55.0, 285.0
for nm, lo, hi in (("SoffitBack", (X1 - SW, Y0, SZ), (X1, Y1, SZ + 12)), ("SoffitRight", (X0, Y1 - SW, SZ), (X1, Y1, SZ + 12)),
                   ("SoffitLeft", (X0, Y0, SZ), (X1, Y0 + SW, SZ + 12)), ("SoffitFront", (X0, Y0, SZ), (X0 + SW, Y1, SZ + 12))):
    box(nm, C, lo, hi, stone)
for nm, lo, hi in (("LedBack", (X1 - SW - 3, Y0 + SW, SZ + 8), (X1 - SW, Y1 - SW, SZ + 14)), ("LedRight", (X0 + SW, Y1 - SW - 3, SZ + 8), (X1 - SW, Y1 - SW, SZ + 14)),
                   ("LedLeft", (X0 + SW, Y0 + SW, SZ + 8), (X1 - SW, Y0 + SW + 3, SZ + 14)), ("LedFront", (X0 + SW, Y0 + SW, SZ + 8), (X0 + SW + 3, Y1 - SW, SZ + 14))):
    box(nm, C, lo, hi, led, collide=False, shadows=False)
for p, w, h in (((X1 - SW - 20, (Y0 + Y1) / 2, SZ + 16), 60.0, Y1 - Y0 - 120), (((X0 + X1) / 2, Y1 - SW - 20, SZ + 16), X1 - X0 - 120, 60.0),
                (((X0 + X1) / 2, Y0 + SW + 20, SZ + 16), X1 - X0 - 120, 60.0), ((X0 + SW + 20, (Y0 + Y1) / 2, SZ + 16), 60.0, Y1 - Y0 - 120)):
    pc.rect_light(C, p, 1300.0, 900.0, w, h, kelvin=3400, pitch=90.0, barn=80.0)

# ---- left side: a near pier, a bay with a steel spout pouring onto a round stone seat, a corner pier
W = "Waterfall"
box("PierNear", W, (140, Y0, DEEP), (230, -250, H), mos)
box("PierCorner", W, (430, Y0, DEEP), (520, -140, H), mos)
box("ShimmerPanel", W, (250, Y0, 175), (410, Y0 + 3, 285), P2("M2_SpaShimmer") if unreal.EditorAssetLibrary.does_asset_exist("/Game/Gorillooms/Materials/Pool2/M2_SpaShimmer") else mos)
box("Spout", W, (292, Y0, 186), (368, Y0 + 55, 194), steel)
mesh("Sheet", W, M2("SM2_WaterSheet"), (330, Y0 + 48, 186), 90.0, (1.0, 1.15, 1.15), [sheet], shadows=False, collide=False)
mesh("Seat", W, MESH("SM_Cyl32"), (330, -240, DEEP), 0.0, (1.3, 1.3, (2.0 - DEEP) / 100.0), [stone])
mesh("SeatFoam", W, M2("SM2_FoamDisc"), (330, -240, 3), 0.0, (0.72, 0.72, 1.0), [foam], shadows=False, collide=False)
mesh("SeatSplash", W, M2("SM2_FoamDisc"), (330, -225, WZ + 0.6), 0.0, (1.0, 1.0, 1.0), [foam], shadows=False, collide=False)
pc.spot_light(W, (370, -200, H - 10), 2200.0, 700.0, 18.0, kelvin=5600, shadows=True, pitch=-80.0, yaw=180.0)
pc.point_light(W, (330, -150, -50), 3500.0, 450.0, color=(0.35, 0.65, 1.0))
box("IndicatorGreen", W, (232, -270, 20), (238, -262, 26), P2("M2_LEDGreen"), collide=False)
box("IndicatorRed", W, (232, -290, 20), (238, -282, 26), P2("M2_LEDRed"), collide=False)

# ---- back wall: a tall glowing water wall
B = "WaterWall"
box("WaterWallGlow", B, (X1 - 4, 130, WZ), (X1, 230, SZ), wash, collide=False, shadows=False)
mesh("WaterWallSheet", B, M2("SM2_WaterSheet"), (X1 - 10, 180, SZ - 2), 180.0, (1.0, 1.66, 1.9), [sheet], shadows=False, collide=False)
pc.rect_light(B, (X1 - 10, 180, 140), 3000.0, 800.0, 100.0, 280.0, kelvin=6500, pitch=0.0, yaw=180.0, barn=88.0)

# ---- handrail stepping into the pool, a bubbling jet in front of it
mesh("Handrail", P, M2("SM2_SpaRail"), (55, -20, 0), 45.0, mats=[steel])
mesh("JetFoam", P, M2("SM2_FoamDisc"), (190, -60, WZ + 0.6), 0.0, (0.75, 0.75, 1.0), [foam], shadows=False, collide=False)
pc.point_light(P, (190, -60, -70), 3000.0, 380.0, color=(0.55, 0.8, 1.0))
LAMPS = [((150, -168), 90.0), ((600, -318), 90.0), ((72, 480), 0.0), ((450, 638), 270.0), ((898, 60), 180.0), ((898, 330), 180.0)]
for k, ((x, y), yaw) in enumerate(LAMPS):
    dx, dy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    mesh("PoolLamp_%d" % k, P, MESH("SM_Cyl32"), (x, y, -55), 0.0, (0.12, 0.12, 0.03), [blue], shadows=False, collide=False, pitch=90.0, roll=0.0) if False else \
        box("PoolLamp_%d" % k, P, (x - 9 - 2 * abs(dy) * 0 + (0 if dy else -2), y - 9, -64), (x + 9, y + 9, -46), blue, collide=False, shadows=False)
    pc.point_light(P, (x + 45 * dx, y + 45 * dy, -58), 2200.0, 520.0, color=(0.3, 0.6, 1.0))

# ---- raised lounge at the back right with dark loungers and white pillows
L_ = "Lounge"
box("LoungeDeck", L_, (760, 420, 0), (X1, Y1, 45), stone)
box("LoungeRailX", L_, (758, 420, 140), (762, Y1, 144), steel)
box("LoungeRailY", L_, (760, 418, 140), (900, 422, 144), steel)
for k, y in enumerate((480.0, 570.0, 660.0)):
    box("LoungerBase_%d" % k, L_, (790, y - 32, 45), (910, y + 32, 75), stone)
    rbox("LoungerBack_%d" % k, L_, (915, y, 98), (50, 62, 9), 0.0, stone, pitch=-55.0)
    box("Pillow_%d" % k, L_, (895, y - 22, 98), (915, y + 22, 112), cush)
box("LoungeLed", L_, (X1 - 2, 420, 46), (X1, Y1, 50), led, collide=False, shadows=False)
pc.rect_light(L_, (X1 - 6, 560, 120), 900.0, 450.0, 260.0, 20.0, kelvin=2700, pitch=0.0, yaw=180.0)

# ---- small round lights in the deck near the start
for k, (x, y) in enumerate(((-60, -230), (40, -230), (140, -230), (240, -230), (-60, 200), (-60, 500), (300, 670), (500, 670))):
    mesh("DeckLight_%d" % k, "Deck", MESH("SM_Cyl32"), (x, y, -0.5), 0.0, (0.06, 0.06, 0.01), [led], shadows=False, collide=False)

# ---- invented side rooms through the doorway: a cedar sauna and a cold plunge
R = "SideRoom"
RY0, RX1 = Y0 - 700.0, 520.0
for i, (a, b, c, d) in enumerate([(X0, RY0, 200, Y0), (200, RY0, 450, -900), (200, -650, 450, Y0), (450, RY0, RX1, Y0)]):
    box("SR_Floor_%d" % i, R, (a, b, -170), (c, d, 0), stone)
box("SR_PlungeFloor", R, (200, -900, -170), (450, -650, -150), ptile)
box("SR_PlungeWater", R, (200, -900, WZ - 1), (450, -650, WZ), water, collide=False, shadows=False)
pc.swim("Plunge", (200, -900, -150), (450, -650, WZ), tint=(0.35, 0.6, 1.0))
pc.point_light(R, (325, -775, -100), 2500.0, 350.0, color=(0.3, 0.6, 1.0))
box("SR_Ceiling", R, (X0, RY0, 260), (RX1, Y0, 290), white)
box("SR_WallS", R, (X0 - 30, RY0 - 30, -30), (RX1 + 30, RY0, 290), mos)
box("SR_WallW", R, (X0 - 30, RY0, -30), (X0, Y0, 290), mos)
box("SR_WallE", R, (RX1, RY0, -30), (RX1 + 30, Y0, 290), mos)
box("SaunaBack", R, (X0, RY0, 0), (X0 + 380, RY0 + 20, 240), wood)
box("SaunaSideE", R, (X0 + 360, RY0, 0), (X0 + 380, RY0 + 340, 240), wood)
box("SaunaFrontA", R, (X0, RY0 + 320, 0), (X0 + 200, RY0 + 340, 240), wood)
box("SaunaFrontB", R, (X0 + 290, RY0 + 320, 0), (X0 + 380, RY0 + 340, 240), wood)
box("SaunaHead", R, (X0 + 200, RY0 + 320, 210), (X0 + 290, RY0 + 340, 240), wood)
box("SaunaRoof", R, (X0, RY0, 240), (X0 + 380, RY0 + 340, 255), wood)
box("SaunaBenchLow", R, (X0, RY0 + 20, 0), (X0 + 360, RY0 + 110, 45), wood)
box("SaunaBenchHigh", R, (X0, RY0 + 20, 45), (X0 + 360, RY0 + 70, 95), wood)
box("SaunaStove", R, (X0 + 290, RY0 + 230, 0), (X0 + 350, RY0 + 290, 70), stone)
pc.point_light(R, (X0 + 190, RY0 + 170, 200), 1500.0, 420.0, kelvin=2200)
box("SR_LedWall", R, (RX1 - 2, RY0 + 60, 60), (RX1, Y0 - 60, 64), led, collide=False, shadows=False)
pc.rect_light(R, (150, (RY0 + Y0) / 2, 250), 1500.0, 700.0, 500.0, 300.0, kelvin=3000)

pc.sky(0.02, atmosphere=False)
pc.post([("auto_exposure_bias", 0.0), ("auto_exposure_min_brightness", 3.3), ("auto_exposure_max_brightness", 3.3), ("bloom_intensity", 0.8),
         ("vignette_intensity", 0.45)])
pc.player_start((0.0, 0.0, 96.0), 0.0)
pc.ambience(volume_mult=0.25)
pc.finish()
print("Night Spa built")