// Piece drawing. Every piece is an SVG in a 100x100 box, standing on y=90.
const SHAPE = {
  p: 'M50 20A13 13 0 0 1 59 42.5L66 47Q67 52 59 52Q60 68 71 76Q76 80 76 90H24Q24 80 29 76Q40 68 41 52Q33 52 34 47L41 42.5A13 13 0 0 1 50 20Z',
  r: 'M26 16H37V24H44.5V16H55.5V24H63V16H74V34L66 41Q66 62 70 74Q78 78 78 90H22Q22 78 30 74Q34 62 34 41L26 34Z',
  n: 'M44 11L51 20Q77 25 78 58Q78 70 80 90H27Q27 73 41 61Q48 54 47 48Q40 54 33 54Q30 62 24 62Q14 60 15 52Q22 41 26 32Q30 24 39 20Z',
  b: 'M50 7A5.5 5.5 0 0 1 53.8 16.6Q67 28 66 40Q65 48 59 52L64 56Q64 60 58 60Q59 70 70 76Q77 80 77 90H23Q23 80 30 76Q41 70 42 60Q36 60 36 56L41 52Q35 48 34 40Q33 28 46.2 16.6A5.5 5.5 0 0 1 50 7Z',
  q: 'M46 17A6 6 0 1 1 54 17L57 34L65 21A5.5 5.5 0 1 1 73.5 23L71 39L80 32A5.5 5.5 0 1 1 86 37L72 61Q69 70 75 77Q80 82 80 90H20Q20 82 25 77Q31 70 28 61L14 37A5.5 5.5 0 1 1 20 32L29 39L26.5 23A5.5 5.5 0 1 1 35 21L43 34Z',
  k: 'M46 5H54V12H61V19H54V27Q59 27 61 31Q74 24 82 34Q88 46 72 62Q69 68 74 77Q80 82 80 90H20Q20 82 26 77Q31 68 28 62Q12 46 18 34Q26 24 39 31Q41 27 46 27V19H39V12H46Z',
};
const DETAIL = {
  p: 'M30 77H70', r: 'M35 41H65M31 74H69', n: 'M56 29Q69 40 69 80M36 33V34M21 54L23 53',
  b: 'M50 26V42M42 34H58M31 77H69', q: 'M29 61Q50 55 71 61M27 77H73', k: 'M50 37V57M29 63Q50 57 71 63M27 77H73',
};
const GEO = {
  p: 'M50 38A18 18 0 0 1 60 71V72H76V90H24V72H40V71A18 18 0 0 1 50 38Z', r: 'M24 22H42V36H58V22H76V90H24Z',
  n: 'M34 12L76 34V90H36V58L16 62V42Z', b: 'M50 10L80 90H20Z', q: 'M50 8L62 34L88 26L74 66V90H26V66L12 26L38 34Z',
  k: 'M40 8H60V26H78V46H60V62H80V90H20V62H40V46H22V26H40Z',
};
// The cut set, as lists of corners
const CUT = {
  p: [50,20,62,28,64,38,57,46,66,52,59,56,62,70,75,79,77,90,23,90,25,79,38,70,41,56,34,52,43,46,36,38,38,28],
  r: [24,16,37,16,38,25,45,25,45,16,55,16,55,25,62,25,63,16,76,16,74,35,65,43,68,72,79,80,79,90,21,90,21,80,32,72,35,43,26,35],
  n: [43,10,52,20,66,26,76,42,79,66,80,90,26,90,30,74,46,56,45,49,34,54,28,62,17,60,14,51,25,33,36,20],
  b: [50,6,58,18,67,34,64,46,57,53,64,59,58,63,62,72,76,80,77,90,23,90,24,80,38,72,42,63,36,59,43,53,36,46,33,34,42,18],
  q: [50,8,59,34,70,12,73,38,88,24,74,60,70,68,78,80,80,90,20,90,22,80,30,68,26,60,12,24,27,38,30,12,41,34],
  k: [45,4,55,4,55,12,63,12,63,20,55,20,55,30,74,30,84,42,72,62,70,70,78,80,80,90,20,90,22,80,30,70,28,62,16,42,26,30,45,30,45,20,37,20,37,12,45,12],
};
const corners = k => CUT[k].reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []);
const PIX = {
  p: ['','','','....XXXX','....XXXX','....XXXX','.....XX','...XXXXXX','.....XX','....XXXX','...XXXXXX','..XXXXXXXX'],
  r: ['','','..XX.XX.XX','..XX.XX.XX','..XXXXXXXX','...XXXXXX','....XXXX','....XXXX','....XXXX','...XXXXXX','..XXXXXXXX','..XXXXXXXX'],
  n: ['','....X.X','....XXXX','...XX.XXX','..XXXXXXXX','.XXXXXXXXX','.XX..XXXXX','....XXXXXX','...XXXXXX','...XXXXXXX','..XXXXXXXX','..XXXXXXXX'],
  b: ['','.....XX','....XXXX','...XXX.XX','...XX.XXX','...XXXXXX','....XXXX','.....XX','....XXXX','....XXXX','...XXXXXX','..XXXXXXXX'],
  q: ['.....XX','X....XX....X','XX...XX...XX','XX..XXXX..XX','XXX.XXXX.XXX','.XXXXXXXXXX','.XXXXXXXXXX','..XXXXXXXX','...XXXXXX','....XXXX','..XXXXXXXX','..XXXXXXXX'],
  k: ['.....XX','...XXXXXX','.....XX','..XXXXXXXX','.XXXX..XXXX','.XXXXXXXXXX','.XXXXXXXXXX','..XXXXXXXX','...XXXXXX','...XXXXXX','..XXXXXXXX','..XXXXXXXX'],
};
const pixPath = k => PIX[k].map((row, y) => [...row].map((c, x) => c === 'X' ? `M${2 + x * 8} ${y * 7.6}h8v7.6h-8z` : '').join('')).join('');
const TOKEN = {
  disc: 'M50 8A42 42 0 1 1 49.9 8Z', let: 'M50 8A42 42 0 1 1 49.9 8Z', shogi: 'M50 6L78 20L88 92H12L22 20Z',
  shield: 'M12 12Q32 14 50 7Q68 14 88 12V48Q86 78 50 95Q14 78 12 48Z', tile: 'M20 9H80Q91 9 91 20V80Q91 91 80 91H20Q9 91 9 80V20Q9 9 20 9Z',
};
const NAMES = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };

