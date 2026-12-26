{
const $ = id => document.getElementById(id);
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
const inkOn = h => lum(h) > .2 ? '#17130f' : '#ffffff';

/* ---------- square textures (CSS backgrounds laid over the square colour) ---------- */
const K = a => `rgba(0,0,0,${a})`, W = a => `rgba(255,255,255,${a})`;
const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
const turb = (freq, oct, m, seed = 3) => svg(320, 320, `<filter id='n' x='0' y='0' width='1' height='1'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${m}'/></filter><rect width='320' height='320' filter='url(#n)' opacity='.3'/>`);
const line = (d, w, h, sw = 2, a = .18, c = '#000') => svg(w, h, `<path d='${d}' fill='none' stroke='${c}' stroke-width='${sw}' stroke-opacity='${a}'/>`);
// [background-image, background-size, squares it applies to: a all / d dark only / l light only]
const TEX = {
  grain: [turb('.012 .22', 3, '1.9 0 0 0 -.78'), '320px'], marble: [turb('.012 .02', 5, '3.4 0 0 0 -1.6', 8), '320px'], noise: [turb('.7', 2, '1.3 0 0 0 -.5'), '320px'],
  brush: [turb('.004 .6', 2, '1.6 0 0 0 -.62'), '320px'],
  crack: [line('M0 14L22 24L30 48L60 56M30 48L20 80M60 56L80 40M22 24L40 0', 80, 80, 1.6, .4), '100%'],
  hatch: [`repeating-linear-gradient(45deg,#111 0 1.5px,transparent 1.5px 6px)`, '', 'd'],
  facet: [`linear-gradient(135deg,${W(.35)} 50%,transparent 50%),linear-gradient(45deg,transparent 50%,${K(.1)} 50%)`, ''],
  leaf: [svg(60, 60, `<path d='M8 52Q8 12 52 8Q52 48 8 52ZM8 52L40 20' fill='#000' fill-opacity='.09' stroke='#000' stroke-opacity='.18' stroke-width='2'/>`), '100%', 'd'],
  petal: [svg(60, 60, `<g fill='#fff' fill-opacity='.42' stroke='#000' stroke-opacity='.14'>${[0, 72, 144, 216, 288].map(a => `<ellipse cx='30' cy='17' rx='7.5' ry='12' transform='rotate(${a} 30 30)'/>`).join('')}</g><circle cx='30' cy='30' r='4' fill='#000' fill-opacity='.2'/>`), '100%', 'd'],
  wave: [line('M0 6Q10 -2 20 6T40 6M0 16Q10 8 20 16T40 16', 40, 20, 2.4, .5, '#fff'), '50% 25%', 'd'],
  stripe: [`repeating-linear-gradient(90deg,${K(.08)} 0 12.5%,transparent 12.5% 25%)`, '', 'd'],
  rain: [`repeating-linear-gradient(110deg,${W(.22)} 0 1.5px,transparent 1.5px 9px)`, ''],
  bevel: [`linear-gradient(${W(.35)},${W(.35)}),linear-gradient(${W(.35)},${W(.35)}),linear-gradient(${K(.24)},${K(.24)}),linear-gradient(${K(.24)},${K(.24)})`, '100% 9%,9% 100%,100% 9%,9% 100%;0 0,0 0,0 100%,100% 0'],
  chip: [svg(60, 60, `<g fill='#2b140c' fill-opacity='.72'><ellipse cx='12' cy='14' rx='3' ry='4.6' transform='rotate(30 12 14)'/><ellipse cx='46' cy='12' rx='3' ry='4.6' transform='rotate(-40 46 12)'/><ellipse cx='50' cy='46' rx='3' ry='4.6'/><ellipse cx='12' cy='48' rx='3' ry='4.6' transform='rotate(70 12 48)'/></g>`), '100%', 'l'],
  dots: [`radial-gradient(circle,${W(.5)} 32%,transparent 36%)`, '20% 20%', 'd'],
  zig: [line('M-2 14L10 4L20 14L30 4L42 14', 40, 18, 3.4, .45, '#fff'), '50% 25%', 'd'],
  stud: [`radial-gradient(circle at 47% 45%,${W(.3)} 38%,${K(.25)} 42%,transparent 50%)`, '50% 50%'],
  bubble: [svg(60, 60, `<g fill='none' stroke='#fff' stroke-width='2' stroke-opacity='.75'><circle cx='16' cy='20' r='7'/><circle cx='42' cy='13' r='4'/><circle cx='44' cy='42' r='9'/><circle cx='18' cy='46' r='4'/></g>`), '100%', 'd'],
  stitch: [svg(60, 60, `<rect x='5' y='5' width='50' height='50' rx='6' fill='none' stroke='#fff' stroke-width='2' stroke-dasharray='5 3.4' stroke-opacity='.9'/>`), '100%', 'd'],
  scan: [`repeating-linear-gradient(${K(.13)} 0 1.5px,transparent 1.5px 4px)`, ''],
  gridl: [`linear-gradient(${W(.32)} 1px,transparent 1px),linear-gradient(90deg,${W(.32)} 1px,transparent 1px)`, '25% 25%'],
  ring: [`repeating-radial-gradient(circle,transparent 0 8%,${W(.3)} 8% 12%)`, '', 'd'],
  fan: [`repeating-radial-gradient(circle at 50% 100%,transparent 0 11%,rgba(226,178,84,.75) 11% 14%)`, '', 'd'],
  weave: [`repeating-linear-gradient(${W(.2)} 0 2px,transparent 2px 4px),repeating-linear-gradient(90deg,${K(.12)} 0 2px,transparent 2px 4px)`, ''],
  plaid: [`linear-gradient(90deg,transparent 30%,${K(.3)} 30% 50%,transparent 50% 74%,rgba(255,220,90,.7) 74% 78%,transparent 78%),linear-gradient(transparent 30%,${K(.3)} 30% 50%,transparent 50% 74%,rgba(255,220,90,.7) 74% 78%,transparent 78%)`, ''],
  tess: [`linear-gradient(${W(.55)} 1.5px,transparent 1.5px),linear-gradient(90deg,${W(.55)} 1.5px,transparent 1.5px),conic-gradient(${K(.1)} 25%,transparent 0 50%,${W(.14)} 0 75%,transparent 0)`, '20% 20%,20% 20%,40% 40%'],
  knit: [line('M0 2L8 9L16 2', 16, 11, 3.4, .16), '20% 14.28%'],
  scale: [`radial-gradient(circle at 50% 0,transparent 56%,${K(.28)} 58% 66%,transparent 68%)`, '33.3% 25%', 'd'],
  crater: [`radial-gradient(circle at 30% 34%,${K(.14)} 13%,transparent 15%),radial-gradient(circle at 72% 66%,${K(.12)} 18%,transparent 20%),radial-gradient(circle at 74% 22%,${K(.12)} 7%,transparent 9%)`, ''],
  rain2: [`repeating-linear-gradient(135deg,rgba(255,180,205,.4) 0 12%,rgba(255,240,160,.5) 12% 24%,rgba(170,225,190,.45) 24% 36%)`, '', 'l'],
  scrib: [line('M-2 14L20 -2M-2 28L40 -2M-2 42L60 -2M6 58L62 14M24 60L62 30M42 60L62 46', 60, 60, 1.5, .5, '#5b77a8'), '100%', 'd'],
  fade: [`linear-gradient(${W(.28)},${K(.16)})`, ''],
  split2: [`linear-gradient(45deg,transparent 50%,${W(.2)} 50%)`, '', 'd'],
};
function sqStyle(s, dark, i) {
  let css = `--c:${dark ? s.dark : s.light}`;
  const t = TEX[s.pat];
  if (t && (!t[2] || (t[2] === 'd') === dark)) {
    const [size, pos] = t[1].split(';');
    css += `;background-image:${t[0].replace(/'/g, '%27').replace(/"/g, '&quot;')}`;
    if (size) css += `;background-size:${size}`;
    if (pos) css += `;background-position:${pos};background-repeat:no-repeat`;
    else if (size === '320px') css += `;background-position:${(i * 83) % 320}px ${(i * 137) % 320}px`;
  }
  return css;
}

/* ---------- state ---------- */
let style = STYLES[0], cat = 'All', flipped = false, moves = [], states = [fromFen(START)];
let spot = 'poolrooms', vs = 'medium', me = true; // computer level (or 'friend'), and whether you play White
let V = null, loading = null, thinking = 0, worker = null;
const is3 = () => !!(V && style.d3);
const nudge = (el, v) => is3() ? V.kick(el, v) : kick(el, v);
let sel = -1, focus = 52, options = legal(states[0]), end = verdict(states), els = {}, drag = null, pending = null;
const now = () => states[states.length - 1];
const pos = i => { const j = flipped ? 63 - i : i; return [j & 7, j >> 3]; };
const place = (el, i) => { if (is3()) return V.place(el, i); const [x, y] = pos(i); el.style.transform = `translate(${x * 100}%,${y * 100}%)`; };
const coord = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const data = () => ({ place: spot, style: style.id, flipped, vs, me, moves: moves.map(m => [m.f, m.t, m.pr || '']) });
const save = () => { try { localStorage.setItem('chess-101', JSON.stringify(data())); } catch {} };

/* ---------- drawing ---------- */
function squares() {
  $('sqs').innerHTML = Array.from({ length: 64 }, (_, n) => { const i = flipped ? 63 - n : n; return `<button class="sq" data-i="${i}" tabindex="-1" style="${sqStyle(style, !!(((i >> 3) + i) & 1), i)}"></button>`; }).join('');
  $('xy').innerHTML = Array.from({ length: 8 }, (_, n) => {
    const a = 4.2 + n * 11.45, f = 'abcdefgh'[flipped ? 7 - n : n], r = flipped ? n + 1 : 8 - n;
    return `<span style="left:${a}%;width:11.45%;bottom:0;height:4.2%">${f}</span><span style="top:${a}%;height:11.45%;left:0;width:4.2%">${r}</span>`;
  }).join('');
}
function pieces() {
  els = {}; $('pcs').innerHTML = ''; if (is3()) V.empty();
  now().b.forEach((p, i) => { if (p) addPiece(p, i); });
}
function addPiece(p, i) {
  const el = document.createElement('div');
  el.className = 'pc'; el.dataset.p = p; if (is3()) V.add(el, p, i); else { el.innerHTML = drawPiece(p, style); place(el, i); }
  $('pcs').append(el); els[i] = el;
}
function marks() {
  const s = now(), last = moves[moves.length - 1], to = options.filter(m => m.f === sel);
  const king = inCheck(s) ? s.b.indexOf(s.w ? 'K' : 'k') : -1;
  for (const q of $('sqs').children) {
    const i = +q.dataset.i, t = to.find(m => m.t === i), p = s.b[i];
    q.className = 'sq' + (last && (i === last.f || i === last.t) ? ' last' : '') + (i === king ? ' chk' : '') + (i === sel ? ' sel' : '') + (t ? (p || t.ep ? ' hit' : ' to') : '');
    q.tabIndex = i === focus ? 0 : -1;
    q.setAttribute('aria-label', coord(i) + (p ? `, ${isW(p) ? 'white' : 'black'} ${NAMES[p.toLowerCase()]}` : ', empty') + (t ? ', can move here' : ''));
  }
  if (is3()) {
    const list = []; for (const q of $('sqs').children) for (const k of ['last', 'chk', 'sel', 'to', 'hit']) if (q.classList.contains(k)) list.push([+q.dataset.i, k]);
    const f = document.activeElement; if (f?.classList.contains('sq') && f.matches(':focus-visible')) list.push([focus, 'focus']);
    V.marks(list);
  }
  $('msg').textContent = thinking ? 'Computer is thinking' : end.over || vs === 'friend' ? end.text : inCheck(s) ? 'You are in check' : 'Your move';
  $('undo').disabled = !moves.length;
  sign();
  const lost = [];
  moves.forEach((m, n) => { const p = states[n].b[m.t] || (m.ep ? (states[n].w ? 'p' : 'P') : ''); if (p) lost.push(p); });
  $('lost').innerHTML = lost.sort((a, b) => isW(b) - isW(a) || 'qrbnp'.indexOf(a.toLowerCase()) - 'qrbnp'.indexOf(b.toLowerCase())).map(p => drawPiece(p, style)).join('');
}
function setStyle(s, keep) {
  style = s; $('note').textContent = '';
  if (s.d3 && !V) load3D(s);
  $('stage').classList.toggle('three', is3());
  if (is3()) V.setStyle(s, flipped);
  const v = { page: s.page, ink: inkOn(s.page), frame: s.frame, fink: inkOn(s.frame), light: s.light, dark: s.dark, w: s.w, b: s.b };
  const dk = v.ink === '#ffffff'; v.soft = dk ? W(.15) : K(.1); v.soft2 = dk ? W(.28) : K(.2);
  for (const k in v) document.documentElement.style.setProperty('--' + k, v[k]);
  document.documentElement.style.colorScheme = dk ? 'dark' : 'light';
  $('board').className = s.shape; $('name').textContent = s.name; $('shake').hidden = !wobbly(); $('turn').hidden = $('place').hidden = !is3();
  squares(); pieces(); marks();
  if (cat !== 'All' && s.group !== cat) { cat = 'All'; gallery(); }
  for (const b of $('list').children) {
    const on = b.dataset.id === s.id; b.setAttribute('aria-pressed', on);
    if (on && !keep) { const L = $('list'), r = b.getBoundingClientRect(), q = L.getBoundingClientRect(); L.scrollBy({ left: r.left - q.left - (q.width - r.width) / 2, top: r.top - q.top - (q.height - r.height) / 2 }); }
  }
  if (location.hash !== '#' + s.id) try { history.replaceState(null, '', '#' + s.id); } catch {}
  save();
  if (wobbly()) wobble(.7);
}
const shown = () => STYLES.filter(s => cat === 'All' || s.group === cat);
function gallery() {
  $('cats').innerHTML = ['All', 'Jelly', '3D', 'Objects', ...Object.keys(GROUPS)].map(c => `<button aria-pressed="${c === cat}">${c}</button>`).join('');
  $('list').innerHTML = shown().map(s => `<button class="th" data-id="${s.id}" aria-pressed="${s === style}">${s.d3 ? `<img class="mini" src="thumbs/${s.id}.jpg" alt="" loading="lazy" width="168" height="168">` : `<div class="mini ${s.shape}" style="--frame:${s.frame}">${
    [0, 1, 1, 0].map((d, i) => `<div class="sq" style="${sqStyle(s, !!d, i)}">${i === 1 ? drawPiece('N', s) : i === 2 ? drawPiece('q', s) : ''}</div>`).join('')}</div>`}${s.name}</button>`).join('');
}

/* ---------- jelly reactions ---------- */
function ripple(from, power) { // neighbours get shoved away from a landing
  const [x, y] = pos(from);
  for (const [i, el] of Object.entries(els)) {
    if (+i === from) continue;
    const [a, b] = pos(+i), d = Math.hypot(a - x, b - y);
    if (d < 3.7) setTimeout(() => nudge(el, { lean: Math.sign(a - x) * 7 * power / d, sq: -2.4 * power / d, rip: 6 * power / d }), d * 45);
  }
}
const wobbly = () => style.set === 'jelly' || (is3() && style.d3.mat === 'jelly');
function wobble(p = 1) {
  if (!wobbly()) return;
  for (const [i, el] of Object.entries(els)) { const [x, y] = pos(+i); setTimeout(() => nudge(el, { lean: 13 * p, sq: 4 * p * (i % 2 ? 1 : -1), rip: 9 * p }), (x + y) * 28); }
}

/* ---------- playing ---------- */
function advance(m) { moves.push(m); states.push(apply(now(), m)); options = legal(now()); end = verdict(states); }
function play(m, dropped) {
  const el = els[m.f], cap = m.ep ? m.t + (now().w ? 8 : -8) : m.t, dead = els[cap], [x0] = pos(m.f), [x1] = pos(m.t);
  if (dead) { delete els[cap]; dead.classList.add('gone'); if (is3()) V.gone(dead); nudge(dead, { sq: -14 }); setTimeout(() => dead.remove(), 220); }
  delete els[m.f]; els[m.t] = el; el.classList.remove('drag'); place(el, m.t);
  if (m.rook) { const r = els[m.rook[0]]; delete els[m.rook[0]]; els[m.rook[1]] = r; place(r, m.rook[1]); nudge(r, { lean: 10 }); }
  advance(m); sel = -1; focus = m.t;
  if (m.pr) { el.dataset.p = now().b[m.t]; if (is3()) V.swap(el, el.dataset.p); else el.innerHTML = drawPiece(el.dataset.p, style); }
  if (!dropped) nudge(el, { lean: -9 * Math.sign(x1 - x0), sq: 3 });
  setTimeout(() => { if (els[m.t] === el) { nudge(el, { sq: -8, rip: 8, lean: 6 * Math.sign(x1 - x0) }); ripple(m.t, dead ? 1.5 : 1); } }, dropped ? 60 : is3() ? 330 : 190);
  marks(); save(); think();
}
function tryMove(f, t, dropped) {
  const ms = options.filter(m => m.f === f && m.t === t);
  if (!ms.length) return false;
  if (ms.length === 1) { play(ms[0], dropped); return true; }
  pending = ms; place(els[f], t); els[f].classList.remove('drag');
  const box = $('promo').firstElementChild;
  box.innerHTML = ms.map((m, i) => `<button data-n="${i}" aria-label="${NAMES[m.pr]}">${drawPiece(now().w ? m.pr.toUpperCase() : m.pr, style)}</button>`).join('');
  $('promo').hidden = false; box.firstElementChild.focus(); sign();
  return true;
}
function cancelPromo() { if (!pending) return; place(els[pending[0].f], pending[0].f); pending = null; $('promo').hidden = true; sel = -1; marks(); }
$('promo').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return cancelPromo();
  const m = pending[b.dataset.n]; pending = null; $('promo').hidden = true; play(m);
};
$('promo').onkeydown = e => { if (e.key === 'Escape') cancelPromo(); };
const mine = i => !pending && !end.over && (vs === 'friend' || now().w === me) && own(now().b[i], now().w);
function tap(i) {
  if (sel >= 0 && sel !== i && tryMove(sel, i)) return;
  sel = mine(i) && sel !== i ? i : -1; focus = i; marks();
  nudge(els[i], { lean: 7, sq: -4, rip: 6 });
}
function hitSquare(e, ground) {
  if (is3()) return V.pick(e.clientX, e.clientY, ground);
  const r = $('in').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
  if (x < 0 || y < 0 || x > 7 || y > 7) return -1;
  return flipped ? 63 - (y * 8 + x) : y * 8 + x;
}
$('in').onpointerdown = e => {
  if (e.button || pending || drag) return;
  const i = hitSquare(e, sel >= 0 && options.some(m => m.f === sel && m.t === V?.pick?.(e.clientX, e.clientY, true)));
  if (i < 0 && !is3()) return;
  drag = { i, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, on: false, id: e.pointerId };
  $('in').setPointerCapture(e.pointerId);
};
$('in').onpointermove = e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!mine(drag.i)) { // nothing to pick up here, so in 3D this turns the board
    if (is3() && (drag.orbit ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5)) { V.orbit(e.clientX - drag.lx, e.clientY - drag.ly); drag.lx = e.clientX; drag.ly = e.clientY; }
    return;
  }
  const el = els[drag.i];
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    drag.on = true; lift(drag.i);
  }
  const r = $('in').getBoundingClientRect(), s = r.width / 8;
  if (is3()) V.drag(el, e.clientX, e.clientY); else el.style.transform = `translate(${e.clientX - r.left - s / 2}px,${e.clientY - r.top - s / 2}px)`;
  nudge(el, { lean: -(e.clientX - drag.lx) / s * 6, sq: -(e.clientY - drag.ly) / s * 2.4 });
  drag.lx = e.clientX; drag.ly = e.clientY;
};
function lift(i) { sel = i; marks(); els[i].classList.add('drag'); nudge(els[i], { sq: 5 }); }
function putDown(i, t) {
  if (t >= 0 && t !== i && tryMove(i, t, true)) return;
  const el = els[i]; if (!el) return;
  el.classList.remove('drag'); place(el, i); sel = -1; marks(); nudge(el, { sq: -7, rip: 7 });
}
function drop(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!d.on) { if (!cancel && !d.orbit) { if (d.i >= 0) tap(d.i); else { sel = -1; marks(); } } return; }
  putDown(d.i, cancel ? -1 : hitSquare(e, true));
}
$('in').onpointerup = e => drop(e); $('in').onpointercancel = e => drop(e, true);
$('sqs').onclick = e => { if (e.detail === 0) { const q = e.target.closest('.sq'); if (q) { tap(+q.dataset.i); $('sqs').querySelector('[tabindex="0"]')?.focus(); } } };
$('sqs').onkeydown = e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key === 'Escape') { sel = -1; marks(); }
  if (!d) return;
  e.preventDefault();
  const [x, y] = pos(focus), a = x + d[0], b = y + d[1];
  if (a < 0 || b < 0 || a > 7 || b > 7) return;
  focus = flipped ? 63 - (b * 8 + a) : b * 8 + a; marks();
  $('sqs').querySelector('[tabindex="0"]').focus();
};

