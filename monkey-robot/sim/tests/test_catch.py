"""Shoves: he catches himself. Ramps: he walks up and down them."""
import json, math, pathlib, sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import catch, ramp
from bound import ground
from monkey import BARE, make_model
import mujoco

SAVED = json.loads(catch.SAVED.read_text()); P, TOGETHER = np.array(SAVED["bare"]), False


def up(speed, n=20, hands="bare"): return np.mean([catch.shove(np.array(SAVED[hands]), TOGETHER, s, speed=speed)["up"] for s in catch.seeds_for(hands, range(500, 500 + n))])


def test_a_push_does_not_knock_him_over(): assert up(.4) >= .85 and up(.4, hands="pads") >= .85


def test_catching_beats_only_standing(monkeypatch):
    caught = up(.6); monkeypatch.setattr(catch.Catch, "feel", lambda *a, **k: False); assert caught > up(.6) + .3


def test_he_leaves_calm_standing_alone():
    C = catch.Catch(catch.numbers(P), TOGETHER); assert not C.feel((.02, -.03), .02, .03, (0, 0, 0))


def test_he_steps_the_way_he_is_pushed():
    v = catch.numbers(P); ends = []
    for vx in (.6, -.6):
        C = catch.Catch(v, TOGETHER); assert C.feel((vx, 0), 0, 0, (0, 0, 0))
        for _ in range(4): C.targets((vx, 0), 0, 0, (0, 0, 0))
        ends.append(sum(a[0] for a in C.at))
    assert ends[0] > ends[1]


def test_the_ramp_is_where_ground_says():
    slab = (1.0, .2, .6, .5, .3, .06, .1); m = make_model(BARE, slabs=[slab]); d = mujoco.MjData(m); mujoco.mj_forward(m, d)
    for along in (-.4, 0, .4):
        x, y = 1 + along * math.cos(.6), .2 + along * math.sin(.6); hit = mujoco.mj_ray(m, d, np.array([x, y, 1.0]), np.array([0, 0, -1.0]), None, 1, 1, np.zeros(1, np.int32), None)
        assert abs(1 - hit - ground([slab], x, y)) < 1e-6 and abs(ground([slab], x, y) - (.06 + .1 * along)) < 1e-9


def test_ramps():
    p = json.loads(ramp.SAVED.read_text())
    for down in (False, True): assert np.mean([ramp.ramp(p, 3.8, s, down=down)["ok"] for s in range(12)]) >= .7
