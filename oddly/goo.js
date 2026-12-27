// Two toys on one engine: bars of paint that drop at a chosen viscosity, and a hydraulic press.
import { THREE, studio, sound, buzz, clamp, rand, ease, roundedBox, steel, Shake, solid, phone } from './core.js';
import { crushables } from './crush.js';
import { melon } from './melon.js';
const C = .1, toWorld = v => v.set((v.x - 32) * C, (v.y - 14) * C, (v.z - 32) * C), MAXV = 90000, G0 = 150;

class Engine {
  constructor() {
    this.q = {}; this.busy = false; this.acc = 0;
    try { this.w = new Worker('goo-worker.js'); this.w.onmessage = e => e.data.error ? this.inline() : this.got(e.data); this.w.onerror = () => this.inline(); } catch { this.inline(); }
    const g = this.geo = new THREE.BufferGeometry(), at = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(MAXV * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); };
    at('position', 3); at('normal', 3); at('tint', 1); g.setIndex(new THREE.BufferAttribute(new Uint32Array(MAXV * 6), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.a = { value: new THREE.Color() }; this.b = { value: new THREE.Color() }; this.grain = { value: 0 }; this.flesh = { value: 0 };
    this.mat = solid(new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .07 }), `
      diffuseColor.rgb=mix(gA,gB,smoothstep(0.,1.,v_tint)); if(grain>0.){float s=vn(vP*9.)*.6+vn(vP*21.)*.4;diffuseColor.rgb*=.72+.5*s;rough=.95;}
      if(flesh>0.){float s=vn(vP*4.)*.5+vn(vP*11.)*.35+vn(vP*26.)*.25;diffuseColor.rgb=mix(vec3(.3,.004,.012),vec3(.86,.09,.09),smoothstep(.25,.85,s));rough=mix(.62,.2,smoothstep(.3,.6,s));}`, { flesh: this.flesh, gA: this.a, gB: this.b, grain: this.grain }, 'ATTR float tint;');
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.scale.setScalar(C); this.mesh.position.set(-3.2, -1.4, -3.2); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  // some browsers refuse workers in embedded pages: then run it here instead
  async inline() {
    if (this.run || this.loading) return; this.loading = true; this.w?.terminate(); this.w = null;
    for (const src of ['solver/solver.wasm.js', 'goo-worker.js']) await new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = r; document.head.append(s); });
    this.run = self.makeGoo(); if (this.last) this.run({ ...this.last, dt: 0 }); this.busy = false;
  }
  send(o) { if (o.clear) { this.q.add = []; this.q.clear = 1; } if (o.add) this.q.add = [...(this.q.add || []), ...o.add]; if (o.material) { this.q.material = o.material; this.last = { material: o.material }; } if (o.iso) this.q.iso = o.iso; }
  step(dt, extra) {
    this.acc = Math.min(this.acc + dt, 1 / 40); if (this.busy) return; // always simulate the time that really passed
    const m = { ...this.q, ...extra, dt: this.acc }; this.acc = 0; this.q = {}; this.busy = true;
    if (this.w) this.w.postMessage(m); else if (this.run) this.got(this.run(m)); else { this.q = m; delete this.q.dt; }
  }
  got(r) {
    this.busy = false; const g = this.geo; this.info = r;
    for (const [k, d] of [['position', r.pos], ['normal', r.nor], ['tint', r.tint]]) { const a = g.attributes[k]; a.array.set(d); a.clearUpdateRanges(); a.addUpdateRange(0, d.length); a.needsUpdate = true; }
    g.index.array.set(r.idx); g.index.clearUpdateRanges(); g.index.addUpdateRange(0, r.idx.length); g.index.needsUpdate = true; g.setDrawRange(0, r.idx.length); this.onframe?.(r);
  }
}
const mat = (eta, G, Y, o = {}) => [o.K || 9000, G, eta / G, Y, o.fric || 0, o.tens ?? .012, o.g || G0, o.slip || 0];
function frameCam(cam, aspect, y = .8, dist = 12.2, up = 4.9) { const d = dist * Math.max(1, 1.02 / aspect * .78); cam.fov = 30; cam.position.set(0, up * d / dist, d); cam.lookAt(0, y, 0); }

