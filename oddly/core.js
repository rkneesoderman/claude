// Shared pieces: renderer, studio set, sound, small helpers.
import * as THREE from './lib/three.module.min.js';
export { THREE };
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// phones and tablets get lighter shadows, fewer blades and a lower starting resolution
export const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 900;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;

// ---------- sound: everything is synthesised ----------
let ac, out, wet, noiseBuf, on = true;
export const sound = {
  get on() { return on; },
  set(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .03); },
  unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhones: play even with the ring switch off
    ac = new C(); document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume()); out = ac.createGain(); out.gain.value = on ? .9 : 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .002;
    out.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * .9, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 4) * .35; }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .5; wet.connect(cv).connect(out);
  },
  noise({ f = 1000, to = f, q = 1, dur = .1, gain = .3, type = 'bandpass', delay = 0, rate = 1, attack = .001, room = .3 } = {}) {
    if (!ac || !on || ac.state !== 'running') return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + dur);
    s.connect(b).connect(g).connect(out); if (room) { const r = ac.createGain(); r.gain.value = room; g.connect(r).connect(wet); }
    s.start(t, Math.random() * 1.5); s.stop(t + attack + dur + .02);
  },
  tone({ f = 200, to = f, dur = .15, gain = .3, type = 'sine', delay = 0, attack = .002, room = .3 } = {}) {
    if (!ac || !on || ac.state !== 'running') return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, to), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + dur);
    o.connect(g).connect(out); if (room) { const r = ac.createGain(); r.gain.value = room; g.connect(r).connect(wet); }
    o.start(t); o.stop(t + attack + dur + .02);
  },
  // a steady filtered noise whose loudness and pitch follow what is on screen
  loop(type = 'lowpass', q = .7) {
    let g, b, s;
    return {
      set(gain, f) {
        if (!ac || ac.state !== 'running') return;
        if (!g) { if (gain <= 0) return; s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; g = ac.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); }
        g.gain.setTargetAtTime(gain, ac.currentTime, .04); if (f) b.frequency.setTargetAtTime(f, ac.currentTime, .04);
      }
    };
  },
  chord() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ f, dur: .9, gain: .11, delay: i * .07, type: 'triangle', room: .8 })); }
};
export const buzz = p => { try { if (sound.on) navigator.vibrate?.(p); } catch { } };

