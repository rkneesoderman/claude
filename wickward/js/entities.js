// Wickward: body physics, creatures, projectiles, dropped items and particles.
function hits(x, y, z, w, h) {
  for (let i = Math.floor(x - w); i <= Math.floor(x + w); i++) for (let j = Math.floor(y); j <= Math.floor(y + h); j++) for (let k = Math.floor(z - w); k <= Math.floor(z + w); k++) if (BL[getB(i, j, k)].collide) return true;
  return false;
}
function moveBody(e, dt) {
  e.wall = false; e.ground = false; e.landed = 0;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / .3)), t = dt / n;
  for (let s = 0; s < n; s++) {
    const ny = e.y + e.vy * t;
    if (hits(e.x, ny, e.z, e.w, e.h)) { if (e.vy < 0) { const f = Math.floor(ny) + 1.001; if (!hits(e.x, f, e.z, e.w, e.h)) e.y = f; e.ground = true; e.landed = -e.vy; } e.vy = 0; } else e.y = ny;
    if (e.vx) { const nx = e.x + e.vx * t; if (hits(nx, e.y, e.z, e.w, e.h)) { e.vx = 0; e.wall = true; } else e.x = nx; }
    if (e.vz) { const nz = e.z + e.vz * t; if (hits(e.x, e.y, nz, e.w, e.h)) { e.vz = 0; e.wall = true; } else e.z = nz; }
  }
  if (!e.ground && e.vy <= 0 && hits(e.x, e.y - .03, e.z, e.w, e.h)) e.ground = true;
}
const cellLight = (x, y, z) => { x |= 0; y = Math.floor(y); z |= 0; if (!inW(x, y, z)) return [1, 0]; const i = idx(x, y, z); return [skyL[i] / 15, lampL[i] / 15]; };

