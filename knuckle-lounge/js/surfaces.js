// Realistic surfaces, generated on the graphics card at load: each one gives a colour texture, plus bumps and shine.
import * as THREE from 'three';
const LIB=`precision highp float;varying vec2 vUv;uniform float size,bump;uniform int pass;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+vec2(1,1),per)),f.x),f.y);}
float fb(vec2 uv,vec2 n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(uv*n+float(i)*17.,n);n*=2.;a*=.5;}return s;}
vec3 vor(vec2 uv,float n){vec2 p=uv*n,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n);float d=length(g+h2(c)-f);if(d<a){b=a;a=d;id=h1(c+3.7);}else if(d<b)b=d;}return vec3(a,b,id);}
float edge(float x,float w){return smoothstep(0.,w,min(fract(x),1.-fract(x)));}
struct S{vec3 c;float h;float g;};
S terrazzo(vec2 uv){vec3 c=vec3(.70,.68,.63)*(.93+.14*fb(uv,vec2(40)));float n=38.;for(int k=0;k<4;k++){vec3 v=vor(uv+float(k)*.137,n);float s=.2+.2*fract(v.z*7.),m=1.-smoothstep(s-.05,s,v.x+.12*(vn(uv*n*5.,vec2(n*5.))-.5));vec3 q=v.z<.3?vec3(.86,.84,.79):v.z<.5?vec3(.45,.43,.41):v.z<.66?vec3(.58,.47,.38):v.z<.8?vec3(.36,.355,.35):v.z<.9?vec3(.5,.31,.24):vec3(.62,.63,.6);c=mix(c,q*(.9+.2*fb(uv,vec2(90))),m*step(.16,fract(v.z*13.)));n*=1.8;}
  float j=min(edge(uv.x*2.,.006),edge(uv.y*2.,.006));c=mix(vec3(.46,.38,.25),c,j);c*=.95+.1*fb(uv+.3,vec2(4));return S(c,j,.86-.18*fb(uv+.6,vec2(6)));}
S planks(vec2 uv,float n,float k,vec3 a,vec3 b,float gl,float gap){float x=uv.x*n,i=floor(x),fx=fract(x),y=uv.y*k+h1(vec2(i,3.)),p=mod(floor(y),k),s=h1(vec2(i,p)+.5);
  float w=fb(vec2(fx*.4+s*9.,uv.y),vec2(9.,3.)),fine=fb(vec2(fx*1.7+s*31.,uv.y),vec2(60.,5.)),r=.5+.5*sin((fx*1.3+w*2.4+s*20.)*11.);
  vec3 c=mix(a,b,clamp(.45*r+.75*fine-.12,0.,1.))*(.78+.42*s);float pore=smoothstep(.6,.78,fb(vec2(fx*2.+s*7.,uv.y),vec2(110.,9.)));c*=1.-.28*pore;
  float e=min(smoothstep(0.,gap*n,min(fx,1.-fx)),smoothstep(0.,gap*k*1.3,min(fract(y),1.-fract(y))));c*=mix(.25,1.,e);return S(c,e*.8+.12*fine-.1*pore,gl*e*(.75+.35*fb(uv+.2,vec2(5))));}
S wood(vec2 uv,vec3 a,vec3 b){float w=fb(uv.yx,vec2(5.,2.)),f=fb(uv.yx,vec2(70.,4.)),r=.5+.5*sin((uv.y*2.+w*2.)*18.);vec3 c=mix(a,b,clamp(.4*r+.8*f-.15,0.,1.));float p=smoothstep(.58,.75,fb(uv.yx+.4,vec2(130.,8.)));return S(c*(1.-.3*p),.5+.3*f-.3*p,.3);}
S plaster(vec2 uv,vec3 a){float f=fb(uv,vec2(90)),m=fb(uv+.4,vec2(3));return S(a*(.93+.05*f+.08*m),f,.05);}
S beadboard(vec2 uv,vec3 a){float x=uv.x*8.,f=fract(x),g=smoothstep(.0,.05,f)*smoothstep(.0,.05,1.-f),bd=1.-smoothstep(.015,.05,abs(f-.1));float w=fb(uv,vec2(40.,3.));vec3 c=a*(.92+.12*w)*mix(.45,1.,g);c=mix(c,c*.7,smoothstep(.66,.74,fb(uv+.7,vec2(12)))*.35);return S(c,g+.25*bd+.05*w,.32*g);}
S gtile(vec2 uv,vec3 a,float n){float row=floor(uv.y*n*2.),x=uv.x*n+.5*mod(row,2.),i=mod(floor(x),n);vec2 f=vec2(fract(x),fract(uv.y*n*2.));float e=min(smoothstep(.012,.035,min(f.x,1.-f.x)),smoothstep(.024,.07,min(f.y,1.-f.y))),s=h1(vec2(i,row));vec3 c=a*(.72+.5*s)*(.85+.3*fb(uv+s,vec2(14)));return S(mix(vec3(.47,.45,.42)*(.8+.4*fb(uv,vec2(80))),c,e),e+.06*fb(uv,vec2(10)),mix(.02,.8,e));}
S leather(vec2 uv,vec3 a){vec3 v=vor(uv,70.);float cr=fb(uv,vec2(7)),q=smoothstep(.02,.28,v.y-v.x);float sm=min(edge(uv.x,.012),edge(uv.y,.012)),d=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)),st=(1.-smoothstep(.0018,.003,abs(d-.03)))*step(.35,fract((uv.x+uv.y)*45.));vec3 c=a*(.72+.2*q+.34*cr)*mix(.35,1.,sm);c=mix(c,a*1.5+.06,st*.7);return S(c,.25*q+sm+.2*cr,.36*sm);}
S vinyl(vec2 uv,vec3 a,vec3 b){vec2 p=uv*4.;vec2 i=floor(p);float ck=mod(i.x+i.y,2.),e=min(edge(p.x,.008),edge(p.y,.008));vec3 c=mix(a,b,ck)*(.9+.12*h1(i+2.));vec2 q=uv+h2(i)*3.;float m=fb(q,vec2(26.,60.));c*=.82+.36*m;c=mix(c,c*.72,smoothstep(.62,.7,fb(uv+.3,vec2(50.,8.)))*.35);return S(c*mix(.5,1.,e),e+.05*m,.62*e*(.6+.6*fb(uv,vec2(7))));}
S carpet(vec2 uv,vec3 a){float l=vn(uv*330.,vec2(330)),t=vn(uv*150.+9.,vec2(150)),m=fb(uv,vec2(4)),st=smoothstep(.56,.74,fb(uv+.55,vec2(5)));return S(a*(.42+.7*l+.35*t)*(.82+.3*m)*(1.-.13*st),l*.7+t*.5,.0);}
S acoustic(vec2 uv,vec3 a){float d=min(min(uv.x,1.-uv.x),min(uv.y*2.-floor(uv.y*2.),1.-fract(uv.y*2.))*.5),bar=1.-smoothstep(.011,.0135,d);vec3 v=vor(uv,64.);float pit=(1.-smoothstep(.12,.3,v.x))*step(.45,v.z),f=fb(uv,vec2(120));vec3 c=a*(.9+.14*f)*(1.-.5*pit);c=mix(c,c*vec3(.8,.7,.52),smoothstep(.66,.9,fb(uv+.1,vec2(3)))*.3);c=mix(c*(.7+.3*smoothstep(.0135,.03,d)),vec3(.8,.79,.76),bar);return S(c,mix(.4-.35*pit+.1*f,1.,bar),.1*bar);}
S block(vec2 uv,vec3 a){float n=5.,row=floor(uv.y*n*2.),x=uv.x*n+.5*mod(row,2.);vec2 f=vec2(fract(x),fract(uv.y*n*2.));float e=min(smoothstep(.008,.035,min(f.x,1.-f.x)),smoothstep(.016,.07,min(f.y,1.-f.y))),p=fb(uv,vec2(110)),s=h1(vec2(mod(floor(x),n),row));vec3 c=a*(.88+.1*p+.06*s)*(.93+.12*fb(uv,vec2(3)))*mix(.74,1.,e);return S(c,e+.3*p,.26*e);}
S locker(vec2 uv,vec3 a){float x=uv.x*4.,i=floor(x),f=fract(x),e=smoothstep(.0,.012,min(f,1.-f)),r=smoothstep(.025,.035,min(f,1.-f)),h=mix(.4,1.,e)-.15*(1.-r)*e;vec3 c=a*(.9+.1*h1(vec2(i,1.)))*(.93+.12*fb(uv,vec2(12.,4.)))*mix(.3,1.,e);
  for(int k=0;k<6;k++){float y=uv.y-(.86-float(k)*.018),s=(1.-smoothstep(.002,.0045,abs(y)))*step(.26,f)*step(f,.74);c*=1.-.75*s;h-=.5*s;}
  float hd=step(abs(f-.82),.03)*step(abs(uv.y-.5),.045);c=mix(c,vec3(.55),hd);h+=hd*.4;float sc=smoothstep(.7,.76,fb(uv+.2,vec2(60.,9.)));c=mix(c,vec3(.42,.38,.34),sc*.45);return S(c,h,.45*e);}
S wallpaper(vec2 uv){vec2 p=uv*vec2(4.,4.);float i=floor(p.x);p.y+=.5*mod(i,2.);vec2 f=vec2(fract(p.x)-.5,fract(p.y)-.5);f.x=abs(f.x);float a=length((f-vec2(0.,.02))/vec2(.07,.2))-1.,b=length((mat2(.8,.6,-.6,.8)*(f-vec2(.13,-.06)))/vec2(.055,.16))-1.,d=min(a,b),stem=max(f.x-.008,abs(f.y+.25)-.14),m=1.-smoothstep(-.05,.08,min(d,stem*12.)),st=1.-smoothstep(.01,.016,abs(fract(p.x)-.5-.49));
  float pf=fb(uv,vec2(100)),age=fb(uv+.3,vec2(3.,2.));vec3 c=vec3(.66,.655,.50)*(.9+.12*pf);c=mix(c,vec3(.53,.55,.38),m*.5);c=mix(c,vec3(.58,.57,.42),st*.6);c=mix(c,c*vec3(.82,.72,.55),smoothstep(.45,.85,age)*.25);return S(c,.3*pf+.12*m,.07);}
S cardboard(vec2 uv){float r=.5+.5*sin(uv.x*300.),f=fb(uv,vec2(30.,80.));float e=min(edge(uv.x,.02),edge(uv.y,.02)),t=1.-smoothstep(.07,.075,abs(uv.x-.5));vec3 c=vec3(.6,.46,.31)*(.85+.25*f)*(.97+.03*r);c=mix(c,vec3(.66,.55,.38),t*.7);return S(c*mix(.55,1.,e),e+.05*r,.08+.25*t);}
S curtain(vec2 uv,vec3 a){float w=fb(uv,vec2(5.,1.)),q=.5+.5*sin((uv.x*9.+w*.5)*6.2832),l=vn(uv*260.,vec2(260));return S(a*(.35+.8*q)*(.85+.25*l),q*4.+.05*l,.03);}
S metal(vec2 uv,vec3 a){float f=fb(uv,vec2(3.,200.));return S(a*(.8+.35*f),f*.3,.6);}
S grass(vec2 uv){float a=fb(uv,vec2(90.,70.)),b=fb(uv+.4,vec2(12)),c=vn(uv*260.,vec2(260));vec3 q=mix(vec3(.15,.19,.075),vec3(.36,.40,.17),a*.75+c*.35);q=mix(q,vec3(.42,.37,.21),smoothstep(.5,.72,b)*.55);q=mix(q,vec3(dot(q,vec3(.33))),.22);return S(q*(.75+.45*c),a+c*.6,0.);}
S dirt(vec2 uv){vec3 v=vor(uv,26.),w=vor(uv+.3,64.);float f=fb(uv,vec2(10)),g=fb(uv,vec2(140)),p=(1.-smoothstep(.12,.36,v.x+.25*(g-.5)))*step(.84,v.z),p2=(1.-smoothstep(.2,.34,w.x))*step(.6,w.z);vec3 c=mix(vec3(.33,.255,.18),vec3(.50,.40,.29),f)*(.72+.5*g);c=mix(c,vec3(.43,.38,.32)*(.6+.6*fract(v.z*9.)),p*.8);c=mix(c,vec3(.45,.40,.35)*(.6+.7*fract(w.z*9.)),p2*.8);return S(c,g*.5+p*.9+p2*.45+f*.6,0.);}
S rock(vec2 uv){float a=fb(uv,vec2(5)),b=fb(uv+a*.13,vec2(22.,14.)),c=fb(uv,vec2(130)),cr=smoothstep(.0,.05,abs(fb(uv+.6,vec2(6))-.5));vec3 q=mix(vec3(.29,.275,.26),vec3(.56,.54,.505),b*.7+a*.3)*(.7+.55*c)*(.55+.45*cr);q=mix(q,vec3(.27,.30,.16),smoothstep(.54,.68,fb(uv+.21,vec2(9)))*.6);return S(q,b+.4*c+.5*cr,.06);}
S bark(vec2 uv){vec2 q=uv+vec2(fb(uv,vec2(4.,3.))*.05,0.);float r=abs(fb(q,vec2(14.,2.))-.5)*2.,s=smoothstep(.02,.32,r),f=fb(uv,vec2(60.,20.));vec3 c=mix(vec3(.12,.095,.075),vec3(.40,.33,.27),s*.7+f*.3)*(.8+.4*f);c=mix(c,vec3(.33,.36,.24),smoothstep(.56,.7,fb(uv+.7,vec2(5)))*.45);return S(c,s+.3*f,0.);}
`;
let R=null,cam,scn,quad;
export const initSurfaces=r=>{R=r;cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);scn=new THREE.Scene();quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;scn.add(quad)};
export function surf(expr,size=1024,bump=2){const xr=R.xr.enabled,old=R.getRenderTarget();R.xr.enabled=false;
  const mat=new THREE.ShaderMaterial({uniforms:{size:{value:size},bump:{value:bump},pass:{value:0}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:LIB+`S at(vec2 uv){uv=fract(uv);return ${expr};}
    void main(){S s=at(vUv);if(pass==0){gl_FragColor=vec4(pow(max(s.c,0.),vec3(2.2)),1.);return;}float e=1./size;float hx=at(vUv+vec2(e,0.)).h-at(vUv-vec2(e,0.)).h,hy=at(vUv+vec2(0.,e)).h-at(vUv-vec2(0.,e)).h;vec3 n=normalize(vec3(-hx*bump,-hy*bump,1.));gl_FragColor=vec4(n*.5+.5,s.g);}`});
  quad.material=mat;const out={};['map','nrm'].forEach((k,i)=>{const t=new THREE.WebGLRenderTarget(size,size,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:R.capabilities.getMaxAnisotropy(),colorSpace:i?THREE.NoColorSpace:THREE.SRGBColorSpace});mat.uniforms.pass.value=i;R.setRenderTarget(t);R.render(scn,cam);out[k]=t.texture});
  R.setRenderTarget(old);R.xr.enabled=xr;mat.dispose();return out}
