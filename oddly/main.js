import { THREE, renderer, sound, clamp, phone } from './core.js';
import { gooToy, pressToy } from './goo.js';
import { soapToy } from './soap.js';
import { coilToy } from './coil.js';
import { washToy } from './wash.js';
import { poolToy } from './pool.js';
import { popToy } from './pop.js';
import { clothToy } from './cloth.js';
import { grassToy } from './grass.js';
import { dominoToy } from './dominoes.js';
import { beadsToy } from './beads.js';
import { jellyToy } from './jelly.js';
import { musicToy } from './music.js';
import { sandToy } from './sand.js';
import { glassToy } from './glass.js';
import { shredderToy } from './shredder.js';
import { latheToy } from './lathe.js';
import { peelToy } from './peel.js';
import { wreckToy } from './wreck.js';
import { zenToy } from './zen.js';
const $ = id => document.getElementById(id), make = { goo: gooToy, soap: soapToy, coil: coilToy, cloth: clothToy, grass: grassToy, dominoes: dominoToy, beads: beadsToy, press: pressToy, jelly: jellyToy, music: musicToy, sand: sandToy, glass: glassToy, shredder: shredderToy, wash: washToy, pool: poolToy, pop: popToy, lathe: latheToy, peel: peelToy, wreck: wreckToy, zen: zenToy }, toys = {}, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// every toy in menu order: name, and what you do there
const LIST = [['goo', 'Goo', 'Drop thick or runny paint'], ['soap', 'Soap', 'Slice, cube and peel soap'], ['sand', 'Sand', 'Cut and crumble kinetic sand'], ['lathe', 'Lathe', 'Carve spinning wood'], ['peel', 'Peel', 'Pull the film off new things'], ['pool', 'Pool', 'Clean out a green pool'], ['press', 'Press', 'Crush things in a hydraulic press'], ['coil', 'Coil', 'Roll a steel coil over cars'], ['shredder', 'Shredder', 'Feed cars to the rollers'], ['wreck', 'Wreck', 'Swing a wrecking ball'], ['zen', 'Zen', 'A steel ball draws in sand'], ['wash', 'Wash', 'Scrape a rug, blast a mosaic'], ['glass', 'Glass', 'Slice or smash glass fruit'], ['jelly', 'Jelly', 'Drop and poke wobbly jelly'], ['music', 'Music', 'A marble that plays tunes'], ['dominoes', 'Dominoes', 'Draw a line, knock it down'], ['beads', 'Beads', 'Pour beads into a picture'], ['cloth', 'Cloth', 'Drop a quilt on stairs'], ['grass', 'Grass', 'Push a bar through soft grass'], ['pop', 'Pop', 'Pop bubble wrap']];
let cur = null, id = '', token = 0, dirty = true;
const ui = { room: .7, refresh() { dirty = true; }, redraw() { if (cur) controls(); } };
// on small screens the panel is one row: the main choice, More, and the main button
const small = matchMedia('(max-width:600px),(max-height:520px)'), more = document.createElement('button'), top_ = $('top'); let full = false; more.id = 'more';
const setMore = v => { full = v; more.textContent = v ? 'Less' : 'More'; more.setAttribute('aria-expanded', v); $('controls').classList.toggle('open', v); }; more.onclick = () => setMore(!full); setMore(false); small.onchange = () => { setMore(false); if (cur) controls(); };
function controls() {
  const box = $('controls'), list = cur.controls(), end = list.length - 1; box.replaceChildren(...list.map((c, i) => {
    if (c.button) { const b = document.createElement('button'); b.textContent = c.button; b.className = i === end ? 'act go' : 'act'; if ('pressed' in c) b.setAttribute('aria-pressed', c.pressed); b.onclick = () => { c.run(); controls(); dirty = true; }; return b; }
    const f = document.createElement('div'), l = document.createElement('span'), g = document.createElement('div'); f.className = 'pick'; l.textContent = c.label; g.className = 'seg'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', c.label);
    g.append(...c.options.map(([v, t]) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', v === c.value); b.onclick = () => { const k = [...g.children].indexOf(b), n = [...box.children].indexOf(f); c.set(v); controls(); box.children[n]?.querySelectorAll('button')[k]?.focus({ preventScroll: true }); dirty = true; }; return b; })); f.append(l, g); return f;
  }), more); (small.matches ? box : $('dock')).append(top_);
  box.querySelectorAll('.seg').forEach(g => { const b = g.querySelector('[aria-pressed=true]'); if (b) g.scrollLeft = b.offsetLeft - g.offsetLeft - (g.clientWidth - b.offsetWidth) / 2; });
}
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, scale)); renderer.setSize(w, h, false); if (cur) { cur.cam.aspect = w / h; view(); cur.resized?.(); } }
// keep the subject clear of the panel at the bottom
function view() { if (small.matches && full) return; const w = innerWidth, h = innerHeight, b = $('dock').offsetHeight, t = innerHeight < 520 ? 62 : 104; ui.room = clamp((h - b - t) / h, .4, 1); const off = Math.max(0, (b - t) / 2); cur.cam.aspect = w / h; cur.cam.setViewOffset(w, h, 0, off, w, h); }
let scale = phone ? 1.5 : 2, avg = 1 / 60, tick = 0, info = false, warned = false;
// which graphics chip the browser really gave us: laptops often hand pages the weak built-in one
const chip = (() => { try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return ''; } })(), soft = /swiftshader|llvmpipe|basic render|software/i.test(chip), weak = /intel|radeon\(tm\) graphics|vega \d+ graphics/i.test(chip) && !/arc/i.test(chip), nice = (chip.match(/(NVIDIA|AMD|Intel|Apple|Radeon|Mali|Adreno|SwiftShader)[^,(]*(\([^)]*\)[^,(]*)?/i)?.[0] || chip || 'unknown').replace(/ Direct3D.*| vs_.*/, '').trim();
function speed() { const f = Math.round(1 / avg); if (info) $('stat').textContent = `${f} frames a second on ${nice}`; else if (!warned && T > 6 && f < 45 && (soft || weak)) { warned = true; $('stat').textContent = soft ? 'Your browser is not using your graphics card. Turn on graphics acceleration in its settings, then restart it.' : `Your browser is using ${nice}. For a smoother ride, set it to High performance in Windows Settings, Display, Graphics.`; $('stat').hidden = false; setTimeout(() => { if (!info) $('stat').hidden = true; }, 14000); } }
$('spd').onclick = () => { info = !info; $('spd').setAttribute('aria-pressed', info); $('stat').hidden = !info; speed(); };
async function open(n) {
  if (!make[n]) n = 'goo'; if (n === id) return; const k = ++token; id = n; cur?.stop?.(); beside();
  if (!toys[n]) { $('wait').hidden = false; await new Promise(r => setTimeout(r, 30)); try { toys[n] = await make[n](ui); } catch (e) { console.error(e); if (k === token) $('wait').textContent = 'This toy could not start in this browser. Try another one below.'; return; } }
  if (k !== token) return; $('wait').hidden = true; cur = toys[n]; sound.prepare(n); setMore(false); cur.cam.aspect = innerWidth / innerHeight; cur.start(); controls(); view(); dirty = true; window.toy = cur; if (!reduce) c.animate([{ opacity: 0 }, { opacity: 1 }], 380);
}
// the menu: a picture of every toy. The one you were playing waits, silent, until you come back to it.
const menu = $('menu'), near = d => LIST[(LIST.findIndex(x => x[0] === id) + d + LIST.length) % LIST.length], go = (n, add) => { try { history[add ? 'pushState' : 'replaceState'](null, '', '#' + n); } catch { } route(n); };
function beside() { for (const [b, d, f] of [['prev', -1, n => '\u2039 ' + n], ['next', 1, n => n + ' \u203a']]) { const [, n] = near(d); $(b).textContent = f(n); $(b).setAttribute('aria-label', (d < 0 ? 'Previous toy: ' : 'Next toy: ') + n); } }
$('cards').append(...LIST.map(([k, n, t], i) => { const a = document.createElement('a'), m = new Image(480, 320), b = document.createElement('b'), s = document.createElement('span'); a.href = '#' + k; m.alt = ''; m.decoding = 'async'; if (i > 7) m.loading = 'lazy'; m.src = `img/${k}.webp`; b.textContent = n; s.textContent = t; a.append(m, b, s); return a; }));
function show(v) {
  if (menu.hidden === !v) return; if (v && held !== null) { held = null; extra.clear(); cur?.pointer('up', p); } menu.hidden = !v; for (const e of [c, $('dock')]) e.inert = v; sound.hush(v); $('back').hidden = !cur;
  if (v) { $('wait').hidden = true; let at = null; for (const a of $('cards').children) if (a.hash === '#' + id) { a.setAttribute('aria-current', 'page'); at = a; } else a.removeAttribute('aria-current'); menu.scrollTop = 0; at?.focus(); } else c.focus({ preventScroll: true });
}
function route(n) { if (make[n]) { show(false); open(n); } else show(true); }
$('cards').onclick = e => { const a = e.target.closest('a'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(a.hash.slice(1), true); } };
$('all').onclick = () => go('menu', true); $('back').onclick = () => go(id, true); $('prev').onclick = () => go(near(-1)[0]); $('next').onclick = () => go(near(1)[0]);
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden && cur) go(id, true); }); addEventListener('hashchange', () => route(location.hash.slice(1)));
const c = $('c'), p = new THREE.Vector2(), at = e => p.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); let held = null; const extra = new Set;
c.addEventListener('webglcontextrestored', () => location.reload()); // phones drop graphics memory in the background
addEventListener('pointerdown', () => sound.unlock(), true); addEventListener('keydown', () => sound.unlock(), true); addEventListener('pointerup', () => sound.unlock(), true);
c.onpointerdown = e => {
  if (!cur) return; if (full) setMore(false); if (held !== null) { if (cur.multi) { extra.add(e.pointerId); cur.pointer('down', at(e)); } return; } held = e.pointerId; try { c.setPointerCapture(held); } catch { } cur.pointer('down', at(e)); }; c.onpointermove = e => { if (cur && (held === null || held === e.pointerId || extra.has(e.pointerId))) cur.pointer('move', at(e)); }; const up = e => { if (extra.delete(e.pointerId)) return; if (e.pointerId === held) { held = null; if (extra.size) { held = [...extra][0]; extra.delete(held); return; } cur?.pointer('up', at(e)); } }; c.onpointerup = up; c.onpointercancel = up; c.oncontextmenu = e => e.preventDefault();