// ---- Creature models
const KINDS = {
  mossback: { hp: 14, w: .55, h: .95, speed: 1.1, drop: [[101, 3]], name: 'Mossback' },
  skimmer: { hp: 6, w: .4, h: .3, speed: 4, fly: true, drop: [[101, 1]], name: 'Skimmer' },
  gloom: { hp: 12, w: .4, h: 1.1, speed: 2.7, fly: true, foe: 3, drop: [[112, 1]], name: 'Gloomling' },
  crag: { hp: 18, w: .45, h: .7, speed: 3, foe: 3, drop: [[102, 2]], name: 'Cragling' },
  dapple: { hp: 10, w: .4, h: 1.3, speed: 1.6, shy: true, drop: [[114, 2], [101, 1]], name: 'Dapplehorn' },
  tuft: { hp: 4, w: .25, h: .5, speed: 1.3, drop: [[114, 1], [101, 1]], name: 'Tuftling' },
  boss: { hp: 160, w: 1.6, h: 4, speed: 3.6, fly: true, foe: 5, drop: [[112, 12], [107, 5]], name: 'The Great Gloom' },
};
function buildModel(type) {
  const g = new THREE.Group(), mat = entMat(), P = {}, add = (geo, c, x, y, z, m = mat) => { const p = part(geo, c, m, x, y, z); g.add(p); return p; };
  if (type === 'mossback') {
    const shell = add(ball(.62, 9), '#3aa88f', 0, .52, 0); shell.scale.set(1, .72, 1.15);
    for (const [x, z, s] of [[0, 0, .3], [.32, .2, .2], [-.3, .25, .2], [.25, -.35, .2], [-.28, -.3, .22]]) add(box(s, .16, s), '#ff9d8c', x, .95 - (x * x + z * z) * .8, z);
    add(new THREE.ConeGeometry(.09, .34, 5), '#f0a63a', .1, 1.12, -.12); add(new THREE.ConeGeometry(.07, .26, 5), '#a06be0', -.12, 1.08, .1);
    P.head = new THREE.Group(); P.head.position.set(0, .45, .68); g.add(P.head);
    const h = part(ball(.24, 9), '#f6d9b8', mat, 0, 0, .06); h.scale.set(1, .9, 1.25); P.head.add(h);
    for (const s of [-1, 1]) P.head.add(part(ball(.05, 7), '#2b1a35', mat, s * .15, .08, .24)), P.head.add(part(ball(.05, 6), '#ff9d8c', mat, s * .16, -.04, .2));
    P.legs = [[-.36, .4], [.36, .4], [-.36, -.42], [.36, -.42]].map(([x, z]) => add(new THREE.CylinderGeometry(.13, .16, .36, 7), '#e8c096', x, .18, z));
  } else if (type === 'skimmer') {
    const b = add(ball(.22, 8), '#ffd9e2', 0, .1, 0); b.scale.set(1, .5, 2);
    P.wings = [-1, 1].map(s => { const q = new THREE.Group(), w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, .35, s * .95, 0, -.1, 0, 0, -.4, 0, 0, .35, 0, 0, -.4, s * .95, 0, -.1]), 3)); w.computeVertexNormals(); q.add(part(w, '#6d9ff2', mat)); q.position.y = .1; g.add(q); return q; });
    add(box(.04, .03, .9), '#6d9ff2', 0, .1, -.75);
  } else if (type === 'dapple') {
    const b = add(ball(.36, 9), '#8f6fc4', 0, .85, 0); b.scale.set(.85, .85, 1.45); const t = add(ball(.12, 7), '#fff4dc', 0, .98, -.52); t.scale.y = 1.4;
    for (const [x, y, z] of [[.24, 1, .1], [-.22, 1.03, -.1], [.2, 1.05, -.28], [-.24, .98, .24]]) add(ball(.07, 6), '#ffd9e2', x, y, z);
    add(new THREE.CylinderGeometry(.11, .17, .55, 7), '#8f6fc4', 0, 1.18, .42).rotation.x = .45;
    P.head = new THREE.Group(); P.head.position.set(0, 1.46, .58); g.add(P.head); const h = part(ball(.17, 9), '#a688d6', mat, 0, 0, .06); h.scale.z = 1.5; P.head.add(h); const glow = entMat(.9);
    for (const s of [-1, 1]) { P.head.add(part(ball(.035, 6), '#2b1a35', mat, s * .13, .05, .14)); const a = part(new THREE.CylinderGeometry(.02, .03, .42, 5), '#fff4dc', mat, s * .16, .3, -.02); a.rotation.z = -s * .45; P.head.add(a, part(ball(.055, 6), '#ffd34f', glow, s * .26, .5, -.02)); }
    P.legs = [[-.19, .32], [.19, .32], [-.19, -.32], [.19, -.32]].map(([x, z]) => add(new THREE.CylinderGeometry(.055, .045, .62, 6).translate(0, -.31, 0), '#6b4f9e', x, .63, z));
  } else if (type === 'tuft') {
    add(ball(.25, 9), '#ffe6ae', 0, .32, 0); add(new THREE.ConeGeometry(.07, .28, 5), '#ff7d66', 0, .64, -.04); add(new THREE.ConeGeometry(.05, .14, 5).rotateX(1.57), '#f0a63a', 0, .32, .3); for (const s of [-1, 1]) { add(ball(.035, 6), '#2b1a35', s * .1, .4, .21); const w = add(ball(.13, 7), '#ffc98a', s * .24, .3, -.02); w.scale.set(.4, .8, 1.2); }
    P.legs = [-.1, .1].map(x => add(box(.05, .14, .09), '#f0a63a', x, .07, 0));
  } else if (type === 'crag') {
    const b = add(new THREE.DodecahedronGeometry(.42), '#5b5566', 0, .45, 0); b.scale.set(1.15, .8, 1);
    add(new THREE.ConeGeometry(.14, .4, 5), '#4a4552', .12, .85, -.1); add(new THREE.ConeGeometry(.1, .3, 5), '#4a4552', -.2, .8, 0);
    add(box(.46, .07, .06), '#ff8a3d', 0, .5, .4, P.eye = entMat(1));
    P.legs = [[-.45, .25], [.45, .25], [-.45, -.25], [.45, -.25]].map(([x, z]) => { const l = add(box(.13, .42, .13), '#38333f', x, .2, z); l.rotation.z = x < 0 ? -.5 : .5; return l; });
  } else {
    const d = entMat(0, .9), bell = add(new THREE.SphereGeometry(.45, 12, 8, 0, 6.3, 0, 1.9), '#3b2566', 0, .75, 0, d); P.bell = bell; mat.dispose(); P.mat2 = d;
    P.eye = entMat(1); for (const s of [-1, 1]) { const e = add(ball(.075, 7), type === 'boss' ? '#ff5f8a' : '#c9a6ff', s * .17, .8, .4, P.eye); e.scale.y = 1.5; }
    P.tails = []; for (let i = 0; i < 6; i++) { const a = i * 1.047; P.tails.push(add(new THREE.ConeGeometry(.06, .75, 5).rotateX(Math.PI).translate(0, -.36, 0), '#5a3a96', Math.cos(a) * .27, .62, Math.sin(a) * .27, d)); }
    if (type === 'boss') { for (let i = 0; i < 5; i++) { const a = i * 1.257; add(box(.09, .14, .09), '#8a7aa8', Math.cos(a) * .3, 1.22, Math.sin(a) * .3); } g.scale.setScalar(3.6); }
    P.main = d;
  }
  return { g, P, mat: P.main || mat };
}
const mobs = [], drops = [], shots = [];
function spawnMob(type, x, y, z, o = {}) {
  const K = KINDS[type], M_ = buildModel(type);
  const m = Object.assign({ type, K, x, y, z, vx: 0, vy: 0, vz: 0, w: K.w, h: K.h, hp: K.hp, yaw: Math.random() * 6.28, t: Math.random() * 9, think: 0, go: 0, cd: 0, hurt: 0, tame: false }, M_, o);
  scene.add(m.g); mobs.push(m); return m;
}
const freeObj = g => { scene.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); };
function killMob(m, loot) { const i = mobs.indexOf(m); if (i < 0) return; mobs.splice(i, 1); if (G.p.mount === m) G.p.mount = null; if (loot) { burst(m.x, m.y + m.h / 2, m.z, m.K.foe ? '#7a4fe0' : '#ff9d8c', 22); for (const [id, n] of m.K.drop) dropItem(id, n, m.x, m.y + .4, m.z); } freeObj(m.g); if (loot && m.type === 'boss') G.win(); }
function hurtMob(m, dmg, fx, fz) {
  m.hp -= dmg; m.hurt = .25; Snd.play('hit'); burst(m.x, m.y + m.h * .6, m.z, m.K.foe ? '#7a4fe0' : '#ffd9e2', 6);
  const d = Math.hypot(m.x - fx, m.z - fz) || 1, k = m.type === 'boss' ? 1.5 : 7; m.vx = (m.x - fx) / d * k; m.vz = (m.z - fz) / d * k; if (!m.K.fly) m.vy = 4; m.stun = .25;
  if (!m.K.foe) { m.go = 3; m.think = 3; m.yaw = Math.atan2(m.x - fx, m.z - fz); m.flee = 3; }
  if (m.hp <= 0) killMob(m, true);
}
function updateMobs(dt) {
  const p = G.p;
  for (const m of [...mobs]) {
    const K = m.K, dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), dy = p.y + 1 - m.y; m.t += dt; m.cd -= dt; m.think -= dt; m.hurt = Math.max(0, m.hurt - dt); m.stun = Math.max(0, (m.stun || 0) - dt); m.flee = Math.max(0, (m.flee || 0) - dt);
    if (p.mount === m) { m.x = p.x; m.y = p.y; m.z = p.z; m.yaw = p.yaw + Math.PI; m.go = Math.hypot(p.vx, p.vz) > .5 ? 1 : 0; }
    else {
      if (d > 110 && !m.tame && m.type !== 'boss') { if (K.foe) { killMob(m); } continue; }
      const seen = K.foe && d < (m.type === 'boss' ? 200 : 20) && !G.creative && p.hp > 0;
      let sp = K.speed;
      if (seen) { m.yaw = Math.atan2(dx, dz); m.go = 1; }
      else if (m.tame && d > 4 && d < 40) { m.yaw = Math.atan2(dx, dz); m.go = 1; sp = 3.4; }
      else if (K.shy && d < 5 && !G.p.duck && !m.flee && p.hp > 0) { m.flee = 2.5; m.think = 2.5; m.go = 1; m.yaw = Math.atan2(-dx, -dz) + (Math.random() - .5); }
      else if (m.think <= 0) { m.think = 2 + Math.random() * 4; m.go = Math.random() < .55 || K.fly ? 1 : 0; m.yaw += (Math.random() - .5) * 2.4; }
      if (m.flee) sp *= 2.4;
      if (K.fly) {
        let ty = m.type === 'skimmer' ? (m.alt ||= m.y) + Math.sin(m.t * .5) * 2 : seen ? p.y + (m.type === 'boss' ? 1.5 : .5) + Math.sin(m.t * 2) * .4 : m.y + Math.sin(m.t);
        if (m.type === 'skimmer') { m.yaw += dt * .25; if (m.wall) m.alt += dt * 8; if (Math.hypot(m.x - 112, m.z - 112) > 105) m.yaw = Math.atan2(112 - m.x, 112 - m.z); }
        if (m.wall) ty = m.y + 3;
        if (!m.stun) { const near = m.type === 'boss' && d < 5 ? -.4 : 1; m.vx += (Math.sin(m.yaw) * sp * m.go * near - m.vx) * Math.min(1, dt * 3); m.vz += (Math.cos(m.yaw) * sp * m.go * near - m.vz) * Math.min(1, dt * 3); m.vy += (clamp(ty - m.y, -3, 3) * 1.4 - m.vy) * Math.min(1, dt * 4); }
      } else {
        if (!m.stun) {
          const ax = m.x + Math.sin(m.yaw) * .9, az = m.z + Math.cos(m.yaw) * .9; let drop = true;   // do not walk off the isle
          for (let k = 0; k < 4; k++) if (BL[getB(Math.floor(ax), Math.floor(m.y) - k, Math.floor(az))].collide) { drop = false; break; }
          if (drop && m.ground) { m.vx = m.vz = 0; if (!seen) m.yaw += 1.6; } else { m.vx = Math.sin(m.yaw) * sp * m.go; m.vz = Math.cos(m.yaw) * sp * m.go; }
        }
        if (getB(Math.floor(m.x), Math.floor(m.y + .4), Math.floor(m.z)) === 22) m.vy = Math.min(m.vy + dt * 20, 2); else m.vy -= 24 * dt;
        if (m.wall && m.ground && m.go) m.vy = 8.2;
      }
      moveBody(m, dt); if (m.y < 3) { killMob(m); continue; }
      if (seen && d < (m.type === 'boss' ? 3 : 1.25) && Math.abs(dy) < (m.type === 'boss' ? 5 : 1.7) && m.cd <= 0) { m.cd = 1.1; G.hurt(K.foe, m.x, m.z, 'Snuffed out by a ' + K.name); }
      if (m.type === 'boss' && seen) {
        if (m.cd <= 0) { m.cd = m.hp < 80 ? 1 : 1.7; const n = m.hp < 80 ? 3 : 1; for (let i = 0; i < n; i++) shoot(m.x, m.y + 2.4, m.z, dx + (i - (n - 1) / 2) * 3, dy - 2.2, dz, 13, false); Snd.play('gloom'); }
        if (Math.random() < dt * .1 && mobs.filter(q => q.type === 'gloom').length < 5) spawnMob('gloom', m.x, m.y + 2, m.z);
      }
      if (m.type === 'gloom') { const L = cellLight(m.x, m.y + .5, m.z); if (L[1] > .62 || (L[0] > .6 && uni.uDay.value > .6)) { m.burn = (m.burn || 0) + dt; if (m.burn > .5) { m.burn = 0; m.hp -= 3; m.hurt = .2; burst(m.x, m.y + .6, m.z, '#ffd34f', 4); if (m.hp <= 0) { killMob(m, L[1] > .62); continue; } } } }
    }
    const L = cellLight(m.x, m.y + .5, m.z), u = m.mat.uniforms, w = Math.sin(m.t * 9) * m.go; u.uS.value += (L[0] - u.uS.value) * .2; u.uL.value += (L[1] - u.uL.value) * .2; u.uHit.value = m.hurt > 0 ? .8 : 0;
    m.g.position.set(m.x, m.y, m.z); let a = m.yaw - m.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); m.g.rotation.y += a * Math.min(1, dt * 9);
    if (m.P.legs) m.P.legs.forEach((l, i) => l.rotation.x = w * (i === 0 || i === 3 ? .5 : -.5));
    if (m.P.head) m.P.head.rotation.x = Math.sin(m.t * .8) * .15;
    if (m.P.wings) m.P.wings.forEach((q, i) => q.rotation.z = Math.sin(m.t * 5) * .5 * (i ? 1 : -1));
    if (m.P.tails) { m.P.tails.forEach((q, i) => { q.rotation.x = Math.sin(m.t * 3 + i) * .3; q.rotation.z = Math.cos(m.t * 2.6 + i) * .3; }); const s = 1 + Math.sin(m.t * 3) * .07; m.P.bell.scale.set(s, 2 - s, s); }
  }
}
function spawner(dt) {
  G.spawnT = (G.spawnT || 0) - dt; if (G.spawnT > 0) return; G.spawnT = 1.6;
  const p = G.p, count = t => mobs.filter(m => m.type === t).length;
  for (const [kind, cap] of [['mossback', 14], ['dapple', land ? 12 : 6], ['tuft', land ? 12 : 6]]) if (count(kind) < cap) { const o = islands[Math.random() * islands.length | 0], x = o.x + (Math.random() - .5) * o.r | 0, z = o.z + (Math.random() - .5) * o.r | 0, y = topAt(x, z); if (o.major && y > 10 && Math.hypot(x - p.x, z - p.z) > 12 && Math.hypot(x - p.x, z - p.z) < 105 && getB(x, y + 1, z) !== 22 && !hits(x + .5, y + 1.05, z + .5, .55, 1.3)) spawnMob(kind, x + .5, y + 1.05, z + .5); }
  if (count('skimmer') < 7) { const a = Math.random() * 6.28; spawnMob('skimmer', clamp(p.x + Math.cos(a) * 45, 4, 220), 56 + Math.random() * 12, clamp(p.z + Math.sin(a) * 45, 4, 220)); }
  if (G.creative || G.won && uni.uDay.value > .3) return;
  for (let k = 0; k < 8; k++) {
    const a = Math.random() * 6.28, r = 13 + Math.random() * 15, x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r), y = Math.floor(p.y + (Math.random() - .5) * 14);
    if (!inW(x, y, z) || y < 5) continue; let f = y; while (f > 5 && !BL[getB(x, f - 1, z)].collide) f--; if (f <= 5 || hits(x + .5, f + .02, z + .5, .45, 1.1)) continue;
    const i = idx(x, f, z), dark = skyL[i] / 15 * Math.max(.05, uni.uDay.value);
    if (lampL[i] > 2 || beacons.some(b => b.lit && Math.hypot(b.x - x, b.z - z) < b.r * .75)) continue;
    if (skyL[i] < 4) { if (count('crag') < 5) { spawnMob('crag', x + .5, f + .02, z + .5); break; } }
    else if (dark < .2 && !G.won && count('gloom') < 6) { spawnMob('gloom', x + .5, f + 1, z + .5); Snd.play('gloom'); break; }
  }
}
// ---- Shots
function shoot(x, y, z, dx, dy, dz, sp, mine, dmg = 7) { const l = Math.hypot(dx, dy, dz) || 1, m = part(ball(mine ? .1 : .3, 7), mine ? '#ffe08a' : '#a06be0', entMat(1)); scene.add(m); shots.push({ x, y, z, vx: dx / l * sp, vy: dy / l * sp, vz: dz / l * sp, m, mine, dmg, life: 4 }); }
function updateShots(dt) {
  for (const s of [...shots]) {
    let dead = (s.life -= dt) <= 0;
    for (let k = 0; k < 3 && !dead; k++) {
      s.x += s.vx * dt / 3; s.y += s.vy * dt / 3; s.z += s.vz * dt / 3; if (s.mine) s.vy -= 3 * dt;
      if (BL[getB(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z))].collide) dead = true;
      if (s.mine) { const m = mobs.find(m => m !== G.p.mount && Math.hypot(m.x - s.x, m.z - s.z) < m.w + .3 && s.y > m.y - .2 && s.y < m.y + m.h + .3); if (m) { hurtMob(m, s.dmg, s.x - s.vx, s.z - s.vz); dead = true; } }
      else if (Math.hypot(G.p.x - s.x, G.p.z - s.z) < .6 && s.y > G.p.y && s.y < G.p.y + 1.9) { G.hurt(4, s.x, s.z, 'Snuffed out by the Great Gloom'); dead = true; }
    }
    s.m.position.set(s.x, s.y, s.z); if (Math.random() < .5) burst(s.x, s.y, s.z, s.mine ? '#ffd34f' : '#7a4fe0', 1, .6);
    if (dead) { burst(s.x, s.y, s.z, s.mine ? '#ffd34f' : '#7a4fe0', 8); freeObj(s.m); shots.splice(shots.indexOf(s), 1); }
  }
}
// ---- Dropped items
function dropItem(id, n, x, y, z, d) { const c = BL[id] ? BL[id].c : ITEMS[id].c, m = part(BL[id] && !PLANTS.has(id) ? box(.26, .26, .26) : new THREE.OctahedronGeometry(.17), c, entMat(.25)); scene.add(m); drops.push({ id, n, d, x, y, z, vx: (Math.random() - .5) * 2.4, vy: 3, vz: (Math.random() - .5) * 2.4, w: .13, h: .26, m, t: 0 }); }
function updateDrops(dt) {
  const p = G.p;
  for (const d of [...drops]) {
    d.t += dt; const dx = p.x - d.x, dy = p.y + .8 - d.y, dz = p.z - d.z, r = Math.hypot(dx, dy, dz); let gone = d.t > 240 || d.y < 3;
    if (r < 2.6 && d.t > .4 && p.hp > 0 && G.room(d.id)) { d.x += dx * dt * 9; d.y += dy * dt * 9; d.z += dz * dt * 9; if (r < .8) { const left = G.give(d.id, d.n, d.d); if (left) d.n = left; else { gone = true; Snd.play('pick'); } } }
    else { d.vy -= 18 * dt; moveBody(d, dt); if (d.ground) { d.vx *= .8; d.vz *= .8; } }
    d.m.position.set(d.x, d.y + .2 + Math.sin(d.t * 3) * .06, d.z); d.m.rotation.y = d.t * 1.5; const L = cellLight(d.x, d.y + .2, d.z); d.m.material.uniforms.uS.value = L[0]; d.m.material.uniforms.uL.value = L[1];
    if (gone) { freeObj(d.m); drops.splice(drops.indexOf(d), 1); }
  }
}
// ---- Particles: one point cloud for bursts, one for the air of each biome
const PN = 600, pp = new Float32Array(PN * 3).fill(-99), pc = new Float32Array(PN * 3), pv = new Float32Array(PN * 4); let pi = 0;
const ptGeo = new THREE.BufferGeometry(); ptGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); ptGeo.setAttribute('color', new THREE.BufferAttribute(pc, 3));
const pts = new THREE.Points(ptGeo, new THREE.PointsMaterial({ size: .13, vertexColors: true })); pts.frustumCulled = false; scene.add(pts);
function burst(x, y, z, col, n, sp = 1) {
  const c = hex(col), L = cellLight(x, y, z), b = clamp(Math.max(L[0] * (.25 + .75 * uni.uDay.value), L[1], .25), 0, 1);
  for (let k = 0; k < n; k++) { const i = pi++ % PN, r = b * (.8 + Math.random() * .3); pp.set([x + (Math.random() - .5) * .7 * sp, y + (Math.random() - .5) * .7 * sp, z + (Math.random() - .5) * .7 * sp], i * 3); pc.set([c[0] / 255 * r, c[1] / 255 * r, c[2] / 255 * r], i * 3); pv.set([(Math.random() - .5) * 4 * sp, Math.random() * 4 * sp, (Math.random() - .5) * 4 * sp, .5 + Math.random() * .4], i * 4); }
}
const AN = 220, ap = new Float32Array(AN * 3).map(() => Math.random() * 28), aGeo = new THREE.BufferGeometry(); aGeo.setAttribute('position', new THREE.BufferAttribute(ap, 3));
const air = new THREE.Points(aGeo, new THREE.PointsMaterial({ size: .1, color: '#ffffff', transparent: true, opacity: .8, depthWrite: false })); air.frustumCulled = false; scene.add(air);
const AIR = [['#ffc4b8', .5, -.5], ['#ffe6ae', 1.6, -.1], ['#ffffff', .4, -1.7], ['#7df0d8', .15, .25], ['#ff8a4d', .3, .8]];
function updateParticles(dt, biome) {
  for (let i = 0; i < PN; i++) if (pv[i * 4 + 3] > 0) { pv[i * 4 + 3] -= dt; pv[i * 4 + 1] -= 11 * dt; for (let k = 0; k < 3; k++) pp[i * 3 + k] += pv[i * 4 + k] * dt; if (pv[i * 4 + 3] <= 0) pp[i * 3 + 1] = -99; }
  ptGeo.attributes.position.needsUpdate = ptGeo.attributes.color.needsUpdate = true;
  const outside = cellLight(uni.uEye.value.x, uni.uEye.value.y, uni.uEye.value.z)[0] > .75, wet = G.rain > 0 && G.mode === 'play' && biome !== 1; air.visible = outside || !land; air.material.size = wet && biome !== 2 ? .07 : .1;
  const [c, wx, wy] = wet ? biome === 2 ? ['#ffffff', 2.5, -4] : ['#9fdcf5', 1.2, -19] : AIR[biome], e = uni.uEye.value, t = uni.uTime.value; air.material.color.set(c); if (biome < 3 || wet) air.material.color.multiplyScalar(.25 + .75 * uni.uDay.value);
  for (let i = 0; i < AN; i++) { ap[i * 3] += (wx + Math.sin(t + i) * .3) * dt; ap[i * 3 + 1] += wy * dt; ap[i * 3 + 2] += Math.cos(t * .7 + i) * .3 * dt; for (let k = 0; k < 3; k++) { const o = [e.x, e.y, e.z][k] - 14, q = ap[i * 3 + k] - o; if (q < 0 || q > 28) ap[i * 3 + k] = o + ((q % 28) + 28) % 28; } }
  aGeo.attributes.position.needsUpdate = true;
}
