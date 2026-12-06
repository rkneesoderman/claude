"""Curved, sagging cable meshes for the holes in the Level 0 ceiling (Geometry Script).
Origin = the anchor midpoint at the ceiling plane; the cable hangs in the XZ plane."""
import unreal, math
GP = unreal.GeometryScript_Primitives; NA = unreal.GeometryScript_NewAssetUtils; AU = unreal.GeometryScript_AssetUtils
eal = unreal.EditorAssetLibrary; FOLDER = "/Game/Gorillooms/Meshes/Level0"; eal.make_directory(FOLDER)
OPTS = unreal.GeometryScriptPrimitiveOptions()


def save(dm, name):
    path = FOLDER + "/" + name
    sm = unreal.load_asset(path) if eal.does_asset_exist(path) else None
    if sm: AU.copy_mesh_to_static_mesh(dm, sm, unreal.GeometryScriptCopyMeshToAssetOptions(), unreal.GeometryScriptMeshWriteLOD())
    else:
        o = unreal.GeometryScriptCreateNewStaticMeshAssetOptions(); o.set_editor_property("enable_collision", False)
        sm, _ = NA.create_new_static_mesh_asset_from_mesh(dm, path, o)
    eal.save_asset(path); print("mesh", name)


def cable(pts, r=1.1):
    dm = unreal.DynamicMesh()
    circ = [unreal.Vector2D(r * math.cos(2 * math.pi * k / 8), r * math.sin(2 * math.pi * k / 8)) for k in range(8)]
    GP.append_simple_swept_polygon(dm, OPTS, unreal.Transform(), circ, [unreal.Vector(*p) for p in pts], False, True, 1.0, 1.0, 0.0, 1.0)
    return dm


def droop(span, sag, up=26.0, n=24):
    """Catenary-like U between two anchors above the ceiling (z = up), dipping `sag` below the ceiling."""
    pts = []
    for k in range(n + 1):
        t = k / n; x = -span / 2 + span * t
        z = up - (up + sag) * (1.0 - (2.0 * t - 1.0) ** 2) ** 0.85
        pts.append((x, 0.0, z))
    return cable(pts)


def loose_end(length=78.0, curl=16.0, n=20):
    """Cable that comes down through the hole and curls at its free end."""
    pts = []
    for k in range(n + 1):
        t = k / n; z = 26.0 - (26.0 + length) * t
        x = 6.0 * math.sin(t * 2.2) + curl * max(0.0, t - 0.7) ** 2 * 11.0
        pts.append((x, 0.0, z))
    return cable(pts, 1.0)


save(droop(54.0, 42.0), "SM_WireDroop_A")
save(droop(74.0, 70.0), "SM_WireDroop_B")
save(droop(46.0, 28.0), "SM_WireDroop_C")
save(loose_end(), "SM_WireLoose")
print("wires built")
