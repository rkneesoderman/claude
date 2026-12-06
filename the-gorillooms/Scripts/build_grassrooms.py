"""The Grassrooms: pristine white wings adrift in a sea of clouds. Grass grows over every floor; long
curved hallways, a backrooms wall maze and skylit galleries open onto nothing but sky through glassless
windows (invisible colliders keep you inside). Each wing floats alone, kilometres from the next: short
windowless S-shaped corridors join them, and crossing the middle of one teleports you into its twin at the
next wing, so every window only ever shows sky. Original layout; mood taken from the user's
reference photos (Reference/Grassrooms). Run inside the Unreal Editor (Python). Re-running rebuilds the level."""
import unreal, math, random

LEVEL_PATH = "/Game/Gorillooms/Maps/L_Grassrooms"
MF = "/Game/Gorillooms/Materials/Grass"; MESHF = "/Game/Gorillooms/Meshes/Grass"
eal = unreal.EditorAssetLibrary; eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); mel = unreal.MaterialEditingLibrary
at = unreal.AssetToolsHelpers.get_asset_tools()
GP = unreal.GeometryScript_Primitives; NA = unreal.GeometryScript_NewAssetUtils; AU = unreal.GeometryScript_AssetUtils
OPTS = unreal.GeometryScriptPrimitiveOptions()
for d in (MF, MESHF): eal.make_directory(d)
rng = random.Random(5512)
CUBE = unreal.load_asset("/Engine/BasicShapes/Cube")
TH = 20.0                                  # wall thickness
GAIN = 4.0                                 # interior lights: bright enough to glow white, dim enough that the sun through the windows reads
ZB = -160.0                                # walls start below the lowest hummock; every wing is closed underneath at ZB
ALTITUDE_KM = 3.5                          # the building floats this high above the planet; the cloud deck lies below it

# ------------------------------------------------------------------ terrain
def hills(x, y):
    """Grass hummocks over the floors (cm): a few long swells plus short bumps, kept walkable indoors."""
    return 0.7 * (55.0 * math.sin(x / 900.0 + 1.3) * math.sin(y / 1100.0 + 0.4) + 32.0 * math.sin((x + y) / 650.0 + 2.0)
                  + 18.0 * math.sin(x / 310.0 - y / 420.0) + 9.0 * math.sin(x / 140.0 + 1.7) * math.cos(y / 170.0))
FLAT = []                                  # (cx, cy, z, r_in, r_out): flattened pads in front of / under the lifts and doors
MOUNDS = []                                # (cx, cy, height, radius): grassy mounds
def ground(x, y):
    h = hills(x, y)
    for (mx, my, mh, mr) in MOUNDS:
        d2 = ((x - mx) ** 2 + (y - my) ** 2) / (mr * mr)
        if d2 < 9.0: h += mh * math.exp(-d2)
    for (cx, cy, z, r0, r1) in FLAT:
        d = math.hypot(x - cx, y - cy)
        if d < r1:
            t = 0.0 if d <= r0 else (d - r0) / (r1 - r0); t = t * t * (3 - 2 * t)
            h = z + (h - z) * t
    return h
# ------------------------------------------------------------------ materials
def material(name, setup):
    path = MF + "/" + name
    m = unreal.load_asset(path) if eal.does_asset_exist(path) else None
    if m: mel.delete_all_material_expressions(m)
    else: m = at.create_asset(name, MF, unreal.Material, unreal.MaterialFactoryNew())
    setup(m); mel.recompile_material(m); eal.save_asset(path); return m

def X(m, cls, x=-400, y=0): return mel.create_material_expression(m, cls, x, y)
def K3(m, v, prop, y=0):
    e = X(m, unreal.MaterialExpressionConstant3Vector, -300, y); e.set_editor_property("constant", unreal.LinearColor(v[0], v[1], v[2], 1)); mel.connect_material_property(e, "", prop); return e
def K1(m, v, prop, y=0):
    e = X(m, unreal.MaterialExpressionConstant, -300, y); e.set_editor_property("r", v); mel.connect_material_property(e, "", prop); return e
def CUSTOM(m, code, out, names, y=0):
    c = X(m, unreal.MaterialExpressionCustom, -350, y); c.set_editor_property("code", code); c.set_editor_property("output_type", out)
    ins = []
    for nm in names:
        ci = unreal.CustomInput(); ci.set_editor_property("input_name", nm); ins.append(ci)
    c.set_editor_property("inputs", ins); return c
F1, F3 = unreal.CustomMaterialOutputType.CMOT_FLOAT1, unreal.CustomMaterialOutputType.CMOT_FLOAT3
NOISE = "float h(float2 p){ return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); } float n2(float2 p){ float2 i = floor(p), f = frac(p); f = f*f*(3-2*f); return lerp(lerp(h(i), h(i+float2(1,0)), f.x), lerp(h(i+float2(0,1)), h(i+float2(1,1)), f.x), f.y); }"

def white_wall(m):                         # pristine white plaster, the faintest large-scale variation
    wp = X(m, unreal.MaterialExpressionWorldPosition, -700, 0)
    c = CUSTOM(m, "struct S { " + NOISE + " float3 Run(float3 W){ float v = n2(W.xy / 900.0 + W.z / 700.0) * 0.6 + n2(W.yz / 300.0) * 0.4; return float3(0.84, 0.84, 0.82) * (0.975 + 0.035 * v); } }; S s; return s.Run(W);", F3, ["W"])
    mel.connect_material_expressions(wp, "", c, "W"); mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    K1(m, 0.78, unreal.MaterialProperty.MP_ROUGHNESS, 200); K1(m, 0.35, unreal.MaterialProperty.MP_SPECULAR, 260)

