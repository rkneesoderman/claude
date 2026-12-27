// Hard things for the press: drinks cans that fold up like a concertina, and a toy truck. Neither springs back.
import { THREE, sound, buzz, clamp, rand, canvasTex, steel, Bits } from './core.js';
import { Car } from './cars.js';
export function crushables(set) {
  const bits = new Bits(set, new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshPhysicalMaterial({ roughness: .15, clearcoat: 1 }), 220), v = new THREE.Vector3(), vel = new THREE.Vector3(), c = new THREE.Color();
  const spray = (n, r, y, speed, size, cols) => { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(.35, 1) * speed; bits.add(v.set(Math.cos(a) * r, y * rand(.5, 1.1), Math.sin(a) * r), vel.set(Math.cos(a) * s, rand(.3, 3.2), Math.sin(a) * s), size * rand(.5, 1.3), c.set(cols[i % cols.length]), rand(.9, 2)); } };
  // ---- cans ----
  const R = .43, H = 1.3, NU = 56, NV = 60, cans = new THREE.Group(); set.add(cans);
  const label = (a, b) => canvasTex(1024, 512, (x, w, h) => {
    x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; x.beginPath(); x.moveTo(0, h * .74); for (let i = 0; i <= w; i += 8) x.lineTo(i, h * .74 + Math.sin(i / w * 6.2832 * 2) * 38); x.lineTo(w, h); x.lineTo(0, h); x.fill();
    x.font = '800 150px "M PLUS 1p",system-ui,sans-serif'; x.textAlign = 'center'; for (const q of [.25, .75]) x.fillText('Oddly', w * q, h * .52);
  });
  const skins = [['#e4570b', '#fff3df'], ['#f7efe0', '#d8264a'], ['#0f7f8c', '#ffe27a']].map(q => new THREE.MeshPhysicalMaterial({ map: label(...q), metalness: .55, roughness: .27, clearcoat: .7, clearcoatRoughness: .12, side: THREE.DoubleSide })), metal = steel({ color: 0xd5dade, roughness: .24, side: THREE.DoubleSide });
  const list = [[0, 0], ...[0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * 1.0472 + .3) * .93, Math.sin(i * 1.0472 + .3) * .93])].map(([x, z], n) => {
    const g = new THREE.BufferGeometry(), uv = [], side = [], ends = [], at = (i, j) => j * (NU + 1) + i; for (let j = 0; j <= NV; j++)for (let i = 0; i <= NU; i++)uv.push(i / NU, clamp((j - 6) / (NV - 12)));
    for (let j = 0; j < NV; j++)for (let i = 0; i < NU; i++)(j < 5 || j >= NV - 7 ? ends : side).push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([...side, ...ends]); g.addGroup(0, side.length, 0); g.addGroup(side.length, ends.length, 1);
    const m = new THREE.Mesh(g, [skins[n % 3], metal]); m.position.set(x, 0, z); m.rotation.y = rand(0, 6.28); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cans.add(m); return { g, m };
  });
  // outline of a can from the middle of its base (0) up the wall and back to the middle of its lid (1): radius and height
  const outline = [[0, .06], [.3, .05], [.33, 0], [.36, .0], [.4, .04], [.43, .1], ...Array.from({ length: NV - 12 }, (_, i) => [R, .1 + (i + 1) / (NV - 11) * (H - .24)]), [.425, H - .12], [.38, H - .04], [.365, H - .01], [.37, H], [.35, H], [.335, H - .05], [0, H - .05]];
  let canH = H, fold = 0, popped = false;
  function shapeCan(o, h, s) {
    const p = o.g.attributes.position.array, k = clamp(1 - h / H), N = 5, amp = .13 * Math.sqrt(k) * (1 - .35 * k), lean = Math.sin(k * 3.1) * .07;
    for (let j = 0, q = 0; j <= NV; j++) {
      const [r0, y0] = outline[j], f = y0 / H, wall = r0 > .42 ? 1 : 0, phase = f * N, row = Math.floor(phase), w = Math.sin((phase - row) * Math.PI), y = Math.max(.004, Math.min(h, f * h)), bx = Math.sin(f * 3.14) * lean * Math.cos(s * 2.4), bz = Math.sin(f * 3.14) * lean * Math.sin(s * 2.4);
      for (let i = 0; i <= NU; i++, q += 3) { const a = i / NU * 6.28318, dent = wall * amp * w * (row % 2 ? 1 : -1) * (.75 + .45 * Math.cos(a * 4 + row * 2.1 + s)) + wall * k * .045, r = r0 + dent; p[q] = Math.cos(a) * r + bx; p[q + 2] = -Math.sin(a) * r + bz; p[q + 1] = clamp(y + wall * k * (1 - k) * .1 * Math.sin(a * 3 + row * 1.7 + s), .004, h); }
    }
    o.g.attributes.position.needsUpdate = true; o.g.computeVertexNormals();
  }
  const drawCans = () => list.forEach((o, i) => shapeCan(o, canH, i * 1.7));
  const crunch = (n, low) => { for (let i = 0; i < n; i++) { sound.noise({ f: rand(1800, 5200) * low, to: rand(700, 1600) * low, q: rand(1.5, 5), dur: rand(.02, .07), gain: rand(.2, .42), delay: i * rand(.008, .02) }); if (i % 2 === 0) sound.tone({ f: rand(420, 1300) * low, to: rand(260, 600) * low, dur: .05, gain: .08, type: 'triangle', delay: i * .012 }); } buzz(9); };
  // ---- truck ----
  const S = .56; let car, carTop = 9, step = 0, glass = false; const garage = new THREE.Group(); garage.scale.setScalar(S); garage.rotation.y = Math.PI / 4; set.add(garage);
  cans.visible = garage.visible = false;
  return {
    cans: {
      show(on) { cans.visible = on; if (on) { canH = H; fold = 0; popped = false; drawCans(); } },
      press(y, on) { // y is the underside of the plate; returns the push in tonnes
        if (y >= canH) return 0; if (y < canH - .002) { canH = y; drawCans(); const k = 1 - canH / H, f = Math.floor(k * 14); if (f > fold) { fold = f; crunch(5, 1); } if (!popped && k > .16) { popped = true; spray(70, 1.25, .8, 3.4, .1, ['#7a2f0c', '#a34a12', '#fff3df']); sound.noise({ f: 5200, to: 1800, dur: .5, gain: .4, type: 'highpass' }); sound.tone({ f: 260, to: 90, dur: .09, gain: .4 }); } }
        const k = 1 - canH / H; return on ? 3 + 9 * k + 150 * Math.max(0, k - .8) * 5 : 0;
      }
    },
    truck: {
      show(on) { garage.visible = on; if (car) { garage.remove(car.group); car.g.dispose(); car = null; } if (on) { car = new Car('pickup', 0xc8210f); garage.add(car.group); carTop = car.T.roof; step = 0; glass = false; } },
      press(y, on) {
        const h = y / S; if (!car || h >= carTop) return 0; if (h < carTop - .004) { carTop = h; for (let i = 0; i < car.top.length; i++)car.top[i] = Math.min(car.top0[i], h * .97); car.rebuild(); const k = 1 - h / car.T.roof, f = Math.floor(k * 16); if (f > step) { step = f; crunch(6, .6); sound.tone({ f: rand(70, 120), to: 45, dur: .12, gain: .3 }); }
          if (!glass && k > .12) { glass = true; spray(60, .5, .85, 3, .06, ['#bfe6ef', '#e9fbff']); for (let i = 0; i < 14; i++)sound.tone({ f: rand(2400, 6800), dur: rand(.04, .16), gain: .07, delay: rand(0, .22) }); sound.noise({ f: 6500, to: 3000, dur: .18, gain: .35, type: 'highpass' }); } }
        const k = 1 - carTop / car.T.roof; return on ? 6 + 34 * k + 700 * Math.max(0, k - .75) : 0;
      }
    },
    splash() { spray(130, .85, .9, 4.6, .13, ['#c81830', '#e2324a', '#c81830', '#17110f']); },
    update(dt) { bits.update(dt, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 2.05 ? 0 : -9); }
  };
}
