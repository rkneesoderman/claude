// Finding a way. A thing to climb is a list of blocks, square to each other: { u, v, a, b, h, slope } is a block 2a long and 2b wide with its middle at (u, v),
// h high there, rising by slope along u. He plans on a 5 cm grid, in the thing's own directions, so he always meets a step straight on.
const CELL = .05, STEP = .045, JUMP = .012;           // STEP: the highest he can bound. A change of more than JUMP between two cells is an edge, not a ramp

export function heightAt(blocks, u, v) {
  let top = 0;
  for (const k of blocks) if (Math.abs(u - k.u) < k.a && Math.abs(v - k.v) < k.b) top = Math.max(top, k.h + (k.slope || 0) * (u - k.u));
  return top;
}

// which ramp is on top there, or -1
function rampAt(blocks, u, v) {
  let top = 0, on = -1;
  blocks.forEach((k, i) => { if (Math.abs(u - k.u) < k.a && Math.abs(v - k.v) < k.b) { const h = k.h + (k.slope || 0) * (u - k.u); if (h > top) { top = h; on = k.slope ? i : -1 } } });
  return on;
}

export function findPath(blocks, from, to) {
  const lo = [Math.min(from[0], to[0]), Math.min(from[1], to[1])], hi = [Math.max(from[0], to[0]), Math.max(from[1], to[1])];
  for (const k of blocks) { lo[0] = Math.min(lo[0], k.u - k.a); lo[1] = Math.min(lo[1], k.v - k.b); hi[0] = Math.max(hi[0], k.u + k.a); hi[1] = Math.max(hi[1], k.v + k.b) }
  const W = Math.ceil((hi[0] - lo[0] + 1.2) / CELL), H = Math.ceil((hi[1] - lo[1] + 1.2) / CELL), n = W * H, U = i => lo[0] - .6 + (i % W + .5) * CELL, V = i => lo[1] - .6 + (Math.floor(i / W) + .5) * CELL;
  const cell = ([u, v]) => Math.floor((u - lo[0] + .6) / CELL) + W * Math.floor((v - lo[1] + .6) / CELL), z = new Float32Array(n), near = new Uint8Array(n), on = new Int8Array(n);
  for (let i = 0; i < n; i++) { z[i] = heightAt(blocks, U(i), V(i)); on[i] = rampAt(blocks, U(i), V(i)) }
  // near: 3 a hand could go over a big drop or hit a wall, 2 a bit further from that, 1 close to a step
  for (let i = 0; i < n; i++) {
    const x = i % W, y = Math.floor(i / W);
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
      const r = Math.hypot(dx, dy); if (!r || r > 3.2 || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue;
      const jump = Math.abs(z[i + dx + dy * W] - z[i]); if (jump > STEP + r * CELL * .12) near[i] = Math.max(near[i], r < 2.3 ? 3 : 2); else if (jump > JUMP + r * CELL * .12) near[i] = Math.max(near[i], 1);
      if (on[i + dx + dy * W] !== on[i]) near[i] = Math.max(near[i], dx ? 1 : 2);      // onto a ramp only over its ends, never its sides
    }
  }
  // the spot he can stand on nearest to where he was sent
  let end = cell(to), a = cell(from), best = 1e9, spot = to;
  if (near[end] === 3 || (near[end] && z[end] > .001)) {
    let found = -1; for (let i = 0; i < n; i++) if (Math.abs(z[i] - z[end]) < .03 && near[i] < 2) { const r = Math.hypot(U(i) - to[0], V(i) - to[1]) + .1 * near[i]; if (r < best && r < .4) { best = r; found = i } }
    if (found < 0) return null; end = found; spot = [U(end), V(end)];
  }
  const edge = (i, dx, dy) => {                       // what it costs to go one cell that way
    const j = i + dx + dy * W, jump = Math.abs(z[j] - z[i]), far = Math.hypot(dx, dy) * CELL; let c = far * (1 + [0, 1.5, 5, 60][near[j]] + (dx && dy && near[j] ? 2 : 0));
    if (on[i] !== on[j] && dy) return Infinity;
    if (jump > JUMP) {
      if (jump > STEP || (dx && dy)) return Infinity;
      const side = dx ? W : 1; for (const s of [-2, -1, 1, 2]) if (Math.abs(z[j + s * side] - z[i + s * side] - z[j] + z[i]) > .004) return Infinity;      // room for both hands
      c += .25;
    }
    return c;
  };
  // A*
  const cost = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), heap = [], guess = i => Math.hypot(U(i) - U(end), V(i) - V(end));
  const put = (f, i) => { let k = heap.push([f, i]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= f) break; heap[k] = heap[p]; k = p } heap[k] = [f, i] };
  const take = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[k] = heap[c]; k = c } heap[k] = last } return top };
  cost[a] = 0; put(guess(a), a);
  while (heap.length) {
    const [f, i] = take(); if (i === end) break; if (f > cost[i] + guess(i) + 1e-6) continue; const x = i % W, y = Math.floor(i / W); if (x < 3 || y < 3 || x > W - 4 || y > H - 4) { if (i !== a) continue }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) { const j = i + dx + dy * W, c = cost[i] + edge(i, dx, dy); if (c < cost[j] - 1e-7) { cost[j] = c; came[j] = i; put(c + guess(j), j) } }
  }
  if (cost[end] === Infinity) return null;
  const way = []; for (let i = end; i >= 0; i = came[i]) way.push(i); way.reverse();
  // straighten it: from each point as far as he can go in one line. Lines over a step go square across it
  const free = (p, q, start) => {
    const far = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.ceil(far / .02)); let old = heightAt(blocks, ...p), ramp = rampAt(blocks, ...p), last = p, crosses = false, brushes = false; const nx = -(q[1] - p[1]) / far, ny = (q[0] - p[0]) / far;
    for (let k = 1; k <= m; k++) {
      const c = [p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m], h = heightAt(blocks, ...c), d = Math.abs(h - old), t = near[cell(c)]; old = h;
      if (d > STEP) return false;
      if (d > .008) { crosses = true; for (const s of [-.1, .1]) if (Math.abs(heightAt(blocks, c[0] + s * nx, c[1] + s * ny) - heightAt(blocks, last[0] + s * nx, last[1] + s * ny) - (heightAt(blocks, ...c) - heightAt(blocks, ...last))) > .006) return false }
      if (rampAt(blocks, ...c) !== ramp) { ramp = rampAt(blocks, ...c); crosses = true }
      last = c; if (t === 1 && k * far / m > .15) brushes = true;
      if (t >= 2 && k * far / m > (start ? .15 : 0) && t > (start ? 2 : 1)) return false;
    }
    return crosses ? Math.min(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) < .1 * far : !brushes;
  };
  const at = i => [U(i), V(i)], out = []; let k = 0, here = from;
  while (k < way.length - 1) {
    let j = way.length - 1; const ok = j => (j === way.length - 1 || !near[way[j]]) && free(here, j === way.length - 1 ? spot : at(way[j]), k === 0);
    while (j > k + 1 && !ok(j)) j--;
    k = j; here = k === way.length - 1 ? spot : at(way[k]); out.push(here);
  }
  if (!out.length) out.push(spot);
  return out.filter((p, i) => i === out.length - 1 || i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > .07);
}

