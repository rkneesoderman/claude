"""Thrown through the air, he lands on his hands and stays up. Needs Node, like land.py."""
import json, pathlib, shutil, sys

import numpy as np
import pytest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import land


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
@pytest.mark.parametrize("hands", ["bare", "pads"])
def test_he_lands_when_thrown(hands):
    t = land.Tester(); numbers = land.numbers(np.array(json.loads(land.SAVED.read_text())[hands]), hands); r = np.random.default_rng(3)
    up = lambda n, v: np.mean([x["up"] for x in t(hands, n, [(h, v, w, 0.0, [0, 0]) for h, w in zip(r.uniform(.1, 1.5, 24).tolist(), r.uniform(-3, 3, 24).tolist())])])
    try: assert up(numbers, 0.0) >= .95 and up(numbers, 1.0) >= .85 and up(numbers, 1.5) > up(None, 1.5) + .2
    finally: t.p.kill()
