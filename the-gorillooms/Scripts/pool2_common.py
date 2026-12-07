"""Shared helpers for the pool-art levels (Ocean Pool, Lap Hall, Night Spa, Palm River).
Imported by the build_*.py level scripts, which run inside the Unreal Editor (Python)."""
import unreal, math

eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
eal = unreal.EditorAssetLibrary
CUBE = unreal.load_asset("/Engine/BasicShapes/Cube")
def PM(n): return unreal.load_asset("/Game/Gorillooms/Materials/Pool/" + n)
def P2(n): return unreal.load_asset("/Game/Gorillooms/Materials/Pool2/" + n)
def MESH(n): return unreal.load_asset("/Game/Gorillooms/Meshes/Pool/" + n)
def M2(n): return unreal.load_asset("/Game/Gorillooms/Meshes/Pool2/" + n)


def open_fresh_level(path):
    if eal.does_asset_exist(path):
        les.load_level(path)
        for a in eas.get_all_level_actors():
            if a.actor_has_tag("Gen"): a.destroy_actor()
    else:
        les.new_level(path, False)


def tagit(a, name, folder):
    a.set_actor_label(name); a.set_folder_path(folder); a.tags = ["Gen"]
    return a


def nocollide(a):
    m = a.static_mesh_component
    m.set_collision_profile_name("NoCollision"); m.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    return a


def box(name, folder, lo, hi, mat, collide=True, shadows=True):
    """Axis-aligned box from corner lo to corner hi (cm)."""
    lo, hi = [min(lo[k], hi[k]) for k in range(3)], [max(lo[k], hi[k]) for k in range(3)]
    c = [(lo[k] + hi[k]) / 2.0 for k in range(3)]; s = [hi[k] - lo[k] for k in range(3)]
    if min(s) <= 0.01: return None
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*c), unreal.Rotator(0, 0, 0))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(CUBE); m.set_material(0, mat); m.set_cast_shadow(shadows)
    a.set_actor_scale3d(unreal.Vector(s[0] / 100.0, s[1] / 100.0, s[2] / 100.0))
    tagit(a, name, folder)
    return a if collide else nocollide(a)


def rbox(name, folder, centre, size, yaw, mat, pitch=0.0, roll=0.0, collide=True):
    """Box of size (x, y, z) centred at centre, turned by yaw (and pitch/roll) degrees."""
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*centre), unreal.Rotator(roll, pitch, yaw))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(CUBE); m.set_material(0, mat)
    a.set_actor_scale3d(unreal.Vector(size[0] / 100.0, size[1] / 100.0, size[2] / 100.0))
    tagit(a, name, folder)
    return a if collide else nocollide(a)


def mesh(name, folder, sm, loc, yaw=0.0, scale=(1, 1, 1), mats=None, shadows=True, collide=True, pitch=0.0, roll=0.0):
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(roll, pitch, yaw))
    m = a.static_mesh_component
    m.set_mobility(unreal.ComponentMobility.STATIC); m.set_static_mesh(sm)
    for i, mt in enumerate(mats or []): m.set_material(i, mt)
    m.set_cast_shadow(shadows)
    a.set_actor_scale3d(unreal.Vector(*scale))
    tagit(a, name, folder)
    return a if collide else nocollide(a)


def point_light(folder, loc, lumens, radius, color=(1, 1, 1), kelvin=None, shadows=False, src=0.0):
    L = eas.spawn_actor_from_class(unreal.PointLight, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
    c = L.point_light_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS); c.set_editor_property("intensity", lumens)
    c.set_editor_property("attenuation_radius", radius); c.set_editor_property("cast_shadows", shadows)
    c.set_editor_property("source_radius", src)
    if kelvin: c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", kelvin)
    else: c.set_editor_property("light_color", unreal.Color(r=int(color[0] * 255), g=int(color[1] * 255), b=int(color[2] * 255), a=255))
    L.set_folder_path(folder); L.tags = ["Gen"]
    return L


