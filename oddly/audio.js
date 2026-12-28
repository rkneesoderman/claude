// All the sound, made by the page itself: no recordings. Struck things are built from the way they really ring
// (a set of modes, each with its own pitch and fade), wet things from bubbles, gritty things from showers of grains.
const SR = 44100, TAU = Math.PI * 2, R = (a = 0, b = 1) => a + Math.random() * (b - a), xr = (a, b) => a * (b / a) ** Math.random(), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const buf = s => new Float32Array(SR * s | 0);
// ---- building blocks ----
function mode(o, at, f, amp, fade, wrap) { // one ringing frequency; fade = seconds to drop by 60 dB
  if (f > 17000 || f < 20) return; const n = o.length, r = Math.exp(-6.9 / (fade * SR)), w = TAU * f / SR, k = 2 * Math.cos(w) * r, r2 = r * r, p = R(-.25, .25); let a = Math.sin(p - w) * amp / r, b = Math.sin(p - 2 * w) * amp / r2, i = at * SR | 0, len = Math.min(fade * 1.15 * SR | 0, wrap ? n : n - i); const at0 = Math.min(24, len);
  for (let j = 0; j < len; j++) { const y = k * a - r2 * b; b = a; a = y; o[wrap ? (i + j) % n : i + j] += j < at0 ? y * j / at0 : y; }
}
function bubble(o, at, f, amp, wrap, up = .12) { // a bubble pinching off: a short sine that slides upwards. Small ones are higher and shorter
  const d = .0433 * f + .0014 * f ** 1.5, n = o.length, i = at * SR | 0, len = Math.min(5.5 / d * SR | 0, wrap ? n : n - i); let ph = 0, e = amp; const k = Math.exp(-d / SR); for (let j = 0; j < len; j++) { ph += TAU * f * (1 + up * d * j / SR) / SR; o[wrap ? (i + j) % n : i + j] += Math.sin(ph) * e * Math.min(1, j / 40); e *= k; }
}
function grain(o, at, f, amp, len, wrap) { // a tiny scrape: a few cycles of rough noise around f
  const n = o.length, i = at * SR | 0, m = Math.min(len * SR | 0, wrap ? n : n - i), w = Math.min(.99, 2 * Math.sin(Math.PI * Math.min(f, 10500) / SR)); let lo = 0, bp = 0; for (let j = 0; j < m; j++) { const x = Math.random() * 2 - 1, hi = x - lo - .5 * bp; bp += w * hi; lo += w * bp; const e = 1 - j / m; o[wrap ? (i + j) % n : i + j] += bp * amp * e * e * Math.min(1, j / 12); }
}
const low = (o, f, times = 1) => { while (times--) { const k = 1 - Math.exp(-TAU * f / SR); let y = 0; for (let i = 0; i < o.length; i++)o[i] = y += k * (o[i] - y); } return o; }, high = (o, f) => { const k = 1 - Math.exp(-TAU * f / SR); let y = 0; for (let i = 0; i < o.length; i++) { y += k * (o[i] - y); o[i] -= y; } return o; };
const mix = (o, b, g = 1, at = 0) => { const s = at * SR | 0, n = Math.min(b.length, o.length - s); for (let i = 0; i < n; i++)o[s + i] += b[i] * g; return o; };
const hush = (len, f0, f1, fade, times = 2) => { // noise whose top end closes as it fades, like a real impact
  const o = buf(len), y = [0, 0, 0]; for (let i = 0; i < o.length; i++) { const t = i / SR, e = Math.exp(-6.9 * t / fade), k = 1 - Math.exp(-TAU * (f1 + (f0 - f1) * Math.exp(-t * 9 / fade)) / SR); let x = (Math.random() * 2 - 1) * e * Math.min(1, i / 30); for (let q = 0; q < times; q++)x = y[q] += k * (x - y[q]); o[i] = x; } return o; };
