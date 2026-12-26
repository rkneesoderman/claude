"""Getting up onto things too high to jump on. He sits down in front, plants his hands, goes over the edge head first, then gets up.
It is a flip and not a real pull-up: he found it himself, and practising with "no flipping" as a rule got him sitting with both hands on top but never up.
Practise more with: python pull.py 60   (seconds; no number: only test it). Grip pads have their own version: python pull.py 60 .05 .10 .3 pull_pads.json 0 pads"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from bound import Him
from getup import AHEAD, OUT, SAVED as GETUP, attempt, landed, orders, roll_over, unpack
from monkey import SHOULDER_Y, overlap
from tricks import STILL, both, hand, pose
from walk import DT, HIGH, LOW, SUB, targets

SAVED = pathlib.Path(__file__).parent / "pull.json"; PADS = SAVED.with_name("pull_pads.json")
SEAT = .101                                       # shoulders above the floor when he sits
# each pose: wrist ahead of the shoulders, wrist above the shoulders, sideways, fingers up, seconds. up to 10 cm high; the top moves with the box
KEYS = np.array([[.05, .13, .070, .3, .5], [.10, .03, .065, .0, .35], [.095, .008, .060, .0, .2], [.05, -.04, .060, .0, .25], [.0, -.10, .060, .3, .25], [-.06, -.13, .065, .5, .3], [-.08, -.10, .075, .3, .4]])
ROAM = np.array([.03, .025, .008, .35, .1])
TOP = np.array([1, 1, 1, .6, .3, 0, 0])            # how much each pose follows the height of the box
NEAR = np.outer([.5, 1, 1, .6, 0, 0, 0], [1, 0, 0, 0, 0])      # and how far away it is
LEAST, MOST = np.array([-.16, -.172, .045, -1.6, .06]), np.array([.165, .172, .10, 1.6, .9])
K = len(KEYS); SIZE = 3 * K * 5 + 2


def pull(p, high, edge):
    """The poses that get him from sitting in front of a box to lying or sitting on it. high: its top. edge: how far in front of him it starts."""
    p = np.asarray(p, float); a, b, c = p[:-2].reshape(3, K, 5); e = (edge - gap(p)) / .02; v = KEYS.copy(); v[:, 1] += TOP * (high - .10); v = np.clip(v + NEAR * (edge - gap(p)) + ROAM * (a + b * (high - .08) / .02 + c * e), LEAST, MOST); keys = []
    for x, z, y, tip, t in v.tolist():
        far = math.sqrt(x * x + z * z + (y - SHOULDER_Y) ** 2); k = min(1, .172 / far); keys.append(both(x * k, y, -z * k, t, tip=tip, reflex=0))
    return keys


def gap(p): return float(np.clip(.062 + .012 * p[-2], .04, .10))      # how far the edge should be in front of him


def sit():
    down = lambda h: hand(AHEAD, OUT, h)
    return [both(AHEAD, OUT, .15, .4), pose(down(.085), down(.085), .7, .3)]


def run(him, keys, seconds=None):
    """Play poses with no balancing."""
    m, d = him.m, him.d
    for q, T, _ in keys:
        start = him.old
        for i in range(max(1, round(T / DT))):
            k = (i + 1) * DT / T; k = min(1, k); k = k if T < .15 else k * k * (3 - 2 * k); d.ctrl[:] = him.old; him.old = np.clip(start + k * (q - start), LOW, HIGH); mujoco.mj_step(m, d, SUB); him.deep = max(him.deep, overlap(d))
            if him.watch: him.watch(m, d)


MOVES = json.loads(GETUP.read_text())


def one(p, seed=0, high=None, watch=None, full=True, tops=(.05, .10)):
    r = np.random.default_rng(seed + 4 * 10**7); high = r.uniform(*tops) if high is None else high; turn = r.uniform(-.12, .12); edge = gap(p) + r.uniform(-.018, .028)
    c, s = math.cos(turn), math.sin(turn); him = Him([(c * (edge + .4), s * (edge + .4), turn, .4, .4, high)], seed, watch=watch); m, d = him.m, him.d
    him.go(.3); him.go(keys=sit()); him.fell = False
    run(him, pull(p, high, edge + r.normal(0, .003)))
    along = lambda: c * d.qpos[0] + s * d.qpos[1] - edge
    mid = d.subtree_com[1].copy(); mujoco.mj_step(m, d, 160); far = float(c * d.subtree_com[1][0] + s * d.subtree_com[1][1] - edge); up = float(d.subtree_com[1][2] - high); on = far > .0 and up > .02
    ok = False; tries = 0
    if on and full:
        for tries in range(1, 5):
            side = landed(d.xmat[1].reshape(3, 3))
            if side in ("left", "right"): roll_over(MOVES["side"], side, (m, d), watch)
            else:
                g = attempt(MOVES[side or "back"], side or "back", (m, d), watch)
                if d.subtree_com[1][2] < high + .02: break
                if g["up"] > .95 and g["high"] - high > .21: ok = True; break
                mujoco.mj_step(m, d, 150)
    return dict(ok=ok, on=on, far=far, up=up, high=high, deep=him.deep, tries=tries, face=float(d.xmat[1][8]), hands=seed % 3)


def points(a):
    p, seeds, tops = a; s = 0
    for seed in seeds:
        r = one(p, seed, tops=tops); s += 3 * r["ok"] + 1.5 * r["on"] + 12 * min(.04, max(-.1, r["far"])) + 12 * min(.04, max(-.08, r["up"])) - .3 * max(0, r["deep"] - .7) - .15 * r["tries"]
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 4) ** 2)


def report(pool, p, n=30):
    out = []
    for h in (.05, .06, .08, .10, .12):
        R = pool.starmap(one, [(p, s, h) for s in range(9000, 9000 + n)]); out.append(f"{100 * h:.0f} cm: " + "/".join(f"{np.mean([r['ok'] for r in R if r['hands'] == g]):.0%}" for g in (0, 1)) + f" (on top {np.mean([r['on'] for r in R]):.0%})")
    return "stands on top, bare/pads: " + ", ".join(out)


if __name__ == "__main__":
    import time
    a = sys.argv[1:] + [None] * 7; seconds = float(a[0] or 0); tops = float(a[1] or .05), float(a[2] or .10); sigma = float(a[3] or .3); f = pathlib.Path(a[4]) if a[4] else SAVED; p = np.array(json.loads(f.read_text())) if f.exists() else np.zeros(SIZE)
    with Pool(int(a[5] or 0) or None) as pool:
        if seconds:
            import cma
            es = cma.CMAEvolutionStrategy(p, sigma, dict(popsize=24, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = time.time(); r = int(t0) % 10**5; last = t0
            while time.time() - t0 < seconds:
                X = es.ask(); F = pool.map(points, [(x, range(18 * r + 1, 18 * r + 19, 3) if a[6] == "pads" else range(6 * r, 6 * r + 6), tops) for x in X], chunksize=1); es.tell(X, F); r += 1
                if time.time() - last > 60: last = time.time(); f.write_text(json.dumps(es.mean.tolist())); print(f"{last - t0:.0f}s round {es.countiter} best {-min(F):.2f} middle {-np.median(F):.2f}", flush=True)
            p = es.mean; f.write_text(json.dumps(p.tolist()))
        print(report(pool, p), flush=True)
