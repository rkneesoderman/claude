// VR: the floor is your floor and he is small. An RC controller sits in your left hand, your right hand points and picks up.
import * as T from 'three';
const BIG = 1.5;                                       // you are this many times bigger than in real life, so he is about 15 cm tall
const DEAD = .35, V = () => new T.Vector3();

export async function setupVR({ gl, scene, cam, monkey, solids, isHim, act, status, button }) {
  const you = new T.Group(); you.rotation.x = Math.PI / 2; you.scale.setScalar(BIG); const base = new T.Group(); base.add(you); scene.add(base); base.visible = false;      // his up is z, the headset's is y
  const ray = new T.Raycaster(), from = V(), to = V(), q = new T.Quaternion(), hands = [0, 1].map(i => { const h = { aim: gl.xr.getController(i), grip: gl.xr.getControllerGrip(i), src: null, was: {}, last: V(), speed: V() }; you.add(h.aim, h.grip); h.aim.addEventListener('connected', e => { h.src = e.data; dress(h) }); h.aim.addEventListener('disconnected', () => { h.src = null; h.grip.clear(); h.aim.clear() }); return h });
  const mat = c => new T.MeshStandardMaterial({ color: c, roughness: .6 }), box = (w, h, d, c, x = 0, y = 0, z = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); o.position.set(x, y, z); return o };

  // the RC controller, with a small screen
  const page = document.createElement('canvas'); page.width = 512; page.height = 320; const pen = page.getContext('2d'), screen = new T.CanvasTexture(page); screen.colorSpace = T.SRGBColorSpace; let shown = '';
  const HELP = ['Left stick: drive', 'X: hop    Y: wave, dance, leap', 'Left trigger: come here', 'Right trigger: point and go', 'Right grip: pick him up', 'A: fetch the ball    B: new ball'];
  const write = text => { if (text === shown) return; shown = text; pen.fillStyle = '#17301a'; pen.fillRect(0, 0, 512, 320); pen.fillStyle = '#ffc933'; pen.font = '700 34px "Nunito Sans", sans-serif'; pen.fillText(text, 20, 50, 472); pen.fillStyle = '#fff8e1'; pen.font = '700 27px "Nunito Sans", sans-serif'; HELP.forEach((l, i) => pen.fillText(l, 20, 102 + i * 38, 472)); screen.needsUpdate = true };
  const rc = new T.Group(), sticks = [-.055, .055].map(x => { const s = new T.Group(); s.position.set(x, .018, .03); const rod = box(.006, .022, .006, 0xc9ced2, 0, .011, 0), cap = new T.Mesh(new T.SphereGeometry(.009, 16, 12), mat(0xd9241c)); cap.position.y = .024; s.add(rod, cap); return s });
  rc.add(box(.19, .034, .11, 0x1f7a2e), ...sticks, box(.004, .11, .004, 0x222222, .08, .06, -.05)); const face = new T.Mesh(new T.PlaneGeometry(.15, .094), new T.MeshBasicMaterial({ map: screen })); face.position.set(0, .07, -.045); face.rotation.x = -.95; rc.add(face, box(.158, .102, .006, 0x17301a, 0, .066, -.0475)); rc.children.at(-1).rotation.x = -.95; rc.position.set(.02, .01, -.03); rc.rotation.x = .25;
  // the pointing hand: a wand, a beam and a ring where it lands
  const wand = box(.022, .022, .11, 0xffc933), line = new T.Line(new T.BufferGeometry().setFromPoints([V(), new T.Vector3(0, 0, -1)]), new T.LineBasicMaterial({ color: 0xd9241c })), ring = new T.Mesh(new T.RingGeometry(.03, .045, 40), new T.MeshBasicMaterial({ color: 0xd9241c, side: T.DoubleSide })); ring.visible = false; scene.add(ring);
  const dress = h => { h.grip.clear(); h.aim.clear(); if (h.src.handedness === 'left') h.grip.add(rc); else { h.grip.add(wand); h.aim.add(line) } };

  const headset = /OculusBrowser|Quest|Pico|Wolvic|VR/.test(navigator.userAgent), why = () => headset ? (window.top !== window ? 'This window blocks VR. The page has to be opened on its own website' : 'VR is switched off in this browser') : "No VR headset here. Open this page in your headset's browser";
  button.onclick = async () => {                       // ask for VR straight away: the headset only allows it right after a press
    if (!navigator.xr) return status(why(), true);
    try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); gl.xr.enabled = true; await gl.xr.setSession(s) } catch (e) { console.error(e); status(e.name === 'NotAllowedError' && headset && window.top === window ? 'VR was not allowed. Press Enter VR again and choose Allow' : why(), true) }
  };
  const keep = { fog: null }; gl.xr.addEventListener('sessionstart', () => { base.visible = true; const [x, y] = monkey.d.qpos; base.position.set(x - .9 * Math.cos(monkey.yaw), y - .9 * Math.sin(monkey.yaw), 0); base.rotation.z = monkey.yaw - Math.PI / 2; you.add(cam); cam.up.set(0, 1, 0); cam.position.set(0, 0, 0); cam.quaternion.identity() });
  gl.xr.addEventListener('sessionend', () => { drop(); base.visible = ring.visible = false; scene.add(cam); cam.up.set(0, 0, 1) });

  let held = null, tricks = 0;                          // what the right hand holds: 'him', 'ball' or nothing
  const buzz = (h, k, ms) => h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms);
  const drop = () => { if (!held) return; const v = held.h.speed.clone().clampLength(0, 3); if (held.what === 'him') monkey.letGo([v.x, v.y, v.z]); else { monkey.ball.hand = false; monkey.ball.v = [v.x, v.y, v.z] } held = null };
  const where = () => { cam.getWorldPosition(from); const x = monkey.d.qpos[0] - from.x, y = monkey.d.qpos[1] - from.y, r = Math.hypot(x, y) || 1, k = Math.min(.45, r / 2); return [from.x + x / r * k, from.y + y / r * k] };      // the floor in front of your feet
  const point = h => { h.aim.getWorldPosition(from); to.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(q)).normalize(); ray.set(from, to); ray.far = 8; return ray.intersectObjects(solids(), false)[0] };

  window.toRoom = p => you.worldToLocal(V().set(...p)).toArray();      // used by the test
  return dt => {                                       // every frame while in VR
    if (!gl.xr.isPresenting) return false; write(status());
    for (const h of hands) {
      const g = h.src?.gamepad; if (!h.src) continue; const now = h.grip.getWorldPosition(V()); h.speed.lerp(now.clone().sub(h.last).divideScalar(Math.max(dt, .004)), .4); h.last.copy(now);
      const down = i => !!g?.buttons[i]?.pressed, hit = i => { const n = down(i), w = h.was[i]; h.was[i] = n; return n && !w }, [, , x = 0, y = 0] = g?.axes || [];
      if (h.src.handedness === 'left') {
        sticks[0].rotation.set(y * .5, 0, -x * .5); const f = y < -DEAD, l = Math.abs(x) > DEAD ? -Math.sign(x) : 0; if (f || l) { act.drive(f, l); h.driving = true } else if (h.driving) { h.driving = false; act.drive(false, 0) }
        if (hit(0)) { act.go(...where()); buzz(h, .3, 40) } if (hit(4)) monkey.perform('hop'); if (hit(5)) monkey.perform(['wave', 'dance', 'leap'][tricks++ % 3]);
      } else {
        sticks[1].rotation.set(0, 0, 0); const p = held ? null : point(h); line.scale.z = p ? p.distance / BIG : 4; line.visible = !held; ring.visible = !!p && !isHim(p.object); if (p) ring.position.copy(p.point).setZ(p.point.z + .004);
        if (hit(0) && p) { act.tap(p); buzz(h, .3, 40) }
        if (hit(4)) act.fetch(where()); if (hit(5)) { act.toss(); }
        if (hit(1)) {                                   // close to your hand, or pointed at
          const near = (P, r) => now.distanceTo(V().set(...P)) < r, him = monkey.d.qpos.slice(0, 3); him[2] += .08;
          if (monkey.ball && !monkey.ball.held && (near(monkey.ball.p, .1) || p?.object === act.ballMesh)) { held = { what: 'ball', h }; monkey.ball.hand = true } else if (near(him, .22) || (p && isHim(p.object))) held = { what: 'him', h };
          if (held) buzz(h, .6, 60);
        }
        if (held && !down(1)) drop();
        if (held?.what === 'him') { const e = new T.Euler().setFromQuaternion(h.grip.getWorldQuaternion(q), 'ZXY'); monkey.carry(now.x, now.y, Math.max(now.z + .06, .05), e.z + Math.PI / 2 + (held.turn ??= monkey.yaw - e.z - Math.PI / 2)) }
        if (held?.what === 'ball') monkey.ball.p = [now.x, now.y, now.z];
        if (Math.abs(x) > .7 && !h.turned) { h.turned = true; cam.getWorldPosition(from); const a = -Math.sign(x) * Math.PI / 6, X = base.position.x - from.x, Y = base.position.y - from.y; base.position.x = from.x + X * Math.cos(a) - Y * Math.sin(a); base.position.y = from.y + X * Math.sin(a) + Y * Math.cos(a); base.rotation.z += a } else if (Math.abs(x) < .3) h.turned = false;
        if (Math.abs(y) > DEAD) { to.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(q)); const r = Math.hypot(to.x, to.y) || 1; base.position.x -= to.x / r * y * dt * 1.5; base.position.y -= to.y / r * y * dt * 1.5 }
      }
    }
    return true;
  };
}
