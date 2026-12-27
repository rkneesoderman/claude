// Soap: real cuts. Every piece is a convex solid; a cut splits it with a plane and both halves stay solid.
import { THREE, studio, sound, buzz, clamp, rand, ease, steel, Shake, solid, Bits, smooth } from './core.js';
import { rapier } from './physics.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), EPS = 1e-4;

// a piece = list of faces {v:[Vector3], skin} in soap space
export function chamferBox(hx, hy, hz, b) {
  // start from the box and shave its edges and corners with planes, the same way the knife does
  const c = (x, y, z) => V(x * hx, y * hy, z * hz), F = [[c(1, -1, -1), c(1, 1, -1), c(1, 1, 1), c(1, -1, 1)], [c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1), c(-1, -1, -1)], [c(-1, 1, -1), c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1)], [c(-1, -1, 1), c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
  let faces = F.map(v => ({ v, skin: 1 })); const h = [hx, hy, hz];
  for (let x = -1; x <= 1; x++)for (let y = -1; y <= 1; y++)for (let z = -1; z <= 1; z++) { const k = Math.abs(x) + Math.abs(y) + Math.abs(z); if (k < 2) continue; const n = V(x, y, z).normalize(), d = (Math.abs(x) * h[0] + Math.abs(y) * h[1] + Math.abs(z) * h[2]) / Math.sqrt(k) - b * (k === 2 ? .72 : 1.02); faces = split(faces, n, d, 1)[0] || faces; }
  return faces;
}
export function split(faces, n, d, capSkin = 0) { // returns [below, above]
  const A = [], B = [], cut = []; let a = 0, b = 0;
  for (const f of faces) for (const p of f.v) { const s = n.dot(p) - d; if (s < -EPS) a++; else if (s > EPS) b++; }
  if (!a) return [null, faces]; if (!b) return [faces, null];
  for (const f of faces) {
    const la = [], lb = []; for (let i = 0; i < f.v.length; i++) {
      const p = f.v[i], q = f.v[(i + 1) % f.v.length], s = n.dot(p) - d, t = n.dot(q) - d;
      if (s <= EPS) la.push(p); if (s >= -EPS) lb.push(p); if (Math.abs(s) <= EPS) cut.push(p);
      if ((s < -EPS && t > EPS) || (s > EPS && t < -EPS)) { const m = p.clone().lerp(q, s / (s - t)); la.push(m); lb.push(m); cut.push(m); }
    }
    if (la.length > 2) A.push({ v: la, skin: f.skin }); if (lb.length > 2) B.push({ v: lb, skin: f.skin });
  }
  const c = V(0, 0, 0); cut.forEach(p => c.add(p)); c.divideScalar(cut.length || 1); const u = V(0, 0, 0).crossVectors(n, Math.abs(n.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), w = V(0, 0, 0).crossVectors(n, u);
  const ring = cut.map(p => ({ p, a: Math.atan2(p.clone().sub(c).dot(w), p.clone().sub(c).dot(u)) })).sort((x, y) => x.a - y.a).filter((q, i, l) => !i || q.p.distanceTo(l[i - 1].p) > EPS * 3).map(q => q.p);
  if (ring.length > 2) { A.push({ v: ring, skin: capSkin }); B.push({ v: [...ring].reverse(), skin: capSkin }); }
  return [A, B];
}

export async function soapToy(ui) {
  const R = await rapier();
  const st = studio({ turn: .0 }), cam = new THREE.PerspectiveCamera(30, 1, .1, 200), shake = new Shake(), S = st.set; st.set.rotation.y = -.42;
  const LOOK = {
    Swirl: ['#f7b8c4', `float w=fbm(p*1.6)*3.2; float s=sin((p.x*1.1+p.y*2.2+w*2.4)*3.); in_=mix(vec3(.93,.34,.42),vec3(1.,.86,.8),smoothstep(-.35,.35,s)); in_=mix(in_,vec3(.98,.62,.2),smoothstep(.62,.75,vn(p*2.4+w)));`],
    Layers: ['#f4efe2', `float k=(p.y+.62+.05*sin(p.x*3.+p.z*2.))/1.24*7.; float i=floor(k); in_=i<1.?vec3(.86,.16,.27):i<2.?vec3(.96,.42,.14):i<3.?vec3(.99,.74,.16):i<4.?vec3(.97,.95,.88):i<5.?vec3(.2,.66,.62):i<6.?vec3(.12,.4,.66):vec3(.35,.2,.5); in_*=.94+.1*smoothstep(0.,.12,fract(k));`],
    Terrazzo: ['#fbfaf5', `vec3 q=p*4.6,g=floor(q);float m=9.;vec3 id=g;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 c=g+vec3(x,y,z);vec3 o=vec3(h31(c),h31(c+7.),h31(c+13.));vec3 e=abs(q-c-o);float d=max(e.x+e.y*.6,e.z+e.x*.4)*1.3;d+=h31(c+3.)*.35;if(d<m){m=d;id=c;}} float h=h31(id+21.); in_=m<.52?(h<.25?vec3(.95,.35,.12):h<.5?vec3(.07,.33,.55):h<.75?vec3(.98,.72,.2):vec3(.85,.2,.4)):vec3(.97,.96,.92);`],
    Mint: ['#bfe8d8', `float w=fbm(p*2.+3.)*2.; in_=mix(vec3(.45,.83,.7),vec3(.95,1.,.96),smoothstep(.35,.6,vn(vec3(p.x*2.+w,p.y*7.,p.z*2.+w)))); in_=mix(in_,vec3(.05,.3,.28),smoothstep(.78,.84,vn(p*20.))*.8);`]
  };
  let look = 'Swirl', tool = 'Knife', world, pieces = [], clipX = { value: 99 }, skinC = { value: new THREE.Color() }, mats = {}, cuts = 0, last = 0, streak = 0, msg = '';
  const material = (name, clip) => mats[name + clip] ||= solid(new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .35, clearcoatRoughness: .3, side: clip ? THREE.DoubleSide : THREE.FrontSide }),
    `vec3 p=v_sp; vec3 in_=vec3(1.); ${LOOK[name][1]} in_=pow(in_,vec3(1.9)); vec3 sk=mix(skinC,in_,.07); diffuseColor.rgb=mix(in_,sk,v_skin); rough=mix(.36,.5,v_skin)+.12*vn(p*30.); ${clip === 'clip' ? 'if(v_sp.x>clipX)discard;' : ''}`,
    { skinC, clipX }, 'ATTR float skin;ATTR vec3 sp;');
  const getMat = (clip = '') => material(look, clip);

  function geometry(faces, c) {
    const P = [], N = [], K = [], Q = [], n = V(), e = V(), f = V();
    for (const { v, skin } of faces) {
      n.set(0, 0, 0); for (let i = 1; i < v.length - 1; i++)n.add(e.subVectors(v[i], v[0]).cross(f.subVectors(v[i + 1], v[0]))); if (n.lengthSq() < 1e-14) continue; n.normalize();
      for (let i = 1; i < v.length - 1; i++)for (const p of [v[0], v[i], v[i + 1]]) { P.push(p.x - c.x, p.y - c.y, p.z - c.z); Q.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); K.push(skin); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('sp', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('skin', new THREE.Float32BufferAttribute(K, 1)); return g;
  }
  function addPiece(faces, pos, rot, lin = null, ang = null) {
    const c = V(), seen = new Set, pts = []; for (const f of faces) for (const p of f.v) { const k = p.x.toFixed(3) + p.y.toFixed(3) + p.z.toFixed(3); if (!seen.has(k)) { seen.add(k); pts.push(p); c.add(p); } }
    c.divideScalar(pts.length); const at = c.clone().applyQuaternion(rot).add(pos), flat = new Float32Array(pts.length * 3); pts.forEach((p, i) => flat.set([p.x - c.x, p.y - c.y, p.z - c.z], i * 3));
    const desc = R.ColliderDesc.convexHull(flat); if (!desc) return null;
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(rot).setLinearDamping(.15).setAngularDamping(1.4)); world.createCollider(desc.setFriction(.45).setRestitution(0).setDensity(1).setContactForceEventThreshold(1), b);
    if (lin) b.setLinvel(lin, true); if (ang) b.setAngvel(ang, true);
    const m = new THREE.Mesh(geometry(faces, c), getMat()); m.castShadow = m.receiveShadow = true; S.add(m); const o = { faces, c, b, m, v: 0 }; pieces.push(o); sync(o); return o;
  }
  const sync = o => { const t = o.b.translation(), r = o.b.rotation(); o.m.position.set(t.x, t.y, t.z); o.m.quaternion.set(r.x, r.y, r.z, r.w); };
  const origin = o => o.m.position.clone().sub(o.c.clone().applyQuaternion(o.m.quaternion)); // where soap space (0,0,0) sits
  function drop(o) { S.remove(o.m); o.m.geometry.dispose(); if (o.b) world.removeRigidBody(o.b); pieces.splice(pieces.indexOf(o), 1); }
  // cut everything the plane n.x = d touches; returns how many pieces were split
  function cut(n, d, push = .35, only = null) {
    let k = 0; for (const o of [...pieces]) {
      if (only && !only(o)) continue; if (pieces.length > 420) break; const q = o.m.quaternion.clone(), ln = n.clone().applyQuaternion(q.clone().invert()), org = origin(o), ld = d - n.dot(org), [a, b] = split(o.faces, ln, ld);
      if (!a || !b) continue; const lv = o.b.linvel(), base = V(lv.x, lv.y, lv.z); drop(o); k++;
      const A = addPiece(a, org, q), B = addPiece(b, org, q); if (A && B) { const ma = A.b.mass(), mb = B.b.mass(), t = ma + mb; A.b.setLinvel(base.clone().addScaledVector(n, -push * mb / t), true); B.b.setLinvel(base.clone().addScaledVector(n, push * ma / t), true); const thin = ma < mb ? A : B, s = ma < mb ? 1 : -1; if (Math.min(ma, mb) / t < .3 && Math.abs(n.y) < .5) { const ax = V(0, 1, 0).cross(n).multiplyScalar(-s * push * 3.4); thin.b.setAngvel(ax, true); } }
    } return k;
  }
  const HX = 1.62, HY = .56, HZ = .72;
  function reset() {
    pieces.slice().forEach(drop); if (curl) { S.remove(curl.m, curl.layer); curl = null; } world?.free(); world = new R.World({ x: 0, y: -14, z: 0 }); world.timestep = 1 / 60;
    const g = world.createRigidBody(R.RigidBodyDesc.fixed()); world.createCollider(R.ColliderDesc.roundCuboid(1.95, 4.4, 1.95, .1).setTranslation(0, -4.5, 0).setFriction(.5), g); world.createCollider(R.ColliderDesc.cuboid(40, .5, 40).setTranslation(0, -8.5, 0), g);
    skinC.value.set(LOOK[look][0]); addPiece(chamferBox(HX, HY, HZ, .13), V(0, HY + .005, 0), new THREE.Quaternion()); cuts = 0; streak = 0; last = 0; msg = ''; state = null; queue.length = 0;
  }
  // tools
  const knife = new THREE.Group(); {
    const s = new THREE.Shape(); s.moveTo(-1.35, 0); s.lineTo(1.05, 0); s.quadraticCurveTo(1.35, .05, 1.4, .62); s.lineTo(-1.35, .62); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .016, bevelEnabled: true, bevelSize: .006, bevelThickness: .008, bevelSegments: 1 }); g.translate(0, 0, -.008); g.rotateY(Math.PI / 2);
    const h = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .85, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0x4a2413, roughness: .35, clearcoat: .8 })); h.rotation.x = Math.PI / 2; h.scale.set(.75, 1, 1); h.position.set(0, .42, 1.95);
    knife.add(new THREE.Mesh(g, steel({ roughness: .3, color: 0xe8eef2, emissive: 0x5a666e, emissiveIntensity: .6 })), h); knife.traverse(o => o.castShadow = true);
  }
  const PITCH = .27, wires = new THREE.Group(); { const m = steel(), r = 1.02, bar = (w, d, x, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .16, d), steel({ color: 0x8b959b, roughness: .35 })); b.position.set(x, 0, z); wires.add(b); }; const X = 1.95, Z = 1.05; bar(X * 2 + .16, .14, 0, Z); bar(X * 2 + .16, .14, 0, -Z); bar(.14, Z * 2, X, 0); bar(.14, Z * 2, -X, 0); const cyl = new THREE.CylinderGeometry(.009, .009, 1, 6); for (let x = -6; x <= 6; x++) { const c = new THREE.Mesh(cyl, m); c.scale.y = Z * 2; c.rotation.x = Math.PI / 2; c.position.x = x * PITCH; wires.add(c); } for (let z = -2.5; z <= 2.5; z++) { const c = new THREE.Mesh(cyl, m); c.scale.y = X * 2; c.rotation.z = Math.PI / 2; c.position.z = z * PITCH; wires.add(c); } wires.traverse(o => o.castShadow = true); }
  const plane = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .03, 1.75), steel()); b.rotation.z = .5; b.position.set(.2, .13, 0); const h = new THREE.Mesh(new THREE.CapsuleGeometry(.09, 1.6, 6, 20), new THREE.MeshPhysicalMaterial({ color: 0x4a2413, roughness: .35, clearcoat: .8 })); h.rotation.x = Math.PI / 2; h.position.set(.45, .3, 0); plane.add(b, h); plane.traverse(o => o.castShadow = true); }
  S.add(knife, wires, plane);
  const flakes = new Bits(S, new THREE.TetrahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .6 }), 260), creak = sound.loop('bandpass', 1.6), fc = new THREE.Color();
  const crumbs = (p, n, spread, up = 1.2) => { for (let i = 0; i < n; i++) { fc.copy(skinC.value).offsetHSL(rand(-.02, .02), 0, rand(-.08, .05)); flakes.add({ x: p.x + rand(-1, 1) * spread.x, y: p.y + rand(-1, 1) * spread.y, z: p.z + rand(-1, 1) * spread.z }, V(rand(-1, 1), rand(.3, 1) * up, rand(-1, 1)), rand(.012, .038), fc, 1.8); } };
  const grain = (v) => { sound.noise({ f: rand(1400, 4200), to: rand(900, 2600), q: 3, dur: rand(.012, .035), gain: .1 + .14 * v, room: .12 }); if (Math.random() < .3) sound.noise({ f: rand(300, 600), q: 4, dur: .04, gain: .16 * v, room: .1 }); };

  let taps = 0, state = null, turn = false, aim = V(0, 0, 0), kx = 0, ky = 1.9, curl = null, gr = 0, freeze = 0, pin = V(), first = true; const queue = [];
  const ray = new THREE.Raycaster(), pl = new THREE.Plane(), tmp = V();
  function hit(ndc) { ray.setFromCamera(ndc, cam); const y = V(0, 1, 0); pl.set(y, -.75); const h = ray.intersectObjects(pieces.map(o => o.m), false)[0], p = h ? h.point.clone() : ray.ray.intersectPlane(pl, V()); if (p) { S.worldToLocal(p); p.x = clamp(p.x, -2.1, 2.1); if (turn && biggest()) { const b = topOf(biggest()), m = Math.min(.1, (b.maxZ - b.minZ) * .3); p.z = clamp(p.z, b.minZ + m, b.maxZ - m); } aim.copy(p); } }
  const biggest = () => pieces.reduce((a, b) => !a || b.b.mass() > a.b.mass() ? b : a, null);
  function topOf(o) { const b = new THREE.Box3().setFromObject(o.m); S.updateMatrixWorld(); const bb = { minX: 9, maxX: -9, minZ: 9, maxZ: -9, y: -9 }; for (const f of o.faces) for (const p of f.v) { const q = p.clone().sub(o.c).applyQuaternion(o.m.quaternion).add(o.m.position); bb.minX = Math.min(bb.minX, q.x); bb.maxX = Math.max(bb.maxX, q.x); bb.minZ = Math.min(bb.minZ, q.z); bb.maxZ = Math.max(bb.maxZ, q.z); bb.y = Math.max(bb.y, q.y); } return bb; }
  function finishKnife() {
    const n = turn ? V(0, 0, 1) : V(1, 0, 0), d = turn ? kx : kx, k = cut(n, d, .55), H = V(turn ? 0 : kx, .06, turn ? kx : 0);
    sound.noise({ f: 900, to: 180, dur: .07, gain: .7, type: 'lowpass' }); sound.tone({ f: 240, to: 95, dur: .09, gain: .5 }); sound.noise({ f: 3800, to: 1800, dur: .02, gain: .25 }); buzz(18); shake.hit(.28); if (k) { cuts += k; crumbs(H, 14, turn ? V(1.4, .02, .03) : V(.03, .02, .6)); }
    if (k && !turn) { const l = pieces.slice(-2).map(o => { const b = topOf(o); return b.maxX - b.minX; }), mm = Math.min(...l) * 25; if (last && Math.abs(mm - last) / last < .14) { streak++; sound.tone({ f: 520 * Math.pow(2, Math.min(streak, 12) * 2 / 12), dur: .35, gain: .13, type: 'triangle', delay: .05, room: .7 }); } else streak = 0; last = mm; msg = `${mm.toFixed(0)} mm slice` + (streak ? `, ${streak + 1} even in a row` : ''); } else if (k) msg = `${pieces.length} pieces`; ui.refresh();
  }
  function startShave() {
    const o = biggest(); if (!o) return false; const b = topOf(o); if (b.y < .16 || b.maxX - b.minX < .3) return false; const TH = .05, n = V(0, 1, 0), q = o.m.quaternion.clone(), org = origin(o), [low, high] = split(o.faces, n.clone().applyQuaternion(q.clone().invert()), b.y - TH - org.y); if (!low || !high) return false; drop(o); addPiece(low, org, q);
    // the peel is drawn in soap space of the piece it came from, kept simple: x runs along the bar
    const c = V(); let k = 0; for (const f of high) for (const p of f.v) { c.add(p); k++; } c.divideScalar(k); const layer = new THREE.Mesh(geometry(high, c), getMat('clip')); layer.quaternion.copy(q); layer.position.copy(c.clone().applyQuaternion(q).add(org)); layer.castShadow = layer.receiveShadow = true; S.add(layer);
    const NS = 130, g = new THREE.BufferGeometry(), cnt = (NS + 1) * 4; for (const [a, s] of [['position', 3], ['normal', 3], ['sp', 3], ['skin', 1]]) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(cnt * s), s).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < NS; i++){ const a = i * 4, b = a + 2; ix.push(a, a + 5, a + 1, a, a + 4, a + 5, b, b + 1, b + 5, b, b + 5, b + 4); } g.setIndex(ix); const m = new THREE.Mesh(g, material(look, 'curl')); m.castShadow = true; m.frustumCulled = false; S.add(m);
    const top = b.y - org.y; curl = { layer, m, b, TH, NS, p: 0, org, top, len: b.maxX - b.minX }; clipX.value = 99; return true;
  }
  function drawCurl() {
    const { m, b, TH, NS, p, org, top } = curl, L = Math.max(.001, p * (b.maxX - b.minX)), A = m.geometry.attributes, x0 = b.maxX - L, r0 = .07, gap = TH * 1.25, tot = (Math.sqrt(r0 * r0 + gap * L / Math.PI) - r0) / (gap / (2 * Math.PI)), R1 = r0 + gap * tot / (2 * Math.PI);
    const cx = x0 + .06, cy = b.y + R1 - TH * .4, z0 = b.minZ + .03, z1 = b.maxZ - .03;
    for (let i = 0; i <= NS; i++) { // outermost turn meets the blade
      const s = i / NS, a = tot * (1 - s), r = r0 + gap * a / (2 * Math.PI), th = -Math.PI / 2 + (tot - a), px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r, nx = Math.cos(th), ny = Math.sin(th), along = x0 + L * s;
      for (let k = 0; k < 4; k++) { const j = i * 4 + k, inn = k > 1 ? TH * .55 : 0, z = k % 2 ? z1 : z0; A.position.setXYZ(j, px - nx * inn, py - ny * inn, z + Math.sin(s * 40) * .006); A.normal.setXYZ(j, k > 1 ? -nx : nx, k > 1 ? -ny : ny, 0); A.sp.setXYZ(j, along - org.x, top - (k > 1 ? 0 : TH), z - org.z); A.skin.setX(j, 0); }
    } for (const k in A) A[k].needsUpdate = true; clipX.value = x0 - org.x; curl.R = R1; curl.cx = cx; curl.cy = cy;
  }
  function endCurl() {
    const { m, R, cx, cy, b, layer } = curl; S.remove(layer); layer.geometry.dispose(); const p = m.geometry.attributes.position, zc = (b.minZ + b.maxZ) / 2; for (let i = 0; i < p.count; i++)p.setXYZ(i, p.getX(i) - cx, p.getY(i) - cy, p.getZ(i) - zc); p.needsUpdate = true;
    const body = world.createRigidBody(RB(cx, cy + .02, zc)); world.createCollider(CYL((b.maxZ - b.minZ) / 2, R), body); body.setLinvel({ x: -2.4, y: 1.2, z: .5 }, true); body.setAngvel({ x: 0, y: .5, z: 7 }, true); pieces.push({ faces: [], c: V(), b: body, m, v: 0 }); curl = null; sound.noise({ f: 2500, to: 700, dur: .08, gain: .3 }); sound.tone({ f: 420, to: 180, dur: .1, gain: .2 }); buzz(14); msg = 'Clean curl'; ui.refresh();
  }
  const RB = (x, y, z) => R.RigidBodyDesc.dynamic().setTranslation(x, y, z), CYL = (h, r) => R.ColliderDesc.cylinder(h, r).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setDensity(.35).setFriction(.5);
  reset();
  return {
    name: 'Soap', scene: st.scene, cam, get title() { return look + ' soap'; }, get hint() { return msg || { Knife: 'Hold to cut. Try to keep the slices even', Wires: 'Hold to push the wires through', Peeler: 'Drag right to left along the top' }[tool]; },
    controls: () => [{ label: 'Tool', value: tool, options: ['Knife', 'Wires', 'Peeler'].map(x => [x, x]), set(x) { tool = x; msg = ''; state = null; } }, { label: 'Soap', value: look, options: Object.keys(LOOK).map(x => [x, x]), set(x) { look = x; reset(); } }, ...(tool === 'Knife' ? [{ button: 'Turn knife', run() { turn = !turn; } }] : []), { button: 'New bar', run: reset }],
    start() { first = true; }, stop() { creak.set(0); state = null; },
    pointer(type, ndc) {
      if (type !== 'up') hit(ndc); if (type === 'down') { first = false; if (tool === 'Peeler') { if (!curl && !startShave()) { msg = 'Nothing left to peel. Take a new bar'; ui.refresh(); } state = curl ? 'peel' : null; } else if (!state) state = 'press'; }
      if (type === 'move' && state === 'peel') state = 'peel'; if (type === 'up') { if (state === 'press') state = 'lift'; if (state === 'peel') state = 'autopeel'; }
    },
    key(d) { if (d) { if (tool === 'Peeler') { if (!curl && startShave()) state = 'autopeel'; } else if (!state) state = 'press'; } else if (state === 'press') state = 'lift'; },
    nudge(x) { aim.x = clamp(aim.x + x * .12, -2, 2); },
    update(dt, t) {
      if (freeze > 0) { freeze -= dt; dt *= .1; }
      knife.visible = tool === 'Knife'; wires.visible = tool === 'Wires'; plane.visible = tool === 'Peeler'; let speed = 0;
      const rest = tool === 'Wires' ? 1.75 : 1.38; if (first && !state) aim.x = 1.1 + Math.sin(t * .9) * .15;
      if (tool === 'Knife' || tool === 'Wires') {
        const far = Math.abs(((turn && tool === 'Knife' ? aim.z : aim.x) - kx)) > .03 && tool === 'Knife' && ky > 1.13; if (state === 'press' && !far) { const inside = ky < 2 * HY + .05, v = inside ? (tool === 'Wires' ? 1.25 : 1.9) : 4.5; ky -= v * dt; speed = inside ? 1 : 0; if (ky <= .012) { ky = .012; if (tool === 'Knife') finishKnife(); else doWires(); state = 'lift'; } } else { ky += (rest - ky) * ease(9, dt); if (state === 'lift' && ky > rest - .2) state = null; }
        if (ky > 1.13) kx += ((turn && tool === 'Knife' ? aim.z : aim.x) - kx) * ease(26, dt);
        knife.rotation.y = turn ? Math.PI / 2 : 0; knife.position.set(turn ? 0 : kx, ky, turn ? kx : .0); knife.rotation.z = 0; if (speed) knife.position[turn ? 'x' : 'z'] += Math.sin(t * 26) * .02; wires.position.set(0, ky, 0);
      } else {
        if (curl) { const L = curl.b.maxX - curl.b.minX, want = clamp((curl.b.maxX - aim.x) / L), p0 = curl.p; curl.p = state === 'peel' ? Math.max(p0, Math.min(p0 + dt * 2.6, want)) : Math.min(1, p0 + dt * .9); speed = clamp((curl.p - p0) / dt); drawCurl(); plane.position.set(curl.b.maxX - curl.p * L, curl.b.y - curl.TH, 0); if (curl.p >= .995) { endCurl(); state = null; } }
        else { const b = biggest(), y = b ? topOf(b).y : 1; plane.position.lerp(tmp.set(clamp(aim.x, -1.7, 1.75) + .05, y + .12, 0), ease(14, dt)); }
      }
      creak.set(speed ? .05 + .06 * speed : 0, 700 + 500 * Math.sin(t * 9) * .4); if (speed > .02) { gr -= dt * (.4 + speed); if (gr < 0) { gr = rand(.012, .04); grain(speed); if (Math.random() < .25) { buzz(4); const p = tool === 'Peeler' ? plane.position.clone().setZ(rand(-.7, .7)) : V(turn || tool === 'Wires' ? rand(-1.5, 1.5) : kx, 2 * HY, turn ? kx : rand(-.6, .6)); crumbs(p, 1, V(.02, .02, .02), .7); } } }
      if (queue.length) queue.shift()();
      world.timestep = clamp(dt, 1 / 240, 1 / 45); world.step(); for (const o of [...pieces]) {
        const v0 = o.v; const lv = o.b.linvel(); o.v = Math.hypot(lv.x, lv.y, lv.z); if (v0 - o.v > .9 && taps < 5) { taps++; const s = clamp(o.b.mass() * 1.4, .05, 1); sound.tone({ f: 620 - 420 * Math.sqrt(s) + rand(-50, 50), to: 150, dur: .05 + .05 * s, gain: .07 + .3 * s * clamp(v0 / 5) }); sound.noise({ f: 1500 + rand(-400, 900), dur: .02, gain: .08 }); }
        sync(o); if (o.m.position.y < -7.4) drop(o);
      } taps = Math.max(0, taps - dt * 40);
      flakes.update(dt, (x, z) => Math.abs(x) < 2.05 && Math.abs(z) < 2.05 ? 0 : -8);
      const d = 9.4 * Math.max(1, 1.12 / cam.aspect * .95); cam.position.set(0, d * .52, d * .92); cam.lookAt(0, .32, 0); shake.apply(cam, dt);
    }
  };

  function doWires() {
    sound.noise({ f: 700, to: 120, dur: .12, gain: .8, type: 'lowpass' }); sound.tone({ f: 170, to: 60, dur: .16, gain: .6 }); buzz([20, 30, 20]); shake.hit(.5);
    const on = o => o.m.position.y > 0 && o.faces.length; for (let y = 1; y < 4; y++) cut(V(0, 1, 0), y * PITCH + .01, 0, on);
    for (let x = -6; x <= 6; x++) cut(V(1, 0, 0), x * PITCH, .01, on); for (let z = -2.5; z <= 2.5; z++) cut(V(0, 0, 1), z * PITCH, .01, on);
    for (const o of pieces) if (o.faces.length) { const p = o.m.position; o.b.setLinvel({ x: p.x * .55 + rand(-.1, .1), y: rand(0, .5), z: p.z * 1.1 + rand(-.1, .1) }, true); }
    for (let i = 0; i < 26; i++) sound.tone({ f: rand(420, 1100), to: 260, dur: .04, gain: .08, delay: .1 + Math.pow(rand(), 1.6) * .9 }); crumbs(V(0, .5, 0), 50, V(1.6, .5, .7), 2.4); msg = `${pieces.length} cubes`; ui.refresh();
  }
}
