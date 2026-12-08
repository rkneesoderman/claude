"""Korakukan, its bridges, the rotenburo and the geyser, matched to the user's photos of the inn.
exec'd by build_jigokudani.py (uses its globals: box, rbox, mesh, W, H, L, pc, J, JM, CYL, rng, fence, pebbles,
steam_vol and the M3 materials). West to east along the south bank:
  flat footbridge at river level -> rotenburo (curved beige concrete rim, orange-stained floor) and its wooden
  bathhouse on a wide low ledge, stairs up the wall -> geyser at the water's edge -> the steep stair-bridge from
  the north bank up to the terrace -> the lower wing built into the wall -> the main inn (two floors of tatami
  rooms you can walk into, genkan at its east end) with the white wing behind it -> the main bridge from the
  north path, green-grated hot-spring tanks under it -> the long far building."""
K_, O_, BR, G_ = "Korakukan", "OutdoorBath", "Bridge", "Geyser"
tatami, shoji, shojig, winday, ceil = J("M3_Tatami"), J("M3_Shoji"), J("M3_ShojiGlow"), J("M3_WindowDay"), J("M3_Ceiling")
plw, fusuma, curtain, lacq, cush = J("M3_PlasterWhite"), J("M3_Fusuma"), J("M3_Curtain"), J("M3_Lacquer"), J("M3_Cushion")
gclear, futon, duvet, pillow, noren, bathw = J("M3_GlassClear"), J("M3_Futon"), J("M3_Duvet"), J("M3_Pillow"), J("M3_Noren"), J("M3_BathWood")
heater, shrine, grate, cbeige, rustf, tyre = J("M3_Heater"), J("M3_ShrineRed"), J("M3_GreenGrate"), J("M3_ConcreteBeige"), J("M3_RustFloor"), J("M3_Tyre")
KZ = L.KZ


class Frame:
    """A straight local frame along a chord of the river: u runs east from x = xa, v runs south (away from the
    water, ~ distance south of the river centre), z is world height. Boxes are turned to the chord's yaw."""
    def __init__(s, xa, xb):
        ax, ay = W(xa, 0.0); bx, by = W(xb, 0.0)
        s.ox, s.oy = ax, ay; s.yaw = math.degrees(math.atan2(by - ay, bx - ax))
        s.c, s.s = math.cos(math.radians(s.yaw)), math.sin(math.radians(s.yaw))
    def p(s, u, v):
        return s.ox + u * s.c + v * s.s, s.oy + u * s.s - v * s.c
    def box(s, nm, fo, u0, u1, v0, v1, z0, z1, mat, col=True, pitch=0.0, roll=0.0):
        if abs(u1 - u0) < 0.5 or abs(v1 - v0) < 0.5 or abs(z1 - z0) < 0.5: return None
        x, y = s.p((u0 + u1) / 2.0, (v0 + v1) / 2.0)
        return rbox(nm, fo, (x, y, (z0 + z1) / 2.0), (abs(u1 - u0), abs(v1 - v0), abs(z1 - z0)), s.yaw, mat, pitch=pitch, roll=roll, collide=col)
    def light(s, u, v, z, lm=900.0, rad=650.0, k=3000, fo=K_):
        x, y = s.p(u, v); pc.point_light(fo, (x, y, z), lm, rad, kelvin=k)


def wall(fr, nm, fo, axis, at, a0, a1, z0, z1, mat, holes=(), t=14.0, col=True):
    """A wall along u (axis 'u', at v = at) or along v (axis 'v', at u = at) from a0 to a1, z0..z1, with
    rectangular holes (b0, b1, hz0, hz1) for doors and windows."""
    n = [0]
    def piece(b0, b1, c0, c1):
        n[0] += 1
        if axis == "u": fr.box("%s_%d" % (nm, n[0]), fo, b0, b1, at - t / 2, at + t / 2, c0, c1, mat, col)
        else: fr.box("%s_%d" % (nm, n[0]), fo, at - t / 2, at + t / 2, b0, b1, c0, c1, mat, col)
    groups = {}
    for (b0, b1, hz0, hz1) in holes: groups.setdefault((b0, b1), []).append((hz0, hz1))
    cur = a0
    for (b0, b1) in sorted(groups):              # a column of holes (a window on each floor) shares one span
        if b0 > cur + 0.5: piece(cur, b0, z0, z1)
        zc = z0
        for (hz0, hz1) in sorted(groups[(b0, b1)]):
            if hz0 > zc + 0.5: piece(b0, b1, zc, hz0)
            zc = hz1
        if zc < z1 - 0.5: piece(b0, b1, zc, z1)
        cur = b1
    if a1 > cur + 0.5: piece(cur, a1, z0, z1)


def window(fr, nm, fo, axis, at, b0, b1, z0, z1, out, curtains=True, clear=True):
    """Glass in a wall hole: clear glass you can see through (clear=False: dark glass, for buildings that are solid
    inside), wooden mullions, blue-green curtains drawn to the sides. out = -1 or +1: which side is outdoors."""
    def b(n_, a0, a1, w0, w1, c0, c1, m, col=False):
        if axis == "u": fr.box(n_, fo, a0, a1, w0, w1, c0, c1, m, col)
        else: fr.box(n_, fo, w0, w1, a0, a1, c0, c1, m, col)
    b(nm + "_Glass", b0, b1, at + out * 4 - 1, at + out * 4 + 1, z0, z1, gclear if clear else glass, True)
    k = max(2, int((b1 - b0) / 90.0))
    for i in range(1, k):
        a = b0 + i * (b1 - b0) / k; b(nm + "_Mull%d" % i, a - 2.5, a + 2.5, at - 7, at + 7, z0, z1, woodd)
    b(nm + "_Sill", b0 - 6, b1 + 6, at - 9, at + 9, z0 - 6, z0, woodd)
    b(nm + "_Head", b0 - 6, b1 + 6, at - 9, at + 9, z1, z1 + 6, woodd)
    if curtains:
        w = at - out * 13
        b(nm + "_CurL", b0, b0 + 40, w - 2, w + 2, z0 - 6, z1 + 6, curtain)
        b(nm + "_CurR", b1 - 40, b1, w - 2, w + 2, z0 - 6, z1 + 6, curtain)


