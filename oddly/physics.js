// Loads the quilt and grass solver (solver/toys.c).
let p; export const physics = () => p ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'solver/toys.wasm.js'; s.onerror = no; s.onload = async () => { try { ok((await WebAssembly.instantiate(Uint8Array.from(atob(self.TOYS_WASM), c => c.charCodeAt(0)))).instance.exports); } catch (e) { no(e); } }; document.head.append(s); });
// One shared copy of Rapier (rigid bodies) for the soap and the dominoes.
let r; export const rapier = () => r ||= import('./lib/rapier.es.js').then(async m => { await m.default.init(); return m.default; });
