"""Tricks: hop, leap, wave and dance. Each is a list of poses played in order, with his balance reflexes on top.
He learns the numbers in them by trying many versions.  Practise more with: python tricks.py hop 30   (no name: test them all)"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from getup import AHEAD, OUT, STAND
from monkey import BARE, PADS, SHOULDER_Y, hand_geoms, make_model, overlap
from walk import CENTRE, DT, FEWEST, HIGH, LOW, MOST, NAMES, SCALE, SUB, arm, lowest, targets

SAVED = pathlib.Path(__file__).parent / "tricks.json"
HOME = dict(zip(NAMES, np.clip(CENTRE + SCALE * STAND, FEWEST, MOST)))      # how he stands
STILL = targets(STAND, 0, 0, 0, 0, (0, 0, 0), 0)


def hand(x, out, height, tip=0.0):
    """One arm's 4 angles with the wrist x ahead, `out` from the middle and the body `height` above it. tip lifts the fingers."""
    s, o, e = arm(x, out - SHOULDER_Y, -height)
    return [s, o, e, -(s + e) + tip]


def pose(right, left, t, reflex=1.0, turn=0.0, nod=None):
    """Go to this pose in t seconds. reflex is how much he balances on the way."""
    q = np.r_[right, left, turn, HOME["nod"] if nod is None else nod]
    return np.clip(q, LOW, HIGH), max(t, DT), reflex


def both(x, out, height, t, tip=0.0, reflex=1.0, **head):
    return pose(hand(x, out, height, tip), hand(x, out, height, tip), t, reflex, **head)


def end(t=0.4): return STILL, t, 1.0


def jump(p, forward):
    """Crouch, push off, tuck, land. 12 learned numbers."""
    x, w, h = HOME["ahead"], HOME["width"], HOME["height"]
    g = lambda i, mid, wide, lo, hi: float(np.clip(mid + wide * p[i], lo, hi))
    f = 1.0 if forward else 0.0
    return [both(x + g(0, .0, .01, -.03, .03), w, g(1, .110, .012, .085, .14), g(2, .35, .1, .15, .6)),
            both(x + g(3, -.02 * f, .015, -.09, .04), w, .1735, g(4, .05, .03, .02, .14), tip=g(5, 0, .2, -.6, .6), reflex=g(6, .5, .4, 0, 1.5)),
            both(x + g(7, .03 * f, .02, -.05, .09), w, g(8, .150, .01, .12, .17), g(9, .08, .03, .02, .2), tip=g(10, 0, .15, -.4, .4)),
            both(x + g(11, .01 * f, .015, -.04, .06), w, .138, .16), end()]


def wave(p):
    """Sit down, lift one arm, wave it, put the hand back and push up."""
    g = lambda i, mid, wide, lo, hi: float(np.clip(mid + wide * p[i], lo, hi))
    down = lambda h: hand(AHEAD, OUT, h)
    over = hand(AHEAD, OUT + .02, .045)
    prop = hand(AHEAD + g(0, .055, .02, -.02, .11), OUT + g(1, .02, .015, -.01, .065), g(2, .086, .003, .076, .096))
    slow = g(3, .3, .06, .16, .5)
    up = lambda out, elbow: [g(4, 2.2, .3, 1.4, 2.6), out, elbow, 0]
    out = [both(AHEAD, OUT, .15, .4), pose(down(.085), down(.085), .7), pose(prop, prop, .4, .2)]
    out.append(pose(up(.5, .5), prop, .9, 0, turn=-.5, nod=-.1))
    for i in range(3): out += [pose(up(.95, .25), prop, slow, 0, turn=-.5, nod=-.1), pose(up(.25, .9), prop, slow, 0, turn=-.4, nod=.1)]
    return out + [pose(over, prop, .9, 0), pose(down(.085), down(.085), .3), pose(down(.15), down(.15), .7), end(.8)]


def dance(p):
    """Sway, dip and twist to a beat, head going the other way."""
    g = lambda i, mid, wide, lo, hi: float(np.clip(mid + wide * p[i], lo, hi))
    beat, sway, tilt, twist, dip = g(0, .28, .04, .2, .4), g(1, .012, .004, 0, .03), g(2, .008, .003, 0, .02), g(3, .016, .005, 0, .04), g(4, .014, .004, 0, .035)
    x, w, h = HOME["ahead"], HOME["width"], HOME["height"]
    out = []
    def step(s, k, z):                            # s: which side, k: how much twist, z: how low
        r = hand(x + k * s * twist, w - s * sway, h - z * dip - s * tilt); l = hand(x - k * s * twist, w + s * sway, h - z * dip + s * tilt)
        out.append(pose(r, l, beat, turn=-.7 * s, nod=.25 * z - .1))
    for i in range(4): step(1, 0, i % 2); step(-1, 0, i % 2)
    for i in range(3): step(1, 1, 1); step(-1, 1, 0)
    for i in range(2): step(0, 0, 1.6); step(0, 0, -.6)
    return out + [end()]


TRICKS = dict(hop=(lambda p: jump(p, False), 12), leap=(lambda p: jump(p, True), 12), wave=(wave, 5), dance=(dance, 5))


def play(keys, t, start, roll, pitch, gyro):
    """The motor angles for this moment of a trick. None when it is over."""
    prev = start
    for q, T, reflex in keys:
        if t < T:
            k = t / T if T < .15 else (t / T) ** 2 * (3 - 2 * t / T)
            return prev + k * (q - prev) + reflex * (targets(STAND, 0, 0, roll, pitch, gyro, 0) - STILL)
        t -= T; prev = q
    return None


