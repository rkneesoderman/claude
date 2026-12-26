// Mixed beads fall through brass pegs and build a picture, one narrow slot at a time.
import { THREE, studio, sound, buzz, clamp, rand, ease, roundedBox, steel, phone } from './core.js';
const COLS = 48, ROWS = 32, N = COLS * ROWS, CELL = .096, R = .045, W = COLS * CELL, FLOOR = -3.1, TOP = FLOOR + ROWS * CELL + .06, SPOUT = 3.25, PEG = .045;
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)), dist = (u, v, x, y) => Math.hypot((u - x) * COLS / ROWS, v - y);
const ART = { // u goes right, v goes up, both 0 to 1
  Rainbow: (u, v) => new THREE.Color().setHSL((u * .82 + v * .16) % 1, .82, .5),
  Heart: (u, v) => { const x = (u - .5) * 3.6, y = (v - .46) * 2.5, k = (x * x + y * y - 1) ** 3 - x * x * y ** 3; return k < 0 ? mix('#c20f38', '#ff5d6c', v * 1.3 - .3 + (x < -.2 && y > .3 ? .3 : 0)) : mix('#ffe9e4', '#ffc9c4', Math.floor((u * COLS + v * ROWS) / 4) % 2); },
  Sunset: (u, v) => { const s = dist(u, v, .5, .5); if (v < .36) return Math.abs(u - .5) < .1 + .06 * Math.sin(v * 90) ? mix('#ffb52e', '#ff7a3c', 1 - v * 2) : mix('#12355b', '#1f6f8b', v * 2.6); return s < .25 ? mix('#ffd23e', '#ff8a2b', (.75 - v) * 2.4) : mix('#ff6b4a', '#5b2a86', (v - .36) * 1.55); },
  Smile: (u, v) => { const s = dist(u, v, .5, .5); if (s > .44) return new THREE.Color('#1f86c9'); if (s > .4) return new THREE.Color('#e08a00'); if (Math.hypot((Math.abs(u - .5) - .105) * 1.5, (v - .62) * .75) < .055) return new THREE.Color('#2a1a12'); return s > .22 && s < .29 && v < .45 ? new THREE.Color('#2a1a12') : mix('#ffc21a', '#ffe14d', v); }
};
export function beadsToy(ui) {
  const st = studio({ block: false, turn: 0, wall: 0x2c8c88 }), S = st.set, cam = new THREE.PerspectiveCamera(26, 1, .1, 200); st.back.position.set(0, 3, -4); st.back.receiveShadow = false; st.key.position.set(6, 11, 13); st.key.shadow.radius = 3; Object.assign(st.key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5 }); st.scene.environmentIntensity = .8;
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; S.add(o); return o; };
  const wood = new THREE.MeshPhysicalMaterial({ color: 0xf1b13a, roughness: .35, clearcoat: .7, clearcoatRoughness: .2 }), brass = new THREE.MeshPhysicalMaterial({ color: 0xc77f24, roughness: .3, metalness: .25, clearcoat: .8 }), F = .2, HH = SPOUT - FLOOR;
  add(roundedBox(W + F * 2, HH + F * 2, .14, .05), new THREE.MeshStandardMaterial({ color: 0xf6efe1, roughness: .75 }), 0, (SPOUT + FLOOR) / 2, -.13);
  for (const s of [-1, 1]) { add(roundedBox(F, HH + F * 2, .34, .07), wood, s * (W + F) / 2, (SPOUT + FLOOR) / 2, 0); add(roundedBox(W / 2 - 1, F, .34, .07), wood, s * (W / 4 + .55), SPOUT + F / 2, 0); }
  const gate = add(roundedBox(W, F, .34, .07), wood, 0, FLOOR - F / 2, 0), o = new THREE.Object3D();
  const slots = new THREE.InstancedMesh(new THREE.BoxGeometry(.007, ROWS * CELL + .04, .1), new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: .5 }), COLS - 1); for (let i = 1; i < COLS; i++) { o.position.set(-W / 2 + i * CELL, FLOOR + ROWS * CELL / 2, -.01); o.updateMatrix(); slots.setMatrixAt(i - 1, o.matrix); } S.add(slots);
  const pegs = []; for (let j = 0; j < 9; j++)for (let i = -8; i <= 8; i++) { const x = (i + (j % 2 ? .5 : 0)) * .3; if (Math.abs(x) < W / 2 - .1) pegs.push([x, TOP + .34 + j * .28]); }
  const pg = new THREE.CylinderGeometry(PEG, PEG, .2, 20); pg.rotateX(Math.PI / 2); const pm = new THREE.InstancedMesh(pg, brass, pegs.length); pegs.forEach((p, i) => { o.position.set(p[0], p[1], .02); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); }); pm.castShadow = true; S.add(pm);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(R + .002, phone ? 12 : 18, phone ? 8 : 12), new THREE.MeshPhysicalMaterial({ roughness: .22, clearcoat: .8, clearcoatRoughness: .1 }), N); beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage); beads.frustumCulled = false; beads.castShadow = beads.receiveShadow = true; for (let i = 0; i < N; i++)beads.setColorAt(i, new THREE.Color()); S.add(beads);
  const puck = add(new THREE.SphereGeometry(.3, 48, 32), steel(), 0, 0, 0); puck.visible = false;
  // state: 0 waiting, 1 among the pegs, 2 falling down its slot, 3 at rest, 4 tipped out, 5 gone
  const X = new Float32Array(N), Y = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), ST = new Uint8Array(N), col = new Uint8Array(N), row = new Uint8Array(N), inn = new Uint8Array(COLS), rest = new Uint8Array(COLS);
  const GW = 52, GH = 34, head = new Int16Array(GW * GH), next = new Int16Array(N), cx = x => clamp((x + W / 2) / .096 + 1 | 0, 0, GW - 1), cy = y => clamp((y - TOP) / .096 | 0, 0, GH - 1), slotX = c => -W / 2 + (c + .5) * CELL;
  let art = 'Rainbow', out = 0, flow = 0, sent = 0, done = 0, over = false, held = null, tickT = 0, live = []; const c = new THREE.Color(), v = new THREE.Vector3(), ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hiss = sound.loop('bandpass', .7);
  function fill() {
    let k = 0; const order = [...Array(COLS).keys()]; for (let r = 0; r < ROWS; r++) { for (let i = COLS - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; } for (const q of order) { col[k] = q; row[k] = r; ST[k] = 0; beads.setColorAt(k, ART[art]((q + .5) / COLS, (r + .5) / ROWS)); k++; } }
    o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < N; i++)beads.setMatrixAt(i, o.matrix); o.scale.setScalar(1); beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true; inn.fill(0); rest.fill(0); live = []; sent = done = flow = 0; over = false; out = 0;
  }
  function pour() { if (!sent) return fill(); if (out) return; out = .001; live = []; for (let i = 0; i < N; i++)if (ST[i] && ST[i] < 4) { ST[i] = 4; VY[i] = Math.min(VY[i], 0); live.push(i); } sound.noise({ f: 900, to: 300, dur: .9, gain: .25, attack: .1 }); sound.tone({ f: 190, to: 90, dur: .09, gain: .3 }); }
  function move(dt) {
    head.fill(-1); for (const i of live)if (ST[i] === 1) { const g = cy(Y[i]) * GW + cx(X[i]); next[i] = head[g]; head[g] = i; }
    for (const i of live) {
      const s = ST[i], tx = slotX(col[i]); if (s === 3 || s === 5) continue; VY[i] -= 9 * dt;
      if (s === 4) { X[i] += VX[i] * dt; Y[i] += VY[i] * dt; if (Y[i] < -9) ST[i] = 5; continue; }
      if (s === 2) { VY[i] = Math.max(VY[i], -6); Y[i] += VY[i] * dt; X[i] += (tx - X[i]) * ease(40, dt); const f = FLOOR + CELL / 2 + row[i] * CELL; if (rest[col[i]] === row[i] && Y[i] <= f) { Y[i] = f; X[i] = tx; ST[i] = 3; rest[col[i]]++; done++; if (tickT <= 0) { tickT = .032; const n = [0, 2, 4, 7, 9][col[i] % 5] + 12 * (col[i] * 2 / COLS | 0); sound.tone({ f: 620 * 2 ** (n / 12), dur: .07, gain: .05, type: 'triangle', room: .5 }); } } else if (rest[col[i]] < row[i]) Y[i] = Math.max(Y[i], FLOOR + CELL / 2 + (rest[col[i]] + 1) * CELL); continue; }
      const low = Y[i] < TOP + .2, d = tx - X[i], want = clamp(d * (low ? 14 : 3), -2.8, 2.8); VX[i] += (want - VX[i]) * ease(low ? 22 : 6, dt); VY[i] *= 1 - 2.2 * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
      if (low) { if (Y[i] < TOP + R) { if (Math.abs(d) < .02) { ST[i] = 2; row[i] = inn[col[i]]++; beads.setColorAt(i, ART[art]((col[i] + .5) / COLS, (row[i] + .5) / ROWS)); beads.instanceColor.needsUpdate = true; } else { Y[i] = TOP + R; VY[i] = 0; } } }
      else {
        const j = Math.round((Y[i] - TOP - .34) / .28); for (let q = j - 1; q <= j + 1; q++) { if (q < 0 || q > 8) continue; const off = q % 2 ? .15 : 0, px = Math.round((X[i] - off) / .3) * .3 + off, py = TOP + .34 + q * .28; if (Math.abs(px) < W / 2 - .1) hit(i, px, py, PEG + R, 1.25); }
        const gx = cx(X[i]), gy = cy(Y[i]); for (let a = Math.max(0, gy - 1); a <= Math.min(GH - 1, gy + 1); a++)for (let b = Math.max(0, gx - 1); b <= Math.min(GW - 1, gx + 1); b++)for (let k = head[a * GW + b]; k >= 0; k = next[k])if (k < i) { const ex = X[i] - X[k], ey = Y[i] - Y[k], l = ex * ex + ey * ey; if (l < 4 * R * R && l > 1e-8) { const m = Math.sqrt(l), h = (2 * R - m) * .5 / m, nx = ex / m, ny = ey / m, rv = (VX[i] - VX[k]) * nx + (VY[i] - VY[k]) * ny; X[i] += ex * h; Y[i] += ey * h; X[k] -= ex * h; Y[k] -= ey * h; if (rv < 0) { const q = rv * .55; VX[i] -= q * nx; VY[i] -= q * ny; VX[k] += q * nx; VY[k] += q * ny; } } }
      }
      if (held) hit(i, held.x, held.y, .3 + R, 1.1); const lim = W / 2 - R; if (Math.abs(X[i]) > lim) { X[i] = Math.sign(X[i]) * lim; VX[i] *= -.2; }
    }
  }
  function hit(i, px, py, r, k) { const ex = X[i] - px, ey = Y[i] - py, l = ex * ex + ey * ey; if (l >= r * r || l < 1e-9) return; const m = Math.sqrt(l), nx = ex / m, ny = ey / m, vn = VX[i] * nx + VY[i] * ny; X[i] = px + nx * r; Y[i] = py + ny * r; if (vn < 0) { VX[i] -= k * vn * nx; VY[i] -= k * vn * ny; if (vn < -.7 && tickT <= 0) { tickT = .03; sound.noise({ f: rand(3800, 7000), q: 6, dur: .012, gain: .12, room: .2 }); } } }
  const toy = {
    name: 'Beads', scene: st.scene, cam, get title() { return over ? art : sent ? done + ' of ' + N : 'Beads'; }, get hint() { return over ? 'Pick another picture' : 'Drag through the falling beads'; }, dbg: { ST, get done() { return done; } },
    controls: () => [{ label: 'Picture', value: art, options: Object.keys(ART).map(x => [x, x]), set(x) { art = x; pour(); } }, { button: 'Pour again', run: pour }],
    start: fill, stop() { held = null; hiss.set(0); }, key(d) { if (d && over) pour(); },
    pointer(type, ndc) { if (type === 'up') { held = null; return; } if (type === 'down') held = new THREE.Vector3(); if (!held) return; ray.setFromCamera(ndc, cam); if (ray.ray.intersectPlane(pl, v)) held.set(clamp(v.x, -W / 2 + .3, W / 2 - .3), clamp(v.y, TOP + .4, SPOUT - .3), 0); },
    update(dt) {
      tickT -= dt; if (out) { out += dt; if (out > 1.25) fill(); } gate.position.x += ((out ? W + 1.2 : 0) - gate.position.x) * ease(out ? 9 : 14, dt); gate.visible = Math.abs(gate.position.x) < W * .8;
      if (!out) { flow += dt * 165; while (flow > 1) { flow--; if (sent < N) { const i = sent++; X[i] = rand(-.92, .92); Y[i] = SPOUT + rand(.0, .2); VX[i] = rand(-.4, .4); VY[i] = -1.6; ST[i] = 1; live.push(i); } } }
      const n = Math.max(1, Math.ceil(dt * 170)); for (let q = 0; q < n; q++)move(dt / n);
      for (const i of live) { o.position.set(X[i], Y[i], 0); o.scale.setScalar(ST[i] === 5 ? 0 : 1); o.updateMatrix(); beads.setMatrixAt(i, o.matrix); } o.scale.setScalar(1); if (live.length) beads.instanceMatrix.needsUpdate = true; live = live.filter(i => ST[i] !== 3 && ST[i] !== 5);
      hiss.set(out ? 0 : clamp(live.length / 350) * .05, 5200); if (!over && done === N) { over = true; sound.chord(); buzz([10, 40, 10]); } puck.visible = !!held; if (held) puck.position.copy(held);
      const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(7.1 / 2 / t / ui.room, 5.3 / 2 / t / cam.aspect); cam.position.set(d * .1, d * .05, d); cam.lookAt(0, .07, 0);
    }
  }; return toy;
}