/* ---------- controls ---------- */
function reset(ms = []) {
  cancelPromo(); drag = null; thinking = 0; moves = []; states = [fromFen(START)]; sel = -1; options = legal(now());
  for (const [f, t, pr] of ms) { const m = options.find(m => m.f === f && m.t === t && (m.pr || '') === (pr || '')); if (!m) break; moves.push(m); states.push(apply(now(), m)); options = legal(now()); }
  end = verdict(states);
}
const redraw = () => { squares(); pieces(); marks(); save(); };
$('new').onclick = () => { reset(); redraw(); wobble(.6); think(); };
$('undo').onclick = () => { const d = data().moves; d.pop(); while (vs !== 'friend' && d.length && (d.length % 2 === 0) !== me) d.pop(); reset(d); redraw(); think(); };
$('flip').onclick = () => { cancelPromo(); flipped = !flipped; if (is3()) V.flip(flipped); redraw(); };
$('shake').onclick = () => wobble(1.2);
const step = d => { cancelPromo(); const l = shown(), i = l.indexOf(style); setStyle(l[(i + d + l.length) % l.length]); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('rand').onclick = () => { cancelPromo(); const l = STYLES.filter(s => s !== style); setStyle(l[Math.floor(Math.random() * l.length)]); };
$('list').onclick = e => { const b = e.target.closest('.th'); if (b) { cancelPromo(); setStyle(STYLES.find(s => s.id === b.dataset.id), true); } };
$('cats').onclick = e => { const b = e.target.closest('button'); if (b) { cat = b.textContent; gallery(); $('list').scrollTo(0, 0); } };
$('vs').onchange = e => { vs = e.target.value; thinking = 0; $('me').disabled = vs === 'friend'; sel = -1; marks(); save(); think(); };
$('me').onchange = e => { cancelPromo(); me = e.target.value === 'w'; thinking = 0; sel = -1; if (flipped === me) $('flip').onclick(); else marks(); save(); think(); };

/* ---------- computer opponent ---------- */
const eng = chessEngine();
function think() {
  if (vs === 'friend' || end.over || now().w === me || thinking) return;
  const id = thinking = Math.random(), t0 = Date.now(), s = now(), level = vs;
  const seen = states.filter(x => x.w !== s.w).map(eng.boardString);
  marks();
  const answer = r => setTimeout(() => {
    if (thinking !== id) return; // undone, restarted or switched meanwhile
    thinking = 0;
    play(options.find(m => m.f === r?.f && m.t === r?.t && (m.pr || '') === r?.pr) || options[0]);
  }, Math.max(0, 600 - (Date.now() - t0)));
  const here = () => setTimeout(() => answer(eng.pick(s, level, seen)), 60);
  try {
    worker ||= new Worker(URL.createObjectURL(new Blob([`const e=(${chessEngine})();onmessage=m=>postMessage([m.data[3],e.pick(...m.data)])`], { type: 'text/javascript' })));
    worker.onmessage = e => { if (e.data[0] === id) answer(e.data[1]); };
    worker.onerror = e => { e.preventDefault(); here(); };
    worker.postMessage([s, level, seen, id]);
  } catch { here(); }
}

/* ---------- 3D ---------- */
function load3D() {
  if (style.d3) $('note').textContent = 'Loading 3D';
  return loading ||= new Promise((ok, no) => { const t = document.createElement('script'); t.src = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'; t.onload = ok; t.onerror = no; document.head.append(t); })
    .then(() => { V = make3D($('gl3')); V.game = vrGame; self.V3 = V; V.room(spot); })
    .then(() => { if (style.d3) { cancelPromo(); setStyle(style, true); } })
    .catch(() => { loading = null; V = null; if (style.d3) $('note').textContent = '3D could not start here, so this is the flat version'; });
}
/* ---------- VR ---------- */
const LEVELS = ['easy', 'medium', 'hard', 'friend'], cap = t => t[0].toUpperCase() + t.slice(1);
const vrInfo = () => ({
  name: style.name, msg: pending ? 'Promote to' : $('msg').textContent,
  buttons: pending ? [...pending.map((m, i) => ['pro' + i, cap(NAMES[m.pr])]), ['procancel', 'Take back']]
    : [['new', 'New game'], ['undo', 'Undo', !moves.length], ['vs', vs === 'friend' ? 'Two players' : cap(vs)], ['me', me ? 'Play White' : 'Play Black', vs === 'friend'], ['prev', 'Last style'], ['next', 'Next style'], ['flip', 'Swap sides'], ['rand', 'Shuffle'], ['place', PLACES[spot === 'poolrooms' ? 'backrooms' : 'poolrooms']], ['exit', 'Leave VR']],
});
function sign() { if (V?.inVR) V.panel(vrInfo()); }
let held = -1, wasSel = false;
const vrGame = {
  mine, tap(i) { if (pending) return; if (i < 0) { sel = -1; marks(); } else tap(i); },
  target(pick) { const g = pick(true); return sel >= 0 && options.some(m => m.f === sel && m.t === g) ? g : pick(false); }, // a chosen piece may go to a square behind a tall one
  lift(i) { wasSel = sel === i; held = i; lift(i); },
  drop(i, t) { held = -1; putDown(i, t); },
  choose(i) { held = -1; const el = els[i]; if (!el) return; el.classList.remove('drag'); place(el, i); sel = wasSel ? -1 : i; focus = i; marks(); }, // a quick press selects
  button(id) {
    if (held >= 0) return;
    const set = (el, v) => { $(el).value = v; $(el).onchange({ target: $(el) }); };
    if (id === 'procancel') cancelPromo(); else if (id.startsWith('pro')) { const m = pending?.[+id.slice(3)]; if (m) { pending = null; $('promo').hidden = true; play(m); } }
    else if (id === 'vs') set('vs', LEVELS[(LEVELS.indexOf(vs) + 1) % 4]);
    else if (id === 'me') set('me', me ? 'b' : 'w');
    else if (id === 'place') set('place', spot === 'poolrooms' ? 'backrooms' : 'poolrooms');
    else if (id === 'rand') { const l = STYLES.filter(s => s.d3 && s !== style); setStyle(l[Math.random() * l.length | 0]); }
    else if (id === 'prev' || id === 'next') { const l = STYLES.filter(s => s.d3); setStyle(l[(l.indexOf(style) + (id === 'next' ? 1 : -1) + l.length) % l.length]); }
    else if (id === 'exit') V.exit(); else $(id).onclick();
    sign();
  },
  left() { $('vr').textContent = 'Enter VR'; setStyle(style); },
};
let canVR = false;
navigator.xr?.isSessionSupported?.('immersive-vr').then(ok => { canVR = ok; if (ok) load3D(); }).catch(() => {});
$('vr').onclick = async () => {
  if (V?.inVR) return V.exit();
  if (!canVR) { $('note').textContent = self !== top ? 'VR cannot start inside this page. Open the game at its own web address in your headset browser' : isSecureContext ? 'No VR headset found. Open this page in your headset browser' : 'VR needs a secure https address'; return; }
  try {
    const session = navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); // must be asked for right in the click
    const [s] = await Promise.all([session, load3D()]);
    if (!V) { s.end(); throw 0; }
    cancelPromo();
    const go = style.d3 ? style : STYLES.find(x => x.id === (style.set === 'jelly' ? 'jelly-3d' : 'marble-hall'));
    if (go !== style) setStyle(go);
    await V.enter(s, vrInfo()); setStyle(style); $('vr').textContent = 'Leave VR';
  } catch { $('note').textContent = 'VR did not start. Try again'; }
};
$('place').onchange = e => { spot = e.target.value; save(); V?.room(spot); sign(); };
$('turn').onclick = () => V.orbit(-70, 0);
const byHash = () => STYLES.find(s => s.id === location.hash.slice(1));
addEventListener('hashchange', () => { const s = byHash(); if (s && s !== style) setStyle(s); });

function start(d) {
  if (!d?.moves) try { d = JSON.parse(localStorage.getItem('chess-101')); } catch {}
  if (Array.isArray(d?.moves)) reset(d.moves);
  flipped = !!d?.flipped; me = d?.me !== false;
  vs = ['friend', 'easy', 'medium', 'hard'].includes(d?.vs) ? d.vs : moves.length ? 'friend' : 'medium'; // games saved before the computer existed were for two
  if (PLACES[d?.place]) spot = d.place; $('place').value = spot;
  $('vs').value = vs; $('me').value = me ? 'w' : 'b'; $('me').disabled = vs === 'friend';
  gallery(); setStyle(byHash() || STYLES.find(s => s.id === d?.style) || STYLES[0]); think();
}
const hot = window.claude?.hot;
hot?.snapshot?.(data);
hot?.ready ? hot.ready(start) : start(hot?.data);
}
