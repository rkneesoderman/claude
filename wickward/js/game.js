// Wickward: player, tools, survival, day cycle, goals, saving and the main loop.
const $ = s => document.querySelector(s);
const canvas = $('#view'), touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.autoClear = false;
const cam = new THREE.PerspectiveCamera(74, 1, .08, 900), handScene = new THREE.Scene(), handCam = new THREE.PerspectiveCamera(50, 1, .01, 10);
const SAVE = 'wickward.save.v1', OPT = 'wickward.options.v1';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const opt = Object.assign({ far: touch ? 64 : 96, sens: 1, vol: .6, music: .5, res: 1 }, store.get(OPT) || {});
const TIERS = [1, 2.2, 3.6, 6, 11], REACH = 5.2, SHARDS = 3, DAY = 600;

const G = {
  mode: 'title', creative: false, seed: 1, t: .06, edits: new Map(), plants: new Map(), got: new Set(), won: false, day: 1, sel: 0, inv: Array(36).fill(null), home: null,
  p: { x: 112, y: 60, z: 112, vx: 0, vy: 0, vz: 0, w: .3, h: 1.75, yaw: 0, pitch: 0, hp: 20, food: 20, air: 10, mount: null },
  // ---- inventory
  room(id) { return this.inv.some(s => !s || (s.id === id && s.n < maxStack(id))); },
  give(id, n, d) {
    this.got.add(id); const mx = maxStack(id);
    for (const s of this.inv) if (s && s.id === id && s.n < mx) { const k = Math.min(n, mx - s.n); s.n += k; n -= k; if (!n) break; }
    for (let i = 0; i < 36 && n; i++) if (!this.inv[i]) { const k = Math.min(n, mx); this.inv[i] = d ? { id, n: k, d } : { id, n: k }; n -= k; }
    UI.dirty = true; return n;
  },
  count(id) { return this.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); },
  take(id, n) { for (let i = 35; i >= 0 && n; i--) { const s = this.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) this.inv[i] = null; } } UI.dirty = true; },
  get held() { return this.inv[this.sel]; },
  useOne() { if (this.creative) return; const s = this.held; if (s && --s.n <= 0) this.inv[this.sel] = null; UI.dirty = true; },
  wear(k = 1) { const s = this.held, mx = s && ITEMS[s.id].wear; if (!mx || this.creative) return; s.d = (s.d || 0) + k; if (s.d >= mx) { UI.toast(`Your ${ITEMS[s.id].name.toLowerCase()} wore out`); Snd.brk(3); this.inv[this.sel] = null; } UI.dirty = true; },
  guard() { return this.inv.reduce((a, s) => Math.max(a, s && ITEMS[s.id].guard || 0), 0); },
  // ---- world edits
  set(x, y, z, b) {
    if (!inW(x, y, z)) return; const i = idx(x, y, z), old = blocks[i]; if (old === b) return;
    blocks[i] = b; this.edits.set(i, b); onLight = j => { const c = (j - j % H) / H; markDirty(c % W, c / W | 0); };
    relight(i); markDirty(x, z);
    if (!b || BL[b].kind !== 'solid') { if (PLANTS.has(getB(x, y + 1, z)) && !b) this.breakAt(x, y + 1, z, true); }
    for (const [a, c, d] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, 0, 0]]) if (getB(x + a, y + c, z + d) === 22) flow.push([x + a, y + c, z + d, 0]);
  },
  breakAt(x, y, z, drop) {
    const id = getB(x, y, z), b = BL[id]; if (!id || b.h > 1e8) return; const i = idx(x, y, z);
    if (isDoor(id)) for (const k of [-1, 1]) if (getB(x, y + k, z) === id) { this.set(x, y + k, z, 0); break; }
    this.set(x, y, z, 0); burst(x + .5, y + .5, z + .5, b.c, 16); Snd.brk(id); this.plants.delete(i);
    if (id === 29 && crates[i]) { for (const s of crates[i]) if (s) dropItem(s.id, s.n, x + .5, y + .4, z + .5); delete crates[i]; }
    if (!drop || this.creative) return;
    if ((id === 13 || id === 14) && Math.random() < .12) dropItem(108, 1, x + .5, y + .3, z + .5);
    if (id === 42) dropItem(113, 1 + (Math.random() * 2 | 0), x + .5, y + .3, z + .5);
    if (id === 37 && Math.random() < .2) dropItem(113, 1, x + .5, y + .3, z + .5);
    dropItem(b.drop, b.n || 1, x + .5, y + .3, z + .5);
  },
  hurt(n, fx, fz, why) {
    const p = this.p; if (this.creative || p.hp <= 0 || p.safe > 0) return; if (fx !== undefined) n = Math.max(1, Math.round(n * (1 - this.guard()))); p.hp -= n; p.safe = .5; p.shake = .3; UI.flash('hurt'); Snd.play('hurt');
    if (fx !== undefined) { const d = Math.hypot(p.x - fx, p.z - fz) || 1; p.vx += (p.x - fx) / d * 6; p.vz += (p.z - fz) / d * 6; p.vy = Math.max(p.vy, 4); }
    if (p.hp <= 0) { p.hp = 0; p.mount = null; UI.open('dead'); $('#why').textContent = why || 'Your flame went out'; }
  },
  respawn() { const p = this.p, h = this.home || spawn; Object.assign(p, { x: h[0], y: h[1], z: h[2], vx: 0, vy: 0, vz: 0, hp: 20, food: 14, air: 10, safe: 3, mount: null }); while (p.y < H && hits(p.x, p.y, p.z, p.w, p.h)) p.y++; UI.close(); },
  win() { this.won = true; this.t = .97; for (const m of [...mobs]) if (m.type === 'gloom') killMob(m); Snd.play('beacon'); UI.open('won'); this.save(); },
  save() {
    if (this.mode === 'title') return; const p = this.p;
    const ok = store.set(SAVE, { v: 1, seed: this.seed, land, rain: this.rain, creative: this.creative, t: this.t, day: this.day, won: this.won, sel: this.sel, inv: this.inv, home: this.home, got: [...this.got], e: [...this.edits].flat(), plants: [...this.plants].flat(), crates, fed: beacons.map(b => b.fed), pets: mobs.filter(m => m.tame).map(m => [m.x, m.y, m.z]), p: [p.x, p.y, p.z, p.yaw, p.pitch, p.hp, p.food] });
    if (!ok && !this.warned) { this.warned = true; UI.toast('This browser is blocking saves, so progress lasts until you close the page'); }
  },
};
const flow = [];
function flowTick() {   // water runs downhill and up to four blocks sideways
  const batch = flow.splice(0, 60);
  for (const [x, y, z, d] of batch) {
    if (getB(x, y, z) !== 22 || y < 1) continue; const under = getB(x, y - 1, z), open = b => !b || PLANTS.has(b);
    if (open(under)) { G.set(x, y - 1, z, 22); flow.push([x, y - 1, z, 0]); }
    else if (under !== 22 && d < 4) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inW(x + a, y, z + c) && open(getB(x + a, y, z + c))) { G.set(x + a, y, z + c, 22); flow.pop(); flow.push([x + a, y, z + c, d + 1]); }
  }
  if (flow.length > 4000) flow.length = 4000;
}
function growTick(dt) {
  for (const [i, left] of G.plants) {
    const b = blocks[i]; if (![40, 41, 47].includes(b)) { G.plants.delete(i); continue; }
    if (left > dt) { G.plants.set(i, left - dt); continue; }
    const [x, y, z] = posOf(i); G.set(x, y, z, b === 47 ? 36 : b + 1); if (b === 40) G.plants.set(i, 45 + Math.random() * 40); else G.plants.delete(i);
  }
}

