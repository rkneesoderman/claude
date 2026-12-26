'use strict';
// The ray tracer. One full-screen triangle; every pixel solves the scene mathematically.
// Dimensions here must match ROOM in world.js.
const VS_FULL=`#version 300 es
out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}`;

const FS_TRACE=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 v;out vec4 outC;
uniform mat4 uCam;uniform vec4 uProj;uniform vec2 uZ;      // camera to world; P[0],P[5],P[8],P[9]; P[10],P[14]
uniform vec4 S[10];uniform vec4 M[10];uniform int uN;       // balls: centre+radius, colour+kind
uniform mat3 uBeach;uniform sampler2D uWater;               // water: height, slope x, slope z, focus
uniform vec3 uSun,uSunC,uZen,uHor,uBase,uLamp,uLampC;
uniform float uPix,uExp,uNight,uT;uniform int uSteps,uGloss;
const vec3 R0=vec3(-4.5,0.,-7.),R1=vec3(4.5,3.8,3.6);
const vec4 PL=vec4(-2.1,-5.,2.1,-.5);
const float PD=1.,W=-.1,WT=.4,CR=.26;
const vec2 OC=vec2(0.,-2.7),C0=vec2(-2.8,-5.35),C1=vec2(2.8,-5.35);
const vec3 B0=vec3(-2.9,0.,.25),B1=vec3(-1.15,.7,.8);

float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
bool inPool(vec2 p){return p.x>PL.x&&p.x<PL.z&&p.y>PL.y&&p.y<PL.w;}
vec4 water(vec2 p){return texture(uWater,(p-PL.xy)/(PL.zw-PL.xy));}

float boxExit(vec3 o,vec3 d,vec3 lo,vec3 hi,out vec3 n){
  vec3 t=max((lo-o)/d,(hi-o)/d);
  if(t.x<t.y&&t.x<t.z){n=vec3(-sign(d.x),0.,0.);return t.x;}
  if(t.y<t.z){n=vec3(0.,-sign(d.y),0.);return t.y;}
  n=vec3(0.,0.,-sign(d.z));return t.z;}

// Which round opening does a point on a wall belong to? c: offset from its centre, r: radius (0 = solid wall)
float opening(vec3 q,vec3 n,vec3 d,out vec2 c,out vec2 e,out float a){
  if(n.y<0.){c=q.xz-OC;e=d.xz;a=abs(d.y);return 1.5;}
  if(n.x<0.){c=vec2(q.y-1.9,q.z+1.7-2.7*clamp(round((q.z+1.7)/2.7),-1.,1.));e=d.yz;a=abs(d.x);return .95;}
  if(n.z>0.){c=q.xy-vec2(0.,1.95);e=d.xy;a=abs(d.z);return 1.5;}
  c=e=vec2(9.);a=1.;return 0.;}

float room(vec3 o,vec3 d,out vec3 n,out int id){
  float t=0.;
  if(o.y<-1e-4){
    t=boxExit(o,d,vec3(PL.x,-PD,PL.y),vec3(PL.z,0.,PL.w),n);
    if(n.y>-.5){id=1;return t;}
  }
  vec3 p=o+d*t;t+=boxExit(p,d,R0,R1,n);vec3 q=o+d*t;
  if(n.y>.5){
    if(inPool(q.xz)){id=1;return t+boxExit(q,d,vec3(PL.x,-PD,PL.y),vec3(PL.z,1.,PL.w),n);}
    id=0;return t;}
  id=n.y<-.5?4:2;
  vec2 c,e;float a,r=opening(q,n,d,c,e,a);
  if(dot(c,c)<r*r){
    float ee=dot(e,e)+1e-9,b=dot(c,e),s=(-b+sqrt(max(0.,b*b-ee*(dot(c,c)-r*r))))/ee;
    if(s>WT/a){id=-1;return 1e3;}
    vec2 m=-(c+e*s)/r;id=3;
    n=n.y<0.?vec3(m.x,0.,m.y):n.x<0.?vec3(0.,m):vec3(m,0.);
    return t+s;}
  return t;}

