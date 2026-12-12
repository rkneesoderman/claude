"""Hides the three collectibles (Cryman ball, Minute Made lemonade can, Mejor tortilla scoopers bag) in every level.
For each level it floods outward from the PlayerStart over walkable floor (1 m steps, slopes and steps allowed),
then scores every reachable spot: out of sight of the start, tucked into a corner (walls close on several sides)
and a long walk away. It picks the three best spots far apart. Re-running replaces the previous ones.
Run inside the Unreal Editor after build_collectibles.py. Pass map names to do only those."""
import unreal, math, sys
from collections import deque

# L_JigokudaniReal is not listed: build_jigoku_real.py places its own snacks along the 1.6 km walk (MAXR here is 60 m).
MAPS = ["L_Level0", "L_Level1", "L_Level37", "L_Grassrooms", "L_NightSpa", "L_PalmRiver", "L_OceanPool", "L_LapHall", "L_Jigokudani"]
if len(sys.argv) > 1: MAPS = sys.argv[1:]
ITEMS = [("SM_Cryman", 0.6, 40.0, "You found the CRYMAN BALL!"),
         ("SM_LemonadeCan", 3.0, 14.0, "You found MINUTE MADE LEMONADE!"),
         ("SM_ScoopersBag", 1.4, 18.0, "You found MEJOR TORTILLA SCOOPERS!")]
STEP, MAXN, MAXR = 100.0, 6000, 6000.0
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
COLL = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Collectible").generated_class()
VIS = unreal.TraceTypeQuery.TRACE_TYPE_QUERY1
V = unreal.Vector


def trace(w, a, b, ignore):
    h = unreal.SystemLibrary.line_trace_single(w, a, b, VIS, False, ignore, unreal.DrawDebugTrace.NONE, True)
    if not h: return None
    t = h.to_tuple()
    return t[4] if t[0] else None          # impact point if blocking hit


def flood(w, s, seen, q, nodes, lift):
    while q and len(nodes) < MAXN:
        i, j, d = q.popleft(); z = seen[(i, j)]; nodes.append((i, j, z, d))
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = (i + di, j + dj)
            if k in seen: continue
            x, y = s.x + k[0] * STEP, s.y + k[1] * STEP
            if math.hypot(x - s.x, y - s.y) > MAXR: continue
            g = floor_at(w, x, y, z, lift)
            if not g or abs(g.z - z) > 60.0: continue                 # a drop, a pool or a ledge: not walkable
            a0 = V(s.x + i * STEP, s.y + j * STEP, z)
            if trace(w, a0 + V(0, 0, 50), V(x, y, g.z + 50), lift) or trace(w, a0 + V(0, 0, 120), V(x, y, g.z + 120), lift):
                continue                                              # a wall in between
            seen[k] = g.z; q.append((k[0], k[1], d + STEP))


def floor_at(w, x, y, z, ign):
    return trace(w, V(x, y, z + 60.0), V(x, y, z - 120.0), ign)


for m in MAPS:
    unreal.EditorLoadingAndSavingUtils.load_map("/Game/Gorillooms/Maps/" + m)
    w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    for a in eas.get_all_level_actors():
        if a.get_actor_label().startswith("Coll_"): eas.destroy_actor(a)
    starts = [a for a in eas.get_all_level_actors() if isinstance(a, unreal.PlayerStart)]
    if not starts: print("NOSTART", m); continue
    s = starts[0].get_actor_location()
    # lift doors open in play, and water is not floor (the pool bottom is, so pools count as drops)
    lift = [a for a in eas.get_all_level_actors() if "Elevator" in a.get_actor_label() or "Water" in a.get_actor_label()]
    fl = trace(w, s, s - V(0, 0, 400), lift)
    if not fl: print("NOFLOOR", m); continue
    eye = V(s.x, s.y, fl.z + 150.0)
    # flood fill over walkable floor
    seen = {(0, 0): fl.z}; q = deque([(0, 0, 0.0)]); nodes = []
    flood(w, s, seen, q, nodes, lift)
    if len(nodes) < 300:                     # boxed in at the start (a lift, a hut, a river): also flood from a ring around it
        ref = s.z - 90.0
        for r in range(3, 16, 3):
            for k in range(24):
                i, j = round(r * math.cos(k * 0.2618)), round(r * math.sin(k * 0.2618))
                if (i, j) in seen: continue
                x, y = s.x + i * STEP, s.y + j * STEP
                g = trace(w, V(x, y, ref + 150.0), V(x, y, ref - 200.0), lift)
                if not g or trace(w, g + V(0, 0, 10), g + V(0, 0, 160), lift): continue   # no floor, or no headroom
                seen[(i, j)] = g.z; q.append((i, j, r * STEP))
        flood(w, s, seen, q, nodes, lift)
    # score the spots
    cands = []
    for i, j, z, d in nodes:
        if d < 600.0: continue
        p = V(s.x + i * STEP, s.y + j * STEP, z)
        if not trace(w, eye, p + V(0, 0, 30), lift): continue        # in plain sight of the start: skip
        if trace(w, p + V(0, 0, 10), p + V(0, 0, 160), []): continue   # no headroom: under a floor or a slab
        top = trace(w, p + V(0, 0, 160), p - V(0, 0, 20), [])
        if not top or abs(top.z - p.z) > 25.0: continue               # something else is the floor from above: water or inside a mesh
        over = unreal.SystemLibrary.line_trace_multi(w, p + V(0, 0, 5), p + V(0, 0, 5000), VIS, False, [], unreal.DrawDebugTrace.NONE, True) or []
        if any(h.to_tuple()[9] and any(k in h.to_tuple()[9].get_actor_label() for k in ("Water", "Swim", "Underwater")) for h in over):
            continue                                                  # under water
        walls = sum(1 for k in range(8) if trace(w, p + V(0, 0, 30), p + V(0, 0, 30) + V(math.cos(k * 0.785), math.sin(k * 0.785), 0) * 130.0, lift))
        if walls == 8: continue                                       # boxed in on every side: inside a wall
        cands.append((walls * 400.0 + min(d, 4000.0), p, walls, d))
    cands.sort(key=lambda t: -t[0])
    chosen = []
    for sep in (1200.0, 700.0, 300.0):
        for c in cands:
            if len(chosen) == 3: break
            if all((c[1] - o[1]).length() >= sep for o in chosen): chosen.append(c)
    print("NODES", m, len(nodes), "hidden", len(cands))
    for (score, p, walls, d), (mesh, sc, dz, msg) in zip(chosen, ITEMS):
        a = eas.spawn_actor_from_class(COLL, V(p.x, p.y, p.z + dz), unreal.Rotator(0, 0, 0))
        c = a.static_mesh_component
        c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_static_mesh(unreal.load_asset("/Game/Gorillooms/Meshes/Collectibles/" + mesh))
        c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
        a.set_actor_scale3d(V(sc, sc, sc)); a.set_editor_property("Message", msg); a.set_editor_property("Reach", 130.0)
        a.set_actor_label("Coll_" + mesh[3:]); a.set_folder_path("Collectibles")
        print("PLACED", m, mesh, round(p.x), round(p.y), round(p.z), "walk", round(d), "walls", walls)
    if len(chosen) < 3: print("FEW", m, len(chosen))
    unreal.EditorLoadingAndSavingUtils.save_current_level()
print("collectibles placed")
