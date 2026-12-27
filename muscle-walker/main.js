import * as T from './lib/three.module.js';
import loadMujoco from './lib/mujoco.js';
import { Walker, readBrains } from './sim.js';
import { buildFigure } from './figure.js';

const $ = id => document.getElementById(id);

// ---------- loading ----------
async function get(path, onBytes) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(path + ' ' + r.status);
  if (!r.body) return (await r.arrayBuffer());
  const parts = [], rd = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); n += value.length; onBytes?.(value.length);
  }
  const out = new Uint8Array(n);
  let k = 0;
  for (const p of parts) { out.set(p, k); k += p.length; }
  return out.buffer;
}
let bytes = 0;
const count = n => { bytes += n; $('load').textContent = `Loading the physics: ${(bytes / 1e6).toFixed(1)} MB`; };
const text = async p => new TextDecoder().decode(await get(p, count));

async function main() {
  const [wasm, info, brainBytes, flat, tread, rough, land] = await Promise.all([
    get('lib/mujoco.wasm', count), text('data/body.json').then(JSON.parse), text('data/brains.json').then(JSON.parse),
    text('data/flat.xml'), text('data/treadmill.xml'), text('data/rough.xml'), text('data/rough.json').then(JSON.parse)]);
  const mj = await loadMujoco({ wasmBinary: wasm });
  const brains = readBrains(brainBytes, info);
  $('load').hidden = true;

  // ---------- the world ----------
  const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), SKY = '#ffd2ae';
  scene.background = new T.Color(SKY); scene.fog = new T.Fog(SKY, 14, 42);
  const cam = new T.PerspectiveCamera(38, 1, .05, 120);
  cam.up.set(0, 0, 1);
  scene.add(new T.HemisphereLight('#fff4e6', '#a08a72', 2.1));
  const sun = new T.DirectionalLight('#fff0d8', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 16 });
  scene.add(sun, sun.target);

  const paint = (size, draw, rep) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.repeat.set(...rep);
    return t;
  };
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .85, ...o });
  const box = (parent, w, d, h, x, y, z, m) => {
    const b = new T.Mesh(new T.BoxGeometry(w, d, h), m);
    b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b);
    return b;
  };
  const court = new T.Mesh(new T.PlaneGeometry(120, 120), mat('#fff', { map: paint(512, (g, s) => {
    g.fillStyle = '#1f7f7c'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#1b7572'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = '#3f9a95'; g.lineWidth = 5; g.strokeRect(0, 0, s, s);
  }, [60, 60]) }));
  court.receiveShadow = true;

  const sets = { practice: new T.Group(), head: new T.Group(), walk: new T.Group(), jump: new T.Group(), tread: new T.Group(), rough: new T.Group() };
  for (const g of Object.values(sets)) scene.add(g);
  scene.add(court);
  // head and jump: a round mat; jump also gets a height post
  for (const [g, r, c] of [[sets.head, 1.5, '#f3b13c'], [sets.jump, 1.2, '#ef7d57']]) {
    const m = new T.Mesh(new T.CircleGeometry(r, 48), mat(c)); m.position.z = .003; m.receiveShadow = true;
    const e = new T.Mesh(new T.RingGeometry(r, r + .06, 48), mat('#fff6ea')); e.position.z = .003; e.receiveShadow = true;
    g.add(m, e);
  }
  for (let i = 0; i < 6; i++) box(sets.jump, .07, .07, .1, 0, 1.0, .05 + i * .1, mat(i % 2 ? '#d8321a' : '#fff6ea')); // 10 cm bands
  const bar = box(sets.jump, .03, .9, .02, 0, .62, .02, mat('#22252b'));

  // walk and rough: a flag
  const flag = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(.018, .018, 1.5, 10).rotateX(Math.PI / 2), mat('#fff6ea')); pole.position.z = .75;
  const tri = new T.Shape([new T.Vector2(0, 0), new T.Vector2(.5, .16), new T.Vector2(0, .34)]);
  const cloth = new T.Mesh(new T.ShapeGeometry(tri).rotateX(Math.PI / 2), mat('#d8321a', { side: T.DoubleSide })); cloth.position.set(.015, 0, 1.13);
  const spot = new T.Mesh(new T.RingGeometry(.3, .36, 40), mat('#fff6ea')); spot.position.z = .006;
  pole.castShadow = cloth.castShadow = true; flag.add(pole, cloth, spot); scene.add(flag);

  // treadmill: belt top is at height 0, so the set around it is sunk
  const belt = new T.Mesh(new T.PlaneGeometry(3, 1.2), mat('#fff', { map: paint(128, (g, s) => {
    g.fillStyle = '#33363f'; g.fillRect(0, 0, s, s); g.fillStyle = '#4a4e59'; g.fillRect(0, 0, s * .12, s);
  }, [10, 1]) }));
  belt.position.z = .002; belt.receiveShadow = true;
  const metal = mat('#fff6ea', { roughness: .4 }), red = mat('#d8321a', { roughness: .5 });
  sets.tread.add(belt);
  box(sets.tread, 3, 1.2, .2, 0, 0, -.105, mat('#22252b'));
  for (const s of [1, -1]) {
    box(sets.tread, 3.2, .14, .26, 0, .68 * s, -.12, metal);
    box(sets.tread, .07, .07, 1.05, 1.42, .68 * s, .5, metal);
    box(sets.tread, 1.0, .06, .06, .95, .68 * s, .98, red);
  }
  box(sets.tread, .1, 1.42, .3, 1.5, 0, 1.1, red);
  const screen = document.createElement('canvas'); screen.width = 256; screen.height = 64;
  const screenTex = new T.CanvasTexture(screen); screenTex.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(new T.PlaneGeometry(.88, .22), new T.MeshBasicMaterial({ map: screenTex }));
  panel.rotation.set(Math.PI / 2, -Math.PI / 2, 0); panel.position.set(1.445, 0, 1.1); sets.tread.add(panel);

  // rough ground
  const { rows, cols, hx, hy, mm } = land;
  const roughHeight = (x, y) => {
    const fx = Math.min(cols - 1.001, Math.max(0, (x + hx) / (2 * hx) * (cols - 1))), fy = Math.min(rows - 1.001, Math.max(0, (y + hy) / (2 * hy) * (rows - 1)));
    const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, h = (r, c) => mm[r * cols + c] / 1000;
    return (h(j, i) * (1 - a) + h(j, i + 1) * a) * (1 - b) + (h(j + 1, i) * (1 - a) + h(j + 1, i + 1) * a) * b;
  };
  {
    const pos = [], col = [], idx = [], lo = new T.Color('#176a68'), hi = new T.Color('#f3b13c'), c = new T.Color();
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const h = mm[r * cols + k] / 1000;
      pos.push(-hx + k / (cols - 1) * 2 * hx, -hy + r / (rows - 1) * 2 * hy, h);
      c.lerpColors(lo, hi, Math.min(1, Math.max(0, .35 + h * 1.6))); col.push(c.r, c.g, c.b);
      if (r && k) { const n = r * cols + k; idx.push(n - cols - 1, n - cols, n, n - cols - 1, n, n - 1); }
    }
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true })); m.receiveShadow = true;
    sets.rough.add(m);
    for (const s of [1, -1]) box(sets.rough, 2 * hx, .12, 1.2, 0, s * (hy + .06), -.3, metal);
  }

  // ---------- the tests ----------
  const f1 = n => n.toFixed(1);
  const ROUGH_X = -18, AWAY = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let w, fig, test, brain = brains.length - 1, tour = true, paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clock = 0, wait = 0, best = {}, s = {}, goal = [0, 0];
  const setGoal = (x, y) => { goal = [x, y]; };
  const newFlag = () => {
    const a = (w.heading ?? 0) + (Math.random() - .5) * 3, d = 2.5 + Math.random() * 2;
    setGoal(w.pos[0] + d * Math.cos(a), w.pos[1] + d * Math.sin(a));
  };
  const shove = (strength, a = Math.random() * 2 * Math.PI) => { w.push(strength * Math.cos(a), strength * Math.sin(a)); s.shoved = strength; s.since = 0; };

  const TESTS = {
    head: {
      name: 'Head up', act: 'Shove it', xml: flat, view: [2.35, .16, 3.5],
      start() { s = { next: 3, power: .3, since: 0 }; },
      step(dt) {
        s.next -= dt; s.since += dt;
        if (s.shoved && s.since > 2.2) { best.head = Math.max(best.head || 0, s.shoved); s.shoved = 0; }
        if (s.next < 0) { shove(s.power); s.power += .1; s.next = 3; }
      },
      act_() { shove(.7); s.next = 3; },
      big: () => `${f1(w.time)} s`, small: () => best.head ? `Stayed up through a ${f1(best.head)} m/s shove` : 'Head up, and counting',
      say: () => 'Keep the head up and stay standing. The shoves get harder.', done: () => clock > 17,
    },
    walk: {
      name: 'Walk there', act: 'Move the flag', xml: flat, view: [2.2, .3, 5], flag: true,
      start() { s = { got: 0, rest: 0 }; setGoal(2.6, 1); },
      step(dt) {
        if (w.steer(...goal, 1.25) < .4) { if ((s.rest += dt) > .9) { s.got++; s.rest = 0; best.walk = Math.max(best.walk || 0, s.got); newFlag(); } }
        else s.rest = 0;
      },
      act_: newFlag,
      big: () => `${s.got} ${s.got === 1 ? 'flag' : 'flags'}`, small: () => `${f1(Math.max(0, Math.hypot(goal[0] - w.pos[0], goal[1] - w.pos[1])))} m to go`,
      say: () => 'Walk to the flag and stop there. Tap the floor to move it.', done: () => s.got >= 3 || clock > 32,
    },
    jump: {
      name: 'Jump', act: 'Jump', xml: flat, view: [2.0, .12, 3.6],
      start() { s = { next: 1.5, top: 0, n: 0 }; },
      step(dt) {
        if (w.jump >= 0) {
          const p = w.data.site_xpos, g = i => p[i * 3 + 2];
          s.top = Math.max(s.top, Math.min(g(s.r ??= w.model.site('Rsole').id), g(s.l ??= w.model.site('Lsole').id)));
          s.was = true;
        } else if (s.was) { s.was = false; s.n++; s.last = s.top; if (!w.fallen) best.jump = Math.max(best.jump || 0, s.top); s.next = 1.6; }
        else if ((s.next -= dt) < 0) { s.top = 0; w.startJump(); }
        bar.position.z = Math.max(.02, s.was ? s.top : s.last || 0);
      },
      act_() { if (w.jump < 0) { s.top = 0; w.startJump(); } },
      big: () => `${Math.round((s.was ? s.top : s.last || 0) * 100)} cm`, small: () => `Best ${Math.round((best.jump || 0) * 100)} cm, both feet off the mat`,
      say: () => 'Crouch, push off, land and stay up. Each band on the post is 10 cm.', done: () => s.n >= 4 || clock > 20,
    },
    tread: {
      name: 'Treadmill', act: 'Faster', xml: tread, opt: { belt: true }, view: [2.3, .2, 4.4],
      start() { s = { speed: .5 }; },
      step(dt) {
        if (!w.fallen) { s.speed += .06 * dt; if (Math.abs(w.pos[0]) < 1.4) best.tread = Math.max(best.tread || 0, w.beltSpeed); }
        w.beltSpeed += Math.max(-dt * 1.2, Math.min(dt * 1.2, (w.fallen ? 0 : s.speed) - w.beltSpeed));
        w.vgoal = Math.max(.2, Math.min(4, w.beltSpeed - 1.1 * (w.pos[0] - .1)));
        w.yawgoal = Math.max(-.35, Math.min(.35, -1.1 * w.pos[1]));
        belt.material.map.offset.x += w.beltSpeed * dt / .3;
      },
      act_() { s.speed += .3; },
      big: () => `${w.beltSpeed.toFixed(2)} m/s`, small: () => `Fastest ${(best.tread || 0).toFixed(2)} m/s (${f1((best.tread || 0) * 3.6)} km/h)`,
      say: () => w.beltSpeed > 1.9 ? 'Running now. The belt speeds up until it falls.' : 'Keep up. The belt speeds up until it falls.', done: () => w.fallen > 2,
    },
    rough: {
      name: 'Rough ground', act: 'Shove it', xml: rough, opt: { height: roughHeight }, view: [2.45, .3, 5.2], flag: true, at: [ROUGH_X, 0],
      start() { s = {}; setGoal(18, 0); },
      step() {
        w.steer(goal[0], goal[1], 1.1);
        if (goal[0] === 18) w.yawgoal = Math.max(-.5, Math.min(.5, -.5 * w.pos[1]));
        if (!w.fallen) best.rough = Math.max(best.rough || 0, w.pos[0] - ROUGH_X);
      },
      act_() { shove(.6); },
      big: () => `${f1(Math.max(0, w.pos[0] - ROUGH_X))} m`, small: () => `Best ${f1(best.rough || 0)} of 36 m`,
      say: () => 'Bumps, slopes and blocks, rougher the farther it gets. Tap the ground to send it elsewhere.', done: () => w.fallen > 2 || w.pos[0] > 17.6,
    },
  };

  // Watch practice: several bodies at once, by the training rules: random orders, start again after a fall or 12 s.
  const CREW = 6;
  let crew = [];
  const order = m => { m.w.vgoal = Math.random() < .2 ? 0 : .4 + Math.random(); if (Math.random() < .5) m.w.yawgoal = m.w.yaw + (Math.random() - .5) * 3.6; m.next = m.w.time + 2 + Math.random() * 3; };
  const again = m => { m.w.place(m.x, m.y, Math.random() * 6.28); order(m); m.w.yawgoal = m.w.yaw; m.fig.capture(true); };
  const clearCrew = () => { for (const m of crew) { scene.remove(m.fig.root, m.cord); m.w.dispose(); } crew = []; };
  const makeCrew = () => {
    for (let i = 0; i < CREW; i++) {
      const cw = new Walker(mj, flat, info), m = { w: cw, fig: buildFigure(cw), x: (i % 3 - 1) * 2.2, y: (i < 3 ? -1 : 1) * 1.3, next: 0, best: 0 };
      cw.brain = brains[brain];
      m.cord = new T.Mesh(new T.CylinderGeometry(1, 1, 5, 8).rotateX(Math.PI / 2), mat('#fff6ea'));
      scene.add(m.fig.root, m.cord); crew.push(m); again(m);
    }
  };
  TESTS.practice = {
    name: 'Watch practice', act: 'Shove them all', xml: flat, view: [2.3, .38, 9],
    start() { s = { falls: 0, tries: CREW, sum: 0 }; clearCrew(); makeCrew(); },
    step(dt) {
      for (const m of crew) {
        m.w.brain = brains[brain]; m.w.help = brains[brain].help;
        if (m.w.time > m.next) order(m);
        if (m.w.jump < 0 && Math.random() < .004) m.w.startJump();
        m.w.step(); m.fig.capture();
        if (m.w.fallen > .7 || m.w.time > 12) { if (m.w.fallen) s.falls++; s.tries++; again(m); }
      }
    },
    act_() { for (const m of crew) { const a = Math.random() * 6.28; m.w.push(.6 * Math.cos(a), .6 * Math.sin(a)); } },
    big: () => `${s.falls} ${s.falls === 1 ? 'fall' : 'falls'}`, small: () => `in ${s.tries} tries`,
    say: () => {
      const h = brains[brain].help;
      return 'Random orders: walk, turn, stop, jump. ' + (h ? `The cords are a harness at ${Math.round(h * 100)}% strength.` : 'No harness here.') + ' Real training runs 1,024 of these at once.';
    },
    done: () => false,
  };

  function begin(name, keepView) {
    const t = TESTS[name], fresh = test !== name || !w;
    test = name;
    if (name !== 'practice') clearCrew();
    if (fresh) {
      if (w) { scene.remove(fig.root); w.dispose(); }
      w = new Walker(mj, t.xml, info, t.opt);
      fig = buildFigure(w); if (name !== 'practice') scene.add(fig.root);
      for (const k in sets) sets[k].visible = k === name;
      court.visible = name !== 'rough'; court.position.z = name === 'tread' ? -.3 : 0;
      flag.visible = !!t.flag;
      if (!keepView) [view.az, view.el, view.dist] = t.view;
      $('act').textContent = t.act;
      $('limp').hidden = name === 'practice';
      for (const b of $('tests').children) b.setAttribute('aria-pressed', b.dataset.t === name || (b.dataset.t === 'tour' && tour));
    }
    w.brain = brains[brain]; w.beltSpeed = 0;
    w.place(...(t.at || [0, 0]), 0);
    $('limp').textContent = 'Go limp';
    clock = 0; t.start(); fig.capture(true);
    if (fresh) look.set(w.pos[0], w.pos[1], w.pos[2]);
  }
  const ORDER = Object.keys(TESTS).filter(k => k !== 'practice');
  const mark = () => { for (const b of $('tests').children) b.setAttribute('aria-pressed', b.dataset.t === test || (b.dataset.t === 'tour' && tour)); };

  // ---------- view ----------
  const view = { az: 2.3, el: .2, dist: 4 }, look = new T.Vector3(0, 0, .9);
  function camera(dt) {
    const p = test === 'practice' ? { x: 0, y: 0, z: .8 } : fig.part.pelvis.position, k = 1 - Math.exp(-dt * 5);
    look.x += (p.x - look.x) * k; look.y += (p.y - look.y) * k; look.z += (p.z - look.z) * k * .5;
    const asp = cam.aspect, d = view.dist * Math.max(1, 1.05 / Math.max(.45, asp));
    const c = Math.cos(view.el), z = look.z - .02;
    // az is measured from behind the starting direction: about 2.3 looks at the front-left
    cam.position.set(look.x - Math.cos(view.az) * c * d, look.y - Math.sin(view.az) * c * d, z + Math.sin(view.el) * d);
    const g = test === 'rough' ? roughHeight(cam.position.x, cam.position.y) : test === 'tread' ? -.3 : 0;
    cam.position.z = Math.max(cam.position.z, g + .15);
    cam.lookAt(look.x, look.y, z);
    sun.position.set(look.x + 3.4, look.y - 1.2, look.z + 6); sun.target.position.copy(look);
  }
  const pts = new Map();
  let moved = 0, pinch = 0;
  const cv = $('c');
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0; };
  cv.onpointermove = e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(pinch / d); pinch = d; moved = 99;
    } else { view.az -= dx * .007; view.el = Math.min(1.35, Math.max(-.05, view.el + dy * .006)); }
  };
  cv.onpointercancel = e => pts.delete(e.pointerId);
  cv.onpointerup = e => { pts.delete(e.pointerId); if (moved < 7) tap(e); };
  const zoom = f => { view.dist = Math.min(12, Math.max(1.3, view.dist * f)); };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
  const ray = new T.Raycaster();
  function tap(e) {
    const r = cv.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    if (test === 'practice') return;
    const hit = ray.intersectObject(fig.root, true)[0];
    if (hit) { const d = ray.ray.direction; shove(.7, Math.atan2(d.y, d.x)); return; }
    if (!TESTS[test].flag) return;
    const g = ray.intersectObject(test === 'rough' ? sets.rough : court, true)[0];
    if (g) { tour = false; mark(); setGoal(g.point.x, g.point.y); }
  }

  // ---------- controls ----------
  $('tests').innerHTML = '<button data-t="practice">Watch practice</button><button data-t="tour">All tests</button>' + ORDER.map(k => `<button data-t="${k}">${TESTS[k].name}</button>`).join('');
  $('tests').onclick = e => {
    const k = e.target.dataset?.t;
    if (!k) return;
    tour = k === 'tour';
    begin(tour ? 'head' : k); mark();
  };
  $('act').onclick = () => { if (!w.fallen) TESTS[test].act_(); };
  $('limp').onclick = () => { w.limp = !w.limp; $('limp').textContent = w.limp ? 'Switch brain on' : 'Go limp'; };
  const setPause = p => { paused = p; $('pause').textContent = p ? 'Play' : 'Pause'; };
  $('pause').onclick = () => setPause(!paused);
  const B = $('brain');
  B.max = brains.length - 1; B.value = brain;
  const showBrain = () => {
    const b = brains[brain];
    $('much').textContent = b.minutes || b.steps ? `${b.minutes} min, ${(b.steps / 1e6).toFixed(b.steps < 1e7 ? 1 : 0)} million steps` : 'None yet';
  };
  B.oninput = () => { brain = +B.value; best = {}; showBrain(); if (w.fallen) begin(test); else w.brain = brains[brain]; };

  // ---------- loop ----------
  function step() {
    const dt = w.cdt, t = TESTS[test];
    clock += dt;
    t.step(dt);
    if (test === 'practice') return;
    w.step(); fig.capture();
    if (tour && t.done()) {
      if ((wait += dt) > (test === 'tread' || test === 'rough' ? .8 : .3)) { wait = 0; begin(ORDER[(ORDER.indexOf(test) + 1) % ORDER.length]); }
    } else if (w.fallen > 2.6) begin(test);
  }
  let shownSpeed = '';
  function hud() {
    const t = TESTS[test], set = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
    set('say', w.limp ? 'No signal from the brain, so no muscle pulls.' : w.fallen ? 'Down it goes. It gets set back on its feet in a moment.' : t.say());
    set('big', t.big()); set('small', t.small());
    if (flag.visible) flag.position.set(goal[0], goal[1], test === 'rough' ? roughHeight(...goal) : 0);
    const sp = w.beltSpeed.toFixed(1) + ' m/s';
    if (test === 'tread' && sp !== shownSpeed) {
      shownSpeed = sp;
      const g = screen.getContext('2d');
      g.fillStyle = '#22252b'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffd2ae'; g.font = '700 46px system-ui'; g.textAlign = 'center'; g.fillText(sp, 128, 48);
      screenTex.needsUpdate = true;
    }
  }
  const size = () => {
    const c = cv.parentElement, W = c.clientWidth, H = c.clientHeight;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(cv.parentElement); size();
  let last = 0, debt = 0;
  function frame(now) {
    const dt = Math.min(.08, (now - last) / 1000 || 0); last = now;
    if (!paused) { debt += dt; while (debt >= w.cdt) { debt -= w.cdt; step(); } }
    fig.update(Math.min(1, debt / w.cdt), w.limp || w.fallen > .25 ? null : w.effort, dt);
    for (const m of crew) {
      m.fig.update(Math.min(1, debt / w.cdt), m.w.fallen > .25 ? null : m.w.effort, dt);
      const h = m.w.help, p = m.fig.part.pelvis.position;
      m.cord.visible = h > 0; m.cord.scale.set(.006 + .014 * h, .006 + .014 * h, 1); m.cord.position.set(p.x, p.y, p.z + 2.6);
    }
    const wide = test === 'practice' ? 5 : 2.4, sc = sun.shadow.camera;
    if (sc.right !== wide) { sc.left = sc.bottom = -wide; sc.right = sc.top = wide; sc.updateProjectionMatrix(); }
    camera(dt); hud();
    renderer.render(scene, cam);
    requestAnimationFrame(frame);
  }
  const start = d => {
    if (d && Number.isInteger(d.brain) && brains[d.brain]) { brain = d.brain; tour = !!d.tour; }
    B.value = brain; showBrain(); setPause(paused);
    if (!d?.test) tour = false;
    begin(d && TESTS[d.test] ? d.test : 'practice'); mark();
    window.walker = { // for tests: skip ahead in time, choose a brain
      get w() { return w; }, get crew() { return crew; }, view, begin, pick(b) { brain = b; B.value = b; showBrain(); },
      advance(secs) { for (let t = 0; t < secs; t += w.cdt) step(); look.set(w.pos[0], w.pos[1], w.pos[2]); },
    };
    requestAnimationFrame(frame);
  };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ brain, tour, test }));
  hot?.ready ? hot.ready(start) : start(hot?.data);
}
main().catch(e => {
  console.error(e);
  $('load').hidden = false;
  $('load').textContent = location.protocol === 'file:' ? 'This page needs a small web server. See the README.' : 'The physics could not load. Try reloading the page.';
});
