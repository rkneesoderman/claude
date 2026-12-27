// Reads a standard MIDI file in the page (nothing is uploaded) and picks out a tune the marble can bounce to.
export function parseMidi(buffer) {
  const d = new DataView(buffer); let p = 0; const u8 = () => d.getUint8(p++), u16 = () => (p += 2, d.getUint16(p - 2)), u32 = () => (p += 4, d.getUint32(p - 4)), vl = () => { let v = 0, b, k = 0; do { b = u8(); v = v << 7 | b & 127; } while (b & 128 && ++k < 4); return v; };
  if (d.byteLength < 14 || u32() !== 0x4d546864) throw new Error('not midi'); const hl = u32(); u16(); const tracks = u16(), div = u16(); p = 8 + hl; const notes = [], tempo = [];
  for (let k = 0; k < tracks && p + 8 <= d.byteLength; k++) {
    const id = u32(), len = u32(), end = Math.min(p + len, d.byteLength); if (id !== 0x4d54726b) { p = end; k--; continue; } let t = 0, st = 0; const on = new Map;
    while (p < end) {
      t += vl(); let b = u8(); if (b < 128) { p--; b = st; } else if (b < 0xf0) st = b;
      if (b === 0xff) { const ty = u8(), n = vl(); if (ty === 0x51 && n === 3) tempo.push([t, d.getUint8(p) << 16 | d.getUint16(p + 1)]); p += n; } else if (b === 0xf0 || b === 0xf7) p += vl();
      else { const c = b & 15, h = b >> 4; if (h < 8) break; const x = u8(), y = h === 12 || h === 13 ? 0 : u8(); if (h === 9 || h === 8) { const key = c << 7 | x, o = on.get(key); if (o) { o.e = t; on.delete(key); } if (h === 9 && y && c !== 9) { const q = { s: t, e: t + div / 2, m: x, v: y }; notes.push(q); on.set(key, q); } } }
    } p = end;
  }
  tempo.sort((a, b) => a[0] - b[0]); const map = [[0, 0, 5e5]]; for (const [t, us] of tempo) { const l = map.at(-1); map.push([t, l[1] + (t - l[0]) * l[2] / div / 1e6, us]); }
  const sec = div & 0x8000 ? t => t / ((256 - (div >> 8)) * (div & 255)) : t => { let i = map.length - 1; while (i && map[i][0] > t) i--; return map[i][1] + (t - map[i][0]) * map[i][2] / div / 1e6; };
  return notes.map(n => ({ t: sec(n.s), d: Math.max(.05, sec(n.e) - sec(n.s)), m: n.m, v: n.v / 127 })).sort((a, b) => a.t - b.t || b.m - a.m);
}
// the highest voice becomes the marble's bounces; everything else plays along underneath
export function arrange(notes, most = 420) {
  const f = m => 440 * 2 ** ((m - 69) / 12), lead = [], rest = []; if (!notes.length) throw new Error('no notes'); const t0 = notes[0].t; let i = 0, top = null;
  while (i < notes.length && lead.length < most) {
    const s = notes[i].t, g = []; while (i < notes.length && notes[i].t < s + .03) g.push(notes[i++]); g.sort((a, b) => b.m - a.m); const h = g[0], held = top && top.t + Math.min(top.d, 1.5) > s + .04 && top.m > h.m + 4, soon = top && s - top.t < .125;
    let k = 0; if (!held && !soon) { lead.push({ t: s - t0, f: [f(h.m)], d: h.d }); top = h; k = 1; } const o = g.slice(k).filter((n, j, a) => a.findIndex(q => q.m === n.m) === j).slice(0, 5); if (o.length) rest.push({ t: s - t0, f: o.map(n => f(n.m)) });
  }
  const last = lead.at(-1), end = last.t + Math.min(2, last.d) + .3; return { a: { notes: lead, end }, b: { notes: rest.filter(n => n.t < end), end } };
}