void column(vec3 o,vec3 d,vec2 C,inout float t,inout vec3 n,inout int id){
  vec2 oc=o.xz-C;float a=dot(d.xz,d.xz),b=dot(oc,d.xz),h=b*b-a*(dot(oc,oc)-CR*CR);
  if(h>0.){float s=(-b-sqrt(h))/a;if(s>1e-4&&s<t&&o.y+d.y*s>0.){t=s;vec2 m=(oc+d.xz*s)/CR;n=vec3(m.x,0.,m.y);id=5;}}}

// Nearest hit. tq: nearest hit ignoring glass and water, used so beams show inside them.
float scene(vec3 o,vec3 d,out vec3 n,out int id,out float tq){
  float t=room(o,d,n,id);
  column(o,d,C0,t,n,id);column(o,d,C1,t,n,id);
  vec3 a=(B0-o)/d,b=(B1-o)/d,mn=min(a,b),mx=max(a,b);
  float s=max(mn.x,max(mn.y,mn.z));
  if(s>1e-4&&s<t&&s<min(mx.x,min(mx.y,mx.z))){t=s;id=6;n=-sign(d)*vec3(equal(mn,vec3(s)));}
  tq=t;
  for(int i=0;i<uN;i++){
    vec3 oc=o-S[i].xyz;float q=dot(oc,d);vec3 f=oc-q*d;float h=S[i].w*S[i].w-dot(f,f);
    if(h>0.){float s=-q-sqrt(h);if(s>1e-4){if(M[i].w!=2.)tq=min(tq,s);if(s<t){t=s;id=10+i;}}}}
  if(id>=10)n=(o+d*t-S[id-10].xyz)/S[id-10].w;
  float w=(W-o.y)/d.y;
  if(w>1e-4&&w<t&&inPool(o.xz+d.xz*w)){t=w;id=7;n=vec3(0.,1.,0.);}
  return t;}

vec3 sky(vec3 d){
  float s=max(dot(d,uSun),0.);
  if(d.y<0.){ // the sea
    vec2 p=d.xz/(-d.y+.004);float g=noise(p*vec2(3.,9.)+uT*.4)*exp(d.y*-1.)*smoothstep(-.0,-.12,d.y);
    vec3 c=mix(uHor,uZen*vec3(.18,.42,.45)+uHor*.05,clamp(pow(-d.y,.35)*1.5,0.,1.));
    float glit=pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.),60.);
    return c*(1.+.25*g)+uSunC*glit*g*.25;}
  vec3 c=mix(uHor,uZen,pow(min(d.y*1.25,1.),.55));
  vec2 p=d.xz/(d.y+.12)*1.3+uT*.006;
  float k=noise(p)*.55+noise(p*2.3+4.)*.3+noise(p*5.1)*.15;
  c=mix(c,uHor*1.1+uSunC*.09,smoothstep(.48,.85,k)*.75*smoothstep(0.,.12,d.y));
  c+=uSunC*(pow(s,40.)*.06+pow(s,900.)*1.2+smoothstep(.99955,.9998,s)*9.);
  if(uNight>0.){vec3 g=d*90.;vec3 f=floor(g);float r=h21(f.xy+f.z*17.3);c+=uNight*step(.992,r)*smoothstep(.45,.05,length(g-f-.5))*(r-.99)*70.;}
  return c;}

float sunVis(vec3 p){
  vec3 n;float t=max(boxExit(p,uSun,R0,R1,n),0.);vec2 c,e;float a,r=opening(p+uSun*t,n,uSun,c,e,a);
  float x=max(length(c),length(c+e*WT/a))-r,w=.004+.007*t;
  return 1.-smoothstep(-w,w,x);}

