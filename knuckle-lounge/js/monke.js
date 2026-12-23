// Fig: an original silverback gorilla with an orange neckerchief. Head and torso are sculpted from blended blobs and painted per vertex; arms use two-bone IK.
import * as THREE from 'three';
const C={fur:'#75707f',furHi:'#a08a86',silver:'#dcdde4',skin:'#7b6a6e',skinHi:'#ab9394',scarf:'#ff8a2b',dark:'#17121c',amber:'#b8702a'};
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

const headSDF=p=>{const q={x:Math.abs(p.x),y:p.y,z:p.z};let d=ell(q,[0,0.055,0.06],[0.112,0.115,0.125]);
  d=smin(d,ell(q,[0,0.145,0.085],[0.052,0.066,0.095]),0.07);                       // tall crown
  d=smin(d,ell(q,[0.055,-0.06,0.005],[0.07,0.07,0.085]),0.05);                     // jaw muscles
  d=smin(d,ell(q,[0.038,0.047,-0.062],[0.062,0.023,0.036]),0.022);                 // brow ridge
  d=smin(d,ell(q,[0,-0.06,-0.078],[0.078,0.05,0.058]),0.03);                       // muzzle
  return smin(d,ell(q,[0.017,-0.022,-0.115],[0.026,0.021,0.026]),0.018)};          // broad nose
const headPaint=(p,c)=>{const x=Math.abs(p.x),eye=Math.hypot((x-0.04)/1.25,p.y-0.02)-0.046,muz=Math.hypot(x/1.25,p.y+0.055)-0.068,f=Math.min(eye,muz);
  c.copy(col.fur).lerp(col.furHi,0.55*step(0.1,0.2,p.y));c.lerp(col.skin,(1-step(-0.004,0.005,f))*(1-step(-0.025,-0.01,p.z)));
  if(p.z<-0.05)c.lerp(col.skinHi,0.55*(1-step(0.01,0.05,Math.hypot(x,(p.y+0.075)*1.2))))};
const bodySDF=p=>{const q={x:Math.abs(p.x),y:p.y,z:p.z};let d=ell(q,[0,0.03,0.01],[0.185,0.155,0.14]);d=smin(d,ell(q,[0,-0.1,-0.005],[0.165,0.135,0.15]),0.08);
  d=smin(d,ell(q,[0.16,0.09,0.01],[0.092,0.085,0.09]),0.06);d=smin(d,ell(q,[0,0.14,0.03],[0.105,0.075,0.085]),0.07);d=smin(d,ell(q,[0.066,0.035,-0.095],[0.075,0.055,0.05]),0.03);
  return smin(d,ell(q,[0.112,-0.185,-0.055],[0.078,0.062,0.105]),0.03)};
const bodyPaint=(p,c)=>{c.copy(col.fur);const w=0.012*Math.sin(p.x*70)+0.01*Math.sin(p.x*131);c.lerp(col.silver,step(0.0,0.07,p.z)*step(-0.2+w,-0.13+w,p.y)*(1-step(0.09+w,0.15+w,p.y)));
  const b=Math.hypot(p.x/0.135,(p.y-0.035)/0.062)-1;if(p.z<-0.05)c.lerp(col.skin,0.85*(1-step(-0.1,0.12,b)))};
// put something on the face: the z of the surface at (x,y)
const faceZ=(x,y)=>{let z=-0.19;while(z<0&&headSDF({x,y,z})>0)z+=0.0008;return z};
let GEO=null;
const S=(r,a=20,b=14)=>new THREE.SphereGeometry(r,a,b);

