'use strict';
// A cheap plastic camera that prints its pictures at once, the prints, and the book they are kept in.
// Same corners as bino.js: place, normal, stuff (4 cream plastic, 5 orange, 6 black, 7 flash, 8 yellow, 9 paper, 10 blue cloth).
function snapShape(){const{o,box,lathe}=shaper(); // looks along -z
  box([0,.008,0],[.118,.082,.056],.010,4);box([0,-.040,-.010],[.118,.030,.082],.008,4); // the body, and the lip the picture comes out of
  box([0,-.039,-.0505],[.094,.0055,.004],.0015,6);box([0,.0505,.006],[.050,.007,.034],.003,4);
  lathe([[0,-.0520],[.0075,-.0515,2],[.0135,-.0500,2],[.0135,-.0540,6],[.0205,-.0540,6],[.0235,-.0520,6],[.0240,-.0280,6],[.0290,-.0280,4],[.0290,-.0250,4]],0,.010,0,1,1,28);
  box([-.039,.034,-.0275],[.030,.020,.005],.002,6);box([-.039,.034,-.0298],[.025,.015,.003],.001,7);box([.041,.036,-.0275],[.019,.014,.005],.002,6);box([.041,.036,-.0298],[.013,.009,.002],.0008,2);
  [[5,.0065],[8,.0000],[5,-.0065]].forEach(([m,y])=>box([.0435,y-.006,-.0281],[.031,.0048,.0014],.0006,m));
  lathe([[0,-.0345],[.007,-.0340,5],[.0085,-.0325,5],[.0085,-.0270,5]],-.042,.008,0);box([.041,.036,.029],[.021,.016,.005],.002,6);box([.041,.036,.0315],[.011,.008,.002],.0008,2);box([-.012,-.004,.0282],[.060,.046,.002],.0008,6);
  return new Float32Array(o)}
function bookShape(open){const{o,box}=shaper();const W=.205,H=.262; // closed: front cover towards +z. open: seen from +z, the spine in the middle
  if(!open){box([0,0,0],[W,H,.005],.0015,10);box([.002,0,-.010],[W-.014,H-.012,.016],.001,9);box([0,0,-.020],[W,H,.005],.0015,10);box([-W/2,0,-.010],[.006,H,.025],.002,10);box([0,.045,.0028],[.100,.060,.0012],.0005,9)}
  else for(const s of[-1,1]){box([s*(W/2+.003),0,-.0115],[W,H,.005],.0015,10);box([s*(W/2-.001),0,-.0045],[W-.010,H-.012,.0090],.002,9)}
  return new Float32Array(o)}
const leafShape=()=>{const{o,box}=shaper();box([.0985,0,0],[.195,.250,.0008],.0003,9);return new Float32Array(o)};
function crateShape(){const{o,box}=shaper(),W=.50,D=.32,H=.22; // a slatted box of plain boards, standing on y = 0
  for(let i=0;i<4;i++)box([0,H-.007,-D/2+.0385+i*.081],[W,.014,.074],.002,11);
  for(const z of[-1,1])for(const y of[.045,.118])box([0,y,z*(D/2-.014)],[W-.008,.064,.012],.002,11);for(const x of[-1,1])for(const y of[.045,.118])box([x*(W/2-.010),y,0],[.012,.064,D-.044],.002,11);
  for(const x of[-1,1])for(const z of[-1,1])box([x*(W/2-.030),.103,z*(D/2-.034)],[.028,.204,.028],.002,11);return new Float32Array(o)}
