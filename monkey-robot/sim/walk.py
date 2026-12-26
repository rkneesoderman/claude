"""One attempt at holding its head up or walking to a target: a repeating arm pattern, corrected by what the tilt sensor feels."""
import math
import mujoco
import numpy as np
from monkey import RATED, joint_torque, lowest, make_model

DT, SUB = 0.02, 8              # 50 decisions a second, 8 physics steps each
HEAD_UP = 0.185                # metres. Sitting, the head is at 0.17, so this needs a push-up on the hands
N = 27                         # how many numbers describe a walk
#            swing        out         elbow
CENTRE = np.r_[-29, 12, 45, np.zeros(12), 1.5, np.zeros(11)]      # a steady push-up, arms still
SCALE = np.r_[15, 8, 20, np.full(6, 12.0), np.full(6, 5.0), 0.4, np.full(11, 0.15)]


def targets(params, t, tilt, gyro, heading):
    """Where each motor should point (radians). The left arm copies the right arm half a cycle later."""
    v = CENTRE + SCALE * params
    mid, wave, k = np.radians(v[:3]), np.radians(v[3:15]).reshape(4, 3), v[16:27]
    f = np.clip(v[15], 0.5, 3.0)
    roll, pitch = tilt
    out = np.zeros(8)
    for side, lag, s in ((0, 0.0, -1), (3, np.pi, 1)):
        p = 2 * np.pi * f * t + lag
        q = mid + wave[0] * np.sin(p) + wave[1] * np.cos(p) + wave[2] * np.sin(2 * p) + wave[3] * np.cos(2 * p)
        q[0] += k[0] * pitch + k[1] * gyro[1] * 0.3 + s * k[8] * heading
        q[1] += s * (k[2] * roll + k[3] * gyro[0] * 0.3)
        q[2] += k[4] * pitch + k[5] * gyro[1] * 0.3 + s * (k[6] * roll + k[7] * gyro[0] * 0.3)
        out[side:side + 3] = q
    out[6] = np.clip(-k[9] * heading, -1, 1)
    out[7] = np.clip(k[10], -0.6, 0.6)
    return np.clip(out, LOW, HIGH)


LOW, HIGH = make_model().jnt_range[1:].T


def spot(seed):
    """A place to get to: 0.6 to 1.0 m away, up to 35 degrees to either side."""
    rng = np.random.default_rng(seed + 10**6)
    far, angle = rng.uniform(0.6, 1.0), np.radians(rng.uniform(-35, 35))
    return np.array([far * np.cos(angle), far * np.sin(angle)])


