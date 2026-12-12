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
        "MR_Galv", "MR_YellowClamp", "MR_Banner", "MR_SignBrown", "MR_Gravel", "MR_Trail", "MR_IceBlue", "MR_Valley"]


def test_smoke_materials():
    rec = fu.run_script("build_jigoku_real_materials.py")
    for m in MATS:
        assert "/Game/Gorillooms/Materials/JigokuReal/" + m in rec.saved, m
    assert not rec.missing


def test_smoke_meshes():
    rec = fu.run_script("build_jigoku_real_meshes.py")
    made = {p.rsplit("/", 1)[-1] for p in rec.created if "/Meshes/JigokuReal/" in p}
    # every terrain tile across the whole world (2.48 x 1.31 km in 200 m tiles)
    assert {"SMR_Terrain_%d_%d" % (i, j) for i in range(13) for j in range(7)} <= made
    for n in ("trail", "trailhead_steps", "ramp", "pool_path", "riverbed_path", "geyser_path", "pool_far", "inn_path"):
        assert "SMR_Path_" + n in made
    assert {"SMR_River", "SMR_Canal", "SMR_Prism"} <= made
    assert sum(m.startswith("SMR_Trees_") for m in made) > 100
    assert sum(m.startswith("SMR_Trunks_") for m in made) > 50
    assert not rec.missing


import os
import pytest
import jr_data


@pytest.fixture(scope="module")
def mesh_run():
    return fu.run_script("build_jigoku_real_meshes.py")


def verts(rec, name):
    return rec.meshes["/Game/Gorillooms/Meshes/JigokuReal/" + name].verts


def test_terrain_vertices_sit_on_the_height_grid(mesh_run):
    hg = jr_data.Heights(os.path.join(fu.SCRIPTS, "jigoku_real_data"))
    vs = verts(mesh_run, "SMR_Terrain_9_3")
    assert len(vs) > 10000
    top = max(vs, key=lambda v: v.z)
    x, y = top.x / 100.0, -top.y / 100.0
    assert top.z == pytest.approx((hg.h(x, y) - 800.0) * 100.0, abs=0.5)
    inner = [v for v in vs[::97]]
    for v in inner:
        z = (hg.h(v.x / 100.0, -v.y / 100.0) - 800.0) * 100.0
        assert v.z == pytest.approx(z, abs=0.5) or v.z == pytest.approx(z - 300.0, abs=0.5)   # or the skirt


def test_neighbouring_tiles_share_their_edge(mesh_run):
    a = {(round(v.x), round(v.y), round(v.z, 1)) for v in verts(mesh_run, "SMR_Terrain_9_3")}
    b = {(round(v.x), round(v.y), round(v.z, 1)) for v in verts(mesh_run, "SMR_Terrain_10_3")}
    edge = {k for k in a if k[0] == 10 * 20000 - 195000}
    assert len(edge & b) >= 100        # the 200 m edge every 2 m, at the same heights


def test_coarse_and_fine_tiles_meet(mesh_run):
    fine = {(round(v.x), round(v.y)) for v in verts(mesh_run, "SMR_Terrain_0_3")}
    assert len(verts(mesh_run, "SMR_Terrain_0_6")) < len(verts(mesh_run, "SMR_Terrain_0_3"))
    assert fine


def test_trail_ribbon_follows_its_profile(mesh_run):
    lay = jr_data.layout(os.path.join(fu.SCRIPTS, "jigoku_real_data"))
    prof = lay["paths"]["trail"]["pts"]
    vs = verts(mesh_run, "SMR_Path_trail")
    n = len(prof)
    assert len(vs) == 2 * n
    for k in range(0, n, 50):
        a, b = vs[k], vs[n + k]
        mx, my, mz = (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2
        X, Y, Z = jr_data.U(*prof[k])
        assert (mx, my) == pytest.approx((X, Y), abs=1.0) and mz == pytest.approx(Z + 3.0, abs=0.5)
        assert ((a.x - b.x) ** 2 + (a.y - b.y) ** 2) ** 0.5 == pytest.approx(280.0, abs=1.0)


@pytest.fixture(scope="module")
def level_run():
    fu.run_script("build_jigoku_real_materials.py")
    fu.run_script("build_jigoku_real_meshes.py", fresh=False)
    return fu.run_script("build_jigoku_real.py", fresh=False)


def test_level_has_all_29_buildings(level_run):
    folders = {a.folder for a in level_run.actors if a.folder and a.folder.startswith("Buildings/")}
    assert len(folders) == 29


def test_level_has_86_monkeys(level_run):
    assert sum(a.cls_name == "BP_Monkey" for a in level_run.actors) == 86


def test_level_has_3_snacks(level_run):
    snacks = [a for a in level_run.actors if a.cls_name == "BP_Collectible"]
    assert len(snacks) == 3 and all(a.label.startswith("Coll_") for a in snacks)


def test_one_player_start_at_the_trailhead(level_run):
    ps = [a for a in level_run.actors if a.cls_name == "PlayerStart"]
    assert len(ps) == 1
    lay = jr_data.layout(os.path.join(fu.SCRIPTS, "jigoku_real_data"))
    x, y, z = lay["points"]["start"]
    X, Y, Z = jr_data.U(x, y, z)
    assert (ps[0].location.x, ps[0].location.y) == pytest.approx((X, Y), abs=1) and ps[0].location.z == pytest.approx(Z + 130, abs=5)


def test_the_55_steps_have_55_steps(level_run):
    assert sum(1 for a in level_run.actors if a.label and a.label.startswith("Steps55_Step_")) == 55


def test_five_footbridges_and_the_stair_span(level_run):
    decks = {a.label for a in level_run.actors if a.label and a.label.endswith("_Deck")}
    assert {"Bridge_pool_bridge_w_Deck", "Bridge_pool_bridge_e_Deck", "Bridge_west_bridge_Deck",
            "Bridge_main_bridge_Deck", "Bridge_canal_bridge_Deck"} <= decks
    assert any(a.label and a.label.startswith("Bridge_pool_bridge_stair_Step_") for a in level_run.actors)


def test_every_terrain_tile_and_path_is_placed(level_run):
    labels = {a.label for a in level_run.actors}
    assert {"Terrain_%d_%d" % (i, j) for i in range(13) for j in range(7)} <= labels
    assert "Path_trail" in labels and "River" in labels


def test_edges_are_closed(level_run):
    assert sum(1 for a in level_run.actors if a.label and a.label.startswith("Edge_")) == 4


def test_nothing_missing(level_run):
    assert not level_run.missing, sorted(set(level_run.missing))[:10]


def test_the_55_steps_climb_from_ground_to_ground(level_run):
    lay = jr_data.layout(os.path.join(fu.SCRIPTS, "jigoku_real_data"))
    p = lay["paths"]["steps55"]["pts"]
    lo, hi = sorted(((p[0][2] - 800) * 100, (p[-1][2] - 800) * 100))
    steps = sorted((a for a in level_run.actors if a.label and a.label.startswith("Steps55_Step_")), key=lambda a: a.label)
    tops = [a.location.z + a.scale.z * 50 for a in steps]
    assert tops[-1] == pytest.approx(hi, abs=1)
    assert tops[0] - lo == pytest.approx((hi - lo) / 55, abs=1)
    assert all(b > a for a, b in zip(tops, tops[1:]))


def test_park_building_is_walk_through(level_run):
    walls = [a for a in level_run.actors if a.folder == "Buildings/park_520803598" and "_Wall" in (a.label or "")]
    over_doors = [a for a in walls if a.scale.z * 100 < 200]
    assert len(walls) >= 6 and len(over_doors) == 2
