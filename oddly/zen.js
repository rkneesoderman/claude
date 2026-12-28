// A steel ball drawing in fine sand, the way those magnetic sand tables do. The sand is a height map that the ball really ploughs.
import { THREE, studio, sound, clamp, lerp, ease, smooth, steel, solid, phone } from './core.js';
const RAD = 2.3, N = phone ? 320 : 512, PX = N / (2 * RAD), BALL = .09, DEEP = .024, TAU = Math.PI * 2;
// each pattern gives an angle and a distance from the middle (0 to 1) as u runs on for ever
const saw = u => 1 - Math.abs((u % 2 + 2) % 2 - 1);
const PATTERN = {
  Spiral: u => { const r = saw(u / 15); return [u * TAU, r]; },
  Flower: u => { const r = saw(u / 15), a = u * TAU; return [a, r * (.8 + .2 * Math.cos(a * 6 + u * .22))]; },
  Star: u => { const k = saw(u / 16), a = u * TAU, p = 5, h = Math.PI / p, m = ((a + u * .12) % (2 * h) + 2 * h) % (2 * h) - h; return [a, k * Math.cos(h) / Math.cos(m) * (1 - .32 * (1 - Math.abs(m) / h))]; },
  Waves: u => { const k = saw(u / 15), a = u * TAU; return [a, clamp(k + .035 * Math.sin(a * 14.5) * smooth(.05, .3, k))]; },
  Lace: u => { const a = u * TAU * .381966; return [a, Math.abs(Math.cos(u * Math.PI * .5)) * .62 + .38 * (.5 + .5 * Math.sin(u * .043))]; }
};
export function zenToy(ui) {
  const st = studio({ block: false, turn: 0, wall: 0x26313c }), S = st.scene, cam = new THREE.PerspectiveCamera(30, 1, .1, 200); st.back.visible = false; S.environmentIntensity = .2; st.key.color.set(0xffd9a6); st.key.intensity = 2.3; st.key.position.set(-9, 3.8, -4); st.key.shadow.radius = 3; Object.assign(st.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); st.scene.children.filter(o => o.isDirectionalLight && o !== st.key).forEach(o => { o.color.set(0x7fc4ff); o.intensity = 1.5; o.position.set(9, 3, 5); });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x1d2730, roughness: .9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.7; floor.receiveShadow = true; S.add(floor);
  { const p = [[2.36, -.02], [2.36, .1], [2.4, .13], [2.62, .13], [2.68, .08], [2.68, -.36], [2.5, -.42], [0, -.42]].map(q => new THREE.Vector2(...q)); const m = new THREE.Mesh(new THREE.LatheGeometry(p, 128), solid(new THREE.MeshPhysicalMaterial({ roughness: .35, clearcoat: .6, side: THREE.DoubleSide }), 'float a=atan(vP.z,vP.x);float g=fbm(vec3(a*3.,length(vP.xz)*16.,vP.y*9.)+fbm(vec3(a*2.,vP.y*3.,1.))*2.);diffuseColor.rgb=mix(vec3(.1,.045,.022),vec3(.3,.15,.075),g)*(.8+.35*vn(vec3(a*30.,length(vP.xz)*90.,vP.y*60.)));')); m.castShadow = m.receiveShadow = true; S.add(m); }
  const h = new Float32Array(N * N), half = new Uint16Array(N * N), tex = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; const TH = THREE.DataUtils.toHalfFloat;
  // very fine grain that only the light picks out
  const sandMat = new THREE.MeshStandardMaterial({ roughness: .95 }); const U = { hm: { value: tex }, sand: { value: new THREE.Color() }, ball: { value: new THREE.Vector2() } };
  sandMat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xy;');
    s.fragmentShader = `varying vec2 vQ;uniform sampler2D hm;uniform vec3 sand;uniform vec2 ball;
      float hh(vec2 p){return texture2D(hm,p/${(2 * RAD).toFixed(3)}+.5).r;} float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `vec2 Q=vec2(vQ.x,-vQ.y); float e=${(1.1 / PX).toFixed(5)}; float h0=hh(Q); vec2 sl=vec2(hh(Q+vec2(e,0.))-hh(Q-vec2(e,0.)),hh(Q+vec2(0.,e))-hh(Q-vec2(0.,e)))/(2.*e);
        float w=0.; for(int i=0;i<8;i++){float a=float(i)*.7854;w+=hh(Q+vec2(cos(a),sin(a))*.07);} float ao=clamp(1.-max(w/8.-h0,0.)*16.,.35,1.); vec2 gp=floor(Q*230.); float gr=h21(gp),g2=h21(gp+7.);
        diffuseColor.rgb=sand*ao*(.86+.28*gr); diffuseColor.rgb+=step(.992,g2)*.25; diffuseColor.rgb*=1.-.55*exp(-dot(Q-ball,Q-ball)*210.);`)
      .replace('#include <normal_fragment_maps>', 'vec3 wn=normalize(vec3(-sl.x*2.1+(gr-.5)*.34,1.,-sl.y*2.1+(g2-.5)*.34)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);'); };
  const bed = new THREE.Mesh(new THREE.CircleGeometry(2.38, 96), sandMat); bed.rotation.x = -Math.PI / 2; bed.receiveShadow = true; S.add(bed);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 48, 32), steel({ roughness: .06 })); ball.castShadow = true; S.add(ball);
  const SANDS = { White: 0xe6dccb, Gold: 0xd79a4e, Rose: 0xd98b86, Black: 0x33363c };
  let pat = 'Flower', tone = 'White', pace = 1, u = 0, bx = 0, bz = 0, vx = 0, vz = 0, held = false, own = false, tx = 0, tz = 0, wipe = -9, wa = 0, dirty = true, side = 0, lastR = 0, note = 0, hot = [N, 0], spin = new THREE.Quaternion(), axis = new THREE.Vector3(); const hiss = sound.loop('sand', 1000, .4), ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3();
  const flat = () => { for (let i = 0; i < h.length; i++) { h[i] = Math.random() * .0016; half[i] = TH(h[i]); } dirty = true; };
  function plough(x, z) { // the ball leaves its own round groove and shoves what was there into a low bank on both sides
    const X = (x + RAD) * PX, Z = (z + RAD) * PX, a = Math.sqrt(BALL * BALL - (BALL - DEEP) ** 2), b = a * 1.9, R = Math.ceil(b * PX), x0 = Math.max(0, Math.floor(X - R)), x1 = Math.min(N - 1, Math.ceil(X + R)), z0 = Math.max(0, Math.floor(Z - R)), z1 = Math.min(N - 1, Math.ceil(Z + R));
    for (let j = z0; j <= z1; j++)for (let i = x0; i <= x1; i++) { const d = Math.hypot(i - X, j - Z) / PX; if (d > b) continue; const k = j * N + i; let q = h[k]; if (d < a) { const f = BALL - DEEP - Math.sqrt(BALL * BALL - d * d); if (f < q) q = f; } else { const s = (d - a) / (b - a), t = .021 * Math.sin(Math.sqrt(s) * Math.PI); if (q < t || q < 0) q += (t - q) * .22; else q += (t - q) * .06 * (1 - s); } if (q !== h[k]) { h[k] = q; half[k] = TH(q); } }
    dirty = true;
  }
  const where = q => { const [a, r] = PATTERN[pat](q), R = clamp(r, 0, 1) * (RAD - .13); return [Math.cos(a) * R, Math.sin(a) * R]; };
  function roll(x, z) { const dx = x - bx, dz = z - bz, l = Math.hypot(dx, dz); if (l < 1e-6) return 0; const n = Math.max(1, Math.ceil(l * PX / 1.6)); for (let i = 1; i <= n; i++)plough(bx + dx * i / n, bz + dz * i / n); axis.set(dz / l, 0, -dx / l); ball.quaternion.premultiply(spin.setFromAxisAngle(axis, l / BALL)); bx = x; bz = z; return l; }
  flat(); let first = true;
  const smoothOver = () => { wipe = 0; wa = Math.atan2(bz, bx); sound.play('soft', { gain: .4, rate: .7 }); };
  return {
    name: 'Zen', scene: S, cam, title: '', get hint() { return own ? 'Lift your finger to let it carry on' : 'It draws by itself. Drag to draw your own'; }, dbg: { h, get at() { return [bx, bz]; }, get wipe() { return wipe; } },
    controls: () => [{ label: 'Pattern', value: pat, options: Object.keys(PATTERN).map(x => [x, x]), set(x) { pat = x; u = 0; } }, { label: 'Sand', value: tone, options: Object.keys(SANDS).map(x => [x, x]), set(x) { tone = x; U.sand.value.set(SANDS[x]); } }, { label: 'Speed', value: pace, options: [[.45, 'Slow'], [1, 'Medium'], [2.6, 'Fast']], set(x) { pace = x; } }, { button: 'Smooth over', run: smoothOver }],
    start() { U.sand.value.set(SANDS[tone]); if (first) { first = false; [bx, bz] = where(0); while (u < 12.4) { u += .004; roll(...where(u)); } } }, stop() { hiss.set(0); held = own = false; }, key(d) { if (d) smoothOver(); },
    pointer(type, ndc) { if (type === 'up') { held = false; if (own) { own = false; ui.refresh(); } return; } if (type === 'down') held = true; if (!held) return; ray.setFromCamera(ndc, cam); if (!ray.ray.intersectPlane(pl, v)) return; const l = Math.hypot(v.x, v.z), k = Math.min(1, (RAD - .13) / (l || 1)); tx = v.x * k; tz = v.z * k; if (!own) { own = true; ui.refresh(); } },
    update(dt, T) {
      let gone = 0; if (own) { const k = ease(16, dt); gone = roll(lerp(bx, tx, k), lerp(bz, tz, k)); }
      else if (wipe < 0 || wipe > .55) { let left = 1.15 * pace * dt; for (let i = 0; i < 500 && left > 0; i++) { const [x, z] = where(u + .0022), d = Math.hypot(x - bx, z - bz); if (d > .09) { const m = Math.min(left, d); gone += roll(bx + (x - bx) / d * m, bz + (z - bz) / d * m); left = 0; break; } u += .0022; gone += roll(x, z); left -= Math.max(d, 4e-4); } }
      const sp = gone / dt; side += (sp - side) * ease(8, dt); hiss.set(clamp(side * .13, 0, .4), 800 + 260 * clamp(side / 3)); const R = Math.hypot(bx, bz); note += gone; if (note > 1.5 && !own) { note = 0; sound.note('mallet', 261.6 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][clamp(R / RAD * 8 | 0, 0, 7)] / 12), { gain: .055, room: .7, pan: clamp(bx / 4, -.5, .5) }); }
      if (wipe >= 0) { const from = wipe; wipe += dt * .8; const to = Math.min(wipe, 1); for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) { const a = ((Math.atan2(j - N / 2, i - N / 2) - wa) / TAU + 2) % 1; if (a >= from - .02 && a < to) { const k = j * N + i; h[k] *= .25; h[k] += .0012 * Math.random(); half[k] = TH(h[k]); } } dirty = true; if (wipe >= 1) wipe = -9; }
      if (dirty) { tex.needsUpdate = true; dirty = false; } ball.position.set(bx, BALL - DEEP, bz); U.ball.value.set(bx, bz);
      const q = Math.tan(cam.fov * Math.PI / 360), d = Math.max(2.35 / q / ui.room, 2.85 / q / cam.aspect + .6); cam.position.set(0, d * .83, d * .56); cam.lookAt(0, -.05, 0);
    }
  };
}