def gable_roof(fr, nm, fo, u0, u1, v0, v1, ztop, pitch, over=100.0, along="u", snow_on=True, mat=None):
    """A gable roof over the box u0..u1 x v0..v1 whose walls stop at ztop. along='u': the ridge runs along u
    (the slopes face the river and the hill); along='v': the ridge runs along v (gable end faces the river).
    The triangular gable ends are filled with stacked boards."""
    mat = mat or tin
    tp = math.tan(math.radians(pitch))
    if along == "u":
        half = (v1 - v0) / 2.0; vr = (v0 + v1) / 2.0; run = half + over; w = run / math.cos(math.radians(pitch))
        for sgn, side in ((1, "N"), (-1, "S")):
            vc = vr - sgn * run / 2.0; zc = ztop + (half - run / 2.0) * tp + 7
            fr.box("%s_%s" % (nm, side), fo, u0 - over * 0.8, u1 + over * 0.8, vc - w / 2, vc + w / 2, zc - 7, zc + 7, mat, roll=sgn * pitch)
            if snow_on:
                zs = zc + 14 / math.cos(math.radians(pitch))
                fr.box("%sSnow_%s" % (nm, side), fo, u0 - over * 0.7, u1 + over * 0.7, vc - w / 2 + 12, vc + w / 2 - 12, zs - 8, zs + 8, snow, col=False, roll=sgn * pitch)
        for i in range(7):
            h0 = ztop + i * half * tp / 7.0; hw = half * (1 - (i + 0.5) / 7.0)
            for uu, tag in ((u0, "W"), (u1, "E")):
                fr.box("%s_Gable%s%d" % (nm, tag, i), fo, uu - 7, uu + 7, vr - hw, vr + hw, h0, h0 + half * tp / 7.0, wood)
    else:
        half = (u1 - u0) / 2.0; ur = (u0 + u1) / 2.0; run = half + over; w = run / math.cos(math.radians(pitch))
        for sgn, side in ((1, "E"), (-1, "W")):
            uc = ur + sgn * run / 2.0; zc = ztop + (half - run / 2.0) * tp + 7
            fr.box("%s_%s" % (nm, side), fo, uc - w / 2, uc + w / 2, v0 - over * 0.8, v1 + over * 0.8, zc - 7, zc + 7, mat, pitch=-sgn * pitch)
            if snow_on:
                zs = zc + 14 / math.cos(math.radians(pitch))
                fr.box("%sSnow_%s" % (nm, side), fo, uc - w / 2 + 12, uc + w / 2 - 12, v0 - over * 0.7, v1 + over * 0.7, zs - 8, zs + 8, snow, col=False, pitch=-sgn * pitch)
        for i in range(7):
            h0 = ztop + i * half * tp / 7.0; hw = half * (1 - (i + 0.5) / 7.0)
            for vv, tag in ((v0, "N"), (v1, "S")):
                fr.box("%s_Gable%s%d" % (nm, tag, i), fo, ur - hw, ur + hw, vv - 7, vv + 7, h0, h0 + half * tp / 7.0, wood)
    return ztop + half * tp


def hisashi(fr, nm, fo, u0, u1, v_wall, z, depth=110.0, pitch=18.0, side=-1):
    """The little pent roof between floors along a wall at v = v_wall; side -1 = it sticks out north."""
    vc = v_wall + side * depth / 2.0
    fr.box(nm, fo, u0, u1, vc - depth / 2 - 5, vc + depth / 2 + 5, z - 4, z + 4, tin, col=False, roll=-side * pitch)
    fr.box(nm + "Snow", fo, u0 + 10, u1 - 10, vc - depth / 2 + 5, vc + depth / 2 - 5, z + 4, z + 14, snow, col=False, roll=-side * pitch)


SHOJI_CLS = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_ShojiDoor").generated_class()
shojid = J("M3_ShojiDoor")
def shoji_door(fr, nm, fo, axis, at, b0, b1, z0, z1, slide):
    """A sliding shoji door (BP_ShojiDoor) filling the opening b0..b1 of a wall along u (axis 'u', the panel in the
    plane v = at) or along v (axis 'v', plane u = at), z0..z1. It slides `slide` cm along the wall when the player
    comes within ~2.4 m, and back when they leave."""
    if axis == "u":
        x, y = fr.p((b0 + b1) / 2.0, at); yaw = fr.yaw; sx, sy = fr.c * slide, fr.s * slide
    else:
        x, y = fr.p(at, (b0 + b1) / 2.0); yaw = fr.yaw - 90.0; sx, sy = fr.s * slide, -fr.c * slide
    a = pc.eas.spawn_actor_from_class(SHOJI_CLS, unreal.Vector(x, y, (z0 + z1) / 2.0), unreal.Rotator(0, 0, yaw))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.MOVABLE); m.set_static_mesh(pc.CUBE); m.set_material(0, shojid)
    a.set_actor_scale3d(unreal.Vector(abs(b1 - b0) / 100.0, 0.04, abs(z1 - z0) / 100.0))
    a.set_editor_property("SlideOffset", unreal.Vector(sx, sy, 0.0))
    pc.tagit(a, nm, fo)
    return a


def furnish(fr, nm, ru0, ru1, F, ve, vc_wall, v_front):
    """One tatami room like the photo: low lacquered table with curved legs, two zaisu chairs, a tea tray, a shoji
    ceiling lamp; on the wooden engawa by the window, a small table and two chairs; a heater under the window."""
    uc = (ru0 + ru1) / 2.0; vc = (ve + vc_wall) / 2.0
    fr.box(nm + "_Table", K_, uc - 60, uc + 60, vc - 42, vc + 42, F + 32, F + 36, lacq, col=False)
    for a in (-1, 1):
        for b in (-1, 1):
            fr.box(nm + "_Leg%d%d" % (a, b), K_, uc + a * 50 - 3, uc + a * 50 + 3, vc + b * 32 - 3, vc + b * 32 + 3, F, F + 32, lacq, col=False)
    for b in (-1, 1):                      # zaisu: cushion seat and a leaning back, either side of the table
        v = vc + b * 75
        fr.box(nm + "_Zaisu%d" % b, K_, uc - 24, uc + 24, v - 22, v + 22, F + 1, F + 9, cush, col=False)
        fr.box(nm + "_ZaisuBack%d" % b, K_, uc - 22, uc + 22, v + b * 20 - 2, v + b * 20 + 2, F + 8, F + 50, lacq, col=False, roll=-b * 14.0)
    fr.box(nm + "_Tray", K_, uc - 30, uc + 2, vc - 18, vc + 10, F + 36, F + 38, woodd, col=False)
    x, y = fr.p(uc - 16, vc - 4)
    mesh(nm + "_Pot", K_, CYL, (x, y, F + 43), 0.0, (0.12, 0.12, 0.1), [lacq], shadows=False, collide=False)
    fr.box(nm + "_Lamp", K_, uc - 28, uc + 28, vc - 28, vc + 28, F + 236, F + 252, shojig, col=False)
    ev = (v_front + ve) / 2.0               # the engawa by the window
    fr.box(nm + "_ETable", K_, uc - 25, uc + 25, ev - 22, ev + 22, F + 55, F + 59, woodd, col=False)
    fr.box(nm + "_ETableLeg", K_, uc - 4, uc + 4, ev - 4, ev + 4, F, F + 55, woodd, col=False)
    for a in (-1, 1):
        fr.box(nm + "_EChair%d" % a, K_, uc + a * 62 - 22, uc + a * 62 + 22, ev - 22, ev + 22, F + 36, F + 42, woodn, col=False)
        fr.box(nm + "_EChairBack%d" % a, K_, uc + a * 84 - 2, uc + a * 84 + 2, ev - 22, ev + 22, F + 42, F + 85, woodn, col=False)
        fr.box(nm + "_EChairLeg%d" % a, K_, uc + a * 62 - 4, uc + a * 62 + 4, ev - 4, ev + 4, F, F + 36, woodd, col=False)
    fr.box(nm + "_Heater", K_, ru1 - 140, ru1 - 50, ve + 4, ve + 26, F, F + 58, heater, col=False)
    fr.box(nm + "_Cushion", K_, ru0 + 40, ru0 + 90, vc_wall - 70, vc_wall - 20, F + 1, F + 8, cush, col=False)
    # a futon laid out along the side wall: mattress, checked quilt folded back at the head, buckwheat pillow
    fr.box(nm + "_Futon", K_, ru0 + 25, ru0 + 130, ve + 50, ve + 260, F + 1, F + 9, futon, col=False)
    fr.box(nm + "_Duvet", K_, ru0 + 22, ru0 + 133, ve + 105, ve + 262, F + 9, F + 18, duvet, col=False)
    fr.box(nm + "_DuvetFold", K_, ru0 + 22, ru0 + 133, ve + 92, ve + 112, F + 9, F + 24, duvet, col=False)
    fr.box(nm + "_Pillow", K_, ru0 + 50, ru0 + 105, ve + 58, ve + 86, F + 9, F + 20, pillow, col=False)


