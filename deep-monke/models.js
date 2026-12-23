// The monkeys and monsters. Every body is sculpted from soft blended shapes (a distance field) and turned into one smooth mesh,
// so there are no seams between parts. Arms are bendy tubes re-shaped every frame; hands have an open and a closed sculpt.
import * as THREE from 'three';
const {hypot,min,max,abs,sqrt}=Math;
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);

// ---------- sculpting ----------
export const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*0.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{const X=(x-cx)/rx,Y=(y-cy)/ry,Z=(z-cz)/rz,k=hypot(X,Y,Z);return (k-1)*min(rx,ry,rz)*(k<1?1:1)};
const sph=(x,y,z,cx,cy,cz,r)=>hypot(x-cx,y-cy,z-cz)-r;
const cap=(x,y,z,a,b,r0,r1=r0)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2],t=max(0,min(1,(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz)));return hypot(px-dx*t,py-dy*t,pz-dz*t)-(r0+(r1-r0)*t)};
// naive surface nets: a smooth mesh round everywhere f<0
export function surfaceNets(f,mn,mx,c){
  const n=[0,1,2].map(a=>Math.ceil((mx[a]-mn[a])/c)+1),[nx,ny,nz]=n,D=new Float32Array(nx*ny*nz),st=[1,nx,nx*ny];
  for(let k=0,q=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)D[q++]=f(mn[0]+i*c,mn[1]+j*c,mn[2]+k*c);
  const vi=new Int32Array(D.length).fill(-1),P=[],N=[],I=[],co=[0,1,nx,nx+1,st[2],st[2]+1,st[2]+nx,st[2]+nx+1],E=[];
  for(let a=0;a<8;a++)for(let b=0;b<3;b++)if(!(a>>b&1))E.push([a,a|1<<b]);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const q=i+j*nx+k*st[2];let m=0;for(let a=0;a<8;a++)if(D[q+co[a]]<0)m|=1<<a;if(!m||m===255)continue;
    let x=0,y=0,z=0,w=0;for(const [a,b] of E){if((m>>a&1)===(m>>b&1))continue;const u=D[q+co[a]],v=D[q+co[b]],t=u/(u-v);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;w++}
    const X=mn[0]+(i+x/w)*c,Y=mn[1]+(j+y/w)*c,Z=mn[2]+(k+z/w)*c,e=c*0.5;vi[q]=P.length/3;P.push(X,Y,Z);
    const gx=f(X+e,Y,Z)-f(X-e,Y,Z),gy=f(X,Y+e,Z)-f(X,Y-e,Z),gz=f(X,Y,Z+e)-f(X,Y,Z-e),l=hypot(gx,gy,gz)||1;N.push(gx/l,gy/l,gz/l)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const q=i+j*nx+k*st[2],s=D[q]<0;for(let a=0;a<3;a++){if((D[q+st[a]]<0)===s)continue;const u=st[(a+1)%3],v=st[(a+2)%3],A=vi[q-u-v],B=vi[q-v],C=vi[q],F=vi[q-u];
      if(s)I.push(A,B,C,A,C,F);else I.push(A,C,B,A,F,C)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);return g}
// paint: how far each point is inside bare skin (x) and dark mouth (y); the shader turns that into crisp edges
function paint(g,skin,dark){const p=g.attributes.position,a=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);a[i*2]=skin?skin(x,y,z):-1;a[i*2+1]=dark?dark(x,y,z):-1}g.setAttribute('aM',new THREE.BufferAttribute(a,2));return g}

// ---------- fur ----------
const GORE={0:'float gr=0.;',hand:'float gr=.82+.3*nB;',arm:'float gr=smoothstep(.36,.47,vO.y+(nB-.5)*.12+(nA-.5)*.05);',
  body:'float gr=smoothstep(.02,.1,-.2-vO.y+(nB-.5)*.16)+smoothstep(.13,.04,length((vO-vec3(.03,-.17,-.1))*vec3(.8,.7,1.))+(nB-.5)*.14)*.9;',
  head:'float gm=length(vec2((vO.y+.062-vO.x*vO.x*3.6)/.039,vO.x/.11));float gr=(vO.z<-.02?smoothstep(1.5,1.12,gm+(nB-.5)*.4):0.)+smoothstep(.07,.03,length(vO-vec3(.09,.05,-.06))+(nB-.5)*.07)*.85+(abs(vO.x)>.118&&vO.z<.026?.95:0.);'};
