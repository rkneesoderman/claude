"""Extra meshes for the pool-art levels' second pass: a two-layer arcing waterfall curtain, a spray card, a flamingo
float, and simple (box) collision on the floats so they can be pushed around as physics bodies.
Run inside the Unreal Editor (Python). Uses the helpers in build_pool2_meshes.py (without rebuilding its meshes)."""
import unreal, math
_src = open(r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts\build_pool2_meshes.py", encoding="utf-8").read()
exec(_src.split('palm("SM2_Palm_A"')[0])
SML = unreal.EditorStaticMeshLibrary


def _down_rect(width, height, nx, ny):
    """Rectangle with x across (width) and d = 0..height down it, UV v growing downward: (dm, [(px, d)])."""
    dm = unreal.DynamicMesh()
    GP.append_rectangle_xy(dm, OPTS(), T(), width, height, nx, ny)
    pos = get_pos(dm); uvs = get_uvs(dm)
    i0 = max(range(len(pos)), key=lambda i: pos[i].y); i1 = min(range(len(pos)), key=lambda i: pos[i].y)
    flip = -1.0 if uvs[i0].y < uvs[i1].y else 1.0
    return dm, [(p.x, p.y * flip + height / 2.0) for p in pos]


def fall_curtain(name, width, height, throw):
    """Water leaving a lip at the origin along +X and falling to z = -height: x grows with sqrt(depth) (a thrown
    sheet), it narrows a little as it falls; a second layer just outside gives the fall some thickness."""
    out = unreal.DynamicMesh()
    for layer, (dx, narrow, wmul) in enumerate(((0.0, 0.10, 1.0), (3.0, 0.16, 0.9))):
        dm, pd = _down_rect(width * wmul, height, 8, 32)
        pts = []
        for (px, d) in pd:
            t = d / height
            pts.append(unreal.Vector(throw * math.sqrt(t) + dx * t + 1.0, px * (1.0 - narrow * t), -d))
        set_pos(dm, pts)
        E.append_mesh(out, dm, T())
    save(out, name, 80.0, complex_collision=False)


def card(name):
    """Vertical quad facing +X: y -50..50, z 0..100, UV v = 0 at the top."""
    dm, pd = _down_rect(100.0, 100.0, 1, 1)
    set_pos(dm, [unreal.Vector(0.0, px, 100.0 - d) for (px, d) in pd])
    save(dm, name, 80.0, complex_collision=False)


def flamingo():
    """Inflatable flamingo: an oval ring body, a curved neck and head rising at the front (+X), beak tip black."""
    dm = unreal.DynamicMesh()
    path = [unreal.Vector(62.0 * math.cos(2 * math.pi * k / 48), 46.0 * math.sin(2 * math.pi * k / 48), 0.0) for k in range(48)]
    GP.append_simple_swept_polygon(dm, OPTS(), T(), circle(19.0, 20), path, True, False, 1.0, 1.0, 0.0, 1.0)
    # neck: from the front of the ring, up and curling back, then the head leaning forward
    neck = []
    for k in range(17):
        t = k / 16.0
        neck.append((62.0 + 10.0 * math.sin(t * math.pi * 1.2) - 18.0 * t, 0.0, 8.0 + 105.0 * t))
    tube(dm, neck, 9.0, n=16)
    GP.append_sphere_lat_long(dm, OPTS(), T((50.0, 0.0, 118.0), (0, 0, 0), (1.25, 0.9, 0.95)), 13.0, 12, 16, CENTER)
    GP.append_cone(dm, OPTS(), T((63.0, 0.0, 116.0), (0.0, -115.0, 0.0)), 6.5, 3.5, 20.0, 12, 2, True, BASE)      # beak (pink part)
    GP.append_cone(dm, OPTS(1), T((80.5, 0.0, 107.5), (0.0, -140.0, 0.0)), 3.6, 0.8, 10.0, 12, 2, True, BASE)   # black tip
    for y in (-8.5, 8.5):
        GP.append_sphere_lat_long(dm, OPTS(1), T((56.0, y, 123.0)), 2.2, 6, 8, CENTER)                      # eyes
    for y in (-38.0, 38.0):                                                                              # wings
        GP.append_sphere_lat_long(dm, OPTS(), T((-8.0, y, 17.0), (0, 0, 0), (2.1, 0.75, 0.7)), 20.0, 10, 16, CENTER)
    GP.append_cone(dm, OPTS(), T((-62.0, 0.0, 8.0), (0.0, 55.0, 0.0)), 15.0, 3.0, 38.0, 12, 2, True, BASE)        # tail
    save(dm, "SM2_Flamingo", 55.0, complex_collision=False, slots=2)


def simple_box_collision(path):
    sm = unreal.load_asset(path)
    try: SML.remove_collisions(sm)
    except Exception as e: print("remove_collisions", e)
    enum = getattr(unreal, "ScriptCollisionShapeType", None) or getattr(unreal, "ScriptingCollisionShapeType")
    SML.add_simple_collisions(sm, enum.BOX)
    bs = sm.get_editor_property("body_setup")
    bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_DEFAULT)
    sm.set_editor_property("body_setup", bs)
    eal.save_asset(path); print("box collision", path.split("/")[-1])


fall_curtain("SM2_FallCurtain", 72.0, 184.0, 34.0)
fall_curtain("SM2_FallCurtainTall", 100.0, 300.0, 40.0)
card("SM2_Card")
flamingo()
simple_box_collision(FOLDER + "/SM2_InnerTube")
simple_box_collision(FOLDER + "/SM2_Flamingo")
print("extras meshes done")