const boom = (o, f0, f1, fade, amp) => { let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, e = Math.exp(-6.9 * t / fade); if (e < .001) break; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * 26)) / SR; const s = Math.sin(ph); o[i] += (s + .22 * Math.sin(ph * 2) + .1 * Math.sin(ph * 3)) * e * amp * Math.min(1, i / 60); } return o; };
// plates and sheets have dozens of modes that are not in tune with each other
const sheet = (o, at, lo, hi, n, fade, amp, wrap) => { for (let i = 0; i < n; i++) { const f = xr(lo, hi); mode(o, at, f, amp * R(.3, 1) * (lo / f) ** .35, fade * R(.4, 1.2) * (lo / f) ** .55, wrap); } };
const noise = s => { const o = buf(s); for (let i = 0; i < o.length; i++)o[i] = Math.random() * 2 - 1; return o; };
const pinkish = (s, lo, hi) => { const o = low(noise(s), hi), b = low(noise(s), hi * .25); for (let i = 0; i < o.length; i++)o[i] = o[i] * .5 + b[i]; return high(o, lo); };
const wob = (o, rate, depth) => { let a = 1, b = 1, n = 0; for (let i = 0; i < o.length; i++) { if (n-- < 0) { b = R(1 - depth, 1); n = SR / rate * R(.5, 1.5); } a += (b - a) * rate * 5 / SR; o[i] *= a; } return o; };
const loop = o => { const f = SR * .35 | 0, n = o.length - f, q = o.slice(0, n); for (let i = 0; i < f; i++) { const k = i / f; q[i] = o[i] * Math.sqrt(k) + o[n + i] * Math.sqrt(1 - k); } return q; };
const mallet = (f, wood) => { const o = buf(clamp(700 / f, .8, 3)), T = clamp(760 / f, .6, 3); for (const [k, a, t] of [[1, 1, 1], [1.0015, .35, .9], [3.99, .22, .22], [9.4, .09, .07], [2, .05, .5]]) mode(o, 0, f * k, a, T * t); for (const [q, a] of [[420, .16], [1150, .09], [2300, .05]]) mode(o, 0, q * R(.95, 1.05), a * wood, .05); mix(o, hush(.03, 2600, 500, .02), .35 * wood); return o; };
const string = f => { const o = buf(2.4); for (let k = 1; k < 13; k++) { const q = f * k * Math.sqrt(1 + .0004 * k * k), a = Math.abs(Math.sin(k * Math.PI * .13)) / k ** 1.25; mode(o, 0, q, a, 3.2 / (1 + k * .45)); mode(o, 0, q * 1.0012, a * .5, 2.4 / (1 + k * .45)); } mix(o, hush(.05, 700, 200, .04), .4); return o; };
// old game console voices: a buzzy pulse wave and a stepped triangle, built from their harmonics so they never screech
const wave = (f, len, H, env, vib = 0) => { const o = buf(len); for (const [k, a] of H) { if (f * k > 15000) break; let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += TAU * f * k * (1 + vib * Math.min(1, Math.max(0, t - .12) * 6) * Math.sin(TAU * 6 * t)) / SR; o[i] += Math.sin(ph) * a; } } for (let i = 0; i < o.length; i++)o[i] *= env(i / SR); return o; };
const HP = Array.from({ length: 24 }, (_, i) => [i + 1, Math.sin((i + 1) * Math.PI * .25) / (i + 1) * Math.exp(-i * .035)]), HT = [1, 3, 5, 7, 9, 11].map((k, i) => [k, (i % 2 ? -1 : 1) / k ** 1.75]);
const chip = f => wave(f, .62, HP, t => Math.min(1, t * 350) * (.35 + .65 * Math.exp(-t * 14)) * Math.exp(-t * 4.2), .004), tri = f => wave(f, .4, HT, t => Math.min(1, t * 300) * Math.exp(-t * 5));
// a music box heard down a long corridor on a worn tape: dull, slightly out of tune, never quite steady
const box = f => { const o = buf(2.6); for (const [k, a, t] of [[1, 1, 2.4], [1.006, .55, 2], [2.003, .22, 1.1], [5.2, .08, .3]]) mode(o, 0, f * k, a, t); mix(o, hush(.02, 2200, 700, .012), .12); const q = buf(2.5), w = R(0, 6); for (let i = 0; i < q.length; i++) { const t = i / SR, x = i + 60 + 34 * Math.sin(TAU * 1.1 * t + w) + 5 * Math.sin(TAU * 6.3 * t + w), j = x | 0; q[i] = (o[j] || 0) + ((o[j + 1] || 0) - (o[j] || 0)) * (x - j); } return low(q, 2600); };
const pad = f => low(wave(f, 3, [[1, 1], [1.004, .7], [2, .4], [2.007, .25], [3, .14], [4.01, .06]], t => Math.min(1, t * 5) * Math.exp(-t * 1.5)), 900);
const glassy = (f, T) => { const o = buf(T * 1.1); [[1, 1, 1], [2.32, .55, .72], [4.25, .34, .5], [6.63, .2, .33], [9.38, .12, .2]].forEach(([k, a, t]) => { mode(o, 0, f * k, a, T * t); mode(o, 0, f * k * R(1.0018, 1.004), a * .7, T * t * .9); }); mix(o, high(hush(.02, 12000, 5000, .012, 1), 2500), .5); return o; };
// ---- the shelf: name -> [how many takes, recipe] ----
const SHOTS = {
  thud: [4, () => mix(boom(buf(.42), R(135, 165), R(62, 74), .3, .8), hush(.3, 1300, 160, .16), 2.4)],
  soft: [4, () => mix(boom(buf(.3), 120, R(72, 88), .2, .45), hush(.3, 700, 150, .2), 3)],
  slam: [3, () => { const o = boom(buf(1.3), 118, R(38, 45), .95, 1); mix(o, hush(1.1, 2600, 110, .6), 2.6); sheet(o, 0, 130, 1700, 26, .7, .1); for (let i = 0; i < 14; i++)sheet(o, R(.02, .4), 500, 3800, 3, .14, .05); return o; }],
  splat: [5, () => { const o = mix(boom(buf(.7), 190, 78, .16, .55), hush(.35, 3600, 320, .13), 2.2); for (let i = 0; i < 46; i++)bubble(o, .008 + R() ** 2 * .4, xr(260, 2400), R(.05, .22)); return o; }],
  drip: [6, () => { const o = buf(.3); for (let i = 0; i < 3; i++)bubble(o, i * R(.02, .06), xr(480, 1900), R(.3, 1), 0, .16); return mix(o, hush(.03, 4200, 1200, .015), .25); }],
  blub: [6, () => { const o = buf(.4); for (let i = 0; i < 5; i++)bubble(o, R(0, .13), xr(170, 620), R(.4, 1), 0, .1); return mix(o, hush(.2, 900, 240, .12), .9); }],
  squish: [6, () => { const o = low(buf(.34), 2000), n = o.length; for (let i = 0; i < 34; i++)bubble(o, R(.0, .26), xr(230, 1500), R(.08, .4), 0, .08); for (let i = 0; i < 40; i++)grain(o, R(0, .24), xr(350, 1500), R(.04, .16), .018); for (let i = 0; i < n; i++)o[i] *= Math.sin(Math.min(1, i / n * 1.15) * Math.PI) ** .6; return low(o, 3200); }],
  splash: [2, () => { const o = mix(boom(buf(2.8), 95, 36, 1.1, .9), hush(2.6, 5200, 420, 2), 2.6); for (let i = 0; i < 420; i++)bubble(o, .05 + R() ** 1.4 * 2.3, xr(240, 3600), R(.02, .13) * (1 - i / 700)); return o; }],
  clack: [6, () => { const o = buf(.12), f = R(1050, 1180); for (const [k, a, t] of [[1, 1, .055], [1.62, .5, .04], [2.71, .55, .03], [4.9, .3, .018], [7.2, .16, .012]]) mode(o, 0, f * k * R(.98, 1.02), a, t); mode(o, 0, 330, .4, .05); return mix(o, hush(.015, 9000, 2500, .008, 1), .5); }],
  tick: [8, () => { const o = buf(.06), f = R(2700, 3400); for (const [k, a, t] of [[1, 1, .03], [1.9, .6, .02], [3.1, .35, .012]]) mode(o, 0, f * k * R(.96, 1.04), a, t); return mix(o, hush(.006, 11000, 5000, .004, 1), .4); }],
  pop: [8, () => { const o = buf(.16); const f = R(520, 620); mode(o, 0, f, 1, .045); mode(o, 0, f * 1.93, .5, .026); mode(o, 0, f * 3.6, .28, .014); mix(o, hush(.02, 12000, 1500, .009, 1), 1.5); for (let i = 0; i < 9; i++)grain(o, .008 + R() ** 2 * .09, xr(2600, 7000), R(.08, .25), .003); return boom(o, 210, 120, .05, .5); }],
  crunch: [6, () => { const o = buf(.4); for (let i = 0; i < 230; i++)grain(o, R() ** 1.7 * .3, xr(900, 7000), R(.1, .7) * (1 - i / 330), R(.002, .012)); return mix(low(o, 7500), hush(.2, 1200, 200, .13), .9); }],
  grit: [8, () => { const o = buf(.09); for (let i = 0; i < 16; i++)grain(o, R(0, .055), xr(1500, 7500), R(.2, .8), R(.002, .009)); return low(o, 8000); }],
  crack: [6, () => { const o = buf(.22); let t = 0; for (let i = 0; i < 6 && t < .13; i++) { const f = xr(380, 1500), a = R(.3, 1); mode(o, t, f, a, .03); mode(o, t, f * 2.3, a * .5, .018); grain(o, t, 3200, a, .005); t += R(.004, .034); } return mix(o, hush(.06, 2200, 400, .04), .5); }],
  chop: [5, () => { const o = mix(boom(buf(.3), 200, 92, .13, .7), hush(.16, 2400, 260, .08), 2); for (const f of [2350, 3870, 5600]) mode(o, .002, f * R(.98, 1.02), .07, .09); mode(o, 0, 470, .3, .04); return o; }],
  creak: [8, () => { const o = buf(.12); let t = 0, d = R(.005, .011); while (t < .08) { const a = R(.4, 1); mode(o, t, R(620, 760), a, .012); grain(o, t, 1900, a * .5, .004); t += d *= R(.88, 1.1); } return low(o, 3200); }],
  crumple: [6, () => { const o = mix(boom(buf(.95), 130, 62, .2, .5), hush(.4, 1800, 200, .25), 1.5); let t = 0; while (t < .55) { const a = R(.15, 1) * (1 - t); sheet(o, t, xr(170, 900), 4200, 6, R(.05, .28), a * .4); if (R() < .5) grain(o, t, xr(1200, 4500), a * .5, R(.006, .03)); t += R() ** 2 * .06 + .004; } return o; }],
  can: [6, () => { const o = buf(.4); let t = 0; while (t < .2) { const a = R(.2, 1) * (1 - t * 3); sheet(o, t, xr(700, 1900), 7000, 5, R(.02, .1), a * .5); grain(o, t, xr(2500, 6000), a * .4, .006); t += R() ** 2 * .035 + .002; } return o; }],
  scrap: [8, () => { const o = buf(.55); sheet(o, 0, R(420, 900), 6500, 9, R(.18, .45), .5); if (R() < .7) sheet(o, R(.05, .11), 900, 6500, 5, .16, .25); return mix(o, hush(.03, 6000, 1200, .02), .5); }],
  clank: [4, () => { const o = boom(buf(.9), 160, 84, .2, .6); sheet(o, 0, R(190, 260), 3600, 16, .75, .35); return mix(o, hush(.08, 4000, 500, .05), 1); }],
  groan: [5, () => { const o = buf(1.1); let t = 0, d = 1 / R(70, 130); const F = [R(210, 330), R(480, 700), R(1050, 1500)]; while (t < .7) { const a = Math.sin(t / .7 * Math.PI) * R(.5, 1); F.forEach((f, i) => mode(o, t, f, a * [1, .6, .3][i] * .3, .05)); t += d *= R(.965, 1.045); } return low(o, 2600); }],
  tyre: [3, () => { const o = mix(boom(buf(.9), 170, 58, .22, 1), hush(.25, 5000, 350, .1), 2.4), h = pinkish(.8, 1800, 8000); for (let i = 0; i < h.length; i++)h[i] *= Math.exp(-i / SR * 6); return mix(o, h, .8, .02); }],
  tink: [10, () => { const o = buf(.5), f = xr(2300, 5200); for (const [k, a] of [[1, 1], [1.58, .6], [2.31, .5], [3.2, .3]]) mode(o, 0, f * k * R(.96, 1.04), a, R(.12, .4) / k ** .6); return mix(o, high(hush(.006, 14000, 8000, .003, 1), 4000), .5); }],
  shatter: [3, () => { const o = buf(1.7); mix(o, high(hush(.35, 15000, 2600, .16, 1), 900), 1.1); mix(o, hush(.12, 2600, 300, .07), 1.4); for (let i = 0; i < 90; i++) { const t = R() ** 2.1 * 1.15, a = (1 - t * .75) * R(.05, .3), f = xr(1900, 8800); for (const k of [1, 1.6, 2.4]) mode(o, t, f * k * R(.96, 1.04), a / k, R(.04, .3)); } return o; }],
  fizz: [2, () => { const o = mix(buf(1.5), hush(.2, 9000, 1200, .09, 1), 1.4), h = pinkish(1.4, 2600, 9000); for (let i = 0; i < h.length; i++)h[i] *= Math.exp(-i / SR * 3.2) * .5; mix(o, h, 1, .015); for (let i = 0; i < 260; i++)bubble(o, R() ** 1.4 * 1.3, xr(1800, 6500), R(.03, .16)); return o; }],
  valve: [3, () => { const h = pinkish(.4, 700, 5200); for (let i = 0; i < h.length; i++) { const t = i / SR; h[i] *= Math.min(1, t * 60) * Math.exp(-t * 13); } const o = mix(buf(.45), h, 1.4); mode(o, 0, 310, .35, .06); mode(o, .004, 730, .18, .04); return o; }],
  ring: [4, () => glassy(1046, 2.6)], bell: [2, () => { const o = buf(2.2); for (const [k, a, t] of [[1, 1, 2], [1.002, .4, 1.8], [2, .22, 1.2], [3.01, .16, .7], [5.43, .07, .3], [8.2, .03, .14]]) mode(o, 0, 784 * k, a, t); return mix(o, hush(.01, 7000, 3000, .006, 1), .12); }],
  mal0: [2, () => mallet(196, 1)], mal1: [2, () => mallet(392, 1)], mal2: [2, () => mallet(784, .8)], mal3: [2, () => mallet(1568, .6)], bass0: [2, () => string(65.4)], bass1: [2, () => string(130.8)],
  chip0: [1, () => chip(330)], chip1: [1, () => chip(587)], chip2: [1, () => chip(1047)], tri0: [1, () => tri(98)], tri1: [1, () => tri(220)], box0: [3, () => box(330)], box1: [3, () => box(659)], pad0: [2, () => pad(98)], pad1: [2, () => pad(262)]
};
const TUNED = { mallet: [['mal0', 196], ['mal1', 392], ['mal2', 784], ['mal3', 1568]], bass: [['bass0', 65.4], ['bass1', 130.8]], ring: [['ring', 1046]], bell: [['bell', 784]], chip: [['chip0', 330], ['chip1', 587], ['chip2', 1047]], tri: [['tri0', 98], ['tri1', 220]], box: [['box0', 330], ['box1', 659]], pad: [['pad0', 98], ['pad1', 262]] };
// ---- steady beds: seamless loops that follow what is on screen ----
const rain = (o, n, f) => { for (let i = 0; i < n; i++)f(o, R(0, o.length / SR)); return o; };
const BEDS = {
  rumble: () => { const o = loop(low(noise(5), 95, 2)); rain(o, 160, (o, t) => { const a = R(.2, 1) ** 2 * .02; mode(o, t, xr(48, 160), a, .22, 1); grain(o, t, xr(200, 900), a * .35, .03, 1); }); return o; },
  grind: () => { const o = loop(low(noise(4), 240, 2)); for (let i = 0; i < o.length; i++)o[i] *= .4; rain(o, 520, (o, t) => { const a = R(.1, 1) ** 3; mode(o, t, xr(160, 1500), a * .1, R(.02, .12), 1); grain(o, t, xr(500, 3200), a * .16, R(.004, .03), 1); }); return o; },
  tear: () => { const o = buf(3.4); rain(o, 210, (o, t) => { const a = R(.1, 1) ** 2; sheet(o, t, xr(420, 1500), 5200, 3, R(.03, .16), a * .3, 1); grain(o, t, xr(1500, 5000), a * .35, R(.004, .02), 1); }); return o; },
  motor: () => { const o = buf(4), n = o.length; for (const [k, a] of [[1, .5], [2, 1], [3, .35], [4, .55], [6, .3], [8, .16], [12, .1]]) for (let i = 0; i < n; i++)o[i] += Math.sin(TAU * 48 * k * i / SR + .5 * Math.sin(TAU * 5.75 * i / SR) + k) * a * (1 + .25 * Math.sin(TAU * 12 * i / SR + k)); return mix(o, loop(low(noise(4.35), 420, 2)), 5); },
  hum: () => { const o = buf(4), n = o.length; for (const [k, a] of [[1, 1], [2, .6], [3, .3], [4, .22], [5, .1], [7, .07]]) for (let i = 0; i < n; i++)o[i] += Math.sin(TAU * 58 * k * i / SR + .35 * Math.sin(TAU * .75 * i / SR) + k * 2) * a; return mix(o, loop(low(noise(4.35), 260, 2)), 3); },
  squelch: () => { const o = buf(3.6); rain(o, 300, (o, t) => bubble(o, t, xr(170, 1300), R(.1, 1) ** 2, 1, .09)); rain(o, 260, (o, t) => grain(o, t, xr(300, 1100), R(.05, .3), .02, 1)); return low(o, 2800); },
  water: () => { const o = loop(wob(pinkish(4, 350, 6500), 9, .35)); rain(o, 700, (o, t) => bubble(o, t, xr(500, 4200), R(.03, .3) ** 1.3, 1)); return o; },
  foam: () => { const o = loop(wob(pinkish(3.6, 900, 5200), 14, .5)); for (let i = 0; i < o.length; i++)o[i] *= .55; rain(o, 900, (o, t) => bubble(o, t, xr(1100, 5200), R(.03, .2), 1)); return o; },
  leaves: () => { const o = loop(wob(pinkish(4, 900, 4800), 7, .7)); for (let i = 0; i < o.length; i++)o[i] *= .3; rain(o, 900, (o, t) => grain(o, t, xr(1200, 6500), R(.05, 1) ** 2 * .7, R(.004, .03), 1)); return o; },
  air: () => loop(wob(pinkish(5, 120, 750), 2.2, .5)),
  beads: () => { const o = buf(3.4); rain(o, 520, (o, t) => { const f = xr(2100, 5600), a = R(.1, 1) ** 2; mode(o, t, f, a * .5, .022, 1); mode(o, t, f * 1.8, a * .3, .012, 1); }); return o; },
  scrape: () => { const o = loop(wob(pinkish(3.6, 260, 2600), 22, .6)); rain(o, 420, (o, t) => grain(o, t, xr(350, 2400), R(.1, .8), R(.006, .03), 1)); rain(o, 90, (o, t) => bubble(o, t, xr(300, 1600), R(.1, .5), 1)); return low(o, 4200); },
  cream: () => { const o = loop(wob(pinkish(3.4, 220, 1500), 18, .55)); rain(o, 160, (o, t) => mode(o, t, xr(420, 900), R(.03, .18), .014, 1)); return low(o, 2400); },
  sand: () => { const o = buf(3.2); rain(o, 3400, (o, t) => grain(o, t, xr(1100, 7500), R(.05, 1) ** 2, R(.002, .01), 1)); return mix(low(o, 7000), loop(low(noise(3.55), 700, 2)), .7); },
  lights: () => { const o = buf(4), n = o.length; for (const [k, a] of [[1, .8], [2, 1], [3, .3], [4, .5], [6, .3], [8, .2], [12, .12], [16, .07]]) for (let i = 0; i < n; i++)o[i] += Math.sin(TAU * 60 * k * i / SR + k) * a * (1 + .15 * Math.sin(TAU * .5 * i / SR + k)); return mix(o, loop(pinkish(4.35, 1800, 6500)), .8); }, // tired ceiling lights
  vinyl: () => { const o = loop(wob(pinkish(4.35, 300, 4200), 3, .3)); for (let i = 0; i < o.length; i++)o[i] *= .5; rain(o, 90, (o, t) => grain(o, t, xr(1200, 5000), R(.1, 1) ** 2 * 2.4, R(.001, .004), 1)); return o; },
  // glue letting go of film: thousands of tiny snaps over a soft hiss
  peel: () => { const o = loop(wob(pinkish(3.8, 700, 4600), 16, .5)); for (let i = 0; i < o.length; i++)o[i] *= .45; rain(o, 1500, (o, t) => grain(o, t, xr(700, 5200), R(.05, 1) ** 2.2 * .9, R(.001, .006), 1)); return o; },
  // a sharp edge in spinning wood: a hollow rush that comes round with every turn
  carve: () => { const o = loop(pinkish(3.35, 260, 3400)), n = o.length; for (let i = 0; i < n; i++)o[i] *= .55 + .45 * Math.sin(TAU * 10 * i / SR) ** 2; rain(o, 420, (o, t) => { mode(o, t, xr(260, 1100), R(.1, 1) ** 2 * .06, .03, 1); grain(o, t, xr(900, 3800), R(.05, .5), R(.003, .012), 1); }); return o; },
  sing: () => { const o = buf(3), n = o.length; for (const [f, a] of [[880, 1], [882, .7], [2042, .3], [3740, .1]]) for (let i = 0; i < n; i++) { const t = i / SR; o[i] += Math.sin(TAU * Math.round(f * 3) / 3 * t + .8 * Math.sin(TAU * 5 * t)) * a * (1 + .3 * Math.sin(TAU * 11 * t)); } return mix(o, loop(pinkish(3.35, 2500, 7500)), .5); }
};
// which sounds to have ready first for each toy
const FIRST = { goo: 'splat blub drip squish valve thud', soap: 'chop creak thud @cream', coil: 'slam crumple scrap shatter clank @rumble @grind', cloth: 'soft @air', grass: '@leaves grit', dominoes: 'clack mal1 mal2 bell', beads: 'tick mal2 mal3 @beads', press: 'thud splat squish crack crunch valve drip blub splash clank can creak @hum @squelch', jelly: 'splat blub squish @squelch', music: 'mal0 mal1 mal2 mal3 bass0 bass1 chip0 chip1 chip2 tri0 tri1 box0 box1 pad0 pad1 @lights @vinyl', sand: 'soft crunch thud @sand', glass: 'ring tink shatter @sing', shredder: 'slam crumple scrap clank groan tink tyre @grind @tear @motor', wash: '@water @foam @scrape bell', pool: '@water @foam @scrape drip blub soft bell', pop: 'pop thud bell', lathe: '@carve @motor @cream', peel: '@peel tick soft pop bell', wreck: 'thud clack crunch slam creak @rumble bell', zen: '@sand soft mal0 mal1 mal2' };
const bank = {}, beds = {}, last = {}; let ac, out, wet, on = true, busy = 0, ends = [];
const level = (o, want, len) => { // same loudness for every take, measured where it is loudest
  let m = 0, pk = 0, s = 0; const w = len * SR | 0; for (let i = 0; i < o.length; i++) { s += o[i] * o[i]; if (i >= w) s -= o[i - w] ** 2; m = Math.max(m, s); pk = Math.max(pk, Math.abs(o[i])); } const g = Math.min(want / Math.sqrt(m / w + 1e-12), 1.6 / pk); for (let i = 0; i < o.length; i++) { const x = o[i] * g; o[i] = Math.abs(x) > .7 ? Math.sign(x) * (.7 + .3 * Math.tanh((Math.abs(x) - .7) / .3)) : x; } return o; };
