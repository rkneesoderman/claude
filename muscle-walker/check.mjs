// Runs every saved brain through the tests without drawing. Usage: node check.mjs [brain number] [tries]
import fs from 'fs';
import load from './lib/mujoco.js';
import { Walker, readBrains } from './sim.js';

const D = new URL('./data/', import.meta.url), read = f => fs.readFileSync(new URL(f, D), 'utf8');
const mj = await load(), info = JSON.parse(read('body.json')), raw = fs.readFileSync(new URL('brains.bin', D));
const brains = readBrains(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), info);
const land = JSON.parse(read('rough.json')), { rows, cols, hx, hy, mm } = land;
const rough = (x, y) => {
  const fx = Math.min(cols - 1.001, Math.max(0, (x + hx) / (2 * hx) * (cols - 1))), fy = Math.min(rows - 1.001, Math.max(0, (y + hy) / (2 * hy) * (rows - 1)));
  const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, h = (r, c) => mm[r * cols + c] / 1000;
  return (h(j, i) * (1 - a) + h(j, i + 1) * a) * (1 - b) + (h(j + 1, i) * (1 - a) + h(j + 1, i + 1) * a) * b;
};
const pick = process.argv[2] === undefined ? brains.map((_, i) => i) : [+process.argv[2]], tries = +(process.argv[3] || 5);
const mean = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), all = a => `${mean(a)} (${a.map(v => v.toFixed(1)).join(' ')})`;
const run = (w, secs, f) => { for (let t = 0; t < secs && !w.fallen; t += w.cdt) { if (f(t) === true) break; w.step(); } };

for (const n of pick) {
  console.log(`brain ${n}: ${brains[n].minutes} min of practice`);
  const flat = new Walker(mj, read('flat.xml'), info), belt = new Walker(mj, read('treadmill.xml'), info, { belt: true }), land = new Walker(mj, read('rough.xml'), info, { height: rough });
  for (const w of [flat, belt, land]) w.brain = brains[n];
  const r = { still: [], shove: [], flags: [], jump: [], landed: [], belt: [], rough: [] };
  for (let k = 0; k < tries; k++) {
    const jig = w => w.push((Math.random() - .5) * .1, (Math.random() - .5) * .1);
    flat.place(0, 0, 0); jig(flat); run(flat, 30, () => {}); r.still.push(flat.time);
    flat.place(0, 0, 0); let p = .2, next = 3, ok = 0;
    run(flat, 60, t => { if (t > next) { ok = p; p += .1; const a = Math.random() * 6.28; flat.push(p * Math.cos(a), p * Math.sin(a)); next += 3; } }); r.shove.push(ok);
    flat.place(0, 0, 0); jig(flat); let goal = [2.6, 1], got = 0, rest = 0;
    run(flat, 60, () => { if (flat.steer(...goal, 1.25) < .4) { if ((rest += flat.cdt) > .9) { got++; rest = 0; const a = (Math.random() - .5) * 3 + flat.heading, d = 2.5 + Math.random() * 2; goal = [flat.pos[0] + d * Math.cos(a), flat.pos[1] + d * Math.sin(a)]; } } else rest = 0; });
    r.flags.push(got);
    flat.place(0, 0, 0); jig(flat); let top = 0, jumps = 0, was = false; const R = flat.model.site('Rsole').id, L = flat.model.site('Lsole').id;
    run(flat, 15, t => { if (flat.jump >= 0) { was = true; const z = flat.data.site_xpos; top = Math.max(top, Math.min(z[R * 3 + 2], z[L * 3 + 2])); } else { if (was) jumps++; was = false; if (t > 1.5 + jumps * 2.8) flat.startJump(); } });
    r.jump.push(top * 100); r.landed.push(jumps);
    belt.beltSpeed = 0; belt.place(0, 0, 0); let s = .5, best = 0;
    run(belt, 90, () => { s += .06 * belt.cdt; belt.beltSpeed += Math.min(.03, s - belt.beltSpeed); best = belt.beltSpeed; belt.vgoal = Math.max(.2, Math.min(4, belt.beltSpeed - 1.1 * (belt.pos[0] - .1))); belt.yawgoal = Math.max(-.35, Math.min(.35, -1.1 * belt.pos[1])); });
    r.belt.push(best);
    land.place(-18, 0, 0); jig(land); run(land, 60, () => { land.steer(18, 0, 1.1); land.yawgoal = Math.max(-.5, Math.min(.5, -.5 * land.pos[1])); return land.pos[0] > 17.6; }); r.rough.push(land.pos[0] + 18);
  }
  console.log(`  stands still   ${all(r.still)} s of 30\n  hardest shove  ${all(r.shove)} m/s\n  flags in 60 s  ${all(r.flags)}\n  jump height    ${all(r.jump)} cm, landed ${all(r.landed)}\n  treadmill      ${all(r.belt)} m/s\n  rough ground   ${all(r.rough)} of 36 m`);
}
process.exit(0);