// ---- Start and load
function clearEnts() { for (const m of [...mobs]) freeObj(m.g); for (const a of [drops, shots]) { for (const d of a) freeObj(d.m); a.length = 0; } mobs.length = 0; }
function loadWorld(seed, save, asLand) {
  clearEnts(); G.seed = seed; generate(seed, save ? save.land : asLand); sea.position.y = land ? SEA + .85 : 3; sea.material.uniforms.uWater.value = land ? 1 : 0; G.edits = new Map(); G.plants = new Map(); flow.length = 0;
  if (save) {
    for (let i = 0; i < save.e.length; i += 2) { blocks[save.e[i]] = save.e[i + 1]; G.edits.set(save.e[i], save.e[i + 1]); }
    for (let i = 0; i < save.plants.length; i += 2) G.plants.set(save.plants[i], save.plants[i + 1]); crates = save.crates;
    beacons.forEach((b, i) => { b.fed = save.fed[i] || 0; b.lit = b.fed >= SHARDS; });
  }
  initLight(); for (let k = 0; k < chunks.length; k++) dirty.add(k);
  for (let i = 0; i < 90; i++) { G.spawnT = 0; const c = G.creative; G.creative = true; spawner(0); G.creative = c; }
}
function start(creative, save) {
  Object.assign(G, { mode: 'play', creative, rain: -200, won: false, day: 1, t: .06, sel: 0, inv: Array(36).fill(null), home: null, got: new Set() }); Object.assign(G.p, { x: spawn[0], y: spawn[1], z: spawn[2], vx: 0, vy: 0, vz: 0, yaw: Math.PI / 2, pitch: -.05, hp: 20, food: 20, air: 10, mount: null, fly: false, safe: 2 });
  if (save) {
    Object.assign(G, { creative: save.creative, t: save.t, rain: save.rain ?? -200, day: save.day, won: save.won, sel: save.sel, inv: save.inv, home: save.home, got: new Set(save.got) }); const [x, y, z, yaw, pitch, hp, food] = save.p; Object.assign(G.p, { x, y, z, yaw, pitch, hp: hp || 20, food });
    for (const [a, b, c] of save.pets) spawnMob('mossback', a, b, c, { tame: true });
    if (beacons.every(b => b.lit) && !G.won) summon();
  } else if (creative) [1, 23, 24, 43, 44, 45, 46, 25, 26].forEach((id, i) => G.inv[i] = { id, n: 99 });
  else G.give(108, 3);
  document.body.classList.add('playing'); document.body.classList.toggle('creative', G.creative); UI.close(); UI.dirty = true; UI.goal();
}
function summon() { const b = beacons[0]; if (mobs.some(m => m.type === 'boss')) return; spawnMob('boss', b.x + 14, b.y + 16, b.z); Snd.play('boss'); UI.toast('The Great Gloom has come for the lights'); }

