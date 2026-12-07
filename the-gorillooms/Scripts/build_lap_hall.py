"""Lap Hall: a long narrow lap pool along a taupe wall, limestone walkway, square downlights in pairs, a stepped
terrazzo block at the near end and a bright light slot at the far end. Recreated from the user's reference.
Run inside the Unreal Editor (Python) after build_pool2_materials.py."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, P2

LEVEL = "/Game/Gorillooms/Maps/L_LapHall"
L, H = 2400.0, 290.0                  # corridor length, ceiling height
PY0, PY1 = -320.0, 0.0                # pool across y (left wall face at PY0)
WY = 190.0                            # right wall face
WZ, DEEP = -8.0, -140.0
pc.open_fresh_level(LEVEL)
taupe, white, lime, lap, water, terr = P2("M2_PlasterTaupe"), P2("M2_PlasterWhite"), P2("M2_Limestone"), P2("M2_LapTile"), P2("M2_LapWater"), P2("M2_Terrazzo")
down, glow = P2("M2_DownLight"), P2("M2_EndGlow")
S = "Shell"
box("LeftWall", S, (-150, PY0 - 30, DEEP - 20), (L + 60, PY0, H + 30), taupe)
box("RightWall", S, (-150, WY, -20), (L + 60, WY + 30, H + 30), white)
box("BackWall", S, (-180, PY0 - 30, DEEP - 20), (-150, WY + 30, H + 30), white)
box("Walkway", S, (-150, PY1, -30), (L, WY, 0), lime)
box("Landing", S, (-150, -150, -30), (780, PY1, 0), lime)                        # the near landing juts out into the pool
box("LandingFace", S, (-150, -152, DEEP), (780, -150, -2), P2("M2_LapTile"))
box("LandingEnd", S, (780, -152, DEEP), (782, PY1, -2), P2("M2_LapTile"))
box("Ceiling", S, (-150, PY0 - 30, H), (L - 160, WY + 30, H + 30), white)
# far end: a light well. The ceiling stops short, a tall white slot glows above a lit end wall
box("EndWall", S, (L + 30, PY0 - 30, DEEP - 20), (L + 60, WY + 30, H + 260), white)
box("EndSlotGlow", S, (L - 160, PY0 - 30, H + 230), (L + 30, WY + 30, H + 250), glow, collide=False, shadows=False)
box("EndSlotWallL", S, (L - 160, PY0 - 30, H), (L + 30, PY0, H + 230), taupe)
box("EndSlotWallR", S, (L - 160, WY, H), (L + 30, WY + 30, H + 230), white)
box("EndSlotLip", S, (L - 180, PY0 - 30, H - 6), (L - 160, WY + 30, H + 230), white)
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
# a door in the right wall, two thirds of the way down
box("DoorRecess", S, (1500, WY - 1, 0), (1590, WY + 1, 215), P2("M2_PlasterTaupe"), collide=False)
box("DoorFrameA", S, (1494, WY - 4, 0), (1500, WY, 221), white); box("DoorFrameB", S, (1590, WY - 4, 0), (1596, WY, 221), white)
box("DoorHead", S, (1494, WY - 4, 215), (1596, WY, 221), white)
# downlights: square recessed pairs every 3.2 m, one pair over the pool and one over the walkway
Lg = "Lights"
for i, x in enumerate(range(260, int(L - 200), 320)):
    for yc in (-150.0, 95.0):
        for dx in (-22.0, 22.0):
            box("Downlight_%02d" % i, Lg, (x + dx * 0.6 - 11, yc + dx * 0.5 - 11, H - 1.5), (x + dx * 0.6 + 11, yc + dx * 0.5 + 11, H), down, collide=False, shadows=False)
        pc.rect_light(Lg, (x, yc, H - 3), 700.0, 1000.0, 40.0, 40.0, kelvin=5600, shadows=(i % 3 == 0), barn=88.0)
# the light well: daylight pours down the end wall
pc.rect_light(Lg, (L - 70, (PY0 + WY) / 2, H + 220), 9000.0, 2500.0, 180.0, 500.0, shadows=True, barn=80.0, color=(0.62, 0.86, 1.0))
pc.rect_light(Lg, (L - 400, -160.0, WZ + 2), 3500.0, 1500.0, 200.0, 250.0, pitch=90.0, color=(0.5, 0.9, 1.0))            # the end of the pool glows cyan from below
pc.rect_light(Lg, (80, 20, H - 3), 1800.0, 1200.0, 200.0, 200.0, kelvin=5600, barn=88.0)        # light round the start keeps the near ceiling white
pc.rect_light(Lg, (300, 20, 40), 1200.0, 900.0, 200.0, 120.0, kelvin=5600, pitch=90.0)        # floor bounce onto the ceiling
pc.sky(1.0, atmosphere=False)
pc.post([("auto_exposure_bias", 0.3), ("auto_exposure_speed_up", 2.0), ("auto_exposure_speed_down", 2.0), ("bloom_intensity", 0.5), ("vignette_intensity", 0.3)])
pc.player_start((0.0, -95.0, 96.0), -14.0)
pc.ambience(volume_mult=0.15)
pc.finish()
print("Lap Hall built")