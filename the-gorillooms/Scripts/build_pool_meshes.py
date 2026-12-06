"""Procedural meshes for Level 37 (the Poolrooms), built with Geometry Script.

Run inside the Unreal Editor (Python). Re-running updates the meshes in place.
All meshes use world-aligned tile materials, so they need no UVs.
"""
import unreal, math

GP = unreal.GeometryScript_Primitives
BO = unreal.GeometryScript_MeshBooleans
NA = unreal.GeometryScript_NewAssetUtils
AU = unreal.GeometryScript_AssetUtils
NR = unreal.GeometryScript_Normals
eal = unreal.EditorAssetLibrary
FOLDER = "/Game/Gorillooms/Meshes/Pool"
BASE = unreal.GeometryScriptPrimitiveOriginMode.BASE
CENTER = unreal.GeometryScriptPrimitiveOriginMode.CENTER
OPTS = unreal.GeometryScriptPrimitiveOptions()
eal.make_directory(FOLDER)


def T(loc=(0, 0, 0), rot=(0, 0, 0)):
    """rot = (roll, pitch, yaw) in degrees."""
    return unreal.Transform(unreal.Vector(*loc), unreal.Rotator(*rot), unreal.Vector(1, 1, 1))


def subtract(dm, tool):
    BO.apply_mesh_boolean(dm, T(), tool, T(), unreal.GeometryScriptBooleanOperation.SUBTRACT, unreal.GeometryScriptMeshBooleanOptions())


def save(dm, name, smooth_angle=35.0):
    so = unreal.GeometryScriptSplitNormalsOptions()
    so.set_editor_property("split_by_opening_angle", True); so.set_editor_property("opening_angle_deg", smooth_angle)
    NR.compute_split_normals(dm, so, unreal.GeometryScriptCalculateNormalsOptions())
    path = FOLDER + "/" + name
    if eal.does_asset_exist(path):
        sm = unreal.load_asset(path)
        AU.copy_mesh_to_static_mesh(dm, sm, unreal.GeometryScriptCopyMeshToAssetOptions(), unreal.GeometryScriptMeshWriteLOD())
    else:
        o = unreal.GeometryScriptCreateNewStaticMeshAssetOptions()
        o.set_editor_property("enable_recompute_normals", False)
        sm, outcome = NA.create_new_static_mesh_asset_from_mesh(dm, path, o)
    # the player walks on and through these shapes, so collide against the real triangles
    bs = sm.get_editor_property("body_setup")
    bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    sm.set_editor_property("body_setup", bs)
    eal.save_asset(path)
    print("mesh", name)


def arch_wall(name, width, opening, spring, height, thick=20.0):
    """A wall panel (thickness along X, width along Y, base at z=0) with a round-topped doorway."""
    dm = unreal.DynamicMesh()
    GP.append_box(dm, OPTS, T(), thick, width, height, 0, 0, 0, BASE)
    cut = unreal.DynamicMesh()
    GP.append_box(cut, OPTS, T((0, 0, -5)), thick + 40, opening, spring + 5, 0, 0, 0, BASE)
    subtract(dm, cut)
    cyl = unreal.DynamicMesh()   # cylinder axis turned to run through the wall (pitch 90 sends +Z to -X)
    GP.append_cylinder(cyl, OPTS, T((thick / 2 + 20, 0, spring), (0, 90, 0)), opening / 2, thick + 40, 64, 0, True, BASE)
    subtract(dm, cyl)
    save(dm, name, 20.0)


def cylinder(name, steps):
    dm = unreal.DynamicMesh()
    GP.append_cylinder(dm, OPTS, T(), 50.0, 100.0, steps, 0, True, BASE)
    save(dm, name, 30.0)


