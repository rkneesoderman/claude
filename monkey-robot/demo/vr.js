// VR: he is small. Your right hand is a real, solid hand: he has to balance on it. An RC controller sits in your left hand, until you reach out to pet him.
// Put the controllers down and both hands are your own tracked hands.
import * as T from 'three';
import { Hand } from './hand.js';
const BIG = 1.5;                                       // you are this many times bigger than in real life, so he is about 15 cm tall
const DEAD = .35, V = () => new T.Vector3();

export async function setupVR({ gl, scene, cam, monkey, solids, isHim, act, status, button }) {
  const you = new T.Group(); you.rotation.x = Math.PI / 2; you.scale.setScalar(BIG); const base = new T.Group(); base.add(you); scene.add(base); base.visible = false;      // his up is z, the headset's is y
  const ray = new T.Raycaster(), from = V(), to = V(), q = new T.Quaternion(), hands = [0, 1].map(i => { const h = { aim: gl.xr.getController(i), grip: gl.xr.getControllerGrip(i), own: gl.xr.getHand(i), src: null, was: {} }; you.add(h.aim, h.grip, h.own); h.aim.addEventListener('selectstart', () => { h.pinch = true }); h.aim.addEventListener('selectend', () => { h.pinch = false }); h.aim.addEventListener('connected', e => { h.src = e.data; dress(h) }); h.aim.addEventListener('disconnected', () => { h.src = null; h.pinch = false; h.hand?.hide(); h.grip.clear(); h.aim.clear() }); return h });
  const mat = c => new T.MeshStandardMaterial({ color: c, roughness: .6 }), box = (w, h, d, c, x = 0, y = 0, z = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); o.position.set(x, y, z); return o };

  // the RC controller, with a small screen
  const page = document.createElement('canvas'); page.width = 512; page.height = 320; const pen = page.getContext('2d'), screen = new T.CanvasTexture(page); screen.colorSpace = T.SRGBColorSpace; let shown = '';
  const HELP = ['Left stick: drive     X: hop     Y: tricks', 'Left trigger: come here', 'Right trigger: point and go', 'Right palm up near the floor: he gets on', 'Grip near him, either hand: grab. Put him on your palm or throw', 'Stroke him with either hand to pet him', 'A: fetch the ball     B: new ball', 'Left grip + stick: you taller or smaller'];
  const write = text => { if (text === shown) return; shown = text; pen.fillStyle = '#17301a'; pen.fillRect(0, 0, 512, 320); pen.fillStyle = '#ffc933'; pen.font = '700 34px "Nunito Sans", sans-serif'; pen.fillText(text, 20, 50, 472); pen.fillStyle = '#fff8e1'; pen.font = '700 23px "Nunito Sans", sans-serif'; HELP.forEach((l, i) => pen.fillText(l, 20, 92 + i * 31, 472)); screen.needsUpdate = true };
  const rc = new T.Group(), sticks = [-.055, .055].map(x => { const s = new T.Group(); s.position.set(x, .018, .03); const rod = box(.006, .022, .006, 0xc9ced2, 0, .011, 0), cap = new T.Mesh(new T.SphereGeometry(.009, 16, 12), mat(0xd9241c)); cap.position.y = .024; s.add(rod, cap); return s });
  rc.add(box(.19, .034, .11, 0x1f7a2e), ...sticks, box(.004, .11, .004, 0x222222, .08, .06, -.05)); const face = new T.Mesh(new T.PlaneGeometry(.15, .094), new T.MeshBasicMaterial({ map: screen })); face.position.set(0, .07, -.045); face.rotation.x = -.95; rc.add(face, box(.158, .102, .006, 0x17301a, 0, .066, -.0475)); rc.children.at(-1).rotation.x = -.95; rc.position.set(.02, .01, -.03); rc.rotation.x = .25;
  // your hands, a beam and a ring where it lands
  const both = { left: new Hand(scene, monkey.k.palm, false), right: new Hand(scene, monkey.k.palm, true) };
  const line = new T.Line(new T.BufferGeometry().setFromPoints([V(), new T.Vector3(0, 0, -1)]), new T.LineBasicMaterial({ color: 0xd9241c })), ring = new T.Mesh(new T.RingGeometry(.03, .045, 40), new T.MeshBasicMaterial({ color: 0xd9241c, side: T.DoubleSide })); ring.visible = false; scene.add(ring);
  const dress = h => { h.hand?.hide(); h.grip.clear(); h.aim.clear(); const { handedness: side, hand } = h.src; h.hand = both[side] || both.right; h.right = side !== 'left'; if (!h.right && !hand) h.grip.add(rc); else h.aim.add(line.clone()) };

  const headset = /OculusBrowser|Quest|Pico|Wolvic|VR/.test(navigator.userAgent), why = () => headset ? (window.top !== window ? 'This window blocks VR. The page has to be opened on its own website' : 'VR is switched off in this browser') : "No VR headset here. Open this page in your headset's browser";
  button.onclick = async () => {                       // ask for VR straight away: the headset only allows it right after a press
    if (!navigator.xr) return status(why(), true);
    try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); gl.xr.enabled = true; await gl.xr.setSession(s) } catch (e) { console.error(e); status(e.name === 'NotAllowedError' && headset && window.top === window ? 'VR was not allowed. Press Enter VR again and choose Allow' : why(), true) }
  };
  const keep = { fog: null }; gl.xr.addEventListener('sessionstart', () => { base.visible = true; const [x, y] = monkey.d.qpos; base.position.set(x - .7 * Math.cos(monkey.yaw), y - .7 * Math.sin(monkey.yaw), 0); level = 0; base.rotation.z = monkey.yaw - Math.PI / 2; you.add(cam); cam.up.set(0, 1, 0); cam.position.set(0, 0, 0); cam.quaternion.identity() });
  gl.xr.addEventListener('sessionend', () => { drop(); monkey.setPalm(null); base.visible = ring.visible = false; both.left.hide(); both.right.hide(); main = null; scene.add(cam); cam.up.set(0, 0, 1) });

  let level = 0, eyes = .8, main = null, soft = 0, hit = 0; try { eyes = +localStorage.eyes || .8 } catch {}      // eyes: how high they are above the ground he walks on, in real metres. main: the hand he can stand on. soft: until then it lets him go through
  const setEyes = () => { base.position.z = (eyes - cam.position.y) * BIG };
  let held = null, tricks = 0;                          // what a hand holds: 'him', 'ball' or nothing
  const buzz = (h, k, ms) => h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms);
  const drop = () => { if (!held) return; const v = held.h.hand.thrown, fast = v.length() > .9; if (held.what === 'him') { if (!fast && monkey.setOn()) buzz(main || held.h, .4, 50); else { if (fast || held.h.hand.n.z < .5) { soft = performance.now() + 700; monkey.setPalm(null) } monkey.letGo([v.x, v.y, v.z]) } } else { monkey.ball.hand = false; monkey.ball.v = [v.x, v.y, v.z] } held = null };
  const part = name => { const i = monkey.id(name) * 3, p = monkey.d.geom_xpos; return V().set(p[i], p[i + 1], p[i + 2]) };
  // the nearest bit of him to a hand: his head, his back or his belly
  const nearest = hand => { let best = null; for (const [name, r] of [['skull', .052], ['torso', .05], ['base', .046]]) { const c = part(name); for (const p of hand.points) { const d = p.distanceTo(c) - r - .012; if (!best || d < best.d) best = { d, name, out: p.clone().sub(c).normalize(), c } } } return best };
  // a hand that is not holding him up: slow and gentle is petting, fast is a push
  const touch = (h, dt) => {
    const hand = h.hand, near = nearest(hand); if (near.d > .012 || monkey.hung) { h.pets = false; return null } const v = hand.v.clone(); if (monkey.riding && main) v.sub(main.hand.v);
    if (v.length() > 1.1) { if (performance.now() > hit && !monkey.fell && -near.out.dot(v) > .6) { hit = performance.now() + 700; const c = Math.cos(monkey.yaw), s = Math.sin(monkey.yaw), k = Math.min(1, .45 / Math.hypot(v.x, v.y)); act.shove((c * v.x + s * v.y) * k, (c * v.y - s * v.x) * k); buzz(h, .8, 60) } return null }
    h.pets = true; monkey.pet(near.out.toArray(), v.length(), dt); if (v.length() > .06 && Math.random() < dt * 9) buzz(h, .15, 35); return near.d < 0 ? near.out.multiplyScalar(-near.d) : null;
  };
  const heading = hand => { if (Math.hypot(hand.x.x, hand.x.y) > .4) hand.way = Math.atan2(hand.x.y, hand.x.x); return hand.way || 0 };
  const where = () => { cam.getWorldPosition(from); const x = monkey.d.qpos[0] - from.x, y = monkey.d.qpos[1] - from.y, r = Math.hypot(x, y) || 1, k = Math.min(.45, r / 2); return [from.x + x / r * k, from.y + y / r * k] };      // the floor in front of your feet
  const point = h => { h.aim.getWorldPosition(from); to.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(q)).normalize(); ray.set(from, to); ray.far = 8; return ray.intersectObjects(solids(), false)[0] };

  window.vrHands = both; window.vrYou = you; window.toRoom = p => you.worldToLocal(V().set(...p)).toArray();      // used by the test
  return dt => {                                       // every frame while in VR
    if (!gl.xr.isPresenting) return false; write(status()); if (level < 10 && cam.position.y > .3 && ++level === 10) setEyes();      // once the headset knows how tall you are
    const now = performance.now(), live = [];
    for (const h of hands) {
      const g = h.src?.gamepad, own = !!h.src?.hand; if (!h.src) continue; if (own ? h.hand.fromJoints(h.own, dt) : (h.hand.fromController(h.grip, g?.buttons[0]?.value || 0, g?.buttons[1]?.value || 0, dt), true)) live.push(h); else { h.hand.hide(); if (held?.h === h) drop() }
    }
    // which hand he can stand on: the right one, or with your own hands whichever lies palm up nearest to him
    const him = V().set(...monkey.d.qpos.slice(0, 3)).setZ(monkey.d.qpos[2] + .06), can = live.filter(h => h.right || h.src.hand), far = h => h.hand.p.distanceTo(him) + (h.hand.n.z < .3 ? 9 : 0);
    if (!can.includes(main)) main = null; if (!monkey.riding && !held) for (const h of can) if (!main || far(h) < far(main) - .08) { main = h; monkey.setPalm(null) }
    for (const h of live) {
      const g = h.src.gamepad, own = !!h.src.hand, hand = h.hand, at = hand.p, down = i => own ? i === 0 ? h.pinch : i === 1 && hand.closed : !!g?.buttons[i]?.pressed, hit = i => { const n = down(i), w = h.was[i]; h.was[i] = n; return n && !w }, [, , x = 0, y = 0] = own ? [] : g?.axes || [], up = monkey.riding && !monkey.palmLow;
      let shift = null;
      if (h === main) {                                 // solid as long as the palm looks up. It only gets solid when he is not in the middle of it
        const P = monkey.palm, was = P?.solid, d = him.clone().sub(at), out = d.dot(hand.n), clear = d.length() > .2 || out > .09; const solid = now > soft && held?.h !== h && (was ? hand.n.z > .1 : hand.n.z > .35 && clear);
        if (at.z < monkey.floor(at.x, at.y) - .06) monkey.setPalm(null); else monkey.setPalm({ p: at.toArray(), q: [hand.q.w, hand.q.x, hand.q.y, hand.q.z], fingers: hand.solid, solid });
        if (!solid && held?.h !== h) shift = touch(h, dt);
      } else if (!held || held.h !== h) shift = touch(h, dt);
      const rest = !h.right && !own; if (rest) { h.open = held?.h === h || nearest(hand).d < (h.open ? .22 : .16); rc.visible = !h.open } if (!rest || h.open) { hand.draw(shift); if (h === main && monkey.palm && !held) { const { p, q: [w, a, b, c] } = monkey.palm; hand.group.position.set(...p); if (shift) hand.group.position.add(shift); hand.group.quaternion.set(a, b, c, w) } } else hand.hide();
      if (h.right || own || h.open) {                   // point, grab, throw
        const beam = h.aim.children.find(o => o.isLine), busy = up || held || h.pets || (own && hand.n.z > .3), p = busy || rest ? null : point(h); if (beam) { beam.visible = !busy; beam.scale.z = p ? p.distance / BIG : 4 } if (h.right) { ring.visible = !!p && !isHim(p.object); if (p) ring.position.copy(p.point).setZ(p.point.z + .004) }
        if (!rest && hit(0) && p && !(own && hand.closed)) { act.tap(p); buzz(h, .3, 40) }
        if (hit(1) && !held) {                          // your hand closes: around the ball, or around him
          const palm = at.clone().addScaledVector(hand.n, .05); if (monkey.ball && !monkey.ball.held && (palm.distanceTo(V().set(...monkey.ball.p)) < .11 || (!own && p?.object === act.ballMesh))) { held = { what: 'ball', h }; monkey.ball.hand = true } else if (palm.distanceTo(him) < .2 || nearest(hand).d < .06) { held = { what: 'him', h, turn: monkey.yaw - heading(hand) }; if (h === main) monkey.setPalm(null) } if (held) buzz(h, .6, 60);
        }
        if (held?.h === h && !down(1)) drop();
        if (held?.h === h) { const c = at.clone().addScaledVector(hand.n, .06); if (held.what === 'him') monkey.carry(c.x, c.y, Math.max(c.z - .06 * (1 - Math.max(0, hand.n.z)), monkey.floor(c.x, c.y) + monkey.k.stands), heading(hand) + held.turn); else monkey.ball.p = at.clone().addScaledVector(hand.n, .04).toArray() }
      }
      if (own) continue;
      if (!h.right) {
        if (h.open) h.was[1] = down(1); else if (down(1)) { if (Math.abs(y) > DEAD) { eyes = Math.min(1.8, Math.max(.3, eyes - y * dt * .5)); base.position.z -= y * dt * .5 * BIG; if (eyes === 1.8 || eyes === .3) setEyes(); try { localStorage.eyes = eyes } catch {} } if (h.driving) { h.driving = false; act.drive(false, 0) } continue }
        sticks[0].rotation.set(y * .5, 0, -x * .5); const f = y < -DEAD, l = Math.abs(x) > DEAD ? -Math.sign(x) : 0; if (f || l) { act.drive(f, l); h.driving = true } else if (h.driving) { h.driving = false; act.drive(false, 0) }
        if (hit(0)) { act.go(...where()); buzz(h, .3, 40) } if (hit(4)) monkey.perform('hop'); if (hit(5)) monkey.perform(['wave', 'dance', 'leap'][tricks++ % 3]);
      } else {
        if (hit(4)) act.fetch(where()); if (hit(5)) act.toss();
        if (Math.abs(x) > .7 && !h.turned) { h.turned = true; cam.getWorldPosition(from); const a = -Math.sign(x) * Math.PI / 6, X = base.position.x - from.x, Y = base.position.y - from.y; base.position.x = from.x + X * Math.cos(a) - Y * Math.sin(a); base.position.y = from.y + X * Math.sin(a) + Y * Math.cos(a); base.rotation.z += a } else if (Math.abs(x) < .3) h.turned = false;
        if (Math.abs(y) > DEAD) { to.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(q)); const r = Math.hypot(to.x, to.y) || 1; base.position.x -= to.x / r * y * dt * 1.5; base.position.y -= to.y / r * y * dt * 1.5 }
      }
    }
    return true;
  };
}
