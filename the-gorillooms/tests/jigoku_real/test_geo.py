import os
import pytest
from conftest import RAW
from jigoku_real import geo


def test_origin_is_zero():
    x, y = geo.to_local(36.7325, 138.4620)
    assert abs(x) < 1e-9 and abs(y) < 1e-9


def test_round_trip_within_a_millimetre():
    lat, lon = geo.to_latlon(-1467.0, -176.0)
    x, y = geo.to_local(lat, lon)
    assert abs(x + 1467) < 1e-3 and abs(y + 176) < 1e-3


@pytest.fixture(scope="module")
def dem():
    return geo.Dem.load(os.path.join(RAW, "dem.npz"))


def test_trailhead_height(dem):
    assert dem.h(-1467, -176) == pytest.approx(811.5, abs=1.5)


def test_park_building_height(dem):
    assert dem.h(3.6, 13.8) == pytest.approx(854.6, abs=1.5)


def test_to_unreal():
    assert geo.to_unreal(10, 20, 850) == (1000, -2000, 5000)