export function furMat(fur,skin=0xb2b3b6,o={}){
  const m=new THREE.MeshLambertMaterial({color:0xffffff,side:o.side||THREE.FrontSide});m.userData={fur:{value:new THREE.Color(fur)},skin:{value:new THREE.Color(skin)},dark:{value:new THREE.Color(o.dark??0x16090a)},rim:{value:o.rim??0.55},glow:{value:o.glow??0}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uFur:m.userData.fur,uSkin:m.userData.skin,uDark:m.userData.dark,uRim:m.userData.rim,uGlow:m.userData.glow});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aM;attribute vec3 aO;varying vec2 vM;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvM=aM;vO='+(o.tube?'aO':'position')+';');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vM;varying vec3 vO;uniform vec3 uFur,uSkin,uDark;uniform float uRim,uGlow;
float h3(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`float nA=n3(vO*vec3(170.,60.,170.)),nB=n3(vO*22.);
float tuft=(nA-.5)*.009;float sk=smoothstep(-.006,.006,vM.x+tuft),dk=smoothstep(-.004,.004,vM.y);${GORE[o.gore||0]}
vec3 fc=uFur*(.72+.36*nA)*(.82+.32*nB);vec3 sc=uSkin*(.8+.22*nA)*(.86+.26*nB);diffuseColor.rgb=mix(mix(mix(fc,sc,sk),vec3(.2,.022,.026)*(.6+.8*nA),clamp(gr,0.,1.)),uDark,dk);`)
    .replace('#include <opaque_fragment>',`float fr=pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.0);outgoingLight+=(uFur*.35+.65)*fr*uRim*(.25+.75*clamp(normal.y*.5+.6,0.,1.))*(1.-dk)*dot(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse,vec3(.5));outgoingLight+=diffuseColor.rgb*uGlow;
#include <opaque_fragment>`)};
  m.customProgramCacheKey=()=>'fur'+(o.tube?1:0)+(o.gore||'');return m}

// ---------- monkey sculpts (metres; head centre at the origin, face towards -z) ----------
const HEAD=(open=0,o={})=>(x,y,z)=>{const X=abs(x);
  let d=ell(x,y,z,0,.03,.012,.122,.114,.118);
  d=smin(d,ell(x,y,z,0,-.052,-.05,.084,.062,.066),.06);                                  // muzzle
  d=smin(d,cap(X,y,z,[0,.052,-.098],[.056,.05,-.084],.017),.04);                        // brow
  d=smin(d,ell(x,y,z,0,-.085-open*.022,-.05,.062,.03+open*.012,.055),.03);                // jaw
  d=smin(d,ell(x,y,z,0,-.03,-.118,.026,.022,.02),.03);                                    // nose
  if(!o.noEars){let e=ell(X,y,z,.13,.004,.022,.02,.047,.036);e=smax(e,-sph(X,y,z,.158,.004,.006,.03),.012);d=smin(d,e,.012)}
  if(!o.noEyes)d=smax(d,-sph(X,y,z,.046,.014,-.118,.034),.014);                           // sockets
  d=smax(d,-sph(X,y,z,.0135,-.034,-.142,.0065),.004);                                     // nostrils
  const my=-.082-open*.012+X*X*.5*(open>.2?0:1);d=smax(d,-ell(x,y,z,0,my,-.13,.056,.0065+open*.026,.05),.006);return d};
const FACE=(x,y,z)=>{const X=abs(x);if(z>-.028)return max(-.04,min(.03,(X-.124)*2));          // ears
  const a=.064-hypot(X-.046,(y-.02)*1.0),b=(1-hypot(x/.098,(y+.062)/.074))*.07;return max(a,b)+max(0,(-.05-z))*.12-.004};
