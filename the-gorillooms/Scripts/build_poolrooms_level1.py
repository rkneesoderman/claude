"""Pool Rooms (Level 1) generator for TheGorillooms.

Run inside the Unreal Editor (Python). Rebuilds the level every time; change SEED for a new layout.
Rooms come from a random split of a cell grid; bigger rooms get sunken pools, small ones may be flooded.
"""
import unreal, random
from collections import deque

LEVEL_PATH = "/Game/Gorillooms/Maps/L_Level1"
NEXT_LEVEL = "L_Level1"       # Level 2 doesn't exist yet
SEED = 7041998
N = 12
CELL = 480.0
T = 20.0
DOOR_W, DOOR_H = 240.0, 290.0
AMBIENCE_WAV = r"C:\Users\gusse\AppData\Local\Temp\claude\s\768097428601\scratchpad\audio\SW_PoolAmbience.wav"

eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
eal = unreal.EditorAssetLibrary
at = unreal.AssetToolsHelpers.get_asset_tools()
CUBE = unreal.load_asset("/Engine/BasicShapes/Cube")
def PM(n): return unreal.load_asset("/Game/Gorillooms/Materials/Pool/" + n)

def open_fresh_level():
    if eal.does_asset_exist(LEVEL_PATH):
        les.load_level(LEVEL_PATH)
        for a in eas.get_all_level_actors():
            if a.actor_has_tag("Gen"): a.destroy_actor()
    else:
        les.new_level(LEVEL_PATH, False)

def box(name, folder, lo, hi, mat, collide=True):
    """Axis-aligned box from corner lo to corner hi (cm)."""
    c = [(lo[k] + hi[k]) / 2.0 for k in range(3)]; s = [abs(hi[k] - lo[k]) for k in range(3)]
    if min(s) <= 0.01: return None
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*c), unreal.Rotator(0, 0, 0))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(CUBE); m.set_material(0, mat)
    a.set_actor_scale3d(unreal.Vector(s[0] / 100.0, s[1] / 100.0, s[2] / 100.0))
    if not collide: m.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    a.set_actor_label(name); a.set_folder_path(folder); a.tags = ["Gen"]
    return a

def partition(rng):
    rooms = []
    def split(x0, y0, x1, y1):
        w, d = x1 - x0, y1 - y0
        big_ok = w <= 6 and d <= 6 and w * d >= 16 and rng.random() < 0.3
        if (w >= 6 or d >= 6 or (max(w, d) >= 5 and rng.random() < 0.5)) and not big_ok:
            if w >= d:
                k = rng.randint(x0 + 2, x1 - 2) if x1 - x0 < 6 else rng.randint(x0 + 3, x1 - 3); split(x0, y0, k, y1); split(k, y0, x1, y1)
            else:
                k = rng.randint(y0 + 2, y1 - 2) if y1 - y0 < 6 else rng.randint(y0 + 3, y1 - 3); split(x0, y0, x1, k); split(x0, k, x1, y1)
        else:
            rooms.append([x0, y0, x1, y1])
    split(0, 0, N, N)
    return rooms

