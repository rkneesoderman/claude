// Cars built from bent sheets, plus a grid of columns that lets anything heavy squash them for good.
import { THREE, clamp, lerp, rand } from './core.js';
import { foldX, foldZ, ZONE, EMAX, SMAX } from './roll.js';
// l length, w width, hood height, belt line, roof; cabin: glass foot and roof edge positions along the car (0 front .. 1 back)
export const TYPES = {
  sedan: { l: 4.6, w: 1.82, hood: .82, belt: .95, deck: .98, roof: 1.45, cab: [.27, .44, .7, .86], r: .33, ax: [.19, .8], m: 1500 },
  hatch: { l: 3.9, w: 1.74, hood: .88, belt: .98, deck: .98, roof: 1.5, cab: [.24, .42, .86, .98], r: .31, ax: [.2, .82], m: 1200 },
  jeep: { l: 4.0, w: 1.85, hood: 1.12, belt: 1.14, deck: 1.14, roof: 1.86, cab: [.38, .44, .94, .98], r: .42, ax: [.18, .8], sq: 1, m: 1800 },
  van: { l: 5.0, w: 1.95, hood: 1.05, belt: 1.18, deck: 1.18, roof: 2.1, cab: [.12, .27, .97, .99], r: .35, ax: [.18, .8], sq: 1, m: 2200 },
  pickup: { l: 5.3, w: 1.95, hood: 1.08, belt: 1.12, deck: 1.0, roof: 1.8, cab: [.3, .4, .56, .62], r: .4, ax: [.18, .78], sq: 1, m: 2100 },
  bus: { l: 10.5, w: 2.4, hood: 1.25, belt: 1.35, deck: 1.35, roof: 2.9, cab: [.005, .02, .985, .995], r: .48, ax: [.14, .76], sq: 1, m: 9000 }
};
const NX = 9, prof = (T, u) => { // height of the outer shell at u
  const [a, b, c, d] = T.cab; if (u > a && u < d) { const k = u < b ? (u - a) / (b - a) : u > c ? (d - u) / (d - c) : 1; return lerp(u < b ? T.belt : T.belt, T.roof, k); } return u <= a ? T.hood : T.deck;
};
const paintMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .15, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide });
const darkMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .12, metalness: .2, side: THREE.DoubleSide });
const paint2 = new THREE.MeshPhysicalMaterial({ roughness: .36, metalness: .2, clearcoat: 1, clearcoatRoughness: .08 }), grey0 = new THREE.Color(1, 1, 1), id0 = new THREE.Quaternion();
const tyre = (() => { const p = [[.0, -.09], [.55, -.09], [.6, -.13], [.62, -.45], [.88, -.5], [1, -.36], [1, .36], [.88, .5], [.62, .45], [.6, .13], [.55, .09], [0, .09]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(p, 28); g.rotateZ(Math.PI / 2); const c = [], P = g.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getY(i), P.getZ(i)), a = Math.atan2(P.getZ(i), P.getY(i)), sp = r < .6 && r > .12 && Math.sin(a * 5) > .1; c.push(...(r > .61 ? [.018, .018, .02] : sp ? [.06, .06, .07] : [.55, .57, .6])); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; })();
const tyreMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .3 });

