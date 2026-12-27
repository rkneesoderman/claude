// Your hands in VR: with controllers the fingers follow the buttons, without them your own fingers are tracked. All in the hand's own frame:
// middle of the palm's skin, x along the fingers, y to the left, z out of the palm.
import * as T from 'three';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = .0125, FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];

export class Hand {
  constructor(scene, [a, b, c], right) {
    this.right = right; this.side = right ? -1 : 1; this.p = V(); this.q = new T.Quaternion(); this.v = V(); this.n = V(0, 0, 1); this.x = V(1); this.a = a; this.b = b; this.curl = [0, 0, 0]; this.trail = []; this.fingers = Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => V()));
    const skin = new T.MeshStandardMaterial({ color: 0xffc933, roughness: .75 }), own = this.group = new T.Group(), s = new T.Shape(), r = .03;
    s.moveTo(-a + r, -b * .8); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b * .8); s.quadraticCurveTo(-a, b * .7, -a, 0); s.quadraticCurveTo(-a, -b * .7, -a + r, -b * .8);
    const g = new T.ExtrudeGeometry(s, { depth: c * 2 - .01, bevelSize: .005, bevelThickness: .005, bevelSegments: 5, curveSegments: 16 }); g.translate(0, 0, -c * 2 + .005); own.add(new T.Mesh(g, skin));
    const rod = new T.CylinderGeometry(1, 1, 1, 18, 1, true), knob = new T.SphereGeometry(1, 18, 12), many = (g, n) => { const o = new T.InstancedMesh(g, skin, n); o.frustumCulled = false; own.add(o); return o }; this.rods = many(rod, 15); this.knobs = many(knob, 20);
    own.children.forEach(o => { o.castShadow = o.receiveShadow = true }); own.visible = false; scene.add(own);
  }
  // how the palm lies, from the direction of the fingers and of the thumb
  turn(along, thumb) { const x = along.normalize(), y = thumb.multiplyScalar(this.side).addScaledVector(x, -x.dot(thumb)).normalize(), z = V().crossVectors(x, y); this.q.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); this.x.copy(x); this.n.copy(z) }
  // holding a controller: its grip pose says how your hand is turned. Trigger bends the first finger, grip the others
  fromController(grip, index, rest, dt) {
    const q = grip.getWorldQuaternion(new T.Quaternion()); this.turn(V(0, -1, 0).applyQuaternion(q), V(0, 0, -1).applyQuaternion(q)); this.at(grip.getWorldPosition(V()).addScaledVector(this.n, -.02).addScaledVector(this.x, .01), dt);
    const k = Math.min(1, dt * 14); [index, rest, rest].forEach((c, i) => this.curl[i] += (c - this.curl[i]) * k); const [ci, cr, ct] = this.curl;
    [[.75, 1, ci], [.25, 1.1, cr], [-.25, 1.02, cr], [-.75, .82, cr]].forEach(([y, l, c], i) => { let p = V(this.a - .008, this.side * this.b * y * .97, -R), t = .06; const f = this.fingers[i + 1]; f[0].copy(p); [.05, .034, .03].forEach((len, n) => { t += c * [1.35, 1.6, .9][n]; p = V(p.x + Math.cos(t) * len * l, p.y, p.z + Math.sin(t) * len * l); f[n + 1].copy(p) }) });
    const th = this.fingers[0], y = this.side * this.b; th[0].set(-.03, y * .72, -R); th[1].set(.012 , y * (1.22 - .1 * ct), -R + .012 * ct); th[2].set(.05, y * (1.5 - .6 * ct), -R + .035 * ct); th[3].set(.075, y * (1.62 - 1.0 * ct), -R + .045 * ct); this.closed = rest > .55;
  }
  // your own tracked hand
  fromJoints(hand, dt) {
    const at = n => { const j = hand.joints[n]; return j?.visible ? j.getWorldPosition(V()) : null }, wrist = at('wrist'), i = at('index-finger-phalanx-proximal'), m = at('middle-finger-phalanx-proximal'), l = at('pinky-finger-phalanx-proximal'); if (!wrist || !i || !m || !l) return false;
    this.turn(m.clone().sub(wrist), i.clone().sub(l)); this.at(m.clone().lerp(wrist, .5).addScaledVector(this.n, R), dt); const back = this.q.clone().invert(); let bent = 0;
    FINGERS.forEach((f, n) => { const names = n ? ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']; names.forEach((k, u) => { const w = at(`${f}-${k}`); if (w) this.fingers[n][u].copy(w.sub(this.p).applyQuaternion(back)) }); if (n > 1) bent += this.fingers[n][3].distanceTo(V(.02, 0, 0)) / 3 });
    this.closed = bent < (this.closed ? .1 : .078); return true;
  }
  at(p, dt) {                                          // where it is, and how fast it goes
    const now = performance.now(); if (this.seen > now - 200) this.v.lerp(p.clone().sub(this.p).divideScalar(Math.max(dt, .004)), .4); else { this.v.set(0, 0, 0); this.trail = [] } this.seen = now; this.p.copy(p);
    this.trail = [...this.trail.filter(t => now - t.at < 150), { at: now, v: this.v.clone() }];
  }
  get thrown() { return this.trail.reduce((a, b) => b.v.length() > a.length() ? b.v : a, V()).clone().clampLength(0, 3) }      // the fastest it went just now
  get solid() { return this.fingers.flatMap(([a, b, , d]) => [[a.toArray(), b.toArray()], [b.toArray(), d.toArray()]]) }
  get points() { return [V(0, 0, 0), V(this.a * .8, 0, 0), ...this.fingers.slice(1).flatMap(f => [f[1], f[3]])].map(p => p.clone().applyQuaternion(this.q).add(this.p)) }
  draw(shift) {
    this.group.visible = true; this.group.position.copy(this.p); if (shift) this.group.position.add(shift); this.group.quaternion.copy(this.q); const M = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0); let r = 0, k = 0;
    this.fingers.forEach((f, n) => { const wide = [.0145, .0135, .014, .0135, .012][n]; f.forEach((p, i) => { this.knobs.setMatrixAt(k++, M.compose(p, q.identity(), V(1, 1, 1).multiplyScalar(wide * (i === 3 ? .9 : 1)))); if (!i) return; const o = f[i - 1], d = p.clone().sub(o), l = d.length() || 1e-6; this.rods.setMatrixAt(r++, M.compose(p.clone().add(o).multiplyScalar(.5), q.setFromUnitVectors(up, d.divideScalar(l)), V(wide, l, wide))) }) });
    this.rods.instanceMatrix.needsUpdate = this.knobs.instanceMatrix.needsUpdate = true;
  }
  hide() { this.group.visible = false }
}
