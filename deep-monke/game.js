// The game: input (headset, mouse and keys, touch), the pickaxe, the gems, the bag, the monster and sound.
// Everything moves through the same arm engine in locomotion.js. On a screen, the game swings the two hands for you.
import * as THREE from 'three';
import {add,sub,mul,len,rotY,sweep,overlap,createPlayer,resetPlayer,turnPlayer,stepPlayer,headWorld} from './locomotion.js';
import {K,makeMonkey,poseMonkey,gait,HATS,HAND_TILT,makeGrinner,fingerTip} from './models.js';
import {buildCave,GEMS,F0,LAKE} from './cave.js';
import {loadRock,envRoom,gemMat,TIME} from './rock.js';
import {PICKS,BAGS,TIP,makePick,makeBag,makeStraps,makeTorch,pieceGeo,lit} from './gear.js';
const $=id=>document.getElementById(id),{min,max,abs,hypot,sin,cos,PI,random,exp,floor}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),v3=a=>new THREE.Vector3(...a),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// a headset or a phone draws the lighter version: same cave, smaller scans, no live shadows
const quest=/OculusBrowser|Quest/i.test(navigator.userAgent),SMALL=quest||location.hash==='#low'||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;

// ---------- save ----------
const FEELS={mine:{name:'My feel',p:{maxJumpSpeed:0,jumpMultiplier:1.3,bodyDrop:.25,grip:0}},gtag:{name:'Gorilla Tag feel',p:{maxJumpSpeed:6.5,jumpMultiplier:1.1,bodyDrop:.55,grip:0}}};
const S={gems:0,picks:null,bags:null,pk:1,bg:1,fur:0x4a9c1e,hat:'',owned:['party'],feel:'mine',sound:true,sens:1};
try{Object.assign(S,JSON.parse(localStorage.getItem('deep-monke')||'{}'))}catch(e){}
// saves from the old maps: your coins and hats stay, your best tool becomes the next one up here
if(!Array.isArray(S.picks)){const p=clamp((+S.pick||0)+1,1,4);S.picks=[...Array(p)].map((_,i)=>i+1);S.pk=p}if(!Array.isArray(S.bags)){S.bags=S.pack===true?[1,2,3]:[1];S.bg=S.bags.length}
S.pk=PICKS[S.pk]?S.pk:1;S.bg=BAGS[S.bg]?S.bg:1;S.gems=+S.gems||0;if(!FEELS[S.feel])S.feel='mine';if(!Array.isArray(S.owned))S.owned=['party'];
const save=()=>{try{localStorage.setItem('deep-monke',JSON.stringify(S))}catch(e){}},cap=()=>BAGS[S.bg].cap;

// ---------- view ----------
const canvas=$('c'),R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});R.setPixelRatio(min(devicePixelRatio||1,SMALL?1.5:2));R.xr.enabled=true;R.xr.setFoveation(1);if(quest)R.xr.setFramebufferScaleFactor(.85);
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.shadowMap.enabled=!SMALL;R.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(78,1,.05,140),dolly=new THREE.Group();dolly.add(cam);scene.add(dolly);
const hemi=new THREE.HemisphereLight(0xffffff,0x777777,2),sun=new THREE.DirectionalLight(0xffffff,1);sun.position.set(.4,1,.5);scene.add(hemi,sun,sun.target);
const spot=new THREE.SpotLight(0xffe9cc,0,46,.66,.95,1.25),bounce=new THREE.PointLight(0xffd9b0,0,7,2);scene.add(spot,spot.target);if(!SMALL){scene.add(bounce);spot.castShadow=true;spot.shadow.mapSize.set(1024,1024);spot.shadow.camera.near=.12;spot.shadow.camera.far=26;spot.shadow.bias=-.0012;spot.shadow.normalBias=.03;spot.shadow.radius=3}
const size=()=>{if(R.xr.isPresenting)return;R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};addEventListener('resize',size);size();
const me=makeMonkey({fur:S.fur});me.setHat(S.hat);scene.add(me.root);
const shTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'rgba(0,0,0,.6)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const blob=r=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),new THREE.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));m.rotation.x=-PI/2;scene.add(m);return m};const myBlob=blob(.42);
// little cubes for sparks, splashes and confetti
const PN=160,parts=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0xffffff}),PN),pd=[...Array(PN)].map(()=>({t:0,p:[0,0,0],v:[0,0,0],s:0}));parts.frustumCulled=false;scene.add(parts);let pi=0;const _m=new THREE.Matrix4(),_c=new THREE.Color(),_q=new THREE.Quaternion(),_e=new THREE.Euler();for(let i=0;i<PN;i++)parts.setColorAt(i,_c.set(1,1,1));
const burst=(p,col,n=12,sp=2.4,s=.035,up=1.2)=>{for(let i=0;i<n;i++){const d=pd[pi];d.t=.5+random()*.5;d.p=p.slice();d.v=[(random()-.5)*2*sp,random()*sp+up,(random()-.5)*2*sp];d.s=s*(.6+random()*.8);parts.setColorAt(pi,_c.set(Array.isArray(col)?col[i%col.length]:col));pi=(pi+1)%PN}parts.instanceColor.needsUpdate=true};
function stepParts(dt){for(let i=0;i<PN;i++){const d=pd[i];if(d.t>0){d.t-=dt;d.v[1]-=9*dt;for(let k=0;k<3;k++)d.p[k]+=d.v[k]*dt}const s=d.t>0?d.s*min(1,d.t*4):0;_m.makeScale(s,s,s);_m.setPosition(...d.p);parts.setMatrixAt(i,_m)}parts.instanceMatrix.needsUpdate=true}

// ---------- sound ----------
let AC=null,out,noise,hum;
function audio(){if(AC){AC.resume&&AC.resume().catch(()=>{});return}try{AC=new (window.AudioContext||window.webkitAudioContext)();out=AC.createGain();out.gain.value=S.sound?.9:0;out.connect(AC.destination);noise=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=random()*2-1;if(L)ambience()}catch(e){AC=null}}
const tone=(f0,f1,t,g,type='sine',at=0)=>{if(!AC)return;const o=AC.createOscillator(),a=AC.createGain(),n=AC.currentTime+at;o.type=type;o.frequency.setValueAtTime(f0,n);o.frequency.exponentialRampToValueAtTime(max(20,f1),n+t);a.gain.setValueAtTime(g,n);a.gain.exponentialRampToValueAtTime(.0008,n+t);o.connect(a).connect(out);o.start(n);o.stop(n+t+.02)};
const hiss=(f,q,t,g,type='bandpass',at=0)=>{if(!AC)return;const s=AC.createBufferSource(),b=AC.createBiquadFilter(),a=AC.createGain(),n=AC.currentTime+at;s.buffer=noise;b.type=type;b.frequency.value=f;b.Q.value=q;a.gain.setValueAtTime(g,n);a.gain.exponentialRampToValueAtTime(.0008,n+t);s.connect(b).connect(a).connect(out);s.start(n,random()*.5);s.stop(n+t+.02)};
function tapSound(sp){const v=min(1,.12+sp*.22),f=190*(.9+random()*.2);tone(f,f/2,.06,v*.4);hiss(1500+random()*700,.8,.06,v*.5);hiss(700,.8,.22,v*.1)}
const SFX={rock:()=>{tone(1900+random()*300,1200,.05,.16,'triangle');hiss(2600,1.2,.09,.5);tone(150,70,.1,.35);hiss(900,.7,.4,.1)},shard:(k,end)=>{const f=1500+k*170;tone(f,f*.72,.07,.2,'triangle');tone(f*1.51,f*1.4,.26,.1,'sine',.01);hiss(5200,2,.12,.35);tone(140,70,.1,.3);if(end)for(let i=0;i<5;i++)tone(f*(1.1+random()),f,.24,.07,'sine',.03+i*.045)},clink:(k,g)=>{const f=2200+k*240+random()*400;tone(f,f*.93,.09,g,'sine');hiss(4200,2,.03,g*.6)},pick:()=>{tone(1500,1900,.05,.07,'sine');hiss(1800,1,.06,.12)},bag:k=>{hiss(900,.7,.14,.3);for(let i=0;i<3;i++)tone(1900+k*200+random()*500,1700,.06,.06,'sine',.03+i*.04)},coin:n=>{const f=900+min(n,24)*32;tone(f,f*1.5,.09,.1,'triangle');tone(f*2,f*2,.16,.05,'sine',.03)},gem:()=>{tone(880,1320,.12,.16,'triangle');tone(1320,1980,.2,.14,'triangle',.07)},crack:()=>{hiss(3800,2,.16,.4);tone(1500,700,.12,.12,'triangle')},fuse:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.3,.16,'square',i*.09)),press:()=>{tone(260,180,.08,.3,'square')},no:()=>{tone(200,150,.18,.2,'square')},splash:k=>{hiss(900,.6,.5,.35*k);hiss(2600,.8,.3,.2*k)},door:()=>{hiss(500,.7,.5,.25,'lowpass');tone(160,320,.4,.12)},tag:()=>{tone(500,120,.22,.3,'square');hiss(1200,1,.12,.4)},beep:()=>tone(660,660,.12,.2,'square'),win:()=>[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,f,.32,.15,'square',i*.11)),
  near:()=>{tone(196,165,.5,.1);tone(147,131,.7,.08,'sine',.12)},lost:()=>{tone(330,247,.35,.12);tone(247,165,.6,.12,'sine',.22)},thud:g=>{tone(70,34,.16,.8*g);hiss(180,1,.12,.5*g)},ook:p=>{tone(300*p,520*p,.09,.16,'triangle');tone(330*p,600*p,.1,.16,'triangle',.13)}};
function ambience(){if(hum||!AC||!L)return;hum=[];for(const [f,g] of [[44,.04],[88.4,.02]]){const o=AC.createOscillator(),a=AC.createGain();a.gain.value=g;o.frequency.value=f;o.connect(a).connect(out);o.start();hum.push(o)}const s=AC.createBufferSource(),b=AC.createBiquadFilter(),a=AC.createGain();s.buffer=noise;s.loop=true;b.type='lowpass';b.frequency.value=150;a.gain.value=.07;s.connect(b).connect(a).connect(out);s.start();hum.push(s)}

