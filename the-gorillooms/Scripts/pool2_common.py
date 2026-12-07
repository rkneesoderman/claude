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


def volume(cls, name, lo, hi, folder="Water", yaw=0.0):
    """Box volume from lo to hi. With yaw, lo/hi are the box's own (unturned) extents around its centre."""
    dm = unreal.DynamicMesh()
    s = [hi[k] - lo[k] for k in range(3)]
    unreal.GeometryScript_Primitives.append_box(dm, unreal.GeometryScriptPrimitiveOptions(), unreal.Transform(), s[0], s[1], s[2], 0, 0, 0, unreal.GeometryScriptPrimitiveOriginMode.BASE)
    o = unreal.GeometryScriptCreateNewVolumeFromMeshOptions(); o.set_editor_property("volume_type", cls)
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    xf = unreal.Transform(unreal.Vector((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]), unreal.Rotator(0, 0, yaw), unreal.Vector(1, 1, 1))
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

# ---------------- getting around: dry columns, ladders, lifts
def dry(name, centre, size, yaw=0.0, folder="Water"):
    """Non-water physics volume (beats the swim volume): inside it you walk, so you can climb steps out of a pool.
    centre = (x, y, zbottom), size = (sx, sy, sz) along the box's own axes."""
    cx, cy, z0 = centre
    v = volume(unreal.PhysicsVolume, name, (cx - size[0] / 2, cy - size[1] / 2, z0), (cx + size[0] / 2, cy + size[1] / 2, z0 + size[2]), folder, yaw)
    v.set_editor_property("water_volume", False); v.set_editor_property("priority", 10.0)
    return v


def _rot(ox, oy, yaw, lx, ly):
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    return (ox + lx * c - ly * s, oy + lx * s + ly * c)


