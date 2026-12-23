// The 3D boards. Needs three.js (loaded on first use). One square = 1 unit; a8 is far left, h1 near right.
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
    const S = o => new T.MeshPhysicalMaterial(o), k = col(c);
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
    lathe: k => lathe(k), low: k => lathe(k, 6, 1.06), fat: k => { lathe(k, 32, 1.12); if (k !== 'n') ring(.29, .055, .16, mats.o); },
    cookie(k) {
      const pts = points(k, 60); put(flat2(pts, .13, .0125, 92, .035), mats.c);
      const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3((50 + (p[0] - 50) * .82 - 50) * .0125, (92 - (57 + (p[1] - 57) * .87)) * .0125 + .035, .105)), true);
      put(new T.TubeGeometry(curve, 120, .019, 6, true), mats.o);
      for (const y of [.28, .42]) ball(.04, y, X(y < .3 ? '#e23a4e' : '#38a86b'), 0, .11);
    },
    voxel(k) {
      const s = .078; PIX[k].forEach((row, r) => { for (const m of row.matchAll(/X+/g)) { const w = m[0].length, d = Math.max(2, Math.min(6, Math.round(w * .6))); box(w * s, s, d * s, (11 - r) * s * 1.12, mats.c, (m.index + w / 2 - 6) * s); box(w * s, s * .12, d * s, (11 - r) * s * 1.12 + s, mats.c, (m.index + w / 2 - 6) * s); } });
      if (k === 'n') box(.05, .06, .3, .66, mats.o, -.08);
    },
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
    tree(k) {
      const bark = X('#6b4226', 'matte'), F = mats.c, snow = mats.o;
      cyl(.3, .34, .06, 0, X('#5f8f3c', 'matte'));
      if (k === 'p') { ball(.21, .26, F, 0, 0, .95); ball(.14, .22, F, .16, .08); ball(.13, .2, F, -.15, .1); for (const [x, y, z] of [[.05, .36, .17], [-.12, .28, .19], [.2, .28, .17]]) ball(.032, y, X('#e5343f'), x, z); }
      if (k === 'r') { cyl(.24, .32, .5, .05, bark, 0, 0, 12); cyl(.22, .22, .02, .55, X('#e2b878', 'matte'), 0, 0, 12); ring(.14, .008, .575, bark); ring(.07, .008, .575, bark); cone(.06, .1, .57, F, .06, 0); box(.05, .34, .05, .58, bark, -.13).rotation.z = .3; ball(.13, .95, F, -.19); }
      if (k === 'n') { cyl(.06, .09, .5, .05, bark).rotation.z = .2; const b = cyl(.04, .06, .4, .45, bark, -.14); b.rotation.z = .9; ball(.2, .98, F, -.05, 0, .8); ball(.2, .8, F, -.3, 0, .7); ball(.17, .85, F, .18, 0, .75); }
      if (k === 'b') { cyl(.05, .06, .2, .05, bark); const o = ball(.19, .72, F, 0, 0, 2.7); cone(.09, .24, 1.12, F); }
      if (k === 'q') { cyl(.06, .1, .62, .05, bark); for (const [x, y, z, r] of [[0, .98, 0, .28], [.2, .82, .08, .2], [-.2, .84, .06, .2], [0, .82, -.2, .19], [.02, .8, .22, .18]]) ball(r, y, F, x, z); around(9, (x, z, a, i) => ball(.045, .82 + (i % 3) * .14, X(i % 2 ? '#ff8fc0' : '#ffffff'), x * (.35 - (i % 3) * .05), z * (.35 - (i % 3) * .05))); }
      if (k === 'k') { cyl(.07, .09, .2, .05, bark); [[.38, .5, .2], [.31, .46, .5], [.24, .42, .8], [.16, .36, 1.08]].forEach(([r, h, y]) => cone(r, h, y, F, 0, 0, 12)); ball(.06, 1.47, X('#ffc52e', 'neon')); }
    },
    snow(k) {
      const S = mats.c, carrot = X('#ff7a1f'), coal = X('#1a1a20'), scarf = X(white ? '#d8303f' : '#ffd84a', 'clay');
      const face = (y, r) => { eyes(y + r * .25, r * .9, r * .36, .026); const n = cone(.03, .16, 0, carrot, 0, 0, 10); n.position.set(0, y, r + .05); n.rotation.x = Math.PI / 2; };
      const man = (a, b, c) => { ball(a, a * .85, S); let y = a * 1.6; if (b) { ball(b, y + b * .6, S); for (const d of [0, .12]) ball(.022, y + b * .5 + d, coal, 0, b * .99); y += b * 1.35; } ring(c * .75, .045, y, scarf); const h = y + c * .85; ball(c, h, S); face(h, c); return h + c * .85; };
      const mid = X(white ? '#33415e' : '#ffffff');
      if (k === 'p') { const t = man(.26, 0, .18); ball(.05, t + .06, scarf); ball(.15, t - .05, scarf, 0, 0, .7); }
      if (k === 'r') { for (let r = 0; r < 4; r++) around(8, (x, z, a) => { if (r < 3 || Math.round(a * 8 / TAU) % 2) { const b = box(.2, .17, .13, r * .18, S, x * .25, z * .25, -a + Math.PI / 2); } }, r % 2 * .39); cyl(.012, .012, .5, .5, coal); box(.2, .13, .012, .86, scarf, .11); }
      if (k === 'n') { ball(.25, .3, S, .06, 0, .85); for (const x of [-.08, .2]) for (const z of [-.12, .12]) cyl(.06, .07, .24, 0, S, x, z); const n = cyl(.1, .15, .45, .4, S, -.12); n.rotation.z = .4; ball(.13, .9, S, -.22); ball(.1, .84, S, -.35); for (const z of [-.06, .06]) { cone(.035, .12, 1, S, -.16, z); ball(.022, .95, coal, -.29, z * 1.6); } ball(.03, .85, carrot, -.45); ring(.13, .04, .62, scarf).position.x = -.1; }
      if (k === 'b') { const t = man(.27, .2, .16); cone(.17, .36, t - .04, scarf); ball(.045, t + .34, S); ring(.15, .035, t, S); }
      if (k === 'q') { const t = man(.3, .23, .18); crown(t - .02, .14, X('#ff7fc0', 'metal')); }
      if (k === 'k') { const t = man(.33, .25, .19); cyl(.25, .25, .025, t - .03, mid); cyl(.16, .16, .26, t - .01, mid); cyl(.165, .165, .06, t + .01, X('#ffc52e', 'metal')); }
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
    rocket(k) {
      const G = X('#aab3bd', 'metal'), W = X('#7fd8ff', 'metal');
      const fins = (n, r, h, y = 0) => around(n, (x, z, a) => { const f = box(.2, h, .03, y, mats.o, x * r, z * r, -a); }), port = (y, r, s = .06) => { const p = cyl(s, s, .03, 0, W); p.position.set(0, y, r); p.rotation.x = Math.PI / 2; const q = ring(s, .014, y, mats.o, false, 0, r + .01); };
      if (k === 'p') { cyl(.1, .14, .06, .06, G); cyl(.14, .14, .34, .12); cone(.14, .26, .46, mats.o); fins(3, .16, .16, .02); port(.34, .135, .045); }
      if (k === 'r') { around(4, (x, z) => { cyl(.03, .03, .85, 0, G, x * .28, z * .28, 8); }, Math.PI / 4); for (const y of [.15, .42, .69]) { box(.44, .035, .44, y, mats.o); } box(.5, .06, .5, .86, mats.c); box(.2, .8, .2, .05, mats.c); ball(.05, .97, X('#ff3b3b', 'neon'), .18, .18); }
      if (k === 'n') { const b = box(.5, .2, .3, .14); for (const x of [-.18, .02, .2]) for (const z of [-.17, .17]) { const w = cyl(.085, .085, .06, 0, X('#2a2d33'), x); w.position.set(x, .085, z); w.rotation.x = Math.PI / 2; } cyl(.03, .03, .4, .34, G, -.1); box(.22, .12, .14, .72, mats.o, -.15); ball(.035, .78, W, -.22, .08); const d = cone(.16, .1, .5, mats.c, .16); d.rotation.x = -2.2; cyl(.015, .015, .25, .34, G, .16); }
      if (k === 'b') { cyl(.09, .15, .08, .1, G); cyl(.16, .16, .62, .18); cone(.16, .42, .8, mats.o); fins(4, .2, .26, .02); port(.62, .155); ring(.162, .016, .4, mats.o); }
      if (k === 'q') { ball(.22, .72, mats.c, 0, 0, 2.1); cone(.13, .3, 1.04, mats.o); around(3, (x, z, a) => { const f = box(.24, .4, .04, 0, mats.o, x * .24, z * .24, -a); }, .5); port(.82, .2, .075); cyl(.12, .17, .1, .16, G); }
      if (k === 'k') { cyl(.17, .17, .95, .1); ring(.172, .018, .8, mats.o); cone(.17, .38, 1.05, mats.o); for (const s of [-1, 1]) { cyl(.085, .085, .62, .08, mats.o, s * .26); cone(.085, .2, .7, mats.c, s * .26); cyl(.05, .08, .08, 0, G, s * .26); } cyl(.1, .15, .1, 0, G); port(.95, .16, .055); port(.62, .165, .05); crown(1.36, .07); }
    },
    solid(k) {
      const c = mats.c, o = mats.o;
      if (k === 'p') ball(.24, .24, c);
      if (k === 'r') { box(.5, .5, .5, 0); box(.3, .3, .3, .5, o); }
      if (k === 'n') { box(.24, .72, .4, 0, c, .12); box(.5, .26, .4, .72, c); box(.12, .12, .41, .8, o, -.08); }
      if (k === 'b') { cone(.32, 1.05, 0, c, 0, 0, 40); ball(.12, 1.08, o); }
      if (k === 'q') { cyl(.3, .3, .5, 0); ball(.3, .78, o); const t = cone(.16, .3, 1.05, c, 0, 0, 40); }
      if (k === 'k') { box(.48, .6, .48, 0); const d = put(new T.OctahedronGeometry(.33), o, 0, .93, 0); box(.14, .4, .14, 1.16, c); box(.4, .14, .14, 1.28, c); }
    },
    bolt(k) {
      const hex = (r, h, y, m = mats.c) => cyl(r, r, h, y, m, 0, 0, 6), thread = (r, y, n) => { cyl(r * .9, r * .9, n * .055, y); for (let i = 0; i < n; i++) ring(r * .9, .02, y + .03 + i * .055); };
      if (k === 'p') { hex(.32, .2, 0); cyl(.15, .15, .24, 0, X('#1a1c1f'), 0, 0, 24); thread(.15, .2, 6); }
      if (k === 'r') { hex(.36, .16, 0); cyl(.23, .23, .55, .16); hex(.33, .2, .7); cyl(.17, .17, .01, .9, X('#1a1c1f'), 0, 0, 6); }
      if (k === 'n') { hex(.3, .14, 0); thread(.12, .14, 7); const a = box(.13, .5, .13, .5); a.rotation.z = .5; ring(.17, .07, 1.0, mats.c, false, -.2); }
      if (k === 'b') { cyl(.34, .34, .05, 0); hex(.26, .16, .05); thread(.12, .2, 15); cone(.13, .2, 1.02); }
      if (k === 'q') { cyl(.36, .36, .05, 0); hex(.28, .16, .05); thread(.15, .2, 10); cyl(.32, .32, .1, .78); around(10, (x, z, a) => box(.1, .1, .09, .78, mats.c, x * .35, z * .35, -a)); hex(.18, .16, .88); ball(.13, 1.12); }
      if (k === 'k') { cyl(.37, .37, .05, 0); hex(.3, .18, .05); thread(.16, .2, 14); hex(.3, .2, .98); box(.09, .3, .09, 1.18); box(.26, .09, .09, 1.28); }
    },
    crystal(k) {
      const shard = (r, h, x = 0, z = 0, t = 0, u = 0, m = mats.c) => { const g = new T.Group(); const a = new T.Mesh(new T.CylinderGeometry(r, r * .7, h * .72, 6), m), b = new T.Mesh(new T.ConeGeometry(r, h * .28, 6), m); a.position.y = h * .36; b.position.y = h * .86; g.add(a, b); g.position.set(x, 0, z); g.rotation.set(u, 0, t); group.add(g); };
      const n = { p: 3, r: 4, n: 4, b: 3, q: 7, k: 6 }[k], H = TALL[k];
      if (k === 'n') { shard(.13, .8, .1, 0, .3); shard(.11, .55, -.12, 0, 0); const g = put(new T.OctahedronGeometry(.2), mats.o, -.2, .84, 0); g.scale.set(1.5, .75, .75); g.rotation.z = .35; shard(.07, .4, .25, .05, -.4); return; }
      if (k === 'r') { for (const [x, z] of [[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]]) shard(.14, .82, x, z); put(new T.OctahedronGeometry(.15), mats.o, 0, .96, 0); return; }
      shard(k === 'p' ? .13 : .16, H * .92); around(n, (x, z) => shard(.085, H * (k === 'q' ? .62 : .42), x * .17, z * .17, -x * .42, z * .42));
      if (k === 'q') put(new T.OctahedronGeometry(.12), mats.o, 0, H + .04, 0);
      if (k === 'k') { box(.07, .3, .07, H - .12, mats.o); box(.24, .07, .07, H, mats.o); }
    },
    stack(k) {
      const S = (r, y, sy, m, x = 0, t = 0) => { const o = ball(r, y, m, x, 0, sy); o.rotation.z = t; o.scale.z = .88; };
      const A = mats.c, B = mats.o, moss = X('#6f9a4e', 'rock');
      if (k === 'p') { S(.3, .15, .5, A); S(.17, .38, .6, A, .02, .1); }
      if (k === 'r') { S(.34, .17, .5, A); S(.31, .46, .45, A); S(.33, .74, .42, A); }
      if (k === 'n') { S(.33, .16, .5, A); S(.2, .46, .8, A, .06); S(.31, .82, .42, A, -.12, .3); S(.09, 1, .8, moss, .06); }
      if (k === 'b') { S(.3, .14, .46, A); S(.2, .56, 1.6, A); S(.1, .98, .9, moss); S(.07, 1.12, .8, A); }
      if (k === 'q') { S(.35, .16, .45, A); S(.28, .43, .45, A, .02); S(.23, .66, .5, A, -.02); S(.31, .89, .36, moss); S(.17, 1.09, .6, A); S(.1, 1.26, .75, A); }
      if (k === 'k') { S(.36, .17, .48, A); S(.3, .47, .5, A, -.02); S(.25, .75, .52, A, .02); S(.36, 1.0, .33, A, 0, .06); S(.2, 1.2, .55, A); box(.09, .26, .09, 1.28, moss); box(.24, .09, .09, 1.38, moss); }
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
    mush(k) {
      const stem = X('#fff3dc', 'matte'), spot = X(white ? '#e5533d' : '#ffffff', 'matte');
      const cap = (r, y, sy, x = 0, m = mats.c) => { const g = new T.SphereGeometry(r, 28, 12, 0, TAU, 0, Math.PI / 2); const o = put(g, m, x, y, 0); o.scale.y = sy; const u = cyl(r * .99, r * .6, .035, y - .035, stem, x); around(6, (a, z, q, i) => { const e = (i % 2 ? .45 : .8), h = Math.sqrt(1 - e * e); ball(r * .13, y + h * r * sy, spot, x + a * r * e, z * r * e, .6); }); };
      const st = (a, b, h, x = 0) => cyl(a, b, h, 0, stem, x);
      if (k === 'p') { st(.09, .13, .32); cap(.25, .32, .9); }
      if (k === 'r') { st(.2, .24, .6); cap(.35, .6, .55); ring(.21, .03, .42, stem); }
      if (k === 'n') { const a = st(.08, .12, .72); a.rotation.z = .25; a.position.x = .02; cap(.26, .72, .75, -.08); st(.05, .07, .36, .22); cap(.15, .36, .9, .22); st(.04, .05, .22, -.24); cap(.11, .22, .9, -.24); }
      if (k === 'b') { st(.08, .13, .7); ring(.1, .03, .5, stem); cap(.2, .66, 2.8); }
      if (k === 'q') { st(.11, .17, .85); ring(.14, .035, .62, stem); cap(.36, .85, .8); around(8, (x, z) => ball(.03, .62, X('#ff8fc0'), x * .16, z * .16)); crown(1.13, .1); }
      if (k === 'k') { st(.15, .22, .95); ring(.18, .04, .66, stem); eyes(.45, .19, .06, .026); cap(.4, .95, .85); crown(1.27, .15); }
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
    const mat = [material(kind, style.light), material(kind, style.dark)]; board.userData.mats = mat;
    for (let i = 0; i < 64; i++) {
      const d = ((i >> 3) + i) & 1, [x, y, z] = at(i), h = y + (shape === 'discs' ? .16 : .3);
      const g = shape === 'discs' ? new T.CylinderGeometry(.46, .4, h, 36) : new T.BoxGeometry(shape === 'tiles' ? .93 : shape === 'slab' ? 1 : .985, h, shape === 'tiles' ? .93 : shape === 'slab' ? 1 : .985);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * .5 + (i * .37) % 1, uv.getY(k) * .5 + (i * .61) % 1);
      const m = new T.Mesh(g, mat[d]); m.position.set(x, y - h / 2, z); m.receiveShadow = true; m.castShadow = shape !== 'slab'; board.add(m);
      if (shape === 'stud') { for (const a of [-.25, .25]) for (const b of [-.25, .25]) { const s = new T.Mesh(new T.CylinderGeometry(.13, .13, .05, 18), mat[d]); s.position.set(x + a, y + .02, z + b); s.receiveShadow = true; board.add(s); } }
    }
    if (shape !== 'discs') {
      const f = material(kind === 'glass' || kind === 'neon' ? 'plastic' : kind, style.frame); mat.push(f);
      const base = new T.Mesh(new T.BoxGeometry(9, .26, 9), f); base.position.y = -.19 - (shape === 'slab' ? 0 : .02); base.receiveShadow = true; board.add(base);
      if (shape === 'slab' || shape === 'tiles' || shape === 'stud') for (const [w, d, x, z] of [[9, .46, 0, -4.27], [9, .46, 0, 4.27], [.46, 8.1, -4.27, 0], [.46, 8.1, 4.27, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, .2, d), f); m.position.set(x, -.07, z); m.receiveShadow = m.castShadow = true; board.add(m); }
    }
    if (style.d3.extra === 'stars') { const v = []; for (let i = 0; i < 700; i++) { const a = rnd() * TAU, b = Math.acos(rnd() * 2 - 1); v.push(40 * Math.sin(b) * Math.cos(a), 40 * Math.cos(b), 40 * Math.sin(b) * Math.sin(a)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); const m = new T.PointsMaterial({ color: '#dfe6ff', size: .16 }); mat.push(m); board.add(new T.Points(g, m)); }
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
  function resize() { const r = host.getBoundingClientRect(); if (!r.width || !r.height) return; width = r.width; height = r.height; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(width, height, false); ask(true); }

  /* ---------- pieces on the board ---------- */
  let want = 0, dirty = true, prev = 0;
  const ask = cam => { if (cam) dirty = true; if (!want) { prev = performance.now(); want = requestAnimationFrame(draw); } };
  const facing = o => { o.g.rotation.y = flipped ? Math.PI : 0; };
  function add(el, p, i) {
    const g = new T.Group(), body = new T.Group(), k = p.toLowerCase(); body.matrixAutoUpdate = false;
    for (const [geo, m] of kindOf(p)) { const o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = style.d3.mat !== 'glass' && style.d3.mat !== 'jelly'; body.add(o); }
    const hit = new T.Mesh(proxy, proxyMat); hit.visible = false; hit.scale.set(k === 'p' ? .3 : .25, TALL[k] * .94, k === 'p' ? .3 : .25); g.add(body, hit); men.add(g);
    const o = { g, body, hit, i, k, el, from: null, j: { lean: 0, sq: 0, vl: 0, vs: 0 } }; objs.set(el, o); g.position.set(...at(i)); facing(o); return o;
  }
  const proxyMat = new T.MeshBasicMaterial(), proxy = new T.CylinderGeometry(1, 1, 1, 12); proxy.translate(0, .5, 0);
  function draw(t) {
    want = 0; const dt = Math.min(.04, (t - prev) / 1000); prev = t; let busy = false;
    if (dirty) { frame(); dirty = false; }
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
    R.render(scene, cam);
    if (busy) ask();
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const aim = (x, y) => { const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); };
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0), P = new T.Vector3();
  const V = {
    canvas,
    setStyle(s, flip) {
      style = s; flipped = flip; turn = flip ? Math.PI : 0; V.empty();
      for (const l of Object.values(kinds)) l.forEach(([g]) => g.dispose()); for (const l of Object.values(shared)) Object.values(l).forEach(drop);
      kinds = {}; shared = {}; (board.userData.mats || []).forEach(drop); clear(board);
      const dim = s.d3.extra === 'neon' || s.d3.extra === 'stars'; sun.intensity = s.d3.extra === 'neon' ? .5 : dim ? 1.7 : 2; sky.intensity = dim ? .3 : .55;
      layout(); labels(); resize();
    },
    flip(f) { flipped = f; turn = f ? Math.PI : 0; az = 0; labels(); for (const o of objs.values()) facing(o); ask(true); },
    empty() { men.clear(); objs.clear(); ask(); },
    add(el, p, i) { add(el, p, i); ask(); },
    swap(el, p) { const o = objs.get(el); men.remove(o.g); objs.delete(el); add(el, p, o.i); ask(); },
    place(el, i) { const o = objs.get(el); if (!o) return; o.i = i; o.held = false; o.from = o.g.position.clone(); const d = Math.hypot(o.from.x - at(i)[0], o.from.z - at(i)[2]); o.t = 0; o.hop = o.from.y > at(i)[1] + .2 ? 0 : o.k === 'n' ? 1.1 : .22; if (d < .02) o.hop = 0; o.dur = calm.matches ? .001 : d < .7 ? .12 : .26 + d * .025; ask(); },
    drag(el, x, y) { const o = objs.get(el); if (!o) return; aim(x, y); plane.constant = -.3; if (ray.ray.intersectPlane(plane, P)) { o.held = true; o.from = null; o.g.position.set(Math.max(-4.6, Math.min(4.6, P.x)), .5, Math.max(-4.6, Math.min(4.6, P.z))); } ask(); },
    gone(el) { const o = objs.get(el); if (o) { o.gone = 1; ask(); } },
    kick(el, v) { const o = objs.get(el); if (!o || style.d3.mat !== 'jelly' || calm.matches) return; o.j.vl += v.lean || 0; o.j.vs += v.sq || 0; o.j.on = true; ask(); },
    pick(x, y, ground) {
      aim(x, y);
      if (!ground) { const h = ray.intersectObjects([...objs.values()].filter(o => !o.gone).map(o => o.hit), false)[0]; if (h) return [...objs.values()].find(o => o.hit === h.object).i; }
      const s = ray.intersectObjects(board.children.slice(0, style.d3.board.startsWith('stud') ? 64 * 5 : 64), false)[0]; if (!s) return -1;
      const c = Math.floor(s.point.x + 4), r = Math.floor(s.point.z + 4); return c < 0 || r < 0 || c > 7 || r > 7 ? -1 : r * 8 + c;
    },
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