// ---------- messages, on the page and in the headset ----------
const hudC=document.createElement('canvas');hudC.width=512;hudC.height=256;const hudT=new THREE.CanvasTexture(hudC);hudT.colorSpace=THREE.SRGBColorSpace;const wrist=new THREE.Mesh(new THREE.PlaneGeometry(.17,.085),new THREE.MeshBasicMaterial({toneMapped:false,map:hudT,fog:false,side:THREE.DoubleSide}));wrist.visible=false;scene.add(wrist);
const toC=document.createElement('canvas');toC.width=1024;toC.height=160;const toT=new THREE.CanvasTexture(toC);toT.colorSpace=THREE.SRGBColorSpace;const toM=new THREE.Mesh(new THREE.PlaneGeometry(.86,.134),new THREE.MeshBasicMaterial({toneMapped:false,map:toT,fog:false,depthTest:false,transparent:true}));toM.position.set(0,.13,-1);toM.renderOrder=20;toM.visible=false;cam.add(toM);
let toastT=0,obj='';
function toast(t,s=2.6){toastT=s;$('toast').textContent=t;$('toast').classList.add('on');const g=toC.getContext('2d');g.fillStyle='#14110e';g.fillRect(0,0,1024,160);g.fillStyle='#f1e8d8';g.textAlign='center';g.textBaseline='middle';g.font=`600 48px Rubik,sans-serif`;g.fillText(t,512,80,970);toT.needsUpdate=true}
function hud(){if(!P)return;const o=goal(),n=run.bag.length,w=run.bag.reduce((a,k)=>a+GEMS[k].val,0),key=[S.gems,n,cap(),o].join();if(key===hudK)return;hudK=key;$('gem').textContent=S.gems;$('bag').textContent=`${BAGS[S.bg].name} ${n}/${cap()}`+(w?`, worth ${w}`:'');$('obj').textContent=o;
  const g=hudC.getContext('2d');g.fillStyle='#17130f';g.fillRect(0,0,512,256);g.fillStyle='#ffcf5a';g.textBaseline='middle';g.textAlign='left';g.font='700 54px Rubik,sans-serif';g.fillText(`${S.gems} coins`,28,48);g.fillStyle='#f3ead8';g.font='500 30px Rubik,sans-serif';g.fillText(`${BAGS[S.bg].name} ${n}/${cap()}`,28,98);g.font='400 30px Rubik,sans-serif';let y=146,l='';for(const w of o.split(' ')){if(g.measureText(l+w).width>450){g.fillText(l,28,y);y+=38;l=''}l+=w+' '}g.fillText(l,28,y);hudT.needsUpdate=true}
let hudK='';

// ---------- the player ----------
const HL=[0,1.6,0];   // on a screen, the "headset" sits still and the arms do the work
let L=null,P=null,state='menu',xr=false,third=false,now=0,run={bag:[],pour:0},torchOn=true,fadeV=1,fadeTo=0,busy=false;
const look={yaw:0,pitch:0},inp={x:0,y:0,run:false,jump:false,hand:[0,0]},keys=new Set();
let hl=HL.slice(),hq=new THREE.Quaternion(),hands=[[-.25,1.2,-.3],[.25,1.2,-.3]],hQ=[new THREE.Quaternion(),new THREE.Quaternion()],grip=[0,0],camY=0;
const D={off:[[-.25,-.3,-.25],[.25,-.3,-.25]],ph:['swing','swing'],act:0,t:[0,0],v:[0,0,0],jt:0,mode:'',climb:0,sw:0,stuck:0,best:-1e9,sm:false,q:[new THREE.Quaternion(),new THREE.Quaternion()],ready:0};
const feel=()=>FEELS[S.feel].p;
function spawn(at){const s=at||L.spawn;look.yaw=s.yaw;look.pitch=0;P=createPlayer(L.world,{...feel()});P.yaw=0;if(xr){_e.setFromQuaternion(hq,'YXZ');P.yaw=s.yaw-_e.y}else hl=HL.slice();
  D.off=[[-.25,-.3,-.2],[.25,-.3,-.2]].map(o=>rotY(o,s.yaw));D.v=[0,0,0];D.ph=['swing','swing'];const h=xr?hands:D.off.map(o=>add(hl,o));if(!xr)hands=h;resetPlayer(P,s.p,hl,h);camY=s.p[1]}
let ground=null,tapT=[0,0];

// ----- arms on a screen: the game moves two hands, the engine does the rest -----
const W_AHEAD=[{o:[0,0,0],r:.1}],SLIDE=[{o:[0,0,0],r:.17}];
// on a screen: walk into a ladder and you climb it, hand over hand, then step off at the top
const LD={q:null,ph:0};
function ladder(dt,H,wx,wz,amt){let q=LD.q;if(!q){if(amt<.1)return false;q=L.ladders.find(q=>{const a=H[0]-q.p[0],b=H[2]-q.p[2],u=a*q.d[0]+b*q.d[1],w=-a*q.d[1]+b*q.d[0];return u>-.1&&u<.75&&abs(w)<.7&&H[1]>q.p[1]&&H[1]<q.top+.2&&-(wx*q.d[0]+wz*q.d[1])/amt>.5});if(!q)return false;LD.q=q;LD.ph=0}
  const [dx,dz]=q.d,a=H[0]-q.p[0],b=H[2]-q.p[2],u=a*dx+b*dz,w=-a*dz+b*dx,go=amt>.1?-(wx*dx+wz*dz)/amt:inp.jump?1:0,over=H[1]>q.top+.62;
  if(go<-.3||u>1.1||over&&u<-.9||H[1]>q.top+1.4){LD.q=null;return false}
  const up=over?0:go>.2?2.3:0,vu=over?-2.6*max(0,go):(.42-u)*6,vw=-w*5;P.vel=[dx*vu-dz*vw,up+9.8*dt*.5+(over?clamp((q.top+.72-H[1])*8,-1,1):0),dz*vu+dx*vw];LD.ph+=up*dt/.42;
  for(let i=0;i<2;i++){const s=i?1:-1,k=((LD.ph+i)%2)/2,y=(k<.75?.36-k*1.05:-.43+(k-.75)*3.16),sw=k<.75?0:sin((k-.75)*4*PI)*.1,f=u-.17-sw,o=[-dx*f-dz*-s*.2*1,over?-.35:y,-dz*f+dx*-s*.2];D.off[i]=D.off[i].map((v,j)=>lerp(v,o[j],1-exp(-22*dt)));hands[i]=add(hl,D.off[i]);P.hands[i].stick=false;_q.setFromEuler(_e.set(.35,Math.atan2(dx,dz),0,'YXZ'));D.q[i].slerp(_q,1-exp(-18*dt));hQ[i].copy(D.q[i]);grip[i]=0}
  D.mode='run';D.v[0]=D.v[1]=D.v[2]=0;D.ph=['swing','swing'];hq.setFromEuler(_e.set(look.pitch,look.yaw,0,'YXZ'));return true}