float grid(vec2 u,float w,float g){
  vec2 f=abs(fract(u)-.5),a=smoothstep(.5-g-w,.5-g+w,f);
  return mix(max(a.x,a.y),4.*g,smoothstep(.25,.7,w));}

float disc(vec3 p,vec3 n,vec3 C,vec3 N,float r){
  vec3 q=C-p;float d2=dot(q,q),l=inversesqrt(d2);
  return max(dot(n,q)*l*.85+.15,0.)*max(dot(N,q)*l,0.)*r*r/(d2+r*r);}

float colSh(vec3 p,vec3 L,vec2 C){vec2 e=normalize(L.xz),q=C-p.xz;float b=dot(q,e);
  return b<0.?1.:smoothstep(CR-.02*b-.005,CR+.02*b+.005,abs(q.x*e.y-q.y*e.x));}

// Light arriving at a surface point
vec3 light(vec3 p,vec3 n,int id){
  bool pool=p.y<-1e-3,wet=p.y<W;
  vec3 lo=pool?vec3(PL.x,-PD,PL.y):R0,hi=pool?vec3(PL.z,9.,PL.w):R1;
  vec3 a=max(min(p-lo,hi-p),0.)+abs(n)*9.;if(id==3)a=vec3(9.);
  vec3 k=1.-.42*exp(-3.5*a);float ao=k.x*k.y*k.z;
  if(id!=6){vec3 q=max(max(B0-p,p-B1),0.);ao*=1.-.55*exp(-6.*length(q));}
  if(id!=5){ao*=1.-.4*exp(-6.*max(length(p.xz-C0)-CR,0.));ao*=1.-.4*exp(-6.*max(length(p.xz-C1)-CR,0.));}
  float E=disc(p,n,vec3(OC.x,3.8,OC.y),vec3(0,1,0),1.5)+disc(p,n,vec3(0.,1.95,-7.),vec3(0,0,-1),1.5)
    +disc(p,n,vec3(4.5,1.9,-4.4),vec3(1,0,0),.95)+disc(p,n,vec3(4.5,1.9,-1.7),vec3(1,0,0),.95)+disc(p,n,vec3(4.5,1.9,1.),vec3(1,0,0),.95);
  vec3 L=uSun;float sun=0.,foc=1.,sunOn=step(.001,uSunC.r);
  if(sunOn>0.){
    if(pool){
      if(wet)L=normalize(vec3(uSun.x/1.33,sqrt(1.-(1.-uSun.y*uSun.y)/1.77),uSun.z/1.33));
      float s=((wet?W:0.)-p.y)/L.y;vec3 q=p+L*s;
      if(inPool(q.xz)){sun=sunVis(q);if(wet)foc=water(q.xz).w;}
    }else sun=sunVis(p);
    sun*=max(dot(n,L),0.);
    if(sun>0.){
      sun*=colSh(p,L,C0)*colSh(p,L,C1);
      if(id!=6||n.y<.5){vec3 u=(B0-p)/L,w=(B1-p)/L,mn=min(u,w),mx=max(u,w);
        float s=max(max(mn.x,mn.y),mn.z),e=min(min(mx.x,mx.y),mx.z);if(e>max(s,.002))sun*=1.-smoothstep(0.,.03,e-max(s,0.));}}
  }
  vec3 lv=uLamp-p;float ld=length(lv);lv/=ld;float lam=max(dot(n,lv),0.);
  vec3 sT=vec3(1.),lT=vec3(1.);
  for(int i=0;i<uN;i++){
    if(id==10+i)continue;
    vec3 q=S[i].xyz-p;float r=S[i].w,d2=dot(q,q);
    if(r<=0.)continue;
    bool gl=M[i].w==2.;
    if(M[i].w!=3.)ao*=1.-clamp(max(dot(n,q)*inversesqrt(d2)+.1,0.)*r*r/d2,0.,1.)*(gl?.35:.85);
    float b=dot(q,L);
    if(sun>0.&&b>0.){float x=sqrt(max(d2-b*b,0.)),w=.012*b+.002,sh=smoothstep(r-w,r+w,x);
      if(gl)sT*=mix(M[i].rgb*(.3+2.6*smoothstep(r*.55,0.,x)),vec3(1.),sh);else sT*=sh;}
    b=dot(q,lv);
    if(lam>0.&&M[i].w!=3.&&b>0.&&b<ld){float x=sqrt(max(d2-b*b,0.)),w=.08*b/ld+.004,sh=smoothstep(r-w,r+w,x);
      if(gl)lT*=mix(M[i].rgb*(.35+1.8*smoothstep(r*.5,0.,x)),vec3(1.),sh);else lT*=sh;}
  }
  vec3 c=(uBase*(.8+.2*n.y)+(uZen*.5+uHor*.7)*E*1.5)*ao;
  if(pool)c*=vec3(.7,.95,1.);
  c+=uSunC*sun*foc*sT;
  if(id<10||M[id-10].w!=3.)c+=uLampC*lam*lT/(ld*ld+.03);
  if(!pool&&sunOn>0.){ // sunlight thrown back up by the ripples
    vec3 r=vec3(uSun.x,-uSun.y,uSun.z);float g=max(dot(n,r),0.);
    if(g>0.){vec3 q=p+r*((p.y-W)/uSun.y);if(inPool(q.xz)){float f=water(q.xz).w;c+=uSunC*g*f*f*.16*sunVis(q);}}}
  return c;}