const made = {}; // one template per kind and colour, so a street full of cars is quick to build
export class Car {
  constructor(type, color) {
    const T = this.T = TYPES[type], key = type + color, old = made[key], P = [], C = [], I = [[], []], col = new THREE.Color(color), blk = new THREE.Color(0x0b0d10), gls = new THREE.Color(0x10202a), trim = new THREE.Color(0x1a1c1f), chrome = new THREE.Color(0x9aa2a8);
    this.type = type; const hw = T.w / 2, L = T.l, Z = u => (.5 - u) * L; // front faces +z here
    const sheet = (nu, nv, f, c, mat = 0) => { const b = P.length / 3; for (let j = 0; j <= nv; j++)for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(...p); const q = typeof c === 'function' ? c(i / nu, j / nv) : c; C.push(q.r, q.g, q.b); } for (let j = 0; j < nv; j++)for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; I[mat].push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } };
    const nose = u => { const k = Math.min(u, 1 - u) * L; return clamp(k / .28); }, rnd = u => Math.sqrt(1 - Math.pow(1 - nose(u), 2)); // rounded ends
    const [a, b, c, d] = T.cab, sill = T.r * .85, line = u => (u < a + .02 ? lerp(T.hood * (T.sq ? .95 : .82), T.hood, clamp(u / Math.max(a, .01) * 1.3)) : u > d - .01 ? T.deck : lerp(T.hood, T.belt, clamp((u - a) / .06))) - (1 - rnd(u)) * .22;
    const wid = u => hw * (.86 + .14 * rnd(u)), wells = (u, y) => T.ax.some(x => Math.hypot((u - x) * L, y - T.r) < T.r * 1.22);
    const nu = type === 'bus' ? 60 : 40;
    if (!old) for (const s of [-1, 1]) {
      sheet(nu, 8, (u, v) => { const top = line(u), y = lerp(sill, top, v), bulge = Math.sin(v * Math.PI) * .05 - (v > .92 ? .03 : 0) - (v < .1 ? .05 : 0); let x = wid(u) + bulge; if (wells(u, y)) x -= .16; return [s * x, y, Z(u)]; }, (u, v) => { const y = lerp(sill, line(u), v); return wells(u, y) || v < .1 ? blk : Math.abs(u - lerp(a, d, .52)) < .006 || Math.abs(u - lerp(a, d, .16)) < .006 ? trim : type === 'bus' && v > .55 && v < .7 ? trim : col; });
      // glasshouse side: glass with painted pillars
      const lean = T.sq ? .06 : .2, gx = (u, v) => s * (hw - .03 - lean * v), foot = q => lerp(a + .01, d - .01, q), head = q => lerp(b, c, q);
      sheet(24, 5, (q, v) => { const u = lerp(foot(q), head(q), v); return [gx(u, v), lerp(T.belt - .03, T.roof - .06, v), Z(u)]; }, gls, 1);
      const pil = type === 'bus' ? [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] : type === 'van' ? [0, .3, .5, .75, 1] : type === 'pickup' ? [0, .55, 1] : [0, .47, .85, 1];
      for (const k of pil) { const w = .022 * 4.5 / L * (k === 0 || k === 1 ? 1.3 : 1); sheet(1, 5, (q, v) => { const kk = clamp(k + (q - .5) * w * 2.4, 0, 1), u = lerp(foot(kk), head(kk), v); return [gx(u, v) + s * .012, lerp(T.belt - .03, T.roof - .04, v), Z(u)]; }, col); }
      if (type === 'van') sheet(8, 4, (q, v) => { const k = lerp(.5, .98, q), u = lerp(foot(k), head(k), v); return [gx(u, v) + s * .014, lerp(T.belt - .03, T.roof - .05, v), Z(u)]; }, col);
      // mirror, handles
      sheet(3, 2, (q, v) => [s * (hw + .03 + .16 * q), T.belt + .02 + .13 * v, Z(a + .06) - .02], trim); for (const k of [.42, .72]) sheet(2, 1, (q, v) => [s * (hw + .055), T.belt - .15 + .035 * v, Z(lerp(a, d, k)) + .16 * q], chrome);
    }
    // bonnet, boot, roof, screens, nose and tail
    if (!old) { sheet(8, 26, (v, u) => { const x = v * 2 - 1; const uu = u, inC = uu > a + .005 && uu < d - .005; return [x * wid(uu) * .985, line(uu) + (1 - x * x) * .05 - (inC ? .06 : 0) - (type === 'pickup' && uu > d + .02 && uu < .985 && Math.abs(x) < .9 ? .45 : 0), Z(uu)]; }, (v, u) => { const x = Math.abs(v * 2 - 1); return u < a && Math.abs(x - .72) < .07 && !T.sq ? new THREE.Color().copy(col).multiplyScalar(.7) : type === 'pickup' && u > d + .02 && x < .88 ? blk : col; });
    sheet(8, 10, (v, q) => { const x = v * 2 - 1, u = lerp(b - .01, c + .01, q); return [x * (hw - .02 - (T.sq ? .06 : .2)), T.roof - .05 + (1 - x ** 4) * .05 + Math.sin(q * Math.PI) * .03, Z(u)]; }, col);
    const scr = (u0, u1) => sheet(8, 5, (v, q) => { const x = v * 2 - 1; return [x * (hw - .05 - (T.sq ? .06 : .2) * q), lerp(T.belt - .02, T.roof - .035, q), Z(lerp(u0, u1, q)) + (1 - x * x) * .05 * Math.sign(.5 - u0)]; }, gls, 1); scr(a, b); scr(d, c);
    const end = (u, s, lamp) => { const top = line(u); sheet(10, 6, (v, q) => { const x = v * 2 - 1; return [x * wid(u), lerp(sill, top, q), Z(u) + s * (.1 * (1 - x * x) + .02)]; }, (v, q) => { const x = Math.abs(v * 2 - 1); return q > .55 && q < .95 && x > .55 && x < .98 ? lamp : q < .35 ? trim : s > 0 && q > .5 && q < .85 && x < .5 ? blk : col; }); sheet(6, 2, (v, q) => { const x = v * 2 - 1; return [x * hw * .98, sill + .06 + q * .17, Z(u) + s * (.16 + .06 * (1 - x * x))]; }, T.sq ? trim : col); };
    end(0, 1, new THREE.Color(2.2, 2.1, 1.8)); end(1, -1, new THREE.Color(.75, .02, .02));
    sheet(2, 8, (v, u) => [(v * 2 - 1) * hw * .9, sill - .02, Z(lerp(.02, .98, u))], blk);
    // seats and a dashboard, for when the windows are gone
    const seat = new THREE.Color(0x4a3b2e), rows = type === 'bus' ? [.12, .24, .36, .48, .6, .72, .84, .94] : type === 'pickup' ? [.62] : [.42, .82], path = [[.42, .42], [.36, .5], [-.12, .47], [-.2, .55], [-.3, 1.02], [-.38, 1.0], [-.34, .5]];
    for (const k of rows) for (const s of [-1, 1]) sheet(3, 6, (v, q) => { const [z, y] = path[Math.round(q * 6)]; return [s * hw * .45 + (v - .5) * hw * .72, y + (type === 'bus' ? .4 : T.sq ? .2 : 0), Z(lerp(a, d, k)) + z]; }, seat);
    sheet(6, 2, (v, q) => [(v * 2 - 1) * hw * .86, T.belt - .22 + q * .2, Z(a + .05) - .1 - q * .18], blk); }
    const g = this.g = new THREE.BufferGeometry(); this.base = old ? old.base : new Float32Array(P); g.setAttribute('position', new THREE.BufferAttribute(this.base.slice(), 3)); g.setAttribute('color', old ? new THREE.BufferAttribute(old.C.slice(), 3) : new THREE.Float32BufferAttribute(C, 3)); const [i0, i1] = this.idx = old ? old.idx : I; g.setIndex(old ? new THREE.BufferAttribute(old.I.slice(), 1) : [...i0, ...i1]); g.addGroup(0, i0.length, 0); g.addGroup(i0.length, i1.length, 1); if (old) g.setAttribute('normal', new THREE.BufferAttribute(old.N.slice(), 3)); else g.computeVertexNormals(); this.shards = 1; this.gone = {};
    this.group = new THREE.Group(); this.mesh = new THREE.Mesh(g, [paintMat, darkMat]); this.mesh.castShadow = this.mesh.receiveShadow = true; this.group.add(this.mesh);
    this.wheels = []; for (const x of T.ax) for (const s of [-1, 1]) { const w = new THREE.Mesh(tyre, tyreMat); w.scale.set(.24, T.r, T.r); w.position.set(s * (hw - .1), T.r, Z(x)); w.userData.z = w.position.z; w.castShadow = true; this.group.add(w); this.wheels.push(w); }
    if (type === 'jeep') { const w = new THREE.Mesh(tyre, tyreMat); w.scale.set(.22, T.r * .95, T.r * .95); w.rotation.y = Math.PI / 2; w.position.set(0, .95, -L / 2 - .16); w.castShadow = true; this.group.add(w); this.spare = w; }
    // columns: top0 = original height, top = height now
    this.nz = Math.round(L / .2); this.nx = NX; this.top0 = new Float32Array(this.nz * NX); for (let j = 0; j < this.nz; j++)for (let i = 0; i < NX; i++)this.top0[j * NX + i] = prof(T, .5 - ((j + .5) / this.nz - .5)); this.top = this.top0.slice(); this.color = col; this.v = new THREE.Vector3(); this.spin = 0; this.hit = 0; this.dirty = false;
    if (old) { this.jit = old.jit; return; } this.jit = new Float32Array(P.length); const h = (x, y, z) => { const q = Math.sin(x * 12.99 + y * 78.23 + z * 37.7) * 43758.5; return q - Math.floor(q) - .5; }; for (let i = 0; i < P.length; i += 3)for (let k = 0; k < 3; k++)this.jit[i + k] = h(Math.round(P[i] * 5) + k * 17, Math.round(P[i + 1] * 5), Math.round(P[i + 2] * 5)); made[key] = { base: this.base, C: g.attributes.color.array.slice(), N: g.attributes.normal.array.slice(), I: g.index.array.slice(), idx: this.idx, jit: this.jit };
  }
  ratioAt(x, z) { // smooth lookup
    const T = this.T, fx = clamp((x / T.w + .5) * NX - .5, 0, NX - 1), fz = clamp((z / T.l + .5) * this.nz - .5, 0, this.nz - 1), i = Math.min(NX - 2, fx | 0), j = Math.min(this.nz - 2, fz | 0), a = fx - i, b = fz - j, r = (q, k) => this.top[k * NX + q] / this.top0[k * NX + q]; return lerp(lerp(r(i, j), r(i + 1, j), a), lerp(r(i, j + 1), r(i + 1, j + 1), a), b);
  }
  rebuild() {
    const T = this.T, p = this.g.attributes.position.array, b = this.base, q = this.jit, E = this.end, h = T.l / 2, Z = Math.min(ZONE, h), nx = this.nx, nz = this.nz;
    for (let i = 0; i < p.length; i += 3) {
      const X = b[i], Y = b[i + 1], z0 = b[i + 2], r = this.ratioAt(X, z0), k = 1 - r; let c = k * .2, x = X * (1 + k * .22), z = z0 * (1 + k * .05), y = Y * r;
      if (E) { // ends concertina: shorter, thrown up into folds, and wider
        const f = clamp((X / T.w + .5) * nx - .5, 0, nx - 1), a = Math.min(nx - 2, f | 0), s = z0 > 0 ? 0 : 1, e = lerp(E[s][a], E[s][a + 1], f - a), d = h - Math.abs(z0);
        if (e > .01 && d < Z) { const m = e / EMAX, t = Math.max(0, d / Z), w = Math.sin(t * 15 + X * 1.3) * (1 - t); z = Math.sign(z0) * (h - (e + d * (1 - e / Z))); y += (Y > .5 ? .26 : .07) * m * w * r + m * .1 * (1 - t) * r; x *= 1 + .09 * m * (1 - t) * (1 + w); c = Math.max(c, m * .15 * (1 - t * .7)); }
        const j = clamp((z0 / T.l + .5) * nz | 0, 0, nz - 1), S = this.sideIn[X > 0 ? 0 : 1][j]; if (S > .01) { const g = Math.abs(X) / (T.w / 2); x -= Math.sign(X) * S * g * (.75 + .5 * Math.sin(Y * 7 + z0 * 3)); c = Math.max(c, S / SMAX * .1); }
      }
      p[i] = x + q[i] * c; p[i + 1] = Math.max(.03, y + q[i + 1] * c * .8 * Math.min(1, r * 2)); p[i + 2] = z + q[i + 2] * c;
    }
    this.smash(); this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.dirty = false;
    for (const w of this.wheels) if (w.parent === this.group) { const r = this.ratioAt(w.position.x, w.userData.z); if (E) w.position.z = foldZ(this, clamp((w.position.x / T.w + .5) * nx | 0, 0, nx - 1), w.userData.z); if (r < .8) { w.rotation.z = Math.sign(w.position.x) * (1 - r) * 1.7; w.position.y = Math.max(.14, this.T.r * Math.max(r, .4)); } }
  }
  // glass does not bend: any pane whose frame has moved is gone
  smash() {
    const [i0, i1] = this.idx, b = this.base, E = this.end, I = this.g.index.array; let n = i0.length; const whole = E && Math.max(...E[0], ...E[1]) > .4;
    for (let k = 0; k < i1.length; k += 3) { const v = i1[k] * 3, r = this.ratioAt(b[v], b[v + 2]), j = clamp((b[v + 2] / this.T.l + .5) * this.nz | 0, 0, this.nz - 1); if (whole || r < .94 + this.jit[v] * .06 || E && this.sideIn[b[v] > 0 ? 0 : 1][j] > .06) continue; I[n++] = i1[k]; I[n++] = i1[k + 1]; I[n++] = i1[k + 2]; }
    this.shards = (n - i0.length) / i1.length; this.g.groups[1].count = n - i0.length; this.g.index.needsUpdate = true;
  }
  // a door, bonnet or bumper comes away and leaves a dark hole. Says where it was, or null if it had already gone
  tear(name) {
    if (this.gone[name]) return null; this.gone[name] = 1; const T = this.T, [a, , , d] = T.cab, b = this.base, C = this.g.attributes.color, hw = T.w / 2, u = z => .5 - z / T.l, mid = lerp(a, d, .5), s = name[1] === 'L' ? -1 : 1;
    const B = { h: (x, y, z) => y > T.hood * .78 && u(z) < a - .01 && Math.abs(x) < hw * .86, d: (x, y, z) => x * s > hw * .78 && y > T.r + .1 && y < T.belt - .05 && u(z) > a + .02 && u(z) < mid, e: (x, y, z) => x * s > hw * .78 && y > T.r + .1 && y < T.belt - .05 && u(z) > mid && u(z) < d - .04, f: (x, y, z) => z > T.l / 2 + .02 && y < T.r + .35, r: (x, y, z) => z < -T.l / 2 - .02 && y < T.r + .35 }[name[0]];
    let n = 0; const o = [0, 0, 0], p = this.g.attributes.position.array; for (let i = 0; i < b.length; i += 3) if (B(b[i], b[i + 1], b[i + 2])) { const k = .02 + .03 * Math.abs(this.jit[i]); C.array[i] = k; C.array[i + 1] = k; C.array[i + 2] = k * 1.1; for (let q = 0; q < 3; q++)o[q] += p[i + q]; n++; } C.needsUpdate = true; return n ? o.map(x => x / n) : null;
  }
  get flat() { let s = 0, n = 0; for (let i = 0; i < this.top.length; i++) { s += this.top[i] / this.top0[i]; n++; } return s / n; }
}