function drive(dt){const f=[-sin(look.yaw),0,-cos(look.yaw)],r=[cos(look.yaw),0,-sin(look.yaw)],H=add(P.P,hl);let wx=f[0]*inp.y+r[0]*inp.x,wz=f[2]*inp.y+r[2]*inp.x,amt=min(1,hypot(wx,wz));
  if(ladder(dt,H,wx,wz,amt))return;
  const cp=cos(look.pitch),lk=[f[0]*cp,sin(look.pitch),f[2]*cp];D.climb=max(0,D.climb-dt);D.jt=max(0,D.jt-dt);D.ready=max(0,D.ready-dt);
  let wall=null;D.tk=D.tk||[0,0];if(inp.jump){const d=amt>.1?[wx/amt,0,wz/amt]:f;for(const y of D.mode==='climb'?[0,-.25]:[0]){const h=sweep(L.world,add(H,[0,y,0]),mul(d,.72),W_AHEAD,.07);if(h&&abs(h.n[1])<.55){wall={d,n:h.n,l:hypot(h.pos[0]-H[0],h.pos[2]-H[2])};break}}}
  D.out=max(0,(D.out||0)-dt);if(wall){if(sweep(L.world,H,[0,.3,0],W_AHEAD,.07)){D.out=.4;wall.c=1}const sd=[-wall.d[2]*.16,0,wall.d[0]*.16];wall.k=[1,-1].map(q=>sweep(L.world,add(H,[0,.26,0]),add(mul(wall.d,.95),mul(sd,q)),HAND,.05)?.16:.02)}
  // brushing a wall on a bend: slide along it instead of stopping dead
  if(!wall&&amt>.1&&D.climb<=0){const m0=amt;for(let k=0;k<3;k++){const l=hypot(wx,wz);if(l<.05)break;const h=sweep(L.world,H,[wx/l*.42,0,wz/l*.42],SLIDE,.06);if(!h||abs(h.n[1])>.75)break;const q=hypot(h.n[0],h.n[2])||1,nx=h.n[0]/q,nz=h.n[2]/q,i=wx*nx+wz*nz;if(i>=0)break;wx-=nx*i*1.08;wz-=nz*i*1.08}
    const l=hypot(wx,wz);if(l>.12*m0){const g=max(1,m0*.8/l);wx*=g;wz*=g;amt=min(1,hypot(wx,wz))}else amt=l}
  D.low=!wall&&amt>.1&&!!sweep(L.world,add(H,[0,-.38,0]),mul([wx/amt,0,wz/amt],.6),W_AHEAD,.07);
  // stuck? on a climb, back off and swap hands; at a low step, hop up it
  if(wall||D.low){const e=wall?H[1]:H[0]*wx/amt+H[2]*wz/amt;if(D.sm!==!!wall||e>D.best+.06){D.sm=!!wall;D.best=e;D.stuck=0}else D.stuck+=dt;if(wall&&D.stuck>.6){D.stuck=0;D.best=H[1]-.5;D.out=.35;D.act=1-D.act}}else{D.stuck=0;D.best=-1e9}
  const hop=D.low&&D.stuck>.3&&!sweep(L.world,add(H,[0,.35,0]),mul([wx/amt,0,wz/amt],.7),W_AHEAD,.07);
  if(wall)D.climb=.45;else if(D.climb>0&&amt<.1){wx=f[0];wz=f[2];amt=1}
  const dir=amt>.05?[wx/amt,0,wz/amt]:f,mv=amt>.05,sp=(inp.run?5.4:3.7)*amt,hT=max(.62,feel().bodyDrop+.27),near=ground!==null&&H[1]-ground<hT+.35;
  // pick what the arms are doing
  let mode=wall?'climb':'run';if(D.mode==='jump'&&D.jt>0)mode='jump';else if((inp.jump||hop)&&mode==='run'&&near&&D.ready<=0){mode='jump';D.stuck=0;D.jt=.34;D.push=0}
  if(mode!==D.mode){D.mode=mode;D.ph=['swing','swing'];if(mode==='climb')D.act=random()<.5?0:1}
  if(!(P.hands[0].was||P.hands[1].was)){D.v[0]=P.vel[0];D.v[1]=P.vel[1];D.v[2]=P.vel[2]}
  const want=[0,0,0];let hold=[false,false],goal=[null,null],rate=[9,9],flat=[1,1];
  const side=(i,k)=>mul(r,(i?1:-1)*k);
  if(mode==='run'){const t=1-exp(-(mv?14:12)*dt);D.v[0]+=((mv?dir[0]*sp:0)-D.v[0])*t;D.v[2]+=((mv?dir[2]*sp:0)-D.v[2])*t}
  for(let i=0;i<2;i++){const h=P.hands[i],w=h.was,s=sub(H,h.last),o=1-i;D.t[i]+=dt;
    if(inp.hand[i]>0){ // reaching out: slap it, grab it, hang from it
      if(D.ph[i]!=='reach'&&D.ph[i]!=='held'){D.ph[i]='reach';D.t[i]=0}
      if(w&&D.ph[i]==='reach'&&D.t[i]>.05){D.ph[i]='held';D.t[i]=0}
      if(D.ph[i]==='held'&&w&&h.n&&h.n[1]<.6&&h.box&&h.box.kind!=='btn'){hold[i]=true;const up=D.t[i]>.1&&s[1]<.3?2.4:0;want[1]=max(want[1],up);want[0]+=h.n[0]*.12;want[2]+=h.n[2]*.12;flat[i]=0}
      else{goal[i]=add(mul(lk,.86),add(side(i,.1),[0,-.05,0]));rate[i]=8;flat[i]=2}continue}
    if(D.ph[i]==='reach'||D.ph[i]==='held')D.ph[i]='swing';
    if(mode==='climb'){flat[i]=0;if(D.act===i){if(w&&h.n[1]<.6){hold[i]=true;want[1]=3;const q=D.out>0?-1.7:clamp((wall.l-.26)*7,-.6,1.8);if(wall.c)want[1]=.2;want[0]=wall.d[0]*q;want[2]=wall.d[2]*q;if(s[1]>.34){D.act=o;hold[i]=false;D.t[o]=0}}else if(w&&h.n[1]>=.6){hold[i]=true;const go=D.out>0?-1.7:s[1]<.44?0:2.4;want[0]=dir[0]*go;want[2]=dir[2]*go;want[1]=clamp((h.last[1]+hT-H[1])*12,-3,3);if(s[0]*dir[0]+s[2]*dir[2]>.3){D.act=o;hold[i]=false}}else{goal[i]=add(mul(wall.d,.8),add(side(i,wall.k[i]),[0,D.t[i]>.35?-.2:.26,0]));rate[i]=9}if(!hold[i]&&!goal[i])goal[i]=add(side(i,.3),[0,-.1,0])}else goal[i]=add(mul(wall.d,.12),add(side(i,.3),[0,.18,0]))}
    else if(mode==='jump'){if(D.push<.13){if(w&&h.n[1]>.4){hold[i]=true}else{goal[i]=add(side(i,.24),add(mul(dir,.1),[0,-1.25,0]));rate[i]=16}}else goal[i]=add(side(i,.3),add(mul(dir,.3),[0,-.05,0]))}
    else if(!mv){if(w&&h.n[1]>.5&&hypot(s[0]+f[0]*.26,s[2]+f[2]*.26)<.62&&D.ph[i]!=='swing'){hold[i]=true;want[1]=clamp((h.last[1]+hT-H[1])*10,-2.5,2.5)}else{if(w&&D.ph[i]==='plunge'){D.ph[i]='swing';D.t[i]=0}if(D.ph[i]==='swing'&&D.t[i]>.1)D.ph[i]='plunge';goal[i]=add(side(i,.25),add(mul(f,.28),[0,D.ph[i]==='swing'?-.3:-1.1,0]));rate[i]=7}}
    else{const solo=inp.hand[o]>0;if(D.act===i||solo&&D.ph[i]==='plunge'){D.ph[i]='plunge';if(w&&(h.n[1]>.35)){const along=s[0]*dir[0]+s[2]*dir[2];if(along>.36||hypot(s[0],s[2])>.75||D.low&&D.t[i]>.2&&s[1]>.5){D.ph[i]='swing';D.t[i]=0;if(!solo){D.act=o;D.t[o]=0}goal[i]=add(mul(dir,.1),add(side(i,.34),[0,-.25,0]))}else{hold[i]=true;want[1]=clamp((h.last[1]+hT-H[1])*12,-3,3.2);if(s[1]<.44&&D.low)D.v[0]=D.v[2]=0}}
        else if(w){goal[i]=add(mul(dir,.1),add(side(i,.3),[0,-.1,0]));D.act=o}else{goal[i]=add(mul(dir,D.climb>0?.6:.36),add(side(i,.2),[0,D.low&&D.off[i][1]>-.02&&D.off[i][0]*dir[0]+D.off[i][2]*dir[2]<.3?0:-1.2,0]));rate[i]=12}}
      else{goal[i]=add(mul(dir,D.low?.55:.4),add(side(i,.24),[0,D.low?.08:-.2,0]));rate[i]=9;D.ph[i]='swing';if(solo&&D.t[i]>.16)D.ph[i]='plunge'}}}
  
  if(mode==='run'){want[0]+=D.v[0];want[2]+=D.v[2]}
  if(mode==='jump'){if(hold[0]||hold[1]){D.push+=dt;want[1]=4.5;want[0]=mv?dir[0]*max(sp,3):0;want[2]=mv?dir[2]*max(sp,3):0;if(D.push>=.13){hold=[false,false];D.jt=.12;D.ready=.3;for(const i of [0,1])goal[i]=add(side(i,.3),add(mul(dir,.25),[0,-.1,0]))}}}
  if(hold[0]||hold[1])P.vel=[0,0,0];
  if(D.ph.includes('held')&&(hold[0]||hold[1])&&mode==='run'){want[0]=want[0]-D.v[0];want[2]=want[2]-D.v[2]}
  // a swinging hand that catches a post or a wall tucks in to your side, so it can't hold you back
  if(mode==='run'&&mv)for(let i=0;i<2;i++){D.tk[i]-=dt;const h=P.hands[i];if(h.was&&h.n&&!(inp.hand[i]>0)&&!hold[i]&&(h.n[1]<.35||dist(h.last,H)>.92))D.tk[i]=.28;if(D.tk[i]>0&&!hold[i]&&!(inp.hand[i]>0)){D.ph[i]='swing';goal[i]=add(side(i,.07),add(mul(dir,-.1),[0,-.14,0]));rate[i]=16;if(!hold[1-i])D.act=1-i}}
  for(let i=0;i<2;i++){let t;P.hands[i].stick=hold[i];if(hold[i]){t=sub(P.hands[i].last,mul(want,dt));D.off[i]=sub(t,H)}
    else{if(!goal[i])goal[i]=add(side(i,.28),[0,-.3,0]);const d=sub(goal[i],D.off[i]),l=len(d),m=rate[i]*dt;D.off[i]=l<=m?goal[i].slice():add(D.off[i],mul(d,m/l))}
    if(!hold[i]&&!(D.tk[i]>0)&&(mode==='run'||mode==='jump')&&P.hands[i].last){const a=P.hands[i].last,q=sweep(L.world,a,sub(add(H,D.off[i]),a),HAND,.03);if(q&&q.n[1]>.35){const m=mul(q.n,-.012);D.off[i]=sub(add(q.pos,m),H)}} // set the hand down, don't punch through
    hands[i]=add(hl,D.off[i]);
    // which way the palm faces: down on floors, flat on walls
    const n=P.hands[i].was&&P.hands[i].n,s=i?1:-1;if(n&&n[1]<.5&&n[1]>-.6||flat[i]===0)_q.setFromEuler(_e.set(1.35,look.yaw,0,'YXZ'));else if(flat[i]===2)_q.setFromEuler(_e.set(look.pitch+.5,look.yaw,s*.9,'YXZ'));else _q.setFromEuler(_e.set(0,look.yaw-s*.12,s*PI/2*.98,'YXZ'));
    D.q[i].slerp(_q,1-exp(-18*dt));hQ[i].copy(D.q[i]);grip[i]=0}
  hq.setFromEuler(_e.set(look.pitch,look.yaw,0,'YXZ'))}
const HAND=[{o:[0,0,0],r:.05}];

// ----- headset -----
let aHeld=false,snap=true,pads=[null,null];const _t=new THREE.Vector3();
function haptic(i,s,ms){const g=pads[i]&&pads[i].hapticActuators&&pads[i].hapticActuators[0];if(g)try{g.pulse(min(1,s),ms)}catch(e){}else if(!xr&&touchy&&s>.5&&navigator.vibrate)try{navigator.vibrate(12)}catch(e){}}
function xrInput(fr){const rs=R.xr.getReferenceSpace(),vp=rs&&fr.getViewerPose(rs);if(!vp)return false;const p=vp.transform.position,o=vp.transform.orientation;hl=[p.x,p.y,p.z];hq.set(o.x,o.y,o.z,o.w);let tx=0;
  for(const s of R.xr.getSession().inputSources){const i=s.handedness==='left'?0:s.handedness==='right'?1:-1;if(i<0||!s.gripSpace)continue;const g=fr.getPose(s.gripSpace,rs);if(!g)continue;const a=g.transform.position,q=g.transform.orientation;hQ[i].set(q.x,q.y,q.z,q.w);_t.set(0,0,-.035).applyQuaternion(hQ[i]);hands[i]=[a.x+_t.x,a.y+_t.y,a.z+_t.z];hQ[i].multiply(HAND_TILT).multiply(ROLL[i]);if(s.hand)readHand(i,s.hand,fr,rs);else track[i]=null;const pad=s.gamepad;pads[i]=pad||null;if(pad){grip[i]=max(pad.buttons[1]?pad.buttons[1].value:0,pad.buttons[0]?pad.buttons[0].value:0);if(i===1){tx=pad.axes[2]||0;const b=!!(pad.buttons[5]&&pad.buttons[5].pressed);if(b&&!lightHeld)torch();lightHeld=b;const a=!!(pad.buttons[4]&&pad.buttons[4].pressed);if(a&&!aHeld){VR.pick=!VR.pick;SFX.press()}aHeld=a}}}
  if(abs(tx)>.6&&snap){snap=false;turnPlayer(P,tx>0?-45:45,hands)}else if(abs(tx)<.3)snap=true;return true}
const ROLL=[0,0].map(()=>new THREE.Quaternion());


// ---------- the cave, your gear and what is lying about ----------
let stuff=[],mon=null,pieces=[],av=me,envT=null,pickG=null,bagG=null,strapG=null,torchG=null,rack=[],gemM=null,pieceM=null;const own=o=>{scene.add(o);stuff.push(o);return o};
const FURS=[0x4a9c1e,0x2f6fe0,0xe0421a,0xe5b321,0xc42a90,0x7a3fd0,0x18a08c,0x2b2b30],COLS=GEMS.map(g=>g.col),wait=ms=>new Promise(r=>setTimeout(r,ms));
const board=(lines,w,h,o={})=>{const c=document.createElement('canvas'),k=o.k||420;c.width=w*k;c.height=h*k;const g=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,color:0xc8c2b6}));m.userData.draw=L=>{g.fillStyle=o.bg||'#1d1a17';g.fillRect(0,0,c.width,c.height);g.textAlign='center';g.textBaseline='middle';let H=0;for(const l of L)H+=l.s*1.25;let y=(h-H)/2;for(const l of L){g.font=`600 ${l.s*k|0}px Rubik,sans-serif`;g.fillStyle=l.c||'#f3ead8';g.fillText(l.t,c.width/2,(y+l.s*.66)*k,c.width-14);y+=l.s*1.25}t.needsUpdate=true};m.userData.draw(lines);return m};
const PX=90;function outfit(){if(pickG)scene.remove(pickG);pickG=new THREE.Group();const t=makePick(S.pk,envT);t.rotation.x=-.72;t.scale.setScalar(.95);t.traverse(m=>m.castShadow=false);pickG.add(t);pickG.userData.t=t;scene.add(pickG);
  if(bagG)scene.remove(bagG,strapG);bagG=makeBag(S.bg,envT);strapG=makeStraps(S.bg,envT);scene.add(bagG,strapG);fillBag();for(const r of rack)r.show()}
