"""Collectibles. First one: the Cryman ball, a glossy yellow sphere with a crying face modelled onto it (big glossy
eyes looking up, black brows, a round nose, a wide-open mouth with a red tongue, and two thick blue tear streams
running down the cheeks and under the ball). Built from Geometry Script primitives, not a texture, so the face is
real 3D like the reference. The face looks along +X. Run inside the Unreal Editor. Re-running rebuilds in place."""
import unreal, math
_P = r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts"

# ---- materials (reuses the Jigokudani material helpers)
_src = open(_P + r"\build_jigokudani_materials.py", encoding="utf8").read()
exec(_src[:_src.index("# the valley: snow lies")])
FOLDER = "/Game/Gorillooms/Materials/Collectibles"; eal.make_directory(FOLDER)
plain("M_CryYellow", (0.95, 0.62, 0.02), 0.18, spec=0.7)
plain("M_CryWhite", (0.92, 0.92, 0.9), 0.12, spec=0.8)
plain("M_CryBlack", (0.012, 0.012, 0.014), 0.2, spec=0.7)
plain("M_CryTear", (0.12, 0.45, 0.95), 0.06, spec=0.9)
plain("M_CryMouth", (0.05, 0.004, 0.003), 0.5)
plain("M_CryTongue", (0.85, 0.08, 0.05), 0.3, spec=0.6)
MATS = [unreal.load_asset(FOLDER + "/" + n) for n in ("M_CryYellow", "M_CryWhite", "M_CryBlack", "M_CryTear", "M_CryMouth", "M_CryTongue")]
YEL, WHT, BLK, TEAR, MOUTH, TONGUE = range(6)

# ---- the mesh (reuses the Geometry Script helpers)
exec(open(_P + r"\build_pool2_meshes.py", encoding="utf8").read().split("# ---------------- foliage")[0])
FOLDER = "/Game/Gorillooms/Meshes/Collectibles"; eal.make_directory(FOLDER)
R = 50.0                                           # a 1 m ball


def on(az, el, r=R):
    """A point at azimuth az (degrees, 0 = the face's centre, + = the ball's left) and elevation el on radius r."""
    a, e = math.radians(az), math.radians(el)
    return (r * math.cos(e) * math.cos(a), r * math.cos(e) * math.sin(a), r * math.sin(e))


def rot_to(az, el):
    """A rotation that turns +X to point out of the ball at (az, el): (roll, pitch, yaw)."""
    return (0.0, el, az)


def blob(dm, mat, az, el, r_at, radius, scale, steps=(14, 20)):
    GP.append_sphere_lat_long(dm, OPTS(mat), T(on(az, el, r_at), rot_to(az, el), scale), radius, steps[0], steps[1])


def stroke(dm, mat, pts_ae, r_at, thick, n=40):
    """A tube laid on the ball along (az, el) control points, smoothly interpolated."""
    pts = []
    for i in range(n + 1):
        t = i / n * (len(pts_ae) - 1); k = min(int(t), len(pts_ae) - 2); f = t - k
        az = pts_ae[k][0] * (1 - f) + pts_ae[k + 1][0] * f; el = pts_ae[k][1] * (1 - f) + pts_ae[k + 1][1] * f
        pts.append(on(az, el, r_at))
    tube(dm, pts, r=thick, mat=mat, n=16)


dm = unreal.DynamicMesh()
GP.append_sphere_lat_long(dm, OPTS(YEL), T(), R, 40, 56)                       # the ball
for s in (1, -1):                                                              # s = +1 the ball's left eye, -1 its right
    blob(dm, WHT, 21 * s, 12, R - 4.0, 12.5, (0.55, 0.95, 1.12))              # eye whites, set into the face
    blob(dm, BLK, 22 * s - 2, 15, R + 1.2, 8.2, (0.35, 1.0, 1.0))            # pupils, looking up and to one side
    blob(dm, WHT, 22 * s, 19, R + 3.3, 2.0, (0.5, 1.0, 1.0), (8, 10))        # highlights
    blob(dm, WHT, 22 * s - 6, 15, R + 3.0, 1.1, (0.5, 1.0, 1.0), (6, 8))
    stroke(dm, BLK, [(9 * s, 31), (20 * s, 35), (33 * s, 29)], R + 1.5, 2.3)   # brows, arched
    stroke(dm, TEAR, [(19 * s, 2), (24 * s, -14), (27 * s, -34), (26 * s, -56), (22 * s, -70)], R + 2.0, 5.2)   # tear streams
    blob(dm, TEAR, 22 * s, -70, R + 2.0, 5.4, (1.0, 1.0, 1.0))               # rounded ends
    blob(dm, TEAR, 19 * s, 2, R + 2.0, 5.2, (1.0, 1.0, 1.0))
blob(dm, YEL, 0, -4, R - 1.0, 8.5, (0.75, 1.2, 0.8))                           # the nose
blob(dm, MOUTH, 0, -30, R - 0.4, 15.0, (0.22, 0.95, 1.2))                     # the open mouth
blob(dm, TONGUE, 0, -37, R + 1.6, 9.5, (0.2, 1.05, 0.6))                      # the tongue
stroke(dm, YEL, [(0, -11.5), (10, -16), (14.5, -30), (10, -43), (0, -47.5), (-10, -43), (-14.5, -30), (-10, -16), (0, -11.5)], R + 0.2, 2.6)  # lip rim
save(dm, "SM_Cryman", smooth_angle=60.0, complex_collision=False, slots=6)
sm = unreal.load_asset(FOLDER + "/SM_Cryman")
sm.set_editor_property("static_materials", [unreal.StaticMaterial(m, "Slot%d" % i) for i, m in enumerate(MATS)])
eal.save_asset(FOLDER + "/SM_Cryman")
print("Cryman built")