export const flatNrm=(()=>{const t=new THREE.DataTexture(new Uint8Array([128,128,255,30]),1,1);t.needsUpdate=true;return t})();

// Baked rooms: light map for the light, then bumps and reflections from a picture of the room taken where you are (one per room).
export function roomMaterial(s,trim){const u={nrm:{value:s.nrm||flatNrm},env:{value:null},bMin:{value:new THREE.Vector3()},bMax:{value:new THREE.Vector3()},pC:{value:new THREE.Vector3()},envK:{value:0},trimC:{value:new THREE.Color(trim?.c||0)},trimH:{value:trim?.h||0}};
  const m=new THREE.MeshBasicMaterial({map:s.map||s});m.userData.u=u;m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vP,vN,vC;\nvoid main() {vP=position;vN=normal;vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 vP,vN,vC;uniform sampler2D nrm;uniform samplerCube env;uniform vec3 bMin,bMax,pC,trimC;uniform float envK,trimH;float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}\nvoid main() {')
      .replace('#include <map_fragment>',`#include <map_fragment>
      vec3 N=normalize(vN),T=abs(N.x)>.5?vec3(0,0,1):vec3(1,0,0),B=abs(N.y)>.5?vec3(0,0,1):vec3(0,1,0);vec4 nm=texture2D(nrm,vMapUv);vec2 nd=(nm.xy-.5)*2.;float gl=nm.a;
      if(trimH>0.&&abs(N.y)<.5&&vP.y<trimH){float k=vP.y/trimH;diffuseColor.rgb=trimC*(.94+.12*diffuseColor.g);nd=vec2(0.,smoothstep(.82,.9,k)*.7);gl=.4;diffuseColor.rgb*=mix(.35,1.,smoothstep(0.,.06,k))*(1.-.35*smoothstep(.96,1.,k));}`)
      .replace('#include <opaque_fragment>',`if(envK>0.){vec3 Nb=normalize(N+T*nd.x+B*nd.y);float l0=lum(textureLod(env,N,5.).rgb),l1=lum(textureLod(env,Nb,5.).rgb);outgoingLight*=clamp((l1+.04)/(l0+.04),.45,1.7);
      vec3 V=normalize(vP-vC),r=reflect(V,normalize(N+(T*nd.x+B*nd.y)*.35));vec3 iv=1./(r+vec3(1e-5)),t=max((bMin-vP)*iv,(bMax-vP)*iv);vec3 dr=vP+r*max(0.,min(t.x,min(t.y,t.z)))-pC;float F=.045+.955*pow(1.-clamp(dot(-V,N),0.,1.),5.);
      outgoingLight+=textureLod(env,dr,(1.-gl)*6.5).rgb*F*gl*envK;}
      #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'room';return m}

// cut-out pictures (leaves, needles, grass) without dark fringes. Row 0 of the canvas is the base of the card.
export function cutout(size,avg,draw){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d',{willReadFrequently:true});draw(g,size);const d=g.getImageData(0,0,size,size).data;for(let i=0;i<d.length;i+=4)if(d[i+3]<12){d[i]=avg[0];d[i+1]=avg[1];d[i+2]=avg[2]}
  const t=new THREE.DataTexture(new Uint8Array(d.buffer),size,size);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t}
