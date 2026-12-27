// A watermelon that holds, creaks, then breaks. The rind is real pieces from the start, fitted so the joins don't show.
// Then it shatters into solid chunks that tumble. Only what the plate traps is squashed, and turns to pulp and juice.
import { THREE, sound, buzz, clamp, rand, smooth, solid, canvasTex } from './core.js';
import { rapier } from './physics.js';
const AX = 1.0, AY = .84, C = .1, IN = .875, NR = 58, NC = 46, Y0 = .03;
const WEDGE = [[1, .12], [.42, .9], [-.55, .83], [-.98, -.16], [-.3, -.95], [.66, -.75]];
const SKIN = `float a=atan(r.z,r.y),wob=(vn(r*4.)-.5)*.55+(vn(r*13.)-.5)*.3; float s=sin(a*9.+wob*4.6); float band=smoothstep(-.05,.3,s+(vn(r*vec3(9.,30.,30.))-.5)*.9);
    vec3 skin=mix(vec3(.33,.52,.13),vec3(.012,.085,.022),band); skin*=.8+.4*vn(r*24.); skin=mix(skin,vec3(.36,.42,.12),smoothstep(.96,1.,abs(r.x))*.6);`;
export async function melon(set) {
  const K = await rapier();
  const root = new THREE.Group(); set.add(root); const v = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const toWorld = (d, k, o) => o.set(d.x * AX * k, d.y * AY * k, d.z * AY * k);
  // ---- rind: a fine ball, each triangle given to its nearest centre ----
  const cen = Array.from({ length: NR }, (_, i) => { const y = 1 - (i + .5) / NR * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r + rand(-.13, .13), y + rand(-.13, .13), Math.sin(a) * r + rand(-.13, .13)).normalize(); });
  const ball = new THREE.IcosahedronGeometry(1, 30).attributes.position, tris = cen.map(() => []), hash = p => { const s = Math.sin(p.x * 41.3 + p.y * 97.1 + p.z * 63.7) * 4375.85; return s - Math.floor(s); };
  for (let i = 0; i < ball.count; i += 3) { const t = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(ball, i + k)); v.copy(t[0]).add(t[1]).add(t[2]).normalize(); let b = 0, bd = 9; cen.forEach((c, k) => { const d = c.distanceTo(v) + Math.sin(v.x * 17 + k) * Math.sin(v.y * 19) * .012; if (d < bd) { bd = d; b = k; } }); tris[b].push(t); }
  const rindMat = solid(new THREE.MeshPhysicalMaterial({ roughness: .33, clearcoat: .5, clearcoatRoughness: .2, side: THREE.DoubleSide }), `
    vec3 r=v_rest; ${SKIN}
    vec3 cut=mix(vec3(.72,.8,.5),vec3(.9,.86,.72),smoothstep(.1,.6,v_deep)); cut=mix(cut,vec3(.82,.2,.17),smoothstep(.8,1.,v_deep)*.75); diffuseColor.rgb=v_deep<.04?skin:cut; rough=v_deep<.04?.33:.45;`, {}, 'ATTR vec3 rest;ATTR float deep;');
  const parts = tris.map((T, k) => {
    const c = toWorld(cen[k], .94, new THREE.Vector3()), nm = new THREE.Vector3(cen[k].x / AX, cen[k].y / AY, cen[k].z / AY).normalize(), q0 = new THREE.Quaternion().setFromUnitVectors(Z, nm), qi = q0.clone().invert(), P = [], N = [], R = [], D = [], edges = new Map, key = p => p.x.toFixed(4) + p.y.toFixed(4) + p.z.toFixed(4);
    const put = (d, s, nn, deep) => { const p = toWorld(d, s, v).sub(c).applyQuaternion(qi); P.push(p.x, p.y, p.z); w.copy(nn).applyQuaternion(qi); N.push(w.x, w.y, w.z); R.push(d.x, d.y, d.z); D.push(deep); }, out = d => new THREE.Vector3(d.x / AX, d.y / AY, d.z / AY).normalize();
    for (const t of T) { for (const p of t) put(p, 1, out(p), 0); for (const p of [t[0], t[2], t[1]]) put(p, IN - hash(p) * .02, out(p).negate(), 1); for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], e = key(b) + key(a); edges.has(e) ? edges.delete(e) : edges.set(key(a) + key(b), [a, b]); } }
    for (const [a, b] of edges.values()) { const s = out(a).cross(new THREE.Vector3().subVectors(b, a)).normalize().negate(), i1 = IN - hash(a) * .02, i2 = IN - hash(b) * .02; for (const [d, k2, dp] of [[a, 1, .06], [a, i1, 1], [b, 1, .06], [b, 1, .06], [a, i1, 1], [b, i2, 1]]) put(d, k2, s, dp); }
    const g = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['rest', R, 3], ['deep', D, 1]].forEach(([a, b, s]) => g.setAttribute(a, new THREE.Float32BufferAttribute(b, s)));
    const m = new THREE.Mesh(g, rindMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); let wedge = 0, best = -9; WEDGE.forEach(([x, z], i) => { const d = c.x * x + c.z * z; if (d > best) { best = d; wedge = i; } });
    return { m, c, q0, nm, wedge, off: new THREE.Vector3() };
  });
  // red inside, seen through the cracks before it goes
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xb81320, roughness: .35 })); root.add(core);
  // ---- the broken pieces: the melon cut into solid chunks that meet along flat faces ----
  const seedsAt = Array.from({ length: NC }, (_, i) => { const deep = i < 11, y = 1 - ((deep ? i : i - 11) + .5) / (deep ? 11 : NC - 11) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + 1; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(deep ? rand(.2, .42) : rand(.66, .84)).add(new THREE.Vector3(rand(-.1, .1), rand(-.1, .1), rand(-.1, .1))); });
  const rays = new THREE.IcosahedronGeometry(1, 9).attributes.position, chunkMat = solid(new THREE.MeshPhysicalMaterial({ roughness: .4, clearcoat: .55, clearcoatRoughness: .2, side: THREE.DoubleSide }), `
    vec3 r=v_rest; float R=length(r),nz=vn(r*9.)*.6+vn(r*27.)*.4; vec3 c; ${SKIN} vec3 red=mix(vec3(.45,.006,.02),vec3(.9,.12,.1),smoothstep(.2,.8,nz))*(.82+.3*smoothstep(.2,.8,R)); float e=R+(nz-.5)*.03;
    c=mix(red,vec3(.93,.62,.5),smoothstep(.83,.88,e)); c=mix(c,vec3(.88,.9,.68),smoothstep(.875,.91,e)); c=mix(c,vec3(.4,.6,.2),smoothstep(.95,.985,e)); rough=mix(.65,.22,nz);
    if(v_kind>.5&&v_kind<1.5){c=skin;rough=.33;} if(v_kind>1.5){c=vec3(.012,.006,.004);rough=.2;} diffuseColor.rgb=c;`, {}, 'ATTR vec3 rest;ATTR float kind;');
  const pip = new THREE.SphereGeometry(1, 7, 5).toNonIndexed(), chunks = seedsAt.map((s, id) => {
    const others = seedsAt.filter(o => o !== s).map(o => { const nn = o.clone().sub(s), l = nn.length(); return { n: nn.divideScalar(l), d: l / 2 }; }), P = [], N = [], R = [], K = [], c = toWorld(s, 1, new THREE.Vector3()), hull = [], spots = [];
    const hit = d => { const b = s.dot(d), t0 = -b + Math.sqrt(b * b + 1 - s.lengthSq()); let t = t0, f = -1; others.forEach((o, i) => { const k = d.dot(o.n); if (k > 1e-6 && o.d / k < t) { t = o.d / k; f = i; } }); return [t, f]; }, pt = d => { const [t, f] = hit(d), p = d.clone().multiplyScalar(t).add(s); if (f >= 0) p.sub(s).multiplyScalar(1 - .055 * hash(p)).add(s); return p; };
    for (let i = 0; i < rays.count; i += 3) {
      const t = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(rays, i + k).normalize()), m = t[0].clone().add(t[1]).add(t[2]).normalize(), [, f] = hit(m), p = t.map(pt), wp = p.map(x => toWorld(x, 1, new THREE.Vector3()).sub(c)), fn = wp[1].clone().sub(wp[0]).cross(wp[2].clone().sub(wp[0])).normalize(); if (f >= 0) { v.set(others[f].n.x / AX, others[f].n.y / AY, others[f].n.z / AY).normalize(); fn.lerp(v, .35).normalize(); }
      for (let k = 0; k < 3; k++) { P.push(...wp[k]); R.push(...p[k]); K.push(f < 0 ? 1 : 0); f < 0 ? N.push(...v.set(p[k].x / AX, p[k].y / AY, p[k].z / AY).normalize()) : N.push(...fn); if (i % 9 === 0) hull.push(...wp[k]); }
      const L = p[0].length(); if (f >= 0 && L > .35 && L < .76 && spots.length < 7 && Math.random() < .035) spots.push([wp[0], fn.clone()]);
    }
    for (const [at, nn] of spots) { q.setFromUnitVectors(Z, nn); q2.setFromAxisAngle(Z, rand(0, 6)); q.multiply(q2); for (let i = 0; i < pip.attributes.position.count; i++) { v.fromBufferAttribute(pip.attributes.position, i); w.copy(v).applyQuaternion(q); N.push(w.x, w.y, w.z); v.multiply(w.set(.026, .046, .014)).applyQuaternion(q).add(at); P.push(v.x, v.y, v.z); R.push(0, 0, 0); K.push(2); } }
    const g = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['rest', R, 3], ['kind', K, 1]].forEach(([a, b, z]) => g.setAttribute(a, new THREE.Float32BufferAttribute(b, z))); g.computeBoundingBox(); const e = g.boundingBox.getSize(new THREE.Vector3());
    const m = new THREE.Mesh(g, chunkMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; root.add(m); let wedge = 0, best = -9; WEDGE.forEach(([x, z], i) => { const d = c.x * x + c.z * z; if (d > best) { best = d; wedge = i; } });
    return { m, c, hull: new Float32Array(hull), r: Math.cbrt(e.x * e.y * e.z) / 2, wedge };
  });
  const wet = canvasTex(512, 512, (x, W) => { x.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const a = rand(0, 6.283), r = i < 34 ? rand(60, 150) : rand(130, 226), s = i < 34 ? rand(50, 80) : rand(4, 24); x.beginPath(); x.ellipse(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r, s * rand(1, 1.6), s, a, 0, 7); x.fill(); } }, false);
  const puddle = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshPhysicalMaterial({ color: 0xb3101c, alphaMap: wet, transparent: true, opacity: .62, roughness: .04, clearcoat: 1, depthWrite: false })); puddle.rotation.x = -Math.PI / 2; puddle.position.y = .006; puddle.receiveShadow = true; root.add(puddle);
  let k = 0, creak = 0, open = false, juice = 0, world = null, plate = null, L = [], load = 0; const H = AY * 2, M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  function whole() { // squeezed by k (0 to 1): almost no give, but the joins between wedges start to show
    const sy = 1 - .055 * k, sx = 1 + .02 * k; for (const p of parts) { const W = WEDGE[p.wedge], g = .035 * k * k; p.off.set(W[0] * g, 0, W[1] * g); p.m.position.set(p.c.x * sx + p.off.x, Y0 + (p.c.y + AY) * sy, p.c.z * sx + p.off.z); p.m.quaternion.copy(p.q0); p.m.scale.set(1, 1, 1); }
    core.scale.set(AX * .87 * sx, AY * .87 * sy, AY * .87 * sx); core.position.y = Y0 + AY * sy;
  }
  const top = l => { let a = -9, b = 9; const h = l.k.hull; for (let i = 0; i < h.length; i += 3) { const y = w.set(h[i], h[i + 1], h[i + 2]).applyQuaternion(l.q).y; if (y > a) a = y; if (y < b) b = y; } return [a, b]; };
  const self = {
    get open() { return open; }, get ready() { return k >= 1 && !open; }, get load() { return load; }, dbg: { get L() { return L; }, chunks },
    show(on) { root.visible = on; open = false; k = creak = juice = load = 0; world?.free(); world = null; L = []; core.visible = true; puddle.visible = false; for (const c of chunks) c.m.visible = false; for (const p of parts) p.m.visible = true; whole(); },
    press(y, on) { // y: underside of the plate. Returns tonnes
      const s = clamp((Y0 + H - y) / (H * .055)); if (s > k) { k = s; whole(); const c = Math.floor(k * 9); if (c > creak) { creak = c; sound.noise({ f: rand(1500, 3200), to: 700, q: 6, dur: .03 + .03 * k, gain: .16 + .3 * k }); sound.tone({ f: rand(120, 190) * (1 + k * .5), to: rand(80, 120), dur: .06, gain: .12 + .16 * k, type: 'triangle' }); buzz(5 + 8 * k); } }
      return on && s > 0 ? 1 + 23 * s * s : 0;
    },
    burst(y) {
      open = true; core.visible = false; puddle.visible = true; for (const p of parts) p.m.visible = false; world = new K.World({ x: 0, y: -16, z: 0 });
      world.createCollider(K.ColliderDesc.cuboid(2.05, 1, 2.05).setTranslation(0, -1, 0).setFriction(.55)); plate = world.createRigidBody(K.RigidBodyDesc.kinematicPositionBased().setTranslation(0, y + .25, 0)); world.createCollider(K.ColliderDesc.cylinder(.25, 1.5).setFriction(.3), plate);
      L = chunks.map(c => {
        const W = WEDGE[c.wedge], out = Math.hypot(c.c.x, c.c.z), s = rand(1.1, 2) * (.35 + out), b = world.createRigidBody(K.RigidBodyDesc.dynamic().setTranslation(c.c.x * 1.02 + W[0] * .04, Y0 + (c.c.y + AY) * .945, c.c.z * 1.02 + W[1] * .04).setLinvel(W[0] * s, rand(-.3, .5) - c.c.y * .4, W[1] * s).setAngvel({ x: W[1] * s * 1.3 + rand(-1, 1), y: rand(-1, 1), z: -W[0] * s * 1.3 + rand(-1, 1) }).setLinearDamping(.3).setAngularDamping(1.2)), h = c.hull.map(x => x * .96), col = K.ColliderDesc.convexHull(h) || K.ColliderDesc.ball(c.r);
        world.createCollider(col.setFriction(.6).setRestitution(0).setDensity(1), b); c.m.visible = true; return { k: c, b, p: new THREE.Vector3(), q: new THREE.Quaternion() };
      });
    },
    // move the chunks; whatever the plate traps is flattened, and pays out pulp and juice. Returns pulp to add
    crush(y, dt, on) {
      if (!open) return null; const pulp = []; let pressing = 0; plate.setNextKinematicTranslation({ x: 0, y: y + .25, z: 0 }); world.timestep = Math.max(dt, .001) / 2; world.step(); world.step();
      for (const l of L) {
        if (l.b) {
          l.p.copy(l.b.translation()); l.q.copy(l.b.rotation()); if (l.p.y < -7) { l.b.setEnabled(false); l.k.m.visible = false; continue; } const under = Math.hypot(l.p.x, l.p.z) < 1.5;
          if (under && l.p.y + l.k.r * 1.5 > y) { const [a, b] = top(l); if (l.p.y + a > y + .025) { // trapped
            l.h0 = l.h = a - b; l.mid = (a + b) / 2; l.y = l.p.y + b; l.vy = 0; world.removeRigidBody(l.b); l.b = null; const r = l.k.r * .86 / C, hy = clamp((y - .02) / C * .5, .7, r); pulp.push([1, 32 + l.p.x / C, 14 + clamp(l.p.y, hy * C + .02, Math.max(y - hy * C, hy * C + .02)) / C, 32 + l.p.z / C, r, hy, r, 0, 0]);
            sound.noise({ f: rand(500, 1500), to: rand(180, 420), q: 1.4, dur: rand(.06, .13), gain: .42, type: 'lowpass' }); sound.noise({ f: rand(1800, 4200), to: 900, q: 2, dur: .03, gain: .28 }); buzz(12); } }
        } else {
          const over = l.y + l.h - Math.max(y, .1); if (on && over > 0 && Math.hypot(l.p.x, l.p.z) < 1.62) { pressing++; const d = Math.min(over, Math.max(0, l.h - .05)); l.h -= Math.max(d * .6, over - l.y); l.h = Math.max(.05, l.h); l.y = Math.max(0, Math.max(y, .1) - l.h + .07); l.rest = l.y < .3 ? l.y : 0; const o = Math.hypot(l.p.x, l.p.z) + .05, g = over * .75; l.p.x += l.p.x / o * g; l.p.z += l.p.z / o * g; l.vy = 0; }
          else if (l.y > (l.rest || 0)) { l.vy -= 16 * dt; l.y = Math.max(l.rest || 0, l.y + l.vy * dt); }
        }
        if (l.b) M.compose(l.p, l.q, w.set(1, 1, 1)); else { const s = l.h / l.h0, x = 1 + .32 * (1 - s); M.makeRotationFromQuaternion(l.q).premultiply(M2.makeScale(x, s, x)); M.setPosition(l.p.x, l.y + l.h / 2 - l.mid * s, l.p.z); }
        l.k.m.matrix.copy(M); l.k.m.matrixWorldNeedsUpdate = true;
      }
      load = pressing * 1.6; juice += dt * (pressing ? 1 : .15); return pulp.length ? pulp : null;
    },
    update() { if (open) { const s = .3 + .68 * (1 - Math.exp(-juice * .9)); puddle.scale.set(s, s, 1); puddle.material.opacity = .62 * smooth(0, .3, juice); } }
  };
  root.visible = false; return self;
}
