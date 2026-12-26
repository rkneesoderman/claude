// The monkey's body, physics and learned moves, with nothing about the page. Same rules as ../sim/walk.py.
const DT = 0.02, SUB = 8;                           // 50 decisions a second
export const TURN = { pads: 0.1, bare: 0.6 };      // radians. Sharper turns make it fall: pads grip too well to pivot on
const FADE_IN = 1, FADE_OUT = 3;                    // seconds to start and stop walking; quicker ones made it fall
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Monkey {
  constructor(mj, data) {
    this.mj = mj; this.k = data;
    this.m = mj.MjModel.from_xml_string(data.xml);
    this.d = new mj.MjData(this.m);
    this.hands = ['r_fist', 'l_fist'].map(n => this.id(n));
    this.skull = this.id('skull');
    this.setGrip('pads'); this.stand();
  }
  id(name) { return this.mj.mj_name2id(this.m, this.mj.mjtObj.mjOBJ_GEOM.value, name) }
  setGrip(name) { this.grip = name; for (const h of this.hands) this.m.geom_friction[h * 3] = this.k.grip[name] }

  // up on its hands, where it is now
  stand(x = this.d.qpos[0], y = this.d.qpos[1], yaw = this.yaw || 0) {
    const { mj, m, d } = this;
    mj.mj_resetData(m, d);
    this.mode = 'hold'; this.goal = null; this.t = 0; this.walk = 0; this.fell = false; this.arrived = false;
    const q = this.targets(this.k.walks[this.grip].hold, 0, 0, 0, [0, 0, 0], 0);
    d.qpos.set([x, y, 0, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2), ...q]);
    mj.mj_forward(m, d);
    let low = 1;
    for (const h of this.hands) {
      const R = d.geom_xmat, s = m.geom_size; let r = 0;
      for (let a = 0; a < 3; a++) r += (s[h * 3 + a] * R[h * 9 + 6 + a]) ** 2;
      low = Math.min(low, d.geom_xpos[h * 3 + 2] - Math.sqrt(r));
    }
    d.qpos[2] = Math.max(0, -low) + 0.002;
    mj.mj_forward(m, d);
    this.order = q; this.last = q; this.yaw = yaw;
  }
  walkTo(x, y) { this.goal = [x, y]; this.arrived = false; this.change('go') }
  stop() { this.goal = null; this.change('hold') }
  // Starting and stopping were never practised, so it fades between the two skills while its arms keep swinging.
  change(mode) { if (mode === this.mode) return; this.mode = mode; if (mode === "go" && this.walk === 0) this.t = 0 }

  // shove: forward and left are speeds in m/s, relative to the way it faces
  push(forward, left) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.d.qvel[0] += c * forward - s * left; this.d.qvel[1] += s * forward + c * left;
  }

  targets(p, t, roll, pitch, gyro, heading) {
    const { centre, scale, low, high } = this.k, rad = Math.PI / 180, v = p.map((x, i) => centre[i] + scale[i] * x), k = v.slice(16);
    const f = clamp(v[15], 0.5, 3), out = Array(8).fill(0);
    for (const [side, lag, s] of [[0, 0, -1], [3, Math.PI, 1]]) {
      const a = 2 * Math.PI * f * t + lag, q = [0, 1, 2].map(i => rad * (v[i] + v[3 + i] * Math.sin(a) + v[6 + i] * Math.cos(a) + v[9 + i] * Math.sin(2 * a) + v[12 + i] * Math.cos(2 * a)));
      q[0] += k[0] * pitch + k[1] * gyro[1] * 0.3 + s * k[8] * heading;
      q[1] += s * (k[2] * roll + k[3] * gyro[0] * 0.3);
      q[2] += k[4] * pitch + k[5] * gyro[1] * 0.3 + s * (k[6] * roll + k[7] * gyro[0] * 0.3);
      for (let i = 0; i < 3; i++) out[side + i] = q[i];
    }
    out[6] = clamp(-k[9] * heading, -1, 1); out[7] = clamp(k[10], -0.6, 0.6);
    return out.map((x, i) => clamp(x, low[i], high[i]));
  }

  // one decision: feel, decide, move for 20 ms
  step() {
    const { mj, m, d } = this, R = d.xmat.slice(9, 18), vel = d.qvel;
    const roll = Math.atan2(R[7], R[8]), pitch = Math.atan2(-R[6], Math.hypot(R[7], R[8]));
    this.yaw = Math.atan2(R[3], R[0]);
    const gyro = [vel[3], vel[4], vel[5]];
    let heading = 0;
    if (this.goal) {
      const x = this.goal[0] - d.qpos[0], y = this.goal[1] - d.qpos[1];
      this.far = Math.hypot(x, y); heading = clamp(wrap(this.yaw - Math.atan2(y, x)), -TURN[this.grip], TURN[this.grip]);
      if (this.far < 0.10 && !this.fell) { this.arrived = true; this.stop(); heading = 0 }
    }
    // walk goes from 0 (holding still) to 1 (walking)
    this.walk = this.mode === 'go' ? Math.min(1, this.walk + DT / FADE_IN) : Math.max(0, this.walk - DT / FADE_OUT);
    const skill = this.k.walks[this.grip], go = this.targets(skill.go, this.t, roll, pitch, gyro, heading);
    const hold = this.targets(skill.hold, this.t, roll, pitch, gyro, 0);
    let q = hold.map((x, i) => x + this.walk * (go[i] - x));
    if (this.fell) q = this.last;                    // it has not learned to get up, so it just lies there
    d.ctrl.set(this.order); this.order = q; this.last = q;
    for (let i = 0; i < SUB; i++) mj.mj_step(m, d);
    this.t += DT;
    if (d.xmat[17] < 0.5) this.fell = true;
  }
  get headUp() { return this.d.geom_xpos[this.skull * 3 + 2] > 0.185 && this.d.xmat[17] > 0.9 }
}
