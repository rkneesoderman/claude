"""Bounding up and down things, like in Gorilla Tag: one jump that he aims. How high the next level is (or how low), how far to go and
how much to turn go in; the learning finds how each of them changes his crouch, push, tuck and landing.
Practise more with: python bound.py 60   (seconds; no number: only test it)"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from getup import STAND
from monkey import BARE, PADS, hand_geoms, make_model, overlap
from tricks import STILL, end, hand, play, pose
from walk import DT, HIGH, LOW, SUB, lowest, targets

SAVED = pathlib.Path(__file__).parent / "bound.json"
# crouch, push, tuck, land: hands ahead of the shoulders, body height above the hands, finger tilt, seconds, balance
MIDDLE = np.array([(-0.0677, 0.096, -0.2099, 0.562, 0.7088), (-0.0521, 0.1213, 0.4763, 0.02, 0.5033), (-0.0274, 0.1735, -0.9, 0.1211, 0.3512), (-0.0078, 0.0906, 0.2492, 0.0756, 1.1051)])
ROAM = np.array([.012, .010, .12, .03, .2])
LEAST, MOST = np.array([-.14, 0, -.9, .02, 0]), np.array([.15, .1735, .9, .8, 1.5])
WIDTH = 0.0462
SIZE = 3 * 20 + 1 + 4
IN = .05                                          # how far past an edge he aims to land


def bound(p, rise, reach, turn=0.0):
    """The poses of one jump: up by rise and forward by reach (metres), turning left by turn (radians)."""
    p = np.asarray(p, float); a, b, c = p[:60].reshape(3, 4, 5)
    v = np.clip(MIDDLE + ROAM * (a + b * rise / .04 + c * (reach - .125) / .03), LEAST, MOST); out = float(np.clip(WIDTH + .008 * p[60], .05, .09)); keys = []
    for (x, z, tip, t, reflex), k in zip(v.tolist(), p[61:]):
        s = .02 * k * turn / .3; keys.append(pose(hand(x + s, out, z, tip), hand(x - s, out, z, tip), t, reflex))
    return keys + [end()]


def ground(slabs, x, y):
    top = 0.0
    for cx, cy, yaw, a, b, h, *slope in slabs:
        u, v, c, s = x - cx, y - cy, math.cos(yaw), math.sin(yaw); along = c * u + s * v
        if slope: h += slope[0] * along
        if h > top and abs(along) < a and abs(c * v - s * u) < b: top = h
    return top


class Him:
    """The monkey standing on some slabs, a bit different every seed."""
    def __init__(self, slabs, seed, at=(0, 0, 0), watch=None, crate=None):
        r = self.r = np.random.default_rng(seed); m = self.m = make_model((BARE, PADS, .6)[seed % 3], slabs=slabs, crate=crate); self.hands = hand_geoms(m); m.geom_friction[list(self.hands), 0] *= r.uniform(.85, 1.15)
        k = r.uniform(.95, 1.08); m.body_mass *= k; m.body_inertia *= k; power = r.uniform(.88, 1); m.actuator_gainprm[:, 0] *= power; m.actuator_biasprm[:, 1:3] *= power; m.actuator_forcerange *= power
        d = self.d = mujoco.MjData(m); x, y, yaw = at; d.qpos[7:17] = np.clip(STILL + r.normal(0, .02, 10), LOW, HIGH); mujoco.mj_forward(m, d)
        d.qpos[:3] = x, y, ground(slabs, x, y) + max(0, -lowest(m, d)) + .001; d.qpos[3], d.qpos[6] = math.cos(yaw / 2), math.sin(yaw / 2); mujoco.mj_forward(m, d)
        self.slabs, self.old, self.deep, self.tilt, self.n, self.watch, self.fell = slabs, STILL, 0.0, 0.0, 0, watch, False

    @property
    def yaw(self): R = self.d.xmat[1]; return math.atan2(R[3], R[0])

    def go(self, seconds=9, keys=None):
        """Play a move, or just stand for a while."""
        d, start, t = self.d, self.old, 0.0
        while t < seconds and not self.fell:
            R = d.xmat[1].reshape(3, 3); e = self.r.normal(0, .01, 4); roll, pitch = math.atan2(R[2, 1], R[2, 2]) + e[0], math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])) + e[1]
            gyro = (d.qvel[3:6] + np.r_[e[2:] * 5, 0]).tolist(); q = play(keys, t, start, roll, pitch, gyro) if keys else targets(STAND, 0, 0, roll, pitch, gyro, 0)
            if q is None: return
            d.ctrl[:] = self.old; self.old = np.clip(q, LOW, HIGH); mujoco.mj_step(self.m, d, SUB); t += DT; self.n += 1
            self.deep = max(self.deep, overlap(d)); self.tilt += math.degrees(abs(roll) + abs(pitch)); self.fell = bool(d.xmat[1][8] < .4)
            if self.watch: self.watch(self.m, d)

    def level(self):
        """How high the ground is that both palms are really on, or None."""
        z = [self.d.geom_xpos[g][2] - .0 for g in self.hands if self.m.geom(g).name.endswith("palm")]; return None if self.fell or max(z) - min(z) > .012 else min(z)


def one(p, seed=0, watch=None, high=.04):
    """Bound over an edge met at an angle. Half the time it is stairs: two narrow treads one after the other, aimed again for the second."""
    r = np.random.default_rng(seed + 10**7); rise = high * r.uniform(.4, 1) * (1 if seed // 3 % 2 else -1); ang = r.uniform(-.3, .3); c, s = math.cos(ang), math.sin(ang)
    stairs = seed // 6 % 2; n = 2 if stairs else 1; tread = .14 if stairs else .6; first = c * (r.uniform(.050, .110) + .05 * abs(math.tan(ang))); slabs = []      # the edges are at first, first + tread
    for i in range(n):
        a, b, h = (first + tread * i - 1, first + tread * i, -rise * (n - i)) if rise < 0 else (first + tread * i, first + tread * i + 1, rise * (i + 1)); slabs.append((c * (a + b) / 2, s * (a + b) / 2, ang, .5, .4, h))
    him = Him(slabs, seed, watch=watch); d = him.d; him.go(.2); d.qvel[:2] += r.normal(0, .06, 2); him.go(.35); good = miss = off = 0.0; done = 0
    for i in range(n):
        x, y = d.qpos[:2]; turn = math.atan2(math.sin(ang - him.yaw), math.cos(ang - him.yaw)); far = (first + tread * i - c * x - s * y) / max(.5, math.cos(turn)); slope = .05 * abs(math.tan(min(.5, abs(turn)))); feet = him.level()
        if feet is None or not .02 < far < .14 or abs(turn) > .45: break
        him.go(keys=bound(p, rise, min(far, .11) + IN + slope, max(-.3, min(.3, turn)))); him.go(.4 if i < n - 1 else 1.0); there = him.level(); x, y = d.qpos[:2]
        good += there is not None and abs(there - feet - rise) < .006 and d.xmat[1][8] > .93; done += 1
        miss += abs(c * x + s * y - first - tread * i - IN); off += abs(math.atan2(math.sin(ang - him.yaw), math.cos(ang - him.yaw)))
    return dict(ok=good == n and not him.fell, good=good / n, up=float(d.xmat[1][8]), miss=(miss + .1 * (n - done)) / n, off=(off + .5 * (n - done)) / n, deep=him.deep, tilt=him.tilt / him.n, rise=rise, stairs=stairs)


def points(a):
    p, seeds, high = a; s = 0
    for seed in seeds: r = one(p, seed, high=high); s += 4 * r["ok"] + 4 * r["good"] + 2 * r["up"] - 20 * min(r["miss"], .15) - 2 * min(r["off"], 1) - .3 * max(0, r["deep"] - .7) - .02 * r["tilt"]
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 4) ** 2)


def report(pool, p, high, n=120):
    R = pool.starmap(one, [(p, s, None, high) for s in range(9000, 9000 + n)]); f = lambda q: f"{np.mean([r['ok'] for r in q]):.0%}"
    g = lambda up, st: f([r for r in R if (r["rise"] > 0) == up and r["stairs"] == st])
    return f"up to {100 * high:.0f} cm: box up {g(1, 0)} down {g(0, 0)}, two stairs up {g(1, 1)} down {g(0, 1)}, misses by {100 * np.mean([r['miss'] for r in R if r['ok']] or [1]):.1f} cm and {math.degrees(np.mean([r['off'] for r in R if r['ok']] or [9])):.0f} degrees, deepest {max(r['deep'] for r in R):.1f} mm"


if __name__ == "__main__":
    p = np.array(json.loads(SAVED.read_text())) if SAVED.exists() else np.zeros(SIZE); seconds = float(sys.argv[1]) if len(sys.argv) > 1 else 0; high = float(sys.argv[2]) if len(sys.argv) > 2 else .04
    with Pool() as pool:
        if seconds:
            import cma, time
            es = cma.CMAEvolutionStrategy(p, float(sys.argv[3]) if len(sys.argv) > 3 else .3, dict(popsize=24, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = time.time(); r = int(t0) % 10**5
            while time.time() - t0 < seconds:
                X = es.ask(); es.tell(X, pool.map(points, [(x, range(24 * r, 24 * r + 24), high) for x in X], chunksize=1)); r += 1
                if es.countiter % 20 == 0: SAVED.write_text(json.dumps(es.mean.tolist())); print(f"{time.time() - t0:.0f}s", es.countiter, report(pool, es.mean, high, 60), flush=True)
            p = es.mean; SAVED.write_text(json.dumps(p.tolist()))
        for h in (.02, .03, .04): print(report(pool, p, h), flush=True)
