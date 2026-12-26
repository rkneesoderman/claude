// The monkey's body, physics and learned walk, with nothing about the page. Same rules as ../sim/walk.py.
import { findPath, heightAt, squareWay } from './path.js';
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
    Object.assign(this, { goal: null, goals: [], final: null, calm: 0, brake: false, slope: [0, 0], caught: null, shoved: 0, lost: false, face: null, edge: null, walk: 0, phase: 0, fell: false, rising: null, tries: 0, flat: 0, arrived: false, trick: null, next: null, rest: 0, drive: null, turning: 0, yaw, far: 0 });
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

  walkTo(x, y) {
    this.next = this.drive = null; this.arrived = this.lost = false; this.face = null; const way = this.route(x, y);
    if (!way) { this.stop(); this.lost = true; return false }
    this.goals = way; this.final = Math.hypot(x - this.d.qpos[0], y - this.d.qpos[1]) > 10 ? [x, y] : way.at(-1); this.goal = this.goals.shift(); return true;
  }
  stop() { this.goal = this.next = this.drive = this.final = this.face = null; this.goals = [] }

  // ---------- things to climb: blocks, see path.js ----------
  setThing(kind, step, turned = 0) {
    this.stop(); if (!kind) { this.thing = null; return this.putThing() }
    const t = this.k.things[kind], c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.thing = { kind, x: this.d.qpos[0] + c * t.away, y: this.d.qpos[1] + s * t.away, yaw: this.yaw + (t.fixed ? 0 : turned), rest: t.rest, blocks: t.blocks.map(b => ({ ...b, h: b.n ? b.n * step : b.h })) }; this.putThing();
  }
  putThing() {                                        // each block is a slab 20 cm thick, sunk so the top is at the right height
    let n = 0; for (const kind in this.k.things) this.k.things[kind].blocks.forEach((_, i) => {
      const t = this.thing?.kind === kind ? this.thing : null, k = this.m.body_mocapid[this.id(`slab${n}`, 'mjOBJ_BODY')]; let p = [900 + 4 * n, 0, -.1], q = [1, 0, 0, 0];
      if (t) { const b = t.blocks[i], up = Math.atan(b.slope || 0), a = t.yaw / 2, [x, y] = this.world(b.u + .1 * Math.sin(up), b.v); p = [x, y, b.h - .1 * Math.cos(up)]; q = [Math.cos(a) * Math.cos(up / 2), Math.sin(a) * Math.sin(up / 2), -Math.cos(a) * Math.sin(up / 2), Math.sin(a) * Math.cos(up / 2)] }
      this.d.mocap_pos.set(p, k * 3); this.d.mocap_quat.set(q, k * 4); n++;
    });
  }
  local(x, y) { const t = this.thing, c = Math.cos(t.yaw), s = Math.sin(t.yaw), u = x - t.x, v = y - t.y; return [c * u + s * v, c * v - s * u] }
  world(u, v) { const t = this.thing, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [t.x + c * u - s * v, t.y + s * u + c * v] }
  ground(x, y) { return this.thing ? heightAt(this.thing.blocks, ...this.local(x, y)) : 0 }
  get onTop() { return this.ground(this.d.qpos[0], this.d.qpos[1]) > .005 }
  // how the ground rises ahead of him and to his left. Edges don't count
  feelSlope() {
    const [x, y] = this.d.qpos, c = Math.cos(this.yaw), s = Math.sin(this.yaw), h = this.ground(x, y), g = (f, l) => (this.ground(x + f * c - l * s, y + f * s + l * c) - h) / .03, one = (a, b) => { const k = [g(...a), -g(...b)].filter(q => Math.abs(q) < .3); return k.length ? k.reduce((p, q) => p + q) / k.length : 0 };
    const to = this.thing ? [one([.03, 0], [-.03, 0]), one([0, .03], [0, -.03])] : [0, 0]; this.slope = this.slope.map((q, i) => q + (to[i] - q) * .15);
  }
  // the way to a spot, round or over things. Null if he can't get there
  route(x, y) {
    const t = this.thing, find = t?.kind === 'playground' ? findPath : squareWay, px = this.d.qpos[0], py = this.d.qpos[1], far = Math.hypot(x - px, y - py); if (!t) return [[x, y]];
    if (far > 10) {                                   // just walking on: if the thing is ahead, up and over it first
      const c = (x - px) / far, s = (y - py) / far, along = c * (t.x - px) + s * (t.y - py), beside = Math.abs(c * (t.y - py) - s * (t.x - px));
      if (along < .1 || along > 3 || beside > t.blocks[0].b + .1) return [[x, y]];
      const top = this.world(...t.rest), up = find(t.blocks, this.local(px, py), t.rest), off = find(t.blocks, t.rest, this.local(px + c * (along + (t.kind === 'playground' ? 1.6 : t.blocks[0].a * 1.42 + .4)), py + s * (along + (t.kind === 'playground' ? 1.6 : t.blocks[0].a * 1.42 + .4))));
      return up && off ? [...up, ...off].map((p, i) => this.world(...p)).concat([[x, y]]) : [[x, y]];
    }
    return find(t.blocks, this.local(px, py), this.local(x, y))?.map(p => this.world(...p)) || null;
  }
  // the first edge ahead of him: how far, how much higher or lower, and how far he would have to turn to face it
  ahead(far = .4) {
    if (!this.thing) return null;
    const [x, y] = this.d.qpos, c = Math.cos(this.yaw), s = Math.sin(this.yaw), B = this.thing.blocks; let old = this.ground(x, y);
    for (let r = .005; r < far; r += .005) {
      const [u, v] = this.local(x + r * c, y + r * s), g = heightAt(B, u, v), rise = g - old; old = g; if (Math.abs(rise) < .015) continue;
      const a = this.yaw - this.thing.yaw, back = heightAt(B, u - .006 * Math.sign(Math.cos(a)), v), k = Math.abs(back - g) > .012 ? 0 : 1, to = k ? (Math.sin(a) > 0 ? Math.PI / 2 : -Math.PI / 2) : (Math.cos(a) > 0 ? 0 : Math.PI);
      return { far: r, rise, turn: Math.atan2(Math.sin(to - a), Math.cos(to - a)) };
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
    if (e && Math.abs(e.rise) > k.most) {               // a wall or a big drop: stop. On the way somewhere, look for the way again
      this.brake = e.far < .14 && !!this.drive; if (this.goal && e.far < .12 && Math.abs(e.turn) < .6 && (this.stuck = (this.stuck || 0) + DT) > .6 && this.final) { this.stuck = 0; this.walkTo(...this.final) } return;
    }
    if (!e) { this.brake = this.shuffle = false; return }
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
  // never more than he can catch, also when shoves pile up
  get most() { return this.k.shove[this.grip] }
  push(forward, left) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), v = this.d.qvel, old = Math.hypot(v[0], v[1]), x = v[0] + c * forward - s * left, y = v[1] + s * forward + c * left, k = Math.min(1, Math.max(this.most, old) / (Math.hypot(x, y) || 1));
    v[0] = x * k; v[1] = y * k; this.shoved = 1;
  }
  // shoved counts down for a second after a jolt; without one, his own walking and turning must not set this off
  // catching himself, same as ../sim/catch.py: quick steps the way he is pushed until he is still. Null when he doesn't need to
  save(roll, pitch, [wx, wy]) {
    const k = this.k.catch, v = k.v[this.grip], [X, Y] = this.d.qvel, c = Math.cos(this.yaw), s = Math.sin(this.yaw), vx = c * X + s * Y, vy = c * Y - s * X, busy = this.walk > 0, tilt = Math.abs(roll) + Math.abs(pitch); this.shoved = Math.max(0, this.shoved - DT);
    const hard = Math.hypot(busy && vx > 0 ? Math.max(0, vx - .5) : vx, vy) * (busy ? (this.shoved > 0 ? 1 : .3) : 1), trick = this.trick && (this.shoved < .9 || ['hop', 'leap', 'bound'].includes(this.trick.name));
    if (!this.caught && !trick && (this.shoved > 0 || !(this.calm > 0 || this.brake)) && (hard > k.start || (!busy && !this.trick && tilt > .25))) {
      this.caught = { size: 1, still: 0, at: [[0, 0], [0, 0]], phase: v.hold, first: vy < 0 ? 0 : 1 }; this.trick = this.next = null; this.brake = false; this.face = null;
    }
    const C = this.caught; if (!C) return null;
    C.still = Math.hypot(vx, vy) < k.calm * 1.5 && tilt < .12 ? C.still + DT : 0; C.size = C.still > .1 ? Math.max(0, C.size - DT / .3) : 1; if (!C.size) { this.caught = null; this.calm = .15; return null }
    const a = C.size, H = this.k.home, out = [];
    for (const [h, s] of [[0, -1], [1, 1]]) {
      const u = (C.phase + (h === C.first ? 0 : .5)) % 1, at = C.at[h]; let up = 0;
      if (u < v.hold) { at[0] -= v.roll_x * vx * DT; at[1] -= v.roll_y * vy * DT }
      else {
        const q = (u - v.hold) / (1 - v.hold), g = Math.min(1, DT * v.pace / Math.max(1e-3, (1 - v.hold) * (1 - q)) * 1.6); up = v.lift * Math.sin(Math.PI * q);
        at[0] += (v.far_x * vx + v.pitch_x * pitch + v.spin_x * wy - at[0]) * g; at[1] += (v.far_y * vy - v.tilt_y * roll - v.spin_y * wx - at[1]) * g;
      }
      at[0] = clamp(at[0], -k.reach, k.reach); at[1] = clamp(at[1], -k.reach, k.reach); if (s * at[1] < .022 - v.width) at[1] = s * (.022 - v.width);
      const x = H.ahead + a * (v.ahead - H.ahead + at[0]), y = H.width + a * (v.width - H.width + s * at[1]), z = H.height + a * (v.height - H.height);
      const [swing, spread, elbow] = this.arm(x, y - this.k.shoulderY, -z + a * up + a * s * (v.push_tilt * roll + v.push_spin * wx) + this.slope[0] * x + this.slope[1] * s * y); out.push(swing, spread, elbow, -(swing + elbow) - a * (v.wrist_tilt * pitch + v.wrist_spin * wy) + Math.atan(this.slope[0]));
    }
    C.phase += v.pace * DT; return [...out, 0, v.nod].map((x, i) => clamp(x, this.k.low[i], this.k.high[i]));
  }

  arm(x, y, z) {
    const { upper: U, fore: F } = this.k, far = Math.min(Math.hypot(x, y, z), U + F - 1e-4);
    const elbow = Math.acos(clamp((far * far - U * U - F * F) / (2 * U * F), -1, 1)), down = U + F * Math.cos(elbow), out = Math.asin(clamp(y / down, -1, 1));
    return [Math.atan2(x, -z) - Math.atan2(F * Math.sin(elbow), down * Math.cos(out)), out, elbow];
  }
  // the walk's numbers here: on a slope they change a bit, see ../sim/ramp.py
  get now() {
    const k = this.slope[0], c = this.k.ramp[k > 0 ? 0 : 1], f = Math.min(1.5, Math.abs(k) / .15); if (f < .02) return this.v;
    return Object.fromEntries(this.k.names.map((n, i) => [n, this.v[n] + f * c[i]]));
  }
  targets(roll, pitch, [wx, wy], heading) {
    const v = this.now, w = this.walk, lean = pitch - v.lean, out = [], [rise, sideways] = this.slope;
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
      const [swing, spread, elbow] = this.arm(x, y, -v.height + up + s * (v.push_tilt * roll + v.push_spin * wx) + rise * x + sideways * s * (y + this.k.shoulderY));
      out.push(swing, spread, elbow, -(swing + elbow) - pitch * v.wrist_tilt - wy * v.wrist_spin + v.lean + Math.atan(rise));
    }
    out.push(clamp(-.8 * heading, -1, 1), v.nod);
    return out.map((x, i) => clamp(x, this.k.low[i], this.k.high[i]));
  }

  // one decision: feel, decide, move for 20 ms
  step() {
    const { mj, m, d } = this, R = d.xmat.slice(9, 18), roll = Math.atan2(R[7], R[8]), pitch = Math.atan2(-R[6], Math.hypot(R[7], R[8]));
    this.yaw = Math.atan2(R[3], R[0]);
    this.feelSlope(); if (!this.fell && !this.caught) this.cross();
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
    const saved = this.fell ? (this.caught = null) : this.save(roll, pitch, gyro);
    if (this.fell || saved) this.walk = 0; else {                             // walk goes from 0 (still) to 1 (full strides); small steps close to a box
      const want = (this.goal || this.drive) && !this.trick && !this.brake && !(this.calm > 0) ? (this.edge && this.edge.far < .3 && this.face === null ? this.k.creep : this.goal && Math.abs(heading) > .5 ? this.k.bend : 1) : 0;
      this.walk += clamp(want - this.walk, -DT / .8, DT / .8); if (this.walk < 1e-6) this.walk = 0;
    }
    if (this.walk > 0) this.phase += this.now.pace * DT;
    let q = saved || (this.fell ? this.order : this.targets(roll, pitch, gyro, heading)); if (saved) this.turning = 0;
    this.rest = this.walk > 0 || saved || this.trick || this.fell ? 0 : this.rest + DT;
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
        else { this.rising = null; this.flat = .5; if (up > .9 && d.geom_xpos[this.skull * 3 + 2] - this.ground(d.qpos[0], d.qpos[1]) > .2) { this.fell = false; this.phase = 0; if (this.final) this.walkTo(...this.final); this.calm = .3; q = this.targets(roll, pitch, gyro, 0) } }
      }
    }
    d.ctrl.set(this.order); this.order = q;
    for (let i = 0; i < SUB; i++) mj.mj_step(m, d);
  }
}
