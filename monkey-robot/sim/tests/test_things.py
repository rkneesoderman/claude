"""Tall boxes: he flips up onto them. The crate: he picks it up, puts it back and throws it."""
import json, pathlib, sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import handle, lift, pull

FLIP = {h: np.array(json.loads(f.read_text())) for h, f in (("bare", pull.SAVED), ("pads", pull.PADS))}; HANDS = dict(bare=0, pads=1)
LIFT = np.array(json.loads(lift.SAVED.read_text()))


def test_he_gets_onto_tall_boxes():
    for hands, high in (("bare", .06), ("bare", .08), ("pads", .06)):
        assert np.mean([pull.one(FLIP[hands], 3 * (700 + i) + HANDS[hands], high)["ok"] for i in range(16)]) >= .75, (hands, high)


def test_he_picks_up_the_crate():
    R = [lift.one(LIFT, s) for s in range(800, 830)]; assert np.mean([r["held"] for r in R]) >= .7 and max(r["deep"] for r in R) < 3


def test_the_crate_he_holds_is_off_the_floor():
    R = [r for r in (lift.one(LIFT, s, back=False) for s in range(800, 812)) if r["held"]]; assert R and min(r["high"] for r in R) > .05
