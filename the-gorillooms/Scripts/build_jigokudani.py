"""Jigokudani: the snow monkey valley in winter. From the user's Street View references (start hut, the path from
the start, the paths along the slope, the monkey bath by the river, the bridge, Korakukan and its outdoor bath,
the hot-spring river) plus the park's own photos. See jigoku_layout.py for the walk and the coordinates.
Run inside the Unreal Editor (Python) after build_jigokudani_materials.py and build_jigokudani_meshes.py."""
import unreal, math, random, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
import jigoku_layout as L; importlib.reload(L)
from pool2_common import box, rbox, mesh, P2, M2

LEVEL = "/Game/Gorillooms/Maps/L_Jigokudani"
def J(n): return unreal.load_asset("/Game/Gorillooms/Materials/Jigoku/" + n)
def JM(n): return unreal.load_asset("/Game/Gorillooms/Meshes/Jigoku/" + n)
pc.open_fresh_level(LEVEL)
snowrock, snow, rock, pathm, stone = J("M3_SnowRock"), J("M3_Snow"), J("M3_Rock"), J("M3_Path"), J("M3_StoneWall")
wood, woodd, woodn, glass, tin = J("M3_WoodOld"), J("M3_WoodDark"), J("M3_WoodNew"), J("M3_Glass"), J("M3_RoofTin")
plaster, concrete, metal, tarp = J("M3_Plaster"), J("M3_Concrete"), J("M3_Metal"), J("M3_BlueTarp")
cedar_m, bark, lampm = J("M3_Cedar"), J("M3_Bark"), J("M3_LampWarm")
river_w, onsen_w, minrock = J("M3_RiverWater"), J("M3_OnsenWater"), J("M3_RiverRockMin")
steam = P2("M2_Steam"); CARD = M2("SM2_Card")
CYL = unreal.load_asset("/Engine/BasicShapes/Cylinder")
H = L.height
def W(x, d): return L.to_world(x, d)
rng = random.Random(7)

# ---- the valley, the river, the trodden path and the road
V = "Valley"
mesh("Valley", V, JM("SM3_Valley"), (0, 0, 0), 0.0, mats=[snowrock])
mesh("River", V, JM("SM3_River"), (0, 0, 0), 0.0, mats=[river_w], shadows=False, collide=False)
mesh("Path", V, JM("SM3_Path"), (0, 0, 0), 0.0, mats=[pathm], shadows=False, collide=False)
mesh("Road", V, JM("SM3_Road"), (0, 0, 0), 0.0, mats=[pathm], shadows=False, collide=False)
# rocks in the riverbed and snow-capped boulders on the banks
for k in range(140):
    x = rng.uniform(L.X0 + 500, L.X1 - 500); d = rng.uniform(-L.RW - 120, L.RW + 120) * (1 if k % 3 else 0.6)
    if abs(x - L.BRIDGE_X) < 200: continue
    wx, wy = W(x, d); s = rng.uniform(0.25, 0.8)
    mesh("RiverRock_%d" % k, V, JM("SM3_RiverRock"), (wx, wy, H(wx, wy) - 15 * s), rng.uniform(0, 360), (s, s * rng.uniform(0.8, 1.2), s * 0.8), [minrock], collide=s > 0.5)
for k in range(90):
    x = rng.uniform(L.X0 + 500, L.X1 - 500); side = 1 if k % 2 else -1; d = side * rng.uniform(L.RW + 60, L.BANK + 260)
    wx, wy = W(x, d)
    if L.zone(wx, wy) in ("inn", "bath", "geyser") and abs(d) > L.BANK - 50: continue
    s = rng.uniform(0.5, 1.4)
    mesh("Boulder_%d" % k, V, JM("SM3_Boulder" if k % 2 else "SM3_BoulderB"), (wx, wy, H(wx, wy) - 20 * s), rng.uniform(0, 360), (s, s, s), [rock, snow])

# ---- trees: cedars and bare deciduous trees on the slopes, a row of cedars on the uphill side of the path
T_ = "Trees"
def tree(name, wx, wy, kind, s):
    if kind == "cedar":
        mesh(name, T_, JM("SM3_Cedar"), (wx, wy, H(wx, wy) - 30), rng.uniform(0, 360), (s, s, s), [bark, cedar_m, snow], collide=True)
    else:
        mesh(name, T_, JM("SM3_BareTree"), (wx, wy, H(wx, wy) - 20), rng.uniform(0, 360), (s, s, s), [bark], collide=True)
n = 0
for k in range(1400):
    wx, wy = rng.uniform(L.X0 + 300, L.X1 - 300), rng.uniform(L.Y0 + 300, L.Y1 - 300)
    if L.zone(wx, wy) != "slope" or H(wx, wy) > 3600: continue
    if abs(wx - L.HUT[0]) < 2500 and wy > 0 and abs(wy - W(0, L.HUT[1])[1]) < 1800: continue
    tree("Tree_%d" % n, wx, wy, "cedar" if rng.random() < 0.65 else "bare", rng.uniform(0.75, 1.3)); n += 1
    if n >= 230: break
