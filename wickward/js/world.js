// Wickward: blocks, items, recipes, world generation and voxel lighting.
const W = 224, H = 80, D = 224, SX = H, SZ = W * H;
const blocks = new Uint8Array(W * H * D), skyL = new Uint8Array(W * H * D), lampL = new Uint8Array(W * H * D);
const idx = (x, y, z) => (z * W + x) * H + y;
const inW = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
const getB = (x, y, z) => inW(x, y, z) ? blocks[idx(x, y, z)] : 0;
const posOf = i => { const y = i % H, c = (i - y) / H, x = c % W; return [x, y, (c - x) / W]; };

// ---- Shader material numbers (see mesh.js)
const M = { PLAIN: 0, STRATA: 1, WOOD: 2, CINDER: 3, RUST: 4, STAR: 5, LEAF: 6, BRICK: 7, PLANK: 8, GLOW: 9, TILE: 10, WATER: 11, GLASS: 12, ROSE: 13, ASH: 14, MOSS: 15, RIME: 16, PANEL: 17, PLANT: 18, ICE: 19 };

const BL = [];           // block definitions, indexed by id
const ITEMS = {};        // every carryable thing, blocks included
// kind: solid (opaque cube), leaf, glass, water, shape (custom geometry)
function block(id, name, o) {
  const b = Object.assign({ id, name, kind: 'solid', c: '#888', m: 0, h: 1, t: 0, l: 0, drop: id }, o);
  b.s = b.s || b.c; b.u = b.u || b.s; b.sm = b.sm ?? b.m;
  b.opaque = b.kind === 'solid';
  b.collide = b.collide ?? ['solid', 'leaf', 'glass'].includes(b.kind);
  BL[id] = b;
  ITEMS[id] = { id, name, block: true };
}
BL[0] = { id: 0, name: 'Air', kind: 'air', opaque: false, collide: false, l: 0, h: 0 };
block(1, 'Meadow grass', { c: '#a0955f', s: '#544c4a', m: 0, sm: M.ROSE, h: .6, drop: 2 });
block(2, 'Soil', { c: '#544c4a', h: .55 });
block(3, 'Stone', { c: '#8b8d8c', m: M.STRATA, h: 2.2, t: 1 });
block(4, 'Sand', { c: '#dcc89c', h: .5 });
block(5, 'Sandstone', { c: '#c9a478', m: M.STRATA, h: 1.9, t: 1 });
block(6, 'Snow', { c: '#f1f5f7', s: '#8a7868', sm: M.RIME, h: .5 });
block(7, 'Ice', { c: '#86adc0', kind: 'glass', m: M.ICE, h: .8 });
block(8, 'Marsh grass', { c: '#8b8a52', s: '#5f564b', sm: M.MOSS, h: .6, l: 0 });
block(9, 'Clay', { c: '#5f564b', h: .7 });
block(10, 'Dark rock', { c: '#55565a', m: M.STRATA, h: 2.8, t: 1 });
block(11, 'Heath', { c: '#8a8272', s: '#6a5747', sm: M.ASH, h: .7 });
block(12, 'Timber', { c: '#a58a6a', m: M.WOOD, h: 1.3 });
block(13, 'Leaves', { c: '#75763c', kind: 'leaf', m: M.LEAF, h: .3 });
block(14, 'Autumn leaves', { c: '#b0603a', kind: 'leaf', m: M.LEAF, h: .3 });
block(15, 'Willow leaves', { c: '#a3a565', m: M.LEAF, h: .3, l: 0, kind: 'leaf' });
block(16, 'Willow wood', { c: '#7d6a52', m: M.WOOD, h: .8 });
block(17, 'Coal ore', { c: '#8b8d8c', m: M.CINDER, h: 2.4, t: 1, drop: 102, n: 2 });
block(18, 'Copper ore', { c: '#8b8d8c', m: M.RUST, h: 2.8, t: 2, drop: 103 });
block(19, 'Iron ore', { c: '#77797b', m: M.STAR, h: 3.6, t: 3, drop: 105 });
block(20, 'Amber seam', { c: '#d99a35', m: M.GLOW, h: 3.2, t: 3, drop: 107, l: 5 });
block(21, 'Bedstone', { c: '#3d3f42', m: M.BRICK, h: 1e9 });
block(22, 'Water', { c: '#3d7f9e', kind: 'water', m: M.WATER, h: 1e9 });
block(23, 'Planks', { c: '#c2a47c', m: M.PLANK, h: 1 });
block(24, 'Stone brick', { c: '#93959a', m: M.BRICK, h: 2.2, t: 1 });
block(25, 'Clear glass', { c: '#d8f3f5', kind: 'glass', m: M.GLASS, h: .4 });
block(26, 'Lamp', { c: '#ffc861', kind: 'shape', h: .3, l: 15 });
block(27, 'Workbench', { c: '#a8703f', s: '#b8946a', m: M.TILE, sm: M.PANEL, h: 1.2 });
block(28, 'Kiln', { c: '#93959a', s: '#a0705a', m: M.TILE, sm: M.PANEL, h: 2, t: 1, l: 7 });
block(29, 'Crate', { c: '#b8946a', s: '#a58055', m: M.PANEL, h: 1.2 });
block(30, 'Hammock', { c: '#b5533c', kind: 'shape', h: .5 });
block(31, 'Spring mat', { c: '#a94f3e', s: '#d9cdb8', m: M.TILE, sm: M.PLAIN, h: .6 });
block(32, 'Wind fan', { c: '#9fb4b8', s: '#66727a', m: M.TILE, sm: M.PANEL, h: 1.2, l: 0 });
block(33, 'Rope', { c: '#e6cfae', kind: 'shape', h: .2, climb: true });
block(34, 'Cold signal fire', { c: '#4a4643', m: M.TILE, h: 1e9 });
block(35, 'Burning signal fire', { c: '#ffb95e', m: M.GLOW, h: 1e9, l: 15 });
block(36, 'Berry bush', { c: '#4c7338', kind: 'shape', h: .3, drop: 47 });
block(37, 'Tall grass', { c: '#d9c98a', kind: 'shape', h: .1, drop: 101, soft: true });
block(38, 'Bellflower', { c: '#6f82cc', kind: 'shape', h: .1 });
block(39, 'Mushroom', { c: '#b98a62', kind: 'shape', h: .1, l: 0 });
block(40, 'Turnip sprout', { c: '#8fae5c', kind: 'shape', h: .1, drop: 113 });
block(41, 'Young turnip', { c: '#8fae5c', kind: 'shape', h: .1, drop: 113 });
block(42, 'Ripe turnip', { c: '#e6d3de', kind: 'shape', h: .1, drop: 109, n: 3 });
block(43, 'Blue tile', { c: '#58798c', m: M.TILE, h: 1.2 });
block(44, 'Red tile', { c: '#a9553f', m: M.TILE, h: 1.2 });
block(45, 'Ochre tile', { c: '#c79a45', m: M.TILE, h: 1.2 });
block(46, 'White tile', { c: '#f7f2ea', m: M.TILE, h: 1.2 });
block(47, 'Picked bush', { c: '#4c7338', kind: 'shape', h: .3 });
block(48, 'Hot rock', { c: '#e0602c', m: M.GLOW, h: 1.6, t: 1, l: 11 });
// Doors: closed and open, for each of the two wall directions. Both halves share an id.
block(49, 'Door', { c: '#c2a47c', kind: 'shape', h: .8, collide: true });
block(50, 'Door', { c: '#c2a47c', kind: 'shape', h: .8, drop: 49 });
block(51, 'Door', { c: '#c2a47c', kind: 'shape', h: .8, drop: 49, collide: true });
block(52, 'Door', { c: '#c2a47c', kind: 'shape', h: .8, drop: 49 });
const isDoor = b => b >= 49 && b <= 52;
// Which tool digs a block quickly
const WOODY = new Set([12, 16, 23, 27, 29, 49, 50, 51, 52]), EARTHY = new Set([1, 2, 4, 6, 8, 9, 11]);
const toolFor = id => WOODY.has(id) ? 'axe' : EARTHY.has(id) ? 'spade' : BL[id].kind === 'solid' || BL[id].kind === 'glass' ? 'pick' : '';
const PLANTS = new Set([36, 37, 38, 39, 40, 41, 42, 47]);

