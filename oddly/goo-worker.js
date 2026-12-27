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
    if (m.crack) e.crack();
    if (!m.dt) return null;
    if (frame++ % 8 === 0) e.sortP();
    if (m.flow) { // liquids: one step, or two for thin paint on a slow frame
      const n = m.dt > .02 && m.flow.nu < 100 ? 2 : 1, dt = m.dt / n, b1 = m.ball, b0 = ball || b1, lim = v => Math.max(-70, Math.min(70, v));
      for (let q = 1; q <= n; q++) {
        if (b1) e.ball(...[0, 1, 2].map(i => b0[i] + (b1[i] - b0[i]) * q / n), m.r, ...[0, 1, 2].map(i => lim((b1[i] - b0[i]) / m.dt))); else e.ball(0, 0, 0, 0, 0, 0, 0);
        e.flow(dt, m.flow.nu, 0);
      }
    } else { // things with a shape, under the press
      const n = Math.max(1, Math.ceil(m.dt * 240 - .01)), dt = m.dt / n; e.damping(m.damp);
      for (let q = 0; q < n; q++) { plate = Math.max(m.plate.min, Math.min(m.plate.max, plate + m.plate.v * dt)); e.plate(plate, plate <= m.plate.min || plate >= m.plate.max ? 0 : m.plate.v, m.plate.r); e.step(dt); }
    }
    ball = m.ball || null;
    const nv = e.mesh(iso, 14.02), ni = e.nIdx(), B = e.memory.buffer, f = (p, n) => new Float32Array(B, p, n).slice();
    return { pos: f(e.posP(), nv * 3), nor: f(e.norP(), nv * 3), tint: f(e.tintP(), nv), idx: new Uint32Array(B, e.idxP(), ni).slice(), count: e.count(), full: !!e.full(), plate, force: e.plateForce() / m.dt / 60, dt: m.dt };
  };
};
if (typeof importScripts === 'function') {
  let run;
  onmessage = ({ data }) => { try { run ||= self.makeGoo(); const r = run(data); if (r) postMessage(r, [r.pos.buffer, r.nor.buffer, r.tint.buffer, r.idx.buffer]); } catch (err) { postMessage({ error: String(err) }); } };
}
