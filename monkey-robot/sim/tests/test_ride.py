"""Balancing on a moving hand, with nothing holding him. Needs Node, like ride.py."""
import json, pathlib, shutil, sys

import numpy as np
import pytest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import ride


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
def test_he_balances_on_a_hand():
    t = ride.Tester(); numbers = ride.numbers(np.array(json.loads(ride.SAVED.read_text()))); r = np.random.default_rng(3)
    on = lambda n, *k: np.mean([x["t"] >= 1 for x in t(n, [ride.hand(r, *k, long=8) for _ in range(16)])])
    try: assert on(numbers, .01, 5, .02) == 1 and on(numbers, .25, 1, .05) >= .9 and on(numbers, .03, 1.2, .17) > on(None, .03, 1.2, .17) and on(numbers, 0, 1, 1.4) < .2      # tip your hand right over and he does fall
    finally: t.p.kill()
