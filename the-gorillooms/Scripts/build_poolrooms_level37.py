"""Level 37 (the Poolrooms) generator for TheGorillooms.

Run inside the Unreal Editor (Python) after Scripts/build_pool_meshes.py. Rebuilds the level every time.
Rooms come from a random split of a cell grid. Doorways are arches; tall halls get barrel vaults
with a skylight slot; big pools get ladders, one gets a spiral water slide with a stair tower.
Deep pools are real water volumes, so the player swims in them.
"""
import unreal, random, math
from collections import deque

LEVEL_PATH = "/Game/Gorillooms/Maps/L_Level37"
SEED = 3707
N = 12
CELL = 480.0
T = 20.0
WATER_Z = -15.0
AMBIENCE_WAV = r"C:\Users\gusse\AppData\Local\Temp\claude\s\768097428601\scratchpad\audio\SW_PoolAmbience.wav"

eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
eal = unreal.EditorAssetLibrary
at = unreal.AssetToolsHelpers.get_asset_tools()
CUBE = unreal.load_asset("/Engine/BasicShapes/Cube")
def PM(n): return unreal.load_asset("/Game/Gorillooms/Materials/Pool/" + n)
def MESH(n): return unreal.load_asset("/Game/Gorillooms/Meshes/Pool/" + n)


def open_fresh_level():
    if eal.does_asset_exist(LEVEL_PATH):
        les.load_level(LEVEL_PATH)
        for a in eas.get_all_level_actors():
            if a.actor_has_tag("Gen"): a.destroy_actor()
    else:
        les.new_level(LEVEL_PATH, False)


def tagit(a, name, folder):
    a.set_actor_label(name); a.set_folder_path(folder); a.tags = ["Gen"]
    return a


def box(name, folder, lo, hi, mat, collide=True):
    """Axis-aligned box from corner lo to corner hi (cm)."""
    lo, hi = [min(lo[k], hi[k]) for k in range(3)], [max(lo[k], hi[k]) for k in range(3)]
    c = [(lo[k] + hi[k]) / 2.0 for k in range(3)]; s = [hi[k] - lo[k] for k in range(3)]
    if min(s) <= 0.01: return None
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*c), unreal.Rotator(0, 0, 0))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(CUBE); m.set_material(0, mat)
    a.set_actor_scale3d(unreal.Vector(s[0] / 100.0, s[1] / 100.0, s[2] / 100.0))
    if not collide:
        m.set_collision_profile_name("NoCollision"); m.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    return tagit(a, name, folder)


def mesh(name, folder, sm, loc, yaw=0.0, scale=(1, 1, 1), mats=None, shadows=True):
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(sm)
    for i, mt in enumerate(mats or []): m.set_material(i, mt)
    m.set_cast_shadow(shadows)
    a.set_actor_scale3d(unreal.Vector(*scale))
    return tagit(a, name, folder)


NO_LAMPS = True       # Dream-Pools look: no visible or hidden fixtures, only sunlight through skylight slots


def rect_light(folder, loc, lumens, radius, w, h, kelvin, shadows, pitch=-90.0, yaw=0.0):
    if NO_LAMPS: return None
    L = eas.spawn_actor_from_class(unreal.RectLight, unreal.Vector(*loc), unreal.Rotator(0, pitch, yaw))
    c = L.rect_light_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS)
    c.set_editor_property("intensity", lumens)
    c.set_editor_property("attenuation_radius", radius)
    c.set_editor_property("source_width", w); c.set_editor_property("source_height", h)
    c.set_editor_property("barn_door_angle", 60.0)
    c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", kelvin)
    c.set_editor_property("cast_shadows", shadows)       # few shadow casters keeps Virtual Shadow Maps within budget
    L.set_folder_path(folder); L.tags = ["Gen"]
    return L


def volume(cls, name, lo, hi):
    """A brush volume (water, post process) shaped like the box lo..hi."""
    dm = unreal.DynamicMesh()
    s = [hi[k] - lo[k] for k in range(3)]
    unreal.GeometryScript_Primitives.append_box(dm, unreal.GeometryScriptPrimitiveOptions(), unreal.Transform(), s[0], s[1], s[2], 0, 0, 0, unreal.GeometryScriptPrimitiveOriginMode.BASE)
    o = unreal.GeometryScriptCreateNewVolumeFromMeshOptions(); o.set_editor_property("volume_type", cls)
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    xf = unreal.Transform(unreal.Vector((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]), unreal.Rotator(0, 0, 0), unreal.Vector(1, 1, 1))
    res = unreal.GeometryScript_NewAssetUtils.create_new_volume_from_mesh(dm, world, xf, name, o)
    v = res[0] if isinstance(res, tuple) else res
    return tagit(v, name, "Water")


def partition(rng):
    rooms = []
    def split(x0, y0, x1, y1):
        w, d = x1 - x0, y1 - y0
        big_ok = w <= 6 and d <= 6 and w * d >= 16 and rng.random() < 0.35
        if (w >= 6 or d >= 6 or (max(w, d) >= 5 and rng.random() < 0.5)) and not big_ok:
            if w >= d:
                k = rng.randint(x0 + 2, x1 - 2) if w < 6 else rng.randint(x0 + 3, x1 - 3); split(x0, y0, k, y1); split(k, y0, x1, y1)
            else:
                k = rng.randint(y0 + 2, y1 - 2) if d < 6 else rng.randint(y0 + 3, y1 - 3); split(x0, y0, x1, k); split(x0, k, x1, y1)
        else:
            rooms.append([x0, y0, x1, y1])
    split(0, 0, N, N)
    return rooms


def cx(i): return i * CELL


