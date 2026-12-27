// A muddy rug for the Wash toy: foam soaks the mud, the scraper pushes both off, water clears what is left.
import { THREE, NOISE, canvasTex, clamp, rand } from './core.js';
export const drawRug = (w, h) => canvasTex(w, h, x => {
  const f = (c, a, b, p, q) => { x.fillStyle = c; x.fillRect(a, b, p, q); }, poly = (c, P) => { x.fillStyle = c; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); }, dia = (c, a, b, r, s = r) => poly(c, [[a - r, b], [a, b - s], [a + r, b], [a, b + s]]); const [red, navy, cream, gold, teal] = ['#b3202c', '#14294f', '#f3e4c3', '#e2962b', '#1c7f86'];
  f(cream, 0, 0, w, h); f(navy, 22, 22, w - 44, h - 44); f(gold, 128, 128, w - 256, h - 256); f(red, 146, 146, w - 292, h - 292);
  const edge = (n, L, at) => { for (let i = 0; i < n; i++) { const [a, b] = at((i + .5) / n); dia(i % 2 ? gold : cream, a, b, 40); dia(i % 2 ? teal : red, a, b, 25); dia(cream, a, b, 9); } }, nx = Math.round((w - 150) / 92), ny = Math.round((h - 150) / 92); edge(nx, w, k => [75 + (w - 150) * k, 75]); edge(nx, w, k => [75 + (w - 150) * k, h - 75]); edge(ny, h, k => [75, 75 + (h - 150) * k]); edge(ny, h, k => [w - 75, 75 + (h - 150) * k]);
  for (let j = 0; j * 74 < h - 330; j++)for (let i = 0; i * 74 < w - 330; i++) { const a = 185 + i * 74, b = 185 + j * 74; dia((i + j) % 2 ? '#8f1522' : gold, a, b, 13); if ((i + j) % 2) f('#d8485022', a - 2, b - 22, 4, 44); }
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .33, v = h > w ? 1.35 : .82, u = h > w ? .95 : 1.45; [[1, navy], [.9, cream], [.83, teal], [.62, gold], [.55, red], [.34, cream], [.27, navy], [.12, gold]].forEach(([k, c]) => { const n = 16, P = []; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = R * k * (i % 2 ? .86 : 1); P.push([cx + Math.cos(a) * r * u, cy + Math.sin(a) * r * v]); } poly(c, P); });
  for (const [a, b, s, t] of [[146, 146, 1, 1], [w - 146, 146, -1, 1], [146, h - 146, 1, -1], [w - 146, h - 146, -1, -1]]) [[190, navy], [165, cream], [148, teal], [92, gold], [70, red]].forEach(([r, c]) => poly(c, [[a, b], [a + s * r, b], [a + s * r * .62, b + t * r * .62], [a, b + t * r]]));
  x.globalAlpha = .1; for (let i = 0; i < h; i += 4) f(i % 8 ? '#000' : '#fff', 0, i, w, 2); // weave
});
// maps: r mud, g wet, b foam (0..3), a how muddy the foam is
export function rugMaterial(W, H, uM, uArt, uShine) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .9 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uM, uArt, uShine }); const common = 'varying vec3 vP;uniform sampler2D uM;' + NOISE + `float hgt(vec2 p){vec4 k=texture2D(uM,vec2(p.x/${W}.+.5,.5-p.y/${H}.));float f=k.b*3.,n=vn(vec3(p*7.,2.)),q=vn(vec3(p*19.,5.));float mud=k.r*(.05+.075*fbm(vec3(p*2.6,3.)));return mud+f*(.085+.085*n)+smoothstep(0.,.25,f)*(.02*q);}\n`;
    s.vertexShader = common + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vP=position;float edge=smoothstep(0.,.12,min(.5*' + W + '.-abs(position.x),.5*' + H + '.-abs(position.z)));transformed.y+=hgt(position.xz)*edge;');
    s.fragmentShader = 'uniform sampler2D uArt;uniform float uShine;' + common + s.fragmentShader.replace('#include <color_fragment>', `
      vec2 u=vec2(vP.x/${W}.+.5,.5-vP.z/${H}.);vec4 k=texture2D(uM,u);float foam=k.b*3.;vec2 wob=vec2(vn(vec3(vP.xz*60.,1.)),vn(vec3(vP.xz*60.,7.)))-.5;vec3 c=texture2D(uArt,u+wob*.0022).rgb;
      float pile=vn(vec3(vP.x*70.,vP.z*70.,1.)),soft=fbm(vec3(vP.xz*3.,2.));c*=.72+.42*pile;c*=.9+.2*soft;c*=1.-.35*k.g;
      float n=fbm(vec3(vP.xz*2.4,1.)),g=fbm(vec3(vP.xz*13.,4.));float d=clamp(k.r*1.55-.22+(g-.5)*.9*(1.-abs(k.r*2.-1.)),0.,1.);vec3 mud=mix(vec3(.072,.04,.018),vec3(.19,.115,.055),n);mud*=.55+.95*g;mud=mix(mud,mud*.5,k.g*.7);c=mix(c,mud,d*.985);
      float rough=mix(mix(.95,.55,k.g*.6),mix(.9,.32,k.g),d);
      float bub=vn(vec3(vP.xz*46.,3.)),big=vn(vec3(vP.xz*15.,6.));float fa=smoothstep(.03,.22,foam*(.65+.7*big));vec3 fc=mix(vec3(.90,.92,.94),vec3(.21,.115,.05),smoothstep(0.,1.,k.a*(.95+.9*(n-.4)+.7*(big-.5))));float cel=smoothstep(.25,.75,vn(vec3(vP.xz*95.,8.)));fc*=.62+.24*bub+.14*big+.16*cel;c=mix(c,fc,fa);rough=mix(rough,.28+.35*cel,fa);
      c+=smoothstep(.35,0.,abs(vP.x+vP.z*.5-uShine))*.4;diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <normal_fragment_maps>', `
      {float e=.022;float h0=hgt(vP.xz);vec3 q=normalize(vec3(h0-hgt(vP.xz+vec2(e,0.)),e,h0-hgt(vP.xz+vec2(0.,e))));float t=vn(vec3(vP.xz*85.,2.))-.5;q.xz+=t*.3*(1.-smoothstep(.05,.2,k.b*3.));normal=normalize((viewMatrix*vec4(normalize(q),0.)).xyz);}`);
  }; m.customProgramCacheKey = () => 'rug' + W; return m;
}
export class RugWork {
  constructor(W, H, MW, MH, dirt, wet) { Object.assign(this, { W, H, MW, MH, dirt, wet }); this.foam = new Float32Array(MW * MH); this.murk = new Float32Array(MW * MH); this.lost = 0; this.dry = 0; }
  reset() { this.foam.fill(0); this.murk.fill(0); }
  each(x, z, r, f) { const { W, H, MW, MH } = this, cx = (x / W + .5) * MW, cy = (.5 - z / H) * MH, p = r / W * MW; for (let j = Math.max(0, cy - p | 0); j < Math.min(MH, cy + p + 1); j++)for (let i = Math.max(0, cx - p | 0); i < Math.min(MW, cx + p + 1); i++) { const d = Math.hypot(i - cx, j - cy) / p; if (d < 1) f(j * MW + i, d); } }
  spray(x, z, dt) { let n = 0; this.each(x, z, .62, (k, d) => { const a = (1 - d * d) * dt * 9, o = this.foam[k], v = Math.min(1.05, o + a); if (v > o) { this.foam[k] = v; this.murk[k] *= o / v; this.wet[k] = Math.min(1, this.wet[k] + a); n += v - o; } }); return n; }
  rinse(x, z, dt) { let n = 0; this.each(x, z, .6, (k, d) => { const a = Math.min(1, (1 - d) * 4) * dt, f = this.foam[k], m = this.dirt[k]; this.foam[k] = Math.max(0, f - a * 14); this.dirt[k] = Math.max(0, m - a * (this.wet[k] > .5 ? 3 : .9)); this.wet[k] = Math.min(1, this.wet[k] + a * 8); n += f - this.foam[k] + m - this.dirt[k]; }); return n; }
  // push along (dx,dz): what the blade lifts is laid down just in front of it, so a ridge builds and rides to the edge
  scrape(x, z, dx, dz, half) {
    const { W, H, MW, MH, foam, dirt, wet, murk } = this, s = MW / W, cols = Math.ceil(half * 2 * s * 1.15); let moved = 0; this.lost = 0; this.dry = 0; const px = -dz, pz = dx, step = 1 / s * .8, at = (u, v) => { const i = ((x + px * u + dx * v) / W + .5) * MW | 0, j = (.5 - (z + pz * u + dz * v) / H) * MH | 0; return i < 0 || j < 0 || i >= MW || j >= MH ? -1 : j * MW + i; };
    for (let c = 0; c < cols; c++) { const u = (c / (cols - 1) * 2 - 1) * half; let m = 0, dm = 0; for (let v = -.16; v < .05; v += step) { const k = at(u, v); if (k < 0) continue; const f = foam[k], soaked = f > .12 || wet[k] > .55, keep = Math.min(f, .035), q = f - keep; m += q; dm += q * murk[k]; foam[k] = keep; murk[k] *= .6; const d = dirt[k]; if (soaked) { const g = d > .05 ? d * .93 : d; dirt[k] = d - g; m += g * .55; dm += g * .55; moved += g; wet[k] = Math.max(wet[k], .8); } else if (d > .5) { dirt[k] = Math.max(.5, d - .02); this.dry++; } moved += q * .5; }
      if (m <= 0) continue; const a = Math.min(1, dm / m); for (let v = .05; v < .6 && m > 0; v += step) { const k = at(u, v); if (k < 0) { this.lost += m; m = 0; break; } const o = foam[k], room = Math.max(0, 2.9 * (1 - v * 1.1) - o), g = Math.min(m, room); if (g > 0) { foam[k] = o + g; murk[k] = (murk[k] * o + a * g) / (o + g); wet[k] = Math.max(wet[k], .7); m -= g; } } this.lost += m * .15; }
    return moved;
  }
  settle(dt) { const { foam, murk, dirt } = this; let left = 0; for (let k = 0; k < foam.length; k++) { const f = foam[k]; if (f > .1) murk[k] += (Math.max(murk[k], dirt[k] * .62) - murk[k]) * Math.min(1, dt * 1.3); if (f > 0 && f < .06) foam[k] = Math.max(0, f - dt * .012); if (dirt[k] > .25 || f > .16) left++; } return 1 - left / foam.length; }
}
