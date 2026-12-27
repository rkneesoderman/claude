'use strict';
// Draws the baked room. No rays are traced here: light, reflections, sky, water and caustics are read from ../baked files.
const COMMON=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;
uniform vec3 uEye;uniform float uUnder,uExp,uFrame;uniform vec3 uFog,uSun;
const float W=-.1;const vec3 R0=vec3(-4.5,0.,-7.),R1=vec3(4.5,3.8,3.6),MID=vec3(0.,1.35,-1.5);const vec4 PL=vec4(-2.1,-5.,2.1,-.5);
// Water makes things below it look nearer the surface
vec3 lift(vec3 p){if(uUnder<.5&&p.y<W&&p.x>PL.x-.4&&p.x<PL.z+.4&&p.z>PL.y-.4&&p.z<PL.w+.4)p.y=W+(p.y-W)*.76;return p;}`;
const FRAG=COMMON+`
out vec4 o;uniform samplerCube uCube;uniform float uSkyR;uniform sampler2DArray uWaves;
vec3 tone(vec3 c){c*=uExp;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);return pow(c,vec3(1./2.2))+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;}
vec3 env(vec3 p,vec3 r){p=clamp(p,R0+.01,R1-.01);r+=vec3(lessThan(abs(r),vec3(1e-4)))*2e-4;vec3 k=max((R0-p)/r,(R1-p)/r);
  vec3 c=texture(uCube,p+r*min(k.x,min(k.y,k.z))-MID).rgb;return c*c*uSkyR;}
