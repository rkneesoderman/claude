// Runs the compiled solver away from the page's main thread.
// Also loadable as a plain script: then self.makeGoo() is used directly.
if (!self.SOLVER_WASM) importScripts('solver/solver.wasm.js');
self.makeGoo = function () {
  const bin = Uint8Array.from(atob(self.SOLVER_WASM), c => c.charCodeAt(0));
  const e = new WebAssembly.Instance(new WebAssembly.Module(bin)).exports;
  let frame = 0, ball = null, plate = 99, iso = .3;
  return function (m) {
    if (m.material) e.material(...m.material);
    if (m.iso) iso = m.iso;
    if (m.clear) { e.clear(); ball = null; }
    for (const a of m.add || []) e.add(...a);
    if (!m.steps) return null;
    const H = 1 / 60, SUB = 6;
    for (let s = 0; s < m.steps; s++) {
      if (frame++ % 8 === 0) e.sortP();
      const dt = H / SUB;
      let b0 = ball, b1 = m.ball; if (!b1) b0 = null; else if (!b0) b0 = b1;
      const k = b1 ? 1 / (H * m.steps) : 0, lim = v => Math.max(-90, Math.min(90, v));
      const vel = b1 ? [0, 1, 2].map(i => lim((b1[i] - b0[i]) * k)) : null;
      for (let q = 0; q < SUB; q++) {
        if (m.plate) { plate += m.plate.v * dt; plate = Math.max(m.plate.min, Math.min(m.plate.max, plate)); e.plate(plate, plate <= m.plate.min || plate >= m.plate.max ? 0 : m.plate.v, m.plate.r); }
        else e.plate(1e9, 0, 0);
        if (b1) { const u = (s * SUB + q + 1) / (m.steps * SUB); e.ball(...[0, 1, 2].map(i => b0[i] + (b1[i] - b0[i]) * u), m.r, ...vel); } else e.ball(0, 0, 0, 0, 0, 0, 0);
        e.step(dt);
      }
    }
    ball = m.ball || null;
    const nv = e.mesh(iso, 14.02), ni = e.nIdx(), B = e.memory.buffer, f = (p, n) => new Float32Array(B, p, n).slice();
    return { pos: f(e.posP(), nv * 3), nor: f(e.norP(), nv * 3), tint: f(e.tintP(), nv), idx: new Uint32Array(B, e.idxP(), ni).slice(), count: e.count(), full: !!e.full(), plate, force: e.plateForce() };
  };
};
if (typeof importScripts === 'function') {
  let run;
  onmessage = ({ data }) => { try { run ||= self.makeGoo(); const r = run(data); if (r) postMessage(r, [r.pos.buffer, r.nor.buffer, r.tint.buffer, r.idx.buffer]); } catch (err) { postMessage({ error: String(err) }); } };
}
