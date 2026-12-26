// The monkey's body, physics and learned walk, with nothing about the page. Same rules as ../sim/walk.py.
const DT = 0.02, SUB = 8, TAU = Math.PI * 2;        // 50 decisions a second
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Monkey {
  constructor(mj, data) {
    this.mj = mj; this.k = data;
    this.v = Object.fromEntries(data.names.map((n, i) => [n, data.walk[i]]));
    this.m = mj.MjModel.from_xml_string(data.xml);
    this.d = new mj.MjData(this.m);
    this.hands = ['r', 'l'].flatMap(s => ['palm', 'index', 'middle', 'thumb'].map(g => this.id(`${s}_${g}`)));
    this.skull = this.id('skull');
    this.setGrip('bare'); this.stand();
  }
  id(name, kind = 'mjOBJ_GEOM') { return this.mj.mj_name2id(this.m, this.mj.mjtObj[kind].value, name) }
  setGrip(name) { this.grip = name; for (const h of this.hands) this.m.geom_friction[h * 3] = this.k.grip[name] }

  // up on his hands, where he is now
  stand(x = this.d.qpos[0], y = this.d.qpos[1], yaw = this.yaw || 0) {
    const { mj, m, d } = this;
    mj.mj_resetData(m, d);
    Object.assign(this, { goal: null, walk: 0, phase: 0, fell: false, arrived: false, yaw, far: 0 });
    const q = this.targets(0, 0, [0, 0, 0], 0);
    d.qpos.set([x, y, 0, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2), ...q]);
    mj.mj_forward(m, d);
    let low = 1; const R = d.geom_xmat, s = m.geom_size, BOX = mj.mjtGeom.mjGEOM_BOX.value;
    for (const h of this.hands) {
      const r = m.geom_type[h] === BOX ? Math.abs(R[h * 9 + 6]) * s[h * 3] + Math.abs(R[h * 9 + 7]) * s[h * 3 + 1] + Math.abs(R[h * 9 + 8]) * s[h * 3 + 2] : s[h * 3] + Math.abs(R[h * 9 + 8]) * s[h * 3 + 1];
      low = Math.min(low, d.geom_xpos[h * 3 + 2] - r);
    }
    d.qpos[2] = Math.max(0, -low) + 0.001;
    mj.mj_forward(m, d);
    this.order = q;
  }
  walkTo(x, y) { this.goal = [x, y]; this.arrived = false }
  stop() { this.goal = null }
  get mode() { return this.goal ? 'go' : 'hold' }

  // shove: forward and left are speeds in m/s, relative to the way he faces
  push(forward, left) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.d.qvel[0] += c * forward - s * left; this.d.qvel[1] += s * forward + c * left;
  }

  arm(x, y, z) {
    const { upper: U, fore: F } = this.k, far = Math.min(Math.hypot(x, y, z), U + F - 1e-4);
    const elbow = Math.acos(clamp((far * far - U * U - F * F) / (2 * U * F), -1, 1)), down = U + F * Math.cos(elbow), out = Math.asin(clamp(y / down, -1, 1));
    return [Math.atan2(x, -z) - Math.atan2(F * Math.sin(elbow), down * Math.cos(out)), out, elbow];
  }
  targets(roll, pitch, [wx, wy], heading) {
    const v = this.v, w = this.walk, lean = pitch - v.lean, out = [];
    const side = w * v.sway * Math.cos(TAU * (this.phase - v.hold / 2) + v.sway_when);
    for (const [lag, s] of [[0, -1], [.5, 1]]) {
      const u = (this.phase + lag) % 1, long = w * v.step * (1 + s * clamp(v.steer * heading, -1, 1)); let x, up = 0;
      if (u < v.hold) x = long * (.5 - u / v.hold);
      else {
        const q = (u - v.hold) / (1 - v.hold);
        x = long * (-.5 + 3 * q * q - 2 * q ** 3) - long * (1 - v.hold) / v.hold * (q - 3 * q * q + 2 * q ** 3);
        up = w * v.lift * Math.sin(Math.PI * q) ** 2;
      }
      x += v.ahead + v.reach_tilt * .1 * lean + v.reach_spin * .1 * wy;
      const y = v.width - this.k.shoulderY + s * side - v.side_tilt * .1 * s * roll - v.side_spin * .1 * s * wx - (up ? v.catch * s * wx : 0);
      const [swing, spread, elbow] = this.arm(x, y, -v.height + up + s * (v.push_tilt * roll + v.push_spin * wx));
      out.push(swing, spread, elbow, -(swing + elbow) - pitch * v.wrist_tilt - wy * v.wrist_spin + v.lean);
    }
    out.push(clamp(-.8 * heading, -1, 1), v.nod);
    return out.map((x, i) => clamp(x, this.k.low[i], this.k.high[i]));
  }

  // one decision: feel, decide, move for 20 ms
  step() {
    const { mj, m, d } = this, R = d.xmat.slice(9, 18), roll = Math.atan2(R[7], R[8]), pitch = Math.atan2(-R[6], Math.hypot(R[7], R[8]));
    this.yaw = Math.atan2(R[3], R[0]);
    let heading = 0;
    if (this.goal && !this.fell) {
      const x = this.goal[0] - d.qpos[0], y = this.goal[1] - d.qpos[1], a = this.yaw - Math.atan2(y, x);
      this.far = Math.hypot(x, y); heading = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -this.k.turn, this.k.turn);
      if (this.far < .10) { this.arrived = true; this.goal = null; heading = 0 }
    }
    this.walk = clamp(this.walk + (this.goal ? DT : -DT) / .8, 0, 1);
    if (this.walk > 0) this.phase += this.v.pace * DT;
    const q = this.fell ? this.order : this.targets(roll, pitch, d.qvel.slice(3, 6), heading);   // he has not learned to get up, so he just lies there
    d.ctrl.set(this.order); this.order = q;
    for (let i = 0; i < SUB; i++) mj.mj_step(m, d);
    if (d.xmat[17] < .5) this.fell = true;
  }
}