def build_level():
    rng = random.Random(SEED)
    open_fresh_level()
    tile, inside, water, lightm = PM("M_PoolTile"), PM("M_PoolTileInside"), PM("M_PoolWaterClear"), PM("M_PoolLightPanel")
    chrome, glass, steel, sky = PM("M_Chrome"), PM("M_Fiberglass"), PM("M_SteelGrey"), PM("M_SkylightWarm")
    lightm = PM("M_PoolLightWarm"); plaster = PM("M_PoolPlaster")
    rooms = partition(rng)
    rid = [[0] * N for _ in range(N)]
    info = []
    for r, (x0, y0, x1, y1) in enumerate(rooms):
        for i in range(x0, x1):
            for j in range(y0, y1): rid[i][j] = r
        w, d = x1 - x0, y1 - y0
        h = rng.choice([380, 460, 600, 760, 760]) if w * d >= 9 else rng.choice([340, 380])
        kind, depth = "dry", 0
        if w >= 3 and d >= 3 and rng.random() < 0.9: kind, depth = "pool", rng.choice([60, 120, 150, 180, 180])
        elif rng.random() < 0.35: kind, depth = "flooded", 30
        span = min(w, d)
        vault = h >= 460 and 2 <= span <= 6
        rise = span * CELL * 0.3 if vault else 0.0
        info.append(dict(rect=(x0, y0, x1, y1), h=h, kind=kind, depth=depth, vault=vault, rise=rise))
    # the slide room needs headroom above its landing; only two halls keep a barrel vault, never one with
    # columns (a flat ceiling meets the column tops, a vault would leave them stopping short)
    big0 = max((R for R in info if R["kind"] == "pool"), key=lambda R: (R["rect"][2] - R["rect"][0]) * (R["rect"][3] - R["rect"][1]), default=None)
    if big0 is not None and big0["h"] < 600: big0["h"] = 600
    def has_columns(R): return R["h"] >= 600 and R["rect"][2] - R["rect"][0] >= 3 and R["rect"][3] - R["rect"][1] >= 3
    keep = sorted((R for R in info if R["vault"] and not has_columns(R) and R is not big0), key=lambda R: -(R["rect"][2] - R["rect"][0]) * (R["rect"][3] - R["rect"][1]))[:2]
    for R in info:
        if R["vault"] and not any(R is K for K in keep): R["vault"], R["rise"] = False, 0.0

    def floor_top(i, j):
        R = info[rid[i][j]]; x0, y0, x1, y1 = R["rect"]
        if R["kind"] == "flooded": return -R["depth"]
        if R["kind"] == "pool" and x0 < i < x1 - 1 and y0 < j < y1 - 1: return -R["depth"]
        return 0.0

    # doorways first (other features keep clear of them)
    pairs = {}
    for i in range(N):
        for j in range(N):
            for (a, b, axis) in ((i + 1, j, "v"), (i, j + 1, "h")):
                if a < N and b < N and rid[a][b] != rid[i][j]:
                    pairs.setdefault(tuple(sorted((rid[i][j], rid[a][b]))), []).append((i, j, axis))
    doors = set()
    for key, edges in pairs.items():
        for e in rng.sample(edges, 2 if len(edges) >= 5 else 1): doors.add(e)
    door_cells = set()
    for (i, j, axis) in doors:
        door_cells.add((i, j)); door_cells.add((i + 1, j) if axis == "v" else (i, j + 1))

    # floors: one solid block per cell; dry blocks form the tiled sides of the pools
    for i in range(N):
        for j in range(N):
            top = floor_top(i, j)
            box("Floor_%d_%d" % (i, j), "Level/Floor", (cx(i) - CELL / 2, cx(j) - CELL / 2, -260), (cx(i) + CELL / 2, cx(j) + CELL / 2, top), inside if top < 0 else tile)

    lights = shadowed = 0; ppos = []; slide_done = False; ladders = 0; slide_line = []
    biggest = max((R for R in info if R["kind"] == "pool"), key=lambda R: (R["rect"][2] - R["rect"][0]) * (R["rect"][3] - R["rect"][1]), default=None)
    for r, R in enumerate(info):
        x0, y0, x1, y1 = R["rect"]; h = R["h"]; w, d = x1 - x0, y1 - y0
        X0, Y0, X1, Y1 = cx(x0) - CELL / 2, cx(y0) - CELL / 2, cx(x1) - CELL / 2, cx(y1) - CELL / 2
        f = "Rooms/Room_%02d" % r
        # ---- ceiling: barrel vault with a daylight slot, or flat tiles with panels
        if R["vault"]:
            along_y = w <= d                       # the vault spans the short side
            span = w if along_y else d
            sm = MESH("SM_Vault_%d" % span)
            if along_y:
                for j in range(y0, y1): mesh("Vault_%d" % j, f, sm, ((X0 + X1) / 2, cx(j), h), 90.0, mats=[tile])
                slot = ((X0 + X1) / 2 - 60, Y0, (X0 + X1) / 2 + 60, Y1)
            else:
                for i in range(x0, x1): mesh("Vault_%d" % i, f, sm, (cx(i), (Y0 + Y1) / 2, h), 0.0, mats=[tile])
                slot = (X0, (Y0 + Y1) / 2 - 60, X1, (Y0 + Y1) / 2 + 60)
            top = h + R["rise"] + 25
            # open to the sky: the sun itself comes through the crown slot
            box("SkylightWellA", f, (slot[0] - 20, slot[1], top - 30), (slot[0], slot[3], top + 40), tile)
            box("SkylightWellB", f, (slot[2], slot[1], top - 30), (slot[2] + 20, slot[3], top + 40), tile) if along_y else \
                box("SkylightWellB", f, (slot[0], slot[3], top - 30), (slot[2], slot[3] + 20, top + 40), tile)
            n = (d if along_y else w)
            for k in range(n):
                p = ((X0 + X1) / 2, cx(y0 + k), top) if along_y else (cx(x0 + k), (Y0 + Y1) / 2, top)
                sh = k % 2 == 0
                # pitched down, the source width runs along world Y and its height along world X: match the slot
                rect_light(f + "/Lights", p, 9000.0 * (h + R["rise"]) / 760.0, (h + R["rise"]) * 2.2, 480.0 if along_y else 90.0, 90.0 if along_y else 480.0, 5000.0, sh)
                lights += 1; shadowed += sh
            # the lower vault faces down, away from the crown light: a tiled cornice at the spring hides a cove uplight
            for side in (0, 1):
                if along_y:
                    wx = X0 + T / 2 if side == 0 else X1 - T / 2; s = 1 if side == 0 else -1
                    box("Cornice_%d" % side, f, (wx - s * 2, Y0 + T / 2, h - 28), (wx + s * 30, Y1 - T / 2, h + 2), tile)
                    rect_light(f + "/Lights", (wx + s * 16, (Y0 + Y1) / 2, h + 4), 1800.0 * n, R["rise"] * 2.5 + 300, (Y1 - Y0) - 60, 12.0, 3700.0, False, 90.0, 0.0)
                else:
                    wy = Y0 + T / 2 if side == 0 else Y1 - T / 2; s = 1 if side == 0 else -1
                    box("Cornice_%d" % side, f, (X0 + T / 2, wy - s * 2, h - 28), (X1 - T / 2, wy + s * 30, h + 2), tile)
                    rect_light(f + "/Lights", ((X0 + X1) / 2, wy + s * 16, h + 4), 1800.0 * n, R["rise"] * 2.5 + 300, (X1 - X0) - 60, 12.0, 3700.0, False, 90.0, 90.0)
                lights += 1
        else:
            # flat tiled ceiling with one long open skylight slot down the room's long axis (no lamps)
            sw = 360.0 if min(w, d) >= 3 else 230.0
            m_ = 150.0
            if w >= d:
                cy = (Y0 + Y1) / 2; sl = (X0 + m_, cy - sw / 2, X1 - m_, cy + sw / 2)
            else:
                cxm = (X0 + X1) / 2; sl = (cxm - sw / 2, Y0 + m_, cxm + sw / 2, Y1 - m_)
            for k_, (lo_, hi_) in enumerate((((X0, Y0), (X1, sl[1])), ((X0, sl[3]), (X1, Y1)), ((X0, sl[1]), (sl[0], sl[3])), ((sl[2], sl[1]), (X1, sl[3])))):
                box("Ceiling_%d" % k_, f, (lo_[0], lo_[1], h), (hi_[0], hi_[1], h + 20), plaster)
            R["slot"] = sl
            for k_, (lo_, hi_) in enumerate((((sl[0], sl[1] - 20), (sl[2], sl[1])), ((sl[0], sl[3]), (sl[2], sl[3] + 20)), ((sl[0] - 20, sl[1]), (sl[0], sl[3])), ((sl[2], sl[1]), (sl[2] + 20, sl[3])))):
                box("SlotWell_%d" % k_, f, (lo_[0], lo_[1], h + 20), (hi_[0], hi_[1], h + 90), tile)
        # ---- water
        if R["kind"] == "pool":
            px0, py0, px1, py1 = cx(x0 + 1) - CELL / 2, cx(y0 + 1) - CELL / 2, cx(x1 - 1) - CELL / 2, cx(y1 - 1) - CELL / 2
            box("Water", f, (px0, py0, WATER_Z - 1), (px1, py1, WATER_Z), water, collide=False)
            for (a0, a1, b, along_x) in ((px0, px1, py0, True), (px0, px1, py1, True), (py0, py1, px0, False), (py0, py1, px1, False)):
                c = ((a0 + a1) / 2, b, -5.0) if along_x else (b, (a0 + a1) / 2, -5.0)
                cp = mesh("Coping", f, MESH("SM_Rod"), c, 0.0 if along_x else 90.0, ((a1 - a0 + 18.0) / 100.0, 1.0, 1.0), [tile], shadows=False)
                cp.static_mesh_component.set_collision_profile_name("NoCollision")
            if R["depth"] >= 120:                               # deep enough to swim
                wv = volume(unreal.PhysicsVolume, "SwimVolume_%02d" % r, (px0, py0, -R["depth"] - 5), (px1, py1, WATER_Z))
                wv.set_editor_property("water_volume", True); wv.set_editor_property("fluid_friction", 0.35)
                uv = volume(unreal.PostProcessVolume, "Underwater_%02d" % r, (px0, py0, -R["depth"] - 5), (px1, py1, WATER_Z - 25))   # well under the surface, so a camera bobbing at the waterline never flickers in and out
                st = uv.settings
                for k, val in (("scene_color_tint", unreal.LinearColor(0.5, 0.85, 0.9, 1)), ("bloom_intensity", 1.2), ("vignette_intensity", 0.7)):
                    st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)
                uv.set_editor_property("settings", st); uv.set_editor_property("priority", 5.0); uv.set_editor_property("blend_radius", 30.0)
            if R["depth"] > 45 and R["depth"] < 150:            # wide steps down at one end
                nst = int(R["depth"] // 30) - 1
                for k in range(nst):
                    box("Step_%d" % k, f, (px0 + k * 45, py0 + CELL * 0.25, -260), (px0 + (k + 1) * 45, py0 + CELL * 0.75, -30 * (k + 1)), inside)
            if R["depth"] >= 120:                               # chrome ladders on the long sides
                # the ladder mesh hangs on its local -x side, so it faces into the pool: -90 on the py0 wall, +90 on py1
                for (lx, ly, yaw, s) in (((px0 + px1) / 2 + 120, py0, -90.0, 1.0), ((px0 + px1) / 2 - 120, py1, 90.0, -1.0)):
                    lad = mesh("PoolLadder", f, MESH("SM_PoolLadder"), (lx, ly, 0.0), yaw, mats=[chrome]); ladders += 1
                    lad.static_mesh_component.set_collision_profile_name("NoCollision")      # rails are narrower than the player; the hidden steps do the work
                    # invisible climb steps behind the rungs: swimming movement steps up anything under 45 cm,
                    # so a 30 cm staircase lets a floating player push forward on the ladder and come out onto the deck
                    nk = int(R["depth"] // 30)
                    for k in range(1, nk + 1):
                        out = 22.0 + 20.0 * k
                        st = box("LadderStep_%d" % k, f, (lx - 45, ly, -R["depth"]), (lx + 45, ly + s * out, -30.0 * k), inside)
                        if st: st.set_actor_hidden_in_game(True); st.static_mesh_component.set_cast_shadow(False); st.static_mesh_component.set_visibility(False)
                    # swimming movement won't climb stairs, so the ladder column is a non-water volume: you walk up the steps
                    dy0, dy1 = sorted((ly, ly + s * (42.0 + 20.0 * nk + 40.0)))
                    dv = volume(unreal.PhysicsVolume, "LadderDry", (lx - 45, dy0, -R["depth"] - 5), (lx + 45, dy1, WATER_Z + 60))
                    dv.set_editor_property("water_volume", False); dv.set_editor_property("priority", 10.0)
            if R is biggest and not slide_done and (px1 - px0) >= 900 and (py1 - py0) >= 900:
                slide_line = build_slide(f, px0, py0, px1, py1, door_cells, (x0, y0, x1, y1), glass, steel, chrome, tile, h); slide_done = True
        elif R["kind"] == "flooded":
            box("Water", f, (X0, Y0, -9), (X1, Y1, -8), water, collide=False)
        # ---- round columns in the tall halls
        if h >= 600 and w >= 3 and d >= 3:
            for i in range(x0 + 1, x1):
                for j in range(y0 + 1, y1):
                    sl_ = R.get("slot"); in_slot = sl_ is not None and sl_[0] - 60 < cx(i) - CELL / 2 < sl_[2] + 60 and sl_[1] - 60 < cx(j) - CELL / 2 < sl_[3] + 60
                    if not in_slot and (i + j) % 2 == 0 and all(math.hypot(cx(i) - CELL / 2 - sx_, cx(j) - CELL / 2 - sy_) > 210.0 for sx_, sy_ in slide_line):
                        mesh("Column_%d_%d" % (i, j), f, MESH("SM_Cyl32"), (cx(i) - CELL / 2, cx(j) - CELL / 2, -260), 0.0, (0.64, 0.64, (h + 260) / 100.0), mats=[tile])
                        ppos.append((i, j))

    # ---- rounded corners: a quarter-round cove where every wall meets the floor and the (flat) ceiling
    ncove = [0]
    def coves(c, x, y, yaw, door, arch_h, op=240.0):
        R = info[rid[c[0]][c[1]]]; ft = floor_top(*c)
        if not door and ft > -40:
            mesh("Cove", "Walls/Coves", MESH("SM_Cove"), (x, y, ft), yaw, mats=[tile], shadows=False); ncove[0] += 1
        elif door and ft > -40:                           # two short coves either side, ending at the arch jambs
            piece = (CELL - op) / 2.0 + 2.0
            ax, ay = (0.0, 1.0) if abs(abs(yaw) - 90.0) < 1.0 else (1.0, 0.0)
            for sg in (-1.0, 1.0):
                o = sg * (op / 2.0 + piece / 2.0 - 1.0)
                mesh("CoveDoor", "Walls/Coves", MESH("SM_Cove"), (x + ax * o, y + ay * o, ft), yaw, (piece / 480.0, 1.0, 1.0), [tile], shadows=False); ncove[0] += 1
        if not R["vault"] and (not door or R["h"] - 55 >= arch_h):
            cv = mesh("CoveTop", "Walls/Coves", MESH("SM_CoveTop"), (x, y, R["h"]), yaw, mats=[tile], shadows=False); ncove[0] += 1
            cv.static_mesh_component.set_collision_profile_name("NoCollision")
    windows = 0
    for R in info:
        x0, y0, x1, y1 = R["rect"]
        X0, Y0, X1, Y1 = cx(x0) - CELL / 2 + T / 2, cx(y0) - CELL / 2 + T / 2, cx(x1) - CELL / 2 - T / 2, cx(y1) - CELL / 2 - T / 2
        for (px_, py_, yw_, cell) in ((X0, Y0, 0.0, (x0, y0)), (X1, Y0, 90.0, (x1 - 1, y0)), (X1, Y1, 180.0, (x1 - 1, y1 - 1)), (X0, Y1, 270.0, (x0, y1 - 1))):
            if cell in door_cells and R["h"] >= 460: continue          # a grand arch reaches this corner
            fz = floor_top(*cell)
            mesh("CornerFillet", "Walls/Coves", MESH("SM_CornerFillet"), (px_, py_, fz - 10.0), yw_, (1.0, 1.0, (R["h"] - fz + 10.0) / 100.0), [tile])

    # ---- walls between rooms: an arch (round or triangular) per doorway, tiled wall elsewhere, some with triangle windows
    for key, edges in pairs.items():
        A, B = info[key[0]], info[key[1]]
        top = max(A["h"] + A["rise"], B["h"] + B["rise"]) + 30
        grand = min(A["h"], B["h"]) >= 460
        arch_h = 440.0 if grand else 400.0
        tall = min(A["h"], B["h"]) >= 440
        for (i, j, axis) in edges:
            nm = "Wall_%d_%d_%s" % (i, j, axis)
            tri = False                                      # round arches only
            amesh = MESH(("SM_GrandTriArchWall" if tri else "SM_GrandArchWall") if grand else ("SM_TriArchWall" if tri else "SM_ArchWall"))
            win = False
            wmesh = MESH("SM_TriWindowWall2" if (i + j) % 2 else "SM_TriWindowWall")
            cells2 = ((i, j), (i + 1, j)) if axis == "v" else ((i, j), (i, j + 1))
            if axis == "v":
                x = cx(i) + CELL / 2
                for (ci, sgn) in ((cells2[0], -1), (cells2[1], 1)): coves(ci, x + sgn * T / 2, cx(j), 90.0 if sgn < 0 else -90.0, (i, j, axis) in doors, arch_h, 400.0 if grand else 240.0)
            else:
                y = cx(j) + CELL / 2
                for (ci, sgn) in ((cells2[0], -1), (cells2[1], 1)): coves(ci, cx(i), y + sgn * T / 2, 180.0 if sgn < 0 else 0.0, (i, j, axis) in doors, arch_h, 400.0 if grand else 240.0)
            if win:
                if axis == "v":
                    x = cx(i) + CELL / 2
                    mesh(nm, "Walls", wmesh, (x, cx(j), 0.0), 0.0, mats=[tile])
                    box(nm + "_above", "Walls", (x - T / 2, cx(j) - CELL / 2 - T / 2, 440.0), (x + T / 2, cx(j) + CELL / 2 + T / 2, top), tile)
                    box(nm + "_below", "Walls", (x - T / 2, cx(j) - CELL / 2 - T / 2, -40), (x + T / 2, cx(j) + CELL / 2 + T / 2, 0), tile)
                else:
                    y = cx(j) + CELL / 2
                    mesh(nm, "Walls", wmesh, (cx(i), y, 0.0), 90.0, mats=[tile])
                    box(nm + "_above", "Walls", (cx(i) - CELL / 2 - T / 2, y - T / 2, 440.0), (cx(i) + CELL / 2 + T / 2, y + T / 2, top), tile)
                    box(nm + "_below", "Walls", (cx(i) - CELL / 2 - T / 2, y - T / 2, -40), (cx(i) + CELL / 2 + T / 2, y + T / 2, 0), tile)
                windows += 1
                continue
            if axis == "v":
                x = cx(i) + CELL / 2; ya, yb = cx(j) - CELL / 2 - T / 2, cx(j) + CELL / 2 + T / 2
                if (i, j, axis) in doors:
                    mesh(nm, "Walls", amesh, (x, cx(j), 0.0), 0.0, mats=[tile])
                    box(nm + "_above", "Walls", (x - T / 2, cx(j) - CELL / 2, arch_h), (x + T / 2, cx(j) + CELL / 2, top), tile)
                    box(nm + "_below", "Walls", (x - T / 2, cx(j) - CELL / 2 + 1, -40), (x + T / 2, cx(j) + CELL / 2 - 1, 0), tile)
                else:
                    box(nm, "Walls", (x - T / 2, ya, -40), (x + T / 2, yb, top), tile)
            else:
                y = cx(j) + CELL / 2; xa, xb = cx(i) - CELL / 2 - T / 2, cx(i) + CELL / 2 + T / 2
                if (i, j, axis) in doors:
                    mesh(nm, "Walls", amesh, (cx(i), y, 0.0), 90.0, mats=[tile])
                    box(nm + "_above", "Walls", (cx(i) - CELL / 2, y - T / 2, arch_h), (cx(i) + CELL / 2, y + T / 2, top), tile)
                    box(nm + "_below", "Walls", (cx(i) - CELL / 2 + 1, y - T / 2, -40), (cx(i) + CELL / 2 - 1, y + T / 2, 0), tile)
                else:
                    box(nm, "Walls", (xa, y - T / 2, -40), (xb, y + T / 2, top), tile)
    lo, hi = -CELL / 2, N * CELL - CELL / 2; top = max(R["h"] + R["rise"] for R in info) + 80

    # ---- start and exit: exit on the outer wall, as far as possible through the doorways
    def nbrs(i, j):
        for (a, b, axis, ei, ej) in ((i + 1, j, "v", i, j), (i - 1, j, "v", i - 1, j), (i, j + 1, "h", i, j), (i, j - 1, "h", i, j - 1)):
            if 0 <= a < N and 0 <= b < N and (rid[a][b] == rid[i][j] or (ei, ej, axis) in doors): yield (a, b)
    start = (0, 0)
    dist = {start: 0}; q = deque([start])
    while q:
        c = q.popleft()
        for nb in nbrs(*c):
            if nb not in dist: dist[nb] = dist[c] + 1; q.append(nb)
    edge = [c for c in dist if (c[0] in (0, N - 1) or c[1] in (0, N - 1)) and floor_top(*c) == 0.0 and c not in ppos and c != start]
    ex = max(edge, key=lambda c: dist[c]); i, j = ex
    if i == N - 1:   eloc, eyaw = (hi, cx(j), 0), 180
    elif j == N - 1: eloc, eyaw = (cx(i), hi, 0), -90
    elif i == 0:     eloc, eyaw = (lo, cx(j), 0), 0
    else:            eloc, eyaw = (cx(i), lo, 0), 90
    holes = {"W": [cx(start[1])], "E": [], "S": [], "N": []}         # elevator doorways in the outer walls
    holes[{180: "E", -90: "N", 0: "W", 90: "S"}[eyaw]].append(eloc[1] if eyaw in (0, 180) else eloc[0])
    def outer(nm, axis, fixed, a0, a1, hs):
        cuts = sorted(hs); p = a0
        for k, hc in enumerate(cuts + [None]):
            e = a1 if hc is None else hc - 62
            lo3 = (fixed - T, p, -260) if axis == "v" else (p, fixed - T, -260)
            hi3 = (fixed, e, top) if axis == "v" else (e, fixed, top)
            if fixed > 0: lo3, hi3 = ((fixed, p, -260), (fixed + T, e, top)) if axis == "v" else ((p, fixed, -260), (e, fixed + T, top))
            box("%s_%d" % (nm, k), "Walls", lo3, hi3, tile)
            if hc is not None:
                l2 = (lo3[0], hc - 62, 220) if axis == "v" else (hc - 62, lo3[1], 220)
                h2 = (hi3[0], hc + 62, top) if axis == "v" else (hc + 62, hi3[1], top)
                box("%s_lintel_%d" % (nm, k), "Walls", l2, h2, tile)
                p = hc + 62
    outer("Outer_W", "v", lo, lo - T, hi + T, holes["W"]); outer("Outer_E", "v", hi, lo - T, hi + T, holes["E"])
    outer("Outer_S", "h", lo, lo, hi, holes["S"]); outer("Outer_N", "h", hi, lo, hi, holes["N"])
    hole_xy = [(lo, cx(start[1])), (eloc[0], eloc[1])]
    for k in range(N):
        for (c, x, y, yaw) in (((0, k), lo, cx(k), -90.0), ((N - 1, k), hi, cx(k), 90.0), ((k, 0), cx(k), lo, 0.0), ((k, N - 1), cx(k), hi, 180.0)):
            coves(c, x, y, yaw, any(math.hypot(x - hx, y - hy) < 200.0 for hx, hy in hole_xy), 230.0, 130.0)
    # ---- exit: a lazy river winds out from the exit doorway to the exit elevator. Chest-deep water you wade
    # through with your eyes just above it, under arches whose doorways are half drowned.
    RL = 3400.0; rf = "LazyRiver"
    ang = (eyaw + 180) % 360                              # heading out of the building through the exit wall
    ca, sa = round(math.cos(math.radians(ang))), round(math.sin(math.radians(ang)))
    ox_ = eloc[0] + ca * T; oy_ = eloc[1] + sa * T        # river origin: the outer face of the exit wall
    def RW(x, y): return (ox_ + x * ca - y * sa, oy_ + x * sa + y * ca)
    def RBOX(name, lo3, hi3, mat, collide=True):
        a_, b_ = RW(lo3[0], lo3[1]), RW(hi3[0], hi3[1])
        return box(name, rf, (a_[0], a_[1], lo3[2]), (b_[0], b_[1], hi3[2]), mat, collide)
    for nm, sm_, mt in (("River_WallS", "SM_River_WallS", tile), ("River_WallN", "SM_River_WallN", tile), ("River_Floor", "SM_River_Floor", inside),
                        ("River_Ceiling", "SM_River_Ceiling", plaster), ("River_Coves", "SM_River_Coves", inside), ("River_Water", "SM_River_Water", water),
                        ("River_Panes", "SM_River_Panes", PM("M_WindowGlow"))):
        a_ = mesh(nm, rf, MESH(sm_), (ox_, oy_, 0.0), float(ang), mats=[mt], shadows=nm not in ("River_Water", "River_Panes"))
        if nm in ("River_Water", "River_Panes"): a_.static_mesh_component.set_collision_profile_name("NoCollision")
    blk = mesh("River_WindowBlocker", rf, MESH("SM_River_WallS_Solid"), (ox_, oy_, 0.0), float(ang), mats=[tile], shadows=False)
    blk.set_actor_hidden_in_game(True); blk.static_mesh_component.set_visibility(False)
    # two arches across the river, square to the channel
    for k_, s_ in enumerate((0.36, 0.68)):
        px_ = RL * s_; py_ = -820.0 * math.sin(2 * math.pi * s_) * math.sin(math.pi * s_) ** 2
        ds = 0.001; qx_ = RL * (s_ + ds); qy_ = -820.0 * math.sin(2 * math.pi * (s_ + ds)) * math.sin(math.pi * (s_ + ds)) ** 2
        tyaw = math.degrees(math.atan2(qy_ - py_, qx_ - px_))
        w_ = RW(px_, py_)
        mesh("River_Arch_%d" % k_, rf, MESH("SM_RiverArch"), (w_[0], w_[1], -140.0), float(ang) + tyaw, mats=[tile])
    # steps down into the river at the start, and up out of it to the elevator at the end
    RBOX("River_StartLanding", (0.0, -215.0, -200.0), (70.0, 215.0, 0.0), tile)
    for k_ in range(1, 4):
        RBOX("River_StepIn_%d" % k_, (70.0 + 45.0 * (k_ - 1), -190.0, -200.0), (70.0 + 45.0 * k_, 190.0, -35.0 * k_), inside)
        RBOX("River_StepOut_%d" % k_, (RL - 90.0 - 45.0 * k_, -190.0, -200.0), (RL - 90.0 - 45.0 * (k_ - 1), 190.0, -35.0 * k_), inside)
    RBOX("River_EndLanding", (RL - 90.0, -215.0, -200.0), (RL + 2.0, 215.0, 0.0), tile)
    RBOX("River_Cap_A", (RL, -215.0, -200.0), (RL + T, -62.0, 455.0), tile)
    RBOX("River_Cap_B", (RL, 62.0, -200.0), (RL + T, 215.0, 455.0), tile)
    RBOX("River_Cap_Lintel", (RL, -62.0, 220.0), (RL + T, 62.0, 455.0), tile)
    # the glowing white shell outside its portholes (casts no shadow, so the sun still gets in)
    for nm, lo3, hi3 in (("RShell_S", (-200.0, -1900.0, -700.0), (RL + 600.0, -1800.0, 1800.0)), ("RShell_N", (-200.0, 1800.0, -700.0), (RL + 600.0, 1900.0, 1800.0)),
                         ("RShell_E", (RL + 600.0, -1900.0, -700.0), (RL + 700.0, 1900.0, 1800.0)), ("RShell_Floor", (-200.0, -1800.0, -800.0), (RL + 600.0, 1800.0, -700.0)),
                         ("RShell_Roof", (-200.0, -1800.0, 1800.0), (RL + 600.0, 1800.0, 1900.0))):
        RBOX(nm, lo3, hi3, PM("M_WindowGlow"), collide=False).static_mesh_component.set_cast_shadow(False)
    end_ = RW(RL, 0.0)
    eloc = (end_[0], end_[1], 0.0)
    elevator(eloc, eyaw, False, "37")
    # ---- arrival: a long serpentine flooded corridor (Dream-Pools style) from the elevator to the first room
    SL, SW_, SH = 2800.0, 380.0, 430.0                       # same numbers as build_pool_meshes.py
    sx0, sy0 = lo - T - SL, cx(start[1])
    sf = "Serpentine"
    for nm, sm_, mt in (("Serp_WallS", "SM_Serp_WallS", tile), ("Serp_WallN", "SM_Serp_WallN", tile), ("Serp_Floor", "SM_Serp_Floor", inside),
                        ("Serp_Ceiling", "SM_Serp_Ceiling", plaster), ("Serp_Coves", "SM_Serp_Coves", inside), ("Serp_Water", "SM_Serp_Water", water)):
        a_ = mesh(nm, sf, MESH(sm_), (sx0, sy0, 0.0), 0.0, mats=[mt], shadows=(nm != "Serp_Water"))
        if nm == "Serp_Water": a_.static_mesh_component.set_collision_profile_name("NoCollision")
    pn_ = mesh("Serp_Panes", sf, MESH("SM_Serp_Panes"), (sx0, sy0, 0.0), 0.0, mats=[PM("M_WindowGlow")], shadows=False)
    pn_.static_mesh_component.set_collision_profile_name("NoCollision")
    blk = mesh("Serp_WindowBlocker", sf, MESH("SM_Serp_WallS_Solid"), (sx0, sy0, 0.0), 0.0, mats=[tile], shadows=False)
    blk.set_actor_hidden_in_game(True); blk.static_mesh_component.set_visibility(False)   # glassless openings you can't climb through
    # end wall round the elevator door (the door itself is 124 wide, 220 tall, like the outer-wall holes)
    box("Serp_Cap_A", sf, (sx0 - T, sy0 - SW_ / 2 - 25, -90), (sx0, sy0 - 62, SH + 25), tile)
    box("Serp_Cap_B", sf, (sx0 - T, sy0 + 62, -90), (sx0, sy0 + SW_ / 2 + 25, SH + 25), tile)
    box("Serp_Cap_Lintel", sf, (sx0 - T, sy0 - 62, 220), (sx0, sy0 + 62, SH + 25), tile)
    # dry tiled landing at the elevator door (hides the cabin floor edge), then a step down into the water
    box("Serp_Landing", sf, (sx0 - 2, sy0 - SW_ / 2, -90), (sx0 + 90, sy0 + SW_ / 2, 0.0), tile)
    box("Serp_Step", sf, (sx0 + 90, sy0 - 120, -90), (sx0 + 135, sy0 + 120, -15), tile)
    # outside the windows: a softly glowing white shell that casts no shadow, so the sun still pours in but every
    # opening reads as a bright foggy glow (Dream Pools windows never show a view)
    for nm, lo_, hi_ in (("Shell_S", (sx0 - 900, sy0 - 1700, -700), (lo + 400, sy0 - 1600, 1800)),
                         ("Shell_N", (sx0 - 900, sy0 + 1600, -700), (lo - 40, sy0 + 1700, 1800)),
                         ("Shell_W", (sx0 - 1000, sy0 - 1700, -700), (sx0 - 900, sy0 + 1700, 1800)),
                         ("Shell_Floor", (sx0 - 900, sy0 - 1600, -800), (lo - 40, sy0 + 1600, -700)),
                         ("Shell_Roof", (sx0 - 900, sy0 - 1600, 1800), (lo - 40, sy0 + 1600, 1900))):
        sh_ = box(nm, sf + "/Shell", lo_, hi_, PM("M_WindowGlow"), collide=False)
        sh_.static_mesh_component.set_cast_shadow(False)
    elevator((sx0, sy0, 0.0), 0.0, True, "37")
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(sx0 + 110, sy0, 75), unreal.Rotator(0, 0, 8.0))   # = the menu photo view
    tagit(ps, "PlayerStart", "Gameplay")          # starting the level directly puts you in the elevator

    # ---- atmosphere
    fog = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    fc = fog.component
    fc.set_editor_property("fog_density", 0.003); fc.set_editor_property("fog_inscattering_luminance", unreal.LinearColor(0.04, 0.036, 0.03, 1.0))   # warm haze
    fc.set_editor_property("enable_volumetric_fog", True); fc.set_editor_property("volumetric_fog_extinction_scale", 0.4)
    tagit(fog, "Fog", "Atmosphere")
    sun = eas.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2000), unreal.Rotator(0, -32.0, 38.0))   # low afternoon sun: long patches through windows and slots
    lc = sun.light_component
    lc.set_mobility(unreal.ComponentMobility.MOVABLE); lc.set_editor_property("intensity", 11.0)
    lc.set_editor_property("use_temperature", True); lc.set_editor_property("temperature", 5000.0)
    lc.set_editor_property("atmosphere_sun_light", True); lc.set_editor_property("cast_shadows", True)
    lc.set_editor_property("volumetric_scattering_intensity", 1.5)
    tagit(sun, "Sun", "Atmosphere")
    tagit(eas.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0)), "SkyAtmosphere", "Atmosphere")
    skl = eas.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 1500), unreal.Rotator(0, 0, 0))
    sc_ = skl.light_component
    sc_.set_mobility(unreal.ComponentMobility.MOVABLE); sc_.set_editor_property("real_time_capture", True); sc_.set_editor_property("intensity", 1.6)
    tagit(skl, "SkyLight", "Atmosphere")
    ppv = eas.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    ppv.set_editor_property("unbound", True)
    st = ppv.settings
    # the water no longer drives exposure pumping (unlit), so the eye can adapt quickly: stepping out of the lit
    # elevator into the sunlit-but-shadowy halls must not leave the player blind for seconds
    for k, val in (("indirect_lighting_intensity", 1.3), ("auto_exposure_bias", 1.8), ("auto_exposure_speed_up", 1.5), ("auto_exposure_speed_down", 3.0),
                   ("auto_exposure_low_percent", 10.0), ("auto_exposure_high_percent", 70.0)):
        st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)
    try:                                     # front-layer reflections shimmer on rippling water: use Lumen's stable ones
        st.set_editor_property("override_lumen_front_layer_translucency_reflections", True); st.set_editor_property("lumen_front_layer_translucency_reflections", False)
    except Exception as e: print("front layer reflections not set:", e)
    ppv.set_editor_property("settings", st); tagit(ppv, "PostProcess", "Atmosphere")
    p = "/Game/Gorillooms/Audio/SW_PoolAmbience"
    t = unreal.AssetImportTask()                                  # always re-import: the loop was regenerated
    t.set_editor_property("filename", AMBIENCE_WAV); t.set_editor_property("destination_path", "/Game/Gorillooms/Audio")
    t.set_editor_property("automated", True); t.set_editor_property("save", True); t.set_editor_property("replace_existing", True)
    at.import_asset_tasks([t])
    wv = unreal.load_asset(p); wv.set_editor_property("looping", True); eal.save_asset(p)
    s = eas.spawn_actor_from_class(unreal.AmbientSound, unreal.Vector(0, 0, 150), unreal.Rotator(0, 0, 0))
    ac = s.get_component_by_class(unreal.AudioComponent)
    ac.set_editor_property("sound", wv); ac.set_editor_property("volume_multiplier", 0.3)
    ac.set_editor_property("allow_spatialization", False); ac.set_editor_property("auto_activate", True)
    tagit(s, "PoolAmbience", "Atmosphere")
    gm = unreal.load_asset("/Game/FirstPerson/Blueprints/BP_FirstPersonGameMode").generated_class()
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_world_settings().set_editor_property("default_game_mode", gm)
    les.save_current_level()
    kinds = [R["kind"] for R in info]
    print("Level 37: %d coves, %d triangle windows" % (ncove[0], windows))
    print("Level 37: %d rooms (%d pools, %d flooded, %d vaulted), %d arches, %d columns, %d ladders, slide=%s, %d lights (%d shadowed), exit %s (%d cells away)" % (
        len(info), kinds.count("pool"), kinds.count("flooded"), sum(R["vault"] for R in info), len(doors), len(ppos), ladders, slide_done, lights, shadowed, ex, dist[ex]))