def circle(r, n=12):
    return [unreal.Vector2D(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def tube(dm, pts, r=2.6):
    GP.append_simple_swept_polygon(dm, OPTS, T(), circle(r), [unreal.Vector(*p) for p in pts], False, True, 1.0, 1.0, 0.0, 1.0)


def pool_ladder():
    """Chrome pool ladder: the pool wall is the plane x=0, water on the x<0 side, deck top at z=0."""
    dm = unreal.DynamicMesh()
    for y in (-26.0, 26.0):
        pts = [(-15.0, y, -195.0), (-15.0, y, 48.0)]          # rails reach the floor of the deepest pools
        for k in range(1, 13):                                   # bend over the coping
            a = math.pi - math.pi * k / 12.0
            pts.append((12.0 + 27.0 * math.cos(a), y, 48.0 + 27.0 * math.sin(a)))
        pts.append((39.0, y, -4.0))
        tube(dm, pts)
    for z in (-30.0, -60.0, -90.0, -120.0, -150.0, -180.0):      # a rung every 30 cm, all the way down
        GP.append_box(dm, OPTS, T((-15.0, 0, z)), 9.0, 52.0, 2.5, 0, 0, 0, CENTER)
    save(dm, "SM_PoolLadder", 50.0)


def rail_segment():
    """240 cm of handrail along +X with one post at x=0 (the next segment brings the next post)."""
    dm = unreal.DynamicMesh()
    tube(dm, [(0, 0, 95.0), (240.0, 0, 95.0)], 2.4)
    tube(dm, [(0, 0, 50.0), (240.0, 0, 50.0)], 1.8)
    tube(dm, [(0, 0, 0.0), (0, 0, 97.0)], 2.4)
    save(dm, "SM_Rail240", 50.0)
    dm = unreal.DynamicMesh()
    tube(dm, [(0, 0, 0.0), (0, 0, 97.0)], 2.4)
    save(dm, "SM_RailPost", 50.0)


def frame_along(p, q, bank=0.0):
    d = [q[k] - p[k] for k in range(3)]
    yaw = math.degrees(math.atan2(d[1], d[0])); pitch = math.degrees(math.atan2(d[2], math.hypot(d[0], d[1])))
    return unreal.Transform(unreal.Vector(*p), unreal.Rotator(bank, pitch, yaw), unreal.Vector(1, 1, 1))


SLIDE_R, SLIDE_GROW, SLIDE_TOP, SLIDE_LOW, SLIDE_START, SLIDE_RISE = 260.0, 140.0, 340.0, 90.0, -445.0, 90.0   # the run-in passes over the last turn: keep 2 m between them
SLIDE_RI, SLIDE_RO, SLIDE_RIM = 60.0, 66.0, 40.0


def slide_radius(deg):
    """The spiral opens up 140 cm per turn, so each lower turn runs outside the one above and a rider's head stays clear."""
    return SLIDE_R + SLIDE_GROW * (deg + 90.0) / 360.0


def slide_path():
    """Centre line of the flume, origin = spiral axis at deck level. It starts at a landing (x = SLIDE_START,
    y = -R), runs straight to the spiral, makes 1.25 widening turns down and runs out over the water."""
    top, low = SLIDE_TOP, SLIDE_LOW
    path = []
    for k in range(9):                                           # run-in from the landing
        x = SLIDE_START * (1.0 - k / 9.0)
        path.append((x, -SLIDE_R, top + SLIDE_RISE * (1.0 - k / 9.0)))
    n = 110
    for k in range(n + 1):
        deg = -90.0 + 450.0 * k / n; a = math.radians(deg); r = slide_radius(deg)
        path.append((r * math.cos(a), r * math.sin(a), top - (top - low) * k / n))
    r_end = slide_radius(360.0)
    for k in range(1, 7):
        path.append((r_end, 52.0 * k, low - 12.5 * k))
    return path, n


def water_slide():
    """Open round-bottomed fibreglass flume you can ride (rims 40 degrees above the centre line, wide enough
    for the player's capsule), on steel legs that reach it."""
    path, n = slide_path()
    frames = []
    for i, p in enumerate(path):
        q = path[i + 1] if i + 1 < len(path) else [2 * p[k] - path[i - 1][k] for k in range(3)]
        frames.append(frame_along(p, q, 0.0))
    prof = []
    for k in range(41):                                          # outer skin from one rim, under the bottom, to the other rim
        a = math.radians(180.0 - SLIDE_RIM + (180.0 + 2 * SLIDE_RIM) * k / 40)
        prof.append(unreal.Vector2D(SLIDE_RO * math.cos(a), SLIDE_RO * math.sin(a)))
    for k in range(41):
        a = math.radians(360.0 + SLIDE_RIM - (180.0 + 2 * SLIDE_RIM) * k / 40)
        prof.append(unreal.Vector2D(SLIDE_RI * math.cos(a), SLIDE_RI * math.sin(a)))
    dm = unreal.DynamicMesh()
    GP.append_sweep_polygon(dm, OPTS, T(), prof, frames, False, True, 1.0, 1.0, 0.0, 1.0)
    save(dm, "SM_WaterSlide", 40.0)
    sup = unreal.DynamicMesh()
    for deg in range(-60, 361, 30):                              # a leg every 30 degrees, straight under the flume
        k = (deg + 90) / 450.0
        zc = SLIDE_TOP - (SLIDE_TOP - SLIDE_LOW) * k; r = slide_radius(deg); a = math.radians(deg)
        GP.append_cylinder(sup, OPTS, T((r * math.cos(a), r * math.sin(a), -200.0)), 6.0, zc - SLIDE_RO - 4.0 + 200.0, 12, 0, True, BASE)
        GP.append_box(sup, OPTS, T((r * math.cos(a), r * math.sin(a), zc - SLIDE_RO - 2.0), (0, 0, deg)), 16.0, 40.0, 4.0, 0, 0, 0, CENTER)   # saddle
    for x in (-330.0, -190.0, -60.0):                            # legs under the straight run-in
        z = SLIDE_TOP + SLIDE_RISE * (x / SLIDE_START)
        GP.append_cylinder(sup, OPTS, T((x, -SLIDE_R, -200.0)), 6.0, z - SLIDE_RO - 4.0 + 200.0, 12, 0, True, BASE)
        GP.append_box(sup, OPTS, T((x, -SLIDE_R, z - SLIDE_RO - 2.0)), 40.0, 16.0, 4.0, 0, 0, 0, CENTER)
    save(sup, "SM_WaterSlideLegs", 40.0)

def vault(cells, rise_ratio=0.3, slot=90.0):
    """Barrel vault 480 long (X) spanning cells*480 (Y); springs at z=0. A slot along the crown lets the skylight in."""
    W = cells * 480.0; rise = W * rise_ratio
    Rv = (W * W / 4.0 + rise * rise) / (2.0 * rise); cz = rise - Rv
    half_slot = math.asin((slot / 2.0) / Rv)
    a0 = math.asin((W / 2.0) / Rv)
    dm = unreal.DynamicMesh()
    for side in (-1, 1):
        pts_in, pts_out = [], []
        for k in range(33):
            a = side * (half_slot + (a0 - half_slot) * k / 32.0)
            pts_in.append(unreal.Vector2D(Rv * math.sin(a), cz + Rv * math.cos(a)))
            pts_out.append(unreal.Vector2D((Rv + 25.0) * math.sin(a), cz + (Rv + 25.0) * math.cos(a)))
        poly = pts_in + list(reversed(pts_out))
        if side < 0: poly = list(reversed(poly))
        GP.append_sweep_polygon(dm, OPTS, T(), poly, [frame_along((-240.0, 0, 0), (240.0, 0, 0)), frame_along((240.0, 0, 0), (480.0, 0, 0))], False, True, 1.0, 1.0, 0.0, 1.0)
    save(dm, "SM_Vault_%d" % cells, 30.0)
    return rise


def prism_x(dm, poly, x0, length):
    """Extrude a CCW polygon given in (z, y) from x = x0 toward -X by length (pitch 90 sends local +Z to -X)."""
    GP.append_simple_extrude_polygon(dm, OPTS, T((x0, 0, 0), (0, 90, 0)), [unreal.Vector2D(u, v) for (u, v) in poly], length, 0, True, BASE)


def tri_arch_wall(name, width, opening, spring, apex, height, thick=20.0):
    """Wall panel like arch_wall but the doorway is a tall triangle (straight jambs up to spring, then a point)."""
    dm = unreal.DynamicMesh()
    GP.append_box(dm, OPTS, T(), thick, width, height, 0, 0, 0, BASE)
    cut = unreal.DynamicMesh()
    GP.append_box(cut, OPTS, T((0, 0, -5)), thick + 40, opening, spring + 5, 0, 0, 0, BASE)
    subtract(dm, cut)
    tri = unreal.DynamicMesh()
    prism_x(tri, [(spring - 2, -opening / 2), (apex, 0.0), (spring - 2, opening / 2)], thick / 2 + 20, thick + 40)
    subtract(dm, tri)
    save(dm, name, 20.0)


def tri_window_wall(name, tris, width=480.0, height=440.0, thick=20.0):
    """Plain wall panel with triangular windows; each tri = (centre y, base z, tip z, base width)."""
    dm = unreal.DynamicMesh()
    GP.append_box(dm, OPTS, T(), thick, width, height, 0, 0, 0, BASE)
    for (yc, zb, zt, w) in tris:
        cut = unreal.DynamicMesh()
        poly = [(zb, yc - w / 2), (zt, yc), (zb, yc + w / 2)]
        if zt < zb: poly = [(zb, yc - w / 2), (zb, yc + w / 2), (zt, yc)]   # pointing down: keep it counter-clockwise
        prism_x(cut, poly, thick / 2 + 20, thick + 40)
        subtract(dm, cut)
    save(dm, name, 20.0)


def cove(name, R=55.0, top=False, length=480.0):
    """Quarter-round fillet that softens a wall-to-floor (or wall-to-ceiling) corner. Wall face is the plane y=0,
    the fillet sits on the +Y side, runs along X (centred) and its flat face is z=0 (floor) or z=0 (ceiling, hangs down)."""
    arc = [(R + R * math.cos(math.radians(a)), R + R * math.sin(math.radians(a))) for a in range(265, 180, -5)]
    poly = [(0.0, 0.0), (R, 0.0)] + arc + [(0.0, R)]                  # (z, y), counter-clockwise
    if top: poly = [(-u, v) for (u, v) in reversed(poly)]
    dm = unreal.DynamicMesh()
    prism_x(dm, poly, length / 2, length)
    save(dm, name, 50.0)


def rod(name, r=9.0):
    """Round bar 100 long along X (centred): bullnose coping for the pool edges."""
    dm = unreal.DynamicMesh()
    prism_x(dm, [(r * math.cos(2 * math.pi * k / 24), r * math.sin(2 * math.pi * k / 24)) for k in range(24)], 50.0, 100.0)
    save(dm, name, 50.0)


def tri_panel(name, side=200.0, thick=3.0):
    """Flat equilateral triangle (point toward +X), base at z=0: a ceiling light."""
    r = side / math.sqrt(3.0)
    dm = unreal.DynamicMesh()
    GP.append_simple_extrude_polygon(dm, OPTS, T(), [unreal.Vector2D(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in (0, 120, 240)], thick, 0, True, BASE)
    save(dm, name, 30.0)


tri_arch_wall("SM_TriArchWall", 480.0, 240.0, 150.0, 385.0, 400.0)
tri_arch_wall("SM_GrandTriArchWall", 480.0, 380.0, 120.0, 425.0, 440.0)
tri_window_wall("SM_TriWindowWall", [(0.0, 180.0, 400.0, 300.0)])
tri_window_wall("SM_TriWindowWall2", [(-120.0, 190.0, 390.0, 200.0), (0.0, 390.0, 190.0, 200.0), (120.0, 190.0, 390.0, 200.0)])
cove("SM_Cove", R=90.0); cove("SM_CoveTop", top=True)


def corner_fillet(name, R=110.0):
    """Concave quarter-round filling the inside corner of two walls (walls along +X and +Y from the origin),
    100 tall from z=0: rounds every room corner in plan."""
    arc = [(R + R * math.cos(math.radians(a)), R + R * math.sin(math.radians(a))) for a in range(265, 180, -5)]
    poly = [(0.0, 0.0), (R, 0.0)] + arc + [(0.0, R)]
    dm = unreal.DynamicMesh()
    GP.append_simple_extrude_polygon(dm, OPTS, T(), [unreal.Vector2D(x, y) for (x, y) in poly], 100.0, 0, True, BASE)
    save(dm, name, 50.0)


corner_fillet("SM_CornerFillet")

# ---- serpentine flooded corridors (origin = start of the centre line, heading +X)
SERP_W, SERP_H, SERP_N = 380.0, 430.0, 96


def serp_path(L, A):
    pts = []
    for k in range(SERP_N + 1):
        s = k / SERP_N
        pts.append((L * s, A * math.sin(2 * math.pi * s) * math.sin(math.pi * s) ** 2, 0.0))
    return pts


def serp_frames(L, A):
    p = serp_path(L, A); fr = []
    for i in range(len(p)):
        a, b = (p[i], p[i + 1]) if i + 1 < len(p) else (p[i - 1], p[i])
        yaw = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        fr.append(unreal.Transform(unreal.Vector(*p[i]), unreal.Rotator(0, 0, yaw), unreal.Vector(1, 1, 1)))
    return p, fr


def ccw(poly):
    a = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    return poly if a > 0 else list(reversed(poly))


def sweep(dm, poly, frames):
    GP.append_sweep_polygon(dm, OPTS, T(), [unreal.Vector2D(u, v) for (u, v) in ccw(poly)], frames, False, True, 1.0, 1.0, 0.0, 1.0)


def serp_meshes(prefix, L, A, F, WZ):
    """F = floor top, WZ = water top. Portholes (with frosted panes) in the south (-Y) wall, which faces the sun."""
    p, fr = serp_frames(L, A)
    W, H = SERP_W, SERP_H
    panes = unreal.DynamicMesh()
    def wall(side, holes):
        dm = unreal.DynamicMesh()
        u0 = side * W / 2.0; u1 = side * (W / 2.0 + 25.0)
        sweep(dm, [(u0, F - 50.0), (u1, F - 50.0), (u1, H + 20.0), (u0, H + 20.0)], fr)
        if holes:
            last = None
            for k in range(5, SERP_N - 4, 2):          # round portholes only, at least 260 apart along the wall
                a, b = p[k], p[k + 1]; yaw = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
                nx, ny = -math.sin(math.radians(yaw)) * side, math.cos(math.radians(yaw)) * side
                cx_, cy_ = a[0] + nx * (W / 2.0 + 12.0), a[1] + ny * (W / 2.0 + 12.0)
                if last is not None and math.hypot(cx_ - last[0], cy_ - last[1]) < 260.0: continue
                last = (cx_, cy_)
                cut = unreal.DynamicMesh()
                GP.append_cylinder(cut, OPTS, T((cx_, cy_, 200.0), (90, 0, yaw)), 90.0, 120.0, 48, 0, True, CENTER)
                subtract(dm, cut)
                GP.append_cylinder(panes, OPTS, T((cx_, cy_, 200.0), (90, 0, yaw)), 91.0, 4.0, 48, 0, True, CENTER)
        return dm
    save(wall(-1, True), prefix + "_WallS", 30.0)
    save(wall(-1, False), prefix + "_WallS_Solid", 30.0)
    save(wall(1, False), prefix + "_WallN", 30.0)
    save(panes, prefix + "_Panes", 30.0)
    dm = unreal.DynamicMesh(); sweep(dm, [(-W / 2 - 25, F - 60.0), (W / 2 + 25, F - 60.0), (W / 2 + 25, F), (-W / 2 - 25, F)], fr); save(dm, prefix + "_Floor", 30.0)
    dm = unreal.DynamicMesh(); sweep(dm, [(-W / 2 - 25, H), (W / 2 + 25, H), (W / 2 + 25, H + 25.0), (-W / 2 - 25, H + 25.0)], fr); save(dm, prefix + "_Ceiling", 30.0)
    dm = unreal.DynamicMesh(); sweep(dm, [(-W / 2, WZ - 1.0), (W / 2, WZ - 1.0), (W / 2, WZ), (-W / 2, WZ)], fr); save(dm, prefix + "_Water", 30.0)
    R = 80.0
    dm = unreal.DynamicMesh()
    for side in (-1, 1):                                   # big coves where the walls meet the pool floor
        e = side * W / 2.0
        arc = [(e - side * (R + R * math.cos(math.radians(a))), F + R + R * math.sin(math.radians(a))) for a in range(265, 180, -5)]
        sweep(dm, [(e, F), (e - side * R, F)] + arc + [(e, F + R)], fr)
    save(dm, prefix + "_Coves", 50.0)


SERP_L, SERP_A = 2800.0, 760.0           # arrival corridor: ankle-deep
RIVER_L, RIVER_A = 3400.0, -820.0        # lazy river to the exit: chest-deep, mirrored S
serp_meshes("SM_Serp", SERP_L, SERP_A, -30.0, -8.0)
serp_meshes("SM_River", RIVER_L, RIVER_A, -140.0, -10.0)
# an arch across the river, its doorway half under the water (base at the river floor)
arch_wall("SM_RiverArch", SERP_W + 60.0, 280.0, 230.0, SERP_H + 160.0, 30.0)
rod("SM_Rod")
tri_panel("SM_TriPanel")
arch_wall("SM_ArchWall", 480.0, 240.0, 200.0, 400.0)
arch_wall("SM_GrandArchWall", 480.0, 400.0, 180.0, 440.0)
cylinder("SM_Cyl32", 40)
pool_ladder()
rail_segment()
water_slide()
for c in range(2, 7): vault(c)
print("pool meshes built")
