// Real rigid bodies for the coil toy: a rolling cylinder and cars that crush. No drawing here, so it can be tested on its own.
// Contacts are solved as impulses. A car can only push back as hard as its metal holds; past that it folds, for good.
const { sqrt, abs, min, max, sign, hypot } = Math;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], lim = (x, a, b) => x < a ? a : x > b ? b : x;
const mul = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]], mulT = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
export class Body {
  constructor(m, I, p, q = [0, 0, 0, 1]) { Object.assign(this, { m, im: 1 / m, I, p, q, v: [0, 0, 0], w: [0, 0, 0] }); this.turn(); }
  turn() { const [x, y, z, w] = this.q; this.R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; }
  inv(v) { const l = mulT(this.R, v), I = this.I; return mul(this.R, [l[0] / I[0], l[1] / I[1], l[2] / I[2]]); }
  push(J, r, s) { const c = this.inv(cross(r, J)); for (let k = 0; k < 3; k++) { this.v[k] += J[k] * s * this.im; this.w[k] += c[k] * s; } }
  at(r) { const c = cross(this.w, r); return [this.v[0] + c[0], this.v[1] + c[1], this.v[2] + c[2]]; }
  move(dt) { // turning keeps angular momentum, so a spinning coil leans and swings like a gyroscope
    const l = mulT(this.R, this.w), I = this.I, L = mul(this.R, [l[0] * I[0], l[1] * I[1], l[2] * I[2]]), [x, y, z, w] = this.q, [a, b, c] = this.w, h = dt / 2; for (let k = 0; k < 3; k++)this.p[k] += this.v[k] * dt;
    const q = [x + h * (a * w + b * z - c * y), y + h * (b * w + c * x - a * z), z + h * (c * w + a * y - b * x), w - h * (a * x + b * y + c * z)], n = hypot(...q); this.q = q.map(k => k / n); this.turn(); this.w = this.inv(L);
  }
}
const soft = (b, r, n) => b ? b.im + dot(cross(b.inv(cross(r, n)), r), n) : 0;
function contact(a, b, p, n, o) { // n pushes a, and pushes b the other way
  const ra = sub(p, a.p), rb = b && sub(p, b.p), t = abs(n[1]) < .9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0]), l = hypot(...t), t1 = o.t || t.map(k => k / l), t2 = cross(n, t1), vn = dot(a.at(ra), n) - (b ? dot(b.at(rb), n) : 0);
  return { a, b, ra, rb, n, t1, t2, kn: 1 / (soft(a, ra, n) + soft(b, rb, n)), k1: 1 / (soft(a, ra, t1) + soft(b, rb, t1)), k2: 1 / (soft(a, ra, t2) + soft(b, rb, t2)), jn: 0, j1: 0, j2: 0, c1: 0, c2: 0, go: 0, bias: 0, max: 1e12, mu: .5, mu1: o.mu1 ?? o.mu ?? .5, e: vn < -1.5 ? (o.e || 0) * vn : 0, ...o };
}
function solve(C, times) {
  for (let q = 0; q < times; q++)for (const c of C) {
    const { a, b, ra, rb } = c, rel = n => dot(a.at(ra), n) - (b ? dot(b.at(rb), n) : 0), act = (n, j) => { a.push(n, ra, j); b?.push(n, rb, -j); };
    let j = lim(c.jn - (rel(c.n) + c.e - c.bias) * c.kn, 0, c.max); act(c.n, j - c.jn); c.jn = j;
    j = lim(c.j1 - (rel(c.t1) - c.go + c.c1 * c.j1) / (1 / c.k1 + c.c1), -c.mu1 * c.jn, c.mu1 * c.jn); act(c.t1, j - c.j1); c.j1 = j; j = lim(c.j2 - (rel(c.t2) + c.c2 * c.j2) / (1 / c.k2 + c.c2), -c.mu * c.jn, c.mu * c.jn); act(c.t2, j - c.j2); c.j2 = j;
  }
}
// ---- a car as a crushable thing: columns that shorten, ends and sides that fold in ----
export const ZONE = 1.9, EMAX = 1.25, SMAX = .5, CY = .52;
export function crushable(c) { c.end = [new Float32Array(c.nx), new Float32Array(c.nx)]; c.sideIn = [new Float32Array(c.nz), new Float32Array(c.nz)]; return c; }
export const foldZ = (c, i, z) => { const h = c.T.l / 2, d = h - abs(z), E = c.end[z > 0 ? 0 : 1][i], Z = min(ZONE, h); return d > Z || !E ? z : sign(z) * (h - (E + d * (1 - E / Z))); };
export const foldX = (c, j, x) => { const S = c.sideIn[x > 0 ? 0 : 1][j]; return S ? x * (1 - S * abs(x) / (c.T.w / 2) / (c.T.w / 2)) : x; };
export function makeCar(c, x, y, z, yaw) { const T = c.T, k = T.m / 12, h = T.roof; crushable(c); c.b = new Body(T.m, [k * (h * h + T.l * T.l), k * (T.w * T.w + T.l * T.l), k * (h * h + T.w * T.w) * 1.2], [x, y + CY, z], [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]); c.awake = false; c.rest = 0; return c; }
const G = 9.8, STEER = .2, GRIP = 8, ALIGN = .05, FIRM = 250;
export class Hill {
  // ground(x, z) -> height, or -400 for nothing; slope(x) -> d height / d x
  constructor({ ground, slope, tilt, tons, cars, onHit }) {
    const r = .418 * Math.cbrt(tons), w = r * 1.62, m = tons * 1000; Object.assign(this, { ground, slope, cars, onHit, r, w, gy: -G * Math.cos(tilt), gz: -G * Math.sin(tilt), brake: tons < 5 ? .1 : tons < 20 ? .2 : .36, t: 0, hard: 0, grounded: 0, touch: 0 });
    const I = m * (3 * r * r * 1.16 + w * w) / 12; this.coil = new Body(m, [m * r * r * .58, I, I], [0, r, 0]);
  }
  floor(C, b, p, o) { const g = this.ground(p[0], p[2], b === this.coil); if (g < -300) return 0; const s = this.slope(p[0]), l = hypot(s, 1), d = (g - p[1]) / l; if (d < -.03) return 0; const n = [-s / l, 1 / l, 0]; C.push(contact(b, null, p, n, { ...o, bias: d > .01 ? min(3, (d - .01) * 14) : d < 0 ? d * 60 : 0 })); return 1; }
  step(dt) {
    const S = this.coil, { r, w } = this, C = [], ax = [S.R[0], S.R[3], S.R[6]]; this.t += dt; this.touch = 0;
    S.v[1] += this.gy * dt; S.v[2] += this.gz * dt; const sp = hypot(...S.v), drag = 1 - (sp * .002 + .006) * dt; for (let k = 0; k < 3; k++) { S.v[k] *= drag; S.w[k] *= 1 - .006 * dt; }
    const fall = -S.v[1]; let on = 0;
    // Something rolling never grips sideways like something parked: it creeps, in step with how fast it rolls. And a leaning roller
    // steers into its lean. Together they bring the coil back down off the banks, the way a ball comes back in a half pipe.
    const flat = (hypot(ax[0], ax[2]) || 1) * (ax[0] < 0 ? -1 : 1), fw = [ax[2] / flat, 0, -ax[0] / flat], along = dot(S.v, fw), load = S.m * 9.4 * dt / 7, creep = (abs(along) + .3) / load, lean = (this.slope(S.p[0] - ax[0] * w * .4) + this.slope(S.p[0] + ax[0] * w * .4)) / 2, steer = (STEER * lean + ALIGN * fw[0]) * abs(along) / r;
    for (let i = 0; i < 7; i++) { const t = (i / 6 - .5) * w; let x = S.p[0] + ax[0] * t, p; for (let q = 0; q < 2; q++) { const s = this.slope(q ? p[0] : x), l = hypot(s, 1), n = [-s / l, 1 / l, 0], k = dot(n, ax), d = [k * ax[0] - n[0], k * ax[1] - n[1], k * ax[2] - n[2]], h = hypot(...d) || 1; p = [x + d[0] / h * r, S.p[1] + ax[1] * t + d[1] / h * r, S.p[2] + ax[2] * t + d[2] / h * r]; } on += this.floor(C, S, p, { mu: .5, e: .12, t: fw, c1: creep / FIRM, c2: creep / GRIP, go: steer * t * (ax[2] * fw[0] - ax[0] * fw[2]) }); }
    if (on && !this.grounded && fall > 2) this.hard = max(this.hard, fall); this.grounded = on;
    for (const c of this.cars) {
      const b = c.b, T = c.T, far = abs(b.p[2] - S.p[2]) > r + T.l * .5 + 1.2 && hypot(b.p[0] - S.p[0], b.p[2] - S.p[2]) > hypot(r, w / 2) + T.l * .55; if (!far) this.press(C, c, dt);
      if (!c.awake) continue; b.v[1] += this.gy * dt; b.v[2] += this.gz * dt; const k = 1 - .15 * dt; for (let q = 0; q < 3; q++) { b.v[q] *= k; b.w[q] *= 1 - .8 * dt; const m = 14; b.w[q] = lim(b.w[q], -m, m); }
      const fwd = [b.R[2], b.R[5], b.R[8]]; for (const lz of [-.46, 0, .46]) for (const lx of [-.46, .46]) for (const up of [0, 1]) { const i = lx < 0 ? 1 : c.nx - 2, j = lim((lz + .5) * c.nz | 0, 1, c.nz - 2), h = c.top[j * c.nx + i], rat = h / c.top0[j * c.nx + i], wheel = !up && lz && rat > .55; if (!lz && !up && rat > .55) continue; const l = [foldX(c, j, lx * T.w), up ? h : 0, foldZ(c, i, lz * T.l)], q = mul(b.R, [l[0], l[1] - CY, l[2]]), p = [b.p[0] + q[0], b.p[1] + q[1], b.p[2] + q[2]]; const s = this.slope(p[0]), n = [-s / hypot(s, 1), 1 / hypot(s, 1), 0], f = dot(fwd, n), t = [fwd[0] - n[0] * f, fwd[1] - n[1] * f, fwd[2] - n[2] * f], tl = hypot(...t); this.floor(C, b, p, wheel && tl > .3 ? { mu: .65, mu1: this.brake, t: t.map(k => k / tl), e: .1 } : { mu: .5, e: .1 }); }
    }
    // cars that are shoved into each other
    for (let i = 0; i < this.cars.length; i++)for (let j = i + 1; j < this.cars.length; j++) { const a = this.cars[i], b = this.cars[j]; if (!a.awake && !b.awake || abs(a.b.p[2] - b.b.p[2]) > (a.T.l + b.T.l) / 2 + .5) continue; this.bump(C, a, b, dt); }
    solve(C, 9);
    for (const c of C) if (c.car) { const f = c.jn / dt; c.car.load = (c.car.load || 0) + f; if (c.jn > 50) { this.touch = 1; this.onHit?.(c.car, f, [S.p[0] + c.ra[0], S.p[1] + c.ra[1], S.p[2] + c.ra[2]]); } }
    S.move(dt); const lx = this.maxX || 1e9; if (abs(S.p[0]) > lx) { S.p[0] = sign(S.p[0]) * lx; if (S.v[0] * S.p[0] > 0) S.v[0] *= -.2; }
    for (const c of this.cars) if (c.awake) { const b = c.b; b.move(dt); if (abs(b.p[0]) > lx) { b.p[0] = sign(b.p[0]) * lx; if (b.v[0] * b.p[0] > 0) b.v[0] *= -.2; } c.rest = hypot(...b.v) + hypot(...b.w) < .25 ? c.rest + dt : 0; if (c.rest > .8 || b.p[1] < this.lost || b.p[2] - S.p[2] > 110) { c.awake = false; b.v = [0, 0, 0]; b.w = [0, 0, 0]; } }
  }
  // the coil against one car: gather where it digs in, in three strips across the coil, and fold the metal out of its way
  press(C, c, dt) {
    const S = this.coil, b = c.b, T = c.T, { r, w } = this, nx = c.nx, nz = c.nz, k0 = mulT(b.R, sub(S.p, b.p)), cl = [k0[0], k0[1] + CY, k0[2]], al = mulT(b.R, [S.R[0], S.R[3], S.R[6]]), A = T.l / nz * T.w / nx, groups = [0, 1, 2].map(() => ({ f: 0, p: [0, 0, 0], n: [0, 0, 0] })); let hit = 0; const eE = [new Float32Array(nx), new Float32Array(nx)], eS = [new Float32Array(nz), new Float32Array(nz)];
    for (let j = 0; j < nz; j++) { const z0 = ((j + .5) / nz - .5) * T.l; for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x0 = ((i + .5) / nx - .5) * T.w, x = foldX(c, j, x0), z = foldZ(c, i, z0), top = c.top[k], t0 = c.top0[k], low = min(.16, top * .5), ay = cl[1] + (abs(al[0]) > .2 ? (x - cl[0]) / al[0] * al[1] * (abs(al[0]) > .5 ? 1 : 0) : 0), y = lim(ay, low, top), d = [x - cl[0], y - cl[1], z - cl[2]], t = dot(d, al); if (abs(t) > w / 2 + .02) continue;
      const q = [d[0] - al[0] * t, d[1] - al[1] * t, d[2] - al[2] * t], rr = hypot(...q), pen = r - rr; if (pen < -.012 || rr < 1e-3) continue; const n = q.map(k => k / rr), flat = hypot(n[0], n[2]); let f;
      const longways = abs(n[2]) >= abs(n[0]), e = n[2] < 0 ? 0 : 1, s = n[0] < 0 ? 0 : 1, zone = T.l / 2 - abs(z0) < ZONE && (z0 > 0 ? 0 : 1) === e, sidey = abs(x0) > T.w * .2 && (x0 > 0 ? 0 : 1) === s; let done = false;
      if (n[1] > -.72 && longways && zone && c.end[e][i] < EMAX) { const D = max(0, pen) / max(.3, abs(n[2])), dd = (T.l / 2 - abs(z0)) / min(ZONE, T.l / 2); eE[e][i] = max(eE[e][i], min(EMAX - c.end[e][i], D / max(.35, 1 - dd))); f = 105000 * (.5 + 1.2 * c.end[e][i] + 6 * (c.end[e][i] / EMAX) ** 5) * T.w / nx * min(1.2, top) * .55; done = true; }
      else if (n[1] > -.72 && !longways && sidey && c.sideIn[s][j] < SMAX) { const D = max(0, pen) / max(.3, abs(n[0])); eS[s][j] = max(eS[s][j], min(SMAX - c.sideIn[s][j], D)); f = 70000 * (.5 + 2 * c.sideIn[s][j] + 8 * (c.sideIn[s][j] / SMAX) ** 5) * T.l / nz * min(1.2, top) * .5; done = true; }
      if (!done || n[1] < -.5) { const least = t0 * .055 + .02, to = n[1] < -.12 ? max(least, top - max(0, pen) / max(.25, -n[1])) : top, g = 15000 * (t0 / top) ** 1.4 * A * (top <= least * 1.02 ? 40 : 1); if (n[1] < -.12) { if (to < top - 1e-4) { c.top[k] = max(to, top - 60 * dt); c.dirty = true; } f = (f || 0) + g; } else f = (f || 0) + 90000 * A * 4; }
      hit++; const G = groups[lim((t / w + .5) * 3 | 0, 0, 2)]; G.f += f; for (let q = 0; q < 3; q++) { G.n[q] += n[q] * f; G.p[q] += [x, y, z][q] * f; }
    } }
    for (let e = 0; e < 2; e++) { for (let i = 0; i < nx; i++)if (eE[e][i] > 1e-4) { const m = max(eE[e][i], .55 * max(i ? eE[e][i - 1] : 0, i < nx - 1 ? eE[e][i + 1] : 0)); c.end[e][i] = min(EMAX, c.end[e][i] + min(m, 40 * dt)); c.dirty = true; } for (let j = 0; j < nz; j++)if (eS[e][j] > 1e-4) { c.sideIn[e][j] = min(SMAX, c.sideIn[e][j] + min(eS[e][j], 30 * dt)); c.dirty = true; } }
    if (!hit) return; if (!c.awake) { c.awake = true; c.rest = 0; }
    for (const g of groups) { if (!g.f) continue; const l = hypot(...g.n) || 1, n = mul(b.R, g.n.map(k => -k / l)), q = mul(b.R, [g.p[0] / g.f, g.p[1] / g.f - CY, g.p[2] / g.f]); C.push(contact(S, b, [b.p[0] + q[0], b.p[1] + q[1], b.p[2] + q[2]], n, { max: g.f * dt, mu: .3, car: c })); }
  }
  bump(C, a, b, dt) {
    const pts = c => { const n = c.T.l > 8 ? 5 : 3, R = c.T.w * .48, L = c.T.l / 2 - R; return Array.from({ length: n }, (_, i) => { const k = (i / (n - 1) * 2 - 1), l = [0, .12, k * (L - (k ? (k > 0 ? c.end[0][4] : c.end[1][4]) : 0))], q = mul(c.b.R, l); return { p: [c.b.p[0] + q[0], c.b.p[1] + q[1], c.b.p[2] + q[2]], R, e: k > 0 ? 0 : k < 0 ? 1 : -1 }; }); };
    for (const p of pts(a)) for (const q of pts(b)) { const d = sub(p.p, q.p); d[1] *= .4; const l = hypot(...d), pen = p.R + q.R - l; if (pen < 0 || l < .01) continue; const n = d.map(k => k / l), at = [0, 1, 2].map(k => (p.p[k] + q.p[k]) / 2), v = dot(sub(a.b.v, b.b.v), n); for (const [c, s] of [[a, p], [b, q]]) if (s.e >= 0 && v < -2) { const E = c.end[s.e]; for (let i = 0; i < E.length; i++)E[i] = min(EMAX * .8, E[i] - v * dt * .3 * (.8 + .4 * ((i * 7) % 5) / 4)); c.dirty = true; } if (!a.awake || !b.awake) { a.awake = b.awake = true; a.rest = b.rest = 0; } C.push(contact(a.b, b.b, at, n, { max: 260000 * dt, mu: .3, bias: min(1.5, pen * 4) })); }
  }
}
