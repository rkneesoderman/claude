// Draws the body: pale bones and joints, with muscles strung between them that bulge and glow as they pull.
import * as T from './lib/three.module.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const REST = new T.Color('#a8433c'), HOT = new T.Color('#ff3a1c');

// [muscle, thickness, flatness, points...]; a point is [part, x, y, z] in metres, y counted outward on limbs.
const LEG = [
  ['iliopsoas', .022, 1, ['pelvis', .07, .05, .10], ['thigh', .05, .01, -.12]],
  ['glute_max', .066, .8, ['pelvis', -.075, .045, .13], ['thigh', -.035, .04, -.15]],
  ['glute_med', .042, .8, ['pelvis', -.01, .10, .13], ['thigh', 0, .066, -.07]],
  ['adductors', .042, 1, ['pelvis', 0, .015, .01], ['thigh', 0, -.028, -.28]],
  ['rotator_in', .022, 1, ['pelvis', .045, .10, .09], ['thigh', .02, .068, -.16]],
  ['rotator_out', .02, 1, ['pelvis', -.05, .06, .03], ['thigh', -.02, .066, -.06]],
  ['rectus_fem', .042, .9, ['pelvis', .06, .07, .06], ['thigh', .056, 0, -.38], ['shin', .052, 0, -.05]],
  ['vasti', .045, 1, ['thigh', .02, .045, -.07], ['thigh', .045, .026, -.39], ['shin', .048, .008, -.05]],
  ['vasti', .04, 1, ['thigh', .022, -.03, -.17], ['thigh', .042, -.028, -.40], ['shin', .046, -.008, -.05]],
  ['hamstrings', .038, 1, ['pelvis', -.05, .06, -.03], ['thigh', -.045, .035, -.37], ['shin', -.02, .035, -.05]],
  ['hamstrings', .036, 1, ['pelvis', -.05, .04, -.03], ['thigh', -.045, -.028, -.37], ['shin', -.02, -.03, -.05]],
  ['gastroc', .034, 1, ['thigh', -.03, .022, -.41], ['shin', -.05, .016, -.22], ['foot', -.055, 0, -.03]],
  ['gastroc', .036, 1, ['thigh', -.03, -.022, -.41], ['shin', -.05, -.016, -.23], ['foot', -.055, 0, -.03]],
  ['soleus', .034, 1, ['shin', -.025, 0, -.12], ['shin', -.04, 0, -.32], ['foot', -.055, 0, -.035]],
  ['tibialis', .024, 1, ['shin', .026, .02, -.05], ['shin', .03, .004, -.34], ['foot', .06, -.02, -.02]],
  ['peroneals', .02, 1, ['shin', 0, .034, -.05], ['shin', -.01, .034, -.36], ['foot', .03, .032, -.045]],
  ['tib_post', .018, 1, ['shin', -.01, -.03, -.09], ['shin', -.012, -.03, -.36], ['foot', .03, -.03, -.04]]];
const ARM = [
  ['delt_front', .036, 1, ['torso', .045, .155, .44], ['arm', .016, .022, -.14]],
  ['delt_mid', .038, 1, ['torso', 0, .17, .465], ['arm', 0, .036, -.15]],
  ['delt_back', .034, 1, ['torso', -.05, .155, .44], ['arm', -.016, .022, -.14]],
  ['lats', .062, .55, ['torso', .105, .025, .29], ['arm', .025, -.012, -.05]],
  ['lats', .055, .5, ['torso', -.085, .06, .10], ['arm', -.02, -.02, -.07]],
  ['biceps', .034, 1, ['arm', .024, 0, -.05], ['arm', .034, 0, -.26], ['fore', .026, 0, -.04]],
  ['triceps', .036, 1, ['arm', -.026, 0, -.04], ['arm', -.034, 0, -.26], ['fore', -.024, 0, .0]]];
const two = (m, ...p) => [1, -1].map(s => [m, ...p.map(a => Array.isArray(a) ? [a[0], a[1], a[2] * s, a[3]] : a)]);
const MID = [
  ...two('abs', .034, .7, ['torso', .112, .034, .22], ['pelvis', .088, .03, .05]),
  ...two('erectors', .034, .9, ['torso', -.098, .035, .36], ['pelvis', -.085, .03, .06]),
  ['oblique_L', .046, .7, ['torso', .02, .118, .20], ['pelvis', .015, .10, .08]],
  ['oblique_R', .046, .7, ['torso', .02, -.118, .20], ['pelvis', .015, -.10, .08]],
  ['twist_L', .034, .7, ['torso', .075, .09, .20], ['pelvis', .06, .07, .07]],
  ['twist_R', .034, .7, ['torso', .075, -.09, .20], ['pelvis', .06, -.07, .07]],
  ...two('neck_front', .018, 1, ['head', -.005, .068, .10], ['torso', .055, .02, .43]),
  ...two('neck_back', .024, 1, ['head', -.05, .028, .11], ['torso', -.06, .03, .38]),
  ['neck_L', .034, .8, ['head', -.03, .045, .07], ['torso', -.03, .15, .445]],
  ['neck_R', .034, .8, ['head', -.03, -.045, .07], ['torso', -.03, -.15, .445]]];

