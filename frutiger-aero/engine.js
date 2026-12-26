// Aero: a deterministic real-time ray tracer for one glossy Frutiger Aero scene (WebGL2).
// The room is intersected analytically; only the figure and two props are ray-marched, and only
// inside their bounding spheres. Shading has no random light sampling, so the first frame is
// already clean. Extra frames only refine edges and lens blur, then drawing stops.
(function () {
  const VERT = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  const SCENE = `#version 300 es
  precision highp float;
  uniform vec2 uRes, uJit, uLens; uniform vec3 uCam, uTgt, uTint; uniform float uBlend, uAperture; uniform sampler2D uPrev;
  out vec4 outColor;

  //@CONST
  const vec3 HEAD = vec3(0., 1.74, 0.); const float HR = .47;

  float sat(float x){ return clamp(x, 0., 1.); }
  float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
  float h21(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*97.); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return .5*vn(p)+.27*vn(p*2.1+7.)+.15*vn(p*4.3+3.)+.08*vn(p*8.7); }
  float smax(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }

  // ---------- geometry ----------
  float body(vec3 p){                       // round cone with a softly flattened base
    const float r1=.80, r2=.50, h=.42;
    vec2 q = vec2(length(p.xz), p.y-.47);
    float b=(r1-r2)/h, a=sqrt(1.-b*b), k=dot(q, vec2(-b,a)), d;
    if(k<0.) d=length(q)-r1; else if(k>a*h) d=length(q-vec2(0.,h))-r2; else d=dot(q, vec2(a,b))-r1;
    return smax(d, .02-p.y, .30);
  }
  vec3 bodyN(vec3 p){ const vec2 e=vec2(.0012,-.0012);
    return normalize(e.xyy*body(p+e.xyy)+e.yyx*body(p+e.yyx)+e.yxy*body(p+e.yxy)+e.xxx*body(p+e.xxx)); }
  vec2 sph(vec3 ro, vec3 rd, vec3 c, float r){ vec3 o=ro-c; float b=dot(o,rd), h=b*b-dot(o,o)+r*r;
    if(h<0.) return vec2(1e5,-1e5); h=sqrt(h); return vec2(-b-h,-b+h); }

  // ---------- furniture: x distance, y material (1 white, 2 chrome, 3 leaf, 4 lime) ----------
  vec2 plantTable(vec3 q){
    vec2 r=vec2(1e5,1.);
    vec2 c=abs(vec2(length(q.xz),q.y-.92))-vec2(.62,.02); r.x=min(max(c.x,c.y),0.)+length(max(c,0.))-.025;
    float leg=max(length(q.xz)-.05, abs(q.y-.45)-.47); leg=min(leg, max(length(q.xz)-.3, abs(q.y-.02)-.02));
    if(leg<r.x) r=vec2(leg,2.);
    vec3 v=q-vec3(0.,1.17,0.); float pot=max(length(v.xz)-.15-.05*v.y, abs(v.y)-.22)*.95;
    if(pot<r.x) r=vec2(pot,1.);
    for(int i=0;i<2;i++){                    // arching blades, repeated around the stem
      float fi=float(i), n=7.-fi*2., an=atan(v.z,v.x)+fi*.5, s=6.28318/n; an=mod(an+s*.5,s)-s*.5;
      float rad=length(v.xz); vec3 l=vec3(rad*cos(an), v.y-.2, rad*sin(an));
      float reach=.52-fi*.14, tall=.46+fi*.22, x=sat(l.x/reach);
      float y=tall*(1.-(1.-x)*(1.-x))-.22*x*x*x*(1.-fi);
      float w=.085*sqrt(max(x*(1.-x)*4.,.0))+.008;
      vec3 e=vec3(max(l.x-reach,0.), l.y-y, l.z); float d=length(vec3(e.x, e.y*.62, max(abs(e.z)-w,0.)))-.012; d*=.55;
      if(d<r.x) r=vec2(d,3.);
    }
    return r;
  }
  vec2 podSeat(vec3 b, float side){          // white shell seat with a lime cushion, open toward the camera
    float y=b.y; b.y-=.42; float o=length(b*vec3(1.,1.35,1.))-.78; float cut=length((b-vec3(.28*side,.5,.3))*vec3(1.,1.1,1.))-.66;
    float seat=smax(o*.72,-cut,.12); return vec2(max(seat,-y), cut<.05 ? 4. : 1.);
  }

  // ---------- surroundings ----------
  vec3 outside(vec3 rd){
    float y=rd.y; vec3 c=mix(vec3(.62,.88,1.), vec3(.04,.36,.92), pow(sat(y*1.5),.6));
    if(y>0.){ vec2 u=rd.zx/(y+.22)*.9; float f=fbm(u+4.), g=smoothstep(.46,.72,f); c=mix(c, mix(vec3(1.),vec3(.8,.9,1.),smoothstep(.55,.8,f)), g*smoothstep(0.,.1,y)); }
    float hill=.035+.05*sin(atan(rd.z,rd.x)*3.+1.)+.02*sin(atan(rd.z,rd.x)*9.);
    if(y<hill){ float k=sat((hill-y)*4.); c=mix(vec3(.62,.90,.16), vec3(.16,.55,.03), k); c*=.85+.3*vn(rd.xz/max(hill+.03-y,.02)*.8); }
    return c*1.15;
  }

  float occ(vec3 p, vec3 n, vec3 c, float r){ vec3 d=c-p; float l=length(d); return sat(dot(n,d)/l)*r*r/(l*l); }

  float panel(vec2 xz){ vec2 e=(xz-vec2(-.35,1.7))/vec2(1.9,1.25); return length(e); }

  // tint light and contact shadow the figure leaves on whatever it stands on
  vec3 grounded(vec3 c, vec3 p, float k){
    vec3 n=vec3(0,1,0); float o=occ(p,n,vec3(0.,.62,0.),.72)+.5*occ(p,n,HEAD,HR); c*=1.-.62*k*sat(o);
    float l=length(p.xz); c*=mix(mix(1.,.42,k),1.,smoothstep(.50,.98,l));
    vec2 q=p.xz-vec2(-.55,.62); return mix(c,uTint*vec3(1.05,1.25,1.2)+.12,.62*k*exp(-dot(q,q)*1.5)*smoothstep(.55,.95,l));
  }

  //@LOCATION

  // ---------- intersections ----------
  float hitBody(vec3 ro, vec3 rd){
    vec2 b=sph(ro,rd,vec3(0.,.66,0.),.92); if(b.y<0.) return 1e5; float t=max(b.x,0.);
    for(int i=0;i<48;i++){ float d=body(ro+rd*t); if(d<.0006) return t; t+=d; if(t>b.y) break; } return 1e5; }
  float hitProps(vec3 ro, vec3 rd, out float m){
    float best=1e5; m=0.; if(!PROPS) return best; vec2 a=sph(ro,rd,PA+PAB.xyz,PAB.w), b=sph(ro,rd,PB+PBB.xyz,PBB.w);
    for(int k=0;k<2;k++){ vec2 s=k==0?a:b; if(s.y<0.) continue; float t=max(s.x,0.);
      for(int i=0;i<64;i++){ vec2 d=props(ro+rd*t); if(d.x<.0015){ if(t<best){best=t;m=d.y;} break; } t+=d.x*.9; if(t>s.y||t>best) break; } }
    return best; }

  vec3 propShade(vec3 p, vec3 rd, float m){
    const vec2 e=vec2(.002,-.002);
    vec3 n=normalize(e.xyy*props(p+e.xyy).x+e.yyx*props(p+e.yyx).x+e.yxy*props(p+e.yxy).x+e.xxx*props(p+e.xxx).x);
    float F=.05+.95*pow(1.-sat(-dot(n,rd)),5.); vec3 r=room(p+n*.02,reflect(rd,n));
    if(m==2.) return r*vec3(.88,.93,.92);
    vec3 alb=m==3.?mix(vec3(.10,.42,.03),vec3(.46,.88,.10),sat((p.y-1.2)*.9)) : m==4.?vec3(.50,.84,.05) : vec3(.95,.98,.94);
    float l=.52+.38*n.y+.16*sat(n.x)+.10*sat(n.z); vec3 amb=mix(vec3(.72,.92,.45),vec3(1.),sat(n.z*.5+.5+n.y*.3));
    return alb*l*amb*1.08+r*F*(m==3.?.5:.9);
  }

  // ---------- the figure: tinted gel glass ----------
  vec3 gel(vec3 p, vec3 n, vec3 rd, bool head, bool lite){
    float ndv=sat(-dot(n,rd)), F=.05+.95*pow(1.-ndv,5.);
    // refract in, find the far side, refract out
    vec3 ri=refract(rd,n,1./1.28), q, nq; float len;
    if(head){ len=max(-2.*dot(p-HEAD,ri),.01); q=p+ri*len; nq=-(q-HEAD)/HR; }
    else { len=.04; for(int i=0;i<(lite?8:20);i++){ float d=-body(p+ri*len); if(d<.002) break; len+=d; } q=p+ri*len; nq=-bodyN(q); }
    vec3 ro=refract(ri,nq,1.28); if(dot(ro,ro)<.01) ro=reflect(ri,nq);
    vec3 behind=room(clamp(q,LO+.02,HI-.02),ro);
    if(!head) behind=mix(BASE,behind,smoothstep(.02,.45,q.y));                                   // light floor seen through the base
    vec3 deep=uTint*uTint*vec3(.32,.36,.42), mid=uTint, pale=mix(uTint,vec3(1.),.52);
    vec3 through=min(behind,vec3(1.4))*exp(-len*(1.-uTint)*2.3)*mix(vec3(1.),uTint,.35);
    // light enters at the top and gathers low on the far side, as in the icons
    float y=head?(p.y-HEAD.y)/HR:(p.y-.70)/.70;
    float glow=smoothstep(.35,-.85,y)*pow(ndv,.8);
    vec3 gelc=mix(mid*1.02,pale*1.22,glow); gelc=mix(gelc,deep*1.5,.42*smoothstep(-.45,.15,y)*smoothstep(.95,.1,y));
    vec3 c=mix(gelc,through*1.25,.30);
    c=mix(c,deep,.92*pow(1.-ndv,2.0));                                               // dark coloured rim
    float ao=head?mix(.35,1.,smoothstep(0.,.20,body(p+n*.10))) : mix(.42,1.,smoothstep(0.,.28,length(p-HEAD)-HR));
    c*=ao; if(!head) c*=mix(.70,1.,smoothstep(.0,.16,p.y));
    // reflections: the room, then the big ceiling panel as a crisp fading gloss
    vec3 r=reflect(rd,n); vec3 rc=room(p+n*.01,r); c=c*(1.-F)+min(rc,vec3(1.6))*(F*.85+.05)*ao;
    if(r.y>.02){                                                                     // large overhead softbox, fading downward
      vec2 h=(p+r*((3.0-p.y)/r.y)).xz-vec2(-.10,1.35); float e=length(h/(head?vec2(2.3,1.75):vec2(3.0,2.3)));
      float hi=head?smoothstep(-.05,.85,n.y):smoothstep(.05,.80,n.y);
      c=mix(c,vec3(1.,1.02,1.03),smoothstep(1.03,.97,e)*(.10+.78*hi)*(head?1.:.80*ao)); }
    vec3 k=normalize(vec3(.62,.60,.50)); c+=vec3(1.)*pow(sat(dot(r,k)),420.)*1.3*ao;  // window glint
    return c;
  }

  vec3 trace(vec3 ro, vec3 rd, bool lite, out vec3 P, out float kind){  // kind: 0 room, 1 floor, 2 object
    float tb=hitBody(ro,rd); vec2 s=sph(ro,rd,HEAD,HR); float th=s.x>0.?s.x:1e5, m, tp=hitProps(ro,rd,m), t=min(tb,min(th,tp));
    kind=2.; if(t<1e4){ P=ro+rd*t; if(t==tp) return propShade(P,rd,m); bool hd=t==th; vec3 n=hd?(P-HEAD)/HR:bodyN(P); return gel(P,n,rd,hd,lite); }
    kind=0.; if(rd.y<0.){ float f=-ro.y/rd.y; P=ro+rd*f; if(onFloor(P.xz)){ kind=1.; return floorBase(P); } }
    P=ro+rd*30.; return room(ro,rd);
  }

  vec3 bubbles(vec3 ro, vec3 rd, float tmax, vec3 c){
    const vec4 B[8]=vec4[8](vec4(1.15,2.35,.35,.20),vec4(-1.20,1.75,.55,.13),vec4(1.55,1.25,.75,.10),vec4(-1.65,2.65,-.7,.27),
      vec4(-.95,.55,1.25,.07),vec4(.85,2.95,-.9,.13),vec4(2.05,2.75,-1.6,.30),vec4(-.80,2.75,.2,.08));
    for(int i=0;i<8;i++){ vec2 s=sph(ro,rd,B[i].xyz,B[i].w); if(s.x<0.||s.x>tmax) continue;
      vec3 p=ro+rd*s.x, n=(p-B[i].xyz)/B[i].w; float v=sat(-dot(n,rd)), F=.05+.8*pow(1.-v,3.);
      vec3 film=.6+.4*cos(6.283*(v*1.5+n.y*.35+vec3(0.,.33,.67))); vec3 r=reflect(rd,n);
      c=mix(c,min(room(p,r),vec3(1.5))*mix(vec3(1.),film,.6),F);
      if(r.y>0.){ vec2 h=(p+r*((3.6-p.y)/r.y)).xz; c=mix(c,vec3(1.1),.75*smoothstep(1.,.9,panel(h))); }
      vec3 r2=reflect(rd,-(ro+rd*s.y-B[i].xyz)/B[i].w); c+=.35*pow(sat(dot(r2,normalize(vec3(.4,.75,.4)))),60.); }
    return c;
  }

  void main(){
    vec2 uv=(gl_FragCoord.xy+uJit-.5*uRes)/min(uRes.y,uRes.x*.95);
    vec3 fw=normalize(uTgt-uCam), rt=normalize(cross(fw,vec3(0,1,0))), up=cross(rt,fw), rd=normalize(fw*1.72+uv.x*rt+uv.y*up);
    float fd=length(uTgt-uCam)-.45; vec3 fp=uCam+rd*fd/dot(rd,fw);
    float a=h21(gl_FragCoord.xy)*6.2832; vec2 L=mat2(cos(a),-sin(a),sin(a),cos(a))*uLens*uAperture;
    vec3 ro=uCam+rt*L.x+up*L.y; rd=normalize(fp-ro);
    vec3 P; float k; vec3 c=trace(ro,rd,false,P,k);
    if(k==1.){ // polished floor: one clean mirror bounce, softened with distance
      vec3 fn=floorN(P); float F=MIRROR+.80*pow(1.-sat(-dot(rd,fn)),4.); vec3 Q; float k2; vec3 r=reflect(rd,fn); r.y=abs(r.y)+.001; vec3 rc=trace(P+vec3(0.,.002,0.),r,true,Q,k2);
      if(k2!=2.) rc=bubbles(P,r,30.,rc); c=mix(c,min(rc,vec3(1.5)),F*.80); }
    c=bubbles(ro,rd,length(P-ro),c);
    outColor=vec4(mix(texelFetch(uPrev,ivec2(gl_FragCoord.xy),0).rgb,min(c,vec3(4.)),uBlend),1.);
  }`;

  // Each location supplies: room bounds and furniture spots, the shell seen along a ray, and its floor.
  const LOCATIONS = {
    shop: { aperture: 0.05, bounds: [-4.7, 4.7, -4.1, 7.2], consts: `  const vec3 LO=vec3(-5.,0.,-4.5), HI=vec3(5.,3.6,7.5), PA=vec3(2.25,0.,-2.7), PB=vec3(-3.1,0.,-2.2), BASE=vec3(.88,.95,.90); const vec4 PAB=vec4(0.,1.,0.,1.22), PBB=vec4(0.,.42,0.,.95); const float MIRROR=.13; const bool PROPS=true;`, glsl: `  vec3 floorN(vec3 p){ return vec3(0,1,0); }
  vec3 lime(float v){ return mix(vec3(.23,.56,.0), vec3(.60,.93,.06), v); }

  vec3 cases(vec3 p, vec3 rd, out float inside){  // backlit product shelves with real depth
    const float W=1.16; float id=floor((p.x+3.75)/W); vec2 u=vec2(p.x+3.75-(id+.5)*W, p.y-1.48); inside=0.;
    if(id<0.||id>3.||abs(u.y)>1.2) return vec3(0.);
    inside=1.; vec2 o=abs(u)-vec2(.50,1.10);
    if(max(o.x,o.y)>0.) return vec3(.97,1.,.98)*(.86+.14*sat(u.y+.6));
    vec3 q=vec3(u,0.); float zt=.34/max(-rd.z,.05); vec2 b=u+rd.xy*zt; vec3 c;
    if(abs(b.x)>.50||abs(b.y)>1.10) c=vec3(.80,.95,1.)*.95;
    else {
      c=mix(vec3(.72,.93,1.),vec3(1.),sat(1.-abs(b.x)*1.6))*1.25;
      vec2 f=u+rd.xy*zt*.55; float sh=.44, r=floor((f.y+1.10)/sh), y=f.y+1.10-r*sh, cw=.125;
      float k=floor((f.x+.5)/cw), x=f.x+.5-(k+.5)*cw, a=h11(k+r*17.+id*53.+3.), ht=.17+.12*h11(floor(k/2.)+r*7.+id*11.);
      float bottle=max(abs(x)-.047, max(-y+.02, y-ht)); float cap=max(abs(x)-.022, max(y-ht-.05, ht-y));
      vec3 hue = a<.3?vec3(.0,.62,.86): a<.52?vec3(.42,.80,.05): a<.68?vec3(1.,.55,.02): a<.82?vec3(.93,.12,.25): vec3(.95,.97,1.);
      if(bottle<0.) c=hue*(.55+.75*smoothstep(.05,-.02,abs(x+.012)-.012)+.25*y/ht);
      else if(cap<0.) c=vec3(.93);
      if(y<.022) c=vec3(.92,1.,1.)*1.15;
      if(y>sh-.05) c*=.86;
    }
    float d=min(-o.x,-o.y); c*=.8+.2*smoothstep(0.,.1,d);
    float g=u.x*.9+u.y*.55; c+=.13*smoothstep(.16,.10,abs(g-.25))*step(0.,-o.x);   // glass door sheen
    return c;
  }

  vec3 leafWall(vec2 u){                    // sunlit leaf print behind striped glass
    vec3 c=mix(vec3(.17,.48,.01), vec3(.75,.93,.18), fbm(u*.75+2.));
    for(int k=0;k<3;k++){ float s=.75+float(k)*.55; vec2 g=u*s+float(k)*5.3, i=floor(g), f=fract(g)-.5;
      float h=h21(i+float(k)*9.), a=h*6.28; f-=.18*vec2(cos(a),sin(a)); f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;
      float l=abs(f.y)-.15*(1.-pow(abs(f.x)/.42,2.)); float m=smoothstep(.025,-.025,l)*step(abs(f.x),.42);
      vec3 lc=mix(vec3(.26,.62,.02),vec3(.90,1.,.32),h)*(1.-.22*smoothstep(.02,.0,abs(f.y))); c=mix(c,lc,m*.72); }
    vec2 bi=floor(u*1.4), bf=fract(u*1.4)-.5; float br=.14+.2*h21(bi+3.); c+=vec3(.5,.6,.12)*smoothstep(br,br-.03,length(bf))*step(.62,h21(bi));
    if(u.y<1.5){ float st=smoothstep(.42,.5,abs(fract((u.x+u.y)*3.2)-.5)*2.); c=mix(c, vec3(.93,1.,.80), st*.55); }
    return c;
  }

  bool onFloor(vec2 p){ return all(greaterThan(p,LO.xz))&&all(lessThan(p,HI.xz)); }
  vec2 props(vec3 p){ return p.x>-.6?plantTable(p-PA):podSeat(p-PB,1.); }
  vec3 floorBase(vec3 p){
    vec2 g=abs(fract(p.xz/1.6+.5)-.5); float seam=smoothstep(.4965,.499,max(g.x,g.y));
    vec3 c=vec3(.90,.93,.86)*(.95+.05*fbm(p.xz*vec2(.8,3.))); c*=1.-.16*seam;
    c=mix(c, vec3(.70,.90,.34), .30*exp(-(p.z-LO.z)*.45)+.22*exp(-(p.x-LO.x)*.6));  // lime bounce
    vec3 n=vec3(0,1,0); c*=1.-.45*sat(occ(p,n,PB+vec3(0,.4,0),.62))-.25*sat(occ(p,n,PA+vec3(0,.92,0),.5));
    return grounded(c,p,1.);
  }

  vec3 room(vec3 ro, vec3 rd){              // colour of the room shell along a ray from inside it
    vec3 s=sign(rd), t3=(mix(LO,HI,step(0.,rd))-ro)/(rd+s*1e-6+step(abs(rd),vec3(1e-7))*1e-6);
    float t=min(t3.x,min(t3.y,t3.z)); vec3 p=ro+rd*t, c;
    if(t==t3.y){
      if(rd.y<0.) return floorBase(p);
      float e=panel(p.xz); c=vec3(.93,.96,.93)*(.80+.20*exp(-max(e-1.,0.)*2.));
      if(e<1.) c=mix(vec3(1.9),vec3(2.6),sat(1.4-e));
      else c+=vec3(.75,1.,.35)*.35*exp(-abs(e-1.22)*18.);
      vec2 q=p.xz-(floor(p.xz/2.+.5)*2.); if(e>1.5){ float r=length(q); c=mix(c,vec3(2.2),smoothstep(.15,.13,r)); c-=.12*smoothstep(.02,.0,abs(r-.17)); }
      c=mix(c,c*vec3(.80,1.,.50),.55*exp(-(p.z-LO.z)*.9));
    } else if(t==t3.z && rd.z<0.){
      float in1; c=cases(p,rd,in1);
      if(in1<.5){
        float v=.42+.18*p.y/3.6+.55*exp(-abs(3.45-p.y)*2.2);
        float glow=exp(-pow((p.x-2.2)*1.0,2.))*.9; v+=glow*(.55+.45*p.y/3.6);
        c=lime(v)*(.80+.35*glow);
        vec2 g=vec2(abs(p.x-1.05),abs(p.x-3.6)); c*=1.-.35*smoothstep(.015,.0,min(g.x,g.y));
        c+=.10*smoothstep(.2,.8,vn(vec2(p.x*1.1+p.y*.45,3.)));                      // lacquer sheen
        c=mix(c,vec3(1.6,1.7,1.2),smoothstep(.05,.03,abs(p.y-3.42)));               // cove light
        if(p.y<.12) c=vec3(.90,.96,.86);
      }
    } else if(t==t3.x && rd.x<0.){
      c=leafWall(vec2(p.z,p.y)); float m=abs(fract((p.z+.6)/2.4+.5)-.5)*2.4; c=mix(vec3(.80,.90,.80),c,smoothstep(.018,.03,m));
      c+=.16*smoothstep(.5,.0,abs(p.z*.5+p.y*.4-1.2)); if(p.y<.1||p.y>3.45) c=vec3(.92,.97,.88);
    } else {                                // windows: right wall and behind the camera
      float u=t==t3.x?p.z:p.x; float m=abs(fract(u/2.5+.5)-.5)*2.5;
      c=vec3(.93,.98,.96); if(p.y>.35&&p.y<3.25&&m>.05){ c=outside(normalize(rd+vec3(0.,(p.y-1.3)*.10,0.))); if(abs(p.y-2.55)<.03) c=vec3(.95); }
    }
    vec3 a=min(p-LO,HI-p); float k=a.x+a.y+a.z-min(a.x,min(a.y,a.z))-max(a.x,max(a.y,a.z)); // soft corner shading
    return c*(.74+.26*smoothstep(0.,.7,k));
  }

` },
    meadow: { aperture: 0.018, bounds: [-6.6, 6.6, -6.6, 6.6], consts: `  const vec3 LO=vec3(-60.,-.1,-60.), HI=vec3(60.,60.,60.), PA=vec3(0.), PB=vec3(0.), BASE=vec3(.42,.84,.95); const vec4 PAB=vec4(0.), PBB=vec4(0.); const float MIRROR=.34; const bool PROPS=false;`, glsl: `  // Still water in a flowering meadow, with a glass city on the horizon.
  bool onFloor(vec2 p){ return dot(p,p)<56.; }
  vec2 props(vec3 p){ return vec2(1e5,1.); }
  vec3 floorN(vec3 p){ float l=length(p.xz); vec2 d=p.xz/max(l,.01);
    float w=.035*sin((l-.8)*15.)*exp(-max(l-.8,0.)*1.1); vec2 q=.010*vec2(sin(p.x*3.1+p.z*1.7)+.6*sin(p.z*7.),cos(p.z*2.6-p.x*2.1)+.6*sin(p.x*6.3));
    return normalize(vec3(d.x*w+q.x,1.,d.y*w+q.y)); }
  vec3 floorBase(vec3 p){
    float l=length(p.xz); vec3 c=mix(vec3(.16,.74,.86),vec3(.03,.42,.72),smoothstep(1.,6.5,l));
    vec2 u=p.xz*1.5; u+=.35*vec2(sin(u.y*1.7),cos(u.x*1.9)); float a=abs(sin(u.x*2.1+sin(u.y*1.6)))*abs(sin(u.y*2.3+cos(u.x*1.4)));
    c+=vec3(.55,.9,.8)*.16*pow(1.-a,7.);                                          // caustic net
    c=mix(c,vec3(.50,.82,.30),smoothstep(6.4,7.5,l)*.8); return grounded(c,p,.75); }
  vec3 skyline(vec3 rd, vec3 c){
    float an=atan(rd.x,-rd.z), e=rd.y/length(rd.xz);
    for(int k=0;k<2;k++){ float fk=float(k), w=.040-.010*fk, x=an/w+fk*.37, id=floor(x), f=fract(x), h=h11(id+fk*31.);
      float env=exp(-pow((an-.10)*2.6,2.))+.8*exp(-pow((an+2.5)*2.,2.)); float top=(.07+.17*h*h+.03*fk)*env, m=.06+.12*h11(id+9.);
      if(h>.75) top+=.05*env*sat(1.-abs(f-.5)*3.);
      if(e<top&&f>m&&f<1.-m&&top>.045){ float g=(f-m)/(1.-2.*m); vec3 b=mix(vec3(.30,.60,.90),vec3(.78,.94,1.),g*.8+.2*h);
        b*=.86+.14*step(.35,fract(e*95.)); b=mix(b,vec3(1.),.45*smoothstep(.12,.0,abs(g-.72))); c=mix(c,b,fk<.5?.62:.86); } }
    return c; }
  vec3 meadowSky(vec3 rd){
    float y=max(rd.y,0.); vec3 c=mix(vec3(.66,.91,1.),vec3(.02,.30,.88),pow(sat(y*1.35),.62));
    vec2 u=rd.xz/(y+.20)*.85+vec2(2.3,6.1); float f=fbm(u), g=smoothstep(.47,.70,f); vec3 cl=mix(vec3(.80,.89,.99),vec3(1.12),smoothstep(-.10,.14,f-fbm(u+vec2(.16,-.10))+.05));
    c=mix(c,cl,g*smoothstep(.0,.10,y)); vec3 sd=normalize(vec3(.62,.60,-.50)); float s=sat(dot(rd,sd));
    c+=vec3(1.,.97,.80)*(pow(s,900.)*4.+pow(s,60.)*.45+pow(s,7.)*.16); return c; }
  float blades(vec2 u, float seed, float tall, out float shade){
    float m=0.; shade=0.; for(int k=0;k<2;k++){ float w=.085+.03*float(k), x=u.x/w+float(k)*.5; float id=floor(x), h=h11(id+seed+float(k)*57.);
      float H=tall*(.55+.6*h), v=u.y/H; if(v>1.||v<-.2) continue; float lean=(h11(id*3.1+seed)-.5)*1.5*v*v; float d=abs(fract(x)-.5-lean*.45)-.34*(1.-v*v);
      if(d<0.){ m=1.; shade=.35+.65*v+.25*(h-.5); } }
    return m; }
  vec3 room(vec3 ro, vec3 rd){
    vec3 c=skyline(rd,meadowSky(rd)); float e=rd.y/max(length(rd.xz),.001), an=atan(rd.x,-rd.z);
    float ridge=.030+.022*sin(an*3.+.6)+.012*sin(an*7.); 
    if(e<ridge){ float k=sat((ridge-e)*7.); c=mix(vec3(.66,.90,.22),vec3(.22,.62,.05),k)*(.88+.24*vn(vec2(an*26.,(ridge-e)*90.)));
      float tr=vn(vec2(an*45.,1.)); if(e>ridge-.02-.014*tr) c=mix(c,vec3(.10,.42,.10),.75); }
    float A=dot(rd.xz,rd.xz), B=dot(ro.xz,rd.xz), O=dot(ro.xz,ro.xz);
    for(int i=5;i>=0;i--){ float fi=float(i), R=7.6+fi*fi*.34+fi*.45, t=(-B+sqrt(max(B*B-A*(O-R*R),0.)))/max(A,1e-5); vec3 p=ro+rd*t;
      float a=atan(p.x,-p.z), rise=fi*.045; vec2 u=vec2(a*R,p.y-rise); float sh;
      if(u.y<0.) { c=mix(vec3(.24,.58,.04),vec3(.34,.70,.08),fi/5.); if(p.y<0.&&i==0) return floorBase(ro+rd*(-ro.y/rd.y)); continue; }
      if(u.y>2.6) continue;
      if(blades(u,fi*91.,.34+.05*fi,sh)>.5) c=mix(mix(vec3(.12,.42,.02),vec3(.62,.92,.14),sat(sh)),vec3(.62,.86,.40),fi*.05);
      float cw=i==0?2.3:1.05, id=floor(u.x/cw), h=h11(id+fi*13.+4.), x=u.x-(id+.5)*cw-(h-.5)*cw*.4;   // dandelion clocks, daisies
      if(i<3){ float big=i==0?.42:.17, H=(i==0?1.15:.62)*(.75+.5*h); vec2 q=vec2(x,u.y-H); float r=length(q);
        if(i>0||h>.42){ if(u.y<H&&abs(x+.05*sin(u.y*2.))<(i==0?.018:.011)) c=vec3(.50,.76,.18);
          if(r<big){ float th=atan(q.y,q.x), sp=pow(abs(cos(th*(i==0?21.:12.))),5.), z=r/big; float tuft=smoothstep(.70,.95,z);
            c=mix(c,vec3(1.03),mix(.16+.55*sp,.55+.35*sp,tuft)*smoothstep(1.,.93,z)); if(z<.16) c=vec3(.70,.62,.36); } } }
    }
    return c; }

` },
    lounge: { aperture: 0.035, bounds: [-3.3, 3.3, -3.0, 5.4], consts: `  const vec3 LO=vec3(-4.8,0.,-4.8), HI=vec3(4.8,3.4,7.2), PA=vec3(2.0,0.,-2.6), PB=vec3(-2.75,0.,-1.7), BASE=vec3(.90,.97,.88); const vec4 PAB=vec4(0.,.42,0.,.95), PBB=vec4(0.,.42,0.,.95); const float MIRROR=.12; const bool PROPS=true;`, glsl: `  // Rounded capsule lounge: one continuous wall, white pods, a pale path across a lime floor.
  const vec2 CC=vec2(0.,1.2), RR=vec2(4.9,6.1);
  bool onFloor(vec2 p){ vec2 q=(p-CC)/RR; return dot(q,q)<1.; }
  vec2 props(vec3 p){ return p.x>0.?podSeat(p-PA,-1.):podSeat(p-PB,1.); }
  vec3 floorN(vec3 p){ return vec3(0,1,0); }
  float wallK(vec2 p){ return length((p-CC)/RR); }
  vec3 floorBase(vec3 p){
    float w=1.75+.55*sin(p.z*.75+.9)+.9*smoothstep(1.5,5.,p.z), d=abs(p.x-.35*sin(p.z*.6))-w; d=min(d,length((p.xz-vec2(0.,-.1))*vec2(1.,1.1))-2.05);
    vec3 g=mix(vec3(.30,.72,.03),vec3(.50,.88,.08),sat(.5+p.z*.12)), c=mix(vec3(.93,.98,.92),g,smoothstep(-.012,.012,d));
    c+=vec3(.75,1.,.5)*.30*exp(-abs(d)*16.); vec3 n=vec3(0,1,0);
    c*=1.-.5*sat(occ(p,n,PA+vec3(0,.4,0),.62))-.5*sat(occ(p,n,PB+vec3(0,.4,0),.62));
    c+=vec3(.45,.70,.20)*.28*exp(-(1.-wallK(p.xz))*14.); return grounded(c,p,1.); }
  vec3 room(vec3 ro, vec3 rd){
    vec2 o=(ro.xz-CC)/RR, d=rd.xz/RR; float A=max(dot(d,d),1e-6), B=dot(o,d), C=dot(o,o)-1., tw=(-B+sqrt(max(B*B-A*C,0.)))/A;
    float ty=rd.y<0.?-ro.y/rd.y:(3.4-ro.y)/max(rd.y,1e-5), t=min(tw,ty); vec3 p=ro+rd*t, c; float k=wallK(p.xz);
    if(ty<tw){ if(rd.y<0.) return floorBase(p);
      float e=abs(length((p.xz-vec2(0.,.6))/vec2(1.,1.25))-2.35); c=mix(vec3(.90,.97,.88),vec3(.66,.88,.46),smoothstep(.55,1.,k));  // ceiling with a ring of light
      c+=vec3(.7,1.,.4)*.35*exp(-max(e-.2,0.)*4.); c=mix(c,vec3(2.3,2.4,2.2),smoothstep(.22,.19,e)); return c; }
    float a=atan((p.x-CC.x)/RR.x,-(p.z-CC.y)/RR.y), h=p.y/3.4;
    c=mix(vec3(.42,.78,.16),vec3(.74,.93,.52),smoothstep(0.,1.,h)); c*=.90+.10*cos(a*2.); c+=vec3(.10,.14,.04)*smoothstep(.3,.9,vn(vec2(a*2.2+h*.6,2.)));
    c*=1.-.30*exp(-pow((h-.98)*14.,2.)); c+=vec3(.70,1.,.25)*.55*exp(-h*10.);                         // light washing up from the floor
    float st=(3.14159*2.)/8., id=floor(a/st+.5), x=(a-id*st)*5.4; vec2 q=vec2(x,p.y-1.95); float r=length(q*vec2(.82,1.));   // portholes
    if(r<.92){ if(r<.74){ c=outside(normalize(rd+vec3(0.,.05,0.))); c=mix(c,vec3(1.1),.22*smoothstep(.30,.0,abs(q.x*.7+q.y-.25))); c*=.75+.25*smoothstep(.74,.62,r); }
      else { float z=(r-.74)/.18; c=mix(vec3(.72,.84,.70),vec3(1.12),sat(.5+.5*(q.y/r)*(z<.5?-1.:1.))); } }
    else c+=vec3(.6,.9,.3)*.22*exp(-(r-.92)*6.);
    float n=abs(p.y-.55); if(abs(x)>1.25) c=mix(c,vec3(1.7,1.9,1.3),smoothstep(.030,.018,n)); return c; }

` },
    hall: { aperture: 0.035, bounds: [-3.3, 3.3, -7.0, 7.2], consts: `  const vec3 LO=vec3(-3.6,0.,-15.), HI=vec3(3.6,3.4,7.5), PA=vec3(2.55,0.,-3.2), PB=vec3(-2.45,0.,-2.6), BASE=vec3(.90,.97,.90); const vec4 PAB=vec4(0.,1.,0.,1.22), PBB=vec4(0.,.42,0.,.95); const float MIRROR=.15; const bool PROPS=true;`, glsl: `  // Long glossy hall: ribbons of light flow through the ceiling and floor, meadow outside the glass.
  bool onFloor(vec2 p){ return all(greaterThan(p,LO.xz))&&all(lessThan(p,HI.xz)); }
  vec2 props(vec3 p){ return p.x>-.6?plantTable(p-PA):podSeat(p-PB,1.); }
  vec3 floorN(vec3 p){ return vec3(0,1,0); }
  float ribbon(float z, float k){ return .95*sin(z*.42+k*2.1)+.45*sin(z*.23+1.+k); }
  vec3 floorBase(vec3 p){
    float v=fbm(p.xz*vec2(1.1,.45)+vec2(0.,fbm(p.xz*.7)*2.)); vec3 c=mix(vec3(.94,.98,.93),vec3(.74,.90,.68),smoothstep(.45,.75,v)*.7);
    for(int k=0;k<4;k++){ float fk=float(k), x=ribbon(p.z,fk*.35)*(.9+.25*fk)+(fk-1.5)*.75, d=abs(p.x-x), w=.035+.025*sin(p.z*.5+fk*2.);
      vec3 lc=k%2==0?vec3(.45,.92,.08):vec3(.10,.80,.72); c=mix(c,lc*1.35,smoothstep(w+.012,w,d)); c+=lc*.20*exp(-d*7.); }
    c*=1.-.45*sat(occ(p,vec3(0,1,0),PB+vec3(0,.4,0),.62)); c=mix(c,vec3(.56,.86,.16),.45*exp(-(HI.x+p.x)*1.4)); return grounded(c,p,1.); }
  vec3 room(vec3 ro, vec3 rd){
    vec3 s=sign(rd), t3=(mix(LO,HI,step(0.,rd))-ro)/(rd+s*1e-6+step(abs(rd),vec3(1e-7))*1e-6); float t=min(t3.x,min(t3.y,t3.z)); vec3 p=ro+rd*t, c;
    if(t==t3.y){ if(rd.y<0.) return floorBase(p);
      float x=p.x-ribbon(p.z,0.)*.8, w=.42+.14*sin(p.z*.6), d=abs(x)-w; c=vec3(.92,.97,.91);
      c=mix(c,vec3(.52,.86,.10),smoothstep(.02,.0,abs(d-.42)-.30)); c+=vec3(.8,1.,.5)*.45*exp(-max(d,0.)*3.5); c=mix(c,vec3(2.3,2.45,2.2),smoothstep(.015,-.015,d));
      vec2 q=vec2(abs(p.x)-2.95,(fract(p.z/1.6)-.5)*1.6); c=mix(c,vec3(2.2),smoothstep(.11,.09,length(q)));
    } else if(t==t3.x&&rd.x<0.){                                                            // lacquered wall with lit alcoves
      float z=(fract(p.z/3.2+.5)-.5)*3.2; vec2 q=abs(vec2(z,p.y-1.55))-vec2(.62,.85); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.22;
      float wv=p.y-1.75-.65*sin(p.z*.55); c=mix(vec3(.20,.56,.01),vec3(.52,.88,.06),smoothstep(-.9,.9,wv)); c+=.16*exp(-abs(wv)*7.); c+=vec3(.6,.8,.1)*.45*exp(-max(d,0.)*4.);
      if(d<0.){ vec2 u=vec2(z,p.y-1.55)+rd.zy*(.30/max(-rd.x,.12)); c=mix(vec3(.72,.95,.98),vec3(1.35),sat(1.-length(u*vec2(.8,.6)))); float id=floor(p.z/3.2+.5);
        for(int k=0;k<9;k++){ float fk=float(k)-4., an=fk*.24, ln=1.15-.05*fk*fk; vec2 b=u-vec2(0.,-1.0); b=mat2(cos(an),sin(an),-sin(an),cos(an))*b; b.x-=.13*fk*b.y*b.y*.25;
          float v=b.y/ln; if(v>0.&&v<1.&&abs(b.x)<.075*sin(3.1416*pow(v,.7))) c=mix(vec3(.10,.46,.05),vec3(.55,.90,.16),v)*(b.x>0.?1.:.82); }
        if(u.y<-.86) c=vec3(.97); c*=.72+.28*smoothstep(0.,-.14,d); }
      c=mix(c,vec3(1.2),smoothstep(.035,.015,abs(d)));
    } else if(t==t3.x){ float m=abs(fract(p.z/2.6+.5)-.5)*2.6; c=vec3(.95,.99,.94);        // curved-top glazing
      float top=2.75+.35*cos((fract(p.z/2.6)-.5)*3.14159); if(p.y>.12&&p.y<top&&m>.07){ c=outside(normalize(rd+vec3(0.,(p.y-1.3)*.05,0.))); c+=.12*smoothstep(.28,.0,abs(fract(p.z/2.6)*2.6-.6-p.y*.45)); }
    } else { vec2 q=vec2(p.x,p.y-1.5); float r=length(q*vec2(.62,1.)); c=mix(vec3(.55,.88,.12),vec3(.80,.97,.45),p.y/3.4);
      if(r<1.32) c=r<1.2?outside(normalize(rd+vec3(0.,.10+(p.y-1.5)*.16,0.)))*1.1:vec3(1.5); else c+=vec3(.7,.9,.3)*.4*exp(-(r-1.32)*4.); }
    vec3 a=min(p-LO,HI-p); float k=a.x+a.y+a.z-min(a.x,min(a.y,a.z))-max(a.x,max(a.y,a.z)); return c*(.76+.24*smoothstep(0.,.6,k)); }

` },
  };
  const sceneSource = (l) => SCENE.replace('//@CONST', () => l.consts).replace('//@LOCATION', () => l.glsl);

  const BRIGHT = `#version 300 es
  precision highp float; uniform sampler2D uTex; uniform vec2 uOut; out vec4 o;
  void main(){ vec2 uv=gl_FragCoord.xy/uOut, p=1./uOut*.25; vec3 s=vec3(0.);
    for(int i=0;i<4;i++) s+=min(texture(uTex,uv+p*vec2(i%2*2-1,i/2*2-1)).rgb,vec3(3.)); s*=.25;
    o=vec4(s*smoothstep(.95,1.6,max(s.r,max(s.g,s.b))),1.); }`;
  const GAUSS = `#version 300 es
  precision highp float; uniform sampler2D uTex; uniform vec2 uOut, uDir; out vec4 o;
  void main(){ vec2 uv=gl_FragCoord.xy/uOut; vec3 s=vec3(0.); float w=0.;
    for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/24.); s+=texture(uTex,uv+uDir*float(i)/uOut).rgb*g; w+=g; } o=vec4(s/w,1.); }`;
  const FINAL = `#version 300 es
  precision highp float; uniform sampler2D uTex, uBloom; uniform vec2 uOut; out vec4 o;
  void main(){ vec2 uv=gl_FragCoord.xy/uOut; vec3 c=texture(uTex,uv).rgb+texture(uBloom,uv).rgb*.55;
    c=mix(c, 1.-exp(-(c-.72)/.28)*.28, step(.72,c));                 // keep colours saturated, roll off only highlights
    float l=dot(c,vec3(.2126,.7152,.0722)); c=clamp(mix(vec3(l),c,1.10),0.,1.);
    vec2 q=uv-.5; c*=1.-dot(q,q)*.22;
    c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.; o=vec4(c,1.); }`;

  function program(gl, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

  function mount(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Float render targets are not available');
    const scenes = {}; let place = LOCATIONS[opts.location] ? opts.location : 'shop';
    const scene = () => scenes[place] || (scenes[place] = program(gl, sceneSource(LOCATIONS[place])));   // compiled on first visit
    scene();
    const P = { bright: program(gl, BRIGHT), gauss: program(gl, GAUSS), final: program(gl, FINAL) };
    const vao = gl.createVertexArray();
    const samples = opts.samples || 96, maxScale = opts.scale || Math.min(window.devicePixelRatio || 1, 1.5);
    const HOME = { yaw: 0.30, pitch: 0.07, dist: 5.6 }, TGT = [0, 1.18, 0];
    const cam = Object.assign({}, HOME, opts.camera);
    let tint = opts.tint || [0.03, 0.72, 0.84];
    let moveScale = Math.min(1, maxScale), T = null, frame = 0, raf = 0, dead = false, lastInput = -1e9, lastT = 0, cw = 0, ch = 0;

    function tex(w, h) {
      const t = gl.createTexture(), f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    }
    const free = (l) => l.forEach((x) => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); });
    function size(scale) {
      const w = Math.max(2, Math.round(canvas.clientWidth * scale)), h = Math.max(2, Math.round(canvas.clientHeight * scale));
      if (T && T.a.w === w && T.a.h === h) return;
      if (T) free([T.a, T.b, T.x, T.y]);
      const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
      T = { a: tex(w, h), b: tex(w, h), x: tex(bw, bh), y: tex(bw, bh) }; frame = 0;
    }
    function draw(p, out, set) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : canvas.width, out ? out.h : canvas.height);
      gl.useProgram(p.p); set(p.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t); };

    function render(aperture) {
      const b = LOCATIONS[place].bounds, c = Math.cos(cam.pitch), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
      const pos = [clamp(TGT[0] + Math.sin(cam.yaw) * c * cam.dist, b[0], b[1]), clamp(TGT[1] + Math.sin(cam.pitch) * cam.dist, 0.12, 3.25), clamp(TGT[2] + Math.cos(cam.yaw) * c * cam.dist, b[2], b[3])];
      const i = frame + 1, r = Math.sqrt(halton(i, 2)), a = 6.2831853 * halton(i, 3);
      gl.bindVertexArray(vao);
      draw(scene(), T.b, (u) => {
        bind(0, T.a); gl.uniform1i(u.uPrev, 0); gl.uniform2f(u.uRes, T.a.w, T.a.h);
        gl.uniform2f(u.uJit, frame ? halton(i, 5) - 0.5 : 0, frame ? halton(i, 7) - 0.5 : 0);
        gl.uniform2f(u.uLens, r * Math.cos(a), r * Math.sin(a)); gl.uniform1f(u.uAperture, aperture);
        gl.uniform3fv(u.uCam, pos); gl.uniform3fv(u.uTgt, TGT); gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uBlend, 1 / i);
      });
      const s = T.a; T.a = T.b; T.b = s; frame++;
      draw(P.bright, T.x, (u) => { bind(0, T.a); gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uOut, T.x.w, T.x.h); });
      for (const [from, to, dx, dy] of [[T.x, T.y, 1, 0], [T.y, T.x, 0, 1]]) draw(P.gauss, to, (u) => { bind(0, from); gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uOut, to.w, to.h); gl.uniform2f(u.uDir, dx, dy); });
      draw(P.final, null, (u) => { bind(0, T.a); bind(1, T.x); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uBloom, 1); gl.uniform2f(u.uOut, canvas.width, canvas.height); });
    }

    function fit() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (w === cw && h === ch) return;
      cw = w; ch = h; canvas.width = Math.max(2, Math.round(w * maxScale)); canvas.height = Math.max(2, Math.round(h * maxScale)); frame = 0;
    }
    function tick(now) {
      raf = 0; if (dead) return;
      fit();
      const moving = now - lastInput < 140, dt = now - lastT; lastT = now;
      if (moving) {
        // hold a smooth frame rate by trading resolution, never by stalling
        if (dt > 26 && dt < 400) moveScale = Math.max(0.3, moveScale * 0.85); else if (dt < 14) moveScale = Math.min(maxScale, moveScale * 1.03);
        moveScale = Math.round(moveScale * 40) / 40;
        size(moveScale); frame = 0; render(0);
      } else { size(maxScale); if (frame < samples) render(LOCATIONS[place].aperture); }
      if (opts.onProgress) opts.onProgress(frame, samples);
      if (moving || frame < samples) wake();                          // otherwise fully idle
    }
    function wake() { if (!raf && !dead && !opts.manual) raf = requestAnimationFrame(tick); }
    function touched() { lastInput = performance.now(); frame = 0; wake(); }

    const pts = new Map(); let pinch = 0;
    const on = {
      pointerdown(e) { pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ } },
      pointermove(e) {
        const p = pts.get(e.pointerId); if (!p) return;
        const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.dist = Math.min(6.4, Math.max(2.6, cam.dist * pinch / d)); pinch = d; }
        else { cam.yaw -= dx * 0.006; cam.pitch = Math.min(0.42, Math.max(-0.16, cam.pitch + dy * 0.004)); }
        touched();
      },
      pointerup(e) { pts.delete(e.pointerId); pinch = 0; }, pointercancel(e) { pts.delete(e.pointerId); pinch = 0; },
      wheel(e) { e.preventDefault(); cam.dist = Math.min(6.4, Math.max(2.6, cam.dist * Math.exp(e.deltaY * 0.001))); touched(); },
    };
    for (const k in on) canvas.addEventListener(k, on[k], { passive: false });
    const ro = new ResizeObserver(wake); ro.observe(canvas);
    wake();
    return {
      setTint(t) { tint = t; frame = 0; wake(); },
      setLocation(id) { if (!LOCATIONS[id] || id === place) return; place = id; Object.assign(cam, HOME); frame = 0; wake(); },
      get location() { return place; },
      reset() { Object.assign(cam, HOME); touched(); },
      renderStill(n, still = true) { fit(); size(maxScale); frame = 0; for (let i = 0; i < n; i++) render(still ? LOCATIONS[place].aperture : 0); gl.finish(); },
      get frame() { return frame; }, get scale() { return moveScale; },
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); for (const k in on) canvas.removeEventListener(k, on[k]); if (T) free([T.a, T.b, T.x, T.y]); },
    };
  }
  window.Aero = { mount, locations: Object.keys(LOCATIONS) };
})();
