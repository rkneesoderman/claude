// The computer opponent. Self-contained, because it runs inside a Web Worker built from its own source.
function chessEngine() {
  const VAL = [0, 100, 320, 330, 500, 900, 0]; // p n b r q k = 1..6, black negative
  const CODE = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }, NAME = ' pnbrqk';
  const N = [-33, -31, -18, -14, 14, 18, 31, 33], B = [-17, -15, 15, 17], R = [-16, -1, 1, 16], K = [...B, ...R];
  const DIR = [0, 0, N, B, R, K, K];
  const T = s => s.trim().split(/\s+/).map(Number);
  // Square bonuses from White's side, a8 first
  const PST = [0,
    T('0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 25 25 10 5 5 0 0 0 22 22 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -22 -22 10 10 5 0 0 0 0 0 0 0 0'),
    T('-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50'),
    T('-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20'),
    T('0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0'),
    T('-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20'),
    T('-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20')];
  const b = new Int8Array(128), king = [0, 0, 0]; // king[side + 1]
  let side, castle, ep, nodes, stop, tt;
  const to88 = i => (i >> 3) * 16 + (i & 7), to64 = s => (s >> 4) * 8 + (s & 7);
  const LOSE = new Int8Array(128).fill(15); // castling rights kept when a square is touched
  LOSE[0] = 7; LOSE[7] = 11; LOSE[4] = 3; LOSE[112] = 13; LOSE[119] = 14; LOSE[116] = 12;

  function load(s) {
    b.fill(0);
    s.b.forEach((p, i) => { if (p) { const w = p < 'a', c = CODE[p.toLowerCase()]; b[to88(i)] = w ? c : -c; if (c === 6) king[w ? 2 : 0] = to88(i); } });
    side = s.w ? 1 : -1; ep = s.ep < 0 ? -1 : to88(s.ep);
    castle = (s.c.includes('K') ? 1 : 0) | (s.c.includes('Q') ? 2 : 0) | (s.c.includes('k') ? 4 : 0) | (s.c.includes('q') ? 8 : 0);
  }
  function hit(sq, by) {
    for (const d of [15, 17]) { const f = sq + by * d; if (!(f & 0x88) && b[f] === by) return true; }
    for (const d of N) { const f = sq + d; if (!(f & 0x88) && b[f] === by * 2) return true; }
    for (let i = 0; i < 8; i++) {
      const d = K[i]; let f = sq + d, n = 0;
      while (!(f & 0x88)) {
        const p = b[f] * by;
        if (p) { if (p === 5 || p === (i < 4 ? 3 : 4) || (p === 6 && !n)) return true; if (b[f]) break; }
        f += d; n++;
      }
    }
    return false;
  }
  // move = from | to<<7 | promotion<<14 | flag<<17 (1 en passant, 2 castling)
  function gen(caps) {
    const out = [];
    for (let f = 0; f < 120; f++) {
      if (f & 0x88) { f += 7; continue; }
      const p = b[f] * side;
      if (p <= 0) continue;
      if (p === 1) {
        const d = -16 * side, last = side > 0 ? 0 : 7, t = f + d;
        const add = (t, x) => { if (t >> 4 === last) { out.push(f | t << 7 | 5 << 14); if (!caps) out.push(f | t << 7 | 2 << 14, f | t << 7 | 4 << 14, f | t << 7 | 3 << 14); } else out.push(f | t << 7 | x); };
        if (!b[t] && (!caps || t >> 4 === last)) { add(t, 0); if (f >> 4 === (side > 0 ? 6 : 1) && !b[t + d] && !caps) add(t + d, 0); }
        for (const x of [t - 1, t + 1]) if (!(x & 0x88)) { if (b[x] * side < 0) add(x, 0); else if (x === ep) add(x, 1 << 17); }
        continue;
      }
      for (const d of DIR[p]) for (let t = f + d; !(t & 0x88); t += d) {
        const q = b[t] * side;
        if (q > 0) break;
        if (q || !caps) out.push(f | t << 7);
        if (q || p === 2 || p === 6) break;
      }
      if (p === 6 && !caps) {
        const r = side > 0 ? castle : castle >> 2;
        if (r & 1 && !b[f + 1] && !b[f + 2] && !hit(f, -side) && !hit(f + 1, -side)) out.push(f | f + 2 << 7 | 2 << 17);
        if (r & 2 && !b[f - 1] && !b[f - 2] && !b[f - 3] && !hit(f, -side) && !hit(f - 1, -side)) out.push(f | f - 2 << 7 | 2 << 17);
      }
    }
    return out;
  }
  function make(m) { // returns undo record, or null if it leaves the king in check
    const f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, fl = m >> 17, p = b[f];
    const u = [m, b[t], castle, ep, p];
    b[t] = pr ? pr * side : p; b[f] = 0; ep = -1;
    if (fl === 1) b[t + 16 * side] = 0;
    if (fl === 2) { const r = t > f ? t + 1 : t - 2, x = t > f ? t - 1 : t + 1; b[x] = b[r]; b[r] = 0; }
    if (p === 6 * side) king[side + 1] = t;
    if (p === side && Math.abs(t - f) === 32) ep = (t + f) / 2;
    castle &= LOSE[f] & LOSE[t]; side = -side;
    if (hit(king[1 - side], side)) { unmake(u); return null; }
    return u;
  }
  function unmake([m, cap, c, e, p]) {
    const f = m & 127, t = m >> 7 & 127, fl = m >> 17;
    side = -side; b[f] = p; b[t] = cap; castle = c; ep = e;
    if (fl === 1) b[t + 16 * side] = -side;
    if (fl === 2) { const r = t > f ? t + 1 : t - 2, x = t > f ? t - 1 : t + 1; b[r] = b[x]; b[x] = 0; }
    if (p === 6 * side) king[side + 1] = f;
  }
  function evaluate() {
    let s = 0, heavy = 0, bw = 0, bb = 0, mat = 0;
    for (let f = 0; f < 120; f++) {
      if (f & 0x88) { f += 7; continue; }
      const p = b[f];
      if (!p) continue;
      const i = (f >> 4) * 8 + (f & 7);
      if (p > 0) { if (p < 6) { s += VAL[p] + PST[p][i]; mat += VAL[p]; } if (p > 1 && p < 6) heavy += VAL[p]; if (p === 3) bw++; }
      else { if (p > -6) { s -= VAL[-p] + PST[-p][i ^ 56]; mat -= VAL[-p]; } if (p < -1 && p > -6) heavy += VAL[-p]; if (p === -3) bb++; }
    }
    if (bw > 1) s += 30; if (bb > 1) s -= 30;
    const mid = Math.min(1, heavy / 4200), W = king[2], L = king[0];
    const ctr = k => Math.max(Math.abs((k >> 4) - 3.5), Math.abs((k & 7) - 3.5));
    s += mid * (PST[6][to64(W)] - PST[6][to64(L) ^ 56]) + (1 - mid) * 12 * (ctr(L) - ctr(W));
    if (Math.abs(mat) > 350 && heavy < 2000) { // drive the losing king to the edge
      const near = Math.max(Math.abs((W >> 4) - (L >> 4)), Math.abs((W & 7) - (L & 7)));
      s += Math.sign(mat) * (22 * ctr(mat > 0 ? L : W) - 9 * near);
    }
    return side * s;
  }
  const order = (ms, best) => {
    const sc = m => m === best ? 1e6 : (b[m >> 7 & 127] ? 1e4 + Math.abs(b[m >> 7 & 127]) * 100 - Math.abs(b[m & 127]) : 0) + (m >> 14 & 7) * 900;
    return ms.map(m => [sc(m), m]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  };
  const late = () => (++nodes & 1023) === 0 && Date.now() > stop;
  function quiet(a, z) {
    if (late()) throw 0;
    const e = evaluate();
    if (e >= z) return e;
    if (e > a) a = e;
    for (const m of order(gen(true))) {
      const u = make(m);
      if (!u) continue;
      let v; try { v = -quiet(-z, -a); } finally { unmake(u); }
      if (v >= z) return v;
      if (v > a) a = v;
    }
    return a;
  }
  function search(d, a, z, ply) {
    if (late()) throw 0;
    const chk = hit(king[side + 1], -side);
    if (chk && ply < 12) d++;
    if (d <= 0) return quiet(a, z);
    const key = b.join() + side + ',' + castle + ',' + ep, h = d > 1 ? tt.get(key) : null;
    if (h && h[0] >= d && Math.abs(h[1]) < 2e4 && (h[2] === 0 || (h[2] > 0 ? h[1] >= z : h[1] <= a))) return h[1];
    let best = -1e9, bm = 0, any = false; const a0 = a;
    for (const m of order(gen(false), h ? h[3] : 0)) {
      const u = make(m);
      if (!u) continue;
      any = true;
      let v; try { v = -search(d - 1, -z, -a, ply + 1); } finally { unmake(u); }
      if (v > best) { best = v; bm = m; }
      if (v > a) a = v;
      if (a >= z) break;
    }
    if (!any) return chk ? -3e4 + ply : 0;
    if (d > 1) { if (tt.size > 2e5) tt.clear(); tt.set(key, [d, best, best >= z ? 1 : best <= a0 ? -1 : 0, bm]); }
    return best;
  }
  const LEVEL = { easy: { d: 1, noise: 130, ms: 500 }, medium: { d: 3, noise: 30, ms: 1500 }, hard: { d: 20, noise: 0, ms: 1800 } };
  // seen: square strings of earlier positions with the same side to move, to avoid drawing when ahead
  function pick(state, level, seen = []) {
    const L = LEVEL[level] || LEVEL.medium;
    load(state); nodes = 0; tt = new Map(); stop = Date.now() + L.ms;
    let root = [];
    for (const m of gen(false)) { const u = make(m); if (u) { root.push({ m, rep: seen.filter(x => x === b.join()).length, v: 0, n: Math.random() * L.noise }); unmake(u); } }
    root.sort(() => Math.random() - .5);
    let best = root[0], depth = 0;
    try {
      for (let d = 1; d <= L.d; d++) {
        let a = -1e9, top = null;
        for (const r of root) {
          const u = make(r.m); let v;
          try { v = r.rep >= 1 ? 0 : -search(d - 1, -1e9, L.noise ? 1e9 : -a, 1); } finally { unmake(u); }
          r.v = v + (Math.abs(v) < 2e4 ? r.n : 0);
          if (r.v > a) { a = r.v; top = r; }
        }
        best = top; depth = d;
        root = [best, ...root.filter(r => r !== best).sort((x, y) => y.v - x.v)];
        if (a > 2.9e4) break;
      }
    } catch (e) { if (e !== 0) throw e; }
    const m = best.m, pr = m >> 14 & 7;
    return { f: to64(m & 127), t: to64(m >> 7 & 127), pr: pr ? NAME[pr] : '', depth, nodes };
  }
  function perft(state, d) { load(state); const go = d => d ? gen(false).reduce((n, m) => { const u = make(m); if (!u) return n; n += go(d - 1); unmake(u); return n; }, 0) : 1; return go(d); }
  const boardString = s => { load(s); return b.join(); };
  return { pick, perft, boardString };
}
