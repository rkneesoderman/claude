"""Catching himself after a shove: quick steps the way he is pushed, until he stands still again. The harder the push, the further the steps.
Each kind of hands can have its own numbers. So far the ones learned on all floors together are best for both.
Practise more with: python catch.py bare 60   (or pads; seconds, no number: only test it)"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from bound import Him
from getup import STAND
from monkey import SHOULDER_Y, overlap
from tricks import HOME
from walk import DT, HIGH, LOW, SUB, arm, pace, targets

SAVED = pathlib.Path(__file__).parent / "catch.json"
WALK = np.array(list(json.loads((pathlib.Path(__file__).parent / "walk.json").read_text())["walk"].values()))
NAMES = ["pace", "hold", "lift", "height", "ahead", "width", "far_x", "far_y", "roll_x", "roll_y", "pitch_x", "tilt_y", "spin_x", "spin_y", "push_tilt", "push_spin", "wrist_tilt", "wrist_spin", "nod"]
START = np.array([3.5, .55, .022, .135, HOME["ahead"], .055, .10, .10, .8, .8, 0, 0, 0, 0, .02, .002, .3, .05, HOME["nod"]])
ROAM = np.array([.5, .08, .006, .010, .01, .006, .03, .03, .3, .3, .05, .05, .01, .01, .03, .004, .3, .05, .1])
LEAST = np.array([1.5, .3, .008, .10, -.05, .04, 0, 0, 0, 0, -.4, -.4, -.06, -.06, -.3, -.04, -1.5, -.4, -.4])
MOST = np.array([6, .8, .05, .165, .04, .08, .3, .3, 1.6, 1.6, .4, .4, .06, .06, .3, .04, 1.5, .4, .4])
N = len(NAMES); REACH = .11
START_SPEED, CALM_SPEED = .13, .06                # m/s: when he starts to step, and when he may stop


def numbers(p): return np.clip(START + ROAM * np.asarray(p), LEAST, MOST)


class Catch:
    """The steps themselves. together: both hands hop at once, or one after the other."""
    def __init__(self, v, together): self.v, self.lag = v.tolist(), 0.0 if together else 0.5; self.on = False; self.size = 0.0

    def feel(self, speed, roll, pitch, gyro, busy=False, jolt=True):
        """Was he pushed? busy: he is walking, so going forward is normal. jolt: he felt a sudden bump in the last second."""
        vx, vy = speed; hard = math.hypot(max(0, abs(vx) - .5) if busy and vx > 0 else vx, vy) * ((1 if jolt else .3) if busy else 1)
        if not self.on and (hard > START_SPEED or (not busy and abs(roll) + abs(pitch) > .25)):
            self.on = True; self.size = 1.0; self.still = 0.0; self.at = [[0.0, 0.0], [0.0, 0.0]]; self.phase = self.v[1]      # the first hand lifts now
            self.first = 0 if vy < 0 else 1        # the hand on the side he is falling to
        if self.on:
            self.still = self.still + DT if math.hypot(vx, vy) < CALM_SPEED * 1.5 and abs(roll) + abs(pitch) < .12 else 0.0
            self.size = max(0.0, self.size - DT / .3) if self.still > .1 else 1.0
            if self.size == 0: self.on = False
        return self.on

    def targets(self, speed, roll, pitch, gyro):
        rate, hold, lift, height, ahead, width, fx, fy, rx, ry, px, ty, sx, sy, pt, ps, wt, ws, nod = self.v; vx, vy = speed; wx, wy = gyro[0], gyro[1]; a = self.size; out = [None, None]
        for h, s in ((0, -1), (1, 1)):
            u = (self.phase + (0 if h == self.first else self.lag)) % 1.0; up = 0.0; at = self.at[h]
            if u < hold: at[0] -= rx * vx * DT; at[1] -= ry * vy * DT         # on the floor: the body rolls on over it
            else:
                q = (u - hold) / (1 - hold); k = min(1, DT * rate / max(1e-3, (1 - hold) * (1 - q)) * 1.6); up = lift * math.sin(math.pi * q)
                at[0] += (fx * vx + px * pitch + sx * wy - at[0]) * k; at[1] += (fy * vy - ty * roll - sy * wx - at[1]) * k
            at[0] = max(-REACH, min(REACH, at[0])); at[1] = max(-REACH, min(REACH, at[1]))
            if s * at[1] < .022 - width: at[1] = s * (.022 - width)       # hands never cross
            x = HOME["ahead"] + a * (ahead - HOME["ahead"] + at[0]); y = HOME["width"] + a * (width - HOME["width"] + s * at[1]); z = HOME["height"] + a * (height - HOME["height"])
            swing, spread, elbow = arm(x, y - SHOULDER_Y, -z + a * up + a * s * (pt * roll + ps * wx)); out[h] = [swing, spread, elbow, -(swing + elbow) - a * (wt * pitch + ws * wy)]
        self.phase += rate * DT
        return np.clip(np.array(out[0] + out[1] + [0, nod]), LOW, HIGH)


def shove(p, together, seed=0, hard=.8, watch=None, way=None, speed=None):
    """One shove from any side while he stands, or walks (one in three), then see if he is still up 2 seconds later."""
    r = np.random.default_rng(seed + 3 * 10**7); him = Him([], seed); m, d = him.m, him.d; C = Catch(numbers(p), together); old = him.old
    way = r.uniform(-math.pi, math.pi) if way is None else way; speed = hard * r.uniform(.3, 1) if speed is None else speed; walking = seed // 3 % 3 == 0; when = r.uniform(1.0, 1.6) if walking else .3
    t = walk = tilt = deep = 0.0; phase = .5 * float(r.integers(2)); n = 0; fell = False; place = None; steps = 0; turn = r.uniform(-.5, .5) if walking else 0
    while t < when + 2.0:
        R = d.xmat[1].reshape(3, 3); e = r.normal(0, .01, 7); roll, pitch, yaw = math.atan2(R[2, 1], R[2, 2]) + e[0], math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])) + e[1], math.atan2(R[1, 0], R[0, 0])
        if place is None and t >= when: d.qvel[:2] += speed * math.cos(way), speed * math.sin(way); place = d.qpos[:2].copy()
        c, s = math.cos(yaw), math.sin(yaw); go = c * d.qvel[0] + s * d.qvel[1] + e[2], c * d.qvel[1] - s * d.qvel[0] + e[3]; gyro = (d.qvel[3:6] + e[4:] * 5).tolist()
        busy = walking and walk > 0
        if C.feel(go, roll, pitch, gyro, busy, place is not None and t < when + 1): new = C.targets(go, roll, pitch, gyro); walk = 0.0; walking = False
        else:
            walk = min(1, walk + DT / .8) if walking and t > .1 else 0.0; phase += pace(WALK) * DT * (walk > 0); new = targets(WALK if walk else STAND, phase, walk, roll, pitch, gyro, turn * walk)
        d.ctrl[:] = old; old = new; mujoco.mj_step(m, d, SUB); t += DT; n += 1; tilt += math.degrees(abs(roll) + abs(pitch)) if place is not None else 0; deep = max(deep, overlap(d))
        if watch: watch(m, d)
        if R[2, 2] < .5: fell = True; break
    early = place is None; place = d.qpos[:2] if early else place
    return dict(ok=not fell and not C.on, up=not fell, time=max(0, t - when) / 2, tilt=tilt / n, deep=deep, moved=float(np.hypot(*(d.qpos[:2] - place))), speed=speed, way=way, early=early)


def seeds_for(hands, seeds): return [3 * s + ("bare", "pads").index(hands) for s in seeds]        # Him picks the hands by seed


def points(a):
    p, seeds, hard = a; s = 0
    for seed in seeds: r = shove(p, False, seed, hard); s += 3 * r["up"] + 1.5 * r["ok"] + 1.5 * r["time"] - .04 * r["tilt"] - .8 * min(1, r["moved"]) - .3 * max(0, r["deep"] - .7)
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 4) ** 2)


def report(pool, p, hands, n=60):
    out = []
    for v in (.3, .4, .5, .6, .8, 1.0): R = pool.starmap(shove, [(p, False, s, 1, None, None, v) for s in seeds_for(hands, range(3000, 3000 + n))]); out.append(f"{v}: {np.mean([r['up'] for r in R]):.0%} ({100 * np.mean([r['moved'] for r in R]):.0f} cm)")
    return f"{hands}, stays up, by shove in m/s: " + ", ".join(out)


if __name__ == "__main__":
    import time
    a = sys.argv[1:] + [None] * 6; hands = a[0] or "bare"; seconds, hard, sigma, cores = float(a[1] or 0), float(a[2] or .8), float(a[3] or .3), int(a[4] or 0) or None
    p = np.array(json.loads(SAVED.read_text())[hands])
    with Pool(cores) as pool:
        if seconds:
            import cma
            es = cma.CMAEvolutionStrategy(p, sigma, dict(popsize=20, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = time.time(); r = int(t0) % 10**5
            while time.time() - t0 < seconds: X = es.ask(); es.tell(X, pool.map(points, [(x, seeds_for(hands, range(24 * r, 24 * r + 24)), hard) for x in X], chunksize=1)); r += 1
            p = es.mean; SAVED.write_text(json.dumps({**json.loads(SAVED.read_text()), hands: p.tolist()})); print("rounds", es.countiter)
        print(report(pool, p, hands), flush=True)