# ================= the dry-stone wall under the terrace (follows the ledge), its railing, the stairs down
for k in range(int((L.KX[1] - L.KX[0]) / 250)):
    xc = L.KX[0] + 125 + k * 250.0
    # the lower wing stands in front of the wall (x 18280..18860): a block that straddles its edge is split there
    for j, (xa_, xb_) in enumerate([(xc - 128, min(xc + 128, 18860.0)), (max(xc - 128, 18860.0), xc + 128)] if xc - 128 < 18860 < xc + 128 else [(xc - 128, xc + 128)]):
        x = (xa_ + xb_) / 2.0; e0 = L.kwall(x) - 40
        if 18280 < x < 18860: e0 = max(e0, 1450.0)
        e1 = L.ke0(x) + 20
        if e1 <= e0 + 10: continue
        ya = W(x, -e0)[1]; yb = W(x, -e1)[1]
        box("Korakukan_Wall_%d%s" % (k, "ab"[j] if j else ""), K_, (xa_, min(ya, yb), -20), (xb_, max(ya, yb), KZ + 4), stone)
rail = []
for k in range(int((L.KX[1] - L.KX[0] - 600) / 230.0)):
    x = L.KX[0] + 100 + k * 230.0
    if abs(x - L.BRIDGE_X) < 200 or abs(x - L.STAIR_BRIDGE_X) < 160 or 23620 < x < 23960 or 18230 < x < 18900:
        if len(rail) > 1: fence("InnRail_%d" % k, rail, mat=woodd)
        rail = []; continue
    rail.append((x, W(x, -(L.kwall(x) - 22))[1], KZ))
if len(rail) > 1: fence("InnRail_End", rail, mat=woodd)
# black hot-spring hoses run along the foot of the wall by the bath
for i, hose_z in enumerate((70.0, 105.0)):
    for k in range(8):
        xa = 22400.0 + k * 220.0; x0, y0 = W(xa, -(L.kwall(xa) - 48)); x1, y1 = W(xa + 220, -(L.kwall(xa + 220) - 48))
        mesh("Hose_%d_%d" % (i, k), O_, CYL, ((x0 + x1) / 2, (y0 + y1) / 2, hose_z), math.degrees(math.atan2(y1 - y0, x1 - x0)), (0.05, 0.05, math.hypot(x1 - x0, y1 - y0) / 100.0 + 0.02), [tyre], shadows=False, collide=False, pitch=90.0)

# ================= the main inn: two floors of tatami rooms facing the river, genkan and stairs at the east end
fm = Frame(19000.0, 20700.0)
F1, F2, TOP = KZ + 60.0, KZ + 360.0, KZ + 660.0
U0, U1, V0, V1, T = 0.0, 1700.0, 1250.0, 2500.0, 14.0
RU = [U0, 567.0, 1133.0, U1]                    # three rooms on each floor
VE, VC = 1400.0, 2150.0                         # shoji line (engawa | tatami) and the corridor wall
SV = 2330.0                                      # the stair runs along the back of the corridor, v SV..V1
SU0, SU1 = 1300.0, 750.0                         # stair foot and head (it climbs westward)
GU = 1500.0                                      # the genkan (entrance) is the corridor east of GU, at terrace level
# floors
fm.box("Inn_Floor1", K_, U0, 1450, V0, V1, KZ - 10, F1, woodn)
fm.box("Inn_Floor1E", K_, 1450, U1, V0, VC, KZ - 10, F1, woodn)
fm.box("Inn_GenkanStep", K_, 1450, GU, VC, V1, KZ - 10, KZ + 35, woodd)
fm.box("Inn_Genkan", K_, GU, U1, VC, V1, KZ - 10, KZ + 10, stone)
for (a0, a1, b0, b1) in ((U0, U1, V0, SV), (U0, SU1, SV, V1), (SU0, U1, SV, V1)):
    fm.box("Inn_Floor2_%d" % int(a0 + b0), K_, a0, a1, b0, b1, F2 - 10, F2, woodn)
    fm.box("Inn_Ceil1_%d" % int(a0 + b0), K_, a0, a1, b0, b1, F2 - 26, F2 - 10, ceil, col=False)
fm.box("Inn_Ceil2", K_, U0, U1, V0, V1, TOP - 16, TOP, ceil)
fm.box("Inn_Base", K_, U0 - 6, U1 + 6, V0 - 6, V0 + 2, KZ - 10, KZ + 50, concrete, col=False)
# the stair: 15 steps of 20 cm, solid underneath, a rail along the hole upstairs
d = (SU0 - SU1) / 15.0
for k in range(15):
    fm.box("Inn_Stair_%d" % k, K_, SU0 - (k + 1) * d, SU0 - k * d, SV, V1 - T / 2, F1 - 2, F1 + (k + 1) * 20.0, woodd)
fm.box("Inn_StairRail", K_, SU1, SU0, SV - 4, SV + 4, F2, F2 + 90, woodd)
fm.box("Inn_StairRailTop", K_, SU1, SU0, SV - 6, SV + 6, F2 + 90, F2 + 96, woodd)
fm.box("Inn_StairRailEnd", K_, SU0 - 4, SU0 + 4, SV, V1 - T / 2, F2, F2 + 96, woodd)
# outer walls (one piece per face, both floors), with the windows
front, back, west, east = [], [], [], []
for F in (F1, F2):
    for i in range(3):
        front.append((RU[i] + 50, RU[i + 1] - 50, F + 75, F + 225))
    for a in (200.0, 900.0):
        back.append((a, a + 150, F + 120, F + 215))
    west.append((1480.0, 2050.0, F + 75, F + 225)); east.append((1480.0, 2050.0, F + 75, F + 225))
