"""Ocean Pool: a lone pool on a platform in a calm violet-blue sea, pink coping, one chair at the far edge.
Recreated from the user's reference (blue water and tiles, magenta coping, armchair on the edge, open horizon).
Run inside the Unreal Editor (Python) after build_pool2_materials.py and build_pool2_meshes.py."""
import unreal, math, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)
from pool2_common import box, mesh, P2, M2

LEVEL = "/Game/Gorillooms/Maps/L_OceanPool"
# pool interior x 0..2000, y 0..2000; coping top z=0; water at -12; the far corner (2000, 2000) is what the start view looks at
X1, Y1, WZ, DEEP, SHELF = 2000.0, 2000.0, -6.0, -170.0, -16.0
CAM = (574.0, 1074.0)            # start: on a small shelf, 17 m from the far corner, looking 33 deg (UE: +Y is to the right)
pc.open_fresh_level(LEVEL)
tile, cop, water, chairm = P2("M2_OceanPoolTile"), P2("M2_PinkCoping"), P2("M2_OceanPoolWater"), P2("M2_ChairWhite")
F = "Pool"
# basin: floor, four walls (tiles inside), sun shelf where the player starts
box("Floor", F, (0, 0, DEEP - 30), (X1, Y1, DEEP), tile)
for nm, lo, hi in (("WallW", (-40, -40, DEEP - 30), (0, Y1 + 40, -2)), ("WallE", (X1, -40, DEEP - 30), (X1 + 40, Y1 + 40, -2)),
                   ("WallS", (0, -40, DEEP - 30), (X1, 0, -2)), ("WallN", (0, Y1, DEEP - 30), (X1, Y1 + 40, -2))):
    box(nm, F, lo, hi, tile)
box("StandShelf", F, (CAM[0] - 160, CAM[1] - 160, DEEP), (CAM[0] + 160, CAM[1] + 160, SHELF), tile)      # out of frame under the start view
box("Water", F, (0, 0, WZ - 1), (X1, Y1, WZ), water, collide=False, shadows=False)
pc.swim("Pool", (0, 0, DEEP), (X1, Y1, WZ), tint=(0.55, 0.6, 1.0))
# pink coping: 40 cm bands round the rim (a hair above the deck so it reads as a separate stone)
C_ = 40.0
for nm, lo, hi in (("CopingN", (-C_, Y1, -2), (X1 + C_, Y1 + C_, 4)), ("CopingS", (-C_, -C_, -2), (X1 + C_, 0, 4)),
                   ("CopingW", (-C_, 0, -2), (0, Y1, 4)), ("CopingE", (X1, 0, -2), (X1 + C_, Y1, 4))):
    box(nm, F, lo, hi, cop)
# deck: a narrow ledge on the sea side (north), wider on the other sides; the platform drops into the sea
D = "Deck"
box("DeckE", D, (X1 + C_, -300, DEEP - 30), (X1 + 110, Y1 + 300, 0), cop)          # the narrow sea-side ledge the chair stands on
box("DeckN", D, (-300, Y1 + C_, DEEP - 30), (X1 + C_, Y1 + 300, 0), cop)
box("DeckW", D, (-300, -300, DEEP - 30), (-C_, Y1 + C_, 0), cop)
box("DeckS", D, (-C_, -300, DEEP - 30), (X1 + C_, -C_, 0), cop)
box("Platform", D, (-300, -300, -900), (X1 + 110, Y1 + 300, DEEP - 30), cop)      # below the pool floor (it covered the pool when its top was at -60)
# the chair on the far edge, facing the pool
mesh("Armchair", "Props", M2("SM2_Armchair"), (X1 + 72.0, 1891.0, 0.0), 200.0, mats=[chairm])
# the sea, and a sky dome
mesh("Ocean", "Sea", unreal.load_asset("/Engine/BasicShapes/Plane"), (1000, 1000, -880), 0.0, (4000.0, 4000.0, 1.0), [P2("M2_Ocean")], shadows=False, collide=False)
mesh("SkyDome", "Sea", unreal.load_asset("/Engine/BasicShapes/Sphere"), (1000, 1000, 0), 0.0, (5000.0, 5000.0, 5000.0), [P2("M2_SkySea") if unreal.EditorAssetLibrary.does_asset_exist("/Game/Gorillooms/Materials/Pool2/M2_SkySea") else P2("M2_SkyOcean")], shadows=False, collide=False)
# light: high sun behind the camera, a sky light from the dome
pc.sun(-48.0, 50.0, 7.0, kelvin=6800)              # from behind the camera: the chair is front-lit
pc.sky(1.2, atmosphere=False)
pc.post([("auto_exposure_bias", 0.6), ("auto_exposure_min_brightness", 1.0), ("auto_exposure_max_brightness", 1.0),
         ("scene_color_tint", unreal.LinearColor(0.95, 0.86, 1.10, 1.0)), ("color_saturation", unreal.Vector4(1.05, 1.05, 1.05, 1.0)),
         ("bloom_intensity", 0.3), ("vignette_intensity", 0.25)])
pc.player_start((CAM[0], CAM[1], SHELF + 98.0), 33.0)
pc.ambience(volume_mult=0.2)
pc.finish()
print("Ocean Pool built")