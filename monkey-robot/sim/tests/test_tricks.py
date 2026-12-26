import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import numpy as np, pytest
from tricks import SAVED, STILL, TRICKS, perform, play
from walk import HIGH, LOW

LEARNED = json.loads(SAVED.read_text())


@pytest.mark.parametrize("name", TRICKS)
def test_poses_are_within_reach_and_end_standing(name):
    keys = TRICKS[name][0](np.array(LEARNED[name]))
    assert all((q >= LOW - 1e-9).all() and (q <= HIGH + 1e-9).all() and t > 0 for q, t, _ in keys)
    assert np.allclose(keys[-1][0], STILL)
    assert play(keys, sum(t for _, t, _ in keys) + .01, STILL, 0, 0, [0, 0, 0]) is None


@pytest.mark.parametrize("name", TRICKS)
def test_learned_tricks_work_nearly_every_time(name):
    R = [perform(name, LEARNED[name], s) for s in range(30)]
    assert np.mean([r["ok"] for r in R]) >= .9 and max(r["deep"] for r in R) < 1
    if name in ("hop", "leap"): assert np.mean([r["air"] for r in R]) > .1
    if name == "leap": assert np.mean([r["forward"] for r in R]) > 10


def test_wave_lifts_his_right_hand_over_his_shoulder():
    top = []
    def look(m, d): top.append(d.geom("r_palm").xpos[2] - d.body("r_shoulder").xpos[2])
    perform("wave", LEARNED["wave"], 0, look)
    assert max(top) > .05