vec2 slope(vec2 p){p/=2.25;float a=floor(uFrame),f=uFrame-a;return(mix(texture(uWaves,vec3(p,a)).rg,texture(uWaves,vec3(p,mod(a+1.,64.))).rg,f)-.502)/2.5;}
vec3 wet(vec3 c,vec3 p){ // colour lost to the water on the way to the eye
  if(p.y>=W&&uUnder<.5)return c;vec3 d=uEye-p;float l=length(d),s;
  if(uUnder>.5)s=l;else{float k=d.y/l;s=(W-p.y)/sqrt(1.-(1.-k*k)/1.77);}
  vec3 a=exp(-min(s,8.)*vec3(.55,.09,.07));return c*a+uFog*(1.-a);}`;
const BALLS_GLSL=`
uniform vec4 S[10];uniform vec4 M[10];uniform int uN;uniform vec3 uLamp,uLampC;
// Glass bends light inward: a pale, soft-edged shadow with a bright middle. k: 0 at the centre, 1 at the rim
vec3 glass(float k,vec3 c){float e=1.-smoothstep(.45,1.3,k);return mix(vec3(1.),c*.42,e)+c*1.3*exp(-k*k*14.);}
// Balls move, so their contact shadows and the lamp's glow are the only light worked out per frame
void shadows(vec3 p,vec3 n,float sunShare,int me,inout vec3 c,vec3 raw){
  vec3 L=p.y<W?normalize(vec3(uSun.xz/1.33,sqrt(1.-(1.-uSun.y*uSun.y)/1.77)).xzy):uSun;
  vec3 lv=uLamp-p;float ld=length(lv);lv/=ld;float lam=max(dot(n,lv),0.),ao=1.,lt=1.;vec3 st=vec3(1.);
  for(int i=0;i<uN;i++){if(i==me)continue;vec3 q=S[i].xyz-p;float r=S[i].w,d2=dot(q,q);bool g=M[i].w==2.;
    if(M[i].w!=3.)ao*=1.-clamp(max(dot(n,q)*inversesqrt(d2)+.1,0.)*r*r/d2,0.,1.)*(g?.4:.85);
    float b=dot(q,L);if(sunShare>.01&&b>0.){float x=sqrt(max(d2-b*b,0.)),w=.014*b+.003,sh=smoothstep(r-w,r+w,x);st*=g?glass(x/r,M[i].rgb):vec3(sh);}
    b=dot(q,lv);if(M[i].w!=3.&&b>0.&&b<ld){float x=sqrt(max(d2-b*b,0.)),w=.08*b/ld+.004;lt*=g?glass(x/r,vec3(1.)).g:smoothstep(r-w,r+w,x);}}
  c=c*(1.-sunShare)*ao+c*sunShare*st+uLampC*lam*lt/(ld*ld+.03);}`;

const VS_ROOM=COMMON+`
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aU;layout(location=3)in vec3 aC;layout(location=4)in vec3 aM;
uniform mat4 uVP;out vec3 vP,vC;flat out vec3 vN0;out vec3 vN;out vec4 vU;flat out vec3 vM;
void main(){vP=aP;vN=aN;vN0=aN;vU=aU;vC=aC;vM=aM;gl_Position=uVP*vec4(lift(aP),1.);}`;
const FS_ROOM=FRAG+BALLS_GLSL+`
in vec3 vP,vC;flat in vec3 vN0;in vec3 vN;in vec4 vU;flat in vec3 vM; // vM: tint variation, grout, gloss
uniform sampler2D uLight,uShare,uTile;uniform sampler2DArray uCaus;uniform float uRange,uPool;
float caus(vec2 p){p/=2.25;float a=floor(uFrame),f=uFrame-a,c=mix(texture(uCaus,vec3(p,a)).r,texture(uCaus,vec3(p,mod(a+1.,64.))).r,f);return c*c*6.;}
float box(vec2 p,vec2 c,vec2 h,vec2 w){vec2 d=smoothstep(h+w,h-w,abs(p-c));return d.x*d.y;}
void main(){
  vec3 n=normalize(vN),p=vP,d=normalize(p-uEye);
  if(vM.x<0.){o=vec4(tone(wet(vC*uPool,p)),1.);return;}
  vec4 u=vU;vec2 off=vec2(0.);
  if(p.y<W&&uUnder<.5){ // look through the ripples
    vec3 a=lift(p);vec2 q=mix(a.xz,uEye.xz,(W-a.y)/(uEye.y-a.y)),e=min(p.xz-PL.xy,PL.zw-p.xz);
    off=slope(q)*(W-p.y)*1.5;
    if(n.y>.5)off*=smoothstep(0.,.12,min(e.x,e.y));else{float al=abs(n.x)>.5?off.y:off.x,m=abs(n.x)>.5?e.y:e.x;off=vec2(al*smoothstep(0.,.12,m),0.);}
    u+=vec4(off*88./2048.,off/.6);}
  vec3 s=texture(uLight,u.xy).rgb,l=s*s*uRange;vec2 sh=texture(uShare,u.xy).rg;
  if(sh.r>.01){vec2 q;if(uPool>1.&&p.y>W)q=p.xz*.45+p.y*.5;else if(p.y<W)q=p.xz+off+uSun.xz/1.33/sqrt(1.-(1.-uSun.y*uSun.y)/1.77)*(W-p.y);else q=p.xz+uSun.xz*(p.y-W)/uSun.y;
    l*=1.+sh.r*(caus(q)-1.)*(uPool>1.?.7:1.);}
  shadows(p,n,sh.g,-1,l,l);
  vec3 c=vC;vec3 T=texture(uTile,u.zw).rgb;vec2 t=vec2(vM.y<1.5&&n.y>.5&&p.y<.1?T.b:T.r,T.g);
  if(vM.y>1.5&&n.y>.5){vec2 q=p.xz+off,w=fwidth(q)*.7+.002;float k=max(box(q,vec2(0.,-2.75),vec2(.225,1.8),w),max(box(q,vec2(0.,-4.475),vec2(.6,.075),w),box(q,vec2(0.,-1.025),vec2(.6,.075),w)));c=mix(vec3(.30,.74,.75),vec3(.03,.17,.32),k);}
  c*=1.-vM.x*t.g;if(vM.y>.5)c=mix(c,vM.y>1.5?vec3(.72,.80,.78):vec3(.55,.55,.52),t.r*.75);
  c*=l;
  if(vM.z>0.&&uUnder<.5){float f=(.035+.6*pow(1.-clamp(-dot(n,d),0.,1.),5.))*(1.-t.r*.8);c+=env(p,reflect(d,n))*f;}
  o=vec4(tone(wet(c,p)),1.);}`;

const VS_BALL=COMMON+`
layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec4 uB;out vec3 vP,vN;
void main(){vN=aP;vP=uB.xyz+aP*uB.w;gl_Position=uVP*vec4(lift(vP),1.);}`;
const FS_BALL=FRAG+BALLS_GLSL+`
in vec3 vP,vN;uniform vec4 uB,uK;uniform vec3 uAmb[6];uniform mat3 uBeach;uniform int uMe;
vec3 beach(vec3 n){vec3 q=n*uBeach;float a=atan(q.z,q.x)/6.28318+.5;int k=int(floor(a*6.));if(abs(q.y)>.965)return vec3(.95);
  return k==0?vec3(.92,.16,.10):k==2?vec3(.98,.70,.08):k==4?vec3(.04,.35,.75):vec3(.94,.94,.92);}
