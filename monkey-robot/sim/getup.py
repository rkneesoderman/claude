"""Getting up after a fall. He feels which way he landed, then plays the move he learned for it: a few arm poses that end in a sit,
then a push-up onto his hands.  Learn it again with: python getup.py [rounds]"""
import json, math, os, pathlib, sys
os.environ.setdefault("OMP_NUM_THREADS", "1")
from multiprocessing import Pool
import mujoco
import numpy as np
from monkey import BARE, PADS, SHOULDER_Y, make_model, overlap
from walk import CENTRE, DT, FEWEST, HIGH, LOW, MOST, SCALE, SUB, arm, targets

SAVED = pathlib.Path(__file__).parent / "getup.json"
STAND = np.array(list(json.loads((pathlib.Path(__file__).parent / "walk.json").read_text())["walk"].values()))
KEYS = 4                                          # arm poses in one move
SIZE = KEYS * 9                                   # each: 4 joints for each arm and how long
AHEAD, OUT = -0.022, 0.074                        # where his palms go for the push-up: tested on every floor
MID = np.tile(np.r_[.3, .3, .8, -.6, .3, .3, .8, -.6, .5], KEYS)
WIDE = np.tile(np.r_[1.2, .5, .7, .6, 1.2, .5, .7, .6, .2], KEYS)


def landed(R):
    """front, back, left or right: the side that is on the floor. None if he is upright."""
    if R[2, 2] > 0.8: return None
    if abs(R[2, 0]) >= abs(R[2, 1]): return "front" if R[2, 0] < 0 else "back"
    return "left" if R[2, 1] < 0 else "right"


def mirror(q):
    return np.r_[q[4:8], q[:4]]


def unpack(x, side):
    """Learned numbers -> the arm poses [(8 angles, seconds)] and where the palms go. Front and back moves use both arms alike."""
    k = (MID + WIDE * x).reshape(KEYS, 9)
    keys = []
    for row in k:
        q = row[:8].copy()
        if side in ("front", "back"): q[4:] = q[:4]
        keys.append((np.clip(mirror(q) if side == "right" else q, LOW[:8], HIGH[:8]), float(np.clip(row[8], 0.12, 1.2))))
    return keys, AHEAD, OUT


def plant(ahead, out, height, pitch, spin):
    s, o, e = arm(ahead, out - SHOULDER_Y, -height)
    return np.array([s, o, e, -(s + e) - .4 * pitch - .05 * spin] * 2)


SIT, RISE, TUCK = 0.6, 0.7, 0.8                    # seconds: palms down, push up, bring hands in under him


def orders(move, t, start, walk_params, roll, pitch, gyro):
    """The arm angles for this moment of a move. None when it is over."""
    keys, ahead, out = move
    prev = start
    for q, T in keys:
        if t < T: k = t / T; k = k * k * (3 - 2 * k); return prev + k * (q - prev)
        t -= T; prev = q
    over = plant(ahead, out + .02, .045, 0, 0)    # lift the palms over, then set them down beside his hips
    if t < SIT: k = t / SIT; return prev + min(1, k / .6) * (over - prev) if k < .6 else over + (k - .6) / .4 * (plant(ahead, out, .085, pitch, gyro[1]) - over)
    t -= SIT
    if t < RISE: return plant(ahead, out, .085 + .065 * t / RISE, pitch, gyro[1])
    t -= RISE
    if t < TUCK:                                   # small steps on the spot while the hands come in
        k = t / TUCK; v = walk_params.copy(); width = np.clip(CENTRE[6] + SCALE[6] * v[6], FEWEST[6], MOST[6])
        return (1 - k) * plant(ahead, out, .15, pitch, gyro[1]) + k * targets(v, 0, 0, roll, pitch, gyro, 0)[:8]
    return None


def fallen(seed):
    """A monkey who has just been knocked over, lying still."""
    rng = np.random.default_rng(seed)
    m = make_model(rng.choice([BARE, 0.6, PADS]))
    k = rng.uniform(.95, 1.08); m.body_mass *= k; m.body_inertia *= k
    d = mujoco.MjData(m)
    q = targets(np.zeros(len(CENTRE)), 0, 0, 0, 0, (0, 0, 0), 0) + rng.normal(0, .15, 10)
    d.qpos[2] = .07; d.qpos[7:] = np.clip(q, LOW, HIGH); d.ctrl[:] = d.qpos[7:]
    a = rng.uniform(0, 2 * np.pi); d.qvel[:2] = rng.uniform(.8, 1.4) * np.array([np.cos(a), np.sin(a)]); d.qvel[3:6] = rng.normal(0, 1.5, 3)
    mujoco.mj_step(m, d, 700)
    return m, d


