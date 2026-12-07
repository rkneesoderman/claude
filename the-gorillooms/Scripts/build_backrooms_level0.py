"""Backrooms Level 0 generator for TheGorillooms (v2).

Run inside the Unreal Editor (Python). Rebuilds the level every time, so it is safe to re-run.
Everything sits on a 60 cm drop-ceiling grid: rooms are 8 tiles wide, every light is exactly 2 tiles.
"""
import unreal, random
from collections import deque

LEVEL_PATH = "/Game/Gorillooms/Maps/L_Level0"
EXIT_FLOORS = "0"            # indicator text on the elevators
SEED = 13101996
TILE = 60.0
N = 20                        # cells per side
CELL = 8 * TILE               # 480 cm = 8 ceiling tiles
H = 274.0                     # 9 ft drop ceiling - what the photo's floor/ceiling lines give with a 167.5 cm eye
PLENUM = 75.0                 # cavity above the tiles
T = 20.0                      # wall thickness
HOLES = 10                    # missing ceiling tiles (kept rare)
HUM_WAV = r"C:\Users\gusse\AppData\Local\Temp\claude\s\768097428601\scratchpad\audio\SW_FluorescentHum.wav"

eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
eal = unreal.EditorAssetLibrary
at = unreal.AssetToolsHelpers.get_asset_tools()
CUBE = unreal.load_asset("/Engine/BasicShapes/Cube")
CYL = unreal.load_asset("/Engine/BasicShapes/Cylinder")
def M(n): return unreal.load_asset("/Game/Gorillooms/Materials/" + n)

def open_fresh_level():
    if eal.does_asset_exist(LEVEL_PATH):
        les.load_level(LEVEL_PATH)
        for a in eas.get_all_level_actors():
            if a.actor_has_tag("Gen"): a.destroy_actor()
    else:
        les.new_level(LEVEL_PATH, False)

def put(name, folder, mesh, loc, size, mat, rot=(0, 0, 0), collide=True, shadow=True, base=100.0):
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(*rot))
    c = a.static_mesh_component
    c.set_mobility(unreal.ComponentMobility.STATIC)
    c.set_static_mesh(mesh)
    a.set_actor_scale3d(unreal.Vector(size[0] / base, size[1] / base, size[2] / base))
    c.set_material(0, mat)
    if not collide: c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    if not shadow: c.set_editor_property("cast_shadow", False)
    a.set_actor_label(name); a.set_folder_path(folder); a.tags = ["Gen"]
    return a

def box(name, folder, loc, size, mat, **kw): return put(name, folder, CUBE, loc, size, mat, **kw)