x = -600.0
while x < 21000.0:
    if not (L.BATH[1] - 400 < x < L.BATH[2] + 200):
        d = L.path_d(x) + L.path_w(x) + rng.uniform(120, 260); wx, wy = W(x, d)
        tree("PathCedar_%d" % int(x), wx, wy, "cedar", rng.uniform(0.9, 1.25))
    x += rng.uniform(500, 900)

# ---- the path's fence: wooden posts and two rails on the river side
F_ = "Fences"
def fence(prefix, pts, h=105.0, mat=None):
    mat = mat or wood
    for i, (x, y, z) in enumerate(pts):
        box("%s_Post_%d" % (prefix, i), F_, (x - 6, y - 6, z - 20), (x + 6, y + 6, z + h), mat)
        if i == 0: continue
        x0, y0, z0 = pts[i - 1]; dx, dy, dz = x - x0, y - y0, z - z0; ln = math.hypot(dx, dy)
        yaw = math.degrees(math.atan2(dy, dx)); pit = math.degrees(math.atan2(dz, ln))
        for rz in (h - 12, h * 0.5):
            rbox("%s_Rail_%d_%d" % (prefix, i, int(rz)), F_, ((x + x0) / 2, (y + y0) / 2, (z + z0) / 2 + rz), (math.hypot(ln, dz) + 6, 6, 9), yaw, mat, pitch=pit, collide=True)
pts = []; x = -800.0
def flush(tag):
    global pts
    if len(pts) > 1: fence("PathFence%s" % tag, pts)
    pts = []
while x < 21600.0:
    if L.BATH[1] - 100 < x < L.BATH[2] + 200 or abs(x - L.BRIDGE_X) < 160:
        flush(int(x)); x += 280.0; continue
    d = L.path_d(x) - L.path_w(x) + 35.0; wx, wy = W(x, d); pts.append((wx, wy, H(wx, wy))); x += 280.0
flush("End")

# ---- the bus on the road at the west end (generic cream and green coach, not any real company's livery)
B_ = "Bus"
bx, by = W(-4600.0, L.path_d(-4600.0)); bz = H(bx, by)
box("Bus_Body", B_, (bx - 550, by - 125, bz + 45), (bx + 550, by + 125, bz + 320), J("M3_BusCream"))
box("Bus_Stripe", B_, (bx - 552, by - 127, bz + 95), (bx + 552, by + 127, bz + 140), J("M3_BusGreen"), collide=False)
box("Bus_Windows", B_, (bx - 480, by - 127, bz + 175), (bx + 470, by + 127, bz + 290), glass, collide=False)
box("Bus_Windscreen", B_, (bx + 548, by - 115, bz + 150), (bx + 553, by + 115, bz + 300), glass, collide=False)
box("Bus_Roof", B_, (bx - 540, by - 118, bz + 320), (bx + 540, by + 118, bz + 335), J("M3_BusGreen"))
box("Bus_Door", B_, (bx + 380, by - 128, bz + 50), (bx + 480, by - 126, bz + 300), glass, collide=False)
for wxo in (-360, 330):
    for s in (-1, 1):
        mesh("Bus_Wheel_%d_%d" % (wxo, s), B_, CYL, (bx + wxo, by + s * 118, bz + 50), 0.0, (1.0, 0.3, 1.0), [J("M3_Tyre")], roll=90.0, collide=False)
for s in (-1, 1):
    box("Bus_Lamp_%d" % s, B_, (bx + 551, by + s * 95 - 15, bz + 75), (bx + 556, by + s * 95 + 15, bz + 95), lampm, collide=False)
pc.sign(B_, "Bus_DestSign", (bx + 556, by, bz + 312), 0.0, "SNOW MONKEY PARK", size=16.0, color=(255, 190, 60))
box("Bus_Snow", B_, (bx - 520, by - 110, bz + 335), (bx + 520, by + 110, bz + 350), snow, collide=False)

# ---- the entrance hut (you start inside): two storeys of old boards, a veranda and balcony facing the path
E_ = "Hut"
hx, hy = W(*L.HUT); hz = H(hx, hy)
HX0, HX1, HY0, HY1 = hx - 450, hx + 450, hy - 350, hy + 350
box("Hut_Floor", E_, (HX0, HY0, hz - 10), (HX1, HY1, hz + 15), woodd)
for nm, lo, hi in (("Hut_WallW", (HX0, HY0, hz), (HX0 + 15, HY1, hz + 600)), ("Hut_WallN", (HX0, HY1 - 15, hz), (HX1, HY1, hz + 600)),
                   ("Hut_WallS", (HX0, HY0, hz), (HX1, HY0 + 15, hz + 600)),
                   ("Hut_WallE_A", (HX1 - 15, HY0, hz), (HX1, hy - 70, hz + 600)), ("Hut_WallE_B", (HX1 - 15, hy + 70, hz), (HX1, HY1, hz + 600)),
                   ("Hut_WallE_Head", (HX1 - 15, hy - 70, hz + 230), (HX1, hy + 70, hz + 600)),
                   ("Hut_Floor2", (HX0, HY0, hz + 300), (HX1, HY1, hz + 315)), ("Hut_Ceiling", (HX0, HY0, hz + 290), (HX1, HY1, hz + 300))):
    box(nm, E_, lo, hi, wood)