east.append((2250.0, 2390.0, KZ, KZ + 215))     # the genkan door
west.append((2180.0, 2320.0, KZ, F1 + 205))     # the west door, into the corridor
west.append((1285.0, 1425.0, KZ, F1 + 205))     # the covered passage to the lower wing's bath
wall(fm, "Inn_WallN", K_, "u", V0 + T / 2, U0, U1, KZ, TOP, wood, front)
wall(fm, "Inn_WallS", K_, "u", V1 - T / 2, U0, U1, KZ, TOP, wood, back)
wall(fm, "Inn_WallW", K_, "v", U0 + T / 2, V0, V1, KZ, TOP, wood, west)
wall(fm, "Inn_WallE", K_, "v", U1 - T / 2, V0, V1, KZ, TOP, wood, east)
for j, h in enumerate(front): window(fm, "Inn_WinN%d" % j, K_, "u", V0 + T / 2, h[0], h[1], h[2], h[3], -1)
for j, h in enumerate(back): window(fm, "Inn_WinS%d" % j, K_, "u", V1 - T / 2, h[0], h[1], h[2], h[3], 1, curtains=False)
for j, h in enumerate(west[:-2]): window(fm, "Inn_WinW%d" % j, K_, "v", U0 + T / 2, h[0], h[1], h[2], h[3], -1)
for j, h in enumerate(east[:-1]): window(fm, "Inn_WinE%d" % j, K_, "v", U1 - T / 2, h[0], h[1], h[2], h[3], 1)
# inside: corridor wall with a sliding door into each room, fusuma between rooms, shoji between engawa and tatami
for F, zt, fl in ((F1, F2 - 26, 1), (F2, TOP - 16, 2)):
    doors = [((RU[i] + RU[i + 1]) / 2 - 60 if i < 2 else 1300.0, (RU[i] + RU[i + 1]) / 2 + 60 if i < 2 else 1420.0, F, F + 200) for i in range(3)]
    wall(fm, "Inn_Corr%d" % fl, K_, "u", VC, U0 + T, U1 - T, F, zt, fusuma, doors, t=10.0)
    for (a0, a1, _, _) in doors:
        shoji_door(fm, "Inn_Door%d_%d" % (fl, int(a0)), K_, "u", VC + 9, a0, a1, F, F + 200, -(a1 - a0))
        fm.box("Inn_Lintel%d_%d" % (fl, int(a0)), K_, a0 - 4, a1 + 4, VC - 8, VC + 8, F + 200, F + 208, woodd, col=False)
    for i in range(1, 3):
        wall(fm, "Inn_Part%d_%d" % (fl, i), K_, "v", RU[i], V0 + T, VC - 5, F, zt, fusuma, t=10.0)
    for i in range(3):
        a0, a1 = RU[i] + 8, RU[i + 1] - 8
        fm.light((RU[i] + RU[i + 1]) / 2, (VE + VC) / 2, zt - 30)
        fm.box("Inn_ShojiL%d_%d" % (fl, i), K_, a0, a0 + 92, VE - 2, VE + 2, F, F + 190, shoji, col=False)
        fm.box("Inn_ShojiR%d_%d" % (fl, i), K_, a1 - 92, a1, VE - 2, VE + 2, F, F + 190, shoji, col=False)
        fm.box("Inn_Ranma%d_%d" % (fl, i), K_, a0, a1, VE - 5, VE + 5, F + 190, F + 200, woodd, col=False)
        fm.box("Inn_Tatami%d_%d" % (fl, i), K_, a0, a1, VE + 5, VC - 6, F + 0.3, F + 1.4, tatami, col=False)
        furnish(fm, "Inn_R%d_%d" % (fl, i), RU[i] + 8, RU[i + 1] - 8, F, VE, VC, V0 + T)
    for u in (300.0, 1100.0):
        fm.light(u, (VC + V1) / 2, zt - 25, lm=500.0, rad=500.0)
# ---- the doors. East end (from the main bridge): an entrance porch with its own little gable roof, a dark blue
# noren curtain, two lanterns and the name board. West end (from the stair-bridge): a door into the corridor.
for v in (2190.0, 2450.0):
    fm.box("Inn_PorchPost_%d" % int(v), K_, U1 + 130, U1 + 146, v - 8, v + 8, KZ, KZ + 255, woodd)
    lx_, ly_ = fm.p(U1 + 138, v + (-30 if v < 2300 else 30))
    box("Inn_Lantern_%d" % int(v), K_, (lx_ - 10, ly_ - 10, KZ + 150), (lx_ + 10, ly_ + 10, KZ + 185), lampm, collide=False)
    pc.point_light(K_, (lx_, ly_, KZ + 170), 900.0, 600.0, kelvin=2600)
gable_roof(fm, "Inn_Porch", K_, U1 - 10, U1 + 150, 2180.0, 2460.0, KZ + 255, 30.0, over=35.0)
fm.box("Inn_Noren", K_, U1 + 11, U1 + 14, 2252, 2388, KZ + 135, KZ + 213, noren, col=False)
shoji_door(fm, "Inn_GenkanDoor", K_, "v", U1 + 5, 2250.0, 2390.0, KZ + 10, KZ + 215, -140.0)
fm.box("Inn_PorchStep", K_, U1, U1 + 150, 2190, 2450, KZ - 10, KZ + 4, stone)
fm.box("Inn_ShoeShelf", K_, GU + 20, U1 - 30, V1 - 50, V1 - T / 2, KZ + 10, KZ + 120, woodd)
nx, ny = fm.p(U1 + 160, 2320.0)
pc.sign(K_, "Korakukan_Name", (nx, ny, KZ + 280), fm.yaw, "KORAKUKAN", size=18.0, color=(245, 235, 210))
fm.box("Inn_WestStep", K_, U0 - 70, U0, 2160, 2340, KZ - 10, KZ + 30, stone)
wx_, wy_ = fm.p(U0 - 25, 2250.0)
box("Inn_WestLamp", K_, (wx_ - 8, wy_ - 8, F1 + 220), (wx_ + 8, wy_ + 8, F1 + 245), lampm, collide=False)
pc.point_light(K_, (wx_ - 30, wy_, F1 + 230), 800.0, 600.0, kelvin=2700)
fm.box("Inn_WestNoren", K_, U0 - 14, U0 - 11, 2182, 2318, F1 + 130, F1 + 203, noren, col=False)
shoji_door(fm, "Inn_WestDoor", K_, "v", U0 - 5, 2180.0, 2320.0, KZ + 30, F1 + 205, 140.0)
# stepping stones from the main bridge to the porch
for k in range(7):
    t = k / 6.0; uu = (L.BRIDGE_X - 19000.0) * (1 - t) + (U1 + 200) * t; vv = 1050.0 * (1 - t) + 2320.0 * t
    fm.box("Inn_PathStone_%d" % k, K_, uu - 45, uu + 45, vv - 35, vv + 35, KZ - 6, KZ + 3, stone, col=False)
# outside: pent roofs between the floors, air conditioners, the big tin roof with snow on it
hisashi(fm, "Inn_HisashiN", K_, U0 - 40, U1 + 40, V0, F2 - 20)
hisashi(fm, "Inn_HisashiS", K_, U0 - 40, U1 + 40, V1, F2 - 20, side=1)
for j, u in enumerate((300.0, 1150.0)):
    fm.box("Inn_AC%d" % j, K_, u, u + 70, V0 - 30, V0, F2 + 10, F2 + 60, heater, col=False)
