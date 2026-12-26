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
    this.thing = null; this.goals = [];
    this.setGrip('bare'); this.stand(); this.still = this.targets(0, 0, [0, 0, 0], 0);
  }
  id(name, kind = 'mjOBJ_GEOM') { return this.mj.mj_name2id(this.m, this.mj.mjtObj[kind].value, name) }
  setGrip(name) { this.grip = name; for (const h of this.hands) this.m.geom_friction[h * 3] = this.k.grip[name] }

  // up on his hands, where he is now
  stand(x = this.d.qpos[0], y = this.d.qpos[1], yaw = this.yaw || 0) {
    const { mj, m, d } = this;
    mj.mj_resetData(m, d);
    Object.assign(this, { goal: null, goals: [], final: null, calm: 0, brake: false, face: null, edge: null, walk: 0, phase: 0, fell: false, rising: null, tries: 0, flat: 0, arrived: false, trick: null, next: null, rest: 0, drive: null, turning: 0, yaw, far: 0 });
    const q = this.targets(0, 0, [0, 0, 0], 0);
    d.qpos.set([x, y, 0, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2), ...q]);
    mj.mj_forward(m, d);
    let low = 1; const R = d.geom_xmat, s = m.geom_size, BOX = mj.mjtGeom.mjGEOM_BOX.value;
    for (const h of this.hands) {
      const r = m.geom_type[h] === BOX ? Math.abs(R[h * 9 + 6]) * s[h * 3] + Math.abs(R[h * 9 + 7]) * s[h * 3 + 1] + Math.abs(R[h * 9 + 8]) * s[h * 3 + 2] : s[h * 3] + Math.abs(R[h * 9 + 8]) * s[h * 3 + 1];
      low = Math.min(low, d.geom_xpos[h * 3 + 2] - r);
    }
    this.putThing(); d.qpos[2] = this.ground(x, y) + Math.max(0, -low) + 0.001;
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

  walkTo(x, y) { this.next = this.drive = null; this.arrived = false; this.face = null; this.final = [x, y]; this.goals = this.route(x, y); this.goal = this.goals.shift() }
  stop() { this.goal = this.next = this.drive = this.final = this.face = null; this.goals = [] }

  // ---------- things to climb: square levels on top of each other, one for a box, three for stairs ----------
  setThing(kind, h, turned = 0) {
    this.stop(); if (!kind) { this.thing = null; return this.putThing() }
    const levels = this.k.things[kind].map((half, i) => ({ half, h: h * (i + 1) })), r = levels[0].half * 1.2 + .3, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.thing = { kind, x: this.d.qpos[0] + c * r, y: this.d.qpos[1] + s * r, yaw: this.yaw + turned, levels }; this.putThing();
  }
  putThing() {                                        // each level is a slab 10 cm thick, sunk so the top is at the right height
    let n = 0; for (const kind in this.k.things) this.k.things[kind].forEach((_, i) => {
      const t = this.thing?.kind === kind ? this.thing : null, b = this.id(`slab${n}`, 'mjOBJ_BODY'), k = this.m.body_mocapid[b], a = t ? t.yaw / 2 : 0;
      this.d.mocap_pos.set(t ? [t.x, t.y, t.levels[i].h - .05] : [900 + 2 * n, 0, -.05], k * 3); this.d.mocap_quat.set([Math.cos(a), 0, 0, Math.sin(a)], k * 4); n++;
    });
  }
  local(x, y) { const t = this.thing, c = Math.cos(t.yaw), s = Math.sin(t.yaw), u = x - t.x, v = y - t.y; return [c * u + s * v, c * v - s * u] }
  world(u, v) { const t = this.thing, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [t.x + c * u - s * v, t.y + s * u + c * v] }
  ground(x, y) { if (!this.thing) return 0; const [u, v] = this.local(x, y), r = Math.max(Math.abs(u), Math.abs(v)); let h = 0; for (const l of this.thing.levels) if (r < l.half) h = l.h; return h }
  get onTop() { return this.ground(this.d.qpos[0], this.d.qpos[1]) > 0 }

  // the nearest spot with room for both hands: on top, not too near the edge
  footing(x, y) { const m = this.thing.levels.at(-1).half - .1, [u, v] = this.local(x, y); return this.world(clamp(u, -m, m), clamp(v, -m, m)) }

  // how to get somewhere when the thing is in the way or he has to be on it: straight at the nearest side, over the middle, straight off again
  route(x, y) {
    const t = this.thing, px = this.d.qpos[0], py = this.d.qpos[1], far = Math.hypot(x - px, y - py); if (!t) return [[x, y]];
    if (far > 10) {                                   // just walking on: if the thing is ahead, up and over it first
      const c = (x - px) / far, s = (y - py) / far, along = c * (t.x - px) + s * (t.y - py), beside = Math.abs(c * (t.y - py) - s * (t.x - px)), past = t.levels[0].half * 1.42 + .4;
      return along > -past && along < 3 && beside < t.levels[0].half + .1 ? [...this.route(px + c * (along + past), py + s * (along + past)), [x, y]] : [[x, y]];
    }
    const A = this.local(this.d.qpos[0], this.d.qpos[1]), B = this.local(x, y), big = t.levels[0].half, top = t.levels.at(-1).half, out = p => Math.max(Math.abs(p[0]), Math.abs(p[1])) > big, a = out(A), b = out(B);
    if (a && b) {                                     // both on the floor: does the straight line cross it?
      let hit = false; for (let i = 0; i <= 40; i++) hit ||= Math.max(Math.abs(A[0] + (B[0] - A[0]) * i / 40), Math.abs(A[1] + (B[1] - A[1]) * i / 40)) < big + .08; if (!hit) return [[x, y]];
    }
    if (!a && !b) {                                    // staying on the same side or crossing the top
      return Math.max(...A.map(Math.abs)) > top && Math.max(...B.map(Math.abs)) > top ? [this.world(0, 0), [x, y]] : [[x, y]];
    }
    const side = p => { const k = Math.abs(p[0]) > Math.abs(p[1]) ? 0 : 1, s = Math.sign(p[k]) || 1, across = clamp(p[1 - k], .1 - top, top - .1); return d => { const q = [0, 0]; q[k] = s * d; q[1 - k] = across; return this.world(...q) } };
    const way = [];
    if (a) { const w = side(A), k = Math.abs(A[0]) > Math.abs(A[1]) ? 0 : 1; if (Math.abs(A[1 - k]) > top - .06 || Math.abs(A[k]) > big + .5 || Math.abs(A[k]) < big + .12) way.push(w(big + .27)); way.push(w(Math.max(0, top - .2))) }
    if (b) { const w = side(B); way.push(w(Math.max(0, top - .2)), w(big + .30)) }
    return [...way, [x, y]];
  }
  // the first edge ahead of him: how far, how much higher or lower, and how far he would have to turn to face it
  ahead(far = .4) {
    if (!this.thing) return null;
    const [x, y] = this.d.qpos, c = Math.cos(this.yaw), s = Math.sin(this.yaw), here = this.ground(x, y);
    for (let r = .005; r < far; r += .005) {
      const g = this.ground(x + r * c, y + r * s); if (g === here) continue;
      const [u, v] = this.local(x + r * c, y + r * s), a = this.yaw - this.thing.yaw, k = Math.abs(u) > Math.abs(v) ? 0 : 1, to = k ? (Math.sin(a) > 0 ? Math.PI / 2 : -Math.PI / 2) : (Math.cos(a) > 0 ? 0 : Math.PI);
      return { far: r, rise: g - here, turn: Math.atan2(Math.sin(to - a), Math.cos(to - a)) };
    }
    return null;
  }
  // on his way and an edge comes: slow down, stop in front of it, bound up or down, walk on
  cross() {
    this.edge = null; if (this.trick || this.next) return;
    if (this.calm > 0) { this.calm -= DT; return }          // just landed: find his balance first
    if (!this.goal && !this.drive?.forward) { this.brake = false; this.face = null; return }
    if (this.goal && this.face === null && !this.brake) {      // still turning towards where he wants to go: edges he sweeps past don't count
      const a = this.yaw - Math.atan2(this.goal[1] - this.d.qpos[1], this.goal[0] - this.d.qpos[0]); if (Math.cos(a) < .8) return;
    }
    const e = this.edge = this.ahead(), k = this.k.bound, slant = e ? Math.tan(Math.min(1.1, Math.abs(e.turn))) : 0, slope = Math.min(.027, .05 * slant);
    if (this.face !== null) {                          // met it at a sharp angle: turn on the spot first
      const off = this.yaw - this.face; if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > .12) return; this.face = null; this.brake = true;
    }
    if (!e || Math.abs(e.rise) > k.most) { this.brake = this.shuffle = false; return }
    if (e.far < (this.shuffle ? k.far : this.k.stopAt) + .07 * slant || (this.walk === 0 && e.far < k.far + slope)) this.brake = true;
    if (!this.brake || this.rest < k.rest) return;
    if (Math.abs(e.turn) > .4) { this.face = this.yaw + e.turn; this.brake = false; return }
    if (e.far > k.far + slope + .01) { this.brake = false; this.shuffle = true; return }      // a bit too far: one small step
    this.trick = { name: 'bound', down: e.rise < 0, t: 0, start: Array.from(this.order), keys: this.bound(e.rise, Math.max(k.near, e.far) + k.in + slope, clamp(e.turn, -.3, .3)) }; this.brake = this.shuffle = false; this.calm = k.calm;
  }
  // same as bound() in ../sim/bound.py: one jump, aimed
  bound(rise, reach, turn) {
    const { middle, roam, least, top, p, width } = this.k.bound, hand = (x, z, tip) => { const [s, o, e] = this.arm(x, width - this.k.shoulderY, -z); return [s, o, e, -(s + e) + tip] };
    const keys = middle.map((m, i) => {
      const [x, z, tip, t, reflex] = m.map((mid, j) => clamp(mid + roam[j] * (p[i * 5 + j] + p[20 + i * 5 + j] * rise / .04 + p[40 + i * 5 + j] * (reach - .125) / .03), least[j], top[j])), s = .02 * p[61 + i] * turn / .3;
      return { q: [...hand(x + s, z, tip), ...hand(x - s, z, tip), 0, this.v.nod].map((q, n) => clamp(q, this.k.low[n], this.k.high[n])), t: Math.max(t, DT), reflex };
    });
    return [...keys, { q: this.still, t: .4, reflex: 1 }];
  }
  // steer him: forward is true or false, left goes from -1 to 1. steer() lets go.
  steer(forward, left = 0) { this.drive = forward || left ? { forward, left, straight: this.yaw } : null; if (this.drive) { this.goal = this.next = this.final = this.face = null; this.goals = []; this.arrived = false } }
  // stop walking, then do a trick: hop, leap, wave or dance
  perform(name) { if (this.fell) return; this.stop(); this.arrived = false; this.next = name }
  get doing() { return this.trick?.name || this.next }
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
    if (!this.fell) this.cross();
    let heading = 0;
    if (this.goal && !this.fell) {
      const x = this.goal[0] - d.qpos[0], y = this.goal[1] - d.qpos[1], a = this.yaw - Math.atan2(y, x);
      this.far = Math.hypot(x, y); heading = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -this.k.turn, this.k.turn);
      if (this.far < (this.goals.length ? this.k.pass : .10)) { this.goal = this.goals.shift() || null; if (!this.goal) { this.arrived = true; this.final = null; heading = 0 } }
    }
    if (this.drive && !this.fell) {
      const { forward, left, straight } = this.drive, off = this.yaw - straight;      // with no turn asked for, he keeps the way he faced
      heading = left ? -left * (forward ? .3 : this.k.turn) : clamp(Math.atan2(Math.sin(off), Math.cos(off)), -this.k.turn, this.k.turn);
    }
    const e = this.edge; if (e && e.far < .3 && Math.abs(e.turn) < .7 && this.face === null && (this.goal || (this.drive?.forward && !this.drive.left))) heading = clamp(-1.5 * e.turn, -this.k.turn, this.k.turn);      // square up to an edge
    if (this.face !== null && !this.fell) { const off = this.yaw - this.face; heading = Math.sin(off) > 0 ? this.k.turn : -this.k.turn }
    if (this.goal || this.drive || this.face !== null) heading = clamp(heading, this.turning - this.k.ease, this.turning + this.k.ease);      // no sudden changes
    if ((this.goal || this.drive) && !this.brake) this.turning = heading; else heading = this.turning * this.walk;      // stopping: ease out of a turn, or he trips
    const gyro = d.qvel.slice(3, 6), up = d.xmat[17];
    if (!this.fell && up < .5) { this.fell = true; this.flat = 0; this.rising = null; this.tries = 0; this.trick = this.next = this.drive = this.face = null; this.brake = false }
    if (this.fell) this.walk = 0; else {                             // walk goes from 0 (still) to 1 (full strides); small steps close to a box
      const want = (this.goal || this.drive) && !this.trick && !this.brake && !(this.calm > 0) ? (this.edge && this.edge.far < .3 && this.face === null ? this.k.creep : this.goal && Math.abs(heading) > .5 ? this.k.bend : 1) : 0;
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
        else { this.rising = null; this.flat = .5; if (up > .9 && d.geom_xpos[this.skull * 3 + 2] - this.ground(d.qpos[0], d.qpos[1]) > .2) { this.fell = false; this.phase = 0; if (this.final) this.walkTo(...this.final); q = this.targets(roll, pitch, gyro, 0) } }
      }
    }
    d.ctrl.set(this.order); this.order = q;
    for (let i = 0; i < SUB; i++) mj.mj_step(m, d);
  }
}