function spun(profile, sx = 1, sy = 1, seg = 20) { // a turned shape around the z axis
  const g = new T.LatheGeometry(profile.map(([r, z]) => new T.Vector2(r, z)), seg);
  g.rotateX(Math.PI / 2); g.scale(sx, sy, 1);
  g.computeVertexNormals();
  return g;
}

export function buildFigure(walker) {
  const { model, info } = walker, root = new T.Group(), part = {}, ids = [];
  const names = ['pelvis', 'torso', 'head', ...['R', 'L'].flatMap(s => ['thigh', 'shin', 'foot', 'arm', 'fore'].map(n => s + n))];
  for (const n of names) {
    const g = part[n] = new T.Group();
    g.matrixAutoUpdate = true; root.add(g); ids.push([g, model.body(n).id]);
  }
  const bone = new T.MeshStandardMaterial({ color: '#f1dfc6', roughness: .75 });
  const deep = new T.MeshStandardMaterial({ color: '#8f3a38', roughness: .7 });
  const dark = new T.MeshStandardMaterial({ color: '#22252b', roughness: .5 });
  const white = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .3 });
  const add = (n, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; part[n].add(m);
    return m;
  };
  const ball = (r, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 22, 16).scale(sx, sy, sz);

  add('pelvis', ball(.1, .85, 1.12, .85), bone, -.005, 0, .05);
  add('torso', spun([[0, -.06], [.06, -.05], [.075, .04], [.105, .16], [.122, .27], [.115, .36], [.07, .43], [.045, .47], [0, .48]], .8, 1.12), deep);
  add('torso', new T.CapsuleGeometry(.022, .28, 6, 12), bone, 0, 0, .435);                     // collar bones
  add('torso', spun([[0, .40], [.05, .41], [.045, .56], [0, .57]]), deep, -.005, 0, 0);        // neck
  add('torso', ball(.02, .7, 1, 4.2), bone, .1, 0, .3);                                       // breast bone
  // head: skull, jaw, ears, eyes
  add('head', ball(.108, 1.04, .86, 1.08), bone, 0, 0, .17);
  add('head', ball(.07, .95, .86, .8), bone, .035, 0, .09);
  add('head', ball(.018, 1.2, .8, 1.3), bone, .112, 0, .135);
  for (const s of [1, -1]) {
    add('head', ball(.025), white, .083, .037 * s, .168);
    add('head', ball(.0125), dark, .1005, .0365 * s, .168);
    add('head', ball(.022, .5, .4, 1), bone, -.005, .094 * s, .15);
    add('head', new T.CapsuleGeometry(.0065, .032, 4, 8), dark, .099, .038 * s, .207).rotation.x = .12 * s;
  }
  add('head', new T.CapsuleGeometry(.005, .034, 4, 8), dark, .101, 0, .078);
  for (const s of ['R', 'L']) {
    const o = s === 'L' ? 1 : -1;
    add(s + 'thigh', spun([[0, .03], [.04, .02], [.042, -.1], [.03, -.3], [.04, -.4], [.046, -.43], [.03, -.47], [0, -.48]]), bone);
    add(s + 'shin', spun([[0, .0], [.04, -.02], [.028, -.12], [.022, -.34], [.032, -.41], [.024, -.445], [0, -.45]]), bone);
    add(s + 'foot', ball(.05, 1, .8, .95), bone, -.035, 0, -.035);
    add(s + 'foot', ball(.05, 2.1, .92, .62), bone, .07, 0, -.045);
    for (let i = 0; i < 4; i++) add(s + 'foot', ball(.016, 1.5, .95, .9), bone, .175 - .008 * i, o * (-.028 + .02 * i), -.057);
    add(s + 'arm', spun([[0, .03], [.04, .02], [.028, -.08], [.024, -.24], [.034, -.29], [0, -.32]]), bone);
    add(s + 'fore', spun([[0, .02], [.03, .0], [.04, -.07], [.028, -.18], [.02, -.24], [0, -.25]]), deep);
    add(s + 'fore', ball(.04, .55, .95, 1.15), bone, 0, 0, -.285);
    for (let i = 0; i < 4; i++) add(s + 'fore', new T.CapsuleGeometry(.0085, .05, 4, 8).rotateX(Math.PI / 2), bone, .004, -.026 + .0175 * i, -.345);
    add(s + 'fore', new T.CapsuleGeometry(.0095, .035, 4, 8).rotateX(Math.PI / 2), bone, .03, 0, -.295).rotation.y = -.6;
  }

  // Muscles
  const cord = new T.MeshStandardMaterial({ color: '#f6e6cf', roughness: .5 });
  const belly = spun([[0, -.5], [.14, -.47], [.42, -.36], [.8, -.18], [1, .04], [.86, .2], [.48, .36], [.16, .47], [0, .5]], 1, 1, 14);
  const string = new T.CylinderGeometry(1, 1, 1, 7).rotateX(Math.PI / 2);
  const index = Object.fromEntries(info.muscles.map((m, i) => [m.name, i]));
  const limbs = ['R', 'L'].flatMap(s => {
    const o = s === 'L' ? 1 : -1;
    return [...LEG, ...ARM].map(([m, r, f, ...p]) => [s + m, r, f, ...p.map(([b, x, y, z]) => {
      const mid = b === 'pelvis' || b === 'torso';
      return [mid ? b : s + b, x, y * o, z];
    })]);
  });
  const muscles = [...MID, ...limbs].map(([name, r, flat, ...pts]) => {
    const mat = new T.MeshStandardMaterial({ color: REST.clone(), roughness: .42, emissive: HOT.clone(), emissiveIntensity: 0 });
    const mesh = new T.Mesh(belly, mat), cords = pts.slice(1).map(() => new T.Mesh(string, cord));
    mesh.castShadow = true; mesh.receiveShadow = true;
    root.add(mesh, ...cords);
    return { i: index[name], r, flat, pts: pts.map(([b, x, y, z]) => [part[b], V(x, y, z)]), at: pts.map(() => V()), mesh, mat, cords, glow: 0, len: 0 };
  });

  const n = ids.length, now = { p: new Float64Array(n * 3), q: new Float64Array(n * 4) }, old = { p: now.p.slice(), q: now.q.slice() };
  const a = new T.Quaternion(), b = new T.Quaternion(), dir = V(), side = V(), up = V(), mx = new T.Matrix4();

  return {
    root, part,
    capture(jump) { // remember this step so drawing can glide between steps
      const { xpos, xquat } = walker.data;
      old.p.set(now.p); old.q.set(now.q);
      ids.forEach(([, id], i) => {
        for (let k = 0; k < 3; k++) now.p[i * 3 + k] = xpos[id * 3 + k];
        for (let k = 0; k < 4; k++) now.q[i * 4 + k] = xquat[id * 4 + k];
      });
      if (jump) { old.p.set(now.p); old.q.set(now.q); }
    },
    update(t, effort, dt) {
      ids.forEach(([g], i) => {
        const P = j => old.p[i * 3 + j] + (now.p[i * 3 + j] - old.p[i * 3 + j]) * t;
        g.position.set(P(0), P(1), P(2));
        a.set(old.q[i * 4 + 1], old.q[i * 4 + 2], old.q[i * 4 + 3], old.q[i * 4]);
        b.set(now.q[i * 4 + 1], now.q[i * 4 + 2], now.q[i * 4 + 3], now.q[i * 4]);
        g.quaternion.slerpQuaternions(a, b, t);
        g.updateMatrix();
      });
      for (const m of muscles) {
        m.pts.forEach(([g, p], i) => m.at[i].copy(p).applyMatrix4(g.matrix));
        const e = Math.sqrt(effort?.[m.i] || 0);
        m.glow += (e - m.glow) * Math.min(1, dt * 14);
        const len = m.at[0].distanceTo(m.at[1]);
        if (!m.len) m.len = len;
        dir.subVectors(m.at[1], m.at[0]).normalize();
        side.setFromMatrixColumn(m.pts[0][0].matrix, 1).addScaledVector(dir, -side.dot(dir)).normalize();
        up.crossVectors(dir, side);
        const fat = m.r * Math.sqrt(Math.min(1.8, m.len / len)) * (1 + .22 * m.glow);
        mx.makeBasis(up.clone().multiplyScalar(fat * m.flat), side.clone().multiplyScalar(fat), dir.clone().multiplyScalar(-len * .92));
        mx.setPosition((m.at[0].x + m.at[1].x) / 2, (m.at[0].y + m.at[1].y) / 2, (m.at[0].z + m.at[1].z) / 2);
        m.mesh.matrixAutoUpdate = false; m.mesh.matrix.copy(mx);
        m.mat.color.lerpColors(REST, HOT, m.glow); m.mat.emissiveIntensity = m.glow * .55;
        m.cords.forEach((c, i) => {
          const p = m.at[i], q = m.at[i + 1];
          c.position.addVectors(p, q).multiplyScalar(.5);
          c.quaternion.setFromUnitVectors(V(0, 0, 1), dir.subVectors(q, p).normalize());
          c.scale.set(.0075, .0075, p.distanceTo(q));
        });
      }
    },
  };
}
