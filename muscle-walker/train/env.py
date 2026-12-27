"""Many copies of the body practising at once: commands, senses and rewards."""
import mujoco
import numpy as np
from mujoco import rollout
from body import *

CDT = DT * SUB
JUMP_T = 1.25                            # seconds: crouch, push off, fly, land
NOBS = 97


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def freq(v):                             # strides per second at walking speed v
    return .55 + .28 * v


def gait(phi, v):
    """Reference joint angles for one leg and its opposite arm; phi 0 = heel strike. Rough human averages."""
    s = np.clip(v / 1.2, .35, 1.9)
    b = lambda c, w: np.exp(-(((phi - c + .5) % 1 - .5) / w) ** 2)
    hip = .14 + .38 * s ** .8 * np.cos(2 * np.pi * (phi + .04))
    knee = .14 + .16 * s * b(.14, .09) + (.62 + .42 * np.minimum(s, 1.6)) * b(.73, .13)
    ankle = .04 + .12 * b(.42, .14) - .30 * np.minimum(s, 1.4) * b(.63, .08) + .08 * b(.85, .1)
    return hip, knee, ankle


def reference(phase, v, moving, jump):
    """Pose to imitate, for each body. jump < 0 means not jumping."""
    n = len(phase)
    q = np.repeat(STAND[None], n, 0)
    w = moving[:, None]
    g = q.copy()
    for s, off in (("R", 0.), ("L", .5)):
        phi = (phase + off) % 1
        h, k, a = gait(phi, v)
        g[:, J[s + "hip_pitch"]], g[:, J[s + "knee"]], g[:, J[s + "ankle_pitch"]] = h, k, a
        g[:, J[s + "shoulder_pitch"]] = -.05 - .32 * np.clip(v / 1.2, .3, 2) * np.cos(2 * np.pi * phi)
        g[:, J[s + "elbow"]] = .3 + .45 * np.clip(v - .8, 0, 2)
    g[:, J["trunk_pitch"]] = .03 + .05 * np.clip(v - 1, 0, 2)
    q = q + w * (g - q)
    on = jump >= 0
    if on.any():
        t = jump
        crouch = np.where(t < .32, smooth(t / .32), np.where(t < .5, 1 - smooth((t - .32) / .16), np.where(t < .9, 0, .55 * smooth((t - .9) / .12) * (1 - smooth((t - 1.02) / .23)))))
        air = np.where((t > .48) & (t < .92), np.sin(np.pi * np.clip((t - .48) / .44, 0, 1)), 0)
        p = np.repeat(STAND[None], n, 0)
        for s in "RL":
            p[:, J[s + "hip_pitch"]] = .12 + 1.0 * crouch + .55 * air
            p[:, J[s + "knee"]] = .15 + 1.35 * crouch + .85 * air
            p[:, J[s + "ankle_pitch"]] = .06 + .38 * crouch - .35 * air
            p[:, J[s + "shoulder_pitch"]] = -.9 * crouch + 1.3 * air
        p[:, J["trunk_pitch"]] = .05 + .3 * crouch
        q[on] = p[on]
    return q


def jump_height(t):
    """Wanted hip height change during a jump."""
    g, t0, t1 = 9.81, .5, .9
    fly = np.where((t > t0) & (t < t1), .5 * g * (t - t0) * (t1 - t), 0)
    down = np.where(t < .32, -.24 * smooth(t / .32), np.where(t < t0, -.24 * (1 - smooth((t - .32) / .18)), np.where(t < t1, 0, -.14 * smooth((t - .9) / .12) * (1 - smooth((t - 1.02) / .23)))))
    return down + fly


def quat_mat(q):
    w, x, y, z = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
                     2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
                     2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1).reshape(-1, 3, 3)


SCAN = [(x, y) for x in (0., .2, .4, .65) for y in (-.1, .1)]
wrap = lambda a: (a + np.pi) % (2 * np.pi) - np.pi


NB = 14
SPEC = int(mujoco.mjtState.mjSTATE_CTRL) | int(mujoco.mjtState.mjSTATE_XFRC_APPLIED)


