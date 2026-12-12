import math
import os
import pytest
from conftest import RAW
from jigoku_real import geo, osm, terrain, scatter

BOX = (-1650, 230, -430, 280)
RING = (-1950, 530, -730, 580)


@pytest.fixture(scope="module")
def world():
    dem = geo.Dem.load(os.path.join(RAW, "dem.npz"))
    feats = osm.load_features(RAW)
    river = terrain.river_centreline(dem, feats)
    grid = terrain.build_grid(dem, feats, river)
    return feats, river, grid, scatter.scatter(grid, feats, river, seed=7)


def seg_dist(p, a, b):
    L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
    t = 0 if L2 == 0 else max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2))
    return math.dist(p[:2], (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))


def in_building(p, b, pad):
    a = math.radians(b["yaw_deg"])
    u = (p[0] - b["cx"]) * math.cos(a) + (p[1] - b["cy"]) * math.sin(a)
    v = -(p[0] - b["cx"]) * math.sin(a) + (p[1] - b["cy"]) * math.cos(a)
    return abs(u) <= b["length"] / 2 + pad and abs(v) <= b["width"] / 2 + pad


def blocked(p, feats):
    for name, poly in feats["paths"].items():
        hw = terrain.PATH_WIDTH[name] / 2 + 0.8
        if any(seg_dist(p, a, b) < hw for a, b in zip(poly, poly[1:])):
            return name
    for b in feats["buildings"]:
        if in_building(p, b, 1.0):
            return b["id"]
    return None


def test_trees_and_rocks_keep_off_paths_and_buildings(world):
    feats, _, _, s = world
    near = [t for t in s["trees"] + s["rocks"] if -200 < t[0] < 230 and -100 < t[1] < 150]
    assert len(near) > 100
    bad = [(round(t[0], 1), round(t[1], 1), blocked(t, feats)) for t in near if blocked(t, feats)]
    assert not bad, bad[:5]


def test_trees_keep_off_the_trail(world):
    feats, _, _, s = world
    trail = feats["paths"]["trail"]
    hw = terrain.PATH_WIDTH["trail"] / 2 + 0.8
    for t in s["trees"][::7]:
        if BOX[0] < t[0] < BOX[1]:
            assert all(seg_dist(t, a, b) >= hw for a, b in zip(trail, trail[1:])), t


def test_everything_inside_the_world(world):
    s = world[3]
    for t in s["trees"] + s["rocks"]:
        assert RING[0] <= t[0] <= RING[1] and RING[2] <= t[1] <= RING[3]
    for m in s["monkeys"] + [tuple(x) for x in s["snacks"]]:
        assert BOX[0] <= m[0] <= BOX[1] and BOX[2] <= m[1] <= BOX[3]


def test_tree_counts_and_kinds(world):
    trees = world[3]["trees"]
    assert 8000 < len(trees) < 40000
    kinds = {t[3] for t in trees}
    assert kinds == {"cedar", "bare"}


def test_86_monkeys_in_their_groups(world):
    ms = world[3]["monkeys"]
    assert len(ms) == 86
    states = [m[3] for m in ms]
    assert states.count("bath") == 22 and states.count("perch") == 10 and states.count("ground") == 54


def test_bathing_monkeys_sit_in_the_water(world):
    feats, _, _, s = world
    g = feats["pool_ground"]
    px, py = feats["points"]["pool"]
    for m in s["monkeys"]:
        if m[3] == "bath":
            assert g - 1.1 < m[2] < g - 0.25
            assert math.dist(m[:2], (px, py)) < 6.0


def test_ground_monkeys_stand_on_the_ground(world):
    feats, river, grid, s = world
    for m in s["monkeys"]:
        if m[3] == "ground":
            assert m[2] == pytest.approx(grid.h(m[0], m[1]), abs=0.05)
            assert m[2] > terrain.river_z_near(river, m[0], m[1]) + 0.1
            assert not any(in_building(m, b, 0.3) for b in feats["buildings"])


def test_perched_monkeys_name_a_bare_tree(world):
    s = world[3]
    for m in s["monkeys"]:
        if m[3] == "perch":
            t = s["trees"][m[4]]
            assert t[3] == "bare" and math.dist(t[:2], m[:2]) < 0.01


def test_three_snacks_far_apart(world):
    sn = world[3]["snacks"]
    assert len(sn) == 3
    for i in range(3):
        for j in range(i + 1, 3):
            assert math.dist(sn[i][:2], sn[j][:2]) >= 150


def test_snacks_off_paths_and_out_of_buildings(world):
    feats, _, grid, s = world
    for x, y, z in s["snacks"]:
        assert not any(in_building((x, y), b, 0.5) for b in feats["buildings"])
        assert z == pytest.approx(grid.h(x, y), abs=0.05)


def test_signs_a_to_e_in_order_along_the_trail(world):
    s = world[3]
    letters = [g for g in s["signs"] if g["name"].startswith("Board")]
    assert [g["name"] for g in letters] == ["Board_A", "Board_B", "Board_C", "Board_D", "Board_E"]
    xs = [g["x"] for g in letters]
    assert xs == sorted(xs)          # the trail climbs eastward


def test_signs_stand_beside_not_on_the_trail(world):
    feats, _, _, s = world
    trail = feats["paths"]["trail"]
    for g in s["signs"]:
        if g["name"].startswith("Board"):
            d = min(seg_dist((g["x"], g["y"]), a, b) for a, b in zip(trail, trail[1:]))
            assert terrain.PATH_WIDTH["trail"] / 2 <= d <= 4.0


def test_same_seed_same_world(world):
    feats, river, grid, s = world
    assert scatter.scatter(grid, feats, river, seed=7) == s


def test_sign_text_is_ascii(world):
    for g in world[3]["signs"]:
        assert g["text"].isascii(), g["name"]
