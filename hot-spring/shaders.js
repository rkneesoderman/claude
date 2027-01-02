'use strict';
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;
`;
// Water bends light: whatever lies under the surface is drawn where it seems to be from this eye, higher than it is and wavering a little.
// Every solid thing (stones, hands, monkeys) goes through here, so what is half in the water breaks at the surface as it should.
const SIMU=`uniform sampler2D uSim;uniform float uHasSim;
`;
// How far the moving surface seems to shift what lies d metres under the point w: a quarter of depth times slope, as in real water.
// It follows only waves that travel (channel y, how fast the water rises). The dent a hand holds open stands still: bending the view by that too made the floor swell up around it.
const DRIFT=`float rise(vec2 w){return textureLod(uSim,vec2(w.x/8.8+.5,(w.y+.15)/6.6+.5),0.).y;}
vec2 drift(vec2 w,float d,float t){vec2 s=vec2(cos(w.x*7.+w.y*3.+t*1.5)+cos(w.y*13.-w.x*5.-t*2.1)*.7,cos(w.y*8.-w.x*3.+t*1.3)+cos(w.x*12.+w.y*6.-t*1.9)*.7)*.034;
  if(uHasSim>0.){const float e=.045;vec2 g=vec2(rise(w+vec2(e,0.))-rise(w-vec2(e,0.)),rise(w+vec2(0.,e))-rise(w-vec2(0.,e)))*(6./(2.*e));s+=g/(1.+length(g)*6.);}return s*d*.26;}