for k, (ya, yb) in enumerate(((HY0 + 60, hy - 140), (hy + 140, HY1 - 60))):      # front windows either side of the door
    box("Hut_Win_%d" % k, E_, (HX1 - 1, ya, hz + 100), (HX1 + 2, yb, hz + 210), glass, collide=False)
    box("Hut_Win2_%d" % k, E_, (HX1 - 1, ya, hz + 380), (HX1 + 2, yb, hz + 520), glass, collide=False)
box("Hut_Win2_Mid", E_, (HX1 - 1, hy - 60, hz + 380), (HX1 + 2, hy + 60, hz + 520), glass, collide=False)
# veranda roof and the balcony on the upper floor
box("Hut_Veranda", E_, (HX1, HY0 - 40, hz + 280), (HX1 + 220, HY1 + 40, hz + 300), woodd)
for yv in (HY0 - 20, hy - 120, hy + 120, HY1 + 20):
    box("Hut_VerandaPost_%d" % int(yv), E_, (HX1 + 195, yv - 8, hz), (HX1 + 211, yv + 8, hz + 280), wood)
box("Hut_BalconyRail", E_, (HX1 + 195, HY0 - 40, hz + 300), (HX1 + 210, HY1 + 40, hz + 400), wood)
box("Hut_Tarp", E_, (HX1 + 100, hy + 160, hz), (HX1 + 190, HY1 + 20, hz + 90), tarp)          # the blue tarp pile of the reference
# roof: two snowy slabs
for s in (-1, 1):
    rbox("Hut_Roof_%d" % s, E_, (hx, hy + s * 200, hz + 650), (1000, 440, 14), 0.0, tin, roll=s * 22.0)
    rbox("Hut_RoofSnow_%d" % s, E_, (hx, hy + s * 196, hz + 668), (990, 430, 22), 0.0, snow, roll=s * 22.0, collide=False)
box("Hut_GableE", E_, (HX1 - 15, HY0, hz + 600), (HX1, HY1, hz + 640), wood); box("Hut_GableW", E_, (HX0, HY0, hz + 600), (HX0 + 15, HY1, hz + 640), wood)
# inside: a counter, a bench, a ticket window, the monkey-park poster and a warm lamp
box("Hut_Counter", E_, (HX0 + 60, HY0 + 40, hz), (HX0 + 360, HY0 + 110, hz + 100), woodn)
box("Hut_Bench", E_, (HX0 + 100, HY1 - 90, hz), (HX0 + 500, HY1 - 40, hz + 45), woodn)
box("Hut_Shelf", E_, (HX0 + 15, hy - 200, hz + 120), (HX0 + 55, hy + 200, hz + 125), woodn)
pc.sign(E_, "Hut_Poster", (HX0 + 17, hy, hz + 200), 0.0, "JIGOKUDANI YAEN-KOEN\nWILD SNOW MONKEY PARK", size=20.0, color=(240, 230, 210))
pc.sign(E_, "Hut_Rules", (HX0 + 210, HY0 + 17, hz + 180), 90.0, "PLEASE DO NOT TOUCH\nOR FEED THE MONKEYS", size=14.0, color=(240, 230, 210))
mesh("Hut_Lamp", E_, unreal.load_asset("/Engine/BasicShapes/Sphere"), (hx, hy, hz + 270), 0.0, (0.25, 0.25, 0.25), [lampm], shadows=False, collide=False)
pc.point_light(E_, (hx, hy, hz + 250), 450.0, 900.0, kelvin=4000, shadows=True)   # cooler and dimmer: the room read too orange
pc.sign(E_, "Hut_Name", (HX1 + 3, hy, hz + 255), 0.0, "SNOW MONKEY PARK  ENTRANCE", size=18.0, color=(250, 240, 220))

# ---- signs along the path
S_ = "Signs"
def signpost(name, x, d, yaw, text):
    wx, wy = W(x, d); z = H(wx, wy)
    box(name + "_Post", S_, (wx - 6, wy - 6, z - 20), (wx + 6, wy + 6, z + 150), wood)
    rbox(name + "_Board", S_, (wx, wy, z + 165), (6, 130, 60), yaw, woodn)
    a = math.radians(yaw); pc.sign(S_, name + "_Text", (wx + math.cos(a) * 4, wy + math.sin(a) * 4, z + 165), yaw, text, size=10.0, color=(30, 20, 10))
signpost("Sign_Start", 1300.0, L.path_d(1300.0) + 200, 180.0, "MONKEY PARK\n< WALK THIS WAY")
signpost("Sign_Mid", 9000.0, L.path_d(9000.0) + L.path_w(9000.0) - 30, 180.0, "MONKEY BATH  250 m")
signpost("Sign_Bath", 14300.0, L.path_d(14300.0) + 150, 180.0, "MONKEY BATH\nDO NOT FEED")
signpost("Sign_Inn", 17600.0, L.path_d(17600.0), 180.0, "KORAKUKAN >\nACROSS THE BRIDGE")