vec3 surface(vec3 p,inout vec3 n,vec3 d,int id,float dist){
  float foot=dist*uPix/max(abs(dot(n,d)),.12);vec2 u;
  if(id==5){vec2 C=p.x<0.?C0:C1;u=vec2(atan(p.z-C.y,p.x-C.x)*CR,p.y);}
  else if(id==3){u=vec2(dot(p,vec3(.7,.3,.6)),dot(p,vec3(.3,.8,-.5)));return vec3(.86,.85,.82);}
  else u=abs(n.y)>.5?p.xz:abs(n.x)>.5?p.zy:p.xy;
  if(id==4)return vec3(.88,.87,.84);
  if(id==1){
    u/=.075;float w=foot/.075,g=grid(u,w,.05),r=h21(floor(u)),f=1.-smoothstep(.3,1.2,w);
    vec3 c=mix(vec3(.10,.50,.56),vec3(.30,.74,.75),mix(.5,r,f*.8));
    if(p.y>-.15)c=mix(vec3(.02,.16,.30),vec3(.05,.24,.42),r);
    if(n.y>.5&&(abs(p.x)<.2&&p.z>-4.4&&p.z<-1.1||abs(abs(p.z+2.75)-1.65)<.1&&abs(p.x)<.6))c=vec3(.02,.13,.26);
    return mix(c,vec3(.72,.80,.78),g*.8);}
  float T=id==5?.0817:.15;if(id==0||id==2)T=id==0?.3:.15;
  if(id==6)T=.0875;
  u/=T;float w=foot/T,g=grid(u,w,id==0?.012:.022),f=1.-smoothstep(.2,.8,w);vec2 k=floor(u);float r=h21(k);
  vec3 c=vec3(.90,.89,.85)*(1.-.07*r*f);
  if(id==0){vec2 e=max(PL.xy-p.xz,p.xz-PL.zw);float m=max(e.x,e.y);if(m<.3)c=mix(vec3(.93,.55,.46),vec3(.86,.46,.38),r*f);}
  if(id==2){float y=k.y;if(abs(y-7.)<.5)c=vec3(.05,.42,.48);if(y<.5)c=vec3(.05,.35,.42);}
  if(id==6)c=mix(vec3(.05,.42,.48),vec3(.09,.52,.57),r*f);
  vec3 j=vec3(r,h21(k+7.1),h21(k+3.7))-.5;n=normalize(n+j*.012*f);
  return mix(c,vec3(.55,.55,.52),g*.75);}