const fillBag=()=>bagG.userData.fill(run.bag,COLS);
function furnish(){const price=(r,name,cost)=>r.own()?[{t:name,s:.062},{t:r.on()?'With you':'Yours, take it',s:.052,c:'#9fd08a'}]:[{t:name,s:.062},{t:cost+' coins',s:.056,c:S.gems>=cost?'#ffcf5a':'#b98a72'}];
  const item=(o,p,yaw,sp,w=.52)=>{const s=own(board([],w,.17));s.position.set(...sp);s.rotation.y=yaw;s.rotation.x=0;const g=own(o.make());g.position.set(...p);o.p=o.c||p;o.r=.27;o.show=()=>{s.userData.draw(price(o,o.name,o.cost));g.visible=!o.on();g.traverse(m=>m.castShadow=true)};rack.push(o);o.g=g};
  for(let l=1;l<=5;l++){const u=(l-3)*.6,q=L.rackA(u,.64,.12),o={name:PICKS[l].name,cost:PICKS[l].cost,own:()=>S.picks.includes(l),on:()=>S.pk===l,get(){if(!S.picks.includes(l))S.picks.push(l)},wear(){S.pk=l},make:()=>{const g=new THREE.Group(),t=makePick(l,envT);t.rotation.y=PI/2*1;t.rotation.z=0;g.add(t);g.rotation.y=PI/2;return g}};item(o,q,PI/2,L.rackA(u,.3,.1));o.p=L.rackA(u,.78,.14);
    const v=(l-3)*.62,b=L.rackB(v,.92,.17),e={name:BAGS[l].name+', holds '+BAGS[l].cap,cost:BAGS[l].cost,own:()=>S.bags.includes(l),on:()=>S.bg===l,get(){if(!S.bags.includes(l))S.bags.push(l)},wear(){S.bg=l},make:()=>{const g=new THREE.Group(),t=makeBag(l,envT);t.userData.open(false);g.add(t);g.rotation.y=PI/2;t.position.z=.02;return g}};item(e,b,-PI/2,L.rackB(v,.3,.1),.58);e.p=L.rackB(v,.8,.2)}
  Object.keys(HATS).forEach((k,i)=>{const H=HATS[k],p=L.hatAt[i],o={hat:k,name:H.name,cost:H.cost,own:()=>S.owned.includes(k),on:()=>S.hat===k,get(){if(!S.owned.includes(k))S.owned.push(k)},wear(){S.hat=k;me.setHat(k)},make:()=>{const h=H.make(),g=new THREE.Group();h.scale.setScalar(1.12);h.position.set(0,0,0);h.rotation.x=0;const b=new THREE.Box3().setFromObject(h);h.position.y=-b.min.y;g.add(h);return g}};const yaw=Math.atan2(.2-p[0],-4.6-p[2]);item(o,p,yaw,[p[0]+sin(yaw)*.47,p[1]-.26,p[2]+cos(yaw)*.47],.42);o.p=[p[0],p[1]+.1,p[2]]});
  const [x,y,z]=L.cart.p,c=own(board([{t:'Gems in, coins out',s:.07}],.76,.13));c.position.set(x-L.cart.w-.03,y-.2,z);c.rotation.y=-PI/2;for(const q of L.signs){const b=own(board([{t:'Long drop',s:.1},{t:'Grinner below',s:.062,c:'#ffb38a'}],.8,.26));b.position.set(q.p[0]-sin(q.yaw)*-.16,q.p[1]+.18,q.p[2]+cos(q.yaw)*.16);b.rotation.y=q.yaw}for(const r of rack)r.show()}
const refresh=()=>rack.forEach(r=>r.show());
function take(o){if(o.on()){if(o.hat){S.hat='';me.setHat('');SFX.press();save();refresh()}return}if(!o.own()){if(S.gems<o.cost){SFX.no();toast(`${o.name.split(',')[0]} costs ${o.cost} coins. You have ${S.gems}`);return}S.gems-=o.cost;o.get();SFX.fuse();burst(o.p,[0xffd84a,0xffffff],18,1.6,.02)}else SFX.press();
  if(o.name.startsWith(BAGS[1].name)||/holds/.test(o.name)){const c=BAGS.find(b=>b&&o.name.startsWith(b.name)).cap;if(run.bag.length>c){SFX.no();toast('Empty your bag into the cart first');refresh();save();hud();return}}
  o.wear();if(!o.hat)outfit();else refresh();save();hud();toast(o.name.split(',')[0])}
function addMon(){const N=L.nav(),R=L.round;if(!mon){const M=makeGrinner();own(M.root);M.root.traverse(m=>m.castShadow=true);mon={M,b:blob(.8)}}const w=R.length*.45|0;Object.assign(mon,{k:R[w],w,st:{speed:0,yaw:0},mode:'loop',D:null,t:0,run:0,rest:3,step:0});const p=N.pos(mon.k);Object.assign(mon.st,{x:p[0],y:p[1],z:p[2]});gait(mon.M,mon.st,.01)}
const inCamp=H=>H[2]>-9.8;
function goal(){const H=P?headWorld(P):[0,0,0],n=run.bag.length,next=PICKS.findIndex((p,i)=>i>S.pk&&!S.picks.includes(i));if(mon&&mon.mode==='chase')return 'It saw you. It gets tired quickly, so keep away or climb.';if(carry[0]||carry[1])return xr?'Reach over your shoulder and let go. It drops in your backpack.':'Put it in your backpack: click again.';if(n>=cap())return 'Your bag is full. Carry it up to the mine cart in camp.';
  if(inCamp(H)){if(n)return 'Go to the mine cart to tip your gems in.';if(next>0&&S.gems>=PICKS[next].cost)return `You can afford the ${PICKS[next].name.toLowerCase()}. Take it off the rack.`;return (S.pk>=3?'Your pickaxe can break rubies now. They are down in the pit, with the Grinner.':'Follow the rails down. Break gems, bag the pieces, bring them back.')}
  if(H[1]<-13.4)return (n&&xr?'To get out, grip the ladder rungs and pull yourself up.':n?'To get out, walk into a ladder and keep going.':'You are in the pit. The Grinner walks a loop, so stay behind it.');
  return n?'Break more gems, or take these up to the cart.':'Break a gem with your pickaxe. The best ones are down in the pit.'}

// ---------- gem pieces: they fall, bounce, roll to a stop, get picked up, and go in the bag ----------
const carry=[null,null];
function piece(k,p,v){p=p.slice();for(let j=0;j<24&&L.air(...p)>-.07;j++)p[1]+=.05;   // never start one inside the rock
  let q=pieces.find(q=>q.s==='gone')||(pieces.length<PX?null:pieces.find(q=>q.s==='cart')||pieces.find(q=>q.s==='free'));if(!q){if(pieces.length>=PX)return null;q={i:pieces.length};pieces.push(q)}return Object.assign(q,{k,p:p.slice(),v:v.slice(),q:new THREE.Quaternion().random(),w:[random()*14-7,random()*14-7,random()*14-7],s:'free',rest:false,t:0,size:.85+random()*.4})}
const drawPiece=q=>{const s=q.s==='gone'?0:q.size;_m.compose(_t.set(...q.p),q.q,_s3.set(s,s,s));pieceM.setMatrixAt(q.i,_m);pieceM.setColorAt(q.i,_c.set(COLS[q.k]))},_s3=new THREE.Vector3(),PS=[{o:[0,0,0],r:.028}];
function stepPieces(dt){let any=false;for(const q of pieces){if(q.s==='gone'||q.s==='free'&&q.rest||q.s==='cart'&&q.rest)continue;any=true;q.t+=dt;
    if(q.s==='free'||q.s==='cart'&&!q.fly){q.v[1]-=9.8*dt;let mv=mul(q.v,dt);const h=len(mv)>1e-5&&sweep(L.world,q.p,mv,PS,.05);if(h){q.p=add(h.pos,mul(h.n,.002));const n=h.n,vn=q.v[0]*n[0]+q.v[1]*n[1]+q.v[2]*n[2],hit=-vn;q.v=sub(q.v,mul(n,vn*1.34));q.v=mul(q.v,.72);q.w=q.w.map(v=>v*.6);if(hit>.9)SFX.clink(q.k,min(.25,hit*.05));if(len(q.v)<.28&&n[1]>.3)q.rest=true}else q.p=add(q.p,mv);if(q.t>9)q.rest=true;if(q.p[1]<L.kill)q.s='gone';_qq.setFromEuler(_e.set(q.w[0]*dt,q.w[1]*dt,q.w[2]*dt));if(!q.rest)q.q.premultiply(_qq)}
    else if(q.s==='fly'||q.s==='cart'){const t=min(1,q.t/q.T),to=q.to(),a=q.a;q.p=[0,1,2].map(j=>lerp(a[j],to[j],t)+(j===1?sin(t*PI)*q.up:0));_qq.setFromEuler(_e.set(dt*9,dt*5,0));q.q.premultiply(_qq);if(t>=1){const f=q.done;q.fly=false;q.done=null;f&&f(q)}}
    else if(q.s==='hand'){const h=pose.hands[q.h];q.p=_t.set(q.h?.012:-.012,-.045,-.055).applyQuaternion(h.q).add(h.pos).toArray()}
    drawPiece(q)}if(any){pieceM.instanceMatrix.needsUpdate=true;if(pieceM.instanceColor)pieceM.instanceColor.needsUpdate=true}pieceM.count=pieces.length}