# ---- the monkey bath: a stone-walled hot pool on the shelf below the viewing terrace
M_ = "MonkeyBath"
MX = L.BATH[0]; MD = 870.0
mx, my = W(MX, MD); mz = L.BATH_Z
RX, RY = 330.0, 190.0
for k in range(26):
    a = 2 * math.pi * k / 26; a2 = 2 * math.pi * (k + 1) / 26
    p0 = (mx + RX * math.cos(a), my + RY * math.sin(a)); p1 = (mx + RX * math.cos(a2), my + RY * math.sin(a2))
    ln = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    rbox("Bath_Wall_%d" % k, M_, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, mz + 30), (ln + 14, 45, 85), math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0])), stone)
mesh("Bath_Floor", M_, CYL, (mx, my, mz - 10), 0.0, (RX / 50.0, RY / 50.0, 0.25), [stone])
mesh("Bath_Water", M_, CYL, (mx, my, mz + 52), 0.0, (RX / 50.0 - 0.1, RY / 50.0 - 0.1, 0.02), [onsen_w], shadows=False, collide=False)
box("Bath_Pipe", M_, (mx + RX - 40, my - 6, mz + 65), (mx + RX + 120, my + 6, mz + 77), metal, collide=False)
for k in range(10):
    a = rng.uniform(0, 2 * math.pi); r = rng.uniform(1.15, 1.5)
    s = rng.uniform(0.35, 0.7)
    mesh("Bath_Rock_%d" % k, M_, JM("SM3_Boulder"), (mx + RX * r * math.cos(a), my + RY * r * math.sin(a), mz - 10), rng.uniform(0, 360), (s, s, s), [stone, snow])
def pebbles(prefix, folder, cx, cy, rx, ry, z, n):
    """Rounded stones lying on a pool's floor (top of the floor at z), seen through the water."""
    for k in range(n):
        a = rng.uniform(0, 2 * math.pi); r = math.sqrt(rng.uniform(0, 1)) * 0.92
        s = rng.uniform(0.10, 0.22)
        mesh("%s_Stone_%d" % (prefix, k), folder, JM("SM3_RiverRock"), (cx + rx * r * math.cos(a), cy + ry * r * math.sin(a), z - 4), rng.uniform(0, 360), (s, s * rng.uniform(0.8, 1.3), s * 0.6), [minrock], shadows=False, collide=False)
def steam_cards(prefix, pts, sc, folder):
    for k, (x, y, z) in enumerate(pts):
        mesh("%s_%d" % (prefix, k), folder, CARD, (x, y, z), k * 47.0, sc, [steam], shadows=False, collide=False)
        mesh("%sX_%d" % (prefix, k), folder, CARD, (x, y, z), k * 47.0 + 90.0, sc, [steam], shadows=False, collide=False)
pebbles("Bath", M_, mx, my, RX - 25, RY - 25, mz + 2.5, 46)
steam_cards("Bath_Steam", [(mx + rng.uniform(-220, 220), my + rng.uniform(-120, 120), mz + 50 + 30 * (k % 2)) for k in range(8)], (1.6, 2.4, 2.0), M_)
# the stone face of the terrace above the shelf, and the terrace railing
for k in range(9):
    x = L.BATH[1] + 100 + k * 180.0; d = L.path_d(x) - L.path_w(x) - 130.0; wx, wy = W(x, d)
    box("Terrace_Wall_%d" % k, M_, (wx - 95, wy - 90, mz - 10), (wx + 95, wy + 60, L.path_z(x) - 5), stone)
rail = []
for k in range(10):
    x = L.BATH[1] + 60 + k * 180.0; d = L.path_d(x) - L.path_w(x) + 25.0; wx, wy = W(x, d); rail.append((wx, wy, L.path_z(x)))
fence("TerraceRail", rail, h=110.0, mat=woodd)
# steps from the terrace down to the shelf at its east end (park staff use them; so can you)
for k in range(10):
    x = L.BATH[2] - 120 - k * 32.0; d = L.path_d(x) - L.path_w(x) - 60.0; wx, wy = W(x, d)
    top = L.path_z(x) - (k + 1) * 24.0
    box("Terrace_Step_%d" % k, M_, (wx - 16, wy - 70, mz - 10), (wx + 16, wy + 70, top), concrete)
pc.sign(M_, "Bath_Cam", (mx - RX - 60, my + 60, mz + 160), 90.0, "LIVE CAM", size=10.0)
box("Bath_CamPole", M_, (mx - RX - 66, my + 54, mz), (mx - RX - 54, my + 66, mz + 150), metal)

# ---- the bridge: old boards on posts, sloping up from the north path to Korakukan's terrace
BR = "Bridge"
xb = L.BRIDGE_X; yn = W(xb, L.path_d(xb) - L.path_w(xb) - 20)[1]; ys = W(xb, -L.KE[0] + 40)[1]
zn, zs = L.path_z(xb), L.KZ
ln = yn - ys; mid = (yn + ys) / 2; ang = math.degrees(math.atan2(zs - zn, ln))
rbox("Bridge_Deck", BR, (xb, mid, (zn + zs) / 2 - 8), (ln + 20, 220, 16), 90.0, wood, pitch=-ang)
for s in (-1, 1):
    rbox("Bridge_Rail_%d" % s, BR, (xb + s * 105, mid, (zn + zs) / 2 + 95), (ln, 8, 10), 90.0, wood, pitch=-ang)
    rbox("Bridge_Rail2_%d" % s, BR, (xb + s * 105, mid, (zn + zs) / 2 + 50), (ln, 6, 8), 90.0, wood, pitch=-ang)
    for k in range(9):
        y = ys + (k + 0.5) * ln / 9; z = zs + (zn - zs) * (y - ys) / ln
        box("Bridge_Post_%d_%d" % (s, k), BR, (xb + s * 105 - 6, y - 6, z - 10), (xb + s * 105 + 6, y + 6, z + 100), wood)