const item = (id, name, o) => ITEMS[id] = Object.assign({ id, name, max: 99 }, o);
item(100, 'Dowel', { icon: 'rod', c: '#e6cfae' });
item(101, 'Fibre', { icon: 'fibre', c: '#b5a86c' });
item(102, 'Coal', { icon: 'lump', c: '#33343a' });
item(103, 'Raw copper', { icon: 'lump', c: '#d9713c' });
item(104, 'Copper bar', { icon: 'bar', c: '#f08b4f' });
item(105, 'Raw iron', { icon: 'lump', c: '#b59a86' });
item(106, 'Iron bar', { icon: 'bar', c: '#c9cdd2' });
item(107, 'Amber', { icon: 'shard', c: '#e39a2e' });
item(108, 'Berries', { icon: 'berry', c: '#e5386d', food: 3, tip: 'Tortoises love these' });
item(109, 'Turnip', { icon: 'root', c: '#d9b3c8', food: 3 });
item(110, 'Roast turnip', { icon: 'root', c: '#b8522b', food: 8 });
item(111, 'Hunter’s stew', { icon: 'bowl', c: '#e08a3c', food: 14, heal: 6 });
item(112, 'Pelt', { icon: 'coat', c: '#77706a' });
item(113, 'Turnip seed', { icon: 'seed', c: '#ffb05c', plant: 40 });
item(114, 'Raw haunch', { icon: 'haunch', c: '#ff8f8a', food: 2 });
item(115, 'Roast haunch', { icon: 'haunch', c: '#a8562f', food: 10 });
[['Fibre', '#b5a86c', .2], ['Copper', '#f08b4f', .4], ['Iron', '#c9cdd2', .6]].forEach(([n, c, guard], i) => item(150 + i, n + ' coat', { icon: 'coat', c, guard, max: 1, tip: `Blocks ${guard * 100}% of damage while in your pack` }));
const WEAR = [70, 150, 320, 1100];
['Wood', 'Stone', 'Copper', 'Iron'].forEach((n, i) => {
  const c = ['#c2a47c', '#8b8d8c', '#d9834f', '#c9cdd2'][i];
  item(120 + i, n + ' pick', { icon: 'pick', c, pick: i + 1, dmg: 2 + i, max: 1, wear: WEAR[i] });
  item(140 + i, n + ' axe', { icon: 'axe', c, axe: i + 1, dmg: 3 + i, max: 1, wear: WEAR[i] });
  item(144 + i, n + ' spade', { icon: 'spade', c, spade: i + 1, dmg: 2, max: 1, wear: WEAR[i] });
  item(124 + i, n + ' blade', { icon: 'blade', c, dmg: [4, 6, 8, 12][i], max: 1, wear: WEAR[i] });
});
item(130, 'Kite glider', { icon: 'kite', c: '#b5533c', max: 1, tip: 'Hold Space while falling. Works from your pack' });
item(131, 'Slingshot', { icon: 'sling', c: '#eeb13c', max: 1, tip: 'Right-click to fire pebbles' });
item(132, 'Pebble', { icon: 'lump', c: '#9a9b98' });
const maxStack = id => ITEMS[id].max || 99;