// ---- Aim
const dirOf = p => [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)];
const eyeY = () => G.p.y + (G.p.mount ? 2.1 : G.p.duck ? 1.35 : 1.6);
function castBlock(ox, oy, oz, d, far) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz), n = [0, 0, 0], t = 0; const s = d.map(Math.sign), inv = d.map(v => Math.abs(1 / (v || 1e-9))), o = [ox, oy, oz], c = [x, y, z], tm = o.map((v, i) => (s[i] > 0 ? c[i] + 1 - v : v - c[i]) * inv[i]);
  while (t < far) { const id = getB(c[0], c[1], c[2]); if (id && id !== 22) return { x: c[0], y: c[1], z: c[2], n, t, id }; const a = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : tm[1] < tm[2] ? 1 : 2; t = tm[a]; c[a] += s[a]; tm[a] += inv[a]; n = [0, 0, 0]; n[a] = -s[a]; }
  return null;
}
function castMob(ox, oy, oz, d, far) { let best = null; for (const m of mobs) { if (m === G.p.mount) continue; const lo = [m.x - m.w - .1, m.y, m.z - m.w - .1], hi = [m.x + m.w + .1, m.y + m.h + .1, m.z + m.w + .1], o = [ox, oy, oz]; let a = 0, b = far; for (let k = 0; k < 3; k++) { const i = 1 / (d[k] || 1e-9), p = (lo[k] - o[k]) * i, q = (hi[k] - o[k]) * i; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } if (a < b && (!best || a < best.t)) best = { m, t: a }; } return best; }
let aim = null, aimMob = null, dig = 0, digKey = '', swing = 0, atkCd = 0, useCd = 0;
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: '#fff4dc', transparent: true, opacity: .75 })); scene.add(outline);
const crack = new THREE.Mesh(new THREE.BoxGeometry(1.008, 1.008, 1.008), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float k; void main(){ vec2 p=u-.5; float r=length(p),a=atan(p.y,p.x); float ray=abs(sin(a*3.5+sin(r*14.)*.6)); float l=step(ray,.09+.1*k)*step(r,k*.72); float ring=step(abs(r-k*.5),.02); gl_FragColor=vec4(.16,.08,.2,max(l,ring)*.8); }' })); scene.add(crack);

function primary(dt, first) {
  if (atkCd <= 0 && first) { swing = 1; Snd.play('swing'); if (aimMob) { atkCd = .32; const s = G.held, d = s && ITEMS[s.id].dmg || 1; hurtMob(aimMob.m, G.creative ? 50 : d, G.p.x, G.p.z); G.wear(); return; } }
  if (!aim || aimMob) { dig = 0; return; }
  const key = aim.x + ',' + aim.y + ',' + aim.z, b = BL[aim.id]; if (key !== digKey) { dig = 0; digKey = key; }
  if (b.h > 1e8) return; if (G.creative) { if (useCd <= 0) { G.breakAt(aim.x, aim.y, aim.z); useCd = .18; swing = 1; } return; }
  const s = G.held, it = s && ITEMS[s.id] || {}, kind = toolFor(aim.id), ok = (it.pick || 0) >= b.t; dig += dt / b.h * (ok ? TIERS[it[kind] || 0] : .22) * 1.1;
  if (swing <= 0) { swing = 1; Snd.dig(aim.id); burst(aim.x + .5 + aim.n[0] * .5, aim.y + .5 + aim.n[1] * .5, aim.z + .5 + aim.n[2] * .5, b.c, 3, .5); }
  if (!ok) UI.hint('Needs a ' + ['', 'pale', 'slate', 'copper', 'star'][b.t] + ' pick or better');
  if (dig >= 1) { dig = 0; G.breakAt(aim.x, aim.y, aim.z, ok); if (b.h > .15) G.wear(); G.p.food = Math.max(0, G.p.food - .012); }
}
function secondary() {
  const p = G.p, s = G.held, it = s && ITEMS[s.id]; useCd = .24;
  if (aimMob && aimMob.m.type === 'mossback') { const m = aimMob.m; if (s && s.id === 108) { G.useOne(); m.hp = m.K.hp; swing = 1; Snd.play('eat'); burst(m.x, m.y + 1.2, m.z, '#ff5f8a', 10); if (!m.tame) { m.tame = true; G.got.add('tame'); UI.toast('This mossback trusts you now. Right-click to ride'); } return; } if (m.tame) { p.mount = m; p.x = m.x; p.y = m.y; p.z = m.z; UI.hint(touch ? 'Tap Use on nothing to get off' : 'Press C to climb down'); return; } UI.hint('It looks hungry for berries'); return; }
  if (it && it.id === 131) { if (G.creative || G.count(132)) { if (!G.creative) G.take(132, 1); const d = dirOf(p); shoot(p.x + d[0] * .5, eyeY() - .1, p.z + d[2] * .5, ...d, 32, true); swing = 1; useCd = .38; Snd.play('fire'); } else UI.hint('Out of sparks. Craft some from cinder and fibre'); return; }
  if (aim && !p.duck) {
    const { x, y, z, id } = aim, i = idx(x, y, z);
    if (id === 29) { crates[i] ||= Array(18).fill(null); UI.crate = i; UI.open('pack'); return; } if (id === 27 || id === 28) { UI.open('pack'); return; }
    if (isDoor(id)) { const to = id % 2 ? id + 1 : id - 1; for (const k of [-1, 0, 1]) if (getB(x, y + k, z) === id && (!k || true)) G.set(x, y + k, z, to); Snd.place(23); swing = 1; return; }
    if (id === 36) { G.set(x, y, z, 47); G.plants.set(i, 70); dropItem(108, 2 + (Math.random() * 2 | 0), x + .5, y + .7, z + .5); Snd.place(13); swing = 1; return; }
    if (id === 42) { G.set(x, y, z, 40); G.plants.set(i, 50); dropItem(109, 2 + (Math.random() * 2 | 0), x + .5, y + .4, z + .5); Snd.place(13); swing = 1; return; }
    if (id === 30) { G.home = [x + .5, y + 1.1, z + .5]; if (uni.uDay.value < .5 && !mobs.some(m => m.type === 'boss')) { G.t = .02; G.day++; p.hp = Math.min(20, p.hp + 8); UI.fade(); UI.toast('You slept until sunrise. You will wake here if your flame goes out'); } else UI.toast('Resting place set. Come back after dark to sleep'); G.save(); return; }
    if (id === 34 || id === 35 || (id === 21 && [34, 35].includes(getB(x, y + 1, z)) || id === 21 && [34, 35].includes(getB(x, y + 2, z)))) { feed(beacons.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); return; }
  }
  if (it && it.food && !G.creative) { if (p.food > 19.5 && p.hp > 19.5) { UI.hint('You are full'); return; } p.food = Math.min(20, p.food + it.food); p.hp = Math.min(20, p.hp + (it.heal || 0)); G.useOne(); Snd.play('eat'); swing = 1; useCd = .5; return; }
  if (!aim) { if (p.mount && touch) p.mount = null; return; }
  if (!it) return; let { x, y, z } = aim; const soft = [37].includes(aim.id); if (!soft) { x += aim.n[0]; y += aim.n[1]; z += aim.n[2]; }
  if (!inW(x, y, z) || y < 6) return; const cur = getB(x, y, z); if (cur && cur !== 22 && cur !== 37) return;
  let b = it.plant || (it.block ? s.id : 0); if (b === 49 && Math.abs(Math.sin(p.yaw)) > .7) b = 51; if (!b) return; const under = getB(x, y - 1, z);
  if (it.plant && ![1, 2, 8, 9, 11].includes(under)) { UI.hint('Seeds need loam, clay or turf'); return; } if (PLANTS.has(b) && !BL[under].opaque) { UI.hint('Plants need solid ground'); return; }
  if (BL[b].collide) { const inBody = e => x < e.x + e.w && x + 1 > e.x - e.w && z < e.z + e.w && z + 1 > e.z - e.w && y < e.y + e.h && y + 1 > e.y; if (inBody(p) || mobs.some(m => m !== p.mount && inBody(m))) return; }
  if (isDoor(b)) { if (getB(x, y + 1, z) || !BL[under].collide) { UI.hint('A door needs floor below and two blocks of space'); return; } G.set(x, y + 1, z, b); }
  G.set(x, y, z, b); if (b === 40) G.plants.set(idx(x, y, z), 40 + Math.random() * 30); G.got.add('p' + b); G.useOne(); Snd.place(b); swing = 1;
}
function feed(b) {
  if (b.lit) { UI.hint('This beacon burns bright. No gloom comes near it'); return; } const n = G.creative ? SHARDS : Math.min(SHARDS - b.fed, G.count(107));
  if (!n) { UI.hint(`The beacon is cold. It needs ${SHARDS - b.fed} more sunshards`); return; } if (!G.creative) G.take(107, n); b.fed += n; swing = 1; Snd.play('craft');
  if (b.fed < SHARDS) { UI.toast(`Beacon fed: ${b.fed} of ${SHARDS} sunshards`); return; }
  b.lit = true; G.set(b.x, b.y, b.z, 35); G.got.add('beacon'); Snd.play('beacon'); for (let i = 0; i < 5; i++) burst(b.x + .5, b.y + i, b.z + .5, '#ffd34f', 30, 2.5); UI.toast(`${BIOMES[b.b].name} beacon lit. ${beacons.filter(q => q.lit).length} of 5`); if (beacons.every(q => q.lit)) setTimeout(summon, 3500); G.save();
}

// ---- Beams over lit beacons
const beams = [...Array(5)].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.35, .9, 90, 12, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: uni.uTime }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float uTime; void main(){ float a=(1.-u.y)*(.35+.12*sin(u.y*60.-uTime*5.)); gl_FragColor=vec4(1.,.82,.45,a); }' })); m.visible = false; m.renderOrder = 3; scene.add(m); return m; });