vec3 beach(vec3 n){vec3 q=n*uBeach;float a=atan(q.z,q.x)/6.28318+.5;int k=int(floor(a*6.));
  if(abs(q.y)>.965)return vec3(.95);
  return k==0?vec3(.92,.16,.10):k==2?vec3(.98,.70,.08):k==4?vec3(.04,.35,.75):vec3(.94,.94,.92);}

vec3 trace(vec3 o,vec3 d,out float tq){
  vec3 col=vec3(0.),thr=vec3(1.),so,sd,sw;bool has=false,busy=true;float dist=0.,sdist=0.;tq=1e3;
  for(int i=0;i<uSteps;i++){
    vec3 n;int id;float q,t=scene(o,d,n,id,q);
    bool under=o.y<W&&inPool(o.xz),stop=false;
    if(i==0){tq=q; // glow around the lamp
      vec3 l=uLamp-o;float b=clamp(dot(l,d),0.,min(t,20.));vec3 x=l-d*b;col+=uLampC*.0016/(dot(x,x)+.012);}
    if(under){vec3 a=exp(-min(t,9.)*vec3(.55,.09,.07));col+=thr*(1.-a)*uBase*vec3(.05,.35,.38);thr*=a;}
    dist+=min(t,50.);vec3 p=o+d*t,ref=reflect(d,n),psh=vec3(0.),pw=vec3(0.),po=p+n*1.5e-3;
    if(id==-1){col+=thr*min(sky(d),vec3(12.));stop=true;}
    else if(id==7){
      vec4 w=water(p.xz);vec3 N=normalize(vec3(-w.y,1.,-w.z));if(under)N=-N;
      float c=max(-dot(N,d),.02);vec3 r=reflect(d,N),f=refract(d,N,under?1.33:.752);
      float s=under?-1.:1.;r.y=s*max(abs(r.y),.01);r=normalize(r);
      float cc=under?sqrt(max(0.,1.-1.77*(1.-c*c))):c,F=dot(f,f)<.5?1.:.02+.98*pow(1.-cc,5.);
      if(F>.5){d=r;o=p+vec3(0.,s*1.5e-3,0.);psh=f;pw=thr*(1.-F);po=p-vec3(0.,s*1.5e-3,0.);thr*=F;}
      else{psh=r;pw=thr*F;po=p+vec3(0.,s*1.5e-3,0.);d=f;o=p-vec3(0.,s*1.5e-3,0.);thr*=1.-F;}
    }else if(id>=10){
      vec4 m=M[id-10];float c=max(-dot(n,d),0.),F=.04+.96*pow(1.-c,5.);
      if(m.w==1.){thr*=mix(m.rgb,vec3(1.),pow(1.-c,5.));o=po;d=ref;}
      else if(m.w==2.){
        vec4 s=S[id-10];float e0=under?1.33:1.;psh=ref;pw=thr*F;
        vec3 f=refract(d,n,e0/1.5);float len=-2.*dot(n,f)*s.w;vec3 p2=p+f*len,n2=(p2-s.xyz)/s.w;
        float e1=p2.y<W&&inPool(p2.xz)?1.33:1.;vec3 g=refract(f,-n2,1.5/e1);
        if(dot(g,g)<.5)g=reflect(f,-n2);
        thr*=(1.-F)*mix(vec3(1.),m.rgb,min(len/(2.*s.w),1.));o=p2+n2*1.5e-3;d=normalize(g);
      }else if(m.w==3.){col+=thr*m.rgb*(1.2+2.*c);stop=true;}
      else{vec3 alb=m.w==4.?beach(n):m.rgb;col+=thr*(1.-F)*alb*light(po,n,id);psh=ref;pw=thr*F;stop=true;}
    }else{
      vec3 g=n,alb=surface(p,g,d,id,dist);
      col+=thr*alb*light(po,n,id);stop=true;
      if(id!=3&&id!=4&&!under&&(uGloss>0||id==0)){float c=max(-dot(g,d),0.);psh=reflect(d,g);if(dot(psh,n)<0.)psh=ref;pw=thr*(.035+.6*pow(1.-c,5.));}
    }
    if(!has&&max(pw.r,max(pw.g,pw.b))>.012){has=true;so=po;sd=psh;sw=pw;sdist=dist;}
    if(stop||max(thr.r,max(thr.g,thr.b))<.01){
      if(!has){busy=false;break;}
      o=so;d=sd;thr=sw;dist=sdist;has=false;}
  }
  if(busy)col+=thr*uBase*.12; // ran out of rays
  return col;}