const _qq=new THREE.Quaternion();
const send=(q,s,to,T,up,done)=>Object.assign(q,{s,fly:true,to,T,up,done,a:q.p.slice(),t:0,rest:false});
function grab(q,i){if(carry[i]||q.s!=='free')return;carry[i]=q;SFX.pick();haptic(i,.4,30);if(xr){q.s='hand';q.h=i;q.rest=false}else{pulse[i]=.3;send(q,'fly',()=>pose.hands[i].pos.toArray(),.16,.05,q=>{q.s='hand';q.h=i})}hud()}
const mouth=()=>_t.set(0,.02,0).applyQuaternion(bagG.quaternion).add(bagG.position).toArray();
function bagIt(i){const q=carry[i];if(!q||q.s!=='hand'||lift.t>0&&lift.t<.5)return;if(run.bag.length>=cap()){SFX.no();toast('Your bag is full. Take it to the mine cart',2.6);drop(i);return}lift.t=1.05;lift.i=i;lift.q=q}
function drop(i,v=[0,0,0]){const q=carry[i];if(!q)return;carry[i]=null;if(q.s==='fly'){q.done=null}Object.assign(q,{s:'free',v,rest:false,t:0,fly:false});hud()}
function pocket(q,i){carry[i]=null;if(run.bag.length>=cap()){SFX.no();toast('Your bag is full. Take it to the mine cart',2.6);drop2(q);return}send(q,'fly',mouth,.16,.04,q=>{q.s='gone';drawPiece(q);run.bag.push(q.k);fillBag();SFX.bag(q.k);hud();if(run.bag.length===cap())toast('Bag full. Take it to the mine cart',2.4)});bagHop=.35}
const drop2=q=>Object.assign(q,{s:'free',v:[0,0,0],rest:false,t:0,fly:false});let bagHop=0;
const lift={t:0,i:0,q:null}; // on a screen the bag swings up in front of you, the hand lets go over it, and it drops back
// tip the bag into the cart, one piece at a time
let pourT=0,pouring=false;function pour(dt,H){const C=L.cart,near=hypot(H[0]-C.p[0],H[2]-C.p[2])<1.75&&abs(H[1]-C.p[1])<1.6;if(!near||!run.bag.length){if(pouring&&!run.bag.length){pouring=false;save();refresh();setTimeout(()=>hud(),500)}return}pourT-=dt;if(pourT>0)return;pouring=true;pourT=max(.05,.16-run.pour*.006);run.pour++;const k=run.bag.pop();fillBag();bagHop=.2;const q=piece(k,mouth(),[0,0,0]);if(!q){pay(k);return}cartIn(q)}
function cartIn(q){const C=L.cart;send(q,'cart',()=>[C.p[0]+(random()-.5)*.02,C.p[1]+.12,C.p[2]],.34,.35,q=>{pay(q.k);q.v=[(random()-.5)*1.4,-.6,(random()-.5)*2];q.t=0})}
function pay(k){S.gems+=GEMS[k].val;SFX.coin(run.pour);hud();if(!run.bag.length){run.pour=0;}}

// ---------- breaking gems ----------
const PICKHIT=.2,SW=.44;let sw=null;
function swing(c){if(sw)return;sw={t:0,c,hit:false}}
function stepSwing(dt){if(!sw)return;sw.t+=dt;if(!sw.hit&&sw.t>=PICKHIT){sw.hit=true;const H=headWorld(P);if(sw.c&&sw.c.hp>0&&dist(H,sw.c.mid)<3.2)strike(sw.c,1);else{const d=lookDir(),h=sweep(L.world,H,mul(d,1.5),[{o:[0,0,0],r:.03}],.1);if(h)knock(h.pos,h.n)}}if(sw.t>SW)sw=null}
function knock(p,n){burst(p,[0xffd9a0,0xfff2d8,0x6b6258],7,1.9,.012,.6);SFX.rock();haptic(1,.6,40);}
function strike(c,i){if(now-(c.last||-1)<.2)return;c.last=now;const G=GEMS[c.k],K=PICKS[S.pk],p=c.mid;haptic(i,.9,60);if(c.big||S.pk<G.need){SFX.rock();;burst(p,[0xffffff,G.col],5,1.6,.012,.5);toast(c.big?'Too big to break. Try the small ones round it':`${G.name} is too hard for this. You need the ${PICKS[G.need].name.toLowerCase()}`,2.2);return}
  c.hp-=K.pow;c.wob=.22;SFX.shard(c.k,c.hp<=0);burst(p,G.col,c.hp<=0?22:9,2.2,.016,.8);L.place(c,c.hp<=0?0:c.s*(.72+.28*c.hp/G.hp));
  if(c.hp<=0){c.back=now+200+random()*120;const n=2+floor(c.s*1.6+random()*.6);for(let j=0;j<n;j++){const o=[(random()-.5)*.16,(random()-.5)*.16,(random()-.5)*.16];piece(c.k,add(add(p,mul(c.n,.12)),o),add(mul(c.n,.8+random()*.9),[(random()-.5)*1.3,.7+random(),(random()-.5)*1.3]))}hud()}}
const lookDir=()=>{const cp=cos(look.pitch);return [-sin(look.yaw)*cp,sin(look.pitch),-cos(look.yaw)*cp]};
const angle=a=>{a=(a+PI)%(2*PI);return a<0?a+PI:a-PI};

// ---------- the Grinner: walks the same round in the pit, and only runs if you are right in front of it ----------
function sees(a,b){const n=Math.ceil(dist(a,b)/.7);for(let i=1;i<n;i++){const t=i/n;if(L.air(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t))>.1)return false}return true}
const LOOP=1.05,RUN=1.9,RUNFOR=5,TIRED=4,FRONT=.64,SEE=8;   // walking and running speed, how long it runs, how long until it can again, how wide and how far it sees
function stepMon(dt,H){const N=L.nav(),s=mon.st,hd=[s.x,s.y+1.2,s.z],d=dist(hd,H);mon.t-=dt;mon.run-=dt;mon.rest-=dt;
  const out=H[1]-s.y>2.6||L.deep[N.near(H[0],H[2])]<0;   // up on a ledge or the ladder it can't reach you
  if(mon.mode==='loop'&&mon.rest<0&&!out&&d<SEE&&(mon.lt=(mon.lt||0)-dt)<0){mon.lt=.12;const fx=(-sin(s.yaw)*(H[0]-s.x)-cos(s.yaw)*(H[2]-s.z))/(hypot(H[0]-s.x,H[2]-s.z)||1);if(fx>FRONT&&sees(hd,H)){mon.mode='chase';mon.run=RUNFOR;mon.t=0;SFX.near();haptic(0,.2,80);haptic(1,.2,80);toast('It saw you. Get out of its way',2)}}
  if(mon.mode==='chase'&&(mon.run<0||out)){mon.mode='loop';mon.rest=TIRED;mon.t=0;let b=1e9;L.round.forEach((k,i)=>{const p=N.pos(k),e=hypot(p[0]-s.x,p[2]-s.z);if(e<b){b=e;mon.w=i}})}
  const goal=L.round[mon.w];if(mon.mode==='loop'){const p=N.pos(goal);if(hypot(p[0]-s.x,p[2]-s.z)<1.1){mon.w=(mon.w+1)%L.round.length;mon.t=0}}
  if(mon.t<0||!mon.D){mon.t=mon.mode==='chase'?.35:9;mon.D=L.field([mon.mode==='chase'?N.near(H[0],H[2]):L.round[mon.w]])}
  const at=N.at(s.x,s.z);if(at>=0&&mon.D[at]>=0)mon.k=at;let nx=L.step(mon.k,mon.D,q=>-q);if(mon.D[nx]>1)nx=L.step(nx,mon.D,q=>-q);
  const want=mon.mode==='chase'?RUN:LOOP,tp=mon.mode==='chase'&&d<2.2?H:N.pos(nx);
  {const dx=tp[0]-s.x,dz=tp[2]-s.z,l=hypot(dx,dz);if(l>.15){s.speed=lerp(s.speed,want,min(1,dt*3));s.yaw+=clamp(angle(Math.atan2(-dx,-dz)-s.yaw)*min(1,dt*7),-3*dt,3*dt);const m=min(l,s.speed*dt);s.x+=dx/l*m;s.z+=dz/l*m}else s.speed=lerp(s.speed,0,min(1,dt*3))}
  const c=N.at(s.x,s.z);if(c>=0&&!Number.isNaN(N.Y[c]))s.y=lerp(s.y,N.Y[c],min(1,dt*7));
  s.look=mon.mode==='chase'?Math.atan2(-(H[0]-s.x),-(H[2]-s.z)):s.yaw+sin(now*.9)*.7;s.pitch=mon.mode==='chase'?clamp(Math.atan2(H[1]-hd[1],hypot(H[0]-s.x,H[2]-s.z)),-.8,.6):0;s.reach=0;s.up=0;
  gait(mon.M,s,dt);mon.b.position.set(s.x,s.y+.03,s.z);const st=floor(s.ph/PI);if(st!==mon.step){mon.step=st;const g=clamp(1-d/18,0,1);if(g>0)SFX.thud(g*g*.7)}
  if(d<1.75&&H[1]-s.y<2.4&&!busy)caught()}
// no jumpscares: it never gets in your face. The picture fades, you wake up in camp, and your gems are lying where you fell
async function caught(){if(busy)return;busy=true;SFX.lost();fadeTo=1;$('fade').textContent='';const H=headWorld(P),n=run.bag.length;await wait(450);for(const i of [0,1])if(carry[i])drop(i);sw=null;lift.t=0;let g=0;for(const k of run.bag){const a=g++*2.4;if(!piece(k,[H[0]+cos(a)*.3,H[1]+.05,H[2]+sin(a)*.3],[cos(a)*.7,.6,sin(a)*.7]))break}run.bag=[];fillBag();spawn();addMon();fadeTo=0;await wait(150);busy=false;toast(n?'It caught you. Your gems are lying where you fell':'It caught you. You are back in camp',3.6);hud()}

// ---------- pointing at things on a screen ----------
function aim(){const p=headWorld(P),d=lookDir();let best=null,bs=1e9;const tryIt=(c,r,reach,o)=>{const q=sub(c,p),t=q[0]*d[0]+q[1]*d[1]+q[2]*d[2];if(t<.05||t>reach)return;const off=dist(c,add(p,mul(d,t)));if(off>r+t*.05)return;const s=t+off*1.5;if(s<bs){bs=s;best=o}};
  for(const q of pieces)if(q.s==='free')tryIt(q.p,.09,2.4,{q});for(const c of L.crystals)if(c.hp>0&&abs(c.mid[0]-p[0])<3.4&&abs(c.mid[2]-p[2])<3.4)tryIt(c.mid,.2*c.s,c.big?2.4:2.7,{c});if(inCamp(p)){for(const r of rack)if(!r.on()||r.hat)tryIt(r.p,r.hat?.16:.24,2.6,{r});if(run.bag.length||carry[0])tryIt([L.cart.p[0],L.cart.p[1]-.1,L.cart.p[2]],.45,2.6,{cart:1})}
  if(best&&bs>.5){const b=best.q?best.q.p:best.c?best.c.mid:null;if(b){const h=sweep(L.world,p,mul(sub(b,p),.9),[{o:[0,0,0],r:.02}],.15);if(h&&dist(h.pos,b)>.45)return null}}return best}