// st: station that must be nearby (0 none, 27 tinker table, 28 kiln)
const RECIPES = [
  [23, 4, { 12: 1 }], [23, 4, { 16: 1 }], [100, 4, { 23: 2 }], [27, 1, { 23: 4 }],
  [120, 1, { 23: 3, 100: 2 }, 27], [124, 1, { 23: 2, 100: 1 }, 27],
  [121, 1, { 3: 3, 100: 2 }, 27], [121, 1, { 5: 3, 100: 2 }, 27], [125, 1, { 3: 2, 100: 1 }, 27],
  [26, 4, { 102: 1, 100: 1 }], [28, 1, { 3: 8 }, 27], [28, 1, { 5: 8 }, 27],
  [104, 1, { 103: 1, 102: 1 }, 28], [106, 1, { 105: 1, 102: 2 }, 28], [25, 2, { 4: 2, 102: 1 }, 28], [110, 2, { 109: 2, 102: 1 }, 28],
  [111, 1, { 110: 1, 108: 2, 39: 1 }, 28],
  [122, 1, { 104: 3, 100: 2 }, 27], [126, 1, { 104: 2, 100: 1 }, 27], [123, 1, { 106: 3, 100: 2 }, 27], [127, 1, { 106: 2, 100: 1 }, 27],
  [130, 1, { 101: 6, 100: 4, 104: 1 }, 27], [131, 1, { 100: 3, 101: 3, 104: 1 }, 27], [132, 8, { 3: 1 }],
  [140, 1, { 23: 3, 100: 2 }, 27], [141, 1, { 3: 3, 100: 2 }, 27], [142, 1, { 104: 3, 100: 2 }, 27], [143, 1, { 106: 3, 100: 2 }, 27],
  [144, 1, { 23: 1, 100: 2 }, 27], [145, 1, { 3: 1, 100: 2 }, 27], [146, 1, { 104: 1, 100: 2 }, 27], [147, 1, { 106: 1, 100: 2 }, 27],
  [150, 1, { 101: 10 }, 27], [151, 1, { 104: 8, 101: 2 }, 27], [152, 1, { 106: 8, 101: 2 }, 27], [49, 1, { 23: 5 }, 27], [115, 1, { 114: 1, 102: 1 }, 28],
  [29, 1, { 23: 6 }, 27], [30, 1, { 101: 5, 100: 2 }, 27], [33, 4, { 101: 2 }],
  [31, 1, { 15: 2, 112: 1 }, 27], [32, 1, { 104: 2, 112: 2 }, 27],
  [24, 4, { 3: 4 }], [46, 4, { 4: 2, 3: 2 }, 28], [43, 4, { 46: 4, 13: 1 }], [44, 4, { 46: 4, 108: 1 }], [45, 4, { 46: 4, 14: 1 }],
].map(([out, n, need, st]) => ({ out, n, in: need, st: st || 0 }));

