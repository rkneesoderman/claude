"""Jumping onto a box, learned like the tricks: one jump for every box up to 4.5 cm. He starts right in front of it.
Practise more with: python climb.py 30   (no number: only test it)"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from getup import AHEAD, OUT, STAND
from monkey import BARE, PADS, hand_geoms, make_model, overlap
from tricks import HOME, STILL, both, end, play
from walk import DT, HIGH, LOW, SUB, lowest, targets

# every pose: hands ahead of the shoulders, body height above the hands, finger tilt, seconds, balance. (middle, how far learning may roam)
JUMP = [(-0.045, 0.0941, 0.0, 0.5675, 1.0), (-0.0167, 0.1735, 0.6, 0.02, 0.9592), (-0.0035, 0.1557, -0.4, 0.0852, 1.0), (-0.012, 0.138, 0.0, 0.16, 1.0)]
WIDE = (.012, .010, .12, .03, .2)


SAVED = pathlib.Path(__file__).parent / "climb.json"
HIGHEST = 0.045                                   # metres
SIZE = 5 * len(JUMP) + 1


def moves(p):
    v = np.array(JUMP) + np.array(WIDE) * np.asarray(p[:-1]).reshape(-1, 5)
    out = float(np.clip(HOME["width"] + .008 * p[-1], .05, .09))
    return [both(float(np.clip(x, -.14, .15)), out, float(np.clip(z, .0, .1735)), float(np.clip(t, .02, .8)), tip=float(np.clip(a, -.9, .9)), reflex=float(np.clip(r, 0, 1.5))) for x, z, a, t, r in v] + [end()]


def climb(p, h, seed=0, watch=None, near=(.050, .072)):
    """Jump onto a box h high. near: how far the box may be from his middle."""
    rng = np.random.default_rng(seed); gap = rng.uniform(*near)
    m = make_model((BARE, PADS, .6)[seed % 3], (gap, h)); hands = hand_geoms(m)
    m.geom_friction[list(hands), 0] *= rng.uniform(.85, 1.15)
    k = rng.uniform(.95, 1.08); m.body_mass *= k; m.body_inertia *= k
    power = rng.uniform(.88, 1.0); m.actuator_gainprm[:, 0] *= power; m.actuator_biasprm[:, 1:3] *= power; m.actuator_forcerange *= power
    d = mujoco.MjData(m); d.qpos[7:] = np.clip(STILL + rng.normal(0, .02, 10), LOW, HIGH); mujoco.mj_forward(m, d)
    yaw = rng.normal(0, .12); d.qpos[2] = max(0, -lowest(m, d)) + .001; d.qpos[3], d.qpos[6] = math.cos(yaw / 2), math.sin(yaw / 2)
    keys = moves(p); old = STILL; t = -.3; start = None; after = 0.0; deep = tilt = 0.0; n = 0
    while after < 1.2:
        R = d.xmat[1].reshape(3, 3); noise = rng.normal(0, .01, 4)
        roll, pitch = math.atan2(R[2, 1], R[2, 2]) + noise[0], math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])) + noise[1]
        gyro = (d.qvel[3:6] + np.r_[noise[2:] * 5, 0]).tolist(); q = None
        if t >= 0 and not after:
            if start is None: start = old
            q = play(keys, t, start, roll, pitch, gyro)
        if q is None:
            q = targets(STAND, 0, 0, roll, pitch, gyro, 0)
            if t >= 0: after += DT
        d.ctrl[:] = old; old = np.clip(q, LOW, HIGH); mujoco.mj_step(m, d, SUB); t += DT; n += 1
        deep = max(deep, overlap(d)); tilt += math.degrees(abs(roll) + abs(pitch))
        if watch: watch(m, d)
        if R[2, 2] < .3: break
    up, x, z = float(d.xmat[1][8]), float(d.qpos[0]), float(d.qpos[2])
    hx = min(d.geom_xpos[g][0] for g in hands if m.geom(g).name.endswith("palm")) - gap; hz = min(d.geom_xpos[g][2] for g in hands)
    on = hx > 0 and hz > h - .003
    return dict(ok=bool(on and up > .95 and z > h + .035 and after >= 1.2), on=bool(on), up=up, hx=float(hx), deep=deep, tilt=tilt / n, seconds=n * DT)


def points(a):
    p, seeds = a; s = 0
    for seed in seeds:
        r = climb(p, HIGHEST * (1 - .7 * (seed * .618 % 1) ** 1.5), seed)      # boxes of all heights, more of the high ones
        s += 5 * r["ok"] + 1.5 * (r["on"] and r["up"] > .9) + 3 * r["up"] + min(r["seconds"], 2) + (r["up"] > .7) * 12 * np.clip(r["hx"], -.08, .05) - .3 * max(0, r["deep"] - .7) - .01 * r["tilt"]
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 3) ** 2)


if __name__ == "__main__":
    p = np.array(json.loads(SAVED.read_text())); rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    with Pool() as pool:
        if rounds:
            import cma
            es = cma.CMAEvolutionStrategy(p, .25, dict(popsize=20, seed=1, verbose=-9))
            for r in range(rounds): X = es.ask(); es.tell(X, pool.map(points, [(x, range(12 * r, 12 * r + 12)) for x in X]))
            p = es.mean; SAVED.write_text(json.dumps(p.tolist()))
        for h in (.02, .03, .04, HIGHEST):
            R = pool.starmap(climb, [(p, h, s) for s in range(9000, 9090)]); print(f"{100 * h:.1f} cm box: got on {np.mean([r['ok'] for r in R]):.0%}", flush=True)