class Env:
    def __init__(self, n, seed=0, rough=.3, threads=4):
        self.n, self.r = n, np.random.default_rng(seed)
        flat = mujoco.MjModel.from_xml_string(xml(practice=True))
        assert flat.nbody == NB
        self.maps = [terrain(l, i) for i, l in enumerate((.25, .5, .75, 1., 1., 1.25))]
        rough_models = [mujoco.MjModel.from_xml_string(xml("rough", (h, 8.), True)) for h in self.maps]
        self.map = np.full(n, -1)
        k = int(n * rough)
        if k:
            self.map[-k:] = np.arange(k) % len(self.maps)
        self.models = [flat if i < 0 else rough_models[i] for i in self.map]
        self.hs = np.stack(self.maps)
        self.data = [mujoco.MjData(flat) for _ in range(threads)]
        self.ro = rollout.Rollout(nthread=threads)
        self.state = np.zeros((n, 60))
        self.sens = np.zeros((n, 23))
        self.help = 1.                   # harness strength, faded out as it learns
        self.tight = 0.                  # how strictly the stride is judged
        self.vmax, self.hard = 1.4, 0.   # raised as practice goes on
        for a in "phase v vgoal yaw yawgoal jump t next push lag air stray since".split():
            setattr(self, a, np.zeros(n))
        self.jump[:] = -1
        self.act = np.zeros((n, NJ))
        self.reset(np.ones(n, bool))

    def height(self, x, y, idx=None):
        mp = self.map if idx is None else self.map[idx]
        shape = x.shape
        if x.ndim == 2:
            mp = np.repeat(mp[:, None], x.shape[1], 1)
        out = np.zeros(shape)
        k = mp >= 0
        if k.any():
            n = self.hs.shape[1]
            fx, fy = [np.clip((c[k] + 8) / 16 * (n - 1), 0, n - 1.001) for c in (x, y)]
            i, j = fx.astype(int), fy.astype(int)
            a, b = fx - i, fy - j
            m = mp[k]
            H = self.hs
            out[k] = (H[m, j, i] * (1 - a) + H[m, j, i + 1] * a) * (1 - b) + (H[m, j + 1, i] * (1 - a) + H[m, j + 1, i + 1] * a) * b
        return out

    def new_command(self, k):
        n = k.sum()
        r = self.r
        rough = self.map[k] >= 0
        top = np.where(rough, min(self.vmax, 1.4), self.vmax)
        v = r.uniform(.3, 1, n) * top
        self.vgoal[k] = np.where(r.random(n) < .2, 0, v)
        self.yawgoal[k] = self.yaw[k] + np.where(r.random(n) < .5, 0, r.uniform(-1.8, 1.8, n))
        self.next[k] = self.t[k] + r.uniform(2, 5, n)

    def reset(self, k):
        n = k.sum()
        if not n:
            return
        r = self.r
        self.t[k] = 0
        self.yaw[k] = r.uniform(-np.pi, np.pi, n)
        self.new_command(k)
        self.yawgoal[k] = self.yaw[k]
        self.v[k] = self.vgoal[k] * (r.random(n) < .8)
        self.phase[k] = r.random(n)
        self.jump[k] = np.where((r.random(n) < .2) & (self.v[k] < 1.2) & (self.map[k] < 0), r.uniform(0, .95, n), -1)
        self.push[k] = r.uniform(1, 5, n)
        self.act[k] = 0
        self.lag[k] = self.stray[k] = 0
        self.air[k] = np.where(self.jump[k] > .5, 9, 0)
        mov = (self.v[k] > .1) * 1.
        q = reference(self.phase[k], self.v[k], mov, self.jump[k]) + r.normal(0, .04, (n, NJ))
        q[:, [J["Rknee"], J["Lknee"]]] = np.maximum(q[:, [J["Rknee"], J["Lknee"]]], .02)
        xy = r.uniform(-5, 5, (n, 2))
        s = np.zeros((n, 60))
        s[:, 1:3] = xy
        # Put the lower foot on the ground.
        low = -9 * np.ones(n)
        for c in "RL":
            h, kn, a = q[:, J[c + "hip_pitch"]], q[:, J[c + "knee"]], q[:, J[c + "ankle_pitch"]]
            leg = .43 * np.cos(h) + .42 * np.cos(h - kn)
            f = h - kn + a
            low = np.maximum(low, leg + .075 * np.cos(f) + np.maximum(-.16 * np.sin(f), .05 * np.sin(f)) * 1.)
        ground = np.max([self.height(xy[:, 0] + dx, xy[:, 1] + dy, k) for dx in (-.2, 0, .2) for dy in (-.1, .1)], 0)
        s[:, 3] = low + ground + .005
        yaw0 = self.yaw[k] + r.normal(0, .1, n)
        s[:, 4], s[:, 7] = np.cos(yaw0 / 2), np.sin(yaw0 / 2)
        s[:, 8:31] = q
        s[:, 31], s[:, 32] = self.v[k] * np.cos(yaw0), self.v[k] * np.sin(yaw0)
        d = .01
        jn = np.where(self.jump[k] >= 0, self.jump[k] + d, -1)
        s[:, 37:60] = np.where((self.v[k] > .1) | (self.jump[k] >= 0), 1., 0.)[:, None] * \
            (reference(self.phase[k] + d * freq(self.v[k]), self.v[k], mov, jn) - reference(self.phase[k], self.v[k], mov, self.jump[k])) / d
        fly = (self.jump[k] > .5) & (self.jump[k] < .9)   # some tries begin in mid-air
        s[fly, 3] += jump_height(self.jump[k])[fly]
        s[:, 33] = np.where(fly, 9.81 * (.7 - self.jump[k]), 0)
        self.state[k] = s
        self.sens[k] = 0
        self.sens[k, 0:2] = 300

    def observe(self):
        s, n = self.state, self.n
        R = quat_mat(s[:, 4:8])
        yaw = np.arctan2(R[:, 1, 0], R[:, 0, 0])
        c, sn = np.cos(yaw), np.sin(yaw)
        v = s[:, 31:34]
        self.vloc = np.stack([c * v[:, 0] + sn * v[:, 1], -sn * v[:, 0] + c * v[:, 1], v[:, 2]], 1)
        self.R, self.realyaw = R, yaw
        sx, sy = np.array(SCAN).T
        X = s[:, 1:2] + c[:, None] * sx - sn[:, None] * sy
        Y = s[:, 2:3] + sn[:, None] * sx + c[:, None] * sy
        hs = self.height(X, Y)
        base = hs[:, :2].mean(1)
        self.high = s[:, 3] - base
        err = wrap(self.yaw - yaw)
        self.err = err
        mov = (self.v > .1) * 1.
        ph = 2 * np.pi * self.phase
        on = (self.jump >= 0) * 1.
        jp = np.clip(self.jump, 0, None) / JUMP_T * 2 * np.pi
        return np.concatenate([
            R[:, 2, :], (self.high - .9)[:, None], self.vloc, s[:, 34:37] * .3,
            s[:, 8:31] - STAND, s[:, 37:60] * .1, (self.sens[:, :2] > 5) * 1.,
            np.stack([np.sin(ph) * mov, np.cos(ph) * mov, self.v, np.sin(err), np.cos(err), on, np.sin(jp) * on, np.cos(jp) * on], 1),
            hs - base[:, None], self.act], 1).astype(np.float32)

    def step(self, act):
        """Move every body one brain step. Returns senses, reward, fell, timed out, and senses before any reset."""
        act = np.clip(act, -4, 4)
        r = self.r
        # commands glide toward their goals
        self.v += np.clip(self.vgoal - self.v, -1.5 * CDT, 1.5 * CDT)
        self.yaw += np.clip(self.yawgoal - self.yaw, -1.5 * CDT, 1.5 * CDT)
        mov = self.v > .1
        self.phase = np.where(mov, (self.phase + CDT * freq(self.v)) % 1, 0)
        self.jump = np.where(self.jump >= 0, self.jump + CDT, -1)
        self.jump[self.jump > JUMP_T] = -1
        start = (self.jump < 0) & (self.v < 1.3) & (self.map < 0) & (r.random(self.n) < .006)
        self.jump[start] = 0
        # shoves
        k = self.t > self.push
        if k.any():
            m = k.sum()
            a = r.uniform(0, 2 * np.pi, m)
            p = r.uniform(0, .3 + .5 * self.hard, m)
            self.state[k, 31] += p * np.cos(a)
            self.state[k, 32] += p * np.sin(a)
            self.push[k] = self.t[k] + r.uniform(1.5, 5, m)
        target = (STAND + SCALE * act) @ ARMS.T
        ctl = np.zeros((self.n, NM + 6 * NB))
        ctl[:, :NM] = target
        if self.help > 0:                # a harness on the hips: holds upright and tows gently
            vw, wl = self.state[:, 31:34], self.state[:, 34:37]
            ww = np.einsum("nij,nj->ni", self.R, wl)
            tilt = np.cross(self.R[:, :, 2], [0, 0, 1.])
            want = self.v[:, None] * np.stack([np.cos(self.yaw), np.sin(self.yaw)], 1)
            ctl[:, NM + 6:NM + 8] = self.help * 250 * np.clip(want - vw[:, :2], -1, 1)
            ctl[:, NM + 9:NM + 12] = self.help * (700 * tilt - 70 * ww * [1, 1, .3])
            ctl[:, NM + 11] += self.help * 60 * self.err
        st, se = self.ro.rollout(self.models, self.data, self.state, np.repeat(ctl[:, None], SUB, 1), control_spec=SPEC)
        self.state, self.sens = st[:, -1].copy(), se[:, -1].copy()
        self.state[:, 0] = 0
        old = self.act
        self.act = act
        self.t += CDT
        obs = self.observe()
        rew, parts = self.reward(act, old, mov)
        s = self.state
        inj = self.jump >= 0
        self.lag += (np.hypot(self.vloc[:, 0] - self.v, self.vloc[:, 1]) - self.lag) * CDT / .5
        slow = self.lag > .3 + .3 * self.v    # not doing what was asked counts as failing
        off = (self.jump > .45) & (self.sens[:, :2] < 5).all(1)
        self.air = np.where(self.jump < 0, 0, self.air + off)
        flop = (self.jump > .74) & (self.air < 2)   # told to jump, stayed on the ground
        # legs far from the stride asked for: also a fail, otherwise it settles for a shuffle
        legs = [J[c + j] for c in "RL" for j in ("hip_pitch", "knee")]
        ref = reference(self.phase, self.v, mov * 1., self.jump)
        self.since = np.where(self.jump >= 0, 0, self.since + CDT)
        self.stray += (((self.state[:, 8:31] - ref)[:, legs] ** 2).sum(1) - self.stray) * CDT / .5
        far_off = (self.stray > np.where(self.map >= 0, .36, .26) - .12 * self.tight) & (self.jump < 0) & (self.since > .8)
        down = (self.R[:, 2, 2] < .55) | (self.high < np.where(self.jump >= 0, .42, .6)) | (self.sens[:, 10] < .4) | ~np.isfinite(self.state).all(1)
        fell = slow | flop | far_off | down
        self.why = dict(slow=slow, flop=flop, far_off=far_off, down=down)
        rew = np.where(fell, 0, rew)
        far = (self.map >= 0) & (np.abs(s[:, 1:3]).max(1) > 7)
        out = ((self.t > 12) | far) & ~fell
        self.last = np.nan_to_num(obs)
        done = fell | out
        k = (self.t > self.next) & ~done
        if k.any():
            self.new_command(k)
        if done.any():
            self.reset(done)
            obs = self.observe()
        return np.nan_to_num(obs), np.nan_to_num(rew).astype(np.float32), fell, out, parts

    def reward(self, act, old, mov):
        s, se = self.state, self.sens
        inj = self.jump >= 0
        q, qd = s[:, 8:31], s[:, 37:60]
        ref = reference(self.phase, self.v, mov * 1., self.jump)
        w = np.ones(NJ)
        w[[J["trunk_roll"], J["trunk_yaw"], J["neck_roll"], J["neck_pitch"]]] = 1.5
        w[[J["Rhip_yaw"], J["Lhip_yaw"], J["Rhip_roll"], J["Lhip_roll"]]] = 2
        for c in "RL":
            w[[J[c + a] for a in ARM]] = .4
            w[[J[c + 'hip_pitch'], J[c + 'knee']]] = 2
        err2 = (w * (q - ref) ** 2).sum(1)
        pose = .5 * np.exp(-3 * err2) + .5 * np.exp(-.8 * err2)
        vx, vy = self.vloc[:, 0] - self.v, self.vloc[:, 1]
        e2 = vx ** 2 + vy ** 2
        vel = .5 * np.exp(-e2 / (.05 + .04 * self.v ** 2)) + .5 * np.exp(-e2 / .5)
        head = np.exp(-4 * self.err ** 2)
        touch = se[:, :2] > 5
        stance = np.clip(.66 - .12 * self.v, .36, .62)
        feet = np.zeros(self.n)
        for i, off in enumerate((0, .5)):
            phi = (self.phase + off) % 1
            want = phi < stance
            edge = np.minimum(np.abs(phi - stance), np.minimum(phi, 1 - phi)) < .05
            feet += .5 * (edge | (touch[:, i] == want))
        feet = np.where(mov, feet, touch.mean(1))
        fly = (self.jump > .53) & (self.jump < .87)
        jt = self.jump
        feet = np.where(inj, np.where(fly, ~touch[:, 0] & ~touch[:, 1], np.where((jt < .45) | (jt > .95), touch.mean(1), 1)), feet)
        hz = np.exp(-60 * (self.high - (.905 + jump_height(np.maximum(jt, 0)))) ** 2)
        hw = np.exp(-25 * (self.high - .9) ** 2)
        up = np.exp(-6 * (1 - se[:, 22])) * np.where(inj, 1, 1)
        gaze = np.exp(-10 * (1 - se[:, 10]))
        F = lambda i: se[:, 14 + 3 * i:16 + 3 * i]
        slip = sum((F(i) ** 2).sum(1) * touch[:, i] for i in (0, 1))
        yc, ys = np.cos(self.realyaw), np.sin(self.realyaw)
        gap = -ys * (se[:, 5] - se[:, 2]) + yc * (se[:, 6] - se[:, 3])
        cross = np.clip(.12 - gap, 0, .2)
        cost = .012 * ((act - old) ** 2).sum(1) / 4 + .0004 * np.clip((qd ** 2).sum(1), 0, 400) + .06 * np.clip(slip, 0, 2) \
            + 1.2 * cross + .02 * np.clip((s[:, 34:36] ** 2).sum(1), 0, 10) + .0015 * (act ** 2).sum(1)
        walk = .37 * pose + .20 * vel + .07 * head + .18 * feet + .05 * hw + .06 * up + .07 * gaze
        jmp = .22 * pose + .10 * vel + .06 * head + .20 * feet + .30 * hz + .05 * up + .07 * gaze
        return np.maximum(np.where(inj, jmp, walk) - cost, 0), dict(pose=pose, vel=vel, feet=feet, gaze=gaze, hz=hz[inj], cost=cost)


# Mirror image of the senses, so practice on one side also teaches the other.
def _mirror():
    idx, sg = [], []
    def add(i, s):
        base = len(idx)
        idx.extend(base + np.asarray(i)); sg.extend(s)
    add([0, 1, 2], [1, -1, 1]); add([0], [1]); add([0, 1, 2], [1, -1, 1]); add([0, 1, 2], [-1, 1, -1])
    add(MIRROR, MIRROR_SIGN); add(MIRROR, MIRROR_SIGN); add([1, 0], [1, 1])
    add(range(8), [-1, -1, 1, -1, 1, 1, 1, 1]); add([1, 0, 3, 2, 5, 4, 7, 6], [1] * 8); add(MIRROR, MIRROR_SIGN)
    return np.array(idx), np.array(sg, np.float32)
OBS_MIRROR, OBS_SIGN = _mirror()
assert len(OBS_MIRROR) == NOBS