export function gooToy(ui) {
  const st = studio(), E = new Engine(), cam = new THREE.PerspectiveCamera(30, 1, .1, 200), shake = new Shake(); st.set.add(E.mesh);
  const VIS = { 0.5: 6, 3: 70, 10: 500, 50: 3000, 200: 30000 }; // thickness, in cells squared per second
  const COL = { Orange: ['#e06205', '#e06205'], Sherbet: ['#ff5a3c', '#ffd23e'], Berry: ['#c3184f', '#ff9fc0'], Cream: ['#f3e6cf', '#7a3a1d'] };
  let visc = 10, colour = 'Orange', drops = 0, wait = .5, topY = 14, down = null, ballPos = null, drag = 0, auto = true, stringT = 0, simT = 0; const due = []; // sounds and drops follow the goo's own clock, so slow devices stay in step
  const barMat = new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .07 }), bars = [0, 1].map(() => { const b = new THREE.Mesh(roundedBox(2.06, .5, .5, .1), barMat); b.castShadow = true; st.set.add(b); return b; });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.3, 48, 32), steel({ roughness: .06 })); ball.castShadow = true; ball.visible = false; st.set.add(ball);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), v = new THREE.Vector3();
  const tintOf = i => i % 4 / 3 * (colour === 'Orange' ? 0 : 1);
  function look() { E.a.value.set(COL[colour][0]); E.b.value.set(COL[colour][1]); }
  function reset() { E.send({ clear: 1, material: mat(1, 1, 1) }); drops = 0; due.length = 0; wait = .45; topY = 14; auto = true; }
  E.onframe = r => { simT += r.dt; wait -= r.dt; while (due.length && due[0].t <= simT) due.shift().f(); let m = 14; for (let i = 1; i < r.pos.length; i += 9)if (r.pos[i] > m && r.pos[i] < 33) m = r.pos[i]; topY = m; };
  const hover = 33;
  function drop() {
    if (drops >= (phone ? 4 : 6)) return; const o = drops % 2, t = tintOf(drops), v0 = visc < 1 ? 50 : visc < 5 ? 35 : 10; // thin paint is thrown down harder so it splashes
    E.send({ add: [-6, 6].map(s => [0, 32 + (o ? 0 : s), hover, 32 + (o ? s : 0), o ? 10 : 2.2, 2.2, o ? 2.2 : 10, -v0, t]) });
    const h = hover - 2.5 - topY, delay = (-v0 + Math.sqrt(v0 * v0 + 2 * G0 * Math.max(h, 1))) / G0, thick = clamp(Math.log10(visc * 2) / 2.6);
    sound.noise({ f: 500, to: 1100, q: 2, dur: .12, gain: .05 });
    due.push({ t: simT + delay, f() { sound.noise({ f: 2600 - 1700 * thick, to: 260, q: .8, dur: .3 - .16 * thick, gain: .5, type: 'lowpass', room: .4 });
    sound.tone({ f: 170 - 60 * thick, to: 48, dur: .22, gain: .5 }); if (thick < .5) for (let i = 0; i < 9; i++)sound.tone({ f: rand(300, 900), to: rand(900, 1700), dur: .05, gain: .06, delay: rand(.05, .5) });
    shake.hit(.35); buzz(14); } }); drops++; wait = .75;
  }
  const toy = {
    name: 'Goo', scene: st.scene, cam, get title() { return 'Viscosity ' + visc; },
    get hint() { return 'Drag through the goo to pull it around'; },
    controls: () => [
      { label: 'Viscosity', value: visc, options: [.5, 3, 10, 50, 200].map(x => [x, x]), set(x) { visc = x; reset(); } },
      { label: 'Colour', value: colour, options: Object.keys(COL).map(x => [x, x]), set(x) { colour = x; look(); reset(); } },
      { button: 'Drop again', run: reset }],
    start() { reset(); look(); }, stop() { down = null; ball.visible = false; },
    pointer(type, ndc) {
      if (type === 'down') {
        ray.setFromCamera(ndc, cam); const h = E.info?.idx.length && ray.intersectObject(E.mesh)[0]; let p = h?.point;
        if (!p) { plane.set(v.set(0, 1, 0), -.4); p = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (!p) return; }
        cam.getWorldDirection(v).negate(); v.y *= .3; v.normalize(); plane.setFromNormalAndCoplanarPoint(v, p); down = p.clone(); ballPos = p.clone(); drag = 0;
      } else if (type === 'move' && down) { ray.setFromCamera(ndc, cam); ray.ray.intersectPlane(plane, down) || 0; }
      else if (type === 'up') { down = null; }
    },
    update(dt, t) {
      const next = drops < 6; bars.forEach((b, i) => {
        const o = drops % 2, s = i ? .6 : -.6, k = clamp(1 - wait / .35); b.visible = next && k > 0; b.position.set(o ? 0 : s, 1.9 + (1 - k) * 1.2 + Math.sin(t * 2) * .02, o ? s : 0); b.rotation.y = o ? 0 : Math.PI / 2; b.scale.setScalar(Math.max(.01, k));
      });
      barMat.color.copy(E.a.value).lerp(E.b.value, tintOf(drops)); if (auto && wait <= -.05) drop();
      let m = null; ball.visible = !!down;
      if (down) {
        const p0 = ballPos.clone(); ballPos.lerp(down, ease(22, dt)); drag = ballPos.distanceTo(p0) / Math.max(dt, .001);
        const l = st.set.worldToLocal(ballPos.clone()); l.y = Math.max(l.y, .3); l.x = clamp(l.x, -2.7, 2.7); l.z = clamp(l.z, -2.7, 2.7); l.y = Math.min(l.y, 3.4); ball.position.copy(l); m = [l.x / C + 32, l.y / C + 14, l.z / C + 32];
        stringT -= dt * drag; if (stringT < 0) { stringT = rand(.25, .5); sound.noise({ f: rand(300, 700), to: rand(700, 1500), q: 5, dur: .09, gain: .14 }); sound.tone({ f: rand(110, 200), to: rand(200, 420), dur: .07, gain: .08 }); }
      }
      E.step(dt, { ball: m, r: 3, flow: { nu: VIS[visc] } }); frameCam(cam, cam.aspect); shake.apply(cam, dt);
    }
  }; toy.engine = E; return toy;
}