def roll_over(x, side, state, watch=None):
    """From his side he only rolls over, with the first two poses. Then he can use the front or back move."""
    m, d = state; prev = d.ctrl[:8].copy(); spent = 0.6
    for q, T in unpack(np.asarray(x), side)[0][:2]:
        for i in range(int(T / DT)):
            k = i * DT / T; d.ctrl[:8] = prev + k * k * (3 - 2 * k) * (q - prev); mujoco.mj_step(m, d, SUB)
            if watch: watch(m, d)
        prev = q; spent += T
    mujoco.mj_step(m, d, 240)
    return spent


def get_up(seed, moves, watch=None):
    """A whole fall: (side he landed on, how many moves it took or 0 if he never got up, seconds)."""
    m, d = state = fallen(seed); t = 0.0
    first = side = landed(d.xmat[1].reshape(3, 3))
    for tries in range(1, 7):
        if side in ("left", "right"):                # every second try he uses the other arm, so he can't get stuck
            t += roll_over(moves["side"], side if tries % 2 else dict(left="right", right="left")[side], state, watch)
        else:
            r = attempt(moves[side or "back"], side or "back", state, watch); t += r["seconds"]
            if r["ok"]: return first, tries, t
            mujoco.mj_step(m, d, 200); t += 0.5
        side = landed(d.xmat[1].reshape(3, 3))
    return first, 0, t


def attempt(x, side, seed_or_state, watch=None, walk_params=None):
    walk_params = STAND if walk_params is None else walk_params
    m, d = fallen(seed_or_state) if np.isscalar(seed_or_state) else seed_or_state
    move, start, t, sat, end = unpack(np.asarray(x), side), d.ctrl[:8].copy(), 0.0, 0.0, 0.0
    begin = sum(T for _, T in move[0])
    old = d.ctrl.copy(); deep = 0.0; rub = 0.0
    while True:
        R = d.xmat[1].reshape(3, 3); gyro = d.qvel[3:6].tolist()
        q = orders(move, t, start, walk_params, math.atan2(R[2, 1], R[2, 2]), math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])), gyro)
        if q is None:                              # up: keep standing for a second, to be sure
            q = targets(walk_params, 0, 0, math.atan2(R[2, 1], R[2, 2]), math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2])), gyro, 0)[:8]
            end = end or t + 1
            if t > end: break
        d.ctrl[:] = old; old = np.r_[np.clip(q, LOW[:8], HIGH[:8]), 0, 0]
        mujoco.mj_step(m, d, SUB); t += DT
        o = overlap(d); deep = max(deep, o); rub += o * DT
        if t > begin and not sat: sat = float(R[2, 2]) + 1e-9
        if watch: watch(m, d)
    up, high = float(d.xmat[1][8]), float(d.geom("skull").xpos[2])
    return dict(up=up, high=high, sat=sat, ok=up > .95 and high > .21, seconds=t - 1, deep=deep, rub=rub)


def points(a):
    x, side, seeds = a
    R = [attempt(x, side, s) for s in seeds]
    return -np.mean([1.5 * r["sat"] + r["up"] + 8 * min(r["high"], .22) + 1.5 * r["ok"] - .08 * r["seconds"] - .5 * min(max(0, r["deep"] - .5), 4) - min(r["rub"], 2) for r in R]) + .01 * np.mean(np.maximum(0, np.abs(x) - 2.5) ** 2)


if __name__ == "__main__":                        # practise the front and back moves more, then test on new falls
    import cma
    moves = json.loads(SAVED.read_text()); rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    with Pool() as pool:
        if rounds:
            falls = dict(front=[], back=[], left=[], right=[])
            for s in range(150): falls.setdefault(landed(fallen(s)[1].xmat[1].reshape(3, 3)), []).append(s)
            for side in ("front", "back"):
                es = cma.CMAEvolutionStrategy(moves[side], 0.2, dict(popsize=24, seed=1, verbose=-9)); F = falls[side]
                for r in range(rounds):
                    X = es.ask(); es.tell(X, pool.map(points, [(x, side, [F[(r * 4 + i) % len(F)] for i in range(4)]) for x in X]))
                moves[side] = es.mean.tolist()
            SAVED.write_text(json.dumps(moves, indent=1))
        R = pool.starmap(get_up, [(s, moves) for s in range(5000, 5200)])
    out = {}
    for side in ("front", "back", "left", "right"):
        q = [r for r in R if r[0] == side]
        out[side] = dict(falls=len(q), first_go=sum(0 < r[1] <= 1 + (side in ("left", "right")) for r in q), got_up=sum(r[1] > 0 for r in q), seconds=float(np.mean([r[2] for r in q])))
        print(side, out[side])
    results = pathlib.Path(__file__).parent.parent / "RESULTS.json"
    results.write_text(json.dumps({**json.loads(results.read_text()), "getup": out}, indent=1))
