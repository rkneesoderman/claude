import math
import numpy as np
import pytest
from conftest import RAW
import os
from jigoku_real import geo, osm, terrain

WALKED = ("trailhead_steps", "trail", "ramp", "pool_path", "riverbed_path", "geyser_path", "pool_far", "inn_path")
BRIDGES = ("pool_bridge_w", "pool_bridge_e", "west_bridge", "main_bridge", "canal_bridge")


@pytest.fixture(scope="module")
def world():
    dem = geo.Dem.load(os.path.join(RAW, "dem.npz"))
    feats = osm.load_features(RAW)
    river = terrain.river_centreline(dem, feats)
    grid = terrain.build_grid(dem, feats, river)
    return dem, feats, river, grid


def samples(poly, step=1.0):
    out = []
    for (x0, y0), (x1, y1) in zip(poly, poly[1:]):
        n = max(1, int(math.dist((x0, y0), (x1, y1)) / step))
        out += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
    return out + [poly[-1]]


def test_grid_round_trip(world, tmp_path):
    g = world[3]
    terrain.write_grid(g, str(tmp_path))
    g2 = terrain.read_grid(str(tmp_path))
    assert (g2.nx, g2.ny, g2.x0, g2.y0, g2.d) == (g.nx, g.ny, g.x0, g.y0, g.d)
    assert np.abs(g2.z - g.z).max() <= 0.011        # stored in 2 cm units


def test_grid_extent(world):
    g = world[3]
    assert g.x0 == -1950 and g.y0 == -730 and g.d == 2.0
    assert g.x0 + (g.nx - 1) * g.d >= 530 and g.y0 + (g.ny - 1) * g.d >= 580


@pytest.mark.parametrize("name", WALKED)
def test_walked_profiles_have_no_lips(world, name):
    prof = world[3].profiles[name]
    assert max(math.dist(a[:2], b[:2]) for a, b in zip(prof, prof[1:])) <= 1.01
    worst = max(abs(b[2] - a[2]) for a, b in zip(prof, prof[1:]))
    assert worst <= 0.45, f"{name}: {worst:.2f} m lip"


@pytest.mark.parametrize("name", WALKED)
def test_walked_profiles_follow_the_path(world, name):
    prof = world[3].profiles[name]
    poly = world[1]["paths"][name]
    assert math.dist(prof[0][:2], poly[0]) < 0.01 and math.dist(prof[-1][:2], poly[-1]) < 0.01


@pytest.mark.parametrize("name", WALKED)
def test_ground_sits_just_under_the_ribbon(world, name):
    """The ribbon lies 3 cm above the profile: the ground must not poke through it, nor drop away under it."""
    g = world[3]
    hw = terrain.PATH_WIDTH[name] / 2
    prof = g.profiles[name]
    bad = []
    for a, b in zip(prof, prof[1:]):
        L = math.dist(a[:2], b[:2])
        if L < 1e-6:
            continue
        nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
        for side in (-hw, 0.0, hw):
            gz = g.h(a[0] + nx * side, a[1] + ny * side)
            if not (a[2] - 0.6 <= gz <= a[2] + 0.25):
                bad.append((round(a[0]), round(a[1]), side, round(gz - a[2], 2)))
    assert len(bad) <= max(2, len(prof) * 0.01), bad[:10]     # allowance: hairpins and junctions


def test_paths_meet_without_steps(world):
    """Where one walked path starts on another, both profiles agree within 10 cm."""
    prof = world[3].profiles
    for name, p in prof.items():
        for end in (p[0], p[-1]):
            for other, q in prof.items():
                if other == name:
                    continue
                d, z = min((math.dist(end[:2], c[:2]), c[2]) for c in q)
                if d < 1.0:
                    assert abs(z - end[2]) <= 0.10, (name, other, end, z)


def test_river_runs_downhill_westward(world):
    river = world[2]
    assert river[0][0] < -1900 and river[-1][0] > 500        # listed from downstream (west) to upstream
    assert max(math.dist(a[:2], b[:2]) for a, b in zip(river, river[1:])) <= 4.5
    zs = [p[2] for p in river]
    assert all(b >= a for a, b in zip(zs, zs[1:]))


def test_river_heights_match_survey(world):
    river = world[2]
    def zat(x):
        return min(river, key=lambda p: abs(p[0] - x))[2]
    assert zat(-526) == pytest.approx(797, abs=4)
    assert zat(109) == pytest.approx(846, abs=5)


@pytest.mark.parametrize("name", BRIDGES)
def test_bridges_clear_the_water(world, name):
    g, river = world[3], world[2]
    poly = world[1]["paths"][name]
    mx, my = [sum(c) / len(poly) for c in zip(*poly)]
    near = min(river, key=lambda p: math.dist((p[0], p[1]), (mx, my)))
    if math.dist((near[0], near[1]), (mx, my)) > 15:
        pytest.skip("bridge is not over the river")
    for x, y in (poly[0], poly[-1]):
        assert g.h(x, y) - near[2] >= 1.5, (name, g.h(x, y), near[2])


def test_bank_paths_stay_above_the_water(world):
    g, river = world[3], world[2]
    for name in WALKED:
        if name == "riverbed_path":
            continue
        for x, y in samples(world[1]["paths"][name], 4.0):
            p = min(river, key=lambda q: (q[0] - x) ** 2 + (q[1] - y) ** 2)
            if math.dist((p[0], p[1]), (x, y)) < 15:
                assert g.h(x, y) > p[2] + 0.5, (name, x, y)


def test_park_building_ground(world):
    assert world[3].h(3.6, 13.8) == pytest.approx(854.6, abs=1.0)


def test_heights_fit_uint16(world):
    z = world[3].z
    assert z.min() > terrain.BASE_M and z.max() < terrain.BASE_M + 65535 * terrain.SCALE_M
