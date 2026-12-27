// The monkey as a companion in Gorillooms 3. He sits on your shoulder; put him down and he walks after you with the same learned walk as in monkey-robot/.
// brain.js, path.js, monke.js, monkey.json and monke.glb are copies from monkey-robot/demo. The game loads this file only when someone has him switched on.
import * as T from 'three';
import load from './mujoco.js';
import { Monkey } from './brain.js';
import { dress } from './monke.js';

const S = 1 / 1.5, DT = .02, PACE = 1.22;               // he is drawn 1.5 times smaller than the simulation, and small things move faster
const NEAR = .7, FAR = 1.2, LOST = 6, STEP = .32;       // metres: he stops this close, sets off from here, comes back to your shoulder from here, and hops up steps this high
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const file = name => new URL(name, import.meta.url).href;

// g: what he needs from the game: scene, world(), level(), sweep, overlap, ground, water, held(i), haptic, chime, beep, people(), hat(i) (a hat to wear, or null), takeHat(i, hand) (puts it in your hand), hats (how many there are)
export async function create(g) {
  const [data, wasm] = await Promise.all([fetch(file('monkey.json')).then(r => r.json()), fetch(file('mujoco.wasm')).then(r => r.arrayBuffer())]);
  const mj = await load({ wasmBinary: wasm }), him = new Monkey(mj, data[0]), k = him.k, H = k.stands;
  const PERCH = k.sit.at(-1).q, WAVE = [2.6, .5, .5, 0, null, null, null, null, -.3, 0];      // how he sits, and his right arm up

  const pop = t => { const c = 1.9, u = clamp(t, 0, 1) - 1; return 1 + (c + 1) * u ** 3 + c * u * u };      // a little too big, then right
  // his fur is green in the picture on the model: the green part of every point is swapped for another color, so his face and hands stay grey
  const COLORS = [['Green', 0, 1, 0], ['Blue', .06, .4, 1.5], ['Red', 1.35, .04, .04], ['Orange', 1.6, .48, .02], ['Yellow', 1.5, 1.05, .03], ['Purple', .62, .1, 1.35], ['Pink', 1.7, .35, .85], ['White', 2, 2, 2.05], ['Black', .03, .03, .035]];
  const dye = mesh => { const u = { value: V(0, 1, 0) }; mesh.traverse(o => { if (!o.isSkinnedMesh) return; for (const m of [o.material].flat()) { m.onBeforeCompile = s => { s.uniforms.fur = u; s.fragmentShader = 'uniform vec3 fur;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{float k=max(0.0,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));if(fur!=vec3(0.0,1.0,0.0)){vec3 c=max(vec3(0.012),vec3(min(diffuseColor.r,diffuseColor.b))+fur*k);diffuseColor.rgb=mix(diffuseColor.rgb+(fur-vec3(0.0,1.0,0.0))*k,c,smoothstep(0.02,0.12,k));}}') }; m.customProgramCacheKey = () => 'monkey-fur'; m.needsUpdate = true } }); return u };
  const HAT = .41, ONHEAD = new T.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, 1), V(-1, 0, 0)).setPosition(-.008, 0, .0755).multiply(new T.Matrix4().makeRotationX(.13));      // how big the hats are on him, and where
  // ---------- one drawn monkey: yours, or one for another player ----------
  async function body(who) {
    const G = new T.Group(), turn = new T.Group(); turn.rotation.x = -Math.PI / 2; turn.scale.setScalar(S); G.add(turn); G.visible = false;      // the simulation has z up
    const wear = await dress(turn, who, file('monke.glb')); g.scene.add(G);
    const shade = new T.Mesh(new T.CircleGeometry(.085, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false })); shade.visible = false; g.scene.add(shade);
    // a tiny hat, on the head
    const b = { G, who, shade, size: 0, hat: null, kind: -1, pop: 0, tone: 0 }, fur = dye(turn), h = who.id('head', 'mjOBJ_BODY');
    b.cap = i => { i = Number.isInteger(i) && i >= 0 ? i : -1; if (i === b.kind) return; if (b.hat) { turn.remove(b.hat); b.hat.traverse(m => m.geometry?.dispose()) } b.kind = i; b.hat = g.hat(i); b.pop = 0; if (b.hat) { b.hat.matrixAutoUpdate = false; turn.add(b.hat) } };
    b.dye = i => { b.tone = COLORS[i] ? i : 0; fur.value.set(...COLORS[b.tone].slice(1)) };
    b.wear = () => { wear(); if (!b.hat) return; b.pop = Math.min(1, b.pop + .06); const p = who.d.xpos, r = who.d.xmat, n = h * 3, q = h * 9; b.hat.matrix.set(r[q], r[q + 1], r[q + 2], p[n], r[q + 3], r[q + 4], r[q + 5], p[n + 1], r[q + 6], r[q + 7], r[q + 8], p[n + 2], 0, 0, 0, 1).multiply(ONHEAD).scale(V(1, 1, 1).multiplyScalar(HAT * Math.max(.01, pop(b.pop)))); b.hat.matrixWorldNeedsUpdate = true };
    return b;
  }
  const setPose = (d, root, quat, joints) => { d.qpos.set([...root, ...quat, ...joints]); mj.mj_kinematics(him.m, d) };

  // ---------- sparkles, a ring and hearts ----------
  const picture = draw => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t };
  const star = picture(c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#eaffb0'); r.addColorStop(1, 'rgba(160,255,80,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64) });
  const heart = picture(c => { c.fillStyle = '#e8364f'; c.beginPath(); c.moveTo(32, 56); c.bezierCurveTo(-8, 28, 8, 2, 32, 18); c.bezierCurveTo(56, 2, 72, 28, 32, 56); c.fill() });
  const bits = []; const bit = (map, glow) => { const o = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: glow ? T.AdditiveBlending : T.NormalBlending })); o.visible = false; g.scene.add(o); bits.push(o); return o };
  const stars = Array.from({ length: 32 }, () => bit(star, true)), hearts = Array.from({ length: 8 }, () => bit(heart, false));
  const rings = [0, 1].map(() => { const o = new T.Mesh(new T.RingGeometry(.93, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xb8ff5a, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending })); o.visible = false; g.scene.add(o); bits.push(o); return o });
  const throwBit = (list, p, v, life, size) => { const o = list.find(o => !o.visible); if (!o) return; o.visible = true; o.position.copy(p); o.userData = { v, life, t: 0, size } };
  const sparkle = p => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + Math.random() * .4, r = .25 + Math.random() * .25; throwBit(stars, p, V(Math.cos(a) * r, .1 + Math.random() * .45, Math.sin(a) * r), .5 + Math.random() * .4, .035 + Math.random() * .02) } throwBit(rings, p, V(0, .12, 0), .55, .2) };
  const flyBits = dt => { for (const o of bits) { if (!o.visible) continue; const u = o.userData, a = (u.t += dt) / u.life; if (a >= 1) { o.visible = false; continue } o.position.addScaledVector(u.v, dt); if (stars.includes(o)) u.v.y -= 1.1 * dt; o.scale.setScalar(rings.includes(o) ? .03 + u.size * (1 - (1 - a) ** 3) : u.size * Math.min(1, a * 8) * (hearts.includes(o) ? 1 : 1 - a)); o.material.opacity = Math.min(1, 2 * (1 - a)) } };

  // ---------- yours ----------
  const me = await body(him), O = V(), at = V(), sit = [...PERCH];
  let on = false, mode = 'off', grow = 0, spun = 0, level = null, last = null, owed = 0, frame = 0, torso = 0, wasTurn = 0, going = false, side = 0, think = 0, stuck = 0, best = 1e9, since = 0, down = 0, leap = null, hold = null, wave = 0, clock = 0, patting = 0, nextHeart = 0, floorAway = 0;
  const lean = { x: 0, z: 0, vx: 0, vz: 0, v: V() }, grips = [false, false], was = [V(), V()], speed = [V(), V()], seen = V(), aim = V();
  const where = () => { const q = him.d.qpos; return at.set(O.x + S * q[0], O.y + S * q[2], O.z - S * q[1]) };
  const toSim = p => [(p.x - O.x) / S, -(p.z - O.z) / S, (p.y - O.y) / S];
  const chest = () => mode === 'shoulder' || mode === 'leap' ? V(0, S * H * .8, 0).applyQuaternion(me.G.quaternion).add(me.G.position) : where().clone();
  const hatAt = () => skull().add(V(0, .03, 0)), store = 'g3-monkey-hat'; try { me.cap(parseInt(localStorage.getItem(store) ?? -1)); me.dye(parseInt(localStorage.getItem('g3-monkey-color') ?? 0)) } catch (e) { }
  const putOn = i => { me.cap(i >= 0 && i < g.hats ? i : -1); try { localStorage.setItem(store, me.kind) } catch (e) { } g.beep(me.kind < 0 ? 420 : 880, .07, 'sine', .05) };
  const skull = () => { const i = him.skull * 3, p = him.d.geom_xpos; return me.G.localToWorld(V(p[i] * S, p[i + 2] * S, -p[i + 1] * S)) };

  // where your shoulder is. In VR your body only turns once you look far round, so you can look at him. On a computer he sits a little further forward, in the corner of the view
  const onShoulder = (p, yaw = torso) => p.walk ? V(.27, -.29, -.36).applyAxisAngle(UP, yaw).add(p.head) : V(.17, -.235, .015).applyAxisAngle(UP, yaw).add(p.head);
  function turnBody(p, dt) {
    if (p.walk) { torso = p.yaw; wasTurn = p.turn; return } torso += wrap(p.turn - wasTurn); wasTurn = p.turn;
    const off = wrap(p.yaw - torso), v = Math.hypot(seen.x, seen.z); torso += off - clamp(off, -1.05, 1.05) + off * Math.min(1, dt * (v > .6 ? 3 : .12));
  }

  const spawn = p => { mode = 'shoulder'; going = false; hold = leap = null; him.stop(); him.carry(0, 0, H, 0); him.love = 0; grow = 0; spun = 1; wave = -.5; sparkle(onShoulder(p).add(V(0, .06, 0))); g.chime() };
  const vanish = p => { sparkle(chest()); g.beep(500, .08, 'sine', .05); spawn(p) };      // gone from there, back on your shoulder

  // ---------- the floor and walls of the game ----------
  const dot = r => [{ o: [0, 0, 0], r }];
  const floorUnder = (x, y, z, deep = 1.2) => { const h = g.sweep(g.world(), [x, y, z], [0, -deep, 0], dot(.012), .024); return h ? h.pos[1] - .012 : null };
  const wet = (x, y, z) => { const w = g.water(x, z); return !!w && y < w.y - .03 };
  function putDown(x, y, z, yaw) { O.set(x, y, z); him.hung = null; him.stand(0, 0, yaw + Math.PI / 2); mode = 'down'; owed = down = stuck = 0; going = false; best = 1e9; since = clock }
  function feelFloor() {
    const p = where(), low = O.y; let y = floorUnder(p.x, Math.max(p.y, low + .1), p.z, Math.max(.6, p.y - low + .5)); if (y === null) { y = g.ground(p.x, p.y, p.z); if (!(y > p.y - 4)) return false }
    const up = y - low, air = him.hung || him.d.qpos[2] > H * 1.3; if (Math.abs(up) < .0015) return true;
    if (air || up < -.045) { O.y = y; him.d.qpos[2] -= up / S; if (him.hung) him.hung[2] -= up / S } else if (up < .07) O.y = y;
    return true;
  }
  function keepOut() {
    const p = where(), o = g.overlap(g.world(), [p.x, Math.max(p.y, O.y + .1), p.z], .07); if (!o || Math.abs(o.n[1]) > .6) return;
    const n = [o.n[0], -o.n[2]], q = him.d.qpos, v = him.d.qvel; q[0] += n[0] * o.pen / S; q[1] += n[1] * o.pen / S; const into = v[0] * n[0] + v[1] * n[1]; if (into < 0) { v[0] -= n[0] * into; v[1] -= n[1] * into }
  }
  // can he go this way (an angle in the simulation)? 0: no, 1: yes, or the step he would have to hop onto
  function look(way, far) {
    const p = where(), c = Math.cos(way), s = -Math.sin(way), low = O.y, w = g.world(), h = g.sweep(w, [p.x, low + .1, p.z], [c * far, 0, s * far], dot(.055), .05);
    if (!h) { for (const r of [.16, .3]) { if (r > far + .05) break; const x = p.x + c * r, z = p.z + s * r, y = floorUnder(x, low + .1, z, 1.1); if (y === null || wet(x, y, z)) return 0 } return 1 }
    const near = Math.hypot(h.pos[0] - p.x, h.pos[2] - p.z), x = p.x + c * (near + .19), z = p.z + s * (near + .19), top = low + STEP + .06; if (g.sweep(w, [p.x, top, p.z], [x - p.x, 0, z - p.z], dot(.05), .05)) return 0;
    const y = floorUnder(x, top, z, STEP + .03); return y === null || y - low < .03 || wet(x, y, z) ? 0 : { x, y, z, near };
  }
  function follow(p, dt) {
    const h = where(), x = p.head.x - h.x, z = p.head.z - h.z, d = Math.hypot(x, z), quiet = him.fell || him.air || him.hung;
    if (d > LOST || Math.abs(p.head.y - h.y) > 4) return false;
    if (him.fell) { if ((down += dt) > 9) return false } else down = 0;
    if (!going) { if (d > FAR && !quiet) { going = true; best = d; since = clock; stuck = 0; side = 0 } return true }
    if (d < NEAR) { going = false; him.stop(); return true }
    if (aim.distanceTo(p.head) > .3) { aim.copy(p.head); best = d; since = clock }      // you moved on: his time to get to you starts again
    if (d < best - .15) { best = d; since = clock } if (clock - since > 14) return false;
    if ((think -= dt) > 0 || quiet) return true; think = .2;
    const way = Math.atan2(-z, x), far = Math.min(.5, d);
    for (const a of [0, .6, 1.2, 1.8, 2.4]) for (const s of a ? (side < 0 ? [-1, 1] : [1, -1]) : [0]) {
      const r = look(way + a * s, far); if (!r) continue;
      if (r !== 1) { if (a > .7) continue; if (r.near < .14) { hop(r, him.yaw - Math.PI / 2); return true } }
      side = s || side * (Math.random() < .1 ? 0 : 1); const q = him.d.qpos, to = [q[0] + 1.2 * Math.cos(way + a * s), q[1] + 1.2 * Math.sin(way + a * s)]; if (him.goal) him.goal = him.final = to; else him.walkTo(...to); stuck = 0; return true;
    }
    him.stop(); return (stuck += .2) < 2;
  }

  // ---------- through the air in a bow: down from your shoulder, back up, or onto a step ----------
  const bow = (to, yaw, time, high, then) => { leap = { from: mode === 'shoulder' ? me.G.position.clone() : where().clone().setY(where().y - S * H), a: mode === 'shoulder' ? torso : him.yaw - Math.PI / 2, to, yaw, t: 0, time, high, then }; mode = 'leap'; him.carry(0, 0, H, 0); g.beep(700, .06, 'sine', .04) };
  const hop = (r, yaw) => bow(() => V(r.x, r.y, r.z), () => yaw, .38, .09, () => { putDown(r.x, r.y, r.z, yaw); going = true });
  function jumpDown(p) {
    for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 3.1]) {
      const t = V(0, 0, -.75).applyAxisAngle(UP, p.yaw + a).add(p.head), from = [p.head.x, p.head.y - .3, p.head.z]; if (g.sweep(g.world(), from, [t.x - from[0], 0, t.z - from[2]], dot(.09), .06)) continue;
      const y = floorUnder(t.x, from[1], t.z, 3); if (y === null || wet(t.x, y, t.z)) continue; const face = p.yaw + a + Math.PI; bow(() => V(t.x, y, t.z), () => face, .65, .22, () => putDown(t.x, y, t.z, face)); return true;
    }
    g.beep(220, .12, 'sine', .05); return false;
  }
  const jumpUp = p => bow(q => onShoulder(q), () => torso, .6, .35, () => { mode = 'shoulder'; wave = 0 });

  // ---------- what others see ----------
  const others = new Map(); let making = 0;
  function showOthers(dt) {
    const here = new Set();
    for (const { id, mk, head, yaw, suit } of g.people()) {
      here.add(id); let o = others.get(id); if (!o) { if (others.size + making > 5) continue; o = { size: 0 }; others.set(id, o); making++; const who = { id: (a, b) => him.id(a, b), d: new mj.MjData(him.m), love: 0, fell: false }; setPose(who.d, [0, 0, H], [1, 0, 0, 0], sit); body(who).then(b => Object.assign(o, b)).catch(() => {}).finally(() => making--); continue } if (!o.G) continue;
      const n = Array.isArray(mk) ? mk.map(Number) : []; if (n.some(x => !isFinite(x))) continue;
      if (n[0] === 1 && head) { if (o.at !== 1) { o.size = 0; setPose(o.who.d, [0, 0, H], [1, 0, 0, 0], sit) } o.G.position.set(...(suit ? [.21, -.19, .02] : [.17, -.235, .015])).applyAxisAngle(UP, yaw).add(head); o.G.quaternion.setFromAxisAngle(UP, yaw + Math.PI / 2); o.shade.visible = false }
      else if (n[0] === 2 && n.length >= 18) { const to = V(n[1], n[2], n[3]), f = 1 - Math.exp(-14 * dt); if (o.at !== 2 || o.G.position.distanceTo(to) > 2) { o.G.position.copy(to); o.pose = n.slice(4, 18) } else { o.G.position.lerp(to, f); let s = 0; for (let i = 0; i < 4; i++) s += o.pose[i] * n[4 + i]; s = s < 0 ? -1 : 1; o.pose = o.pose.map((x, i) => x + ((i < 4 ? s : 1) * n[4 + i] - x) * f) } const l = Math.hypot(...o.pose.slice(0, 4)) || 1; o.G.quaternion.identity(); setPose(o.who.d, [0, 0, 0], o.pose.slice(0, 4).map(x => x / l), o.pose.slice(4)) }
      else { o.G.visible = false; o.at = 0; continue }
      o.cap(n[0] === 1 ? n[1] : n[18]); o.dye(n[0] === 1 ? n[2] : n[19]);
      if (o.at !== n[0] && o.size === 0) sparkle(o.G.position.clone()); o.at = n[0]; o.size = Math.min(1, o.size + dt / .6); o.G.scale.setScalar(Math.max(.001, pop(o.size))); o.G.visible = true; o.wear();
    }
    for (const [id, o] of others) if (!here.has(id)) { if (!o.G) continue; if (o.G.visible) { o.G.visible = false; o.at = 0; o.size = 0 } o.gone = (o.gone || 0) + dt; if (o.gone > 20) { others.delete(id); g.scene.remove(o.G, o.shade); o.G.traverse(m => { m.geometry?.dispose(); m.skeleton?.dispose() }); o.who.d.delete?.() } } else o.gone = 0;
  }

  const api = {
    him, me, get mode() { return mode }, get on() { return on }, get going() { return going },
    set(v) { if (v === on) return; on = v; if (!v && mode !== 'off') { sparkle(chest()); g.beep(420, .1, 'sine', .05) } },
    // B on the computer: down from your shoulder, or back up
    key() { if (!on || !last || mode === 'leap' || grow < 1) return; if (mode === 'shoulder') jumpDown(last); else if (mode === 'down') { if (where().distanceTo(last.head) < 3.5) { him.stop(); jumpUp(last) } else vanish(last) } },
    // a hat you let go of close to his head (closer to his than to yours): he wears it. true: he took it
    give(i, at, mine, hand) { if (!on || mode === 'leap' || mode === 'off' || grow < 1) return false; const h = last.hands[hand].pos, far = p => Math.min(at.distanceTo(p), h.distanceTo(p)), d = far(hatAt()); if (d > .17 || d > far(mine)) return false; if (me.kind >= 0) g.takeHat(me.kind, -1, hatAt()); putOn(i); sparkle(hatAt()); return true },
    // J on the computer: the next hat, and after the last one none
    nextHat() { if (on && mode !== 'off') putOn(me.kind + 1 < g.hats ? me.kind + 1 : -1) },
    hatSpot: () => hatAt(),
    get color() { return COLORS[me.tone][0] },
    nextColor() { me.dye((me.tone + 1) % COLORS.length); try { localStorage.setItem('g3-monkey-color', me.tone) } catch (e) { } if (on && mode !== 'off') { sparkle(chest()); g.beep(660, .07, 'sine', .05) } },
    // a click on the computer: stroke him if you look at him, or if he is on your shoulder
    click() { if (!on || !last || grow < 1) return false; if (mode === 'down') { const to = chest().sub(last.look), d = to.length(); if (d > 2.6 || to.normalize().angleTo(V(0, 0, -1).applyQuaternion(last.lookQ)) > .2) return false } else if (mode !== 'shoulder') return false; patting = 1.3; return true },
    presence() {
      if (!on || !me.G.visible) return null; if (mode === 'shoulder') return [1, me.kind, me.tone]; const q = him.d.qpos, r = x => Math.round(x * 1000) / 1000, air = mode === 'leap', p = air ? chest() : where(), a = me.G.quaternion;
      return [2, p.x, p.y, p.z, ...(air ? [a.w, 0, 0, a.y] : q.slice(3, 7)), ...q.slice(7, 17), me.kind, me.tone].map(r);
    },
    hide() { me.G.visible = me.shade.visible = false; for (const o of [...others.values(), ...bits.map(G => ({ G }))]) if (o.G) o.G.visible = false },

    // every frame. p: head, headQ, yaw, turn (which way your body was turned with the stick), hands [{pos, q}], grip [0-1, 0-1], walk (computer), here (false: only watching)
    step(dt, p) {
      clock += dt; frame++; flyBits(dt); showOthers(dt);
      const jumped = last && last.head.distanceTo(p.head) > 3, moved = g.level() !== level; if (last && !jumped && dt > 0) seen.lerp(V().subVectors(p.head, last.head).divideScalar(dt), Math.min(1, dt * 10)); else seen.set(0, 0, 0); if (!last || jumped) torso = p.yaw;
      last = p; level = g.level(); turnBody(p, dt);
      p.hands.forEach((h, i) => { if (dt > 0) speed[i].lerp(V().subVectors(h.pos, was[i]).divideScalar(dt), .4); was[i].copy(h.pos) });
      const want = on && p.here; if (want && mode === 'off') spawn(p); else if (mode !== 'off' && want && (moved || jumped) && mode !== 'shoulder') spawn(p);
      if (!want && mode !== 'off' && (grow -= dt / .3) <= 0) { mode = 'off'; grow = 0; hold = leap = null } if (want) grow = Math.min(1, grow + dt / .7); if (mode === 'off') { me.G.visible = me.shade.visible = false; return }
      const G = me.G, size = Math.max(.001, want ? pop(grow) : grow);

      if (mode === 'leap' && leap.t >= leap.time) { const { then } = leap; leap = null; then() }      // landed
      // your hands: grip near him to pick him up, let go near your shoulder to put him back. Stroke his head to pet him
      let stroke = null;
      for (let i = 0; i < 2 && !p.walk; i++) {
        const tight = p.grip[i] > (grips[i] ? .35 : .6), fresh = tight && !grips[i]; grips[i] = tight; const hand = p.hands[i].pos;
        if (fresh && hold !== i && me.kind >= 0 && mode !== 'leap' && grow >= 1 && !g.held(i) && hand.distanceTo(hatAt()) < .085 && hand.distanceTo(hatAt()) < hand.distanceTo(chest())) { const h = me.kind; putOn(-1); g.takeHat(h, i); g.haptic(i, .4, 40); continue }      // his hat, back in your hand
        if (fresh && hold === null && mode !== 'leap' && grow >= 1 && !g.held(i) && hand.distanceTo(chest()) < .15) { if (mode === 'shoulder') O.copy(G.position).setY(floorUnder(G.position.x, G.position.y, G.position.z, 4) ?? G.position.y - 1); him.fell = false; hold = i; mode = 'held'; him.carry(...toSim(hand), p.yaw - Math.PI / 2); g.haptic(i, .5, 40); g.beep(760, .06, 'sine', .05); him.d.qpos.set(him.hung.slice(0, 3)) }
        if (hold === i && (!tight || g.held(i))) { hold = null; g.haptic(i, .3, 30); if (hand.distanceTo(onShoulder(p).add(V(0, .06, 0))) < .24) { bow(q => onShoulder(q), () => torso, .18, .02, () => { mode = 'shoulder' }) } else { mode = 'down'; going = false; best = 1e9; const v = speed[i].clone().multiplyScalar(1 / S).clampLength(0, 5); him.letGo([v.x, -v.z, v.y]) } }
        if (hold !== i && mode !== 'leap') { const s = skull(), d = V().subVectors(hand, s); if (d.length() < .115) { const v = speed[i].clone().sub(mode === 'down' ? V() : seen).length(); stroke = { out: d, fast: v }; if (v > .05 && Math.random() < dt * 9) g.haptic(i, .15, 30) } }
      }
      if (patting > 0) { patting -= dt; const a = clock * 4; stroke = { out: V(Math.cos(a), .8, Math.sin(a)), fast: .3 } }
      if (stroke) { const o = stroke.out.normalize(); if (mode === 'shoulder') o.applyQuaternion(G.quaternion.clone().invert()); him.pet([o.x, -o.z, o.y], stroke.fast, dt) }

      // ---------- where he is ----------
      if (mode === 'held') { const n = V(hold ? -1 : 1, 0, 0).applyQuaternion(p.hands[hold].q), t = p.hands[hold].pos.clone().addScaledVector(n, .045), a = Math.atan2(-(p.head.z - t.z), p.head.x - t.x), y = him.hung[3]; him.carry(...toSim(t), y + wrap(a - y) * Math.min(1, dt * 6)) }
      if (mode === 'down' || mode === 'held') {
        him.yaw = him.yaw || 0; owed = Math.min(owed + dt * PACE, DT * 4); let n = 0; while (owed >= DT && n++ < 4) { him.step(); owed -= DT }
        const v = him.d.qvel, h = where(); if (!isFinite(h.x + h.y + h.z) || (frame % 2 === 0 && !feelFloor())) { if (mode === 'down') { him.stand(0, 0, 0); vanish(p) } } else if (mode === 'down') { keepOut(); if (O.y < last.head.y - 6 || wet(h.x, O.y, h.z) || !follow(p, dt)) vanish(p) }
      }
      if (mode === 'down' || mode === 'held') {
        const h = where().clone(), v = him.d.qvel, q = him.d.qpos; if (mode === 'held') { const n = V(hold ? -1 : 1, 0, 0).applyQuaternion(p.hands[hold].q); G.position.copy(O).add(p.hands[hold].pos).addScaledVector(n, .045).sub(h) } else G.position.copy(O).add(V(v[0], v[2], -v[1]).multiplyScalar(S * owed));      // drawn between two steps of the simulation
        G.quaternion.identity(); G.position.lerp(h, 1 - size); me.shade.visible = mode === 'down'; me.shade.position.set(h.x, O.y + .004, h.z); me.shade.material.opacity = .28 * clamp(1 - (q[2] - H) * 1.5, 0, 1) * size;
      } else {
        me.shade.visible = false; owed += dt; if (owed > .1) owed = .1;
        if (mode === 'leap') { const l = leap, a = Math.min(1, (l.t += dt) / l.time), e = a * a * (3 - 2 * a), yaw = l.a + wrap(l.yaw() - l.a) * e; G.position.copy(l.from).lerp(l.to(p), e); G.position.y += 4 * l.high * a * (1 - a); G.quaternion.setFromAxisAngle(UP, yaw + Math.PI / 2) }
        else {
          // he sways against the way you speed up, like someone holding on
          const acc = V().subVectors(seen, lean.v).divideScalar(Math.max(dt, .004)).applyAxisAngle(UP, -torso).clampLength(0, 8); lean.v.copy(seen); lean.vx += (-lean.x * 90 - lean.vx * 9 + acc.z * 3) * dt; lean.vz += (-lean.z * 90 - lean.vz * 9 - acc.x * 3) * dt; lean.x = clamp(lean.x + lean.vx * dt, -.3, .3); lean.z = clamp(lean.z + lean.vz * dt, -.3, .3);
          if (spun > 0) spun = Math.max(0, spun - dt / .7); G.position.copy(onShoulder(p)); G.quaternion.setFromAxisAngle(UP, torso + 6.283 * spun * spun).multiply(new T.Quaternion().setFromEuler(new T.Euler(lean.x, 0, lean.z))).multiply(new T.Quaternion().setFromAxisAngle(UP, Math.PI / 2));
        }
        while (owed >= DT) {
          owed -= DT; let q = [...sit]; const t = clock; q[8] += .35 * Math.sin(t * .7) * Math.max(0, Math.sin(t * .31)); q[9] += .06 * Math.sin(t * 1.3);
          if (mode === 'shoulder' && wave < 1.6) { wave += DT; if (wave > 0) { const s = Math.min(1, wave * 5, (1.6 - wave) * 5), up = WAVE; up.forEach((x, i) => { if (x !== null) q[i] += (x - q[i]) * s }); q[1] += s * .35 * Math.sin(wave * 14) } }
          him.yaw = 0; q = him.enjoy(q); him.order = him.order.map((x, i) => x + (q[i] - x) * .25);
        }
        setPose(him.d, [0, 0, H], [1, 0, 0, 0], him.order);
      }
      if (him.love > .5 && him.petted > 0 && !him.fell && clock > nextHeart) { nextHeart = clock + .4; throwBit(hearts, skull().add(V((Math.random() - .5) * .06, .05, (Math.random() - .5) * .06)), V(0, .09, 0), 1.4, .022) }
      G.scale.setScalar(size); G.visible = true; me.wear();
    }
  };
  return api;
}