def dot_ceiling(m):                        # grey ceiling with a grid of recessed round downlights (emissive)
    wp = X(m, unreal.MaterialExpressionWorldPosition, -700, 0)
    col = CUSTOM(m, "float2 g = (frac(W.xy / 150.0) - 0.5) * 150.0; float r = length(g); float lamp = 1 - smoothstep(4.5, 5.5, r); float bez = (1 - smoothstep(7.0, 8.0, r)) - lamp; return lerp(lerp(float3(0.62, 0.62, 0.61), float3(0.33, 0.33, 0.34), bez), float3(1,1,1), lamp);", F3, ["W"])
    em = CUSTOM(m, "float2 g = (frac(W.xy / 150.0) - 0.5) * 150.0; float lamp = 1 - smoothstep(4.5, 5.5, length(g)); return float3(360, 348, 324) * lamp + float3(15.0, 15.0, 15.4) * (1 - lamp);", F3, ["W"], 200)
    for c in (col, em): mel.connect_material_expressions(wp, "", c, "W")
    mel.connect_material_property(col, "", unreal.MaterialProperty.MP_BASE_COLOR); mel.connect_material_property(em, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    K1(m, 0.6, unreal.MaterialProperty.MP_ROUGHNESS, 400)

def ceiling_white(m):                      # flat white ceiling with a soft diffuser glow, so it never reads black between the lamps
    K3(m, (0.85, 0.85, 0.84), unreal.MaterialProperty.MP_BASE_COLOR)
    K3(m, (19.0, 19.0, 19.4), unreal.MaterialProperty.MP_EMISSIVE_COLOR, 120); K1(m, 0.8, unreal.MaterialProperty.MP_ROUGHNESS, 240)

def panel(m):
    K3(m, (0.9, 0.92, 0.95), unreal.MaterialProperty.MP_BASE_COLOR)
    K3(m, (130.0, 135.0, 142.0), unreal.MaterialProperty.MP_EMISSIVE_COLOR, 120)

def steel(m):
    K3(m, (0.55, 0.56, 0.57), unreal.MaterialProperty.MP_BASE_COLOR); K1(m, 1.0, unreal.MaterialProperty.MP_METALLIC, 100); K1(m, 0.42, unreal.MaterialProperty.MP_ROUGHNESS, 200)

def soil(m):                               # ground under the grass: dark greens and earth
    wp = X(m, unreal.MaterialExpressionWorldPosition, -700, 0)
    c = CUSTOM(m, "struct S { " + NOISE + " float3 Run(float3 W){ float a = n2(W.xy / 160.0) * 0.6 + n2(W.xy / 37.0) * 0.4; float b = n2(W.xy / 1300.0); float3 grass = lerp(float3(0.045, 0.085, 0.02), float3(0.09, 0.13, 0.035), b); return lerp(float3(0.06, 0.05, 0.03), grass, smoothstep(0.08, 0.32, a)); } }; S s; return s.Run(W);", F3, ["W"])
    mel.connect_material_expressions(wp, "", c, "W"); mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    K1(m, 0.9, unreal.MaterialProperty.MP_ROUGHNESS, 200)

def grass(m):                              # two-sided foliage blades, darker at the root, gentle wind
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE); m.set_editor_property("two_sided", True)
    lp = X(m, unreal.MaterialExpressionLocalPosition, -800, 0); pr = X(m, unreal.MaterialExpressionPerInstanceRandom, -800, 100)
    wp = X(m, unreal.MaterialExpressionWorldPosition, -800, 200); tm = X(m, unreal.MaterialExpressionTime, -800, 300)
    col = CUSTOM(m, "float t = saturate(LP.z / 70.0); float3 tip = lerp(float3(0.07, 0.15, 0.03), float3(0.13, 0.19, 0.045), R); return lerp(float3(0.02, 0.045, 0.01), tip, pow(t, 0.7));", F3, ["LP", "R"])
    mel.connect_material_expressions(lp, "", col, "LP"); mel.connect_material_expressions(pr, "", col, "R")
    mel.connect_material_property(col, "", unreal.MaterialProperty.MP_BASE_COLOR)
    wpo = CUSTOM(m, "float hgt = saturate(LP.z / 70.0); float s = sin(T * 1.5 + W.x / 230.0 + W.y / 340.0) + 0.45 * sin(T * 3.1 + W.x / 80.0); return float3(s * 4.0, s * 2.2, 0) * hgt * hgt;", F3, ["LP", "W", "T"], 300)
    for src, pin in ((lp, "LP"), (wp, "W"), (tm, "T")): mel.connect_material_expressions(src, "", wpo, pin)
    mel.connect_material_property(wpo, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    K3(m, (0.1, 0.22, 0.03), unreal.MaterialProperty.MP_SUBSURFACE_COLOR, 450)
    K1(m, 0.55, unreal.MaterialProperty.MP_ROUGHNESS, 520); K1(m, 0.3, unreal.MaterialProperty.MP_SPECULAR, 580)

def leaves(m):                             # leafy canopy: patchy greens, light glowing through
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE); m.set_editor_property("two_sided", True)
    wp = X(m, unreal.MaterialExpressionWorldPosition, -700, 0)
    c = CUSTOM(m, "struct S { " + NOISE + " float3 Run(float3 W){ float a = n2(W.xy / 23.0 + W.z / 31.0) * 0.6 + n2(W.yz / 9.0) * 0.4; return lerp(float3(0.025, 0.06, 0.012), float3(0.11, 0.19, 0.035), a); } }; S s; return s.Run(W);", F3, ["W"])
    mel.connect_material_expressions(wp, "", c, "W"); mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    K3(m, (0.12, 0.25, 0.03), unreal.MaterialProperty.MP_SUBSURFACE_COLOR, 200); K1(m, 0.7, unreal.MaterialProperty.MP_ROUGHNESS, 300)

def bark(m):
    wp = X(m, unreal.MaterialExpressionWorldPosition, -700, 0)
    c = CUSTOM(m, "struct S { " + NOISE + " float3 Run(float3 W){ float a = n2(float2(W.x + W.y, W.z / 6.0) / 7.0); return lerp(float3(0.035, 0.025, 0.018), float3(0.085, 0.068, 0.05), a); } }; S s; return s.Run(W);", F3, ["W"])
    mel.connect_material_expressions(wp, "", c, "W"); mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    K1(m, 0.85, unreal.MaterialProperty.MP_ROUGHNESS, 200)

M_WALL = material("M_PristineWhite", white_wall); M_DOTS = material("M_DotCeiling", dot_ceiling)
M_PANEL = material("M_GrassLightPanel", panel); M_STEEL = material("M_GridSteel", steel)
M_CEIL = material("M_CeilingWhite", ceiling_white); M_SOIL = material("M_GrassSoil", soil); M_GRASS = material("M_GrassBlades", grass)
M_LEAF = material("M_TreeLeaves", leaves); M_BARK = material("M_TreeBark", bark)

# ------------------------------------------------------------------ meshes
def save_mesh(dm, name, collide=True, nanite=False, smooth=60.0):
    so = unreal.GeometryScriptSplitNormalsOptions(); so.set_editor_property("split_by_opening_angle", True); so.set_editor_property("opening_angle_deg", smooth)
    unreal.GeometryScript_Normals.compute_split_normals(dm, so, unreal.GeometryScriptCalculateNormalsOptions())
    path = MESHF + "/" + name
    sm = unreal.load_asset(path) if eal.does_asset_exist(path) else None
    if sm: AU.copy_mesh_to_static_mesh(dm, sm, unreal.GeometryScriptCopyMeshToAssetOptions(), unreal.GeometryScriptMeshWriteLOD())
    else:
        o = unreal.GeometryScriptCreateNewStaticMeshAssetOptions(); o.set_editor_property("enable_recompute_normals", False)
        o.set_editor_property("enable_collision", collide)
        sm, _ = NA.create_new_static_mesh_asset_from_mesh(dm, path, o)
    if collide:
        bs = sm.get_editor_property("body_setup"); bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE); sm.set_editor_property("body_setup", bs)
    if nanite:
        ns = sm.get_editor_property("nanite_settings"); ns.set_editor_property("enabled", True); sm.set_editor_property("nanite_settings", ns)
    eal.save_asset(path); return sm

def blade_clump(name, blades, hmin, hmax, spread):
    dm = unreal.DynamicMesh(); r = random.Random(hash(name) & 0xffff)
    prof = [unreal.Vector2D(-0.75, 0), unreal.Vector2D(0, 0.13), unreal.Vector2D(0.75, 0), unreal.Vector2D(0, -0.13)]
    for b in range(blades):
        a = r.uniform(0, 2 * math.pi); d = spread * math.sqrt(r.random()); bx, by = d * math.cos(a), d * math.sin(a)
        hgt = r.uniform(hmin, hmax); lean = r.uniform(0.15, 0.55) * hgt; la = a + r.uniform(-0.8, 0.8)
        pts = []
        for k in range(5):
            t = k / 4.0
            pts.append(unreal.Vector(bx + math.cos(la) * lean * t * t, by + math.sin(la) * lean * t * t, hgt * t * (1 - 0.18 * t * t)))
        GP.append_simple_swept_polygon(dm, OPTS, unreal.Transform(), prof, pts, False, False, 1.0, 0.06, r.uniform(0, 180), 1.0)
    return save_mesh(dm, name, False, True, 180.0)

def arc_pts(C, r, a0, a1, z=0.0, seg_deg=2.0):
    n = max(2, int(abs(a1 - a0) / seg_deg) + 1)
    return [(C[0] + r * math.cos(math.radians(a0 + (a1 - a0) * k / (n - 1))), C[1] + r * math.sin(math.radians(a0 + (a1 - a0) * k / (n - 1))), z) for k in range(n)]

def frames_along(pts):
    fr = []
    for i, p in enumerate(pts):
        q = pts[i + 1] if i + 1 < len(pts) else tuple(2 * p[k] - pts[i - 1][k] for k in range(3))
        yaw = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
        fr.append(unreal.Transform(unreal.Vector(*p), unreal.Rotator(0, 0, yaw), unreal.Vector(1, 1, 1)))
    return fr