const key = (e, on) => { if (!cur || !menu.hidden || e.target.closest?.('button,a') || e.repeat && e.key === ' ') return; const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { cur.arrow?.(d, on); if (on) cur.nudge?.(d); e.preventDefault(); } else if (e.key === ' ') { cur.key?.(on); e.preventDefault(); } }; addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
$('snd').onclick = () => { sound.set(!sound.on); $('snd').setAttribute('aria-pressed', sound.on); $('snd').textContent = sound.on ? 'Sound on' : 'Sound off'; };
addEventListener('resize', size); new ResizeObserver(() => cur && view()).observe($('dock')); size();
let t0 = performance.now(), T = 0, slow = 0, lt = null, lh = null;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - t0) / 1000; t0 = t; if (!cur || document.hidden || !menu.hidden) return; const dt = clamp(raw, .001, 1 / 20); T += dt; cur.update(dt, T); cur.cam.updateProjectionMatrix(); renderer.render(cur.scene, cur.cam);
  // drop the resolution a little if this device can't keep up
  avg += (Math.min(raw, .25) - avg) * .04; if (raw > 1 / 45) slow++; else slow = Math.max(0, slow - 1); if (slow > 45 && scale > .75) { scale = Math.min(scale, devicePixelRatio) > 1.5 ? 1.5 : Math.min(scale, devicePixelRatio) > 1 ? 1 : .75; slow = 0; size(); cur.cam.updateProjectionMatrix(); renderer.render(cur.scene, cur.cam); }
  if ((tick = (tick + 1) % 30) === 0) speed();
  const a = cur.title, h = cur.hint; if (a !== lt) { $('title').textContent = lt = a; } if (h !== lh) $('hint').textContent = lh = h; if (dirty) dirty = false;
  const k = cur.callout?.(), o = $('call'); o.toggleAttribute('hidden', !k); if (k) { const x = (k.x * .5 + .5) * innerWidth, y = (.5 - k.y * .5) * innerHeight, w = o.offsetWidth || 170, X = clamp(x + Math.min(120, innerWidth * .14), 12, innerWidth - w - 12), Y = clamp(y + 40, 90, innerHeight - $('dock').offsetHeight - 80); o.style.transform = `translate(${X}px,${Y}px)`; $('ca').textContent = k.a; $('cb').textContent = k.b; $('cl').setAttribute('x1', x); $('cl').setAttribute('y1', y); $('cl').setAttribute('x2', X); $('cl').setAttribute('y2', Y + 34); $('cd').setAttribute('cx', x); $('cd').setAttribute('cy', y); } $('line').toggleAttribute('hidden', !k);
}
requestAnimationFrame(frame); route(location.hash.slice(1));
