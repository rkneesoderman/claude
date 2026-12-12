import math
import pytest
from conftest import RAW
from jigoku_real import osm

BOX = (-1650, 230, -430, 280)


@pytest.fixture(scope="module")
def feats():
    return osm.load_features(RAW)


def plen(p):
    return sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1))


def test_29_buildings(feats):
    assert len(feats["buildings"]) == 29


def test_8_korakukan_buildings(feats):
    assert sum(b["kind"] == "korakukan" for b in feats["buildings"]) == 8


def test_6_sheds_and_4_scenery(feats):
    kinds = [b["kind"] for b in feats["buildings"]]
    assert kinds.count("shed") == 7          # 6 inn sheds + the shed by the teahouse
    assert kinds.count("scenery") == 4


def test_park_building_footprint(feats):
    (p,) = [b for b in feats["buildings"] if b["kind"] == "park"]
    assert p["cx"] == pytest.approx(3.6, abs=0.5) and p["cy"] == pytest.approx(13.8, abs=0.5)
    assert p["length"] == pytest.approx(15.9, abs=0.3) and p["width"] == pytest.approx(15.1, abs=0.3)
    assert min(abs(p["yaw_deg"] - 11.8), abs(p["yaw_deg"] - 191.8)) < 2


def test_trail_is_continuous_and_right_length(feats):
    t = feats["paths"]["trail"]
    assert plen(t) == pytest.approx(1575, abs=15)
    assert math.dist(t[0], (-1429.3, -199.9)) < 1
    assert math.dist(t[-1], (-73.3, -16.6)) < 1
    assert max(math.dist(t[i], t[i + 1]) for i in range(len(t) - 1)) < 80   # OSM has one 72 m straight inside way 164409620


def test_55_steps_length(feats):
    assert plen(feats["paths"]["steps55"]) == pytest.approx(22.8, abs=0.5)


def test_all_path_keys_present(feats):
    for k in ("trailhead_steps", "trail", "steps55", "ramp", "pool_path", "pool_bridge_w", "pool_bridge_stair",
              "pool_bridge_e", "pool_steps", "west_bridge", "main_bridge", "inn_steps", "canal_bridge", "inn_path",
              "geyser_path", "pool_far"):
        assert len(feats["paths"][k]) >= 2, k


def test_playable_things_inside_box(feats):
    for b in feats["buildings"]:
        if b["kind"] != "scenery":
            assert BOX[0] <= b["cx"] <= BOX[1] and BOX[2] <= b["cy"] <= BOX[3], b
    for k, (x, y) in feats["points"].items():
        assert BOX[0] <= x <= BOX[1] and BOX[2] <= y <= BOX[3], k


def test_canal_runs_west_from_the_ramp(feats):
    c = feats["canal"]
    assert c[0][0] == pytest.approx(-108, abs=2) and c[-1][0] == pytest.approx(-393, abs=2)