// ---------- the set: blue wall, stone block, soft key light from the right ----------
let env;
export function environment() {
  if (env) return env;
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.05,.06,.075),vec3(.24,.36,.48),smoothstep(-.4,.8,p.y));gl_FragColor=vec4(c,1.);}' })));
  const lamp = (x, y, z, w, h, k, c = 0xffffff) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(w, h, .1); m.lookAt(0, 0, 0); s.add(m); };
  lamp(16, 15, 14, 9, 9, 13, 0xfff3e0); lamp(-18, 7, 8, 3, 16, 3.5, 0xcfe6ff); lamp(0, 22, -8, 16, 5, 3.5); lamp(10, 4, -18, 14, 3, 2, 0xcfe6ff);
  const p = new THREE.PMREMGenerator(renderer); env = p.fromScene(s, .02).texture; p.dispose(); return env;
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// GLSL noise used by several materials
export const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
// adds an object-space position and custom colour code to a standard material
export function solid(mat, body, uniforms = {}, attrs = '') {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    const u = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value?.isColor || v.value?.isVector3 ? 'vec3' : v.value?.isTexture ? 'sampler2D' : v.value?.isVector2 ? 'vec2' : 'float'} ${k};`).join('');
    // attrs: "ATTR float tint;ATTR vec3 sp;" makes both the attribute and a v_tint / v_sp varying
    const L = [...attrs.matchAll(/ATTR (\w+) (\w+);/g)], vary = 'varying vec3 vP;' + L.map(a => `varying ${a[1]} v_${a[2]};`).join('') + '\n';
    s.vertexShader = L.map(a => `attribute ${a[1]} ${a[2]};`).join('') + vary + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;' + L.map(a => `v_${a[2]}=${a[2]};`).join(''));
    s.fragmentShader = u + vary + NOISE + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat rough=roughness;' + body)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;');
  };
  mat.customProgramCacheKey = () => body + attrs;
  return mat;
}
export function roundedBox(w, h, d, r, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), c = new THREE.Vector3();
  const N = seg * 2 + 1, snap = (x, H) => { let i = Math.round((x / (2 * H) + .5) * N); const a = H - r; return i <= seg ? -a - r * Math.cos(i / seg * Math.PI / 2) * 1 : a + r * Math.cos((N - i) / seg * Math.PI / 2); };
  for (let i = 0; i < p.count; i++) {
    v.set(snap(p.getX(i), half[0]), snap(p.getY(i), half[1]), snap(p.getZ(i), half[2]));
    c.set(clamp(v.x, -half[0] + r, half[0] - r), clamp(v.y, -half[1] + r, half[1] - r), clamp(v.z, -half[2] + r, half[2] - r));
    v.sub(c); if (v.lengthSq() < 1e-9) v.set(n.getX(i), n.getY(i), n.getZ(i)); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  } return g;
}
export function studio({ turn = Math.PI / 4, block = true, wall = 0x5e95ba } = {}) {
  const scene = new THREE.Scene(); scene.environment = environment(); scene.environmentIntensity = .62;
  scene.background = new THREE.Color(wall);
  const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI / 2; pts.push([-16 - Math.sin(a) * 6, -8 + 6 - Math.cos(a) * 6]); }
  const prof = [[30, -8], ...pts, [-22, 30]], g = new THREE.PlaneGeometry(110, 1, 1, prof.length - 1), p = g.attributes.position;
  for (let i = 0; i < prof.length; i++)for (let k = 0; k < 2; k++)p.setXYZ(i * 2 + k, k ? 55 : -55, prof[i][1], prof[i][0]);
  g.computeVertexNormals(); g.index.array.reverse(); g.computeVertexNormals();
  const back = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(wall).multiplyScalar(.5), emissive: wall, emissiveIntensity: .5, side: THREE.DoubleSide })); back.receiveShadow = true; scene.add(back);
  const key = new THREE.DirectionalLight(0xfff0dc, 3.1); key.position.set(9, 13, 11); key.castShadow = true;
  key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.radius = 7; key.shadow.bias = -.0004; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 55 }); scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0x9fd0ff, .5); fill.position.set(-10, 5, 6); scene.add(fill);
  const set = new THREE.Group(); set.rotation.y = turn; scene.add(set);
  if (block) {
    const m = solid(new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: .5, clearcoatRoughness: .15 }), `
      vec3 q=vP*vec3(1.,1.,1.)+vec3(3.,0.,1.); float w=fbm(q*1.1)*2.; float b=fbm(vec3(q.x*.7+w,q.y*4.+w*1.6+q.x*.9,q.z*.7+w));
      vec3 c=mix(vec3(.34,.25,.19),vec3(.72,.64,.57),smoothstep(.3,.62,b)); c=mix(c,vec3(.5,.3,.17),smoothstep(.55,.72,fbm(q*vec3(1.4,6.,1.4)+w))*.6);
      c=mix(c,vec3(.86,.82,.78),smoothstep(.56,.7,fbm(q*3.+4.))*.6); c*=.82+.3*vn(q*38.); float pit=smoothstep(.7,.8,vn(q*vec3(14.,30.,14.))); c*=1.-.35*pit; rough=mix(.24,.7,pit); diffuseColor.rgb=c;`);
    const b = new THREE.Mesh(roundedBox(4.1, 9, 4.1, .14), m); b.position.y = -4.5; b.castShadow = b.receiveShadow = true; set.add(b);
  }
  return { scene, set, key, back };
}
export const steel = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xc9d2d8, metalness: 1, roughness: .18, ...o });

// camera shake that dies away on its own
export class Shake {
  constructor(k = 0) { this.k = k; this.a = 0; this.t = 0; }
  hit(x) { if (!calm) this.a = Math.min(1.4, Math.max(this.a, x)); }
  apply(cam, dt) { this.a *= Math.exp(-7 * dt); this.t += dt * 42; const a = this.a * this.a * this.k; if (!a) return; cam.position.x += Math.sin(this.t * 1.1) * a * .3; cam.position.y += Math.sin(this.t * 1.7 + 1) * a * .3; cam.rotation.z += Math.sin(this.t * .9 + 2) * a * .02; }
}
// little solid bits that fly, bounce once and shrink away
export class Bits {
  constructor(scene, geo, mat, max = 300) { this.m = new THREE.InstancedMesh(geo, mat, max); this.m.frustumCulled = false; this.m.castShadow = true; this.l = []; this.max = max; this.i = 0; this.o = new THREE.Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < max; i++) { this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, new THREE.Color(1, 1, 1)); } scene.add(this.m); }
  add(p, v, size, color, life = 1.6) { const i = this.i++ % this.max; this.l[i] = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, s: size, life, t: 0, r: rand(0, 6), w: rand(-14, 14) }; if (color) { this.m.setColorAt(i, color); this.m.instanceColor.needsUpdate = true; } }
  update(dt, floor = () => -99, g = 12) {
    const o = this.o; this.l.forEach((b, i) => {
      if (!b) return; b.t += dt; b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.w * dt;
      const f = floor(b.x, b.z, b.y); if (b.y < f + b.s * .4 && b.vy < 0) { b.y = f + b.s * .4; b.vy *= -.35; b.vx *= .6; b.vz *= .6; b.w *= .5; }
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.r, b.r * 1.3, 0); o.scale.setScalar(b.s * clamp((b.life - b.t) * 4)); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); if (b.t > b.life) this.l[i] = null;
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}