const MOUTH=open=>(x,y,z)=>{const X=abs(x),my=-.082-open*.012+X*X*.5*(open>.2?0:1);return z<-.03?.0-ell(x,y,z,0,my,-.13,.058,.008+open*.0265,.056)+.0005:-1};
const TORSO=(x,y,z)=>{const X=abs(x);let d=ell(x,y,z,0,-.2,.012,.135,.14,.098);d=smin(d,ell(x,y,z,0,-.345,.008,.12,.115,.095),.09);d=smin(d,cap(X,y,z,[.05,-.098,.012],[.15,-.135,.012],.063),.06);d=smin(d,cap(x,y,z,[0,.03,.012],[0,-.12,.012],.058,.07),.06);return smax(d,-(y+.45),.05)};
const CHEST=(x,y,z)=>z<0?(1-Math.pow(abs(x/.086)**2.8+abs((y+.285)/.125)**2.8,1/2.8))*.08:-.06;
const HAND=fist=>(x,y,z)=>{ // a left hand: fingers along -z, palm faces +x, thumb on top (+y)
  let d=ell(x,y,z,0,0,.004,.021,.045,.05);d=smin(d,cap(x,y,z,[0,0,.02],[0,0,.1],.03,.034),.03);
  for(let i=0;i<2;i++){const fy=-.021+i*.041,l=[.066,.072][i],sp=(i-.5)*.016*(fist?0:1);let e;   // two thick fingers and a thumb
    if(fist){e=min(cap(x,y,z,[-.004,fy,-.036],[.004,fy,-.07],.0195),cap(x,y,z,[.004,fy,-.07],[.034,fy,-.068],.019),cap(x,y,z,[.034,fy,-.068],[.036,fy,-.036],.018))}
    else e=min(cap(x,y,z,[0,fy,-.034],[.003,fy+sp,-.034-l*.55],.0205,.0195),cap(x,y,z,[.003,fy+sp,-.034-l*.55],[.014,fy+sp*1.6,-.036-l],.0195,.0165));
    d=smin(d,e,.008)}
  const t=fist?[[.012,.036,.012],[.034,.042,-.03],[.046,.018,-.052]]:[[.008,.036,.014],[.018,.07,-.01],[.024,.092,-.042]];
  d=smin(d,min(cap(x,y,z,t[0],t[1],.0185,.0175),cap(x,y,z,t[1],t[2],.0175,.0145)),.012);return d};
const flipX=g=>{const h=g.clone(),p=h.attributes.position,n=h.attributes.normal,ix=h.index.array;for(let i=0;i<p.count;i++){p.setX(i,-p.getX(i));n.setX(i,-n.getX(i))}for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}return h};
const G={};const lazy=(k,f)=>G[k]||(G[k]=f());
const headGeo=o=>lazy('head'+o,()=>paint(surfaceNets(HEAD(o),[-.17,-.17,-.175],[.17,.17,.15],.0072),FACE,MOUTH(o)));
const torsoGeo=()=>lazy('torso',()=>paint(surfaceNets(TORSO,[-.23,-.5,-.13],[.23,.07,.14],.013),CHEST));
const handGeo=(i,fist)=>lazy('hand'+i+fist,()=>i?flipX(handGeo(0,fist)):paint(surfaceNets(HAND(fist),[-.05,-.07,-.14],[.07,.125,.14],.0062),(x,y,z)=>x>.006&&z<.03?.012*(x>.012?1:.2):-.02));
const merge=list=>{const P=[],N=[],C=[],I=[];let b=0;for(const [g0,col] of list){const g=g0.index?g0:g0,c=new THREE.Color(col),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.r,c.g,c.b)}
    if(g.index)for(const i of g.index.array)I.push(i+b);else for(let i=0;i<p.count;i++)I.push(i+b);b+=p.count}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g};
export const mergeColored=merge;
const eyeGeo=(iris=0x0b0b0d)=>lazy('eye'+iris,()=>{const L=[];for(const s of [-1,1]){const w=new THREE.SphereGeometry(.0305,18,14);w.translate(s*.046,.014,-.093);L.push([w,0xf4f1ea]);
    const p=new THREE.SphereGeometry(.021,16,12);p.scale(.95,1.1,.42);p.rotateY(s*-.05);p.translate(s*.044,.011,-.1165);L.push([p,iris]);const h=new THREE.SphereGeometry(.0042,8,6);h.translate(s*.044+.007,.022,-.1245);L.push([h,0xffffff])}return merge(L)});