def gen_layout(rng, start):
    v = [[True] * N for _ in range(N - 1)]   # v[i][j]: wall between (i,j) and (i+1,j)
    h = [[True] * (N - 1) for _ in range(N)] # h[i][j]: wall between (i,j) and (i,j+1)
    seen = [[False] * N for _ in range(N)]
    stack = [(0, 0)]; seen[0][0] = True
    while stack:
        i, j = stack[-1]
        nb = [(i + a, j + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= i + a < N and 0 <= j + b < N and not seen[i + a][j + b]]
        if not nb: stack.pop(); continue
        a, b = rng.choice(nb)
        if a != i: v[min(i, a)][j] = False
        else: h[i][min(j, b)] = False
        seen[a][b] = True; stack.append((a, b))
    pillars = []
    for _ in range(7):
        w, d = rng.randint(3, 5), rng.randint(3, 4)
        x0, y0 = rng.randint(0, N - w), rng.randint(0, N - d)
        for i in range(x0, x0 + w):
            for j in range(y0, y0 + d):
                if i < x0 + w - 1: v[i][j] = False
                if j < y0 + d - 1: h[i][j] = False
        for i in range(x0, x0 + w - 1):
            for j in range(y0, y0 + d - 1):
                if rng.random() < 0.4: pillars.append((i, j))
    for i in range(N - 1):
        for j in range(N):
            if v[i][j] and rng.random() < 0.33: v[i][j] = False
    for i in range(N):
        for j in range(N - 1):
            if h[i][j] and rng.random() < 0.33: h[i][j] = False
    # the opening shot: a hand-measured "photo set" fills region R (5x4 cells) - see build_photo_set().
    # Open everything inside R, close its rim, then cut a few doors in the rim so it joins the maze.
    cx, cy = start
    for i in range(cx - 1, cx + 7):
        for j in range(cy - 2, cy + 2):
            if i < cx + 6: v[i][j] = False
            if j < cy + 1: h[i][j] = False
    for j in range(cy - 2, cy + 2):
        v[cx - 2][j] = True; v[cx + 6][j] = (j != cy + 1)          # west closed (elevator), east open at the far right
    for i in range(cx - 1, cx + 7):
        h[i][cy - 3] = True; h[i][cy + 1] = i not in (cx + 1, cx + 4)   # south = photo's left wall, north has two doors
    pillars = [p for p in pillars if not (cx - 2 <= p[0] <= cx + 6 and cy - 3 <= p[1] <= cy + 1)]
    return v, h, pillars

def bfs(v, h, start):
    dist = {start: 0}; q = deque([start])
    while q:
        i, j = q.popleft()
        for a, b, blocked in ((i + 1, j, i + 1 < N and v[i][j]), (i - 1, j, i - 1 >= 0 and v[i - 1][j]),
                              (i, j + 1, j + 1 < N and h[i][j]), (i, j - 1, j - 1 >= 0 and h[i][j - 1])):
            if 0 <= a < N and 0 <= b < N and not blocked and (a, b) not in dist:
                dist[(a, b)] = dist[(i, j)] + 1; q.append((a, b))
    return dist

def hum_assets():
    p = "/Game/Gorillooms/Audio/SW_FluorescentHum"
    if not eal.does_asset_exist(p):
        t = unreal.AssetImportTask()
        t.set_editor_property("filename", HUM_WAV); t.set_editor_property("destination_path", "/Game/Gorillooms/Audio")
        t.set_editor_property("automated", True); t.set_editor_property("save", True); t.set_editor_property("replace_existing", True)
        at.import_asset_tasks([t])
    w = unreal.load_asset(p)
    w.set_editor_property("looping", True)
    w.set_editor_property("volume", 0.45)          # playtest: the hum was too loud
    w.set_editor_property("virtualization_mode", unreal.VirtualizationMode.PLAY_WHEN_SILENT)   # keep playing silently out of range, so it fades back in instead of restarting
    cs = unreal.SoundConcurrencySettings()          # many lamps hum at once: never steal a voice abruptly
    cs.set_editor_property("max_count", 48); cs.set_editor_property("resolution_rule", unreal.MaxConcurrentResolutionRule.STOP_QUIETEST)
    cs.set_editor_property("voice_steal_release_time", 0.6)
    w.set_editor_property("override_concurrency", True); w.set_editor_property("concurrency_overrides", cs)
    eal.save_asset(p)
    ap = "/Game/Gorillooms/Audio/ATT_LightHum"
    att = unreal.load_asset(ap) if eal.does_asset_exist(ap) else at.create_asset("ATT_LightHum", "/Game/Gorillooms/Audio", unreal.SoundAttenuation, unreal.SoundAttenuationFactory())
    st = unreal.SoundAttenuationSettings()
    st.set_editor_property("attenuate", True); st.set_editor_property("spatialize", True)
    st.set_editor_property("attenuation_shape", unreal.AttenuationShape.SPHERE)
    st.set_editor_property("attenuation_shape_extents", unreal.Vector(90, 0, 0))
    st.set_editor_property("falloff_distance", 1100.0)                       # a long, even fade: louder as you walk under a lamp
    st.set_editor_property("distance_algorithm", unreal.AttenuationDistanceModel.LINEAR)
    att.set_editor_property("attenuation", st)
    eal.save_asset(ap)
    return w, att

def elevator(loc, yaw, arrival, label):
    cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Elevator").generated_class()
    a = eas.spawn_actor_from_class(cls, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    a.set_editor_property("IsArrival", arrival)
    for c in a.get_components_by_class(unreal.TextRenderComponent):
        if c.get_name() == "Indicator": c.set_editor_property("text", label)
    a.set_actor_label("Elevator_Arrival" if arrival else "Elevator_Exit"); a.set_folder_path("Gameplay"); a.tags = ["Gen"]
    return a

def wire_mesh(name, folder, sm, loc, yaw, mat):
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    c = a.static_mesh_component; c.set_mobility(unreal.ComponentMobility.STATIC); c.set_static_mesh(sm); c.set_material(0, mat)
    c.set_collision_profile_name("NoCollision"); a.set_actor_label(name); a.set_folder_path(folder); a.tags = ["Gen"]
    return a


def wall_with_hole(name, folder, axis, fixed, a0, a1, hz, hole0, hole1, mat, hole_top=220.0):
    """Wall on the plane x=fixed (axis "v") or y=fixed ("h") from a0 to a1, height hz, with an opening hole0..hole1 up to 220 cm."""
    def piece(nm, b0, b1, z0, z1):
        if b1 - b0 < 1 or z1 - z0 < 1: return
        if axis == "v": box(nm, folder, (fixed, (b0 + b1) / 2, (z0 + z1) / 2), (T, b1 - b0, z1 - z0), wall_mat)
        else: box(nm, folder, ((b0 + b1) / 2, fixed, (z0 + z1) / 2), (b1 - b0, T, z1 - z0), wall_mat)
    wall_mat = mat
    hole0, hole1 = min(max(hole0, a0), a1), min(max(hole1, a0), a1)
    piece(name + "_a", a0, hole0, 0, hz); piece(name + "_b", hole1, a1, 0, hz); piece(name + "_top", hole0, hole1, hole_top, hz)

def build_photo_set(sx, sy, wall):
    """The original Level 0 photo, rebuilt to measurements back-projected from the picture.
    Camera fitted to the photo's lines: eye 167.5 cm, pitch -8.7, yaw -3.5 to the room axis, roll 2.5,
    a 46 deg (4:3) lens - a camcorder zoomed in. Coordinates are relative to the camera P:
    +x = the room axis (forward), +y = right. Returns P."""
    P = ((sx - 1.5) * CELL + 890.0, (sy - 2.5) * CELL + 446.0)
    def B(name, x0, x1, y0, y1, z0, z1, mat, **kw):
        box(name, "Level/PhotoSet", (P[0] + (x0 + x1) / 2, P[1] + (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mat, **kw)
    # the wall in front of you: thin partitions either side of the wide full-height opening (y -156 .. 14)
    B("NearWall_L", 430, 436, -446, -156, 0, H, wall)
    B("NearWall_R", 408, 414, 14, 420, 0, H, wall)
    B("NearRoom_RightWall", -290, 414, 400, 420, 0, H, wall)
    # the low rail on the left wall, and the outlet low on the right wall
    B("TrimRail", 425, 430, -446, -196, 24, 30, M("M_DoorFrame"))
    B("Outlet", 406, 408, 60, 72, 28, 42, M("M_TBar"))
    # behind you: the wall with the arrival elevator in it
    wall_with_hole("NearRoom_BackWall", "Level/PhotoSet", "v", P[0] - 290, P[1] - 446, P[1] + 420, H, P[1] - 62, P[1] + 62, wall)
    elevator((P[0] - 280, P[1], 0), 0, True, EXIT_FLOORS)
    # the far room: back wall ~17 m on the left, then the deeper bay on the right out to the rim at 29.5 m
    B("FarBackWall", 1700, 1720, -446, -235, 0, H, wall)
    B("BayReturnWall", 1700, 2950, -255, -235, 0, H, wall)    # lights: 2x4 troffers, long side across the room, on a 330 cm grid; the row you see runs at y = -165
    panel = M("M_FluorescentPanel"); hum, att = hum_assets(); n = 0
    spots = [(-60, -171), (-60, 240)]
    for gx in (720, 1150, 1575, 2000, 2425, 2850):  # the row you see through the opening runs at y = -171
        for gy in (-171, 419, 1009):
            spots.append((gx, gy))
    spots.append((405, 1009)); spots.append((180, -40))   # the last one: a fill over the near room, out of frame
    for (lx, ly) in spots:
        row = ly == -171                             # the row you see through the opening
        # snap onto the 60 cm ceiling grid (tile edges sit on multiples of 60 in world space): a 1x2-tile troffer
        lx = 60.0 * round((P[0] + lx - 30.0) / 60.0) + 30.0 - P[0]
        ly = 60.0 * round((P[1] + ly) / 60.0) - P[1]
        B("SetPanel_%d" % n, lx - 30, lx + 30, ly - 60, ly + 60, H - 3, H, panel, collide=False, shadow=False)
        L = eas.spawn_actor_from_class(unreal.RectLight, unreal.Vector(P[0] + lx, P[1] + ly, H - 6), unreal.Rotator(0, -90, 0))
        c = L.rect_light_component
        c.set_mobility(unreal.ComponentMobility.MOVABLE)
        c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS); c.set_editor_property("intensity", 2600.0 if lx < 400 else 2100.0)
        c.set_editor_property("attenuation_radius", 900.0)
        c.set_editor_property("source_width", 60.0); c.set_editor_property("source_height", 120.0)
        c.set_editor_property("cast_shadows", row)    # only the lights in the opening shot cast shadows    # only the lights in the opening shot cast shadows
        c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", 4700.0)
        c.set_editor_property("light_color", unreal.Color(r=250, g=255, b=228, a=255))
        L.set_actor_label("SetLight_%d" % n); L.set_folder_path("Level/PhotoSet"); L.tags = ["Gen"]
        if n % 2 == 0:
            s = eas.spawn_actor_from_class(unreal.AmbientSound, unreal.Vector(P[0] + lx, P[1] + ly, H - 20), unreal.Rotator(0, 0, 0))
            ac = s.get_component_by_class(unreal.AudioComponent)
            ac.set_editor_property("sound", hum); ac.set_editor_property("attenuation_settings", att)
            ac.set_editor_property("volume_multiplier", 0.55); ac.set_editor_property("auto_activate", True)
            s.set_folder_path("Level/PhotoSet"); s.tags = ["Gen"]
        n += 1
    return P

def build_level():
    rng = random.Random(SEED)
    open_fresh_level()
    start = (N // 2, N // 2)
    v, h, pillars = gen_layout(rng, start)
    sx, sy = start
    DOOR = ELEV = None
    in_set = lambda i, j: sx - 1 <= i <= sx + 6 and sy - 2 <= j <= sy + 1
    dist = bfs(v, h, start)
    edge = [c for c in dist if (c[0] in (0, N - 1) or c[1] in (0, N - 1)) and c not in pillars]
    ex = max(edge, key=lambda c: dist[c])
    wall, carpet, ceil = M("M_Wallpaper"), M("M_Carpet"), M("M_CeilingTile")
    span = N * CELL; lo = -CELL / 2.0; mid = lo + span / 2.0
    box("Floor", "Level/Shell", (mid, mid, -10), (span + 2 * T, span + 2 * T, 20), carpet)
    box("PlenumDeck", "Level/Shell", (mid, mid, H + PLENUM + 10), (span + 2 * T, span + 2 * T, 20), M("M_Plenum"))
    hh = H + PLENUM + 20
    ei, ej = ex                                   # the exit elevator sits in a hole in the outer wall
    if ei == N - 1:   eloc, eyaw = (lo + span, ej * CELL, 0), 180
    elif ej == N - 1: eloc, eyaw = (ei * CELL, lo + span, 0), -90
    elif ei == 0:     eloc, eyaw = (lo, ej * CELL, 0), 0
    else:             eloc, eyaw = (ei * CELL, lo, 0), 90
    for name, axis, fixed, along, hole_at in (("Wall_W", "v", lo - T / 2, (lo - T, lo + span + T), eloc[1] if eyaw == 0 else None),
                                              ("Wall_E", "v", lo + span + T / 2, (lo - T, lo + span + T), eloc[1] if eyaw == 180 else None),
                                              ("Wall_S", "h", lo - T / 2, (lo, lo + span), eloc[0] if eyaw == 90 else None),
                                              ("Wall_N", "h", lo + span + T / 2, (lo, lo + span), eloc[0] if eyaw == -90 else None)):
        hc = hole_at if hole_at is not None else along[1] + 1000
        wall_with_hole(name, "Level/Shell", axis, fixed, along[0], along[1], hh, hc - 62, hc + 62, wall)
    elevator(eloc, eyaw, False, EXIT_FLOORS)
    P = build_photo_set(sx, sy, wall)
    count = 0
    for i in range(N - 1):
        j = 0
        while j < N:
            if v[i][j] and (i, j) != ELEV:
                k = j
                while k + 1 < N and v[i][k + 1] and (i, k + 1) != ELEV: k += 1
                x = (i + 0.5) * CELL; y0, y1 = (j - 0.5) * CELL, (k + 0.5) * CELL
                box("WallV_%d_%d" % (i, j), "Level/Walls", (x, (y0 + y1) / 2, H / 2), (T, y1 - y0 + T, H), wall); count += 1
                j = k + 1
            else: j += 1
    for j in range(N - 1):
        i = 0
        while i < N:
            if h[i][j]:
                k = i
                while k + 1 < N and h[k + 1][j]: k += 1
                y = (j + 0.5) * CELL; x0, x1 = (i - 0.5) * CELL, (k + 0.5) * CELL
                box("WallH_%d_%d" % (i, j), "Level/Walls", ((x0 + x1) / 2, y, H / 2), (x1 - x0 + T, T, H), wall); count += 1
                i = k + 1
            else: i += 1
    for (i, j) in pillars:
        box("Pillar_%d_%d" % (i, j), "Level/Walls", ((i + 0.5) * CELL, (j + 0.5) * CELL, H / 2), (60, 60, H), wall)

    # ---- ceiling: 60 cm tiles, lights take 2 tiles, some tiles missing ----
    NT = N * 8
    def tile_center(tx, ty): return (lo + (tx + 0.5) * TILE, lo + (ty + 0.5) * TILE)
    holes = set()
    while len(holes) < HOLES:
        tx, ty = rng.randrange(NT), rng.randrange(NT)
        lx, ly = tx % 8, ty % 8
        if lx in (0, 7) or ly in (0, 7): continue                 # never next to a wall line
        if lx in (3, 4) and ly == 4: continue                     # that's where the light sits
        if sx - 2 <= tx // 8 <= sx + 7 and sy - 3 <= ty // 8 <= sy + 2: continue   # keep the opening shot clean
        holes.add((tx, ty))
    rows = {}
    for (tx, ty) in holes: rows.setdefault(ty, []).append(tx)
    pieces = 0; ty = 0
    while ty < NT:
        if ty not in rows:                                        # merge whole rows without holes
            t2 = ty
            while t2 + 1 < NT and (t2 + 1) not in rows: t2 += 1
            y0, y1 = lo + ty * TILE, lo + (t2 + 1) * TILE
            box("Tiles_%d" % ty, "Level/Ceiling", (mid, (y0 + y1) / 2, H + 4), (span, y1 - y0, 8), ceil); pieces += 1
            ty = t2 + 1; continue
        cuts = sorted(rows[ty]); x = 0
        for hx in cuts + [NT]:
            if hx > x:
                x0, x1 = lo + x * TILE, lo + hx * TILE
                box("Tiles_%d_%d" % (ty, x), "Level/Ceiling", ((x0 + x1) / 2, lo + (ty + 0.5) * TILE, H + 4), (x1 - x0, TILE, 8), ceil); pieces += 1
            x = hx + 1
        ty += 1
    wires = [M("M_WireBlack"), M("M_WireGrey"), M("M_WireRed"), M("M_WireBlue")]
    tbar, duct = M("M_TBar"), M("M_Duct")
    for n, (tx, ty) in enumerate(sorted(holes)):
        cx, cy = tile_center(tx, ty)
        f = "Level/Ceiling/Hole_%02d" % n
        for k, (ox, oy, bx, by) in enumerate(((0, -30, 62, 2.5), (0, 30, 62, 2.5), (-30, 0, 2.5, 62), (30, 0, 2.5, 62))):
            box("TBar_%d" % k, f, (cx + ox, cy + oy, H - 0.5), (bx, by, 3), tbar, collide=False)
        for k in range(rng.randint(2, 4)):                        # cables crossing the cavity
            z = H + rng.uniform(16, PLENUM - 10); off = rng.uniform(-24, 24); L = rng.uniform(240, 520)
            along_x = rng.random() < 0.5
            loc = (cx, cy + off, z) if along_x else (cx + off, cy, z)
            rot = (0, 90, rng.uniform(-6, 6)) if along_x else (90, 0, rng.uniform(-6, 6))
            put("Cable_%d" % k, f, CYL, loc, (2.2, 2.2, L), rng.choice(wires), rot=rot, collide=False)
        r = rng.random()                                          # curved cables sagging down through the hole
        if r < 0.75:
            yaw = rng.choice((0.0, 90.0, 45.0, -45.0))
            sm = unreal.load_asset("/Game/Gorillooms/Meshes/Level0/" + ("SM_WireDroop_B" if yaw in (45.0, -45.0) else rng.choice(("SM_WireDroop_A", "SM_WireDroop_C"))))
            wire_mesh("Droop", f, sm, (cx, cy, H), yaw, rng.choice(wires))
        if r > 0.55:
            wire_mesh("Loose", f, unreal.load_asset("/Game/Gorillooms/Meshes/Level0/SM_WireLoose"), (cx + rng.uniform(-14, 14), cy + rng.uniform(-14, 14), H), rng.uniform(0, 360), rng.choice(wires))
        if rng.random() < 0.35:
            box("Duct", f, (cx, cy + rng.uniform(-10, 10), H + 42), (CELL * 1.5, 42, 42), duct, collide=False)
        if rng.random() < 0.45:                                   # the fallen tile
            fx, fy = cx + rng.uniform(-70, 70), cy + rng.uniform(-70, 70)
            box("FallenTile", f, (fx, fy, 1.5), (58, 58, 2), ceil, rot=(rng.uniform(-2, 2), rng.uniform(-2, 2), rng.uniform(0, 90)))

    # ---- lights: a 2-tile troffer in every cell, a real shadowed light on every other one ----
    panel, dead = M("M_FluorescentPanel"), M("M_FluorescentDead")
    hum, att = hum_assets()
    lights = 0
    for i in range(N):
        for j in range(N):
            if in_set(i, j): continue                    # the photo set has its own measured lights
            in_b = False
            px, py = (i * CELL + TILE / 2, j * CELL) if in_b else (i * CELL, j * CELL + TILE / 2)
            pw, pd = (TILE, TILE * 2) if in_b else (TILE * 2, TILE)
            is_dead = (rng.random() < 0.07 or (i, j) == ELEV) and not in_b and (i, j) != DOOR
            box("Panel_%d_%d" % (i, j), "Level/Lights", (px, py, H - 1.5), (pw, pd, 3), dead if is_dead else panel, collide=False, shadow=False)
            if is_dead or ((i + j) % 2 and not in_b): continue
            L = eas.spawn_actor_from_class(unreal.RectLight, unreal.Vector(px, py, H - 6), unreal.Rotator(0, -90, 0))
            c = L.rect_light_component
            c.set_mobility(unreal.ComponentMobility.MOVABLE)
            c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS)
            c.set_editor_property("intensity", 1700.0)
            c.set_editor_property("attenuation_radius", 900.0)
            c.set_editor_property("source_width", pw); c.set_editor_property("source_height", pd)
            c.set_editor_property("cast_shadows", lights % 3 == 0 or in_b)   # a third of the lights cast shadows (VSM budget)
            c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", 4700.0)
            c.set_editor_property("light_color", unreal.Color(r=255, g=252, b=226, a=255))
            L.set_actor_label("Light_%d_%d" % (i, j)); L.set_folder_path("Level/Lights"); L.tags = ["Gen"]
            s = eas.spawn_actor_from_class(unreal.AmbientSound, unreal.Vector(px, py, H - 20), unreal.Rotator(0, 0, 0))
            ac = s.get_component_by_class(unreal.AudioComponent)
            ac.set_editor_property("sound", hum); ac.set_editor_property("attenuation_settings", att)
            ac.set_editor_property("volume_multiplier", 0.55); ac.set_editor_property("auto_activate", True)
            s.set_actor_label("Hum_%d_%d" % (i, j)); s.set_folder_path("Level/Lights/Hum"); s.tags = ["Gen"]
            lights += 1

    # ---- gameplay: the opening shot, framed like the original photo (looking left and a little down) ----
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(P[0], P[1], 100), unreal.Rotator(0, -8.7, -3.5))   # (roll, pitch, yaw) fitted to the photo; roll -2.5 + the 46 deg zoom are applied by the controller
    ps.set_actor_label("PlayerStart_Photo"); ps.set_folder_path("Gameplay"); ps.tags = ["Gen"]
    # ---- atmosphere ----
    fog = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    fc = fog.component
    fc.set_editor_property("fog_density", 0.012); fc.set_editor_property("fog_height_falloff", 0.001)
    fc.set_editor_property("fog_inscattering_luminance", unreal.LinearColor(0.04, 0.036, 0.02, 1.0))
    fc.set_editor_property("enable_volumetric_fog", True)
    fc.set_editor_property("volumetric_fog_albedo", unreal.Color(r=255, g=240, b=200, a=255))
    fc.set_editor_property("volumetric_fog_extinction_scale", 0.6)
    fog.set_folder_path("Atmosphere"); fog.tags = ["Gen"]
    ppv = eas.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    ppv.set_editor_property("unbound", True)
    st = ppv.settings
    for k, val in (("indirect_lighting_intensity", 1.8), ("auto_exposure_bias", -0.8), ("auto_exposure_min_brightness", 0.15), ("auto_exposure_max_brightness", 13.0),
                   ("color_saturation", unreal.Vector4(0.8, 0.8, 0.8, 1.0)), ("color_gain", unreal.Vector4(0.93, 1.04, 0.9, 1.0))):
        st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)   # grade: the photo's pale, greenish, low-saturation look
    ppv.set_editor_property("settings", st)
    ppv.set_folder_path("Atmosphere"); ppv.tags = ["Gen"]
    bed = eas.spawn_actor_from_class(unreal.AmbientSound, unreal.Vector(sx * CELL, sy * CELL, 150), unreal.Rotator(0, 0, 0))
    bc = bed.get_component_by_class(unreal.AudioComponent)
    bc.set_editor_property("sound", hum); bc.set_editor_property("volume_multiplier", 0.07)
    bc.set_editor_property("allow_spatialization", False); bc.set_editor_property("auto_activate", True)
    bed.set_actor_label("RoomTone"); bed.set_folder_path("Atmosphere"); bed.tags = ["Gen"]
    gm = unreal.load_asset("/Game/FirstPerson/Blueprints/BP_FirstPersonGameMode").generated_class()
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_world_settings().set_editor_property("default_game_mode", gm)
    les.save_current_level()
    print("Level 0 v2: %d walls, %d pillars, %d ceiling pieces, %d holes, %d lights+hums, exit %s (%d rooms away)" % (count, len(pillars), pieces, len(holes), lights, ex, dist[ex]))

build_level()