def rollout(params, grip, seconds=6.0, seed=0, watch=None, vary=True, goal=None):
    """grip is the hands' friction. Weight, grip, motor power, sensor noise and start pose vary with the seed.
    With no goal it should stay where it is. With a goal (x, y) the attempt ends when it gets within 10 cm."""
    rng = np.random.default_rng(seed)
    m = make_model(grip)
    if vary:
        m.geom_friction[[m.geom("r_fist").id, m.geom("l_fist").id], 0] *= rng.uniform(0.85, 1.15)
        k = rng.uniform(0.95, 1.10)
        m.body_mass *= k; m.body_inertia *= k
        power = rng.uniform(0.85, 1.0)        # a tired battery
        m.actuator_gainprm[:, 0] *= power; m.actuator_biasprm[:, 1:3] *= power; m.actuator_forcerange *= power
    d = mujoco.MjData(m)
    zero = np.zeros(3)
    d.qpos[7:] = np.clip(targets(params, 0, (0, 0), zero, 0) + rng.normal(0, 0.03, 8), LOW, HIGH)
    mujoco.mj_forward(m, d)
    d.qpos[2] = max(0, -min(lowest(d, "r_fist"), lowest(d, "l_fist"))) + 0.002
    fists = {m.geom("r_fist").id: 0, m.geom("l_fist").id: 1}
    floor = m.geom("floor").id
    old = d.qpos[7:].copy(); clear = one = slip = down = 0.0; plants = [0, 0]; was = [True, True]; air = [0, 0]
    tq = np.zeros(8); steps = 0; fell = False; heading = 0.0; head_up = height = 0.0; arrived = False; drift = 0.0
    for i in range(int(seconds / DT)):
        R = d.xmat[1].reshape(3, 3)
        noise = rng.normal(0, 0.01, 5) if vary else np.zeros(5)
        tilt = (np.arctan2(R[2, 1], R[2, 2]) + noise[0], np.arctan2(-R[2, 0], np.hypot(R[2, 1], R[2, 2])) + noise[1])
        gyro = d.qvel[3:6] + noise[2:] * 5
        heading = np.arctan2(R[1, 0], R[0, 0])
        if goal is not None:                      # steer by the direction to the goal
            way = goal - d.qpos[:2]
            heading = (heading - np.arctan2(way[1], way[0]) + np.pi) % (2 * np.pi) - np.pi
        new = targets(params, i * DT, tilt, gyro, heading)
        d.ctrl[:] = old                           # orders arrive one decision (20 ms) late, as on real hardware
        mujoco.mj_step(m, d, SUB)
        tq += np.abs(joint_torque(d))
        old = new
        touch, body, where = [False, False], False, [None, None]
        for n, (a, b) in enumerate(d.contact.geom[:d.ncon].tolist()):
            if floor != a and floor != b: continue
            g = a if b == floor else b
            if g in fists: touch[fists[g]] = True; where[fists[g]] = d.contact.pos[n]
            else: body = True
        for h, name in enumerate(("r_fist", "l_fist")):
            if touch[h]:
                v = np.zeros(6); mujoco.mj_objectVelocity(m, d, mujoco.mjtObj.mjOBJ_GEOM, m.geom(name).id, v, 0)
                x, y, z = where[h] - d.geom(name).xpos
                contact_v = v[3] + v[1] * z - v[2] * y, v[4] + v[2] * x - v[0] * z   # speed of the hand where it touches
                slip += math.hypot(*contact_v) * DT; down += DT
                if air[h] >= 2: plants[h] += 1     # a new plant only counts after 40 ms in the air
                air[h] = 0
            else: air[h] += 1
        clear += not body; one += touch[0] != touch[1]; steps += 1
        h = d.geom("skull").xpos[2]
        head_up += h > HEAD_UP and R[2, 2] > 0.9     # high and within about 25 degrees of upright
        height += np.clip((h - 0.15) / 0.07, 0, 1) * max(0, R[2, 2])
        drift = max(drift, float(np.hypot(*d.qpos[:2])))
        if watch: watch(m, d)
        if goal is not None and np.hypot(*(goal - d.qpos[:2])) < 0.10:
            arrived = True; break
        if R[2, 2] < 0.5 or not np.isfinite(d.qpos).all():
            fell = True; break
    T = seconds / DT
    left = 0.0 if goal is None else float(np.hypot(*(goal - d.qpos[:2])))
    full = 1.0 if goal is None else float(np.hypot(*goal))
    return dict(progress=(full - left) / full if goal is not None else 0.0, arrived=arrived, drift=drift, fell=fell,
                time=steps * DT, head_up=head_up / (steps if arrived else T), height=float(height / (steps if arrived else T)),
                turned=float(abs(heading)), clear=clear / steps, one_hand=one / steps, slip=float(slip), plants=plants,
                torque=float((tq / steps)[:6].max() / RATED))


def score_hold(r, seconds, fall_cost=1.0):
    """Stage 1: head up, as high as it can, without wandering off, turning, falling or straining."""
    s = r["head_up"] + 0.5 * r["height"] + 1.0 * r["clear"] * r["time"] / seconds
    s -= 2.0 * min(r["drift"], 1) + 0.3 * r["turned"] + 0.3 * r["slip"] / r["time"]
    return float(s - max(0, r["torque"] - 0.8) - fall_cost * r["fell"])


def score_go(r, seconds, fall_cost=1.0):
    """Stage 2: get to the spot, soon, head up, stepping hand after hand instead of dragging its belly or skidding."""
    steps = min(1, min(r["plants"]) / r["time"])     # one plant a second per hand earns full marks
    s = 2.0 * np.clip(r["progress"], -1, 1) * (0.15 + 0.6 * r["clear"] + 0.25 * steps)
    s += r["arrived"] * r["clear"] * (1.0 - 0.5 * r["time"] / seconds) + 0.8 * r["head_up"] + 0.2 * r["height"] + 0.8 * r["clear"] * r["time"] / seconds
    s -= 0.5 * r["slip"] / r["time"] / 0.15 * 0.3
    return float(s - max(0, r["torque"] - 0.8) - fall_cost * r["fell"])
