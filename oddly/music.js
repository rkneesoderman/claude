// Marble music: a marble bounces down a course worked out so every landing is a note of the tune.
// Or draw your own bars under a dripping spout. Long bars are low notes, short ones are high.
import { THREE, studio, sound, buzz, clamp, rand, ease, roundedBox, steel, phone } from './core.js';
const G = 14, R = .17, TH = .1, STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => { const m = n.match(/^([A-G])([#b]?)(\d)$/); return 440 * 2 ** ((STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
// "E4 F4:2 -:1" = notes with their length in steps, - is a rest
const read = (s, unit) => { let t = 0; const out = []; for (const w of s.trim().split(/\s+/)) { const [n, d = 1] = w.split(':'); if (n !== '-') out.push({ t, f: n.split('+').map(hz), d: d * unit }); t += d * unit; } return { notes: out, end: t }; };
// all old enough to belong to everyone
const TUNES = {
  'Ode to Joy': [.21, 'E5:2 E5:2 F5:2 G5:2 G5:2 F5:2 E5:2 D5:2 C5:2 C5:2 D5:2 E5:2 E5:3 D5 D5:4 E5:2 E5:2 F5:2 G5:2 G5:2 F5:2 E5:2 D5:2 C5:2 C5:2 D5:2 E5:2 D5:3 C5 C5:4 D5:2 D5:2 E5:2 C5:2 D5:2 E5 F5 E5:2 C5:2 D5:2 E5 F5 E5:2 D5:2 C5:2 D5:2 G4:4 E5:2 E5:2 F5:2 G5:2 G5:2 F5:2 E5:2 D5:2 C5:2 C5:2 D5:2 E5:2 D5:3 C5 C5:4', 'C3+G3:8 G3+B3:8 C3+G3:8 G3+B3:8 C3+G3:8 G3+B3:8 C3+G3:8 G3+B3:4 C3+G3:4 G3+B3:8 G3+B3:8 G3+B3:8 D3+G3:8 C3+G3:8 G3+B3:8 C3+G3:8 G3+B3:4 C3+C4:4'],
  'Für Elise': [.17, 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:3 C4 E4 A4 B4:3 E4 G#4 B4 C5:3 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:3 C4 E4 A4 B4:3 E4 C5 B4 A4:3 B4 C5 D5 E5:3 G4 F5 E5 D5:3 F4 E5 D5 C5:3 E4 D5 C5 B4:3 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:3 C4 E4 A4 B4:3 E4 C5 B4 A4:6', '-:8 A2 E3 A3 -:3 E2 E3 G#3 -:3 A2 E3 A3 -:9 A2 E3 A3 -:3 E2 E3 G#3 -:3 A2 E3 A3 -:3 C3 G3 C4 -:3 G2 G3 B3 -:3 A2 E3 A3 -:3 E2 E3 E4 -:9 A2 E3 A3 -:3 E2 E3 G#3 -:3 A2 E3 A3'],
  'Canon': [.19, 'F#5:4 E5:4 D5:4 C#5:4 B4:4 A4:4 B4:4 C#5:4 A5:2 F#5 G5 A5:2 F#5 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 F#5:2 D5 E5 F#5:2 F#4 G4 A4 B4 A4 G4 A4 F#4 G4 A4 G4:2 B4 A4 G4:2 F#4 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 G4:2 B4 A4 B4:2 C#5 D5 A4 B4 C#5 D5 E5 F#5 G5 A5 F#5:8', 'D3+A3:4 A2+E3:4 B2+F#3:4 F#2+C#3:4 G2+D3:4 D3+A3:4 G2+D3:4 A2+E3:4 D3+A3:8 A2+E3:8 B2+F#3:8 F#2+C#3:8 G2+D3:8 D3+A3:8 G2+D3:8 A2+E3:8 D3+A3:8'],
  'Mountain King': [.25, 'B3 C#4 D4 E4 F#4 D4 F#4:2 F4 C#4 F4:2 E4 C4 E4:2 B3 C#4 D4 E4 F#4 D4 F#4 B4 A4 F#4 D4 F#4 A4:4 B4 C#5 D5 E5 F#5 D5 F#5:2 F5 C#5 F5:2 E5 C5 E5:2 B4 C#5 D5 E5 F#5 D5 F#5 B5 A5 F#5 D5 F#5 A5:4 B4 C#5 D5 E5 F#5 D5 F#5:2 F5 C#5 F5:2 E5 C5 E5:2 B4 C#5 D5 E5 F#5 D5 F#5 B5 A5 F#5 D5 F#5 B5:4', 'B2:2 F#3:2 B2:2 F#3:2 B2:2 F3:2 B2:2 E3:2 B2:2 F#3:2 B2:2 F#3:2 D3:2 A3:2 D3:2 A3:2 B2:2 F#3:2 B2:2 F#3:2 B2:2 F3:2 B2:2 E3:2 B2:2 F#3:2 B2:2 F#3:2 D3:2 A3:2 D3:2 A3:2 B2:2 F#3:2 B2:2 F#3:2 B2:2 F3:2 B2:2 E3:2 B2:2 F#3:2 B2:2 F#3:2 D3:2 A3:2 B2+F#3:4', .55],
  'Jingle Bells': [.2, 'E5:2 E5:2 E5:4 E5:2 E5:2 E5:4 E5:2 G5:2 C5:3 D5 E5:8 F5:2 F5:2 F5:3 F5 F5:2 E5:2 E5:2 E5 E5 E5:2 D5:2 D5:2 E5:2 D5:4 G5:4 E5:2 E5:2 E5:4 E5:2 E5:2 E5:4 E5:2 G5:2 C5:3 D5 E5:8 F5:2 F5:2 F5:3 F5 F5:2 E5:2 E5:2 E5 E5 G5:2 G5:2 F5:2 D5:2 C5:8', 'C3:4 G3:4 C3:4 G3:4 C3:4 G3:4 C3:4 G3:4 F3:4 C4:4 C3:4 G3:4 D3:4 A3:4 G3:4 B3:4 C3:4 G3:4 C3:4 G3:4 C3:4 G3:4 C3:4 G3:4 F3:4 C4:4 C3:4 G3:4 G3:4 B3:4 C3+C4:8']
};
const mallet = (f, gain, delay = 0) => { sound.tone({ f, dur: .75, gain, room: .8, delay }); sound.tone({ f: f * 3.93, dur: .11, gain: gain * .35, delay }); sound.tone({ f: f * 2, dur: .3, gain: gain * .22, type: 'triangle', delay, room: .6 }); sound.noise({ f: 3200, q: 2, dur: .012, gain: gain * .35, delay }); };
const bassNote = (f, delay) => { sound.tone({ f, dur: 1.1, gain: .16, type: 'triangle', room: .7, delay }); sound.tone({ f: f * 2, dur: .5, gain: .05, delay }); };
export function musicToy(ui) {
  const st = studio({ block: false, turn: 0, wall: 0x2a2350 }), S = st.scene, cam = new THREE.PerspectiveCamera(30, 1, .1, 200); st.back.visible = false; S.background.set(0x231d47); S.environmentIntensity = .75; st.key.shadow.radius = 5; Object.assign(st.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x3a3170, roughness: .85 })); wall.position.z = -.75; wall.receiveShadow = true; S.add(wall);
  const MAXB = 260, bars = new THREE.InstancedMesh(roundedBox(1, TH * 2, .62, .06, 3), new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }), MAXB); bars.frustumCulled = false; bars.castShadow = bars.receiveShadow = true; for (let i = 0; i < MAXB; i++)bars.setColorAt(i, new THREE.Color()); S.add(bars);
  const MAXM = 40, balls = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 40, 28), new THREE.MeshPhysicalMaterial({ color: 0xffb347, roughness: .16, metalness: .25, clearcoat: 1, emissive: 0x5a2c00 }), MAXM); balls.frustumCulled = false; balls.castShadow = true; S.add(balls);
  const TR = 46, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb45a }), TR); trail.frustumCulled = false; S.add(trail); const tp = Array.from({ length: TR }, () => new THREE.Vector3(0, 99, 0)); let ti = 0;
  const RN = 12, rings = Array.from({ length: RN }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.position.z = -.7; m.visible = false; m.t = 9; S.add(m); return m; }); let ri = 0;
  const spout = new THREE.Mesh(new THREE.LatheGeometry([[.24, 0], [.3, 0], [.3, .1], [.27, .12], [.27, .6], [.24, .6]].map(p => new THREE.Vector2(...p)), 40), steel({ color: 0xd8a24a, roughness: .25, side: THREE.DoubleSide })); spout.castShadow = true; S.add(spout);
  let tune = 'Ode to Joy', plan = [], bass = [], T = 0, endT = 0, slow = 1, held = false, played = 0, over = 0, bi = 0, camY = 0, B = [], M = [], drip = 0, line = null, W = 2.5, tap = 0; const o = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), ray = new THREE.Raycaster(), pl = new THREE.Plane(Z, 0), draw = () => tune === 'Draw your own';
  const hue = f => c.setHSL((Math.log2(f / 220) * .5 + 2) % 1, .82, .52).clone();
  function compose() {
    const [unit, mel, low, rush] = TUNES[tune], a = read(mel, unit), b = read(low, unit), warp = t => rush ? (1 - Math.exp(-t / a.end * Math.log(1 / rush))) * a.end / Math.log(1 / rush) : t, lead = 1.1; // some tunes speed up as they go
    bass = b.notes.map(n => ({ ...n, t: warp(n.t) + lead })); const N = []; a.notes.forEach((n, i) => { const t = warp(n.t) + lead, g = i + 1 < a.notes.length ? warp(a.notes[i + 1].t) + lead - t : 0, m = Math.max(1, Math.ceil(g / .9)); for (let k = 0; k < m; k++)N.push({ f: n.f[0], t: t + g * k / m, soft: k > 0 }); }); // long notes get a quiet second bounce
    plan = course(N, lead); endT = plan.at(-1).t + 2.4;
  }
  // distance from a point to a bar as it is drawn
  const off = (b, x, y) => { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.bar[0], dy = y - b.bar[1]; return dx * dx + dy * dy > .8 ? 1 : Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - b.len / 2), Math.max(0, Math.abs(dy * c - dx * s) - TH)); };
  function course(N, lead) { // pick bounces one by one: the marble lands exactly on time and clear of every other bar
    let x = 0, y = 0, vin = [0, -G * .5], undo = 0; const back = [], P = [{ t: lead - .5, x, y: G * .125, v: [0, 0] }], seen = [], clear = R * .95;
    for (let i = 0; i < N.length; i++) {
      const n = N[i], dt = Math.max(.05, (N[i + 1]?.t ?? n.t + .9) - n.t), len = clamp(.95 - Math.log2(n.f / 220) * .16, .5, .95), near = P.slice(-20).filter(w => w.bar), old = seen.slice(-200, -5); let best = null, bs = 1e9;
      for (let k = 0; k < 90 && (k < 45 || bs > 9); k++) {
        const drop = rand(.3, .95) * Math.min(1, dt / .22 + .15), vx = rand(-3.6, 3.6), nx = x + vx * dt; if (Math.abs(nx) > W) continue; const vy = (-drop + .5 * G * dt * dt) / dt, nn = [vx - vin[0], vy - vin[1]], l = Math.hypot(...nn) || 1; nn[0] /= l; nn[1] /= l; const b = { bar: [x - nn[0] * (R + TH), y - nn[1] * (R + TH)], a: Math.atan2(-nn[0], nn[1]), len };
        let s = Math.abs(nx) * .16 + (Math.abs(vx * dt) < .5 ? 1.4 : 0) + rand(0, .3) + (nn[1] < .25 ? 3 : 0), hits = 0; for (let q = 1; q <= 14; q++) { const t = dt * q / 14, px = x + vx * t, py = y + vy * t - .5 * G * t * t; for (const w of near) if (off(w, px, py) < clear) hits++; if (q > 3 && off(b, px, py) < clear) hits++; } for (const w of old) if (off(b, w[0], w[1]) < clear) hits++; for (const w of near) if (Math.hypot(w.bar[0] - b.bar[0], w.bar[1] - b.bar[1]) < (w.len + len) * .5) s += 2; s += hits * 10; if (s < bs) { bs = s; best = { vx, vy, b, nx, ny: y - drop, hits }; }
      }
      const q = best || { vx: -x / dt, vy: G * dt / 2, b: { bar: [x, y - R - TH], a: 0, len }, nx: 0, ny: y, hits: 1 }; if (q.hits && undo < 90 && i > 6) { undo++; i -= 2 + undo % 5; const b = back[i]; P.length = i + 1; seen.length = i * 14; ({ x, y, vin } = b); i--; continue; } // boxed in: step back a few notes and try another way
      back[i] = { x, y, vin }; P.push({ t: n.t, x, y, v: [q.vx, q.vy], ...q.b, f: n.f, soft: n.soft, c: hue(n.f), hit: -9 }); for (let k = 0; k < 14; k++) { const t = dt * k / 14; seen.push([x + q.vx * t, y + q.vy * t - .5 * G * t * t]); } vin = [q.vx, q.vy - G * dt]; x = q.nx; y = q.ny;
    } return P;
  }
  function reset() { W = cam.aspect >= 1 ? 2.7 : 1.75; T = 0; played = 0; over = 0; bi = 0; tp.forEach(p => p.set(0, 99, 0)); rings.forEach(r => r.t = 9); M = []; line = null; drip = .2; if (draw()) { if (!B.length) B = cam.aspect >= 1 ? [[-1.1, .9, .5, .45], [.9, -.3, 2, .1], [-.6, -1.6, 1.1, -1.9]].map(bar) : [[-.7, 1.4, .5, .9], [.3, -.4, 1.3, -.1], [-1.2, -1.6, -.1, -2.1]].map(bar); camY = 0; } else { compose(); camY = -.6; } }
  const bar = ([x0, y0, x1, y1]) => { const l = Math.hypot(x1 - x0, y1 - y0), k = clamp(Math.round((3.4 - l) * 4.4), 0, 14), f = 220 * 2 ** ([0, 2, 4, 7, 9][k % 5] / 12 + (k / 5 | 0)); return { x0, y0, x1, y1, f, c: hue(f), hit: -9 }; };
  function ring(x, y, col) { const r = rings[ri++ % RN]; r.t = 0; r.visible = true; r.position.x = x; r.position.y = y; r.material.color.copy(col); }
  function hit(f, x, y, col, gain, delay = 0) { mallet(f, gain, delay); ring(x, y, col); buzz(5); }
  return {
    name: 'Music', scene: S, cam, get title() { return draw() ? 'Your tune' : over ? tune : tune; }, get hint() { return draw() ? 'Drag to draw a bar. Tap one to remove it' : 'Hold for slow motion'; }, dbg: { get plan() { return plan; }, get T() { return T; }, get B() { return B; }, get M() { return M; }, TUNES, read },
    controls: () => [{ label: 'Tune', value: tune, options: [...Object.keys(TUNES), 'Draw your own'].map(x => [x, x]), set(x) { tune = x; reset(); } }, draw() ? { button: 'Clear', run() { B = []; M = []; } } : { button: 'Play again', run: reset }],
    start: reset, stop() { held = false; line = null; }, resized() { if ((cam.aspect >= 1) !== (W > 2)) { B = []; reset(); } }, key(d) { held = d && !draw(); },
    pointer(type, ndc) {
      if (!draw()) { held = type === 'up' ? false : type === 'down' ? true : held; return; } ray.setFromCamera(ndc, cam); const p = ray.ray.intersectPlane(pl, v); if (!p) return;
      if (type === 'down') line = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; else if (type === 'move' && line) { line.x1 = p.x; line.y1 = p.y; const l = Math.hypot(p.x - line.x0, p.y - line.y0); if (l > 3.4) { line.x1 = line.x0 + (p.x - line.x0) * 3.4 / l; line.y1 = line.y0 + (p.y - line.y0) * 3.4 / l; } }
      else if (type === 'up' && line) { const l = Math.hypot(line.x1 - line.x0, line.y1 - line.y0); if (l > .35 && B.length < 40) { const b = bar([line.x0, line.y0, line.x1, line.y1]); b.hit = T; B.push(b); mallet(b.f, .3); } else if (l < .15) { let m = .3, k = -1; B.forEach((b, i) => { const d = near(b, line.x0, line.y0).d; if (d < m) { m = d; k = i; } }); if (k >= 0) { B.splice(k, 1); sound.noise({ f: 900, to: 300, dur: .06, gain: .25 }); } } line = null; }
    },
    update(dt, tt) {
      slow += ((held ? .3 : 1) - slow) * ease(8, dt); const d = dt * slow; T += d; let n = 0, m = 0; const put = (x, y, a, len, col, glow, s = 1) => { o.position.set(x, y, 0); o.rotation.set(0, 0, a); o.scale.set(len * s, s, s); o.updateMatrix(); bars.setMatrixAt(n, o.matrix); bars.setColorAt(n++, c.copy(col).multiplyScalar(.6 + 3.2 * glow)); };
      if (draw()) {
        if ((drip -= d) < 0) { drip = .95; if (M.length >= MAXM) M.shift(); M.push({ x: rand(-.01, .01), y: 3.15, vx: 0, vy: -.5, w: 0 }); sound.noise({ f: 700, to: 300, q: 3, dur: .03, gain: .1 }); }
        const sub = Math.max(2, Math.ceil(d * 480)), h = d / sub; for (let q = 0; q < sub; q++)for (const b of M) { b.vy -= 7 * h; b.x += b.vx * h; b.y += b.vy * h; b.w -= h; for (const k of B) { const e = near(k, b.x, b.y); if (e.d < R + TH) { const nx = (b.x - e.x) / (e.d || 1), ny = (b.y - e.y) / (e.d || 1), vn = b.vx * nx + b.vy * ny; b.x = e.x + nx * (R + TH); b.y = e.y + ny * (R + TH); if (vn < 0) { b.vx -= 1.86 * vn * nx; b.vy -= 1.86 * vn * ny; if (vn < -.35 && b.w < 0) { b.w = .05; k.hit = T; hit(k.f, e.x, e.y, k.c, clamp(-vn * .085, .05, .34)); } } } } } M = M.filter(b => b.y > -6);
        for (const b of B) put((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.atan2(b.y1 - b.y0, b.x1 - b.x0), Math.hypot(b.x1 - b.x0, b.y1 - b.y0) + TH * 2, b.c, Math.exp(-(T - b.hit) * 5)); if (line) { const l = Math.hypot(line.x1 - line.x0, line.y1 - line.y0); if (l > .1) put((line.x0 + line.x1) / 2, (line.y0 + line.y1) / 2, Math.atan2(line.y1 - line.y0, line.x1 - line.x0), l + TH * 2, bar([line.x0, line.y0, line.x1, line.y1]).c, .15); }
        for (const b of M) { o.position.set(b.x, b.y, 0); o.rotation.set(0, 0, -b.x * 4); o.scale.setScalar(1); o.updateMatrix(); balls.setMatrixAt(m++, o.matrix); }
        spout.position.set(0, 3.1, 0);
      } else {
        while (bass[bi] && bass[bi].t < T + .05 * slow) { for (const f of bass[bi].f) bassNote(f, Math.max(0, bass[bi].t - T) / slow); bi++; }
        while (plan[played + 1] && plan[played + 1].t < T + .05 * slow) { const p = plan[++played]; hit(p.f, p.bar[0], p.bar[1], p.c, p.soft ? .12 : .34, Math.max(0, p.t - T) / slow); p.hit = p.t; }
        let i = played; if (plan[i].t > T && i) i--; const p = plan[i], e = Math.max(0, T - p.t), x = p.x + p.v[0] * e, y = p.y + p.v[1] * e - .5 * G * e * e; if (T >= plan[0].t) { o.position.set(x, y, 0); o.rotation.set(0, 0, -x * 5); o.scale.setScalar(1); o.updateMatrix(); balls.setMatrixAt(m++, o.matrix); tp[ti++ % TR].set(x, y, 0); }
        plan.forEach((p, k) => { if (!p.bar || k < played - 60) return; const s = clamp((T - p.t + 2.6) * 3), hitT = T - p.hit; if (s > 0) { const dip = hitT > 0 ? Math.exp(-hitT * 9) * Math.sin(Math.min(hitT * 26, 3.14)) * .09 : 0; put(p.bar[0] + Math.sin(p.a) * dip, p.bar[1] - Math.cos(p.a) * dip, p.a, p.len, p.c, hitT > 0 ? Math.exp(-hitT * 3.2) : 0, s * (2 - s)); } });
        spout.position.set(0, G * .125 + .06, 0); const last = plan.at(-1); camY += ((T > last.t ? last.y - .6 : y - .75) - camY) * ease(T > last.t ? 2 : 4.2, dt); if (!over && T > last.t + 1) { over = 1; sound.chord(); } if (T > endT + 3) reset();
      }
      bars.count = n; balls.count = m; bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = balls.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < TR; i++) { const a = ((ti - i) % TR + TR) % TR; o.position.copy(tp[a]); o.rotation.set(0, 0, 0); o.scale.setScalar(draw() || i < 2 ? 0 : R * .5 * (1 - i / TR)); o.position.z = -.05; o.updateMatrix(); trail.setMatrixAt(a, o.matrix); } trail.instanceMatrix.needsUpdate = true;
      for (const r of rings) if (r.visible) { r.t += d; r.scale.setScalar(.35 + r.t * 2.4); r.material.opacity = .55 * Math.exp(-r.t * 3.5); if (r.t > 1.4) r.visible = false; }
      const t = Math.tan(cam.fov * Math.PI / 360), z = Math.max((draw() ? 7.2 : 6.4) / 2 / t / ui.room, (W + .75) / t / cam.aspect); cam.position.set(0, camY + z * .06, z); cam.lookAt(0, camY, 0); wall.position.y = camY; st.key.position.set(4, camY + 7, 10); st.key.target.position.set(0, camY, 0);
    }
  };
  function near(b, x, y) { const dx = b.x1 - b.x0, dy = b.y1 - b.y0, t = clamp(((x - b.x0) * dx + (y - b.y0) * dy) / (dx * dx + dy * dy)), px = b.x0 + dx * t, py = b.y0 + dy * t; return { x: px, y: py, d: Math.hypot(x - px, y - py) }; }
}