void main(){
  vec2 q=v*2.-1.;vec3 r=vec3((q+uProj.zw)/uProj.xy,-1.);float l=length(r);
  vec3 d=mat3(uCam)*(r/l);d+=vec3(lessThan(abs(d),vec3(1e-5)))*2e-5;float t;
  vec3 c=trace(uCam[3].xyz,d,t)*uExp;
  c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
  c=pow(c,vec3(1./2.2))+(h21(gl_FragCoord.xy)-.5)/255.;
  outC=vec4(c,1.);
  float z=t/l;gl_FragDepth=clamp((-uZ.x*z+uZ.y)/z*.5+.5,0.,1.);}`;

// Upscale with edge smoothing
const FS_BLIT=`#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uTex;uniform vec4 uR;uniform vec2 uPx;
vec3 g(vec2 p){return texture(uTex,clamp(p,uR.xy+uPx*.5,uR.xy+uR.zw-uPx*.5)).rgb;}
float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec2 p=uR.xy+v*uR.zw;vec3 c=g(p);
  float m=L(c),a=L(g(p+vec2(-1,-1)*uPx)),b=L(g(p+vec2(1,-1)*uPx)),e=L(g(p+vec2(-1,1)*uPx)),f=L(g(p+uPx));
  float lo=min(m,min(min(a,b),min(e,f))),hi=max(m,max(max(a,b),max(e,f)));
  if(hi-lo>max(.04,hi*.1)){vec2 d=vec2(-((a+b)-(e+f)),(a+e)-(b+f));
    d=clamp(d/(min(abs(d.x),abs(d.y))+max((a+b+e+f)*.03,.008)),-6.,6.)*uPx;
    vec3 A=.5*(g(p-d/6.)+g(p+d/6.)),B=A*.5+.25*(g(p-d*.5)+g(p+d*.5));float l=L(B);c=l<lo||l>hi?A:B;}
  o=vec4(c,1.);}`;

// Beams: ribbons that turn to face the eye
const VS_BEAM=`#version 300 es
layout(location=0)in vec3 a;layout(location=1)in vec3 b;layout(location=2)in vec3 k;layout(location=3)in vec3 c;
uniform mat4 uVP;uniform vec3 uEye;out vec3 vc;out vec3 vk;
void main(){vec3 p=mix(a,b,k.y*.5+.5);vec3 s=cross(b-a,uEye-p);s=s/max(length(s),1e-6);
  p+=s*k.x*abs(k.z);vc=c;vk=k;gl_Position=uVP*vec4(p,1.);}`;
const FS_BEAM=`#version 300 es
precision highp float;in vec3 vc,vk;out vec4 o;
void main(){float s=vk.x*vk.x,e=vk.z<0.?vk.y*vk.y:0.;float g=max(exp(-4.*(s+e))-.018,0.),k=exp(-60.*(s+e));o=vec4(vc*min(g*.75+k*.6,1.)+k*.2*vc.g,min(g*.85+k*.3,.95));}`;
const VS_SIGN=`#version 300 es
uniform mat4 uVP;uniform mat4 uM;out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=uVP*uM*vec4((u.x-.5)*1.5,(u.y-.5)*1.09,0.,1.);}`;
const FS_SIGN=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uTex;void main(){o=texture(uTex,vec2(u.x,1.-u.y));}`;
