import { THREE, renderer, sound, clamp } from './core.js';
import { gooToy, pressToy } from './goo.js';
import { soapToy } from './soap.js';
import { coilToy } from './coil.js';
import { washToy } from './wash.js';
import { popToy } from './pop.js';
import { clothToy } from './cloth.js';
import { grassToy } from './grass.js';
const $ = id => document.getElementById(id), make = { goo: gooToy, soap: soapToy, coil: coilToy, cloth: clothToy, grass: grassToy, press: pressToy, wash: washToy, pop: popToy }, toys = {}, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = null, id = '', token = 0, dirty = true;
const ui = { refresh() { dirty = true; } };
function controls() {
  const box = $('controls'); box.replaceChildren(...cur.controls().map(c => {
    if (c.button) { const b = document.createElement('button'); b.textContent = c.button; b.className = 'act'; if ('pressed' in c) b.setAttribute('aria-pressed', c.pressed); b.onclick = () => { c.run(); controls(); dirty = true; }; return b; }
    const f = document.createElement('div'), l = document.createElement('span'), g = document.createElement('div'); f.className = 'pick'; l.textContent = c.label; g.className = 'seg'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', c.label);
    g.append(...c.options.map(([v, t]) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', v === c.value); b.onclick = () => { const k = [...g.children].indexOf(b), n = [...box.children].indexOf(f); c.set(v); controls(); box.children[n]?.querySelectorAll('button')[k]?.focus({ preventScroll: true }); dirty = true; }; return b; })); f.append(l, g); return f;
  }));
}
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, scale)); renderer.setSize(w, h, false); if (cur) { cur.cam.aspect = w / h; view(); cur.resized?.(); } }
// keep the subject clear of the panel at the bottom
function view() { const w = innerWidth, h = innerHeight, b = $('dock').offsetHeight, t = innerHeight < 520 ? 40 : 104, off = Math.max(0, (b - t) / 2); cur.cam.aspect = w / h; cur.cam.setViewOffset(w, h, 0, off, w, h); }
let scale = 2, avg = 1 / 60, tick = 0, info = false, warned = false;
// which graphics chip the browser really gave us: laptops often hand pages the weak built-in one
const chip = (() => { try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return ''; } })(), soft = /swiftshader|llvmpipe|basic render|software/i.test(chip), weak = /intel|radeon\(tm\) graphics|vega \d+ graphics/i.test(chip) && !/arc/i.test(chip), nice = (chip.match(/(NVIDIA|AMD|Intel|Apple|Radeon|Mali|Adreno|SwiftShader)[^,(]*(\([^)]*\)[^,(]*)?/i)?.[0] || chip || 'unknown').replace(/ Direct3D.*| vs_.*/, '').trim();
function speed() { const f = Math.round(1 / avg); if (info) $('stat').textContent = `${f} frames a second on ${nice}`; else if (!warned && T > 6 && f < 45 && (soft || weak)) { warned = true; $('stat').textContent = soft ? 'Your browser is not using your graphics card. Turn on graphics acceleration in its settings, then restart it.' : `Your browser is using ${nice}. For a smoother ride, set it to High performance in Windows Settings, Display, Graphics.`; $('stat').hidden = false; setTimeout(() => { if (!info) $('stat').hidden = true; }, 14000); } }
$('spd').onclick = () => { info = !info; $('spd').setAttribute('aria-pressed', info); $('stat').hidden = !info; speed(); };
async function open(n) {
  if (!make[n]) n = 'goo'; if (n === id) return; const k = ++token; id = n; cur?.stop?.(); document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + n ? (a.setAttribute('aria-current', 'page'), a.scrollIntoView({ block: 'nearest', inline: 'center' })) : a.removeAttribute('aria-current'));
  if (!toys[n]) { $('wait').hidden = false; await new Promise(r => setTimeout(r, 30)); try { toys[n] = await make[n](ui); } catch (e) { console.error(e); if (k === token) $('wait').textContent = 'This toy could not start in this browser. Try another one below.'; return; } }
  if (k !== token) return; $('wait').hidden = true; cur = toys[n]; cur.cam.aspect = innerWidth / innerHeight; cur.start(); controls(); view(); dirty = true; window.toy = cur;
}
addEventListener('hashchange', () => open(location.hash.slice(1))); document.querySelector('nav').onclick = e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); try { history.replaceState(null, '', a.getAttribute('href')); } catch { } open(a.hash.slice(1)); } };
const c = $('c'), p = new THREE.Vector2(), at = e => p.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); let held = null;
addEventListener('pointerdown', () => sound.unlock(), true); addEventListener('keydown', () => sound.unlock(), true); addEventListener('pointerup', () => sound.unlock(), true);
c.onpointerdown = e => { if (held !== null || !cur) return; held = e.pointerId; try { c.setPointerCapture(held); } catch { } cur.pointer('down', at(e)); }; c.onpointermove = e => { if (cur && (held === null || held === e.pointerId)) cur.pointer('move', at(e)); }; const up = e => { if (e.pointerId === held) { held = null; cur?.pointer('up', at(e)); } }; c.onpointerup = up; c.onpointercancel = up; c.oncontextmenu = e => e.preventDefault();
const key = (e, on) => { if (!cur || e.target.closest?.('button,a') || e.repeat && e.key === ' ') return; const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { cur.arrow?.(d, on); if (on) cur.nudge?.(d); e.preventDefault(); } else if (e.key === ' ') { cur.key?.(on); e.preventDefault(); } }; addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
$('snd').onclick = () => { sound.set(!sound.on); $('snd').setAttribute('aria-pressed', sound.on); $('snd').textContent = sound.on ? 'Sound on' : 'Sound off'; };
addEventListener('resize', size); new ResizeObserver(() => cur && view()).observe($('dock')); size();
let t0 = performance.now(), T = 0, slow = 0, lt = null, lh = null;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - t0) / 1000; t0 = t; if (!cur || document.hidden) return; const dt = clamp(raw, .001, 1 / 20); T += dt; cur.update(dt, T); cur.cam.updateProjectionMatrix(); renderer.render(cur.scene, cur.cam);
  // drop the resolution a little if this device can't keep up
  avg += (Math.min(raw, .25) - avg) * .04; if (raw > 1 / 45) slow++; else slow = Math.max(0, slow - 1); if (slow > 45 && scale > .75) { scale = Math.min(scale, devicePixelRatio) > 1.5 ? 1.5 : Math.min(scale, devicePixelRatio) > 1 ? 1 : .75; slow = 0; size(); }
  if ((tick = (tick + 1) % 30) === 0) speed();
  const a = cur.title, h = cur.hint; if (a !== lt) { $('title').textContent = lt = a; } if (h !== lh) $('hint').textContent = lh = h; if (dirty) dirty = false;
  const k = cur.callout?.(), o = $('call'); o.toggleAttribute('hidden', !k); if (k) { const x = (k.x * .5 + .5) * innerWidth, y = (.5 - k.y * .5) * innerHeight, w = o.offsetWidth || 170, X = clamp(x + Math.min(120, innerWidth * .14), 12, innerWidth - w - 12), Y = clamp(y + 40, 90, innerHeight - $('dock').offsetHeight - 80); o.style.transform = `translate(${X}px,${Y}px)`; $('ca').textContent = k.a; $('cb').textContent = k.b; $('cl').setAttribute('x1', x); $('cl').setAttribute('y1', y); $('cl').setAttribute('x2', X); $('cl').setAttribute('y2', Y + 34); $('cd').setAttribute('cx', x); $('cd').setAttribute('cy', y); } $('line').toggleAttribute('hidden', !k);
}
requestAnimationFrame(frame); open(location.hash.slice(1) || 'goo');
