"""How he moves, like the monkeys in Deep Monke: a planted palm stays put while the body travels over it, then lifts and swings
forward. The learning picks the 21 numbers: pace, step, lift, height, sway, and how strongly he corrects a tilt."""
import math
import mujoco
import numpy as np
from monkey import FORE, RATED, SHOULDER_Y, UPPER, hand_geoms, joint_torque, make_model

DT, SUB = 0.02, 8              # 50 decisions a second, 8 physics steps each
FAST, BIG = 0.40, 0.13         # what he aims for: metres a second, and metres each hand swings back and forth past his body
HEAD_UP = 0.185                # metres. Sitting, the head is at 0.17, so this needs a push-up on the hands
NAMES = ["pace", "hold", "step", "lift", "height", "ahead", "width", "sway", "sway_when", "lean", "wrist_tilt", "wrist_spin", "reach_tilt",
         "reach_spin", "side_tilt", "side_spin", "push_tilt", "push_spin", "steer", "catch", "nod"]
CENTRE = np.array([1.3, .62, .05, .018, .150, -.012, .040, .008, 0, 0, .5, .08, .1, .02, .3, .03, .02, .002, .5, 0, 0])
SCALE = np.array([.3, .06, .02, .006, .007, .008, .004, .006, .5, .05, .4, .05, .2, .03, .3, .04, .03, .004, .4, .03, .15])
FEWEST = np.array([.6, .5, .095, .014, .146, -.015, .034, 0, -2, -.2] + [-3] * 11)
MOST = np.array([3.0, .85, .17, .07, .168, .04, .06, .04, 2.8, .2] + [3] * 11)
N = len(NAMES)
PIVOT = 0.55                   # how much further one hand steps than the other in a sharp turn
CORNER = 1.0                    # how much shorter his steps get in a sharp turn
LOW, HIGH = make_model().jnt_range[1:].T


def arm(x, y, z):
    """Shoulder swing, shoulder out and elbow that put the wrist at (x forward, y outward, z up) from the shoulder."""
    far = min(math.sqrt(x * x + y * y + z * z), UPPER + FORE - 1e-4)
    elbow = math.acos(max(-1, min(1, (far * far - UPPER ** 2 - FORE ** 2) / (2 * UPPER * FORE))))
    down = UPPER + FORE * math.cos(elbow)
    out = math.asin(max(-1, min(1, y / down)))
    return math.atan2(x, -z) - math.atan2(FORE * math.sin(elbow), down * math.cos(out)), out, elbow


def targets(params, phase, walk, roll, pitch, gyro, heading, slope=(0, 0), extra=0):
    """Where each motor should point. phase counts steps; walk goes from 0 (stand still) to 1 (walking).
    slope: how much the ground rises ahead and to the left (0.1 is 10 cm in a metre). extra: changes to the numbers there (ramp.py)."""
    v = (np.minimum(np.maximum(CENTRE + SCALE * params, FEWEST), MOST) + extra).tolist()
    _, hold, step, lift, height, ahead, width, sway, when, lean, wt, ws, rt, rs, st, ss, pt, ps, steer, catch, nod = v
    wx, wy = gyro[0], gyro[1]
    lean_now = pitch - lean
    side = walk * sway * math.cos(2 * math.pi * (phase - hold / 2) + when)     # body goes over the planted hand
    calm = 1 - CORNER * min(1, abs(heading) / 0.6)                             # shorter steps while turning
    out = []
    for lag, s in ((0.0, -1), (0.5, 1)):
        u = (phase + lag) % 1.0
        long = walk * step * (calm + s * PIVOT * max(-1, min(1, steer * heading)))  # turns by stepping further on one side
        up = 0.0
        if u < hold: x = long * (0.5 - u / hold)
        else:                                                                  # swing, leaving and landing at floor speed
            q = (u - hold) / (1 - hold); back = -long * (1 - hold) / hold
            x = long * (-0.5 + 3 * q * q - 2 * q ** 3) + back * (q - 3 * q * q + 2 * q ** 3)
            up = walk * lift * math.sin(math.pi * q) ** 2
        x += ahead + rt * 0.1 * lean_now + rs * 0.1 * wy
        y = width - SHOULDER_Y + s * side + st * 0.1 * s * -roll + ss * 0.1 * s * -wx + (catch * s * -wx if up else 0)
        z = -height + up + s * (pt * roll + ps * wx) + slope[0] * x + slope[1] * s * (y + SHOULDER_Y)
        swing, spread, elbow = arm(x, y, z)
        out += [swing, spread, elbow, -(swing + elbow) - pitch * wt - wy * ws + lean + math.atan(slope[0])]
    return np.minimum(np.maximum(np.array(out + [max(-1, min(1, -0.8 * heading)), nod]), LOW), HIGH)


