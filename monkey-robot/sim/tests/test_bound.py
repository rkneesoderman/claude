import json

import mujoco
import numpy as np

from bound import SAVED, SIZE, Him, bound, ground, one
from monkey import BARE, make_model, overlap


def test_bounds_up_and_down_boxes_and_stairs():
    p = json.loads(SAVED.read_text())
    R = [one(p, s, high=.03) for s in range(500, 548)]
    for up in (True, False):
        for stairs in (0, 1):
            got = [r["ok"] for r in R if (r["rise"] > 0) == up and r["stairs"] == stairs]
            assert np.mean(got) >= .7, (up, stairs, got)


def test_the_check_can_say_no():
    assert not any(one(np.full(SIZE, 5.0), s)["ok"] for s in range(4))       # nonsense numbers don't climb


def test_he_sees_the_box_that_is_really_there():
    slab = (.2, .1, .5, .3, .3, .04); m = make_model(BARE, [slab]); d = mujoco.MjData(m); mujoco.mj_forward(m, d)
    assert m.body(1).name == "body"                                 # his balance is read from there
    g = m.geom("slab0").id; only = np.zeros(1, np.int32)
    for x in np.linspace(-.3, .7, 9):
        for y in np.linspace(-.4, .6, 9):
            hit = mujoco.mj_ray(m, d, np.array([x, y, 1.0]), np.array([0, 0, -1.0]), None, 1, 0, only); high = 1 - hit if only[0] == g else 0
            if only[0] in (g, -1, m.geom("floor").id): assert abs(high - ground([slab], x, y)) < 1e-6
    assert overlap(d) == 0


def test_a_turned_jump_turns_him():
    p = json.loads(SAVED.read_text()); yaw = []
    for turn in (-.3, .3): h = Him([], 0); h.go(.3); h.go(keys=bound(p, .02, .12, turn)); h.go(.3); yaw.append(h.yaw)
    assert yaw[1] - yaw[0] > .2
