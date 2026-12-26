// Draw a line and dominoes stand up along it. Knock them down, then watch them stand back up.
import { THREE, studio, sound, buzz, clamp, rand, ease, roundedBox, smooth } from './core.js';
import { rapier } from './physics.js';
const H = .92, WD = .46, TH = .13, GAP = .37, MAX = 340;
export async function dominoToy(ui) {
  const K = await rapier(), st = studio({ block: false, turn: 0, wall: 0x35508f }), S = st.scene, cam = new THREE.PerspectiveCamera(30, 1, .1, 200); st.back.visible = false; st.key.position.set(8, 12, 4); st.key.shadow.radius = 4;
  const table = new THREE.Mesh(new THREE.BoxGeometry(200, .2, 200), new THREE.MeshPhysicalMaterial({ color: 0x2c4683, roughness: .8 })); table.position.y = -.1; table.receiveShadow = true; S.add(table);
  const mesh = new THREE.InstancedMesh(roundedBox(WD, H, TH, .025, 2), new THREE.MeshPhysicalMaterial({ roughness: .28, clearcoat: .9, clearcoatRoughness: .1 }), MAX); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; for (let i = 0; i < MAX; i++)mesh.setColorAt(i, new THREE.Color()); S.add(mesh);
  let world, D = [], shape = 'Spiral', starts = [], fell = 0, mode = 'up', backT = 0, W = 11, L = 6.4, demo = 0, hush = 0, line = null, dn = null, quiet = 0; const o = new THREE.Object3D(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), ray = new THREE.Raycaster(), pl = new THREE.Plane(Y, 0), c = new THREE.Color();
  const tint = i => c.setHSL((.02 + i * .0052) % 1, .9, .42);
  function stand(x, z, tx, tz, wait = 0) {
    if (D.length >= MAX || Math.abs(x) > W / 2 + .3 || Math.abs(z) > L / 2 + .5) return null; for (const d of D) if (!d.down && Math.hypot(d.x - x, d.z - z) < .3) return null;
    const l = Math.hypot(tx, tz) || 1, yaw = Math.atan2(tx, tz), rot = new THREE.Quaternion().setFromAxisAngle(Y, yaw), b = world.createRigidBody(K.RigidBodyDesc.dynamic().setTranslation(x, H / 2, z).setRotation(rot).setLinearDamping(.1).setAngularDamping(.3)); world.createCollider(K.ColliderDesc.cuboid(WD / 2, H / 2, TH / 2).setFriction(.22).setRestitution(0).setDensity(1), b); b.sleep();
    const d = { x, z, tx: tx / l, tz: tz / l, rot, b, down: false, t: -wait, i: D.length, p: new THREE.Vector3(x, H / 2, z), r: rot.clone() }; D.push(d); mesh.setColorAt(d.i, tint(d.i)); mesh.instanceColor.needsUpdate = true; mesh.count = D.length; return d;
  }
  function path(f, n = 1500) { let p = f(0), run = GAP, first = -1; for (let i = 1; i <= n; i++) { const w = f(i / n), dx = w[0] - p[0], dz = w[1] - p[1], l = Math.hypot(dx, dz); run += l; if (run >= GAP && l > 0) { run -= GAP; const d = stand(w[0], w[1], dx, dz, D.length * .004); if (d && first < 0) first = d.i; } p = w; } if (first >= 0) starts.push(first); }
  const SHAPES = {
    Spiral() { const a = W / 2 - .45, b = L / 2 - .4, turns = Math.max(2, Math.floor((Math.min(a, b) - .55) / .64)); path(t => { const g = t * turns * 6.2832, s = t * turns * .64; return [Math.cos(g) * (a - s), Math.sin(g) * (b - s)]; }, 4000); },
    Snake() { const R = .72, rows = Math.max(2, Math.floor((L - .8) / (2 * R)) + 1), a = W / 2 - .5 - R, len = 2 * a, arc = Math.PI * R, tot = rows * len + (rows - 1) * arc, z0 = -(rows - 1) * R; path(t => { let s = t * tot; for (let r = 0; r < rows; r++) { const k = r % 2 ? -1 : 1; if (s <= len || r === rows - 1) return [k * (s - a), z0 + r * 2 * R]; s -= len; if (s <= arc) { const g = s / R; return [k * (a + Math.sin(g) * R), z0 + r * 2 * R + R - Math.cos(g) * R]; } s -= arc; } }, 5000); },
    Heart() { const k = Math.min(W / 34, L / 31); for (const s of [1, -1]) for (const m of [1, .58]) path(t => { const a = m < 1 ? .5 : .3, g = a + t * (2.93 - a); return [s * m * k * 16 * Math.sin(g) ** 3, -m * k * (13 * Math.cos(g) - 5 * Math.cos(2 * g) - 2 * Math.cos(3 * g) - Math.cos(4 * g) + 2)]; }); },
    Fan() { const n = Math.min(Math.floor(W / .56), Math.floor(L / .42)); for (let r = 0; r < n; r++)for (let i = 0; i <= r; i++)stand((i - r / 2) * .55, -(n - 1) * .2 + r * .4, 0, 1, r * .03); starts.push(0); },
    Draw() { }
  };
  function reset() { W = cam.aspect >= 1 ? 11 : 6; L = cam.aspect >= 1 ? 6.4 : 8.6; world?.free(); world = new K.World({ x: 0, y: -20, z: 0 }); world.createCollider(K.ColliderDesc.cuboid(60, 1, 60).setTranslation(0, -1, 0).setFriction(.75)); D = []; starts = []; fell = 0; mode = 'up'; line = dn = null; mesh.count = 0; SHAPES[shape](); }
  function push(d, s = 1) { if (!d || d.down) return; const k = 2.6 * s; d.b.setAngvel({ x: d.tz * k, y: 0, z: -d.tx * k }, true); d.b.setLinvel({ x: d.tx * k * H / 2, y: 0, z: d.tz * k * H / 2 }, true); if (mode === 'up') { mode = 'fall'; ui.redraw(); } sound.noise({ f: 1500, to: 500, dur: .05, gain: .3 }); }
  const knock = () => { let n = 0; for (const i of starts) if (D[i] && !D[i].down) { push(D[i]); n++; } if (!n) push(D.find(d => !d.down)); };
  const raise = () => { if (!D.length) return; mode = 'back'; backT = 0; for (const d of D) { d.p.copy(d.b.translation()); d.r.copy(d.b.rotation()); d.ok = false; } ui.redraw(); };
  const ground = ndc => { ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(pl, v) ? v.clone() : null; };
  return {
    name: 'Dominoes', scene: S, cam, get title() { return mode === 'fall' ? fell + ' down' : D.length ? D.length + ' standing' : 'Draw a line'; }, get hint() { return mode === 'fall' ? 'Tap a domino to push it' : 'Drag to add more, tap one to push it'; }, dbg: { get D() { return D; }, get fell() { return fell; } },
    controls: () => [{ label: 'Shape', value: shape, options: Object.keys(SHAPES).map(x => [x, x]), set(x) { shape = x; demo = -1; reset(); } }, mode === 'up' ? { button: 'Knock down', run() { demo = -1; knock(); } } : { button: 'Stand back up', run() { if (mode === 'fall') raise(); } }],
    start() { demo = 1.7; reset(); }, stop() { line = dn = null; }, resized() { if ((cam.aspect >= 1) !== (W > 8)) reset(); }, key(d) { if (d) { demo = -1; mode === 'up' ? knock() : mode === 'fall' && raise(); } },
    pointer(type, ndc) {
      if (type === 'up') { if (dn && !line) { let m = .55, k = null; ray.setFromCamera(dn.ndc, cam); for (const d of D) if (!d.down) { const s = Math.sqrt(ray.ray.distanceSqToPoint(o.position.set(d.x, H * .5, d.z))); if (s < m) { m = s; k = d; } } push(k); } dn = line = null; return; }
      if (mode === 'back') return; const g = ground(ndc); if (!g) return; if (type === 'down') { demo = -1; dn = { at: g, ndc: ndc.clone() }; return; } if (!dn) return;
      if (!line) { if (g.distanceTo(dn.at) < .3) return; line = { p: dn.at.clone(), s: dn.at.clone(), n: 0 }; }
      line.s.lerp(g, .6); for (let i = 0; i < 60; i++) { const dx = line.s.x - line.p.x, dz = line.s.z - line.p.z, l = Math.hypot(dx, dz); if (l < GAP) break; if (!line.n) line.d = [dx, dz]; line.p.x += dx / l * GAP; line.p.z += dz / l * GAP; const a = line.d, tx = dx / l + a[0] * .6, tz = dz / l + a[1] * .6; line.d = [dx / l, dz / l]; const d = stand(line.p.x, line.p.z, tx, tz); if (d) { if (!line.n++) starts.push(d.i); d.drawn = true; buzz(5); sound.tone({ f: 420 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][line.n % 8] / 12), dur: .06, gain: .12, type: 'triangle' }); if (line.n === 1) ui.redraw(); } }
    },
    update(dt) {
      hush -= dt; if (demo > 0 && (demo -= dt) <= 0) knock();
      if (mode === 'back') { backT += dt; let all = true; const step = Math.min(.012, 1.6 / D.length); for (const d of D) { const k = smooth(0, .34, backT - (D.length - 1 - d.i) * step); d.k = k; if (k < 1) all = false; else if (!d.ok) { d.ok = true; if (hush < 0) { hush = .03; sound.noise({ f: 2300 + 900 * (1 - d.i / D.length), q: 3, dur: .02, gain: .22 }); } } } if (all) { for (const d of D) { d.b.setTranslation({ x: d.x, y: H / 2, z: d.z }, false); d.b.setRotation(d.rot, false); d.b.setLinvel({ x: 0, y: 0, z: 0 }, false); d.b.setAngvel({ x: 0, y: 0, z: 0 }, false); d.b.sleep(); d.down = false; } fell = 0; mode = 'up'; ui.redraw(); } }
      else if (mode === 'fall') { world.timestep = dt / 2; world.step(); world.step(); }
      for (const d of D) {
        d.t += dt; if (mode === 'back') { o.position.set(d.x, H / 2, d.z).lerp(d.p, 1 - d.k); o.position.y += Math.sin(d.k * Math.PI) * .25; o.quaternion.copy(d.r).slerp(d.rot, d.k); }
        else { o.position.copy(d.b.translation()); o.quaternion.copy(d.b.rotation()); if (mode === 'fall' && !d.down && v.set(0, 1, 0).applyQuaternion(o.quaternion).y < .82) { d.down = true; fell++; if (hush < 0) { hush = .022; const n = fell / D.length * 20 | 0; sound.noise({ f: 2600 + n * 60, q: 2.5, dur: .025, gain: .4, room: .25 }); sound.tone({ f: 330 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + (n / 5 | 0) / 1.5 * .5), dur: .06, gain: .13 }); } if (fell % 5 === 0) buzz(4); if (fell === D.length) sound.chord(); } }
        const s = d.t < 0 ? 0 : smooth(0, .16, d.t); o.scale.set(s, s, s); if (s < 1) o.position.y *= s; o.updateMatrix(); mesh.setMatrixAt(d.i, o.matrix);
      } mesh.instanceMatrix.needsUpdate = true;
      const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max((L * .88 + 1.2) / 2 / t / ui.room, (W + .7) / 2 / t / cam.aspect + 1.5); cam.position.set(0, d * .84, d * .54); cam.lookAt(0, 0, .1);
    }
  };
}