def spot_light(folder, loc, lumens, radius, outer, kelvin=4000, shadows=True, pitch=-90.0, yaw=0.0, color=None):
    L = eas.spawn_actor_from_class(unreal.SpotLight, unreal.Vector(*loc), unreal.Rotator(0, pitch, yaw))
    c = L.spot_light_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS); c.set_editor_property("intensity", lumens)
    c.set_editor_property("attenuation_radius", radius); c.set_editor_property("cast_shadows", shadows)
    c.set_editor_property("outer_cone_angle", outer); c.set_editor_property("inner_cone_angle", outer * 0.6)
    if color: c.set_editor_property("light_color", unreal.Color(r=int(color[0] * 255), g=int(color[1] * 255), b=int(color[2] * 255), a=255))
    else: c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", kelvin)
    L.set_folder_path(folder); L.tags = ["Gen"]
    return L


def rect_light(folder, loc, lumens, radius, w, h, kelvin=4000, shadows=False, pitch=-90.0, yaw=0.0, barn=60.0, color=None):
    L = eas.spawn_actor_from_class(unreal.RectLight, unreal.Vector(*loc), unreal.Rotator(0, pitch, yaw))
    c = L.rect_light_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS); c.set_editor_property("intensity", lumens)
    c.set_editor_property("attenuation_radius", radius)
    c.set_editor_property("source_width", w); c.set_editor_property("source_height", h)
    c.set_editor_property("barn_door_angle", barn); c.set_editor_property("cast_shadows", shadows)
    if color: c.set_editor_property("light_color", unreal.Color(r=int(color[0] * 255), g=int(color[1] * 255), b=int(color[2] * 255), a=255))
    else: c.set_editor_property("use_temperature", True); c.set_editor_property("temperature", kelvin)
    L.set_folder_path(folder); L.tags = ["Gen"]
    return L


def volume(cls, name, lo, hi, folder="Water"):
    dm = unreal.DynamicMesh()
    s = [hi[k] - lo[k] for k in range(3)]
    unreal.GeometryScript_Primitives.append_box(dm, unreal.GeometryScriptPrimitiveOptions(), unreal.Transform(), s[0], s[1], s[2], 0, 0, 0, unreal.GeometryScriptPrimitiveOriginMode.BASE)
    o = unreal.GeometryScriptCreateNewVolumeFromMeshOptions(); o.set_editor_property("volume_type", cls)
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    xf = unreal.Transform(unreal.Vector((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]), unreal.Rotator(0, 0, 0), unreal.Vector(1, 1, 1))
    res = unreal.GeometryScript_NewAssetUtils.create_new_volume_from_mesh(dm, world, xf, name, o)
    v = res[0] if isinstance(res, tuple) else res
    return tagit(v, name, folder)


def swim(name, lo, hi, tint=(0.5, 0.85, 0.9)):
    """Swimmable water (physics volume) plus an underwater look that starts a little below the surface."""
    wv = volume(unreal.PhysicsVolume, "Swim_" + name, lo, hi)
    wv.set_editor_property("water_volume", True); wv.set_editor_property("fluid_friction", 0.35)
    uv = volume(unreal.PostProcessVolume, "Underwater_" + name, lo, (hi[0], hi[1], hi[2] - 25))
    st = uv.settings
    for k, val in (("scene_color_tint", unreal.LinearColor(tint[0], tint[1], tint[2], 1)), ("bloom_intensity", 1.2), ("vignette_intensity", 0.7)):
        st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)
    uv.set_editor_property("settings", st); uv.set_editor_property("priority", 5.0); uv.set_editor_property("blend_radius", 30.0)
    return wv


def sun(pitch, yaw, intensity, kelvin=5600, shadows=True, scatter=1.0):
    s = eas.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2000), unreal.Rotator(0, pitch, yaw))
    lc = s.light_component
    lc.set_mobility(unreal.ComponentMobility.MOVABLE); lc.set_editor_property("intensity", intensity)
    lc.set_editor_property("use_temperature", True); lc.set_editor_property("temperature", kelvin)
    lc.set_editor_property("atmosphere_sun_light", True); lc.set_editor_property("cast_shadows", shadows)
    lc.set_editor_property("volumetric_scattering_intensity", scatter)
    return tagit(s, "Sun", "Atmosphere")


