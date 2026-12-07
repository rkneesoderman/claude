"""Night Spa: a dark hotel spa. Black glass-mosaic and black stone, a deep pool lit blue from inside, a steel
handrail beside walk-in steps, a bubbling jet, a steel spout throwing an arcing curtain of water onto a round stone
seat, a glowing water wall in the back, a raised lounger deck and a white ceiling washed by hidden warm coves.
Recreated from the user's two references of the same spa (34.png is the start view). Invented beyond them:
  - wet zone (door behind the start, on the left): cedar sauna, steam room, rain showers, cold plunge
  - changing room with lockers (door in the wall behind the start), where the arrival lift is
  - fireplace lounge (door on the right, behind the start) with the lift on to Palm River
Run inside the Unreal Editor (Python) after build_pool2_materials.py, build_pool2_meshes.py and the two extras scripts."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, rbox, mesh, P2, M2, MESH, _rot

LEVEL = "/Game/Gorillooms/Maps/L_NightSpa"
X0, X1, Y0, Y1, H = -250.0, 950.0, -320.0, 700.0, 330.0
WZ, DEEP = -8.0, -140.0
pc.open_fresh_level(LEVEL)
mos, stone, ptile, water, steel = P2("M2_SpaMosaic"), P2("M2_SpaStone"), P2("M2_SpaPoolTile"), P2("M2_SpaWater"), P2("M2_Steel")
led, blue, wash, foam = P2("M2_LEDWarm"), P2("M2_SpaBlueLight"), P2("M2_WallWash"), P2("M2_SpaFoam")
wood, cush, white = P2("M2_LoungerWood"), P2("M2_Cushion"), P2("M2_PlasterWhite")
fallw, mistm, steam, fire = P2("M2_FallWater"), P2("M2_Mist"), P2("M2_Steam"), P2("M2_Fire")
cedar, slate, towel, towelg, locker = P2("M2_Cedar"), P2("M2_Slate"), P2("M2_Towel"), P2("M2_TowelGrey"), P2("M2_LockerWood")
rock, brass, ceramic, pot, candle, ember = P2("M2_Rock"), P2("M2_Brass"), P2("M2_Ceramic"), P2("M2_PlantPot"), P2("M2_Candle"), P2("M2_Ember")
sglass, cglass, cool, leaf, black = P2("M2_SaunaGlass"), P2("M2_ClearGlass"), P2("M2_GlowCool"), P2("M2_PalmLeaf"), P2("M2_Black")
CYL, CARD = MESH("SM_Cyl32"), M2("SM2_Card")


# ---------------- small props
def cyl(name, f, x, y, z0, r, h, mat, collide=False, shadows=True):
    return mesh(name, f, CYL, (x, y, z0), 0.0, (r / 50.0, r / 50.0, h / 100.0), [mat], shadows=shadows, collide=collide)


def plant(name, f, x, y, s=1.0, pot_r=28.0, pot_h=55.0):
    cyl(name + "_Pot", f, x, y, 0.0, pot_r, pot_h, pot, collide=True)
    mesh(name + "_Fern", f, M2("SM2_Fern"), (x, y, pot_h - 4), (x * 7 + y * 3) % 360, (s, s, s), [leaf], collide=False)
    mesh(name + "_FernB", f, M2("SM2_Fern_B"), (x, y, pot_h - 2), (x * 3 + y * 11 + 90) % 360, (s * 0.8, s * 0.8, s * 0.9), [leaf], collide=False)


def candles(name, f, x, y, z, n=3, light=True):
    for k in range(n):
        a = 2.4 * k; r = 0 if k == 0 else 9.0
        h = 18.0 - 5.0 * k
        cx, cy = x + r * math.cos(a), y + r * math.sin(a)
        cyl("%s_%d" % (name, k), f, cx, cy, z, 4.0, h, ceramic, shadows=False)
        cyl("%s_%dFlame" % (name, k), f, cx, cy, z + h + 0.5, 0.9, 2.6, candle, shadows=False)
    if light: pc.point_light(f, (x, y, z + 30), 160.0, 260.0, kelvin=1900)


def towel_roll(name, f, x, y, z, yaw=0.0, mat=None):
    mesh(name, f, CYL, (x, y, z + 8), yaw, (0.16, 0.16, 0.5), [mat or towel], collide=False, pitch=90.0)


def towel_stack(name, f, x, y, z, n=3, yaw=0.0):
    for k in range(n):
        rbox("%s_%d" % (name, k), f, (x + (k % 2) * 1.5, y, z + 4 + 8 * k), (45, 32, 8), yaw + (k % 2) * 3.0, towel if k % 3 else towelg, collide=False)


def lounger(name, f, x, y, yaw, mat=stone, pillow=True):
    """Low lounger, head end at local -x, feet toward +x (so it faces yaw)."""
    def at(lx, ly): return _rot(x, y, yaw, lx, ly)
    cx, cy = at(0, 0); rbox(name + "_Base", f, (cx, cy, 15), (190, 66, 30), yaw, mat)
    cx, cy = at(20, 0); rbox(name + "_Pad", f, (cx, cy, 34), (150, 62, 8), yaw, cush)
    cx, cy = at(-80, 0); rbox(name + "_Back", f, (cx, cy, 55), (60, 62, 8), yaw, cush, pitch=-35.0)
    if pillow:
        cx, cy = at(-92, 0); rbox(name + "_Pillow", f, (cx, cy, 80), (16, 44, 14), yaw, towel, pitch=-35.0, collide=False)
    cx, cy = at(60, 0); rbox(name + "_Towel", f, (cx, cy, 39), (40, 64, 3), yaw, towelg, collide=False)


def sconce(name, f, x, y, z, yaw, lm=260.0):
    """Wall light: brass back plate, glowing slot; yaw = the way it faces."""
    cx, cy = _rot(x, y, yaw, 2, 0); rbox(name + "_Plate", f, (cx, cy, z), (4, 16, 56), yaw, brass, collide=False)
    cx, cy = _rot(x, y, yaw, 5, 0); rbox(name + "_Glow", f, (cx, cy, z), (2, 5, 44), yaw, candle, collide=False)
    cx, cy = _rot(x, y, yaw, 30, 0); pc.point_light(f, (cx, cy, z), lm, 380.0, kelvin=2400)


def downlight(name, f, x, y, z, lm=150.0):
    cyl(name, f, x, y, z - 1.0, 6.0, 1.0, candle, shadows=False)
    pc.spot_light(f, (x, y, z - 3), lm, 500.0, 35.0, kelvin=3000, shadows=False)


# ---------------- pool (three rectangles) and the deck round it; deck blocks go down to the pool floor (its walls)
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

# ---- handrail (as in the photo) with walk-in steps beside it, on its left; the steps run along the rail and
# reach back under the deck, so there is no gap at the pool edge. A dry column over them lets you walk out.
RO, RYAW = (55.0, -20.0), 45.0
rail = mesh("Handrail", P, M2("SM2_SpaRail"), (RO[0], RO[1], 0), RYAW, mats=[steel], collide=False)
cx, cy = _rot(RO[0], RO[1], RYAW, 300.0, 0.0)
cyl("HandrailFoot", P, cx, cy, DEEP, 2.4, -58.0 - DEEP, steel)
cyl("HandrailFootPlate", P, cx, cy, DEEP, 5.0, 1.5, steel)
for k in range(4):
    lx0, lx1, ly0, ly1 = -300.0, 80.0 + 60.0 * k, -235.0, -14.0
    top = -30.0 * (k + 1)
    cx, cy = _rot(RO[0], RO[1], RYAW, (lx0 + lx1) / 2, (ly0 + ly1) / 2)
    rbox("Step_%d" % k, P, (cx, cy, (top + DEEP) / 2), (lx1 - lx0, ly1 - ly0, top - DEEP), RYAW, ptile)
cx, cy = _rot(RO[0], RO[1], RYAW, 130.0, -124.0)
pc.dry("StepsDry", (cx, cy, DEEP), (300.0, 222.0, WZ + 70 - DEEP), RYAW)
for k, (lx, ly) in enumerate(((80, -125), (140, -125), (200, -125))):
    cx, cy = _rot(RO[0], RO[1], RYAW, lx, ly)
    rbox("StepNosing_%d" % k, P, (cx, cy, -30.0 * (k + 1) - 0.5), (3, 220, 1.2), RYAW, P2("M2_SpaBlueLight"), collide=False)
pc.ladder(P, 900.0, 60.0, 180.0, 0.0, DEEP, steel, ptile)
pc.ladder(P, 560.0, 640.0, -90.0, 0.0, DEEP, steel, ptile)

# ---- walls: doors behind the start to the changing room (front wall) and the fireplace lounge (right wall);
# the wet-zone doorway in the left wall; a white ceiling
box("BackWall", S, (X1, Y0 - 30, DEEP), (X1 + 30, Y1 + 30, H + 30), stone)   # big glossy black slabs
box("FrontWallA", S, (X0 - 30, Y0 - 30, -30), (X0, 480, H + 30), mos)
box("FrontWallB", S, (X0 - 30, 610, -30), (X0, Y1 + 30, H + 30), mos)
box("FrontWallHead", S, (X0 - 30, 480, 240), (X0, 610, H + 30), mos)
box("RightWallA", S, (X0, Y1, -30), (-200, Y1 + 30, H + 30), stone)
box("RightWallB", S, (-60, Y1, -30), (X1, Y1 + 30, H + 30), stone)
box("RightWallHead", S, (-200, Y1, 240), (-60, Y1 + 30, H + 30), stone)
box("LeftWallA", S, (X0, Y0 - 30, -30), (-180, Y0, H + 30), mos)
box("LeftWallB", S, (-40, Y0 - 30, DEEP), (X1, Y0, H + 30), mos)
box("LeftWallHead", S, (-180, Y0 - 30, 240), (-40, Y0, H + 30), mos)
box("Ceiling", S, (X0, Y0, H), (X1, Y1, H + 30), white)
def real_door(nm, normal, w0, w1, a0, a1, far):
    """A real doorway: brass jambs and head round the hole (wall faces w0..w1 across `normal`, hole a0..a1 along
    the wall), and a wooden door leaf standing open at 90 degrees on the far side, hinged at a0, with a handle."""
    L_ = a1 - a0 - 6.0
    wf = w0 if far < 0 else w1                       # the wall face on the far side
    def bx(n, lo, hi, m, col=True):                  # lo/hi given as (along-normal, along-wall, z)
        if normal == "x": box(n, S, (lo[0], lo[1], lo[2]), (hi[0], hi[1], hi[2]), m, collide=col)
        else:             box(n, S, (lo[1], lo[0], lo[2]), (hi[1], hi[0], hi[2]), m, collide=col)
    bx(nm + "_JambA", (w0 - 3, a0 - 8, 0), (w1 + 3, a0 + 2, 246), brass)
    bx(nm + "_JambB", (w0 - 3, a1 - 2, 0), (w1 + 3, a1 + 8, 246), brass)
    bx(nm + "_Head", (w0 - 3, a0 - 8, 238), (w1 + 3, a1 + 8, 248), brass)
    n0, n1 = (wf - L_, wf) if far < 0 else (wf, wf + L_)
    bx(nm + "_Leaf", (n0, a0 + 2, 2), (n1, a0 + 7, 236), locker)
    hn = n0 + 10 if far < 0 else n1 - 10
    bx(nm + "_Handle", (hn - 2, a0 + 7, 100), (hn + 2, a0 + 11, 135), brass, col=False)
    bx(nm + "_Kick", (n0, a0 + 1.5, 2), (n1, a0 + 7.5, 22), brass, col=False)
real_door("FrontDoor", "x", X0 - 30, X0, 480.0, 610.0, -1)      # into the changing room
real_door("RightDoor", "y", Y1, Y1 + 30, -200.0, -60.0, +1)     # into the fireplace lounge
real_door("LeftDoor", "y", Y0 - 30, Y0, -180.0, -40.0, -1)      # into the wet zone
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

# ---- left side: a near pier, a bay with a steel spout throwing water onto a round stone seat, a corner pier
W = "Waterfall"
box("PierNear", W, (140, Y0, DEEP), (230, -250, H), mos)
box("PierCorner", W, (430, Y0, DEEP), (520, -140, H), mos)
box("ShimmerPanel", W, (250, Y0, 175), (410, Y0 + 3, 285), P2("M2_SpaShimmer") if unreal.EditorAssetLibrary.does_asset_exist("/Game/Gorillooms/Materials/Pool2/M2_SpaShimmer") else mos)
box("Spout", W, (292, Y0, 186), (368, Y0 + 55, 196), steel)
box("SpoutLip", W, (294, Y0 + 50, 185), (366, Y0 + 55, 186.5), cool, collide=False, shadows=False)
mesh("Fall", W, M2("SM2_FallCurtain"), (330, Y0 + 54, 186), 90.0, (1.0, 1.0, 1.0), [fallw], shadows=False, collide=False)
mesh("Seat", W, CYL, (330, -240, DEEP), 0.0, (1.3, 1.3, (2.0 - DEEP) / 100.0), [stone])
mesh("SeatFoam", W, M2("SM2_FoamDisc"), (330, -238, 3), 0.0, (0.66, 0.66, 1.0), [foam], shadows=False, collide=False)
mesh("SeatSplash", W, M2("SM2_FoamDisc"), (330, -215, WZ + 0.6), 0.0, (1.05, 1.05, 1.0), [foam], shadows=False, collide=False)
for k, yaw in enumerate((0.0, 60.0, 120.0)):
    mesh("Spray_%d" % k, W, CARD, (330, -232, -4), yaw, (1.0, 1.25, 0.75), [mistm], shadows=False, collide=False)
pc.spot_light(W, (370, -200, H - 10), 2200.0, 700.0, 18.0, kelvin=5600, shadows=True, pitch=-80.0, yaw=180.0)
pc.point_light(W, (330, -300, 150), 900.0, 260.0, color=(0.7, 0.85, 1.0))          # behind the fall, so it sparkles
pc.point_light(W, (330, -150, -50), 3500.0, 450.0, color=(0.35, 0.65, 1.0))
box("IndicatorGreen", W, (232, -270, 20), (238, -262, 26), P2("M2_LEDGreen"), collide=False)
box("IndicatorRed", W, (232, -290, 20), (238, -282, 26), P2("M2_LEDRed"), collide=False)

# ---- back wall: a tall glowing panel with a film of water running down it into a foaming trough
B = "WaterWall"
box("WaterWallGlow", B, (X1 - 4, 130, WZ), (X1, 230, SZ), blue, collide=False, shadows=False)
mesh("WaterWallFilm", B, M2("SM2_FallCurtainTall"), (X1 - 4, 180, SZ - 2), 180.0, (0.12, 1.0, (SZ - 2 - WZ) / 300.0), [fallw], shadows=False, collide=False)
mesh("WaterWallFoam", B, M2("SM2_FoamDisc"), (X1 - 18, 180, WZ + 0.6), 0.0, (0.3, 0.6, 1.0), [foam], shadows=False, collide=False)
mesh("WaterWallSpray", B, CARD, (X1 - 22, 180, -4), 90.0, (1.0, 1.1, 0.5), [mistm], shadows=False, collide=False)
box("WaterWallFrameL", B, (X1 - 8, 122, WZ), (X1, 130, SZ), steel, collide=False)
box("WaterWallFrameR", B, (X1 - 8, 230, WZ), (X1, 238, SZ), steel, collide=False)
pc.rect_light(B, (X1 - 10, 180, 140), 3000.0, 800.0, 100.0, 280.0, kelvin=6500, pitch=0.0, yaw=180.0, barn=88.0)

# ---- bubbling jet, underwater lamps
mesh("JetFoam", P, M2("SM2_FoamDisc"), (560, 160, WZ + 0.6), 0.0, (0.75, 0.75, 1.0), [foam], shadows=False, collide=False)
pc.point_light(P, (560, 160, -70), 3000.0, 380.0, color=(0.55, 0.8, 1.0))
LAMPS = [((150, -168), 90.0), ((600, -318), 90.0), ((72, 480), 0.0), ((450, 638), 270.0), ((898, 60), 180.0), ((898, 330), 180.0)]
for k, ((x, y), yaw) in enumerate(LAMPS):
    dx, dy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    box("PoolLamp_%d" % k, P, (x - 9 - (0 if dy else 2), y - 9, -64), (x + 9, y + 9, -46), blue, collide=False, shadows=False)
    pc.point_light(P, (x + 45 * dx, y + 45 * dy, -58), 2200.0, 520.0, color=(0.3, 0.6, 1.0))

# ---- raised lounge at the back right with dark loungers and white pillows
L_ = "Lounge"
box("LoungeDeck", L_, (760, 420, 0), (X1, Y1, 45), stone)
box("LoungeRailX", L_, (758, 420, 140), (762, Y1, 144), steel)
box("LoungeRailY", L_, (760, 418, 140), (900, 422, 144), steel)
for k, x in enumerate((780.0, 840.0)):
    cyl("LoungePost_%d" % k, L_, x, 420, 45, 2.0, 98, steel)
for k, y in enumerate((480.0, 570.0, 660.0)):
    box("LoungerBase_%d" % k, L_, (790, y - 32, 45), (910, y + 32, 75), stone)
    rbox("LoungerBack_%d" % k, L_, (915, y, 98), (50, 62, 9), 0.0, stone, pitch=-55.0)
    box("Pillow_%d" % k, L_, (895, y - 22, 98), (915, y + 22, 112), cush)
    rbox("LoungerTowel_%d" % k, L_, (830, y, 76.5), (40, 60, 3), 0.0, towelg, collide=False)
box("LoungeLed", L_, (X1 - 2, 420, 46), (X1, Y1, 50), led, collide=False, shadows=False)
pc.rect_light(L_, (X1 - 6, 560, 120), 900.0, 450.0, 260.0, 20.0, kelvin=2700, pitch=0.0, yaw=180.0)
candles("LoungeCandles", L_, 780, 680, 45)

# ---- the deck by the start: round floor lights, a slate bench with towels, plants, sconces and downlights
D = "Deck"
for k, (x, y) in enumerate(((-60, -230), (40, -230), (140, -230), (240, -230), (-60, 200), (-60, 500), (300, 670), (500, 670))):
    mesh("DeckLight_%d" % k, D, CYL, (x, y, -0.5), 0.0, (0.06, 0.06, 0.01), [led], shadows=False, collide=False)
box("Bench", D, (X0, 140, 0), (X0 + 50, 440, 44), slate)
for k, y in enumerate((180.0, 250.0)):
    towel_stack("BenchTowel_%d" % k, D, X0 + 25, y, 44, 2 + k, 90.0)
towel_stack("BenchStack", D, X0 + 25, 380, 44, 3, 90.0)
plant("PlantDoorL", D, -232, 662, 0.9)
plant("PlantDoorR", D, -25, 668, 0.9)
plant("PlantFront", D, -215, -270, 1.0)
candles("EdgeCandles", D, 35, 610, 0)
for k, x in enumerate((180.0, 420.0, 660.0)):
    sconce("RightSconce_%d" % k, D, x, Y1, 200, -90.0)
for k, (x, y) in enumerate(((-150, -170), (-150, 260), (-150, 560), (-30, 40))):
    downlight("Downlight_%d" % k, D, x, y, H)

# ---------------- wet zone, through the doorway in the left wall
R = "WetZone"
RY0, RX1, RH = Y0 - 700.0, 900.0, 260.0
for i, (a, b, c, d) in enumerate([(X0, RY0, 200, Y0), (200, RY0, 450, -900), (200, -650, 450, Y0), (450, RY0, RX1, Y0)]):
    box("WZ_Floor_%d" % i, R, (a, b, -170), (c, d, 0), slate)
box("WZ_Ceiling", R, (X0, RY0, RH), (RX1, Y0, RH + 30), white)
box("WZ_WallS", R, (X0 - 30, RY0 - 30, -30), (RX1 + 30, RY0, RH + 30), mos)
box("WZ_WallW", R, (X0 - 30, RY0, -30), (X0, Y0, RH + 30), mos)
box("WZ_WallE", R, (RX1, RY0, -30), (RX1 + 30, Y0, RH + 30), mos)
for k, (x, y) in enumerate(((-100, -500), (330, -450), (330, -780), (700, -880), (-100, -560))):
    if k < 4: downlight("WZ_Down_%d" % k, R, x, y, RH, 260.0)
pc.rect_light(R, (0, -500, RH - 2), 900.0, 600.0, 200.0, 120.0, kelvin=3000)

# cold plunge: blue-lined, a chrome ladder, a cold blue light
box("PlungeFloor", R, (200, -900, -170), (450, -650, -150), ptile)
for nm, lo, hi in (("PlungeLineS", (200, -900, -150), (450, -898, -2)), ("PlungeLineN", (200, -652, -150), (450, -650, -2)),
                   ("PlungeLineW", (200, -900, -150), (202, -650, -2)), ("PlungeLineE", (448, -900, -150), (450, -650, -2))):
    box(nm, R, lo, hi, ptile)
box("PlungeWater", R, (200, -900, WZ - 1), (450, -650, WZ), water, collide=False, shadows=False)
pc.swim("Plunge", (200, -900, -150), (450, -650, WZ), tint=(0.35, 0.6, 1.0))
pc.point_light(R, (325, -775, -100), 2500.0, 350.0, color=(0.3, 0.6, 1.0))
pc.ladder(R, 325.0, -650.0, -90.0, 0.0, -150.0, steel, ptile)
sg = pc.sign(R, "PlungeSign", (325, -646, 210), 90.0, "COLD  PLUNGE   12 C", size=11.0, color=(170, 210, 255))
box("PlungeBucketFrame", R, (447, -905, 0), (455, -897, 230), steel)
box("PlungeBucketArm", R, (380, -905, 222), (455, -897, 230), steel)
cyl("PlungeBucket", R, 380, -901, 190, 18, 30, cedar)

# cedar sauna in the far left corner: three tiers, a stove with rocks, under-bench light, a glass door
SX0, SX1, SY0, SY1 = X0, 130.0, RY0, -680.0
box("SaunaWallE", R, (SX1 - 20, SY0, 0), (SX1, SY1, 240), cedar)
box("SaunaFrontA", R, (SX0, SY1 - 20, 0), (-60, SY1, 240), cedar)
box("SaunaFrontB", R, (30, SY1 - 20, 0), (SX1, SY1, 240), cedar)
box("SaunaHead", R, (-60, SY1 - 20, 212), (30, SY1, 240), cedar)
box("SaunaLiningS", R, (SX0, SY0, 0), (SX1, SY0 + 8, 240), cedar)
box("SaunaLiningW", R, (SX0, SY0, 0), (SX0 + 8, SY1, 240), cedar)
box("SaunaCeiling", R, (SX0, SY0, 232), (SX1, SY1, 255), cedar)
box("SaunaFloor", R, (SX0, SY0, 0), (SX1 - 20, SY1 - 20, 2), P2("M2_LoungerWood"))
hx, hy = 30.0, SY1 - 10
cx, cy = _rot(hx, hy, 115.0, 45.0, 0.0)
rbox("SaunaDoor", R, (cx, cy, 106), (90, 2, 206), 115.0, sglass, collide=False)
cx, cy = _rot(hx, hy, 115.0, 82.0, 3.0)
rbox("SaunaDoorHandle", R, (cx, cy, 105), (3, 3, 40), 115.0, cedar, collide=False)
box("SaunaTier3", R, (SX0 + 8, SY0 + 8, 0), (60, SY0 + 70, 95), cedar)
box("SaunaTier2", R, (SX0 + 8, SY0 + 70, 0), (60, SY0 + 130, 62), cedar)
box("SaunaTier1", R, (SX0 + 8, SY0 + 130, 0), (60, SY0 + 170, 32), cedar)
box("SaunaSideBench", R, (SX0 + 8, SY0 + 170, 0), (SX0 + 70, SY1 - 40, 46), cedar)
for k, (y, z) in enumerate(((SY0 + 71, 89), (SY0 + 131, 56))):
    box("SaunaUnderLed_%d" % k, R, (SX0 + 8, y - 1, z - 3), (60, y + 1, z), led, collide=False, shadows=False)
box("StoveBody", R, (64, SY0 + 110, 0), (106, SY0 + 160, 70), steel)
box("StoveGrill", R, (63, SY0 + 115, 12), (64, SY0 + 155, 30), ember, collide=False, shadows=False)
for k in range(14):
    a = k * 2.399; r = 4 + 12 * ((k * 0.618) % 1.0)
    rbox("StoveRock_%d" % k, R, (85 + r * math.cos(a), SY0 + 135 + r * math.sin(a), 74 + (k % 3) * 4), (11, 9, 7), k * 37.0, rock, pitch=(k * 13) % 30, collide=False)
for k, x in enumerate((62.0, 108.0)):
    box("StoveGuard_%d" % k, R, (x - 2, SY0 + 100, 0), (x, SY0 + 170, 90), cedar)
pc.point_light(R, (85, SY0 + 135, 40), 700.0, 260.0, kelvin=1600)
cyl("SaunaBucket", R, 30, SY0 + 150, 32, 11, 18, cedar)
rbox("SaunaLadle", R, (40, SY0 + 150, 56), (34, 2.5, 2.5), 20.0, cedar, pitch=-40.0, collide=False)
towel_stack("SaunaTowels", R, -180, SY0 + 40, 95, 2, 0.0)
rbox("SaunaTowelFlat", R, (-80, SY0 + 40, 96.5), (60, 40, 3), 0.0, towel, collide=False)
box("SaunaThermo", R, (SX0 + 8, -800, 140), (SX0 + 11, -785, 175), brass, collide=False)
pc.rect_light(R, (-60, (SY0 + SY1) / 2, 228), 700.0, 400.0, 200.0, 120.0, kelvin=2200)
sg = pc.sign(R, "SaunaSign", (-15, SY1 + 2, 226), 90.0, "SAUNA  90 C", size=10.0, color=(255, 190, 130))

# steam room: mosaic, a glass front, tiered benches, a starry fibre-optic ceiling, steam
TX0, TY0, TY1 = 560.0, -720.0, Y0 - 30
box("SteamWallS", R, (TX0, TY0, 0), (RX1, TY0 + 20, RH), mos)
box("SteamCeiling", R, (TX0, TY0, 230), (RX1, TY1, RH), mos)
box("SteamGlassA", R, (TX0, TY0 + 20, 0), (TX0 + 4, -560, 230), cglass, shadows=False)
box("SteamGlassB", R, (TX0, -470, 0), (TX0 + 4, TY1, 230), cglass, shadows=False)
box("SteamGlassHead", R, (TX0, -560, 212), (TX0 + 4, -470, 230), cglass, shadows=False)
for nm, lo, hi in (("SteamMullA", (TX0 - 1, -562, 0), (TX0 + 5, -558, 230)), ("SteamMullB", (TX0 - 1, -472, 0), (TX0 + 5, -468, 230))):
    box(nm, R, lo, hi, steel, collide=False)
cx, cy = _rot(TX0 + 2, -470, 200.0, 45.0, 0.0)
rbox("SteamDoor", R, (cx, cy, 106), (90, 2, 206), 200.0, cglass, collide=False)
box("SteamBenchE", R, (RX1 - 70, TY0 + 20, 0), (RX1, TY1, 48), mos)
box("SteamBenchE2", R, (RX1 - 40, TY0 + 20, 48), (RX1, TY1, 90), mos)
box("SteamBenchS", R, (TX0 + 60, TY0 + 20, 0), (RX1 - 70, TY0 + 80, 48), mos)
for k in range(46):
    x = TX0 + 20 + ((k * 0.618) % 1.0) * (RX1 - TX0 - 40); y = TY0 + 40 + ((k * 0.381 + 0.17) % 1.0) * (TY1 - TY0 - 60)
    cyl("SteamStar_%d" % k, R, x, y, 229.0, 0.8, 1.0, cool, shadows=False)
pc.point_light(R, (730, -540, 200), 4000.0, 450.0, color=(0.75, 0.85, 1.0))
def fogvol(name, loc, scale, ext, albedo):
    try:
        lf = pc.eas.spawn_actor_from_class(unreal.LocalFogVolume, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
        lf.set_actor_scale3d(unreal.Vector(*scale)); pc.tagit(lf, name, R)
        fc = lf.get_component_by_class(unreal.LocalFogVolumeComponent)
        for k_, v_ in (("radial_fog_extinction", ext), ("height_fog_extinction", 0.0)):
            try: fc.set_editor_property(k_, v_)
            except Exception as e: print("fog prop", k_, e)
        try: fc.set_editor_property("fog_albedo", unreal.LinearColor(albedo[0], albedo[1], albedo[2], 1.0))
        except Exception as e: print("fog albedo", e)
    except Exception as e:
        print("no LocalFogVolume:", e)
def steam_cards(prefix, pts, sc):
    for k, (x, y, z) in enumerate(pts):
        mesh("%s_%d" % (prefix, k), R, CARD, (x, y, z), k * 47.0, sc, [steam], shadows=False, collide=False)
        mesh("%sX_%d" % (prefix, k), R, CARD, (x, y, z), k * 47.0 + 90.0, sc, [steam], shadows=False, collide=False)
# steam room: thick steam everywhere, in two layers
steam_cards("SteamCard", [(640 + 70 * (k % 4), -680 + 80 * (k // 4) + 25 * (k % 2), 0 if k % 3 else 60) for k in range(12)], (1.0, 2.0, 2.2))
fogvol("SteamFog", (730, -535, 110), (1.7, 1.9, 1.2), 5.0, (0.92, 0.95, 1.0))
# sauna: warm haze inside, and steam curling out of the door
SCX, SCY = (SX0 + SX1) / 2.0, (SY0 + SY1) / 2.0
fogvol("SaunaFog", (SCX, SCY, 120), (1.9, 1.7, 1.25), 3.0, (1.0, 0.9, 0.78))
steam_cards("SaunaSteam", [(-150, SY0 + 60, 95), (-40, SY0 + 120, 60), (40, SY0 + 200, 0), (-110, SY1 - 90, 40)], (0.8, 1.6, 1.4))
steam_cards("SaunaLeak", [(-15, SY1 + 25, 150), (5, SY1 + 70, 175), (-30, SY1 + 115, 200)], (0.6, 0.9, 0.7))
pc.sign(R, "SteamSign", (TX0 - 2, -515, 222), 180.0, "STEAM", size=10.0, color=(200, 225, 255))

# rain showers along the south wall, past the plunge
box("ShowerSlate", R, (480, RY0, 0), (RX1, RY0 + 10, RH), slate)
for k, x in enumerate((540.0, 660.0, 780.0)):
    cx = x + 60
    box("ShowerHead_%d" % k, R, (cx - 22, RY0 + 60, 238), (cx + 22, RY0 + 104, 242), steel, collide=False)
    box("ShowerArm_%d" % k, R, (cx - 2, RY0 + 10, 242), (cx + 2, RY0 + 82, 246), steel, collide=False)
    for j, yaw in enumerate((0.0, 90.0)):
        mesh("ShowerRain_%d_%d" % (k, j), R, CARD, (cx, RY0 + 82, 0), yaw, (1.0, 0.42, 2.38), [fallw], shadows=False, collide=False)
    mesh("ShowerMist_%d" % k, R, CARD, (cx, RY0 + 90, -2), 0.0, (1.0, 0.9, 0.5), [mistm], shadows=False, collide=False)
    box("ShowerNiche_%d" % k, R, (cx - 25, RY0 + 10, 120), (cx + 25, RY0 + 12, 150), cool, collide=False, shadows=False)
    cyl("ShowerBottle_%d" % k, R, cx - 12, RY0 + 18, 120, 3.2, 16, ceramic)
    cyl("ShowerBottleB_%d" % k, R, cx + 2, RY0 + 18, 120, 3.2, 12, towel)
    pc.spot_light(R, (cx, RY0 + 82, 236), 500.0, 320.0, 30.0, kelvin=5000, shadows=False)
    box("ShowerValve_%d" % k, R, (cx + 34, RY0 + 10, 108), (cx + 42, RY0 + 15, 116), steel, collide=False)
for x in (600.0, 720.0):
    box("ShowerGlass_%d" % int(x), R, (x - 1, RY0 + 10, 0), (x + 1, RY0 + 150, 215), cglass, shadows=False)
box("ShowerDrain", R, (480, RY0 + 150, 0), (RX1, RY0 + 156, 0.4), steel, collide=False)
pc.sign(R, "ShowerSign", (690, RY0 + 12, 228), 90.0, "RAIN  SHOWERS", size=10.0, color=(200, 225, 255))

# by the doorway: a towel shelf, a plant, a water station
box("TowelShelf", R, (X0, -620, 0), (X0 + 45, -380, 120), locker)
for k, y in enumerate((-595.0, -545.0, -495.0, -445.0, -400.0)):
    towel_stack("ShelfTowel_%d" % k, R, X0 + 22, y, 120, 3 + k % 2, 90.0)
plant("WZ_Plant", R, 160, -380, 1.1)
box("WaterStation", R, (150, -660, 0), (195, -560, 95), slate)
cyl("WaterJug", R, 172, -600, 95, 8, 26, cglass, shadows=False)
for k in range(3):
    cyl("WaterCup_%d" % k, R, 165 + 8 * k, -640, 95, 3, 8, cglass, shadows=False)

# ---------------- changing room (door in the wall behind the start): lockers, a bench, the arrival lift
CR = "ChangingRoom"
CX0, CX1, CY0, CY1, CH = -850.0, X0 - 30, 100.0, 730.0, 290.0
box("CR_Floor", CR, (CX0, CY0, -30), (CX1, CY1, 0), slate)
box("CR_Ceiling", CR, (CX0 - 20, CY0 - 30, CH), (CX1 + 30, CY1, CH + 30), white)
box("CR_WallS", CR, (CX0 - 30, CY0 - 30, -30), (CX1 + 30, CY0, CH + 30), mos)
box("CR_WallN", CR, (CX0 - 30, CY1 - 30, -30), (CX1 + 30, CY1, CH + 30), mos)
box("CR_WallW_A", CR, (CX0 - 30, CY0, -30), (CX0 - 20, 200, CH + 30), mos)
box("CR_WallW_B", CR, (CX0 - 30, 600, -30), (CX0 - 20, CY1, CH + 30), mos)
pc.lift_core(CR, (CX0, 400.0, 0.0), 0.0, mos, True, "SPA", trim=brass)
for k in range(8):
    x0 = -800.0 + 60.0 * k
    box("LockerS_%d" % k, CR, (x0 + 1, CY0, 0), (x0 + 59, CY0 + 55, 205), locker)
    box("LockerSHandle_%d" % k, CR, (x0 + 46, CY0 + 55, 100), (x0 + 50, CY0 + 58, 130), brass, collide=False)
    pc.sign(CR, "LockerSNum_%d" % k, (x0 + 30, CY0 + 57, 180), 90.0, str(k + 1), size=9.0, color=(200, 160, 90))
for k in range(6):
    x0 = -800.0 + 60.0 * k
    box("LockerN_%d" % k, CR, (x0 + 1, CY1 - 85, 0), (x0 + 59, CY1 - 30, 205), locker)
    box("LockerNHandle_%d" % k, CR, (x0 + 46, CY1 - 88, 100), (x0 + 50, CY1 - 85, 130), brass, collide=False)
    pc.sign(CR, "LockerNNum_%d" % k, (x0 + 30, CY1 - 87, 180), -90.0, str(k + 9), size=9.0, color=(200, 160, 90))
box("CR_Bench", CR, (-720, 330, 30), (-380, 375, 44), locker)
for x in (-700.0, -400.0):
    box("CR_BenchLeg_%d" % int(-x), CR, (x - 3, 335, 0), (x + 3, 370, 30), steel)
towel_stack("CR_BenchTowels", CR, -470, 352, 44, 2, 0.0)
box("CR_Hamper", CR, (CX1 - 70, 140, 0), (CX1 - 10, 200, 70), locker)
plant("CR_Plant", CR, CX1 - 40, 640, 1.0)
box("CR_Mirror", CR, (CX1 - 2, 230, 100), (CX1, 440, 220), steel, collide=False)
box("CR_MirrorLed", CR, (CX1 - 3, 228, 222), (CX1, 442, 225), led, collide=False, shadows=False)
box("CR_Vanity", CR, (CX1 - 55, 230, 75), (CX1, 440, 90), slate)
for k, y in enumerate((280.0, 390.0)):
    cyl("CR_Basin_%d" % k, CR, CX1 - 28, y, 90, 15, 10, ceramic)
    box("CR_Tap_%d" % k, CR, (CX1 - 8, y - 2, 90), (CX1, y + 2, 112), steel, collide=False)
pc.rect_light(CR, ((CX0 + CX1) / 2, 420, CH - 2), 1200.0, 700.0, 300.0, 100.0, kelvin=3200)
pc.sign(CR, "CR_Sign", (X0 - 32, 545, 262), 180.0, "CHANGING", size=10.0)
pc.sign(CR, "CR_SignIn", (X0 + 2, 545, 262), 0.0, "CHANGING", size=10.0)

# ---------------- fireplace lounge (door on the right, behind the start): loungers, a fire, the lift onward
FL = "FireLounge"
FX0, FX1, FY0, FY1, FH = -650.0, 450.0, Y1 + 30, 1330.0, 290.0
box("FL_Floor", FL, (FX0, FY0, -30), (FX1, FY1, 0), P2("M2_LoungerWood"))
box("FL_Rug", FL, (-380, 820, 0), (180, 1160, 1.5), towelg, collide=False)
box("FL_Ceiling", FL, (FX0 - 30, FY0, FH), (FX1 + 30, FY1 + 30, FH + 30), white)
box("FL_WallN", FL, (FX0 - 30, FY1, -30), (FX1 + 30, FY1 + 30, FH + 30), stone)
box("FL_WallE", FL, (FX1, FY0, -30), (FX1 + 30, FY1, FH + 30), stone)
box("FL_WallW_A", FL, (FX0 - 30, FY0, -30), (FX0 - 20, 830, FH + 30), stone)
box("FL_WallW_B", FL, (FX0 - 30, 1230, -30), (FX0 - 20, FY1, FH + 30), stone)
pc.lift_core(FL, (FX0, 1030.0, 0.0), 0.0, stone, False, "SPA", next_level="L_PalmRiver", next_name="PALM RIVER", trim=brass)
# fireplace on the north wall
FCX = -100.0
box("FP_PillarL", FL, (FCX - 200, FY1 - 80, 0), (FCX - 80, FY1, FH), slate)
box("FP_PillarR", FL, (FCX + 80, FY1 - 80, 0), (FCX + 200, FY1, FH), slate)
box("FP_Lintel", FL, (FCX - 80, FY1 - 80, 110), (FCX + 80, FY1, FH), slate)
box("FP_Back", FL, (FCX - 80, FY1 - 30, 0), (FCX + 80, FY1, 110), black)
box("FP_Hearth", FL, (FCX - 240, FY1 - 130, 0), (FCX + 240, FY1 - 80, 12), slate)
box("FP_Floor", FL, (FCX - 80, FY1 - 80, 0), (FCX + 80, FY1 - 30, 18), black)
box("FP_Mantel", FL, (FCX - 230, FY1 - 100, 128), (FCX + 230, FY1 - 80, 138), locker)
for k, (dx, dy, yaw) in enumerate(((-28, -52, 4.0), (26, -58, -6.0), (0, -55, 178.0))):
    mesh("FP_Log_%d" % k, FL, CYL, (FCX + dx, FY1 + dy, 26 + 10 * (k == 2)), yaw, (0.12, 0.12, 0.5), [locker], collide=False, pitch=90.0)
box("FP_Embers", FL, (FCX - 55, FY1 - 70, 18), (FCX + 55, FY1 - 40, 20), ember, collide=False, shadows=False)
for k, yaw in enumerate((0.0, 35.0, -35.0)):
    mesh("FP_Flame_%d" % k, FL, CARD, (FCX + (k - 1) * 18, FY1 - 55, 20), 90.0 + yaw, (1.0, 0.75 - 0.12 * k, 0.7 - 0.1 * k), [fire], shadows=False, collide=False)
fpl = pc.point_light(FL, (FCX, FY1 - 120, 60), 1500.0, 800.0, kelvin=2000, shadows=True, src=20.0)
candles("MantelCandlesL", FL, FCX - 180, FY1 - 90, 138, 3, light=False)
candles("MantelCandlesR", FL, FCX + 170, FY1 - 90, 138, 2, light=False)
# loungers facing the fire, little tables with candles between them
for k, x in enumerate((-390.0, -210.0, 10.0, 190.0)):
    lounger("FL_Lounger_%d" % k, FL, x, 950.0, 90.0)
for k, x in enumerate((-300.0, 100.0)):
    cyl("FL_Table_%d" % k, FL, x, 900, 0, 22, 45, slate, collide=True)
    candles("FL_TableCandles_%d" % k, FL, x, 900, 45, 2)
cyl("FL_TeaTable", FL, 330, 1200, 0, 35, 70, locker, collide=True)
for k in range(3):
    cyl("FL_TeaCup_%d" % k, FL, 315 + 15 * k, 1190 + 6 * k, 70, 4, 6, ceramic)
cyl("FL_TeaPot", FL, 340, 1218, 70, 9, 14, ceramic)
plant("FL_PlantA", FL, 395, 790, 1.2)
plant("FL_PlantB", FL, 395, 1280, 1.2)
plant("FL_PlantC", FL, -590, 790, 1.0)
for k in range(26):   # slatted cedar wall on the east side
    y = FY0 + 20 + k * 22.0
    box("FL_Slat_%d" % k, FL, (FX1 - 12, y, 0), (FX1, y + 10, FH), cedar)
box("FL_SlatGlow", FL, (FX1 - 1, FY0, 4), (FX1, FY1, 8), led, collide=False, shadows=False)
for k, x in enumerate((-480.0, 280.0)):
    sconce("FL_Sconce_%d" % k, FL, x, FY1, 180, -90.0, 300.0)
pc.rect_light(FL, (-100, 1030, FH - 2), 500.0, 900.0, 700.0, 300.0, kelvin=3300)
pc.sign(FL, "FL_Sign", (-130, Y1 - 2, 262), -90.0, "LOUNGE", size=10.0)

pc.sky(0.02, atmosphere=False)
pc.post([("auto_exposure_bias", 0.0), ("auto_exposure_min_brightness", 3.3), ("auto_exposure_max_brightness", 3.3), ("bloom_intensity", 0.8),
         ("vignette_intensity", 0.45)])
pc.player_start((0.0, 0.0, 96.0), 0.0)
pc.ambience(volume_mult=0.25)
pc.finish()
print("Night Spa built")