export function makeMonke(){
  GEO??={head:sculpt(headSDF,headPaint,[0,0.03,0.03],0.26,38),body:sculpt(bodySDF,bodyPaint,[0,-0.04,0],0.4,30)};
  const L=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o}),fur=furry(L(C.fur)),painted=furry(L('#ffffff',{vertexColors:true})),skin=L(C.skin),skinHi=L(C.skinHi),scarf=L(C.scarf,{side:THREE.DoubleSide}),dark=L(C.dark);
  const shine=(c,s)=>new THREE.MeshPhongMaterial({color:c,shininess:s,specular:0x555555});
  const R={root:new THREE.Group(),head:new THREE.Group(),body:new THREE.Group()};R.root.add(R.head,R.body);
  const add=(g,m,to,p=[0,0,0],s=[1,1,1])=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.scale.set(...s);o.receiveShadow=true;to.add(o);return o};
  // head: the origin is between the eyes, looking down -z
  add(GEO.head,painted,R.head);R.lids=[];R.ears=[];
  for(const s of [-1,1]){const e=new THREE.Group();e.position.set(s*0.041,0.013,faceZ(0.041,0.013)+0.008);R.head.add(e);
    add(S(0.0185,20,14),shine('#f3e9dc',60),e);add(S(0.0135),shine(C.amber,90),e,[-s*0.002,0,-0.0085]);add(S(0.0085),shine(C.dark,120),e,[-s*0.002,0,-0.0145]);
    add(S(0.0033,10,8),new THREE.MeshBasicMaterial({color:0xffffff}),e,[0.003,0.005,-0.0215]);R.lids.push(add(S(0.0205,18,12),skin,e));
    const lid=add(new THREE.SphereGeometry(0.0208,20,10,0,Math.PI*2,0,1.05),skin,e);lid.rotation.set(-0.5,0,-s*0.2);
    const ear=new THREE.Group();ear.position.set(s*0.112,0.02,0.05);ear.rotation.y=-s*0.4;R.head.add(ear);R.ears.push(ear);add(S(0.03),skin,ear,[0,0,0],[0.8,1.1,0.4]);add(S(0.018),dark,ear,[0,0,-0.008],[0.7,1,0.3]);
    add(S(0.0105,14,10),dark,R.head,[s*0.018,-0.028,faceZ(0.018,-0.028)+0.004],[1.05,0.7,0.6])}
  const mouth=new THREE.CatmullRomCurve3([-0.05,-0.028,0,0.028,0.05].map(x=>{const y=-0.078+x*x*5;return new THREE.Vector3(x,y,faceZ(x,y)-0.0005)}));add(new THREE.TubeGeometry(mouth,24,0.0024,8),dark,R.head);
  add(GEO.body,painted,R.body);
  // neckerchief: a rolled band and a knot of cloth on the chest
  {const pts=[],out=(y,a)=>{let t=0.3;while(t>0&&bodySDF({x:Math.sin(a)*t,y,z:0.02+Math.cos(a)*t})>0.004)t-=0.001;return new THREE.Vector3(Math.sin(a)*t,y,0.02+Math.cos(a)*t)};
    for(let i=0;i<28;i++){const a=i/28*Math.PI*2;pts.push(out(0.155-0.03*Math.max(0,-Math.cos(a)),a))}add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),80,0.015,10,true),scarf,R.body);
    const N=14,v=[],id=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const t=j/N,x=(i/N*2-1)*0.12*(1-t),y=0.128-0.15*t;let z=-0.3;while(z<0&&bodySDF({x,y,z})>0.007)z+=0.001;v.push(x,y,z);if(i<N&&j<N){const k=j*(N+1)+i;id.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(id);g.computeVertexNormals();add(g,scarf,R.body)}
  for(const s of [-1,1]){add(S(0.046,20,14),skin,R.body,[s*0.118,-0.225,-0.145],[1.1,0.55,1.5]);for(let k=-1;k<2;k++)add(S(0.018,12,10),skinHi,R.body,[s*0.118+k*0.027,-0.227,-0.208])}
  const cyl=(a,b)=>{const g=new THREE.CylinderGeometry(b,a,1,18,1,true);g.translate(0,0.5,0);return g};
  R.arms=[0,1].map(()=>({up:add(cyl(0.078,0.06),fur,R.root),fo:add(cyl(0.062,0.058),fur,R.root),el:add(S(0.062),fur,R.root),sh:add(S(0.088),fur,R.root)}));
  // big leathery hands with three digits: two fingers and a thumb. Right hand frame: back of hand +x, arm +y, thumb side -z
  R.hands=[0,1].map(i=>{const g=new THREE.Group(),m=new THREE.Group();R.root.add(g);g.add(m);m.scale.set(i?1.35:-1.35,1.35,1.35);
    add(S(0.05,24,18),skin,m,[0.012,0.006,0],[0.68,1.05,1]);add(S(0.037),skinHi,m,[-0.012,0.004,0],[0.5,1,1]);
    const finger=(p,r,a,b)=>{const pv=new THREE.Group();pv.position.set(...p);m.add(pv);const g1=new THREE.CapsuleGeometry(r,a,6,12);g1.translate(0,-a/2,0);add(g1,skin,pv);const j=new THREE.Group();j.position.y=-a;pv.add(j);const g2=new THREE.CapsuleGeometry(r*0.96,b,6,12);g2.translate(0,-b/2,0);add(g2,skinHi,j);return {pv,j}};
    return {g,fingers:[-0.024,0.024].map(z=>finger([0.014,-0.034,z],0.021,0.03,0.022)),thumb:finger([-0.004,0,-0.046],0.019,0.024,0.018),curl:[0.2,0.2,0]}});
  return R;
}
const Y=new THREE.Vector3(0,1,0),v=new THREE.Vector3(),q=new THREE.Quaternion();
function limb(m,A,B){v.subVectors(B,A);const l=v.length();m.position.copy(A);m.quaternion.setFromUnitVectors(Y,v.normalize());m.scale.set(1,l,1)}
// P: head, headQ, yaw, hands[{pos,q}], fingers[{i,g,t}], speed, time
export function poseMonke(R,P,dt){
  R.head.position.copy(P.head);R.head.quaternion.copy(P.headQ);
  const up=v.set(0,1,0).applyQuaternion(P.headQ).clone(),lean=Math.min(0.45,P.speed*0.07);
  R.body.rotation.set(-lean,P.yaw,0,'YXZ');R.body.position.copy(P.head).addScaledVector(up,-0.11);R.body.position.y-=0.165;R.body.translateZ(0.085+lean*0.16);
  const b=P.time%3.7,shut=b<0.14?Math.sin(b/0.14*Math.PI):0;R.lids.forEach(l=>{l.visible=shut>0.05;l.scale.y=Math.max(0.01,shut)});
  R.ears.forEach((e,i)=>e.rotation.z=(i?-1:1)*0.06*Math.sin(P.time*1.3+i));
  const right=new THREE.Vector3(1,0,0).applyAxisAngle(Y,P.yaw),fwd=new THREE.Vector3(0,0,-1).applyAxisAngle(Y,P.yaw);
  for(let i=0;i<2;i++){const Hd=R.hands[i],s=i?1:-1,hp=P.hands[i],f=P.fingers[i],k=Math.min(1,dt*18);Hd.g.position.copy(hp.pos);Hd.g.quaternion.copy(hp.q);
    [f.i,f.g,f.t].forEach((t,n)=>Hd.curl[n]+=(t-Hd.curl[n])*k);
    Hd.fingers.forEach((F,n)=>{const c=Hd.curl[n?1:0];F.pv.rotation.set((n-0.5)*-0.2*(1-c),0,-(0.15+c*1.3));F.j.rotation.z=-(0.15+c*1.4)});Hd.thumb.pv.rotation.set(0.85-Hd.curl[2]*0.7,0,-0.35);Hd.thumb.j.rotation.x=-Hd.curl[2]*0.9;
    const Sh=new THREE.Vector3(s*0.185,0.09,0.01).applyQuaternion(R.body.quaternion).add(R.body.position),W=new THREE.Vector3(s*0.012,0.045,0).applyQuaternion(hp.q).add(hp.pos),a=0.33,c=0.34,d=W.distanceTo(Sh);let E;
    if(d>=a+c-1e-4)E=Sh.clone().lerp(W,a/(a+c));
    else{const dir=W.clone().sub(Sh).normalize(),x=(a*a-c*c+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-x*x)),pole=right.clone().multiplyScalar(s*0.55).addScaledVector(Y,-0.25).addScaledVector(fwd,-0.8);pole.addScaledVector(dir,-pole.dot(dir)).normalize();E=Sh.clone().addScaledVector(dir,x).addScaledVector(pole,h)}
    const A=R.arms[i];limb(A.up,Sh,E);limb(A.fo,E,W);A.el.position.copy(E);A.sh.position.copy(Sh)}
}
export const showSelf=(R,first)=>{R.head.visible=R.body.visible=!first;R.arms.forEach(a=>a.sh.visible=a.up.visible=!first)};
