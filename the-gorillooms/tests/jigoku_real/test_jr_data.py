import os
import random
import pytest
from conftest import SCRIPTS
import jr_data
from jigoku_real import terrain

DATA = os.path.join(SCRIPTS, "jigoku_real_data")


@pytest.fixture(scope="module")
def both():
    return jr_data.Heights(DATA), terrain.read_grid(DATA)


def test_heights_match_the_numpy_reader(both):
    h, g = both
    rng = random.Random(3)
    for _ in range(200):
        x, y = rng.uniform(-1950, 530), rng.uniform(-730, 580)
        assert h.h(x, y) == pytest.approx(g.h(x, y), abs=1e-3)


def test_node_heights_are_exact(both):
    h, g = both
    assert h.node(10, 20) == pytest.approx(float(g.z[20, 10]), abs=1e-4)


def test_to_unreal():
    assert jr_data.U(10, 20, 850) == (1000.0, -2000.0, 5000.0)


def test_layout_loads():
    lay = jr_data.layout(DATA)
    assert len(lay["buildings"]) == 29