ridge = gable_roof(fm, "Inn_Roof", K_, U0, U1, V0, V1, TOP, 34.0, over=160.0)

# ---- the white plastered wing, higher up behind the inn
fw = fm
fw.box("WhiteWing_Base", K_, 250, 1500, 2700, 3250, KZ - 10, KZ + 420, stone)
fw.box("WhiteWing", K_, 250, 1500, 2700, 3250, KZ + 420, KZ + 1020, plw)
for F in (KZ + 420, KZ + 720):
    for i in range(5):
        a = 330 + i * 230.0
        window(fw, "WhiteWing_Win%d_%d" % (int(F), i), K_, "u", 2700.0 - 8, a, a + 150, F + 90, F + 220, -1, clear=False)
    fw.box("WhiteWing_Band%d" % int(F), K_, 245, 1505, 2694, 2700, F - 6, F + 6, woodd, col=False)
hisashi(fw, "WhiteWing_Hisashi", K_, 230, 1520, 2700, KZ + 710)
gable_roof(fw, "WhiteWing_Roof", K_, 250, 1500, 2700, 3250, KZ + 1020, 24.0, over=80.0)

# ---- the long far building past the main bridge
ff = Frame(21150.0, 21950.0)
ff.box("FarWing", K_, 0, 800, 1250, 1900, KZ - 10, KZ + 600, wood)
for F in (KZ, KZ + 300):
    for i in range(4):
        a = 40 + i * 190.0
        window(ff, "FarWing_Win%d_%d" % (int(F), i), K_, "u", 1250.0 - 8, a, a + 140, F + 90, F + 220, -1, clear=False)
hisashi(ff, "FarWing_Hisashi", K_, -30, 830, 1250, KZ + 290)
gable_roof(ff, "FarWing_Roof", K_, 0, 800, 1250, 1900, KZ + 600, 25.0, over=90.0)

# ---- the lower wing built into the wall west of the inn: a stone plinth, two wooden floors, its own little top storey
fl_ = Frame(18300.0, 18850.0)
LF = F1                                         # the door from the passage is level with the inn's ground floor
DF = 260.0                                      # the bath deck, one storey lower (behind the lower window row)
# ---- the indoor bath: one double-height room. The dark, very mineral-rich tub sits on the lower deck behind the
#      lower windows, the ceiling is up at the top of the upper windows; you come in on a gallery and walk down.
BU_, BV_ = (220.0, 490.0), (870.0, 1230.0)      # the tub
fl_.box("LowerWing_Plinth", K_, 0, 550, 800, 1450, -20, 180, stone)
for nm, a0, a1, b0, b1 in (("W", 0, BU_[0], 800, 1450), ("E", BU_[1], 550, 800, 1450), ("N", BU_[0], BU_[1], 800, BV_[0]), ("S", BU_[0], BU_[1], BV_[1], 1450)):
    fl_.box("LowerWing_PlinthTop" + nm, K_, a0, a1, b0, b1, 180, 240, stone)
    fl_.box("LowerWing_Deck" + nm, K_, max(a0, 20), min(a1, 530), max(b0, 830), b1, 240, DF, woodn)
win_lo = [(50.0, 170.0, 325.0, 455.0), (210.0, 330.0, 325.0, 455.0), (370.0, 490.0, 325.0, 455.0)]
win_hi = [(50.0, 170.0, LF + 50, LF + 200), (210.0, 330.0, LF + 50, LF + 200), (370.0, 490.0, LF + 50, LF + 200)]
wall(fl_, "LowerWing_WallN", K_, "u", 837.0, 20, 530, 240, 840, wood, win_lo + win_hi)
wall(fl_, "LowerWing_WallS", K_, "u", 1443.0, 20, 530, 240, 840, wood)
wall(fl_, "LowerWing_WallW", K_, "v", 27.0, 830, 1450, 240, 840, wood, [(1000.0, 1200.0, LF + 80, LF + 190)])
wall(fl_, "LowerWing_WallE", K_, "v", 523.0, 830, 1450, 240, 840, wood, [(1285.0, 1425.0, LF, LF + 205)])
for j, h in enumerate(win_lo + win_hi): window(fl_, "LowerWing_Win%d" % j, K_, "u", 837.0, h[0], h[1], h[2], h[3], -1, curtains=False)
window(fl_, "LowerWing_WinW", K_, "v", 27.0, 1000.0, 1200.0, LF + 80, LF + 190, -1, curtains=False)
fl_.box("LowerWing_Ceil", K_, 20, 530, 830, 1450, 826, 840, ceil)
# the gallery along the south wall, at the door, with a wooden parapet over the bath, and stairs down the west wall
fl_.box("Bath_Gallery", K_, 34, 516, 1290, 1436, LF - 14, LF, woodn)
fl_.box("Bath_GalleryParapet", K_, 176, 516, 1284, 1290, LF, LF + 90, wood)
NS = 13; rs = (LF - DF) / NS
for k in range(NS - 1):
    fl_.box("Bath_Stair_%d" % k, K_, 34, 170, 1290 - (k + 1) * 28.0, 1290 - k * 28.0, DF, LF - (k + 1) * rs, woodn)
sl_ = math.hypot(1290 - 954, LF - DF) / 2.0; zc_ = (LF + DF) / 2.0 + 85.0        # the sloping handrail
fl_.box("Bath_StairRail", K_, 170, 176, 1122 - sl_, 1122 + sl_, zc_ - 4, zc_ + 4, wood, col=False, roll=math.degrees(math.atan2(LF - DF, 1290 - 954)))
# the tub, sunk into the deck
fl_.box("Bath_TubFloor", K_, BU_[0], BU_[1], BV_[0], BV_[1], 180, 188, bathw)
fl_.box("Bath_TubStep", K_, BU_[1] - 100, BU_[1], BV_[1] - 50, BV_[1], 180, 222, bathw)
for (a0, a1, b0, b1) in ((BU_[0], BU_[1], BV_[0], BV_[0] + 4), (BU_[0], BU_[1], BV_[1] - 4, BV_[1]), (BU_[0], BU_[0] + 4, BV_[0], BV_[1]), (BU_[1] - 4, BU_[1], BV_[0], BV_[1])):
    fl_.box("Bath_Lining_%d_%d" % (int(a0), int(b0)), K_, a0, a1, b0, b1, 188, DF, bathw, col=False)
fl_.box("Bath_Water", K_, BU_[0], BU_[1], BV_[0], BV_[1], DF - 14, DF - 12, J("M3_BathWaterDark"), col=False)
for (a0, a1, b0, b1) in ((BU_[0] - 8, BU_[1] + 8, BV_[0] - 8, BV_[0]), (BU_[0] - 8, BU_[1] + 8, BV_[1], BV_[1] + 8), (BU_[0] - 8, BU_[0], BV_[0], BV_[1]), (BU_[1], BU_[1] + 8, BV_[0], BV_[1])):
    fl_.box("Bath_TubRim_%d_%d" % (int(a0), int(b0)), K_, a0, a1, b0, b1, DF - 2, DF + 4, bathw, col=False)