def build_level():
    rng = random.Random(SEED)
    open_fresh_level()
    tile, inside, water, lightm = PM("M_PoolTile"), PM("M_PoolTileInside"), PM("M_PoolWater"), PM("M_PoolLightPanel")
    rooms = partition(rng)
    rid = [[0] * N for _ in range(N)]
    info = []
    for r, (x0, y0, x1, y1) in enumerate(rooms):
        for i in range(x0, x1):
            for j in range(y0, y1): rid[i][j] = r
        w, d = x1 - x0, y1 - y0
        h = rng.choice([380, 380, 460, 600, 760]) if w * d >= 9 else rng.choice([340, 380])
        kind, depth = "dry", 0
        if w >= 3 and d >= 3 and rng.random() < 0.95: kind, depth = "pool", rng.choice([60, 120, 150, 180])
        elif rng.random() < 0.3: kind, depth = "flooded", 30
        info.append(dict(rect=(x0, y0, x1, y1), h=h, kind=kind, depth=depth))
    def floor_top(i, j):
        R = info[rid[i][j]]; x0, y0, x1, y1 = R["rect"]
        if R["kind"] == "flooded": return -R["depth"]
        if R["kind"] == "pool" and x0 < i < x1 - 1 and y0 < j < y1 - 1: return -R["depth"]
        return 0.0
    def cx(i): return i * CELL
    # floors: one solid block per cell; dry blocks form the tiled sides of the pools
    for i in range(N):
        for j in range(N):
            top = floor_top(i, j)
            box("Floor_%d_%d" % (i, j), "Level/Floor", (cx(i) - CELL / 2, cx(j) - CELL / 2, -260), (cx(i) + CELL / 2, cx(j) + CELL / 2, top), inside if top < 0 else tile)
    # water, steps, ceilings, pillars, lights per room
    lights = 0; ppos = []
    for r, R in enumerate(info):
        x0, y0, x1, y1 = R["rect"]; h = R["h"]
        X0, Y0, X1, Y1 = cx(x0) - CELL / 2, cx(y0) - CELL / 2, cx(x1) - CELL / 2, cx(y1) - CELL / 2
        f = "Rooms/Room_%02d" % r
        box("Ceiling", f, (X0, Y0, h), (X1, Y1, h + 20), tile)
        if R["kind"] == "pool":
            px0, py0, px1, py1 = cx(x0 + 1) - CELL / 2, cx(y0 + 1) - CELL / 2, cx(x1 - 1) - CELL / 2, cx(y1 - 1) - CELL / 2
            box("Water", f, (px0, py0, -16), (px1, py1, -15), water, collide=False)
            if R["depth"] > 45:                                   # steps down into the pool
                n = int(R["depth"] // 30) - 1
                for k in range(n):
                    box("Step_%d" % k, f, (px0 + k * 45, py0 + CELL * 0.25, -260), (px0 + (k + 1) * 45, py0 + CELL * 0.75, -30 * (k + 1)), inside)
        elif R["kind"] == "flooded":
            box("Water", f, (X0, Y0, -9), (X1, Y1, -8), water, collide=False)
        if h >= 600 and (x1 - x0) >= 3 and (y1 - y0) >= 3:      # pillars, some standing in the water
            for i in range(x0 + 1, x1):
                for j in range(y0 + 1, y1):
                    if (i + j) % 2 == 0:
                        box("Pillar_%d_%d" % (i, j), f, (cx(i) - CELL / 2 - 30, cx(j) - CELL / 2 - 30, -260), (cx(i) - CELL / 2 + 30, cx(j) - CELL / 2 + 30, h), tile)
                        ppos.append((i, j))
        for i in range(x0, x1):
            for j in range(y0, y1):
                if h > 450 and (i + j) % 2: continue
                box("Panel_%d_%d" % (i, j), f, (cx(i) - 70, cx(j) - 70, h - 3), (cx(i) + 70, cx(j) + 70, h), lightm, collide=False)
                L = eas.spawn_actor_from_class(unreal.RectLight, unreal.Vector(cx(i), cx(j), h - 6), unreal.Rotator(0, -90, 0))
                c = L.rect_light_component
                c.set_mobility(unreal.ComponentMobility.MOVABLE)
                c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS)
                c.set_editor_property("intensity", 2600.0 * (h / 380.0))
                c.set_editor_property("attenuation_radius", h * 2.6)
                c.set_editor_property("source_width", 140.0); c.set_editor_property("source_height", 140.0)
                c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", 6200.0)
                c.set_editor_property("cast_shadows", True)
                L.set_folder_path(f + "/Lights"); L.tags = ["Gen"]; lights += 1
    # walls on cell edges between different rooms, with a doorway per room pair
    pairs = {}
    for i in range(N):
        for j in range(N):
            for (a, b, axis) in ((i + 1, j, "v"), (i, j + 1, "h")):
                if a < N and b < N and rid[a][b] != rid[i][j]:
                    pairs.setdefault(tuple(sorted((rid[i][j], rid[a][b]))), []).append((i, j, axis))
    doors = set()
    for key, edges in pairs.items():
        for e in rng.sample(edges, 2 if len(edges) >= 5 else 1): doors.add(e)
    for key, edges in pairs.items():
        top = max(info[key[0]]["h"], info[key[1]]["h"]) + 20
        for (i, j, axis) in edges:
            nm = "Wall_%d_%d_%s" % (i, j, axis)
            if axis == "v":
                x = cx(i) + CELL / 2; y0, y1 = cx(j) - CELL / 2, cx(j) + CELL / 2
                if (i, j, axis) in doors:
                    m0, m1 = cx(j) - DOOR_W / 2, cx(j) + DOOR_W / 2
                    box(nm + "_a", "Walls", (x - T / 2, y0 - T / 2, -40), (x + T / 2, m0, top), tile)
                    box(nm + "_b", "Walls", (x - T / 2, m1, -40), (x + T / 2, y1 + T / 2, top), tile)
                    box(nm + "_top", "Walls", (x - T / 2, m0, DOOR_H), (x + T / 2, m1, top), tile)
                else:
                    box(nm, "Walls", (x - T / 2, y0 - T / 2, -40), (x + T / 2, y1 + T / 2, top), tile)
            else:
                y = cx(j) + CELL / 2; x0, x1 = cx(i) - CELL / 2, cx(i) + CELL / 2
                if (i, j, axis) in doors:
                    m0, m1 = cx(i) - DOOR_W / 2, cx(i) + DOOR_W / 2
                    box(nm + "_a", "Walls", (x0 - T / 2, y - T / 2, -40), (m0, y + T / 2, top), tile)
                    box(nm + "_b", "Walls", (m1, y - T / 2, -40), (x1 + T / 2, y + T / 2, top), tile)
                    box(nm + "_top", "Walls", (m0, y - T / 2, DOOR_H), (m1, y + T / 2, top), tile)
                else:
                    box(nm, "Walls", (x0 - T / 2, y - T / 2, -40), (x1 + T / 2, y + T / 2, top), tile)
    lo, hi = -CELL / 2, N * CELL - CELL / 2; top = max(R["h"] for R in info) + 40
    for nm, a, b in (("Outer_W", (lo - T, lo - T, -260), (lo, hi + T, top)), ("Outer_E", (hi, lo - T, -260), (hi + T, hi + T, top)),
                     ("Outer_S", (lo, lo - T, -260), (hi, lo, top)), ("Outer_N", (lo, hi, -260), (hi, hi + T, top))):
        box(nm, "Walls", a, b, tile)
    # start and exit: exit on the outer wall, as far as possible through the doorways
    def nbrs(i, j):
        for (a, b, axis, ei, ej) in ((i + 1, j, "v", i, j), (i - 1, j, "v", i - 1, j), (i, j + 1, "h", i, j), (i, j - 1, "h", i, j - 1)):
            if 0 <= a < N and 0 <= b < N and (rid[a][b] == rid[i][j] or (ei, ej, axis) in doors): yield (a, b)
    start = (0, 0)
    dist = {start: 0}; q = deque([start])
    while q:
        c = q.popleft()
        for nb in nbrs(*c):
            if nb not in dist: dist[nb] = dist[c] + 1; q.append(nb)
    edge = [c for c in dist if (c[0] in (0, N - 1) or c[1] in (0, N - 1)) and floor_top(*c) == 0.0 and c not in ppos]
    ex = max(edge, key=lambda c: dist[c]); i, j = ex
    if i == N - 1:   loc, yaw = (hi, cx(j), 0), 180
    elif j == N - 1: loc, yaw = (cx(i), hi, 0), -90
    elif i == 0:     loc, yaw = (lo, cx(j), 0), 0
    else:            loc, yaw = (cx(i), lo, 0), 90
    ea = eas.spawn_actor_from_class(unreal.load_asset("/Game/Gorillooms/Blueprints/BP_LevelExit").generated_class(), unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    ea.set_editor_property("NextLevel", NEXT_LEVEL); ea.set_actor_label("LevelExit"); ea.set_folder_path("Gameplay"); ea.tags = ["Gen"]
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(cx(start[0]) - 60, cx(start[1]) - 60, 100 + floor_top(*start)), unreal.Rotator(0, 0, 45))
    ps.set_folder_path("Gameplay"); ps.tags = ["Gen"]
    # atmosphere
    fog = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    fc = fog.component
    fc.set_editor_property("fog_density", 0.008); fc.set_editor_property("fog_inscattering_luminance", unreal.LinearColor(0.03, 0.035, 0.04, 1.0))
    fc.set_editor_property("enable_volumetric_fog", True); fc.set_editor_property("volumetric_fog_extinction_scale", 0.4)
    fog.set_folder_path("Atmosphere"); fog.tags = ["Gen"]
    ppv = eas.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    ppv.set_editor_property("unbound", True)
    st = ppv.settings
    for k, val in (("indirect_lighting_intensity", 1.6), ("auto_exposure_bias", -0.6)):
        st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)
    ppv.set_editor_property("settings", st); ppv.set_folder_path("Atmosphere"); ppv.tags = ["Gen"]
    p = "/Game/Gorillooms/Audio/SW_PoolAmbience"
    if not eal.does_asset_exist(p):
        t = unreal.AssetImportTask()
        t.set_editor_property("filename", AMBIENCE_WAV); t.set_editor_property("destination_path", "/Game/Gorillooms/Audio")
        t.set_editor_property("automated", True); t.set_editor_property("save", True); t.set_editor_property("replace_existing", True)
        at.import_asset_tasks([t])
    wv = unreal.load_asset(p); wv.set_editor_property("looping", True); eal.save_asset(p)
    s = eas.spawn_actor_from_class(unreal.AmbientSound, unreal.Vector(0, 0, 150), unreal.Rotator(0, 0, 0))
    ac = s.get_component_by_class(unreal.AudioComponent)
    ac.set_editor_property("sound", wv); ac.set_editor_property("volume_multiplier", 0.5)
    ac.set_editor_property("allow_spatialization", False); ac.set_editor_property("auto_activate", True)
    s.set_actor_label("PoolAmbience"); s.set_folder_path("Atmosphere"); s.tags = ["Gen"]
    gm = unreal.load_asset("/Game/FirstPerson/Blueprints/BP_FirstPersonGameMode").generated_class()
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_world_settings().set_editor_property("default_game_mode", gm)
    les.save_current_level()
    kinds = [R["kind"] for R in info]
    print("Pool Rooms: %d rooms (%d pools, %d flooded), %d doorways, %d pillars, %d lights, exit %s (%d cells away)" % (
        len(info), kinds.count("pool"), kinds.count("flooded"), len(doors), len(ppos), lights, ex, dist[ex]))

build_level()