// ---- Seeded noise
let perm = new Uint8Array(512), rnd = Math.random;
function seedAll(seed) {
  let a = seed >>> 0;
  rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const p = [...Array(256).keys()];
  for (let i = 255; i; i--) { const j = rnd() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const fade = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function noise2(x, z) {
  const X = Math.floor(x), Z = Math.floor(z), u = fade(x - X), v = fade(z - Z);
  const h = (a, b) => perm[perm[a & 255] + (b & 255)] / 255;
  return mix(mix(h(X, Z), h(X + 1, Z), u), mix(h(X, Z + 1), h(X + 1, Z + 1), u), v);
}
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
  const h = (a, b, c) => perm[perm[perm[a & 255] + (b & 255)] + (c & 255)] / 255;
  const l = k => mix(mix(h(X, Y, k), h(X + 1, Y, k), u), mix(h(X, Y + 1, k), h(X + 1, Y + 1, k), u), v);
  return mix(l(Z), l(Z + 1), w);
}
const fbm = (x, z) => noise2(x, z) * .55 + noise2(x * 2.1 + 9, z * 2.1 + 4) * .3 + noise2(x * 4.3 + 31, z * 4.3 + 17) * .15;

// ---- Generation
const BIOMES = [
  { name: 'Meadow', top: 1, sub: 2, stone: 3, amp: 9 },
  { name: 'Dry Dunes', top: 4, sub: 4, stone: 5, amp: 7 },
  { name: 'Snowfield', top: 6, sub: 6, stone: 3, amp: 13 },
  { name: 'Marsh', top: 8, sub: 9, stone: 3, amp: 5 },
  { name: 'Highlands', top: 11, sub: 10, stone: 10, amp: 16 },
];
let islands = [], beacons = [], crates = {}, spawn = [112, 60, 112];
const topAt = (x, z) => { for (let y = H - 1; y >= 0; y--) if (BL[getB(x, y, z)].collide) return y; return -1; };
const put = (x, y, z, b, soft) => { if (inW(x, y, z)) { const i = idx(x, y, z); if (!soft || !blocks[i]) blocks[i] = b; } };

const SEA = 30; let land = false;
function biomeAt(x, z) { const a = x + (fbm(x * .05 + 11, z * .05) - .5) * 30, b = z + (fbm(x * .05, z * .05 + 23) - .5) * 30; let k = 0, best = 1e9; for (const o of islands) if (o.major) { const d = Math.hypot(o.x - a, o.z - b); if (d < best) { best = d; k = o.b; } } return k; }
function landHeight(x, z) {
  const edge = Math.hypot(x - 112, z - 112) / 112, coast = clamp((1.02 - edge) * 3.4 + (fbm(x * .03 + 3, z * .03 + 8) - .5) * 2.2, 0, 1);
  const roll = fbm(x * .022 + 50, z * .022 + 80), peak = Math.pow(clamp((fbm(x * .017 + 200, z * .017) - .5) * 3.4, 0, 1), 1.4);
  return Math.floor(mix(15, SEA + 1 + (roll - .32) * 20 + peak * 22, fade(coast)));
}
function mainland() {
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const b = biomeAt(x, z), B = BIOMES[b], top = clamp(landHeight(x, z), 9, 66), shore = top <= SEA + 1;
    for (let y = 0; y <= top; y++) {
      const dt = top - y;
      if (y > 5 && (dt > 6 || top > SEA + 3) && noise3(x * .075, y * .12, z * .075) > (dt > 3 ? .655 : .76)) continue;
      put(x, y, z, y < 5 ? 21 : dt === 0 ? (shore ? 4 : B.top) : dt < 4 ? (shore ? 4 : B.sub) : y < 14 ? 10 : B.stone);
    }
    for (let y = top + 1; y <= SEA; y++) put(x, y, z, b === 2 && y === SEA ? 7 : 22);
  }
}
function generate(seed, asLand) {
  land = !!asLand;
  seedAll(seed); blocks.fill(0); islands = []; beacons = []; crates = {};
  islands.push({ x: 112, z: 112, r: 39, base: 38, b: 0, major: true, depth: 25 });
  const turn = rnd() * 6.28, order = [1, 2, 3, 4].sort(() => rnd() - .5);
  order.forEach((b, k) => {
    const a = turn * .12 + k * Math.PI / 2 + .6 + rnd() * .3;
    islands.push({ x: 112 + Math.cos(a) * 77 | 0, z: 112 + Math.sin(a) * 77 | 0, r: 29, base: [0, 34, 42, 32, 40][b], b, major: true, depth: 22 });
  });
  if (land) for (const o of islands) { if (o.x !== 112) { o.x = Math.round(112 + (o.x - 112) * .82); o.z = Math.round(112 + (o.z - 112) * .82); } o.base = SEA + 1; }
  for (let n = 0, tries = 0; n < (land ? 0 : 13) && tries < 900; tries++) {
    const r = 6 + rnd() * 7, x = 16 + rnd() * 192 | 0, z = 16 + rnd() * 192 | 0;
    if (islands.some(o => Math.hypot(o.x - x, o.z - z) < (land && o.major ? 14 : o.r) + r + 1)) continue;
    islands.push({ x, z, r: land ? r * .8 : r, base: land ? 65 + rnd() * 5 | 0 : 30 + rnd() * 24 | 0, b: rnd() * 5 | 0, depth: 9 }); n++;
  }
  if (land) mainland();
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (const o of islands) {
    if (land && o.major) continue;
    const d = Math.hypot(x - o.x, z - o.z) / o.r;
    if (d > 1.3) continue;
    const m = 1 - d + (fbm(x * .07, z * .07) - .5) * .7;
    if (m <= 0) continue;
    const B = BIOMES[o.b], amp = o.major ? B.amp : 3;
    let hill = fbm(x * .035 + 50, z * .035 + 80);
    if (o.b === 4) hill = 1 - Math.abs(hill - .5) * 3.2;
    if (o.b === 1) hill = .5 + .5 * Math.sin((x + z * .6) * .22 + fbm(x * .05, z * .05) * 5);
    const top = o.base + Math.floor(clamp(hill, 0, 1) * amp * fade(Math.min(1, m * 2.2)));
    const bot = Math.max(7, o.base - Math.floor(Math.pow(Math.min(m, 1), .7) * o.depth * (.7 + .6 * noise2(x * .16 + 7, z * .16))));
    for (let y = bot; y <= top; y++) {
      const dt = top - y;
      if (o.major && y > bot + 1 && noise3(x * .085, y * .13, z * .085) > (dt > 3 ? .67 : .77)) continue;
      put(x, y, z, dt === 0 ? B.top : dt < 4 ? B.sub : B.stone);
    }
  }
  const stone = new Set([3, 5, 10]);
  const veins = (id, tries, len, maxY) => {
    for (let k = 0; k < tries; k++) {
      let x = rnd() * W | 0, y = 7 + rnd() * (maxY - 7) | 0, z = rnd() * D | 0;
      if (!stone.has(getB(x, y, z))) continue;
      for (let j = 0; j < len; j++) {
        if (stone.has(getB(x, y, z))) put(x, y, z, id);
        const a = rnd() * 3 | 0, s = rnd() < .5 ? -1 : 1; if (a === 0) x += s; else if (a === 1) y += s; else z += s;
      }
    }
  };
  if (land) { veins(17, 6500, 9, 60); veins(18, 4800, 7, 44); veins(19, 3600, 5, 20); veins(20, 3000, 3, 22); } else { veins(17, 9000, 9, 52); veins(18, 7000, 7, 48); veins(19, 3000, 5, 30); veins(20, 3600, 3, 34); }

  for (const o of islands) if (o.major && !land) {      // ponds
    for (let k = 0; k < [3, 1, 2, 4, 0][o.b]; k++) pond(o, o.b === 2 ? 7 : 22);
    if (o.b === 4) for (let k = 0; k < 4; k++) pond(o, 48);
  }
  for (const o of islands) if (o.major) beaconSite(o);
  if (land) for (let x = 2; x < W - 2; x++) for (let z = 2; z < D - 2; z++) { if (!islands.some(o => o.major && Math.hypot(x - o.x, z - o.z) < (o.b ? 8 : 14))) dress(x, z, biomeAt(x, z)); }
  else for (const o of islands) decorate(o);
  for (const o of islands) if (!o.major) {              // a supply crate on every small isle
    const y = topAt(o.x, o.z); if (y < 0) continue;
    if (!BL[getB(o.x, y, o.z)].opaque) continue;
    put(o.x, y + 1, o.z, 29);
    const loot = [[104, 2 + rnd() * 3 | 0], [102, 3 + rnd() * 6 | 0], [108, 3], [132, 8]];
    if (rnd() < .5) loot.push([107, 1 + rnd() * 2 | 0]); if (rnd() < .35) loot.push([106, 1]); if (rnd() < .5) loot.push([113, 4]);
    crates[idx(o.x, y + 1, o.z)] = Array.from({ length: 18 }, (_, i) => loot[i] ? { id: loot[i][0], n: loot[i][1] } : null);
  }
  const c = islands[0]; let sx = c.x + 9, sz = c.z + 2;
  spawn = [sx + .5, topAt(sx, sz) + 1.1, sz + .5];
}
function pond(o, fill) {
  const a = rnd() * 6.28, r = (.25 + rnd() * .4) * o.r, cx = o.x + Math.cos(a) * r | 0, cz = o.z + Math.sin(a) * r | 0, R = 3 + rnd() * 3;
  let lvl = 99; const cells = [];
  for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { const d = Math.hypot(x, z); if (d < R + 1) { const t = topAt(cx + x, cz + z); if (t < 12) return; lvl = Math.min(lvl, t); if (d < R) cells.push([cx + x, cz + z, d]); } }
  for (const [x, z, d] of cells) {
    for (let y = lvl + 1; y < H; y++) put(x, y, z, 0);
    const deep = 1 + Math.floor((1 - d / R) * 3);
    for (let k = 0; k < deep; k++) put(x, lvl - k, z, fill);
    if (!BL[getB(x, lvl - deep, z)].opaque) put(x, lvl - deep, z, BIOMES[o.b].stone);
  }
  for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) { const d = Math.hypot(x, z); if (d >= R && d < R + 1.6) for (let k = 0; k < 4; k++) if (!BL[getB(cx + x, lvl - k, cz + z)].opaque) put(cx + x, lvl - k, cz + z, BIOMES[o.b].sub); }
}
function beaconSite(o) {
  const y = Math.max(topAt(o.x, o.z), o.base + 2);
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
    const d = Math.hypot(x, z); if (d > 4.6) continue;
    for (let k = y + 1; k < y + 14; k++) put(o.x + x, k, o.z + z, 0);
    for (let k = y; k > y - 6; k--) if (k === y || !BL[getB(o.x + x, k, o.z + z)].opaque) put(o.x + x, k, o.z + z, k === y && d > 3.4 ? 24 : k === y ? 46 : BIOMES[o.b].stone);
  }
  for (const [x, z] of [[3, 3], [3, -3], [-3, 3], [-3, -3]]) { for (let k = 1; k < 4 + (x + z ? 1 : 0); k++) put(o.x + x, y + k, o.z + z, 24); }
  put(o.x, y + 1, o.z, 21); put(o.x, y + 2, o.z, 21); put(o.x, y + 3, o.z, 34);
  beacons.push({ i: idx(o.x, y + 3, o.z), x: o.x, y: y + 3, z: o.z, b: o.b, r: o.r, fed: 0, lit: false });
}
function decorate(o) {
  const R = Math.ceil(o.r * 1.2);
  for (let x = o.x - R; x <= o.x + R; x++) for (let z = o.z - R; z <= o.z + R; z++) {
    if (o.major && Math.hypot(x - o.x, z - o.z) < (o.b ? 8 : 14)) continue;
    dress(x, z, o.b);
  }
}
function dress(x, z, b) {
  const y = topAt(x, z); if (y < 0 || y > 62) return;
  if (getB(x, y, z) !== BIOMES[b].top || getB(x, y + 1, z)) return;
  const q = rnd(), up = y + 1; {
    if (b === 0) {
      if (q < .014) tree(x, up, z); else if (q < .16) put(x, up, z, 37); else if (q < .18) put(x, up, z, 38); else if (q < .19) put(x, up, z, 36);
    } else if (b === 1) {
      if (q < .007) amber(x, up, z); else if (q < .012) put(x, up, z, 42); else if (q < .02) put(x, up, z, 36);
    } else if (b === 2) {
      if (q < .006) spire(x, up, z); else if (q < .02) pine(x, up, z);
    } else if (b === 3) {
      if (q < .012) cap(x, up, z); else if (q < .05) put(x, up, z, 39); else if (q < .07) put(x, up, z, 37);
    } else {
      if (q < .004) spire(x, up, z); else if (q < .008) pine(x, up, z); else if (q < .012 && !land) put(x, up, z, 48); else if (q < .06) put(x, up, z, 37); else if (q < .02) put(x, up, z, 42);
    }
  }
}
function disc(x, y, z, r, b) { const R = Math.ceil(r); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (Math.hypot(i, j) <= r) put(x + i, y, z + j, b, true); }
function crown(x, y, z, r, b) { const R = Math.ceil(r); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) if (Math.hypot(i, j, k * 1.25) + rnd() * .7 <= r + .3) put(x + i, y + k, z + j, b, true); }
function tree(x, y, z) {   // broadleaf: bare trunk, one side limb, two uneven crowns
  const h = 5 + rnd() * 4 | 0, dx = rnd() < .5 ? 1 : -1; for (let k = 0; k < h; k++) put(x, y + k, z, 12);
  put(x + dx, y + h - 3, z, 12, true); crown(x + dx * 2, y + h - 2, z, 1.8, 13); crown(x, y + h, z, 2.7, 13);
}
function pine(x, y, z) { const h = 8 + rnd() * 5 | 0; for (let k = 0; k < h; k++) put(x, y + k, z, 12); for (let k = 2; k <= h + 1; k++) disc(x, y + k, z, Math.max(.4, (h + 1 - k) * .34 + (k % 2 ? .7 : 0)), 13); }
function amber(x, y, z) {  // wind-bent dryland tree
  const h = 4 + rnd() * 3 | 0, dx = rnd() < .5 ? 1 : -1; let X = x;
  for (let k = 0; k < h; k++) { put(X, y + k, z, 12); if (k % 2 && k > 1) { X += dx; put(X, y + k, z, 12); } }
  crown(X, y + h, z, 2.2, 14);
}
function cap(x, y, z) {    // willow: wide crown with trailing leaves
  const h = 5 + rnd() * 3 | 0; for (let k = 0; k < h; k++) put(x, y + k, z, 16); crown(x, y + h, z, 3, 15);
  for (let a = 0; a < 6.28; a += .45) { const l = 1 + rnd() * 4 | 0; for (let k = 0; k < l; k++) put(x + Math.round(Math.cos(a) * 3), y + h - 1 - k, z + Math.round(Math.sin(a) * 3), 15, true); }
}
function spire(x, y, z) { const r = 1 + rnd() * 1.3; for (let k = 0; k < r + 1; k++) disc(x, y + k, z, r - k * .5, 3); }