def sky(intensity=1.0, atmosphere=True):
    if atmosphere: tagit(eas.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0)), "SkyAtmosphere", "Atmosphere")
    skl = eas.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 1500), unreal.Rotator(0, 0, 0))
    c = skl.light_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_editor_property("real_time_capture", atmosphere); c.set_editor_property("intensity", intensity)
    return tagit(skl, "SkyLight", "Atmosphere")


def fog(density, color, volumetric=False, start=0.0):
    f = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    fc = f.component
    fc.set_editor_property("fog_density", density); fc.set_editor_property("fog_inscattering_luminance", unreal.LinearColor(color[0], color[1], color[2], 1.0))
    fc.set_editor_property("enable_volumetric_fog", volumetric); fc.set_editor_property("start_distance", start)
    return tagit(f, "Fog", "Atmosphere")


def post(settings):
    """Unbound post process. settings = [(name, value), ...]; each gets its override flag."""
    p = eas.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    p.set_editor_property("unbound", True)
    st = p.settings
    for k, val in settings:
        try:
            st.set_editor_property("override_" + k, True); st.set_editor_property(k, val)
        except Exception as e: print("post: skip", k, e)
    p.set_editor_property("settings", st)
    return tagit(p, "PostProcess", "Atmosphere")


def player_start(loc, yaw):
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    return tagit(ps, "PlayerStart", "Gameplay")


def ambience(asset="/Game/Gorillooms/Audio/SW_PoolAmbience", volume_mult=0.3):
    wv = unreal.load_asset(asset)
    if not wv: return None
    s = eas.spawn_actor_from_class(unreal.AmbientSound, unreal.Vector(0, 0, 150), unreal.Rotator(0, 0, 0))
    ac = s.get_component_by_class(unreal.AudioComponent)
    ac.set_editor_property("sound", wv); ac.set_editor_property("volume_multiplier", volume_mult)
    ac.set_editor_property("allow_spatialization", False); ac.set_editor_property("auto_activate", True)
    return tagit(s, "Ambience", "Atmosphere")


def finish():
    gm = unreal.load_asset("/Game/FirstPerson/Blueprints/BP_FirstPersonGameMode").generated_class()
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_world_settings().set_editor_property("default_game_mode", gm)
    les.save_current_level()


# ---------------- Palm River layout (shared by the mesh builder and the level builder)
RIVER_W = 380.0          # channel width between the walls
RIVER_FLOOR = -110.0     # wading depth: the player walks the river bed, water at the waist
RIVER_WATER = -15.0
RIVER_CTRL = [(700, 700), (1700, 520), (2700, 760), (3500, 650), (4150, 1050), (4250, 1900), (3750, 2600),
              (2900, 2750), (2100, 2500), (1300, 2780), (650, 2450), (420, 1600)]


def river_path(n=192):
    """Closed Catmull-Rom loop through RIVER_CTRL, n samples: [(x, y)]."""
    P = RIVER_CTRL; m = len(P); out = []
    for k in range(n):
        t = k * m / float(n); i = int(t); u = t - i
        p0, p1, p2, p3 = P[(i - 1) % m], P[i % m], P[(i + 1) % m], P[(i + 2) % m]
        q = []
        for d in range(2):
            a, b, c, e = p0[d], p1[d], p2[d], p3[d]
            q.append(0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (-a + 3 * b - 3 * c + e) * u * u * u))
        out.append((q[0], q[1]))
    return out


def river_frames(pts=None):
    pts = pts or river_path(); n = len(pts); fr = []
    for i in range(n):
        a, b = pts[(i - 1) % n], pts[(i + 1) % n]
        yaw = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        fr.append((pts[i][0], pts[i][1], yaw))
    return fr