// ---- Held item
let handId = -1, hand = null; const handMat = entMat(.1);
function setHand() {
  const s = G.held, id = s ? s.id : 0; if (id === handId) return; handId = id; if (hand) { handScene.remove(hand); hand.traverse(o => o.geometry && o.geometry.dispose()); }
  hand = new THREE.Group(); const it = ITEMS[id], add = (g, c, x, y, z) => { const p = part(g, c, handMat, x, y, z); hand.add(p); return p; };
  if (!it) { const a = add(new THREE.CapsuleGeometry(.075, .5, 4, 8), '#1f9c98', 0, -.1, .1); a.rotation.x = -.9; add(ball(.085), '#e8b28a', 0, .1, -.16); }
  else if (it.block && !PLANTS.has(id) && BL[id].kind !== 'shape') { const b = BL[id]; add(box(.26, .24, .26), b.s, 0, 0, 0); add(box(.264, .04, .264), b.c, 0, .115, 0); hand.rotation.y = .7; }
  else if (it.icon === 'pick') { add(new THREE.CylinderGeometry(.022, .028, .6, 7), '#d8b98f', 0, 0, 0); const h = add(new THREE.TorusGeometry(.2, .035, 5, 9, 1.9), it.c, 0, .1, 0); h.rotation.set(0, Math.PI / 2, 0); h.rotation.order = 'YXZ'; h.rotation.z = .62; hand.rotation.set(-.5, .2, 0); }
  else if (it.icon === 'axe') { add(new THREE.CylinderGeometry(.022, .028, .6, 7), '#d8b98f', 0, 0, 0); const h = add(new THREE.CylinderGeometry(.15, .15, .035, 9, 1, false, 0, 2.4), it.c, 0, .2, -.02); h.rotation.set(0, 0, Math.PI / 2); hand.rotation.set(-.5, .2, 0); }
  else if (it.icon === 'spade') { add(new THREE.CylinderGeometry(.022, .028, .5, 7), '#d8b98f', 0, -.06, 0); const h = add(ball(.12, 8), it.c, 0, .27, 0); h.scale.set(.8, 1.2, .25); hand.rotation.set(-.6, .3, 0); }
  else if (it.icon === 'blade') { add(new THREE.CylinderGeometry(.024, .024, .18, 7), '#6b4468', 0, -.2, 0); add(box(.17, .035, .05), '#eeb13c', 0, -.1, 0); const b = add(new THREE.ConeGeometry(.06, .55, 4), it.c, 0, .19, 0); b.scale.z = .3; hand.rotation.set(-.45, .3, .1); }
  else if (it.icon === 'sling') { const t = add(new THREE.TorusGeometry(.13, .024, 6, 12, 3.3), it.c, 0, .12, 0); t.rotation.z = Math.PI; add(new THREE.CylinderGeometry(.024, .03, .26, 7), '#d8b98f', 0, -.12, 0); add(ball(.05), '#ffd34f', 0, .13, .05); }
  else if (id === 26) { add(box(.13, .19, .13), '#ffc861', 0, 0, 0); add(box(.18, .03, .18), '#574d6e', 0, .11, 0); add(box(.18, .03, .18), '#574d6e', 0, -.11, 0); }
  else add(new THREE.OctahedronGeometry(.065), BL[id] ? BL[id].c : it.c, 0, .02, 0);
  handScene.add(hand);
}

