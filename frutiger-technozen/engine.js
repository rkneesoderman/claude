// AeroZen — a small progressive SDF path tracer for a Frutiger Aero × Technozen scene.
// WebGL2. One sample per pixel per frame, accumulated in a float buffer until it settles.
// Features: soft sun shadows (cone-sampled), cosine-sampled sky GI, glossy clear-coat
// plastics with analytic highlights, refractive water with waves, thin-film iridescent
// bubbles, emissive trim, depth of field, subpixel AA, firefly clamp, bloom, ACES tonemap.
(function () {
  const VERT = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  const TRACE = `#version 300 es
  precision highp float;
  precision highp int;
  uniform vec2 uRes; uniform vec3 uCamPos, uCamTgt; uniform int uFrame; uniform sampler2D uPrev; uniform float uTime; uniform int uMaxBounce; uniform int uLite;
  out vec4 outColor;

  // ---------- rng ----------
  uint seed;
  uint hash(uint x){ x^=x>>16; x*=0x7feb352dU; x^=x>>15; x*=0x846ca68bU; x^=x>>16; return x; }
  float rnd(){ seed = hash(seed); return float(seed) * (1.0/4294967296.0); }
  vec3 sphereDir(){ float z = rnd()*2.-1.; float a = rnd()*6.2831853; float r = sqrt(1.-z*z); return vec3(r*cos(a), r*sin(a), z); }
  vec3 cosineDir(vec3 n){ return normalize(n + sphereDir()); }

  // ---------- sdf ----------
  float sdSphere(vec3 p, float r){ return length(p)-r; }
  float sdBox(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
  float sdRBox(vec3 p, vec3 b, float r){ return sdBox(p,b-r)-r; }
  float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
  float sdCylY(vec3 p, float r, float h, float rr){ vec2 d = vec2(length(p.xz)-r+rr, abs(p.y)-h+rr); return min(max(d.x,d.y),0.)+length(max(d,0.))-rr; }
  float sdEll(vec3 p, vec3 r){ float k0=length(p/r); float k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
  float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
  vec2 U(vec2 a, vec2 b){ return a.x<b.x ? a : b; }

  // ---------- materials ids ----------
  #define M_FLOOR 1.
  #define M_PLAT 2.
  #define M_GLOW 3.
  #define M_JACKET 4.
  #define M_PANTS 5.
  #define M_SKIN 6.
  #define M_HAIR 7.
  #define M_EYE 8.
  #define M_PHONES 9.
  #define M_WALL 10.
  #define M_LEAF 11.
  #define M_TRUNK 12.
  #define M_HILL 13.
  #define M_WATER 14.
  #define M_BUBBLE 15.
  #define M_STONE 16.
  #define M_SHOE 17.

  #define M_GREEN 18.
  #define M_GLASS 19.
  #define M_MURAL 20.
  #define M_LAMP 21.
  #define M_CHROME 22.
  #define M_CASE 23.
  #define M_CEIL 24.
  #define M_GRASS 25.

  // Room: x in [-4,4.2], floor y=0, ceiling y=3.2, lime back wall at z=-4.
  // Glass partition at x=-4 with a leafy mural room behind it; right side opens to a sunny lawn.
  const float WATER_Y = -100.;
  const vec3 POOL_C = vec3(0., -100., 0.);
  const vec3 POOL_H = vec3(0.);
  const vec3 SUN = normalize(vec3(0.78, 0.42, 0.22));
  const vec3 SUN_E = vec3(2.6, 2.45, 2.2);
  bool gShadow = false;

  float sdStones(vec3 p){ return 1e5; }

  vec2 person(vec3 p){
    // standing on platform top (y=0.16), facing +z, Mii-like proportions
    vec3 q = p - vec3(0., 0.16, 0.);
    // legs + hips
    float legs = min(sdCap(q, vec3(-.11,.12,0.), vec3(-.10,.66,0.), .085), sdCap(q, vec3(.11,.12,0.), vec3(.10,.66,0.), .085));
    legs = smin(legs, sdRBox(q - vec3(0.,.70,0.), vec3(.17,.08,.11), .07), .05);
    vec2 r = vec2(legs, M_PANTS);
    // shoes
    float sh = min(sdRBox(q - vec3(-.11,.05,.04), vec3(.075,.05,.13), .045), sdRBox(q - vec3(.11,.05,.04), vec3(.075,.05,.13), .045));
    r = U(r, vec2(sh, M_SHOE));
    // torso
    float torso = sdRBox(q - vec3(0.,.96,0.), vec3(.19,.22,.12), .1);
    torso = smin(torso, sdCap(q, vec3(-.17,1.12,0.), vec3(.17,1.12,0.), .1), .06);
    // arms: left relaxed, right waving
    float armL = sdCap(q, vec3(-.25,1.12,0.), vec3(-.33,.86,.04), .062);
    armL = min(armL, sdCap(q, vec3(-.33,.86,.04), vec3(-.34,.64,.08), .056));
    float armR = sdCap(q, vec3(.25,1.12,0.), vec3(.44,.95,.08), .062);
    armR = min(armR, sdCap(q, vec3(.44,.95,.08), vec3(.52,1.22,.14), .056));
    torso = smin(torso, min(armL, armR), .04);
    r = U(r, vec2(torso, M_JACKET));
    // hands, neck, head
    float skin = min(sdSphere(q - vec3(-.34,.58,.09), .07), sdSphere(q - vec3(.53,1.29,.15), .07));
    skin = min(skin, sdCap(q, vec3(0.,1.16,0.), vec3(0.,1.3,0.), .065));
    vec3 hq = q - vec3(0., 1.48, 0.02);
    float head = sdEll(hq, vec3(.25,.27,.245));
    skin = min(skin, head);
    r = U(r, vec2(skin, M_SKIN));
    // hair cap: top/back of a slightly larger sphere
    float hair = max(sdEll(hq - vec3(0.,.035,-.02), vec3(.262,.272,.26)), (.02 - (hq.y - .55*hq.z)) * .8);
    r = U(r, vec2(hair, M_HAIR));
    // eyes
    float eyes = min(sdEll(hq - vec3(-.085,.0,.225), vec3(.028,.045,.025)), sdEll(hq - vec3(.085,.0,.225), vec3(.028,.045,.025)));
    r = U(r, vec2(eyes, M_EYE));
    // headphones: band + cups
    float band = max(length(vec2(length(hq.xy - vec2(0.,.0)) - .29, hq.z + .01)) - .024, -hq.y - .02);
    vec3 cq = vec3(abs(hq.x) - .27, hq.y + .01, hq.z);
    vec2 cd = abs(vec2(length(cq.yz), cq.x)) - vec2(.095, .045);
    float cup = min(max(cd.x, cd.y), 0.) + length(max(cd, 0.)) - .02;
    r = U(r, vec2(min(band, cup), M_PHONES));
    return r;
  }

  vec2 map(vec3 p){
    vec2 r = vec2(p.y, M_FLOOR);
    // ceiling slab with recessed round lights on a grid
    float ceil = sdBox(p - vec3(-1.6, 3.45, 2.), vec3(5.8, .25, 6.8));
    vec3 lq = p - vec3(0., 3.2, 0.);
    lq.x -= clamp(round(lq.x / 2.4), -2., 1.) * 2.4;
    lq.z -= clamp(round((lq.z + .5) / 2.6), -1., 3.) * 2.6 - .5;
    float lamp = sdCylY(lq, .2, .03, .01);
    ceil = max(ceil, -sdCylY(lq, .23, .06, .01));
    r = U(r, vec2(ceil, M_CEIL));
    r = U(r, vec2(lamp, M_LAMP));
    // lime back wall with three white backlit display cases set into it
    float wall = sdBox(p - vec3(-1.6, 1.6, -4.25), vec3(5.8, 1.6, .25));
    vec3 cq = p - vec3(-2.3, 1.25, -4.);
    cq.x -= clamp(round(cq.x / 1.0), -1., 1.) * 1.0;
    float caseFrame = sdRBox(cq, vec3(.44, .95, .12), .04);
    float caseHole = sdBox(cq - vec3(0., 0., .1), vec3(.36, .86, .12));
    wall = max(wall, -sdBox(p - vec3(-2.3, 1.25, -4.), vec3(1.47, .98, .3)));
    r = U(r, vec2(wall, M_GREEN));
    r = U(r, vec2(max(caseFrame, -caseHole), M_WALL));
    r = U(r, vec2(sdBox(cq - vec3(0., 0., -.005), vec3(.36, .86, .012)), M_CASE));
    // cove light strip along the top of the green wall
    r = U(r, vec2(sdRBox(p - vec3(-1.6, 3.1, -3.95), vec3(5.6, .025, .05), .02), M_LAMP));
    // glass partition + chrome mullions, mural room behind it
    float pane = abs(p.x + 4.) - .012;
    pane = max(pane, max(p.y - 3.2, -p.y));
    if(!gShadow) r = U(r, vec2(pane, M_GLASS));
    vec3 mq = p - vec3(-4., 1.6, 0.);
    mq.z -= clamp(round((mq.z + 1.) / 3.), -1., 2.) * 3. - 1.;
    r = U(r, vec2(sdBox(mq, vec3(.03, 1.6, .03)), M_CHROME));
    r = U(r, vec2(sdBox(p - vec3(-7.6, 1.6, 2.), vec3(.2, 1.6, 6.8)), M_MURAL));
    r = U(r, vec2(sdBox(p - vec3(-1.6, 1.6, 8.9), vec3(6., 1.6, .2)), M_WALL));
    // lawn outside on the right, rolling hills beyond
    r = U(r, vec2(max(p.y + .02, 4.2 - p.x), M_GRASS));
    float hill = min(sdSphere(p - vec3(70., -60., -10.), 64.), sdSphere(p - vec3(60., -50., 40.), 53.));
    r = U(r, vec2(hill, M_HILL));
    // white lounge pod and round counter
    r = U(r, vec2(sdRBox(p - vec3(2.6, .3, 1.4), vec3(.55, .3, .45), .25), M_PLAT));
    r = U(r, vec2(sdRBox(p - vec3(2.6, .62, 1.02), vec3(.55, .3, .08), .08), M_PLAT));
    r = U(r, vec2(sdCylY(p - vec3(1.7, .5, -2.6), .5, .5, .12), M_PLAT));
    // chrome plant stand with a glossy bushy plant
    vec3 tp = p - vec3(3.1, 0., -3.2);
    r = U(r, vec2(min(sdCap(tp, vec3(0.), vec3(0., 1.35, 0.), .035), sdCylY(tp - vec3(0., .02, 0.), .28, .02, .01)), M_CHROME));
    r = U(r, vec2(sdCylY(tp - vec3(0., 1.45, 0.), .17, .12, .04), M_WALL));
    float leaf = sdSphere(tp - vec3(0., 1.85, 0.), .34);
    leaf = smin(leaf, sdSphere(tp - vec3(.25, 1.75, .1), .24), .15);
    leaf = smin(leaf, sdSphere(tp - vec3(-.22, 1.95, -.05), .22), .15);
    leaf = smin(leaf, sdSphere(tp - vec3(.05, 2.18, .05), .2), .15);
    r = U(r, vec2(leaf, M_LEAF));
    // person on a glossy plinth with a glowing ring
    r = U(r, vec2(sdCylY(p - vec3(0., .07, 0.), 1.05, .09, .06), M_PLAT));
    r = U(r, vec2(length(vec2(length(p.xz) - 1.0, p.y - .1)) - .022, M_GLOW));
    float bp = length(p - vec3(0.15, 1.0, 0.)) - 1.15;
    if(bp < .1) r = U(r, person(p)); else r = U(r, vec2(bp, 0.));
    // a few floating bubbles
    if(!gShadow && p.y > .3 && p.y < 3.1 && p.x > -2. && p.x < 2.7 && p.z > -1.6 && p.z < 1.6){
      const vec4 B[6] = vec4[6](vec4(.78,1.62,.42,.12), vec4(-.62,1.95,.25,.18), vec4(1.25,2.35,-.55,.26),
                                vec4(-1.35,1.05,.85,.10), vec4(.95,.55,1.05,.08), vec4(.3,2.55,.65,.15));
      for(int i=0;i<6;i++){ float d = abs(length(p - B[i].xyz) - B[i].w) - .002; r = U(r, vec2(d, M_BUBBLE)); }
    }
    return r;
  }

  vec3 calcNormal(vec3 p){
    const vec2 k = vec2(1,-1); const float h = .0007;
    return normalize(k.xyy*map(p+k.xyy*h).x + k.yyx*map(p+k.yyx*h).x + k.yxy*map(p+k.yxy*h).x + k.xxx*map(p+k.xxx*h).x);
  }

  float march(vec3 ro, vec3 rd, out float mat, float tmax){
    float t = 0.;
    for(int i=0;i<160;i++){
      vec2 h = map(ro + rd*t);
      float d = abs(h.x);
      if(d < .0005*(1.+t)){ mat = h.y; return t; }
      t += d*(t < 1. ? .92 : 1.);
      if(t > tmax) break;
    }
    mat = -1.; return -1.;
  }

  float shadow(vec3 ro, vec3 rd){
    gShadow = true; float m; float t = march(ro, rd, m, 18.); gShadow = false;
    return t < 0. ? 1. : 0.;
  }
  float shadowT(vec3 ro, vec3 rd, float tmax){
    gShadow = true; float m; float t = march(ro, rd, m, tmax); gShadow = false;
    return t < 0. ? 1. : 0.;
  }

  // ---------- sky ----------
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }
  vec3 sky(vec3 rd, bool sunDisk, bool clouds){
    float y = rd.y;
    vec3 top = vec3(.04,.26,.90), hor = vec3(.50,.78,1.0);
    vec3 c = mix(hor, top, pow(clamp(y,0.,1.), .55));
    if(y < 0.) c = mix(hor, vec3(.55,.72,.62), clamp(-y*4.,0.,1.));
    // soft cumulus
    if(clouds && y > 0.){
      vec2 uv = rd.xz / (y + .12) * 1.4;
      float cl = smoothstep(.52, .85, fbm(uv + vec2(3.,1.)));
      float sh = fbm(uv + SUN.xz*.15 + vec2(3.,1.));
      vec3 cc = mix(vec3(1.), vec3(.78,.86,.96), smoothstep(.5,.9,sh));
      c = mix(c, cc*1.15, cl * smoothstep(0., .25, y));
    }
    float s = max(dot(rd, SUN), 0.);
    c += vec3(1.,.95,.8) * (pow(s, 8.)*.25 + pow(s, 64.)*.4);
    if(sunDisk && s > .9994) c += vec3(60.,55.,45.);
    return c * .9;
  }

  // ---------- material evaluation ----------
  struct Mat { vec3 alb; float rough; float f0; vec3 emit; int type; };

  Mat getMat(float id, vec3 p, inout vec3 n){
    Mat m = Mat(vec3(.8), .5, .04, vec3(0.), 0);
    if(id == M_FLOOR){
      vec2 g = abs(fract(p.xz*.8) - .5);
      float line = smoothstep(.492, .498, max(g.x, g.y));
      m.alb = mix(vec3(.86,.87,.85), vec3(.70,.74,.72), line); m.rough = mix(.015, .2, line); m.f0 = .06;
    }
    else if(id == M_GREEN){ m.alb = vec3(.42,.80,.04); m.rough = .04; m.f0 = .06; m.emit = vec3(.20,.42,.0)*.55; }
    else if(id == M_CASE){
      vec2 cell = vec2(p.x*7., p.y*4.);
      float shelf = smoothstep(.06,.0, abs(fract(p.y*2.2)-.5)-.44);
      float h = fract(sin(dot(floor(cell), vec2(12.9898,78.233)))*43758.5);
      vec3 prod = .5 + .5*cos(6.2831*(h + vec3(0.,.33,.67)));
      float has = step(.35, fract(p.y*2.2)) * step(.2, fract(cell.x)) * step(fract(cell.x), .8);
      m.alb = vec3(.9); m.rough = .05;
      m.emit = mix(vec3(.75,.9,1.0), prod*.95, has) + shelf*vec3(.6);
    }
    else if(id == M_GLASS){ m.type = 3; }
    else if(id == M_MURAL){
      float leaves = fbm(p.zy*1.3 + 4.);
      float stripe = step(.5, fract((p.y + p.z)*2.2));
      vec3 c = mix(vec3(.20,.55,.05), vec3(.75,.95,.25), smoothstep(.35,.75,leaves));
      c = mix(c, c*1.25 + .05, stripe*.35);
      m.alb = c; m.rough = .3; m.emit = c*.25;
    }
    else if(id == M_LAMP){ m.alb = vec3(1.); m.emit = vec3(5.5,5.6,5.2); }
    else if(id == M_CHROME){ m.alb = vec3(.75); m.rough = .03; m.f0 = .9; }
    else if(id == M_CEIL){ m.alb = vec3(.92,.93,.93); m.rough = .6; m.f0 = .03; }
    else if(id == M_GRASS){ float v = vnoise(p.xz*3.); m.alb = mix(vec3(.18,.55,.06), vec3(.35,.72,.12), v); m.rough = .7; m.f0 = .02; }
    else if(id == M_PLAT){ m.alb = vec3(.93,.95,.97); m.rough = .04; m.f0 = .07; }
    else if(id == M_GLOW){ m.alb = vec3(.5,.9,1.); m.emit = vec3(.25,.95,1.25)*2.2; m.rough = .1; }
    else if(id == M_JACKET){
      vec3 q = p - vec3(0.,.16,0.);
      float stripe = 1. - smoothstep(.018,.024, abs(q.y - .92));
      m.alb = mix(vec3(.94,.96,.98), vec3(.05,.62,.85), stripe); m.rough = .05; m.f0 = .08;
    }
    else if(id == M_PANTS){ m.alb = vec3(.20,.30,.42); m.rough = .25; m.f0 = .05; }
    else if(id == M_SKIN){ m.alb = vec3(.95,.74,.60); m.rough = .22; m.f0 = .035; }
    else if(id == M_HAIR){ m.alb = vec3(.16,.09,.05); m.rough = .08; m.f0 = .06; }
    else if(id == M_EYE){ m.alb = vec3(.02); m.rough = .02; m.f0 = .08; }
    else if(id == M_PHONES){ m.alb = vec3(.15,.75,.92); m.rough = .03; m.f0 = .09; }
    else if(id == M_SHOE){ m.alb = vec3(.95); m.rough = .08; m.f0 = .06; }
    else if(id == M_WALL){
      m.alb = vec3(.95,.95,.93); m.rough = .35; m.f0 = .04;
      // shoji-like horizontal grooves
      float gr = smoothstep(.46,.5, abs(fract(p.y*2.5)-.5));
      m.alb *= 1. - .1*gr;
    }
    else if(id == M_LEAF){ m.alb = vec3(.16,.62,.10); m.rough = .06; m.f0 = .07; }
    else if(id == M_TRUNK){ m.alb = vec3(.35,.22,.13); m.rough = .5; }
    else if(id == M_HILL){
      float v = vnoise(p.xz*.08);
      m.alb = mix(vec3(.22,.62,.10), vec3(.40,.75,.15), v); m.rough = .6;
    }
    else if(id == M_STONE){ m.alb = vec3(.86,.88,.86); m.rough = .18; m.f0 = .05; }
    else if(id == M_BUBBLE){ m.type = 1; }
    else if(id == M_WATER){
      if(sdStones(p) < .01){ m.alb = vec3(.75,.85,.85); m.rough = .3; }
      else if(p.y < WATER_Y - .012){
        vec2 g = abs(fract(p.xz*2.) - .5);
        float line = smoothstep(.46,.49, max(g.x,g.y));
        m.alb = mix(vec3(.10,.55,.78), vec3(.70,.90,.96), line); m.rough = .4;
      } else {
        m.type = 2;
        float t = uTime*.0;
        vec2 xz = p.xz;
        float dx = .03*cos(xz.x*3.1 + xz.y*1.3) + .02*cos(xz.x*7.3 - xz.y*4.1) + .012*cos(xz.x*13. + xz.y*11.);
        float dz = .03*cos(xz.y*2.7 - xz.x*.9) + .02*cos(xz.y*6.1 + xz.x*5.3) + .012*cos(xz.y*15. - xz.x*9.);
        n = normalize(n + vec3(dx, 0., dz));
      }
    }
    return m;
  }

  vec3 iridescence(float c){
    float th = 1.6 + .9*c;
    return .55 + .45*cos(6.2831*(th*c + vec3(0., .33, .67)));
  }

  vec3 trace(vec3 ro, vec3 rd){
    vec3 L = vec3(0.), T = vec3(1.);
    bool primary = true, glossy = true;
    int b = 0;
    for(int it=0; it<14; it++){
      if(b >= uMaxBounce) break;
      float mid; float t = march(ro, rd, mid, 220.);
      if(t < 0.){ L += T * sky(rd, primary, glossy && uLite == 0); break; }
      vec3 p = ro + rd*t;
      vec3 n = calcNormal(p);
      Mat m = getMat(mid, p, n);
      if(mid != M_LAMP || glossy) L += T * m.emit;

      if(m.type == 3){ // thin architectural glass: fresnel reflect, else pass through with a faint green tint
        float c = abs(dot(n, rd));
        float F = .04 + .96*pow(1.-c, 5.);
        vec3 nn = dot(n, rd) < 0. ? n : -n;
        if(rnd() < F + .04){ rd = reflect(rd, nn); } else { T *= vec3(.88,.97,.90); }
        ro = p + rd*.03; continue;
      }
      if(m.type == 1){ // thin soap bubble: reflect with fresnel, else pass straight through
        float c = abs(dot(n, rd));
        float F = .05 + .95*pow(1.-c, 5.);
        vec3 film = iridescence(c);
        vec3 nn = dot(n, rd) < 0. ? n : -n;
        // analytic sun glint on the film
        vec3 h = normalize(SUN - rd);
        if(uLite == 0) L += T * film * SUN_E * pow(max(dot(nn,h),0.), 900.) * 30. * shadow(p + nn*.003, SUN);
        if(rnd() < F*1.6){ rd = reflect(rd, nn); T *= film; }
        else { T *= mix(vec3(1.), film, .12); }
        ro = p + rd*.004; continue;
      }
      if(m.type == 2){ // water interface
        bool entering = dot(rd, n) < 0.;
        vec3 nn = entering ? n : -n;
        float eta = entering ? 1./1.33 : 1.33;
        float c = -dot(rd, nn);
        float F = .02 + .98*pow(1.-c, 5.);
        vec3 rr = refract(rd, nn, eta);
        if(dot(rr,rr) == 0. || rnd() < F){ rd = reflect(rd, nn); }
        else { rd = rr; }
        if(entering && dot(rd, nn) < 0.) T *= vec3(.62,.90,.95);
        ro = p + rd*.004; continue;
      }

      // opaque clear-coated material
      if(dot(n, rd) > 0.) n = -n;
      float c = max(-dot(rd, n), 0.);
      float F = m.f0 + (1.-m.f0)*pow(1.-c, 5.);
      bool underwater = p.y < WATER_Y - .005 && abs(p.x - POOL_C.x) < POOL_H.x && abs(p.z - POOL_C.z) < POOL_H.z;
      vec3 sunTint = underwater ? vec3(.78,.95,.97) : vec3(1.);
      // sun cone sample for soft shadows
      vec3 sd = normalize(SUN + sphereDir()*.025);
      float ndl = dot(n, sd);
      float vis = ndl > 0. ? shadow(p + n*.002, sd) : 0.;
      // analytic glossy highlight (normalised Blinn-Phong) — the Aero "wet plastic" glint
      float shin = 2./max(m.rough*m.rough, .0004);
      vec3 hv = normalize(sd - rd);
      float spec = (shin + 8.)/(8.*3.14159) * pow(max(dot(n,hv),0.), shin) * F;
      L += T * sunTint * SUN_E * vis * max(ndl,0.) * (spec + (1.-F) * m.alb / 3.14159);
      // soft ceiling panel light (stands in for the recessed lamps): one area sample per bounce
      if(p.y < 3.1 && p.x < 4.2 && p.x > -4. && uLite == 0){
        vec3 q = vec3(mix(-3.9, 4.1, rnd()), 3.12, mix(-3.9, 8.6, rnd()));
        vec3 dl = q - p; float d2 = max(dot(dl, dl), .25); float dlen = sqrt(d2); dl /= dlen;
        float cp = dot(n, dl), cl = dl.y;
        if(cp > 0. && cl > 0.){
          float area = 8.0 * 12.5;
          float vis2 = shadowT(p + n*.002, dl, dlen - .05);
          L += T * (1.-F) * m.alb / 3.14159 * vec3(1.0,1.0,.96) * .55 * area * cp * cl / d2 * vis2;
        }
      }

      if(rnd() < F + .08*(1.-m.rough)){ // specular bounce (glossy)
        vec3 r = reflect(rd, n);
        rd = normalize(r + sphereDir()*m.rough*.6);
        if(dot(rd, n) < 0.) rd = r;
        glossy = glossy && m.rough < .12;
      } else {
        T *= m.alb;
        rd = cosineDir(n);
        glossy = false;
      }
      ro = p + n*.002;
      primary = false; b++;
      if(max(T.r, max(T.g, T.b)) < .02) break;
    }
    return L;
  }

  void main(){
    ivec2 px = ivec2(gl_FragCoord.xy);
    seed = hash(uint(px.x) * 1973u + uint(px.y) * 9277u + uint(uFrame) * 26699u) | 1u;
    vec2 jit = vec2(rnd(), rnd()) - .5;
    vec2 uv = (gl_FragCoord.xy + jit - .5*uRes) / uRes.y;
    vec3 fw = normalize(uCamTgt - uCamPos);
    vec3 rt = normalize(cross(fw, vec3(0,1,0)));
    vec3 up = cross(rt, fw);
    vec3 rd = normalize(fw*1.75 + uv.x*rt + uv.y*up);
    // thin-lens depth of field focused on the target
    float focus = length(uCamTgt - uCamPos);
    vec3 fp = uCamPos + rd * focus / dot(rd, fw);
    float a = rnd()*6.2831853, rr = uLite == 1 ? 0. : sqrt(rnd()) * .028;
    vec3 ro = uCamPos + (rt*cos(a) + up*sin(a)) * rr;
    rd = normalize(fp - ro);

    vec3 col = trace(ro, rd);
    float lum = dot(col, vec3(.2126,.7152,.0722));
    if(lum > 6.) col *= 6./lum; // firefly clamp
    vec4 prev = texelFetch(uPrev, px, 0);
    outColor = uFrame == 0 ? vec4(col, 1.) : vec4(mix(prev.rgb, col, 1./float(uFrame+1)), 1.);
  }`;

  const DISPLAY = `#version 300 es
  precision highp float;
  uniform sampler2D uAcc; uniform vec2 uRes; uniform vec2 uOut;
  out vec4 outColor;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
  vec3 tf(ivec2 p){ return texelFetch(uAcc, clamp(p, ivec2(0), ivec2(uRes) - 1), 0).rgb; }
  vec3 fetch(vec2 uv){ vec2 x = uv*uRes - .5; ivec2 i = ivec2(floor(x)); vec2 f = fract(x);
    return mix(mix(tf(i), tf(i+ivec2(1,0)), f.x), mix(tf(i+ivec2(0,1)), tf(i+ivec2(1,1)), f.x), f.y); }
  void main(){
    vec2 uv = gl_FragCoord.xy / uOut;
    vec3 c = fetch(uv);
    // bloom: golden-angle spiral of bright taps
    vec3 bl = vec3(0.); float wsum = 0.;
    for(int i=0;i<16;i++){
      float fi = float(i);
      float r = sqrt((fi+.5)/16.) * .045;
      float a = fi * 2.39996;
      vec2 o = vec2(cos(a), sin(a)) * r * vec2(uRes.y/uRes.x, 1.);
      vec3 s = tf(ivec2((uv + o)*uRes));
      float w = 1. - r/.05;
      bl += max(s - 1.1, 0.) * w; wsum += w;
    }
    c += bl / wsum * 1.4;
    c *= .82;
    c = aces(c);
    // a touch of Aero: lift shadows toward cyan, gentle saturation
    float l = dot(c, vec3(.2126,.7152,.0722));
    c = mix(vec3(l), c, 1.18);
    c += vec3(0., .012, .025) * (1. - l);
    vec2 q = uv - .5;
    c *= 1. - dot(q, q) * .35;
    c = pow(c, vec3(1./2.2));
    outColor = vec4(c, 1.);
  }`;

  function compile(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  function mount(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float is not available');
    const trace = compile(gl, VERT, TRACE);
    const display = compile(gl, VERT, DISPLAY);
    const vao = gl.createVertexArray();
    const maxSamples = opts.maxSamples || 512;
    const scale = opts.scale || Math.min(window.devicePixelRatio || 1, 1.25);
    const previewScale = opts.previewScale || 0.34;   // resolution while the camera moves
    const budgetMs = opts.budgetMs || 22;              // target time per animation frame
    let W = 0, H = 0, raf = 0, dead = false, lastInput = -1e9, bands = opts.bands || 2, lastT = 0, slow = 0;
    const cam = { yaw: 0.3, pitch: 0.05, dist: 6.6, tgt: [0.3, 1.2, -1.0] };
    if (opts.camera) Object.assign(cam, opts.camera);

    function target(w, h) {
      const t = { w, h, tex: [], fbo: [], cur: 0, frame: 0, band: 0, bands: 1 };
      for (let i = 0; i < 2; i++) {
        const x = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, x);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
        t.tex.push(x); t.fbo.push(f);
      }
      return t;
    }
    function free(t) { if (!t) return; t.tex.forEach((x) => gl.deleteTexture(x)); t.fbo.forEach((f) => gl.deleteFramebuffer(f)); }
    let full = null, prev = null, shown = null;

    function alloc() {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (w === W && h === H) return;
      W = w; H = h; canvas.width = W; canvas.height = H;
      free(full); free(prev);
      full = target(W, H);
      prev = target(Math.max(1, Math.round(W * previewScale)), Math.max(1, Math.round(H * previewScale)));
      shown = null; full.frame = 0; prev.frame = 0;
    }

    function camPos() {
      const cp = Math.cos(cam.pitch);
      return [cam.tgt[0] + Math.sin(cam.yaw) * cp * cam.dist, cam.tgt[1] + Math.sin(cam.pitch) * cam.dist, cam.tgt[2] + Math.cos(cam.yaw) * cp * cam.dist];
    }

    // Render one band of one sample pass into target t. Returns true when the pass completed.
    function pass(t, lite) {
      const src = t.cur, dst = 1 - t.cur;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo[dst]);
      gl.viewport(0, 0, t.w, t.h);
      const y0 = Math.floor(t.h * t.band / t.bands), y1 = Math.floor(t.h * (t.band + 1) / t.bands);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, t.w, y1 - y0);
      gl.useProgram(trace.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex[src]);
      gl.uniform1i(trace.u.uPrev, 0);
      gl.uniform2f(trace.u.uRes, t.w, t.h);
      gl.uniform3fv(trace.u.uCamPos, camPos());
      gl.uniform3fv(trace.u.uCamTgt, cam.tgt);
      gl.uniform1i(trace.u.uFrame, t.frame);
      gl.uniform1i(trace.u.uMaxBounce, lite ? 3 : 6);
      gl.uniform1i(trace.u.uLite, lite ? 1 : 0);
      gl.uniform1f(trace.u.uTime, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      t.band++;
      if (t.band < t.bands) return false;
      t.band = 0; t.cur = dst; t.frame++;
      return true;
    }

    function present(t) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(display.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex[t.cur]);
      gl.uniform1i(display.u.uAcc, 0);
      gl.uniform2f(display.u.uRes, t.w, t.h);
      gl.uniform2f(display.u.uOut, W, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      shown = t;
    }

    function step(now) {
      if (dead) return;
      now = now || performance.now();
      alloc();
      gl.bindVertexArray(vao);
      const moving = now - lastInput < 180;
      if (moving || (full.frame === 0 && prev.frame < 2)) {
        // fast low-res preview: whole frame at once, few bounces, no DOF/clouds
        if (prev.frame < 64) { prev.bands = 1; pass(prev, true); present(prev); }
        if (moving) { full.frame = 0; full.band = 0; }
      } else if (full.frame < maxSamples) {
        // adapt how many bands one pass is split into, so each animation frame stays within budget
        const dt = now - lastT;
        if (full.band === 0 && lastT) {
          if (dt > budgetMs * 1.6) slow++; else slow = 0;
          if (slow >= 2 && bands < 32) { bands *= 2; slow = 0; }
          else if (dt < budgetMs * 0.5 && bands > 1) bands /= 2;
          full.bands = bands;
        }
        if (pass(full, false)) {
          present(full);
          if (opts.onProgress) opts.onProgress(full.frame, maxSamples);
        } else if (shown !== full && prev.frame < 64) { pass(prev, true); present(prev); }
      }
      lastT = now;
      if (!opts.manual) raf = requestAnimationFrame(step);
    }

    function touched() { lastInput = performance.now(); prev.frame = 0; full.frame = 0; full.band = 0; if (opts.onProgress) opts.onProgress(0, maxSamples); }
    let drag = null;
    const down = (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (!drag) return;
      cam.yaw -= (e.clientX - drag.x) * 0.006;
      cam.pitch = Math.min(1.2, Math.max(-0.05, cam.pitch + (e.clientY - drag.y) * 0.005));
      drag = { x: e.clientX, y: e.clientY }; touched();
    };
    const up = () => { drag = null; };
    const wheel = (e) => { e.preventDefault(); cam.dist = Math.min(14, Math.max(2, cam.dist * Math.exp(e.deltaY * 0.001))); touched(); };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });

    alloc();
    if (!opts.manual) raf = requestAnimationFrame(step);
    return {
      step,
      get samples() { return full.frame; },
      get bands() { return bands; },
      destroy() {
        dead = true; cancelAnimationFrame(raf);
        canvas.removeEventListener('pointerdown', down);
        canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up);
        canvas.removeEventListener('pointercancel', up);
        canvas.removeEventListener('wheel', wheel);
        free(full); free(prev);
      },
    };
  }

  window.AeroZen = { mount };
})();
