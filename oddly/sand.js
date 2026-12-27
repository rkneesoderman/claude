// Kinetic sand: the knife leaves a clean face, then the slice leans over and crumbles.
import { THREE, studio, sound, buzz, clamp, rand, ease, Shake, solid, steel, phone } from './core.js';
import { rapier } from './physics.js';
import { chamferBox, split } from './soap.js';
import { Slices, Blade, mesh } from './slices.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), I = new THREE.Quaternion(), HX = 1.55, HY = .58, HZ = .78;
const wave = (x, y, z) => Math.sin(x * 9.1 + y * 5.3) * Math.sin(y * 11.7 - z * 7.9) * Math.sin(z * 10.3 + x * 6.1) + .5 * Math.sin(x * 23 + z * 17) * Math.sin(y * 21 - x * 9);
export async function sandToy(ui) {
  const R = await rapier(), st = studio({ turn: .0, wall: 0x7f9fb8 }), S = st.set, cam = new THREE.PerspectiveCamera(30, 1, .1, 200), shake = new Shake(); S.rotation.y = -.42;
  const COL = { Rainbow: ['#e8265e', '#ff8a1f', '#ffd52e', '#2fb574', '#2b7de0'], Ocean: ['#0b4f8a', '#1583c4', '#36b8d6', '#9be3e0', '#f4ead0'], Candy: ['#ff5fa2', '#ffd9ea', '#b46cf0', '#ffd9ea', '#ff5fa2'], Green: ['#38a83a', '#38a83a', '#38a83a', '#38a83a', '#38a83a'] };
  let col = 'Rainbow', tool = 'Knife', msg = '', gr = 0, cuts = 0, first = true, hush = 0; const cs = [0, 1, 2, 3, 4].map(() => ({ value: new THREE.Color() })), uni = Object.fromEntries(cs.map((c, i) => ['c' + i, c]));
  // grains: fine speckle and a few that catch the light
  const mat = solid(new THREE.MeshPhysicalMaterial({ roughness: .95, sheen: .4, sheenRoughness: .6 }), `
    vec3 p=v_sp; float k=clamp((p.y+.58)/1.16*5.+.10*sin(p.x*3.1+p.z*2.)+.05*vn(p*22.),0.,4.99); vec3 c=k<1.?c0:k<2.?c1:k<3.?c2:k<4.?c3:c4;
    float a=h31(floor(p*95.)),b=vn(p*48.),d=vn(p*13.); c*=.62+.42*a+.22*(b-.5)+.12*(d-.5); float g=step(.985,h31(floor(p*120.)+3.)); c+=g*.35; diffuseColor.rgb=c; rough=mix(.95,.25,g);`, uni, 'ATTR float skin;ATTR vec3 sp;');
  // lumps are worn round and knobbly, never flat like a chip of glass
  const lump = (f, c) => { let r = 0, n = 0; for (const q of f) for (const p of q.v) { r += p.distanceTo(c); n++; } r /= n; return p => { const d = p.clone().sub(c), l = d.length() || 1, k = l * .5 + r * .34 + wave(p.x, p.y, p.z) * r * .13 + wave(p.z * 2.7, p.x * 2.7, p.y * 2.7) * r * .05; return d.multiplyScalar(k / l).add(c); }; };
  const E = new Slices(R, S, { grip: .8, spin: 2.6, max: 240, mesh: (f, c, x) => new THREE.Mesh(mesh(f, c, x.lump ? { fine: clamp((x.big || .2) * (phone ? .36 : .27), .055, .16), rough: lump(f, c) } : {}), mat) });
  // ---- loose grains on a height map, so they pile up ----
  const N = phone ? 2600 : 6500, gm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .9 }), N), o = new THREE.Object3D(), c = new THREE.Color(); gm.frustumCulled = false; gm.castShadow = gm.receiveShadow = true; S.add(gm);
  const X = new Float32Array(N * 3), U = new Float32Array(N * 3), Z = new Float32Array(N), live = new Uint8Array(N), GN = 56, GH = new Float32Array(GN * GN), HALF = 2.05, cell = v => clamp((v + HALF) / (2 * HALF) * GN | 0, 0, GN - 1); let gi = 0; for (let i = 0; i < N; i++)gm.setColorAt(i, c);
  const shade = y => { const k = clamp((y / (2 * HY)) * 5, 0, 4.99) | 0; return c.copy(cs[k].value).multiplyScalar(rand(.7, 1.1)); };
  function grain(x, y, z, vx, vy, vz, y0) { const i = gi++ % N, j = i * 3; X[j] = x; X[j + 1] = y; X[j + 2] = z; U[j] = vx; U[j + 1] = vy; U[j + 2] = vz; Z[i] = rand(.010, .019); live[i] = 1; gm.setColorAt(i, shade(y0 ?? y)); gm.instanceColor.needsUpdate = true; }
  function grains(dt) { let any = false; for (let i = 0; i < N; i++) { if (!live[i]) continue; any = true; const j = i * 3; U[j + 1] -= 12 * dt; X[j] += U[j] * dt; X[j + 1] += U[j + 1] * dt; X[j + 2] += U[j + 2] * dt; const inn = Math.abs(X[j]) < HALF && Math.abs(X[j + 2]) < HALF && X[j + 1] > -.4;
      if (inn) { let a = cell(X[j]), b = cell(X[j + 2]), h = GH[b * GN + a]; if (X[j + 1] < h + Z[i] * .6) { let best = h, ba = a, bb = b; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = a + p, f = b + q; if (e < 0 || f < 0 || e >= GN || f >= GN) { if (h > .03) { best = -1; ba = e; bb = f; } continue; } if (GH[f * GN + e] < best - .034) { best = GH[f * GN + e]; ba = e; bb = f; } } if (best < h) { X[j] += (ba - a) * .073; X[j + 2] += (bb - b) * .073; U[j] *= .5; U[j + 2] *= .5; U[j + 1] = 0; X[j + 1] = Math.max(best, 0) + Z[i]; } else { live[i] = 0; X[j + 1] = h + Z[i] * .5; GH[b * GN + a] += .0021; } } } else if (X[j + 1] < -7) live[i] = 0;
      o.position.set(X[j], X[j + 1], X[j + 2]); o.rotation.set(i, i * 2, 0); o.scale.setScalar(Z[i]); o.updateMatrix(); gm.setMatrixAt(i, o.matrix); } if (any) gm.instanceMatrix.needsUpdate = true; }
  const yOf = p => p.c.y; const spill = (p, n, k = 1) => { const s = p.size; for (let i = 0; i < n; i++) { const a = V(rand(-.5, .5) * s.x, rand(-.5, .5) * s.y, rand(-.5, .5) * s.z), y0 = p.c.y + a.y + HY; a.applyQuaternion(p.m.quaternion).add(p.m.position); const l = p.b.linvel(); grain(a.x, Math.max(a.y, .03), a.z, l.x * .5 + rand(-.8, .8) * k, l.y * .3 + rand(0, 1.1) * k, l.z * .5 + rand(-.8, .8) * k, y0); } };
  const crunch = g => { for (let i = 0; i < 5; i++)sound.noise({ f: rand(2400, 7200), to: rand(1500, 3000), q: rand(.8, 2.5), dur: rand(.012, .05), gain: g * rand(.12, .3), delay: i * rand(.008, .026), room: .08 }); };
  const blade = new Blade(S, 1.75), stamp = new THREE.Group(); { const a = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .12, 64), steel({ roughness: .25 })), b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, .7, 32), new THREE.MeshPhysicalMaterial({ color: 0x17324a, roughness: .35, clearcoat: .8 })); a.position.y = .06; b.position.y = .45; const k = new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 24), b.material); k.position.y = .85; stamp.add(a, b, k); stamp.traverse(q => q.castShadow = true); S.add(stamp); }
  let sx = 0, sz = 0, sy = 1.9, stampOn = false; const aim = V(0, 0, 0), ray = new THREE.Raycaster(), pl = new THREE.Plane(), BL = { Knife: 1, Comb: 7 };
  function reset() { E.reset(); cs.forEach((q, i) => q.value.set(COL[col][i])); E.add(chamferBox(HX, HY, HZ, .05), V(0, HY + .004, 0), I.clone()); live.fill(0); GH.fill(0); o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < N; i++)gm.setMatrixAt(i, o.matrix); gm.instanceMatrix.needsUpdate = true; msg = ''; cuts = 0; }
  function crumble(p, hard = 1) { // slice to lumps, lumps to grains
    if (E.list.indexOf(p) < 0) return; const vol = p.b.mass(); if (vol < .009) { spill(p, phone ? 14 : 30, .7 * hard); E.drop(p); return; } spill(p, clamp(vol * 900, 12, phone ? 70 : 170) | 0, .7 * hard); const n = Math.min(E.list.length > 110 ? 3 : 12, clamp(Math.round(vol * 22), 2, 12)); const side = Math.sign(p.m.position.x) || 1, gen = (p.gen || 0) + 1, { L, rot, org } = E.crack(p, n), many = E.list.length > (phone ? 70 : 120); E.drop(p);
    for (const q of L) { const h = clamp(q.at.y / (2 * HY)); if (many || q.vol < .004 || Math.random() < (gen > 1 ? .55 : .25)) { for (let i = clamp(q.vol * 2600, 8, phone ? 45 : 110) | 0; i--;) { const a = V(rand(-.4, .4) * q.s.x, rand(-.4, .4) * q.s.y, rand(-.4, .4) * q.s.z).applyQuaternion(rot).add(q.at); grain(a.x, Math.max(a.y, .03), a.z, side * h * rand(0, 1.3) + rand(-.5, .5), rand(0, .8), rand(-.8, .8), q.c.y + rand(-.4, .4) * q.s.y + HY); } continue; }
      const o = E.add(q.f, org, rot, { lump: true, gen, big: Math.max(q.s.x, q.s.y, q.s.z) }); if (!o) continue; o.b.setLinvel({ x: side * h * rand(.3, 2.1) * hard, y: rand(-.2, .3), z: Math.sign(q.at.z || 1) * rand(0, 1.3) * h * hard }, true); if (gen < 3 && Math.random() < .6) o.fuse = rand(.12, .8); }
    if (hush < 0) { hush = .05; crunch(clamp(.35 + vol, .3, 1)); buzz(8); }
  }
  function setTool(x) { tool = x; if (BL[x]) blade.knife(BL[x], .3); blade.state = null; }
  setTool('Knife'); reset();
  return {
    name: 'Sand', scene: st.scene, cam, get title() { return 'Kinetic sand'; }, get hint() { return msg || (tool === 'Stamp' ? 'Hold to squash it flat' : 'Hold to cut'); }, dbg: { E, crumble },
    controls: () => [{ label: 'Tool', value: tool, options: ['Knife', 'Comb', 'Stamp'].map(x => [x, x]), set: setTool }, { label: 'Colour', value: col, options: Object.keys(COL).map(x => [x, x]), set(x) { col = x; reset(); } }, { button: 'New block', run: reset }],
    start() { first = true; }, stop() { blade.state = null; stampOn = false; },
    pointer(type, ndc) { if (type !== 'up') { ray.setFromCamera(ndc, cam); pl.set(V(0, 1, 0), -.7); const p = ray.ray.intersectPlane(pl, V()); if (p) { S.worldToLocal(p); aim.set(clamp(p.x, -1.9, 1.9), 0, clamp(p.z, -1.4, 1.4)); } } if (type === 'down') first = false; if (type !== 'move') { if (tool === 'Stamp') stampOn = type === 'down'; else blade.press(type === 'down'); } },
    key(d) { first = false; if (tool === 'Stamp') stampOn = d; else blade.press(d); }, nudge(x) { aim.x = clamp(aim.x + x * .12, -1.9, 1.9); },
    update(dt, t) {
      hush -= dt; if (first) aim.x = 1.05 + Math.sin(t * .9) * .12; blade.aim = aim.x; blade.g.visible = tool !== 'Stamp'; stamp.visible = tool === 'Stamp'; let busy = 0;
      if (tool !== 'Stamp') {
        const hit = blade.update(dt, t, 2 * HY + .02, 1.5), n = BL[tool]; busy = blade.inside ? 1 : 0;
        if (busy && (gr -= dt) < 0) { gr = .016; sound.noise({ f: rand(2600, 6800), to: rand(1800, 3400), q: rand(.8, 2), dur: rand(.012, .035), gain: rand(.1, .24), room: .06 }); if (Math.random() < .3) buzz(4); for (let i = 0; i < 4; i++) { const x = blade.x + ((Math.random() * n | 0) - (n - 1) / 2) * .3, z = rand(-HZ, HZ); if (E.list.some(p => Math.abs(p.m.position.x - x) < p.size.x / 2 + .05)) grain(x + rand(-.03, .03), Math.min(blade.y + rand(0, .1), 2 * HY), Math.random() < .5 ? Math.sign(z) * (HZ + .01) : z, rand(-.3, .3), rand(0, .6), Math.sign(z) * rand(0, .8)); } }
        if (hit) { let k = 0; for (let i = 0; i < n; i++) { const r = E.cut(blade.x + (i - (n - 1) / 2) * .3, n > 1 ? .12 : .55); k += r.k; if (n === 1 && r.thin) for (const p of E.list) if (p.cut && !p.lump && p.fuse === undefined) p.fuse = rand(.55, .75); } if (k) { cuts += k; crunch(1); sound.noise({ f: 700, to: 160, dur: .08, gain: .55, type: 'lowpass' }); buzz(16); shake.hit(.25); msg = n > 1 ? 'Seven at once' : ''; for (const p of E.list) if (p.size.x < .5 && !p.lump) { p.fuse = rand(.35, .6) + (n > 1 ? rand(0, .7) : 0); if (n > 1) p.b.setAngvel({ x: 0, y: 0, z: -Math.sign(p.m.position.x || 1) * rand(.4, 1.3) }, true); } } }
      } else {
        const tx = clamp(aim.x, -1.4, 1.4), tz = clamp(aim.z, -1.2, 1.2); if (sy > 1.3 || !stampOn) { sx += (tx - sx) * ease(16, dt); sz += (tz - sz) * ease(16, dt); } const was = sy; sy = stampOn ? Math.max(.06, sy - (sy < 1.2 ? 1.5 : 5) * dt) : sy + (1.75 - sy) * ease(8, dt); stamp.position.set(sx, sy, sz);
        if (stampOn && sy > .07) for (const p of [...E.list]) { const dx = Math.max(0, Math.abs(p.m.position.x - sx) - p.size.x * .5), dz = Math.max(0, Math.abs(p.m.position.z - sz) - p.size.z * .5); if (Math.hypot(dx, dz) > .6) continue; const h = p.lump ? p.m.position.y + Math.min(p.size.x, p.size.y, p.size.z) * .4 : p.m.position.y + p.size.y / 2; if (h > sy) { busy = 1;
          if (p.b.mass() > .5) { // punch out just the part under the stamp
            let q = p; for (const [n, d] of [[V(1, 0, 0), sx - .62], [V(-1, 0, 0), -sx - .62], [V(0, 0, 1), sz - .62], [V(0, 0, -1), -sz - .62]]) { const r = E.halve(q, n, d, .02); if (r) q = r[1]; if (!q) break; } if (q && Math.abs(q.m.position.x - sx) < .7 && E.list.includes(q) && q !== p) crumble(q, .5); else if (q === p) crumble(p, .5); }
          else crumble(p, .6); break; } }
        for (let i = 0; i < GN * GN && stampOn && sy < .3; i++) { const x = (i % GN + .5) / GN * 2 * HALF - HALF, z = ((i / GN | 0) + .5) / GN * 2 * HALF - HALF; if (GH[i] > sy && Math.hypot(x - sx, z - sz) < .62) GH[i] = Math.max(sy - .02, .02); }
        if (stampOn && was > .07 && sy <= .07) { sound.tone({ f: 120, to: 50, dur: .14, gain: .5 }); crunch(1); buzz(20); shake.hit(.35); }
      }
      E.step(dt, (p, v) => { if (hush < 0) { hush = .035; const m = clamp(p.b.mass() * 2, .08, 1); sound.noise({ f: 500 + 900 * (1 - m), to: 160, dur: .06, gain: .5 * m, type: 'lowpass' }); crunch(m * .5); } if (!p.lump && p.size.x < .5 && v > 1) p.fuse = Math.min(p.fuse ?? 9, .02); else if (p.lump && v > 2.6 && p.gen < 3 && E.list.length < 170) p.fuse = .01; });
      let turn = 1; for (const p of [...E.list]) if (p.fuse !== undefined && (p.fuse -= dt) < 0 && turn-- > 0) { p.fuse = undefined; crumble(p); }
      grains(dt); const d = 9.4 * Math.max(1, 1.12 / cam.aspect * .95); cam.position.set(0, d * .52, d * .92); cam.lookAt(0, .32, 0); shake.apply(cam, dt);
    }
  };
}
