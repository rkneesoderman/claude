import json

import mujoco
import numpy as np

from climb import SAVED, climb
from monkey import BARE, make_model, overlap


def test_gets_on_boxes_of_every_height():
    p = json.loads(SAVED.read_text())
    for h in (.02, .03, .04):
        got = [climb(p, h, s)["ok"] for s in range(500, 512)]
        assert sum(got) >= 10, (h, got)


def test_a_box_too_high_is_not_climbed():
    p = json.loads(SAVED.read_text())
    assert not any(climb(p, .10, s)["ok"] for s in range(3))       # the check can say no


def test_adding_a_box_keeps_the_monkey_as_part_one():
    m = make_model(BARE, (.1, .04)); d = mujoco.MjData(m); mujoco.mj_forward(m, d)
    assert m.body(1).name == "body"                                 # his balance is read from there
    assert m.body(m.nbody - 1).name == "crate" and np.isclose(d.geom("box").xpos[2] + .05, .04)
    assert overlap(d) == 0                                          # touching a box is not going into himself