function smudge(x,z,y,w,d){const o=[],f=(a,b)=>[x+a*w,y,z+b*d,Math.max(0,1-Math.max(Math.abs(a)-.5,0)*2)**2*Math.max(0,1-Math.max(Math.abs(b)-.5,0)*2)**2],n=10,t=i=>(i/n-.5)*2;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=f(t(i),t(j)),b=f(t(i+1),t(j)),c=f(t(i+1),t(j+1)),e=f(t(i),t(j+1));o.push(...a,...b,...c,...a,...c,...e)}return new Float32Array(o)} // the soft dark under it
// a print: 88 by 107 mm, the picture 79 square. It comes out grey-green and the picture rises out of it
const VS_PRINT=HEAD+`uniform mat4 uVP,uM;uniform vec2 uPx;uniform float uBend;out vec3 P,N;out vec2 U;void main(){ivec2 c=ivec2[6](ivec2(0,0),ivec2(1,0),ivec2(1,1),ivec2(0,0),ivec2(1,1),ivec2(0,1))[gl_VertexID%6];float q=float(gl_VertexID/6);vec2 g=vec2(float(c.x),(q+float(c.y))/8.);U=(g-.5)*vec2(.088,.107);float b=g.y-.5;vec3 p=vec3(U,.0009+uBend*b*b);N=mat3(uM)*normalize(vec3(0,-2.*uBend*b/.107,1));P=(uM*vec4(p,1.)).xyz;gl_Position=uVP*vec4(P,1.);}`;
const FS_PRINT=HEAD+COMMON+`in vec3 P,N;in vec2 U;uniform sampler2D uPic;uniform float uDev,uClip;out vec4 o;
void main(){if(P.y<uClip)discard;vec3 V=normalize(uEye-P),n=normalize(N);vec3 c=vec3(.74,.73,.69);bool back=dot(n,V)<0.;if(back){n=-n;c=vec3(.03);}
  vec2 q=(U-vec2(0,.009))/.079+.5;vec2 w=fwidth(q);float a=back?0.:clamp(min(min(q.x,1.-q.x)/max(w.x,1e-5),min(q.y,1.-q.y)/max(w.y,1e-5))+.5,0.,1.);
  if(a>0.){vec3 t=texture(uPic,vec2(q.x,1.-q.y)).rgb;t*=t;float l=dot(t,vec3(.3,.6,.1)),d=clamp(uDev,0.,1.);vec3 raw=vec3(.17,.205,.18)*(1.+.25*n2(q*5.));
    vec3 m=mix(raw,vec3(l)*vec3(.9,1.,.92)*.8+raw*.35,smoothstep(.10,.55,d));m=mix(m,t,smoothstep(.40,1.,d));c=mix(c,m*.86,a);}
  float k=.62+.38*n.y;vec3 L=env(vec3(0,1,0),6.)*k*.62+env(vec3(0,.12,-1),6.)*.35;for(int i=0;i<4;i++){vec3 l=uL[i].xyz-P;float d=dot(l,l);L+=uLC[i]*max(dot(n,l)*inversesqrt(d),0.)*.9/(d+.05)/PI;}
  L=max(L,vec3(.10));c*=L;c+=env(reflect(-V,n),3.)*(.02+.35*pow(1.-max(dot(n,V),0.),5.))*(a*.8+.2);o=vec4(out_(mist(c,P)),1.);}`;
// what cheap film does to a picture: soft, warm in the lights, green in the darks, darker towards the corners
function film(px,n){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=((n-1-y)*n+x)*4,j=(y*n+x)*4,u=x/n-.5,v=y/n-.5,k=1-Math.min(1,(u*u+v*v)*1.9)*.32;for(let a=0;a<3;a++){let t=px[i+a]/255;t=t*t*(3-2*t)*.45+t*.55;t=(.055+[.005,.016,.022][a])+t*[1.0,.965,.89][a];d.data[j+a]=255*t*k+(Math.random()-.5)*7}d.data[j+3]=255}
  g.putImageData(d,0,0);return c}
// the book itself: kept in this browser, if it lets us
const Album=(()=>{const KEY='snow-monkey-spring-photos',MAX=40;let l=[];try{const q=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(q))l=q.filter(p=>p&&/^data:image\/jpeg;base64,/.test(p.src)).slice(0,MAX)}catch{}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(l));return true}catch{return false}};let kept=true;
  return{get list(){return l},get full(){return l.length>=MAX},get kept(){return kept},add(src){const p={src,t:Date.now()};l.push(p);kept=save();return p},drop(p){l=l.filter(q=>q!==p);kept=save()}}})();