def perform(name, p, seed=0, watch=None, times=1):
    """Do a trick from standing, then stand for a second. Everything about him varies with the seed."""
    rng = np.random.default_rng(seed); grip = (BARE, PADS, 0.6)[seed % 3]
    m = make_model(grip); hands = hand_geoms(m); keys = TRICKS[name][0](np.asarray(p, float))
    m.geom_friction[list(hands), 0] *= rng.uniform(.85, 1.15)
    k = rng.uniform(.95, 1.08); m.body_mass *= k; m.body_inertia *= k
    power = rng.uniform(.88, 1.0); m.actuator_gainprm[:, 0] *= power; m.actuator_biasprm[:, 1:3] *= power; m.actuator_forcerange *= power
    d = mujoco.MjData(m); d.qpos[7:] = np.clip(STILL + rng.normal(0, .02, 10), LOW, HIGH); mujoco.mj_forward(m, d)
    d.qpos[2] = max(0, -lowest(m, d)) + .001
    old = STILL; t = -.4; start = None; air = most = high = deep = tilt = 0.0; n = 0; done = 0; after = 0.0; sat = move = 0.0; joints = d.qpos[7:].copy(); floor = m.geom("floor").id
    while after < 1.0:
        R = d.xmat[1].reshape(3, 3); noise = rng.normal(0, .01, 4)
        roll, pitch = math.atan2(R[2, 1], R[2, 2]) + noise[0], math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])) + noise[1]
        gyro = (d.qvel[3:6] + np.r_[noise[2:] * 5, 0]).tolist(); q = None
        if t >= 0 and done < times:
            if start is None: start = old; x0 = d.qpos[:2].copy()
            q = play(keys, t, start, roll, pitch, gyro)
            if q is None: done += 1; t = -.3; start = None
        if q is None:
            q = targets(STAND, 0, 0, roll, pitch, gyro, 0)
            if done >= times: after += DT
        d.ctrl[:] = old; old = np.clip(q, LOW, HIGH); mujoco.mj_step(m, d, SUB); t += DT; n += 1
        touching = d.ncon and (d.contact.geom[:d.ncon] == floor).any()
        air = 0 if touching else air + DT; most = max(most, air)
        if not touching: high = max(high, lowest_hand(m, d, hands))
        deep = max(deep, overlap(d)); tilt += math.degrees(abs(roll) + abs(pitch)); move += np.abs(d.qvel[6:]).mean() * DT
        if watch: watch(m, d)
        if R[2, 2] < .5: break
    R = d.xmat[1].reshape(3, 3)
    ok = bool(R[2, 2] > .95 and d.geom("skull").xpos[2] > .2 and after >= 1.0)
    gone = d.qpos[:2]                              # he starts at the middle, facing along x
    return dict(ok=ok, air=most, high=100 * high, forward=100 * float(gone[0]), sideways=100 * abs(float(gone[1])), deep=deep, tilt=tilt / n, move=move, seconds=n * DT)


def lowest_hand(m, d, hands):
    """Height of the lowest point of both hands above the floor."""
    low = 1.0
    for g in hands:
        R, s, z = d.geom_xmat[g].reshape(3, 3), m.geom_size[g], d.geom_xpos[g][2]
        low = min(low, z - (np.abs(R[2]) @ s if m.geom_type[g] == mujoco.mjtGeom.mjGEOM_BOX else s[0] + abs(R[2, 2]) * s[1]))
    return low


def points(a):
    name, p, seeds = a; s = 0
    for seed in seeds:
        r = perform(name, p, seed)
        s += (6 if name == "leap" else 3) * r["ok"] - .05 * r["tilt"] - .5 * max(0, r["deep"] - .7) - .03 * r["sideways"]
        if name == "hop": s += 12 * min(r["air"], .3) + .5 * min(r["high"], 5)
        if name == "hop": s -= .08 * abs(r["forward"])
        if name == "leap": s += 8 * min(r["air"], .15) + .25 * np.clip(r["forward"], -5, 30)
        if name == "dance": s += .4 * r["move"]
    return -s / len(seeds) + .01 * np.mean(np.maximum(0, np.abs(p) - 3) ** 2)


if __name__ == "__main__":
    saved = json.loads(SAVED.read_text()) if SAVED.exists() else {}
    names = [a for a in sys.argv[1:] if a in TRICKS] or list(TRICKS); rounds = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 0
    with Pool() as pool:
        for name in names:
            p = np.array(saved.get(name, np.zeros(TRICKS[name][1])))
            if rounds:
                import cma
                es = cma.CMAEvolutionStrategy(p, .3 if name in saved else .8, dict(popsize=24, seed=1, verbose=-9))
                for r in range(rounds): X = es.ask(); es.tell(X, pool.map(points, [(name, x, range(6 * r, 6 * r + 6)) for x in X]))
                saved[name] = es.mean.tolist(); p = es.mean; SAVED.write_text(json.dumps(saved, indent=1))
            R = pool.starmap(perform, [(name, p, s) for s in range(9000, 9090)]); mean = lambda k: float(np.mean([r[k] for r in R]))
            print(f"{name}: worked {mean('ok'):.0%}, " + ", ".join(f"{k} {mean(k):.2f}" for k in ("air", "high", "forward", "sideways", "deep", "tilt", "seconds")), flush=True)
