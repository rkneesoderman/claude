// The two places to play: the Poolrooms (Level 37) and the Backrooms (Level 0), after the levels in The Gorillooms.
// Shared by the page and by the light baker (rooms/bake), so both always get the same shapes and the same lightmap layout.
// Metres; floor at y = 0; the table stands at the middle. Every surface faces the way it is seen from.
function buildRoom(T, name) {
  const SIZE = 2048, PAD = 3, parts = {}, charts = [], pipes = [];
  const V = (x, y, z) => new T.Vector3(x, y, z);
  let seed = 4711; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /* ---------- surfaces. Each is also a rectangle in the lightmap: s, t are its own coordinates in metres ---------- */
  const add = (mat, tris, w, h, d) => { // tris: [position, normal, texture uv, s, t], three per triangle
    const p = parts[mat] ??= { pos: [], nor: [], uv: [], uv2: [] }, from = p.pos.length / 3, st = [];
    for (const [q, n, u, s, t] of tris) { p.pos.push(q.x, q.y, q.z); p.nor.push(n.x, n.y, n.z); p.uv.push(u[0], u[1]); p.uv2.push(0, 0); st.push([s, t]); }
    charts.push({ p, from, st, w, h, d });
  };
  const flatUV = (q, n) => Math.abs(n.y) > .7 ? [q.x, q.z] : Math.abs(n.x) > .7 ? [q.z, q.y] : [q.x, q.y]; // textures are laid in metres, straight off the position
  const quad = (mat, o, a, b, d = 1) => { // corner and two sides; faces a x b
    const n = a.clone().cross(b).normalize(), w = a.length(), h = b.length(), c = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    add(mat, c.map(([i, j]) => { const q = o.clone().addScaledVector(a, i).addScaledVector(b, j); return [q, n, flatUV(q, n), i * w, j * h]; }), w, h, d);
  };
  const floor = (mat, x0, x1, z0, z1, y, d) => quad(mat, V(x0, y, z1), V(x1 - x0, 0, 0), V(0, 0, z0 - z1), d);
  const ceiling = (mat, x0, x1, z0, z1, y, d) => quad(mat, V(x0, y, z0), V(x1 - x0, 0, 0), V(0, 0, z1 - z0), d);
  const side = (mat, x0, z0, x1, z1, y0, y1, d) => quad(mat, V(x0, y0, z0), V(x1 - x0, 0, z1 - z0), V(0, y1 - y0, 0), d); // seen from the right of x0,z0 -> x1,z1 turned: faces (-dz, dx)
  const block = (mat, x0, x1, z0, z1, y0, y1, d) => { side(mat, x0, z1, x1, z1, y0, y1, d); side(mat, x1, z0, x0, z0, y0, y1, d); side(mat, x1, z1, x1, z0, y0, y1, d); side(mat, x0, z0, x0, z1, y0, y1, d); };
  const grid = (mat, f, nu, nv, w, h, { d = 1, flip = false, uv } = {}) => { // a curved sheet f(u, v), smooth
    const P = [], N = [], e = 1e-3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, du = f(Math.min(1, u + e), v).sub(f(Math.max(0, u - e), v)), dv = f(u, Math.min(1, v + e)).sub(f(u, Math.max(0, v - e))); P.push(f(u, v)); N.push(du.cross(dv).normalize().multiplyScalar(flip ? -1 : 1)); }
    const t = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; if (flip) c.reverse(); for (const [a, b] of c) { const k = a * (nv + 1) + b, s = a / nu * w, r = b / nv * h; t.push([P[k], N[k], uv ? uv(s, r) : [s, r], s, r]); } }
    add(mat, t, w, h, d);
  };
  const whole = l => Math.max(.15, Math.round(l / .15) * .15); // round lengths up to full tiles
  const drum = (mat, r, y0, y1, x = 0, z = 0, d = 1, n = 40) => { const w = whole(TAU * r); grid(mat, (u, v) => V(x + r * Math.sin(u * TAU), y0 + (y1 - y0) * v, z + r * Math.cos(u * TAU)), n, 1, w, y1 - y0, { d }); };
  const disc = (mat, r, y, x = 0, z = 0, d = 1, n = 64) => { const up = V(0, 1, 0), t = [], p = i => V(x + r * Math.sin(i / n * TAU), y, z + r * Math.cos(i / n * TAU)); for (let i = 0; i < n; i++) for (const q of [V(x, y, z), p(i), p(i + 1)]) t.push([q, up, [q.x, q.z], q.x - x + r, q.z - z + r]); add(mat, t, 2 * r, 2 * r, d); };
  const torus = (mat, r, t, at, d = .6, n = 48, m = 10) => grid(mat, (u, v) => at((r + t * Math.cos(v * TAU)) * Math.cos(u * TAU), (r + t * Math.cos(v * TAU)) * Math.sin(u * TAU), t * Math.sin(v * TAU)), n, m, whole(TAU * r), TAU * t, { d });
  const rod = (mat, a, b, r = .06, d = .6) => { const D = b.clone().sub(a), l = D.length(); D.normalize(); const s = V(0, 1, 0).cross(D); if (s.length() < .1) s.set(1, 0, 0); s.normalize(); const q = D.clone().cross(s); grid(mat, (u, v) => a.clone().addScaledVector(D, v * l).addScaledVector(s, r * Math.cos(u * TAU)).addScaledVector(q, r * Math.sin(u * TAU)), 12, 1, whole(TAU * r), l, { d }); };
  const table = (h = .78) => { disc('top', .42, h - .021, 0, 0, .3, 40); quad('top', V(-.3, h - .072, -.3), V(.6, 0, 0), V(0, 0, .6), .3); drum('top', .42, h - .072, h - .021, 0, 0, .3); drum('leg', .2, .06, h - .07, 0, 0, 2); disc('leg', .3, .06, 0, 0, 2); drum('leg', .3, 0, .06, 0, 0, 2); };
  let info;

  if (name === 'poolrooms') {
    const HALL = 8, POOL = 6, H = 6, LOW = 4.9, FAR = 20.3, DEEP = -1.5, SHALLOW = -.4;
    const spin = [[1, 0, 0, 1], [-1, 0, 0, -1], [0, -1, 1, 0], [0, 1, -1, 0]]; // the four sides, by quarter turns
    // the pool: walls, floor, the round island, the walkway across and steps down
    const y0 = DEEP; floor('wet', -POOL, POOL, -POOL, POOL, DEEP, .8);
    side('wet', -POOL, -POOL, POOL, -POOL, y0, 0); side('wet', POOL, POOL, -POOL, POOL, y0, 0);
    for (const s of [-1, 1]) for (const [a, b] of [[-POOL, -.75], [.75, POOL]]) s < 0 ? side('wet', -POOL, b, -POOL, a, y0, 0) : side('wet', POOL, a, POOL, b, y0, 0);
    drum('wet', 2.2, DEEP, 0, 0, 0, 1, 72); disc('tile', 2.2, 0, 0, 0, 2, 96);
    for (const s of [-1, 1]) { const a = s < 0 ? -POOL : 2.06, b = s < 0 ? -2.06 : POOL; floor('tile', a, b, -.75, .75, .001, 1.4); side('wet', a, .75, b, .75, y0, 0); side('wet', b, -.75, a, -.75, y0, 0); }
    for (let k = 0; k < 4; k++) { const x = -POOL + .38 * (4 - k), y = -.3 * (4 - k); floor('wet', x - .38, x, 2.2, 4.6, y); side('wet', x, 4.6, x, 2.2, k ? y - .3 : DEEP, y); for (const [a, b, z] of [[x - .38, x, 4.6], [x, x - .38, 2.2]]) side('wet', a, z, b, z, DEEP, y, .6); }
    // decks and the rounded edge
    for (const s of [-1, 1]) { floor('tile', s < 0 ? -HALL : POOL, s < 0 ? -POOL : HALL, -HALL, HALL, 0); floor('tile', -POOL, POOL, s < 0 ? -HALL : POOL, s < 0 ? -POOL : HALL, 0); }
    for (const s of [-1, 1]) { rod('tile', V(-POOL, -.04, s * POOL), V(POOL, -.04, s * POOL)); for (const e of [-1, 1]) { rod('tile', V(s * POOL, -.04, e * .75), V(s * POOL, -.04, e * POOL)); rod('tile', V(s * 2.08, -.04, e * .75), V(s * POOL, -.04, e * .75)); } }
    torus('tile', 2.2, .055, (a, b, c) => V(a, -.045 - c, b), .8, 72);
    // ceilings with an open slot, and the well above it
    const rooms = [[-HALL, HALL, -HALL, HALL], [-6, 6, -FAR, -8], [-6, 6, 8, FAR], [-FAR, -8, -6, 6], [8, FAR, -6, 6]];
    const slots = [[-2.2, 2.2, -6.2, 6.2], [-1.3, 1.3, -18.5, -10], [-1.3, 1.3, 10, 18.5], [-18.5, -10, -1.3, 1.3], [10, 18.5, -1.3, 1.3]];
    slots.forEach(([a, b, c, e], i) => {
      const [x0, x1, z0, z1] = rooms[i], h = i ? LOW : H, d = i ? .5 : .8;
      ceiling('plaster', x0, a, z0, z1, h, d); ceiling('plaster', b, x1, z0, z1, h, d); ceiling('plaster', a, b, z0, c, h, d); ceiling('plaster', a, b, e, z1, h, d);
      side('tile', a, c, b, c, h, h + .8, d); side('tile', b, e, a, e, h, h + .8, d); side('tile', a, e, a, c, h, h + .8, d); side('tile', b, c, b, e, h, h + .8, d);
      const nx = Math.round((b - a) / 2), nz = Math.round((e - c) / 2); for (let j = 0; j < nx; j++) for (let k = 0; k < nz; k++) ceiling('sky', a + (b - a) * j / nx, a + (b - a) * (j + 1) / nx, c + (e - c) * k / nz, c + (e - c) * (k + 1) / nz, h + .8, .1);
    });
    // each wall: a grand arch and two portholes; through the arch, a flooded room with round windows
    spin.forEach(([a, b, c, e]) => {
      const W = (x, y, z) => V(a * x + b * z, y, c * x + e * z), n = W(0, 0, 1), shape = new T.Shape([[-8, 0], [8, 0], [8, H], [-8, H]].map(p => new T.Vector2(...p))), hole = new T.Path();
      hole.moveTo(-2, .0005); hole.lineTo(-2, 2.4); hole.absarc(0, 2.4, 2, Math.PI, 0, true); hole.lineTo(2, .0005); hole.closePath(); shape.holes.push(hole);
      for (const x of [-4.6, 4.6]) { const o = new T.Path(); o.absarc(x, 3.4, .78, 0, TAU, true); shape.holes.push(o); }
      const g = new T.ShapeGeometry(shape, 40), p = g.attributes.position, tri = [];
      for (let i = 0; i < g.index.count; i++) { const k = g.index.getX(i), x = p.getX(k), y = p.getY(k); tri.push([W(x, y, -HALL), n, [x, y], x + 8, y]); } add('tile', tri, 16, H, 1);
      const len = 2.4 * 2 + Math.PI * 2, edge = u => { const s = u * len; return s < 2.4 ? [-2, s] : s > len - 2.4 ? [2, len - s] : [-2 * Math.cos((s - 2.4) / 2), 2.4 + 2 * Math.sin((s - 2.4) / 2)]; };
      grid('tile', (u, v) => { const q = edge(u); return W(q[0], q[1], -HALL - .3 * v); }, 60, 1, len, .3, { d: 1.5 });
      const f = floor; for (const [m, x0, x1, z0, z1, y] of [['tile', -2, 2, -8.3, -8, 0]]) quad(m, W(x0, y, z1), W(x1 - x0, 0, 0), W(0, 0, z0 - z1), 1);
      quad('wet', W(2, SHALLOW, -8.3), W(-4, 0, 0), V(0, -SHALLOW, 0), .5);
      for (const x of [-4.6, 4.6]) { grid('tile', (u, v) => W(x + .78 * Math.cos(u * TAU), 3.4 + .78 * Math.sin(u * TAU), -HALL - .5 * v), 40, 1, whole(TAU * .78), .5, { flip: true }); torus('white', .8, .055, (i, j, k) => W(x + i, 3.4 + j, -HALL + k)); }
      quad('wet', W(-6, SHALLOW, -8), W(12, 0, 0), W(0, 0, -(FAR - 8)), .5);
      quad('tile', W(-6, SHALLOW, -FAR), W(12, 0, 0), V(0, LOW - SHALLOW, 0), .6); quad('tile', W(-6, SHALLOW, -8.3), W(0, 0, -12), V(0, LOW - SHALLOW, 0), .5); quad('tile', W(6, SHALLOW, -FAR), W(0, 0, 12), V(0, LOW - SHALLOW, 0), .5);
      for (const [x, y, r] of [[0, 2.4, 1.35], [-3.9, 2.9, .6], [3.9, 2.9, .6]]) { const t = [], q = i => [r * Math.cos(i / 24 * TAU), r * Math.sin(i / 24 * TAU)]; for (let i = 0; i < 24; i++) for (const [s, u] of [[0, 0], q(i), q(i + 1)]) t.push([W(x + s, y + u, -FAR + .03), n, [s, u], s + r, u + r]); add('sky', t, 2 * r, 2 * r, .1); torus('white', r, .09, (i, j, k) => W(x + i, y + j, -FAR + .04 + k), .4); }
      for (const x of [-3.4, 3.4]) { const q = W(x, 0, -14.3); drum('tile', .28, SHALLOW, LOW, q.x, q.z, .6); }
    });
    for (const [x, z, r] of [[-4.2, -4.2, .32], [-4.2, 4.2, .32], [4.2, 4.2, .32], [4.4, -4.6, .2]]) { drum('wet', r, DEEP, 0, x, z); drum('tile', r, 0, H, x, z); torus('white', r + .02, .05, (a, b, c) => V(x + a, H - .05 - c, z + b)); }
    { // the slide: out of a porthole, round the pole and into the water
      const pts = [[4.6, 3.5, -8.4], [4.6, 3.45, -7.6]]; for (let k = 0; k <= 26; k++) { const a = -Math.PI / 2 + .35 + k * .33; pts.push([4.4 + 1.12 * Math.cos(a), 3.3 - k * .122, -4.6 + 1.12 * Math.sin(a)]); }
      const e = pts[pts.length - 1]; pts.push([e[0] - .55, 0, e[2] + .5]);
      const curve = new T.CatmullRomCurve3(pts.map(p => V(...p))), l = curve.getLength(), Y = V(0, 1, 0), at = (u, v, o = 0) => { const c = curve.getPointAt(u), t = curve.getTangentAt(u), s = t.clone().cross(Y).normalize(), n = s.clone().cross(t), a = Math.PI * (.93 + 1.14 * v), r = .46 + o; return c.addScaledVector(s, Math.cos(a) * r).addScaledVector(n, Math.sin(a) * r + .1); };
      grid('fibre', (u, v) => at(u, v), 130, 14, l, 1.65, { flip: true }); grid('fibre', (u, v) => at(u, v, .02), 130, 14, l, 1.65);
      for (const v of [0, 1]) grid('white', (u, w) => { const c = at(u, v, .01), t = curve.getTangentAt(u), s = t.clone().cross(Y).normalize(), n = s.clone().cross(t); return c.addScaledVector(s, .03 * Math.cos(w * TAU)).addScaledVector(n, .03 * Math.sin(w * TAU)); }, 130, 8, l, .19, { d: .7, flip: true });
      for (let k = 4; k < 26; k += 5) { const p = pts[k + 2]; pipes.push([[[4.4, p[1] - .42, -4.6], [p[0], p[1] - .38, p[2]]], .035]); }
    }
    for (const [x, z, s] of [[-POOL, -3, 1], [POOL, 2.6, -1]]) { // chrome ladders
      for (const o of [-.26, .26]) pipes.push([[[x - s * .5, 0, z + o], [x - s * .48, .7, z + o], [x - s * .2, .95, z + o], [x + s * .1, .7, z + o], [x + s * .12, 0, z + o], [x + s * .12, -1.2, z + o]], .022]);
      for (const y of [-.3, -.6, -.9]) pipes.push([[[x + s * .12, y, z - .26], [x + s * .12, y, z + .26]], .02]);
    }
    table();
    info = { pipes, water: [[-POOL, POOL, -POOL, POOL, -.15], ...rooms.slice(1).map(r => [...r, -.08])],
      albedo: { tile: [.86, .89, .87], wet: [.84, .88, .87], plaster: [.9, .9, .88], fibre: [.95, .6, .16], white: [.88, .89, .89], top: [.85, .88, .86], leg: [.86, .89, .87] },
      emit: { sky: [2.7, 2.95, 3.05] }, sun: { dir: [-.42, 1, .38], power: [11.5, 10.3, 8] }, exposure: .8 };
  } else {
    // Level 0: a 60 cm ceiling grid, thin partitions, and rooms that don't add up
    const H = 2.74, C = 4.8, N = 4, E = (N + .5) * C, open = new Set();
    const near = (x, z) => Math.hypot(x, z) < 9 ? 1.25 : Math.hypot(x, z) < 15 ? .7 : .4;
    const wallX = (x0, x1, z, t = .1) => block('paper', x0, x1, z - t, z + t, 0, H, near((x0 + x1) / 2, z)), wallZ = (x, z0, z1, t = .1) => block('paper', x - t, x + t, z0, z1, 0, H, near(x, (z0 + z1) / 2));
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const a = [(i - .5) * C, (i + .5) * C, (j - .5) * C, (j + .5) * C], d = near(i * C, j * C) * .8; floor('carpet', ...a, 0, d); }
    // round the table by hand, after the famous photo: a wall either side of a wide opening, and more room behind it
    wallX(-7.2, -1.5, -4.2); wallX(.9, 7.2, -4.8); wallZ(-7.2, -4.3, 2.4); wallX(-3.6, 2.4, -10.8); wallZ(2.4, -14.4, -8.4); wallZ(-3.6, -18, -10.7);
    wallZ(5.4, -1.2, 4.8); wallX(-4.8, 1.2, 6); block('paper', -3.9, -3.3, 2.7, 3.3, 0, H, 1.25); block('paper', 3, 3.6, -8.1, -7.5, 0, H, 1); wallX(5.5, 9.6, 4.7);
    for (let i = -N; i < N; i++) for (let j = -N; j <= N; j++) { // the rest is chance
      const x = (i + .5) * C, z = j * C; if (Math.hypot(x, z) > 9.5 && rnd() < .42) wallZ(x, z - C / 2, z + (rnd() < .35 ? .6 : C / 2));
      if (Math.hypot(x, z) > 9.5 && rnd() < .42 && !(Math.abs(z) < 4 && x < -10)) wallX(z - C / 2, z + (rnd() < .35 ? .6 : C / 2), x);
      if (Math.hypot(x, z) > 9 && rnd() < .12) block('paper', x - .3, x + .3, z - 2.7, z - 2.1, 0, H, .5);
    }
    for (const s of [-1, 1]) { s < 0 ? side('paper', -E, -E, E, -E, 0, H, .3) : side('paper', E, E, -E, E, 0, H, .3); s < 0 ? side('paper', -E, E, -E, -E, 0, H, .3) : side('paper', E, -E, E, E, 0, H, .3); }
    // ceiling: every light takes exactly two tiles; a few are dead and one tile is missing
    const G = .6, n = Math.round(E / G), lamp = new Map();
    for (let a = -36; a <= 36; a += 5) for (let b = -36; b <= 36; b += 6) { const i = a + 1, j = b + 1; if (Math.abs(i) < n - 2 && Math.abs(j) < n - 2) { const dead = rnd() < .12 && Math.hypot(i, j) > 9; lamp.set(i + ',' + j, dead ? 'dead' : 'lamp'); } }
    for (let j = -n; j < n; j++) { // strips of tiles between the lights
      let from = -n; const flush = to => { if (to > from) for (let a = from; a < to; a += 8) { const b = Math.min(to, a + 8); ceiling('ceil', a * G, b * G, j * G, (j + 1) * G, H, near((a + b) / 2 * G, j * G) * .55); } };
      for (let i = -n; i < n; i++) { const k = lamp.get(i + ',' + j); if (!k) continue; flush(i); ceiling(k, i * G, (i + 2) * G, j * G, (j + 1) * G, H, .3); from = i + 2; }
      flush(n);
    }
    block('white', 3.2, 3.28, -4.7, -4.692, .3, .42, 1); // a socket nobody uses
    table();
    info = { pipes, water: [], albedo: { paper: [.8, .71, .42], carpet: [.46, .39, .24], ceil: [.8, .77, .64], dead: [.4, .38, .3], white: [.8, .78, .68], top: [.5, .33, .18], leg: [.55, .5, .4] }, emit: { lamp: [17, 16, 12.6] }, sun: null, exposure: 1.25 };
  }

  /* ---------- lightmap layout: pack every surface's rectangle into one square, as large as will fit ---------- */
  for (const c of charts) c.long = c.w < c.h;
  const lay = K => { const l = charts.map(c => { const a = Math.ceil(c.w * c.d * K) + 1 + 2 * PAD, b = Math.ceil(c.h * c.d * K) + 1 + 2 * PAD; return { c, W: c.long ? b : a, H: c.long ? a : b }; }).sort((p, q) => q.H - p.H || q.W - p.W); let x = 0, y = 0, row = 0; for (const r of l) { if (r.W > SIZE) return null; if (x + r.W > SIZE) { x = 0; y += row; row = 0; } if (!row) row = r.H; r.x = x; r.y = y; x += r.W; if (y + r.H > SIZE) return null; } return l; };
  let lo = 1, hi = 200; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; lay(m) ? lo = m : hi = m; }
  lay(lo).forEach(({ c, x, y }, id) => c.st.forEach(([s, t], i) => { const a = (c.long ? t : s) * c.d * lo, b = (c.long ? s : t) * c.d * lo, k = (c.from + i) * 2; c.p.uv2[k] = (x + PAD + .5 + a) / SIZE; c.p.uv2[k + 1] = (y + PAD + .5 + b) / SIZE; c.id = id; }));
  return { parts, info, SIZE, density: lo, charts };
}
if (typeof module !== 'undefined') module.exports = { buildRoom };
