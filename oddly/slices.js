// Solid things you can really cut: shared by the sand and the glass. Each piece is a list of flat faces
// that a plane splits in two, with Rapier doing the falling.
import { THREE, clamp, rand, ease, steel } from './core.js';
import { split } from './soap.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Slices {
  constructor(R, S, o) { this.R = R; this.S = S; this.o = o; this.list = []; }
  reset() { this.list.slice().forEach(p => this.drop(p)); this.world?.free(); const R = this.R; this.world = new R.World({ x: 0, y: -14, z: 0 }); const g = this.world.createRigidBody(R.RigidBodyDesc.fixed()); this.world.createCollider(R.ColliderDesc.roundCuboid(1.95, 4.4, 1.95, .1).setTranslation(0, -4.5, 0).setFriction(.6), g); }
  add(faces, pos, rot, extra = {}) {
    const R = this.R, c = V(), seen = new Set, pts = []; for (const f of faces) for (const p of f.v) { const k = p.x.toFixed(3) + p.y.toFixed(3) + p.z.toFixed(3); if (!seen.has(k)) { seen.add(k); pts.push(p); c.add(p); } } if (pts.length < 4) return null; c.divideScalar(pts.length);
    const hop = Math.max(1, Math.ceil(pts.length / 90)), use = pts.filter((_, i) => i % hop === 0), flat = new Float32Array(use.flatMap(p => [p.x - c.x, p.y - c.y, p.z - c.z])), desc = R.ColliderDesc.convexHull(flat); if (!desc) return null;
    const at = c.clone().applyQuaternion(rot).add(pos), b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(rot).setLinearDamping(.2).setAngularDamping(this.o.spin ?? 1.4)); this.world.createCollider(desc.setFriction(this.o.grip ?? .5).setRestitution(this.o.bounce ?? 0).setDensity(1), b);
    const box = new THREE.Box3().setFromPoints(pts), m = this.o.mesh(faces, c, extra); m.castShadow = m.receiveShadow = true; this.S.add(m); const p = { faces, c, b, m, v: 0, age: 0, size: box.getSize(V()), ...extra }; this.list.push(p); this.sync(p); return p;
  }
  sync(p) { p.m.position.copy(p.b.translation()); p.m.quaternion.copy(p.b.rotation()); }
  origin(p) { return p.m.position.clone().sub(p.c.clone().applyQuaternion(p.m.quaternion)); }
  drop(p) { const i = this.list.indexOf(p); if (i < 0) return; this.S.remove(p.m); p.m.traverse(q => q.geometry?.userData.own && q.geometry.dispose()); this.world.removeRigidBody(p.b); this.list.splice(i, 1); }
  // split one piece by a plane in the set's space; returns both halves or null
  halve(p, n, d, push = 0, extra = {}) {
    const q = p.m.quaternion.clone(), org = this.origin(p), [a, b] = split(p.faces, n.clone().applyQuaternion(q.clone().invert()), d - n.dot(org)); if (!a || !b) return null; const lv = V().copy(p.b.linvel()), av = p.b.angvel(), keep = { ...p.keep, ...extra }; this.drop(p); const out = [this.add(a, org, q, { ...keep, keep }), this.add(b, org, q, { ...keep, keep })];
    if (out[0] && out[1]) { const ma = out[0].b.mass(), mb = out[1].b.mass(), t = ma + mb; out.forEach((o, i) => { o.b.setLinvel(lv.clone().addScaledVector(n, i ? push * ma / t : -push * mb / t), true); o.b.setAngvel(av, true); }); out.thin = ma < mb ? out[0] : out[1]; out.side = ma < mb ? -1 : 1; out.share = Math.min(ma, mb) / t; } return out;
  }
  cut(x, push) { const n = V(1, 0, 0); let k = 0, thin = null; for (const p of [...this.list]) { if (this.list.length > (this.o.max ?? 260)) break; const r = this.halve(p, n, x, push); if (!r || !r.thin) continue; k++; if (r.share < .42) { r.thin.b.setAngvel({ x: 0, y: 0, z: -r.side * push * 3.2 }, true); r.thin.cut = true; if (!thin || r.thin.size.y > thin.size.y) thin = r.thin; } } return { k, thin }; }
  // break a piece into rough lumps with random planes, all on paper first so only the final lumps get built
  crack(p, times) {
    const info = f => { const b = new THREE.Box3(), c = V(); let n = 0; for (const q of f) for (const v of q.v) { b.expandByPoint(v); c.add(v); n++; } const s = b.getSize(V()); return { f, c: c.divideScalar(n), s, vol: s.x * s.y * s.z }; }, L = [info(p.faces)];
    for (let i = 0; i < times; i++) { L.sort((a, b) => b.vol - a.vol); const q = L[0], n = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); if (q.s.x > 2 * q.s.z) n.x *= 3; if (q.s.y > 2 * Math.min(q.s.x, q.s.z)) n.y *= 3; n.normalize(); const [a, b] = split(q.f, n, n.dot(q.c) + rand(-.12, .12) * Math.min(q.s.x, q.s.y, q.s.z)); if (a && b) L.splice(0, 1, info(a), info(b)); }
    const rot = p.m.quaternion.clone(), org = this.origin(p); for (const q of L) q.at = q.c.clone().applyQuaternion(rot).add(org); return { L, rot, org };
  }
  shatter(p, times, extra = {}) { const { L, rot, org } = this.crack(p, times), keep = { ...p.keep, ...extra }; this.drop(p); return L.map(q => this.add(q.f, org, rot, { ...keep, keep })).filter(Boolean); }
  step(dt, land) { this.world.timestep = clamp(dt, 1 / 240, 1 / 45); this.world.step(); for (const p of [...this.list]) { const l = p.b.linvel(), v = Math.hypot(l.x, l.y, l.z), was = p.v; p.v = v; p.age += dt; this.sync(p); if (p.m.position.y < -7) { this.drop(p); continue; } if (was - v > .8 && p.age > .06) land(p, was - v); } }
}
// faces to triangles. Skin faces can take a smooth normal; `fine` chops them small and roughens them
export function mesh(faces, c, { normal, fine, rough } = {}) {
  const P = [], N = [], K = [], Q = [], n = V(), e = V(), f = V(); const put = (p, nn, s) => { const q = rough ? rough(p, c) : p; P.push(q.x - c.x, q.y - c.y, q.z - c.z); Q.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); K.push(s); };
  const tri = (a, b, d, s, depth) => { const L = [a.distanceToSquared(b), b.distanceToSquared(d), d.distanceToSquared(a)], m = Math.max(...L); if (fine && m > fine * fine && depth < 9) { const [p, q, r] = m === L[0] ? [a, b, d] : m === L[1] ? [b, d, a] : [d, a, b], h = p.clone().add(q).multiplyScalar(.5); tri(p, h, r, s, depth + 1); tri(h, q, r, s, depth + 1); } else for (const p of [a, b, d]) put(p, s && normal ? normal(p) : n, s); };
  for (const { v, skin } of faces) { n.set(0, 0, 0); for (let i = 1; i < v.length - 1; i++)n.add(e.subVectors(v[i], v[0]).cross(f.subVectors(v[i + 1], v[0]))); if (n.lengthSq() < 1e-14) continue; n.normalize(); for (let i = 1; i < v.length - 1; i++)tri(v[0], v[i], v[i + 1], skin, 0); }
  const g = new THREE.BufferGeometry(); for (const [a, b, s] of [['position', P, 3], ['normal', N, 3], ['sp', Q, 3], ['skin', K, 1]]) g.setAttribute(a, new THREE.Float32BufferAttribute(b, s));
  if (rough) { const p = g.attributes.position, m = g.attributes.normal, sum = new Map, key = i => (Math.round(p.getX(i) * 2000) + 65536) + (Math.round(p.getY(i) * 2000) + 65536) * 131072 + (Math.round(p.getZ(i) * 2000) + 4096) * 17179869184; for (let i = 0; i < p.count; i += 3) { n.fromBufferAttribute(p, i); e.fromBufferAttribute(p, i + 1).sub(n); f.fromBufferAttribute(p, i + 2).sub(n); e.cross(f); for (let k = 0; k < 3; k++) { const q = key(i + k), s = sum.get(q); s ? s.add(e) : sum.set(q, e.clone()); } } for (let i = 0; i < p.count; i++) { n.copy(sum.get(key(i))).normalize(); m.setXYZ(i, n.x, n.y, n.z); } }
  g.userData.own = true; return g;
}
// a blade that follows your finger, and comes down while you hold
export class Blade {
  constructor(S, high) { this.high = high; this.x = 1; this.y = high; this.aim = 1; this.go = false; this.state = null; this.g = new THREE.Group(); S.add(this.g); this.inside = false; }
  knife(count = 1, gap = .3) { this.g.clear(); const s = new THREE.Shape(); s.moveTo(-1.35, 0); s.lineTo(1.05, 0); s.quadraticCurveTo(1.35, .05, 1.4, .62); s.lineTo(-1.35, .62); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .016, bevelEnabled: true, bevelSize: .006, bevelThickness: .008, bevelSegments: 1 }); g.translate(0, 0, -.008); g.rotateY(Math.PI / 2); const m = steel({ roughness: .3, color: 0xe8eef2, emissive: 0x5a666e, emissiveIntensity: .6 }); for (let i = 0; i < count; i++) { const b = new THREE.Mesh(g, m); b.position.x = (i - (count - 1) / 2) * gap; this.g.add(b); } const h = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .85, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0x17324a, roughness: .35, clearcoat: .8 })); h.rotation.x = Math.PI / 2; h.scale.set(.75, 1, 1); h.position.set(0, .42, 1.95); this.g.add(h); if (count > 1) { const b = new THREE.Mesh(new THREE.BoxGeometry(gap * count, .1, .2), m); b.position.set(0, .5, 1.42); this.g.add(b); } this.g.traverse(o => o.castShadow = true); }
  press(d) { if (d) { if (!this.state) this.state = 'down'; } else if (this.state === 'down') this.state = 'up'; }
  // returns 1 the moment it reaches the bottom
  update(dt, t, top, slow) { let hit = 0; const far = Math.abs(this.aim - this.x) > .03 && this.y > top + .02; this.inside = false; if (this.state === 'down' && !far) { this.inside = this.y < top + .02; this.y -= (this.inside ? slow : 4.5) * dt; if (this.y <= .012) { this.y = .012; hit = 1; this.state = 'up'; } } else { this.y += (this.high - this.y) * ease(9, dt); if (this.state === 'up' && this.y > this.high - .15) this.state = null; } if (this.y > top) this.x += (this.aim - this.x) * ease(26, dt); this.g.position.set(this.x, this.y, this.inside ? Math.sin(t * 26) * .02 : 0); return hit; }
}