def build_slide(f, px0, py0, px1, py1, door_cells, rect, glass, steel, chrome, tile, h, avoid=(-CELL / 2, 0.0)):
    """Open flume slide in one pool corner: a spiral staircase round a tiled column climbs to a platform
    against the room wall; the flume runs from there, spirals down and out over the water. BP_SlideRide
    carries the player down it. Local frame: origin at the pool corner, +x and +y into the pool; the room
    wall is at local x = -470. Returns points along it all in world space (to keep columns off it)."""
    x0, y0, x1, y1 = rect
    corners = [((px0, py0), 0.0, (x0, y0)), ((px1, py0), 90.0, (x1 - 1, y0)), ((px1, py1), 180.0, (x1 - 1, y1 - 1)), ((px0, py1), 270.0, (x0, y1 - 1))]
    rng = random.Random(5)
    def near_arrival(c):
        (qx, qy), yw, _ = c; cs_, sn_ = math.cos(math.radians(yw)), math.sin(math.radians(yw))
        pts = [(qx + x * cs_ - y * sn_, qy + x * sn_ + y * cs_) for x in (-485.0, 430.0) for y in (-340.0, 680.0)]
        return min(math.hypot(px - avoid[0], py - avoid[1]) for px, py in pts) < 1000.0
    corners.sort(key=lambda c: (near_arrival(c), c[2] in door_cells, rng.random()))
    (ox, oy), yaw, _ = corners[0]
    cs, sn = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    def W(x, y): return (ox + x * cs - y * sn, oy + x * sn + y * cs)
    def WB(name, lo, hi, mat):                 # a box given in the slide's local frame
        a, b = W(lo[0], lo[1]), W(hi[0], hi[1])
        return box(name, f + "/Slide", (a[0], a[1], lo[2]), (b[0], b[1], hi[2]), mat)
    def RB(name, centre, size, ang, mat):      # a box turned by ang degrees in the local frame
        p = W(centre[0], centre[1])
        a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(p[0], p[1], centre[2]), unreal.Rotator(0, 0, ang + yaw))
        m = a.static_mesh_component; m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(CUBE); m.set_material(0, mat)
        a.set_actor_scale3d(unreal.Vector(size[0] / 100.0, size[1] / 100.0, size[2] / 100.0))
        return tagit(a, name, f + "/Slide")
    # same numbers as build_pool_meshes.py
    R0, GROW, TOP, LOW, START, RISE = 260.0, 140.0, 340.0, 90.0, -445.0, 90.0
    AX, AY = 110.0, 100.0 + R0                 # spiral axis in the local frame
    def rad(d): return R0 + GROW * (d + 90.0) / 360.0
    sp = []                                    # flume centre line in the spiral frame (as the mesh is built)
    for k in range(9): x = START * (1.0 - k / 9.0); sp.append((x, -R0, TOP + RISE * (1.0 - k / 9.0)))
    for k in range(111):
        d = -90.0 + 450.0 * k / 110; a = math.radians(d); sp.append((rad(d) * math.cos(a), rad(d) * math.sin(a), TOP - (TOP - LOW) * k / 110))
    for k in range(1, 7): sp.append((rad(360.0), 52.0 * k, LOW - 12.5 * k))
    sp.append((rad(360.0), 52.0 * 6 + 90.0, -5.0))                       # off the end and into the water
    def SW(p): q = W(AX + p[0], AY + p[1]); return unreal.Vector(q[0], q[1], p[2])
    c = W(AX, AY)
    mesh("WaterSlide", f + "/Slide", MESH("SM_WaterSlide"), (c[0], c[1], 0.0), yaw, mats=[glass])
    mesh("WaterSlideLegs", f + "/Slide", MESH("SM_WaterSlideLegs"), (c[0], c[1], 0.0), yaw, mats=[steel])
    # the ride: step into the flume's mouth and it carries you down, lying back, then drops you in the pool
    ride_cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_SlideRide").generated_class()
    ride = eas.spawn_actor_from_class(ride_cls, SW(sp[0]), unreal.Rotator(0, 0, 0))
    ride.set_editor_property("PathPoints", [SW(p) for p in sp])
    st = W(AX + START + 40.0, AY - R0); ride.set_editor_property("StartPoint", unreal.Vector(st[0], st[1], TOP + RISE - 60.0 + 96.0))
    tagit(ride, "SlideRide", f + "/Slide")
    # platform level with the bottom of the flume's mouth, against the wall
    PL = TOP + RISE - 60.0
    WB("SlideLanding", (-470.0, 20.0, 0.0), (-336.0, 180.0, PL), tile)
    WB("SlideLandingB", (-470.0, -50.0, 0.0), (-260.0, 20.0, PL), tile)
    WB("SlideParapet_Back", (-470.0, 180.0, PL), (-336.0, 192.0, PL + 100.0), tile)
    WB("SlideParapet_E", (-272.0, -50.0, PL), (-260.0, 20.0, PL + 100.0), tile)
    # stair arrives at local x -320 heading +y: leave a 108 cm gap (capsule is ~68 cm) - the old 64 cm one blocked it
    WB("SlideParapet_SW", (-470.0, -62.0, PL), (-380.0, -50.0, PL + 100.0), tile)
    # spiral staircase: white treads cantilevered from a tiled column that runs floor to ceiling
    SX, SY, n = -320.0, -190.0, 22
    rise = PL / n
    s = W(SX, SY)
    mesh("StairColumn", f + "/Slide", MESH("SM_Cyl32"), (s[0], s[1], -260.0), 0.0, (0.7, 0.7, (h + 260.0) / 100.0), mats=[tile])
    for k in range(n):
        ang = 90.0 - (n - 1 - k) * 22.5; a = math.radians(ang)
        RB("SpiralStep_%02d" % k, (SX + 90.0 * math.cos(a), SY + 90.0 * math.sin(a), rise * (k + 1) - 7.0), (108.0, 58.0, 14.0), ang, tile)
    line = [W(AX + p[0], AY + p[1]) for p in sp]
    for k in range(13):
        a = math.radians(30.0 * k); line.append(W(SX + 150.0 * math.cos(a), SY + 150.0 * math.sin(a)))
    for y in range(-60, 181, 60): line.append(W(-400.0, float(y)))
    return line


def elevator(loc, yaw, arrival, label):
    cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Elevator").generated_class()
    a = eas.spawn_actor_from_class(cls, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    a.set_editor_property("IsArrival", arrival)
    for c in a.get_components_by_class(unreal.TextRenderComponent):
        if c.get_name() == "Indicator": c.set_editor_property("text", label)
    for c in a.get_components_by_class(unreal.PointLightComponent):
        if c.get_name() == "CabinLight": c.set_editor_property("intensity", 700.0)   # sun-lit level: a dim cabin, so the eyes don't have to adapt far
    return tagit(a, "Elevator_Arrival" if arrival else "Elevator_Exit", "Gameplay")

build_level()