function act(i){const a=aim();if(!(a&&a.c)&&carry[0]){if(a&&a.cart){const q=carry[0];carry[0]=null;pulse[0]=.25;cartIn(q);return}bagIt(0);return}
  if(a&&a.c)swing(a.c);else if(a&&a.q)grab(a.q,0);else if(a&&a.r){pulse[0]=.25;take(a.r)}else if(i)swing(null);else pulse[0]=.2}
const pulse=[0,0],heldB=[false,false];

// ---------- hands in a headset: grip near something picks it up, letting go drops it ----------
const VR={climb:[null,null],bag:-1,in:[false,false],g:[false,false],pick:true,torch:false,tip:null,tv:[0,0,0],hv:[[0,0,0],[0,0,0]],ph:[null,null]};
const bodyAt=(x,y,z)=>{_e.setFromQuaternion(pose.headQ,'YXZ');const a=_e.y;return [pose.head.x+cos(a)*x+sin(a)*z,pose.head.y+y,pose.head.z-sin(a)*x+cos(a)*z]};
// is this hand reaching behind you, to the backpack? The headset can't see hands back there well, so the space is roomy
const behind=(h,k=0)=>{_t.set(...h).sub(pose.head).applyQuaternion(_qq.copy(av.bodyQ).invert());return abs(_t.x)<.4&&_t.y<.34&&(_t.y>-.36?_t.z>-.03-k:_t.y>-.62&&_t.z>.1)};
// in a headset: grip a ladder rung and pull. The body goes wherever keeps that hand where it took hold
const onLadder=h=>L.ladders.some(q=>{const a=h[0]-q.p[0],b=h[2]-q.p[2],u=a*q.d[0]+b*q.d[1];return abs(-a*q.d[1]+b*q.d[0])<1&&h[1]>q.p[1]&&h[1]<q.top+.95&&u<.34&&u>(h[1]>q.top-.25?-1.3:-.34)});
const freeHand=i=>_t.set(...hands[i]).applyAxisAngle(Y,P.yaw).toArray().map((v,j)=>v+P.P[j]);
function vrClimb(dt){const e=[0,0,0];let n=0;for(let i=0;i<2;i++){const f=freeHand(i),c=VR.climb[i];if(!c){if(grip[i]>.6&&!VR.g[i]&&!carry[i]&&onLadder(f)){VR.climb[i]=f;VR.g[i]=true;SFX.press();haptic(i,.6,30)}}else if(grip[i]<.3||dist(f,c)>1.1){VR.climb[i]=null;VR.g[i]=grip[i]>.3;haptic(i,.2,15)}
    if(VR.climb[i]){n++;for(let j=0;j<3;j++)e[j]+=VR.climb[i][j]-f[j]}}
  if(!n)return;let v=mul(e,1/(n*dt));const l=len(v);if(l>5)v=mul(v,5/l);v[1]+=9.8*dt*.5;P.vel=v;for(let i=0;i<2;i++)if(VR.climb[i])hands[i]=[hl[0]*1+(i?.12:-.12),hl[1]-.2,hl[2]]}   // the hand itself is drawn on the rung
function vrHands(dt){for(let i=0;i<2;i++){const z=!!carry[i]&&(VR.bag<0?behind(P.hands[i].last):VR.bag!==i&&dist(P.hands[i].last,mouth())<.26);if(z&&!VR.in[i])haptic(i,.35,25);VR.in[i]=z}   // a tick in your hand says the bag is there
  for(let i=0;i<2;i++){const h=P.hands[i].last;if(VR.ph[i])VR.hv[i]=VR.hv[i].map((v,j)=>lerp(v,(h[j]-VR.ph[i][j])/dt,.35));VR.ph[i]=h.slice();if(VR.climb[i])continue;const g=VR.g[i]?grip[i]>.3:grip[i]>.6;if(g===VR.g[i])continue;VR.g[i]=g;
    if(g){if(carry[i]||VR.bag===i)continue;if(i&&dist(h,bodyAt(.22,-.42,.02))<.2){VR.pick=!VR.pick;SFX.press();haptic(1,.5,40);continue}
      let b=null,bd=.2;for(const q of pieces)if(q.s==='free'){const d=dist(q.p,h);if(d<bd){bd=d;b=q}}if(b&&!(i&&VR.pick)){grab(b,i);continue}
      const r=rack.find(r=>(!r.on()||r.hat)&&hypot(r.p[0]-h[0],r.p[2]-h[2])<.27&&abs(r.p[1]-h[1])<.38);if(r){take(r);haptic(i,.6,50);continue}if(!i&&dist(h,bodyAt(-.17,-.2,-.09))<.18){VR.torch=true;SFX.press();continue}
      if(!(i&&VR.pick)&&VR.bag<0&&behind(h)){VR.bag=i;SFX.press();haptic(i,.5,40)}}   // take the bag off your back to look inside
    else{if(!i)VR.torch=false;if(VR.bag===i){VR.bag=-1;SFX.press();continue}const q=carry[i];if(!q)continue;const m=mouth(),C=L.cart.p;if(VR.bag<0?behind(h,.04):dist(h,m)<.26)pocket(q,i);else if(abs(h[0]-C[0])<.5&&abs(h[2]-C[2])<.7&&h[1]>C[1]-.3&&h[1]<C[1]+.7){carry[i]=null;cartIn(q)}else drop(i,mul(VR.hv[i],.9))}}
  // the point of the pickaxe does the work, so swing it
  if(VR.pick){pickG.updateMatrixWorld(true);const t=pickG.userData.t.localToWorld(_t.copy(TIP)).toArray(),bv=P.avg||[0,0,0];if(VR.tip){const v=mul(sub(t,VR.tip),1/dt),s=len(sub(v,bv));VR.cd=(VR.cd||0)-dt;if(VR.cd<=0){if(s>1.5)for(const c of L.crystals)if(c.hp>0&&dist(t,c.mid)<.13+.17*c.s){strike(c,1);VR.cd=.25;break}if(VR.cd<=0&&s>3.2&&!P.hands[1].was&&L.air(...t)>-.02){knock(t);VR.cd=.3}}}VR.tip=t}else VR.tip=null}

// ---------- every frame ----------
let last=0,goalT=0;
function step(dt,fr){now+=dt;TIME.value=now;const h0=headWorld(P);
  if(xr){if(!xrInput(fr))return}else{for(const i of [0,1]){pulse[i]=max(0,pulse[i]-dt);inp.hand[i]=!i&&(heldB[0]||pulse[0]>0)&&!carry[0]||i===0&&pulse[0]>0?1:0}drive(dt)}
  {const g=sweep(L.world,h0,[0,-6,0],[{o:[0,0,0],r:.05}],.12);ground=g?g.pos[1]-.05:null}
  if(xr)vrClimb(dt);stepPlayer(P,hl,hands,dt);const H=headWorld(P);
  for(const e of P.events){tapT[e.hand]=tapT[e.hand]||0;if(now-tapT[e.hand]>.09){tapT[e.hand]=now;const sp=xr?e.speed:min(e.speed,2.2),wet=e.pos[1]<L.wy+.05&&hypot(e.pos[0]-LAKE[0],e.pos[2]-LAKE[1])<LAKE[2]+1.7;tapSound(sp);if(wet){SFX.splash(min(1,sp*.2));burst([e.pos[0],L.wy,e.pos[2]],0xbfe6f0,7,1,.014,.9)}haptic(e.hand,min(1,.12+sp*.15),min(60,20+sp*10))}}
  for(const c of L.crystals){if(c.hp<=0){if(!c.big&&c.back&&now>c.back&&dist(c.p,H)>16){c.hp=GEMS[c.k].hp;c.back=0;L.place(c)}continue}if(c.wob>0){c.wob-=dt;L.place(c,c.s*(.72+.28*c.hp/GEMS[c.k].hp)*(1+sin(c.wob*70)*.05))}}
  stepSwing(dt);if(!sw&&!xr&&state==='play'&&(heldB[0]||heldB[1])){const a=aim();if(a&&a.c&&!a.c.big)swing(a.c)}
  if(lift.t>0){lift.t-=dt;if(lift.q&&lift.t<.62){if(carry[lift.i]===lift.q)pocket(lift.q,lift.i);lift.q=null}}bagHop=max(0,bagHop-dt);
  if(xr)vrHands(dt);stepPieces(dt);if(!busy)pour(dt,H);
  if(mon&&!busy)stepMon(dt,H);if(!busy&&H[1]<L.kill)spawn();
  if((goalT-=dt)<0){goalT=.5;hud()}if(random()<dt*.35)tone(1400+random()*900,700,.12,.05);
}
// every finger is worked out by itself: controller buttons or tracked hands in a headset, keys Z X C or the job in hand on a screen, then each one rests on whatever it touches
const FK=[0,0,0],track=[null,null],tipV=new THREE.Vector3(),FC=[[.15,.15,.15],[.15,.15,.15]];
const JN=[['thumb-metacarpal','thumb-phalanx-proximal','thumb-tip'],['index-finger-metacarpal','index-finger-phalanx-proximal','index-finger-tip'],['middle-finger-metacarpal','middle-finger-phalanx-proximal','middle-finger-tip']];
function readHand(i,hand,fr,rs){const p=n=>{const j=hand.get(n),q=j&&fr.getJointPose&&fr.getJointPose(j,rs);return q&&q.transform.position};const o=[];for(let j=0;j<3;j++){const [a,b,c]=JN[j].map(p);if(!a||!b||!c)return track[i]=null;const u=[b.x-a.x,b.y-a.y,b.z-a.z],v=[c.x-b.x,c.y-b.y,c.z-b.z],ang=Math.acos(clamp((u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(len(u)*len(v)||1),-1,1));o.push(clamp(ang/(j?2.4:1.1),0,1))}track[i]=o}
function fingers(dt){for(let j=0;j<3;j++)FK[j]=lerp(FK[j],keys.has(['KeyZ','KeyX','KeyC'][j])?1:0,1-exp(-16*dt));
  for(let i=0;i<2;i++){const h=P.hands[i],on=h.was,F=FC[i],G=av.hands[i],b=pads[i]&&pads[i].buttons;let w;
    if(xr&&track[i])w=track[i].slice();
    else if(xr){const v=k=>b&&b[k]?b[k].value:0,t=k=>b&&b[k]&&(b[k].touched||b[k].pressed);w=[t(3)||t(4)||t(5)?.8:.08,max(v(0),t(0)?.24:.04),max(v(1),.08)]}
    else{const g=D.ph[i],busy1=g==='held'||D.mode==='climb'&&on;w=[0,1,2].map(j=>busy1?.8:g==='reach'?.02:on?.5:.28+.13*sin(now*7+j*1.3+i*3));w=w.map((v,j)=>max(v,FK[j]))}
    if(i&&(!xr||VR.pick))w=[.95,.92,.96];if(carry[i])w=[.62,.6,.64];if(lift.t>0&&i===lift.i&&!lift.q)w=[.1,.05,.08];
    if(!(xr&&track[i])&&!(i&&(!xr||VR.pick))&&!carry[i]&&overlap(L.world,h.last,.2)){const q=pose.hands[i].q,s=G.g.scale.x,o=pose.hands[i].pos;for(let j=0;j<3;j++){if(!xr&&FK[j]>.3)continue;let c=w[j];for(let n=0;n<12&&c>-.3;n++){fingerTip(G,j,c,tipV).multiplyScalar(s).applyQuaternion(q).add(o);if(!overlap(L.world,[tipV.x,tipV.y,tipV.z],.013))break;c-=.12}w[j]=c}}
    for(let j=0;j<3;j++)F[j]=w[j];pose.hands[i].f=F}}
const pose={head:new THREE.Vector3(),headQ:new THREE.Quaternion(),hands:[0,1].map(()=>({pos:new THREE.Vector3(),q:new THREE.Quaternion(),grip:0}))},yQ=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),camQ=new THREE.Quaternion();
const dropV=[0,0]; // on a screen the engine swings its hands high to catch ledges; they're drawn lower so the walk looks natural
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)},bagS={y:null,v:0,k:0,h:0,f:new THREE.Vector3(),p:new THREE.Vector3(),q:new THREE.Quaternion(),a:new THREE.Vector3()},beam={q:new THREE.Quaternion(),p:new THREE.Vector3(),d:new THREE.Vector3(0,0,-1),on:0},inCam=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(camQ).add(pose.head);
// the backpack rides on your back, straps over both shoulders, and bounces a little as you move
function wearBag(dt){const [,bh,bd]=BAGS[S.bg].s,B=av.body.position,Q=av.bodyQ,off=!xr?bagS.k:bagS.h=clamp(bagS.h+(VR.bag>=0?1:-1)*dt*6,0,1),k=xr?ease(off):off;
  const at=bagS.a.set(0,-.075,.082*K+bd/2+.012).applyQuaternion(Q).add(B);if(bagS.y===null||abs(bagS.y-at.y)>.3){bagS.y=at.y;bagS.v=0}bagS.v+=((at.y-bagS.y)*420-bagS.v*26)*dt;bagS.y+=bagS.v*dt;bagS.y=clamp(bagS.y,at.y-.035,at.y+.035);at.y=bagS.y+sin(bagHop*18)*bagHop*.04;
  bagG.position.copy(at);bagG.quaternion.copy(Q).multiply(_qq.setFromEuler(_e.set(.06+clamp(bagS.v*.05,-.12,.12),0,0)));
  if(k>0){if(xr){if(VR.bag>=0)VR.last=VR.bag;const h=pose.hands[VR.last||0];_e.setFromQuaternion(Q,'YXZ');bagS.p.set(0,-.17,-.02).add(h.pos);bagS.q.setFromEuler(_e.set(.3,_e.y,0,'YXZ'))}else{bagS.p.copy(bagS.f);_e.setFromQuaternion(pose.headQ,'YXZ');bagS.q.setFromEuler(_e.set(.54,_e.y,0,'YXZ'))}
    const s=sin(k*PI)*.34;bagG.position.lerp(bagS.p,k).add(_t.set(xr&&VR.last?s:-s,-s*.3,0).applyQuaternion(Q));bagG.quaternion.slerp(bagS.q,k)}   // round your side, never through you
  bagG.scale.setScalar(lerp(1,.8,xr?0:k));bagG.userData.open(k>.3||bagHop>0||pouring||VR.in[0]||VR.in[1]);
  strapG.position.copy(B);strapG.quaternion.copy(Q);strapG.visible=k<.05}