for k, y in enumerate((ys + ln * 0.33, ys + ln * 0.66)):
    z = zs + (zn - zs) * (y - ys) / ln
    for s in (-1, 1):
        box("Bridge_Pier_%d_%d" % (k, s), BR, (xb + s * 90 - 12, y - 12, -40), (xb + s * 90 + 12, y + 12, z - 16), woodd)

# ---- Korakukan: the old wooden inn on its dry-stone wall above the river
K_ = "Korakukan"
def facade_box(nm, x0, x1, e0, e1, z0, z1, mat, col=True):
    ya = W((x0 + x1) / 2, -e0)[1]; yb = W((x0 + x1) / 2, -e1)[1]
    return box(nm, K_, (x0, min(ya, yb), z0), (x1, max(ya, yb), z1), mat, collide=col)
def windows(nm, x0, x1, e, z0, z1, n):
    yf = W((x0 + x1) / 2, -e)[1]
    w = (x1 - x0) / n
    for i in range(n):
        box("%s_%d" % (nm, i), K_, (x0 + i * w + 8, yf, z0), (x0 + (i + 1) * w - 8, yf + 3, z1), glass, collide=False)
        box("%s_Mull_%d" % (nm, i), K_, (x0 + i * w + w / 2 - 2, yf + 1, z0), (x0 + i * w + w / 2 + 2, yf + 5, z1), woodd, collide=False)
    box(nm + "_Sill", K_, (x0, yf, z0 - 12), (x1, yf + 14, z0), woodd, collide=False)
def roof(nm, x0, x1, e0, e1, z, over=90.0, pitch_deg=14.0):
    ya = W((x0 + x1) / 2, -e0)[1]; yb = W((x0 + x1) / 2, -e1)[1]; yc = (ya + yb) / 2; depth = abs(ya - yb)
    for s in (-1, 1):
        rbox("%s_%d" % (nm, s), K_, ((x0 + x1) / 2, yc + s * depth / 4, z + depth / 4 * math.tan(math.radians(pitch_deg))),
             (x1 - x0 + 2 * over, depth / 2 + over, 14), 0.0, tin, roll=s * pitch_deg)
        rbox("%sSnow_%d" % (nm, s), K_, ((x0 + x1) / 2, yc + s * depth / 4, z + 14 + depth / 4 * math.tan(math.radians(pitch_deg))),
             (x1 - x0 + 2 * over - 20, depth / 2 + over - 20, 16), 0.0, snow, roll=s * pitch_deg, collide=False)
# the stone wall the inn stands on
for k in range(int((L.KX[1] - L.KX[0]) / 250)):
    x = L.KX[0] + 125 + k * 250.0; ya = W(x, -L.KWALL - 40)[1]; yb = W(x, -L.KE[0] - 20)[1]
    box("Korakukan_Wall_%d" % k, K_, (x - 128, min(ya, yb), -20), (x + 128, max(ya, yb), L.KZ + 4), stone)
# main wing: two floors of windows under deep eaves, a third floor block set back on top
AX0, AX1, AE0, AE1 = 18900.0, 21500.0, 1250.0, 2350.0
facade_box("Korakukan_A", AX0, AX1, AE0, AE1, L.KZ, L.KZ + 640, wood)
windows("Korakukan_A_Win1", AX0 + 100, AX1 - 300, AE0 - 3, L.KZ + 110, L.KZ + 260, 10)
windows("Korakukan_A_Win2", AX0 + 100, AX1 - 100, AE0 - 3, L.KZ + 400, L.KZ + 560, 12)
facade_box("Korakukan_A_Eave1", AX0 - 40, AX1 + 40, AE0 - 90, AE0, L.KZ + 300, L.KZ + 315, woodd)
facade_box("Korakukan_A_Base", AX0, AX1, AE0 - 6, AE0, L.KZ, L.KZ + 60, concrete)
facade_box("Korakukan_A3", AX0 + 700, AX1 - 500, AE0 + 450, AE1, L.KZ + 640, L.KZ + 960, wood)
windows("Korakukan_A3_Win", AX0 + 760, AX1 - 560, AE0 + 447, L.KZ + 720, L.KZ + 880, 7)
roof("Korakukan_A3_Roof", AX0 + 700, AX1 - 500, AE0 + 450, AE1, L.KZ + 960, 70.0, 18.0)
facade_box("Korakukan_A_RoofL", AX0 - 80, AX1 + 80, AE0 - 100, AE0 + 450, L.KZ + 640, L.KZ + 656, tin)
facade_box("Korakukan_A_RoofLSnow", AX0 - 70, AX1 + 70, AE0 - 90, AE0 + 440, L.KZ + 656, L.KZ + 672, snow, col=False)
# the older, taller wing to the west, by the bridge
BX0, BX1, BE0, BE1 = 17100.0, 18650.0, 1350.0, 2700.0
facade_box("Korakukan_B", BX0, BX1, BE0, BE1, L.KZ, L.KZ + 880, wood)
for f_, z0 in enumerate((L.KZ + 100, L.KZ + 390, L.KZ + 660)):
    windows("Korakukan_B_Win%d" % f_, BX0 + 120, BX1 - 120, BE0 - 3, z0, z0 + 150, 6)
