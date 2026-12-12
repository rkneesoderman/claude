import fake_unreal as fu


def test_fake_vector_math():
    V = fu.Vector
    assert V(1, 2, 3) + V(1, 1, 1) == V(2, 3, 4)


def test_fake_records_spawns_and_missing_assets():
    rec = fu.install()
    import unreal
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(1, 2, 3), unreal.Rotator(0, 0, 0))
    a.set_actor_label("X")
    unreal.load_asset("/Game/Nope/SM_Nothing")
    unreal.load_asset("/Game/Gorillooms/Blueprints/BP_Monkey")
    assert rec.actors[0].label == "X" and rec.actors[0].cls_name == "StaticMeshActor"
    assert rec.missing == ["/Game/Nope/SM_Nothing"]
    assert not isinstance(a, unreal.RecastNavMesh)


def test_fake_runs_an_existing_level_script_helpers():
    fu.install()
    import pool2_common as pc
    pc.box("B", "F", (0, 0, 0), (100, 100, 100), None)
    assert fu.REC.actors[-1].label == "B"


MATS = ["MR_Varnish", "MR_InnWood", "MR_WhiteWall", "MR_Mortar", "MR_RoofGrey", "MR_RoofGreen", "MR_SteelRust",
        "MR_Galv", "MR_YellowClamp", "MR_Banner", "MR_SignBrown", "MR_Gravel", "MR_Trail", "MR_IceBlue"]


def test_smoke_materials():
    rec = fu.run_script("build_jigoku_real_materials.py")
    for m in MATS:
        assert "/Game/Gorillooms/Materials/JigokuReal/" + m in rec.saved, m
    assert not rec.missing