function draw(dt){const H=headWorld(P);yQ.setFromAxisAngle(Y,P.yaw);pose.head.set(...H);pose.headQ.copy(yQ).multiply(hq);camQ.copy(pose.headQ);for(let i=0;i<2;i++){const h=pose.hands[i];h.pos.set(...(xr&&VR.climb[i]||P.hands[i].last));const lo=!xr&&D.mode==='run'&&!P.hands[i].was&&D.ph[i]!=='reach'&&ground!==null?clamp(P.hands[i].last[1]-ground-.15,0,.22):0;dropV[i]=lerp(dropV[i],lo,1-exp(-16*dt));h.pos.y-=dropV[i];h.q.copy(yQ).multiply(hQ[i]);h.grip=grip[i]}
  if(xr){dolly.position.set(...P.P);dolly.rotation.y=P.yaw}else{dolly.position.set(0,0,0);dolly.rotation.y=0;camY=abs(H[1]-camY)>.8?H[1]:lerp(camY,H[1],1-exp(-(calm?12:26)*dt));if(state==='menu'){const a=.5+(calm?0:sin(now*.13)*.22),wide=innerWidth>760;cam.position.set(H[0]+sin(a+PI)*1.9,H[1]+.1,H[2]+cos(a+PI)*1.9);cam.lookAt(H[0]+(wide?.75:0),H[1]-(wide?.05:.6),H[2]+(wide?-.45:0))}
    else if(third){const cp=cos(look.pitch-.12),b=[sin(look.yaw)*cp,-sin(look.pitch-.12),cos(look.yaw)*cp],h=sweep(L.world,H,mul(b,2),[{o:[0,0,0],r:.12}],.1),l=h?dist(h.pos,H):2;cam.position.set(H[0]+b[0]*l,camY+.12+b[1]*l,H[2]+b[2]*l);cam.rotation.set(look.pitch-.12,look.yaw,0,'YXZ')}
    else{cam.position.set(H[0],camY,H[2]);cam.rotation.set(look.pitch,look.yaw,0,'YXZ')}}
  _e.setFromQuaternion(pose.headQ,'YXZ');const yaw=_e.y;
  // on a screen the backpack swings round in front of you when you have something to put in it, and the hand lets go over it
  {const up=bagS.k=!xr&&lift.t>0?ease(min((1.05-lift.t)/.22,lift.t/.25)):0;if(up)bagS.f.copy(inCam(-.13,-.27,-.47));
    if(up){const m=bagS.f,h=pose.hands[lift.i],to=_t.set(m.x,m.y+(lift.q?.16:.2),m.z);h.pos.lerp(to,up);_q.setFromEuler(_e.set(look.pitch*.4-.35,yaw,-.5,'YXZ'));h.q.slerp(_q,up)}}
  // a swing of the pickaxe on a screen: up and back, then down hard, then a bounce
  let pr=null;if(sw&&!xr){const t=sw.t,a=t<.13?ease(t/.13):t<PICKHIT?1-ease((t-.13)/(PICKHIT-.13)):0,b=t<.13?0:t<PICKHIT?ease((t-.13)/(PICKHIT-.13)):1-ease((t-PICKHIT)/(SW-PICKHIT)),w=min(1,min(t/.06,(SW-t)/.14));pr={rx:a*.8-b*.6,w};const h=pose.hands[1];h.pos.lerp(inCam(.25-.09*b,-.24+.17*a+.05*b,-.36-.1*b+.06*a),w);_q.setFromEuler(_e.set(look.pitch+.6+pr.rx,look.yaw,0,'YXZ'));h.q.slerp(_q,w)}
  else if(!xr&&state==='play'&&!third){} 
  fingers(dt);av.show(xr||state==='play'&&!third);poseMonkey(av,pose,dt);wearBag(dt);
  {const h=pose.hands[1],inHand=!xr||VR.pick;pickG.position.copy(h.pos);if(!inHand){pickG.position.set(...bodyAt(.22,-.42,.04));pickG.quaternion.setFromEuler(_e.set(2.5,yaw,0,'YXZ'))}else if(xr){pickG.quaternion.copy(h.q);pickG.position.add(_t.set(0,-.035,-.03).applyQuaternion(h.q))}else{pickG.quaternion.setFromEuler(_e.set(lerp(look.pitch*.5,look.pitch,pr?pr.w:0)+(pr?pr.rx*pr.w:0)+.1,look.yaw,0,'YXZ'));pickG.position.y+=.0}}
  // the flashlight is strapped to your chest and points where you look; in a headset you can take it off and aim it
  {const held=xr&&VR.torch,h=pose.hands[0];if(held){beam.p.copy(h.pos).add(_t.set(0,-.02,-.05).applyQuaternion(h.q));beam.q.copy(h.q).multiply(_qq.setFromEuler(_e.set(.6,0,0)))}else{beam.p.set(...(xr||third?bodyAt(-.17,-.2,-.07):inCam(-.17,-.13,-.02).toArray()));if(state==='menu')beam.q.setFromEuler(_e.set(-.25,yaw,0,'YXZ'));else beam.q.slerp(camQ,calm?1:1-exp(-15*dt))}
    torchG.position.copy(beam.p);torchG.quaternion.copy(beam.q);torchG.visible=xr||third||state==='menu';beam.on=lerp(beam.on,torchOn?1:0,1-exp(-22*dt));beam.d.set(0,0,-1).applyQuaternion(beam.q);torchG.userData.lens.material.color.setRGB(.05+3*beam.on,.05+2.8*beam.on,.05+2.3*beam.on);
    spot.position.copy(beam.p).addScaledVector(beam.d,.1);spot.target.position.copy(beam.p).addScaledVector(beam.d,4);spot.target.updateMatrixWorld();spot.intensity=19*beam.on;const u=L.dust.material.uniforms;u.fp.value.copy(spot.position);u.fd.value.copy(beam.d);u.on.value=beam.on;u.px.value=R.xr.isPresenting?1500:canvas.height;
    if(!SMALL){let t=.2;for(let i=0;i<24&&t<14;i++){const a=-L.air(beam.p.x+beam.d.x*t,beam.p.y+beam.d.y*t,beam.p.z+beam.d.z*t);if(a<.06)break;t+=max(.08,a*.9)}bounce.position.copy(beam.p).addScaledVector(beam.d,max(.1,t-.7));bounce.intensity=beam.on*3.2/(1+t*t*.1)}}
  if(ground!==null){myBlob.visible=true;myBlob.position.set(H[0],ground+.02,H[2]);myBlob.material.opacity=clamp(1.1-(H[1]-ground)*.4,.1,.8)}else myBlob.visible=false;
  // whatever moves is lit by the ray traced light where you are
  const g=L.glowAt(...H),m=max(...g,.001),lv=clamp(m*1.5,.16,3.2);hemi.color.setRGB(...g.map(v=>lerp(1,v/m,.75)));hemi.groundColor.copy(hemi.color).multiplyScalar(.35);hemi.intensity=lerp(hemi.intensity,lv,.1);sun.intensity=hemi.intensity*.8;sun.position.set(H[0]+.4,H[1]+1,H[2]+.5);sun.target.position.set(...H);lit(clamp(.12+m*.35+beam.on*.12,.12,1.1));
  wrist.visible=xr;if(xr){const h=pose.hands[0];wrist.position.set(-.075,.0,.1).applyQuaternion(h.q).add(h.pos);wrist.quaternion.copy(h.q).multiply(_q.setFromEuler(_e.set(0,-PI/2,-PI/2,'YXZ')))}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}toM.visible=xr&&toastT>0;stepParts(dt);
  fadeV+=clamp(fadeTo-fadeV,-dt*3.2,dt*3.2);$('fade').style.opacity=fadeV;$('fade').hidden=fadeV<=0;fq.visible=xr&&fadeV>.01;fq.material.opacity=fadeV;
  if(!xr&&state==='play'){const a=aim();$('dot').className=a?'hot':'';$('dot').dataset.t=!a?'':a.q?GEMS[a.q.k].name:a.c?GEMS[a.c.k].name:a.r?a.r.name.split(',')[0]:'Mine cart'}}
