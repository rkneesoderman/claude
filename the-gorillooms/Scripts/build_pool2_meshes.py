"""Procedural meshes for the pool-art levels, built with Geometry Script.
Run inside the Unreal Editor (Python) before the level scripts. Re-running updates the meshes in place."""
import unreal, math, random, sys, importlib
sys.path.insert(0, r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts")
import pool2_common as pc; importlib.reload(pc)

GP = unreal.GeometryScript_Primitives; BO = unreal.GeometryScript_MeshBooleans; NA = unreal.GeometryScript_NewAssetUtils
AU = unreal.GeometryScript_AssetUtils; NR = unreal.GeometryScript_Normals; Q = unreal.GeometryScript_MeshQueries
E = unreal.GeometryScript_MeshEdits; UV = unreal.GeometryScript_UVs
eal = unreal.EditorAssetLibrary
FOLDER = "/Game/Gorillooms/Meshes/Pool2"
BASE = unreal.GeometryScriptPrimitiveOriginMode.BASE
CENTER = unreal.GeometryScriptPrimitiveOriginMode.CENTER
eal.make_directory(FOLDER)


def OPTS(mat=0):
    o = unreal.GeometryScriptPrimitiveOptions(); o.set_editor_property("material_id", mat); return o


def T(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """rot = (roll, pitch, yaw) in degrees."""
    return unreal.Transform(unreal.Vector(*loc), unreal.Rotator(*rot), unreal.Vector(*scale))


def subtract(dm, tool):
    BO.apply_mesh_boolean(dm, T(), tool, T(), unreal.GeometryScriptBooleanOperation.SUBTRACT, unreal.GeometryScriptMeshBooleanOptions())


def save(dm, name, smooth_angle=35.0, complex_collision=True, slots=1):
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
    mats = list(sm.get_editor_property("static_materials"))
    while len(mats) < slots:
        mats.append(unreal.StaticMaterial(None, "Slot%d" % len(mats)))
    sm.set_editor_property("static_materials", mats)
    if complex_collision:
        bs = sm.get_editor_property("body_setup")
        bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
        sm.set_editor_property("body_setup", bs)
    eal.save_asset(path)
    print("mesh", name, "slots", len(mats))


def circle(r, n=12):
    return [unreal.Vector2D(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def tube(dm, pts, r=2.6, mat=0, n=12):
    GP.append_simple_swept_polygon(dm, OPTS(mat), T(), circle(r, n), [unreal.Vector(*p) for p in pts], False, True, 1.0, 1.0, 0.0, 1.0)


def ccw(poly):
    a = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    return poly if a > 0 else list(reversed(poly))


def sweep(dm, poly, frames, loop=False, mat=0):
    GP.append_sweep_polygon(dm, OPTS(mat), T(), [unreal.Vector2D(u, v) for (u, v) in ccw(poly)], frames, loop, not loop, 1.0, 1.0, 0.0, 1.0)


GL = unreal.GeometryScript_List
def _arr(r): return r[0] if isinstance(r, tuple) else r
def get_pos(dm): return list(_arr(GL.convert_vector_list_to_array(Q.get_all_vertex_positions(dm, False)[1])))
def get_uvs(dm): return list(_arr(GL.convert_uv_list_to_array(UV.get_mesh_per_vertex_u_vs(dm, 0)[1])))
def set_pos(dm, pts):
    E.set_all_mesh_vertex_positions(dm, _arr(GL.convert_array_to_vector_list(pts)))


# ---------------- foliage
def frond(L, W, lift, droop, fold=0.35, twist=0.0, nl=28, nw=7, mat=1, rng=None):
    """One pinnate frond along +X from the origin. lift = start angle up from horizontal (deg), droop = how far
    the tip bends down (deg). UV u runs base->tip, v across (the leaf material cuts the leaflets from them)."""
    dm = unreal.DynamicMesh()
    GP.append_rectangle_xy(dm, OPTS(mat), T(), L, W, nl, nw)
    pos = get_pos(dm); uvs = get_uvs(dm)
    # which UV axis follows +X? (the material needs u along the frond)
    xs = [p.x for p in pos]; us = [u.x for u in uvs]; vs = [u.y for u in uvs]
    def corr(a, b):
        ma, mb = sum(a) / len(a), sum(b) / len(b)
        return sum((x - ma) * (y - mb) for x, y in zip(a, b))
    cu, cv = corr(xs, us), corr(xs, vs)
    along_is_x = abs(cu) >= abs(cv)          # if u follows y, the frond is laid along y instead
    sign = (1.0 if (cu if along_is_x else cv) > 0 else -1.0)
    # bend: heading angle along the frond goes from +lift to (lift - droop); integrate the centre line
    N = 200; cl = [(0.0, 0.0)]; x = z = 0.0
    for k in range(1, N + 1):
        s = k / N; a = math.radians(lift - droop * s * s)
        x += math.cos(a) * L / N; z += math.sin(a) * L / N; cl.append((x, z))
    out = []
    for p in pos:
        if along_is_x: s = (p.x * sign + L / 2.0) / L; t = p.y / (W / 2.0)
        else: s = (p.y * sign + L / 2.0) / L; t = p.x / (W / 2.0)
        s = min(max(s, 0.0), 1.0)
        w = (W / 2.0) * (0.18 + 0.82 * math.sin(math.pi * min(s * 1.08, 1.0)) ** 0.7) * (1.0 - s ** 6)
        cx_, cz_ = cl[int(round(s * N))]
        a = math.radians(lift - droop * s * s)
        y = t * w
        # leaflets fold up into a V and the blade twists a little toward the tip
        zz = cz_ + abs(t) * w * fold + t * w * math.sin(math.radians(twist * s))
        xx = cx_ - abs(t) * w * fold * math.sin(a) * 0.3
        out.append(unreal.Vector(xx, y, zz))
    set_pos(dm, out)
    return dm


def palm(name, H, lean, seed, nfr=16, flen=330.0, fw=120.0):
    rng = random.Random(seed)
    dm = unreal.DynamicMesh()
    # trunk: curved, tapering, a swollen base
    pts = []; N = 24
    for k in range(N + 1):
        s = k / N
        pts.append((lean * s * s, lean * 0.25 * math.sin(s * 2.0), H * s))
    frames = []
    for k in range(N + 1):
        a, b = pts[max(k - 1, 0)], pts[min(k + 1, N)]
        d = [b[i] - a[i] for i in range(3)]
        yaw = math.degrees(math.atan2(d[1], d[0])); hl = math.hypot(d[0], d[1])
        pitch = math.degrees(math.atan2(d[2], hl))
        s = k / N; r = 1.0 + 0.55 * math.exp(-s * 14.0) - 0.28 * s
        frames.append(unreal.Transform(unreal.Vector(*pts[k]), unreal.Rotator(0, pitch, yaw), unreal.Vector(1, r, r)))
    GP.append_sweep_polygon(dm, OPTS(0), T(), [unreal.Vector2D(u, v) for (u, v) in ccw([(p.x, p.y) for p in circle(17.0, 16)])], frames, False, True, 1.0, 1.0, 0.0, 1.0)
    top = pts[-1]
    GP.append_sphere_lat_long(dm, OPTS(0), T((top[0], top[1], top[2] - 10.0)), 20.0, 8, 12, CENTER)
    for i in range(nfr):
        yaw = i * 360.0 / nfr + rng.uniform(-9, 9)
        age = rng.random()                                 # old fronds hang lower
        lift = 55.0 - 85.0 * age + rng.uniform(-6, 6)
        droop = 55.0 + 45.0 * age
        L = flen * rng.uniform(0.8, 1.1); W = fw * rng.uniform(0.85, 1.1)
        f = frond(L, W, lift, droop, fold=0.3, twist=rng.uniform(-25, 25), rng=rng)
        E.append_mesh(dm, f, T((top[0], top[1], top[2] - 5.0), (rng.uniform(-8, 8), 0, yaw)))
    save(dm, name, 60.0, complex_collision=False, slots=2)


def fern(name, n=14, flen=110.0, fw=34.0, seed=3):
    rng = random.Random(seed); dm = unreal.DynamicMesh()
    for i in range(n):
        yaw = i * 360.0 / n + rng.uniform(-12, 12)
        f = frond(flen * rng.uniform(0.75, 1.1), fw, rng.uniform(45, 75), rng.uniform(70, 110), fold=0.15, twist=rng.uniform(-30, 30), mat=0, rng=rng)
        E.append_mesh(dm, f, T((0, 0, 0), (0, 0, yaw)))
    save(dm, name, 60.0, complex_collision=False)


# ---------------- props
def inner_tube():
    dm = unreal.DynamicMesh()
    path = [unreal.Vector(42.0 * math.cos(2 * math.pi * k / 40), 42.0 * math.sin(2 * math.pi * k / 40), 0.0) for k in range(40)]
    GP.append_simple_swept_polygon(dm, OPTS(), T(), circle(17.0, 18), path, True, False, 1.0, 1.0, 0.0, 1.0)
    save(dm, "SM2_InnerTube", 70.0, complex_collision=False)


def armchair():
    """Small lounge armchair (Ocean Pool): seat, curved back, arms, thin legs. Front faces +X."""
    dm = unreal.DynamicMesh()
    GP.append_box(dm, OPTS(), T((0, 0, 38)), 56, 58, 10, 0, 0, 0, BASE)                  # seat
    GP.append_box(dm, OPTS(), T((4, 0, 48)), 48, 50, 8, 0, 0, 0, BASE)                   # cushion
    for k in range(9):                                                                     # curved back
        a = math.radians(-70 + 140 * k / 8.0)
        GP.append_box(dm, OPTS(), T((-26 + 26 * (1 - math.cos(a)) * 0.4 - 26 * 0.0, 29 * math.sin(a), 44), (0, -10, math.degrees(a))), 8, 9, 42, 0, 0, 0, BASE)
    for y in (-30.0, 30.0):
        GP.append_box(dm, OPTS(), T((2, y, 46)), 50, 6, 20, 0, 0, 0, BASE)                # arms
    for x in (-22.0, 24.0):
        for y in (-24.0, 24.0):
            tube(dm, [(x, y, 0.0), (x * 1.05, y * 1.05, 39.0)], 1.6)
    save(dm, "SM2_Armchair", 45.0)


def spa_rail():
    """Steel pool-entry handrail: post on the deck (x=0), runs +X, then follows the steps down into the water."""
    dm = unreal.DynamicMesh()
    pts = [(0.0, 0.0, 0.0), (0.0, 0.0, 85.0)]
    for k in range(1, 7):
        a = math.radians(90 - 90 * k / 6.0); pts.append((12 - 12 * math.cos(a) + 0.0, 0.0, 85 + 12 * math.sin(a) - 12))
    pts += [(70.0, 0.0, 88.0), (230.0, 0.0, 0.0), (300.0, 0.0, -45.0), (300.0, 0.0, -60.0)]
    tube(dm, pts, 2.4, n=14)
    save(dm, "SM2_SpaRail", 60.0)


def water_sheet():
    """Waterfall sheet: 60 wide (Y) x 150 tall, hanging down from z=0; UV v grows downward."""
    dm = unreal.DynamicMesh()
    GP.append_rectangle_xy(dm, OPTS(), T(), 60.0, 150.0, 4, 12)
    pos = get_pos(dm); uvs = get_uvs(dm)
    # rectangle: x across (60), y down the fall (150). Map y -> -z and curve the sheet out from the wall a little
    flip = 1.0
    i0 = max(range(len(pos)), key=lambda i: pos[i].y); i1 = min(range(len(pos)), key=lambda i: pos[i].y)
    if uvs[i0].y < uvs[i1].y: flip = -1.0          # make v grow as we go down
    out = []
    for p in pos:
        d = (p.y * flip + 75.0)                       # 0 at the lip .. 150 at the bottom
        out.append(unreal.Vector(4.0 + 0.0012 * d * d, p.x, -d))
    set_pos(dm, out)
    save(dm, "SM2_WaterSheet", 80.0, complex_collision=False)


def foam_disc():
    dm = unreal.DynamicMesh()
    GP.append_disc(dm, OPTS(), T(), 100.0, 48, 8, 0.0, 360.0, 0.0)
    save(dm, "SM2_FoamDisc", 80.0, complex_collision=False)


def oval_wall(name, width, height, holes, thick=30.0, hr=70.0, hz0=150.0, hz1=480.0):
    """Wall panel (thick along X, width along Y, base z=0) with tall vertical oval (capsule) openings at the given y."""
    dm = unreal.DynamicMesh()
    GP.append_box(dm, OPTS(), T(), thick, width, height, 0, 0, 0, BASE)
    panes = unreal.DynamicMesh()
    for y in holes:
        cut = unreal.DynamicMesh()
        GP.append_capsule(cut, OPTS(), T((0, y, (hz0 + hz1) / 2.0), (0, 0, 0), (1.0, 1.0, 1.0)), hr, (hz1 - hz0) - 2 * hr, 8, 24, 2, CENTER)
        # capsule axis is Z; stretch it through the wall by scaling X
        tool = unreal.DynamicMesh(); E.append_mesh(tool, cut, T((0, 0, 0), (0, 0, 0), (3.0, 1.0, 1.0)))
        subtract(dm, tool)
        pane = unreal.DynamicMesh(); E.append_mesh(pane, cut, T((thick / 2.0 + 6.0, 0, 0), (0, 0, 0), (0.05, 1.0, 1.0)))
        E.append_mesh(panes, pane, T())
    save(dm, name, 30.0)
    save(panes, name + "_Glow", 30.0, complex_collision=False)


# ---------------- Palm River channel
def river():
    pts = pc.river_path(); fr = [unreal.Transform(unreal.Vector(x, y, 0.0), unreal.Rotator(0, 0, yaw), unreal.Vector(1, 1, 1)) for (x, y, yaw) in pc.river_frames(pts)]
    W, F, WZ = pc.RIVER_W, pc.RIVER_FLOOR, pc.RIVER_WATER
    dm = unreal.DynamicMesh(); sweep(dm, [(-W / 2 - 30, F - 40.0), (W / 2 + 30, F - 40.0), (W / 2 + 30, F), (-W / 2 - 30, F)], fr, True); save(dm, "SM2_River_Floor", 30.0)
    dm = unreal.DynamicMesh(); sweep(dm, [(-W / 2, WZ - 1.0), (W / 2, WZ - 1.0), (W / 2, WZ), (-W / 2, WZ)], fr, True); save(dm, "SM2_River_Water", 30.0, complex_collision=False)
    lower = unreal.DynamicMesh(); band = unreal.DynamicMesh()
    for side in (-1, 1):
        u0, u1 = side * W / 2.0, side * (W / 2.0 + 30.0)
        sweep(lower, [(u0, F - 5.0), (u1, F - 5.0), (u1, -32.0), (u0, -32.0)], fr, True)
        sweep(band, [(u0, -32.0), (u1, -32.0), (u1, 6.0), (u0, 6.0)], fr, True)          # blue mosaic lip, a little proud of the deck
    save(lower, "SM2_River_Walls", 30.0); save(band, "SM2_River_Band", 30.0)
    # deck: one slab with the channel cut out of it
    deck = unreal.DynamicMesh(); GP.append_box(deck, OPTS(), T((2300.0, 1650.0, -40.0)), 5400.0, 4000.0, 40.0, 0, 0, 0, BASE)
    cut = unreal.DynamicMesh(); sweep(cut, [(-W / 2 - 29, -80.0), (W / 2 + 29, -80.0), (W / 2 + 29, 40.0), (-W / 2 - 29, 40.0)], fr, True)
    subtract(deck, cut); save(deck, "SM2_River_Deck", 30.0)
    # a low barrel vault over one stretch of the river (the curved-ceiling passage)
    i0, i1 = 120, 150
    sub = [fr[i] for i in range(i0, i1 + 1)]
    shell = []
    for k in range(25):
        a = math.pi * k / 24.0; shell.append(((W / 2 + 160) * math.cos(a), 330.0 + 140.0 * math.sin(a)))
    inner = [(u * 0.93, 330.0 + (v - 330.0) * 0.86) for (u, v) in shell]
    poly = shell + list(reversed(inner))
    dm = unreal.DynamicMesh(); sweep(dm, poly, sub, False); save(dm, "SM2_River_Vault", 30.0)
    trim = unreal.DynamicMesh()
    for side in (-1, 1):
        sweep(trim, [(side * (W / 2 + 150), 318.0), (side * (W / 2 + 176), 318.0), (side * (W / 2 + 176), 345.0), (side * (W / 2 + 150), 345.0)], sub, False)
    save(trim, "SM2_River_VaultTrim", 30.0)


def planter(name, r, h, soil=True):
    """Round raised planter: mosaic sides (slot 0) and a soil top (slot 1), base at z=0."""
    dm = unreal.DynamicMesh()
    GP.append_cylinder(dm, OPTS(0), T(), r, h, 48, 0, True, BASE)
    if soil: GP.append_cylinder(dm, OPTS(1), T((0, 0, h - 4.0)), r - 10.0, 6.0, 40, 0, True, BASE)
    save(dm, name, 30.0, slots=2)


palm("SM2_Palm_A", 760.0, 60.0, 11); palm("SM2_Palm_B", 980.0, -90.0, 23); palm("SM2_Palm_C", 560.0, 40.0, 37, nfr=14, flen=290.0)
fern("SM2_Fern", seed=3); fern("SM2_Fern_B", n=18, flen=80.0, fw=26.0, seed=8)
inner_tube(); armchair(); spa_rail(); water_sheet(); foam_disc()
planter("SM2_Planter_R200", 200.0, 60.0); planter("SM2_Planter_R140", 140.0, 110.0); planter("SM2_Planter_R110", 110.0, 150.0)
oval_wall("SM2_OvalWall", 900.0, 1000.0, [-300.0, 0.0, 300.0])
river()
print("pool2 meshes done")