// ---------- bendy arms ----------
const RN=14,SN=10;
function armMesh(mat,r0,r1,r2){const g=new THREE.BufferGeometry(),n=RN*(SN+1);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));
  const o=new Float32Array(n*3),m=new Float32Array(n*2).fill(-1),I=[];for(let i=0;i<RN;i++)for(let j=0;j<=SN;j++){const q=i*(SN+1)+j,a=j/SN*Math.PI*2;o.set([Math.cos(a)*.05,i/(RN-1)*.62,Math.sin(a)*.05],q*3);if(i<RN-1&&j<SN)I.push(q,q+1,q+SN+1,q+1,q+SN+2,q+SN+1)}
  g.setAttribute('aO',new THREE.BufferAttribute(o,3));g.setAttribute('aM',new THREE.BufferAttribute(m,2));g.setIndex(I);const M=new THREE.Mesh(g,mat);M.frustumCulled=false;M.userData.r=[r0,r1,r2];return M}
const _s=V3(),_e=V3(),_w=V3(),_d=V3(),_p=V3(),_t=V3(),_a=V3(),_b=V3(),_c=V3(),_q=V3();
function poseArm(M,S,W,pole,len){_d.copy(W).sub(S);let L=_d.length()||1e-4;len=min(len,max(len*.74,L*1.07));const u=len/2,h=L<len?sqrt(max(0,u*u-L*L/4)):0;_d.divideScalar(L);_p.copy(pole).addScaledVector(_d,-pole.dot(_d)).normalize();
  _e.copy(S).add(W).multiplyScalar(.5).addScaledVector(_p,h);_c.copy(_e).multiplyScalar(2).addScaledVector(S,-.5).addScaledVector(W,-.5);
  const P=M.geometry.attributes.position,N=M.geometry.attributes.normal,[r0,r1,r2]=M.userData.r,thin=L>len?max(.6,len/L):1;
  for(let i=0;i<RN;i++){const t=i/(RN-1),v=1-t;_q.set(0,0,0).addScaledVector(S,v*v).addScaledVector(_c,2*v*t).addScaledVector(W,t*t);_t.copy(_c).sub(S).multiplyScalar(v).add(_a.copy(W).sub(_c).multiplyScalar(t)).normalize();
    _a.copy(_p).addScaledVector(_t,-_p.dot(_t)).normalize();_b.crossVectors(_t,_a);const r=(t<.5?r0+(r1-r0)*t*2:r1+(r2-r1)*(t-.5)*2)*(1+.1*Math.sin(t*Math.PI*2)*(t<.5?1:-.7))*thin;
    for(let j=0;j<=SN;j++){const a=j/SN*Math.PI*2,c=Math.cos(a),s=Math.sin(a),q=i*(SN+1)+j;const nx=_a.x*c+_b.x*s,ny=_a.y*c+_b.y*s,nz=_a.z*c+_b.z*s;N.setXYZ(q,nx,ny,nz);P.setXYZ(q,_q.x+nx*r,_q.y+ny*r,_q.z+nz*r)}}
  P.needsUpdate=N.needsUpdate=true}

// ---------- a whole monkey ----------
export const HAND_TILT=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.85,0,0));   // how a hand sits on a controller
export function makeMonkey(o={}){
  const root=new THREE.Group(),S=o.scale||1,mat=furMat(o.fur??0x2f6fe0,o.skin,o.gore?{...o,gore:'body'}:o),tube=furMat(o.fur??0x2f6fe0,o.skin,{...o,tube:true,gore:o.gore&&'arm'}),hm=o.gore?furMat(o.fur,o.skin,{...o,gore:'head'}):mat,hd=o.gore?furMat(o.fur,o.skin,{...o,gore:'hand'}):mat;tube.userData=mat.userData;
  const head=new THREE.Group(),face=new THREE.Mesh(o.headGeo||headGeo(o.open||0),hm);head.add(face);head.scale.setScalar(S*1.12);root.add(head);
  let eyes=null;if(!o.noEyes){eyes=new THREE.Mesh(eyeGeo(o.iris),new THREE.MeshLambertMaterial({vertexColors:true,emissive:o.eyeGlow||0x222222}));head.add(eyes)}
  const body=new THREE.Mesh(o.bodyGeo||torsoGeo(),mat);body.scale.setScalar(S);root.add(body);
  const arms=[0,1].map(()=>{const m=armMesh(tube,...(o.armR||[.056,.047,.037]).map(v=>v*S));root.add(m);return m}),hands=[0,1].map(i=>{const g=new THREE.Group(),op=new THREE.Mesh(o.claw?o.claw(i):handGeo(i,false),hd),fi=new THREE.Mesh(o.claw?o.claw(i):handGeo(i,true),hd);fi.visible=false;g.add(op,fi);g.scale.setScalar(S*1.12);root.add(g);return {g,op,fi}});
  const hat=new THREE.Group();head.add(hat);
  return {root,head,face,eyes,body,arms,hands,hat,mat,S,blink:Math.random()*4,bodyQ:new THREE.Quaternion(),armLen:(o.armLen||.68)*S,sh:o.sh||[.146,-.132,.012],H:o.H||.63,W:o.W||.25,
    setFur(c){mat.userData.fur.value.set(c)},setOpen(k){face.geometry=headGeo(k)},setHat(id){hat.clear();if(id&&HATS[id]){const h=HATS[id].make();hat.add(h)}},
    show(first){head.visible=body.visible=!first}}}
