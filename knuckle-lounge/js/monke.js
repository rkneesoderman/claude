// Fig: an original monke. Head and torso are sculpted from blended blobs and painted per vertex; arms use two-bone IK.
import * as THREE from 'three';
const C={fur:'#8d63bd',furLo:'#6d479c',cream:'#f6dfbd',coral:'#ef7f6b',tuft:'#ffa630',dark:'#24142f',amber:'#ffc23d'};
const col=Object.fromEntries(Object.entries(C).map(([k,v])=>[k,new THREE.Color(v)]));
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4};
const ell=(p,c,r)=>{const x=(p.x-c[0])/r[0],y=(p.y-c[1])/r[1],z=(p.z-c[2])/r[2];return (Math.hypot(x,y,z)-1)*Math.min(...r)};
const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// shoot rays out from the centre and stop on the blob surface
function sculpt(sdf,paint,centre,rmax,detail){
  const g=new THREE.IcosahedronGeometry(1,detail),P=g.attributes.position,N=g.attributes.normal,cs=new Float32Array(P.count*3),d=new THREE.Vector3(),p=new THREE.Vector3(),q=new THREE.Vector3(),o=new THREE.Vector3(...centre),c=new THREE.Color();
  const at=t=>sdf(p.copy(o).addScaledVector(d,t));
  for(let i=0;i<P.count;i++){d.fromBufferAttribute(P,i).normalize();let lo=0,hi=rmax;for(let t=rmax;t>0;t-=rmax/50)if(at(t)<0){lo=t;hi=t+rmax/50;break}
    for(let k=0;k<12;k++){const m=(lo+hi)/2;at(m)<0?lo=m:hi=m}at(lo);P.setXYZ(i,p.x,p.y,p.z);
    const e=0.002,b=sdf(p);d.set(sdf(q.copy(p).setX(p.x+e))-b,sdf(q.copy(p).setY(p.y+e))-b,sdf(q.copy(p).setZ(p.z+e))-b).normalize();N.setXYZ(i,d.x,d.y,d.z);
    paint(p,c);cs.set([c.r,c.g,c.b],i*3)}
  g.setAttribute('color',new THREE.BufferAttribute(cs,3));g.deleteAttribute('uv');return g}
// soft fur: fine strands in the colour, and a bright fuzzy edge
function furry(m){m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('void main() {','varying vec3 vOb;varying float vRim;\nvoid main() {').replace('#include <project_vertex>','#include <project_vertex>\nvOb=position;vRim=1.0-abs(dot(normalize(normalMatrix*normal),normalize(mvPosition.xyz)));');
  s.fragmentShader=s.fragmentShader.replace('void main() {',`varying vec3 vOb;varying float vRim;
float h3(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main() {`).replace('#include <color_fragment>','#include <color_fragment>\nfloat fz=n3(vOb*vec3(330.0,75.0,330.0))*0.65+n3(vOb*vec3(130.0,34.0,130.0))*0.35;diffuseColor.rgb*=0.68+0.6*fz;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+0.05,pow(vRim,2.5)*0.75);')};
  m.customProgramCacheKey=()=>'fur';return m}

const headSDF=p=>{const x=Math.abs(p.x),q={x,y:p.y,z:p.z};let d=ell(q,[0,0.055,0.05],[0.132,0.125,0.13]);
  d=smin(d,ell(q,[0.075,-0.035,0],[0.066,0.058,0.066]),0.05);d=smin(d,ell(q,[0.036,0.052,-0.055],[0.05,0.022,0.032]),0.03);
  d=smin(d,ell(q,[0,-0.045,-0.072],[0.064,0.042,0.046]),0.03);return d};
const headPaint=(p,c)=>{const x=Math.abs(p.x);
  const eye=Math.hypot(x-0.042,(p.y-0.014)*1.0)-0.047,muz=Math.hypot(x/1.35,(p.y+0.045)/0.95)-0.055,f=Math.min(eye,muz);
  c.copy(col.fur).lerp(col.furLo,step(0.03,0.17,p.z));c.lerp(col.cream,(1-step(-0.004,0.004,f))*(1-step(-0.03,-0.015,p.z)));
  const ch=Math.hypot(x-0.078,p.y+0.03);if(p.z<-0.02)c.lerp(col.coral,0.55*(1-step(0.008,0.024,ch)))};
const bodySDF=p=>{const q={x:Math.abs(p.x),y:p.y,z:p.z};let d=ell(q,[0,0.03,0],[0.15,0.15,0.115]);d=smin(d,ell(q,[0,-0.1,-0.01],[0.168,0.135,0.145]),0.08);
  d=smin(d,ell(q,[0.12,0.09,0],[0.07,0.06,0.065]),0.05);return smin(d,ell(q,[0.1,-0.19,-0.06],[0.07,0.055,0.1]),0.03)};
