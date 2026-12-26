import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import mujoco, numpy as np, pytest
from monkey import BARE, PADS, SHOULDER_Y, SHOULDER_Z, make_model
from walk import N, arm, rollout, score_go, score_hold, spot, wobble

saved = pathlib.Path(__file__).parents[1] / "walk.json"
LEARNED = np.array(list(json.loads(saved.read_text())["walk"].values()))


def test_same_seed_same_result():
    p = np.random.default_rng(0).normal(size=N)
    assert rollout(p, 1.0, 1, 3) == rollout(p, 1.0, 1, 3)


def test_arm_puts_the_wrist_where_asked():
    m = make_model(); d = mujoco.MjData(m)
    for want in ([.02, .01, -.15], [-.04, -.012, -.13], [.05, .03, -.12]):
        d.qpos[11:14] = arm(*want); mujoco.mj_forward(m, d)
        assert np.allclose(d.body("l_hand").xpos - [0, SHOULDER_Y, SHOULDER_Z], want, atol=1e-6)


def test_spots_are_in_range_and_varied():
    s = np.array([spot(i) for i in range(50)]); far = np.hypot(*s.T)
    assert far.min() >= 0.5 and far.max() <= 1.0 and (s[:, 1] > 0).any() and (s[:, 1] < 0).any()


GOOD = dict(progress=1, arrived=True, drift=.02, fell=False, time=12, when=5, head_up=1, clear=1, slip=.1, plants=[10, 10], torque=.5,
            roll=1, pitch=1, twist=10, bob=.1, shake=5)


def test_stage_one_wants_head_up_calm_and_in_place():
    for worse in (dict(head_up=.2), dict(clear=0), dict(drift=.5), dict(fell=True), dict(torque=2), dict(shake=30)):
        assert score_hold({**GOOD, **worse}, 12) < score_hold(GOOD, 12)


def test_stage_two_wants_a_smooth_walk():
    for worse in (dict(head_up=.2), dict(progress=.1, arrived=False), dict(clear=0), dict(slip=4), dict(plants=[0, 24]), dict(fell=True),
                  dict(roll=6), dict(pitch=6), dict(twist=60), dict(bob=2), dict(shake=30)):
        assert score_go({**GOOD, **worse}, 12) < score_go(GOOD, 12)


@pytest.mark.parametrize("grip", [BARE, PADS])
def test_saved_walk_holds_through_shoves_and_gets_there(grip):
    for seed in range(5):
        assert not rollout(LEARNED, grip, 5, seed, shove=0.2)["fell"]
        r = rollout(LEARNED, grip, 14, seed, goal=spot(seed))
        assert r["arrived"] and not r["fell"] and r["clear"] > 0.98