for k in range(7):                        # the slatted walkway under the gallery
    v = 1246 + k * 27.0
    fl_.box("Bath_Slat_%d" % k, K_, 180, 516, v, v + 22, DF + 0.2, DF + 2.4, woodn, col=False)
x, y = fl_.p(470, 1300)
mesh("Bath_Bucket", K_, CYL, (x, y, DF + 12), 0.0, (0.3, 0.3, 0.22), [J("M3_BucketYellow")], shadows=False, collide=False)
steam_vol("Inn_Bath_Steam", K_, *fl_.p((BU_[0] + BU_[1]) / 2, (BV_[0] + BV_[1]) / 2), DF - 14, BU_[1] - BU_[0] + 40, BV_[1] - BV_[0] + 40, 320.0, fl_.yaw, light=True)
fl_.light(275.0, 1100.0, 790.0, lm=800.0, rad=700.0)
fl_.light(350.0, 1050.0, 520.0, lm=500.0, rad=500.0)
# the ground is dug out under the bath (L.LOWERWING): stone fills bring the terrace around it back up to KZ
for nm, a0, a1, b0, b1 in (("W", -270, 0, 1020, 1760), ("W2", -60, 0, 760, 1020), ("E", 530, 800, 1020, 1760), ("E2", 530, 575, 760, 1020), ("S", -270, 800, 1443, 1760)):
    fl_.box("LowerWing_Fill" + nm, K_, a0, a1, b0, b1, -20, KZ + 4, stone)
for nm, a0, a1, b0, b1 in (("W", -270, 0, 1020, 1760), ("E", 530, 800, 1020, 1443), ("S", -270, 800, 1443, 1760)):
    fl_.box("LowerWing_FillSnow" + nm, K_, a0, a1, b0, b1, KZ + 4, KZ + 7, snow, col=False)
shoji_door(fl_, "LowerWing_BathDoor", K_, "v", 512.0, 1285.0, 1425.0, LF, LF + 205, -140.0)
# ---- the covered passage from the inn's west room to the bath (it runs on the terrace between the two buildings)
_px, _py = fl_.p(530.0, 1355.0)                  # the lower wing's east wall, seen in the inn's frame (the two
CU = (_px - fm.ox) * fm.c + (_py - fm.oy) * fm.s - 7.0   # frames differ by a few degrees): the passage runs right into it
fm.box("Conn_Floor", K_, CU, 8, 1262, 1448, KZ - 10, F1, woodn)
for nm, vw in (("N", 1269.0), ("S", 1441.0)):
    wall(fm, "Conn_Wall" + nm, K_, "u", vw, CU, 0, F1, F1 + 230, wood, [(-150.0, -30.0, F1 + 70, F1 + 190)])
    window(fm, "Conn_Win" + nm, K_, "u", vw, -150.0, -30.0, F1 + 70, F1 + 190, -1 if nm == "N" else 1, curtains=False)
fm.box("Conn_Ceil", K_, CU, 0, 1262, 1448, F1 + 230, F1 + 240, ceil)
gable_roof(fm, "Conn_Roof", K_, CU, 0, 1262, 1448, F1 + 240, 25.0, over=30.0)
fm.light(-90.0, 1355.0, F1 + 200, lm=400.0, rad=400.0)
shoji_door(fm, "Inn_BathPassDoor", K_, "v", U0 + T + 4, 1285.0, 1425.0, F1, F1 + 205, 140.0)
sx_, sy_ = fm.p(U0 + T + 3, 1355.0)
pc.sign(K_, "Inn_BathSign", (sx_, sy_, F1 + 228), fm.yaw, "BATH", size=14.0, color=(245, 235, 210))
hisashi(fl_, "LowerWing_Hisashi", K_, 0, 550, 830, 530)
fl_.box("LowerWing_Top", K_, 140, 410, 950, 1300, 840, 1060, wood)
window(fl_, "LowerWing_TopWin", K_, "u", 950.0 - 8, 170, 380, 900, 1010, -1, clear=False)
gable_roof(fl_, "LowerWing_Roof", K_, 20, 530, 830, 1450, 840, 24.0, over=90.0, along="v")
gable_roof(fl_, "LowerWing_TopRoof", K_, 140, 410, 950, 1300, 1060, 26.0, over=60.0, along="v")

# ---- the middle wing (photo: the buildings step down from the main inn to the river): on the terrace behind the
# lower wing, two floors, a wooden balcony looking over the lower wing's roof
fmid = Frame(18430.0, 18960.0)
fmid.box("MidWing", K_, 0, 530, 1650, 2400, KZ - 10, KZ + 560, wood)
for F in (KZ, KZ + 280):
    for i in range(3):
        a = 40 + i * 165.0
        window(fmid, "MidWing_Win%d_%d" % (int(F), i), K_, "u", 1650.0 - 8, a, a + 125, F + 85, F + 215, -1, clear=False)
fmid.box("MidWing_Balcony", K_, -20, 550, 1560, 1650, KZ + 270, KZ + 282, woodd)
for k in range(8):
    u = -15 + k * 80.0
    fmid.box("MidWing_BalPost_%d" % k, K_, u - 4, u + 4, 1562, 1570, KZ + 282, KZ + 380, woodd)
fmid.box("MidWing_BalRail", K_, -20, 550, 1560, 1572, KZ + 372, KZ + 384, woodd)
fmid.box("MidWing_BalRail2", K_, -20, 550, 1562, 1568, KZ + 320, KZ + 326, woodd)
for u in (0.0, 520.0):
    fmid.box("MidWing_BalLeg_%d" % int(u), K_, u - 6, u + 6, 1562, 1574, KZ, KZ + 270, woodd)
hisashi(fmid, "MidWing_Hisashi", K_, -30, 560, 1560, KZ + 530, depth=100.0)
gable_roof(fmid, "MidWing_Roof", K_, 0, 530, 1650, 2400, KZ + 560, 26.0, over=90.0)

# ---- a small shrine box with a red door on the face of the wall below the inn
sx_, sy_ = W(19900.0, -(L.kwall(19900.0) - 70))
box("Shrine_Box", K_, (sx_ - 35, sy_ - 30, 300), (sx_ + 35, sy_ + 30, 390), woodd, collide=False)
box("Shrine_Door", K_, (sx_ - 20, sy_ + 30, 310), (sx_ + 20, sy_ + 33, 370), shrine, collide=False)
rbox("Shrine_Roof", K_, (sx_, sy_ + 5, 398), (90, 85, 8), 0.0, tin, roll=12.0, collide=False)

# ================= the main bridge: old boards from the north path, almost level, to the terrace
xb = L.BRIDGE_X; yn = W(xb, L.path_d(xb) - L.path_w(xb) - 20)[1]; ys = W(xb, -(L.kwall(xb) - 20))[1]
zn, zs = L.path_z(xb), KZ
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
# the hot-spring source tanks with green grates on the low ledge beside it
for k in range(3):
    xa = 21080.0 + k * 200.0; ft = Frame(xa, xa + 180.0)
    ft.box("Tank_%d" % k, K_, 0, 180, 610, 760, 0, 80, concrete)
    ft.box("Tank_Grate_%d" % k, K_, 6, 174, 616, 754, 80, 84, grate, col=False)

