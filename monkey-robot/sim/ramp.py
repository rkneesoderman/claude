"""Walking on ramps: his usual walk with the palms tilted like the ground and the front hand reaching higher, plus learned changes
that grow with the slope. Practise more with: python ramp.py 60   (seconds; no number: only test it)"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from bound import Him, ground
from catch import WALK
from getup import STAND
from walk import DT, SCALE, SUB, pace, targets

SAVED = pathlib.Path(__file__).parent / "ramp.json"
SIZE = 2 * len(SCALE)                             # one set of changes for going up, one for going down
PART = np.r_[SCALE]; PART[2] = .015; PART[3] = .004


def changes(p, ahead):
    """What changes in the walk's 21 numbers on this slope. 0.15 is a steep one, about 9 degrees."""
    p = np.asarray(p, float).reshape(2, -1); return PART * (p[0] if ahead > 0 else p[1]) * min(1.5, abs(ahead) / .15)


def slope_at(slabs, x, y, yaw, step=.04):
    """How the ground rises ahead of him and to his left."""
    c, s = math.cos(yaw), math.sin(yaw); g = lambda f, l: ground(slabs, x + f * c - l * s, y + f * s + l * c)
    a, b = (g(step, 0) - g(-step, 0)) / (2 * step), (g(0, step) - g(0, -step)) / (2 * step)
    return tuple(max(-.35, min(.35, k)) for k in (a, b))


def ramp(p, steep, seed=0, watch=None, down=False, long=.8):
    """Walk 40 cm on the flat, a ramp, and 50 cm on top (or the other way)."""
    k = math.tan(math.radians(steep)); high = k * long; r = np.random.default_rng(seed + 9 * 10**6)
    slabs = [(.4 + long / 2, 0, 0, long / 2, .4, high / 2, k), (.4 + long + 1, 0, 0, 1, .4, high)]; end = .9 + long
    him = Him(slabs, seed, at=(end, 0, math.pi + r.normal(0, .1)) if down else (0, 0, r.normal(0, .1)), watch=watch); d = him.d; old = him.old; phase = .5 * float(r.integers(2)); walk = turning = t = tilt = 0.0; n = 0; S = np.zeros(2); goal = np.array([0.0 if down else end, 0.0])
    full = end; q = np.asarray(p, float)
    while t < 11:
        R = d.xmat[1].reshape(3, 3); e = r.normal(0, .01, 5); roll, pitch, yaw = math.atan2(R[2, 1], R[2, 2]), math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])), math.atan2(R[1, 0], R[0, 0]); x, y = d.qpos[:2].tolist(); way = goal - (x, y)
        if np.hypot(*way) < .1: return dict(ok=True, seconds=t, tilt=tilt / n, far=1.0, drift=abs(y))
        off = (yaw - math.atan2(way[1], way[0]) + math.pi) % (2 * math.pi) - math.pi; turning = max(turning - .03, min(turning + .03, max(-.8, min(.8, off))))
        walk = min(1, walk + DT / .8) if t > .4 else 0; phase += (pace(WALK) + changes(q, S[0])[0]) * DT * (walk > 0); S += (np.array(slope_at(slabs, x, y, yaw)) - S) * .15
        new = targets(WALK if walk else STAND, phase, walk, roll + e[0], pitch + e[1], (d.qvel[3:6] + e[2:] * 5).tolist(), turning, S, changes(q, S[0])); d.ctrl[:] = old; old = new; mujoco.mj_step(him.m, d, SUB); t += DT; n += 1; tilt += math.degrees(abs(roll) + abs(pitch))
        if watch: watch(him.m, d)
        if R[2, 2] < .5 or abs(y) > .45: break
    return dict(ok=False, seconds=t, tilt=tilt / n, far=1 - float(np.hypot(*(goal - d.qpos[:2]))) / full, drift=min(.4, abs(y)))


def points(a):
    p, seeds, steepest = a; s = 0
    for seed in seeds: r = ramp(p, steepest * (.35 + .65 * (seed * .618 % 1)), seed, down=seed % 2 == 1); s += 3 * r["ok"] + 3 * r["far"] - .04 * r["tilt"] - .06 * r["seconds"] * r["ok"] - r["drift"]
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 4) ** 2)


def report(pool, p, n=36):
    f = lambda steep, down: f"{np.mean([r['ok'] for r in pool.starmap(ramp, [(p, steep, s, None, down) for s in range(9000, 9000 + n)])]):.0%}"
    return "up/down by degrees: " + ", ".join(f"{k}: {f(k, False)}/{f(k, True)}" for k in (3, 5, 8, 10))


if __name__ == "__main__":
    import time
    seconds = float(sys.argv[1]) if len(sys.argv) > 1 else 0; steepest = float(sys.argv[2]) if len(sys.argv) > 2 else 8; p = np.array(json.loads(SAVED.read_text())) if SAVED.exists() else np.zeros(SIZE)
    with Pool(int(os.environ.get("CORES", 4))) as pool:
        if seconds:
            import cma
            es = cma.CMAEvolutionStrategy(p, float(sys.argv[3]) if len(sys.argv) > 3 else .4, dict(popsize=20, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = time.time(); r = int(t0) % 10**5
            while time.time() - t0 < seconds:
                X = es.ask(); es.tell(X, pool.map(points, [(x, range(10 * r, 10 * r + 10), steepest) for x in X], chunksize=1)); r += 1
                if es.countiter % 20 == 0: SAVED.write_text(json.dumps(es.mean.tolist())); print(f"{time.time() - t0:.0f}s", es.countiter, report(pool, es.mean, 24), flush=True)
            p = es.mean; SAVED.write_text(json.dumps(p.tolist()))
        print(report(pool, p), flush=True)