def sweep_box(dm, pts, u0, u1, v0, v1):
    """Sweep the rectangle (lateral u0..u1, height v0..v1) along pts (counter-clockwise outline)."""
    prof = [unreal.Vector2D(u0, v0), unreal.Vector2D(u1, v0), unreal.Vector2D(u1, v1), unreal.Vector2D(u0, v1)]
    GP.append_sweep_polygon(dm, OPTS, unreal.Transform(), prof, frames_along(pts), False, True, 1.0, 1.0, 0.0, 1.0)

# ------------------------------------------------------------------ actors
def tag(a, name, folder):
    a.set_actor_label(name); a.set_folder_path(folder); a.tags = ["Gen"]; return a

def mesh_actor(name, folder, sm, loc=(0, 0, 0), yaw=0.0, mat=None, scale=(1, 1, 1), collide=True, shadow=True, visible=True):
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    c = a.static_mesh_component; c.set_mobility(unreal.ComponentMobility.STATIC); c.set_static_mesh(sm)
    if mat: c.set_material(0, mat)
    if not collide: c.set_collision_profile_name("NoCollision")
    if not visible:                        # an invisible wall: still collides, never drawn, no shadow, not in Lumen
        c.set_visibility(False); c.set_cast_shadow(False); c.set_collision_profile_name("BlockAll")
    else: c.set_cast_shadow(shadow)
    a.set_actor_scale3d(unreal.Vector(*scale)); return tag(a, name, folder)

def rbox(name, folder, ctr, size, yaw, mat, collide=True, shadow=True, visible=True):
    if min(size) <= 0.5: return None
    return mesh_actor(name, folder, CUBE, ctr, yaw, mat, (size[0] / 100.0, size[1] / 100.0, size[2] / 100.0), collide, shadow, visible)

def local(C, yaw, x, y):
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    return (C[0] + x * c - y * s, C[1] + x * s + y * c)

WALLS = []                                 # straight wall segments (2D) to keep grass out of them
def swall(name, folder, p0, p1, z0, z1, openings=(), th=TH, mat=None, sills=True, outward=None):
    """Straight wall p0->p1 with openings (s0, s1, bottom, top) measured along the wall from p0.
    Windows (bottom above z0) get an invisible collider; doorways get a white threshold over the grass seam."""
    mat = mat or M_WALL
    L = math.hypot(p1[0] - p0[0], p1[1] - p0[1]); ux, uy = (p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L
    yaw = math.degrees(math.atan2(uy, ux)); WALLS.append((p0, p1, th))
    def at_s(s): return (p0[0] + ux * s, p0[1] + uy * s)
    if outward is not None:                # outward = the room centre: a window that could see a link corridor stays solid wall
        nx, ny = -uy, ux; m = at_s(L / 2.0)
        if (m[0] - outward[0]) * nx + (m[1] - outward[1]) * ny < 0: nx, ny = -nx, -ny
        openings = [o for o in openings if not (o[2] > z0 + 1.0 and sees_link(at_s((o[0] + o[1]) / 2.0), (nx, ny)))]
    def piece(nm, s0, s1, a, b, m=mat, t=th, vis=True):
        if s1 - s0 < 1 or b - a < 1: return
        c = at_s((s0 + s1) / 2.0)
        rbox(nm, folder, (c[0], c[1], (a + b) / 2.0), (s1 - s0, t, b - a), yaw, m, visible=vis)
    s = 0.0
    for k, (s0, s1, bot, top) in enumerate(sorted(openings)):
        piece("%s_%d" % (name, k), s, s0, z0, z1)
        piece("%s_%d_head" % (name, k), s0, s1, top, z1)
        if bot > z0 + 1.0:
            piece("%s_%d_sill" % (name, k), s0, s1, z0, bot)
            piece("%s_%d_block" % (name, k), s0, s1, bot, top, None, th, False)
        elif sills:
            g = max(ground(*at_s(s0 + (s1 - s0) * q / 6.0)) for q in range(7))
            piece("%s_%d_thresh" % (name, k), s0, s1, z0, g + 1.5, mat, th + 4.0)
        s = s1
    piece("%s_end" % name, s, L, z0, z1)

ARCS = []                                  # (C, r, a0, a1, th) for the grass mask
def arc_wall(name, folder, C, r, a0, a1, z0, z1, openings=(), th=TH):
    """Curved wall on radius r from angle a0 to a1 (deg), window openings (b0, b1, bottom, top) in degrees,
    each closed by an invisible collider."""
    dm = unreal.DynamicMesh(); blk = unreal.DynamicMesh(); ARCS.append((C, r, a0, a1, th))
    def look(o):
        a = math.radians((o[0] + o[1]) / 2.0); n = (math.cos(a), math.sin(a))
        return sees_link((C[0] + r * n[0], C[1] + r * n[1]), n)
    openings = [o for o in openings if not look(o)]
    s = a0
    def seg(m, b0, b1, lo, hi):
        if b1 - b0 > 0.05 and hi - lo > 1: sweep_box(m, arc_pts(C, r, b0, b1), -th / 2, th / 2, lo, hi)
    for (b0, b1, bot, top) in sorted(openings):
        seg(dm, s, b0, z0, z1); seg(dm, b0, b1, z0, bot); seg(dm, b0, b1, top, z1); seg(blk, b0, b1, bot, top); s = b1
    seg(dm, s, a1, z0, z1)
    a = mesh_actor(name, folder, save_mesh(dm, "SM_" + name, True, False, 30.0), mat=M_WALL)
    if openings: mesh_actor(name + "_Block", folder, save_mesh(blk, "SM_" + name + "_Block", True, False, 30.0), visible=False)
    return a

def arc_slab(name, folder, C, r0, r1, a0, a1, z, mat, gaps=(), thick=25.0):
    """A curved ceiling (or underside) strip between radii r0..r1, with skylight slots (b0, b1) in degrees."""
    dm = unreal.DynamicMesh(); rm = (r0 + r1) / 2.0; s = a0
    for (b0, b1) in sorted(gaps) + [(a1, a1)]:
        if b0 - s > 0.05: sweep_box(dm, arc_pts(C, rm, s, b0), -(r1 - r0) / 2.0, (r1 - r0) / 2.0, z, z + thick)
        s = b1
    return mesh_actor(name, folder, save_mesh(dm, "SM_" + name, True, False, 30.0), mat=mat)

def roof(name, folder, C, yaw, sx, sy, z, holes, mat, well=0.0):
    """Flat roof (sx by sy plus the walls, bottom at z, 30 thick) with rectangular skylight holes
    (x0, x1, y0, y1) in the room's local frame; optional white light wells rising above each hole."""
    X0, X1, Y0, Y1 = -sx / 2 - TH / 2, sx / 2 + TH / 2, -sy / 2 - TH / 2, sy / 2 + TH / 2
    xs = sorted(set([X0, X1] + [h[0] for h in holes] + [h[1] for h in holes]))
    k = 0
    for xa, xb in zip(xs, xs[1:]):
        cut = sorted((h[2], h[3]) for h in holes if h[0] <= xa + 0.1 and h[1] >= xb - 0.1)
        y = Y0
        for (ya, yb) in cut + [(Y1, Y1)]:
            if ya - y > 0.5:
                c = local(C, yaw, (xa + xb) / 2.0, (y + ya) / 2.0)
                rbox("%s_%d" % (name, k), folder, (c[0], c[1], z + 15.0), (xb - xa, ya - y, 30.0), yaw, mat); k += 1
            y = max(y, yb)
    if well > 0:
        for (x0, x1, y0, y1) in holes:
            for (cx, cy, lx, ly) in (((x0 + x1) / 2, y0 - 7.5, x1 - x0 + 30, 15), ((x0 + x1) / 2, y1 + 7.5, x1 - x0 + 30, 15),
                                     (x0 - 7.5, (y0 + y1) / 2, 15, y1 - y0), (x1 + 7.5, (y0 + y1) / 2, 15, y1 - y0)):
                c = local(C, yaw, cx, cy); rbox(name + "_Well", folder, (c[0], c[1], z + 30.0 + well / 2.0), (lx, ly, well), yaw, M_WALL)

def rect_light(folder, loc, lumens, radius, w, h, shadows, kelvin=5200.0, fog=0.2):
    L = eas.spawn_actor_from_class(unreal.RectLight, unreal.Vector(*loc), unreal.Rotator(0, -90, 0))
    c = L.light_component
    c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS); c.set_editor_property("intensity", lumens * GAIN)
    c.set_editor_property("attenuation_radius", radius); c.set_editor_property("source_width", w); c.set_editor_property("source_height", h)
    c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", kelvin); c.set_editor_property("cast_shadows", shadows)
    c.set_editor_property("barn_door_angle", 88.0); c.set_editor_property("barn_door_length", 0.0)   # light spills right up the walls; c.set_editor_property("volumetric_scattering_intensity", fog)
    return tag(L, "RectLight", folder)