# ================= the steep stair-bridge: from the north bank at river level up to the terrace
xs_ = L.STAIR_BRIDGE_X; nx_, ny_ = W(xs_, 480.0); sx2, sy2 = W(xs_, -(L.kwall(xs_) - 20))
z_n, z_s = H(nx_, ny_) + 8.0, KZ
run = math.hypot(sx2 - nx_, sy2 - ny_); yaw_sb = math.degrees(math.atan2(sy2 - ny_, sx2 - nx_)); ang = math.degrees(math.atan2(z_s - z_n, run))
cxm, cym = (nx_ + sx2) / 2, (ny_ + sy2) / 2
rbox("StairBridge_Deck", BR, (cxm, cym, (z_n + z_s) / 2 - 6), (run + 30, 150, 12), yaw_sb, woodd, pitch=ang)
nst = int(run / 34.0)
for k in range(nst):                   # treads on the slope so it reads as a stair
    t = (k + 0.5) / nst; px, py = nx_ + (sx2 - nx_) * t, ny_ + (sy2 - ny_) * t; pz = z_n + (z_s - z_n) * t
    rbox("StairBridge_Tread_%d" % k, BR, (px, py, pz + 2), (14, 146, 6), yaw_sb, wood, collide=False)
px_, py_ = math.cos(math.radians(yaw_sb + 90)), math.sin(math.radians(yaw_sb + 90))
for s in (-1, 1):
    rbox("StairBridge_Rail_%d" % s, BR, (cxm + s * 72 * px_, cym + s * 72 * py_, (z_n + z_s) / 2 + 95), (run, 8, 10), yaw_sb, wood, pitch=ang)
    rbox("StairBridge_Rail2_%d" % s, BR, (cxm + s * 72 * px_, cym + s * 72 * py_, (z_n + z_s) / 2 + 50), (run, 6, 8), yaw_sb, wood, pitch=ang)
    for k in range(12):
        t = (k + 0.5) / 12; px, py = nx_ + (sx2 - nx_) * t + s * 72 * px_, ny_ + (sy2 - ny_) * t + s * 72 * py_; pz = z_n + (z_s - z_n) * t
        box("StairBridge_Post_%d_%d" % (s, k), BR, (px - 5, py - 5, pz - 8), (px + 5, py + 5, pz + 100), wood)
        if k % 3 == 1:
            box("StairBridge_Leg_%d_%d" % (s, k), BR, (px - 9, py - 9, -40), (px + 9, py + 9, pz - 12), woodd)

# ================= the flat footbridge at river level, from the north bank to the rotenburo ledge
xf = L.FOOTBRIDGE_X; fbx = Frame(xf - 100.0, xf + 100.0)
fbx.box("FootBridge_Deck", BR, 40, 160, -640, 640, 72, 84, wood)
for s, uu in ((0, 44), (1, 156)):
    fbx.box("FootBridge_Rail%d" % s, BR, uu - 4, uu + 4, -620, 620, 170, 180, wood)
    fbx.box("FootBridge_Rail2%d" % s, BR, uu - 3, uu + 3, -620, 620, 125, 131, wood)
    for k in range(7):
        v = -600 + k * 200.0
        fbx.box("FootBridge_Post%d_%d" % (s, k), BR, uu - 5, uu + 5, v - 5, v + 5, 84, 180, wood)
for k, v in enumerate((-300.0, 0.0, 300.0)):
    fbx.box("FootBridge_Pier%d" % k, BR, 60, 140, v - 12, v + 12, -40, 72, woodd)
for k, sg in enumerate((-1, 1)):                  # two big steps down to the ground at each end
    fbx.box("FootBridge_StepA%d" % k, BR, 40, 160, sg * 640, sg * 700, -20, 52, wood)
    fbx.box("FootBridge_StepB%d" % k, BR, 40, 160, sg * 700, sg * 760, -20, 30, wood)

# ================= the rotenburo: an irregular pool with a rounded beige concrete rim, on the low ledge
fr = Frame(L.OUTBATH[0] - 500.0, L.OUTBATH[0] + 500.0)
PU, PV, RA, RB = 500.0, L.OUTBATH[1], 380.0, 230.0
ox, oy = fr.p(PU, PV); oz = 20.0
ofl = max(H(*fr.p(PU + 1.15 * RA * u * math.cos(a), PV + 1.15 * RB * u * math.sin(a))) for u in (0.0, 0.5, 1.0) for a in [k * math.pi / 8 for k in range(16)]) + 2.0
def prad(a): return 1.0 + 0.10 * math.sin(2 * a + 0.7) + 0.04 * math.sin(3 * a + 2.0)
fr.box("OutBath_Deck", O_, PU - 520, PU + 520, PV - 300, L.kwall(L.OUTBATH[0]) - 40, -20, ofl - 1, cbeige)   # poured concrete apron
mesh("OutBath_Floor", O_, CYL, (ox, oy, ofl - 12.5), fr.yaw, (2.3 * RA / 100.0, 2.3 * RB / 100.0, 0.25), [rustf])
mesh("OutBath_Water", O_, CYL, (ox, oy, ofl + 60), fr.yaw, (2.28 * RA / 100.0, 2.28 * RB / 100.0, 0.02), [onsen_w], shadows=False, collide=False)
NR = 28; rim = []
for k in range(NR):
    a = 2 * math.pi * k / NR; r = prad(a)
    rim.append((PU + RA * r * math.cos(a), PV + RB * r * math.sin(a), a))
for k in range(NR):
    u0, v0, a0 = rim[k]; u1, v1, a1 = rim[(k + 1) % NR]
    nu, nv = (u0 + u1) / 2, (v0 + v1) / 2
    ou, ov = math.cos((a0 + a1) / 2 if k < NR - 1 else (a0 + a1 + 2 * math.pi) / 2), math.sin((a0 + a1) / 2 if k < NR - 1 else (a0 + a1 + 2 * math.pi) / 2)
    cu, cv = nu + ou * 65, nv + ov * 65                    # 130 cm thick, standing outside the water's edge
    x, y = fr.p(cu, cv); seg = math.hypot(u1 - u0, v1 - v0)
    yaw = fr.yaw + math.degrees(math.atan2(-(v1 - v0), u1 - u0))
    rbox("OutBath_Rim_%d" % k, O_, (x, y, (ofl - 30 + ofl + 72) / 2), (seg + 30, 130, ofl + 72 - (ofl - 30)), yaw, cbeige)
    x2, y2 = fr.p(nu + ou * 14, nv + ov * 14)
    mesh("OutBath_Lip_%d" % k, O_, CYL, (x2, y2, ofl + 72), yaw, (0.34, 0.42, (seg + 22) / 100.0), [cbeige], shadows=False, collide=False, pitch=90.0)