roof("Korakukan_B_Roof", BX0, BX1, BE0, BE1, L.KZ + 880, 100.0, 20.0)
box("Korakukan_AC", K_, (BX1 - 260, W(BX1, -BE0)[1] - 30, L.KZ + 640), (BX1 - 200, W(BX1, -BE0)[1], L.KZ + 690), plaster, collide=False)
pc.sign(K_, "Korakukan_Name", (AX0 + 700, W(AX0 + 700, -AE0)[1] + 8, L.KZ + 335), 90.0, "KORAKUKAN  JIGOKUDANI ONSEN", size=26.0, color=(245, 235, 210))
box("Korakukan_Door", K_, (AX0 + 180, W(AX0, -AE0)[1] - 2, L.KZ), (AX0 + 380, W(AX0, -AE0)[1] + 2, L.KZ + 230), woodd, collide=False)
pc.point_light(K_, (AX0 + 280, W(AX0, -AE0)[1] + 120, L.KZ + 280), 1500.0, 700.0, kelvin=2800)
# terrace railing along the top of the wall (gap for the bridge and the bath stairs)
rail = []
for k in range(23):
    x = L.KX[0] + 100 + k * 240.0
    if abs(x - L.BRIDGE_X) < 200 or 21150 < x < 21950:
        if len(rail) > 1: fence("InnRail_%d" % k, rail, mat=woodd)
        rail = []; continue
    rail.append((x, W(x, -L.KE[0] - 25)[1], L.KZ))
if len(rail) > 1: fence("InnRail_End", rail, mat=woodd)

# ---- Korakukan's outdoor bath on the river bank, with steps down from the terrace
O_ = "OutdoorBath"
ox, oy = W(L.OUTBATH[0], -L.OUTBATH[1]); oz = 20.0
ofl = max(H(ox + 250 * u * math.cos(a), oy + 130 * u * math.sin(a)) for u in (0.0, 0.5, 1.0) for a in [k * math.pi / 8 for k in range(16)]) + 2.0   # floor top: above the bank's snow everywhere inside
owt = ofl + 90.0 - (oz - 10.0)                                     # wall height: from below the bank to 60 above the floor
for k in range(20):
    a = 2 * math.pi * k / 20; a2 = 2 * math.pi * (k + 1) / 20
    p0 = (ox + 260 * math.cos(a), oy + 140 * math.sin(a)); p1 = (ox + 260 * math.cos(a2), oy + 140 * math.sin(a2))
    rbox("OutBath_Wall_%d" % k, O_, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, oz - 10.0 + owt / 2), (math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 12, 40, owt), math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0])), stone)
mesh("OutBath_Floor", O_, CYL, (ox, oy, ofl - 12.5), 0.0, (5.2, 2.8, 0.25), [stone])
mesh("OutBath_Water", O_, CYL, (ox, oy, ofl + 50), 0.0, (5.0, 2.6, 0.02), [onsen_w], shadows=False, collide=False)
pebbles("OutBath", O_, ox, oy, 235, 120, ofl, 30)
steam_cards("OutBath_Steam", [(ox + rng.uniform(-180, 180), oy + rng.uniform(-80, 80), ofl + 55) for k in range(5)], (1.4, 2.2, 1.8), O_)
box("OutBath_Screen", O_, (ox - 300, W(L.OUTBATH[0], -L.KWALL + 20)[1] - 8, oz), (ox + 300, W(L.OUTBATH[0], -L.KWALL + 20)[1], oz + 180), woodd)
for k in range(20):    # steps down the face of the wall, along the river
    x = 21250.0 + k * 32.0; yw = W(x, -L.KWALL - 5)[1]
    top = L.KZ - (k + 1) * 25.0
    box("OutBath_Step_%d" % k, O_, (x - 16, yw - 10, 0), (x + 16, yw + 110, top), stone)
srail = [(21250.0 + k * 128.0, W(21250.0 + k * 128.0, -L.KWALL + 25)[1], L.KZ - (k * 4 + 1) * 25.0) for k in range(6)]
fence("OutBathStairRail", srail, mat=woodd)
pc.sign(O_, "OutBath_Sign", (ox - 200, W(L.OUTBATH[0], -L.KWALL + 30)[1], oz + 140), 90.0, "OUTDOOR BATH", size=12.0, color=(245, 235, 210))

# ---- the geyser: a steaming vent in a mound of rocks just past the inn (BP_Geyser makes it erupt)
G_ = "Geyser"
gx, gy = W(*[L.GEYSER[0], -L.GEYSER[1]]); gz = H(gx, gy)
for k in range(9):
    a = 2 * math.pi * k / 9; s = rng.uniform(0.5, 0.9)
    mesh("Geyser_Rock_%d" % k, G_, JM("SM3_RiverRock"), (gx + 110 * math.cos(a), gy + 110 * math.sin(a), gz - 10), rng.uniform(0, 360), (s, s, s * 1.2), [rock])