const fq=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial({color:0x050506,transparent:true,depthTest:false,fog:false,toneMapped:false}));fq.position.z=-.3;fq.renderOrder=30;fq.visible=false;cam.add(fq);
function frame(t,fr){const dt=min((t-last)/1000||0,1/30);last=t;if(!L)return;if(dt>0){if(state!=='pause')step(max(dt,1/240),fr);draw(dt)}R.render(scene,cam)}

// ---------- mouse, keys, touch ----------
const touchy=matchMedia('(pointer:coarse)').matches;let locked=false,noLock=false,drag=null;
const readKeys=()=>{const k=(...a)=>a.some(c=>keys.has(c))?1:0;inp.x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft');inp.y=k('KeyW','ArrowUp')-k('KeyS','ArrowDown');inp.run=!!k('ShiftLeft','ShiftRight');inp.jump=!!k('Space');heldB[0]=!!k('KeyQ')||mb[0];heldB[1]=!!k('KeyE')||mb[1]};const mb=[false,false];
addEventListener('keydown',e=>{if(state!=='play'||e.metaKey||e.ctrlKey)return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat)return;keys.add(e.code);if(e.code==='KeyQ')act(0);if(e.code==='KeyE')act(1);if(e.code==='KeyV')third=!third;if(e.code==='KeyF')torch();if(e.code==='Escape'||e.code==='KeyP')pause();readKeys()});
const torch=()=>{torchOn=!torchOn;SFX.press()};let lightHeld=false;
addEventListener('keyup',e=>{keys.delete(e.code);readKeys()});addEventListener('blur',()=>{keys.clear();mb[0]=mb[1]=false;readKeys()});
const turn=(dx,dy,k)=>{const a=-dx*k*S.sens;if(P.hands[0].was||P.hands[1].was){turnHands(a)}else turnHands(a);look.yaw+=a;look.pitch=clamp(look.pitch-dy*k*S.sens,-1.45,1.45)};
const turnHands=a=>{const H=headWorld(P);D.off=D.off.map(o=>rotY(o,a))};
async function lock(){if(touchy||noLock)return;try{const p=canvas.requestPointerLock();if(p&&p.then)await p}catch(e){noLock=true}setTimeout(()=>{if(document.pointerLockElement!==canvas&&state==='play')noLock=true},400)}
document.addEventListener('pointerlockchange',()=>{const l=document.pointerLockElement===canvas;if(locked&&!l&&state==='play'&&!xr)pause();locked=l;if(l)noLock=false});document.addEventListener('pointerlockerror',()=>{noLock=true});
addEventListener('mousemove',e=>{if(state==='play'&&locked)turn(clamp(e.movementX,-200,200),clamp(e.movementY,-200,200),.0023)});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(state!=='play'||xr)return;audio();if(e.pointerType==='touch'){touchDown(e);return}if(!locked&&!noLock){lock();return}const i=e.button===2?1:0;if(locked){mb[i]=true;act(i);readKeys()}else{drag={x:e.clientX,y:e.clientY,m:0,i};canvas.setPointerCapture(e.pointerId)}});
addEventListener('pointermove',e=>{if(e.pointerType==='touch'){touchMove(e);return}if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=abs(dx)+abs(dy);drag.x=e.clientX;drag.y=e.clientY;turn(dx,dy,.0045)}});
addEventListener('pointerup',e=>{if(e.pointerType==='touch'){touchUp(e);return}if(drag){if(drag.m<6)act(drag.i);drag=null}mb[0]=mb[1]=false;readKeys()});addEventListener('pointercancel',e=>touchUp(e));
let js=null,lk=null;const knob=$('st').firstElementChild;
function touchDown(e){if(e.clientX<innerWidth*.42&&!js){const b=$('st').getBoundingClientRect(),c=[b.left+b.width/2,b.top+b.height/2],nearSt=hypot(e.clientX-c[0],e.clientY-c[1])<95;js={id:e.pointerId,x:nearSt?c[0]:e.clientX,y:nearSt?c[1]:e.clientY};touchMove(e)}else if(!lk)lk={id:e.pointerId,x:e.clientX,y:e.clientY,m:0,t:performance.now()}}
function touchMove(e){if(js&&e.pointerId===js.id){let x=(e.clientX-js.x)/50,y=(e.clientY-js.y)/50;const l=hypot(x,y);if(l>1){x/=l;y/=l}inp.x=x;inp.y=-y;inp.run=l>1.5;knob.style.transform=`translate(${x*36}px,${y*36}px)`}else if(lk&&e.pointerId===lk.id){const dx=e.clientX-lk.x,dy=e.clientY-lk.y;lk.m+=abs(dx)+abs(dy);lk.x=e.clientX;lk.y=e.clientY;turn(dx,dy,.006)}}
function touchUp(e){if(js&&e.pointerId===js.id){js=null;inp.x=inp.y=0;inp.run=false;knob.style.transform=''}if(lk&&e.pointerId===lk.id){if(lk.m<8&&performance.now()-lk.t<260)act(0);lk=null}}
const hold=(id,f)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId)}catch(_){}f(true)});for(const k of ['pointerup','pointercancel'])b.addEventListener(k,e=>{e.stopPropagation();f(false)})};hold('bl',v=>{if(v)torch()});hold('bj',v=>inp.jump=v);hold('bg',v=>{heldB[0]=v;if(v)act(0)});
if(touchy){$('keys').hidden=true;$('keysT').hidden=false}
function play(){audio();state='play';$('menu').hidden=true;$('hud').hidden=false;$('tc').hidden=!touchy;canvas.focus();if(!started){started=true;spawn();toast('Follow the rails down',3)}hud();lock()}
let started=false;function pause(){if(state!=='play'||xr)return;state='pause';keys.clear();mb[0]=mb[1]=false;readKeys();inp.x=inp.y=0;$('play').textContent='Keep playing';$('menu').hidden=false;if(document.pointerLockElement)document.exitPointerLock();$('play').focus()}
$('play').onclick=play;$('pause').onclick=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('snd').checked=S.sound;$('snd').onchange=e=>{S.sound=e.target.checked;if(out)out.gain.value=S.sound?.9:0;save()};$('sens').value=S.sens;$('sens').oninput=e=>{S.sens=+e.target.value;save()};
// headset
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(!ok)return;$('vr').hidden=false;$('vr').className='main';$('play').className='';$('play').textContent='Play on screen';$('vrnote').textContent='Push off floors and walls with your hands. Swing the pickaxe at a gem. Grip picks up a piece, then reach over your shoulder and let go to drop it in your backpack. Grip behind your shoulder to take the backpack off and look inside. Right stick turns, B is the light, A puts the pickaxe away. Grip ladder rungs to climb out of the pit.'}).catch(()=>{});
$('vr').onclick=async()=>{audio();try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor','hand-tracking']});R.xr.setReferenceSpaceType('local-floor');await R.xr.setSession(s);xr=true;started=true;state='play';third=false;$('menu').hidden=true;$('hud').hidden=true;let n=0;const w=()=>{if(++n<12&&hq.lengthSq()===1&&hl[1]===1.6)return setTimeout(w,60);spawn();hud();toast('Follow the rails down',4)};setTimeout(w,200);
  s.addEventListener('end',()=>{xr=false;pads=[null,null];cam.position.set(0,0,0);state='play';spawn({p:headWorld(P),yaw:look.yaw});pause();size()})}catch(e){$('vrnote').textContent='The headset said no to VR. Allow VR for this page and try again.'}};

// ---------- start ----------
{const F=$('fur');FURS.forEach((c,i)=>{const b=document.createElement('button');b.style.background='#'+c.toString(16).padStart(6,'0');b.setAttribute('aria-label',['Green','Blue','Red','Yellow','Pink','Purple','Teal','Black'][i]+' fur');b.setAttribute('aria-pressed',S.fur===c);b.onclick=()=>{S.fur=c;me.setFur(c);save();for(const q of F.children)q.setAttribute('aria-pressed',q===b)};F.append(b)});
  $('feel').value=S.feel;$('feel').onchange=e=>{S.feel=e.target.value;save();if(P)Object.assign(P.prm,feel())}}
const say=(t,k)=>{$('loadT').textContent=t;$('loadB').style.transform=`scaleX(${k})`};
try{
  say('Loading scanned rock',.03);const fonts=Promise.race([document.fonts.load('600 20px Rubik'),wait(2500)]).catch(()=>{});await loadRock(SMALL,k=>say('Loading scanned rock',.03+k*.4));await fonts;
  say('Carving the cave',.45);await wait(20);envT=envRoom(R);scene.background=new THREE.Color(0x030405);scene.fog=new THREE.Fog(0x040608,9,74);
  L=await buildCave({small:SMALL,env:envT,tick:k=>say(k<.6?'Carving the cave':'Ray tracing the light',.45+k*.45)});scene.add(L.G);
  gemM=gemMat(envT,{color:0xb8b8b8});pieceM=new THREE.InstancedMesh(pieceGeo(),gemM,PX);pieceM.frustumCulled=false;pieceM.count=0;scene.add(pieceM);torchG=makeTorch(envT);scene.add(torchG);
  outfit();furnish();spawn();addMon();say('Ready',1);const s=L.stats;$('rt').textContent=`Light in this cave: ${(s.rays/1e6).toFixed(0)} million rays, traced on your graphics chip in ${s.trace<1000?s.trace.toFixed(0)+' ms':(s.trace/1000).toFixed(1)+' s'} while it loaded, then stored.`;
  draw(1/60);R.compile(scene,cam);R.render(scene,cam);$('load').hidden=true;$('menu').hidden=false;fadeTo=0;R.setAnimationLoop(frame);
}catch(e){$('load').hidden=true;throw e}
window.DM={scene,cam,R,xr(v){xr=v},get s(){return {state,L,P,look,inp,run,S,D,mon,pieces,carry,rack,ground,busy,heldB,lift,sw,VR,pose,grip,pickG,bagG,spot,small:SMALL}},act,aim,step,draw,turn,play,spawn,take,strike,piece,grab,goal,bagIt,vrHands,caught,view(k){third=k},torch,now:()=>now};
