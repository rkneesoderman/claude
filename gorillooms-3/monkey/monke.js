// Puts the Deep Monke model on the robot: each bone follows the robot part it belongs to.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const SCALE = 0.32, V = (x, y, z) => new T.Vector3(x, y, z);

// where a piece of the model goes: `at` in the model lands on the part's origin, direction a1 on b1, and roughly a2 on b2
function fit(at, a1, a2, b1, b2) {
  const frame = (u, v) => { u = u.clone().normalize(); v = v.clone().addScaledVector(u, -v.dot(u)).normalize(); return new T.Matrix4().makeBasis(u, v, u.clone().cross(v)) };
  return frame(b1, b2).multiply(frame(a1, a2).transpose()).scale(V(SCALE, SCALE, SCALE)).multiply(new T.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
}

export async function dress(scene, monkey, url) {
  const file = await new GLTFLoader().loadAsync(url); let skin;
  file.scene.traverse(o => { if (o.isSkinnedMesh) skin = o });
  const { bones, boneInverses } = skin.skeleton, rest = {}, P = {};
  bones.forEach((b, i) => { rest[b.name] = boneInverses[i].clone().invert(); P[b.name] = V().setFromMatrixPosition(rest[b.name]) });
  skin.removeFromParent(); skin.position.set(0, 0, 0); skin.quaternion.identity(); skin.scale.set(1, 1, 1); skin.updateMatrixWorld(true);
  skin.bind(new T.Skeleton(bones, boneInverses), new T.Matrix4()); skin.frustumCulled = false; skin.castShadow = true;
  scene.add(skin);
  bones.forEach(b => { b.removeFromParent(); b.matrixAutoUpdate = false }); bones.forEach(b => scene.add(b));

  const torso = fit(V(0, .092, -.045), V(0, 1, 0), V(0, 0, 1), V(0, 0, 1), V(1, 0, 0)), head = new T.Matrix4().makeTranslation(0, 0, -.125).multiply(torso), arms = {};
  for (const s of ['l', 'r']) {
    const p = n => P[`${n}_${s}`], along = p('index_03').add(p('middle_03')).multiplyScalar(.5).sub(p('hand')).normalize();
    const thumb = p('index_01').clone().sub(p('middle_01')), inward = V(0, s === 'l' ? -1 : 1, 0);
    const palm = along.clone().cross(thumb).normalize().multiplyScalar(s === 'l' ? 1 : -1);
    arms[s] = {
      upperarm: fit(p('upperarm'), p('lowerarm').clone().sub(p('upperarm')), V(0, 0, 1), V(0, 0, -1), V(1, 0, 0)),
      lowerarm: fit(p('lowerarm'), p('hand').clone().sub(p('lowerarm')), palm, V(0, 0, -1), V(-1, 0, 0)),
      hand: fit(p('hand'), along, thumb, V(1, 0, 0), inward)
    };
    // fingers bend down a little so they lie on the floor with the palm
    for (const f of ['index', 'middle', 'thumb']) {
      const k = V().copy(p(f + '_01')).applyMatrix4(arms[s].hand);
      arms[s][f] = new T.Matrix4().makeTranslation(k.x, k.y, k.z).multiply(new T.Matrix4().makeRotationY(f === 'thumb' ? .22 : .13)).multiply(new T.Matrix4().makeTranslation(-k.x, -k.y, -k.z)).multiply(arms[s].hand);
    }
  }
  const PART = { upperarm: 'upper', lowerarm: 'fore' }, follow = bones.map(b => {
    const [, n, s] = b.name.match(/^(.*?)(?:_([lr]))?$/), f = n.replace(/_0\d$/, '');
    if (s && arms[s][f]) return [monkey.id(`${s}_${PART[f] || 'grip'}`, 'mjOBJ_BODY'), arms[s][f].clone().multiply(rest[b.name])];
    return /^(head|neck|eye)/.test(n) ? [monkey.id('head', 'mjOBJ_BODY'), head.clone().multiply(rest[b.name])] : [monkey.id('body', 'mjOBJ_BODY'), torso.clone().multiply(rest[b.name])];
  });
  const at = new T.Matrix4(), lids = bones.map((b, n) => /^eyelid/.test(b.name) ? n : -1).filter(n => n >= 0), pivot = new Map(lids.map(n => [n, V().setFromMatrixPosition(follow[n][1])])), lid = new T.Matrix4(); let shut = 0;
  return () => {
    const { xpos: p, xmat: r } = monkey.d;
    shut += ((monkey.love > .3 && !monkey.fell ? 1 : 0) - shut) * .12;      // eyes closed when he is petted
    follow.forEach(([i, own], n) => {
      const a = i * 3, b = i * 9; at.set(r[b], r[b + 1], r[b + 2], p[a], r[b + 3], r[b + 4], r[b + 5], p[a + 1], r[b + 6], r[b + 7], r[b + 8], p[a + 2], 0, 0, 0, 1);
      if (shut > .01 && pivot.has(n)) { const p = pivot.get(n); at.multiply(lid.makeTranslation(p.x, p.y, p.z)).multiply(lid.makeRotationY(2 * shut)).multiply(lid.makeTranslation(-p.x, -p.y, -p.z)) }
      bones[n].matrix.multiplyMatrices(at, own); bones[n].matrixWorldNeedsUpdate = true;
    });
  };
}
