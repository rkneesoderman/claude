"""Picking up a small crate without grabbing: he sits in front of it, presses a palm against each side and lifts it to his chest.
Practise more with: python lift.py 60   (seconds; no number: only test it)"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from bound import Him
from monkey import CRATE, SHOULDER_Y
from pull import run, sit
from tricks import hand, pose

SAVED = pathlib.Path(__file__).parent / "lift.json"
# each pose: wrist ahead of the shoulders, above them, sideways, fingers up, seconds: open, down, squeeze, closer, up to his chest
KEYS = np.array([[.055, -.02, .090, 0, .5], [.060, -.070, .085, 0, .4], [.060, -.070, .036, 0, .35], [.055, -.03, .034, 0, .4], [.045, .0, .034, .2, .6]])
ROAM = np.array([.02, .015, .007, .3, .12]); LEAST, MOST = np.array([-.03, -.09, .018, -1.6, .15]), np.array([.15, .17, .11, 1.6, 1.0])
NEAR = np.array([.8, 1, 1, .3, 0])                # how much each pose follows where the crate is
K = len(KEYS); SIZE = 5 * K + 1


def far(p): return float(np.clip(.075 + .006 * p[-1], .066, .10))      # how far in front of him the crate should be


def reach(x, z, y, side, tip, t):
    """Both hands there, side to the left of the middle."""
    one = lambda y: hand(*(np.array([x, 0, -z]) * min(1, .172 / math.sqrt(x * x + z * z + (y - SHOULDER_Y) ** 2)) + [0, y, 0]), tip)
    return pose(one(y - side), one(y + side), t, 0, nod=-.5)


def lift(p, ahead=None, side=0.0):
    """ahead, side: where the crate is, seen from him."""
    ahead = far(p) if ahead is None else ahead; out = []
    for (x, z, y, tip, t), n in zip(np.clip(KEYS + ROAM * np.asarray(p[:-1], float).reshape(K, 5), LEAST, MOST).tolist(), NEAR.tolist()): out.append(reach(x + n * (ahead - far(p)), z, y, n * side, tip, t))
    return out


def lower(p, ahead=None, side=0.0):
    """The same poses backwards: down, let go, hands apart."""
    k = lift(p, ahead, side); return [(k[i][0], k[i + 1][1], 0) for i in range(K - 2, -1, -1)]


def one(p, seed=0, watch=None, back=True):
    r = np.random.default_rng(seed + 5 * 10**7); x, y = far(p) + r.uniform(-.008, .03), r.uniform(-.034, .034); a = r.uniform(-.25, .25); him = Him([], seed, watch=watch, crate=(x, y)); m, d = him.m, him.d
    d.qpos[20], d.qpos[23] = math.cos(a / 2), math.sin(a / 2); m.body("crate").mass[0] *= r.uniform(.7, 1.3); crate = lambda: d.qpos[17:20].copy()
    him.go(.3); him.go(keys=sit()); him.fell = False; mujoco.mj_step(m, d, 40); q = d.xmat[1].reshape(3, 3).T @ (crate() - d.qpos[:3]); keys = lift(p, q[0], q[1]); run(him, keys); a = crate(); run(him, [(keys[-1][0], 1.0, 0)]); b = crate(); up = float(d.xmat[1][8])
    held = b[2] > .075 and up > .9 and np.linalg.norm(a - b) < .02; down = False
    if held and back: run(him, lower(p)); mujoco.mj_step(m, d, 100); c = crate(); down = bool(c[2] < CRATE[2] + .004 and d.xmat[1][8] > .9 and c[0] > .05)
    return dict(held=bool(held), down=down, high=float(b[2]), first=float(a[2]), up=up, deep=him.deep, hands=seed % 3, near=float(np.hypot(b[0], b[1])))


def points(a):
    p, seeds = a; s = 0
    for seed in seeds: r = one(p, seed); s += 3 * r["held"] + 2 * r["down"] + 12 * min(.10, r["first"]) + 12 * min(.10, r["high"]) + 1.5 * r["up"] - .3 * max(0, r["deep"] - .7)
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 4) ** 2)


def report(pool, p, n=90):
    R = pool.starmap(one, [(p, s) for s in range(9000, 9000 + n)]); f = lambda k, g: f"{np.mean([r[k] for r in R if r['hands'] == g]):.0%}"
    return "bare/pads: held up " + "/".join(f("held", g) for g in (0, 1)) + ", put down again " + "/".join(f("down", g) for g in (0, 1)) + f", {100 * np.mean([r['high'] for r in R]):.0f} cm high"


if __name__ == "__main__":
    import time
    a = sys.argv[1:] + [None] * 4; seconds = float(a[0] or 0); sigma = float(a[1] or .3); p = np.array(json.loads(SAVED.read_text())) if SAVED.exists() else np.zeros(SIZE)
    with Pool(int(a[2] or 0) or None) as pool:
        if seconds:
            import cma
            es = cma.CMAEvolutionStrategy(p, sigma, dict(popsize=20, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = time.time(); r = int(t0) % 10**5
            while time.time() - t0 < seconds: X = es.ask(); es.tell(X, pool.map(points, [(x, range(12 * r, 12 * r + 12)) for x in X], chunksize=1)); r += 1
            p = es.mean; SAVED.write_text(json.dumps(p.tolist())); print("rounds", es.countiter)
        print(report(pool, p), flush=True)