const _y=V3(0,1,0),_sh=V3(),_wr=V3(),_po=V3(),_qq=new THREE.Quaternion(),_ee=new THREE.Euler();
// pose: head position + rotation, two hands with position, rotation (fingers along -z) and grip 0..1, all in world space
export function poseMonkey(M,p,dt=0){const S=M.S;M.head.position.copy(p.head);M.head.quaternion.copy(p.headQ);
  _ee.setFromQuaternion(p.headQ,'YXZ');const yaw=p.yaw??_ee.y;_ee.set((p.lean??-.12),yaw,0,'YXZ');_qq.setFromEuler(_ee);if(dt)M.bodyQ.slerp(_qq,1-Math.exp(-9*dt));else M.bodyQ.copy(_qq);
  M.body.quaternion.copy(M.bodyQ);M.body.position.copy(p.head).add(_sh.set(0,-.1*S,.035*S).applyQuaternion(M.bodyQ));
  for(let i=0;i<2;i++){const s=i?1:-1,H=M.hands[i],h=p.hands[i];H.g.position.copy(h.pos);H.g.quaternion.copy(h.q);const f=(h.grip||0)>.5;H.op.visible=!f;H.fi.visible=f;
    _sh.set(s*M.sh[0]*S,M.sh[1]*S,M.sh[2]*S).applyQuaternion(M.bodyQ).add(M.body.position);_wr.set(0,0,.082*S).applyQuaternion(h.q).add(h.pos);_po.set(s*.75,-.25,.6).applyQuaternion(M.bodyQ);poseArm(M.arms[i],_sh,_wr,_po,M.armLen)}
  if(M.eyes){M.blink-=dt;const k=M.blink<.12?max(.08,abs(M.blink-.06)/.06):1;M.eyes.scale.y=1;M.eyes.position.y=0;if(k<1){M.eyes.scale.y=k;M.eyes.position.y=.014*(1-k)}if(M.blink<0)M.blink=2+Math.random()*4}}

// ---------- walking for everyone who isn't the player: hands plant and pull, like a real monke ----------
const _hq=new THREE.Quaternion(),_h2=new THREE.Quaternion();
export function gait(M,st,dt){ // st:{x,y,z (ground), yaw, speed, look?, reach?}
  const S=M.S;st.ph=(st.ph||Math.random()*6)+dt*(st.speed*2.6/S);const run=min(1,st.speed/2.5),hop=abs(Math.sin(st.ph))*.09*run*S,hy=st.y+(st.up||0)+(M.H+hop-.05*run)*S+(run<.05?Math.sin((st.t=(st.t||0)+dt)*1.8)*.008:0);
  const fx=-Math.sin(st.yaw),fz=-Math.cos(st.yaw),rx=Math.cos(st.yaw),rz=-Math.sin(st.yaw);
  const hands=[0,1].map(i=>{const s=i?1:-1,a=st.ph+(i?Math.PI:0),c=Math.cos(a),lift=max(0,Math.sin(a))*.2*run,f=(.16+c*.27*run)*S,r=(M.W+.02*lift)*s*S,up=(st.up||0)*.5;
    _hq.setFromEuler(_ee.set(0,st.yaw+s*-.12,0,'YXZ'));_h2.setFromEuler(_ee.set(-lift*1.5,0,s*Math.PI/2,'YXZ'));const q=_hq.clone().multiply(_h2);const pos=V3(st.x+fx*f+rx*r,st.y+up+(.032+lift)*S,st.z+fz*f+rz*r);
    if(st.reach){const k=st.reach;pos.lerp(V3(st.x+fx*.62*S+rx*s*.13*S,hy+.02*S,st.z+fz*.62*S+rz*s*.13*S),k)}
    if(st.wave&&i){pos.set(st.x+rx*.34*S+Math.sin(st.t*7)*.07*rx,hy+.27*S,st.z+rz*.34*S+Math.sin(st.t*7)*.07*rz);q.setFromEuler(_ee.set(1.35,st.yaw,Math.sin(st.t*7)*.3,'YXZ'))}
    return {pos,q,grip:0}});
  const hq=new THREE.Quaternion().setFromEuler(new THREE.Euler(st.pitch||0,st.look??st.yaw,0,'YXZ'));
  poseMonkey(M,{head:V3(st.x-fx*.02,hy,st.z-fz*.02),headQ:hq,yaw:st.yaw,lean:-.12-.35*run,hands},dt);return hy}

