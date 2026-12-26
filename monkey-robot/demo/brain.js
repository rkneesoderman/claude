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
    this.crate = this.id('crate', 'mjOBJ_BODY'); this.k.tricks.climb = data.climb; this.box = null;
    this.setGrip('bare'); this.stand(); this.still = this.targets(0, 0, [0, 0, 0], 0);
  }
  id(name, kind = 'mjOBJ_GEOM') { return this.mj.mj_name2id(this.m, this.mj.mjtObj[kind].value, name) }
  setGrip(name) { this.grip = name; for (const h of this.hands) this.m.geom_friction[h * 3] = this.k.grip[name] }

  // up on his hands, where he is now
  stand(x = this.d.qpos[0], y = this.d.qpos[1], yaw = this.yaw || 0) {
    const { mj, m, d } = this;
    mj.mj_resetData(m, d);
    Object.assign(this, { goal: null, walk: 0, phase: 0, fell: false, rising: null, tries: 0, flat: 0, arrived: false, trick: null, next: null, rest: 0, drive: null, plan: null, turning: 0, yaw, far: 0 });
    const q = this.targets(0, 0, [0, 0, 0], 0);
    d.qpos.set([x, y, 0, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2), ...q]);
    mj.mj_forward(m, d);
    let low = 1; const R = d.geom_xmat, s = m.geom_size, BOX = mj.mjtGeom.mjGEOM_BOX.value;
    for (const h of this.hands) {
      const r = m.geom_type[h] === BOX ? Math.abs(R[h * 9 + 6]) * s[h * 3] + Math.abs(R[h * 9 + 7]) * s[h * 3 + 1] + Math.abs(R[h * 9 + 8]) * s[h * 3 + 2] : s[h * 3] + Math.abs(R[h * 9 + 8]) * s[h * 3 + 1];
      low = Math.min(low, d.geom_xpos[h * 3 + 2] - r);
    }
    this.putBox(); d.qpos[2] = this.ground(x, y) + Math.max(0, -low) + 0.001;
    mj.mj_forward(m, d);
    this.order = q;
  }
  // which side is on the floor
  get landed() { const r = this.d.xmat; return Math.abs(r[15]) >= Math.abs(r[16]) ? (r[15] < 0 ? 'front' : 'back') : (r[16] < 0 ? 'left' : 'right') }

  plant(ahead, out, height, pitch, spin) {
    const [s, o, e] = this.arm(ahead, out - this.k.shoulderY, -height), w = -(s + e) - .4 * pitch - .05 * spin;
    return [s, o, e, w, s, o, e, w];
  }
  // getting up, same as ../sim/getup.py: a few arm poses into a sit, then palms down and push. Null when it is over.
  rise(roll, pitch, gyro) {
    const { move, start, side } = this.rising, mix = (a, b, k) => a.map((x, i) => x + k * (b[i] - x)); let t = this.rising.t, prev = start;
    this.rising.t += DT;
    for (const { q, t: T } of move.keys.slice(0, side ? 2 : 9)) { if (t < T) { const k = t / T; return mix(prev, q, k * k * (3 - 2 * k)) } t -= T; prev = q }
    if (side) return t < .75 ? prev : null;           // from his side he only rolls over, then starts again
    const { ahead, out } = move, down = h => this.plant(ahead, out, h, pitch, gyro[1]), over = this.plant(ahead, out + .02, .045, 0, 0);
    if (t < .6) { const k = t / .6; return k < .6 ? mix(prev, over, k / .6) : mix(over, down(.085), (k - .6) / .4) } t -= .6;
    if (t < .7) return down(.085 + .065 * t / .7); t -= .7;
    if (t < .8) return mix(down(.15), this.targets(roll, pitch, gyro, 0).slice(0, 8), t / .8);
    return null;
  }

  walkTo(x, y) { this.goal = [x, y]; this.arrived = false; this.next = this.drive = this.plan = null }
  stop() { this.goal = this.next = this.drive = this.plan = null }
  // a box h metres high, its front `ahead` metres in front of him. No h: take it away.
  setBox(h, ahead = .4) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), r = ahead + .3;
    this.box = h ? { x: this.d.qpos[0] + c * r, y: this.d.qpos[1] + s * r, yaw: this.yaw, h } : null; this.plan = null; this.putBox();
  }
  putBox() {                                          // it is 10 cm tall and sunk into the floor, so only h shows
    const b = this.box || { x: 900, y: 0, yaw: 0, h: 0 };
    this.d.mocap_pos.set([b.x, b.y, b.h - .05]); this.d.mocap_quat.set([Math.cos(b.yaw / 2), 0, 0, Math.sin(b.yaw / 2)]);
  }
  // where a spot is, seen from the box: along is metres past its front, side is metres to the left of its middle
  onBox(x, y) { const b = this.box, c = Math.cos(b.yaw), s = Math.sin(b.yaw), u = x - b.x, v = y - b.y; return { along: c * u + s * v + .3, side: -s * u + c * v } }
  ground(x, y) { if (!this.box) return 0; const { along, side } = this.onBox(x, y); return along > 0 && along < .6 && Math.abs(side) < .3 ? this.box.h : 0 }
  get onTop() { return this.ground(this.d.qpos[0], this.d.qpos[1]) > 0 }
  // go and get on the box: to a spot in front, face it, creep up, jump
  climb() { if (!this.box || this.fell || this.onTop) return; this.stop(); this.arrived = false; this.plan = 'near' }
  approach() {
    const b = this.box, { along, side } = this.onBox(this.d.qpos[0], this.d.qpos[1]), off = Math.atan2(Math.sin(this.yaw - b.yaw), Math.cos(this.yaw - b.yaw));
    if (this.plan === 'near') {
      if (along < -.18 && along > -.6 && Math.abs(side) < .15) { this.goal = null; this.plan = 'face' }
      else if (!this.goal) {                          // from beside or behind the box he goes around its corner first
        const at = (a, s) => { const c = Math.cos(b.yaw), n = Math.sin(b.yaw); this.goal = [b.x + c * (a - .3) - n * s, b.y + n * (a - .3) + c * s] }, w = side < 0 ? -1 : 1;
        if (along < -.05) at(-.36, 0); else if (Math.abs(side) < .42) at(along > .3 ? .85 : along, w * .55); else at(-.25, w * .5);
      }
    }
    if (this.plan === 'face') { this.drive = { forward: false, left: off > 0 ? -1 : 1, straight: b.yaw }; if (Math.abs(off) < .12) { this.drive = null; this.plan = 'pause' } }
    if (this.plan === 'pause' && this.rest > .1) this.plan = Math.abs(off) < .25 ? 'creep' : 'face';
    if (this.plan === 'creep') {
      this.drive = { forward: true, left: 0, straight: b.yaw };
      if (along > -this.k.stopAt) { this.drive = null; this.plan = 'settle' }
    }
    if (this.plan === 'settle' && this.rest > .3) {
      if (along < -.09) this.plan = 'near'; else            // too far to jump, too near for a step: back off and come again
      { this.plan = 'up'; this.next = 'climb' }
    }
    if (this.plan === 'up' && !this.next && !this.trick && this.rest > .3) this.plan = this.onTop ? 'in' : 'near';
    if (this.plan === 'in') {                         // away from the edge
      const middle = along > .14 && along < .46 && Math.abs(side) < .16;
      if (middle) this.goal = this.drive = this.plan = null;
      else if (along <= .14 && Math.abs(side) < .16 && Math.abs(off) < .3) this.drive = { forward: true, left: 0, straight: b.yaw };
      else { this.drive = null; this.goal = [b.x, b.y] }
    }
  }
  // steer him: forward is true or false, left goes from -1 to 1. steer() lets go.
  steer(forward, left = 0) { this.drive = forward || left ? { forward, left, straight: this.yaw } : null; if (this.drive) { this.goal = this.next = this.plan = null; this.arrived = false } }
  // stop walking, then do a trick: hop, leap, wave or dance
  perform(name) { if (this.fell) return; this.goal = this.plan = this.drive = null; this.arrived = false; this.next = name }
  get doing() { return this.trick?.name || this.next || (this.plan && (this.plan === 'up' || this.plan === 'in' ? 'climb' : 'approach')) }
  get mode() { return this.goal || this.drive ? 'go' : 'hold' }

  // same as play() in ../sim/tricks.py: poses in order, balance reflexes on top. Null when it is over.
  play(roll, pitch, gyro) {
    let { t, start: prev, keys } = this.trick; this.trick.t += DT;
    for (const { q, t: T, reflex } of keys) {
      if (t < T) {
        const k = T < .15 ? t / T : (t / T) ** 2 * (3 - 2 * t / T), now = this.targets(roll, pitch, gyro, 0);
        return q.map((x, i) => clamp(prev[i] + k * (x - prev[i]) + reflex * (now[i] - this.still[i]), this.k.low[i], this.k.high[i]));
      }
      t -= T; prev = q;
    }
    return null;
  }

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
      const u = (this.phase + lag) % 1, long = w * v.step * (1 - this.k.corner * Math.min(1, Math.abs(heading) / .6) + s * this.k.pivot * clamp(v.steer * heading, -1, 1)); let x, up = 0;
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
    if (this.plan && !this.fell) this.approach();
    let heading = 0;
    if (this.goal && !this.fell) {
      const x = this.goal[0] - d.qpos[0], y = this.goal[1] - d.qpos[1], a = this.yaw - Math.atan2(y, x);
      this.far = Math.hypot(x, y); heading = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -this.k.turn, this.k.turn);
      if (this.far < .10) { this.arrived = true; this.goal = null; heading = 0 }
    }
    if (this.drive && !this.fell) {
      const { forward, left, straight } = this.drive, off = this.yaw - straight;      // with no turn asked for, he keeps the way he faced
      heading = left ? -left * (forward ? .3 : this.k.turn) : clamp(Math.atan2(Math.sin(off), Math.cos(off)), -this.k.turn, this.k.turn);
    }
    if (this.drive) heading = clamp(heading, this.turning - this.k.ease, this.turning + this.k.ease);      // no sudden changes
    if (this.goal || this.drive) this.turning = heading; else heading = this.turning * this.walk;      // stopping: ease out of a turn, or he trips
    const gyro = d.qvel.slice(3, 6), up = d.xmat[17];
    if (!this.fell && up < .5) { this.fell = true; this.flat = 0; this.rising = null; this.tries = 0; this.trick = this.next = this.drive = null; if (this.plan) { this.goal = null; this.plan = 'up' } }      // a climb goes on once he is up again
    if (this.fell) this.walk = 0; else {                             // walk goes from 0 (still) to 1 (full strides); small steps close to a box
      const want = (this.goal || this.drive) && !this.trick ? (this.plan === 'creep' || this.plan === 'in' ? this.k.creep : 1) : 0;
      this.walk += clamp(want - this.walk, -DT / .8, DT / .8); if (this.walk < 1e-6) this.walk = 0;
    }
    if (this.walk > 0) this.phase += this.v.pace * DT;
    let q = this.fell ? this.order : this.targets(roll, pitch, gyro, heading);
    this.rest = this.walk > 0 || this.trick || this.fell ? 0 : this.rest + DT;
    if (this.next && this.rest > .3) { this.trick = { name: this.next, t: 0, start: Array.from(this.order), keys: this.k.tricks[this.next] }; this.next = null }
    if (this.trick) q = this.play(roll, pitch, gyro) || (this.trick = null, this.targets(roll, pitch, gyro, 0));
    if (this.fell) {
      if (!this.rising && (this.flat += DT) > 1) {      // lie still for a second, feel which way he landed, then try
        const l = this.landed; this.tries++;
        this.rising = { t: 0, start: Array.from(this.order).slice(0, 8), move: this.k.getup[this.tries % 2 ? l : { left: 'right', right: 'left' }[l] || l], side: l === 'left' || l === 'right' };
      }
      if (this.rising) {
        const r = this.rise(roll, pitch, gyro);
        if (r) q = [...r.map((x, i) => clamp(x, this.k.low[i], this.k.high[i])), 0, 0];
        else { this.rising = null; this.flat = .5; if (up > .9 && d.geom_xpos[this.skull * 3 + 2] - this.ground(d.qpos[0], d.qpos[1]) > .2) { this.fell = false; this.phase = 0; q = this.targets(roll, pitch, gyro, 0) } }
      }
    }
    d.ctrl.set(this.order); this.order = q;
    for (let i = 0; i < SUB; i++) mj.mj_step(m, d);
  }
}
