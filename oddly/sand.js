// Kinetic sand: one continuous material that takes a clean cut, then leans, stretches and slowly melts onto the stone.
import { THREE, studio, sound, buzz, clamp, rand, ease, Shake, solid, steel, phone } from './core.js';
import { Blade } from './slices.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = phone ? .12 : .108, HX = 1.2, HY = .56, HZ = .7, MAXV = 90000, TOP = 2 * HY;
class Sand {
  constructor() {
    this.q = {}; this.acc = 0; this.mix = { value: 0 }; this.busy = false; try { this.w = new Worker('sand-worker.js'); this.w.onmessage = e => e.data.error ? this.inline() : this.got(e.data); this.w.onerror = () => this.inline(); } catch { this.inline(); }
    const g = this.geo = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'rest', 'ta', 'tb']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(MAXV * 6), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
  }
  async inline() { // workers refused: run it here
    if (this.run || this.loading) return; this.loading = true; this.w?.terminate(); this.w = null; for (const src of ['solver/sand.wasm.js', 'sand-worker.js']) await new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = r; document.head.append(s); });
    this.run = self.makeSand(); if (this.first) this.q = { ...this.first, ...this.q }; this.busy = false;
  }
  step(dt, tool) { this.acc = Math.min(this.acc + dt, 1 / 40); if (this.busy) return; const m = { ...this.q, tool, damp: 9, rate: 180, dt: this.acc }; this.acc = 0; if (this.w) { this.q = {}; this.busy = true; this.w.postMessage(m); } else if (this.run) { this.q = {}; this.busy = true; this.got(this.run(m)); } }
  got(r) { this.busy = false; if (r.idle) { if (this.info) this.info.speed = 0; return; } const g = this.geo; this.info = r; this.mix.value = r.mix; for (const [k, d] of [['position', r.pos], ['normal', r.nor], ['rest', r.rest], ['ta', r.ta], ['tb', r.tb]]) { const a = g.attributes[k]; a.array.set(d); a.clearUpdateRanges(); a.addUpdateRange(0, d.length); a.needsUpdate = true; } g.index.array.set(r.idx); g.index.clearUpdateRanges(); g.index.addUpdateRange(0, r.idx.length); g.index.needsUpdate = true; g.setDrawRange(0, r.idx.length); }
}
export function sandToy(ui) {
  const st = studio({ turn: 0, wall: 0x7f9fb8 }), S = st.set, cam = new THREE.PerspectiveCamera(30, 1, .1, 200), shake = new Shake(), E = new Sand(); S.rotation.y = -.42;
  const COL = { Rainbow: ['#e8265e', '#ff8a1f', '#ffd52e', '#2fb574', '#2b7de0'], Ocean: ['#0b4f8a', '#1583c4', '#36b8d6', '#9be3e0', '#f4ead0'], Candy: ['#ff5fa2', '#ffd9ea', '#b46cf0', '#ffd9ea', '#ff5fa2'], Purple: Array(5).fill('#8a4be0'), Green: Array(5).fill('#38a83a') };
  let col = 'Rainbow', tool = 'Knife', msg = '', gr = 0, first = true, sweep = 0, side = 1, on = false, soft = 0; const cs = [0, 1, 2, 3, 4].map(() => ({ value: new THREE.Color() })), uni = Object.fromEntries(cs.map((c, i) => ['c' + i, c]));
  // matte grains: every speck is one little cube of a tilted lattice, so flat faces never lie along it and flicker
  const TURN = 'const mat3 TW=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);', GR = `vec3 ga=TW*v_ta*${C.toFixed(4)},gb=TW*v_tb*${C.toFixed(4)};float kb=sand_mix,ka=1.-kb,kn=1./sqrt(ka*ka+kb*kb);`;
  const mat = solid(new THREE.MeshPhysicalMaterial({ roughness: 1, specularIntensity: .25 }), `
    ${TURN} ${GR} vec3 p=v_rest*${C.toFixed(4)}; float edge=vn(ga*52.)*ka+vn(gb*52.)*kb-.5; float k=clamp((p.y/${(2 * HY).toFixed(3)}+.5)*5.+.05*sin(p.x*3.1+p.z*2.)+.22*edge,0.,4.99); vec3 c=k<1.?c0:k<2.?c1:k<3.?c2:k<4.?c3:c4;
    float s1=(h31(floor(ga*92.))-.5)*ka+(h31(floor(gb*92.))-.5)*kb, s2=(h31(floor(ga*47.)+7.)-.5)*ka+(h31(floor(gb*47.)+7.)-.5)*kb, s3=(vn(ga*9.)-.5)*ka+(vn(gb*9.)-.5)*kb; c*=.86+(.42*s1+.2*s2+.12*s3)*kn;
    c+=.16*(step(.988,h31(floor(ga*100.)+3.))*ka+step(.988,h31(floor(gb*100.)+3.))*kb); diffuseColor.rgb=c; rough=1.;`, { ...uni, sand_mix: E.mix }, 'ATTR vec3 rest;ATTR vec3 ta;ATTR vec3 tb;');
  const base = mat.onBeforeCompile; mat.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    {vec3 qa=floor(ga*92.),qb=floor(gb*92.);vec3 e=(vec3(h31(qa),h31(qa+9.),h31(qa+21.))-.5)*ka+(vec3(h31(qb),h31(qb+9.),h31(qb+21.))-.5)*kb;normal=normalize(normal+e*.55*kn);}`); };
  const body = new THREE.Mesh(E.geo, mat); body.scale.setScalar(C); body.position.set(-32 * C, -14 * C, -32 * C); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; S.add(body);
  // a few loose grains that fall from the cut and lie where they land
  const N = phone ? 700 : 1600, gm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .9 }), N), o = new THREE.Object3D(), c = new THREE.Color(); gm.frustumCulled = false; gm.castShadow = gm.receiveShadow = true; S.add(gm); const X = new Float32Array(N * 3), U = new Float32Array(N * 3), live = new Uint8Array(N); let gi = 0; for (let i = 0; i < N; i++)gm.setColorAt(i, c);
  function grain(x, y, z, vx, vy, vz) { const i = gi++ % N; X.set([x, y, z], i * 3); U.set([vx, vy, vz], i * 3); live[i] = 1; c.copy(cs[clamp(y / TOP * 5, 0, 4.99) | 0].value).multiplyScalar(rand(.7, 1.1)); gm.setColorAt(i, c); gm.instanceColor.needsUpdate = true; }
  function grains(dt) { let any = 0; for (let i = 0; i < N; i++)if (live[i]) { any = 1; const j = i * 3, z = .009 + i % 7 * .0014; U[j + 1] -= 12 * dt; for (let q = 0; q < 3; q++)X[j + q] += U[j + q] * dt; if (X[j + 1] < z && Math.abs(X[j]) < 2.02 && Math.abs(X[j + 2]) < 2.02 && X[j + 1] > -.4) { X[j + 1] = z; live[i] = 0; } else if (X[j + 1] < -7) live[i] = 0; o.position.set(X[j], X[j + 1], X[j + 2]); o.rotation.set(i, i * 2, 0); o.scale.setScalar(z); o.updateMatrix(); gm.setMatrixAt(i, o.matrix); } if (any) gm.instanceMatrix.needsUpdate = true; }
  const blade = new Blade(S, 1.75), NB = { Knife: 1, Comb: 3 }, GAP = .66, add = (g, m, y, p) => { const q = new THREE.Mesh(g, m); q.position.y = y; q.castShadow = true; p.add(q); return q; }, grip = new THREE.MeshPhysicalMaterial({ color: 0x17324a, roughness: .35, clearcoat: .8 }), RS = .62, RB = .27;
  const stamp = new THREE.Group(); add(new THREE.CylinderGeometry(RS, RS, .12, 64), steel({ roughness: .25 }), .06, stamp); add(new THREE.CylinderGeometry(.09, .13, .7, 32), grip, .45, stamp); add(new THREE.SphereGeometry(.2, 32, 24), grip, .85, stamp); S.add(stamp);
  const ball = add(new THREE.SphereGeometry(RB, 48, 32), steel({ roughness: .07 }), 0, S); let sx = 0, sz = 0, sy = 1.9, poke = null; const pb = V(0, 2, 0), aim = V(0, 0, 0), ray = new THREE.Raycaster(), pl = new THREE.Plane(), v = V(0, 0, 0);
  function reset() { cs.forEach((q, i) => q.value.set(COL[col][i])); const b = { material: [7500, 1800, 1e9, 42 / C, .4, .006, 6 / C, 0], creep: .4, ceil: 1.3, pack: .03, ped: Math.round(2.02 / C), clear: 1, add: [[0, 32, 14 + HY / C, 32, HX / C, HY / C, HZ / C, 0, 0]] }; E.first = b; E.q = { ...b }; live.fill(0); o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < N; i++)gm.setMatrixAt(i, o.matrix); gm.instanceMatrix.needsUpdate = true; msg = ''; sweep = 0; poke = null; }
  function setTool(x) { tool = x; if (NB[x]) blade.knife(NB[x], GAP); blade.state = null; poke = null; msg = ''; }
  // sand on each side of x: the knife nudges the smaller part away
  function split(x) { const p = E.info?.pos; if (!p) return [0, 0]; let l = 9, r = -9; for (let i = 0; i < p.length; i += 9) { const q = (p[i] - 32) * C; if (q < l) l = q; if (q > r) r = q; } return [x - l, r - x]; }
  const under = (x, z, R) => { const p = E.info?.pos; let h = 0; if (p) for (let i = 0; i < p.length; i += 6) { const a = (p[i] - 32) * C - x, b = (p[i + 2] - 32) * C - z; if (a * a + b * b < R * R) h = Math.max(h, (p[i + 1] - 14) * C); } return h; };
  setTool('Knife'); reset(); const bed = sound.loop('sand', 3000, .25);
  return {
    name: 'Sand', scene: st.scene, cam, get title() { return 'Kinetic sand'; }, get hint() { return msg || { Knife: 'Hold to cut, then watch it lean', Comb: 'Hold to cut three at once', Stamp: 'Hold to squash it', Poke: 'Drag to push into the sand' }[tool]; }, dbg: { E, split },
    controls: () => [{ label: 'Tool', value: tool, options: ['Knife', 'Comb', 'Stamp', 'Poke'].map(x => [x, x]), set: setTool }, { label: 'Colour', value: col, options: Object.keys(COL).map(x => [x, x]), set(x) { col = x; reset(); } }, { button: 'New block', run: reset }],
    start() { first = true; }, stop() { blade.state = null; on = false; poke = null; bed.set(0); },
    pointer(type, ndc) {
      if (type === 'up') { on = false; poke = null; blade.press(false); return; } ray.setFromCamera(ndc, cam);
      if (tool === 'Poke') { if (type === 'down') { on = true; first = false; const h = E.info && ray.intersectObject(body)[0]; const p = h ? h.point.clone() : ray.ray.intersectPlane(pl.set(V(0, 1, 0), -.3), V()); if (p) { cam.getWorldDirection(v).negate(); v.y *= .35; pl.setFromNormalAndCoplanarPoint(v.normalize(), p.addScaledVector(v, -.05)); poke = S.worldToLocal(p.clone()); pb.copy(poke).add(V(0, .5, .3)); } } else if (poke && ray.ray.intersectPlane(pl, v)) S.worldToLocal(poke.copy(v)); return; }
      pl.set(V(0, 1, 0), -.7); const p = ray.ray.intersectPlane(pl, V()); if (p) { S.worldToLocal(p); aim.set(clamp(p.x, -1.9, 1.9), 0, clamp(p.z, -1.4, 1.4)); } if (type === 'down') { first = false; on = true; if (tool !== 'Stamp') blade.press(true); }
    },
    key(d) { first = false; on = d; if (NB[tool]) blade.press(d); }, nudge(x) { aim.x = clamp(aim.x + x * .12, -1.9, 1.9); },
    update(dt, t) {
      if (first) aim.x = .7; let T = null, work = 0; blade.g.visible = !!NB[tool]; stamp.visible = tool === 'Stamp'; ball.visible = tool === 'Poke' && !!poke;
      if (NB[tool]) {
        const n = NB[tool]; let hit = 0; if (sweep > 0) { sweep -= dt; const q = Math.max(0, sweep / .42), vx = side * 1.15 * Math.sin(q * Math.PI); blade.x += vx * dt; blade.g.position.set(blade.x, blade.y = .03, 0); blade.g.rotation.z = -side * .2 * Math.sin(q * Math.PI); if (sweep <= 0) { blade.aim = blade.x; blade.state = 'up'; } } else { blade.aim = aim.x; blade.g.rotation.z *= 1 - ease(12, dt); hit = blade.update(dt, 0, TOP + .03, 1.35); }
        if (blade.y < TOP + .1) T = { k: 'blade', n, x: 32 + (blade.x - (n - 1) / 2 * GAP) / C, gap: GAP / C, y: 14 + blade.y / C, w: n > 1 ? .7 : .8 };
        work = blade.inside ? 1 : sweep > 0 ? .5 : 0; if (blade.inside && (gr -= dt) < 0) { gr = .03; if (Math.random() < .3) buzz(4); for (let i = 0; i < 3; i++) { const s = Math.random() < .8 ? 1 : -1, x = blade.x + ((Math.random() * n | 0) - (n - 1) / 2) * GAP; if (Math.abs(x) < HX && E.info && blade.y < under(x, s * HZ * .85, .16)) grain(x + rand(-.03, .03), Math.max(.03, blade.y + rand(0, .08)), s * (HZ + .02), rand(-.2, .2), rand(0, .3), s * rand(.05, .6)); } }
        if (hit) { const [l, r] = split(blade.x); if (l > .05 && r > .05 || n > 1) { sound.play('soft', { gain: .5, rate: 1.1 }); sound.play('crunch', { gain: .3, rate: .7, cut: 3200, room: .06 }); buzz(14); shake.hit(.15); if (n === 1) { side = r < l ? 1 : -1; if (Math.min(l, r) < 1.1) sweep = .42; } } }
      } else if (tool === 'Stamp') {
        const tx = clamp(aim.x, -1.35, 1.35), tz = clamp(aim.z, -1.2, 1.2); if (!on || sy > 1.4) { sx += (tx - sx) * ease(16, dt); sz += (tz - sz) * ease(16, dt); } const top = under(sx, sz, RS), low = .52, was = sy; sy = on ? Math.max(low, sy - (sy < top + .04 ? .85 : 4.5) * dt) : sy + (1.75 - sy) * ease(sy < top + .1 ? 3 : 8, dt); stamp.position.set(sx, sy, sz);
        if (sy < 1.6) T = { k: 'plate', x: sx / C, z: sz / C, y: 14 + sy / C, r: RS / C }; if (on && sy < top + .06 && sy > low) work = 1; if (on && was > low && sy <= low) { sound.play('thud', { gain: .5, rate: .9 }); buzz(18); shake.hit(.2); }
      } else if (poke) { const q = pb.clone(); pb.lerp(poke, ease(14, dt)); pb.x = clamp(pb.x, -2, 2); pb.z = clamp(pb.z, -2, 2); pb.y = clamp(pb.y, RB * .9, 2.2); ball.position.copy(pb); T = { k: 'ball', x: pb.x / C, y: 14 + pb.y / C, z: pb.z / C, r: RB / C }; work = pb.y < TOP + RB ? clamp(q.distanceTo(pb) / dt * .7) : 0; }
      E.step(dt, T); const mv = E.info ? clamp(E.info.speed * C / 2.2) : 0; soft += (Math.max(work, T ? 0 : mv * .35) - soft) * ease(9, dt); bed.set(.34 * soft, 1500 + 1900 * soft);
      grains(dt); const d = 9.4 * Math.max(1, 1.12 / cam.aspect * .95); cam.position.set(0, d * .52, d * .92); cam.lookAt(0, .32, 0); shake.apply(cam, dt);
    }
  };
}
