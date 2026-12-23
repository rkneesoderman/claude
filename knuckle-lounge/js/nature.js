// Outdoor materials and plants for the trail: blended ground, mossy rock, moving water, bark, and trees made of leaf cards.
import * as THREE from 'three';
import {surf,cutout} from './surfaces.js';
import {rng} from './kit.js';
export const clock={value:0};
const WP='varying vec3 vW;\nvoid main() {',WPv='#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;';
const world=(m,key,head,fn)=>{m.onBeforeCompile=s=>{fn(s);s.vertexShader=s.vertexShader.replace('void main() {',(head||'')+WP).replace('#include <project_vertex>',WPv+(head?'\nvS=splat;':''))};m.customProgramCacheKey=()=>key;return m};
const NOISE=`float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n`;
// ground: grass, dirt and rock, mixed by the splat weights with ragged edges
export function groundMaterial(){const G=surf('grass(uv)',1024,1.5),D=surf('dirt(uv)',1024,2.5),R=rockTex(),u={gm:{value:G.map},gn:{value:G.nrm},dm:{value:D.map},dn:{value:D.nrm},rm:{value:R.map},rn:{value:R.nrm}};
  return world(new THREE.MeshLambertMaterial(),'ground','attribute vec3 splat;varying vec3 vS;\n',s=>{Object.assign(s.uniforms,u);
    s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec3 vW,vS;uniform sampler2D gm,gn,dm,dn,rm,rn;'+NOISE+'void main() {').replace('#include <map_fragment>',`vec2 w=vW.xz;float big=nn(w*.09)*.6+nn(w*.31+7.)*.4,mid=nn(w*1.7);
      vec3 g=mix(texture2D(gm,w*.42).rgb,texture2D(gm,w.yx*.13+.3).rgb,.4)*mix(.72,1.25,big);g=mix(g,g*vec3(1.35,1.1,.7),smoothstep(.5,.75,nn(w*.16+20.))*.6);
      vec3 d=mix(texture2D(dm,w*.5).rgb,texture2D(dm,w.yx*.19).rgb,.35)*mix(.85,1.15,mid);vec3 r=texture2D(rm,vec2(w.x+w.y*.3,vW.y+w.y*.7)*.22).rgb;
      float k=nn(w*6.)*.5+nn(w*17.)*.5,a=smoothstep(.32,.68,vS.x+(k-.5)*.75),b=smoothstep(.35,.65,vS.y+(k-.5)*.5);
      diffuseColor.rgb=mix(mix(g,d,a),r,b)*mix(1.,.45,vS.z);vec2 bn=mix(mix(texture2D(gn,w*.42).xy,texture2D(dn,w*.5).xy,a),texture2D(rn,vec2(w.x+w.y*.3,vW.y+w.y*.7)*.22).xy,b)*2.-1.;`)
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(viewMatrix)*vec3(bn.x,0.,bn.y)*.9);')})}
let RT=null;const rockTex=()=>RT??=surf('rock(uv)',1024,3);
export function rockMaterial(){const R=rockTex(),u={rm:{value:R.map},rn:{value:R.nrm}};return world(new THREE.MeshLambertMaterial(),'rock','',s=>{Object.assign(s.uniforms,u);
  s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec3 vW;uniform sampler2D rm,rn;'+NOISE+'void main() {').replace('#include <map_fragment>',`vec3 nw=normalize(cross(dFdx(vW),dFdy(vW))),bw=pow(abs(nw),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 q=vW*.45;diffuseColor.rgb=texture2D(rm,q.zy).rgb*bw.x+texture2D(rm,q.xz).rgb*bw.y+texture2D(rm,q.xy).rgb*bw.z;
    vec2 nx=texture2D(rn,q.zy).xy*2.-1.,ny=texture2D(rn,q.xz).xy*2.-1.,nz=texture2D(rn,q.xy).xy*2.-1.;`)
    .replace('#include <normal_fragment_maps>',`vec3 up=(vec4(normal,0.)*viewMatrix).xyz;float ms=smoothstep(.45,.85,up.y+(nn(vW.xz*5.)-.5)*.9);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.095,.03)*(.6+.9*nn(vW.xz*60.)),ms*.7);normal=normalize(normal+mat3(viewMatrix)*(vec3(0,nx.y,nx.x)*bw.x+vec3(ny.x,0,ny.y)*bw.y+vec3(nz.x,nz.y,0)*bw.z)*.8);`)})}
// water: ripples, a sky reflection that grows at low angles, and sun glints
export const waterU={skyA:{value:new THREE.Color()},skyB:{value:new THREE.Color()}};
export function waterMaterial(){return world(new THREE.MeshPhongMaterial({color:0x26302a,transparent:true,depthWrite:false,shininess:220,specular:0x999999}),'water','',s=>{Object.assign(s.uniforms,waterU,{time:clock});
  s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec3 vW;uniform float time;uniform vec3 skyA,skyB;'+NOISE+'float wv(vec2 p){return nn(p*vec2(1.6,3.2)+vec2(-time*.7,time*.12))*.6+nn(p*vec2(5.,7.)+vec2(-time*1.3,-time*.3))*.3+nn(p*14.+vec2(-time*1.9,time*.5))*.12;}\nvoid main() {')
    .replace('#include <normal_fragment_maps>','vec2 q=vW.xz;float w0=wv(q),ds=length(cameraPosition-vW),am=.75/(1.+ds*.06);vec3 nW=normalize(vec3((w0-wv(q+vec2(.05,0.)))*am,1.,(w0-wv(q+vec2(0.,.05)))*am));normal=normalize(mat3(viewMatrix)*nW);')
    .replace('#include <opaque_fragment>','vec3 Vw=normalize(cameraPosition-vW);float F=.03+.97*pow(1.-max(dot(Vw,nW),0.),5.);vec3 rr=reflect(-Vw,nW);outgoingLight=outgoingLight*(1.-F)+mix(skyB,skyA,1.-exp(-max(rr.y,0.)*3.2))*F;diffuseColor.a=clamp(.62+F,0.,.97);\n#include <opaque_fragment>')})}

// falling water: ragged streaks that speed up on the way down. uv.y runs along the flow in metres
const flow=(m,key,frag)=>{m.onBeforeCompile=s=>{s.uniforms.time=clock;s.vertexShader=s.vertexShader.replace('void main() {','varying vec2 vF;\nvoid main() {vF=uv;');
  s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec2 vF;uniform float time;'+NOISE+'void main() {').replace('#include <map_fragment>',frag).replace('#include <normal_fragment_begin>','vec3 normal=normalize(mat3(viewMatrix)*vec3(.35,.9,.1)),nonPerturbedNormal=normal;')};m.customProgramCacheKey=()=>key;return m};
export const fallMaterial=k=>flow(new THREE.MeshLambertMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide}),'fall'+k,`float dn=smoothstep(3.6,5.2,vF.y),y=vF.y-time*mix(1.6,5.2,dn),x=vF.x*4.4+.12*nn(vec2(vF.x*6.,y*.8))+${k}.7;
      float a=nn(vec2(x*7.,y*.55)),b=nn(vec2(x*19.,y*1.1+5.)),c=nn(vec2(x*2.2,y*.35+9.)),st=a*.45+b*.3+c*.35,ed=min(vF.x,1.-vF.x)+(nn(vec2(vF.x*9.,y*.7))-.5)*.09,foam=smoothstep(.44,.8,st+dn*.08);
      diffuseColor.rgb=mix(vec3(.13,.19,.19),vec3(.86,.9,.92),mix(foam*.45,foam,dn));diffuseColor.a=smoothstep(.0,.07,ed)*mix(.72,.16+.8*foam,dn)*smoothstep(0.,.5,vF.y);`);
export const foamMaterial=()=>flow(new THREE.MeshLambertMaterial({transparent:true,depthWrite:false}),'foam',`vec2 q=(vF-.5)*2.;q.y*=1.;float R=length(q),w=nn(q*7.-normalize(q+1e-4)*time*.9)*.55+nn(q*19.-normalize(q+1e-4)*time*1.6)*.45;diffuseColor.rgb=vec3(.85,.9,.91);diffuseColor.a=smoothstep(.38+R*.42,.62+R*.42,w+.22*(1.-R))*(1.-smoothstep(.7,1.,R))*.9;`);

// ---------- plants ----------
const r=rng(501),hsl=(h,s,l)=>`hsl(${h} ${s}% ${l}%)`;
const leafTex=()=>cutout(512,[120,128,96],(g,s)=>{g.translate(s/2,0);g.lineCap='round';const tips=[];const twig=(x,y,a,l,w,n)=>{const X=x+Math.sin(a)*l,Y=y+Math.cos(a)*l;g.strokeStyle='#5b5040';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();for(let k=0;k<=5;k++)tips.push([x+(X-x)*k/5,y+(Y-y)*k/5,a]);if(n)for(let k=0;k<4;k++)twig(x+(X-x)*(.3+k*.23),y+(Y-y)*(.3+k*.23),a+(k%2?1:-1)*(.5+r()*.5),l*.52,w*.6,n-1)};
  twig(0,6,0,s*.62,7,2);for(const [x,y,a] of tips)for(let k=0;k<3;k++){const b=a+(r()-.5)*2.6,L=17+r()*13,l=38+r()*40;g.save();g.translate(x+(r()-.5)*22,Math.min(s-34,Math.max(14,y+(r()-.5)*22)));g.rotate(-b);g.fillStyle=hsl(62+r()*22,16+r()*10,l);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*.42,L*.45,0,L);g.quadraticCurveTo(-L*.42,L*.45,0,0);g.fill();g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;g.beginPath();g.moveTo(0,0);g.lineTo(0,L);g.stroke();g.restore()}});
const needleTex=()=>cutout(512,[74,84,60],(g,s)=>{g.lineCap='round';const br=(x,y,a,l,w)=>{const X=x+Math.sin(a)*l,Y=y+Math.cos(a)*l;g.strokeStyle='#4d4033';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();for(let t=0;t<1;t+=3/l)for(const d of [-1,1]){const n=a+d*(.55+r()*.5),L=(13+r()*9)*(1.1-t*.5),px=x+(X-x)*t,py=y+(Y-y)*t;g.strokeStyle=hsl(78+r()*24,20+r()*10,20+r()*30);g.lineWidth=2;g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.sin(n)*L,py+Math.cos(n)*L);g.stroke()}};
  br(s/2,4,0,s*.92,6);for(let k=0;k<9;k++)for(const d of [-1,1]){const t=.08+k*.095;br(s/2,s*t,d*(.95-k*.04),s*.45*(1-t*.75),3.5)}});
const grassTex=()=>cutout(256,[88,94,52],(g,s)=>{for(let k=0;k<46;k++){const e=(r()+r()+r())/3-.5,x=s*(.5+e*.75),h=s*(.25+r()*.72)*(1-Math.abs(e)*1.3),b=e*s*.7+(r()-.5)*s*.3,w=2+r()*2.5,q=g.createLinearGradient(0,0,0,h),H=58+r()*26,S=22+r()*16;q.addColorStop(0,hsl(H,S,13));q.addColorStop(1,hsl(H,S,34+r()*18));g.fillStyle=q;g.beginPath();g.moveTo(x-w,0);g.quadraticCurveTo(x,h*.6,Math.min(s-3,Math.max(3,x+b)),h);g.quadraticCurveTo(x+w,h*.5,x+w,0);g.fill()}});
const flowerTex=()=>cutout(256,[100,104,70],(g,s)=>{for(let k=0;k<9;k++){const x=s*(.2+r()*.6),X=s*(.1+r()*.8),h=s*(.45+r()*.42);g.strokeStyle=hsl(82,26,26);g.lineWidth=2.5;g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x,h*.6,X,h);g.stroke();for(let p=0;p<9;p++){const a=p*.698;g.fillStyle=hsl(48,8,76+r()*16);g.beginPath();g.ellipse(X+Math.cos(a)*7,h+Math.sin(a)*5,5.5,2.6,a,0,7);g.fill()}g.fillStyle=hsl(42,65,42);g.beginPath();g.arc(X,h,3.6,0,7);g.fill()}});
// leaf cards keep the normals they are given, sway a little, and let some light through
export function cardMaterial(kind,sway=.05){const m=new THREE.MeshLambertMaterial({map:{leaf:leafTex,needle:needleTex,grass:grassTex,flower:flowerTex}[kind](),alphaTest:.4,side:THREE.DoubleSide,vertexColors:true});m.onBeforeCompile=s=>{s.uniforms.time=clock;
  s.vertexShader=s.vertexShader.replace('void main() {','uniform float time;\nvoid main() {').replace('#include <begin_vertex>',`#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;transformed.xz+=vec2(sin(time*1.3+ph+position.y),cos(time*1.1+ph+position.x*2.))*${sway.toFixed(3)}*${kind==='grass'||kind==='flower'?'position.y*2.':'1.'};\n#endif`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;')};m.customProgramCacheKey=()=>'card'+kind;return m}
function cards(){const p=[],n=[],u=[],c=[],q=new THREE.Quaternion(),v=new THREE.Vector3(),o=new THREE.Vector3();return {
  add(at,quat,w,h,normal,shade,base=0){for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){v.set((x-.5)*w,(y-base)*h,0).applyQuaternion(quat);p.push(at[0]+v.x,at[1]+v.y,at[2]+v.z);u.push(x,y);normal(o,p.at(-3),p.at(-2),p.at(-1));n.push(o.x,o.y,o.z);const k=shade(p.at(-3),p.at(-2),p.at(-1));c.push(k,k,k)}},
  geo(){const g=new THREE.BufferGeometry();for(const [k,a,z] of [['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,z));return g}}}
// a bent, tapering tube along points [x,y,z,radius]
function tube(pts,sides,out){const P=pts.map(q=>new THREE.Vector3(q[0],q[1],q[2]));let len=0;const ring=P.map((p,i)=>{if(i)len+=p.distanceTo(P[i-1]);const t=P[Math.min(i+1,P.length-1)].clone().sub(P[Math.max(i-1,0)]).normalize(),a=new THREE.Vector3(0,0,1).cross(t).normalize();if(a.lengthSq()<.1)a.set(1,0,0);const b=t.clone().cross(a);return Array.from({length:sides+1},(_,k)=>{const w=k/sides*Math.PI*2,n=a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b,Math.sin(w));return {p:p.clone().addScaledVector(n,pts[i][3]*(i?1:1+.18*Math.sin(w*5))),n,u:[k/sides,len*.35]}})});
  for(let i=0;i<ring.length-1;i++)for(let k=0;k<sides;k++)for(const q of [ring[i][k],ring[i][k+1],ring[i+1][k+1],ring[i][k],ring[i+1][k+1],ring[i+1][k]]){out.p.push(q.p.x,q.p.y,q.p.z);out.n.push(q.n.x,q.n.y,q.n.z);out.u.push(...q.u)}}
const solid=o=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.u,2));return g};
const E=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
// one broadleaf tree, about 7.5 m tall at scale 1, trunk 0.2 m thick where you grab it
export function broadleaf(seed,n=78){const R=rng(seed),o={p:[],n:[],u:[]},L=cards(),bx=(R()-.5)*.5,bz=(R()-.5)*.5,lobes=[[bx,6,bz,1.7]];
  tube([[0,-.4,0,.36],[0,.25,0,.24],[0,1.4,0,.19],[bx*.4,3,bz*.4,.16],[bx,4.8,bz,.1],[bx,6.3,bz,.03]],10,o);
  for(let k=0;k<6;k++){const a=k*1.05+R(),y=2.5+k*.42,l=1.5+R()*.8,e=[bx*.4+Math.cos(a)*l,y+1.1+R()*.5,bz*.4+Math.sin(a)*l];tube([[bx*.35,y,bz*.35,.085],[(bx*.35+e[0])*.5,y+.4,(bz*.35+e[2])*.5,.06],[...e,.02]],6,o);lobes.push([...e,1.15+R()*.45])}
  for(let k=0;k<n;k++){const b=lobes[k%lobes.length],a=R()*6.3,t=Math.acos(1-R()*1.75),d=.55+.45*R(),dir=[Math.sin(t)*Math.cos(a),Math.cos(t)*.8,Math.sin(t)*Math.sin(a)],at=b.slice(0,3).map((v,i)=>v+dir[i]*b[3]*d),s=1.35+R()*.6;
    L.add(at,E(R()*2.4-1.2,R()*6.3,R()*6.3),s,s,(v,x,y,z)=>v.set(x-b[0]*.7,y-b[1]*.75-1.0,z-b[2]*.7).normalize(),(x,y,z)=>.42+.62*Math.min(1,Math.hypot(x-b[0],(y-b[1]+.4),z-b[2])/b[3]/1.25)*(.75+.05*y),.5)}
  return {wood:solid(o),leaf:L.geo()}}
export function pine(seed){const R=rng(seed),o={p:[],n:[],u:[]},L=cards();tube([[0,-.4,0,.32],[0,.3,0,.21],[0,3,0,.16],[0,6.5,0,.08],[0,9.4,0,.015]],9,o);
  for(let y=1.7,k=0;y<9.2;y+=.32){const t=(y-1.7)/7.6,l=2.35*(1-t)+.35,m=t>.75?4:6;for(let j=0;j<m;j++){const a=k*.7+j*6.28/m+R()*.35,q=E(0,a,0).multiply(E(Math.PI/2+.22+.25*(1-t)+R()*.12,0,(R()-.5)*.5));L.add([0,y+R()*.15,0],q,l*.85,l,(v,x,yy,z)=>v.set(x,.75,z).normalize(),(x,yy,z)=>.35+.65*Math.min(1,Math.hypot(x,z)/l))}k++}
  L.add([0,8.5,0],E(0,0,0),.7,1.3,(v,x,y,z)=>v.set(x,1,z).normalize(),()=>1);L.add([0,8.5,0],E(0,1.57,0),.7,1.3,(v,x,y,z)=>v.set(x,1,z).normalize(),()=>1);return {wood:solid(o),leaf:L.geo()}}
export function bush(seed){const R=rng(seed),L=cards();for(let k=0;k<13;k++){const a=k*2.4;L.add([Math.cos(a)*.3,-.12+R()*.2,Math.sin(a)*.3],E(-.35-R()*.5,Math.PI/2-a,0),1,.95,(v,x,y,z)=>v.set(x,y+.35,z).normalize(),(x,y)=>.4+.6*Math.min(1,y))}return L.geo()}
export function tuft(w,h){const L=cards();for(let k=0;k<3;k++)L.add([0,0,0],E((k-1)*.12,k*1.05,0),w,h,v=>v.set(0,1,0),(x,y)=>.6+.4*y/h);return L.geo()}
export const bark=()=>{const s=surf('bark(uv)',1024,3);return new THREE.MeshLambertMaterial({map:s.map,normalMap:s.nrm})};
export const timber=(a,b)=>{const s=surf(`wood(uv,${a},${b})`,1024,2.5);return new THREE.MeshLambertMaterial({map:s.map,normalMap:s.nrm})};