export async function pressToy(ui) {
  const st = studio(), E = new Engine(), cam = new THREE.PerspectiveCamera(30, 1, .1, 200), shake = new Shake(); st.set.add(E.mesh);
  // each thing: solver material, shapes to place, colours
  const cyl = (h, r, y, t = 0) => [2, 32, 14.4 + y + h, 32, r, h, r, 0, t];
  const things = crushables(st.set), PULP = mat(1e6, 3600, 260, { fric: .55, tens: .002 }), fruit = await melon(st.set);
  const ITEMS = {
    Watermelon: { thing: fruit },
    Cans: { thing: things.cans }, 'Toy truck': { thing: things.truck },
    'Layer cake': { m: mat(1e6, 4500, 1100), a: [0, 1, 2, 3, 4, 5].map(i => cyl(1.45, 7.6, i * 2.95, i % 2)), c: ['#d92f62', '#fff0d8'] },
    Jelly: { m: mat(1e7, 2600, 1e9, { tens: .4, K: 9000 }), a: [[0, 32, 14.5 + 6, 32, 7, 6, 7, 0, 0]], c: ['#e3173e', '#e3173e'], glass: 1 },
    Clay: { m: mat(1e6, 4500, 1700), a: [[1, 32, 14.4 + 8.5, 32, 8.5, 8.5, 8.5, 0, 0]], c: ['#b5552c', '#b5552c'], matte: 1 },
    Honey: { m: mat(700, 4500, 5000), a: [cyl(7, 7.5, 0)], c: ['#e08a00', '#e08a00'], glass: 1 },
    Sand: { m: mat(1e6, 4000, 160, { fric: .75, tens: .002 }), a: [cyl(7.5, 8, 0)], c: ['#3aa6c9', '#3aa6c9'], matte: 1, sand: 1 }
  };
  let item = 'Watermelon', hold = false, plate = 45, kg = 0, best = 0, touched = false, t0 = 0, crackle = 0, wasDown = false; const MIN = 15.4, MAX = 38, hum = sound.loop('lowpass', 6), squish = sound.loop('bandpass', 2);
  const ram = new THREE.Group(); st.set.add(ram);
  const disc = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [1.42, 0], [1.5, .05], [1.5, .42], [1.44, .5], [.6, .5], [.52, .62], [.52, .8], [0, .8]].map(p => new THREE.Vector2(...p)), 96), steel({ color: 0xa9b1b6, roughness: .32 }));
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, 9, 48), steel({ roughness: .05 })); rod.position.y = 5.2;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.505, 1.505, .2, 96, 1, true), new THREE.MeshStandardMaterial({ roughness: .5, map: canvasStripes() })); band.position.y = .24; ram.add(disc, rod, band); ram.traverse(o => { o.castShadow = o.receiveShadow = true; });
  function canvasStripes() { const c = document.createElement('canvas'); c.width = 1024; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#f2b90f'; x.fillRect(0, 0, 1024, 32); x.fillStyle = '#1b1c1e'; for (let i = -1; i < 32; i++) { x.beginPath(); x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 48, 0); x.lineTo(i * 32 + 32, 0); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function reset() { const I = ITEMS[item]; kg = 0; E.flesh.value = 0; for (const t of [things.cans, things.truck, fruit]) t.show(I.thing === t); best = 0; t0 = 0; wasDown = false; if (I.thing) { E.send({ clear: 1, add: [] }); return; } E.send({ clear: 1, material: I.m, add: I.a }); E.a.value.set(I.c[0]); E.b.value.set(I.c[1]); E.grain.value = I.sand ? 1 : 0; E.mat.clearcoat = I.matte ? .0 : 1; E.mat.roughness = I.matte ? .75 : I.glass ? .12 : .35; }
  E.onframe = r => { plate = r.plate; const T = ITEMS[item].thing, whole = item === 'Watermelon' && !fruit.open; kg += ((T && (T !== fruit || whole) ? T.press((plate - 14.15) * C, hold || !touched) : r.force * .0016 + (T === fruit ? fruit.load : 0)) - kg) * (whole ? .5 : .18);
    if (whole && fruit.ready) { // it held, it creaked, now it goes
      E.send({ clear: 1, material: PULP, add: [] }); E.flesh.value = 1; E.mat.clearcoat = .6; E.mat.roughness = .3; fruit.burst((plate - 14.15) * C); things.splash(); shake.hit(1.1); buzz([40, 20, 70]);
      sound.noise({ f: 2600, to: 300, q: .5, dur: .09, gain: .95, type: 'lowpass' }); sound.noise({ f: 5200, to: 1500, dur: .035, gain: .7 }); sound.tone({ f: 190, to: 42, dur: .2, gain: .8 }); sound.noise({ f: 900, to: 260, q: .8, dur: .5, gain: .45, delay: .05, type: 'lowpass' }); for (let i = 0; i < 14; i++)sound.noise({ f: rand(900, 3400), to: rand(500, 1200), q: 3, dur: rand(.02, .05), gain: .22, delay: rand(.03, .6) }); }
  };
  return {
    name: 'Press', scene: st.scene, cam, engine: E, get title() { return kg > 1.5 ? Math.round(kg) + ' tonnes' : item; }, get hint() { return 'Hold anywhere to press, let go to lift'; },
    controls: () => [{ label: 'Under the press', value: item, options: Object.keys(ITEMS).map(x => [x, x]), set(x) { item = x; reset(); } }, { button: 'Fresh one', run: reset }],
    start() { touched = false; reset(); }, stop() { hold = false; hum.set(0); squish.set(0); },
    pointer(type) { if (type === 'down') { hold = true; touched = true; sound.noise({ f: 2400, to: 700, dur: .25, gain: .12, type: 'highpass' }); } if (type === 'up' && hold) { hold = false; sound.noise({ f: 5000, to: 1500, dur: .5, gain: .12, type: 'highpass' }); } },
    key(down) { this.pointer(down ? 'down' : 'up'); },
    update(dt) {
      t0 += dt; const go = hold || (!touched && t0 > .7 && t0 < 3.6); const load = clamp(kg / 160), v = go ? -(item === 'Watermelon' ? plate > 32 ? 16 : fruit.open ? 11 * (1 - .4 * load) : 1.7 : (plate > 32 ? 16 : 9) * (1 - .55 * load)) : 26, moving = go ? plate > MIN + .05 : plate < MAX - .05;
      E.step(dt, { damp: item === 'Jelly' ? 4 : 14, plate: { v, min: MIN, max: MAX, r: 15 } }); ram.position.y += ((plate - 14.15) * C - ram.position.y) * ease(40, dt);
      hum.set(moving ? .16 + .2 * load : 0, 90 + 130 * load); squish.set(go && moving && kg > 2 && (!ITEMS[item].thing || fruit.open) ? .05 + .1 * load : 0, 380 + 500 * load);
      if (go && moving && kg > 3 && (!ITEMS[item].thing || fruit.open)) { crackle -= dt; if (crackle < 0) { crackle = rand(.03, .11); const s = item === 'Sand'; sound.noise({ f: s ? rand(3000, 7000) : rand(300, 1100), to: s ? 2500 : rand(500, 1800), q: s ? 1 : 5, dur: s ? .03 : .06, gain: .12 }); buzz(5); } }
      if (go && plate <= MIN + .05 && !wasDown) { wasDown = true; shake.hit(.6); buzz(40); sound.tone({ f: 90, to: 36, dur: .4, gain: .7 }); sound.noise({ f: 1800, to: 200, dur: .16, gain: .3, type: 'lowpass' }); } if (!go) wasDown = false;
      things.update(dt); fruit.update(dt); { const add = fruit.crush(ram.position.y, dt, go); if (add) E.send({ add }); } frameCam(cam, cam.aspect, .75, 11.6, 3.4); shake.apply(cam, dt);
    }
  };
}
