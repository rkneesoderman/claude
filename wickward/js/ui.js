// Wickward: icons, HUD, pack and crafting, map, menus. Loaded last; starts the game.
const cache = {};
function icon(id) {
  if (cache[id]) return cache[id]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), it = ITEMS[id], b = BL[id], col = b ? b.c : it.c;
  const dk = (h, k) => { const q = hex(h); return `rgb(${q.map(v => clamp(v * k, 0, 255) | 0)})`; }, poly = (f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }, circ = (f, x, y, r, ry = r) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); }, line = (f, w, ...p) => { g.strokeStyle = f; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  if (b && id === 26) { line('#574d6e', 4, [32, 8], [32, 16]); poly('#574d6e', [18, 16], [46, 16], [42, 22], [22, 22]); poly('#ffc861', [22, 23], [42, 23], [42, 47], [22, 47]); circ('#fff4dc', 32, 35, 6, 9); poly('#574d6e', [17, 48], [47, 48], [47, 54], [17, 54]); }
  else if (id === 33) { line(col, 7, [32, 6], [32, 58]); for (const y of [18, 34, 50]) line('#b98f5f', 8, [26, y], [38, y]); }
  else if (id === 30) { line('#d8b98f', 6, [8, 14], [8, 54]); line('#d8b98f', 6, [56, 14], [56, 54]); g.fillStyle = col; g.beginPath(); g.moveTo(8, 20); g.quadraticCurveTo(32, 66, 56, 20); g.quadraticCurveTo(32, 46, 8, 20); g.fill(); }
  else if (b && PLANTS.has(id)) { if (id === 37) for (const [a, h] of [[14, 24], [24, 12], [32, 20], [42, 10], [52, 26]]) poly(col, [a - 4, 56], [a + 4, 56], [a + (a - 32) * .3, h]); else { line('#2f9c86', 5, [32, 58], [32, 28]); if (id === 39) { line('#fff4dc', 7, [32, 58], [32, 32]); g.fillStyle = col; g.beginPath(); g.arc(32, 34, 20, Math.PI, 0); g.fill(); } else if (id === 38) for (let i = 0; i < 5; i++) circ(col, 32 + Math.cos(i * 1.257) * 11, 24 + Math.sin(i * 1.257) * 11, 8); else { circ('#1f8c86', 32, 38, 22, 18); circ('#e5386d', 24, 34, 5); circ('#e5386d', 40, 42, 5); } } }
  else if (b) { const s = b.s; poly(dk(col, 1.05), [32, 7], [57, 20], [32, 33], [7, 20]); poly(dk(s, .92), [7, 20], [32, 33], [32, 59], [7, 45]); poly(dk(s, .74), [57, 20], [32, 33], [32, 59], [57, 45]); if ([17, 18, 19].includes(id)) { const o = { 17: '#2b2140', 18: '#ed7333', 19: '#73f2e6' }[id]; for (const [x, y] of [[18, 34], [26, 46], [44, 42], [49, 30], [32, 18]]) circ(o, x, y, 4.5); } if ([27, 28, 29, 32].includes(id)) { poly(dk(s, .7), [12, 28], [27, 36], [27, 50], [12, 42]); if (id === 28) circ('#ff9a4d', 19, 40, 5); } if (b.kind === 'glass') { g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 64, 64); } }
  else {
    const t = it.icon; if (t === 'rod') line(col, 8, [16, 50], [48, 14]); else if (t === 'fibre') { for (let i = 0; i < 4; i++) { g.strokeStyle = dk(col, 1 - i * .08); g.lineWidth = 5; g.beginPath(); g.arc(32, 34, 8 + i * 5, i, i + 4.6); g.stroke(); } }
    else if (t === 'lump') { poly(col, [14, 38], [22, 20], [38, 14], [52, 28], [48, 48], [28, 53]); poly(dk(col, 1.5), [22, 20], [38, 14], [36, 28], [24, 32]); } else if (t === 'bar') { poly(dk(col, 1.15), [14, 28], [42, 18], [54, 26], [26, 37]); poly(col, [14, 28], [26, 37], [26, 50], [14, 40]); poly(dk(col, .75), [26, 37], [54, 26], [54, 38], [26, 50]); }
    else if (t === 'shard') { poly('#fff0b0', [32, 5], [45, 26], [32, 59], [27, 26]); poly(col, [32, 5], [27, 26], [32, 59], [18, 30]); } else if (t === 'berry') { line('#2f9c86', 4, [32, 12], [22, 30], [32, 12], [44, 28]); circ(col, 21, 40, 12); circ(col, 43, 38, 12); circ('#ff9dbb', 17, 36, 3.5); circ('#ff9dbb', 39, 34, 3.5); }
    else if (t === 'root') { for (const a of [22, 32, 42]) line('#2f9c86', 5, [32, 24], [a, 8]); poly(col, [18, 24], [46, 24], [40, 44], [32, 60], [24, 44]); line(dk(col, 1.3), 3, [24, 32], [32, 32]); } else if (t === 'bowl') { circ(col, 32, 30, 24, 9); g.fillStyle = '#6b4468'; g.beginPath(); g.arc(32, 31, 24, 0, Math.PI); g.fill(); circ('#ff6b3d', 26, 29, 4, 3); circ('#7df0d8', 38, 30, 4, 3); }
    else if (t === 'drop') { g.fillStyle = col; g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(66, 50, 44, 60, 32, 60); g.bezierCurveTo(20, 60, -2, 50, 32, 6); g.fill(); circ('#c9a6ff', 25, 42, 4, 7); } else if (t === 'seed') for (const [x, y] of [[22, 24], [42, 28], [28, 44]]) circ(col, x, y, 7, 10);
    else if (t === 'pick') { line('#d8b98f', 7, [14, 54], [42, 22]); g.strokeStyle = col; g.lineWidth = 9; g.beginPath(); g.arc(28, 36, 26, -1.65, .1); g.stroke(); } else if (t === 'blade') { poly(col, [54, 8], [56, 18], [28, 44], [20, 36]); line('#eeb13c', 6, [15, 34], [30, 49]); line('#6b4468', 7, [20, 44], [11, 53]); }
    else if (t === 'kite') { poly(col, [32, 6], [60, 40], [32, 30], [4, 40]); poly('#fff4dc', [32, 6], [38, 32], [32, 30], [26, 32]); line('#d8b98f', 4, [32, 30], [32, 56]); line('#d8b98f', 4, [22, 54], [42, 54]); } else if (t === 'sling') { line('#d8b98f', 8, [32, 58], [32, 38]); line(col, 7, [32, 38], [16, 26], [14, 10]); line(col, 7, [32, 38], [48, 26], [50, 10]); line('#fff4dc', 2, [14, 12], [32, 26], [50, 12]); circ('#ffd34f', 32, 25, 6); }
    else if (t === 'spark') { poly(col, [32, 4], [38, 26], [60, 32], [38, 38], [32, 60], [26, 38], [4, 32], [26, 26]); circ('#fffbe6', 32, 32, 6); }
  }
  return cache[id] = c.toDataURL();
}
const GOALS = [
  ['Gather palewood from a white-trunked tree', () => G.got.has(12) || G.got.has(16)], ['Craft planks, then a tinker table', () => G.got.has(27)], ['Set the table down and craft a pale pick', () => G.got.has(120)], ['Mine slate and craft a slate pick', () => G.got.has(121)],
  ['Find a cinder seam and craft lamps before dark', () => G.got.has(26)], ['Build a kiln and smelt a copper bar', () => G.got.has(104) && G.got.has(28)], ['Craft a kite glider to cross between isles', () => G.got.has(130)], ['Craft a copper pick', () => G.got.has(122)],
  ['Dig deep for glowing sunshards', () => G.got.has(107) && G.got.has(122)], ['Feed three sunshards to a cold beacon', () => beacons.some(b => b.lit)], ['Light all five beacons', () => beacons.every(b => b.lit)], ['Defeat the Great Gloom', () => G.won], ['The isles are bright again. Build something lovely', () => false],
];
const UI = {
  panel: null, dirty: true, crate: null, cur: null, hintT: 0, nameT: 0, goalI: -1,
  open(n) { this.panel = n; if (document.pointerLockElement) document.exitPointerLock(); document.body.dataset.panel = n; mouse.l = mouse.r = false; if (n === 'pack') this.pack(); if (n === 'map') this.map(); if (n === 'pause') this.options(); Snd.play('click'); if (n === 'pause') G.save(); },
  close(regrab) { if (this.cur) { const l = G.give(this.cur.id, this.cur.n); if (l) dropItem(this.cur.id, l, G.p.x, G.p.y + 1, G.p.z); this.cur = null; $('#cur').style.display = 'none'; } this.panel = null; this.crate = null; delete document.body.dataset.panel; $('#tip').style.display = 'none'; if (regrab !== undefined) grab(); this.dirty = true; },
  toast(t) { const e = document.createElement('p'); e.textContent = t; $('#toasts').append(e); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => e.remove(), 5200); }, hint(t) { $('#hint').textContent = t; this.hintT = 2.2; },
  flash() { const f = $('#hurt'); f.style.transition = 'none'; f.style.opacity = .6; f.offsetWidth; f.style.transition = 'opacity .6s'; f.style.opacity = 0; }, fade() { const f = $('#fade'); f.style.transition = 'none'; f.style.opacity = 1; f.offsetWidth; f.style.transition = 'opacity 1.4s'; f.style.opacity = 0; },
  named() { const s = G.held; $('#hint').textContent = s ? ITEMS[s.id].name : ''; this.hintT = 1.4; },
  slot(s, attr = '') { return `<button class="slot" ${attr} aria-label="${s ? ITEMS[s.id].name + ' ' + s.n : 'Empty slot'}">${s ? `<img src="${icon(s.id)}" alt="" draggable="false">${s.n > 1 ? `<b>${s.n}</b>` : ''}` : ''}</button>`; },
  bar() { $('#bar').innerHTML = G.inv.slice(0, 9).map((s, i) => this.slot(s, `data-i="${i}" ${i === G.sel ? 'aria-current="true"' : ''}`)).join(''); },
  goal() { if (G.creative) { $('#goal').textContent = `Builder mode. Double-tap ${touch ? 'Jump' : 'Space'} to fly`; return; } const lit = beacons.every(b => b.lit), i = lit ? (G.won ? 12 : 11) : GOALS.findIndex(g => !g[1]()); if (i !== this.goalI) { if (this.goalI >= 0 && i > this.goalI) { this.toast('Done: ' + GOALS[this.goalI][0]); Snd.play('craft'); } this.goalI = i; $('#goal').textContent = GOALS[i][0]; } },
  near() { const p = G.p, s = new Set([0]); for (let x = -4; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = -4; z <= 4; z++) { const b = getB(Math.floor(p.x) + x, Math.floor(p.y) + y, Math.floor(p.z) + z); if (b === 27 || b === 28) s.add(b); } return s; },
  pack() {
    const near = this.near(), st = this.crate !== null ? crates[this.crate] : null;
    $('#store').innerHTML = st ? '<h3>Crate</h3><div class="grid">' + st.map((s, i) => this.slot(s, `data-c="${i}"`)).join('') + '</div>' : '';
    $('#grid').innerHTML = G.inv.map((s, i) => this.slot(s, `data-i="${i}"`)).join('');
    const q = $('#find').value.toLowerCase();
    if (G.creative) { $('#makeT').textContent = 'Everything'; $('#recipes').className = 'grid'; $('#recipes').innerHTML = Object.values(ITEMS).filter(it => ![21, 22, 34, 35, 40, 41, 42, 47].includes(it.id) && it.name.toLowerCase().includes(q)).map(it => this.slot({ id: it.id, n: 1 }, `data-g="${it.id}"`)).join(''); return; }
    const can = r => near.has(r.st) && Object.entries(r.in).every(([i, n]) => G.count(+i) >= n); $('#makeT').textContent = 'Craft'; $('#recipes').className = '';
    const know = r => Object.keys(r.in).some(i => G.got.has(+i));
    $('#recipes').innerHTML = RECIPES.map((r, k) => [r, k, can(r)]).filter(([r]) => know(r) && ITEMS[r.out].name.toLowerCase().includes(q)).sort((a, b) => b[2] - a[2]).map(([r, k, ok]) => `<button class="rec" data-r="${k}" ${ok ? '' : 'aria-disabled="true"'}><img src="${icon(r.out)}" alt=""><span><strong>${ITEMS[r.out].name}${r.n > 1 ? ' ×' + r.n : ''}</strong><small>${Object.entries(r.in).map(([i, n]) => `<i class="${G.count(+i) >= n ? '' : 'no'}">${n} ${ITEMS[i].name}</i>`).join(', ')}${r.st ? `<em class="${near.has(r.st) ? '' : 'no'}">at a ${ITEMS[r.st].name.toLowerCase()}</em>` : ''}</small></span></button>`).join('') || '<p>Pick something up and the things you can make with it appear here.</p>';
  },
  craft(k, all) { const r = RECIPES[k]; let made = 0; do { if (!this.near().has(r.st) || !Object.entries(r.in).every(([i, n]) => G.count(+i) >= n)) break; for (const [i, n] of Object.entries(r.in)) G.take(+i, n); const l = G.give(r.out, r.n); if (l) dropItem(r.out, l, G.p.x, G.p.y + 1, G.p.z); made++; } while (all && made < 20); if (made) Snd.play('craft'); this.pack(); this.goal(); },
  click(arr, i, right, shift) {
    const s = arr[i]; if (shift && s && !this.cur) { arr[i] = null; let n = s.n; if (arr === G.inv && this.crate !== null) { const c = crates[this.crate]; for (const q of c) if (q && q.id === s.id) { const k = Math.min(n, maxStack(s.id) - q.n); q.n += k; n -= k; } const e = c.indexOf(null); if (n && e >= 0) { c[e] = { id: s.id, n }; n = 0; } if (n) G.inv[i] = { id: s.id, n }; } else if (arr === G.inv) { const [a, b] = i < 9 ? [9, 36] : [0, 9]; let e = -1; for (let k = a; k < b; k++) if (!arr[k]) { e = k; break; } arr[e < 0 ? i : e] = s; } else { n = G.give(s.id, n); if (n) arr[i] = { id: s.id, n }; } }
    else if (!this.cur) { if (!s) return; if (right && s.n > 1) { const k = Math.ceil(s.n / 2); s.n -= k; this.cur = { id: s.id, n: k }; } else { this.cur = s; arr[i] = null; } }
    else if (!s) { if (right && this.cur.n > 1) { arr[i] = { id: this.cur.id, n: 1 }; this.cur.n--; } else { arr[i] = this.cur; this.cur = null; } }
    else if (s.id === this.cur.id && s.n < maxStack(s.id)) { const k = Math.min(right ? 1 : this.cur.n, maxStack(s.id) - s.n); s.n += k; this.cur.n -= k; if (!this.cur.n) this.cur = null; } else { arr[i] = this.cur; this.cur = s; }
    const c = $('#cur'); c.style.display = this.cur ? 'block' : 'none'; if (this.cur) c.innerHTML = `<img src="${icon(this.cur.id)}" alt="">` + (this.cur.n > 1 ? `<b>${this.cur.n}</b>` : ''); Snd.play('click'); this.pack(); this.dirty = true;
  },
  map() {
    const c = $('#chart'), g = c.getContext('2d'), im = g.createImageData(W, D); c.width = W; c.height = D;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let y = H - 1; while (y >= 0 && !getB(x, y, z)) y--; const i = (z * W + x) * 4, q = y < 0 ? [236, 214, 222] : COL[getB(x, y, z)][0], k = y < 0 ? 1 - .08 * noise2(x * .06, z * .06) : .62 + y / 110; for (let j = 0; j < 3; j++) im.data[i + j] = q[j] * k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
    for (const b of beacons) { g.beginPath(); g.arc(b.x, b.z, 4.5, 0, 7); g.fillStyle = b.lit ? '#ffd34f' : '#2b1a35'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
    const p = G.p; g.save(); g.translate(p.x, p.z); g.rotate(-p.yaw); g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 5); g.lineTo(0, 2.5); g.lineTo(-4.5, 5); g.closePath(); g.fillStyle = '#e5386d'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.stroke(); g.restore();
    $('#mapList').innerHTML = beacons.map(b => `<li class="${b.lit ? 'lit' : ''}">${BIOMES[b.b].name}<span>${b.lit ? 'Lit' : b.fed + ' of ' + SHARDS + ' shards'}</span></li>`).join('');
  },
  options() { for (const k of ['far', 'sens', 'vol', 'music', 'res']) $('#o-' + k).value = opt[k]; $('#seedShow').textContent = `Seed ${G.seed}, day ${G.day}`; },
  tick(dt) {
    if (G.mode !== 'play') return; if (this.dirty) { this.dirty = false; this.bar(); if (this.panel === 'pack') this.pack(); this.goal(); }
    const p = G.p; $('#hp i').style.width = p.hp * 5 + '%'; $('#food i').style.width = p.food * 5 + '%'; $('#hp').setAttribute('aria-valuenow', Math.ceil(p.hp)); $('#food').setAttribute('aria-valuenow', Math.ceil(p.food)); $('#air').hidden = p.air >= 9.9 || G.creative; $('#air i').style.width = Math.max(0, p.air * 10) + '%';
    this.hintT -= dt; $('#hint').style.opacity = this.hintT > 0 ? 1 : 0; $('#wet').style.opacity = getB(Math.floor(p.x), Math.floor(eyeY()), Math.floor(p.z)) === 22 ? 1 : 0;
    const boss = mobs.find(m => m.type === 'boss'); $('#boss').hidden = !boss; if (boss) $('#boss i').style.width = boss.hp / boss.K.hp * 100 + '%';
    this.slow = (this.slow || 0) - dt; if (this.slow > 0) return; this.slow = .2; this.goal();
    const t = beacons.filter(b => !b.lit).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; $('#compass').hidden = !t; if (t) { const a = Math.atan2(t.x + .5 - p.x, -(t.z + .5 - p.z)) + p.yaw; $('#needle').style.transform = `rotate(${a}rad)`; $('#where').textContent = `${BIOMES[t.b].name} beacon, ${Math.hypot(t.x - p.x, t.z - p.z) | 0} m`; }
    const h = (G.t * 24 + 6) % 24; $('#clock').textContent = `Day ${G.day}, ${String(h | 0).padStart(2, '0')}:${String((h % 1 * 6 | 0) * 10).padStart(2, '0')}`; $('#lamps').innerHTML = beacons.map(b => `<i class="${b.lit ? 'on' : ''}"></i>`).join('');
  },
};
document.addEventListener('mousedown', e => {
  const s = e.target.closest('.slot,.rec'); if (!s) return; const d = s.dataset, right = e.button === 2; if (s.closest('#bar')) { G.sel = +d.i; UI.dirty = true; UI.named(); return; } if (UI.panel !== 'pack') return; e.preventDefault();
  if (d.r) UI.craft(+d.r, e.shiftKey); else if (d.g) { if (UI.cur) { UI.cur = null; $('#cur').style.display = 'none'; } else { const id = +d.g, e2 = G.inv.slice(0, 9).indexOf(null), n = maxStack(id); G.inv[e2 < 0 ? G.sel : e2] = { id, n }; UI.dirty = true; Snd.play('pick'); } UI.pack(); } else if (d.c) UI.click(crates[UI.crate], +d.c, right, e.shiftKey); else UI.click(G.inv, +d.i, right, e.shiftKey);
});
document.addEventListener('keydown', e => { const s = document.activeElement; if (e.code === 'Enter' && s && s.matches('.slot,.rec')) { e.preventDefault(); s.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); } });
document.addEventListener('mousemove', e => { const c = $('#cur'), t = $('#tip'); c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; const s = UI.panel === 'pack' && !touch && e.target.closest && e.target.closest('.slot'); let id = 0; if (s) { const d = s.dataset; id = d.g ? +d.g : ((d.c ? crates[UI.crate][d.c] : G.inv[d.i]) || {}).id; } t.style.display = id ? 'block' : 'none'; if (id) { const it = ITEMS[id]; t.textContent = it.name + (it.dmg ? `, ${it.dmg} damage` : '') + (it.food ? `, restores ${it.food} supper` : '') + (it.tip ? '. ' + it.tip : ''); t.style.left = Math.min(e.clientX + 14, innerWidth - 250) + 'px'; t.style.top = e.clientY + 16 + 'px'; } });
$('#find').addEventListener('input', () => UI.pack());
for (const k of ['far', 'sens', 'vol', 'music', 'res']) $('#o-' + k).addEventListener('input', e => { opt[k] = +e.target.value; store.set(OPT, opt); Snd.set(opt.vol, opt.music); if (k === 'res') resize(); });
const busy = fn => { $('#wait').hidden = false; setTimeout(() => { fn(); $('#wait').hidden = true; }, 60); };
const seedOf = s => { s = s.trim(); if (!s) return Math.random() * 1e9 | 0; if (/^\d+$/.test(s)) return +s % 4294967296; let h = 7; for (const c of s) h = Math.imul(h, 31) + c.codePointAt(0) | 0; return h >>> 0; };
const act = {
  cont() { const s = store.get(SAVE); if (s) busy(() => { loadWorld(s.seed, s); start(s.creative, s); }); }, fresh() { if (store.get(SAVE) && !$('#new').dataset.sure) { $('#new').dataset.sure = 1; $('#warn').hidden = false; return; } begin(false); }, build() { if (store.get(SAVE) && !$('#new').dataset.sure) { $('#new').dataset.sure = 1; $('#warn').hidden = false; return; } begin(true); },
  resume() { UI.close(true); }, close() { UI.close(true); }, respawn() { G.respawn(); grab(); }, title() { G.save(); location.reload(); }, pack() { UI.panel === 'pack' ? UI.close() : UI.open('pack'); }, map() { UI.open('map'); }, pause() { UI.open('pause'); },
};
function begin(c) { const s = seedOf($('#seed').value); busy(() => { store.del(SAVE); loadWorld(s); start(c); G.save(); }); }
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { Snd.start(); Snd.set(opt.vol, opt.music); act[b.dataset.act](); if (['cont', 'fresh', 'build'].includes(b.dataset.act) && $('#warn').hidden) grab(); } });
resize(); { const s = store.get(SAVE); $('#cont').hidden = !s; loadWorld(s ? s.seed : 20261); G.t = .07; }
$('#wait').hidden = true; if (window.claude?.hot?.snapshot) claude.hot.snapshot(() => { G.save(); return {}; });
requestAnimationFrame(frame);
