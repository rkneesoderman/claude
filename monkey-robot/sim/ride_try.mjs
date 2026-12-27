// Stands him on a moving hand in the demo's own physics. Used by ride.py: one line of numbers in, how long he stayed on out.
import fs from 'fs'; import readline from 'readline';
const D = new URL('../demo/', import.meta.url), mj = await (await import(new URL('mujoco.js', D))).default({ wasmBinary: fs.readFileSync(new URL('mujoco.wasm', D)) }), { Monkey } = await import(new URL('brain.js', D)), K = JSON.parse(fs.readFileSync(new URL('monkey.json', D)))[0], M = new Monkey(mj, K);
const turned = (yaw, tx, ty) => { const c = Math.cos(yaw / 2), s = Math.sin(yaw / 2), t = Math.hypot(tx, ty) || 1e-9, k = Math.sin(t / 2) / t, w = Math.cos(t / 2), x = tx * k, y = ty * k; return [w * c, x * c + y * s, y * c - x * s, w * s] };
// he starts `from` the middle and the hand goes `up` in the first second. The hand moves `far` metres at about `fast` rad/s, tilts `tilt` rad and turns `turn` rad. a: six random angles
export function ride({ far, fast, tilt, turn, a, face, from = [0, 0], up = 0, long = 5 }) {
  const f = (t, e) => ({ p: [e * far * Math.sin(fast * t + a[0]), .8 * e * far * Math.sin(1.27 * fast * t + a[1]), .6 + up * Math.min(1, t) + .5 * e * far * Math.sin(.83 * fast * t + a[2])], q: turned(face + e * turn * Math.sin(.7 * fast * t), e * tilt * Math.sin(.9 * fast * t + a[3]), e * tilt * Math.sin(1.13 * fast * t + a[4])) });
  M.setPalm(null); M.stand(0, 0, 0); M.setPalm(f(0, 0)); M.d.qpos.set([...from, .6 + K.stands + .003], 0); for (let i = 0; i < 25; i++) M.step(); let off = 0, quiet = 0;
  for (let i = 0; i < long * 50; i++) { M.setPalm(f(i * .02, Math.min(1, i / 50))); M.step(); if (M.fell || !M.riding) return { t: i * .02 / long, off: 0, quiet: 0 }; off += Math.min(1, M.offMiddle / .06); quiet += !M.caught }
  return { t: 1, off: off / long / 50, quiet: quiet / long / 50 };
}
for await (const line of readline.createInterface({ input: process.stdin })) {
  const { ride: r, hands, help } = JSON.parse(line); if (help !== undefined) K.help = help; if (r) K.ride = r; else delete K.ride; console.log(JSON.stringify(hands.map(ride)));
}