const tail = o => { const n = Math.min(o.length, SR * .02 | 0); for (let i = 0; i < n; i++)o[o.length - 1 - i] *= i / n; return o; };
const take = (name, i) => (bank[name] ||= [])[i] ||= { d: tail(level(SHOTS[name][1](), .3, .04)) }, bed = name => beds[name] ||= { d: level(BEDS[name](), .2, 1) };
const ready = q => { if (!q.b) { q.b = ac.createBuffer(1, q.d.length, SR); q.b.copyToChannel(q.d, 0); q.d = null; } return q.b; };
// build the current toy's sounds ahead of time: in a worker, or in idle moments where workers are not allowed
let helper = null, dead = false; const jobs = [], asked = new Set, off = () => { dead = true; helper = null; asked.clear(); }, SLOW = { splash: 1, shatter: 1, fizz: 1, slam: 1 };
function plan(list) {
  if (!helper && !dead) try { helper = new Worker(new URL('./audio-worker.js', import.meta.url), { type: 'module' }); helper.onerror = () => { off(); plan(list); }; helper.onmessage = e => { const [k, n, i, d] = e.data; if (k) beds[n] ||= { d }; else (bank[n] ||= [])[i] ||= { d }; }; } catch { off(); }
  const add = []; for (const w of list) { const k = w[0] === '@' ? 1 : 0, n = k ? w.slice(1) : w; for (let i = 0; i < (k ? 1 : SHOTS[n][0]); i++) { const key = w + i; if ((k ? beds[n] : bank[n]?.[i]) || asked.has(key)) continue; asked.add(key); add.push([k, n, i]); } }
  if (helper) add.forEach(q => helper.postMessage(q)); else { jobs.unshift(...add); if (!busy && jobs.length) { busy = 1; idle(); } }
}
const idle = () => { const f = d => { const t = performance.now(); do { const q = jobs.shift(); if (q) q[0] ? bed(q[1]) : take(q[1], q[2]); } while (jobs.length && performance.now() - t < 5 && (!d || d.timeRemaining() > 6)); jobs.length ? setTimeout(idle, 12) : busy = 0; }; window.requestIdleCallback ? requestIdleCallback(f, { timeout: 120 }) : setTimeout(f, 20); };
// evens the toys out, so switching between them never makes you reach for the volume
const TRIM = { lathe: .48, zen: .62, wreck: 1.5, shredder: .6, wash: .78, pool: 1.6, cloth: 2.3, beads: 2, glass: 1.4, jelly: 1.45, pop: 1.35, coil: .95, soap: .72, dominoes: .85 }; let trim = 1;
// a sound that fails must never take a toy down with it
let told = false; const safe = f => function (...a) { try { return f.apply(this, a); } catch (e) { if (!told) { told = true; console.warn('Sound problem:', e); } } };
const live = () => ac && on && ac.state === 'running';
export const sound = {
  get on() { return on; }, names: { SHOTS, BEDS, take, bed },
  set(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? trim : 0, ac.currentTime, .03); },
  hush(v) { if (ac) out.gain.setTargetAtTime(!v && on ? trim : 0, ac.currentTime, .04); },
  prepare(toy) { trim = TRIM[toy] || 1; if (ac && on) out.gain.setTargetAtTime(trim, ac.currentTime, .05); plan((FIRST[toy] || '').split(' ').filter(Boolean)); },
  unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhones: play even with the ring switch off
    ac = new C(); document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume()); out = ac.createGain(); out.gain.value = on ? trim : 0;
    const hp = ac.createBiquadFilter(), sh = ac.createBiquadFilter(), comp = ac.createDynamicsCompressor(), lim = ac.createWaveShaper(); hp.type = 'highpass'; hp.frequency.value = 32; sh.type = 'highshelf'; sh.frequency.value = 7000; sh.gain.value = -2; Object.entries({ threshold: -17, knee: 14, ratio: 3, attack: .006, release: .18 }).forEach(([k, v]) => comp[k].value = v); // glue, then a soft ceiling so nothing ever crackles
    const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); } lim.curve = c; out.connect(hp).connect(sh).connect(comp).connect(lim).connect(ac.destination);
    // a real sounding room: early reflections, then a tail that gets darker as it fades, different in each ear
    wet = ac.createGain(); const SR = ac.sampleRate, T = 1.7, ir = ac.createBuffer(2, SR * T | 0, SR); // the echo has to match the sound card's own rate, often 48000, or the browser refuses it
    for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); let y = 0; for (let i = 0; i < q.length; i++) { const t = i / SR, a = 1 - Math.exp(-TAU * (700 + 6500 * Math.exp(-t * 4.5)) / SR); y += a * (Math.random() * 2 - 1 - y); q[i] = t < .011 ? 0 : y * Math.exp(-t * 4.3) * Math.min(1, (t - .011) * 45); } for (const t of [.009, .014, .019, .027, .036, .048]) q[(t + R(0, .004)) * SR | 0] += R(.5, 1) * (R() < .5 ? -1 : 1) * (1 - t * 10); high(q, 180); }
    const cv = ac.createConvolver(), g = ac.createGain(); cv.buffer = ir; g.gain.value = .75; wet.connect(cv).connect(g).connect(out);
  },
  // gain is loudness, rate is pitch and size together (bigger things are lower and longer), cut dulls it, pan is -1 left to 1 right
  play(name, { gain = .4, rate = 1, delay = 0, pan = R(-.12, .12), room = .16, cut = 0, vary = .04, take: k } = {}) {
    if (!live() || gain < .004) return; const t = ac.currentTime, n = SHOTS[name][0]; ends = ends.filter(e => e > t); if (ends.length > 44 && gain < .3 || ends.length > 70) return; if (!delay && t - (last[name] ?? -1) < .009) return; if (!delay) last[name] = t;
    let i = k ?? Math.random() * n | 0; const have = bank[name]; if (have && !have[i]) { const q = Object.keys(have); i = +q[Math.random() * q.length | 0]; } // use a take that is already made rather than wait
    if (!have && helper && SLOW[name]) return plan([name]);
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner?.(); s.buffer = ready(take(name, i)); s.playbackRate.value = clamp(rate * (1 + R(-vary, vary)), .2, 5); g.gain.value = gain; let node = s; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = cut; node = node.connect(f); } node = node.connect(g); if (p) { p.pan.value = clamp(pan, -1, 1); node = node.connect(p); } node.connect(out); if (room) { const r = ac.createGain(); r.gain.value = room; node.connect(r).connect(wet); }
    s.start(t + delay); ends.push(t + delay + Math.min(1, s.buffer.duration / s.playbackRate.value)); s.onended = () => node.disconnect();
  },
  // a tuned sound at a given pitch: mallet, bass, ring or bell
  note(kind, f, o = {}) { const [n, b] = TUNED[kind].reduce((a, q) => Math.abs(Math.log(f / q[1])) < Math.abs(Math.log(f / a[1])) ? q : a); this.play(n, { room: .35, vary: 0, ...o, rate: f / b }); },
  // several of one sound in a loose cluster
  spray(name, n, spread, o = {}) { for (let i = 0; i < n; i++)this.play(name, { ...o, delay: (o.delay || 0) + R() ** 1.5 * spread, gain: (o.gain ?? .3) * R(.35, 1), rate: (o.rate || 1) * R(.75, 1.35), pan: R(-.6, .6) }); },
  // a steady sound: set(loudness, f). f above `at` is brighter and a little faster, below is duller; bend says how much it moves the pitch
  loop(name, at = 1000, bend = .3) {
    let g, b, s, s2; return { set(v, f = at) {
      if (!ac || ac.state !== 'running') return; const t = ac.currentTime; if (!g) { if (v <= 0) return; if (!beds[name] && helper) return plan(['@' + name]); const q = ready(bed(name)); g = ac.createGain(); g.gain.value = 0; b = ac.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = .2; const m = ac.createChannelMerger(2); s = ac.createBufferSource(); s2 = ac.createBufferSource(); [s, s2].forEach((x, i) => { x.buffer = q; x.loop = true; x.connect(m, 0, i); x.start(t, i * q.duration * .43); }); m.connect(b).connect(g).connect(out); const r = ac.createGain(); r.gain.value = .12; g.connect(r).connect(wet); }
      g.gain.setTargetAtTime(v, t, .05); const k = f / at; b.frequency.setTargetAtTime(clamp(9000 * k ** 1.3, 300, 18000), t, .06); for (const x of [s, s2]) x.playbackRate.setTargetAtTime(clamp(k ** bend, .4, 2.5), t, .08);
    } };
  },
  chord() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.note('bell', f, { gain: .24 - i * .015, delay: i * .085, pan: (i - 2) * .22, room: .6 })); this.note('bass', 130.8, { gain: .22, room: .5 }); }
};
for (const k of ['set', 'hush', 'prepare', 'unlock', 'play']) sound[k] = safe(sound[k]);
{ const make = sound.loop; sound.loop = (...a) => { const l = make(...a); l.set = safe(l.set); return l; }; }