// ---------- hats ----------
const lathe=(pts,seg=24)=>new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),seg);
const tor=(r,t,y,rx=1.5708)=>{const g=new THREE.TorusGeometry(r,t,8,28);g.rotateX(rx);g.translate(0,y,0);return g};
const hatM=()=>new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
const hat=(list,y=.1,rx=.12)=>{const m=new THREE.Mesh(merge(list),hatM());m.position.set(0,y,.02);m.rotation.x=rx;return m};
export const HATS={
  party:{name:'Party hat',cost:0,make:()=>{const L=[];for(let k=0;k<12;k++){const g=new THREE.ConeGeometry(.068,.17,4,1,true,k*Math.PI/6,Math.PI/6);g.translate(0,.1,0);L.push([g,[0xe8362c,0xffc928,0x2f9e58,0x2d6cdf][k%4]])}const p=new THREE.SphereGeometry(.02,10,8);p.translate(0,.19,0);L.push([p,0xffe27a]);return hat(L)}},
  straw:{name:'Straw hat',cost:100,make:()=>hat([[lathe([[.0,.12],[.06,.085],[.13,.03],[.2,-.015],[.198,-.022],[.12,.02],[0,.1]],28),0xc9a25c],[tor(.108,.008,.044),0x7a4a22]])},
  bucket:{name:'Bucket',cost:150,make:()=>hat([[lathe([[0,.2],[.082,.2],[.115,0],[.135,-.004],[.135,-.012],[.11,-.008],[.078,.194],[0,.194]]),0x8d959c],[tor(.092,.005,.14),0x5e666d],[tor(.105,.005,.06),0x5e666d]],.075)},
  beanie:{name:'Beanie',cost:250,make:()=>{const p=new THREE.SphereGeometry(.034,12,10);p.translate(0,.125,0);return hat([[lathe([[0,.1],[.05,.092],[.095,.056],[.118,0],[.12,-.03]]),0xc4232b],[tor(.119,.02,-.02),0xf0ece4],[p,0xf0ece4]],.066)}},
  shades:{name:'Shades',cost:300,make:()=>{const L=[];for(const s of [-1,1]){const g=new THREE.SphereGeometry(.036,16,12);g.scale(1.12,.8,.4);g.translate(s*.044,.012,-.13);L.push([g,0x0c0d12]);const t=new THREE.BoxGeometry(.006,.01,.13);t.rotateY(s*-.2);t.translate(s*.1,.024,-.065);L.push([t,0x0c0d12])}const b=new THREE.BoxGeometry(.03,.009,.012);b.translate(0,.024,-.137);L.push([b,0x0c0d12]);const m=new THREE.Mesh(merge(L),hatM());return m}},
  wizard:{name:'Wizard hat',cost:500,make:()=>{const L=[[lathe([[0,.31],[.02,.24],[.055,.13],[.1,.02],[.112,0],[.2,-.012],[.215,-.004],[.2,-.02],[.1,-.012]],30),0x4a2aa6],[tor(.107,.013,.014),0xf2a21c]];for(let k=0;k<9;k++){const g=new THREE.OctahedronGeometry(.011,0),a=k*2.4,h=.05+k*.021;g.translate(Math.cos(a)*(.092-h*.27),h,Math.sin(a)*(.092-h*.27));L.push([g,0xffd84a])}return hat(L,.092)}},
  crown:{name:'Gold crown',cost:1500,make:()=>{const L=[[lathe([[.1,0],[.108,.06],[.102,.06],[.094,0]]),0xf5b81c],[tor(.099,.009,.004),0xd9930e]];for(let k=0;k<7;k++){const a=k/7*6.283,g=new THREE.ConeGeometry(.026,.06,4);g.translate(Math.cos(a)*.104,.085,Math.sin(a)*.104);L.push([g,0xf5b81c]);const j=new THREE.OctahedronGeometry(.012,0);j.translate(Math.cos(a)*.112,.034,Math.sin(a)*.112);L.push([j,k%2?0xe2264a:0x22c3e6])}return hat(L,.1)}},
};

