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

  const vec3 LO = vec3(-5., 0., -4.5), HI = vec3(5., 3.6, 7.5);
  const vec3 PLANT = vec3(2.25, 0., -2.7), POD = vec3(-3.1, 0., -2.2);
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

  vec2 props(vec3 p){                       // x: distance, y: 1 white, 2 chrome, 3 leaf
    vec3 q=p-PLANT; vec2 r=vec2(1e5,1.);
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
    vec3 b=p-POD; b.y-=.42;                  // white shell seat with a lime cushion
    float o=length(b*vec3(1.,1.35,1.))-.78; float cut=length((b-vec3(.28,.5,.3))*vec3(1.,1.1,1.))-.66;
    float seat=smax(o*.72,-cut,.12); seat=max(seat,-p.y); if(seat<r.x) r=vec2(seat, cut<.05 ? 4. : 1.);
    return r;
  }

  // ---------- surroundings ----------
  vec3 outside(vec3 rd){
    float y=rd.y; vec3 c=mix(vec3(.62,.88,1.), vec3(.04,.36,.92), pow(sat(y*1.5),.6));
    if(y>0.){ vec2 u=rd.zx/(y+.22)*.9; float f=fbm(u+4.), g=smoothstep(.46,.72,f); c=mix(c, mix(vec3(1.),vec3(.8,.9,1.),smoothstep(.55,.8,f)), g*smoothstep(0.,.1,y)); }
    float hill=.035+.05*sin(atan(rd.z,rd.x)*3.+1.)+.02*sin(atan(rd.z,rd.x)*9.);
    if(y<hill){ float k=sat((hill-y)*4.); c=mix(vec3(.62,.90,.16), vec3(.16,.55,.03), k); c*=.85+.3*vn(rd.xz/max(hill+.03-y,.02)*.8); }
    return c*1.15;
  }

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

  float occ(vec3 p, vec3 n, vec3 c, float r){ vec3 d=c-p; float l=length(d); return sat(dot(n,d)/l)*r*r/(l*l); }

  vec3 floorBase(vec3 p){
    vec2 g=abs(fract(p.xz/1.6+.5)-.5); float seam=smoothstep(.4965,.499,max(g.x,g.y));
    vec3 c=vec3(.90,.93,.86)*(.95+.05*fbm(p.xz*vec2(.8,3.))); c*=1.-.16*seam;
    c=mix(c, vec3(.70,.90,.34), .30*exp(-(p.z-LO.z)*.45)+.22*exp(-(p.x-LO.x)*.6));  // lime bounce
    vec3 n=vec3(0,1,0); float o=occ(p,n,vec3(0.,.62,0.),.72)+.5*occ(p,n,HEAD,HR);
    c*=1.-.62*sat(o); c*=1.-.45*sat(occ(p,n,POD+vec3(0,.4,0),.62))-.25*sat(occ(p,n,PLANT+vec3(0,.92,0),.5));
    float l=length(p.xz); c*=mix(.42,1.,smoothstep(.50,.98,l));                     // contact shadow
    vec2 q=p.xz-vec2(-.55,.62); c=mix(c,uTint*vec3(1.05,1.25,1.2)+.12,.62*exp(-dot(q,q)*1.5)*smoothstep(.55,.95,l)); // light focused through the body
    return c;
  }

  float panel(vec2 xz){ vec2 e=(xz-vec2(-.35,1.7))/vec2(1.9,1.25); return length(e); }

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

  // ---------- intersections ----------
  float hitBody(vec3 ro, vec3 rd){
    vec2 b=sph(ro,rd,vec3(0.,.66,0.),.92); if(b.y<0.) return 1e5; float t=max(b.x,0.);
    for(int i=0;i<48;i++){ float d=body(ro+rd*t); if(d<.0006) return t; t+=d; if(t>b.y) break; } return 1e5; }
  float hitProps(vec3 ro, vec3 rd, out float m){
    float best=1e5; m=0.; vec2 a=sph(ro,rd,PLANT+vec3(0.,1.0,0.),1.22), b=sph(ro,rd,POD+vec3(0.,.42,0.),.95);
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
    if(!head) behind=mix(vec3(.88,.95,.90),behind,smoothstep(.02,.45,q.y));                                   // light floor seen through the base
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
    kind=0.; if(rd.y<0.){ float f=-ro.y/rd.y; P=ro+rd*f; if(all(greaterThan(P.xz,LO.xz))&&all(lessThan(P.xz,HI.xz))){ kind=1.; return floorBase(P); } }
    P=ro+rd*30.; return room(ro,rd);
  }

  vec3 bubbles(vec3 ro, vec3 rd, float tmax, vec3 c){
    const vec4 B[8]=vec4[8](vec4(1.15,2.35,.35,.20),vec4(-1.20,1.75,.55,.13),vec4(1.55,1.25,.75,.10),vec4(-1.65,2.65,-.7,.27),
      vec4(-.95,.55,1.25,.07),vec4(.85,2.95,-.9,.13),vec4(2.05,2.75,-1.6,.30),vec4(-.80,2.75,.2,.08));
    for(int i=0;i<8;i++){ vec2 s=sph(ro,rd,B[i].xyz,B[i].w); if(s.x<0.||s.x>tmax) continue;
      vec3 p=ro+rd*s.x, n=(p-B[i].xyz)/B[i].w; float v=sat(-dot(n,rd)), F=.05+.8*pow(1.-v,3.);
      vec3 film=.6+.4*cos(6.283*(v*1.5+n.y*.35+vec3(0.,.33,.67))); vec3 r=reflect(rd,n);
      c=mix(c,min(room(p,r),vec3(1.5))*mix(vec3(1.),film,.6),F);
      if(r.y>0.){ vec2 h=(p+r*((HI.y-p.y)/r.y)).xz; c=mix(c,vec3(1.1),.75*smoothstep(1.,.9,panel(h))); }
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
      float F=.13+.80*pow(1.-sat(-rd.y),4.); vec3 Q; float k2; vec3 r=reflect(rd,vec3(0,1,0)); vec3 rc=trace(P+vec3(0.,.002,0.),r,true,Q,k2);
      if(k2!=2.) rc=bubbles(P,r,30.,rc); c=mix(c,min(rc,vec3(1.5)),F*.80); }
    c=bubbles(ro,rd,length(P-ro),c);
    outColor=vec4(mix(texelFetch(uPrev,ivec2(gl_FragCoord.xy),0).rgb,min(c,vec3(4.)),uBlend),1.);
  }`;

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
    const P = { scene: program(gl, SCENE), bright: program(gl, BRIGHT), gauss: program(gl, GAUSS), final: program(gl, FINAL) };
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
      const c = Math.cos(cam.pitch), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
      const pos = [clamp(TGT[0] + Math.sin(cam.yaw) * c * cam.dist, -4.7, 4.7), clamp(TGT[1] + Math.sin(cam.pitch) * cam.dist, 0.12, 3.4), clamp(TGT[2] + Math.cos(cam.yaw) * c * cam.dist, -4.1, 7.2)];
      const i = frame + 1, r = Math.sqrt(halton(i, 2)), a = 6.2831853 * halton(i, 3);
      gl.bindVertexArray(vao);
      draw(P.scene, T.b, (u) => {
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
      } else { size(maxScale); if (frame < samples) render(0.05); }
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
      reset() { Object.assign(cam, HOME); touched(); },
      renderStill(n, still = true) { fit(); size(maxScale); frame = 0; for (let i = 0; i < n; i++) render(still ? 0.05 : 0); gl.finish(); },
      get frame() { return frame; }, get scale() { return moveScale; },
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); for (const k in on) canvas.removeEventListener(k, on[k]); if (T) free([T.a, T.b, T.x, T.y]); },
    };
  }
  window.Aero = { mount };
})();