// Evenly spaced points along an outline; the soft and jelly sets are made from these.
// Their queen has a shallower crown, so the points don't turn into fingers when they bend.
const SOFTQ = 'M45 21A7 7 0 1 1 55 21L59 32L64 25A6.5 6.5 0 1 1 74 27L74 38L78 35A6.5 6.5 0 1 1 86 41L74 61Q70 69 76 77Q81 82 81 90H19Q19 82 24 77Q30 69 26 61L14 41A6.5 6.5 0 1 1 22 35L26 38L26 27A6.5 6.5 0 1 1 36 25L41 32Z';
const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
const memo = {};
function points(k, n) {
  return memo[k + n] ??= (() => {
    probe.setAttribute('d', k === 'q' ? SOFTQ : SHAPE[k]);
    const L = probe.getTotalLength();
    return Array.from({ length: n }, (_, i) => { const p = probe.getPointAtLength(L * i / n); return [p.x, p.y]; });
  })();
}
const f1 = x => x.toFixed(1);
function smooth(pts) {
  const mid = (a, b) => f1((a[0] + b[0]) / 2) + ' ' + f1((a[1] + b[1]) / 2);
  return 'M' + mid(pts[pts.length - 1], pts[0]) + pts.map((p, i) => `Q${f1(p[0])} ${f1(p[1])} ${mid(p, pts[(i + 1) % pts.length])}`).join('') + 'Z';
}
const poly = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';

const outline = (set, k) => set === 'geo' ? GEO[k] : set === 'pix' ? pixPath(k) : set === 'cut' ? poly(corners(k)) : set === 'soft' ? smooth(points(k, 44)) : SHAPE[k];

