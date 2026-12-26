import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import mujoco, numpy as np, pytest
from monkey import BARE, PADS, SHOULDER_Y, SHOULDER_Z, make_model
from walk import N, arm, rollout, score_go, score_hold, spot, targets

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


GOOD = dict(progress=1, arrived=True, drift=.02, fell=False, time=12, when=5, head_up=1, clear=1, slip=.1, plants=[10, 10], torque=.5, tilt=1, swing=.07, speed=.3,
            roll=1, pitch=1, twist=10, bob=.1, shake=5)


def test_stage_one_wants_head_up_calm_and_in_place():
    for worse in (dict(head_up=.2), dict(clear=0), dict(drift=.5), dict(fell=True), dict(torque=2), dict(shake=30)):
        assert score_hold({**GOOD, **worse}, 12) < score_hold(GOOD, 12)


def test_stage_two_wants_a_smooth_walk():
    for worse in (dict(head_up=.2), dict(progress=.1, arrived=False), dict(clear=0), dict(slip=4), dict(plants=[0, 24]), dict(fell=True), dict(tilt=8), dict(swing=.02), dict(speed=.08),
                  dict(roll=6), dict(pitch=6), dict(twist=60), dict(bob=2), dict(shake=30)):
        assert score_go({**GOOD, **worse}, 12) < score_go(GOOD, 12)


def test_steps_shrink_in_a_sharp_turn():
    swing = lambda heading: np.ptp([targets(LEARNED, p / 50, 1, 0, 0, (0, 0, 0), heading)[0] for p in range(50)])
    assert swing(0.8) < 0.8 * swing(0.0)


def test_stops_in_the_middle_of_a_turn_without_tripping():
    behind = [np.array([.32 * np.cos(a), .32 * np.sin(a)]) for a in np.linspace(1.2, 3.0, 10)]      # close by, so he arrives still turning
    R = [rollout(LEARNED, PADS, 9, s, goal=g) for s, g in enumerate(behind)]
    assert sum(r["fell"] for r in R) <= 1


@pytest.mark.parametrize("grip", [BARE, PADS])
def test_saved_walk_holds_through_shoves_and_gets_there(grip):
    assert not any(rollout(LEARNED, grip, 5, seed, shove=0.2)["fell"] for seed in range(5))
    trips = [rollout(LEARNED, grip, 12, seed, goal=spot(seed)) for seed in range(40)]
    assert np.mean([r["arrived"] and not r["fell"] for r in trips]) >= 0.95      # about 1 trip in 100 ends in a fall
    assert np.mean([r["clear"] for r in trips]) > 0.98
