// Runs the body in MuJoCo and lets a trained brain drive it. No drawing here, so it also runs in Node.
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Splits the file of saved brains (base64 text) into one set of weights per practice stage.
export function readBrains(text, info) {
  const f = new Float32Array(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer), s = info.sizes, out = [];
  let k = 0;
  const take = n => f.subarray(k, k += n);
  for (const meta of info.brains) {
    const b = { ...meta, mean: take(s[0]), sd: take(s[0]), layers: [] };
    for (let i = 0; i < 3; i++) b.layers.push({ w: take(s[i] * s[i + 1]), b: take(s[i + 1]), n: s[i], m: s[i + 1] });
    out.push(b);
  }
  return out;
}

function forward(brain, x) {
  let h = x;
  brain.layers.forEach(({ w, b, n, m }, l) => {
    const o = Float32Array.from(b);
    for (let i = 0; i < n; i++) { const v = h[i]; if (v) for (let j = 0, k = i * m; j < m; j++) o[j] += v * w[k + j]; }
    if (l < 2) for (let j = 0; j < m; j++) if (o[j] < 0) o[j] = Math.exp(o[j]) - 1;
    h = o;
  });
  return h;
}

export class Walker {
  // ground: {height(x, y)}; belt: true when the model has a treadmill
  constructor(mj, xml, info, { height = () => 0, belt = false } = {}) {
    Object.assign(this, { mj, info, height, belt });
    this.model = mj.MjModel.from_xml_string(xml);
    this.data = new mj.MjData(this.model);
    this.nj = info.stand.length;
    this.cdt = info.dt * info.sub;
    this.brain = null;
    this.beltSpeed = 0;
    this.help = 0; // practice harness, 0 to 1; the tests never use it
    this.place(0, 0, 0);
  }
  dispose() { this.data.delete(); this.model.delete(); }

  place(x, y, yaw) {
    const { mj, model, data, info } = this;
    mj.mj_resetData(model, data);
    const q = data.qpos;
    q[0] = x; q[1] = y;
    let g = -1e9;
    for (const dx of [-.15, 0, .15]) for (const dy of [-.12, .12]) g = Math.max(g, this.height(x + dx, y + dy));
    q[2] = .917 + g;
    q[3] = Math.cos(yaw / 2); q[4] = q[5] = 0; q[6] = Math.sin(yaw / 2);
    for (let i = 0; i < this.nj; i++) q[7 + i] = info.stand[i];
    mj.mj_forward(model, data);
    this.act = new Float32Array(this.nj);
    this.v = this.vgoal = 0; this.yaw = this.yawgoal = yaw;
    this.phase = 0; this.jump = -1; this.limp = false;
    this.time = 0; this.fallen = 0;
    this.touch = [1, 1];
  }
  push(dx, dy) { this.data.qvel[0] += dx; this.data.qvel[1] += dy; }
  startJump() { if (this.jump < 0 && !this.fallen) { this.jump = 0; return true; } return false; }
  get pos() { return this.data.qpos; }
  get headHeight() { const s = this.head; return this.data.site_xpos[s * 3 + 2] - this.height(this.pos[0], this.pos[1]); }
  get head() { return this._h ??= this.model.site('face').id; }

