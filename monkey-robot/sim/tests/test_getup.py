import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import mujoco, numpy as np, pytest
from getup import SAVED, STAND, fallen, get_up, landed, mirror
from monkey import make_model, overlap
from walk import rollout, spot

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


def test_never_goes_into_himself():
    deepest = [0.0]
    def look(m, d): deepest[0] = max(deepest[0], overlap(d))
    for seed in range(6100, 6116): get_up(seed, MOVES, look)
    for seed in range(4): rollout(STAND, 0.3, 6, seed, look, goal=spot(seed))
    assert 0 < deepest[0] < 1                       # millimetres: he does touch himself, but never goes in


def test_overlap_notices_a_hand_inside_the_body():
    m = make_model(); d = mujoco.MjData(m); mujoco.mj_forward(m, d)
    assert overlap(d) < 0.5
    d.qpos[7:15] = [-1.2, 0, 2.4, 0] * 2; d.qpos[8] = d.qpos[12] = -0.4; mujoco.mj_forward(m, d)
    assert overlap(d) > 5