function drawPiece(p, s) {
  const white = p < 'a', k = p.toLowerCase(), c = white ? s.w : s.b, o = white ? s.b : s.w;
  if (s.set === 'jelly') return jellySvg(k, c, white);
  const P = (d, a) => `<path d="${d}" ${a}/>`;
  const over = (d, id, x = '') => P(d, `fill="url(#${id})" ${x}`);
  let d = outline(s.set, k), extra = '', det = '';
  if (TOKEN[s.set]) {
    d = TOKEN[s.set];
    extra = s.set === 'let'
      ? `<text x="50" y="70" text-anchor="middle" font-family="Gabarito,Arial,sans-serif" font-weight="800" font-size="58" fill="${o}">${k === 'n' ? 'N' : k.toUpperCase()}</text>`
      : `<g transform="translate(50 ${s.set === 'shogi' ? 56 : 50}) scale(${s.set === 'shogi' ? .62 : .66}) translate(-50 -50)">${P(SHAPE[k], `fill="${o}"`)}${P(DETAIL[k], `fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"`)}</g>`;
  } else if (s.set === 'st' || (s.set === 'soft' && s.fin !== 'face')) det = P(DETAIL[k], `fill="none" stroke="${o}" stroke-width="3" stroke-linecap="round"`);
  else if (k === 'n' && s.set === 'cut' && s.fin !== 'gem') det = `<circle cx="37" cy="33" r="3" fill="${o}"/>`;
  const join = 'stroke-linejoin="round"', edge = s.set === 'pix' ? 5 : 2.6;
  const base = P(d, `fill="${c}" stroke="${o}" stroke-width="${edge}" ${join} paint-order="stroke"`);
  const shadow = '<ellipse cx="52" cy="91" rx="33" ry="5" fill="#000" opacity=".22"/>';
  let out;
  switch (s.fin) {
    case 'gloss': out = shadow + base + over(d, 'gl') + over(d, 'sh') + det; break;
    case 'split': out = base + P(d, 'fill="#000" opacity=".2" clip-path="url(#half)"') + det; break;
    case 'double': out = P(d, `fill="${c}" stroke="${o}" stroke-width="9" ${join}`) + P(d, `fill="${c}" stroke="${c}" stroke-width="3.5" ${join}`) + det; break;
    case 'hatch': out = base + over(d, white ? 'hd' : 'hl') + det; break;
    case 'dots': out = base + over(d, white ? 'dd' : 'dl') + det; break;
    case 'wood': out = shadow + base + over(d, white ? 'gd' : 'gw') + over(d, 'sh') + det; break;
    case 'glass': out = shadow + P(d, `fill="${c}" fill-opacity=".72" stroke="${o}" stroke-width="2.6" ${join}`) + over(d, 'gl') + det; break;
    case 'emboss': out = P(d, 'fill="#000" opacity=".35" transform="translate(3 3)"') + P(d, 'fill="#fff" opacity=".7" transform="translate(-2 -2)"') + P(d, `fill="${c}"`) + over(d, 'sh') + det; break;
    case 'sticker': out = P(d, `fill="#000" stroke="#000" stroke-width="11" ${join} opacity=".2" transform="translate(2 3)"`) + P(d, `fill="#fff" stroke="#fff" stroke-width="11" ${join}`) + P(d, `fill="${c}" stroke="${o}" stroke-width="${white ? 2 : 0}" ${join}`) + det; break;
    case 'neon': {
      const line = (w, a) => P(d, `fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${a}" ${join}`);
      out = P(d, `fill="${c}" fill-opacity="${s.set === 'pix' ? 1 : .22}"`) + line(13, .14) + line(8, .22) + (s.set === 'pix' ? '' : line(3.4, 1));
      det = s.set === 'st' ? P(DETAIL[k], `fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"`) : '';
      if (TOKEN[s.set]) extra = `<g transform="translate(17 17) scale(.66)">${P(SHAPE[k], `fill="${c}"`)}</g>`;
      out += det; break;
    }
    case 'gem': {
      if (TOKEN[s.set]) { out = base + P(d, 'fill="#fff" opacity=".3" clip-path="url(#halfl)"') + over(d, 'sh'); break; }
      const v = corners(k);
      out = base + v.map((a, i) => {
        const b = v[(i + 1) % v.length], lit = (a[1] - b[1]) * .6 + (b[0] - a[0]) * .8, m = Math.min(.45, Math.abs(lit) / 26 + (i % 2) * .08);
        return P(`M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}L${f1(50 + (a[0] - 50) * .3)} ${f1(56 + (a[1] - 56) * .55)}Z`, `fill="${lit > 0 ? '#fff' : '#000'}" opacity="${m.toFixed(2)}"`);
      }).join('') + (k === 'n' ? `<circle cx="37" cy="33" r="3" fill="${o}"/>` : ''); break;
    }
    case 'face': {
      const y = { p: 34, r: 52, n: 36, b: 40, q: 50, k: 46 }[k], x = k === 'n' ? 42 : 50, g = { p: 6, n: 7 }[k] || 9;
      const eye = (dx, r) => `<circle cx="${x + dx}" cy="${y}" r="${r}" fill="#fff" stroke="#1a1420" stroke-width="1.6"/><circle cx="${x + dx + 1.4}" cy="${y + 1.6}" r="${r * .5}" fill="#1a1420"/>`;
      out = shadow + base + over(d, 'sh') + eye(-g, g - .4) + eye(g, g - .4) + P(`M${x - g * .8} ${y + g + 4}q${g * .8} ${g * .9} ${g * 1.6} 0`, `fill="none" stroke="${o}" stroke-width="3" stroke-linecap="round"`); break;
    }
    default: out = base + det;
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${out}${extra}</svg>`;
}

/* ---------- Jelly ----------
   Each piece keeps its outline as points. A few springs (lean, squash, ripple)
   bend those points, so the shape itself deforms: the foot sticks, the top lags. */
const N = 56, rest = { lean: 0, sq: 0, rip: 0 };
const bend = (q, j) => {
  const h = Math.max(0, (90 - q[1]) / 82), wide = 1 - j.sq * (1.05 - .55 * h);
  return [50 + (q[0] - 50) * wide + j.lean * 26 * h ** 1.6 + j.rip * 6 * Math.sin(h * 6.3), 90 - (90 - q[1]) * (1 + j.sq) + j.lean * (q[0] - 50) * .16 * h];
};
const GLINT = { p: [40, 32], r: [32, 28], n: [32, 34], b: [41, 34], q: [31, 48], k: [26, 42] };
function jellyPaths(k, j) {
  const pts = points(k, N), cy = 60, at = (x, y) => bend([x, y], j);
  const inner = pts.map(p => bend([50 + (p[0] - 50) * .7, cy + (p[1] - cy) * .76 + 4], j));
  const [gx, gy] = GLINT[k], a = at(gx, gy), b = at(gx - 1.5, gy + 7), c = at(gx + 1, gy + 13);
  const l = at(34, 84), m = at(50, 87), r = at(67, 83);
  const seg = (u, v, w) => `M${f1(u[0])} ${f1(u[1])}Q${f1(v[0])} ${f1(v[1])} ${f1(w[0])} ${f1(w[1])}`;
  const dot = (x, y, R) => { const q = at(x, y); return `M${f1(q[0] - R)} ${f1(q[1])}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0`; };
  return [smooth(pts.map(p => bend(p, j))), smooth(inner), seg(a, b, c), seg(l, m, r), dot(57, 66, 2.6) + dot(48, 73, 1.7) + dot(61, 76, 1.5)];
}
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function jellySvg(k, c, white) {
  const [o, i, g, l, d] = jellyPaths(k, rest), id = white ? 'jw' : 'jb';
  return `<svg viewBox="0 0 100 100" class="jelly" aria-hidden="true">
<ellipse class="puddle" cx="52" cy="90" rx="37" ry="7.5" fill="${mix(c, '#000000', .25)}" opacity=".34"/><ellipse cx="55" cy="91" rx="20" ry="3.4" fill="${mix(c, '#ffffff', .4)}" opacity=".7"/>
<path d="${o}" fill="url(#${id})" stroke="${mix(c, '#4a0010', white ? .28 : .42)}" stroke-width="2.2" stroke-opacity=".75"/>
<path d="${i}" fill="${mix(c, '#ffffff', .42)}" opacity=".42"/>
<path d="${g}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".92"/>
<path d="${l}" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".5"/>
<path d="${d}" fill="#fff" opacity=".5"/></svg>`;
}
const springs = new Map(); // svg element -> state
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let ticking = 0, lastT = 0;
function kick(el, v) { // v: { lean, sq, rip } velocities
  const svg = el?.querySelector('.jelly');
  if (!svg || calm.matches) return;
  let j = springs.get(svg);
  if (!j) springs.set(svg, j = { ...rest, vl: 0, vs: 0, vr: 0, k: el.dataset.p.toLowerCase(), paths: svg.querySelectorAll('path') });
  j.vl += v.lean || 0; j.vs += v.sq || 0; j.vr += v.rip || 0;
  if (!ticking) { lastT = performance.now(); ticking = requestAnimationFrame(tick); }
}
function tick(t) {
  let dt = Math.min(.04, (t - lastT) / 1000); lastT = t;
  const lim = (x, m) => Math.max(-m, Math.min(m, x));
  for (const [svg, j] of springs) {
    if (!svg.isConnected) { springs.delete(svg); continue; }
    for (let n = 0; n < 4; n++) {
      const h = dt / 4;
      j.vl += (-230 * j.lean - 4.2 * j.vl) * h; j.lean = lim(j.lean + j.vl * h, 1.1);
      j.vs += (-330 * j.sq - 5 * j.vs) * h; j.sq = lim(j.sq + j.vs * h, .42);
      j.vr += (-620 * j.rip - 6 * j.vr) * h; j.rip = lim(j.rip + j.vr * h, 1);
    }
    const still = Math.abs(j.lean) + Math.abs(j.sq) + Math.abs(j.rip) < .006 && Math.abs(j.vl) + Math.abs(j.vs) + Math.abs(j.vr) < .1;
    jellyPaths(j.k, still ? rest : j).forEach((d, i) => j.paths[i].setAttribute('d', d));
    if (still) springs.delete(svg);
  }
  ticking = springs.size ? requestAnimationFrame(tick) : 0;
}
