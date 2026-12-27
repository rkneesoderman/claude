// Runs the kinetic sand away from the page's main thread, and rests when nothing moves.
// Also loadable as a plain script: then self.makeSand() is used directly.
if (!self.SAND_WASM) importScripts('solver/sand.wasm.js');
self.makeSand = function () {
  const e = self.sandExports = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(self.SAND_WASM), c => c.charCodeAt(0)))).exports; let f = 0, last = null, calm = 0, ph = 0;
  return function (m) {
    if (m.material) { e.material(...m.material); e.creep(m.creep, m.ceil ?? 1.4, m.pack ?? 0); e.loosen(m.loosen ?? .05); e.stick(m.still ?? .2); e.pedestal(m.ped, 14); }
    if (m.clear) { e.clear(); last = null; calm = 0; ph = 0; } for (const a of m.add || []) e.add(...a); if (!m.dt) return null;
    const t = m.tool, l = last && t && last.k === t.k ? last : t, n = Math.max(1, Math.ceil(m.dt * m.rate - .01)), dt = m.dt / n, mix = (k, i) => l[k] + (t[k] - l[k]) * i / n, vel = k => Math.max(-60, Math.min(60, (t[k] - l[k]) / m.dt));
    calm = t || m.clear ? 0 : calm + 1; if (calm > 40) { if (calm < 1e8 && e.speed() > .3) calm = 20; else return { idle: 1, dt: m.dt }; }
    if (f++ % 8 === 0 && !m.nosort) e.sortP(); e.damping(m.damp);
    for (let i = 1; i <= n; i++) {
      e.blades(0, 0, 1, 1e9, 1, 0, 0); e.plate(1e9, 0, 0); e.ball(0, 0, 0, 0, 0, 0, 0);
      if (t?.k === 'blade') e.blades(t.n, mix('x', i), t.gap, mix('y', i), t.w, vel('x'), vel('y'));
      if (t?.k === 'plate') { e.plateAt(mix('x', i), mix('z', i)); e.plate(mix('y', i), vel('y'), t.r); }
      if (t?.k === 'ball') e.ball(mix('x', i) + 32, mix('y', i), mix('z', i) + 32, t.r, vel('x'), vel('y'), vel('z'));
      e.step(dt);
    } last = t;
    const p0 = ph; ph = (ph + m.dt / 1.1) % 1; if (ph < p0) e.anchor(1); if (p0 < .5 && ph >= .5) e.anchor(0); // two textures take turns, each renewed while it is invisible
    const nv = e.mesh(m.iso || 1.5, 14.02), ni = e.nIdx(); e.restOf(); const B = e.memory.buffer, F = (p, n) => new Float32Array(B, p, n).slice();
    return { pos: F(e.posP(), nv * 3), nor: F(e.norP(), nv * 3), rest: F(e.restP(), nv * 3), ta: F(e.texAP(), nv * 3), tb: F(e.texBP(), nv * 3), mix: 1 - Math.abs(2 * ph - 1), idx: new Uint32Array(B, e.idxP(), ni).slice(), count: e.count(), speed: e.speed(), dt: m.dt };
  };
};
if (typeof importScripts === 'function') { let run; onmessage = ({ data }) => { try { run ||= self.makeSand(); const r = run(data) || { idle: 1, dt: 0 }; postMessage(r, r.idle ? [] : [r.pos.buffer, r.nor.buffer, r.rest.buffer, r.ta.buffer, r.tb.buffer, r.idx.buffer]); } catch (err) { postMessage({ error: String(err) }); } }; }