const bodyPaint=(p,c)=>{const b=Math.hypot(p.x/0.105,(p.y+0.06)/0.14)-1;c.copy(col.fur).lerp(col.furLo,step(0,0.13,p.z));if(p.z<0&&p.y>-0.19)c.lerp(col.cream,1-step(-0.05,0.05,b))};
let GEO=null;
const S=(r,a=20,b=14)=>new THREE.SphereGeometry(r,a,b);

export function makeMonke(){
  GEO??={head:sculpt(headSDF,headPaint,[0,0.03,0.03],0.24,36),body:sculpt(bodySDF,bodyPaint,[0,-0.06,0],0.36,26)};
  const L=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o}),fur=furry(L(C.fur)),painted=furry(L('#ffffff',{vertexColors:true})),cream=L(C.cream),coral=L(C.coral),tuft=furry(L(C.tuft)),dark=L(C.dark);
  const shine=(c,s)=>new THREE.MeshPhongMaterial({color:c,shininess:s,specular:0x555555});
  const R={root:new THREE.Group(),head:new THREE.Group(),body:new THREE.Group()};R.root.add(R.head,R.body);
  const add=(g,m,to,p=[0,0,0],s=[1,1,1])=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.scale.set(...s);to.add(o);return o};
  // head: the origin is between the eyes, looking down -z
  add(GEO.head,painted,R.head);
  R.lids=[];R.ears=[];
  for(const s of [-1,1]){
    const e=new THREE.Group();e.position.set(s*0.042,0.013,-0.079);R.head.add(e);
    add(S(0.0275,24,18),shine('#fffaf0',60),e,[0,0,0],[1,1.12,0.62]);add(S(0.0205),shine(C.amber,90),e,[-s*0.003,-0.001,-0.0078],[1,1.08,0.55]);add(S(0.013),shine(C.dark,120),e,[-s*0.003,-0.001,-0.0138],[1,1.1,0.55]);
    add(S(0.0045,10,8),new THREE.MeshBasicMaterial({color:0xffffff}),e,[0.004,0.008,-0.0195]);
    R.lids.push(add(S(0.0295,20,14),fur,e,[0,0,0],[1,1.12,0.66]));
    const ear=new THREE.Group();ear.position.set(s*0.142,0.075,0.045);ear.rotation.set(0,-s*0.35,-s*0.12);R.head.add(ear);R.ears.push(ear);
    add(S(0.06,26,20),fur,ear,[0,0,0],[1,1.05,0.38]);add(S(0.043,24,18),coral,ear,[0,0,-0.013],[1,1.06,0.34]);
    add(S(0.0055,10,8),dark,R.head,[s*0.0115,-0.028,-0.1165],[1,0.75,0.6]);
  }
  const smile=new THREE.CatmullRomCurve3([-0.034,-0.02,0,0.02,0.034].map(x=>{const y=-0.066+x*x*11;let z=-0.13;const p={x,y,z};while(headSDF(p)>0.0004&&p.z<0)p.z+=0.0005;return new THREE.Vector3(x,y,p.z)}));
  add(new THREE.TubeGeometry(smile,20,0.0026,8),dark,R.head);
  // swept orange crest
  for(let i=0;i<6;i++){const t=i/5,g=new THREE.ConeGeometry(0.04-0.012*Math.abs(t-0.35),0.105-0.045*t,16);const a=-0.75+t*1.75,o=add(g,tuft,R.head,[0,0.055+Math.cos(a)*0.135,0.05+Math.sin(a)*0.14],[0.9,1,1.1]);o.rotation.x=a+0.55}
  // body, feet, tail
  add(GEO.body,painted,R.body);
  for(const s of [-1,1]){add(S(0.045,20,14),cream,R.body,[s*0.105,-0.222,-0.135],[1.05,0.55,1.35]);for(let k=-1;k<2;k++)add(S(0.017,12,10),cream,R.body,[s*0.105+k*0.026,-0.224,-0.192])}
  R.tail=new THREE.Group();R.tail.position.set(0,-0.14,0.1);R.body.add(R.tail);
  {const pts=[[0,0,0],[0,-0.03,0.12],[0,0.04,0.24],[0,0.18,0.27],[0,0.28,0.2],[0,0.27,0.12],[0,0.2,0.13]].map(p=>new THREE.Vector3(...p)),g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),60,0.026,12),n=g.attributes.position.count,cs=[];
    for(let i=0;i<n;i++){const k=Math.floor(i/13)/60,c=k>0.45&&Math.floor(k*16)%2?col.tuft:col.fur;cs.push(c.r,c.g,c.b)}g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));add(g,painted,R.tail);add(S(0.031),tuft,R.tail,pts[6].toArray())}
  const cyl=(a,b)=>{const g=new THREE.CylinderGeometry(b,a,1,18,1,true);g.translate(0,0.5,0);return g};
  R.arms=[0,1].map(()=>({up:add(cyl(0.056,0.046),fur,R.root),fo:add(cyl(0.046,0.05),fur,R.root),el:add(S(0.0465),fur,R.root),sh:add(S(0.062),fur,R.root)}));
  // big four-finger mitts. Right hand frame: back of hand +x, arm +y, thumb side -z
  R.hands=[0,1].map(i=>{const g=new THREE.Group(),m=new THREE.Group();R.root.add(g);g.add(m);m.scale.set(i?1.2:-1.2,1.2,1.2);
    add(S(0.05,24,18),fur,m,[0.012,0.012,0],[0.68,1.05,1]);add(S(0.036),cream,m,[-0.012,0.004,0],[0.5,1,1]);
    const finger=(p,r,a,b)=>{const pv=new THREE.Group();pv.position.set(...p);m.add(pv);const g1=new THREE.CapsuleGeometry(r,a,6,12);g1.translate(0,-a/2,0);add(g1,fur,pv);const j=new THREE.Group();j.position.y=-a;pv.add(j);const g2=new THREE.CapsuleGeometry(r*0.96,b,6,12);g2.translate(0,-b/2,0);add(g2,cream,j);return {pv,j}};
    return {g,fingers:[-0.03,0,0.03].map((z,k)=>finger([0.014,-0.034,z],0.0145,k===1?0.03:0.026,0.022)),thumb:finger([-0.004,0,-0.044],0.0145,0.022,0.018),curl:[0.2,0.2,0]}});
  return R;
}
const Y=new THREE.Vector3(0,1,0),v=new THREE.Vector3(),q=new THREE.Quaternion();
function limb(m,A,B){v.subVectors(B,A);const l=v.length();m.position.copy(A);m.quaternion.setFromUnitVectors(Y,v.normalize());m.scale.set(1,l,1)}
// P: head, headQ, yaw, hands[{pos,q}], fingers[{i,g,t}], speed, time
export function poseMonke(R,P,dt){
  R.head.position.copy(P.head);R.head.quaternion.copy(P.headQ);
  const up=v.set(0,1,0).applyQuaternion(P.headQ).clone(),lean=Math.min(0.45,P.speed*0.07);
  R.body.rotation.set(-lean,P.yaw,0,'YXZ');R.body.position.copy(P.head).addScaledVector(up,-0.12);R.body.position.y-=0.165;R.body.translateZ(0.06+lean*0.16);
  R.tail.rotation.set(Math.sin(P.time*2.1)*0.1,Math.sin(P.time*1.6)*0.35,0);
  const b=P.time%3.7,shut=b<0.14?Math.sin(b/0.14*Math.PI):0;R.lids.forEach(l=>{l.visible=shut>0.05;l.scale.y=1.12*shut});
  R.ears.forEach((e,i)=>e.rotation.z=(i?-1:1)*(0.12+0.07*Math.sin(P.time*1.3+i)));
  const right=new THREE.Vector3(1,0,0).applyAxisAngle(Y,P.yaw),fwd=new THREE.Vector3(0,0,-1).applyAxisAngle(Y,P.yaw);
  for(let i=0;i<2;i++){const Hd=R.hands[i],s=i?1:-1,hp=P.hands[i],f=P.fingers[i],k=Math.min(1,dt*18);Hd.g.position.copy(hp.pos);Hd.g.quaternion.copy(hp.q);
    [f.i,f.g,f.t].forEach((t,n)=>Hd.curl[n]+=(t-Hd.curl[n])*k);
    Hd.fingers.forEach((F,n)=>{const c=Hd.curl[n?1:0];F.pv.rotation.set((n-1)*-0.16*(1-c),0,-(0.15+c*1.3));F.j.rotation.z=-(0.15+c*1.4)});Hd.thumb.pv.rotation.set(0.85-Hd.curl[2]*0.7,0,-0.35);Hd.thumb.j.rotation.x=-Hd.curl[2]*0.9;
    const Sh=new THREE.Vector3(s*0.15,0.09,0).applyQuaternion(R.body.quaternion).add(R.body.position),W=new THREE.Vector3(s*0.012,0.045,0).applyQuaternion(hp.q).add(hp.pos),a=0.33,c=0.34,d=W.distanceTo(Sh);let E;
    if(d>=a+c-1e-4)E=Sh.clone().lerp(W,a/(a+c));
    else{const dir=W.clone().sub(Sh).normalize(),x=(a*a-c*c+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-x*x)),pole=right.clone().multiplyScalar(s*0.55).addScaledVector(Y,-0.25).addScaledVector(fwd,-0.8);pole.addScaledVector(dir,-pole.dot(dir)).normalize();E=Sh.clone().addScaledVector(dir,x).addScaledVector(pole,h)}
    const A=R.arms[i];limb(A.up,Sh,E);limb(A.fo,E,W);A.el.position.copy(E);A.sh.position.copy(Sh)}
}
export const showSelf=(R,first)=>{R.head.visible=R.body.visible=!first;R.arms.forEach(a=>a.sh.visible=a.up.visible=!first)};