// ---- Light. Two channels (sky, lamp), flood-filled 0..15.
const Q = new Int32Array(1 << 22), QM = Q.length - 1;
let onLight = () => {};
const cost = b => { const k = BL[b].kind; return k === 'solid' ? 16 : k === 'water' || k === 'leaf' ? 2 : 1; };
let COST, EMIT;
function neighbours(i, fn) {   // fn(index, isDown)
  const y = i % H, c = (i - y) / H, x = c % W, z = (c - x) / W;
  if (y > 0) fn(i - 1, true); if (y < H - 1) fn(i + 1, false);
  if (x > 0) fn(i - SX, false); if (x < W - 1) fn(i + SX, false);
  if (z > 0) fn(i - SZ, false); if (z < D - 1) fn(i + SZ, false);
}
function spread(arr, sky, head, tail) {
  let L = 0;
  const visit = (j, down) => {
    const c = COST[blocks[j]]; if (c > 15) return;
    const n = sky && down && L === 15 && c === 1 ? 15 : L - c;
    if (n > arr[j]) { arr[j] = n; onLight(j); Q[tail++ & QM] = j; }
  };
  while (head !== tail) { const i = Q[head++ & QM]; L = arr[i]; if (L > 1) neighbours(i, visit); }
}
function initLight() {
  COST = BL.map(b => cost(b.id)); EMIT = BL.map(b => b.l); onLight = () => {};
  skyL.fill(0); lampL.fill(0);
  for (let c = 0; c < W * D; c++) { let l = 15; for (let y = H - 1; y >= 0; y--) { const i = c * H + y, k = COST[blocks[i]]; if (k > 15) break; if (k > 1) l -= k; if (l <= 0) break; skyL[i] = l; } }
  let t = 0;
  for (let i = 0; i < blocks.length; i++) {
    const l = skyL[i]; if (l < 2) continue;
    let edge = false; neighbours(i, j => { if (COST[blocks[j]] < 16 && skyL[j] < l - 1) edge = true; });
    if (edge) Q[t++ & QM] = i;
  }
  spread(skyL, true, 0, t); t = 0;
  for (let i = 0; i < blocks.length; i++) { const e = EMIT[blocks[i]]; if (e) { lampL[i] = e; Q[t++ & QM] = i; } }
  spread(lampL, false, 0, t);
}
function relight(i) {
  for (const [arr, sky] of [[skyL, true], [lampL, false]]) {
    const rq = [[i, arr[i]]], again = []; arr[i] = 0; onLight(i);
    for (let h = 0; h < rq.length; h++) {
      const [k, L] = rq[h];
      neighbours(k, (j, down) => {
        const v = arr[j]; if (!v) return;
        if (v < L || (sky && down && L === 15 && v === 15)) {
          arr[j] = 0; onLight(j); rq.push([j, v]);
          if (!sky && EMIT[blocks[j]]) { arr[j] = EMIT[blocks[j]]; again.push(j); }
        } else again.push(j);
      });
    }
    if (!sky && EMIT[blocks[i]]) { arr[i] = EMIT[blocks[i]]; again.push(i); }
    if (sky && i % H === H - 1 && COST[blocks[i]] < 16) { arr[i] = 15; again.push(i); }
    let t = 0; for (const j of again) Q[t++ & QM] = j;
    spread(arr, sky, 0, t);
  }
}