def elevator(loc, yaw, arrival, label):
    cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Elevator").generated_class()
    a = eas.spawn_actor_from_class(cls, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    a.set_editor_property("IsArrival", arrival)
    for c in a.get_components_by_class(unreal.TextRenderComponent):
        if c.get_name() == "Indicator": c.set_editor_property("text", label)
    return tag(a, "Elevator_Arrival" if arrival else "Elevator_Exit", "Gameplay")

FLOORS = []                                # ("rect", C, sx, sy, yaw) or ("arc", C, r0, r1, a0, a1): every grassy floor
def inside(x, y):
    for f in FLOORS:
        if f[0] == "rect":
            _, C, sx, sy, yaw = f
            c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
            u = (x - C[0]) * c + (y - C[1]) * s; v = -(x - C[0]) * s + (y - C[1]) * c
            if abs(u) < sx / 2 - 12 and abs(v) < sy / 2 - 12: return True
        else:
            _, C, r0, r1, a0, a1 = f
            d = math.hypot(x - C[0], y - C[1]); a = math.degrees(math.atan2(y - C[1], x - C[0]))
            if r0 + 12 < d < r1 - 12 and (a0 <= a <= a1 or a0 <= a + 360 <= a1): return True
    return False

def room_walls(name, folder, C, sx, sy, yaw, z1, openings):
    """Four walls of a (rotated) rectangular room; openings per side 'N','S','E','W' as (s0, s1, bot, top)
    measured from the west (N/S) or south (E/W) end."""
    hx, hy = sx / 2.0, sy / 2.0
    sides = {"S": ((-hx - TH / 2, -hy), (hx + TH / 2, -hy)), "N": ((-hx - TH / 2, hy), (hx + TH / 2, hy)),
             "W": ((-hx, -hy + TH / 2), (-hx, hy - TH / 2)), "E": ((hx, -hy + TH / 2), (hx, hy - TH / 2))}
    for k, (a, b) in sides.items():
        ops = openings.get(k, ())
        if ops == "open": continue
        sh = TH / 2 if k in "NS" else -TH / 2          # openings are given from the room corner, not the wall end
        if k in "NS" and openings.get("W") == "open":  # the west side is a neighbour's wall: start flush against it
            a = (a[0] + TH, a[1]); sh = -TH / 2
        swall("%s_%s" % (name, k), folder, local(C, yaw, *a), local(C, yaw, *b), ZB, z1, [(s0 + sh, s1 + sh, b0, t0) for (s0, s1, b0, t0) in ops], outward=C)

def wings(name, folder):
    """The grass floor of every wing as one mesh draped over the hummocks, and a white underside closing each wing."""
    dm = unreal.DynamicMesh()
    for k, f in enumerate(FLOORS):
        if f[0] == "rect":
            _, C, sx, sy, yaw = f
            GP.append_rectangle_xy(dm, OPTS, unreal.Transform(unreal.Vector(C[0], C[1], 0), unreal.Rotator(0, 0, yaw), unreal.Vector(1, 1, 1)), sx, sy, max(2, int(sx / 60)), max(2, int(sy / 60)))
            rbox("Underside_%d" % k, folder, (C[0], C[1], ZB - 15.0), (sx + TH, sy + TH, 30.0), yaw, M_WALL)
        else:
            _, C, r0, r1, a0, a1 = f
            GP.append_disc(dm, OPTS, unreal.Transform(unreal.Vector(C[0], C[1], 0), unreal.Rotator(0, 0, 0), unreal.Vector(1, 1, 1)), r1, max(8, int((a1 - a0) / 0.8)), max(2, int((r1 - r0) / 60)), a0, a1, r0)
            arc_slab("Underside_%d" % k, folder, C, r0 - TH / 2, r1 + TH / 2, a0, a1, ZB - 30.0, M_WALL, thick=30.0)
    Q = unreal.GeometryScript_MeshQueries; E = unreal.GeometryScript_MeshEdits
    for v in range(Q.get_vertex_count(dm)):
        r = Q.get_vertex_position(dm, v); p = r[0] if isinstance(r, tuple) else r
        E.set_vertex_position(dm, v, unreal.Vector(p.x, p.y, ground(p.x, p.y)), True)
    mesh_actor(name, folder, save_mesh(dm, "SM_GrassFloors", True, False, 80.0), mat=M_SOIL)

def open_fresh_level():
    if eal.does_asset_exist(LEVEL_PATH):
        les.load_level(LEVEL_PATH)
        for a in eas.get_all_level_actors():
            if a.actor_has_tag("Gen"): a.destroy_actor()
    else:
        les.new_level(LEVEL_PATH, False)

def overlaps(box, holes, pad=0.0):
    x0, x1, y0, y1 = box
    return any(x1 > h[0] - pad and x0 < h[1] + pad and y1 > h[2] - pad and y0 < h[3] + pad for h in holes)

# ------------------------------------------------------------------ trees
def circle(r, n=10):
    return [unreal.Vector2D(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]

def tree_meshes():
    """A small broadleaf tree: a leaning trunk with five limbs, and a canopy of overlapping low-poly blobs."""
    r = random.Random(77); trunk = unreal.DynamicMesh(); crown = unreal.DynamicMesh()
    pts = [unreal.Vector(6.0 * math.sin(k * 0.7), 4.0 * math.cos(k * 0.9), -40.0 + 46.0 * k) for k in range(10)]
    GP.append_simple_swept_polygon(trunk, OPTS, unreal.Transform(), circle(24.0), pts, False, True, 1.0, 0.5, 0.0, 1.0)
    tips = [(0.0, 0.0, 600.0)]
    for b in range(5):
        a = 2 * math.pi * b / 5 + r.uniform(-0.3, 0.3); z0 = r.uniform(250.0, 360.0); L = r.uniform(170.0, 240.0)
        p0 = (6.0 * math.sin(z0 / 46.0 * 0.7), 0.0, z0)
        bp = [unreal.Vector(p0[0] + math.cos(a) * L * t, p0[1] + math.sin(a) * L * t, z0 + L * (0.55 * t + 0.25 * t * t)) for t in (0.0, 0.33, 0.66, 1.0)]
        GP.append_simple_swept_polygon(trunk, OPTS, unreal.Transform(), circle(11.0, 8), bp, False, True, 1.0, 0.45, 0.0, 1.0)
        tips.append((bp[-1].x, bp[-1].y, bp[-1].z))
    for (x, y, z) in tips:
        for k in range(5):
            rad = r.uniform(85.0, 130.0) if k == 0 else r.uniform(45.0, 85.0)
            c = (x + r.uniform(-60, 60), y + r.uniform(-60, 60), z + r.uniform(-30, 50))
            GP.append_sphere_lat_long(crown, OPTS, unreal.Transform(unreal.Vector(*c), unreal.Rotator(0, 0, r.uniform(0, 90)), unreal.Vector(1, 1, r.uniform(0.75, 0.95))), rad, 12, 16, unreal.GeometryScriptPrimitiveOriginMode.CENTER)
    return save_mesh(trunk, "SM_TreeTrunk", False, False, 50.0), save_mesh(crown, "SM_TreeCrown", False, False, 25.0)

# ------------------------------------------------------------------ links between the wings
L1, LM, L3, CW, LH = 450.0, 900.0, 450.0, 260.0, 320.0     # leg, middle leg, leg, clear width, clear height

LINKPTS = []                               # sample points over every corridor copy, so no window ever looks at one
def link_sample(start, yaw):
    h = CW / 2.0 + TH
    for (a, b) in (((0, 0), (L1, 0)), ((L1, 0), (L1, LM)), ((L1, LM), (L1 + L3, LM))):
        for t in range(11):
            x = a[0] + (b[0] - a[0]) * t / 10.0; y = a[1] + (b[1] - a[1]) * t / 10.0
            for ox in (-h, 0.0, h):
                for oy in (-h, 0.0, h): LINKPTS.append(local(start, yaw, x + ox, y + oy))

def sees_link(w, n):
    for q in LINKPTS:
        dx, dy = q[0] - w[0], q[1] - w[1]; d = math.hypot(dx, dy)
        if 1.0 < d < 30000.0 and (dx * n[0] + dy * n[1]) / d > 0.1: return True
    return False

LINK_GRASS = []                            # (centre, sx, sy, yaw, z) grassy corridor floors
def link_copy(name, start, z, yaw, cap_start, cap_end):
    """One copy of an S-shaped windowless corridor. Local +x is the way forward from start; the middle leg
    turns left (+y). From the middle neither end can be seen. Returns the middle point."""
    f = "Links/" + name; h = CW / 2.0
    def P(x, y): return local(start, yaw, x, y)
    def wall(nm, a, b): swall(name + "_" + nm, f, P(*a), P(*b), z - 30.0, z + LH + 20.0, sills=False)
    wall("S1", (0, -h), (L1 + h, -h)); wall("N1", (0, h), (L1 - h, h))
    wall("W2", (L1 - h, h), (L1 - h, LM + h)); wall("E2", (L1 + h, -h), (L1 + h, LM - h))
    wall("S3", (L1 + h, LM - h), (L1 + L3, LM - h)); wall("N3", (L1 - h, LM + h), (L1 + L3, LM + h))
    if cap_start: wall("CapA", (0, -h), (0, h))
    if cap_end: wall("CapB", (L1 + L3, LM - h), (L1 + L3, LM + h))
    for k, (x0, x1, y0, y1) in enumerate(((0, L1 + h, -h, h), (L1 - h, L1 + h, -h, LM + h), (L1 - h, L1 + L3, LM - h, LM + h))):
        c = P((x0 + x1) / 2.0, (y0 + y1) / 2.0); sz = (x1 - x0 + TH, y1 - y0 + TH)
        rbox(name + "_Floor%d" % k, f, (c[0], c[1], z - 15.0), (sz[0], sz[1], 30.0), yaw, M_SOIL)
        LINK_GRASS.append((c, x1 - x0, y1 - y0, yaw, z))
        if k == 1: rbox(name + "_Ceil%d" % k, f, (c[0], c[1], z + LH + 15.0), (sz[0], sz[1], 30.0), yaw, M_CEIL)
        else: roof(name + "_Ceil%d" % k, f, c, yaw, x1 - x0, y1 - y0, z + LH, [(-130.0, -10.0, -75.0, 75.0), (90.0, 210.0, -75.0, 75.0)] if k == 0 else [(-210.0, -90.0, -75.0, 75.0), (10.0, 130.0, -75.0, 75.0)], M_CEIL, well=150.0)
    for (x, y) in ((L1 / 2.0, 0.0), (L1, 0.0), (L1, LM / 2.0), (L1, LM), (L1 + L3 / 2.0, LM)):
        p = P(x, y); rect_light(f, (p[0], p[1], z + LH - 4.0), 700.0, 700.0, 90.0, 90.0, False, 5200.0, 0.0)
    m = P(L1, LM / 2.0)
    return (m[0], m[1], z + 100.0)

def link(name, exit_a, za, entry_b, zb, yaw):
    """Join wing A's exit door to wing B's entry door (both facing the same way, yaw) with two identical
    corridor copies; a portal in each copy's middle swaps you to the other copy."""
    sb = local(entry_b, yaw, -(L1 + L3), -LM)
    pa = link_copy(name + "A", exit_a, za, yaw, False, True)
    pb = link_copy(name + "B", sb, zb, yaw, True, False)
    off = unreal.Vector(sb[0] - exit_a[0], sb[1] - exit_a[1], zb - za)
    nrm = unreal.Vector(-math.sin(math.radians(yaw)), math.cos(math.radians(yaw)), 0.0)
    cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Portal").generated_class()
    for (p, n, o, s) in ((pa, nrm, off, "A"), (pb, nrm * -1.0, off * -1.0, "B")):
        a = eas.spawn_actor_from_class(cls, unreal.Vector(*p), unreal.Rotator(0, 0, 0))
        a.set_editor_property("Normal", n); a.set_editor_property("Offset", o); tag(a, name + "_Portal" + s, "Links")

def door_pad(p, inward, z_ref=None):
    """Flatten the grass in front of a door; returns the door's floor height."""
    z = round(hills(p[0] + inward[0] * 140.0, p[1] + inward[1] * 140.0), 1) if z_ref is None else z_ref
    FLAT.append((p[0] + inward[0] * 60.0, p[1] + inward[1] * 60.0, z - 3.0, 340.0, 650.0)); return z

def end_cap(name, folder, x, yc, half, z1, zdoor):
    """A wall across a curved hallway's end (along y at x) with the corridor doorway in its middle."""
    swall(name, folder, (x, yc - half), (x, yc + half), ZB, z1, [(half - CW / 2.0, half + CW / 2.0, ZB, zdoor + LH)])

# ------------------------------------------------------------------ the level
def build():
    open_fresh_level()
    SEP = 200000.0                                       # 2 km between wings: none can ever be seen from another
    OG, OH1, OP, OH2, OS = (0.0, 0.0), (SEP, 0.0), (2 * SEP, 0.0), (3 * SEP, 0.0), (4 * SEP, 0.0)
    A_SX, A_SY, A_H = 2600.0, 1800.0, 700.0
    H1_R, H1_W, H1_H = 2700.0, 500.0, 420.0
    P_SX, P_SY, P_H = 6000.0, 4200.0, 420.0
    H2_R, H2_W, H2_H = 2000.0, 420.0, 380.0
    S_SX, S_SY, S_H = 4000.0, 1500.0, 520.0
    # mounds first (door pads flatten over them)
    MOUNDS.extend([(OG[0] + 300.0, OG[1] - 100.0, 60.0, 480.0), (OG[0] - 500.0, OG[1] + 350.0, 45.0, 380.0),
                   (OP[0], OP[1], 125.0, 620.0), (OP[0] - 1900.0, OP[1] + 900.0, 85.0, 480.0), (OP[0] + 1700.0, OP[1] - 850.0, 95.0, 520.0),
                   (OP[0] - 1150.0, OP[1] - 1150.0, 65.0, 430.0), (OP[0] + 2150.0, OP[1] + 1250.0, 70.0, 450.0),
                   (OS[0] - 400.0, OS[1], 55.0, 420.0)])
    # doors: (point on the outer face of the wall, the way in)
    arr = (OG[0] - A_SX / 2 + TH / 2, OG[1])
    z_arr = round(hills(arr[0] - 140, arr[1]), 1); FLAT.append((arr[0] - 60, arr[1], z_arr - 3.0, 340.0, 650.0))
    g_out = (OG[0] + A_SX / 2 + TH / 2, OG[1]); z_g = door_pad(g_out, (-1, 0))
    h1_in = (OH1[0] - TH / 2, OH1[1] + H1_R); z_h1i = door_pad(h1_in, (1, 0))
    h1_out = (OH1[0] - TH / 2, OH1[1] - H1_R); z_h1o = door_pad(h1_out, (1, 0))
    p_in = (OP[0] + P_SX / 2 + TH / 2, OP[1] + 1050.0); z_pi = door_pad(p_in, (-1, 0))
    p_out = (OP[0] - P_SX / 2 - TH / 2, OP[1] - 1050.0); z_po = door_pad(p_out, (1, 0))
    h2_in = (OH2[0] + TH / 2, OH2[1] + H2_R); z_h2i = door_pad(h2_in, (-1, 0))
    h2_out = (OH2[0] + TH / 2, OH2[1] - H2_R); z_h2o = door_pad(h2_out, (-1, 0))
    s_in = (OS[0] - S_SX / 2 - TH / 2, OS[1]); z_si = door_pad(s_in, (1, 0))
    ex = (OS[0] + S_SX / 2 - 500.0, OS[1])
    z_ex = round(hills(ex[0] + 140, ex[1]), 1); FLAT.append((ex[0] + 60, ex[1], z_ex - 3.0, 340.0, 650.0))
    for (ea, eb, yw) in ((g_out, h1_in, 0.0), (h1_out, p_in, 180.0), (p_out, h2_in, 180.0), (h2_out, s_in, 0.0)):
        link_sample(ea, yw); link_sample(local(eb, yw, -(L1 + L3), -LM), yw)
    FLOORS.extend([("rect", OG, A_SX, A_SY, 0.0), ("arc", OH1, H1_R - H1_W / 2, H1_R + H1_W / 2, -90.0, 90.0),
                   ("rect", OP, P_SX, P_SY, 0.0), ("arc", OH2, H2_R - H2_W / 2, H2_R + H2_W / 2, 90.0, 270.0),
                   ("rect", OS, S_SX, S_SY, 0.0)])
    wings("GrassFloors", "Ground")

    # ---- G: arrival gallery, plain white ceiling with six skylight wells, windows on every side
    f = "Gallery"
    win = [(300.0, 800.0, 90.0, 420.0), (1050.0, 1550.0, 90.0, 420.0), (1800.0, 2300.0, 90.0, 420.0)]
    room_walls("Gallery", f, OG, A_SX, A_SY, 0.0, A_H, {
        "W": [(200.0, 600.0, 90.0, 400.0), (838.0, 962.0, ZB, z_arr + 220.0), (1200.0, 1600.0, 90.0, 400.0)],
        "N": win, "S": win,
        "E": [(180.0, 560.0, 90.0, 400.0), (A_SY / 2 - CW / 2, A_SY / 2 + CW / 2, ZB, z_g + LH), (1240.0, 1620.0, 90.0, 400.0)]})
    holes = [(x0, x1, y0, y1) for (x0, x1) in ((-820.0, -420.0), (-200.0, 200.0), (420.0, 820.0)) for (y0, y1) in ((-560.0, -260.0), (260.0, 560.0))]
    roof("GalleryRoof", f, OG, 0.0, A_SX, A_SY, A_H, holes, M_CEIL, well=160.0)
    for i in (-960, -480, 0, 480, 960):
        for j in (-480, 0, 480):
            if not overlaps((i - 1, i + 1, j - 1, j + 1), holes, 60.0):
                rect_light(f + "/Lights", (OG[0] + i, OG[1] + j, A_H - 10), 5200.0, 1500.0, 200.0, 200.0, (i + j) % 960 == 0)

    # ---- H1: the long curved hallway, a half ring bulging east, windows on both walls
    f = "Hallway1"; C = OH1
    arc_wall("H1_Outer", f, C, H1_R + H1_W / 2, -90.0, 90.0, ZB, H1_H + 25, [(a, a + 5.0, 70.0, 330.0) for a in range(-84, 86, 9)])
    arc_wall("H1_Inner", f, C, H1_R - H1_W / 2, -90.0, 90.0, ZB, H1_H + 25)
    arc_slab("H1_Ceiling", f, C, H1_R - H1_W / 2 - TH / 2, H1_R + H1_W / 2 + TH / 2, -90.0, 90.0, H1_H, M_CEIL)
    end_cap("H1_CapN", f, C[0], C[1] + H1_R, H1_W / 2 + TH / 2, H1_H + 25, z_h1i)
    end_cap("H1_CapS", f, C[0], C[1] - H1_R, H1_W / 2 + TH / 2, H1_H + 25, z_h1o)
    for a in range(-85, 90, 7):
        p = (C[0] + H1_R * math.cos(math.radians(a)), C[1] + H1_R * math.sin(math.radians(a)))
        rect_light(f + "/Lights", (p[0], p[1], H1_H - 3), 1700.0, 1100.0, 120.0, 120.0, False)

    # ---- P: the wall maze, free-standing white walls under a skylit ceiling, a tree on a mound in the middle
    f = "WallMaze"; C = OP
    px0, py0 = C[0] - P_SX / 2, C[1] - P_SY / 2
    NX, NY = 12, 8; cw, chh = P_SX / NX, P_SY / NY
    pw = [(400.0 + k * 900.0, 850.0 + k * 900.0, 95.0, 320.0) for k in range(6)]
    room_walls("Maze", f, C, P_SX, P_SY, 0.0, P_H, {
        "N": pw, "S": pw,
        "E": [(500.0, 900.0, 95.0, 320.0), (1500.0, 1900.0, 95.0, 320.0), (P_SY / 2 + 1050.0 - CW / 2, P_SY / 2 + 1050.0 + CW / 2, ZB, z_pi + LH)],
        "W": [(P_SY / 2 - 1050.0 - CW / 2, P_SY / 2 - 1050.0 + CW / 2, ZB, z_po + LH), (2300.0, 2700.0, 95.0, 320.0), (3300.0, 3700.0, 95.0, 320.0)]})
    tree_cells = {(5, 3), (6, 3), (5, 4), (6, 4)}
    sky_cells = [(1, 1), (9, 6), (3, 6), (10, 1), (2, 4), (8, 2)]
    holes = [(px0 + (i + 0.5) * cw - C[0] - 110, px0 + (i + 0.5) * cw - C[0] + 110, py0 + (j + 0.5) * chh - C[1] - 110, py0 + (j + 0.5) * chh - C[1] + 110) for (i, j) in sky_cells]
    holes.append((-cw + 20.0, cw - 20.0, -chh + 20.0, chh - 20.0))           # the big one over the tree
    roof("MazeRoof", f, C, 0.0, P_SX, P_SY, P_H, holes, M_CEIL, well=140.0)
    prng = random.Random(9031)
    edges = {}
    for i in range(NX):
        for j in range(NY):
            if i < NX - 1: edges[("v", i, j)] = prng.choices(("none", "wall", "door"), weights=(0.42, 0.44, 0.14))[0]
            if j < NY - 1: edges[("h", i, j)] = prng.choices(("none", "wall", "door"), weights=(0.42, 0.44, 0.14))[0]
    for e in (("v", 5, 3), ("v", 5, 4), ("h", 5, 3), ("h", 6, 3)): edges[e] = "none"   # the tree stands in the open
    for e in (("h", NX - 1, 5), ("h", 0, 1)): edges[e] = "none"       # the corridor doors sit on these grid lines: never split them
    def cell_edges(i, j):
        return [e for e in (("v", i, j), ("v", i - 1, j), ("h", i, j), ("h", i, j - 1)) if e in edges]
    def nbr(e, i, j):
        k, a, b = e
        return (a + 1, b) if (k == "v" and a == i) else (a, b) if k == "v" else (a, b + 1) if b == j else (a, b)
    changed = True
    while changed:                                        # no dead ends: every cell keeps at least two ways out
        changed = False
        for i in range(NX):
            for j in range(NY):
                es = cell_edges(i, j)
                if sum(edges[e] != "wall" for e in es) < 2:
                    edges[prng.choice([e for e in es if edges[e] == "wall"])] = prng.choice(("none", "door")); changed = True
    def connected():
        seen = {(NX - 1, 6)}; stack = [(NX - 1, 6)]
        while stack:
            i, j = stack.pop()
            for e in cell_edges(i, j):
                n = nbr(e, i, j)
                if edges[e] != "wall" and n not in seen: seen.add(n); stack.append(n)
        return len(seen) == NX * NY
    while not connected():
        edges[prng.choice([e for e, v in edges.items() if v == "wall"])] = "door"
    posts = set()
    for (kind, i, j), v in sorted(edges.items()):
        if v == "none": continue
        if kind == "v":
            x = px0 + (i + 1) * cw; a, b = (x, py0 + j * chh + 11.0), (x, py0 + (j + 1) * chh - 11.0)
            posts.add((i + 1, j)); posts.add((i + 1, j + 1))
        else:
            y = py0 + (j + 1) * chh; a, b = (px0 + i * cw + 11.0, y), (px0 + (i + 1) * cw - 11.0, y)
            posts.add((i, j + 1)); posts.add((i + 1, j + 1))
        L = math.hypot(b[0] - a[0], b[1] - a[1]); ops = []
        if v == "door":
            w = prng.choice((130.0, 150.0, 190.0)); s0 = prng.uniform(40.0, L - w - 40.0)
            g = max(ground(a[0] + (b[0] - a[0]) * (s0 + w * q / 4.0) / L, a[1] + (b[1] - a[1]) * (s0 + w * q / 4.0) / L) for q in range(5))
            ops = [(s0, s0 + w, ZB, g + 225.0)]
        swall("P_%s%d_%d" % (kind, i, j), f, a, b, ZB, P_H, ops, sills=False)
    for (i, j) in sorted(posts):
        if i in (0, NX) or j in (0, NY): continue
        x, y = px0 + i * cw, py0 + j * chh
        rbox("P_Post", f, (x, y, (ZB + P_H) / 2.0), (24.0, 24.0, P_H - ZB), 0.0, M_WALL); WALLS.append(((x - 1, y), (x + 1, y), 24.0))
    for i in range(NX):
        for j in range(NY):
            if (i, j) in sky_cells or (i, j) in tree_cells: continue
            rect_light(f + "/Lights", (px0 + (i + 0.5) * cw, py0 + (j + 0.5) * chh, P_H - 4), 1500.0, 900.0, 110.0, 110.0, False, 5000.0, 0.0)
    sm_trunk, sm_crown = tree_meshes()
    tz = ground(C[0], C[1]) - 10.0
    mesh_actor("Tree_Trunk", f, sm_trunk, (C[0], C[1], tz), 20.0, M_BARK, collide=False)
    mesh_actor("Tree_Crown", f, sm_crown, (C[0], C[1], tz), 20.0, M_LEAF, collide=False)
    rbox("Tree_Collider", f, (C[0], C[1], tz + 200.0), (46.0, 46.0, 400.0), 0.0, None, visible=False)
    WALLS.append(((C[0] - 1, C[1]), (C[0] + 1, C[1]), 60.0))

    # ---- H2: the second curved hallway, a half ring bulging west, windows on both walls
    f = "Hallway2"; C = OH2
    arc_wall("H2_Outer", f, C, H2_R + H2_W / 2, 90.0, 270.0, ZB, H2_H + 25, [(a, a + 6.0, 75.0, 300.0) for a in range(99, 258, 12)])
    arc_wall("H2_Inner", f, C, H2_R - H2_W / 2, 90.0, 270.0, ZB, H2_H + 25)
    arc_slab("H2_Ceiling", f, C, H2_R - H2_W / 2 - TH / 2, H2_R + H2_W / 2 + TH / 2, 90.0, 270.0, H2_H, M_CEIL)
    end_cap("H2_CapN", f, C[0], C[1] + H2_R, H2_W / 2 + TH / 2, H2_H + 25, z_h2i)
    end_cap("H2_CapS", f, C[0], C[1] - H2_R, H2_W / 2 + TH / 2, H2_H + 25, z_h2o)
    for a in range(95, 270, 9):
        p = (C[0] + H2_R * math.cos(math.radians(a)), C[1] + H2_R * math.sin(math.radians(a)))
        rect_light(f + "/Lights", (p[0], p[1], H2_H - 3), 1500.0, 1000.0, 120.0, 120.0, False)

    # ---- S: the slab hall, freestanding white slabs, sky windows all round, the exit lift at the far end
    f = "SlabHall"; C = OS
    swin = (90.0, 440.0)
    sw = [(400.0, 900.0) + swin, (1300.0, 1800.0) + swin, (2200.0, 2700.0) + swin, (3100.0, 3600.0) + swin]
    room_walls("Slab", f, C, S_SX, S_SY, 0.0, S_H, {
        "N": sw, "S": sw, "E": [(200.0, 600.0) + swin, (900.0, 1300.0) + swin],
        "W": [(150.0, 450.0) + swin, (S_SY / 2 - CW / 2, S_SY / 2 + CW / 2, ZB, z_si + LH), (1050.0, 1350.0) + swin]})
    for k, (x, y) in enumerate(((-1350.0, 300.0), (-750.0, -330.0), (-150.0, 360.0), (450.0, -280.0), (1000.0, 300.0))):
        a, b = local(C, 0.0, x, y - 260.0), local(C, 0.0, x, y + 260.0); swall("S_Slab_%d" % k, f, a, b, ZB, S_H)
    holes = [(-1450.0, -1150.0, -150.0, 150.0), (-450.0, -150.0, -150.0, 150.0), (550.0, 850.0, -150.0, 150.0)]
    roof("SlabRoof", f, C, 0.0, S_SX, S_SY, S_H, holes, M_CEIL, well=150.0)
    for x in (-1700.0, -1000.0, -300.0, 400.0, 1100.0):
        for y in (-480.0, 0.0, 480.0):
            if overlaps((x - 1, x + 1, y - 1, y + 1), holes, 120.0): continue
            p = local(C, 0.0, x, y); rect_light(f + "/Lights", (p[0], p[1], S_H - 8), 2600.0, 1200.0, 120.0, 120.0, False)
    d = ex[0]; yc = ex[1]
    swall("Core_Front", f, (d, yc - 200.0), (d, yc + 200.0), ZB, z_ex + 330.0, [(138.0, 262.0, ZB, z_ex + 220.0)])
    swall("Core_Back", f, (d + 300.0, yc - 200.0), (d + 300.0, yc + 200.0), ZB, z_ex + 330.0)
    swall("Core_L", f, (d + 10.0, yc - 190.0), (d + 290.0, yc - 190.0), ZB, z_ex + 330.0)
    swall("Core_R", f, (d + 10.0, yc + 190.0), (d + 290.0, yc + 190.0), ZB, z_ex + 330.0)
    rbox("Core_Top", f, (d + 150.0, yc, z_ex + 340.0), (320.0, 420.0, 20.0), 0.0, M_WALL)
    elevator((d - TH / 2, yc, z_ex), 180.0, False, "G")

    # ---- the four links: every exit faces the same way as the next entry, so the twins line up
    link("Link1", g_out, z_g, h1_in, z_h1i, 0.0)
    link("Link2", h1_out, z_h1o, p_in, z_pi, 180.0)
    link("Link3", p_out, z_po, h2_in, z_h2i, 180.0)
    link("Link4", h2_out, z_h2o, s_in, z_si, 0.0)

    # ---- arrival lift + player start (inside the cabin), in a white core outside the gallery's west wall
    elevator((arr[0], arr[1], z_arr), 0.0, True, "G")
    xw = OG[0] - A_SX / 2 - TH / 2
    swall("ArrCore_Back", "Gallery", (xw - 300.0, -200.0), (xw - 300.0, 200.0), ZB, z_arr + 330.0)
    swall("ArrCore_S", "Gallery", (xw - 290.0, -190.0), (xw, -190.0), ZB, z_arr + 330.0)
    swall("ArrCore_N", "Gallery", (xw - 290.0, 190.0), (xw, 190.0), ZB, z_arr + 330.0)
    rbox("ArrCore_Top", "Gallery", (xw - 150.0, 0.0, z_arr + 340.0), (320.0, 420.0, 20.0), 0.0, M_WALL)
    rbox("ArrCore_Under", "Gallery", (xw - 150.0, 0.0, ZB - 15.0), (320.0, 420.0, 30.0), 0.0, M_WALL)
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(arr[0] - 120.0, arr[1], z_arr + 100.0), unreal.Rotator(0, 0, 0))
    tag(ps, "PlayerStart", "Gameplay")

    # ---- grass: three clump sizes over every floor, kept out of walls and lift cabins
    clumps = [blade_clump("SM_GrassClump_Short", 22, 18.0, 34.0, 22.0), blade_clump("SM_GrassClump_Mid", 18, 30.0, 55.0, 22.0), blade_clump("SM_GrassClump_Tall", 12, 50.0, 85.0, 16.0)]
    lifts = [(arr, 0.0), ((d - TH / 2, yc), 180.0)]
    def blocked(x, y):
        for (lp, ly) in lifts:
            c, s = math.cos(math.radians(ly)), math.sin(math.radians(ly))
            u = (x - lp[0]) * c + (y - lp[1]) * s; v = -(x - lp[0]) * s + (y - lp[1]) * c
            if -300.0 < u < 15.0 and abs(v) < 175.0: return True
        for (p0, p1, th) in WALLS:
            if abs(x - p0[0]) > 6000 and abs(x - p1[0]) > 6000: continue
            dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L2 = dx * dx + dy * dy
            t = max(0.0, min(1.0, ((x - p0[0]) * dx + (y - p0[1]) * dy) / L2))
            if math.hypot(x - p0[0] - t * dx, y - p0[1] - t * dy) < th / 2 + 9.0: return True
        for (Cc, r, a0, a1, th) in ARCS:
            dd = math.hypot(x - Cc[0], y - Cc[1])
            if abs(dd - r) < th / 2 + 9.0:
                a = math.degrees(math.atan2(y - Cc[1], x - Cc[0]))
                if a0 - 1 <= a <= a1 + 1 or a0 - 1 <= a + 360 <= a1 + 1: return True
        return False
    holder = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0)); tag(holder, "GrassField", "Grass")
    sds = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem); lib = unreal.SubobjectDataBlueprintFunctionLibrary
    root = sds.k2_gather_subobject_data_for_instance(holder)[0]
    xforms = [[], [], []]
    for fl in FLOORS:
        if fl[0] == "rect": cx_, cy_, hx, hy = fl[1][0], fl[1][1], fl[2] / 2, fl[3] / 2
        else: cx_, cy_, hx, hy = fl[1][0], fl[1][1], fl[3], fl[3]
        for _ in range(int(4 * hx * hy / 760.0)):
            x = rng.uniform(cx_ - hx, cx_ + hx); y = rng.uniform(cy_ - hy, cy_ + hy)
            if not inside(x, y) or blocked(x, y): continue
            k = rng.choices((0, 1, 2), weights=(0.5, 0.38, 0.12))[0]
            s = rng.uniform(0.8, 1.35)
            xforms[k].append(unreal.Transform(unreal.Vector(x, y, ground(x, y) - 2.0), unreal.Rotator(rng.uniform(-4, 4), rng.uniform(-4, 4), rng.uniform(0, 360)), unreal.Vector(s, s, s * rng.uniform(0.85, 1.2))))
    for (c0, lx, ly, yw, zf) in LINK_GRASS:
        for _ in range(int(lx * ly / 520.0)):
            u, v = rng.uniform(-lx / 2 + 14, lx / 2 - 14), rng.uniform(-ly / 2 + 14, ly / 2 - 14)
            x, y = local(c0, yw, u, v)
            if blocked(x, y): continue
            k = rng.choices((0, 1, 2), weights=(0.55, 0.38, 0.07))[0]; s = rng.uniform(0.8, 1.25)
            xforms[k].append(unreal.Transform(unreal.Vector(x, y, zf - 2.0), unreal.Rotator(rng.uniform(-4, 4), rng.uniform(-4, 4), rng.uniform(0, 360)), unreal.Vector(s, s, s)))
    for k, sm in enumerate(clumps):
        p = unreal.AddNewSubobjectParams(parent_handle=root, new_class=unreal.HierarchicalInstancedStaticMeshComponent, blueprint_context=None)
        h, fail = sds.add_new_subobject(p)
        comp = lib.get_associated_object(lib.get_data(h))
        comp.set_editor_property("static_mesh", sm); comp.set_material(0, M_GRASS)
        comp.set_collision_profile_name("NoCollision")
        comp.set_editor_property("cast_shadow", False)                     # grass shadows were most of the lag
        comp.set_editor_property("world_position_offset_disable_distance", 2500)
        comp.set_editor_property("instance_start_cull_distance", 4500); comp.set_editor_property("instance_end_cull_distance", 6000)
        comp.add_instances(xforms[k], False, True)
    print("grass instances:", [len(x) for x in xforms])

    # ---- sky: the planet's surface sits ALTITUDE_KM below, clouds fill the air beneath and around the wings.
    #      A lower sun from the south-east so it pours in through the south and east windows.
    sun = eas.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 3000), unreal.Rotator(0, -30, 128))
    sc = sun.light_component; sc.set_editor_property("intensity", 12000.0); sc.set_editor_property("atmosphere_sun_light", True)
    sc.set_editor_property("use_temperature", True); sc.set_editor_property("temperature", 5600.0); sc.set_editor_property("cast_shadows", True)
    sc.set_editor_property("volumetric_scattering_intensity", 2.0); sc.set_editor_property("cast_cloud_shadows", False)
    tag(sun, "Sun", "Sky")
    atm = eas.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, -ALTITUDE_KM * 100000.0)); tag(atm, "SkyAtmosphere", "Sky")
    atm.get_component_by_class(unreal.SkyAtmosphereComponent).set_editor_property("transform_mode", unreal.SkyAtmosphereTransformMode.PLANET_TOP_AT_COMPONENT_TRANSFORM)
    cl = eas.spawn_actor_from_class(unreal.VolumetricCloud, unreal.Vector(0, 0, 0)); tag(cl, "Clouds", "Sky")
    cc = cl.get_component_by_class(unreal.VolumetricCloudComponent)
    cc.set_editor_property("layer_bottom_altitude", 2.0); cc.set_editor_property("layer_height", 4.0)
    sky = eas.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 500)); skc = sky.light_component
    skc.set_editor_property("real_time_capture", True); skc.set_editor_property("intensity", 1.0); skc.set_mobility(unreal.ComponentMobility.MOVABLE)
    skc.set_editor_property("lower_hemisphere_is_black", False); tag(sky, "SkyLight", "Sky")
    fog = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0)); fc = fog.component
    fc.set_editor_property("fog_density", 0.004); fc.set_editor_property("fog_height_falloff", 0.2); fc.set_editor_property("fog_max_opacity", 0.4)
    fc.set_editor_property("enable_volumetric_fog", True); fc.set_editor_property("volumetric_fog_extinction_scale", 10.0)
    fc.set_editor_property("volumetric_fog_distance", 6000.0); fc.set_editor_property("volumetric_fog_scattering_distribution", 0.6)
    tag(fog, "Haze", "Sky")
    ppv = eas.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0)); ppv.set_editor_property("unbound", True)
    st = ppv.settings
    for k, val in (("auto_exposure_bias", 0.3), ("indirect_lighting_intensity", 1.2)):
        st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)
    ppv.set_editor_property("settings", st); tag(ppv, "PostProcess", "Sky")
    # nothing farther than 300 m is ever drawn: only the wing you are in renders
    culled = 0
    for a in eas.get_all_level_actors():
        if not a.actor_has_tag("Gen") or a.get_folder_path() in ("Sky",): continue
        for c in a.get_components_by_class(unreal.PrimitiveComponent):
            if isinstance(c, unreal.HierarchicalInstancedStaticMeshComponent): continue
            c.set_editor_property("ld_max_draw_distance", 30000.0); culled += 1
        for c in a.get_components_by_class(unreal.LightComponent):
            c.set_editor_property("max_draw_distance", 30000.0)
    gm = unreal.load_asset("/Game/FirstPerson/Blueprints/BP_FirstPersonGameMode").generated_class()
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_world_settings().set_editor_property("default_game_mode", gm)
    les.save_current_level()
    print("Grassrooms built: %d straight walls, %d curved walls, %d culled parts, arrival z %.0f, exit z %.0f" % (len(WALLS), len(ARCS), culled, z_arr, z_ex))

build()