vec3 look(vec3 p,vec3 r){
  float t=1e3;int h=-1;for(int i=0;i<uN;i++){if(i==uMe||M[i].w==2.)continue;vec3 q=S[i].xyz-p;float b=dot(q,r),e=S[i].w*S[i].w-dot(q,q)+b*b;if(b>0.&&e>0.&&b-sqrt(e)<t){t=b-sqrt(e);h=i;}}
  if(h>=0){vec3 q=p+r*t,n=(q-S[h].xyz)/S[h].w;vec4 m=M[h];if(m.w==3.)return m.rgb*(2.+2.*uLampC.r);if(m.w==1.)return env(q,reflect(r,n))*m.rgb;vec3 a=textureLod(uCube,n,6.).rgb;return a*a*uSkyR*(m.w==4.?beach(n):m.rgb);}
  vec3 c=env(p,r);if(r.y<-.05&&uB.y>0.){t=p.y/-r.y;vec2 q=p.xz+r.xz*t-uB.xz;c*=1.-.8*clamp(uB.w*uB.w/(dot(q,q)+uB.y*uB.y),0.,1.);}return c;}
void main(){
  vec3 n=normalize(vN),d=normalize(vP-uEye),c;float k=clamp(-dot(n,d),0.,1.),F=.04+.96*pow(1.-k,5.);
  if(uK.w==1.)c=look(vP,reflect(d,n))*mix(uK.rgb,vec3(1.),pow(1.-k,5.));
  else if(uK.w==2.){bool u=vP.y<W;float e=u?1.33:1.;vec3 f=refract(d,n,e/1.5);float l=-2.*dot(n,f);vec3 n2=normalize(n+f*l),g=refract(f,-n2,1.5/e);if(dot(g,g)<.5)g=reflect(f,-n2);
    c=look(uB.xyz+n2*uB.w,g)*(1.-F)*mix(vec3(1.),uK.rgb,min(l*.5,1.))+look(vP,reflect(d,n))*F;}
  else if(uK.w==3.)c=uK.rgb*(1.6+1.6*k)*(.6+uLampC.r);
  else{vec3 q=n*n,l=(n.x>0.?uAmb[0]:uAmb[1])*q.x+(n.y>0.?uAmb[2]:uAmb[3])*q.y+(n.z>0.?uAmb[4]:uAmb[5])*q.z;shadows(vP,n,0.,uMe,l,l);
    c=(uK.w==4.?beach(n):uK.rgb)*l*(1.-F)+look(vP,reflect(d,n))*F;}
  o=vec4(tone(wet(c,vP)),1.);}`;

const VS_WATER=COMMON+`
uniform mat4 uVP;out vec3 vP;void main(){vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1);vP=vec3(mix(PL.x,PL.z,u.x),W,mix(PL.y,PL.w,u.y));gl_Position=uVP*vec4(vP,1.);}`;
const FS_WATER=FRAG+`
in vec3 vP;uniform vec4 uRing[6];
void main(){vec2 s=slope(vP.xz)*1.35;
  for(int i=0;i<6;i++){vec4 g=uRing[i];if(g.w<=0.)continue;vec2 q=vP.xz-g.xy;float l=length(q)+1e-3,h=l-.6*g.z;s+=q/l*cos(h*34.)*exp(-h*h*26.-g.z*1.2)*g.w*.32/(.35+l);}
  vec3 n=normalize(vec3(-s.x,1.,-s.y)),d=normalize(vP-uEye);
  if(uUnder>.5){float k=clamp(dot(n,d),0.,1.),F=1.-smoothstep(.62,.72,k);o=vec4(tone(uFog*1.6+vec3(.02)*k)*F,F*.92);return;}
  vec3 r=reflect(d,n);r.y=max(r.y,.02);float F=.02+.98*pow(1.-clamp(-dot(n,d),0.,1.),5.);
  o=vec4(tone(env(vP,r)*F),F);}`;

const VS_SKY=COMMON+`
uniform mat4 uCam;uniform vec4 uProj;out vec3 vD;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;vD=mat3(uCam)*vec3((q+uProj.zw)/uProj.xy,-1.);gl_Position=vec4(q,1.,1.);}`;
const FS_SKY=FRAG+`
in vec3 vD;uniform sampler2D uSky,uSoft;uniform sampler2DArray uSea;uniform float uSeaF,uT,uHaze;uniform vec3 uGlit,uDeep;
vec2 at(vec3 d){return vec2(atan(d.z,d.x)/6.2831853,.5-asin(clamp(d.y,-1.,1.))/3.14159265);}
vec3 up(vec3 d){vec3 c=textureLod(uSoft,at(normalize(d)),0.).rgb;return c*c*uSkyR*.25;}
// mean slope and roughness of the water under this pixel, from the baked loop
vec3 sea(vec2 p,vec2 gx,vec2 gy){float a=floor(uSeaF);vec3 s=mix(textureGrad(uSea,vec3(p,a),gx,gy).rgb,textureGrad(uSea,vec3(p,mod(a+1.,64.)),gx,gy).rgb,uSeaF-a);
  vec2 m=(s.rg-.502)*1.2;return vec3(m,max(s.b*.36-dot(m,m),0.));}