mesh("Geyser_Vent", G_, CYL, (gx, gy, gz), 0.0, (0.5, 0.5, 0.6), [metal])
steam_cards("Geyser_Steam", [(gx + rng.uniform(-60, 60), gy + rng.uniform(-60, 60), gz + 60 + k * 160.0) for k in range(7)], (2.0, 3.0, 3.5), G_)
GEYSER_LOC = (gx, gy, gz + 60.0)

# ---- light: an overcast winter afternoon in a deep valley
pc.sun(-32.0, 150.0, 2.6, kelvin=7200, scatter=1.0)      # weak sun through cloud
pc.sky(1.6, atmosphere=True)
pc.fog(0.035, (0.80, 0.83, 0.88), volumetric=False, start=800.0)       # grey-white overcast haze
pc.post([("auto_exposure_bias", 0.8), ("auto_exposure_speed_up", 20.0), ("auto_exposure_speed_down", 20.0), ("bloom_intensity", 0.25), ("vignette_intensity", 0.2)])
pc.player_start((hx - 150.0, hy, hz + 96.0), 0.0)

# ---- small hot springs on the north bank: rock-ringed pools the monkeys soak in, fed by the steaming river
S_ = "HotSprings"
SPRINGS = []                                   # (x, y, water z) of every pool a monkey can sit in
for n, sx in enumerate((10600.0, 12300.0, 13700.0, 17000.0, 19400.0)):
    sd = L.RW + 170.0; cx, cy = W(sx, sd); cz = max(H(cx, cy), H(cx, cy - 90), H(cx, cy + 90)) + 5.0
    srx, sry = 170.0, 95.0
    mesh("Spring%d_Floor" % n, S_, CYL, (cx, cy, cz - 12.5), 0.0, (srx / 50.0, sry / 50.0, 0.25), [stone])
    for k in range(16):
        a = 2 * math.pi * k / 16; s = rng.uniform(0.45, 0.65)
        mesh("Spring%d_Rim_%d" % (n, k), S_, JM("SM3_RiverRock"), (cx + (srx + 15) * math.cos(a), cy + (sry + 15) * math.sin(a), cz + 5), rng.uniform(0, 360), (s, s, s * 1.1), [minrock])
    mesh("Spring%d_Water" % n, S_, CYL, (cx, cy, cz + 45), 0.0, (srx / 50.0 - 0.1, sry / 50.0 - 0.1, 0.02), [onsen_w], shadows=False, collide=False)
    pebbles("Spring%d" % n, S_, cx, cy, srx - 20, sry - 20, cz, 16)
    steam_cards("Spring%d_Steam" % n, [(cx + rng.uniform(-110, 110), cy + rng.uniform(-50, 50), cz + 60) for k in range(3)], (1.3, 2.0, 1.8), S_)
    SPRINGS.append((cx, cy, cz + 45.0))
SPRINGS.append((mx, my, mz + 52.0)); SPRINGS.append((ox, oy, ofl + 50.0))

# ---- steam rising off the whole river: it is fed by the hot springs
R_ = "RiverSteam"
x = 8600.0; k = 0
while x < 24500.0:
    wx, wy = W(x, rng.uniform(-L.RW * 0.6, L.RW * 0.6))
    steam_cards("RiverSteam%d" % k, [(wx, wy, L.WATER_Z + rng.uniform(40, 110))], (rng.uniform(2.4, 3.6), 3.0, rng.uniform(2.2, 3.2)), R_)
    x += rng.uniform(260, 420); k += 1

# ---- bare trees near the path for the monkeys to climb and jump out of (perches = the middle of the low branches)
MT_ = "MonkeyTrees"
def bare_branches():
    """Branch midpoints of SM3_BareTree, replaying build_jigokudani_meshes.bare_tree(1)'s random numbers."""
    r = random.Random(1); [r.uniform(-20, 20) for _ in range(4)]
    out = []
    for k in range(9):
        z = 250 + k * 70.0; a = r.uniform(0, 2 * math.pi); ln = r.uniform(150, 320) * (1.0 - k * 0.06)
        out.append((math.cos(a) * ln * 0.5, math.sin(a) * ln * 0.5, z + ln * 0.35))
    return out
BR_PTS = bare_branches()
PERCHES = []                                   # (perch xyz, foot of the trunk xyz)
tx = 9600.0; n = 0
while tx < 20800.0:
    if L.BATH[1] - 300 < tx < L.BATH[2] + 300 or abs(tx - L.BRIDGE_X) < 400: tx += 300.0; continue
    lo, hi = L.path_d(tx) - L.path_w(tx), L.path_d(tx) + L.path_w(tx)
    below = lo - 250.0 > L.BANK + 350.0
    td = rng.uniform(L.BANK + 350.0, lo - 250.0) if (below and n % 2 == 0) else rng.uniform(hi + 220.0, hi + 520.0)
    wx, wy = W(tx, td); wz = H(wx, wy) - 20.0; s = rng.uniform(0.95, 1.15); yaw = rng.uniform(0, 360)
    mesh("MonkeyTree_%d" % n, MT_, JM("SM3_BareTree"), (wx, wy, wz), yaw, (s, s, s), [bark], collide=False)
    c, sn = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    for bx, by, bz in BR_PTS[:5]:
        PERCHES.append(((wx + (bx * c - by * sn) * s, wy + (bx * sn + by * c) * s, wz + bz * s + 30.0), (wx, wy, wz + 60.0)))
    tx += rng.uniform(650, 1000); n += 1
