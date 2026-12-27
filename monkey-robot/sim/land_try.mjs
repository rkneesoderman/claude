// Drops him in the demo's own physics and says how it went. Used by land.py: one line of numbers in, one score out.
import fs from 'fs'; import readline from 'readline';
const D = new URL('../demo/', import.meta.url), mj = await (await import(new URL('mujoco.js', D))).default({ wasmBinary: fs.readFileSync(new URL('mujoco.wasm', D)) }), { Monkey } = await import(new URL('brain.js', D)), K = JSON.parse(fs.readFileSync(new URL('monkey.json', D)))[0], M = new Monkey(mj, K);
export function drop(h, v, way, spin = 0, tip = [0, 0], long = 200) {
  M.stand(0, 0, 0); M.setPalm(null); for (let i = 0; i < 10; i++) { M.carry(0, 0, h + .057, 0); M.step() }
  M.letGo([v * Math.cos(way), v * Math.sin(way), 0]); M.d.qvel.set([tip[0], tip[1], spin], 3); let still = 0;
  for (let i = 0; i < long; i++) { M.step(); if (M.fell) return { up: false, t: i * .02 }; if (Math.hypot(M.d.qvel[0], M.d.qvel[1]) < .1) still++ }
  return { up: true, t: long * .02, still: still / long };
}
for await (const line of readline.createInterface({ input: process.stdin })) {
  const { grip, land, drops } = JSON.parse(line); M.setGrip(grip); if (land) K.land = { [grip]: land }; else delete K.land;
  console.log(JSON.stringify(drops.map(d => drop(...d))));
}