  observe() {
    const { data: d, info } = this, q = d.qpos, u = d.qvel, o = new Float32Array(info.sizes[0]);
    const [w, x, y, z] = [q[3], q[4], q[5], q[6]];
    const yaw = Math.atan2(2 * (x * y + w * z), 1 - 2 * (y * y + z * z)), c = Math.cos(yaw), s = Math.sin(yaw);
    this.up = 1 - 2 * (x * x + y * y); this.heading = yaw;
    const vx = u[0] + this.beltSpeed, vy = u[1];
    const hs = info.scan.map(([a, b]) => this.height(q[0] + c * a - s * b, q[1] + s * a + c * b));
    const base = (hs[0] + hs[1]) / 2;
    this.high = q[2] - base;
    let k = 0;
    const put = v => { o[k++] = v; };
    put(2 * (x * z - w * y)); put(2 * (y * z + w * x)); put(this.up);
    put(this.high - .9);
    put(c * vx + s * vy); put(-s * vx + c * vy); put(u[2]);
    for (let i = 3; i < 6; i++) put(u[i] * .3);
    for (let i = 0; i < this.nj; i++) put(q[7 + i] - info.stand[i]);
    for (let i = 0; i < this.nj; i++) put(u[6 + i] * .1);
    put(this.touch[0]); put(this.touch[1]);
    const mov = this.v > .1 ? 1 : 0, ph = 2 * Math.PI * this.phase, err = wrap(this.yaw - yaw);
    const on = this.jump >= 0 ? 1 : 0, jp = Math.max(0, this.jump) / info.jumpT * 2 * Math.PI;
    for (const v of [Math.sin(ph) * mov, Math.cos(ph) * mov, this.v, Math.sin(err), Math.cos(err), on, Math.sin(jp) * on, Math.cos(jp) * on]) put(v);
    for (const h of hs) put(h - base);
    for (let i = 0; i < this.nj; i++) put(this.act[i]);
    return o;
  }
  think(o) { // the scene and its mirror image, averaged, so left and right are always treated alike
    const b = this.brain, { obsMirror: M, obsSign: S, mirror: J, mirrorSign: T } = this.info, n = o.length;
    const norm = f => Float32Array.from({ length: n }, (_, i) => clamp((f(i) - b.mean[i]) / b.sd[i], -6, 6));
    const p = forward(b, norm(i => o[i])), r = forward(b, norm(i => o[M[i]] * S[i]));
    return p.map((v, i) => clamp(.5 * (v + r[J[i]] * T[i]), -4, 4));
  }
  // One brain step: 1/40 s.
  step() {
    const { mj, model, data: d, info, cdt } = this;
    const obs = this.observe();
    const go = (a, b, r) => a + clamp(b - a, -r * cdt, r * cdt);
    this.act = this.brain ? this.think(obs) : new Float32Array(this.nj);
    this.v = go(this.v, this.vgoal, 1.5);
    this.yaw += clamp(wrap(this.yawgoal - this.yaw), -1.5 * cdt, 1.5 * cdt);
    this.phase = this.v > .1 ? (this.phase + cdt * (.55 + .28 * this.v)) % 1 : 0;
    if (this.jump >= 0 && (this.jump += cdt) > info.jumpT) this.jump = -1;
    const off = this.limp || this.fallen > .25, ctrl = d.ctrl;
    for (let m = 0; m < info.arms.length; m++) {
      let L = 0;
      const a = info.arms[m];
      for (let i = 0; i < this.nj; i++) if (a[i]) L += a[i] * (info.stand[i] + info.scale[i] * this.act[i]);
      ctrl[m] = off ? 1 : L; // a muscle asked to be long does not pull
    }
    const bq = 7 + this.nj, bv = 6 + this.nj;
    this.harness();
    for (let i = 0; i < info.sub; i++) {
      if (this.belt) { d.qpos[bq] = 0; d.qvel[bv] = -this.beltSpeed; }
      mj.mj_step(model, d);
    }
    this.touch = [d.sensordata[0] > 5 ? 1 : 0, d.sensordata[1] > 5 ? 1 : 0];
    this.time += cdt;
    this.effort = Array.from(d.actuator_force, (f, i) => clamp(-f / info.muscles[i].max, 0, 1));
    const z = d.xmat[2 * 9 + 8]; // how upright the chest is
    if (this.fallen || z < .3 || this.headHeight < (this.jump >= 0 ? .85 : 1.05)) this.fallen += cdt;
  }
  // The support used in training: steadies the hips and tows gently toward the wanted speed.
  harness() {
    const f = this.data.xfrc_applied, k = this.help, u = this.data.qvel, R = this.data.xmat;
    if (!k) { if (this.held) { f.fill(0); this.held = false; } return; }
    this.held = true;
    const M = (r, c) => R[9 + r * 3 + c], w = [0, 1, 2].map(r => M(r, 0) * u[3] + M(r, 1) * u[4] + M(r, 2) * u[5]);
    f[6] = k * 250 * clamp(this.v * Math.cos(this.yaw) - u[0], -1, 1);
    f[7] = k * 250 * clamp(this.v * Math.sin(this.yaw) - u[1], -1, 1);
    f[9] = k * (700 * M(1, 2) - 70 * w[0]);
    f[10] = k * (-700 * M(0, 2) - 70 * w[1]);
    f[11] = k * (-21 * w[2] + 60 * wrap(this.yaw - this.heading));
  }
  // Steer toward a spot. Returns the distance left.
  steer(x, y, speed) {
    const dx = x - this.pos[0], dy = y - this.pos[1], far = Math.hypot(dx, dy);
    if (far > .35) this.yawgoal = Math.atan2(dy, dx);
    const turn = Math.max(.25, Math.cos(wrap(this.yawgoal - (this.heading ?? 0))));
    this.vgoal = far < .3 ? 0 : clamp(far * .9, .35, speed) * turn;
    return far;
  }
}
