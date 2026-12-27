// VR: he is small. An RC controller sits in your left hand. Your right hand is a solid palm he stands on, it also points and throws.
import * as T from 'three';
const BIG = 1.5;                                       // you are this many times bigger than in real life, so he is about 15 cm tall
const DEAD = .35, V = () => new T.Vector3();

export async function setupVR({ gl, scene, cam, monkey, solids, isHim, act, status, button }) {
  const you = new T.Group(); you.rotation.x = Math.PI / 2; you.scale.setScalar(BIG); const base = new T.Group(); base.add(you); scene.add(base); base.visible = false;      // his up is z, the headset's is y
  const ray = new T.Raycaster(), from = V(), to = V(), q = new T.Quaternion(), hands = [0, 1].map(i => { const h = { aim: gl.xr.getController(i), grip: gl.xr.getControllerGrip(i), src: null, was: {}, last: V(), speed: V() }; you.add(h.aim, h.grip); h.aim.addEventListener('connected', e => { h.src = e.data; dress(h) }); h.aim.addEventListener('disconnected', () => { h.src = null; h.grip.clear(); h.aim.clear() }); return h });
  const mat = c => new T.MeshStandardMaterial({ color: c, roughness: .6 }), box = (w, h, d, c, x = 0, y = 0, z = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); o.position.set(x, y, z); return o };

  // the RC controller, with a small screen
  const page = document.createElement('canvas'); page.width = 512; page.height = 320; const pen = page.getContext('2d'), screen = new T.CanvasTexture(page); screen.colorSpace = T.SRGBColorSpace; let shown = '';
  const HELP = ['Left stick: drive', 'X: hop    Y: wave, dance, leap', 'Left trigger: come here', 'Right trigger: point and go', 'Right grip: up on your hand, hold and let go to throw', 'A: fetch the ball    B: new ball', 'Left grip + stick: you taller or smaller'];
  const write = text => { if (text === shown) return; shown = text; pen.fillStyle = '#17301a'; pen.fillRect(0, 0, 512, 320); pen.fillStyle = '#ffc933'; pen.font = '700 34px "Nunito Sans", sans-serif'; pen.fillText(text, 20, 50, 472); pen.fillStyle = '#fff8e1'; pen.font = '700 25px "Nunito Sans", sans-serif'; HELP.forEach((l, i) => pen.fillText(l, 20, 96 + i * 34, 472)); screen.needsUpdate = true };
  const rc = new T.Group(), sticks = [-.055, .055].map(x => { const s = new T.Group(); s.position.set(x, .018, .03); const rod = box(.006, .022, .006, 0xc9ced2, 0, .011, 0), cap = new T.Mesh(new T.SphereGeometry(.009, 16, 12), mat(0xd9241c)); cap.position.y = .024; s.add(rod, cap); return s });
  rc.add(box(.19, .034, .11, 0x1f7a2e), ...sticks, box(.004, .11, .004, 0x222222, .08, .06, -.05)); const face = new T.Mesh(new T.PlaneGeometry(.15, .094), new T.MeshBasicMaterial({ map: screen })); face.position.set(0, .07, -.045); face.rotation.x = -.95; rc.add(face, box(.158, .102, .006, 0x17301a, 0, .066, -.0475)); rc.children.at(-1).rotation.x = -.95; rc.position.set(.02, .01, -.03); rc.rotation.x = .25;
  // the pointing hand: a wand, a beam and a ring where it lands
  const [pa, pb, pc, pf] = monkey.k.palm, glove = new T.Group(), skin = new T.MeshStandardMaterial({ color: 0xffc933, roughness: .7 }), limb = (r, len, x, y, turn = 0) => { const g = new T.CapsuleGeometry(r, len - 2 * r, 8, 16); g.rotateZ(Math.PI / 2); g.scale(1, 1, pc / r); const o = new T.Mesh(g, skin); o.position.set(x, y, -pc); o.rotation.z = turn; glove.add(o) };
  { const p = new T.Shape(), r = .03, x = pa, y = pb; p.moveTo(-x + r, -y * .8); p.quadraticCurveTo(x, -y, x, -y + r); p.lineTo(x, y - r); p.quadraticCurveTo(x, y, x - r, y); p.lineTo(-x + r, y * .8); p.quadraticCurveTo(-x, y * .7, -x, 0); p.quadraticCurveTo(-x, -y * .7, -x + r, -y * .8); const g = new T.ExtrudeGeometry(p, { depth: pc * 2 - .008, bevelSize: .004, bevelThickness: .004, bevelSegments: 4 }); g.translate(0, 0, -pc * 2 + .004); glove.add(new T.Mesh(g, skin)) }
  [[.95, -.76], [1.1, -.26], [1.05, .26], [.85, .74]].forEach(([l, y]) => limb(.019, .03 + pf * 2 * l, pa + pf * l - .015, pb * y)); limb(.021, .1, .015, -pb - .022, -.75);      // four fingers and a thumb, a right hand with the palm up
  glove.children.forEach(o => { o.castShadow = o.receiveShadow = true }); glove.visible = false; scene.add(glove);
  const line = new T.Line(new T.BufferGeometry().setFromPoints([V(), new T.Vector3(0, 0, -1)]), new T.LineBasicMaterial({ color: 0xd9241c })), ring = new T.Mesh(new T.RingGeometry(.03, .045, 40), new T.MeshBasicMaterial({ color: 0xd9241c, side: T.DoubleSide })); ring.visible = false; scene.add(ring);
  const dress = h => { h.grip.clear(); h.aim.clear(); if (h.src.handedness === 'left') h.grip.add(rc); else h.aim.add(line) };

  const headset = /OculusBrowser|Quest|Pico|Wolvic|VR/.test(navigator.userAgent), why = () => headset ? (window.top !== window ? 'This window blocks VR. The page has to be opened on its own website' : 'VR is switched off in this browser') : "No VR headset here. Open this page in your headset's browser";
  button.onclick = async () => {                       // ask for VR straight away: the headset only allows it right after a press
    if (!navigator.xr) return status(why(), true);
    try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); gl.xr.enabled = true; await gl.xr.setSession(s) } catch (e) { console.error(e); status(e.name === 'NotAllowedError' && headset && window.top === window ? 'VR was not allowed. Press Enter VR again and choose Allow' : why(), true) }
  };
  const keep = { fog: null }; gl.xr.addEventListener('sessionstart', () => { base.visible = true; const [x, y] = monkey.d.qpos; base.position.set(x - .7 * Math.cos(monkey.yaw), y - .7 * Math.sin(monkey.yaw), 0); level = 0; base.rotation.z = monkey.yaw - Math.PI / 2; you.add(cam); cam.up.set(0, 1, 0); cam.position.set(0, 0, 0); cam.quaternion.identity() });
  gl.xr.addEventListener('sessionend', () => { drop(); monkey.setPalm(null); base.visible = ring.visible = glove.visible = false; scene.add(cam); cam.up.set(0, 0, 1) });

  let level = 0, eyes = .8, facing = 0, dropped = 0; try { eyes = +localStorage.eyes || .8 } catch {}      // eyes: how high they are above the ground he walks on, in real metres. The ground comes up to you, like a low table
  const setEyes = () => { base.position.z = (eyes - cam.position.y) * BIG };
  let held = null, tricks = 0;                          // what the right hand holds: 'him', 'ball' or nothing
  const buzz = (h, k, ms) => h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms);
  const drop = () => { if (!held) return; const v = held.h.trail.reduce((a, b) => b.v.length() > a.length() ? b.v : a, V()).clone().clampLength(0, 3);      // the fastest your hand went just before you let go
    if (held.what === 'him') { if (v.length() > .35) { dropped = performance.now() + 900; monkey.setPalm(null) } monkey.letGo([v.x, v.y, v.z]) } else { monkey.ball.hand = false; monkey.ball.v = [v.x, v.y, v.z] } held = null };
  const where = () => { cam.getWorldPosition(from); const x = monkey.d.qpos[0] - from.x, y = monkey.d.qpos[1] - from.y, r = Math.hypot(x, y) || 1, k = Math.min(.45, r / 2); return [from.x + x / r * k, from.y + y / r * k] };      // the floor in front of your feet
  const point = h => { h.aim.getWorldPosition(from); to.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(q)).normalize(); ray.set(from, to); ray.far = 8; return ray.intersectObjects(solids(), false)[0] };

  window.toRoom = p => you.worldToLocal(V().set(...p)).toArray();      // used by the test
  return dt => {                                       // every frame while in VR
    if (!gl.xr.isPresenting) return false; write(status()); if (level < 10 && cam.position.y > .3 && ++level === 10) setEyes();      // once the headset knows how tall you are
    for (const h of hands) {
      const g = h.src?.gamepad; if (!h.src) continue; const now = h.grip.getWorldPosition(V()); h.speed.lerp(now.clone().sub(h.last).divideScalar(Math.max(dt, .004)), .4); h.last.copy(now); const at = performance.now(); h.trail = [...(h.trail || []).filter(q => at - q.at < 150), { at, v: h.speed.clone() }];
      const down = i => !!g?.buttons[i]?.pressed, hit = i => { const n = down(i), w = h.was[i]; h.was[i] = n; return n && !w }, [, , x = 0, y = 0] = g?.axes || [];
      if (h.src.handedness === 'left') {
        if (down(1)) { if (Math.abs(y) > DEAD) { eyes = Math.min(1.8, Math.max(.3, eyes - y * dt * .5)); base.position.z -= y * dt * .5 * BIG; if (eyes === 1.8 || eyes === .3) setEyes(); try { localStorage.eyes = eyes } catch {} } if (h.driving) { h.driving = false; act.drive(false, 0) } continue }
        sticks[0].rotation.set(y * .5, 0, -x * .5); const f = y < -DEAD, l = Math.abs(x) > DEAD ? -Math.sign(x) : 0; if (f || l) { act.drive(f, l); h.driving = true } else if (h.driving) { h.driving = false; act.drive(false, 0) }
        if (hit(0)) { act.go(...where()); buzz(h, .3, 40) } if (hit(4)) monkey.perform('hop'); if (hit(5)) monkey.perform(['wave', 'dance', 'leap'][tricks++ % 3]);
      } else {
        sticks[1].rotation.set(0, 0, 0);
        // your palm: flat, level, fingers the way the controller points
        to.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(q)); if (Math.hypot(to.x, to.y) > .35) facing = Math.atan2(to.y, to.x);
        const open = performance.now() > dropped && held?.what !== 'ball' && now.z > monkey.floor(now.x, now.y) - .15;      // an arm hanging down below his floor is not a palm on it
        monkey.setPalm(open ? { p: [now.x + .04 * Math.cos(facing), now.y + .04 * Math.sin(facing), now.z + .02 - (held ? .02 : 0)], yaw: facing } : null);
        glove.visible = true; const P = monkey.palm; if (P) { glove.position.set(P.p[0], P.p[1], P.p[2] + .002); glove.rotation.z = P.yaw } else { glove.position.set(now.x + .04 * Math.cos(facing), now.y + .04 * Math.sin(facing), now.z - .02); glove.rotation.z = facing }
        const up = monkey.riding && !monkey.palmLow, p = held || up ? null : point(h); line.scale.z = p ? p.distance / BIG : 4; line.visible = !held && !up; ring.visible = !!p && !isHim(p.object); if (p) ring.position.copy(p.point).setZ(p.point.z + .004);
        if (hit(0)) { if (up) { dropped = performance.now() + 900; monkey.setPalm(null); monkey.air = 1; buzz(h, .5, 60) } else if (p) { act.tap(p); buzz(h, .3, 40) } }      // on your hand: open it, and he falls with the speed he has
        if (hit(4)) act.fetch(where()); if (hit(5)) { act.toss(); }
        if (hit(1)) {                                   // close to your hand, or pointed at
          const near = (P, r) => now.distanceTo(V().set(...P)) < r, him = monkey.d.qpos.slice(0, 3); him[2] += .08;
          if (monkey.ball && !monkey.ball.held && (near(monkey.ball.p, .1) || p?.object === act.ballMesh)) { held = { what: 'ball', h }; monkey.ball.hand = true } else if (monkey.riding) held = { what: 'him', h }; else if (near(him, .3) || (p && isHim(p.object))) { if (monkey.board()) buzz(h, .6, 60) }
          if (held) buzz(h, .6, 60);
        }
        if (held && !down(1)) drop();
        if (held?.what === 'him') { const P = monkey.palm, c = Math.cos(P.yaw), s = Math.sin(P.yaw); monkey.carry(P.p[0] + c * .025, P.p[1] + s * .025, P.p[2] + monkey.k.stands + .004, P.yaw + Math.PI) }
        if (held?.what === 'ball') monkey.ball.p = [now.x, now.y, now.z];
        if (Math.abs(x) > .7 && !h.turned) { h.turned = true; cam.getWorldPosition(from); const a = -Math.sign(x) * Math.PI / 6, X = base.position.x - from.x, Y = base.position.y - from.y; base.position.x = from.x + X * Math.cos(a) - Y * Math.sin(a); base.position.y = from.y + X * Math.sin(a) + Y * Math.cos(a); base.rotation.z += a } else if (Math.abs(x) < .3) h.turned = false;
        if (Math.abs(y) > DEAD) { to.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(q)); const r = Math.hypot(to.x, to.y) || 1; base.position.x -= to.x / r * y * dt * 1.5; base.position.y -= to.y / r * y * dt * 1.5 }
      }
    }
    return true;
  };
}
