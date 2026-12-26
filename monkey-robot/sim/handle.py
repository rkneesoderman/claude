"""Throwing the crate he is holding. (Putting it on top of a box did not work: the box is in the way of his hands.)
Practise more with: python handle.py throw 60   (no number: only test it)"""
import json, math, pathlib, sys
from multiprocessing import Pool
import mujoco
import numpy as np
from bound import Him
from lift import MOST, SAVED as LIFT, far, lift, reach
from pull import run, sit
from tricks import both
from getup import AHEAD, OUT

SAVED = pathlib.Path(__file__).parent / "handle.json"
# each pose as in lift.py: back, fling, let go
KEYS = dict(throw=np.array([[.035, -.02, .034, .0, .4], [.14, .08, .034, .3, .12], [.15, .09, .10, .3, .06]]))
QUICK = np.array([.02, .02, .005, .3, .03]); FASTEST = np.array([-.03, -.09, .018, -1.6, .03])


def moves(name, p):
    v = KEYS[name] + QUICK * np.asarray(p, float).reshape(-1, 5)
    return [reach(x, z, y, 0, tip, t) for x, z, y, tip, t in np.clip(v, FASTEST, MOST).tolist()] + [both(AHEAD, OUT + .02, .045, .5, reflex=0), both(AHEAD, OUT, .085, .3, reflex=0)]


def one(name, p, seed=0, watch=None):
    r = np.random.default_rng(seed + 6 * 10**7); q = json.loads(LIFT.read_text()); x, y, a = far(q) + r.uniform(-.004, .015), r.uniform(-.01, .01), r.uniform(-.1, .1)
    him = Him([], seed, watch=watch, crate=(x, y)); m, d = him.m, him.d; d.qpos[20], d.qpos[23] = math.cos(a / 2), math.sin(a / 2)
    him.go(.3); him.go(keys=sit()); mujoco.mj_step(m, d, 40); q0 = d.xmat[1].reshape(3, 3).T @ (d.qpos[17:20] - d.qpos[:3]); run(him, lift(q, q0[0], q0[1])); held = bool(d.qpos[19] > .07 and d.xmat[1][8] > .9)
    begin = d.qpos[17:20].copy(); run(him, moves(name, p)); mujoco.mj_step(m, d, 200); c = d.qpos[17:20]; up = float(d.xmat[1][8]); away = float(c[0] - x)
    ok = held and up > .9 and away > .15
    return dict(ok=bool(ok), held=held, up=up, away=away, deep=him.deep, hands=seed % 3)


def points(a):
    name, p, seeds = a; s = 0
    for seed in seeds:
        r = one(name, p, seed)
        if r["held"]: s += 3 * r["ok"] + 2 * r["up"] + 8 * min(.6, max(-.1, r["away"])) - .3 * max(0, r["deep"] - .7)
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 4) ** 2)


if __name__ == "__main__":
    import time
    a = sys.argv[1:] + [None] * 4; saved = json.loads(SAVED.read_text()) if SAVED.exists() else {}; seconds = float(a[1] or 0); sigma = float(a[2] or .3)
    with Pool(int(a[3] or 0) or None) as pool:
        for name in [a[0]] if a[0] else KEYS:
            p = np.array(saved.get(name, np.zeros(KEYS[name].size)))
            if seconds:
                import cma
                es = cma.CMAEvolutionStrategy(p, sigma, dict(popsize=16, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = time.time(); r = int(t0) % 10**5
                while time.time() - t0 < seconds: X = es.ask(); es.tell(X, pool.map(points, [(name, x, range(9 * r, 9 * r + 9)) for x in X], chunksize=1)); r += 1
                p = es.mean; saved = json.loads(SAVED.read_text()) if SAVED.exists() else {}; saved[name] = p.tolist(); SAVED.write_text(json.dumps(saved)); print("rounds", es.countiter)
            R = [r for r in pool.starmap(one, [(name, p, s) for s in range(9000, 9090)]) if r["held"]]
            print(f"{name}: picked up {len(R)} of 90, then worked " + "/".join(f"{np.mean([r['ok'] for r in R if r['hands'] == g]):.0%}" for g in (0, 1)) + f" (bare/pads), crate went {100 * np.mean([r['away'] for r in R]):.0f} cm", flush=True)