void main(){
  vec3 d=normalize(vD);
  if(d.y>0.){vec3 c=textureLod(uSky,at(d),0.).rgb;o=vec4(tone(c*c*uSkyR),1.);return;}
  float h=uEye.y+9.,e=max(-d.y,2e-4),t=h/e;vec2 p=uEye.xz+d.xz*t;
  // size of this pixel on the water, long and thin towards the horizon
  float a=length(fwidth(vD))/length(vD)*.6;vec2 f=normalize(d.xz),gx=f*a*t/e,gy=vec2(-f.y,f.x)*a*t;
  mat2 R=mat2(.83,.56,-.56,.83);
  vec3 s=sea(p/48.,gx/48.,gy/48.),q=sea(R*p/139.,R*gx/139.,R*gy/139.);q.xy=q.xy*R;
  float gust=texture(uWaves,vec3(p/900.+uT*.002,0.),2.).r+texture(uWaves,vec3(p.yx/370.-uT*.003,9.),2.).g-1.; // wind patches
  float calm=clamp(.85+gust*1.1,.45,1.3);
  vec2 m=(s.xy+q.xy*.7)*calm;float v=(s.z+q.z*.49)*calm*calm;
  float near=smoothstep(140.,10.,t);if(near>0.){m+=slope(p*.55)*1.1*near;}v+=.0025+.004*(1.-near);
  vec3 n=normalize(vec3(-m.x,1.,-m.y));
  float c=max(dot(n,-d),.02),sg=sqrt(v),F=.02+.98*pow(1.-c,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 r=reflect(d,n);r.y=abs(r.y)+sg*.9;
  vec3 col=uDeep*(1.+2.2*max(dot(m,-f),0.))*(1.-F)+up(r)*F;
  // sun or moon glitter: the share of tiny wave facets tilted just right
  vec3 k=normalize(uSun-d);vec2 z=k.xz/k.y+m;float g=exp(-dot(z,z)/(2.*v+.001))/(3.1416*(2.*v+.001));
  float l=.3*3.1416*(.02+.98*pow(1.-clamp(-dot(d,k),0.,1.),5.))*g/(4.*max(e,.12)*pow(k.y,4.));col+=uGlit*l/(1.+l*.7);
  // haze thickens with distance, with mist drifting over the water
  float mist=texture(uWaves,vec3(p/2600.+uT*vec2(.0012,.0007),20.),1.).r+texture(uWaves,vec3(p/1100.-uT*.0011,40.),1.).g-1.;
  float fog=1.-exp(-t/uHaze*clamp(1.+mist*4.5,.3,3.5));
  o=vec4(tone(mix(col,up(vec3(d.x,.004,d.z)),fog)),1.);}`;

// Beams: ribbons that turn to face the eye
const VS_BEAM=COMMON+`
layout(location=0)in vec3 a;layout(location=1)in vec3 b;layout(location=2)in vec3 k;layout(location=3)in vec3 c;
uniform mat4 uVP;out vec3 vc;out vec3 vk;
void main(){vec3 A=lift(a),B=lift(b),p=mix(A,B,k.y*.5+.5),s=cross(B-A,uEye-p);p+=s/max(length(s),1e-6)*k.x*abs(k.z);vc=c;vk=k;gl_Position=uVP*vec4(p,1.);}`;
const FS_BEAM=`#version 300 es
precision highp float;in vec3 vc,vk;out vec4 o;
void main(){float s=vk.x*vk.x,e=vk.z<0.?vk.y*vk.y:0.;float g=max(exp(-4.*(s+e))-.018,0.),k=exp(-60.*(s+e));o=vec4(vc*min(g*.75+k*.6,1.)+k*.2*vc.g,min(g*.85+k*.3,.95))*(vk.z<-.2?.45:1.);}`;
const VS_SIGN=`#version 300 es
uniform mat4 uVP;uniform mat4 uM;out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=uVP*uM*vec4((u.x-.5)*1.5,(u.y-.5)*1.09,0.,1.);}`;
const FS_SIGN=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uTex;void main(){o=texture(uTex,vec2(u.x,1.-u.y));}`;