def pace(params):
    return float(np.clip(CENTRE[0] + SCALE[0] * params[0], FEWEST[0], MOST[0]))


def spot(seed):
    """A place to get to: 0.5 to 1.0 m away, up to 150 degrees to either side."""
    rng = np.random.default_rng(seed + 10**6)
    far, angle = rng.uniform(0.5, 1.0), np.radians(rng.uniform(-150, 150))
    return np.array([far * np.cos(angle), far * np.sin(angle)])


def lowest(m, d):
    """How far below zero the hands reach, when the body is at height zero."""
    low = 1.0
    for g in hand_geoms(m):
        R, s, z = d.geom_xmat[g].reshape(3, 3), m.geom_size[g], d.geom_xpos[g][2]
        low = min(low, z - (np.abs(R[2]) @ s if m.geom_type[g] == mujoco.mjtGeom.mjGEOM_BOX else s[0] + abs(R[2, 2]) * s[1]))
    return low


def rollout(params, grip, seconds=6.0, seed=0, watch=None, vary=True, goal=None, shove=0.0):
    """He stands still, walks to the goal if there is one, then stands still again until the time is up.
    grip is the hands' friction. Weight, grip, motor power, sensor noise and start vary with the seed. shove is in m/s, once a second."""
    params = np.asarray(params, float)
    rng = np.random.default_rng(seed)
    m = make_model(grip)
    hands = hand_geoms(m)
    if vary:
        m.geom_friction[list(hands), 0] *= rng.uniform(0.8, 1.2)
        k = rng.uniform(0.95, 1.10)
        m.body_mass *= k; m.body_inertia *= k
        power = rng.uniform(0.85, 1.0)        # a tired battery
        m.actuator_gainprm[:, 0] *= power; m.actuator_biasprm[:, 1:3] *= power; m.actuator_forcerange *= power
    d = mujoco.MjData(m)
    start = targets(params, 0, 0, 0, 0, (0, 0, 0), 0)
    d.qpos[7:] = np.clip(start + (rng.normal(0, 0.02, 10) if vary else 0), LOW, HIGH)
    mujoco.mj_forward(m, d)
    d.qpos[2] = max(0, -lowest(m, d)) + 0.001
    floor, skull = m.geom("floor").id, m.geom("skull").id; palm = m.geom("r_palm").id
    total = int(seconds / DT)
    old = start; before = np.zeros(3); plants, air = [0, 0], [0, 0]
    phase = walk = clear = one = slip = head_up = tq = 0.0; fell = arrived = False; when = seconds
    tilt = turning = 0.0; log = []; shakes = []; reach = []
    phase = float(rng.integers(2)) / 2
    for i in range(total):
        R = d.xmat[1].reshape(3, 3)
        noise = rng.normal(0, 0.01, 5) if vary else np.zeros(5)
        roll, pitch = math.atan2(R[2, 1], R[2, 2]), math.atan2(-R[2, 0], math.hypot(R[2, 1], R[2, 2]))
        yaw = math.atan2(R[1, 0], R[0, 0]); gyro = d.qvel[3:6].copy()
        heading = 0.0; far = 0.0
        if goal is not None:                      # steer by the direction to the goal
            way = goal - d.qpos[:2]; far = float(np.hypot(*way))
            if far < 0.10 and not arrived: arrived = True; when = i * DT
            if not arrived: heading = max(-0.8, min(0.8, (yaw - math.atan2(way[1], way[0]) + math.pi) % (2 * math.pi) - math.pi))
        if goal is not None and not arrived: turning = heading
        else: heading = turning * walk             # stopping: ease out of a turn, or he trips
        going = goal is not None and not arrived and i > 25
        walk = min(1.0, walk + DT / 0.8) if going else max(0.0, walk - DT / 0.8)
        if walk > 0: phase += pace(params) * DT
        new = targets(params, phase, walk, roll + noise[0], pitch + noise[1], (gyro + noise[2:] * 5).tolist(), heading)
        if shove and i % 50 == 40:
            a = rng.uniform(0, 2 * np.pi); d.qvel[:2] += shove * np.array([np.cos(a), np.sin(a)])
        d.ctrl[:] = old                           # orders arrive one decision (20 ms) late, as on real hardware
        mujoco.mj_step(m, d, SUB)
        tq = tq + np.abs(joint_torque(d)[:8])
        old = new
        touch, body = [False, False], False
        pos = d.contact.pos
        for c, (a, b) in enumerate(d.contact.geom[:d.ncon].tolist()):
            if floor != a and floor != b: continue
            g = a if b == floor else b
            if g not in hands: body = True; continue
            h = hands[g]
            if not touch[h]:
                touch[h] = True; v = np.zeros(6); mujoco.mj_objectVelocity(m, d, mujoco.mjtObj.mjOBJ_GEOM, g, v, 0)
                x, y, z = pos[c] - d.geom_xpos[g]
                slip += math.hypot(v[3] + v[1] * z - v[2] * y, v[4] + v[2] * x - v[0] * z) * DT
        for h in (0, 1):
            if touch[h]:
                if air[h] >= 3: plants[h] += 1     # a new plant only counts after 60 ms in the air
                air[h] = 0
            else: air[h] += 1
        now = d.qvel[3:6].copy(); shake = np.abs(now - before).mean() / DT; before = now
        tilt += math.degrees(abs(roll) + abs(pitch))
        if walk > 0.9: reach.append((d.geom_xpos[palm] - d.qpos[:3]) @ R[:, 0])
        if goal is None or walk > 0.5:             # wobble only counts while he does what he was asked
            shakes.append(shake); log.append((roll, pitch, gyro[2], d.qpos[2]))
        n = i + 1
        clear += not body; one += touch[0] != touch[1]
        head_up += d.geom_xpos[skull][2] > HEAD_UP and R[2, 2] > 0.9
        if watch: watch(m, d)
        if R[2, 2] < 0.5 or not np.isfinite(d.qpos).all():
            fell = True; break
    A = np.array(log[10:] if len(log) > 20 else log or [(0, 0, 0, 0)]); shakes = shakes or [0]
    full = 1.0 if goal is None else float(np.hypot(*goal))
    left = 0.0 if goal is None or arrived else float(np.hypot(*(goal - d.qpos[:2])))
    return dict(progress=(full - left) / full if goal is not None else 0.0, arrived=arrived, drift=float(np.hypot(*d.qpos[:2])), fell=fell,
                time=n * DT, when=when, head_up=float(head_up / total), clear=clear / n, one_hand=one / n, slip=float(slip), plants=plants,
                roll=float(np.degrees(A[:, 0].std())), pitch=float(np.degrees(A[:, 1].std())), twist=float(np.degrees(A[:, 2].std())),
                bob=float(100 * A[:, 3].std()), tilt=tilt / n, swing=float(np.std(reach) * 2.83) if len(reach) > 20 else 0.0,
                speed=(full - left - 0.1 * arrived) / max(0.3, when - 0.5) if goal is not None else 0.0, shake=float(np.mean(shakes)), torque=float((tq / n).max() / RATED))


