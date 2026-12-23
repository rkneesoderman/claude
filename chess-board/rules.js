// Chess rules. Squares are 0..63 from a8 to h1; pieces are 'P','n', etc. (upper case = white).
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const isW = p => p < 'a';
const own = (p, w) => p && isW(p) === w;
const STEP = {
  n: [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],
  b: [[1,1],[1,-1],[-1,1],[-1,-1]],
  r: [[1,0],[-1,0],[0,1],[0,-1]],
};
STEP.q = STEP.k = [...STEP.b, ...STEP.r];

function fromFen(f) {
  const [rows, t, c, e, h] = f.split(' ');
  const b = [];
  for (const ch of rows.replace(/\//g, '')) +ch ? b.push(...Array(+ch).fill('')) : b.push(ch);
  return { b, w: t === 'w', c: c === '-' ? '' : c, ep: e === '-' ? -1 : (8 - e[1]) * 8 + e.charCodeAt(0) - 97, half: +h || 0 };
}

function attacked(b, sq, byW) {
  const r = sq >> 3, c = sq & 7;
  const at = (y, x) => y >= 0 && y < 8 && x >= 0 && x < 8 ? b[y * 8 + x] : '';
  const is = (p, kinds) => own(p, byW) && kinds.includes(p.toLowerCase());
  const pr = byW ? r + 1 : r - 1;
  if (is(at(pr, c - 1), 'p') || is(at(pr, c + 1), 'p')) return true;
  if (STEP.n.some(([y, x]) => is(at(r + y, c + x), 'n'))) return true;
  if (STEP.k.some(([y, x]) => is(at(r + y, c + x), 'k'))) return true;
  for (const [kind, set] of [['bq', STEP.b], ['rq', STEP.r]])
    for (const [dy, dx] of set)
      for (let y = r + dy, x = c + dx; y >= 0 && y < 8 && x >= 0 && x < 8; y += dy, x += dx) {
        const p = b[y * 8 + x];
        if (p) { if (is(p, kind)) return true; break; }
      }
  return false;
}
const inCheck = (s, w = s.w) => attacked(s.b, s.b.indexOf(w ? 'K' : 'k'), !w);

function apply(s, m) {
  const b = s.b.slice(), p = b[m.f], k = p.toLowerCase();
  const take = !!b[m.t] || m.ep;
  b[m.t] = m.pr ? (s.w ? m.pr.toUpperCase() : m.pr) : p;
  b[m.f] = '';
  if (m.ep) b[m.t + (s.w ? 8 : -8)] = '';
  if (m.rook) { b[m.rook[1]] = b[m.rook[0]]; b[m.rook[0]] = ''; }
  let c = s.c;
  if (k === 'k') c = c.replace(s.w ? /[KQ]/g : /[kq]/g, '');
  for (const [sq, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === sq || m.t === sq) c = c.replace(ch, '');
  return { b, w: !s.w, c, ep: k === 'p' && Math.abs(m.f - m.t) === 16 ? (m.f + m.t) / 2 : -1, half: k === 'p' || take ? 0 : s.half + 1 };
}

function legal(s) {
  const out = [];
  const add = m => { if (!inCheck(apply(s, m), s.w)) out.push(m); };
  s.b.forEach((p, f) => {
    if (!own(p, s.w)) return;
    const k = p.toLowerCase(), r = f >> 3, c = f & 7;
    if (k === 'p') {
      const d = s.w ? -1 : 1, last = s.w ? 0 : 7;
      const go = (t, x) => r + d === last ? [...'qrbn'].forEach(pr => add({ f, t, pr })) : add({ f, t, ...x });
      const one = f + d * 8;
      if (!s.b[one]) {
        go(one);
        if (r === (s.w ? 6 : 1) && !s.b[one + d * 8]) go(one + d * 8);
      }
      for (const x of [-1, 1]) if (c + x >= 0 && c + x < 8) {
        const t = one + x;
        if (own(s.b[t], !s.w)) go(t); else if (t === s.ep) go(t, { ep: true });
      }
      return;
    }
    for (const [dy, dx] of STEP[k])
      for (let y = r + dy, x = c + dx; y >= 0 && y < 8 && x >= 0 && x < 8; y += dy, x += dx) {
        const t = y * 8 + x;
        if (!own(s.b[t], s.w)) add({ f, t });
        if (s.b[t] || k === 'n' || k === 'k') break;
      }
    if (k === 'k' && !inCheck(s)) {
      const free = (...q) => q.every(i => !s.b[i]);
      if (s.c.includes(s.w ? 'K' : 'k') && free(f + 1, f + 2) && !attacked(s.b, f + 1, !s.w)) add({ f, t: f + 2, rook: [f + 3, f + 1] });
      if (s.c.includes(s.w ? 'Q' : 'q') && free(f - 1, f - 2, f - 3) && !attacked(s.b, f - 1, !s.w)) add({ f, t: f - 2, rook: [f - 4, f - 1] });
    }
  });
  return out;
}

const posKey = s => {
  const ep = s.ep >= 0 && legal(s).some(m => m.ep) ? s.ep : -1;
  return s.b.map(p => p || '.').join('') + s.w + s.c + ep;
};
// states: every position so far, newest last. Returns { over, text }.
function verdict(states) {
  const s = states[states.length - 1], side = s.w ? 'White' : 'Black';
  if (!legal(s).length) return { over: true, text: inCheck(s) ? `Checkmate. ${s.w ? 'Black' : 'White'} wins` : 'Stalemate. Draw' };
  const men = s.b.map((p, i) => [p.toLowerCase(), ((i >> 3) + i) & 1]).filter(([p]) => p && p !== 'k');
  if (!men.length || (men.length === 1 && 'bn'.includes(men[0][0])) || (men.every(([p, c]) => p === 'b' && c === men[0][1])))
    return { over: true, text: 'Not enough pieces to mate. Draw' };
  if (s.half >= 100) return { over: true, text: 'Fifty moves without progress. Draw' };
  const k = posKey(s);
  if (states.filter(x => posKey(x) === k).length >= 3) return { over: true, text: 'Same position three times. Draw' };
  return { over: false, text: `${side} to move${inCheck(s) ? ', in check' : ''}` };
}