print("monkey trees", n, "perches", len(PERCHES))

# ---- the snow monkeys (BP_Monkey: wander, soak in the hot springs, chase and scatter, climb trees and jump down)
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
NX0, NX1 = 9000.0, 23200.0
ncx = (NX0 + NX1) / 2
nav = eas.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(ncx, 700.0, 650.0), unreal.Rotator(0, 0, 0))   # floor at z -50: the banks are walkable
nav.set_actor_scale3d(unreal.Vector((NX1 - NX0) / 200.0, 5200.0 / 200.0, 1400.0 / 200.0))
pc.tagit(nav, "NavBounds", "Gameplay")
# ...but not the river itself (below the bridge deck)
x = NX0; k = 0
while x < NX1:
    rx, ry = W(x + 250.0, 0.0)
    nm = eas.spawn_actor_from_class(unreal.NavModifierVolume, unreal.Vector(rx, ry, 0.0), unreal.Rotator(0, 0, L.river_yaw(x + 250.0)))
    nm.set_actor_scale3d(unreal.Vector(540.0 / 200.0, (L.RW * 2 + 40.0) / 200.0, 180.0 / 200.0))
    nm.set_editor_property("area_class", unreal.NavArea_Null.static_class())
    pc.tagit(nm, "NoNavRiver_%d" % k, "Gameplay")
    x += 500.0; k += 1
monkey_cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Monkey").generated_class()
def nearest_spring(wx, wy):
    sp = min(SPRINGS[:-1], key=lambda q: (q[0] - wx) ** 2 + (q[1] - wy) ** 2)   # the inn's bath is across the river
    return unreal.Vector(sp[0], sp[1], sp[2] - 12.0)                            # sitting chest-deep in the water
mk = [0]
def monkey(loc, bath, state=0, dur=0.0, perch=None):
    m = eas.spawn_actor_from_class(monkey_cls, unreal.Vector(*loc), unreal.Rotator(0, 0, rng.uniform(0, 360)))
    m.set_editor_property("BathSpot", bath)
    m.set_editor_property("StartState", state); m.set_editor_property("StartDur", dur)
    if perch:
        m.set_editor_property("PerchSpot", unreal.Vector(*perch[0])); m.set_editor_property("PerchBase", unreal.Vector(*perch[1]))
    pc.tagit(m, "Monkey_%02d" % mk[0], "Monkeys"); mk[0] += 1
def closest_perch(wx, wy):
    return min(PERCHES, key=lambda q: (q[1][0] - wx) ** 2 + (q[1][1] - wy) ** 2)
# on the ground: up and down the path, on the bank and around the pool shelf
for k in range(40):
    x = rng.uniform(9600.0, 20600.0)
    if k % 3 == 0: d = rng.uniform(L.BANK + 30.0, L.BANK + 250.0)                 # on the bank by the water
    else: d = L.path_d(x) + rng.uniform(-0.7, 0.7) * max(L.path_w(x), 150.0)       # on the path
    if k < 8: x, d = MX + rng.uniform(-700, 700), rng.uniform(650, 1100)           # around the monkey pool
    wx, wy = W(x, d)
    pr = closest_perch(wx, wy)
    monkey((wx, wy, H(wx, wy) + 45.0), nearest_spring(wx, wy), perch=pr if rng.random() < 0.7 else None)
# already soaking in every hot spring
for (sx, sy, sz) in SPRINGS:
    big = (sx, sy) == (mx, my)
    for k in range(11 if big else 3):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(0, 1.0) * (190.0 if big else 100.0)
        resident = (sx, sy) == (ox, oy)                                             # the inn's bath: they stay
        monkey((sx + r * math.cos(a), sy + r * 0.5 * math.sin(a), sz - 12.0), unreal.Vector(sx, sy, sz - 12.0), state=3,
               dur=99999.0 if resident else rng.uniform(8.0, 45.0), perch=closest_perch(sx, sy))
# up in the trees, ready to jump down
used = set()
for k in range(22):
    i = rng.randrange(len(PERCHES))
    if i in used: continue
    used.add(i); pr = PERCHES[i]
    monkey(pr[0], nearest_spring(pr[1][0], pr[1][1]), state=6, dur=rng.uniform(4.0, 40.0), perch=pr)
print("monkeys", mk[0])
ew = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
unreal.SystemLibrary.execute_console_command(ew, "RebuildNavigation")
# the editor build finishes after the save, so let the game build the nav mesh itself when the level loads
recast = [a for a in eas.get_all_level_actors() if isinstance(a, unreal.RecastNavMesh)]
if not recast:
    recast = [eas.spawn_actor_from_class(unreal.RecastNavMesh, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))]
for rn in recast:
    rn.set_editor_property("runtime_generation", unreal.RuntimeGenerationType.DYNAMIC)
print("recast nav meshes", len(recast))
pc.finish()
print("Jigokudani built (first pass)")