def ladder(folder, x, y, into, deck_z, floor_z, mat, steps_mat=None, max_steps=6):
    """Chrome pool ladder on the pool edge at (x, y), deck top deck_z; into = yaw (deg) pointing into the water.
    Hidden 30 cm steps behind the rungs plus a dry column let a swimmer push forward on it and walk out."""
    lad = mesh("PoolLadder", folder, MESH("SM_PoolLadder"), (x, y, deck_z), into - 180.0, mats=[mat])
    lad.static_mesh_component.set_collision_profile_name("NoCollision")
    nk = max(1, min(max_steps, int((deck_z - floor_z) // 30)))
    for k in range(1, nk + 1):
        out = 22.0 + 20.0 * k
        top = deck_z - 30.0 * k
        bot = floor_z if k == nk else top - 40.0
        cx, cy = _rot(x, y, into, out / 2.0, 0.0)
        st = rbox("LadderStep_%d" % k, folder, (cx, cy, (top + bot) / 2.0), (out, 90.0, top - bot), into, steps_mat or mat)
        st.set_actor_hidden_in_game(True); st.static_mesh_component.set_cast_shadow(False); st.static_mesh_component.set_visibility(False)
    L = 42.0 + 20.0 * nk + 40.0
    cx, cy = _rot(x, y, into, L / 2.0, 0.0)
    zb = deck_z - 30.0 * nk - 45.0
    dry("LadderDry", (cx, cy, zb), (L, 90.0, deck_z + 60.0 - zb), into, folder)
    return lad


ELEV_W, ELEV_D, ELEV_H = 400.0, 320.0, 340.0     # freestanding shell round a BP_Elevator cabin


def elevator(loc, yaw, arrival, label, light=700.0):
    cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Elevator").generated_class()
    a = eas.spawn_actor_from_class(cls, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    a.set_editor_property("IsArrival", arrival)
    for c in a.get_components_by_class(unreal.TextRenderComponent):
        if c.get_name() == "Indicator": c.set_editor_property("text", label)
    for c in a.get_components_by_class(unreal.PointLightComponent):
        if c.get_name() == "CabinLight": c.set_editor_property("intensity", light)
    return tagit(a, "Elevator_Arrival" if arrival else "Elevator_Exit", "Gameplay")


def sign(folder, name, loc, yaw, text, size=22.0, color=(255, 214, 150)):
    t = eas.spawn_actor_from_class(unreal.TextRenderActor, unreal.Vector(*loc), unreal.Rotator(0, 0, yaw))
    tc = t.text_render
    tc.set_editor_property("text", text); tc.set_editor_property("world_size", size)
    tc.set_editor_property("horizontal_alignment", unreal.HorizTextAligment.EHTA_CENTER)
    tc.set_editor_property("vertical_alignment", unreal.VerticalTextAligment.EVRTA_TEXT_CENTER)
    tc.set_editor_property("text_render_color", unreal.Color(r=color[0], g=color[1], b=color[2], a=255))
    return tagit(t, name, folder)


POOL_LIFT_STOPS = [("SPA", "L_NightSpa"), ("PALM", "L_PalmRiver"), ("OCEAN", "L_OceanPool"),
                   ("LAP", "L_LapHall"), ("LVL 0", "L_Level0")]


def lift_buttons(el, folder, loc, yaw):
    """A second button panel on the cabin's right wall (inner face local y -110): one button per pool level.
    Each button is tagged LiftButton and carries its level name as its first component tag; BP_GorilloomsPC
    sends the lift there when it is clicked."""
    ox, oy, oz = loc
    btn_mat = None
    for c in el.get_components_by_class(unreal.StaticMeshComponent):
        if c.get_name() == "Button0": btn_mat = c.get_material(0)
    panel_mat = None
    for c in el.get_components_by_class(unreal.StaticMeshComponent):
        if c.get_name() == "ButtonPanel": panel_mat = c.get_material(0)
    def at(lx, ly): return _rot(ox, oy, yaw, lx, ly)
    px, py = at(-88.0, -109.2)
    pan = rbox("PoolPanel", folder, (px, py, oz + 115.0), (54.0, 1.5, 118.0), yaw, panel_mat or btn_mat, collide=False)
    pan.static_mesh_component.set_mobility(unreal.ComponentMobility.MOVABLE)
    pan.attach_to_actor(el, "", unreal.AttachmentRule.KEEP_WORLD, unreal.AttachmentRule.KEEP_WORLD, unreal.AttachmentRule.KEEP_WORLD, False)
    tx, ty = at(-88.0, -108.0)
    sign(folder, "PoolPanelTitle", (tx, ty, oz + 164.0), yaw + 90.0, "POOLS", size=7.0, color=(240, 240, 240))
    for i, (txt, lvl) in enumerate(POOL_LIFT_STOPS):
        z = oz + 148.0 - i * 20.0
        bx, by = at(-104.0, -106.5)
        b = rbox("PoolButton_" + lvl, folder, (bx, by, z), (9.0, 4.0, 9.0), yaw, btn_mat)
        m = b.static_mesh_component
        m.set_mobility(unreal.ComponentMobility.MOVABLE)
        m.set_editor_property("component_tags", [lvl])
        b.tags = list(b.tags) + ["LiftButton"]
        b.attach_to_actor(el, "", unreal.AttachmentRule.KEEP_WORLD, unreal.AttachmentRule.KEEP_WORLD, unreal.AttachmentRule.KEEP_WORLD, False)
        lx, ly = at(-80.0, -108.0)
        sign(folder, "PoolLabel_" + lvl, (lx, ly, z), yaw + 90.0, txt, size=7.0, color=(240, 240, 240))


def lift_core(folder, loc, yaw, mat, arrival, label, next_level=None, next_name=None, light=700.0, shell=True, trim=None, sign_color=(255, 214, 150)):
    """A lift: BP_Elevator whose door point is loc (floor height) facing yaw (into the room), inside a box shell
    (local x -ELEV_D..0, y +-ELEV_W/2) with a door hole. With next_level the cabin carries a hidden BP_LevelExit:
    step to the back of the cabin and it closes and takes you there. Returns the elevator."""
    ox, oy, oz = loc
    def piece(nm, lx0, lx1, ly0, ly1, z0, z1, m=None):
        cx, cy = _rot(ox, oy, yaw, (lx0 + lx1) / 2.0, (ly0 + ly1) / 2.0)
        return rbox(nm, folder, (cx, cy, oz + (z0 + z1) / 2.0), (lx1 - lx0, ly1 - ly0, z1 - z0), yaw, m or mat)
    hw = ELEV_W / 2.0
    if shell:
        piece("LiftFrontL", -20, 0, -hw, -62, 0, ELEV_H)
        piece("LiftFrontR", -20, 0, 62, hw, 0, ELEV_H)
        piece("LiftFrontHead", -20, 0, -62, 62, 220, ELEV_H)
        piece("LiftSideL", -ELEV_D, -20, -hw, -hw + 20, 0, ELEV_H)
        piece("LiftSideR", -ELEV_D, -20, hw - 20, hw, 0, ELEV_H)
        piece("LiftBack", -ELEV_D - 20, -ELEV_D, -hw, hw, 0, ELEV_H)
        piece("LiftTop", -ELEV_D - 20, 0, -hw, hw, ELEV_H, ELEV_H + 20)
        if trim:   # a thin frame round the door
            piece("LiftTrimL", 0, 3, -72, -62, 0, 230, trim); piece("LiftTrimR", 0, 3, 62, 72, 0, 230, trim)
            piece("LiftTrimHead", 0, 3, -72, 72, 220, 230, trim)
    el = elevator((ox, oy, oz), yaw, arrival, label, light)
    lift_buttons(el, folder, (ox, oy, oz), yaw)
    if next_level:
        ex_cls = unreal.load_asset("/Game/Gorillooms/Blueprints/BP_LevelExit").generated_class()
        cx, cy = _rot(ox, oy, yaw, -250.0, 0.0)
        ea = eas.spawn_actor_from_class(ex_cls, unreal.Vector(cx, cy, oz), unreal.Rotator(0, 0, yaw))
        ea.set_editor_property("NextLevel", next_level); ea.set_editor_property("Lift", el)
        for c in ea.get_components_by_class(unreal.PrimitiveComponent):
            if c.get_name() != "Trigger":
                c.set_visibility(False); c.set_hidden_in_game(True)
                try: c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
                except Exception: pass
        for c in ea.get_components_by_class(unreal.LightComponent):
            c.set_visibility(False)
        tagit(ea, "LevelExit", "Gameplay")
        if next_name:
            sx, sy = _rot(ox, oy, yaw, 4.0, 0.0)
            sign(folder, "NextSign", (sx, sy, oz + 273.0), yaw, "NEXT:  " + next_name, color=sign_color)
            lx, ly = _rot(ox, oy, yaw, 90.0, 0.0)
            point_light(folder, (lx, ly, oz + 200.0), 220.0, 300.0, kelvin=3000)
    return el

def floater(name, folder, sm, loc, yaw, mats, mass=6.0):
    """Pushable float: a physics body held at the waterline (no gravity, no tipping, no rising or sinking)."""
    a = mesh(name, folder, sm, loc, yaw, (1.0, 1.0, 1.0), mats, collide=True)
    c = a.static_mesh_component
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_collision_profile_name("PhysicsActor")
    bi = c.get_editor_property("body_instance")
    for k_, v_ in (("dof_mode", unreal.DOFMode.SIX_DOF), ("lock_z_translation", True), ("lock_x_rotation", True), ("lock_y_rotation", True),
                   ("override_mass", True), ("mass_in_kg_override", mass), ("linear_damping", 2.5), ("angular_damping", 4.0), ("enable_gravity", False), ("simulate_physics", True)):
        try: bi.set_editor_property(k_, v_)
        except Exception as e: print("body", k_, e)
    c.set_editor_property("body_instance", bi)
    c.set_simulate_physics(True); c.set_enable_gravity(False)
    a.tags = ["Gen", "Floater"]
    return a


def umbrella(name, folder, x, y, mat, h=230.0, r=1.5, pole=None):
    """Beach umbrella: a pole and a shallow cone canopy (radius r metres)."""
    box(name + "_Pole", folder, (x - 2.5, y - 2.5, 0), (x + 2.5, y + 2.5, h), pole or mat, collide=False)
    mesh(name + "_Canopy", folder, unreal.load_asset("/Engine/BasicShapes/Cone"), (x, y, h - 35), 0.0, (r * 2.0, r * 2.0, 0.42), [mat], collide=False)