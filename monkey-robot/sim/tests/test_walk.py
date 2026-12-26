import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import numpy as np
from walk import N, rollout, score_go, score_hold, spot


def test_same_seed_same_result():
    p = np.random.default_rng(0).normal(size=N)
    assert rollout(p, 1.0, 1, 3) == rollout(p, 1.0, 1, 3)


def test_holding_still_is_not_getting_there():
    r = rollout(np.zeros(N), 1.0, 3, 0, vary=False, goal=np.array([0.8, 0.0]))
    assert abs(r["progress"]) < 0.2 and not r["arrived"]


def test_spots_are_in_range_and_varied():
    s = np.array([spot(i) for i in range(50)]); far = np.hypot(*s.T)
    assert far.min() >= 0.6 and far.max() <= 1.0 and (s[:, 1] > 0).any() and (s[:, 1] < 0).any()


GOOD = dict(progress=.9, arrived=True, drift=.02, fell=False, time=8, head_up=1, height=.5, turned=0, clear=.8, one_hand=.5,
            slip=.1, plants=[12, 12], torque=.5)


def test_stage_one_wants_head_up_in_place():
    for worse in (dict(head_up=.2), dict(height=0), dict(drift=.5), dict(fell=True), dict(torque=2)):
        assert score_hold({**GOOD, **worse}, 8) < score_hold(GOOD, 8)


def test_stage_two_wants_to_arrive_head_up_without_dragging():
    for worse in (dict(head_up=.2), dict(progress=.1, arrived=False), dict(clear=0), dict(slip=4), dict(plants=[0, 24]), dict(fell=True)):
        assert score_go({**GOOD, **worse}, 15) < score_go(GOOD, 15)


def test_steady_push_up_keeps_head_up():
    for seed in range(5):
        r = rollout(np.zeros(N), 1.0, 6, seed)
        assert r["head_up"] > 0.95 and r["clear"] == 1 and not r["fell"]
