// A block of wood spinning on a lathe. The grain is solid all the way through, so every cut shows what is really inside.
import { THREE, studio, sound, buzz, clamp, lerp, rand, ease, smooth, solid, steel, roundedBox, phone } from './core.js';
const L = 2.1, N = phone ? 170 : 260, A = 72, HALF = .74, RMAX = HALF * Math.SQRT2, RMIN = .13, FLOOR = -1.5;
const WOOD = {
  Walnut: { a: [.36, .185, .09], b: [.125, .055, .026] }, Cherry: { a: [.56, .235, .1], b: [.3, .095, .04] }, Maple: { a: [.78, .57, .34], b: [.56, .34, .16] },
  Rainbow: { a: [.8, .5, .3], b: [.5, .3, .2], stripes: 1 }
};
const PLY = [[.8, .06, .12], [.95, .33, .03], [.96, .7, .06], [.1, .5, .22], [.03, .36, .62], [.32, .1, .5], [.92, .85, .7]];
export function latheToy(ui) {
  const st = studio({ block: false, turn: 0, wall: 0x6f8a86 }), S = st.scene, cam = new THREE.PerspectiveCamera(30, 1, .1, 200); st.key.position.set(5, 7.5, 12); st.key.shadow.radius = 4; Object.assign(st.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  { const low = new THREE.DirectionalLight(0xffe2c0, 1.1); low.position.set(-4, -3, 9); S.add(low); }
  const iron = new THREE.MeshPhysicalMaterial({ color: 0x24505a, roughness: .35, metalness: .3, clearcoat: .6 }), bright = steel({ roughness: .24 }), add = (g, m, x, y, z, p = S) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  // bench and machine
  const bench = solid(new THREE.MeshPhysicalMaterial({ roughness: .55, clearcoat: .25, clearcoatRoughness: .4 }), 'float pl=floor(vP.z*.9);vec3 q=vec3(vP.x*.5+pl*7.3,vP.y,vP.z*5.);float g=fbm(q*2.2+fbm(q)*1.5);vec3 c=mix(vec3(.34,.19,.1),vec3(.62,.41,.24),g);c*=.8+.3*vn(vec3(vP.x*3.,vP.y,vP.z*70.));c*=1.-.6*smoothstep(.03,.0,abs(fract(vP.z*.9)-.5)-.47);diffuseColor.rgb=c;');
  add(new THREE.BoxGeometry(30, .3, 9), bench, 0, FLOOR - .15, 0);
  for (const z of [-.34, .34]) add(roundedBox(6.6, .26, .3, .04), iron, 0, FLOOR + .15, z); add(roundedBox(1.2, 2.3, 1.35, .14), iron, -L - 1.05, FLOOR + 1.15, 0); add(roundedBox(.8, 1.95, .95, .12), iron, L + 1.15, FLOOR + .98, 0);
  const chuck = new THREE.Group(); S.add(chuck); const cy = (r0, r1, l, m, x, p) => { const g = new THREE.CylinderGeometry(r0, r1, l, 48); g.rotateZ(-Math.PI / 2); return add(g, m, x, 0, 0, p); }; cy(.46, .5, .26, bright, -L - .28, chuck); cy(.16, .16, .3, bright, -L - .5, chuck); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const j = add(roundedBox(.26, .17, .2, .03), bright, -L - .06, Math.cos(a) * .3, Math.sin(a) * .3, chuck); j.rotation.x = a; }
  cy(.02, .17, .4, bright, L + .16, chuck); cy(.17, .17, .55, bright, L + .6, chuck);
  // the blank: a grid round the axis, pushed in or out to whichever is smaller, the square block or the carved outline
  const g = new THREE.BufferGeometry(), row = A + 1, cols = N + 5, pos = new Float32Array(cols * row * 3), nor = new Float32Array(pos.length), oil = new Float32Array(cols * row), I = []; for (let i = 0; i < cols - 1; i++)for (let j = 0; j < A; j++) { const a = i * row + j; I.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('oil', new THREE.BufferAttribute(oil, 1)); g.setIndex(I);
  const U = { ca: { value: new THREE.Color() }, cb: { value: new THREE.Color() }, ply: { value: 0 } }, body = `
    vec3 p=vP; vec3 c; float fine=vn(p*vec3(2.5,75.,75.)); if(ply>.5){float k=p.y*8.+100.;float n=floor(k),f=fract(k);float m=mod(n,7.);
      ${PLY.map((q, i) => `${i ? 'else ' : ''}if(m<${i}.5)c=vec3(${q.map(x => x.toFixed(2))});`).join('')} c*=.84+.26*fine; c*=1.-.45*smoothstep(.07,.0,min(f,1.-f));}
    else{ vec2 w=vec2(fbm(p*vec3(.5,1.1,1.1)+3.),fbm(p*vec3(.5,1.1,1.1)+9.)); float d=length(p.yz+vec2(.75,-.5)+w*.55)*8.5+p.x*.12; float f=fract(d)+.0; float ring=smoothstep(0.,.8,f)*(1.-smoothstep(.86,1.,f)); c=mix(ca,cb,ring*.85); c*=.8+.36*fine; float kn=length((p-vec3(.55,.35,.3))*vec3(1.,1.6,1.6)); c=mix(c,cb*.45,smoothstep(.3,.08,kn)); }
    c*=mix(1.12,.72,v_oil); c=mix(c,c*c*1.5,v_oil*.35); rough=mix(.72,.16,v_oil); diffuseColor.rgb=c;`;
  const wood = add(g, solid(new THREE.MeshPhysicalMaterial({ roughness: .7, clearcoat: .12, clearcoatRoughness: .4 }), body, U, 'ATTR float oil;'), 0, 0, 0); wood.frustumCulled = false;
  const r = new Float32Array(N), gloss = new Float32Array(N), sq = Array.from({ length: row }, (_, j) => { const a = j / A * Math.PI * 2; return HALF / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); }), sn = sq.map((_, j) => Math.sin(j / A * Math.PI * 2)), cs = sq.map((_, j) => Math.cos(j / A * Math.PI * 2)), dx = 2 * L / (N - 1); let dirty = true;
  function build() {
    const R = (i, j) => i < 0 || i >= N ? 0 : Math.min(sq[j], r[i]); let q = 0;
    for (let c = 0; c < cols; c++) { // two extra rings at each end close the block off flat
      const end = c < 2 ? -1 : c > N + 1 ? 1 : 0, i = clamp(c - 2, 0, N - 1), x = -L + i * dx, z = c === 0 || c === cols - 1;
      for (let j = 0; j <= A; j++, q++) {
        const u = z ? .02 : R(i, j), k = q * 3; pos[k] = x; pos[k + 1] = cs[j] * u; pos[k + 2] = sn[j] * u; oil[q] = gloss[i];
        if (end) { nor[k] = end; nor[k + 1] = nor[k + 2] = 0; continue; } const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), sx = (R(b, j) - R(a, j)) / ((b - a) * dx), j0 = (j + A - 1) % A, j1 = (j + 1) % A, st = (R(i, j1) - R(i, j0)) / (2 * Math.PI * 2 / A) / u, l = 1 / Math.hypot(1, sx, st); nor[k] = -sx * l; nor[k + 1] = (cs[j] + sn[j] * st) * l; nor[k + 2] = (sn[j] - cs[j] * st) * l;
      }
    } for (const n of ['position', 'normal', 'oil']) g.attributes[n].needsUpdate = true; dirty = false;
  }
  // tools: the tip sits at the origin and the handle leans back towards you
  const tools = {}, hold = new THREE.Group(); S.add(hold); const handle = new THREE.MeshPhysicalMaterial({ color: 0xa8521c, roughness: .3, clearcoat: 1 }), lean = new THREE.Group(); lean.rotation.x = 1.92; hold.add(lean);
  { const mk = (n, f) => { const o = new THREE.Group(); f(o); lean.add(o); tools[n] = o; }, grip = o => { const p = [[0, 1.5], [.075, 1.5], [.085, 1.62], [.1, 1.7], [.085, 1.95], [.125, 2.4], [.11, 2.95], [.06, 3.1], [0, 3.12]].map(q => new THREE.Vector2(...q)); add(new THREE.LatheGeometry(p, 28), handle, 0, 0, 0, o); };
    mk('Gouge', o => { const g = new THREE.CylinderGeometry(.15, .1, 1.55, 20, 1, true, -.9, 1.8); g.translate(0, .77, 0); const m = add(g, steel({ side: THREE.DoubleSide, roughness: .2 }), 0, 0, -.1, o); m.rotation.y = 0; grip(o); });
    mk('Point', o => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.13, .24); s.lineTo(.1, 1.55); s.lineTo(-.1, 1.55); s.lineTo(-.13, .24); const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelSize: .008, bevelThickness: .008 }); g.translate(0, 0, -.025); add(g, steel({ roughness: .2 }), 0, 0, 0, o); grip(o); });
    mk('Sand', o => { const m = add(roundedBox(.62, .5, .3, .05), new THREE.MeshStandardMaterial({ color: 0xb0522a, roughness: 1 }), 0, .1, 0, o); m.rotation.x = -.75; const k = add(roundedBox(.5, .4, .22, .08), handle, 0, .27, .1, o); k.rotation.x = -.75; });
    mk('Polish', o => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; p.push(new THREE.Vector2(Math.sin(a) * .28 * (1 + .1 * Math.sin(a * 7)), .24 - Math.cos(a) * .24)); } add(new THREE.LatheGeometry(p, 24), new THREE.MeshStandardMaterial({ color: 0xf1e6cf, roughness: 1 }), 0, 0, 0, o); }); }
  const rest = add(roundedBox(3.9, .09, .12, .03), bright, 0, -1.2, .62); add(roundedBox(.2, .5, .2, .03), iron, 0, -1.42, .62);
  // shavings: thin curls that fall and stay on the bench
  const MAX = phone ? 420 : 1100, curl = (() => { const P = [], I = [], n = 26; for (let i = 0; i <= n; i++) { const a = i / n * 9.5, q = .05 + .0052 * a; for (const s of [0, 1]) P.push(a * .012 + s * .085, Math.cos(a) * q, Math.sin(a) * q); if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; })();
  const chips = new THREE.InstancedMesh(curl, new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide }), MAX), fly = Array(MAX).fill(null), o = new THREE.Object3D(), col = new THREE.Color(); chips.frustumCulled = false; chips.castShadow = chips.receiveShadow = true; o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < MAX; i++) { chips.setMatrixAt(i, o.matrix); chips.setColorAt(i, col.set(0xffffff)); } S.add(chips); let ci = 0, owe = 0;
  const pile = new Float32Array(40); // how deep the shavings already lie along the bench
  const spit = (x, y, k) => { const i = ci++ % MAX, W = WOOD[kind], c = W.stripes ? PLY[Math.random() * 7 | 0] : W.a.map((v, q) => lerp(v, W.b[q], Math.random() * .5) * 1.5); chips.setColorAt(i, col.setRGB(...c)); chips.instanceColor.needsUpdate = true; fly[i] = { x: x + rand(-.06, .06), y, z: rand(.05, .2), vx: rand(-.8, .8), vy: rand(-.4, 1.6), vz: rand(1.2, 5.2), a: rand(0, 6), b: rand(0, 6), w: rand(-9, 9), s: rand(.5, 1.05) * k }; };
  let kind = 'Walnut', tool = 'Gouge', ang = 0, spin = 0, held = false, tx = 0, ty = -1.4, x = 1.2, ry = 1.45, bite = 0, taken = 0, demo = 0, waited = 0, touched = false, t = 0, zoom = 0; const ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), v = new THREE.Vector3(), whirr = sound.loop('motor', 1000, .5), carve = sound.loop('carve', 1000, .5), rub = sound.loop('cream', 1000, .4);
  function reset() { r.fill(RMAX + .01); gloss.fill(0); ang = Math.PI / 4; spin = 0; taken = 0; owe = 0; ry = 1.45; x = tx = 1.2; ty = -1.45; const W = WOOD[kind]; U.ca.value.setRGB(...W.a); U.cb.value.setRGB(...W.b); U.ply.value = W.stripes ? 1 : 0; fly.fill(null); pile.fill(0); o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < MAX; i++)chips.setMatrixAt(i, o.matrix); chips.instanceMatrix.needsUpdate = true; dirty = true; ui.refresh(); }
  const shapeOf = q => .5 + .2 * Math.sin(q * 2.3 + .5) + .13 * Math.sin(q * 5.1) * smooth(-1.6, 1.4, q);
  function work(px, pr, dt) { // tool tip at px along the wood, pr from the axis. Returns how much came away
    let got = 0; const w = tool === 'Gouge' ? .16 : tool === 'Point' ? .17 : .31, a = Math.max(3, Math.ceil((px - w + L) / dx)), b = Math.min(N - 4, Math.floor((px + w + L) / dx));
    if (tool === 'Gouge' || tool === 'Point') { for (let i = a; i <= b; i++) { const d = Math.abs(-L + i * dx - px) / w, c = pr + (tool === 'Point' ? d * w * 1.15 : (1 - Math.sqrt(1 - d * d)) * w * .9); if (r[i] > c) { got += Math.min(r[i], 1) ** 2 - Math.min(c, 1) ** 2; r[i] = c; gloss[i] = 0; } } }
    else if (tool === 'Sand') { const k = Math.min(.45, 26 * dt); let p = r[Math.max(0, a - 1)]; for (let i = a; i <= b; i++) { const s = 1 - Math.abs(-L + i * dx - px) / w, q = r[i], m = (p + r[i + 1]) / 2; p = q; const n = q > RMAX - .02 ? q - .25 * dt * s : q + (m - q) * k * s; got += Math.abs(n - q) * .2; r[i] = Math.min(q + .0008, n); gloss[i] *= 1 - 2 * dt * s; } }
    else for (let i = a; i <= b; i++) { const s = 1 - Math.abs(-L + i * dx - px) / w; gloss[i] = Math.min(1, gloss[i] + s * 4.5 * dt); got = .001; }
    if (got > 0) dirty = true; return got * dx;
  }
  const at = q => r[clamp(Math.round((q + L) / dx), 3, N - 4)];
  return {
    name: 'Lathe', scene: S, cam, get title() { return ''; }, get hint() { return touched ? { Gouge: 'Push up into the wood and slide along', Point: 'Cut thin grooves and sharp corners', Sand: 'Rub along to smooth out the ridges', Polish: 'Rub on oil until it shines' }[tool] : 'Drag up into the wood, then slide along it'; }, dbg: { r, gloss, get got() { return taken; }, get chips() { return ci; } },
    controls: () => [{ label: 'Tool', value: tool, options: ['Gouge', 'Point', 'Sand', 'Polish'].map(q => [q, q]), set(q) { tool = q; } }, { label: 'Wood', value: kind, options: Object.keys(WOOD).map(q => [q, q]), set(q) { kind = q; reset(); } }, { button: 'New block', run: reset }],
    start() { demo = touched ? 0 : 7; t = 0; reset(); }, stop() { held = false; whirr.set(0); carve.set(0); rub.set(0); },
    pointer(type, ndc) { if (type === 'up') { held = false; return; } ray.setFromCamera(ndc, cam); if (!ray.ray.intersectPlane(pl, v)) return; if (type === 'down') { held = true; demo = 0; if (!touched) { touched = true; ui.refresh(); } if (Math.abs(v.x - x) > .5) ry = Math.max(ry, at(clamp(v.x, -L, L)) + .12); x = clamp(v.x, -L + .1, L - .1); } if (held || demo <= 0) { tx = clamp(v.x, -L + .1, L - .1); ty = held ? Math.min(v.y, -RMIN) : Math.min(v.y, -1.35); } },
    arrow(d, on) { if (on) tx = clamp(tx + d * .12, -L + .1, L - .1); }, key(d) { demo = 0; held = d; if (d) ty = -Math.max(RMIN, at(x) - .12); },
    update(dt) {
      t += dt; spin += (1 - spin) * ease(1.6, dt); ang += spin * 21 * dt;
      let cut = held; if (demo > 0) { demo -= dt; const k = 7 - demo; cut = k > .6 && demo > .3; tx = L * .8 * Math.cos(Math.max(0, k - .6) * 1.55); ty = cut ? -shapeOf(tx) : -1.45; } else if (!held) ty = Math.min(ty, -1.35);
      const px = x, pr = ry, speed = 5.5, lim = speed * dt, D = tx - x; x += clamp(D * ease(22, dt), -lim, lim); const want = -ty, soft = tool === 'Sand' || tool === 'Polish', floor = soft ? Math.max(want, Math.min(at(x), RMAX)) : want;
      const inWood = !soft && ry < at(x) + .02; if (floor < ry) ry = Math.max(floor, ry - (inWood ? 1.1 : 6) * dt); else ry += (floor - ry) * ease(16, dt);
      let got = 0; if (cut) { const n = Math.max(1, Math.ceil(Math.abs(x - px) / .03)); for (let i = 1; i <= n; i++)if (!soft || want < at(x) + .16) got += work(lerp(px, x, i / n), lerp(pr, ry, i / n), dt / n); }
      const rate = got / dt; taken += got; bite += (clamp(rate * 5) - bite) * ease(12, dt);
      if (!soft && got > 0) { owe += Math.min(got * (phone ? 330 : 620), 14); while (owe > 1) { owe--; spit(x, -ry, clamp(.55 + bite * .6)); } if (bite > .3 && Math.random() < .2) buzz(4); }
      if (dirty) build(); wood.rotation.x = chuck.rotation.x = ang;
      hold.position.set(x, -ry - (soft ? .02 : 0), 0); for (const k in tools) tools[k].visible = k === tool; lean.rotation.y = 0; hold.position.y += Math.sin(t * 90) * .004 * bite; rest.position.x = 0;
      const load = smooth(0, .5, bite); whirr.set(.1 * spin, 900 + 500 * spin - 160 * load); carve.set(soft ? 0 : .5 * load, 750 + 700 * clamp(1.2 - ry)); rub.set(soft && cut && got ? .3 : 0, tool === 'Sand' ? 1700 : 700);
      let any = false; for (let i = 0; i < MAX; i++) { const c = fly[i]; if (!c || c.rest) continue; any = true; c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt; c.b += c.w * .6 * dt; const drag = Math.exp(-1.7 * dt); c.vx *= drag; c.vz *= drag; const p = clamp(Math.round((c.x + 4) * 5), 0, 39), f = FLOOR + .05 * c.s + (Math.abs(c.z - 1.3) < 1.1 ? pile[p] : 0); if (c.y < f) { c.y = f; c.rest = 1; pile[p] = Math.min(.16, pile[p] + .0016); } o.position.set(c.x, c.y, c.z); o.rotation.set(c.a, c.b, 0); o.scale.setScalar(c.s); o.updateMatrix(); chips.setMatrixAt(i, o.matrix); } if (any) chips.instanceMatrix.needsUpdate = true;
      const q = Math.tan(cam.fov * Math.PI / 360), d = Math.max(1.75 / q / ui.room, (cam.aspect < 1 ? 2.35 : 3.1) / q / cam.aspect); cam.position.set(0, d * .2, d * .98); cam.lookAt(0, -.28, 0);
    }
  };
}