// ---- Input
const keys = {}, mouse = { l: false, r: false, first: false }; let locked = false, freeLook = false, lastSpace = 0, edgeX = 0;
const stick = { x: 0, y: 0 };
const playing = () => G.mode === 'play' && !UI.panel;
function look(dx, dy) { const p = G.p, k = .0023 * opt.sens; p.yaw -= dx * k; p.pitch = clamp(p.pitch - dy * k, -1.55, 1.55); }
function grab() { if (touch || locked) return; Snd.start(); try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => freeLook = true); } catch (e) { freeLook = true; } }
document.addEventListener('pointerlockerror', () => freeLook = true);
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (locked) freeLook = false; if (was && !locked && playing()) UI.open('pause'); mouse.l = mouse.r = false; });
canvas.addEventListener('mousedown', e => { if (!playing() || touch) return; if (!locked && !freeLook) { grab(); return; } if (e.button === 0) { mouse.l = true; mouse.first = true; } if (e.button === 2) { mouse.r = true; useCd = 0; } if (e.button === 1) { e.preventDefault(); pickBlock(); } });
addEventListener('mouseup', e => { if (e.button === 0) { mouse.l = false; dig = 0; } if (e.button === 2) mouse.r = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (!playing() || touch) return; if (locked || freeLook) look(e.movementX, e.movementY); edgeX = freeLook ? (e.clientX > innerWidth * .9 ? 1 : e.clientX < innerWidth * .1 ? -1 : 0) : 0; });
addEventListener('wheel', e => { if (playing()) { G.sel = (G.sel + (e.deltaY > 0 ? 1 : 8)) % 9; UI.dirty = true; UI.named(); } }, { passive: true });
function pickBlock() { if (!aim) return; const i = G.inv.findIndex(s => s && s.id === aim.id); if (i >= 0 && i < 9) G.sel = i; else if (i >= 9) [G.inv[G.sel], G.inv[i]] = [G.inv[i], G.inv[G.sel]]; else if (G.creative) G.inv[G.sel] = { id: aim.id, n: 99 }; UI.dirty = true; }
addEventListener('keydown', e => {
  if (e.target.matches('input') || e.ctrlKey || e.metaKey) return; if (G.mode !== 'play') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'KeyE' || e.code === 'Tab') { if (UI.panel === 'pack') UI.close(true); else if (!UI.panel) UI.open('pack'); }
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (['pack', 'map', 'pause'].includes(UI.panel)) UI.close(true); else if (!UI.panel) UI.open('pause'); }
  else if (e.code === 'KeyM') { if (UI.panel === 'map') UI.close(true); else if (!UI.panel) UI.open('map'); }
  if (!playing()) return;
  if (e.code.startsWith('Digit') && +e.code[5]) { G.sel = +e.code[5] - 1; UI.dirty = true; UI.named(); }
  if (e.code === 'KeyQ' && G.held) { const d = dirOf(G.p); dropItem(G.held.id, 1, G.p.x + d[0], eyeY() - .3, G.p.z + d[2], G.held.d); const q = drops[drops.length - 1]; q.vx = d[0] * 6; q.vz = d[2] * 6; q.t = -1; G.useOne(); }
  if (e.code === 'KeyF' && G.creative) G.p.fly = !G.p.fly; if (e.code === 'KeyC' && G.p.mount) G.p.mount = null;
  if (e.code === 'Space') tapJump();
});
function tapJump() { const n = performance.now(); if (G.creative && n - lastSpace < 320) { G.p.fly = !G.p.fly; G.p.vy = 0; } lastSpace = n; }
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
if (touch) {
  let sid = null, lid = null, lx, ly, sx, sy; const pad = $('#stick'), nub = $('#stick i');
  pad.addEventListener('pointerdown', e => { sid = e.pointerId; const r = pad.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; pad.setPointerCapture(sid); Snd.start(); });
  pad.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let x = (e.clientX - sx) / 48, y = (e.clientY - sy) / 48; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; nub.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`; });
  for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, () => { sid = null; stick.x = stick.y = 0; nub.style.transform = ''; });
  canvas.addEventListener('pointerdown', e => { Snd.start(); if (lid === null) { lid = e.pointerId; lx = e.clientX; ly = e.clientY; } });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === lid && playing()) { look((e.clientX - lx) * 2.4, (e.clientY - ly) * 2.4); lx = e.clientX; ly = e.clientY; } });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerId === lid) lid = null; });
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); on(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, off); };
  hold('#tDig', () => { mouse.l = mouse.first = true; }, () => { mouse.l = false; dig = 0; }); hold('#tUse', () => { mouse.r = true; useCd = 0; }, () => mouse.r = false); hold('#tJump', () => { keys.Space = true; tapJump(); }, () => keys.Space = false);
}

// ---- Player movement
function movePlayer(dt) {
  const p = G.p, on = playing(), K = c => on && keys[c]; p.safe = Math.max(0, (p.safe || 0) - dt); p.shake = Math.max(0, (p.shake || 0) - dt);
  let fx = (K('KeyD') || K('ArrowRight') ? 1 : 0) - (K('KeyA') || K('ArrowLeft') ? 1 : 0) + stick.x, fz = (K('KeyS') || K('ArrowDown') ? 1 : 0) - (K('KeyW') || K('ArrowUp') ? 1 : 0) + stick.y; const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
  p.duck = !!K('KeyC') && !p.mount; const run = (K('ShiftLeft') || K('ShiftRight') || Math.hypot(stick.x, stick.y) > .95) && p.food > 2, jump = K('Space');
  const at = getB(Math.floor(p.x), Math.floor(p.y + .5), Math.floor(p.z)), head = getB(Math.floor(p.x), Math.floor(eyeY()), Math.floor(p.z)), swim = at === 22, climb = BL[at].climb;
  const glider = G.creative || G.count(130) > 0; p.glide = false;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), wx = fx * c + fz * s, wz = -fx * s + fz * c; let sp = p.duck ? 2 : run ? 7.2 : 4.7; if (p.mount) sp = run ? 10 : 7; if (swim) sp *= .6;
  if (p.fly) { sp = run ? 20 : 11; p.vy = (jump ? 9 : 0) - (K('KeyC') ? 9 : 0); }
  else if (swim) { p.vy += (jump ? 16 : -7) * dt; p.vy = clamp(p.vy, -3, 4.2); if (jump && p.wall) p.vy = 7; }
  else if (climb) p.vy = jump || fz < -.3 ? 4 : p.duck ? 0 : -2.4;
  else {
    p.vy -= 26 * dt; if (jump && p.ground) { p.vy = p.mount ? 10.4 : 8.9; p.ground = false; }
    if (touch && p.wall && p.ground && l > .3) p.vy = 8.9;
    let lift = 0; for (let k = 1; k < 18 && !lift; k++) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (getB(Math.floor(p.x) + a, Math.floor(p.y) - k, Math.floor(p.z) + b) === 32) { lift = 1; break; } if (lift) p.vy = Math.min(p.vy + 48 * dt, 9);
    if (jump && glider && !p.ground && (p.vy < -1 || p.gl) && !p.mount) { p.glide = true; if (!lift) p.vy = Math.max(p.vy, -1.9); sp = 10.5; if (!p.gl) Snd.play('glide'); }
  }
  p.gl = p.glide; const acc = p.ground || p.fly ? 14 : p.glide ? 2.2 : 4; p.vx += (wx * sp - p.vx) * Math.min(1, acc * dt); p.vz += (wz * sp - p.vz) * Math.min(1, acc * dt); p.vy = Math.max(p.vy, -45);
  if (p.duck && p.ground) { if (!hits(p.x + p.vx * dt, p.y - .6, p.z, p.w, .5)) p.vx = 0; if (!hits(p.x, p.y - .6, p.z + p.vz * dt, p.w, .5)) p.vz = 0; }
  const wasSwim = p.swim; p.swim = swim; if (swim && !wasSwim && p.vy < -5) { Snd.play('splash'); burst(p.x, p.y + .5, p.z, '#bff2ff', 24); }
  const chunkReady = chunks[(clamp(p.z, 0, D - 1) >> 4) * NC + (clamp(p.x, 0, W - 1) >> 4)].built; if (!chunkReady) return; moveBody(p, dt);
  const floor = getB(Math.floor(p.x), Math.floor(p.y - .1), Math.floor(p.z));
  if (p.landed) { if (floor === 31) { p.vy = Math.max(15, Math.min(24, p.landed * .95)); p.ground = false; Snd.play('boing'); } else if (p.landed > 15 && !swim && !p.mount) G.hurt(Math.floor((p.landed - 13) * .75), undefined, 0, 'The ground came up fast'); }
  if (p.ground && Math.hypot(p.vx, p.vz) > 1) { p.stride = (p.stride || 0) + Math.hypot(p.vx, p.vz) * dt; if (p.stride > 2.1) { p.stride = 0; if (floor) Snd.stepOn(floor); } }
  p.x = clamp(p.x, 1, W - 1); p.z = clamp(p.z, 1, D - 1);
  if (p.y < 4.2) { if (G.creative) { p.y = 6; p.fly = true; } else { p.hp = Math.max(1, p.hp - 6); const hp = p.hp, f = p.food; G.respawn(); p.hp = hp; p.food = f; UI.fade(); UI.toast('The cloud sea carried you home'); } }
  if (G.creative) return;
  p.food = Math.max(0, p.food - dt * (l > .1 ? run ? .035 : .016 : .008)); p.regen = (p.regen || 0) + dt; if (p.regen > 2.5) { p.regen = 0; if (p.food > 12 && p.hp < 20) { p.hp = Math.min(20, p.hp + 1); p.food -= .25; } else if (p.food <= 0) G.hurt(1, undefined, 0, 'You ran out of supper'); }
  if (head === 22) { p.air -= dt; if (p.air < 0) { p.air = 1; G.hurt(2, undefined, 0, 'You ran out of breath'); } } else p.air = Math.min(10, p.air + dt * 5);
  if (floor === 48 && p.ground && p.safe <= 0) G.hurt(1, undefined, 0, 'You stood on emberstone');
}

// ---- Day and weather of light
const SKY = { d: [v3('#3f9fd0'), v3('#ffe3cf')], s: [v3('#5a4b9a'), v3('#ff9a78')], n: [v3('#141233'), v3('#3a2f63')] };
function updateSky() {
  const a = G.t * Math.PI * 2, e = Math.sin(a) + .12, day = clamp((e + .08) / .34, 0, 1), dusk = clamp(1 - Math.abs(e - .06) / .32, 0, 1), sun = new THREE.Vector3(Math.cos(a), e, .35).normalize();
  uni.uDay.value = day; uni.uSun.value.copy(sun); skyU.uSunD.value.copy(sun); for (const [k, u] of [[0, skyU.uTop], [1, skyU.uLow]]) u.value.copy(SKY.n[k]).lerp(SKY.d[k], day).lerp(SKY.s[k], dusk * .8);
  uni.uFog.value.copy(skyU.uLow.value); uni.uSkyCol.value.set(mix(.17, 1.06, day), mix(.18, 1, day), mix(.36, .96, day)); if (G.rain > 0 && G.mode === 'play') { uni.uSkyCol.value.multiplyScalar(.78); for (const u of [skyU.uTop, skyU.uLow]) u.value.lerp(new THREE.Vector3(.42, .45, .56).multiplyScalar(.25 + .75 * day), .55); uni.uFog.value.copy(skyU.uLow.value); }
  uni.uSkyCol.value.lerp(new THREE.Vector3(1, .72, .66), dusk * .35 * day); skyU.uAur.value = G.won ? .9 : beacons.filter(b => b.lit).length * .13;
}
const nearIsle = () => land ? { b: biomeAt(G.p.x, G.p.z) } : islands.reduce((a, o) => { const d = Math.hypot(o.x - G.p.x, o.z - G.p.z) - o.r; return d < a[0] ? [d, o] : a; }, [1e9, null])[1];

let last = performance.now(), saveT = 0, flowT = 0, fps = 60, titleA = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; fps = mix(fps, 1 / Math.max(dt, .001), .05); step(dt); draw(dt);
}
function step(dt) {
  uni.uTime.value += dt; const p = G.p, live = G.mode === 'play' && !['pause', 'dead', 'won'].includes(UI.panel);
  if (G.mode === 'title') { titleA += dt * .06; updateMobs(dt); }
  if (live) {
    const boss = mobs.some(m => m.type === 'boss'); if (boss) G.t = .75; else { G.t += dt / DAY * (uni.uDay.value < .1 ? 1.5 : 1); if (G.t >= 1) { G.t -= 1; G.day++; } }
    if (freeLook && edgeX && playing()) look(edgeX * 420 * dt, 0);
    G.rain -= dt; if (G.rain < -400) G.rain = 90 + Math.random() * 120; else if (G.rain <= 0 && G.rain > -1) G.rain = -1 - Math.random() * 250;
    if (G.rain > 0 && (G.dripT = (G.dripT || 0) - dt) < 0) { G.dripT = .3; Snd.noise(2600, .3, .6, .03); }
    movePlayer(dt); updateMobs(dt); updateShots(dt); updateDrops(dt); spawner(dt); growTick(dt); flowT += dt; if (flowT > .18) { flowT = 0; if (flow.length) flowTick(); }
    const d = dirOf(p), y = eyeY(); aim = castBlock(p.x, y, p.z, d, REACH); aimMob = castMob(p.x, y, p.z, d, aim ? Math.min(aim.t, 4) : 4); atkCd -= dt; useCd -= dt; swing = Math.max(0, swing - dt * 4.2);
    if (playing()) { if (mouse.l) primary(dt, mouse.first); mouse.first = false; if (mouse.r && useCd <= 0) secondary(); }
    if ((saveT += dt) > 20) { saveT = 0; G.save(); }
    Snd.tick(uni.uDay.value, boss);
  }
  updateSky(); beams.forEach((b, i) => { const q = beacons[i]; b.visible = !!(q && q.lit); if (q) b.position.set(q.x + .5, q.y + 45, q.z + .5); });
}
function draw(dt) {
  const p = G.p; let far = opt.far;
  if (G.mode === 'title') { const c = islands[0], r = land ? 54 : 62; cam.position.set(c.x + Math.cos(titleA) * r, land ? 60 : 66, c.z + Math.sin(titleA) * r); cam.lookAt(c.x, 42, c.z); far = 150; uni.uHand.value = 0; }
  else {
    const bob = p.ground ? Math.sin((p.stride || 0) * 3) * .035 : 0, sh = p.shake * .12; cam.position.set(p.x, eyeY() + bob, p.z); cam.rotation.set(p.pitch + (Math.random() - .5) * sh, p.yaw + (Math.random() - .5) * sh, p.glide ? Math.sin(uni.uTime.value * 1.4) * .03 : 0, 'YXZ');
    const h = G.held; uni.uHand.value = mix(uni.uHand.value, h && (h.id === 26 || h.id === 107) ? .85 : 0, .15);
  }
  const wantF = p.glide ? 86 : 74; if (Math.abs(cam.fov - wantF) > .1) { cam.fov = mix(cam.fov, wantF, .1); cam.updateProjectionMatrix(); }
  uni.uEye.value.copy(cam.position); uni.uFar.value = far; dome.position.copy(cam.position); sea.position.x = cam.position.x; sea.position.z = cam.position.z;
  updateChunks(cam.position.x, cam.position.z, far, G.mode === 'title' ? 14 : 7); const isle = nearIsle(); updateParticles(dt, G.mode === 'title' ? 0 : isle ? isle.b : 0);
  const show = G.mode === 'play' && aim && !aimMob; outline.visible = !!show; crack.visible = !!(show && dig > .02); if (show) { outline.position.set(aim.x + .5, aim.y + .5, aim.z + .5); crack.position.copy(outline.position); crack.material.uniforms.k.value = dig; }
  renderer.clear(); renderer.render(scene, cam);
  if (G.mode === 'play' && UI.panel !== 'dead') {
    setHand(); const L = cellLight(p.x, eyeY(), p.z), u = handMat.uniforms; u.uS.value = L[0]; u.uL.value = Math.max(L[1], uni.uHand.value); const w = Math.sin(Math.min(1, 1 - swing) * Math.PI) * (swing > 0 ? 1 : 0), b = Math.sin((p.stride || 0) * 1.5) * .02;
    if (hand) { const r = Math.min(.44, handCam.aspect * .3); hand.position.set(r - w * .16 + b, -.33 + w * .1 - Math.abs(b), -.95 - w * .14); hand.scale.setScalar(clamp(handCam.aspect * .8, .45, 1)); hand.position.y -= p.glide ? .2 : 0; handScene.rotation.x = -w * .28; }
    const eye = uni.uEye.value.clone(), hv = uni.uHand.value; uni.uEye.value.set(0, 0, 0); uni.uHand.value = 0; renderer.clearDepth(); renderer.render(handScene, handCam); uni.uEye.value.copy(eye); uni.uHand.value = hv;
  }
  UI.tick(dt);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.5 : 2) * opt.res); renderer.setSize(w, h, false); cam.aspect = handCam.aspect = w / h; cam.updateProjectionMatrix(); handCam.updateProjectionMatrix(); }
addEventListener('resize', resize); addEventListener('pagehide', () => G.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) G.save(); });