def wobble(r):
    """0 is perfectly smooth. Degrees of sideways and forward rocking, twisting, centimetres of bobbing, and jitter."""
    return 0.10 * r["roll"] + 0.10 * r["pitch"] + 0.012 * r["twist"] + 0.15 * r["bob"] + 0.012 * r["shake"]


def score_hold(r, seconds, fall_cost=1.0):
    """Stage 1: head up in place, base off the floor, calm, back on balance after a shove."""
    s = r["head_up"] + r["clear"] * r["time"] / seconds - 0.5 * min(r["drift"], 1) - 0.5 * wobble(r) - 0.08 * r["tilt"]
    return float(s - max(0, r["torque"] - 0.8) - fall_cost * r["fell"])


def score_go(r, seconds, fall_cost=1.0):
    """Stage 2: get to the spot fast and stop there, body upright, big arm swings, hand after hand, without wobbling or skidding."""
    steps = min(1, min(r["plants"]) / max(1, r["when"]))
    s = 1.5 * np.clip(r["progress"], -1, 1) * (0.3 + 0.35 * r["clear"] + 0.35 * steps) + 0.5 * r["arrived"] + 0.5 * r["head_up"]
    s += 2.0 * min(max(r["speed"], 0) / FAST, 1) + 1.5 * min(r["swing"] / BIG, 1) * min(1, r["time"] / 3)
    s -= 0.08 * r["tilt"] + 0.5 * min(wobble(r), 5) + 0.8 * r["slip"] / r["time"]
    return float(s - max(0, r["torque"] - 0.8) - fall_cost * (2 - r["time"] / seconds) * r["fell"])
