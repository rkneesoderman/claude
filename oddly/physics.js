// Loads a compiled solver: the quilt and grass (solver/toys.c) or the jelly (solver/jelly.c).
const load = (file, name) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = `solver/${file}.wasm.js`; s.onerror = no; s.onload = async () => { try { ok((await WebAssembly.instantiate(Uint8Array.from(atob(self[name]), c => c.charCodeAt(0)))).instance.exports); } catch (e) { no(e); } }; document.head.append(s); });
let p, j; export const physics = () => p ||= load('toys', 'TOYS_WASM'); export const jellySolver = () => j ||= load('jelly', 'JELLY_WASM');
// One shared copy of Rapier (rigid bodies) for the soap and the dominoes.
let r; export const rapier = () => r ||= import('./lib/rapier.es.js').then(async m => { await m.default.init(); return m.default; });