// ---------- monsters ----------
const tooth=(L,x,y,z,len,r,rx,rz=0)=>{const g=new THREE.ConeGeometry(r,len,6);g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);L.push([g,0xe9dfc0])};
// The Grinner: no eyes, a grin from ear to ear, half a body and arms like tree trunks
export function makeGrinner(){const sm=(x,y)=>y+.062-x*x*3.6;
  const f=(x,y,z)=>{const X=abs(x);let d=ell(x,y,z,0,.02,.0,.118,.135,.125);d=smin(d,ell(x,y,z,0,-.07,-.05,.09,.06,.075),.05);d=smin(d,cap(X,y,z,[.02,.07,-.1],[.07,.04,-.092],.012),.03);let e=ell(X,y,z,.128,.05,.03,.024,.062,.034);e=smax(e,-sph(X,y,z,.152,.05,.004,.03),.012);d=smin(d,e,.018);
    d=smax(d,-(hypot(sm(x,y)/.036,x/.108,(z+.13)/.085)-1)*.036,.008);return d};
  const torso=(x,y,z)=>{const X=abs(x);let d=ell(x,y,z,0,-.19,.012,.15,.13,.1);d=smin(d,cap(X,y,z,[.05,-.1,.012],[.2,-.12,.012],.078,.082),.07);d=smin(d,cap(x,y,z,[0,.03,.012],[0,-.12,.012],.058,.08),.07);return smax(d,-(y+.275+.016*Math.sin(x*62)+.012*Math.sin(x*121+1.3)+.006*Math.sin(z*90)),.012)};
  const claw=(x,y,z)=>{let d=ell(x,y,z,0,0,.01,.024,.042,.05);d=smin(d,cap(x,y,z,[0,0,.02],[0,0,.1],.03,.036),.03);for(let i=0;i<2;i++){const k=(i-.5)*.042;d=smin(d,min(cap(x,y,z,[-.004,k,-.03],[-.012,k*1.5,-.075],.021,.018),cap(x,y,z,[-.012,k*1.5,-.075],[.018,k*1.75,-.15],.018,.0022)),.012)}
    return smin(d,min(cap(x,y,z,[.004,.03,.015],[.0,.078,-.018],.016,.013),cap(x,y,z,[.0,.078,-.018],[.02,.1,-.075],.013,.002)),.014)};
  const head=lazy('grin',()=>paint(surfaceNets(f,[-.19,-.18,-.18],[.19,.17,.16],.0075),(x,y,z)=>z<-.04?min(.055-abs(x)+.006*Math.sin(y*160),.028-abs(y-.028+.008*Math.sin(x*110))):-1,(x,y,z)=>-(hypot(sm(x,y)/.039,x/.11,(z+.13)/.09)-1)*.036));
  const c0=()=>lazy('claw0',()=>paint(surfaceNets(claw,[-.05,-.08,-.17],[.05,.125,.15],.0065))),c1=()=>lazy('claw1',()=>flipX(c0()));
  const M=makeMonkey({fur:0x7f93a8,skin:0x2c353f,headGeo:head,bodyGeo:lazy('ripped',()=>paint(surfaceNets(torso,[-.31,-.34,-.13],[.31,.07,.14],.0115))),claw:i=>i?c1():c0(),noEyes:true,scale:1.6,rim:.6,dark:0x240407,gore:1,armR:[.078,.07,.042],armLen:.86,sh:[.205,-.13,.012],H:.84,W:.27});const T=[];
  for(let k=-6;k<=6;k++){const x=k*.0145,z=-.128+x*x*5,c=x*x*3.6-.062,q=.7+.5*abs(Math.sin(k*2.3));tooth(T,x,c+.026,z+.004,.03*q,.0068,Math.PI,0);tooth(T,x+.007,c-.026,z+.008,.027*q,.0066,0,0)}M.head.add(new THREE.Mesh(merge(T),new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x2a261e})));return M}
