// Wickward: rendering. Chunk meshing with smooth light and AO, procedural block shaders, sky, clouds.
const CS = 16, NC = W / CS;
const hex = h => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const v3 = h => { const c = hex(h); return new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255); };

const FACES = [
  { n: [1, 0, 0], o: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, { n: [-1, 0, 0], o: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], o: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] }, { n: [0, -1, 0], o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], o: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, { n: [0, 0, -1], o: [0, 0, 0], u: [0, 1, 0], v: [1, 0, 0] },
];

const uni = {   // shared by every world material
  uSkyCol: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: new THREE.Vector3(.4, .8, .3) }, uDay: { value: 1 },
  uFog: { value: new THREE.Vector3(.8, .9, .9) }, uFar: { value: 100 }, uTime: { value: 0 }, uHand: { value: 0 }, uEye: { value: new THREE.Vector3() },
};
const GLSL_LIGHT = `
uniform vec3 uSkyCol,uSun,uFog,uEye; uniform float uDay,uFar,uTime,uHand;
vec3 shade(vec3 col,vec3 N,float sky,float lamp,float ao,vec3 P){
  float s=pow(sky,1.7);
  float dir=.62+.2*N.y+.1*abs(N.z)+.42*uDay*max(0.,dot(N,uSun));
  float d=distance(P,uEye);
  float hand=uHand*pow(max(0.,1.-d/12.),2.);
  float l=max(pow(lamp,1.8),hand);
  vec3 lit=s*uSkyCol*dir+l*vec3(1.22,.86,.52)*(.8+.2*N.y)+vec3(.035,.037,.045);
  return col*lit*ao;
}
vec3 fogged(vec3 c,vec3 P){ float d=distance(P.xz,uEye.xz); return mix(c,uFog,smoothstep(uFar*.55,uFar,d)); }`;
const VERT = `
attribute vec4 aC,aL; varying vec3 vP,vC; varying vec3 vL; varying float vN,vM; uniform float uTime;
void main(){ vC=aC.rgb; vN=aC.a*255.+.5; vL=aL.xyz; vM=aL.w*255.+.5; vec3 p=position;
  int m=int(vM);
  if(m==18||m==6){ float k=m==18?fract(p.y+.001)*1.2:.25; p.x+=sin(uTime*1.7+p.x*.8+p.z*1.3)*.07*k; p.z+=cos(uTime*1.3+p.x+p.z*.7)*.05*k; }
  if(m==11){ p.y-=.1+.04*sin(uTime*1.6+p.x*.9+p.z*1.4); }
  vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FRAG = `
