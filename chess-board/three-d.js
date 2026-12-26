// The 3D boards. Needs three.js (loaded on first use). One square = 1 unit; a8 is far left, h1 near right.
// In VR the scene keeps its size and the player is scaled up instead, so one square is 6 cm across.
function make3D(host) {
  const T = THREE;
  const canvas = document.createElement('canvas');
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .82;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  host.append(canvas);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 100);
  const sun = new T.DirectionalLight('#fff3e0', 2.1), sky = new T.HemisphereLight('#ffffff', '#8a7f78', .55);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  scene.add(sun, sun.target, sky);
  { // soft studio reflections, so metal and glass have something to reflect
    const room = new T.Scene(), panel = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k * .5, k * .5, k * .5), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new T.Color(.1, .105, .12);
    panel(8, 5, -5, 7, 4, 6); panel(4, 9, 9, 3, -2, 3.2); panel(10, 2, 0, 3, -9, 4); panel(3, 3, 3, 9, 6, 7); panel(20, 20, 0, -8, 0, .35);
    const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
  }
  let xr = null; // state of the VR session, when there is one
  const col = h => new T.Color(h).convertSRGBToLinear();
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const TEXTURE = {
    wood: c => canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = c; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { const y = rnd() * h, a = rnd() * 9; g.strokeStyle = rnd() > .4 ? `rgba(40,15,0,${.05 + rnd() * .2})` : `rgba(255,230,190,${rnd() * .12})`; g.lineWidth = .6 + rnd() * 3; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * TAU) * a); g.stroke(); }
    }),
    marble: c => canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = c; g.fillRect(0, 0, w, h); const dark = new T.Color(c).getHSL({}).l < .4;
      for (let i = 0; i < 17; i++) { let x = rnd() * w, y = rnd() * h, a = .7 + rnd() * .5; g.strokeStyle = dark ? `rgba(235,240,245,${.08 + rnd() * .3})` : `rgba(70,80,95,${.07 + rnd() * .3})`; g.lineWidth = .5 + rnd() * 2.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (rnd() - .5) * .8; x += Math.cos(a) * 13; y += Math.sin(a) * 13; g.lineTo(x, y); } g.stroke(); }
    }),
    rock: c => canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() > .5 ? `rgba(0,0,0,${rnd() * .16})` : `rgba(255,255,255,${rnd() * .16})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 4); } }),
  };
  const material = (kind, c) => {
    const S = o => { if (!xr) return new T.MeshPhysicalMaterial(o); const { clearcoat, clearcoatRoughness, sheen, ...q } = o; return new T.MeshStandardMaterial(q); }, k = col(c); // simpler materials keep headsets smooth
    switch (kind) {
      case 'metal': return S({ color: k, metalness: 1, roughness: .2 });
      case 'wood': case 'marble': return S({ map: TEXTURE[kind](c), roughness: kind === 'wood' ? .5 : .24, clearcoat: kind === 'wood' ? .3 : .8, clearcoatRoughness: .25 });
      case 'rock': return S({ map: TEXTURE.rock(c), roughness: .95, flatShading: true });
      case 'glass': return S({ color: k, roughness: .04, transparent: true, opacity: .58, clearcoat: 1, envMapIntensity: 1.8, side: T.DoubleSide, depthWrite: false });
      case 'jelly': return S({ color: k, roughness: .08, transparent: true, opacity: .84, clearcoat: 1, clearcoatRoughness: .04, emissive: k, emissiveIntensity: .26, envMapIntensity: 1.3 });
      case 'neon': return S({ color: k.clone().multiplyScalar(.12), emissive: k, emissiveIntensity: 1.15, roughness: .4, flatShading: true });
      case 'clay': return S({ color: k, roughness: .78, sheen: .4 });
      case 'matte': return S({ color: k, roughness: .85 });
      default: return S({ color: k, roughness: .34, clearcoat: .7, clearcoatRoughness: .2 });
    }
  };

  /* ---------- pieces ---------- */
  const arc = (r, cy, a0, a1, n = 10, sy = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.max(0, r * Math.cos(a)), cy + r * sy * Math.sin(a)]; });
  const foot = (r, top) => [[0, 0], [r, 0], [r, .07], [r * .93, .11], [r * .8, .13], [r * .8, .17], [r * .62, .22], [top[0] * 1.15, .34], top];
  const PROFILE = {
    p: [...foot(.32, [.12, .48]), [.2, .52], [.2, .56], [.11, .59], ...arc(.17, .72, -.9, Math.PI / 2)],
    r: [...foot(.36, [.19, .6]), [.27, .68], [.27, .9], [.19, .9], [.19, .8], [0, .8]],
    n: [...foot(.36, [.24, .3]), [0, .31]],
    b: [...foot(.35, [.12, .68]), [.23, .73], [.23, .77], [.13, .8], ...arc(.18, .98, -.85, 1.35, 12, 1.25), [.04, 1.21], ...arc(.055, 1.25, -.7, Math.PI / 2, 6)],
    q: [...foot(.38, [.14, .82]), [.26, .87], [.26, .91], [.15, .95], [.18, 1.05], [.27, 1.26], [.21, 1.24], [.15, 1.29], [.06, 1.33], ...arc(.06, 1.37, -.6, Math.PI / 2, 6)],
    k: [...foot(.39, [.15, .9]), [.28, .95], [.28, .99], [.16, 1.03], [.19, 1.12], [.27, 1.34], [.2, 1.39], [0, 1.42]],
  };
  const TALL = { p: .9, r: .95, n: 1.1, b: 1.3, q: 1.45, k: 1.6 };
  let mats, style, white, group; // while building
  const put = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); group.add(o); return o; };
  const cyl = (rt, rb, h, y, m = mats.c, x = 0, z = 0, n = 28) => put(new T.CylinderGeometry(rt, rb, h, n), m, x, y + h / 2, z);
  const ball = (r, y, m = mats.c, x = 0, z = 0, sy = 1) => { const o = put(new T.SphereGeometry(r, 26, 18), m, x, y, z); o.scale.y = sy; return o; };
  const box = (w, h, d, y, m = mats.c, x = 0, z = 0, ry = 0) => { const o = put(new T.BoxGeometry(w, h, d), m, x, y + h / 2, z); o.rotation.y = ry; return o; };
  const cone = (r, h, y, m = mats.c, x = 0, z = 0, n = 28) => put(new T.ConeGeometry(r, h, n), m, x, y + h / 2, z);
  const ring = (r, t, y, m = mats.c, flat = true, x = 0, z = 0) => { const o = put(new T.TorusGeometry(r, t, 12, 36), m, x, y, z); if (flat) o.rotation.x = Math.PI / 2; return o; };
  const X = (h, kind = 'plastic') => mats[h + kind] ??= material(kind, h);
  const around = (n, f, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n; f(Math.cos(a), Math.sin(a), a, i); } };
  const crown = (y, r, m = X('#ffc52e', 'metal')) => { cyl(r, r * .92, r * .5, y, m); around(6, (x, z) => cone(r * .27, r * .6, y + r * .45, m, x * r * .78, z * r * .78, 8)); };
  const eyes = (y, z, dx, r = .035) => { for (const s of [-1, 1]) ball(r, y, X('#15121a'), s * dx, z); };
  const flat2 = (pts, depth, s = .0108, y0 = 90, bevel = .025) => {
    const sh = new T.Shape(pts.map(p => new T.Vector2((p[0] - 50) * s, (y0 - p[1]) * s)));
    const g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 4 }); g.translate(0, bevel, -depth / 2); return g;
  };
  const lathe = (k, n = 40, fat = 1) => {
    put(new T.LatheGeometry(PROFILE[k].map(([r, y]) => new T.Vector2(r * fat, y)), n), mats.c);
    if (k === 'r') around(n < 12 ? 4 : 6, (x, z, a) => box(.1, .12, .13, .88, mats.c, x * .225, z * .225, -a));
    if (k === 'q') around(8, (x, z) => ball(.042, 1.28, mats.c, x * .255, z * .255));
    if (k === 'k') { box(.075, .26, .075, 1.4); box(.2, .075, .075, 1.51); }
    if (k === 'n') put(flat2(n < 12 ? corners('n') : points('n', 48), n < 12 ? .2 : .15, .0102, 90, n < 12 ? .015 : .055), mats.c, .03, .22, 0);
    if (k === 'b' && n > 12) { const s = box(.26, .035, .1, 1.02, mats.o, .1, .1); s.rotation.set(0, -.8, .75); }
  };
  const SETS = {
    lathe: k => lathe(k),
    brick(k) {
      const B = (w, d, y, m = mats.c, x = 0, h = .2) => { box(w * .19 - .008, h - .01, d * .19 - .008, y, m, x); for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) cyl(.055, .055, .045, y + h - .01, m, x + (i - (w - 1) / 2) * .19, (j - (d - 1) / 2) * .19, 14); };
      B(4, 4, 0, mats.o, 0, .1);
      if (k === 'p') { B(2, 2, .1); B(2, 2, .3); }
      if (k === 'r') { B(3, 3, .1); B(3, 3, .3); B(3, 3, .5, mats.o, 0, .1); for (const x of [-.19, .19]) for (const z of [-.19, .19]) { box(.18, .2, .18, .6, mats.c, x, z); cyl(.055, .055, .045, .8, mats.c, x, z, 14); } }
      if (k === 'n') { B(3, 2, .1); B(2, 2, .3, mats.c, .1); B(2, 2, .5, mats.c, .1); B(4, 2, .7, mats.c, -.05); B(1, 2, .9, mats.o, .19); }
      if (k === 'b') { B(3, 3, .1); B(2, 2, .3); B(2, 2, .5, mats.o); B(2, 2, .7); cone(.17, .3, .92, mats.c); }
      if (k === 'q') { B(3, 3, .1); B(2, 2, .3); B(2, 2, .5); B(2, 2, .7); B(3, 3, .9, mats.o, 0, .1); B(3, 3, 1, X('#ffd21f'), 0, .1); cone(.09, .2, 1.12, X('#ff4fa0')); }
      if (k === 'k') { B(3, 3, .1); B(3, 3, .3); B(2, 2, .5); B(2, 2, .7); B(3, 3, .9, X('#ffd21f'), 0, .1); B(1, 1, 1); B(3, 1, 1.2, mats.c, 0, .1); B(1, 1, 1.3, mats.c, 0, .14); }
    },
    city(k) {
      const win = X('#ffe9a0', 'neon'), W = (w, h, y, n, x = 0) => { for (let r = 0; r * .13 + .1 < h - .05; r++) for (let i = 0; i < n; i++) for (const s of [1, -1]) box(w / n * .5, .06, .01, y + .08 + r * .13, (r * 3 + i * 5) % 4 ? win : mats.o, x + (i - (n - 1) / 2) * w / n, s * (w / 2 + .002)); };
      box(.78, .05, .78, 0, X('#7b828c', 'matte'));
      if (k === 'p') { box(.44, .32, .44, .05); const r = cone(.38, .26, .37, mats.o, 0, 0, 4); r.rotation.y = Math.PI / 4; box(.1, .18, .02, .05, mats.o, 0, .225); box(.09, .09, .02, .2, win, -.14, .222); box(.09, .09, .02, .2, win, .14, .222); }
      if (k === 'r') { box(.58, .72, .58, .05); W(.58, .72, .05, 4); box(.64, .06, .64, .77, mats.o); cyl(.12, .12, .16, .83, X('#9a5a36', 'wood'), .12, -.1); cone(.15, .1, .99, mats.o, .12, -.1); }
      if (k === 'n') { cyl(.05, .05, 1.1, .05, X('#f2b01e'), .1); box(.72, .07, .07, 1.02, X('#f2b01e'), -.04); box(.12, .12, .12, .9, mats.c, .1); box(.13, .13, .13, .92, mats.o, .28); cyl(.008, .008, .34, .68, X('#333333'), -.32); box(.16, .12, .16, .56, mats.c, -.32); box(.36, .2, .36, .05, mats.c, .1); }
      if (k === 'b') { box(.44, .5, .52, .05); const r = cone(.39, .24, .55, mats.o, 0, 0, 4); r.rotation.y = Math.PI / 4; box(.24, .8, .24, .05, mats.c, 0, .16); const s = cone(.19, .42, .85, mats.o, 0, .16, 4); s.rotation.y = Math.PI / 4; box(.025, .14, .025, 1.26, X('#ffc52e'), 0, .16); box(.09, .025, .025, 1.33, X('#ffc52e'), 0, .16); ring(.06, .018, .62, win, false, 0, .285); }
      if (k === 'q') { box(.56, .4, .56, .05); W(.56, .4, .05, 4); box(.42, .4, .42, .45); W(.42, .4, .45, 3); box(.28, .34, .28, .85); W(.28, .34, .85, 2); cone(.15, .24, 1.19, mats.o, 0, 0, 4).rotation.y = Math.PI / 4; cyl(.012, .012, .2, 1.4, mats.o); }
      if (k === 'k') { const t = cyl(.2, .34, 1.35, .05, mats.c, 0, 0, 8); for (let i = 0; i < 8; i++) ring(.335 - i * .017, .012, .17 + i * .16, win); ball(.2, 1.42, mats.o, 0, 0, .7); cyl(.012, .02, .34, 1.5, X('#e5373f')); }
    },
    planet(k) {
      const S = X('#c9cede', 'metal'); cyl(.2, .26, .06, 0, S); 
      if (k === 'p') { cyl(.02, .02, .3, .05, S); ball(.17, .46, mats.c); ball(.05, .53, mats.o, .09, .12, .5); ball(.035, .42, mats.o, -.07, .145, .6); }
      if (k === 'r') { cyl(.02, .02, .3, .05, S); ball(.27, .6); for (const y of [-.12, 0, .12]) ring(Math.sqrt(.073 - y * y) + .002, .022, .6 + y, mats.o); }
      if (k === 'n') { cyl(.02, .02, .4, .05, S); ball(.13, .78, X('#ffe7b0', 'neon'), -.14); for (let i = 0; i < 9; i++) ball(.12 - i * .011, .78 + i * .035 , i % 2 ? mats.c : mats.o, -.1 + i * .055, 0); }
      if (k === 'b') { cyl(.02, .02, .55, .05, S); ball(.2, .82); ball(.07, 1.14, mats.o, .16); ball(.05, .62, mats.o, -.24, .05); ring(.32, .008, .86, S).rotation.x = 1.1; }
      if (k === 'q') { cyl(.02, .02, .55, .05, S); ball(.25, .92); for (const [r, m] of [[.34, mats.o], [.4, mats.c], [.455, mats.o]]) { const o = ring(r, .024, .92, m); o.scale.z = .35; o.rotation.set(Math.PI / 2 - .25, .3, 0); } }
      if (k === 'k') { cyl(.02, .02, .6, .05, S); const g = white ? X('#ffb01f', 'neon') : mats.c; ball(.28, 1.05, g); around(12, (x, y, a) => { const o = cone(.06, .2, 0, g, x * .38, 0, 8); o.position.set(x * .37, 1.05 + y * .37, 0); o.rotation.z = a - Math.PI / 2; }); crown(1.32, .13); }
    },
    robot(k) {
      const G = X('#59636c', 'metal'), glow = X(white ? '#23c7ff' : '#ffe14a', 'neon');
      const head = (y, w = .36, h = .26) => { box(w, h, w * .85, y); for (const s of [-1, 1]) { const e = cyl(.05, .05, .03, 0, glow, s * w * .24); e.position.set(s * w * .24, y + h * .58, w * .43); e.rotation.x = Math.PI / 2; } box(w * .5, .025, .02, y + h * .2, G, 0, w * .43); };
      const arms = y => { for (const s of [-1, 1]) { cyl(.035, .035, .26, y, G, s * .26); ball(.055, y, mats.o, s * .26); } };
      if (k === 'p') { for (const s of [-1, 1]) { const w = cyl(.11, .11, .08, 0, G, s * .16); w.position.y = .11; w.rotation.z = Math.PI / 2; } box(.26, .14, .24, .1, mats.o); head(.26, .34, .28); cyl(.012, .012, .12, .54, G); ball(.035, .68, glow); }
      if (k === 'r') { for (const s of [-1, 1]) { box(.16, .16, .5, 0, G, s * .22); } box(.56, .5, .42, .16); box(.36, .2, .02, .3, mats.o, 0, .215); head(.68, .32, .18); box(.1, .3, .1, .5, mats.o, -.34); box(.1, .3, .1, .5, mats.o, .34); }
      if (k === 'n') { for (const x of [-.15, .17]) for (const z of [-.12, .12]) cyl(.035, .045, .34, 0, G, x, z); box(.5, .24, .32, .32, mats.c, .02); const n = box(.15, .42, .2, .48, mats.c, -.16); n.rotation.z = .3; box(.34, .18, .22, .86, mats.c, -.3); ball(.04, .98, glow, -.3, .11); ball(.04, .98, glow, -.3, -.11); for (let i = 0; i < 4; i++) box(.05, .1, .06, .56 + i * .13, mats.o, -.06 - i * .035); cyl(.02, .03, .2, .5, mats.o, .28); }
      if (k === 'b') { cyl(.12, .28, .5, 0); ring(.2, .03, .24, mats.o); arms(.34); head(.54, .32, .28); cone(.17, .32, .82, mats.o); ball(.04, 1.16, glow); }
      if (k === 'q') { cyl(.14, .34, .6, 0); ring(.3, .025, .12, mats.o); ring(.24, .025, .32, mats.o); arms(.46); head(.66, .34, .3); around(7, (x, z) => { cyl(.012, .012, .2, .95, G, x * .14, z * .14); ball(.035, 1.17, glow, x * .14, z * .14); }); }
      if (k === 'k') { for (const s of [-1, 1]) box(.17, .3, .26, 0, G, s * .13); box(.52, .48, .36, .3); cyl(.09, .09, .02, 0, glow).position.set(0, .56, .185); group.children[group.children.length - 1].rotation.x = Math.PI / 2; for (const s of [-1, 1]) { box(.13, .42, .15, .32, mats.o, s * .35); } head(.8, .38, .32); crown(1.13, .19); }
    },
    cake(k) {
      const cream = mats.o, C = mats.c, ch = X('#e2283f'), plate = X('#ffffff');
      const drip = (r, y, m = cream) => { cyl(r + .012, r + .012, .05, y, m); around(12, (x, z, a, i) => ball(.04, y - .01 - (i % 3) * .025, m, x * r, z * r, 1.5)); };
      cyl(.36, .3, .035, 0, plate);
      if (k === 'p') { cyl(.2, .14, .24, .035, X('#e6b36a', 'matte'), 0, 0, 14); ball(.22, .34, C, 0, 0, .7); ball(.14, .46, C, 0, 0, .8); ball(.055, .6, ch); }
      if (k === 'r') { cyl(.28, .28, .6, .035); drip(.28, .62); around(6, (x, z) => ball(.075, .72, cream, x * .2, z * .2)); ring(.285, .02, .3, cream); }
      if (k === 'n') { const w = cone(.2, .5, .04, X('#dfa04c', 'matte'), 0, 0, 14); w.rotation.x = Math.PI; ball(.2, .62, C, -.1); ball(.2, .64, cream, .12, -.02); ball(.18, .84, C); const f = box(.05, .36, .05, .86, X('#f5d089'), .14); f.rotation.z = -.4; ball(.05, 1.03, ch, -.03); }
      if (k === 'b') { [[.27, 0], [.23, .17], [.19, .34], [.15, .51], [.11, .67]].forEach(([r, y], i) => ball(r, .16 + y * 1.0, i % 2 ? cream : C, 0, 0, .55)); cone(.08, .2, .9, C); ball(.05, 1.12, ch); }
      if (k === 'q') { cyl(.3, .3, .34, .035); drip(.3, .36); cyl(.21, .21, .28, .4); drip(.21, .66); cyl(.13, .13, .22, .7); drip(.13, .9); around(6, (x, z) => ball(.04, .97, ch, x * .09, z * .09)); cone(.07, .18, .95, cream); }
      if (k === 'k') { cyl(.31, .31, .32, .035); drip(.31, .34); cyl(.24, .24, .28, .38); drip(.24, .64); cyl(.17, .17, .26, .68); drip(.17, .92); around(5, (x, z) => { cyl(.018, .018, .2, .96, X('#ffffff'), x * .1, z * .1, 8); ball(.03, 1.2, X('#ffb01f', 'neon'), x * .1, z * .1, 1.6); }); crown(.98, .07); }
    },
    duck(k) {
      const Bk = X('#ff8a1f'), s = { p: .82, r: 1, n: 1, b: 1, q: 1.08, k: 1.16 }[k];
      ball(.3 * s, .24 * s, mats.c, 0, 0, .78); const t = cone(.12 * s, .22 * s, .28 * s, mats.c, 0, -.26 * s); t.rotation.x = -.7;
      for (const x of [-1, 1]) { const w = ball(.15 * s, .27 * s, mats.c, x * .26 * s, -.03); w.scale.set(.45, .8, 1.2); }
      const h = .6 * s, r = .21 * s; ball(r, h); eyes(h + .05, r * .88, .085 * s, .034); const b = ball(.085 * s, h - .03 * s, Bk, 0, r * 1.05, .4); b.scale.z = 1.25;
      const y = h + r * .82, o = mats.o, g = X('#ffc52e', 'metal');
      if (k === 'r') { cyl(.19, .17, .16, y - .02, X('#98a1ab', 'rock')); around(5, (x, z, a) => box(.08, .09, .09, y + .13, X('#98a1ab', 'rock'), x * .15, z * .15, -a)); }
      if (k === 'n') { cyl(.17, .2, .14, y - .06, X('#b9c2cc', 'metal')); ball(.17, y + .08, X('#b9c2cc', 'metal'), 0, 0, .7); for (let i = 0; i < 5; i++) ball(.06, y + .24 - i * i * .016, X('#e5343f'), 0, .08 - i * .075); }
      if (k === 'b') { cyl(.15, .17, .12, y - .03, X('#ffffff')); const m = cone(.17, .36, y + .08, X('#ffffff'), 0, 0, 24); m.scale.z = .6; box(.03, .26, .02, y + .02, g, 0, .15); box(.12, .03, .02, y + .15, g, 0, .14); }
      if (k === 'q') { cyl(.17, .16, .05, y, X('#ff6fb0', 'metal')); around(9, (x, z, a, i) => { cone(.03, .13 + (i % 2) * .07, y + .04, X('#ff6fb0', 'metal'), x * .15, z * .15, 8); ball(.024, y + .18 + (i % 2) * .07, X('#ffffff'), x * .15, z * .15); }); }
      if (k === 'k') { crown(y - .02, .2); ball(.04, y + .06, X('#e5343f'), 0, .19); }
    },
    castle(k) {
      const S = mats.c, O = mats.o, fl = X(white ? '#2d6fd6' : '#e0353d'), door = X('#4a2c18', 'matte');
      const tower = (r, h, x = 0, z = 0, top = 'bat') => { cyl(r, r * 1.12, h, 0, S, x, z, 16); if (top === 'bat') { cyl(r * 1.18, r * 1.05, .08, h, S, x, z, 16); around(6, (a, b, q) => box(r * .42, .08, r * .35, h + .07, S, x + a * r, z + b * r, -q)); } else { cone(r * 1.35, r * 2.6, h, fl, x, z, 16); } box(r * .3, .1, .02, h * .62, door, x, z + r * 1.04); };
      if (k === 'p') { tower(.2, .42, 0, 0, 'cone'); box(.12, .16, .03, 0, door, 0, .215); }
      if (k === 'r') { tower(.3, .72); box(.16, .24, .03, 0, door, 0, .325); }
      if (k === 'n') { box(.62, .34, .3, 0); for (let i = 0; i < 4; i++) box(.09, .07, .3, .34, S, -.24 + i * .16); box(.2, .24, .02, 0, door, .05, .155); tower(.15, .72, -.24, 0, 'cone'); cyl(.012, .012, .34, .4, door, .26); box(.18, .11, .012, .62, fl, .35); }
      if (k === 'b') { tower(.19, .82, 0, 0, 'cone'); tower(.1, .4, .23, .06, 'cone'); tower(.1, .4, -.23, .06, 'cone'); }
      if (k === 'q') { box(.44, .42, .44, 0); for (const x of [-.24, .24]) for (const z of [-.24, .24]) tower(.1, .58, x, z, 'cone'); tower(.17, 1, 0, 0, 'cone'); box(.16, .24, .02, 0, door, 0, .225); }
      if (k === 'k') { box(.5, .4, .5, 0); for (const x of [-.27, .27]) for (const z of [-.27, .27]) tower(.1, .52, x, z); tower(.24, 1.02); tower(.12, 1.22, 0, 0, 'cone'); cyl(.01, .01, .2, 1.5, door); box(.18, .24, .02, 0, door, 0, .255); }
    },
  };
  // Join a piece's parts into one mesh per material, so 32 detailed pieces stay cheap to draw.
  function bake(g) {
    g.updateMatrixWorld(true);
    const by = new Map();
    g.traverse(o => { if (!o.isMesh) return; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; q.applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(q); });
    return [...by].map(([m, gs]) => {
      const out = new T.BufferGeometry();
      for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(gs.reduce((t, x) => t + x.attributes.position.count * s, 0)); let i = 0; for (const x of gs) { a.set(x.attributes[n].array, i); i += x.attributes[n].array.length; } out.setAttribute(n, new T.BufferAttribute(a, s)); }
      gs.forEach(x => x.dispose()); return [out, m];
    });
  }
  let kinds = {}, shared = {};
  function kindOf(p) {
    return kinds[p] ??= (() => {
      white = p < 'a'; mats = shared[white] ??= { c: material(style.d3.mat, white ? style.w : style.b), o: material(style.d3.mat === 'glass' || style.d3.mat === 'neon' ? style.d3.mat : style.d3.mat === 'jelly' ? 'jelly' : style.d3.mat === 'metal' ? 'metal' : 'plastic', white ? style.b : style.w) };
      group = new T.Group(); SETS[style.d3.set](p.toLowerCase()); return bake(group);
    })();
  }

  /* ---------- board ---------- */
  const board = new T.Group(), men = new T.Group(), marks = new T.Group(), names = new T.Group(); scene.add(board, men, marks, names);
  const objs = new Map();
  let flipped = false, turn = 0, tilt = 1.02, az = 0, up = [], width = 1, height = 1;
  const tilts = [.42, 1.32];
  const at = i => [(i & 7) - 3.5, up[i] || 0, (i >> 3) - 3.5];
  const clear = g => { g.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); } }); g.clear(); };
  const drop = m => { m.map?.dispose(); m.dispose(); };
  function layout() {
    const [shape, kind = 'matte'] = style.d3.board.split(':');
    up = Array.from({ length: 64 }, (_, i) => shape === 'steps' ? [.5, .32, .14, 0, 0, .14, .32, .5][i >> 3] : shape === 'hills' ? .16 + .16 * Math.sin((i & 7) * 1.15 + 1) * Math.cos((i >> 3) * .95) : 0);
    const mat = [material(kind, style.light), material(kind, style.dark)], raw = new T.Group(); board.userData.mats = mat;
    for (let i = 0; i < 64; i++) {
      const d = ((i >> 3) + i) & 1, [x, y, z] = at(i), h = y + (shape === 'discs' ? .16 : .3);
      const g = shape === 'discs' ? new T.CylinderGeometry(.46, .4, h, 36) : new T.BoxGeometry(shape === 'tiles' ? .93 : shape === 'slab' ? 1 : .985, h, shape === 'tiles' ? .93 : shape === 'slab' ? 1 : .985);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * .5 + (i * .37) % 1, uv.getY(k) * .5 + (i * .61) % 1);
      const m = new T.Mesh(g, mat[d]); m.position.set(x, y - h / 2, z); m.receiveShadow = true; raw.add(m);
      if (shape === 'stud') { for (const a of [-.25, .25]) for (const b of [-.25, .25]) { const s = new T.Mesh(new T.CylinderGeometry(.13, .13, .05, 18), mat[d]); s.position.set(x + a, y + .02, z + b); raw.add(s); } }
    }
    if (shape !== 'discs') {
      const f = material(kind === 'glass' || kind === 'neon' ? 'plastic' : kind, style.frame); mat.push(f);
      const base = new T.Mesh(new T.BoxGeometry(9, .26, 9), f); base.position.y = -.19 - (shape === 'slab' ? 0 : .02); raw.add(base);
      if (shape === 'slab' || shape === 'tiles' || shape === 'stud') for (const [w, d, x, z] of [[9, .46, 0, -4.27], [9, .46, 0, 4.27], [.46, 8.1, -4.27, 0], [.46, 8.1, 4.27, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, .2, d), f); m.position.set(x, -.07, z); raw.add(m); }
    }
    for (const [g, m] of bake(raw)) { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; board.add(o); }
    if (style.d3.extra === 'stars') { const v = []; for (let i = 0; i < 700; i++) { const a = rnd() * TAU, b = Math.acos(rnd() * 2 - 1); v.push(40 * Math.sin(b) * Math.cos(a), 40 * Math.cos(b), 40 * Math.sin(b) * Math.sin(a)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); const m = new T.PointsMaterial({ color: '#dfe6ff', size: .16 }); mat.push(m); const p = new T.Points(g, m); if (xr) { p.scale.setScalar(12); m.size *= 12 * U; } board.add(p); }
    if (style.d3.extra === 'neon') { const m = material('neon', style.frame); mat.push(m); for (let i = 0; i <= 8; i++) for (const r of [0, 1]) { const b = new T.Mesh(new T.BoxGeometry(r ? 8 : .035, .035, r ? .035 : 8), m); b.position.set(r ? 0 : i - 4, 0, r ? i - 4 : 0); board.add(b); } }
  }
  function labels() {
    names.children.forEach(m => { m.material.map.dispose(); m.material.dispose(); }); clear(names);
    if (style.d3.board.startsWith('discs')) return;
    const ink = parseInt(style.frame.slice(1, 3), 16) * .3 + parseInt(style.frame.slice(3, 5), 16) * .59 + parseInt(style.frame.slice(5, 7), 16) * .11 > 140 ? '#1a1512' : '#ffffff', s = flipped ? -1 : 1;
    const low = /^(steps|hills)/.test(style.d3.board) ? -.05 : .036;
    const add = (t, x, z) => { const tex = canvasTex(64, 64, (g) => { g.font = '700 46px Gabarito,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(t, 32, 34); }); const m = new T.Mesh(new T.PlaneGeometry(.4, .4), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); m.position.set(x, low, z); m.rotation.set(-Math.PI / 2, 0, flipped ? Math.PI : 0); names.add(m); };
    for (let i = 0; i < 8; i++) { add('abcdefgh'[i], i - 3.5, 4.25 * s); add(8 - i, -4.25 * s, i - 3.5); }
  }

  /* ---------- camera ---------- */
  const look = new T.Vector3();
  function frame() {
    const a = turn + az, dir = new T.Vector3(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt));
    const pts = []; for (const x of [-4.5, 4.5]) for (const z of [-4.5, 4.5]) pts.push([x, -.2, z]); for (const x of [-3.8, 3.8]) for (const z of [-3.8, 3.8]) pts.push([x, 1.4, z]);
    let lo = 6, hi = 60; const v = new T.Vector3();
    cam.aspect = width / height; cam.updateProjectionMatrix();
    const box = d => { look.set(0, 0, 0); cam.position.copy(dir).multiplyScalar(d); cam.lookAt(look); cam.updateMatrixWorld(); let q = [9, -9, 9, -9]; for (const p of pts) { v.set(...p).project(cam); q = [Math.min(q[0], v.x), Math.max(q[1], v.x), Math.min(q[2], v.y), Math.max(q[3], v.y)]; } return q; };
    for (let k = 0; k < 18; k++) { const d = (lo + hi) / 2, q = box(d); (q[1] - q[0] < 1.95 && q[3] - q[2] < 1.94) ? hi = d : lo = d; }
    const q = box(hi); cam.projectionMatrix.elements[8] += (q[0] + q[1]) / 2; cam.projectionMatrix.elements[9] += (q[2] + q[3]) / 2; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    sun.position.set(-5 * Math.cos(turn) , 11, 4.5 * Math.cos(turn));
  }
  function resize() { if (xr) return; const r = host.getBoundingClientRect(); if (!r.width || !r.height) return; width = r.width; height = r.height; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(width, height, false); ask(true); }

  /* ---------- pieces on the board ---------- */
  let want = 0, dirty = true, prev = 0;
  const ask = cam => { if (cam) dirty = true; R.shadowMap.needsUpdate = true; if (xr) return; if (!want) { prev = performance.now(); want = requestAnimationFrame(draw); } };
  const facing = o => { o.g.rotation.y = flipped ? Math.PI : 0; };
  function add(el, p, i) {
    const g = new T.Group(), body = new T.Group(), k = p.toLowerCase(); body.matrixAutoUpdate = false;
    for (const [geo, m] of kindOf(p)) { const o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = style.d3.mat !== 'glass' && style.d3.mat !== 'jelly'; body.add(o); }
    const hit = new T.Mesh(proxy, proxyMat); hit.visible = false; hit.scale.set(k === 'p' ? .3 : .25, TALL[k] * .94, k === 'p' ? .3 : .25); g.add(body, hit); men.add(g);
    const o = { g, body, hit, i, k, el, from: null, j: { lean: 0, sq: 0, vl: 0, vs: 0 } }; objs.set(el, o); g.position.set(...at(i)); facing(o); return o;
  }
  const proxyMat = new T.MeshBasicMaterial(), proxy = new T.CylinderGeometry(1, 1, 1, 12); proxy.translate(0, .5, 0);
  function draw(t, frameXR) {
    want = 0; const dt = Math.min(.04, (t - prev) / 1000); prev = t; let busy = false;
    if (xr) stepXR(frameXR, dt); else if (dirty) { frame(); dirty = false; }
    for (const [el, o] of objs) {
      if (o.held) continue;
      if (o.gone) { o.gone += dt * 5; if (o.gone >= 2) { men.remove(o.g); objs.delete(el); } else { o.g.scale.setScalar(2 - o.gone); busy = true; } continue; }
      if (o.from) {
        o.t = Math.min(1, o.t + dt / o.dur); const e = o.t * o.t * (3 - 2 * o.t), to = at(o.i);
        o.g.position.set(o.from.x + (to[0] - o.from.x) * e, o.from.y + (to[1] - o.from.y) * e + Math.sin(Math.PI * e) * o.hop, o.from.z + (to[2] - o.from.z) * e);
        if (o.t >= 1) o.from = null; busy = true;
      }
    }
    for (const o of objs.values()) { const j = o.j; if (!j.on) continue; for (let n = 0; n < 4; n++) { const h = dt / 4; j.vl += (-230 * j.lean - 4.4 * j.vl) * h; j.lean = Math.max(-1, Math.min(1, j.lean + j.vl * h)); j.vs += (-330 * j.sq - 5 * j.vs) * h; j.sq = Math.max(-.4, Math.min(.4, j.sq + j.vs * h)); } if (Math.abs(j.lean) + Math.abs(j.sq) < .004 && Math.abs(j.vl) + Math.abs(j.vs) < .08) { j.lean = j.sq = j.vl = j.vs = 0; j.on = false; } const w = 1 - j.sq * .7, l = j.lean * .42 * (flipped ? -1 : 1); o.body.matrix.set(w, l, 0, 0, 0, 1 + j.sq, 0, 0, 0, 0, w, 0, 0, 0, 0, 1); o.body.matrixWorldNeedsUpdate = true; busy ||= j.on; }
    if (busy) R.shadowMap.needsUpdate = true;
    R.render(scene, xr ? xr.cam : cam);
    if (busy) ask();
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const aim = (x, y) => { const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); };
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0), P = new T.Vector3();
  const pickRay = ground => {
    if (!ground) { const h = ray.intersectObjects([...objs.values()].filter(o => !o.gone).map(o => o.hit), false)[0]; if (h) return [...objs.values()].find(o => o.hit === h.object).i; }
    const s = ray.intersectObjects(board.children.filter(o => o.isMesh), false)[0]; if (!s) return -1;
    const c = Math.floor(s.point.x + 4), r = Math.floor(s.point.z + 4); return c < 0 || r < 0 || c > 7 || r > 7 ? -1 : r * 8 + c;
  };
  /* ---------- VR ---------- */
  const U = .06, UP = new T.Vector3(0, 1, 0); // metres per square
  const v1 = new T.Vector3(), v2 = new T.Vector3();
  function paint(c, w, h, r, fill, text, ink, size) { c.fillStyle = fill; c.beginPath(); c.roundRect ? c.roundRect(w[0], w[1], h[0], h[1], r) : c.rect(w[0], w[1], h[0], h[1]); c.fill(); c.fillStyle = ink; c.font = `700 ${size}px Gabarito,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w[0] + h[0] / 2, w[1] + h[1] / 2 + 2, h[0] - 20); }
  function drawPanel() { // the sign behind the board: status and buttons
    if (!xr) return;
    const { ctx, tex, info, hover } = xr;
    ctx.clearRect(0, 0, 1024, 420); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, 0, 1024, 420, 36) : ctx.rect(0, 0, 1024, 420); ctx.fill();
    ctx.fillStyle = '#17130f'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = '700 50px Gabarito,sans-serif'; ctx.fillText(info.msg, 40, 68, 600);
    ctx.textAlign = 'right'; ctx.font = '700 34px Gabarito,sans-serif'; ctx.fillStyle = '#6a5f55'; ctx.fillText(info.name, 984, 68, 320);
    xr.spots = info.buttons.map(([id, label, off], i) => { const x = 32 + (i % 4) * 243, y = 132 + (i >> 2) * 134, on = hover === id && !off; paint(ctx, [x, y], [231, 116], 24, off ? '#eee7da' : on ? '#17130f' : '#e4d9c5', label, off ? '#aaa093' : on ? '#ffffff' : '#17130f', 33); return { id, off, x, y }; });
    tex.needsUpdate = true;
  }
  const panelHit = () => { const h = ray.intersectObject(xr.panel, false)[0]; if (!h) return null; const x = h.uv.x * 1024, y = (1 - h.uv.y) * 420, s = xr.spots.find(b => x >= b.x && x <= b.x + 231 && y >= b.y && y <= b.y + 116); return { dist: h.distance, id: s && !s.off ? s.id : null }; };
  function room() { // floor and table, in the colours of the style
    const g = xr.room; g.children.forEach(m => m.material.dispose()); clear(g);
    const page = col(style.page), dim = style.d3.extra === 'stars';
    scene.background = new T.Color(style.page); scene.fog = dim ? null : new T.Fog(style.page, 2.5, 8); // in metres
    const floorY = -xr.high / U, wood = col(style.frame), add = (geo, c, y, o) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, roughness: .8, ...o })); m.position.y = y; g.add(m); return m; };
    add(new T.CircleGeometry(150, 48), page.clone().multiplyScalar(.7), floorY, { envMapIntensity: .6 }).rotation.x = -Math.PI / 2;
    for (const r of [22, 44, 66]) add(new T.RingGeometry(r, r + .35, 72), page.clone().lerp(new T.Color('#ffffff'), .25), floorY + .03).rotation.x = -Math.PI / 2;
    const top = add(new T.CylinderGeometry(7.6, 7.2, .7, 64), wood.clone().lerp(page, .35), -.7); top.receiveShadow = true;
    const leg = -floorY - 1; add(new T.CylinderGeometry(.9, 1.5, leg, 32), wood.clone().multiplyScalar(.7), floorY + leg / 2); add(new T.CylinderGeometry(4, 4.4, .5, 48), wood.clone().multiplyScalar(.7), floorY + .25);
  }
  function seat(pose) { // stand the player at their side of the table, facing the board
    const p = pose.transform.position, q = pose.transform.orientation;
    if (!xr.high) xr.high = Math.max(.5, Math.min(1, p.y - .52)); // table suits sitting or standing
    const f = v1.set(0, 0, -1).applyQuaternion(new T.Quaternion(q.x, q.y, q.z, q.w)), yaw = Math.atan2(-f.x, -f.z), a = (flipped ? Math.PI : 0) + xr.side;
    xr.rig.rotation.y = a - yaw; v2.set(p.x / U, 0, p.z / U).applyAxisAngle(UP, xr.rig.rotation.y);
    xr.rig.position.set(Math.sin(a) * .56 / U - v2.x, -xr.high / U, Math.cos(a) * .56 / U - v2.z);
    xr.desk.rotation.y = a; xr.rig.updateMatrixWorld(true); xr.seated = true;
  }
  const buzz = (h, k = .4, ms = 25) => { try { h.src?.gamepad?.hapticActuators?.[0]?.pulse(k, ms); } catch {} };
  const along = c => { ray.ray.origin.setFromMatrixPosition(c.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(c.matrixWorld); };
  const palm = (h, out) => { // where fingers or controller tip are
    const tip = h.src?.hand && h.hand.joints?.['index-finger-tip'], th = h.src?.hand && h.hand.joints?.['thumb-tip'];
    if (tip && th) return out.setFromMatrixPosition(tip.matrixWorld).add(new T.Vector3().setFromMatrixPosition(th.matrixWorld)).multiplyScalar(.5);
    return out.set(0, 0, -.04).applyMatrix4(h.grip.matrixWorld);
  };
  const under = p => { const c = Math.floor(p.x + 4), r = Math.floor(p.z + 4); return c < 0 || r < 0 || c > 7 || r > 7 ? -1 : r * 8 + c; };
  function press(h) {
    if (h.down || !xr) return;
    h.down = true; along(h.ctl);
    if (xr.hands.some(o => o.held)) return;
    palm(h, v1); let near = null, best = 1; // reach out and take a piece directly
    for (const o of objs.values()) if (!o.gone) { const p = o.g.position, dy = Math.max(0, p.y - v1.y, v1.y - p.y - TALL[o.k]), d = Math.hypot(p.x - v1.x, p.z - v1.z, dy); if (d < best && V.game.mine(o.i)) { best = d; near = o; } }
    const b = near ? null : panelHit();
    if (b) { if (b.id) { buzz(h); V.game.button(b.id); } return; }
    const i = near ? near.i : V.game.target(ground => pickRay(ground)); h.from = i;
    if (i < 0) { V.game.tap(-1); return; }
    if (V.game.mine(i)) { const o = near || [...objs.values()].find(x => !x.gone && x.i === i); if (!o) return; h.held = o; h.near = !!near; h.moved = false; h.t = performance.now(); if (near) h.off = o.g.position.clone().sub(v1); V.game.lift(i); buzz(h); }
    else h.tapOn = i;
  }
  function release(h, cancel) {
    if (!h.down) return; h.down = false;
    const o = h.held; h.held = null;
    if (o) {
      o.held = false; const to = cancel ? -1 : under(o.g.position);
      if (!h.moved && !cancel) V.game.choose(h.from); else V.game.drop(h.from, to);
      buzz(h, .25, 15);
    } else if (h.tapOn >= 0 && !cancel) V.game.tap(h.tapOn);
    h.tapOn = -1;
  }
  function stepXR(fr, dt) {
    const pose = fr?.getViewerPose(R.xr.getReferenceSpace());
    if (pose && !xr.seated) { const first = !xr.high; seat(pose); if (first) room(); }
    let hover = null;
    for (const h of xr.hands) {
      if (!h.src) continue;
      const pad = h.src.gamepad, x = pad?.axes[2] || 0, y = pad?.axes[3] || 0;
      if (Math.abs(x) > .7 && !h.turned) { h.turned = true; xr.side += Math.sign(x) * Math.PI / 6; xr.seated = false; } else if (Math.abs(x) < .3) h.turned = false;
      if (Math.abs(y) > .3 && Math.abs(x) < .5) { const was = xr.high; xr.high = Math.max(.4, Math.min(1.25, xr.high - y * dt * .35)); if (was !== xr.high) { xr.rig.position.y = -xr.high / U; xr.stale = true; } } else if (xr.stale) { xr.stale = false; room(); }
      if (pad?.buttons[3]?.pressed) { if (!h.reset) { h.reset = true; xr.seated = false; } } else h.reset = false;
      if (h.src.hand) for (const [n, j] of Object.entries(h.hand.joints || {})) if (!j.children.length && j.jointRadius) { const m = new T.Mesh(ballGeo, skin); m.scale.setScalar(j.jointRadius); m.castShadow = false; j.add(m); }
      along(h.ctl);
      const o = h.held;
      if (o) {
        if (h.near) { palm(h, v1).add(h.off); if (v1.distanceTo(o.g.position) > .02) R.shadowMap.needsUpdate = true; if (Math.hypot(v1.x - at(h.from)[0], v1.z - at(h.from)[2]) > .3 || v1.y - at(h.from)[1] > .35) h.moved = true; o.g.position.copy(v1); o.g.position.y = Math.max(at(Math.max(0, under(v1)))[1], v1.y); }
        else { plane.constant = -.3; if (ray.ray.intersectPlane(plane, P)) { const s = at(h.from); if (Math.hypot(P.x - s[0], P.z - s[2]) > .75 || h.moved) { h.moved = true; o.g.position.set(Math.max(-5, Math.min(5, P.x)), .5, Math.max(-5, Math.min(5, P.z))); R.shadowMap.needsUpdate = true; } } }
        o.held = true; o.from = null; h.line.visible = !h.near; h.line.scale.z = v1.copy(ray.ray.origin).distanceTo(o.g.position) * U; h.dot.visible = false; continue;
      }
      const b = panelHit(), hit = b || ray.intersectObjects([...board.children.filter(q => q.isMesh), ...[...objs.values()].map(q => q.hit)], false)[0], dist = b ? b.dist : hit ? hit.distance : 0;
      if (b?.id) hover = b.id;
      h.line.visible = true; h.line.scale.z = dist ? dist * U : .35; h.dot.visible = !!dist; h.dot.position.z = -dist * U;
    }
    if (hover !== xr.hover) { xr.hover = hover; drawPanel(); }
  }
  const ballGeo = new T.SphereGeometry(1, 10, 8), skin = new T.MeshStandardMaterial({ color: '#e9c4a6', roughness: .7 });
  async function enter(session, info) {
    xr = { session, info, hover: null, side: 0, high: 0, seated: false, spots: [], hands: [], rig: new T.Group(), desk: new T.Group(), room: new T.Group(), cam: new T.PerspectiveCamera(70, 1, .05, 120) };
    if (want) { cancelAnimationFrame(want); want = 0; }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 420; xr.ctx = c.getContext('2d'); xr.tex = new T.CanvasTexture(c); xr.tex.encoding = T.sRGBEncoding; xr.tex.anisotropy = 4;
    xr.panel = new T.Mesh(new T.PlaneGeometry(8.4, 3.45), new T.MeshBasicMaterial({ map: xr.tex, transparent: true, toneMapped: false, fog: false })); xr.panel.position.set(0, 2.9, -6.6); xr.panel.rotation.x = -.28; xr.desk.add(xr.panel);
    xr.rig.scale.setScalar(1 / U); xr.rig.add(xr.cam); scene.add(xr.rig, xr.desk, xr.room);
    for (let i = 0; i < 2; i++) {
      const h = { ctl: R.xr.getController(i), grip: R.xr.getControllerGrip(i), hand: R.xr.getHand(i), src: null, tapOn: -1 };
      const glow = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, toneMapped: false, fog: false });
      const beam = new T.CylinderGeometry(.0012, .0025, 1, 8); beam.rotateX(-Math.PI / 2); beam.translate(0, 0, -.5);
      h.line = new T.Mesh(beam, glow); h.dot = new T.Mesh(new T.SphereGeometry(.007, 14, 10), glow); h.line.visible = h.dot.visible = false; h.ctl.add(h.line, h.dot);
      h.wand = new T.Group(); const body = new T.Mesh(new T.CylinderGeometry(.014, .018, .11, 18), new T.MeshStandardMaterial({ color: '#25252b', roughness: .5 })), ring = new T.Mesh(new T.TorusGeometry(.024, .005, 10, 28), new T.MeshStandardMaterial({ color: '#f4f1ea', roughness: .4 })); body.rotation.x = Math.PI / 2 - .5; ring.position.set(0, .012, -.045); h.wand.add(body, ring); h.grip.add(h.wand);
      h.on = { connected: e => { h.src = e.data; h.wand.visible = !e.data.hand && e.data.targetRayMode === 'tracked-pointer'; }, disconnected: () => { release(h, true); h.src = null; h.line.visible = h.dot.visible = false; }, selectstart: () => press(h), squeezestart: () => press(h), selectend: () => release(h), squeezeend: () => release(h) };
      for (const k in h.on) h.ctl.addEventListener(k, h.on[k]);
      xr.rig.add(h.ctl, h.grip, h.hand); xr.hands.push(h);
    }
    R.xr.addEventListener('sessionend', leave);
    R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor'); R.shadowMap.autoUpdate = false;
    try { await R.xr.setSession(session); } catch (e) { leave(); session.end().catch(() => {}); throw e; }
    if (!xr) return;
    R.xr.setFoveation?.(1); R.xr.getReferenceSpace().addEventListener?.('reset', () => { if (xr) xr.seated = false; });
    prev = performance.now(); R.setAnimationLoop(draw);
  }
  function leave() {
    if (!xr) return;
    R.xr.removeEventListener('sessionend', leave); const x = xr; for (const h of x.hands) { release(h, true); for (const k in h.on) h.ctl.removeEventListener(k, h.on[k]); h.ctl.clear(); h.grip.clear(); }
    R.setAnimationLoop(null); R.xr.enabled = false; R.shadowMap.autoUpdate = true; xr = null;
    scene.remove(x.rig, x.desk, x.room); x.room.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); x.panel.geometry.dispose(); x.panel.material.dispose(); x.tex.dispose();
    scene.background = scene.fog = null; dirty = true; V.game.left();
  }

  const V = {
    canvas,
    setStyle(s, flip) {
      style = s; flipped = flip; turn = flip ? Math.PI : 0; V.empty();
      for (const l of Object.values(kinds)) l.forEach(([g]) => g.dispose()); for (const l of Object.values(shared)) Object.values(l).forEach(drop);
      kinds = {}; shared = {}; (board.userData.mats || []).forEach(drop); clear(board);
      const dim = s.d3.extra === 'neon' || s.d3.extra === 'stars'; sun.intensity = s.d3.extra === 'neon' ? .5 : dim ? 1.7 : 2; sky.intensity = dim ? .3 : .55;
      layout(); labels(); if (xr) { xr.info.name = s.name; if (xr.high) room(); } resize();
    },
    flip(f) { flipped = f; turn = f ? Math.PI : 0; az = 0; if (xr) { xr.side = 0; xr.seated = false; } labels(); for (const o of objs.values()) facing(o); ask(true); },
    empty() { men.clear(); objs.clear(); ask(); },
    add(el, p, i) { add(el, p, i); ask(); },
    swap(el, p) { const o = objs.get(el); men.remove(o.g); objs.delete(el); add(el, p, o.i); ask(); },
    place(el, i) { const o = objs.get(el); if (!o) return; o.i = i; o.held = false; o.from = o.g.position.clone(); const d = Math.hypot(o.from.x - at(i)[0], o.from.z - at(i)[2]); o.t = 0; o.hop = o.from.y > at(i)[1] + .2 ? 0 : o.k === 'n' ? 1.1 : .22; if (d < .02) o.hop = 0; o.dur = calm.matches ? .001 : d < .7 ? .12 : .26 + d * .025; ask(); },
    drag(el, x, y) { const o = objs.get(el); if (!o) return; aim(x, y); plane.constant = -.3; if (ray.ray.intersectPlane(plane, P)) { o.held = true; o.from = null; o.g.position.set(Math.max(-4.6, Math.min(4.6, P.x)), .5, Math.max(-4.6, Math.min(4.6, P.z))); } ask(); },
    gone(el) { const o = objs.get(el); if (o) { o.gone = 1; ask(); } },
    kick(el, v) { const o = objs.get(el); if (!o || style.d3.mat !== 'jelly' || calm.matches) return; o.j.vl += v.lean || 0; o.j.vs += v.sq || 0; o.j.on = true; ask(); },
    pick(x, y, ground) { aim(x, y); return pickRay(ground); },
    orbit(dx, dy) { az -= dx * .008; tilt = Math.max(tilts[0], Math.min(tilts[1], tilt + dy * .006)); ask(true); },
    marks(list) { // [square, kind]
      marks.children.forEach(m => m.material.dispose()); clear(marks);
      const flatMesh = (g, c, i, lift, o = 1) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col(c), transparent: true, opacity: o, toneMapped: false, depthWrite: false })); const [x, y, z] = at(i); m.position.set(x, y + lift + (style.d3.board.startsWith('stud') ? .05 : 0), z); m.rotation.x = -Math.PI / 2; marks.add(m); };
      const round = style.d3.board.startsWith('discs'), pad = () => round ? new T.CircleGeometry(.455, 36) : new T.PlaneGeometry(.92, .92), rim = (a, b) => new T.RingGeometry(a, b, round ? 40 : 4, 1, round ? 0 : Math.PI / 4);
      for (const [i, k] of list) {
        if (k === 'last') flatMesh(pad(), '#ffcd00', i, .012, .5);
        if (k === 'sel') { flatMesh(pad(), '#ffcd00', i, .014, .85); flatMesh(rim(round ? .4 : .57, round ? .455 : .65), style.b, i, .018); }
        if (k === 'chk') flatMesh(pad(), '#ff0022', i, .013, .8);
        if (k === 'focus') { flatMesh(rim(round ? .38 : .54, round ? .455 : .65), '#ffffff', i, .02); flatMesh(rim(round ? .42 : .6, round ? .455 : .65), '#111111', i, .022); }
        if (k === 'to') { flatMesh(new T.CircleGeometry(.17, 28), '#ffffff', i, .02); flatMesh(new T.CircleGeometry(.13, 28), '#e0322f', i, .024); }
        if (k === 'hit') { flatMesh(new T.RingGeometry(.36, .47, 40), '#ffffff', i, .02); flatMesh(new T.RingGeometry(.385, .445, 40), '#e0322f', i, .024); }
      }
      ask();
    },
    enter, get inVR() { return !!xr; }, exit() { xr?.session.end(); },
    panel(info) { if (xr) { xr.info = info; drawPanel(); } },
    game: null, // set by app.js: what grabbing, dropping and pressing buttons do
    resize,
    portrait(size) { // close-up used for the gallery pictures
      V.empty(); V.marks([]); [['Q', 35], ['k', 28], ['N', 36], ['b', 27]].forEach(([p, i]) => add({}, p, i)); names.visible = false;
      R.setPixelRatio(1); R.setSize(size, size, false); cam.aspect = 1; cam.updateProjectionMatrix(); cam.position.set(0, 2.9, 4.1); cam.lookAt(0, .56, -.05); sun.position.set(-5, 11, 4.5); R.setClearColor(style.page, 1); R.render(scene, cam);
      const url = canvas.toDataURL('image/jpeg', .86); R.setClearColor(0, 0); names.visible = true; V.empty(); dirty = true; return url;
    },
  };
  new ResizeObserver(resize).observe(host);
  return V;
}
