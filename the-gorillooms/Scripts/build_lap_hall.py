"""Lap Hall: a long narrow lap pool along a taupe wall, limestone walkway, square downlights in pairs, a stepped
terrazzo block at the near end and a light well at the far end, open to the night sky. Recreated from the user's
reference (the start view). Invented beyond it: past the opening at the far right end, a walled night garden open
to the sky with a round hot tub, lanterns and palms, and the lift on to Level 0; the arrival lift at the near end.
Run inside the Unreal Editor (Python) after build_pool2_materials.py and the extras scripts."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, rbox, mesh, P2, M2, MESH

LEVEL = "/Game/Gorillooms/Maps/L_LapHall"
L, H = 3000.0, 290.0                  # corridor length, ceiling height
PY0, PY1 = -320.0, 0.0                # pool across y (left wall face at PY0)
WY = 190.0                            # right wall face
WZ, DEEP = -8.0, -140.0
OX0, OX1 = L - 260.0, L - 40.0        # the opening at the far right, into the garden
pc.open_fresh_level(LEVEL)
taupe, white, lime, lap, water, terr = P2("M2_PlasterTaupe"), P2("M2_PlasterWhite"), P2("M2_Limestone"), P2("M2_LapTile"), P2("M2_LapWater"), P2("M2_Terrazzo")
down, glow, sky = P2("M2_DownLight"), P2("M2_EndGlow"), P2("M2_NightSky")
rock, leaf, trunk, lamp, foam, spa = P2("M2_Rock"), P2("M2_PalmLeaf"), P2("M2_PalmTrunk"), P2("M2_Candle"), P2("M2_SpaFoam"), P2("M2_SpaWater")
CYL = MESH("SM_Cyl32")
S = "Shell"
box("LeftWall", S, (-150, PY0 - 30, DEEP - 20), (L + 60, PY0, H + 30), taupe)
box("RightWallA", S, (-150, WY, -20), (OX0, WY + 30, H + 30), white)
box("RightWallB", S, (OX1, WY, -20), (L + 60, WY + 30, H + 30), white)
box("RightWallHead", S, (OX0, WY, 230), (OX1, WY + 30, H + 30), white)
box("BackWall", S, (-180, PY0 - 30, DEEP - 20), (-150, -105, H + 30), white)
box("BackWallLow", S, (-180, -105, DEEP - 20), (-150, WY + 30, 0), white)
box("Walkway", S, (-150, PY1, -30), (L, WY, 0), lime)
box("Landing", S, (-150, -150, -30), (780, PY1, 0), lime)                        # the near landing juts out into the pool
box("LandingFace", S, (-150, -152, DEEP), (780, -150, -2), lap)
box("LandingEnd", S, (780, -152, DEEP), (782, PY1, -2), lap)
box("Ceiling", S, (-150, PY0 - 30, H), (L - 170, WY + 30, H + 30), white)
# far end: a light well open to the night sky. The ceiling stops short; moonlight-white light pours down the end wall
box("EndWall", S, (L + 30, PY0 - 30, DEEP - 20), (L + 60, WY + 30, H + 275), white)
box("EndSlotSky", S, (L - 160, PY0, H + 245), (L + 30, WY, H + 255), sky, collide=False, shadows=False)
box("EndSlotWallL", S, (L - 160, PY0 - 30, H + 30), (L + 30, PY0, H + 275), taupe)
box("EndSlotWallR", S, (L - 160, WY, H + 30), (L + 30, WY + 30, H + 275), white)
box("EndSlotLip", S, (L - 180, PY0 - 30, H - 6), (L - 160, WY + 30, H + 275), white)
box("WalkwayEnd", S, (L, PY1, -30), (L + 30, WY, 0), lime)
# lap pool
P = "Pool"
box("PoolFloor", P, (-150, PY0, DEEP - 20), (L + 30, PY1, DEEP), lap)
box("PoolWallR", P, (-150, PY1 - 2, DEEP), (L, PY1 + 2, -2), lap)          # the walkway's face toward the water
box("PoolWallNear", P, (-150, PY0, DEEP), (-120, PY1, 0), lap)
box("PoolLeftFace", P, (-120, PY0, DEEP), (L + 30, PY0 + 2, WZ + 2), lap)
box("Water", P, (-120, PY0, WZ - 1), (L + 30, PY1, WZ), water, collide=False, shadows=False)
pc.swim("Lap", (-120, PY0, DEEP), (L + 30, PY1, WZ), tint=(0.6, 0.9, 0.88))
# the near end is a shallow ledge: the bench and step rise from ankle-deep water
box("ShallowLedge", P, (-120, PY0, DEEP), (800, -150, -42), lap)
box("LedgeEdge", P, (800, PY0, DEEP), (802, -150, -42), lap)
# the stepped terrazzo block standing in the near end of the pool
box("TerrazzoBench", P, (430, -300, DEEP), (690, -205, 32), terr)            # a long low bench standing in the water by the landing
box("TerrazzoStep", P, (320, PY0, DEEP), (460, -255, 2), terr)
# ways out of the deep part: steps in the far end, and two ladders on the walkway side
for k in range(4):
    box("EndStep_%d" % k, P, (L - 80.0 * (k + 1) + 30, PY0, DEEP), (L + 30, PY1, -30.0 * (k + 1)), lap)
pc.dry("EndStepsDry", (L - 150, -160, DEEP), (360, 330, WZ + 60 - DEEP))
chrome = pc.PM("M_Chrome")
for x in (1300.0, 2200.0):
    pc.ladder("Ladders", x, PY1, -90.0, 0.0, DEEP, chrome, lap)
# a door in the right wall, two thirds of the way down
box("DoorRecess", S, (1500, WY - 1, 0), (1590, WY + 1, 215), taupe, collide=False)
box("DoorFrameA", S, (1494, WY - 4, 0), (1500, WY, 221), white); box("DoorFrameB", S, (1590, WY - 4, 0), (1596, WY, 221), white)
box("DoorHead", S, (1494, WY - 4, 215), (1596, WY, 221), white)
# downlights: square recessed pairs every 3.2 m, one pair over the pool and one over the walkway
Lg = "Lights"
for i, x in enumerate(range(260, int(L - 200), 320)):
    for yc in (-150.0, 95.0):
        for dx in (-22.0, 22.0):
            box("Downlight_%02d" % i, Lg, (x + dx * 0.6 - 11, yc + dx * 0.5 - 11, H - 1.5), (x + dx * 0.6 + 11, yc + dx * 0.5 + 11, H), down, collide=False, shadows=False)
        pc.rect_light(Lg, (x, yc, H - 3), 700.0, 1000.0, 40.0, 40.0, kelvin=5600, shadows=(i % 3 == 0), barn=88.0)
# the light well: cold moonlight pours down the end wall through a little mist
pc.rect_light(Lg, (L - 70, (PY0 + WY) / 2, H + 220), 9000.0, 2500.0, 180.0, 500.0, shadows=True, barn=80.0, color=(0.62, 0.86, 1.0))
pc.rect_light(Lg, (L - 400, -160.0, WZ + 2), 3500.0, 1500.0, 200.0, 250.0, pitch=90.0, color=(0.5, 0.9, 1.0))            # the end of the pool glows cyan from below
pc.rect_light(Lg, (80, 20, H - 3), 1800.0, 1200.0, 200.0, 200.0, kelvin=5600, barn=88.0)        # light round the start keeps the near ceiling white
pc.rect_light(Lg, (300, 20, 40), 1200.0, 900.0, 200.0, 120.0, kelvin=5600, pitch=90.0)        # floor bounce onto the ceiling

# ---- arrival lift at the near end, behind the start
pc.lift_core("Lifts", (-150.0, 95.0, 0.0), 0.0, white, True, "LAP")

# ---- the night garden, through the opening at the far right
G = "Garden"
GX0, GX1, GY0, GY1, GH = L - 700.0, L + 500.0, WY + 30.0, WY + 1230.0, 520.0
box("G_Floor", G, (GX0, GY0, -30), (GX1, GY1, 0), rock)
box("G_Threshold", G, (OX0, WY, -30), (OX1, GY0, 0), lime)
box("G_WallW", G, (GX0 - 30, GY0 - 30, -30), (GX0, GY1 + 30, GH), taupe)
box("G_WallN", G, (GX0 - 30, GY1, -30), (GX1 + 30, GY1 + 30, GH), taupe)
box("G_WallE_A", G, (GX1, GY0 - 30, -30), (GX1 + 30, GY0 + 470, GH), taupe)
box("G_WallE_B", G, (GX1, GY0 + 870, -30), (GX1 + 30, GY1, GH), taupe)
box("G_WallE_Head", G, (GX1, GY0 + 470, 340), (GX1 + 30, GY0 + 870, GH), taupe)
box("G_WallS", G, (L + 60, WY, -30), (GX1 + 30, GY0, GH), taupe)
box("G_WallS_Hall", G, (GX0 - 30, WY + 30, H + 30), (L + 60, GY0, GH), taupe)     # the hall's outside wall above its roof
box("G_HallRoof", G, (GX0 - 30, PY0 - 30, H + 30), (L - 170, WY + 30, H + 40), taupe)
box("G_Coping", G, (GX0 - 30, GY1 - 10, GH), (GX1 + 30, GY1 + 40, GH + 8), lime)
# stepping-stone path from the opening to the lift, round the tub
for k, (x, y) in enumerate(((L - 150, GY0 + 80), (L - 110, GY0 + 200), (L - 40, GY0 + 320), (L + 60, GY0 + 420), (L + 170, GY0 + 500),
                            (L + 280, GY0 + 580), (L + 380, GY0 + 650), (L + 450, GY0 + 670))):
    rbox("G_Stone_%d" % k, G, (x, y, 1.5), (90, 60, 3), k * 23.0, lime)
# round hot tub: a low ring of terrazzo, warm water lit from inside, foam on top
TX, TY, TR = L - 380.0, GY0 + 650.0, 170.0
for k in range(20):
    a = 2 * math.pi * k / 20
    rbox("Tub_Rim_%d" % k, G, (TX + TR * math.cos(a), TY + TR * math.sin(a), 21), (20, 2 * TR * math.sin(math.pi / 20) + 6, 42), math.degrees(a), terr)
mesh("Tub_Floor", G, CYL, (TX, TY, 0), 0.0, (TR / 50.0, TR / 50.0, 0.04), [lap])
mesh("Tub_Water", G, M2("SM2_FoamDisc"), (TX, TY, 34), 0.0, (TR / 100.0, TR / 100.0, 1.0), [spa], shadows=False, collide=False)
# (foam removed: too heavy)
# mesh("Tub_Foam", G, M2("SM2_FoamDisc"), (TX, TY, 35), 0.0, (TR / 120.0, TR / 120.0, 1.0), [foam], shadows=False, collide=False)
pc.point_light(G, (TX, TY, 15), 1500.0, 450.0, color=(0.35, 0.8, 1.0))
for k, (dx, dy) in enumerate(((-240, -120), (-200, 180), (230, 190))):
    mesh("Tub_Fern_%d" % k, G, M2("SM2_Fern"), (TX + dx, TY + dy, 0), k * 80.0, (1.3, 1.3, 1.3), [leaf], collide=False)
# palms in corners, uplit; lanterns along the path; benches
for k, (x, y) in enumerate(((GX0 + 150, GY1 - 150), (GX1 - 150, GY1 - 150), (GX0 + 160, GY0 + 220))):
    mesh("G_PalmPot_%d" % k, G, CYL, (x, y, 0), 0.0, (1.0, 1.0, 0.6), [terr])
    mesh("G_Palm_%d" % k, G, M2("SM2_Palm_C" if k % 2 else "SM2_Palm_A"), (x, y, 58), k * 90.0, (0.75, 0.75, 0.75), [trunk, leaf])
    pc.spot_light(G, (x + 60, y, 70), 700.0, 900.0, 30.0, kelvin=3400, shadows=False, pitch=80.0, yaw=180.0)
for k, (x, y) in enumerate(((L - 210, GY0 + 140), (L + 10, GY0 + 380), (L + 230, GY0 + 470), (L + 420, GY0 + 560), (L - 560, GY0 + 420))):
    box("G_LanternPost_%d" % k, G, (x - 5, y - 5, 0), (x + 5, y + 5, 70), P2("M2_Steel"))
    box("G_Lantern_%d" % k, G, (x - 9, y - 9, 70), (x + 9, y + 9, 95), lamp, collide=False, shadows=False)
    pc.point_light(G, (x, y, 110), 140.0, 420.0, kelvin=2600)
for k, (x, y, yaw) in enumerate(((GX0 + 60, GY0 + 700, 0.0), (L + 120, GY1 - 50, 90.0))):
    rbox("G_Bench_%d" % k, G, (x, y, 22), (60, 220, 44) if yaw == 0 else (220, 60, 44), 0.0, terr)
# the big light: a tall lamp post with a glowing globe in the middle of the garden (the courtyard was pitch black)
BLX, BLY = L - 60.0, GY1 - 330.0
mesh("G_BigLamp_Base", G, CYL, (BLX, BLY, 0), 0.0, (0.5, 0.5, 0.3), [terr])
mesh("G_BigLamp_Post", G, CYL, (BLX, BLY, 30), 0.0, (0.12, 0.12, 3.9), [P2("M2_Steel")])
mesh("G_BigLamp_Globe", G, unreal.load_asset("/Engine/BasicShapes/Sphere"), (BLX, BLY, 400), 0.0, (0.9, 0.9, 0.9), [P2("M2_GlowOrbHot")], shadows=False, collide=False)
pc.point_light(G, (BLX, BLY, 400), 30000.0, 2600.0, kelvin=3200, shadows=True, src=40.0)
# the lift on to Level 0, in the east wall
pc.lift_core("Lifts", (GX1, GY0 + 670.0, 0.0), 180.0, taupe, False, "LAP", next_level="L_Level0", next_name="LEVEL 0", shell=True, trim=lime, light=900.0)

# ---- the sky: a night dome over everything (the garden and the light well), a little moonlight
mesh("NightDome", "Sky", unreal.load_asset("/Engine/BasicShapes/Sphere"), (L, 600, 0), 0.0, (400.0, 400.0, 400.0), [sky], shadows=False, collide=False)
pc.sun(-62.0, 200.0, 3.5, kelvin=9000, scatter=2.0)
pc.sky(1.0, atmosphere=False)
# one fixed exposure for hall, garden and lift (free auto exposure blew the hall out and left the garden black)
pc.post([("auto_exposure_bias", 0.3), ("auto_exposure_min_brightness", 5.5), ("auto_exposure_max_brightness", 5.5),
         ("auto_exposure_speed_up", 20.0), ("auto_exposure_speed_down", 20.0), ("bloom_intensity", 0.5), ("vignette_intensity", 0.3)])
pc.player_start((0.0, -95.0, 96.0), -14.0)
pc.ambience(volume_mult=0.15)
pc.finish()
print("Lap Hall built")