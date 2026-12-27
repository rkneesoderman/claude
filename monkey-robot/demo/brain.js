// The monkey's body, physics and learned walk, with nothing about the page. Same rules as ../sim/walk.py.
import { findPath, heightAt, squareWay } from './path.js';
const DT = 0.02, SUB = 8, TAU = Math.PI * 2;        // 50 decisions a second
const ASIDES = { bare: .05, pads: .11 };                                    // metres: the ball should end up this far to his right, in front of that hand (or left, if that is nearer)
const MIDDLE = .01, LOWEST = .001;                      // your hand: where he stands (ahead of its middle), and its top when it lies on the floor
const axes = ([w, x, y, z]) => [[1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]];      // the three directions of a turned thing
const times = ([a, b, c, d], [e, f, g, h]) => [a * e - b * f - c * g - d * h, a * f + b * e + c * h - d * g, a * g - b * h + c * e + d * f, a * h + b * g - c * f + d * e];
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
    this.setGrip('bare'); this.stand(); this.k.stands = this.d.qpos[2] - .001; this.still = this.targets(0, 0, [0, 0, 0], 0);
  }
  id(name, kind = 'mjOBJ_GEOM') { return this.mj.mj_name2id(this.m, this.mj.mjtObj[kind].value, name) }
  setGrip(name) { this.grip = name; for (const h of this.hands) this.m.geom_friction[h * 3] = this.k.grip[name] }

  // up on his hands, where he is now
  stand(x = this.d.qpos[0], y = this.d.qpos[1], yaw = this.yaw || 0) {
    const { mj, m, d } = this;
    mj.mj_resetData(m, d);
    Object.assign(this, { goal: null, goals: [], final: null, calm: 0, brake: false, slope: [0, 0], caught: null, shoved: 0, job: null, holding: null, pulling: false, lost: false, face: null, edge: null, walk: 0, phase: 0, fell: false, rising: null, tries: 0, flat: 0, arrived: false, trick: null, next: null, rest: 0, drive: null, turning: 0, yaw, far: 0 });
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
    this.order = q; this.riding = false; this.ready = 0; this.hung = null; this.air = 0;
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
    this.again = this.onto = false;
    if (this.holding) this.put('lower'); if (this.job?.kind === 'crate') this.job = null;
    this.next = this.drive = null; this.arrived = this.lost = false; this.face = null; const way = this.route(x, y);
    if (!way) { this.stop(); this.lost = true; return false }
    this.goals = way; this.final = Math.hypot(x - this.d.qpos[0], y - this.d.qpos[1]) > 10 ? [x, y] : way.at(-1); this.goal = this.goals.shift(); return true;
  }
  stop() { this.again = false; this.job = null; this.goal = this.next = this.drive = this.final = this.face = null; this.goals = [] }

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
  ground(x, y) { if (this.riding) return this.palmHeight(x, y); return this.thing ? heightAt(this.thing.blocks, ...this.local(x, y)) : 0 }
  get onTop() { return this.ground(this.d.qpos[0], this.d.qpos[1]) > .005 }
  // how the ground rises ahead of him and to his left. Edges don't count
  feelSlope() {
    if (this.riding) { const n = axes(this.palm.q)[2], c = Math.cos(this.yaw), s = Math.sin(this.yaw), to = [-(c * n[0] + s * n[1]) / n[2], -(c * n[1] - s * n[0]) / n[2]]; this.slope = this.slope.map((q, i) => q + (clamp(to[i], -.6, .6) * (this.balancing?.slope ?? 1) - q) * .5); return }      // he feels how your hand is tilted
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
    if (this.job?.close) { const [x, y] = this.seen(); return x < -.02 || Math.hypot(x, y) > (this.job.kind === 'ball' ? .3 : .5) ? null : { far: x + this.k.lift.off, rise: 0, turn: this.job.kind !== 'ball' ? Math.atan2(y, x) : x < .15 && Math.abs(y) < .09 ? 0 : Math.atan2(y + (x < .16 && y > 0 ? -.05 : .05), x), crate: true } }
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
    const e = this.edge = this.ahead(), k = this.k.bound, close = e && e.crate && this.grip === 'pads', slant = e && !close ? Math.tan(Math.min(1.1, Math.abs(e.turn))) : 0, slope = Math.min(.027, .05 * slant);
    if (this.face !== null) {                          // met it at a sharp angle: turn on the spot first
      const off = this.yaw - this.face; if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > .12) return; this.face = null; this.brake = true;
    }
    const tall = e && e.rise > k.most && e.rise <= this.flip.tallest;
    if (e && !tall && (e.rise > k.most || e.rise < -this.k.pull.drop)) {               // a wall or a big drop: stop. On the way somewhere, look for the way again
      this.brake = e.far < .14 && !!this.drive; if (this.goal && e.far < .12 && Math.abs(e.turn) < .6 && (this.stuck = (this.stuck || 0) + DT) > .6 && this.final) { this.stuck = 0; this.walkTo(...this.final) } return;
    }
    if (!e) { this.brake = this.shuffle = false; return }
    if (e.far < (this.shuffle ? (close ? .08 : k.far) : this.k.stopAt) + .07 * slant || (this.walk === 0 && e.far < (close ? .08 : k.far + slope))) this.brake = true;
    if (!this.brake || this.rest < k.rest) return;
    if (Math.abs(e.turn) > (tall ? .13 : e.crate ? .33 : .4)) { this.face = this.yaw + e.turn; this.brake = false; return }
    if (e.far > (close ? .082 : k.far + slope + .01)) { this.brake = false; this.shuffle = true; return }      // a bit too far: one small step
    if (e.crate && e.far < (close ? .05 : .06)) { this.tried = (this.tried || 0) + 1; if (this.tried < 5) this.retry(); else { this.tried = 0; this.stop() } return }      // too close: walk round and try again
    if (e.crate || tall) { this.start('sit', this.k.sit); this.sat = e.crate ? (this.job.kind === 'ball' ? 'reach' : 'lift') : 'pull'; this.rise0 = e.rise; if (e.crate) this.goal = null; this.brake = this.shuffle = false; return }
    this.trick = { name: 'bound', down: e.rise < 0, t: 0, start: Array.from(this.order), keys: this.bound(Math.max(e.rise, -k.most), Math.max(k.near, e.far) + k.in + slope, clamp(e.turn, -.3, .3)) }; this.brake = this.shuffle = false; this.calm = k.calm;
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
  start(name, keys) { this.trick = { name, t: 0, start: Array.from(this.order), keys } }

  // one pose with both hands at x ahead, z up from the shoulders, y out; side moves both to the left. Same as reach() in ../sim/lift.py
  reach(x, z, y, side, tip, t, nod = this.v.nod) {
    const f = Math.min(1, .172 / Math.hypot(x, z, y - this.k.shoulderY)), one = y => { const [s, o, e] = this.arm(x * f, y - this.k.shoulderY, z * f); return [s, o, e, -(s + e) + tip] };
    return { q: [...one(y - side), ...one(y + side), 0, nod].map((q, n) => clamp(q, this.k.low[n], this.k.high[n])), t, reflex: 0 };
  }
  // sat in front of something tall: hands on top, heave. Same as ../sim/pull.py
  get flip() { return this.grip === 'pads' ? { ...this.k.pull, ...this.k.pull.pads } : this.k.pull }
  heave(high, edge) {
    const { keys, a, b, c, near, top, gap, least, most, roam } = this.flip, h = (high - .08) / .02, e = (edge - gap) / .02;
    return keys.map((k, i) => { const [x, z, y, tip, t] = k.map((v, j) => clamp(v + (j === 1 ? top[i] * (high - .10) : 0) + (j === 0 ? near[i] * (edge - gap) : 0) + roam[j] * (a[i][j] + b[i][j] * h + c[i][j] * e), least[j], most[j])); return this.reach(x, z, y, 0, tip, t) });
  }
  // the crate: where he sees it (ahead, left), squeeze and lift, and the way back down. Same as ../sim/lift.py
  seen() { const [x, y] = this.d.qpos, a = this.job?.kind === 'ball' ? this.ball.p : this.crateAt, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [c * (a[0] - x) + s * (a[1] - y), c * (a[1] - y) - s * (a[0] - x)] }
  get crateAt() { const i = this.m.jnt_qposadr[this.id('crate', 'mjOBJ_JOINT')]; return this.d.qpos.slice(i, i + 7) }
  putCrate(x, y, yaw = 0) {                           // null: take it away
    const j = this.id('crate', 'mjOBJ_JOINT'), i = this.m.jnt_qposadr[j], v = this.m.jnt_dofadr[j]; this.crate = x != null; if (this.holding) this.put('lower'); if (this.job?.kind === 'crate') this.stop();
    this.d.qpos.set(this.crate ? [x, y, this.ground(x, y) + this.k.lift.half[2] + .001, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2)] : [950, 50, .026, 1, 0, 0, 0], i); this.d.qvel.fill(0, v, v + 6);
  }
  lift(x, y) { this.sight = [x, y]; const { keys, near, far } = this.k.lift; return keys.map(([a, z, w, tip, t], i) => this.reach(a + near[i] * (x - far), z, w, near[i] * y, tip, t, -.5)) }
  pickUp() {                                          // walk up to its nearest side, squarely, then sit and lift
    if (!this.crate || this.holding || this.fell) return false; this.stop(); const [x, y, , w, , , z] = this.crateAt, turn = 2 * Math.atan2(z, w), way = Math.atan2(y - this.d.qpos[1], x - this.d.qpos[0]), n = turn + Math.round((way - turn) / (Math.PI / 2)) * Math.PI / 2;
    if (!this.walkTo(x - .42 * Math.cos(n), y - .42 * Math.sin(n))) return false; this.job = { kind: 'crate', n, tries: (this.tried || 0) }; return true;
  }
  put(how) {                                          // 'lower' or 'throw'
    if (!this.holding) return; const k = this.lift(...this.sight), back = how === 'throw' ? this.k.throw.map(v => this.reach(v[0], v[1], v[2], 0, v[3], v[4], -.5)) : k.slice(0, -1).reverse().map((q, i) => ({ ...q, t: k[k.length - 1 - i].t }));
    this.holding = null; this.start(how, how === 'throw' ? [...back, ...this.k.away, ...this.k.rise] : [...back, ...this.k.rise]);
  }

  // sitting: one hand goes out, the other stays down as a prop. x ahead, y out to that side, z up from the floor
  one(x, y, z, tip, t, nod = .5) {
    const w = y - this.k.shoulderY, h = z - .101, f = Math.min(1, .172 / Math.hypot(x, h, w)), [s, o, e] = this.arm(x * f, w, h * f), q = [...this.k.sit.at(-1).q], i = this.side === 'l' ? 4 : 0; q.splice(i, 4, s, o, e, -(s + e) + tip); q[9] = nod;
    return { q: q.map((v, n) => clamp(v, this.k.low[n], this.k.high[n])), t, reflex: 0 };
  }
  // hand up, over it, down onto it. fix: how far he was off last time
  grasp(x, y, [fx, fy, fz] = [0, 0, 0]) { const w = x - .03 + fx, v = y + fy; return [this.one(.05, y + .03, .07, .3, .35), this.one(w, v, .085, .2, .4), this.one(w, v, .05 + fz, 0, .35), this.one(w, v, .034 + fz, 0, .2)] }
  handIn() { return [this.one(.09, .07, .09, .3, .4), this.one(.05, .08, .09, .3, .35), { ...this.k.sit.at(-1), t: .4, reflex: 0 }, ...this.k.rise] }      // hand back beside him, then up
  reachOut() {
    const [x, y] = this.seen(); if (!this.off) { this.off = [0, 0, 0]; this.side = y > 0 ? 'l' : 'r'; this.reaches = 0 }
    this.nearest = 9; this.start('reach', this.grasp(x, Math.max(.035, Math.abs(y)), this.off));
  }

  // a small ball he may simply grab: the one thing here that isn't real physics. He carries it on his hand
  tossBall(x, y, z = .3, v = [0, 0, 0]) { this.ball = { p: [x, y, z], v: [...v], held: false } }
  fetch(to) {                                         // go and get it, and bring it to `to` if given
    if (!this.ball || this.fell) return false; if (this.ball.held) return to ? this.bring(to) : false; const spot = this.beside(); if (!spot || !this.walkTo(...spot)) return false; this.job = { kind: 'ball', to }; return true;
  }
  beside() {                                          // a spot to line up from, with level floor all the way to the ball
    const [x, y] = this.ball.p, h = this.ground(x, y), way = Math.atan2(this.d.qpos[1] - y, this.d.qpos[0] - x);
    for (const far of [.36, .24]) for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) { const c = Math.cos(way + a), s = Math.sin(way + a); if ([-.03, .06, .12, .18, .24, .3, .36].every(r => r > far || Math.abs(this.ground(x + r * c, y + r * s) - h) < .012) && this.route(x + far * c, y + far * s)) return [x + far * c, y + far * s] }
    return null;
  }
  aim() {                                             // past the ball, with the ball in front of his right hand
    const [x, y] = this.ball.p, [px, py] = this.d.qpos, a = Math.atan2(y - py, x - px), u = x - ASIDES[this.grip] * Math.sin(a), v = y + ASIDES[this.grip] * Math.cos(a), b = Math.atan2(v - py, u - px); this.final = this.goal = [u + .6 * Math.cos(b), v + .6 * Math.sin(b)];
  }
  retry() { return this.job?.kind === 'ball' ? this.fetch(this.job.to) : this.pickUp() }
  bring(to) { if (!this.walkTo(...to)) return false; this.job = { kind: 'bring' }; return true }
  dropBall() { if (this.ball?.held) { this.job = null; this.next = 'place' } }
  stepBall() {
    const b = this.ball; if (!b) return; const P = this.d.geom_xpos;
    if (b.held) {                                     // under his palm while he sits, on the back of his hand while he walks on it
      const p = this.id(b.side + '_palm') * 3, R = this.d.geom_xmat, o = b.off, under = ['reach', 'give'].includes(this.trick?.name) || (this.trick?.name === 'got' && this.trick.t < .9); b.mix = clamp(b.mix + (under ? -DT : DT) / .35, 0, 1); const k = b.mix;
      b.p = [0, 1, 2].map(i => P[p + i] + (1 - k) * (R[p * 3 + 3 * i] * o[0] + R[p * 3 + 3 * i + 1] * o[1] + R[p * 3 + 3 * i + 2] * o[2]) + (i === 2 ? k * .024 : 0)); return;
    }
    if (b.hand) return;
    if (this.trick?.name === 'reach') {               // his palm touches it: got it
      const p = this.id(this.side + '_palm') * 3, R = this.d.geom_xmat, v = [0, 1, 2].map(i => b.p[i] - P[p + i]), o = [0, 1, 2].map(i => R[p * 3 + i] * v[0] + R[p * 3 + 3 + i] * v[1] + R[p * 3 + 6 + i] * v[2]);
      const far = Math.hypot(o[0] - clamp(o[0], -.022, .055), o[1] - clamp(o[1], -.018, .018), o[2] - clamp(o[2], -.007, .007)) - this.k.ball; 
      if (far < this.nearest) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), l = c * v[1] - s * v[0]; this.nearest = far; this.miss = [c * v[0] + s * v[1] - .01, this.side === 'l' ? l : -l, Math.min(0, v[2] + this.k.ball + .008)] }      // palm and fingers
      if (far < .008) { b.held = true; b.mix = 0; b.side = this.side; b.v = [0, 0, 0]; b.off = o }
    }
    const was = b.p[2]; b.v[2] -= 9.81 * DT; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * DT; const h = this.ground(b.p[0], b.p[1]) + this.k.ball;
    if (b.p[2] < h) { if (was < h - .012) { b.v[0] *= -.5; b.v[1] *= -.5; b.p[0] += b.v[0] * 2 * DT; b.p[1] += b.v[1] * 2 * DT } else { b.p[2] = h; b.v[2] = b.v[2] < -.3 ? -.45 * b.v[2] : 0; b.v[0] *= .93; b.v[1] *= .93; if (Math.hypot(b.v[0], b.v[1]) < .01) b.v[0] = b.v[1] = 0 } }
  }
  // what comes next in a longer job
  work() {
    const j = this.job; if (!j || this.fell || this.trick || this.next || this.caught) return;
    if (j.kind === 'crate' && !j.close && this.arrived) { j.close = true; this.arrived = false; const [x, y] = this.crateAt; this.goals = []; this.final = this.goal = [x + .6 * Math.cos(j.n), y + .6 * Math.sin(j.n)] }
    if (j.kind === 'ball' && this.ball.hand) return this.stop();
    if (j.kind === 'ball' && j.close && this.goal && this.seen()[0] > .16) this.aim();
    if (j.kind === 'ball' && j.close && this.goal) { const [x, y] = this.seen(); if (x > .08 && Math.abs(y) < x) j.faced = true; if (j.faced && x < .03) this.arrived = true }      // walked past it
    if (j.kind === 'ball' && this.arrived) {          // lined up: straight at it. Rolled away or walked past: once more
      const [x, y] = this.ball.p, far = Math.hypot(x - this.d.qpos[0], y - this.d.qpos[1]); this.arrived = false;
      if (!j.close && far > .12 && far < .75) { j.close = true; this.goals = []; this.aim() } else if ((this.tried = (this.tried || 0) + 1) > 6 || !this.fetch(j.to)) { this.tried = 0; this.stop() }
    }
    if (j.kind === 'bring' && this.arrived) { this.job = null; this.next = 'place' }
  }
  // a trick has just finished
  finished(name) {
    if (name === 'sit') {                             // now that he sits still: look again, then reach
      if (this.sat === 'reach') { this.off = null; this.reachOut() }
      else if (this.sat === 'lift') this.start('lift', this.lift(...this.seen()));
      else { const e = this.ahead(), g = this.flip.gap; this.start('pull', this.heave(this.rise0, clamp(e ? e.far : g, g - .018, g + .028))) }
    }
    if (name === 'pull') { this.fell = this.pulling = true; this.flat = .5; this.rising = null; this.tries = 0 }
    if (name === 'reach') {
      if (this.ball.held) this.start('got', [this.one(.07, .05, .12, .3, .5, .1), this.one(.07, .05, .12, .3, .4, .1), this.one(.06, .07, .05, 0, .35), ...this.k.rise]);      // up, a look at it, and on
      else if (this.nearest < .05 && ++this.reaches < 5) { this.off = this.off.map((v, i) => clamp(v + this.miss[i], -.05, .05)); this.reachOut() } else this.start('missed', this.handIn());
    }
    if (name === 'got') { const to = this.job?.to; this.tried = 0; this.job = null; this.arrived = true; if (to) this.bring(to) }
    if (name === 'place' && this.ball?.held) { this.side = this.ball.side; this.start('give', this.grasp(.125, .06).slice(0, 3)) }      // sat down: puts it in front of him
    if (name === 'give') { if (this.ball) { this.ball.held = false; this.ball.v = [0, 0, 0] } this.start('done', this.handIn()) }
    if (name === 'done') this.arrived = true;
    if (name === 'lift') {
      const high = this.crateAt[2] - this.ground(this.crateAt[0], this.crateAt[1]), j = this.job; this.job = null; this.goal = null; this.final = null;
      if (high > .06) { this.holding = Array.from(this.order); this.tried = 0; this.arrived = true } else { this.holding = Array.from(this.order); this.put('lower'); this.trick.name = 'missed' }
    }
    if (name === 'missed') { this.tried = (this.tried || 0) + 1; if (this.tried < 5 && this.retry()) return; this.tried = 0; this.stop() }
  }
  // held up by someone: he hangs there, upright
  carry(x, y, z, yaw) { const d = this.d; if (!this.hung) { this.stop(); this.trick = this.next = this.caught = this.holding = null; this.fell = this.pulling = false; this.walk = 0 } this.hung = [x, y, z, yaw] }
  // put down on your hand: true if he was close enough above it
  setOn() {
    const P = this.palm; if (!P || !this.hung) return false; const A = axes(P.q), [x, y, z, yaw] = this.hung, [u, v, w] = this.onPalm([x, y, z]); if (A[2][2] < .5 || Math.hypot(u - MIDDLE, v) > .16 || w < -.08 || w > .26) return false;
    P.solid = true; this.carry(...[0, 1, 2].map(i => P.p[i] + A[0][i] * MIDDLE + A[2][i] * this.k.stands), yaw); this.d.qpos.set(this.hung.slice(0, 3), 0); this.letGo(this.palmSpeed(this.d.qpos)); this.air = 0; this.riding = true; this.ready = 0; const c = Math.cos(yaw), s = Math.sin(yaw), n = A[2]; this.slope = [-(c * n[0] + s * n[1]) / n[2], -(c * n[1] - s * n[0]) / n[2]]; return true;
  }
  letGo(v = [0, 0, 0]) { if (!this.hung) return; this.hung = null; this.d.qvel.set(v, 0); this.d.qvel.fill(0, 3, 6); this.calm = .3; this.air = this.k.land ? 1 : 0 }
  // ---------- your hand in VR: solid, and nothing holds him on it but his own balance ----------
  // at: { p: middle of the palm's skin, q: [w, x, y, z] with x along the fingers and z out of the palm, fingers: [[from, to], ...] in the hand's own frame, solid }, or null for no hand
  setPalm(at) {
    if (!at) { this.palm = null; this.riding = false; return }
    const p = [...at.p], q = [...at.q], floor = this.floor(p[0], p[1]), n = axes(q), free = !this.riding || (this.onto && this.goal), low = p[2] - floor < (free ? .13 : .045) && n[2][2] > (free ? .6 : .8);
    // close to the floor it lies down flat, so he can walk onto it. When you lift him it takes half a second to follow your hand exactly
    this.lies = low ? 1 : this.riding ? Math.max(0, (this.lies || 0) - DT / .5) : 0; if (this.lies > 0) {
      const k = this.lies, a = Math.atan2(n[0][1], n[0][0]) / 2, flat = [Math.cos(a), 0, 0, Math.sin(a)], s = flat[0] * q[0] + flat[3] * q[3] < 0 ? -1 : 1, mix = q.map((x, i) => x * (1 - k) + s * flat[i] * k), l = Math.hypot(...mix); p[2] += (floor + LOWEST - p[2]) * k; mix.forEach((x, i) => { q[i] = x / l });
    }
    if (!this.reaches) { this.reaches = true; const b = this.m.body_bvhadr[this.id('your_palm', 'mjOBJ_BODY')]; if (b >= 0) this.m.bvh_aabb.set([0, 0, 0, .3, .3, .3], b * 6) }      // fingers can bend anywhere around the palm
    if (!this.palm) this.palm = { p: [...p], q: [...q], v: [0, 0, 0], w: [0, 0, 0] }; Object.assign(this.palm, { to: p, toQ: q, solid: at.solid !== false }); if (at.fingers) this.setFingers(at.fingers);
  }
  setFingers(list) {
    list.forEach(([a, b], i) => {
      const g = this.id(`your_${i >> 1}${i % 2}`), d = b.map((v, k) => v - a[k]), len = Math.hypot(...d) || 1e-6, [x, y, z] = d.map(v => v / len), w = 1 + z, n = Math.hypot(w, x, y) || 1;
      this.m.geom_pos.set([0, 1, 2].map(k => (a[k] + b[k]) / 2 + (k === 2 ? this.k.palm[2] : 0)), g * 3); this.m.geom_quat.set(w < 1e-6 ? [0, 1, 0, 0] : [w / n, -y / n, x / n, 0], g * 4); this.m.geom_size[g * 3 + 1] = Math.min(.07, len / 2); this.m.geom_rbound[g] = this.m.geom_size[g * 3] + this.m.geom_size[g * 3 + 1];
    });
  }
  floor(x, y) { return this.thing ? heightAt(this.thing.blocks, ...this.local(x, y)) : 0 }
  onPalm(p) { const { p: o, q } = this.palm, A = axes(q), d = p.map((v, i) => v - o[i]); return A.map(a => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) }      // towards the fingers, to the left, out of the palm
  palmHeight(x, y) { const { p, q } = this.palm, n = axes(q)[2]; return p[2] - (n[0] * (x - p[0]) + n[1] * (y - p[1])) / Math.max(.4, n[2]) }
  get palmLow() { return !!this.palm && this.palm.p[2] - this.floor(this.palm.p[0], this.palm.p[1]) < .02 }      // lying on the floor: he can walk on and off
  palmSpeed([x, y, z]) { const { p, v, w } = this.palm, d = [x - p[0], y - p[1], z - p[2]]; return [v[0] + w[1] * d[2] - w[2] * d[1], v[1] + w[2] * d[0] - w[0] * d[2], v[2] + w[0] * d[1] - w[1] * d[0]] }
  stepPalm() {
    this.ready = clamp((this.ready || 0) + (this.balancing ? DT / .3 : -DT / .3), 0, 1); const P = this.palm, d = this.d; this.waits = P && Math.hypot(...P.v) < .15 ? (this.waits || 0) + DT : 0; if (!P) return;
    const before = this.riding && !this.palmLow && P.solid ? this.palmSpeed(d.qpos) : null, want = P.to.map((x, i) => (x - P.p[i]) * .4 / DT), k = Math.min(1, 6 / (Math.hypot(...want) || 1)); P.v = P.v.map((v, i) => v + (want[i] * k - v) * .6);      // it follows your hand, a few hundredths of a second behind
    const turn = times(P.toQ, [P.q[0], -P.q[1], -P.q[2], -P.q[3]]), s = turn[0] < 0 ? -1 : 1, half = Math.hypot(turn[1], turn[2], turn[3]), rate = half < 1e-6 ? 0 : 2 * Math.atan2(half, s * turn[0]) * s / half * .4 / DT, most = Math.min(1, 25 / (rate * half || 1)); P.w = P.w.map((w, i) => w + (turn[i + 1] * rate * most - w) * .6);
    if (before && this.k.help) this.palmSpeed(d.qpos).forEach((v, i) => { d.qvel[i] += (v - before[i]) * this.k.help });      // a little help: part of every jerk of your hand carries him along instead of pulling his hands away
    const q = Array.from(d.qpos.slice(0, 3)), [u, v, w] = this.onPalm(q), [a, b] = this.k.palm; this.offMiddle = Math.hypot(u - MIDDLE, v); { const A = axes(P.q), c = Math.cos(this.yaw), s = Math.sin(this.yaw), X = A[0][0] * (u - MIDDLE) + A[1][0] * v, Y = A[0][1] * (u - MIDDLE) + A[1][1] * v; this.offTo = [c * X + s * Y, c * Y - s * X] }      // how far he is from the middle, seen his way
    this.riding = !this.hung && axes(P.q)[2][2] > .5 && u > -a - .02 && u < a + .08 && Math.abs(v) < b + .02 && w > -.03 && w < .12;
    const on = P.solid ? 1 : 0; if (on !== this.palmSolid) { this.palmSolid = on; const g = this.id('your_palm'); for (let i = 0; i < 11; i++) this.m.geom_conaffinity[g + i] = on }
    if (this.onto && this.goal && this.palmLow && !this.goals.length) { const f = axes(P.q)[0]; this.goal = this.final = [P.p[0] + f[0] * MIDDLE, P.p[1] + f[1] * MIDDLE] }
    if (this.palmLow && this.waits > .35 && !this.riding && !this.goal && !this.drive && !this.job && !this.trick && !this.next && !this.fell && !this.hung && !this.holding && P.solid) { const f = axes(P.q)[0], to = [P.p[0] + f[0] * MIDDLE, P.p[1] + f[1] * MIDDLE], far = Math.hypot(to[0] - q[0], to[1] - q[1]); if (far < 1.2 && far > .06) { this.walkTo(...to); this.onto = true } }      // your hand waits on the floor near him: he walks onto it
    if (this.riding && !this.palmLow && (this.goal || this.drive || this.job)) this.stop();
  }
  movePalm() {                                        // for each small physics step: where it is, and how fast it goes, so his hands feel it move
    const P = this.palm, j = this.id('your_palm', 'mjOBJ_JOINT'), i = this.m.jnt_qposadr[j], v = this.m.jnt_dofadr[j]; if (!P) { this.d.qpos.set([980, 50, 0, 1, 0, 0, 0], i); this.d.qvel.fill(0, v, v + 6); return }
    const h = DT / SUB; for (let n = 0; n < 3; n++) P.p[n] += P.v[n] * h; const r = times([1, ...P.w.map(w => w * h / 2)], P.q), l = Math.hypot(...r); P.q = r.map(x => x / l); const A = axes(P.q);
    this.d.qpos.set([...P.p.map((x, n) => x - A[2][n] * this.k.palm[2]), ...P.q], i); this.d.qvel.set([...P.v, ...A.map(a => a[0] * P.w[0] + a[1] * P.w[1] + a[2] * P.w[2])], v);
  }
  // steer him: forward is true or false, left goes from -1 to 1. steer() lets go.
  steer(forward, left = 0) { if (this.holding && (forward || left)) this.put('lower'); if (forward || left) { this.job = null; this.again = false } this.drive = forward || left ? { forward, left, straight: this.yaw } : null; if (this.drive) { this.goal = this.next = this.final = this.face = null; this.goals = []; this.arrived = false } }
  // stop walking, then do a trick: hop, leap, wave or dance
  // a hand strokes him: `out` points from him to the hand, `fast` is how fast it strokes. He leans his head into it and closes his eyes
  pet(out, fast, dt) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), way = [c * out[0] + s * out[1], c * out[1] - s * out[0]]; this.love = Math.min(1, (this.love || 0) + dt * (.25 + 2.5 * Math.min(1, fast / .3))); this.petted = .5; this.cheek = (this.cheek || [0, 0]).map((q, i) => q + (way[i] - q) * Math.min(1, dt * 5)) }
  enjoy(q) {                                            // only his head, so he can keep balancing
    if (!(this.love > 0)) return q; this.petted -= DT; if (this.petted < 0) this.love = Math.max(0, this.love - DT * .8); this.sway = (this.sway || 0) + DT; if (this.fell || this.trick || this.caught || this.air) return q;
    const k = this.love, out = [...q]; out[8] = clamp(q[8] * (1 - k) + k * (.45 * this.cheek[1] + .12 * Math.sin(this.sway * 3.2)), this.k.low[8], this.k.high[8]); out[9] = clamp(q[9] + k * (.22 * this.cheek[0] - .12 + .07 * Math.sin(this.sway * 4.1)), this.k.low[9], this.k.high[9]); return out;
  }
  perform(name) { if (this.fell || this.hung) return; if (this.holding) this.put('lower'); this.stop(); this.arrived = false; this.next = name }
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
    const k = this.k.catch, L = this.k.land?.[this.grip], B = this.balancing, v = this.caught?.landing ? L : B ? B.step : k.v[this.grip], [px, py] = this.riding ? this.palmSpeed(this.d.qpos) : [0, 0], X = this.d.qvel[0] - px, Y = this.d.qvel[1] - py, c = Math.cos(this.yaw), s = Math.sin(this.yaw), vx = c * X + s * Y, vy = c * Y - s * X, busy = this.walk > 0, tilt = Math.abs(roll) + Math.abs(pitch); this.shoved = Math.max(0, this.shoved - DT);
    const hard = Math.hypot(busy && vx > 0 ? Math.max(0, vx - .5) : vx, vy) * (busy ? (this.shoved > 0 ? 1 : .3) : 1), trick = this.trick && (this.shoved < .9 || ['hop', 'leap', 'bound', 'sit', 'pull', 'lift', 'lower', 'throw', 'missed'].includes(this.trick.name)) || this.holding || this.hung;
    if (!this.caught && !trick && (this.shoved > 0 || !(this.calm > 0 || this.brake)) && (B ? hard + B.far * this.offMiddle > B.start || tilt > B.tip : hard > k.start || (!busy && !this.trick && tilt > .25))) {
      this.caught = { size: 1, still: 0, at: [[0, 0], [0, 0]], phase: v.hold, first: vy < 0 ? 0 : 1 }; this.trick = this.next = null; this.brake = false; this.face = null;
    }
    // let go in the air: hands out towards where he is flying, and when they touch, quick braking steps. Learned by ../sim/land.py
    if (this.hung) this.air = this.air ? 1 : 0; else if (this.air) {
      const low = Math.min(...['r_palm', 'l_palm'].map(n => this.d.geom_xpos[this.id(n) * 3 + 2])) - this.ground(this.d.qpos[0], this.d.qpos[1]), at = [clamp(L.air_x * vx + L.air_pitch * pitch, -L.reach, L.reach), clamp(L.air_y * vy, -L.reach, L.reach)];
      if (low > .02 && this.air < 100) {
        this.air++; const out = []; for (const s of [-1, 1]) { const [swing, spread, elbow] = this.arm(L.air_ahead + at[0], Math.max(.022, L.air_width + s * at[1]) - this.k.shoulderY, -L.air_height); out.push(swing, spread, elbow, -(swing + elbow) - pitch + L.air_tip * vx) }
        return [...out, 0, v.nod].map((x, i) => clamp(x, this.k.low[i], this.k.high[i]));
      }
      const soft = this.air < 5 || Math.hypot(vx, vy) < .12; this.air = 0; if (!soft && !this.caught) { this.caught = { landing: true, size: 1, still: 0, at: [[...at], [...at]], phase: L.first, first: vy < 0 ? 0 : 1 }; this.calm = 0; return this.save(roll, pitch, [wx, wy]) }
    }
    const C = this.caught; if (!C) return null;
    C.still = Math.hypot(vx, vy) < k.calm * 1.5 && tilt < .12 && (!B || this.offMiddle < .03) ? C.still + DT : 0; C.size = C.still > .1 ? Math.max(0, C.size - DT / .3) : 1; if (!C.size) { this.caught = null; this.calm = .15; return null }
    const a = C.size, H = this.k.home, out = [];
    for (const [h, s] of [[0, -1], [1, 1]]) {
      const u = (C.phase + (h === C.first ? 0 : .5)) % 1, at = C.at[h]; let up = 0;
      if (u < v.hold) { at[0] -= v.roll_x * vx * DT; at[1] -= v.roll_y * vy * DT }
      else {
        const q = (u - v.hold) / (1 - v.hold), g = Math.min(1, DT * v.pace / Math.max(1e-3, (1 - v.hold) * (1 - q)) * 1.6); up = v.lift * Math.sin(Math.PI * q);
        at[0] += ((B ? -B.home * this.offTo[0] : 0) + v.far_x * vx + v.pitch_x * pitch + v.spin_x * wy - at[0]) * g; at[1] += ((B ? -B.home * this.offTo[1] : 0) + v.far_y * vy - v.tilt_y * roll - v.spin_y * wx - at[1]) * g;
      }
      const far = C.landing ? L.reach : k.reach; at[0] = clamp(at[0], -far, far); at[1] = clamp(at[1], -far, far); if (s * at[1] < .022 - v.width) at[1] = s * (.022 - v.width);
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
  get balancing() { return this.riding && !(this.palmLow && (this.goal || this.drive || this.job || this.walk > 0)) && this.k.ride }      // up on your hand he uses what ../sim/ride.py learned
  get now() {
    if (this.ready > 0 && this.k.ride) { const s = this.k.ride.stand, out = { ...this.v }; for (const n in s) out[n] += (s[n] - out[n]) * this.ready; return out }      // he gets ready as soon as he stands on your hand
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
    this.stepBall(); this.stepPalm(); this.work();
    this.feelSlope(); if (!this.fell && !this.caught) this.cross();
    let heading = 0;
    if (this.goal && !this.fell) {
      const x = this.goal[0] - d.qpos[0], y = this.goal[1] - d.qpos[1], a = this.yaw - Math.atan2(y, x);
      this.far = Math.hypot(x, y); heading = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -this.k.turn, this.k.turn);
      const ontoHand = this.onto && this.palmLow; if (ontoHand ? this.far * Math.cos(a) < this.k.halt * this.walk + .01 && this.far < .2 : this.far < (this.goals.length ? this.k.pass : .10)) { this.goal = this.goals.shift() || null; if (!this.goal) { this.arrived = true; this.final = null; heading = 0 } }
    }
    if (this.drive && !this.fell) {
      const { forward, left, straight } = this.drive, off = this.yaw - straight;      // with no turn asked for, he keeps the way he faced
      heading = left ? -left * (forward ? .3 : this.k.turn) : clamp(Math.atan2(Math.sin(off), Math.cos(off)), -this.k.turn, this.k.turn);
    }
    const e = this.edge; if (e && e.far < .3 && Math.abs(e.turn) < .7 && this.face === null && (this.goal || (this.drive?.forward && !this.drive.left))) heading = clamp(-1.5 * e.turn, -this.k.turn, this.k.turn);      // square up to an edge
    if (this.face !== null && !this.fell) { const off = this.yaw - this.face; const most = this.job?.close ? .45 : this.k.turn; heading = Math.sin(off) > 0 ? most : -most }
    if (this.goal || this.drive || this.face !== null) heading = clamp(heading, this.turning - this.k.ease, this.turning + this.k.ease);      // no sudden changes
    if ((this.goal || this.drive) && !this.brake) this.turning = heading; else heading = this.turning * this.walk;      // stopping: ease out of a turn, or he trips
    const gyro = d.qvel.slice(3, 6), up = d.xmat[17];
    this.stuckOver = !this.fell && !this.trick && !this.hung && up < .8 ? (this.stuckOver || 0) + DT : 0;      // leaning on something and not coming back up: that is a fall too
    if (!this.fell && (up < .5 || this.stuckOver > 1) && !this.hung && this.trick?.name !== 'pull') { this.holding = null; this.pulling = false; this.again = this.job?.kind === 'crate' || !!this.again; if (this.again) this.job = null; this.fell = true; this.flat = 0; this.rising = null; this.tries = 0; this.trick = this.next = this.drive = this.face = null; this.brake = false }
    const saved = this.fell ? (this.caught = null) : this.save(roll, pitch, gyro);
    if (this.fell || saved) this.walk = 0; else {                             // walk goes from 0 (still) to 1 (full strides); small steps close to a box
      const want = (this.goal || this.drive) && !this.trick && !this.holding && !this.hung && !this.brake && !(this.calm > 0) ? (this.edge && this.edge.far < .3 && this.face === null ? this.k.creep : this.goal && this.onto && this.far < .22 ? .6 : this.goal && Math.abs(heading) > .5 ? this.k.bend : 1) : 0;
      this.walk += clamp(want - this.walk, -DT / .8, DT / .8); if (this.walk < 1e-6) this.walk = 0;
    }
    if (this.walk > 0) this.phase += this.now.pace * DT;
    let q = saved || (this.fell ? this.order : this.targets(roll, pitch, gyro, heading)); if (saved) this.turning = 0;
    if (this.holding) q = this.holding;
    this.rest = this.walk > 0 || saved || this.holding || this.trick || this.fell ? 0 : this.rest + DT;
    if (this.next && this.rest > .3) { this.trick = { name: this.next, t: 0, start: Array.from(this.order), keys: this.next === 'place' ? this.k.sit : this.k.tricks[this.next] }; this.next = null }
    if (this.trick) { q = this.play(roll, pitch, gyro); if (!q) { const { name, keys } = this.trick; this.trick = null; q = keys.at(-1).reflex ? this.targets(roll, pitch, gyro, 0) : keys.at(-1).q; this.finished(name) } }
    if (this.fell) {
      if (!this.rising && (this.flat += DT) > 1) {      // lie still for a second, feel which way he landed, then try
        const l = this.landed; this.tries++;
        this.rising = { t: 0, start: Array.from(this.order).slice(0, 8), move: this.k.getup[this.tries % 2 ? l : { left: 'right', right: 'left' }[l] || l], side: l === 'left' || l === 'right' };
      }
      if (this.rising) {
        const r = this.rise(roll, pitch, gyro);
        if (r) q = [...r.map((x, i) => clamp(x, this.k.low[i], this.k.high[i])), 0, 0];
        else { this.rising = null; this.flat = .5; if (up > .9 && d.geom_xpos[this.skull * 3 + 2] - this.ground(d.qpos[0], d.qpos[1]) > .2) { this.fell = this.pulling = false; this.phase = 0; if (this.job?.kind === 'ball') this.retry(); else if (this.again) { this.again = false; this.tried = (this.tried || 0) + 1; if (this.tried < 6) this.pickUp(); else this.tried = 0 } else if (this.final) this.walkTo(...this.final); this.calm = .3; q = this.targets(roll, pitch, gyro, 0) } }
      }
    }
    d.ctrl.set(this.order); this.order = this.enjoy(q);
    if (this.hung) { const [x, y, z, yaw] = this.hung; d.qpos.set([x, y, z, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2)]); d.qvel.fill(0, 0, 6) }
    for (let i = 0; i < SUB; i++) { this.movePalm(); mj.mj_step(m, d) }
  }
}
