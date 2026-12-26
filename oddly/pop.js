// Bubble wrap.
import { THREE, studio, sound, buzz, clamp, rand, ease, Shake, calm } from './core.js';
export function popToy(ui) {
  const st = studio({ block: false, turn: 0, wall: 0xe2643a }), S = st.scene, cam = new THREE.PerspectiveCamera(32, 1, .1, 200), shake = new Shake(); st.back.position.y = 5; st.key.position.set(7, 11, 3);
  const board = new THREE.Mesh(new THREE.BoxGeometry(200, .2, 200), new THREE.MeshStandardMaterial({ color: 0xd9512a, roughness: .7 })); board.position.y = -.12; board.receiveShadow = true; S.add(board); const group = new THREE.Group(); S.add(group);
  // clear plastic: see-through face on, bright at the edges and highlights
  const film = (c, base) => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .1, clearcoat: 1, clearcoatRoughness: .04, transparent: true, side: THREE.FrontSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\nfloat fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);float hl=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);gl_FragColor.a=clamp(${base.toFixed(2)}+fr*.55+smoothstep(.75,1.8,hl),0.,1.);`); }; m.customProgramCacheKey = () => 'film' + base; return m; };
  const dome = (() => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(.0001, Math.pow(Math.sin(a), .8)), Math.pow(Math.cos(a), .55) * .62)); } return new THREE.LatheGeometry(p.reverse(), 40); })();
  const flat = (() => { const g = new THREE.CircleGeometry(1, 40, 0, 6.2832), q = new THREE.RingGeometry(.001, 1, 40, 9), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), a = Math.atan2(y, x); p.setZ(i, (1 - r ** 6) * (.05 + .055 * Math.sin(x * 4 + Math.sin(y * 3.1) * 2.4) * Math.cos(y * 5 + x * 2.3) + .03 * Math.sin(x * 9 - y * 5 + Math.sin(x * 6) * 1.5))); } q.rotateX(-Math.PI / 2); q.computeVertexNormals(); return q; })();
  const clear = film(0xfff2ea, .1), dull = film(0xffd8c4, .1), sheetM = film(0xffe9dc, .07);
  const SIZE = { Small: .34, Medium: .5, Large: .85 }; let size = 'Medium', L = [], up, down, sheet, popped = 0, combo = 0, ct = 0, press = false, last = -1, enter = 0, over = false, best = 0, wave = [], tt = 0, touched = false; const o = new THREE.Object3D(), ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.2), v = new THREE.Vector3(); let W = 8, H = 5;
  function reset() {
    [up, down, sheet].forEach(m => m && group.remove(m)); const wide = cam.aspect >= 1; W = wide ? 8.4 : 5; H = wide ? 5 : 6.6; const r = SIZE[size], dx = r * 2.12, dz = dx * .866, nx = Math.floor((W - dx / 2) / dx), nz = Math.floor((H - .4) / dz); L = []; for (let j = 0; j < nz; j++)for (let i = 0; i < nx; i++)L.push({ x: (i - (nx - 1) / 2 + (j % 2 ? .25 : -.25)) * dx, z: (j - (nz - 1) / 2) * dz, k: 1, p: 0, t: 0, a: rand(0, 6) });
    up = new THREE.InstancedMesh(dome, clear, L.length); down = new THREE.InstancedMesh(flat, dull, L.length); up.castShadow = true; up.renderOrder = 2; up.frustumCulled = down.frustumCulled = false; sheet = new THREE.Mesh(new THREE.BoxGeometry(nx * dx + dx * .7, .02, nz * dz + dz * .5), sheetM); sheet.position.y = -.005; sheet.renderOrder = 1; group.add(up, down, sheet); popped = 0; combo = 0; over = false; wave = []; enter = 1; last = -1; draw(1);
  }
  function pop(i, gain = 1) {
    const b = L[i]; if (!b || b.p) return; b.p = 1; b.t = 0; popped++; combo = ct > 0 ? combo + 1 : 1; ct = .7; best = Math.max(best, combo); const r = SIZE[size], f = 620 / Math.sqrt(r) * rand(.9, 1.12) * (1 + Math.min(combo, 24) * .018);
    sound.noise({ f: f * 3.4, to: f * 1.4, q: .8, dur: .022, gain: .75 * gain, room: .35 }); sound.tone({ f: f, to: f * .32, dur: .055 + r * .05, gain: .5 * gain, room: .3 }); if (r > .7) sound.tone({ f: 130, to: 55, dur: .12, gain: .4 * gain }); buzz(9); shake.hit(.1 + r * .16); ui.refresh();
    if (popped === L.length) { over = true; setTimeout(() => { sound.chord(); }, 180); setTimeout(() => { if (over) reset(); }, 1500); }
  }
  function draw(dt) { L.forEach((b, i) => { b.t += dt; const r = SIZE[size], held = press && i === last && !b.p; b.k += ((b.p ? 0 : held ? .7 : 1) - b.k) * ease(b.p ? 40 : 18, dt); const wob = b.p ? 1 + Math.exp(-b.t * 16) * .22 : 1 + Math.exp(-b.t * 5) * 0; o.position.set(b.x, 0, b.z); o.rotation.y = b.a; o.scale.set(r * wob, b.k < .12 ? 0 : r * b.k, r * wob); if (b.k < .12) o.scale.setScalar(0); o.updateMatrix(); up.setMatrixAt(i, o.matrix); o.scale.setScalar(b.p ? r * wob : 0); o.position.y = .012; o.updateMatrix(); down.setMatrixAt(i, o.matrix); }); up.instanceMatrix.needsUpdate = down.instanceMatrix.needsUpdate = true; }
  const near = ndc => { ray.setFromCamera(ndc, cam); const p = ray.ray.intersectPlane(pl, v); if (!p) return -1; let m = 9, k = -1; L.forEach((b, i) => { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < m) { m = d; k = i; } }); return m < SIZE[size] * 1.15 ? k : -1; };
  function ripple(i) { const c = L[i] || L[L.length >> 1]; L.forEach((b, k) => { if (!b.p) wave.push([k, Math.hypot(b.x - c.x, b.z - c.z) * .16 + rand(0, .02)]); }); }
  return {
    name: 'Pop', scene: S, cam, get title() { return over ? 'All popped' : combo > 4 ? combo + ' in a row' : popped + ' of ' + L.length; }, get hint() { return 'Tap, or drag across the bubbles'; },
    controls: () => [{ label: 'Bubbles', value: size, options: Object.keys(SIZE).map(x => [x, x]), set(x) { size = x; reset(); } }, { button: 'Pop the lot', run() { touched = true; ripple(Math.floor(rand(0, L.length))); } }, { button: 'Fresh sheet', run: reset }],
    start() { touched = false; tt = 0; reset(); }, stop() { press = false; }, resized() { if ((cam.aspect >= 1) !== (W > 6)) reset(); },
    pointer(type, ndc) { if (type === 'down') { press = true; touched = true; } if (type === 'up') press = false; if (!press) return; const k = near(ndc); if (k >= 0) { last = k; pop(k); } }, key(d) { if (d) { touched = true; const l = L.map((b, i) => b.p ? -1 : i).filter(i => i >= 0); pop(l[Math.floor(rand(0, l.length))]); } },
    update(dt) {
      tt += dt; if (ct > 0 && (ct -= dt) <= 0) { combo = 0; ui.refresh(); } if (!touched && tt > .8 && tt < 2.6 && Math.random() < dt * 5) pop(Math.floor(rand(0, L.length))); for (const w of wave) w[1] -= dt; let n = 0; wave = wave.filter(w => { if (w[1] > 0) return true; pop(w[0], n++ > 2 ? .15 : .7); return false; }); enter = Math.max(0, enter - dt * 1.8); group.position.x = calm ? 0 : enter ** 3 * 14; draw(dt);
      const h = Math.tan(cam.fov * Math.PI / 360), d = Math.max((H + 2.6) / 2 / h * .92, (W + .5) / 2 / h / cam.aspect + 1); cam.position.set(0, d * .93, d * .37); cam.lookAt(0, 0, .15); shake.apply(cam, dt);
    }
  };
}
