"""BP_Monkey: a Japanese macaque Character (capsule + walking movement) assembled from SM3_Monkey* meshes, AI-possessed.
Its brain (EventGraph) is written separately with the graph DSL (see monkey_brain.dsl). Run inside the Unreal Editor."""
import unreal
at = unreal.AssetToolsHelpers.get_asset_tools(); eal = unreal.EditorAssetLibrary
PATH = "/Game/Gorillooms/Blueprints/BP_Monkey"
def JM(n): return unreal.load_asset("/Game/Gorillooms/Meshes/Jigoku/" + n)
def J(n): return unreal.load_asset("/Game/Gorillooms/Materials/Jigoku/" + n)

if eal.does_asset_exist(PATH):
    bp = unreal.load_asset(PATH)
else:
    fac = unreal.BlueprintFactory(); fac.set_editor_property("parent_class", unreal.Character)
    bp = at.create_asset("BP_Monkey", "/Game/Gorillooms/Blueprints", unreal.Blueprint, fac)
sds = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem)
BFL = unreal.SubobjectDataBlueprintFunctionLibrary

def objects():
    out = {}
    for h in sds.k2_gather_subobject_data_for_blueprint(bp):
        o = BFL.get_object(BFL.get_data(h))
        if o: out[o.get_name().replace("_GEN_VARIABLE", "")] = (h, o)
    return out

def add(parent, cls, name):
    have = objects()
    if name in have: return have[name]
    h, fail = sds.add_new_subobject(unreal.AddNewSubobjectParams(parent_handle=parent, new_class=cls, blueprint_context=bp))
    sds.rename_subobject(h, unreal.Text(name))
    return h, BFL.get_object(BFL.get_data(h))

have = objects()
cap_h, cap = have["CollisionCylinder"]
cap.set_editor_property("capsule_half_height", 32.0); cap.set_editor_property("capsule_radius", 20.0)
body_h, body = add(cap_h, unreal.StaticMeshComponent, "Body")
body.set_editor_property("static_mesh", JM("SM3_MonkeyBody")); body.set_material(0, J("M3_Fur"))
body.set_editor_property("relative_location", unreal.Vector(0, 0, 0))
face_h, face = add(body_h, unreal.StaticMeshComponent, "Face")
face.set_editor_property("static_mesh", JM("SM3_MonkeyFace")); face.set_material(0, J("M3_MonkeyFace")); face.set_material(1, J("M3_Eye"))
for nm, loc in (("LegFL", (15, 10, -4)), ("LegFR", (15, -10, -4)), ("LegBL", (-13, 10, -4)), ("LegBR", (-13, -10, -4))):
    lh, lg = add(body_h, unreal.StaticMeshComponent, nm)
    lg.set_editor_property("static_mesh", JM("SM3_MonkeyLimb")); lg.set_material(0, J("M3_Fur"))
    lg.set_editor_property("relative_location", unreal.Vector(*loc))
for _, (h, o) in objects().items():
    if isinstance(o, unreal.StaticMeshComponent):
        o.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION); o.set_editor_property("cast_shadow", True)
mv = objects()["CharMoveComp"][1]
for k, v in (("max_walk_speed", 150.0), ("orient_rotation_to_movement", True), ("rotation_rate", unreal.Rotator(0, 0, 420)),
             ("max_step_height", 30.0), ("walkable_floor_angle", 55.0), ("braking_deceleration_walking", 600.0), ("use_rvo_avoidance", True)):
    try: mv.set_editor_property(k, v)
    except Exception as e: print("move prop", k, e)
unreal.BlueprintEditorLibrary.compile_blueprint(bp)
cdo = unreal.get_default_object(bp.generated_class())
cdo.set_editor_property("auto_possess_ai", unreal.AutoPossessAI.PLACED_IN_WORLD_OR_SPAWNED)
cdo.set_editor_property("use_controller_rotation_yaw", False)
cdo.set_editor_property("ai_controller_class", unreal.AIController.static_class())
unreal.BlueprintEditorLibrary.compile_blueprint(bp)
print(eal.save_asset(PATH, only_if_is_dirty=False), sorted(objects().keys()))
