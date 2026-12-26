import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import numpy as np, pytest
from getup import SAVED, fallen, get_up, landed, mirror

MOVES = json.loads(SAVED.read_text())


def test_knows_which_side_is_down():
    up = np.eye(3); assert landed(up) is None
    lying = lambda x, y: np.array([[0, 0, 1], [0, 1, 0], [x, y, 0]], float)
    assert [landed(lying(*a)) for a in ((-1, 0), (1, 0), (0, -1), (0, 1))] == ["front", "back", "left", "right"]


def test_mirror_swaps_arms():
    assert mirror(np.arange(8)).tolist() == [4, 5, 6, 7, 0, 1, 2, 3]


@pytest.mark.parametrize("side", ["front", "back", "left", "right"])
def test_gets_up_from_every_side(side):
    seeds = [s for s in range(6000, 6080) if landed(fallen(s)[1].xmat[1].reshape(3, 3)) == side][:4]
    assert seeds and all(get_up(s, MOVES)[1] for s in seeds)