pebbles("OutBath", O_, ox, oy, RA * 0.85, RB * 0.85, ofl, 34)
edge = PV + RB * prad(math.pi / 2)          # the rim's inner edge on the bathhouse side
for k, h in enumerate((40.0, 20.0)):        # stone steps up to the rim on the bathhouse side, and down inside
    fr.box("OutBath_Step%d" % k, O_, PU - 60, PU + 60, edge + 130 + k * 40, edge + 170 + k * 40, -10, ofl + h, stone)
fr.box("OutBath_StepIn", O_, PU - 60, PU + 60, edge - 45, edge - 5, ofl - 5, ofl + 36, stone)
for k, u in enumerate((PU - 260, PU + 300)):   # stone posts
    fr.box("OutBath_Post%d" % k, O_, u - 16, u + 16, 1330, 1362, ofl, ofl + 130, stone)
    fr.box("OutBath_PostCap%d" % k, O_, u - 24, u + 24, 1322, 1370, ofl + 130, ofl + 142, stone)
steam_vol("OutBath_Steam", O_, ox, oy, ofl + 50, 2.4 * RA, 2.4 * RB, 520.0, fr.yaw, light=True)
pc.sign(O_, "OutBath_Sign", fr.p(PU - 300, 1372.0) + (ofl + 150,), fr.yaw + 90.0, "ROTENBURO", size=12.0, color=(245, 235, 210))

# ---- the bathhouse behind it (photo: wooden, a double gable facing the bath, door with a lamp)
BU0, BU1, BV0, BV1 = 350.0, 800.0, 1390.0, 1655.0
bz0 = ofl - 2
fr.box("BathHouse_Floor", O_, BU0, BU1, BV0, BV1, -20, bz0 + 12, woodn)
wall(fr, "BathHouse_WallN", O_, "u", BV0 + 7, BU0, BU1, bz0, bz0 + 330, wood, [((BU0 + BU1) / 2 - 55, (BU0 + BU1) / 2 + 55, bz0, bz0 + 205), (BU0 + 40, BU0 + 130, bz0 + 140, bz0 + 230)])
wall(fr, "BathHouse_WallS", O_, "u", BV1 - 7, BU0, BU1, bz0, bz0 + 330, wood)
wall(fr, "BathHouse_WallW", O_, "v", BU0 + 7, BV0, BV1, bz0, bz0 + 330, wood)
wall(fr, "BathHouse_WallE", O_, "v", BU1 - 7, BV0, BV1, bz0, bz0 + 330, wood)
shoji_door(fr, "BathHouse_Door", O_, "u", BV0 - 5, (BU0 + BU1) / 2 - 55, (BU0 + BU1) / 2 + 55, bz0 + 12, bz0 + 205, 110.0)
window(fr, "BathHouse_Win", O_, "u", BV0 + 7, BU0 + 40, BU0 + 130, bz0 + 140, bz0 + 230, -1, curtains=False)
fr.box("BathHouse_Ceil", O_, BU0, BU1, BV0, BV1, bz0 + 330, bz0 + 340, ceil)
fr.box("BathHouse_Bench", O_, BU0 + 30, BU1 - 30, BV1 - 70, BV1 - 14, bz0 + 12, bz0 + 55, woodn, col=False)
fr.box("BathHouse_Shelf", O_, BU1 - 60, BU1 - 14, BV0 + 60, BV1 - 80, bz0 + 12, bz0 + 180, woodd, col=False)
gable_roof(fr, "BathHouse_Roof", O_, BU0, BU1, BV0, BV1, bz0 + 340, 35.0, over=70.0, along="v")
fr.box("BathHouse_Top", O_, BU0 + 130, BU1 - 130, BV0 + 40, BV1 - 40, bz0 + 470, bz0 + 560, wood, col=False)
gable_roof(fr, "BathHouse_TopRoof", O_, BU0 + 130, BU1 - 130, BV0 + 40, BV1 - 40, bz0 + 560, 35.0, over=50.0, along="v")
lx, ly = fr.p((BU0 + BU1) / 2 + 80, BV0 - 14)
box("BathHouse_Lamp", O_, (lx - 7, ly - 7, bz0 + 215), (lx + 7, ly + 7, bz0 + 238), lampm, collide=False)
pc.point_light(O_, (lx, ly - 30, bz0 + 225), 700.0, 500.0, kelvin=2700)
fr.light((BU0 + BU1) / 2, (BV0 + BV1) / 2, bz0 + 300, lm=500.0, rad=450.0, fo=O_)
# ---- stone stairs up the wall from the ledge to the terrace, climbing east past the bathhouse
for k in range(20):
    x = 23150.0 + k * 32.0; e0 = L.kwall(x) - 220.0; e1 = L.kwall(x) - 38.0
    fs = Frame(x - 16.0, x + 16.0)
    fs.box("LedgeStair_%d" % k, O_, 0, 32, e0, e1, -20, 20.0 + (k + 1) * 25.0, stone)
srail = []
for k in range(6):
    x = 23160.0 + k * 125.0; px, py = W(x, -(L.kwall(x) - 214.0)); srail.append((px, py, 20.0 + (int((x - 23150.0) / 32.0) + 1) * 25.0))
fence("LedgeStairRail", srail, mat=woodd)

# ================= the geyser: a vent in a mound of rocks on the north bank, across the river from the inn
gx, gy = W(L.GEYSER[0], -L.GEYSER[1]); gz = H(gx, gy)
for k in range(9):
    a = 2 * math.pi * k / 9; s = rng.uniform(0.5, 0.9)
    mesh("Geyser_Rock_%d" % k, G_, JM("SM3_RiverRock"), (gx + 110 * math.cos(a), gy + 110 * math.sin(a), gz - 10), rng.uniform(0, 360), (s, s, s * 1.2), [minrock])
mesh("Geyser_Vent", G_, CYL, (gx, gy, gz), 0.0, (0.5, 0.5, 0.6), [metal])
steam_vol("Geyser_Steam", G_, gx, gy, gz + 20, 320.0, 320.0, 1500.0, 0.0, dense=True)
GEYSER_LOC = (gx, gy, gz + 60.0)
print("Korakukan built")


# ================= collectibles (BP_Collectible: floats, spins, picked up when the player walks into it)
COLL_CLS = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Collectible").generated_class()
def collectible(nm, fo, mesh_name, loc, scale, msg, reach=130.0):
    a = pc.eas.spawn_actor_from_class(COLL_CLS, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.MOVABLE); m.set_static_mesh(unreal.load_asset("/Game/Gorillooms/Meshes/Collectibles/" + mesh_name))
    m.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    a.set_actor_scale3d(unreal.Vector(scale, scale, scale))
    a.set_editor_property("Message", msg); a.set_editor_property("Reach", reach)
    pc.tagit(a, nm, fo)
    return a
_cx, _cy = fm.p(850.0, 1120.0)
# hidden by place_collectibles.py now: collectible("Coll_Cryman", K_, "SM_Cryman", (_cx, _cy, KZ + 50.0), 0.6, "You found the CRYMAN BALL!")
_cx, _cy = fl_.p(440.0, 1340.0)
# hidden by place_collectibles.py now: collectible("Coll_Lemonade", K_, "SM_LemonadeCan", (_cx, _cy, DF + 12.0), 3.0, "You found MINUTE MADE LEMONADE!")
