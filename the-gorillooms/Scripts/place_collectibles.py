"""Puts the three collectibles (Cryman ball, Minute Made lemonade can, Mejor tortilla scoopers bag) into every level
except Jigokudani (its build script places its own). For each level it walks out from the PlayerStart in several
directions, keeps spots on the same floor that are in clear sight of the start, and picks three spread-out spots.
Re-running replaces the previous ones. Run inside the Unreal Editor after build_collectibles.py."""
import unreal, math

MAPS = ["L_Level0", "L_Level1", "L_Level37", "L_Grassrooms", "L_NightSpa", "L_PalmRiver", "L_OceanPool", "L_LapHall"]
import sys
if len(sys.argv) > 1: MAPS = sys.argv[1:]
ITEMS = [("SM_Cryman", 0.6, 45.0, "You found the CRYMAN BALL!"),
         ("SM_LemonadeCan", 3.0, 15.0, "You found MINUTE MADE LEMONADE!"),
         ("SM_ScoopersBag", 1.4, 20.0, "You found MEJOR TORTILLA SCOOPERS!")]
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
COLL = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Collectible").generated_class()
VIS = unreal.TraceTypeQuery.TRACE_TYPE_QUERY1


def trace(w, a, b, ignore):
    h = unreal.SystemLibrary.line_trace_single(w, a, b, VIS, False, ignore, unreal.DrawDebugTrace.NONE, True)
    if not h: return None
    t = h.to_tuple()
    return t[4] if t[0] else None          # impact point if blocking hit


for m in MAPS:
    unreal.EditorLoadingAndSavingUtils.load_map("/Game/Gorillooms/Maps/" + m)
    w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    for a in eas.get_all_level_actors():
        if a.get_actor_label().startswith("Coll_"): eas.destroy_actor(a)
    starts = [a for a in eas.get_all_level_actors() if isinstance(a, unreal.PlayerStart)]
    if not starts: print("NOSTART", m); continue
    s = starts[0].get_actor_location()
    fl = trace(w, s, s - unreal.Vector(0, 0, 400), [])
    if not fl: print("NOFLOOR", m); continue
    eye = unreal.Vector(s.x, s.y, fl.z + 60.0)
    lift = [a for a in eas.get_all_level_actors() if "Elevator" in a.get_actor_label()]   # some levels start inside a lift whose doors open in play
    spots = []
    for k in range(24):
        ang = k * 15.0; d = unreal.Vector(math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0)
        hit = trace(w, eye, eye + d * 1600.0, lift)
        reach = (unreal.Vector(hit.x, hit.y, eye.z) - eye).length() - 120.0 if hit else 1500.0
        dist = 300.0
        while dist <= min(reach, 1500.0):
            p = eye + d * dist
            g = trace(w, p + unreal.Vector(0, 0, 40), p - unreal.Vector(0, 0, 300), [])
            if g and abs(g.z - fl.z) < 40.0:                  # the same floor: not down in a pool or up on a ledge
                spots.append((dist, ang, g))
            dist += 150.0
    spots.sort(key=lambda t: -t[0])
    chosen = []
    for dist, ang, g in spots:                                # the farthest spots, at least 5 m from each other
        if all((g - c[2]).length() >= 500.0 for c in chosen): chosen.append((dist, ang, g))
        if len(chosen) == 3: break
    if len(chosen) < 3:
        for dist, ang, g in spots:
            if all((g - c[2]).length() >= 250.0 for c in chosen): chosen.append((dist, ang, g))
            if len(chosen) == 3: break
    print("CANDIDATES", m, len(spots), "floor", round(fl.z), "start", round(s.x), round(s.y), round(s.z))
    for (dist, ang, g), (mesh, sc, dz, msg) in zip(chosen, ITEMS):
        a = eas.spawn_actor_from_class(COLL, unreal.Vector(g.x, g.y, g.z + dz), unreal.Rotator(0, 0, ang))
        c = a.static_mesh_component
        c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_static_mesh(unreal.load_asset("/Game/Gorillooms/Meshes/Collectibles/" + mesh))
        c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
        a.set_actor_scale3d(unreal.Vector(sc, sc, sc)); a.set_editor_property("Message", msg); a.set_editor_property("Reach", 130.0)
        a.set_actor_label("Coll_" + mesh[3:]); a.set_folder_path("Collectibles")
        print("PLACED", m, mesh, round(g.x), round(g.y), round(g.z), "dist", round(dist), "ang", ang)
    if len(chosen) < 3: print("FEW", m, len(chosen))
    unreal.EditorLoadingAndSavingUtils.save_current_level()
unreal.EditorLoadingAndSavingUtils.load_map("/Game/Gorillooms/Maps/L_Jigokudani")
print("collectibles placed")