// Torn-off panels: real sheets that tumble, slide and come to lie flat.
const panel = (w, l, bow, thick, bent) => { const g = new THREE.BoxGeometry(w, thick, l, 6, 1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, z = p.getZ(i) / l * 2; p.setY(i, p.getY(i) - x * x * bow - z * z * bow * .4 + bent * Math.sin(x * 4.1 + z * 2.7) + bent * .8 * Math.sin(z * 5.3 - x)); } g.computeVertexNormals(); return g; };
export class Parts {
  constructor(par, each) { this.o = new THREE.Object3D(); this.sets = { h: panel(1.35, 1.1, .1, .035, .07), d: panel(.62, 1.02, .07, .05, .045), f: panel(1.7, .22, .1, .14, .05) }; this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    for (const k in this.sets) { const m = new THREE.InstancedMesh(this.sets[k], paint2, each); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; par.add(m); this.sets[k] = { m, l: Array(each).fill(null), i: 0 }; } this.sets.e = this.sets.d; this.sets.r = this.sets.f; this.clear(); }
  clear() { this.o.scale.setScalar(0); this.o.updateMatrix(); for (const k of ['h', 'd', 'f']) { const s = this.sets[k]; s.l.fill(null); for (let i = 0; i < s.l.length; i++) { s.m.setMatrixAt(i, this.o.matrix); s.m.setColorAt(i, grey0); } s.m.instanceMatrix.needsUpdate = true; s.m.instanceColor.needsUpdate = true; } }
  add(k, p, v, q, color) { const s = this.sets[k], i = s.i++ % s.l.length; s.l[i] = { p: p.clone(), v: v.clone(), q: q.clone(), w: new THREE.Vector3(rand(-9, 9), rand(-5, 5), rand(-9, 9)), still: 0 }; s.m.setColorAt(i, color); s.m.instanceColor.needsUpdate = true; }
  update(dt, floor, slope, gz = 0) {
    const { o, q, a, v } = this; for (const k of ['h', 'd', 'f']) { const s = this.sets[k]; let any = false; s.l.forEach((b, i) => {
      if (!b || b.still > .6) return; any = true; b.v.y -= 9.8 * dt; b.v.z -= gz * dt; b.p.addScaledVector(b.v, dt); const t = b.w.length() * dt; if (t > 1e-5) b.q.premultiply(q.setFromAxisAngle(a.copy(b.w).normalize(), t));
      const f = floor(b.p.x, b.p.z) + .07; if (b.p.y < f && b.p.y > f - 3) { b.p.y = f; const hard = -b.v.y; b.v.y = hard > 1.2 ? hard * .25 : 0; const m = Math.exp(-dt * (hard > 1 ? 9 : 2.6)); b.v.x *= m; b.v.z *= m; b.w.multiplyScalar(Math.exp(-dt * 7)); const n = v.set(-slope(b.p.x), 1, 0).normalize(), u = a.copy(this.up).applyQuaternion(b.q); if (u.dot(n) < 0) n.negate(); q.setFromUnitVectors(u, n); b.q.premultiply(q.slerp(id0, Math.exp(-dt * 9))); if (Math.hypot(b.v.x, b.v.z) < .35) b.still += dt; }
      o.position.copy(b.p); o.quaternion.copy(b.q); o.scale.setScalar(b.p.y < -120 ? 0 : 1); o.updateMatrix(); s.m.setMatrixAt(i, o.matrix); }); if (any) s.m.instanceMatrix.needsUpdate = true; }
  }
}
