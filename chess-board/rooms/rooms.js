// Shows a room whose light was ray traced beforehand (rooms/bake). A pixel costs two texture reads: the surface and its light.
// Only what moves is worked out live: ripples of light under water, the water's surface and a drifting swimming ring.
const PLACES = { poolrooms: 'Poolrooms', backrooms: 'Backrooms' };
function makeRooms(T, U, R, canvasTex, changed) {
  const group = new T.Group(), rooms = {}; group.scale.setScalar(1 / U);
  let seed = 99, now = null, high = .78; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const speckle = (g, w, h, n, a, s = 3) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,245,215' : '30,20,0'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * s, 1 + rnd() * s); } };
  // textures: [width and height in metres, picture]
  const PAPER = {
    tile: [.6, .6, () => canvasTex(512, 512, (g, w) => { g.fillStyle = '#b9c6c3'; g.fillRect(0, 0, w, w); for (let i = 0; i < 16; i++) { const l = 238 + rnd() * 14, x = (i & 3) * 128 + 3, y = (i >> 2) * 128 + 3; g.fillStyle = `rgb(${l - 2},${l + 1},${l - 1})`; g.fillRect(x, y, 122, 122); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, 122, 3); } })],
    paper: [1.37, 2.74, () => canvasTex(512, 1024, (g, w, h) => { // wallpaper: faded stripes of little chevrons, skirting board at the bottom
      g.fillStyle = '#e3cf87'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = i & 1 ? 'rgba(150,120,30,.13)' : 'rgba(255,240,180,.12)'; g.fillRect(i * 32, 0, 32, h); }
      g.strokeStyle = 'rgba(125,96,20,.34)'; g.lineWidth = 2; for (let x = 16; x < w; x += 32) for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(x - 7, y + 6); g.lineTo(x, y); g.lineTo(x + 7, y + 6); g.stroke(); }
      for (let i = 0; i < 5; i++) { const x = rnd() * w, y = h * (.55 + rnd() * .4), r = 40 + rnd() * 90, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(110,80,20,.05)'); k.addColorStop(1, 'rgba(110,80,20,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); }
      speckle(g, w, h, 5000, .06); g.fillStyle = '#cbb673'; g.fillRect(0, h - 36, w, 36); g.fillStyle = 'rgba(70,50,10,.45)'; g.fillRect(0, h - 38, w, 3); g.fillStyle = 'rgba(255,245,200,.35)'; g.fillRect(0, h - 35, w, 2); })],
    carpet: [1.2, 1.2, () => canvasTex(512, 512, (g, w) => { g.fillStyle = '#ab9a6b'; g.fillRect(0, 0, w, w); speckle(g, w, w, 26000, .22, 3); })],
    ceil: [.6, .6, () => canvasTex(512, 512, (g, w) => { g.fillStyle = '#dcd8bd'; g.fillRect(0, 0, w, w); speckle(g, w, w, 1500, .1, 3); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(70,60,25,${.15 + rnd() * .3})`; g.beginPath(); g.arc(rnd() * w, rnd() * w, .6 + rnd() * 1.7, 0, TAU); g.fill(); } g.fillStyle = '#efecda'; for (const [x, y, a, b] of [[0, 0, w, 10], [0, w - 10, w, 10], [0, 0, 10, w], [w - 10, 0, 10, w]]) g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(70,60,25,.5)'; g.lineWidth = 3; g.strokeRect(11, 11, w - 22, w - 22); })],
    lamp: [.6, .6, () => canvasTex(256, 256, (g, w) => { g.fillStyle = '#fffdf0'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(214,200,140,.5)'; g.lineWidth = 1.5; for (let i = -w; i < w * 2; i += 16) { // prism pattern
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, w); g.moveTo(i + w, 0); g.lineTo(i, w); g.stroke(); } })],
    wood: [.9, .9, () => canvasTex(512, 512, (g, w) => { g.fillStyle = '#9a6a3c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 240; i++) { const y = rnd() * w, a = rnd() * 8; g.strokeStyle = rnd() > .4 ? `rgba(50,22,4,${.05 + rnd() * .16})` : `rgba(255,215,160,${rnd() * .12})`; g.lineWidth = .6 + rnd() * 3; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * TAU) * a); g.stroke(); } })],
  };
  const LOOK = { // surface: texture, tint
    poolrooms: { tile: ['tile'], wet: ['tile'], plaster: [null, '#f7f8f4'], fibre: [null, '#ffd960'], white: [null, '#f4f6f6'], sky: [null, '#ffffff'], leg: ['tile'] },
    backrooms: { paper: ['paper'], carpet: ['carpet'], ceil: ['ceil'], lamp: ['lamp'], dead: ['ceil', '#a8a28a'], white: [null, '#e8e4d8'], leg: [null, '#cfc4a0'] },
  };
  const FOG = { poolrooms: ['#dcebe7', 9, 34, .55], backrooms: ['#c9b264', 8, 30, .8] };
  // daylight for the board and pieces, to match
  const MOOD = { poolrooms: { sun: '#fff6e8', power: 1.95, from: [-4.6, 11, 4.2], sky: '#ffffff', ground: '#8fb9b6', fill: .62 }, backrooms: { sun: '#ffedb8', power: 1.75, from: [-2.2, 11, 2.4], sky: '#fff0c0', ground: '#8f7433', fill: .7 } };
  const time = { value: 0 }, floorY = { value: 0 };
  let ripple; const ripples = () => ripple ??= canvasTex(256, 256, (g, w) => { // a net of bright lines that repeats: edges between scattered points
    const n = 26, p = Array.from({ length: n }, () => [rnd() * w, rnd() * w]), im = g.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9; for (const q of p) { let dx = Math.abs(x - q[0]), dy = Math.abs(y - q[1]); dx = Math.min(dx, w - dx); dy = Math.min(dy, w - dy); const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } const v = Math.exp(-(Math.sqrt(b) - Math.sqrt(a)) * .16) * 255, k = (y * w + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); });
  const VERT = 'attribute vec2 light; varying vec2 A, B; varying vec3 P; varying float F; uniform vec4 fog; uniform vec2 size; void main() { A = uv / size; B = light; P = position; vec4 v = modelViewMatrix * vec4(position, 1.); F = fog.z * smoothstep(fog.x, fog.y, length(v.xyz) * fog.w); gl_Position = projectionMatrix * v; }';
  function surface(name, mat, light) {
    const [tex, tint = '#ffffff'] = LOOK[name][mat], glow = mat === 'sky' || mat === 'lamp', net = name === 'poolrooms' && (mat === 'wet' || mat === 'plaster'), [fc, f0, f1, fk] = FOG[name];
    const p = tex && (PAPER[tex].tex ??= PAPER[tex][2]());
    return new T.ShaderMaterial({ vertexShader: VERT, defines: { ...(p && { MAP: 1 }), ...(!glow && { LIGHT: 1 }), ...(net && { [mat === 'wet' ? 'WET' : 'DRY']: 1 }) },
      uniforms: { map: { value: p }, size: { value: new T.Vector2(...(tex ? PAPER[tex] : [1, 1])) }, lit: { value: light }, tint: { value: new T.Color(tint).convertSRGBToLinear() }, fogC: { value: new T.Color(fc).convertSRGBToLinear() }, fog: { value: new T.Vector4(f0, f1, fk, U) }, net: { value: net ? ripples() : null }, time },
      fragmentShader: `uniform sampler2D map, lit, net; uniform vec3 tint, fogC; uniform float time; varying vec2 A, B; varying vec3 P; varying float F;
        void main() { vec3 c = tint;
          #ifdef MAP
            c *= texture2D(map, A).rgb;
          #endif
          #ifdef LIGHT
            vec3 l = texture2D(lit, B).rgb; c *= l * 1.12;
          #endif
          #ifdef WET
            if (P.y < -.1) { vec2 q = P.xz * .42 + P.y * .3; float n = min(texture2D(net, q + time * vec2(.021, .013)).r, texture2D(net, q * 1.23 - time * vec2(.017, .024)).r); c += l * n * n * vec3(.5, .62, .55); }
          #endif
          #ifdef DRY
            vec2 q = P.xz * .3; float n = min(texture2D(net, q + time * vec2(.013, .009)).r, texture2D(net, q * 1.2 - time * vec2(.01, .015)).r); c += n * n * vec3(.07, .11, .1);
          #endif
          gl_FragColor = linearToOutputTexel(vec4(mix(c, fogC, F), 1.)); }` });
  }
  const WATER = (cube, b) => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { cube: { value: cube }, net: { value: ripples() }, time, floorY },
    vertexShader: `varying vec3 P, E; uniform float floorY; void main() { P = position; E = (cameraPosition - vec3(0., floorY, 0.)) * ${U}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform samplerCube cube; uniform float time; varying vec3 P, E;
      void main() { vec3 v = normalize(E - P); float t = time; // the reflection is a picture of the room, bent by small waves
        vec2 w = vec2(cos(P.x * 3.1 + t * .9 + sin(P.z * 1.7 + t * .4)) + .6 * cos(P.x * 7.3 - P.z * 5.1 - t * 1.3), cos(P.z * 3.4 - t * .8 + sin(P.x * 2.1 - t * .5)) + .6 * cos(P.z * 8.1 + P.x * 4.3 + t * 1.1)) * .02;
        vec3 n = normalize(vec3(-w.x, 1., -w.y)), q = reflect(-v, n); q.y = max(q.y, .03);
        vec3 k = (vec3(${b[0]}, ${b[1]}, ${b[0]}) * sign(q) - P) / q; vec3 hit = P + q * min(min(k.x, k.y), k.z) - vec3(0., 1.2, 0.);
        float f = .03 + .97 * pow(1. - max(dot(v, n), 0.), 5.); vec3 m = textureCube(cube, vec3(-hit.x, hit.yz)).rgb;
        gl_FragColor = linearToOutputTexel(vec4(mix(vec3(.12, .5, .5), m, clamp(f * 1.6, 0., 1.)), clamp(.14 + f * 1.3, 0., .96))); }` });

  const picture = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); t.encoding = T.sRGBEncoding; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true; ok(t); }; i.onerror = no; i.src = url; });
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  async function load(name) {
    if (!self.ROOM_LIGHT?.[name]) await script(`rooms/${name}-light.js`);
    const light = await picture(ROOM_LIGHT[name]), g = new T.Group(), { parts, info } = buildRoom(T, name), room = { g, info };
    for (const mat in parts) {
      if (mat === 'top') continue;
      const p = parts[mat], geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p.pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(p.uv, 2)); geo.setAttribute('light', new T.Float32BufferAttribute(p.uv2, 2));
      const m = new T.Mesh(geo, surface(name, mat, light)); g.add(m); if (mat === 'leg') room.leg = m;
    }
    if (info.pipes.length) { // chrome: too thin and shiny for baked light
      const chrome = new T.MeshStandardMaterial({ color: '#dfe6e8', metalness: 1, roughness: .14 }); for (const [pts, r] of info.pipes) g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), pts.length > 2 ? 32 : 1, r, 10), chrome));
    }
    // the table top takes the shadows of the pieces, so it is lit live
    const pool = name === 'poolrooms', tex = PAPER[pool ? 'tile' : 'wood'], top = new T.CylinderGeometry(.42, .42, .05, 72), pos = top.attributes.position, uv = top.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / tex[0], (pos.getZ(i) + pos.getY(i)) / tex[1]);
    room.top = new T.Mesh(top, new T.MeshStandardMaterial({ map: tex.tex ??= tex[2](), roughness: pool ? .35 : .5, color: pool ? '#d3dedb' : '#ffffff' })); room.top.receiveShadow = true; g.add(room.top);
    if (info.water.length) {
      group.add(g); const hidden = [], root = group.parent; for (const o of root.children) if (o !== group && !o.isLight && o.visible) { o.visible = false; hidden.push(o); } for (const k in rooms) rooms[k].g.visible = false;
      const target = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cam = new T.CubeCamera(.5, 900, target); cam.position.set(0, group.position.y + 1.2 / U, 0); room.top.visible = room.leg.visible = false; group.updateMatrixWorld(true); cam.update(R, root); room.top.visible = room.leg.visible = true; hidden.forEach(o => o.visible = true); group.remove(g);
      const water = WATER(target.texture, ['8.', '6.']); for (const [x0, x1, z0, z1, y] of info.water) { const s = new T.PlaneGeometry(x1 - x0, z1 - z0); s.rotateX(-Math.PI / 2); s.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const m = new T.Mesh(s, water); m.renderOrder = -1; g.add(m); }
      room.ring = new T.Group(); for (const [c, a] of [['#ff8fa6', 0], ['#ffffff', 1]]) { const m = new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .35 }); for (let k = 0; k < 4; k++) { const t = new T.Mesh(new T.TorusGeometry(.36, .125, 14, 12, TAU / 8), m); t.rotation.set(Math.PI / 2, 0, (k * 2 + a) * TAU / 8); room.ring.add(t); } } g.add(room.ring);
    }
    return room;
  }
  const settle = () => { group.position.y = floorY.value = -high / U; if (now) { now.top.position.y = high - .046; now.leg.scale.y = high / .78; } };
  let wanted; settle();
  return {
    group,
    get moving() { return !!now?.ring; },
    async show(name) {
      wanted = name; const r = rooms[name] ??= await load(name).catch(e => { console.warn(e); return undefined; }); if (!r || wanted !== name) return;
      for (const k in rooms) if (rooms[k]) { rooms[k].g.visible = rooms[k] === r; } if (!r.g.parent) group.add(r.g); now = r; settle(); changed(MOOD[name]);
    },
    setHeight(h) { if (h !== high) { high = h; settle(); } }, // the floor moves, so the board stays where it is
    tick(t) { const s = time.value = t / 1000 % 3600; if (now?.ring) { now.ring.position.set(-2.9 + .7 * Math.sin(s * .09), -.1 + .012 * Math.sin(s * 1.1), -2.6 + .5 * Math.cos(s * .07)); now.ring.rotation.y = s * .05; } },
  };
}