// The way for a box or stairs (square levels on one middle, biggest first): straight at the nearest side with a run-up, over the middle, straight off again
export function squareWay(blocks, A, B) {
  const big = blocks[0].a, top = blocks.at(-1).a, size = p => Math.max(Math.abs(p[0]), Math.abs(p[1])), a = size(A) > big, b = size(B) > big, hold = x => Math.max(-top + .1, Math.min(top - .1, x));
  if (a && b) {                                       // both on the floor: does the straight line cross it?
    let hit = false; for (let i = 0; i <= 40; i++) hit ||= size([A[0] + (B[0] - A[0]) * i / 40, A[1] + (B[1] - A[1]) * i / 40]) < big + .08; if (!hit) return [B];
  }
  const end = b ? B : B.map(hold); if (!a && !b) return size(A) > top && size(B) > top ? [[0, 0], end] : [end];
  const side = p => { const k = Math.abs(p[0]) > Math.abs(p[1]) ? 0 : 1, s = Math.sign(p[k]) || 1, across = hold(p[1 - k]); return d => { const q = [0, 0]; q[k] = s * d; q[1 - k] = across; return q } }, way = [];
  if (a) { const w = side(A), k = Math.abs(A[0]) > Math.abs(A[1]) ? 0 : 1; if (Math.abs(A[1 - k]) > top - .06 || Math.abs(A[k]) > big + .5 || Math.abs(A[k]) < big + .12) way.push(w(big + .27)); way.push(w(Math.max(0, top - .2))) }
  if (b) { const w = side(B); way.push(w(Math.max(0, top - .2)), w(big + .30)) }
  return [...way, end];
}