`;
// Water makes things look shallower. The share is fixed: if it followed the eye, the floor would heave with every nod of the head.
const SINKF=`vec3 sink(vec3 p,vec3 e,float t,float k){if(p.y>=0.||e.y<.02||p.z>6.)return p;float d=-p.y;vec2 w=p.xz+(e.xz-p.xz)*(d*.82)/max(e.y+d*.82,.1);p.xz-=drift(w,d,t)*k;p.y*=mix(1.,.82,smoothstep(.02,.20,e.y));return p;}
`;
const SINK=SIMU+DRIFT+SINKF;
const SUN='vec3(-.657,.682,.320)'; // towards the sun of bake/scene.py
const COMMON=SIMU+DRIFT+`
uniform sampler2D uEnv;uniform float uEnvR,uT,uExp;uniform vec3 uEye;uniform vec4 uL[4];uniform vec3 uLC[4];
const float PI=3.14159265;
vec3 env(vec3 d,float lod){vec3 c=textureLod(uEnv,vec2(atan(d.x,-d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/PI),lod).rgb;return c*c*c*uEnvR;}
vec3 agx(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,1e-7);
  vec3 x=clamp((log2(c)+12.47393)/16.5,0.,1.),y=x*x,z=y*y;
  c=15.5*z*y-40.14*z*x+31.96*z-6.868*y*x+.4298*y+.1191*x-.00232;
  float l=dot(c,vec3(.2126,.7152,.0722));c=max(c,0.);c=pow(c,vec3(1.16));c=mix(vec3(l),c,1.12);
  return clamp(mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c,0.,1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 out_(vec3 c){float k=max(c.b-c.g,0.);c.g+=k*.05;c=agx(c*uExp);c=pow(max(c,0.),vec3(1.17));c=max(mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.10),0.);return c+(hash(gl_FragCoord.xy)-.5)/255.;}
// Mist: thicker low down, and each lamp lights the mist between you and whatever lies beyond it
vec3 mist(vec3 c,vec3 p){
  vec3 v=p-uEye;float d=length(v);v/=d;float y0=uEye.y,y1=p.y,h=.42,a=exp(-max(y0,-.2)/h*.5),b=exp(-max(y1,-.2)/h*.5);
  float den=.0045*d+.007*min(d,16.)*(a+b)*.5;float f=1.-exp(-den);
  vec3 amb=env(normalize(vec3(v.x,.16,v.z)),5.)*.85;c=mix(c,amb,f);
  for(int i=0;i<4;i++){vec3 q=uL[i].xyz-uEye;float t=dot(q,v),hh=sqrt(max(dot(q,q)-t*t,0.)+.0025);c+=uLC[i]*(uEye.z>6.6&&uEye.z<11.2?.00016:.00055)*(atan((d-t)/hh)+atan(t/hh))/hh;}
  return c;}
// what the water between does to a colour: red goes first, a little mineral haze comes back, and the ripples gather light in moving lines
vec3 under(vec3 c,vec3 p){
  if(p.y>=0.||p.z>6.)return c;vec3 v=uEye-p;float d=-p.y,c2=v.y*v.y/max(dot(v,v),1e-4),w=sqrt(1.-(1.-c2)*.565),l=d/w+d*.6;
  vec2 q=p.xz*3.1+vec2(n2(p.xz*2.+uT*.21),n2(p.zx*2.-uT*.17))*1.3;float k=1.-abs(n2(q+uT*.16)-n2(q*1.13+4.-uT*.14))*2.3;k=max(k,0.);k*=k*k;
  c*=1.+(k*.42-.12)*min(d*5.,1.)*exp(-d*.6);if(uHasSim>0.)c*=1.+clamp(rise(p.xz)*90.,-.28,.55)*min(d*6.,1.);vec3 a=env(vec3(0,1,0),6.);
  return c*exp(-l*vec3(.40,.19,.17))+a*vec3(.066,.092,.098)*(1.-exp(-l*1.1));}
vec3 glints(vec3 p,vec3 n,vec3 v,float r){vec3 s=vec3(0);float a=r*r,a2=a*a;
  for(int i=0;i<4;i++){vec3 l=uL[i].xyz-p;float d2=dot(l,l);l*=inversesqrt(d2);float nl=dot(n,l);if(nl<=0.)continue;vec3 h=normalize(l+v);float nh=max(dot(n,h),0.),q=nh*nh*(a2-1.)+1.;
    s+=uLC[i]*nl*(.02+.98*pow(1.-max(dot(v,h),0.),5.))*min(a2/(PI*q*q),40.)/(d2+.05)*.25;}return s;}
`;
// Footprints. uFoot holds how deep the snow has been pressed (or pushed up) everywhere a foot can go; uFootC says coarsely where there is anything to look for.
// The line of sight is followed down into the hollow, separately for each eye, so a print is a real hole with walls and not a picture of one.
const TRACKS=n=>`uniform sampler2D uFoot,uFootC;
float hp(vec2 q){return(texture(uFoot,(q-vec2(-8.,-7.5))/vec2(16.,32.)).r-.50196)*.24;}
vec3 tracks(vec3 c,vec3 P,vec3 V,float top){
  vec2 u=(P.xz-vec2(-8.,-7.5))/vec2(16.,32.);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return c;vec2 k=texture(uFootC,u).rg;if(k.r<.02||abs(P.y-(k.g*4.-.5))>.55)return c;
  vec2 st=-V.xz/max(V.y,.14),q=P.xz-st*.02;float z=.02,dz=.14/float(${n}),h=0.,a=0.,b=0.;
  for(int i=0;i<${n};i++){q+=st*dz;z-=dz;h=hp(q);b=h-z;if(b>0.)break;a=b;}float w=dz;for(int i=0;i<5;i++){w*=.5;float t=b>0.?-w:w;q+=st*t;z-=t;h=hp(q);b=h-z;}
  float e=.0125,x=hp(q+vec2(e,0.))-hp(q-vec2(e,0.)),y=hp(q+vec2(0.,e))-hp(q-vec2(0.,e));vec3 m=normalize(vec3(-x,2.*e,-y)),S=${SUN};
  float g=n2(q*210.)*.6+n2(q*90.)*.4;m=normalize(m+vec3(g-.5,0.,n2(q.yx*190.)-.5)*.35*smoothstep(.002,.02,abs(h)));
  float deep=clamp(-h/.10,0.,1.),lit=smoothstep(.40,.72,dot(c,vec3(.3333))/top),sh=1.-smoothstep(.0,.018,max(hp(q+S.xz/S.y*.022)-h-.022,hp(q+S.xz/S.y*.055)-h-.055));
  float f=(.62*(.30+.70*m.y)*(1.-.40*deep)+.38*lit*max(dot(m,S),0.)/S.y*sh)/(.62+.38*lit);return c*f*mix(vec3(1),vec3(.84,.93,1.02),deep*.8);}
`;
const VS_MESH=HEAD+SINK+`
layout(location=0)in vec3 aP;layout(location=1)in vec2 aK;layout(location=2)in vec2 aU;layout(location=3)in vec3 aN;layout(location=4)in vec4 aC;
uniform mat4 uVP;uniform vec3 uLo,uSz,uEye;uniform float uUs,uT;
out vec3 P,N,C;out vec2 U;flat out int K;
void main(){vec3 p=uLo+aP*uSz;P=vec3(p.x,p.z,-p.y);N=vec3(aN.x,aN.z,-aN.y);U=aU*uUs;K=int(aK.x+.5);C=aC.rgb*aC.rgb;gl_Position=uVP*vec4(sink(P,uEye,uT,K==6?0.:1.),1.);}`;
// kinds from bake.py: 0 matt, 1 snow, 2 stone, 3 wood, 4 copper, 5 ice, 6 the floor of the bath
// the floor as the moving surface lets you see it: the picture slides with the slope of the water above it
const SWIM=`vec2 swim(vec2 u,vec3 P,vec2 ux,vec2 uy,vec2 px,vec2 py){vec2 w=P.xz+(uEye.xz-P.xz)*(-P.y*.82)/max(uEye.y-P.y*.82,.1),s=drift(w,-P.y,uT);
  float d=px.x*py.y-py.x*px.y;if(abs(d)<1e-9)return u;vec2 a=clamp(vec2(py.y*s.x-py.x*s.y,px.x*s.y-px.y*s.x)/d,-40.,40.);return u+ux*a.x+uy*a.y;}
`;
const FS_STATIC=HEAD+COMMON+SWIM+TRACKS(12)+`
in vec3 P,N,C;in vec2 U;flat in int K;uniform sampler2D uTex;uniform float uR,uClip;out vec4 o;
void main(){
  if(P.y<uClip)discard;
  vec2 ux=dFdx(U),uy=dFdy(U),u_=U;if(K==6&&P.y<0.)u_=swim(U,P,ux,uy,dFdx(P.xz),dFdy(P.xz));vec3 c=textureGrad(uTex,vec2(u_.x,1.-u_.y),vec2(ux.x,-ux.y),vec2(uy.x,-uy.y)).rgb;c=c*c*c*uR;vec3 n=normalize(N),V=normalize(uEye-P);if(dot(n,V)<0.)n=-n;float dist=length(uEye-P);
  if(K==1){ // snow: soft grain up close, and a few crystals that catch the light as you move
    if(abs(n.y)>.5&&dist<16.)c=tracks(c,P,V,uR);
    vec2 q=abs(n.y)>.5?P.xz:P.xy+P.z;float near=exp(-dist*.35);float g=n2(q*95.)*.5+n2(q*230.)*.3+n2(q*31.)*.5;c*=1.+(g-.65)*.34*near;
    vec2 cell=floor(q*260.);float s=hash(cell);if(s>.985){vec3 r=normalize(vec3(hash(cell+3.),hash(cell+7.)+.2,hash(cell+11.))-.5);c+=pow(max(dot(reflect(-V,normalize(n+r)),normalize(vec3(.3,.8,-.5))),0.),60.)*c*7.*near;}
  }else if(K>=2&&K<6&&P.y>-.01){
    float l=dot(c,vec3(.33)),wet=K==2?1.-smoothstep(.05,.34,P.y+.12*n2(P.xz*5.)):K==3?.35:0.;
    // the grain of the picture itself becomes relief for the reflections
    vec3 px=dFdx(P),py=dFdy(P);float hx=dFdx(log(l+.0008)),hy=dFdy(log(l+.0008));vec3 r1=cross(py,n),r2=cross(n,px);float det=dot(px,r1);vec3 gr=sign(det)*(hx*r1+hy*r2);n=normalize(abs(det)*n-gr*.0016*float(K!=5));
    float f=pow(1.-max(dot(n,V),0.),5.),r=K==2?mix(.62,.2,wet):K==3?.42:K==4?.3:.12;vec3 rd=reflect(-V,n);
    float a=K==4?.8:(.03+.42*f)*(K==2?mix(.25,1.,wet):K==5?1.:.55);if(K==5)a=.08+.8*f;vec3 tint=K==4?vec3(.75,.42,.26):vec3(1);
    c+=env(vec3(rd.x,max(rd.y,-.3),rd.z),r*7.)*a*tint*(.06+.94*smoothstep(0.,.045,l));c+=glints(P,n,V,r)*tint*(K==2?mix(.3,1.,wet):K==3?.5:1.);
  }
  o=vec4(out_(mist(under(c,P),P)),1.);}`;
const FS_FIR=HEAD+COMMON+`
in vec3 P,N,C;in vec2 U;flat in int K;uniform sampler2DArray uFir;uniform float uR,uClip;out vec4 o;
void main(){
  if(P.y<uClip)discard;vec3 q=vec3(U.x,1.-U.y,float(K-10));vec4 t=texture(uFir,q,-.7);vec2 e=fwidth(U)*1024.;float l=log2(max(max(e.x,e.y),1.));
  // near, a crisp cut-out; far off, needles too thin for a pixel cover only part of it
  float a=mix(clamp((t.a-.45)/max(fwidth(t.a),.0001)+.5,0.,1.),clamp(t.a*1.15-.05,0.,1.),smoothstep(.2,1.6,l));a=clamp(a+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.22*step(.01,a)*step(a,.99),0.,1.);if(a<.1)discard;
  float s=n2(P.xz*2.3+P.y)*.5+n2(P.xz*7.+P.y*3.)*.5,w=smoothstep(.09,.21,abs(normalize(N).y)*s);vec3 c=mix(t.rgb*t.rgb*1.25,vec3(.80,.85,.92),w);
  o=vec4(out_(mist(c*(C*.8+.13)*uR,P)),a);}`;
const FS_GLOW=HEAD+COMMON+`
in vec3 P,N,C;in vec2 U;flat in int K;uniform float uClip,uHasTub;uniform sampler2D uTubSim;out vec4 o;
void main(){if(P.y<uClip)discard;vec3 c=K==25?vec3(.74,.49,.27)*(.80+.2*n2(P.xy*vec2(9.,5.)+P.z*3.))*(.9+.1*n2(P.xy*vec2(160.,9.)+P.z*70.)):K==22?vec3(.006,.004,.003):K==21?vec3(9.,4.1,1.3)*(1.+.12*sin(uT*9.+P.x*3.)*sin(uT*5.3)):vec3(1.9,1.05,.46)*(.55+.45*exp(-pow((P.y-1.90)*9.,2.)))*(.86+.14*n2(P.xy*vec2(160.,9.)+P.z*70.));
  if(K==23){ // hot water sliding down the log
    vec2 f=vec2(.923,.384),q=vec2(dot(P.xz,f),dot(P.xz,vec2(-f.y,f.x)));vec3 V=normalize(uEye-P),n=normalize(vec3((n2(vec2(q.x*13.-uT*6.,q.y*42.))-.5)*.8,1.,(n2(vec2(q.x*10.-uT*5.+7.,q.y*36.))-.5)*.8));
    float F=.03+.97*pow(1.-max(dot(n,V),0.),4.);c=env(reflect(-V,n),1.5)*(.10+F)+env(vec3(0,1,0),6.)*vec3(.20,.31,.33)+glints(P,n,V,.15)*1.4;}
  if(K==24){ // clear hot water in the wooden bath, stirred by its own small stream
    vec2 p=P.xz-vec2(5.25,4.35),s=vec2(0);float a=.7,k=7.;for(int i=0;i<4;i++){vec2 d=vec2(cos(a),sin(a));s+=d*cos(dot(p,d)*k-uT*sqrt(9.8*k)*.4+a*5.)*.020;a+=2.4;k*=1.7;}
  vec2 w=P.xz-vec2(5.57,4.58);float ds=length(w)+1e-4,rr=length(p)/.66;s+=w/ds*sin(ds*44.-uT*12.)*.11*exp(-ds*3.);float lift=0.,churn=0.;if(uHasTub>0.){vec4 h=texture(uTubSim,p/1.5+.5);vec2 g=h.zw*1.35;float l=length(g);s+=g/(1.+l*1.3);lift=clamp(h.x*9.,-.3,.45);churn=smoothstep(.22,.9,l);}
  vec3 n=normalize(vec3(-s.x,1.,-s.y)),V=normalize(uEye-P);float F=1.-max(dot(n,V),0.);F=.02+.98*F*F*F*F*F;
  vec3 L=env(vec3(0,1,0),6.)*.75;for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);L+=uLC[i]*max(l.y*inversesqrt(d)+.25,0.)*.25/(d+.05)/PI;}
  vec2 q=p-V.xz/max(V.y,.3)*.16+s*.25;float wall=smoothstep(.72,1.02,length(q)/.66),b=.86+.14*step(.05,fract((q.x+.02)/.12));c=L*mix(vec3(.270,.200,.122)*b,vec3(.30,.215,.13),wall)*1.2;c=mix(c,c*.55,smoothstep(.93,1.,rr));
  c=mix(c,env(reflect(-V,n),1.5),F)+glints(P,n,V,.13)+L*(.45*exp(-ds*ds*260.)+churn*.10);c*=1.+lift;}
  o=vec4(out_(mist(c,P)),1.);}`;
// The water itself: a height field over the bath. Whatever moves through it leaves a hollow behind and piles water up ahead.
const VS_SIM=HEAD+`out vec2 Q;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;Q=q;gl_Position=vec4(q*2.-1.,0.,1.);}`;
const FS_SIM=HEAD+`in vec2 Q;uniform sampler2D uSim;uniform vec4 uA[10],uB[10],uDrop[6];uniform float uDepth[10];uniform int uN;uniform float uK,uTub;out vec4 o; // uA, uB: x, z, how far under, radius, before and after
void main(){ivec2 i=ivec2(gl_FragCoord.xy),z=textureSize(uSim,0)-1;vec4 c=texelFetch(uSim,i,0);vec2 T=(Q-.5)*1.5;float g=1.5/float(z.x+1),R=.66;
  float l=texelFetch(uSim,max(i-ivec2(1,0),ivec2(0)),0).x,r=texelFetch(uSim,min(i+ivec2(1,0),z),0).x,d=texelFetch(uSim,max(i-ivec2(0,1),ivec2(0)),0).x,u=texelFetch(uSim,min(i+ivec2(0,1),z),0).x;
  if(uTub>.5){if(length(T-vec2(g,0))>R)l=c.x;if(length(T+vec2(g,0))>R)r=c.x;if(length(T-vec2(0,g))>R)d=c.x;if(length(T+vec2(0,g))>R)u=c.x;} // staves send a wave back
  vec2 p=uTub>.5?T+vec2(5.25,4.35):(Q-.5)*vec2(8.8,6.6)-vec2(0.,.15);float y=-p.y-.15,a=atan(y/2.75,p.x/3.75),e=length(vec2(p.x/3.75,y/2.75))/(1.+.10*sin(2.*a+.6)+.07*sin(3.*a+2.1)+.035*sin(5.*a+.4));
  float h=c.x,v=c.y+((l+r+u+d)*.25-h)*uK;v*=.991;h=(h+v)*.998;
  for(int k=0;k<uN;k++){vec4 A=uA[k],B=uB[k];vec2 s=p-A.xy,t=p-B.xy;h+=uDepth[k]*(A.z*exp(-dot(s,s)/(A.w*A.w))-B.z*exp(-dot(t,t)/(B.w*B.w)));}
  for(int k=0;k<6;k++){vec4 D=uDrop[k];vec2 s=p-D.xy;if(D.z>0.)h-=D.z*exp(-dot(s,s)/(D.w*D.w));}
  float w=uTub>.5?step(length(T),R):1.-smoothstep(.985,1.03,e);if(uTub>.5)h*=.9985;o=vec4(clamp(h,-.15,.15)*w,clamp(v,-.15,.15)*w,vec2(r-l,u-d)*.5*float(textureSize(uSim,0).x)/(uTub>.5?1.5:8.8));}`;
const VS_HAND=HEAD+SINK+`
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in uvec4 aJ;layout(location=3)in vec4 aW;layout(location=4)in float aF;
uniform mat4 uVP,uJ[25];uniform vec3 uEye;uniform float uUnder,uT;out vec3 P,N;out float F;
void main(){mat4 m=uJ[aJ.x]*aW.x+uJ[aJ.y]*aW.y+uJ[aJ.z]*aW.z+uJ[aJ.w]*aW.w;m/=max(aW.x+aW.y+aW.z+aW.w,.01);P=(m*vec4(aP,1.)).xyz;N=mat3(m)*aN;F=aF;vec3 q=P;if(uUnder>0.&&P.y<.83&&uEye.y>.88)q=mix(uEye,P,(uEye.y-.850+(.83-P.y)*.012)/(uEye.y-P.y));gl_Position=uVP*vec4(sink(q,uEye,uT,1.),1.);}`; // in the wooden bath: drawn as if lying on the surface it is seen through
const FS_HAND=HEAD+COMMON+`in vec3 P,N;in float F;uniform float uClip,uUnder;out vec4 o;
void main(){if(P.y<uClip)discard;vec3 V=normalize(uEye-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
  bool tub=length(P.xz-vec2(5.25,4.35))<.68;float y=tub?P.y-.83:P.y;if(uUnder>0.&&(y>0.||!tub))discard; // a hand stays solid in the water: the water over it colours it, it never fades away
  vec3 skin=vec3(.50,.315,.225)*(1.+.16*(n2(P.xz*260.)-.5)+.14*(n2(P.xz*60.+P.y*40.)-.5)),c=env(vec3(0,1,0),6.)*(.36+.44*n.y+.20*n.y*n.y)+env(vec3(0,.12,-1),6.)*(.16+.14*dot(n,V));c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.5)*.92;c*=mix(vec3(1.10,.96,.90),vec3(1),clamp(n.y*.5+.5,0.,1.)); // light from the sky, little from below, and some red where it comes through
  for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);l*=inversesqrt(d);float q=dot(n,l);c+=uLC[i]*(max(q,0.)*.30*vec3(.9,1.,1.15)+vec3(.022,.012,.008)*smoothstep(-.35,.25,q))/(d+.05)/PI;}
  c*=skin;float wet=1.-smoothstep(.01,.12,abs(y)+step(.3,y)),f=.03+.6*pow(1.-max(dot(n,V),0.),5.);c+=env(reflect(-V,n),mix(4.5,2.5,wet))*f*mix(.35,.6,wet)+glints(P,n,V,mix(.55,.38,wet))*.6;
  if(tub&&y<0.){float l=-y*(1./max(V.y,.35)+.6);c=c*exp(-l*vec3(.42,.28,.38))+env(vec3(0,1,0),6.)*vec3(.040,.040,.028)*(1.-exp(-l*1.5));}
  o=vec4(out_(mist(tub?c:under(c,P),P)),1.);}`;
const VS_FULL=HEAD+`uniform mat4 uCam;uniform vec4 uPr;out vec3 D;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(q,1.,1.);D=mat3(uCam)*vec3((q.x+uPr.z)/uPr.x,(q.y+uPr.w)/uPr.y,-1.);}`;
const FS_SKY=HEAD+COMMON+`in vec3 D;uniform sampler2D uFar;uniform float uFarR,uFlip;out vec4 o;
void main(){vec3 d=normalize(D);d.y*=uFlip;vec2 q=vec2(atan(d.x,-d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/PI);vec3 c=textureLod(uFar,q,0.).rgb;c=c*c*c*uFarR;o=vec4(out_(mist(c,uEye+d*22.)),1.);}`;
// The surface only: what it mirrors, what glitters on it and a breath of haze. What lies below is already drawn, and shows through.
const FS_WATER=HEAD+COMMON+`
in vec3 P,N,C;in vec2 U;uniform sampler2D uLit,uMir;uniform float uLitR,uHasMir;uniform vec2 uRes,uOrg;uniform vec4 uRing[12];uniform vec3 uSpout;out vec4 o;
// slope of the moving water, smoothed over a 4 x 4 patch so its grid never shows
vec4 smooth4(vec2 u){vec2 z=vec2(textureSize(uSim,0));u=u*z-.5;vec2 i=floor(u),f=u-i,a=(1.-f)*(1.-f)*(1.-f)/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.,c=1.-a-b-d,g=a+b,h=c+d,q=(i-.5+b/g)/z,r=(i+1.5+d/h)/z;
  return (texture(uSim,q)*g.x+texture(uSim,vec2(r.x,q.y))*h.x)*g.y+(texture(uSim,vec2(q.x,r.y))*g.x+texture(uSim,r)*h.x)*h.y;}
// a sheltered bath barely moves: a dozen slow, crossing ripples whose fronts wander
vec2 calm(vec2 p,float far){vec2 s=vec2(0),w=vec2(n2(p*.8+uT*.05),n2(p*.8+9.-uT*.04))*1.6;float a=.4,k=4.2;for(int i=0;i<12;i++){vec2 d=vec2(cos(a),sin(a));float f=1.-smoothstep(1.,3.2,k*far);s+=d*cos(dot(p+w*(3./k+.12),d)*k-uT*sqrt(9.8*k)*.42+a*7.)*.0155*f;a+=2.4;k*=1.235;}return s;}
void main(){
  vec2 p=P.xz;float dist=length(uEye-P);vec2 s=calm(p,fwidth(p.x)+fwidth(p.y));
  float ds=length(p-uSpout.xz),near=0.;s+=normalize(p-uSpout.xz+1e-4)*sin(ds*38.-uT*11.)*.13*exp(-ds*2.1)*smoothstep(.02,.12,ds);
  for(int i=0;i<12;i++){vec4 r=uRing[i];if(r.w<=0.)continue;vec2 q=p-r.xy;float l=length(q)+1e-4,w=l-r.z*.62;s+=q/l*r.w*sin(w*34.)*exp(-w*w*30.)*exp(-r.z*1.1);}
  float churn=0.,lift=0.,blur=0.;if(uHasSim>0.){vec4 w=smooth4(vec2(p.x/8.8+.5,(p.y+.15)/6.6+.5));vec2 g=w.zw*1.35;float l=length(g);s+=g/(1.+l*1.6);blur=smoothstep(.05,.4,l)*.9;churn=smoothstep(.30,1.1,l);lift=clamp(w.x*7.,-.25,.35);}
  vec3 n=normalize(vec3(-s.x,1.,-s.y)),V=normalize(uEye-P);float c0=max(dot(n,V),0.),F=.02+.98*pow(1.-c0,5.);
  vec3 L=texture(uLit,vec2(U.x,1.-U.y)+s*.02).rgb;L=L*L*L*uLitR;
  float cl=n2(p*1.1+uT*.03)*.6+n2(p*2.7-uT*.05)*.4; // slow clouds of sulphur
  vec3 body=L*vec3(.40,.60,.60)*(1.+s.x*.6)*(1.+lift);float haze=.035+.05*cl*cl;
  vec3 R=reflect(-V,n);R.y=abs(R.y);vec3 rc=env(R,1.5);
  if(uHasMir>0.){vec2 q=(gl_FragCoord.xy-uOrg)/uRes+s*vec2(.55,-.85)/(1.+dist*.22)*vec2(.9,1.);rc=texture(uMir,clamp(q,.002,.998)).rgb;rc=rc*rc*4.;rc=rc/max(1.-rc*.2,.2);rc=mix(rc,env(R,3.),clamp(churn+blur,0.,.9));}
  float foam=smoothstep(.62,.95,n2(p*46.+uT*3.)*exp(-ds*ds*22.)+exp(-ds*ds*140.));
  vec3 g=glints(P,n,V,.16)+L*(foam*.7+churn*.13*smoothstep(.25,.9,n2(p*95.+uT*2.)*.55+n2(p.yx*230.-uT*3.)*.45));
  float a=clamp(1.-(1.-F)*(1.-haze)+dot(g,vec3(.5)),0.,1.);vec3 c=(rc*F+body*haze*(1.-F)+g)/a;o=vec4(out_(mist(c,P))*a,a);}`;
// the mirrored view is stored before tone mapping, squeezed into 8 bits
const FS_LINEAR=s=>s.replace(/=vec4\(out_\(/g,'=vec4(sq_(').replace('vec3 out_(vec3 c)','vec3 sq_(vec3 c){return sqrt(clamp(c/(1.+c*.2)*.25,0.,1.));}\nvec3 out_(vec3 c)');
// Steam: thickest where the hottest water lands, some from the trough, its box and the wooden bath, and thin wisps drifting over the rest
const VS_STEAM=HEAD+`uniform mat4 uVP,uCam;uniform float uT;uniform float uCount;out vec2 Q;out vec4 S;out vec3 P;
float h(float n){return fract(sin(n*91.7)*4731.3);}
void main(){float i=float(gl_InstanceID),g=(i+.5)/uCount,life=(g<.60?5.5:9.)+h(i)*(g<.60?4.:7.),n=uT/life+h(i+.3),t=fract(n),k=floor(n),a=h(i+.6)*6.2832+k*2.4,r=sqrt(h(i+.9));
  vec3 c,hot=vec3(-2.44,.05,-1.21);float z,den;
  if(g<.36){float w=.12+.42*t;c=hot+vec3(cos(a)*r*w+t*(.55+.35*h(i+k)),t*(.75+.75*h(i+.4)),sin(a)*r*w+t*.12);z=mix(.30,1.05,sqrt(t))*(.75+.5*h(i+.2));den=1.12;}
  else if(g<.50){float q=h(i+k+.2);c=mix(vec3(-4.45,1.10,-2.06),vec3(-2.72,.70,-1.32),q*q*1.0)+vec3((h(i+k)-.5)*.2+t*.35,t*.75,(h(i+k+.4)-.5)*.2);z=mix(.18,.62,sqrt(t));den=1.05;}
  else if(g<.60){c=vec3(5.25+cos(a)*r*.45+t*.25,.86+t*.75,4.35+sin(a)*r*.45);z=mix(.22,.72,sqrt(t));den=.85;}
  else{vec3 e=vec3(cos(a)*3.5*r,.10,-(sin(a)*2.5*r+.15));c=mix(hot,e,.30+.70*h(i+k+.8));c.y=.10+t*t*1.3+t*.55;c.x+=(t*1.1+sin(uT*.13+i)*.35)*(.4+h(i+k));c.z+=sin(t*3.+i)*.4;z=mix(.55,1.8,sqrt(t))*(.7+.6*h(i+.2));den=.92;}
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;Q=q;S=vec4(h(i+.1),h(i+.7),den*smoothstep(0.,.16,t)*(1.-smoothstep(.35,1.,t)),uT*(g<.60?.055:.03));
  vec3 f=uCam[3].xyz-c;f.y=0.;f=normalize(f+1e-4);vec3 rt=normalize(cross(vec3(0,1,0),f));P=c+rt*q.x*z*1.05+vec3(0,1,0)*(q.y+.75)*z*.70;gl_Position=uVP*vec4(P,1.);}`;
const FS_STEAM=HEAD+COMMON+`in vec2 Q;in vec4 S;in vec3 P;uniform sampler2D uSmoke;uniform float uThin;out vec4 o;
void main(){float e=1.-dot(Q,Q);if(e<=0.)discard;vec2 q=Q*.23+S.xy*7.;float a=texture(uSmoke,q+vec2(0.,-S.w)).r,b=texture(uSmoke,q*1.9+vec2(S.w*.7,-S.w*1.7)+a*.12).r;float d=smoothstep(.36,.95,a*.62+b*.55)*smoothstep(0.,.75,e)*S.z;
  float dist=length(P-uEye);d*=uThin*.40*smoothstep(.3,1.8,dist)*smoothstep(-.02,.22,P.y);if(d<.003)discard;
  vec3 c=env(vec3(0,1,0),6.)*.55+env(vec3(0,.12,-1),6.)*.5;for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;c+=uLC[i]*.028/(dot(l,l)+.2);}
  o=vec4(out_(c)*d,d);}`;
const VS_FLAKE=HEAD+`uniform mat4 uVP;uniform vec3 uEye;uniform float uT,uH;out float A;
float h(float n){uint x=uint(n*100.+.5)*747796405u+2891336453u;x=((x>>((x>>28)+4u))^x)*277803737u;return float(((x>>22)^x)>>8)/16777216.;}
void main(){float i=float(gl_VertexID);vec3 b=mod(i,5.)<2.5?vec3(24,10,24):vec3(11,6,11),s=vec3(h(i),h(i+.37),h(i+.71))*b;s.y-=uT*(.45+.35*h(i+.5));s.x+=uT*.16+sin(uT*.9+i)*.16;s.z+=cos(uT*.7+i*1.7)*.16;
  vec3 o=uEye-b*.5;vec3 p=o+mod(s-o,b);A=1.;if(abs(p.x)<4.15&&p.z>1.7&&p.z<7.7&&p.y<4.||abs(p.x)<3.8&&p.z>6.&&p.z<12.1&&p.y<4.8)A=0.;if(p.y<.02)A=0.;gl_Position=uVP*vec4(p,1.);float d=max(gl_Position.w,.1);gl_PointSize=clamp(uH*(.007+.011*pow(h(i+.9),2.))/d,1.5,22.);A*=min(1.,uH*.016/d)*smoothstep(.15,.7,d);}`;
const FS_FLAKE=HEAD+COMMON+`in float A;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=A*(1.-smoothstep(.2,1.,dot(q,q)))*.85;if(a<.01)discard;vec3 c=env(vec3(0,1,0),6.)*1.6+env(vec3(0,.1,-1),6.)*.6;c=mix(c,vec3(dot(c,vec3(.25,.45,.3))),.7)*1.5;o=vec4(out_(c)*a,a);}`;
// the hot water leaving the spout: a smooth sheet that draws together as it falls
const VS_POUR=HEAD+`uniform mat4 uVP;uniform vec3 uA,uDir;uniform vec2 uS;uniform float uT;out vec3 P,N;out vec2 U;
void main(){ivec2 c[6]=ivec2[6](ivec2(0,0),ivec2(1,0),ivec2(1,1),ivec2(0,0),ivec2(1,1),ivec2(0,1));int v=gl_VertexID%6;ivec2 e=c[v];int q=gl_VertexID/6;float a=float((q%14)+e.x)/14.*6.2831853,t=float(q/14+e.y)/22.;
  float T=t*uS.x;vec3 p=uA+uDir*(.62*T)+vec3(0,-4.9*T*T-.12*T,0),up=normalize(vec3(uDir.x*.62,-9.8*T-.12,uDir.z*.62)),sd=normalize(cross(vec3(0,1,0),uDir)),f=normalize(cross(sd,up));
  float w=mix(.062,.021,smoothstep(0.,.75,t))*uS.y*(1.+.12*sin(t*21.-uT*17.)*t),h=mix(.012,.019,t)*uS.y*(1.+.2*sin(t*33.-uT*23.+a)*t);P=p+sd*cos(a)*w+f*sin(a)*h;N=normalize(sd*cos(a)*h+f*sin(a)*w);U=vec2(a/6.28,t);gl_Position=uVP*vec4(P,1.);}`;
const FS_POUR=HEAD+COMMON+`in vec3 P,N;in vec2 U;uniform float uClip;out vec4 o;void main(){if(P.y<-.01)discard;vec3 V=normalize(uEye-P),n=normalize(N+.35*vec3(n2(vec2(U.x*24.,U.y*5.-uT*6.))-.5,0.,n2(vec2(U.x*19.+7.,U.y*7.-uT*7.))-.5));if(dot(n,V)<0.)n=-n;float F=.03+.97*pow(1.-max(dot(n,V),0.),4.);vec3 r=reflect(-V,n);
  vec3 c=env(r,1.)*(.12+F)+glints(P,n,V,.13)*1.6+env(refract(-V,n,.75),3.)*.35+env(vec3(0,1,0),6.)*.10;float a=clamp(.42+F+.35*n2(vec2(U.x*30.,U.y*4.-uT*7.)),0.,.95);o=vec4(out_(mist(c,P))*a,a);}`;

// ---------- light versions for headsets and phones: mist and lamps per corner, one or two lookups per pixel ----------
const VCOMMON=COMMON.replace(/vec3 out_\(vec3 c\)\{[^\n]*\n/,'');
const AIR=`vec3 a_=mist(vec3(0),P);A=vec4(a_,mist(vec3(1),P).r-a_.r);`;
const VS_LITE=HEAD+VCOMMON+SINKF+`
layout(location=0)in vec3 aP;layout(location=1)in vec2 aK;layout(location=2)in vec2 aU;layout(location=3)in vec3 aN;layout(location=4)in vec4 aC;
uniform mat4 uVP;uniform vec3 uLo,uSz;uniform float uUs;out vec4 A,C;out vec3 G,P;out vec2 U;flat out int K;
void main(){vec3 p=uLo+aP*uSz;P=vec3(p.x,p.z,-p.y);vec3 n=normalize(vec3(aN.x,aN.z,-aN.y)+1e-5),V=normalize(uEye-P);U=vec2(aU.x*uUs,1.-aU.y*uUs);K=int(aK.x+.5);${AIR}
  if(dot(n,V)<0.)n=-n;float s=n2(P.xz*2.3+P.y)*.5+n2(P.xz*7.+P.y*3.)*.5;C=vec4(aC.rgb*aC.rgb,smoothstep(.09,.21,abs(n.y)*s));G=vec3(0);
  if(K>=2&&K<6&&P.y>-.05){float wet=K==2?1.-smoothstep(.05,.34,P.y):.3,f=pow(1.-max(dot(n,V),0.),5.);vec3 r=reflect(-V,n);G=env(vec3(r.x,max(r.y,-.3),r.z),K==5?1.5:3.5)*(K==5?.08+.7*f:(.03+.5*f)*wet)*A.w;}if(K==1)G.x=abs(n.y);
  gl_Position=uVP*vec4(sink(P,uEye,uT,K==6?0.:1.),1.);}`;
const FS_LSTAT=HEAD+COMMON+SWIM+TRACKS(7)+`in vec4 A,C;in vec3 G,P;in vec2 U;flat in int K;uniform sampler2D uTex;uniform float uR;out vec4 o;
void main(){vec3 c=texture(uTex,U).rgb,g=G; // the plain read serves nearly everything; only what lies in the water or is snow close by costs more
  if(P.y<0.&&K!=1){if(K==6){vec2 ux=dFdx(U),uy=dFdy(U);c=textureGrad(uTex,swim(U,P,ux,uy,dFdx(P.xz),dFdy(P.xz)),ux,uy).rgb;}c*=c*c*uR;c=under(c,P);g*=smoothstep(0.,.045,dot(c,vec3(.33)));}
  else{c*=c*c*uR;if(K==1){g=vec3(0);vec3 v=uEye-P;float d=dot(v,v);if(d<100.&&G.x>.5)c=tracks(c,P,v*inversesqrt(d),uR);if(d<9.)c*=1.+(n2(P.xz*95.)*.6+n2(P.xz*31.+P.y*20.)*.4-.5)*.26*(1.-d/9.);}
  else if(K!=0)g*=.05+.95*smoothstep(0.,.045,dot(c,vec3(.33)));}o=vec4(out_(c*A.w+g+A.rgb),1.);}`;
const FS_LFIR=HEAD+COMMON+`in vec4 A,C;in vec2 U;flat in int K;uniform sampler2DArray uFir;uniform float uR;out vec4 o;
void main(){vec4 t=texture(uFir,vec3(U,float(K-10)),-.5);if(t.a<.47)discard;o=vec4(out_(mix(t.rgb*t.rgb*1.25,vec3(.80,.85,.92),C.w)*(C.rgb*.8+.13)*(uR*A.w)+A.rgb),1.);}`;
const VS_LSKY=HEAD+VCOMMON+`uniform mat4 uVP;out vec4 A;out vec3 D;void main(){int q=gl_VertexID/6,v=gl_VertexID%6;ivec2 c[6]=ivec2[6](ivec2(0,0),ivec2(1,0),ivec2(1,1),ivec2(0,0),ivec2(1,1),ivec2(0,1));vec2 g=vec2(ivec2(q%32,q/32)+c[v])/vec2(32.,18.);
  float a=g.x*6.2831853,b=(g.y-.5)*PI;D=vec3(sin(a)*cos(b),sin(b),-cos(a)*cos(b));vec3 P=uEye+D*22.;${AIR}gl_Position=(uVP*vec4(uEye+D*70.,1.)).xyww*vec4(1,1,.999999,1);}`;
const FS_LSKY=HEAD+COMMON+`in vec4 A;in vec3 D;uniform sampler2D uFar;uniform float uFarR;out vec4 o;void main(){vec3 d=normalize(D);vec3 c=textureLod(uFar,vec2(atan(d.x,-d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/PI),0.).rgb;o=vec4(out_(c*c*c*(uFarR*A.w)+A.rgb),1.);}`;
const FS_LWATER=HEAD+COMMON+`in vec4 A;in vec3 G,Q;in vec2 U;uniform sampler2D uLit;uniform float uLitR;uniform vec3 uSpout;out vec4 o;
void main(){vec2 p=Q.xz,s=vec2(0);float far=fwidth(p.x)+fwidth(p.y),a=.4,k=4.2;
  for(int i=0;i<5;i++){vec2 d=vec2(cos(a),sin(a));s+=d*cos(dot(p+G.xy*(3./k+.12),d)*k-uT*sqrt(9.8*k)*.42+a*7.)*.024*(1.-smoothstep(1.,3.2,k*far));a+=2.4;k*=1.62;}
  vec2 w=p-uSpout.xz;float ds=length(w)+1e-4;s+=w/ds*sin(ds*38.-uT*11.)*.13*exp(-ds*2.1);float lift=0.,churn=0.;
  if(uHasSim>0.){vec4 h=texture(uSim,vec2(p.x/8.8+.5,(p.y+.15)/6.6+.5));vec2 g=h.zw*1.35;float l=length(g);s+=g/(1.+l*1.6);lift=clamp(h.x*7.,-.25,.35);churn=smoothstep(.3,1.1,l);}
  vec3 n=normalize(vec3(-s.x,1.,-s.y)),V=normalize(uEye-Q);float c0=max(dot(n,V),0.),F=1.-c0;F=.02+.98*F*F*F*F*F;vec3 L=texture(uLit,U+s*.02).rgb;L=L*L*L*uLitR;
  float haze=.035+.05*G.z*G.z;
  vec3 R=reflect(-V,n);R.y=abs(R.y);vec3 g=glints(Q,n,V,.18)+L*(churn*.07+.5*exp(-ds*ds*140.));float q=clamp(1.-(1.-F)*(1.-haze)+dot(g,vec3(.5)),0.,1.);vec3 c=(env(R,1.5+churn*2.)*F+L*vec3(.40,.60,.60)*(1.+lift)*haze*(1.-F)+g)/q;o=vec4(out_(c*A.w+A.rgb)*q,q);}`;
const VS_LWATER=HEAD+VCOMMON+`layout(location=0)in vec3 aP;layout(location=2)in vec2 aU;uniform mat4 uVP;uniform vec3 uLo,uSz;uniform float uUs;out vec4 A;out vec3 G,Q;out vec2 U;
void main(){vec3 p=uLo+aP*uSz,P=vec3(p.x,p.z,-p.y);Q=P;U=vec2(aU.x*uUs,1.-aU.y*uUs);${AIR}vec2 q=P.xz;G=vec3(vec2(n2(q*.8+uT*.05),n2(q*.8+9.-uT*.04))*1.6,n2(q*1.1+uT*.03)*.6+n2(q*2.7-uT*.05)*.4);gl_Position=uVP*vec4(P,1.);}`;
// steam that never fills the view: puffs close to the face are dropped, and their light is worked out once per corner
const VS_LSTEAM=VS_STEAM.replace('uniform mat4 uVP,uCam;uniform float uT;',VCOMMON.replace('uniform float uEnvR,uT,uExp;','uniform float uEnvR,uExp;').replace('uniform sampler2D uEnv;','uniform float uT;uniform sampler2D uEnv;')+'uniform mat4 uVP,uCam;out vec3 G;').replace(/gl_Position=uVP\*vec4\(P,1\.\);\}$/,`float D=length(c-uEye);S.z*=smoothstep(1.7,2.8,D)*.92;G=env(vec3(0,1,0),6.)*.55+env(vec3(0,.12,-1),6.)*.5;for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;G+=uLC[i]*.028/(dot(l,l)+.2);}gl_Position=D<1.7?vec4(2,2,2,1):uVP*vec4(P,1.);}`);
const FS_LSTEAM=HEAD+COMMON+`in vec2 Q;in vec4 S;in vec3 P,G;uniform sampler2D uSmoke;uniform float uThin;out vec4 o;void main(){float e=1.-dot(Q,Q);if(e<=0.)discard;float a=texture(uSmoke,Q*.3+S.xy*7.+vec2(0.,-S.w)).r,d=smoothstep(.36,.9,a*1.1)*smoothstep(0.,.75,e)*S.z*uThin*smoothstep(-.02,.22,P.y);o=vec4(out_(G)*d,d);}`;

// ---------- the snow monkey: skinned, with its coat built up in thin layers and its face painted from where a point lies on the head ----------
const VS_MONKEY=HEAD+SINK+`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in uvec4 aJ;layout(location=3)in vec4 aW;layout(location=4)in float aF;
uniform mat4 uVP,uJ[17];uniform vec3 uEye;uniform float uT,uCoat,uWet,uSize,uSway;out vec3 P,N,B;out float F,S,W;
void main(){mat4 m=uJ[aJ.x]*aW.x+uJ[aJ.y]*aW.y+uJ[aJ.z]*aW.z+uJ[aJ.w]*aW.w;m/=max(aW.x+aW.y+aW.z+aW.w,.01);S=uCoat>0.?float(gl_InstanceID)/uCoat:0.;F=aF;B=aP;N=normalize(mat3(m)*aN);
  W=uWet*(1.-.62*smoothstep(.375,.45,aP.y)*step(aP.z,-.2));float l=aF*S*.82*mix(1.,.30+.5*abs(uSway),W)*uSize;P=cross(normalize(mat3(m)*vec3(0,0,1)),N)*uSway*S*aF*1.5*uSize+(m*vec4(aP,1.)).xyz+(N+vec3(0,-.45*S*(1.+1.1*W),0)+mat3(m)*vec3(0,0,.35*S*(1.+W)))*l;gl_Position=uVP*vec4(sink(P,uEye,uT,1.),1.);}`;
const FS_MONKEY=HEAD+COMMON+`in vec3 P,N,B;in float F,S,W;uniform float uClip,uWet,uBlink,uFade;out vec4 o;
void main(){if(P.y<uClip||hash(gl_FragCoord.xy)>uFade)discard;if(S>0.&&F<.003)discard;
  vec2 q=vec2(atan(B.x,B.y-.30)*.12+B.y*.25,B.z);q+=(vec2(n2(B.zy*45.),n2(B.xz*45.+5.))-.5)*.018;float a=n2(q*vec2(620.,240.))*.60+n2(q*vec2(270.,110.)+9.)*.40;
  // wet, the coat gives up being fluff: it draws together into locks that lie flat and point down, with dark partings in between
  float w=smoothstep(.06,.62,W),lock=0.,hair=0.;if(w>0.){vec2 k=q+vec2(n2(q*vec2(40.,30.)+3.)-.5,0.)*.011;float g=n2(k*vec2(260.,26.)),h=n2(k*vec2(560.,52.)+7.);hair=n2(k*vec2(1150.,46.)+3.)*.6+n2(k*vec2(2300.,95.))*.4;lock=smoothstep(.16,.84,g*.50+h*.26+hair*.24);}
  if(S>0.&&mix(a,lock*.42+hair*.42+a*.20,w)<mix(.24,.70,S))discard;
  vec3 V=normalize(uEye-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
  float belly=1.-smoothstep(.24,.36,B.y),big=n2(B.zy*17.+B.x*9.);vec3 fur=mix(vec3(.275,.245,.205),vec3(.42,.40,.365),belly*.8)*(.72+.5*big);fur=mix(fur,vec3(.47,.44,.395),smoothstep(.055,.085,abs(B.x))*step(B.z,-.25)*.55);
  fur*=mix(mix(.50,1.22,S),mix(.82,1.08,S)*(.62+.76*hair),w)*(.8+.4*a);fur*=mix(vec3(1.),mix(vec3(.30,.27,.25),vec3(.60,.55,.50),lock),w);vec3 c0=fur;float spec=.03,skin=0.;
  if(F<.0045){c0=vec3(.115,.075,.062);skin=1.;}
  if(B.z<-.315&&B.y>.36){ // bare, red winter face
    float d=length(vec2(B.x/mix(.031,.044,smoothstep(.395,.45,B.y)),(B.y-.434)/.049));skin=1.-smoothstep(.84,1.02,d+(a-.5)*.22);float y=B.y,x=abs(B.x);
    c0=mix(c0,vec3(.56,.54,.50)*(.7+.5*a)*mix(.7,1.1,S),(1.-smoothstep(1.0,1.75,d))*.75);vec3 f=vec3(.44,.165,.165);f=mix(f,vec3(.30,.145,.13),smoothstep(.030,.0,x)*smoothstep(.435,.41,y)*.5);f*=.88+.24*n2(B.xy*420.);
    f=mix(f,vec3(.27,.10,.08),smoothstep(.011,.004,abs(y-.4655))*.55);                          // under the brow
    vec2 e=(vec2(x-.0170,y-.4545+(x-.017)*-.12))/vec2(.0098,.0076);float r=length(e),lid=mix(-.42,1.05,uBlink);
    f=mix(f,vec3(.09,.04,.03),smoothstep(1.42,1.02,r));
    if(r<1.&&-e.y>lid-0.){f=mix(vec3(.34,.175,.045),vec3(.008),smoothstep(.56,.46,r));f*=smoothstep(1.02,.86,r);spec=.9;}
    f=mix(f,vec3(.07,.025,.02),smoothstep(.0036,.0018,length(vec2(x-.0050-(y-.418)*.5,(y-.418)*.62))));     // nostrils
    f=mix(f,vec3(.12,.04,.035),smoothstep(.0026,.0010,abs(y-.3985+x*x*2.))*smoothstep(.029,.024,x)); // mouth
    c0=mix(c0,f,skin);}
  if(B.z>.235&&abs(B.x)<.034&&B.y>.262&&B.y<.325&&S<.4)c0=mix(c0,vec3(.45,.19,.15),.8);
  float ao=mix(.5,1.,smoothstep(-.7,.6,n.y))*mix(.75,1.,S+skin*.4);vec3 c=env(n,6.);c=mix(vec3(dot(c,vec3(.35,.45,.2))),c,P.y>.02?.25:.7)*vec3(1.10,1.,.88)*ao;
  for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);l*=inversesqrt(d);c+=mix(vec3(dot(uLC[i],vec3(.4,.5,.1))),uLC[i],.42)*max((dot(n,l)+.35)/1.35,0.)*.24/(d+.05)/PI;}
  c*=c0;float rim=pow(1.-max(dot(n,V),0.),3.);c+=vec3(dot(env(-V,5.),vec3(.35,.45,.2)))*vec3(1.,.98,.95)*c0*rim*.6*(1.-skin);if(spec>.5)c+=env(reflect(-V,n),3.)*.035+glints(P,n,V,.10)*.6;else{c+=env(reflect(-V,n),4.)*.02*rim;if(w>0.&&skin<.5){vec3 h=normalize(n+vec3(lock-.5,hair-.5,.5-hair)*.8);c+=env(reflect(-V,h),3.)*w*(.03+.22*rim)*lock;for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);c+=uLC[i]*pow(max(dot(normalize(l*inversesqrt(d)+V),h),0.),38.)*w*lock*smoothstep(.25,.85,hair)*.13/(d+.05);}}}
  o=vec4(out_(mist(under(c,P),P)),1.);}`;
// the soft shade it throws on the snow
const VS_SHADE=HEAD+`layout(location=0)in vec4 aP;uniform mat4 uVP;out float D;void main(){D=aP.w;gl_Position=uVP*vec4(aP.xyz,1.);gl_Position.z-=.0004*gl_Position.w;}`;
const FS_SHADE=HEAD+`in float D;uniform float uA;out vec4 o;void main(){o=vec4(0,0,0,uA*D*D*(3.-2.*D));}`;
// a snowball: a slightly lumpy sphere made from its corner numbers alone
const VS_BALL=HEAD+COMMON.replace(/vec3 out_\(vec3 c\)\{[^\n]*\n/,'')+`uniform mat4 uVP;uniform vec4 uBall;uniform float uSpin;out vec3 P,N;void main(){ivec2 c[6]=ivec2[6](ivec2(0,0),ivec2(1,0),ivec2(1,1),ivec2(0,0),ivec2(1,1),ivec2(0,1));int v=gl_VertexID%6,q=gl_VertexID/6;vec2 u=vec2(q%14+c[v].x,q/14+c[v].y)/vec2(14.,8.)*vec2(6.2831853,3.1415927);vec3 n=vec3(sin(u.y)*cos(u.x),cos(u.y),sin(u.y)*sin(u.x));N=n;float k=sin(uSpin),d=cos(uSpin);vec3 m=vec3(n.x,n.y*d-n.z*k,n.y*k+n.z*d);P=uBall.xyz+n*uBall.w*(.9+.2*n2(m.xy*3.+m.z*2.));gl_Position=uVP*vec4(P,1.);}`;
const FS_BALL=HEAD+COMMON+`in vec3 P,N;uniform float uClip,uFade;out vec4 o;void main(){if(P.y<uClip||hash(gl_FragCoord.xy)>uFade)discard;vec3 n=normalize(N+.5*vec3(n2(P.xy*230.)-.5,n2(P.yz*230.)-.5,n2(P.zx*230.)-.5)),c=env(n,6.)*.95;for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);c+=uLC[i]*max(dot(n,l)*inversesqrt(d),0.)*.8/(d+.05)/PI;}o=vec4(out_(mist(c,P)),1.);}`;
// water flung from a coat, and snow knocked loose: small streaks drawn along the way each bit flies
const VS_SPRAY=HEAD+`uniform mat4 uVP;uniform vec4 uD[80];uniform vec4 uV[80];uniform vec3 uEye;out vec2 Q;out float K,A;out vec3 P;void main(){int i=gl_VertexID/6,v=gl_VertexID%6;vec2 c=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1))[v];Q=c;K=uV[i].w;float r=uD[i].w;A=r>0.?1.:0.;vec3 e=normalize(uEye-uD[i].xyz),d=uV[i].xyz*mix(.011,.003,K),u=d+normalize(d+vec3(0,1e-4,0))*r,s=normalize(cross(u,e)+vec3(1e-5,0,0))*r;P=uD[i].xyz+u*c.y+s*c.x;gl_Position=r>0.?uVP*vec4(P,1.):vec4(2,2,2,1);}`;
const FS_SPRAY=HEAD+COMMON+`in vec2 Q;in float K,A;in vec3 P;out vec4 o;void main(){float d=dot(Q,Q);if(d>1.)discard;vec3 V=normalize(uEye-P),n=normalize(vec3(Q.x,Q.y,.6)),c=mix(env(reflect(-V,n),2.)*.8+env(vec3(0,1,0),5.)*.35,env(vec3(0,1,0),6.)*1.1,K);for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float e=dot(l,l);c+=uLC[i]*mix(.10,.16,K)/(e+.05);}float a=(1.-d)*mix(.75,.8,K);o=vec4(out_(c)*a,a);}`;
// ---------- binoculars: the thing itself, and the view through it ----------
const VS_BINO=HEAD+`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aM;uniform mat4 uVP,uM;out vec3 P,N,O;flat out int K;void main(){O=aP;P=(uM*vec4(aP,1.)).xyz;N=mat3(uM)*aN;K=int(aM+.5);gl_Position=uVP*vec4(P,1.);}`;
const FS_BINO=HEAD+COMMON+`in vec3 P,N,O;flat in int K;uniform float uClip,uFlash;out vec4 o;
void main(){if(P.y<uClip)discard;vec3 V=normalize(uEye-P),n=normalize(N);if(dot(n,V)<0.)n=-n;float g=n2(O.xz*900.+O.y*700.);if(K==0)n=normalize(n+(vec3(g,n2(O.zy*900.),n2(O.yx*900.))-.5)*.35);
  vec3 b=K==0?vec3(.105,.050,.026)*(.8+.4*g):K==1?vec3(.62,.41,.16):K==2?vec3(.004,.008,.016):K==4?vec3(.66,.60,.49):K==5?vec3(.78,.16,.035):K==7?vec3(.62,.66,.68):K==8?vec3(.80,.47,.06):K==9?vec3(.60,.53,.42)*(.94+.12*n2(O.xy*700.)):K==10?vec3(.055,.085,.13)*(.8+.4*g):K==11?vec3(.215,.118,.055)*(.62+.5*n2(vec2(O.x*9.+O.z*3.,O.z*260.+O.y*260.))+.25*n2(O.xz*vec2(40.,900.))):vec3(.022);float r=K==0?.42:K==1?.22:K==2?.05:K==7?.15:K==9?.9:K>=10?.75:K>3?.38:.6,F=pow(1.-max(dot(n,V),0.),5.);vec3 f=K==1?b+(1.-b)*F:vec3(K==2?.06+.6*F:(.035+.4*F)*(K>=9?.3:1.));
  vec3 c=(env(vec3(0,1,0),6.)*(.62+.38*n.y)*.62+env(vec3(0,.12,-1),6.)*.35)*b*(K==1?.25:1.);for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);c+=b*uLC[i]*max(dot(n,l)*inversesqrt(d),0.)*(K==1?.2:.9)/(d+.05)/PI;}
  c+=env(reflect(-V,n),K==2?1.:K==1?2.5:4.5)*f*(K==2?vec3(.55,.75,1.25):vec3(1))+glints(P,n,V,r)*(K==1?b*6.:vec3(.8));if(K==7)c+=uFlash*vec3(3.,3.1,3.4);o=vec4(out_(mist(c,P)),1.);}`;
// uC: middle of the picture in pixels, uR: its radius, uTwo: how far apart the two rounds sit on a screen (none in a headset, where each eye has its own)
const VS_SCOPE=HEAD+`void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,-1.,1.);}`;
const FS_SCOPE=HEAD+`uniform vec2 uC;uniform float uR,uTwo,uLast;out vec4 o;void main(){vec2 q=gl_FragCoord.xy-uC;float d=length(vec2(abs(q.x)-uTwo,q.y))/max(uR,1.);
  if(uLast<.5){if(d<1.01)discard;o=vec4(0,0,0,1);return;}float a=max(smoothstep(.93,1.,d),.35*smoothstep(.55,1.,d));o=vec4(vec3(.05,.10,.16)*.35*smoothstep(.955,.975,d)*(1.-smoothstep(.975,.995,d)),a);}`;