precision highp float; varying vec3 vP,vC; varying vec3 vL; varying float vN,vM; ${GLSL_LIGHT}
float h1(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
vec2 vor(vec2 p){ vec2 g=floor(p); float a=9.,b=9.; for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ vec2 q=g+vec2(i,j); vec2 o=q+vec2(h2(q),h2(q+7.3)); float d=length(p-o); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b-a); }
void main(){
  int f=int(vN),m=int(vM); vec3 N=vec3(0,1,0); vec2 uv=vP.xz;
  if(f==0){N=vec3(1,0,0);uv=vP.zy;} else if(f==1){N=vec3(-1,0,0);uv=vP.zy;} else if(f==3)N=vec3(0,-1,0); else if(f==4){N=vec3(0,0,1);uv=vP.xy;} else if(f==5){N=vec3(0,0,-1);uv=vP.xy;}
  vec3 cell=floor(vP-N*.5); vec2 q=fract(uv); float r=h1(cell+.5);
  float side=(f==2||f==3)?0.:1.; vec3 c=vC; float a=1.,glow=0.;
  float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
  float soft=n2(uv*3.)*.6+n2(uv*9.)*.4;
  if(m!=18&&m!=19&&m!=11&&m!=12&&m!=6) c*=.95+.1*soft+.05*(r-.5);
  if(m==1||(m>=3&&m<=5)){ float b=sin((vP.y*9.+n2(vP.xz*.9+uv*.7)*5.)); c*=.96+.07*b; }
  if(m==2){ if(side>.5) c*=.9+.14*n2(vec2(uv.x*11.,uv.y*1.1)); else { float d=length(q-.5); c*=.86+.16*smoothstep(-.3,.6,sin(d*42.)); } }
  if(m>=3&&m<=5){ vec2 v=vor(uv*3.2+r*9.); float k=step(.55,h2(floor(uv*3.2+r*9.)+floor(cell.xy)))*smoothstep(.34,.28,v.x);
    vec3 o=m==3?vec3(.15,.15,.17):m==4?vec3(.8,.45,.27):vec3(.78,.65,.55); float gl=smoothstep(.2,.05,length(fract(uv*3.2+r*9.)-.35));
    c=mix(c,o*(.85+.5*gl),k);  }
  if(m==6){ vec2 w=uv*mat2(.8,.6,-.6,.8); vec2 v=vor(w*vec2(9.,6.)+r*3.); if(v.x>.66) discard; c*=.62+.42*h2(floor(w*vec2(9.,6.)+r*3.+.5))*(1.-v.x)+.25*smoothstep(0.,.3,v.y)+.12*r; }
  if(m==7){ vec2 b=uv*vec2(2.,4.); b.x+=mod(floor(b.y),2.)*.5; vec2 g=fract(b); float mo=min(min(g.x,1.-g.x)*2.,min(g.y,1.-g.y)); c*=mix(.7,.94+.14*h2(floor(b)),smoothstep(.03,.1,mo)); }
  if(m==8){ float pl=floor(uv.y*4.); float g=fract(uv.y*4.); c*=(.9+.13*h2(vec2(pl,floor(uv.x+pl*.37))))*(.92+.1*n2(vec2(uv.x*2.,uv.y*22.)))*mix(.72,1.,smoothstep(0.,.1,min(g,1.-g))); }
  if(m==9){ vec2 v=vor(uv*2.6+r*5.); c*=.8+.45*smoothstep(0.,.25,v.y); glow=.9; }
  if(m==10){ float i=smoothstep(.10,.12,e); c*=mix(.78,1.,i); c*=1.+.1*smoothstep(.22,.2,abs(q.x-.5)+abs(q.y-.5)); }
  if(m==17){ float i=smoothstep(.13,.15,e); c*=mix(1.08,.76,i); if(i>.5) c*=1.+.18*step(.5,fract((q.x+q.y)*3.)); }
  if(m>=13&&m<=16){ vec3 t=m==13?vec3(.627,.584,.373):m==14?vec3(.54,.51,.447):m==15?vec3(.545,.54,.32):vec3(.95,.97,1.); float w=.9-.16*n2(vec2(uv.x*14.,3.+r)); if(q.y>w) c=t*(.94+.1*soft); else if(q.y>w-.07) c*=.8; }
  if(m==11){ float w=n2(uv*1.7+uTime*.35)+n2(uv*3.1-uTime*.28); c=mix(c,vec3(.8,.98,1.),smoothstep(1.28,1.5,w)*.7); a=.72; }
  if(m==12){ float dg=smoothstep(.04,.0,abs(fract((q.x+q.y)*1.)-.5)-.05); a=.32+.3*dg*.5+.5*smoothstep(.07,.05,e); }
  if(m==19){   // one continuous sheet: cloudy depth, long cracks, drifted snow
    vec2 w=uv+(vec2(n2(uv*.7),n2(uv*.7+9.))-.5)*1.6; float cloud=n2(uv*.35)*.6+n2(uv*1.3)*.4;
    c=mix(c*.8,c*1.14,cloud); vec2 k=vor(w*.33),k2=vor(w*.95+4.); float fade=1.-smoothstep(18.,60.,distance(vP,uEye));
    c=mix(c,vec3(.86,.94,.97),(1.-smoothstep(.0,.035,k.y))*.6*fade); c=mix(c,vec3(.8,.9,.95),(1.-smoothstep(.0,.03,k2.y))*.22*fade);
    float snow=side<.5?smoothstep(.56,.74,n2(uv*.16+3.)*.65+n2(uv*.8)*.35):0.; c=mix(c,vec3(.93,.96,.98),snow*.85); a=.93; }
  if(m!=18&&m!=19&&m!=11&&m!=6&&m!=9) c*=1.+.09*smoothstep(.055,.0,e)*(q.y>.5?1.:-1.);
  float ao=mix(.42,1.,vL.z);
  vec3 col=shade(c,m==18?vec3(0,.6,0):N,vL.x,vL.y,ao,vP);
  col=mix(col,c*1.12,glow);
  gl_FragColor=vec4(fogged(col,vP),a);
}`;
const matSolid = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG });
const matClear = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });

// ---- Mesh building
const COL = BL.map(b => b.c ? [hex(b.c), hex(b.s), hex(b.u)] : null);
COL[1][2] = COL[2][0]; COL[6][2] = hex('#8a7868'); COL[8][2] = COL[9][0]; COL[11][2] = COL[10][0];
class Buf { constructor() { this.p = []; this.c = []; this.l = []; this.ix = []; this.n = 0; }
  v(x, y, z, c, f, s, l, ao, m) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2], f); this.l.push(s, l, ao, m); return this.n++; }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(new Uint8Array(this.l), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.ix), 1)); return g;
  } }
// Custom geometry helpers for "shape" blocks. Light comes from the block's own cell.
function boxIn(B, x, y, z, a, b, col, S, L, m) {
  FACES.forEach((F, fi) => {
    const pt = (u, v) => [0, 1, 2].map(k => { const t = F.o[k] + F.u[k] * u + F.v[k] * v; return [x, y, z][k] + (t ? b[k] : a[k]); });
    const s = [0, 1, 2, 3].map(k => { const p = pt(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); return B.v(p[0], p[1], p[2], col, fi, S, L, 255, m); });
    B.ix.push(s[0], s[1], s[2], s[0], s[2], s[3]);
  });
}
function blade(B, x, y, z, bx, bz, tx, ty, tz, w, col, S, L, by = 0) {
  const a = Math.atan2(tz - bz, tx - bx) + 1.57, dx = Math.cos(a) * w, dz = Math.sin(a) * w, dk = col.map(c => c * .72);
  const i = B.v(x + bx - dx, y + by, z + bz - dz, dk, 2, S, L, 255, 18), j = B.v(x + bx + dx, y + by, z + bz + dz, dk, 2, S, L, 255, 18), k = B.v(x + tx, y + ty, z + tz, col, 2, S, L, 255, 18);
  B.ix.push(i, j, k, j, i, k);
}
const C_ = Object.fromEntries(Object.entries({ stem: '#5f8a45', gold: '#ffe0a0', dark: '#33302c', wood: '#d8b98f', berry: '#e5386d', white: '#fff4dc', iron: '#4d4f52' }).map(([k, v]) => [k, hex(v)]));
function shape(B, id, x, y, z, S, L) {
  const c = COL[id][0], R = (k => () => (k = k * 16807 % 2147483647) / 2147483647)((x * 7919 + z * 104729 + y * 31 | 0) % 99991 + 7);
  const box = (a, b, col, m = 0) => boxIn(B, x, y, z, a, b, col, S, L, m);
  if (id === 26) {
    box([.3, .0, .3], [.7, .08, .7], C_.iron); box([.36, .1, .36], [.64, .5, .64], c, M.GLOW); box([.3, .52, .3], [.7, .6, .7], C_.iron); box([.44, .6, .44], [.56, .7, .56], C_.iron);
    for (const [a, b] of [[.3, .3], [.65, .3], [.3, .65], [.65, .65]]) box([a, .08, b], [a + .05, .52, b + .05], C_.iron);
  } else if (id === 30) {
    box([0, 0, .42], [.1, .9, .58], C_.wood); box([.9, 0, .42], [1, .9, .58], C_.wood);
    for (let i = 0; i < 8; i++) { const t = i / 7, h = .72 - Math.sin(t * 3.14) * .42; box([.1 + i * .1, h, .12], [.2 + i * .1, h + .05, .88], i % 2 ? c : C_.white); }
  } else if (id === 33) { box([.45, 0, .45], [.55, 1, .55], c); box([.42, .2, .42], [.58, .28, .58], C_.wood); box([.42, .7, .42], [.58, .78, .58], C_.wood); }
  else if (isDoor(id)) {
    const alongX = id === 49 || id === 52, up = getB(x, y - 1, z) === id, B_ = (a, b, c, m) => alongX ? box(a, b, c, m) : box([a[2], a[1], a[0]], [b[2], b[1], b[0]], c, m), k = id === 50 || id === 52 ? -.4 : 0;
    B_([0, 0, .42 + k], [1, 1, .56 + k], c, M.PLANK); B_([.3, .3, .4 + k], [.7, .7, .58 + k], up ? C_.gold : C_.wood, up ? M.GLOW : M.PANEL); if (!up) B_([.82, .8, .36 + k], [.9, .92, .62 + k], C_.iron);
  } else if (id === 36 || id === 47) {
    box([.18, 0, .18], [.82, .55, .82], c, M.LEAF); box([.3, .5, .28], [.72, .78, .74], c, M.LEAF);
    if (id === 36) for (const p of [[.14, .3, .3], [.6, .42, .8], [.8, .22, .55], [.4, .74, .4], [.3, .2, .8], [.55, .6, .22]]) box(p, p.map(v => v + .11), C_.berry);
  } else if (id === 37) for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = R() * .35, bx = .5 + Math.cos(a) * r, bz = .5 + Math.sin(a) * r; blade(B, x, y, z, bx, bz, bx + (R() - .5) * .4, .35 + R() * .45, bz + (R() - .5) * .4, .05, c, S, L); }
  else if (id === 38) {
    const h = .5 + R() * .3; blade(B, x, y, z, .5, .5, .54, h, .52, .04, C_.stem, S, L); blade(B, x, y, z, .5, .5, .25, .3, .4, .06, C_.stem, S, L); blade(B, x, y, z, .5, .5, .75, .25, .6, .06, C_.stem, S, L);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; blade(B, x, y, z, .54 + Math.cos(a) * .02, .52 + Math.sin(a) * .02, .54 + Math.cos(a) * .2, h - .14, .52 + Math.sin(a) * .2, .1, c, S, L, h); }
  } else if (id === 39) for (let i = 0; i < 3; i++) { const a = .25 + R() * .45, b = .25 + R() * .45, h = .15 + R() * .35; box([a, 0, b], [a + .07, h, b + .07], C_.white); box([a - .08, h, b - .08], [a + .15, h + .1, b + .15], c); }
  else if (id >= 40 && id <= 42) {
    const k = id - 39; for (let i = 0; i < 3 + k * 2; i++) { const a = i * 2.4; blade(B, x, y, z, .5 + Math.cos(a) * .2, .5 + Math.sin(a) * .2, .5 + Math.cos(a) * .36, .14 + k * .17, .5 + Math.sin(a) * .36, .06, C_.stem, S, L); }
    if (k === 3) for (const [a, b] of [[.3, .3], [.55, .5], [.3, .62]]) box([a, 0, b], [a + .16, .16, b + .16], c);
  }
}
const cf = [[0, 0], [1, 0], [1, 1], [0, 1]];
function meshChunk(cx, cz) {
  const A = new Buf(), T = new Buf(), x0 = cx * CS, z0 = cz * CS;
  for (let z = z0; z < z0 + CS; z++) for (let x = x0; x < x0 + CS; x++) {
    let i = idx(x, 0, z);
    for (let y = 0; y < H; y++, i++) {
      const id = blocks[i]; if (!id) continue;
      const b = BL[id];
      if (b.kind === 'shape') { shape(A, id, x, y, z, skyL[i] * 17, lampL[i] * 17); continue; }
      const clear = b.kind === 'water' || b.kind === 'glass', B = clear ? T : A;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2], nb = BL[getB(nx, ny, nz)];
        if (land && clear && f !== 2 && !inW(nx, ny, nz)) continue;
        if (nb.opaque || (clear && nb.id === id) || (id === 22 && nb.kind === 'glass') || (id === 7 && nb.id === 22)) continue;
        const col = COL[id][f === 2 ? 0 : f === 3 ? 2 : 1], m = f === 2 ? b.m : f === 3 ? (b.sm >= 13 && b.sm <= 16 ? 0 : b.m) : b.sm;
        const ao = [0, 0, 0, 0], vi = [0, 0, 0, 0];
        for (let k = 0; k < 4; k++) {
          const [cu, cv] = cf[k], su = cu * 2 - 1, sv = cv * 2 - 1; let s = 0, l = 0, n = 0, occ = 0, o1 = false, o2 = false;
          for (let q = 0; q < 4; q++) {
            if (q === 3 && o1 && o2) { occ++; continue; }
            const du = q & 1 ? su : 0, dv = q & 2 ? sv : 0;
            const ax = nx + F.u[0] * du + F.v[0] * dv, ay = ny + F.u[1] * du + F.v[1] * dv, az = nz + F.u[2] * du + F.v[2] * dv;
            if (!inW(ax, ay, az)) { s += ay < 0 ? 8 : 15; n++; continue; }
            const j = idx(ax, ay, az);
            if (BL[blocks[j]].opaque) { occ++; if (q === 1) o1 = true; if (q === 2) o2 = true; } else { s += skyL[j]; l += lampL[j]; n++; }
          }
          n = n || 1; ao[k] = clear ? 255 : 255 - occ * 80;
          vi[k] = B.v(x + F.o[0] + F.u[0] * cu + F.v[0] * cv, y + F.o[1] + F.u[1] * cu + F.v[1] * cv, z + F.o[2] + F.u[2] * cu + F.v[2] * cv, col, f, s / n * 17, l / n * 17, ao[k], m);
        }
        if (ao[0] + ao[2] >= ao[1] + ao[3]) B.ix.push(vi[0], vi[1], vi[2], vi[0], vi[2], vi[3]); else B.ix.push(vi[1], vi[2], vi[3], vi[1], vi[3], vi[0]);
      }
    }
  }
  return [A, T];
}

const scene = new THREE.Scene(), chunks = [], dirty = new Set();
for (let i = 0; i < NC * NC; i++) chunks.push({ a: null, t: null, built: false });
const markC = (cx, cz) => { if (cx >= 0 && cz >= 0 && cx < NC && cz < NC) dirty.add(cz * NC + cx); };
function markDirty(x, z) { const cx = x >> 4, cz = z >> 4; markC(cx, cz); const a = x & 15, b = z & 15, dx = a === 0 ? -1 : a === 15 ? 1 : 0, dz = b === 0 ? -1 : b === 15 ? 1 : 0; if (dx) markC(cx + dx, cz); if (dz) markC(cx, cz + dz); if (dx && dz) markC(cx + dx, cz + dz); }
function buildChunk(k) {
  const c = chunks[k], [A, T] = meshChunk(k % NC, k / NC | 0);
  for (const [key, buf, mat, ord] of [['a', A, matSolid, 0], ['t', T, matClear, 2]]) {
    if (c[key]) { scene.remove(c[key]); c[key].geometry.dispose(); c[key] = null; }
    if (buf.n) { const g = buf.geo(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.renderOrder = ord; m.matrixAutoUpdate = false; c[key] = m; scene.add(m); }
  }
  c.built = true;
}
const chunkDist = (k, x, z) => Math.hypot((k % NC + .5) * CS - x, ((k / NC | 0) + .5) * CS - z);
function updateChunks(x, z, far, budgetMs) {
  const t0 = performance.now(), list = [...dirty].map(k => [chunks[k].built && chunkDist(k, x, z) < 40 ? -1 : chunkDist(k, x, z), k]).sort((a, b) => a[0] - b[0]);
  for (const [d, k] of list) { if (d > far + 24) break; dirty.delete(k); buildChunk(k); if (performance.now() - t0 > budgetMs) break; }
  for (let k = 0; k < chunks.length; k++) { const c = chunks[k], vis = chunkDist(k, x, z) < far + 12; if (c.a) c.a.visible = vis; if (c.t) c.t.visible = vis; }
}

// ---- Entity material: vertex colours, lit by the cell the creature stands in
const ENT_V = `attribute vec3 color; varying vec3 vC,vN,vP; void main(){ vC=color; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const ENT_F = `precision highp float; varying vec3 vC,vN,vP; uniform float uS,uL,uHit,uGlow,uA; ${GLSL_LIGHT} void main(){ vec3 c=mix(vC,vec3(1.,.35,.3),uHit); vec3 l=shade(c,normalize(vN),uS,uL,1.,vP); l=mix(l,c,uGlow); gl_FragColor=vec4(fogged(l,vP),uA); }`;
function entMat(glow = 0, a = 1) {
  return new THREE.ShaderMaterial({ uniforms: Object.assign({ uS: { value: 1 }, uL: { value: 0 }, uHit: { value: 0 }, uGlow: { value: glow }, uA: { value: a } }, uni), vertexShader: ENT_V, fragmentShader: ENT_F, transparent: a < 1, depthWrite: a === 1 });
}
function tint(g, col) { const c = hex(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0] / 255; a[i * 3 + 1] = c[1] / 255; a[i * 3 + 2] = c[2] / 255; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function part(geo, col, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(tint(geo, col), mat); m.position.set(x, y, z); return m; }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, s = 10) => new THREE.SphereGeometry(r, s, s * .7 | 0);

// ---- Sky dome, sea of cloud
const skyU = { uTop: { value: new THREE.Vector3() }, uLow: { value: new THREE.Vector3() }, uSunD: { value: new THREE.Vector3() }, uDay: uni.uDay, uTime: uni.uTime, uAur: { value: 0 } };
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);} float fb(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.28+n2(p*4.3+7.)*.14+n2(p*8.7)*.08;}`;
const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false,
  vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uTop,uLow,uSunD; uniform float uDay,uTime,uAur; ${NOISE}
  void main(){ vec3 d=normalize(vD); float h=clamp(d.y,0.,1.); vec3 c=mix(uLow,uTop,1.-exp(-h*h*9.-h*1.1)); float s=dot(d,uSunD);
    c+=vec3(1.,.6,.35)*pow(max(s,0.),8.)*.28*(1.-abs(uSunD.y)); c=mix(c,vec3(1.,.95,.78),smoothstep(.9972,.9982,s)); c+=vec3(1.,.8,.5)*pow(max(s,0.),180.)*.5;
    float mn=dot(d,-uSunD); vec3 M=normalize(-uSunD+vec3(.045,.02,.0)); float cres=smoothstep(.9978,.9984,mn)*(1.-smoothstep(.9975,.9982,dot(d,M))); c=mix(c,vec3(.95,.93,1.),cres);
    float nt=1.-uDay; if(d.y>0.){ vec2 q=d.xz/(d.y+.25)*42.; vec2 g=floor(q); float st=step(.965,h2(g))*smoothstep(.32,.0,length(fract(q)-.5)); c+=st*nt*nt*(.6+.4*sin(uTime*2.+h2(g)*40.)); 
      vec2 p=d.xz/(d.y+.18); float cl=smoothstep(.5,.78,fb(p*1.1+uTime*.006)); c=mix(c,mix(vec3(.13,.15,.2),vec3(1.,1.,1.),uDay),cl*.6*smoothstep(.02,.25,d.y));
      float au=smoothstep(.45,.9,n2(vec2(p.x*1.6+uTime*.04,p.y*.4)))*smoothstep(.05,.3,d.y); c+=au*uAur*nt*mix(vec3(.1,.8,.65),vec3(.9,.3,.6),n2(p*.7)); }
    gl_FragColor=vec4(c,1.); }` }));
dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: Object.assign({ uLow: skyU.uLow, uWater: { value: 0 } }, uni),
  vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `precision highp float; varying vec3 vP; uniform vec3 uLow,uSkyCol,uEye; uniform float uTime,uWater; ${NOISE}
  void main(){ if(uWater>.5&&vP.x>0.&&vP.z>0.&&vP.x<224.&&vP.z<224.) discard; float n=fb(vP.xz*.035+uTime*.012)+.25*fb(vP.xz*.1-uTime*.02); vec3 c=mix(vec3(.62,.66,.72),vec3(1.,.99,.97),smoothstep(.35,.85,n)); if(uWater>.5) c=mix(vec3(.2,.42,.53),vec3(.36,.58,.68),smoothstep(.5,1.,n)); c*=uSkyCol*.95+.03; float d=distance(vP.xz,uEye.xz); gl_FragColor=vec4(mix(c,uLow,smoothstep(60.,330.,d)),1.); }` }));
sea.position.y = 3; scene.add(sea);
