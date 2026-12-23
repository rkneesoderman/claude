// The game: input (headset, mouse and keys, touch), the rules of each place, the monster, tag, the hat shop and sound.
// Everything moves through the same arm engine in locomotion.js. On a screen, the game swings the two hands for you.
import * as THREE from 'three';
import {add,sub,mul,len,rotY,sweep,overlap,createPlayer,resetPlayer,turnPlayer,stepPlayer,headWorld} from './locomotion.js';
import {makeMonkey,poseMonkey,gait,HATS,HAND_TILT,makeGrinner,mergeColored} from './models.js';
import {LEVELS,WATER,sign,fuseMesh,PIXEL} from './levels.js';
const $=id=>document.getElementById(id),{min,max,abs,hypot,sin,cos,PI,random,exp,floor}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),v3=a=>new THREE.Vector3(...a),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- save ----------
const FEELS={mine:{name:'My feel',p:{maxJumpSpeed:0,jumpMultiplier:1.3,bodyDrop:.25,grip:0}},gtag:{name:'Gorilla Tag feel',p:{maxJumpSpeed:6.5,jumpMultiplier:1.1,bodyDrop:.55,grip:0}}};
const S={gems:0,fuses:{backrooms:false,pools:false,mines:false,school:false},power:false,fur:0x4a9c1e,hat:'',owned:['party'],feel:'mine',sound:true,sens:1};
try{Object.assign(S,JSON.parse(localStorage.getItem('deep-monke')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('deep-monke',JSON.stringify(S))}catch(e){}};
const NAMES={base:'The base',backrooms:'The Backrooms',pools:'The Pools',mines:'The Deep Mines',school:'The School'};

// ---------- view ----------
const canvas=$('c'),R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});R.setPixelRatio(min(devicePixelRatio||1,2));R.xr.enabled=true;R.xr.setFoveation(1);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(78,1,.05,140),dolly=new THREE.Group();dolly.add(cam);scene.add(dolly);
const hemi=new THREE.HemisphereLight(0xffffff,0x777777,2),sun=new THREE.DirectionalLight(0xffffff,1);sun.position.set(.4,1,.5);scene.add(hemi,sun,sun.target);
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
function tapSound(sp,kind){const v=min(1,.12+sp*.22),f=(kind==='carpet'?150:kind==='tile'?420:kind==='wood'?230:300)*(.9+random()*.2);tone(f,f/2,.06,v*.45);hiss(kind==='carpet'?700:kind==='tile'?2800:1900,1,.05,v*.5)}
const SFX={gem:()=>{tone(880,1320,.12,.16,'triangle');tone(1320,1980,.2,.14,'triangle',.07)},crack:()=>{hiss(3800,2,.16,.4);tone(1500,700,.12,.12,'triangle')},fuse:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.3,.16,'square',i*.09)),press:()=>{tone(260,180,.08,.3,'square')},no:()=>{tone(200,150,.18,.2,'square')},splash:k=>{hiss(900,.6,.5,.35*k);hiss(2600,.8,.3,.2*k)},door:()=>{hiss(500,.7,.5,.25,'lowpass');tone(160,320,.4,.12)},tag:()=>{tone(500,120,.22,.3,'square');hiss(1200,1,.12,.4)},beep:()=>tone(660,660,.12,.2,'square'),win:()=>[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,f,.32,.15,'square',i*.11)),
  growl:g=>{tone(74,48,.9,.4*g,'sawtooth');hiss(260,1.4,.9,.5*g);tone(111,60,.8,.2*g,'square')},scream:()=>{tone(900,160,.9,.3,'sawtooth');tone(640,90,.9,.3,'square');hiss(1500,.7,.8,.6)},thud:g=>{tone(70,34,.16,.8*g);hiss(180,1,.12,.5*g)},ook:p=>{tone(300*p,520*p,.09,.16,'triangle');tone(330*p,600*p,.1,.16,'triangle',.13)}};
function ambience(){if(hum){try{hum.forEach(n=>n.stop())}catch(e){}hum=null}if(!AC||!L)return;const A={base:[58,.022,180,.03],backrooms:[120,.03,400,.022],pools:[90,.012,700,.045],mines:[44,.04,140,.07],school:[60,.012,240,.025]}[L.id],n=[];for(const [f,g] of [[A[0],A[1]],[A[0]*2.01,A[1]*.5]]){const o=AC.createOscillator(),a=AC.createGain();o.type=L.id==='backrooms'?'sawtooth':'sine';a.gain.value=g*(L.id==='backrooms'?.3:1);o.frequency.value=f;o.connect(a).connect(out);o.start();n.push(o)}const s=AC.createBufferSource(),b=AC.createBiquadFilter(),a=AC.createGain();s.buffer=noise;s.loop=true;b.type='lowpass';b.frequency.value=A[2];a.gain.value=A[3];s.connect(b).connect(a).connect(out);s.start();n.push(s);hum=n}

// ---------- messages, on the page and in the headset ----------
const hudC=document.createElement('canvas');hudC.width=512;hudC.height=256;const hudT=new THREE.CanvasTexture(hudC);hudT.colorSpace=THREE.SRGBColorSpace;const wrist=new THREE.Mesh(new THREE.PlaneGeometry(.17,.085),new THREE.MeshBasicMaterial({map:hudT,fog:false,side:THREE.DoubleSide}));wrist.visible=false;scene.add(wrist);
const toC=document.createElement('canvas');toC.width=1024;toC.height=160;const toT=new THREE.CanvasTexture(toC);toT.colorSpace=THREE.SRGBColorSpace;const toM=new THREE.Mesh(new THREE.PlaneGeometry(.86,.134),new THREE.MeshBasicMaterial({map:toT,fog:false,depthTest:false,transparent:true}));toM.position.set(0,.13,-1);toM.renderOrder=20;toM.visible=false;cam.add(toM);
let toastT=0,obj='';
function toast(t,s=2.6){toastT=s;$('toast').textContent=t;$('toast').classList.add('on');const g=toC.getContext('2d');g.fillStyle='#141416';g.fillRect(0,0,1024,160);g.fillStyle='#f4f3ee';g.fillRect(10,10,1004,140);g.fillStyle='#141416';g.textAlign='center';g.textBaseline='middle';g.font=`44px ${PIXEL}`;g.fillText(t,512,80,970);toT.needsUpdate=true}
function hud(o=obj){obj=o;const g=hudC.getContext('2d'),tot=S.gems+run.gems;$('gem').textContent=L&&L.id!=='base'&&run.gems?`${S.gems}+${run.gems}`:tot;$('obj').textContent=o;const ks=Object.keys(S.fuses);[...$('fuses').children].forEach((e,i)=>e.className=S.fuses[ks[i]]?'on':run.fuse===ks[i]?'car':'');
  g.fillStyle='#141416';g.fillRect(0,0,512,256);g.fillStyle='#f4f3ee';g.fillRect(8,8,496,240);g.fillStyle='#141416';g.textBaseline='middle';g.textAlign='left';g.font=`52px ${PIXEL}`;g.fillText(`${tot} gems`,28,48);ks.forEach((k,i)=>{g.fillStyle=S.fuses[k]?'#d99a22':run.fuse===k?'#d9361a':'#c4c3bd';g.fillRect(390+i*26,26,16,44)});g.fillStyle='#141416';g.font='30px Rubik,sans-serif';let y=106,l='';for(const w of o.split(' ')){if(g.measureText(l+w).width>450){g.fillText(l,28,y);y+=38;l=''}l+=w+' '}g.fillText(l,28,y);hudT.needsUpdate=true}

// ---------- the player ----------
const HL=[0,1.6,0];   // on a screen, the "headset" sits still and the arms do the work
let L=null,P=null,state='menu',xr=false,third=false,now=0,run={gems:0,fuse:''},fadeV=1,fadeTo=0,busy=false;
const look={yaw:0,pitch:0},inp={x:0,y:0,run:false,jump:false,hand:[0,0]},keys=new Set();
let hl=HL.slice(),hq=new THREE.Quaternion(),hands=[[-.25,1.2,-.3],[.25,1.2,-.3]],hQ=[new THREE.Quaternion(),new THREE.Quaternion()],grip=[0,0],camY=0;
const D={off:[[-.25,-.3,-.25],[.25,-.3,-.25]],ph:['swing','swing'],act:0,t:[0,0],v:[0,0,0],jt:0,mode:'',climb:0,sw:0,stuck:0,best:-1e9,sm:false,q:[new THREE.Quaternion(),new THREE.Quaternion()],ready:0};
const feel=()=>FEELS[S.feel].p;
function spawn(at){const s=at||L.spawn;look.yaw=s.yaw;look.pitch=0;P=createPlayer(L.world,{...feel()});P.yaw=0;if(xr){_e.setFromQuaternion(hq,'YXZ');P.yaw=s.yaw-_e.y}else hl=HL.slice();
  D.off=[[-.25,-.3,-.2],[.25,-.3,-.2]].map(o=>rotY(o,s.yaw));D.v=[0,0,0];D.ph=['swing','swing'];const h=xr?hands:D.off.map(o=>add(hl,o));if(!xr)hands=h;resetPlayer(P,s.p,hl,h);camY=s.p[1];prevHW=null}
let prevHW=null,ground=null,tapT=[0,0],prevHand=[null,null];

// ----- arms on a screen: the game moves two hands, the engine does the rest -----
const W_AHEAD=[{o:[0,0,0],r:.1}];
function drive(dt){const f=[-sin(look.yaw),0,-cos(look.yaw)],r=[cos(look.yaw),0,-sin(look.yaw)],H=add(P.P,hl);let wx=f[0]*inp.y+r[0]*inp.x,wz=f[2]*inp.y+r[2]*inp.x,amt=min(1,hypot(wx,wz));
  const cp=cos(look.pitch),lk=[f[0]*cp,sin(look.pitch),f[2]*cp];D.climb=max(0,D.climb-dt);D.jt=max(0,D.jt-dt);D.ready=max(0,D.ready-dt);
  let wall=null;if(inp.jump){const d=amt>.1?[wx/amt,0,wz/amt]:f;for(const y of swim.sub>.05||D.mode==='climb'?[0,-.25]:[0]){const h=sweep(L.world,add(H,[0,y,0]),mul(d,.72),W_AHEAD,.07);if(h&&abs(h.n[1])<.55){wall={d,n:h.n,l:hypot(h.pos[0]-H[0],h.pos[2]-H[2])};break}}}
  D.out=max(0,(D.out||0)-dt);if(wall){if(!(swim.sub>.05)&&sweep(L.world,H,[0,.3,0],W_AHEAD,.07)){D.out=.4;wall.c=1}const sd=[-wall.d[2]*.16,0,wall.d[0]*.16];wall.k=[1,-1].map(q=>sweep(L.world,add(H,[0,.26,0]),add(mul(wall.d,.95),mul(sd,q)),HAND,.05)?.16:.02)}
  D.low=!wall&&amt>.1&&!!sweep(L.world,add(H,[0,-.38,0]),mul([wx/amt,0,wz/amt],.6),W_AHEAD,.07);
  // stuck? on a climb, back off and swap hands; at a low step, hop up it
  if(wall&&!(swim.sub>.05)||D.low){const e=wall?H[1]:H[0]*wx/amt+H[2]*wz/amt;if(D.sm!==!!wall||e>D.best+.06){D.sm=!!wall;D.best=e;D.stuck=0}else D.stuck+=dt;if(wall&&D.stuck>.6){D.stuck=0;D.best=H[1]-.5;D.out=.35;D.act=1-D.act}}else{D.stuck=0;D.best=-1e9}
  const hop=D.low&&D.stuck>.3&&!sweep(L.world,add(H,[0,.35,0]),mul([wx/amt,0,wz/amt],.7),W_AHEAD,.07);
  if(wall)D.climb=.45;else if(D.climb>0&&amt<.1){wx=f[0];wz=f[2];amt=1}
  const dir=amt>.05?[wx/amt,0,wz/amt]:f,mv=amt>.05,wet=swim.sub>.3,sp=(inp.run?5.4:3.7)*amt,hT=max(.62,feel().bodyDrop+.27),near=ground!==null&&H[1]-ground<hT+.35;
  // pick what the arms are doing
  let mode=wall?'climb':wet&&D.climb<=0?'swim':'run';if(D.mode==='jump'&&D.jt>0)mode='jump';else if((inp.jump||hop)&&mode==='run'&&near&&D.ready<=0){mode='jump';D.stuck=0;D.jt=.34;D.push=0}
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
    else if(mode==='swim'){const a=D.sw+i*PI,d3=norm3(add(add(mul(lk,inp.y),mul(r,inp.x)),[0,inp.jump?1:0,0])),go=mv||inp.jump;goal[i]=go?add(mul(d3,.06+cos(a)*.5),add(side(i,.26),[0,-.38+max(0,-sin(a))*.4,0])):add(side(i,.45+sin(now*1.7)*.05),add(mul(f,.2),[0,-.3+sin(now*1.7+i)*.06,0]));rate[i]=12;D.sdir=go?d3:f}
    else if(mode==='jump'){if(D.push<.13){if(w&&h.n[1]>.4){hold[i]=true}else{goal[i]=add(side(i,.24),add(mul(dir,.1),[0,-1.25,0]));rate[i]=16}}else goal[i]=add(side(i,.3),add(mul(dir,.3),[0,-.05,0]))}
    else if(!mv){if(w&&h.n[1]>.5&&hypot(s[0]+f[0]*.26,s[2]+f[2]*.26)<.62&&D.ph[i]!=='swing'){hold[i]=true;want[1]=clamp((h.last[1]+hT-H[1])*10,-2.5,2.5)}else{if(w&&D.ph[i]==='plunge'){D.ph[i]='swing';D.t[i]=0}if(D.ph[i]==='swing'&&D.t[i]>.1)D.ph[i]='plunge';goal[i]=add(side(i,.25),add(mul(f,.28),[0,D.ph[i]==='swing'?-.3:-1.1,0]));rate[i]=7}}
    else{const solo=inp.hand[o]>0;if(D.act===i||solo&&D.ph[i]==='plunge'){D.ph[i]='plunge';if(w&&(h.n[1]>.35)){const along=s[0]*dir[0]+s[2]*dir[2];if(along>.36||hypot(s[0],s[2])>.75||D.low&&D.t[i]>.2&&s[1]>.5){D.ph[i]='swing';D.t[i]=0;if(!solo){D.act=o;D.t[o]=0}goal[i]=add(mul(dir,.1),add(side(i,.34),[0,-.25,0]))}else{hold[i]=true;want[1]=clamp((h.last[1]+hT-H[1])*12,-3,3.2);if(s[1]<.44&&D.low)D.v[0]=D.v[2]=0}}
        else if(w){goal[i]=add(mul(dir,.1),add(side(i,.3),[0,-.1,0]));D.act=o}else{goal[i]=add(mul(dir,D.climb>0?.6:.36),add(side(i,.2),[0,D.low&&D.off[i][1]>-.02&&D.off[i][0]*dir[0]+D.off[i][2]*dir[2]<.3?0:-1.2,0]));rate[i]=12}}
      else{goal[i]=add(mul(dir,D.low?.55:.4),add(side(i,.24),[0,D.low?.08:-.2,0]));rate[i]=9;D.ph[i]='swing';if(solo&&D.t[i]>.16)D.ph[i]='plunge'}}}
  D.sw+=dt*7.5;
  if(mode==='run'){want[0]+=D.v[0];want[2]+=D.v[2]}
  if(mode==='jump'){if(hold[0]||hold[1]){D.push+=dt;want[1]=4.5;want[0]=mv?dir[0]*max(sp,3):0;want[2]=mv?dir[2]*max(sp,3):0;if(D.push>=.13){hold=[false,false];D.jt=.12;D.ready=.3;for(const i of [0,1])goal[i]=add(side(i,.3),add(mul(dir,.25),[0,-.1,0]))}}}
  if(hold[0]||hold[1])P.vel=[0,0,0];
  if(D.ph.includes('held')&&(hold[0]||hold[1])&&mode==='run'){want[0]=want[0]-D.v[0];want[2]=want[2]-D.v[2]}
  for(let i=0;i<2;i++){let t;P.hands[i].stick=hold[i];if(hold[i]){t=sub(P.hands[i].last,mul(want,dt));D.off[i]=sub(t,H)}
    else{if(!goal[i])goal[i]=add(side(i,.28),[0,-.3,0]);const d=sub(goal[i],D.off[i]),l=len(d),m=rate[i]*dt;D.off[i]=l<=m?goal[i].slice():add(D.off[i],mul(d,m/l))}
    if(!hold[i]&&(mode==='run'||mode==='jump')&&P.hands[i].last){const a=P.hands[i].last,q=sweep(L.world,a,sub(add(H,D.off[i]),a),HAND,.03);if(q&&q.n[1]>.35){const m=mul(q.n,-.012);D.off[i]=sub(add(q.pos,m),H)}} // set the hand down, don't punch through
    hands[i]=add(hl,D.off[i]);
    // which way the palm faces: down on floors, flat on walls
    const n=P.hands[i].was&&P.hands[i].n,s=i?1:-1;if(n&&n[1]<.5&&n[1]>-.6||flat[i]===0)_q.setFromEuler(_e.set(1.35,look.yaw,0,'YXZ'));else if(flat[i]===2)_q.setFromEuler(_e.set(look.pitch+.5,look.yaw,s*.9,'YXZ'));else _q.setFromEuler(_e.set(0,look.yaw-s*.12,s*PI/2*.98,'YXZ'));
    D.q[i].slerp(_q,1-exp(-18*dt));hQ[i].copy(D.q[i]);grip[i]=0}
  hq.setFromEuler(_e.set(look.pitch,look.yaw,0,'YXZ'))}
const HAND=[{o:[0,0,0],r:.05}];
const norm3=v=>{const l=len(v);return l>1e-4?mul(v,1/l):[0,0,0]};

// ----- swimming: same rules as Gorillooms 3 -----
const swim={sub:0,under:false,wasUp:[true,true]};
function water(dt,h0){const H=headWorld(P),w=L.waterAt(H[0],H[2]);swim.sub=0;swim.under=false;if(!w)return;const deep=ground===null?1:clamp((w.y-ground)/1,0,1);swim.sub=deep*clamp((w.y+.1-(H[1]-.4))/.5,0,1);swim.under=H[1]<w.y-.02;
  const sb=swim.sub;let bv=h0?mul(sub(H,h0),1/dt):[0,0,0];if(len(bv)>15)bv=[0,0,0];
  for(let i=0;i<2;i++){const h=P.hands[i],p=h.last,pv=prevHand[i]?mul(sub(p,prevHand[i]),1/dt):[0,0,0],up=p[1]>w.y,sp=len(pv);if(up!==swim.wasUp[i]&&deep>0){swim.wasUp[i]=up;if(sp>.6&&sp<15){SFX.splash(min(1,sp*.12));burst([p[0],w.y,p[2]],0xd9f3ff,min(9,3+sp|0),1,.02,.8)}}
    if(up||h.was||sb<=.05)continue;let q=sub(pv,bv);let fw=D.sdir;if(xr){_e.setFromQuaternion(hq,'YXZ');fw=[-sin(_e.y+P.yaw),0,-cos(_e.y+P.yaw)]}if(fw){const k=q[0]*fw[0]+q[1]*fw[1]+q[2]*fw[2];if(k>0)q=sub(q,mul(fw,k))}const s=len(q);if(s>4)q=mul(q,4/s);const s2=min(s,4);if(s2>.5){P.vel=sub(P.vel,mul(q,.8*s2*dt*sb));if(s2>1.2)haptic(i,.12,20)}}
  if(sb>0){P.vel[1]+=9.81*1.6*sb*dt;P.vel[1]*=exp(-2.5*sb*dt);const k=exp(-1.8*sb*dt);P.vel[0]*=k;P.vel[2]*=k;const s=len(P.vel),m=6-2.8*sb;if(s>m)P.vel=mul(P.vel,m/s)}}

// ----- headset -----
let refS=null,snap=true,pads=[null,null];const _t=new THREE.Vector3();
function haptic(i,s,ms){const g=pads[i]&&pads[i].hapticActuators&&pads[i].hapticActuators[0];if(g)try{g.pulse(min(1,s),ms)}catch(e){}else if(!xr&&touchy&&s>.5&&navigator.vibrate)try{navigator.vibrate(12)}catch(e){}}
function xrInput(fr){const rs=R.xr.getReferenceSpace(),vp=rs&&fr.getViewerPose(rs);if(!vp)return false;const p=vp.transform.position,o=vp.transform.orientation;hl=[p.x,p.y,p.z];hq.set(o.x,o.y,o.z,o.w);let tx=0;
  for(const s of R.xr.getSession().inputSources){const i=s.handedness==='left'?0:s.handedness==='right'?1:-1;if(i<0||!s.gripSpace)continue;const g=fr.getPose(s.gripSpace,rs);if(!g)continue;const a=g.transform.position,q=g.transform.orientation;hQ[i].set(q.x,q.y,q.z,q.w);_t.set(0,0,-.035).applyQuaternion(hQ[i]);hands[i]=[a.x+_t.x,a.y+_t.y,a.z+_t.z];hQ[i].multiply(HAND_TILT).multiply(ROLL[i]);const pad=s.gamepad;pads[i]=pad||null;if(pad){grip[i]=max(pad.buttons[1]?pad.buttons[1].value:0,pad.buttons[0]?pad.buttons[0].value:0);if(i===1)tx=pad.axes[2]||0;if(i===0&&pad.buttons[4]&&pad.buttons[4].pressed&&!busy&&L.id!=='base'&&!leaveHeld){leaveHeld=true;go('base')}if(i===0&&!(pad.buttons[4]&&pad.buttons[4].pressed))leaveHeld=false}}
  if(abs(tx)>.6&&snap){snap=false;turnPlayer(P,tx>0?-45:45,hands)}else if(abs(tx)<.3)snap=true;return true}
let leaveHeld=false;const ROLL=[0,0].map(()=>new THREE.Quaternion());

// ---------- places ----------
let stuff=[],fuse=null,mon=null,npcs=[],T=null,crys=[],twin=null,glowP=null;
const own=o=>{scene.add(o);stuff.push(o);return o};
const FURS=[0x4a9c1e,0x2f6fe0,0xe0421a,0xe5b321,0xc42a90,0x7a3fd0,0x18a08c,0x2b2b30];
function clear(){for(const o of stuff){scene.remove(o);o.traverse&&o.traverse(m=>{if(m.isInstancedMesh)m.dispose()})}stuff=[];fuse=null;mon=null;npcs=[];T=null;crys=[];twin=null;if(L)L.G.traverse(m=>{if(m.isMesh){m.geometry.dispose();const t=m.material.map;if(t&&t.isCanvasTexture&&!t.userData.m)t.dispose();m.material.dispose()}})}
function build(id){clear();L=LEVELS[id](S);if(id==='base')furnish();L.finish();own(L.G);scene.background=new THREE.Color(L.sky);scene.fog=new THREE.Fog(L.fog[0],L.fog[1],L.fog[2]);swim.sub=0;D.sdir=null;D.mode='';
  if(L.hides&&!S.fuses[id]){const p=L.hides[random()*L.hides.length|0];fuse={p,m:own(fuseMesh())};fuse.m.scale.setScalar(1.5);const g=own(new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.5),new THREE.MeshBasicMaterial({map:glowTex(),color:0xffd98a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})));fuse.g=g}
  if(L.monster){const N=L.nav(),far=[];for(let k=0;k<N.Y.length;k+=7)if(!Number.isNaN(N.Y[k])&&dist(N.pos(k),L.spawn.p)>(id==='mines'?20:22))far.push(k);const M=makeGrinner();own(M.root);mon={M,k:far[random()*far.length|0],st:{speed:0,yaw:0},mode:'roam',D:null,t:0,see:0,grace:9,step:0,b:blob(.8)};stuff.push(mon.b);const p=N.pos(mon.k);Object.assign(mon.st,{x:p[0],y:p[1],z:p[2]});gait(M,mon.st,.01)}
  if(L.crystals)crystals();if(id==='base')baseLife();if(L.tag)tagSetup();ambience()}
let gTex=null;const glowTex=()=>gTex||(gTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,.7)');q.addColorStop(.35,'rgba(255,255,255,.2)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.userData.m=1;return t})());
const OBJ={base:()=>S.power?'The power is on! Dig up gems in the mines to buy every hat.':run.fuse?'Carry the fuse to the generator in the middle.':'Go through a door, find its fuse, bring it back here.',backrooms:()=>run.fuse?'Get back to the door!':S.fuses.backrooms?'You have this fuse. How long can you last?':'The fuse is up on the ledge in the tall hall. Something is in here with you.',pools:()=>run.fuse?'Back to the door on the first deck.':S.fuses.pools?'You have this fuse. Race to the top again!':'The fuse is at the top of the far steps.',mines:()=>run.fuse?'Get back up to the door!':S.fuses.mines?'Slap crystals to break them. Red ones pay most.':'Slap crystals for gems. The fuse is in the deep red hall.',school:()=>S.fuses.school?'Slap the green button for another round.':'Slap the green button and win a round of tag.'};
async function go(id,o={}){if(busy)return;busy=true;fadeTo=1;SFX.door();$('fade').textContent=NAMES[id];await wait(380);const from=L&&L.id;
  if(id==='base'&&!o.lost&&run.gems){S.gems+=run.gems;const n=run.gems;run.gems=0;setTimeout(()=>toast(`${n} gems banked`),700)}
  if(o.lost){run.gems=floor(run.gems/2);S.gems+=run.gems;run.gems=0;run.fuse=''}
  await wait(30);build(id);let at=null;if(id==='base'&&from&&from!=='base'){at={backrooms:{p:[-7,.9,-7.6],yaw:PI},mines:{p:[7,.9,-7.6],yaw:PI},pools:{p:[-12.6,.9,-3],yaw:-PI/2},school:{p:[12.6,.9,-3],yaw:PI/2}}[from]}
  spawn(at);hud(OBJ[id]());save();fadeTo=0;await wait(120);busy=false;if(o.lost)toast('The Grinner got you');else if(id!=='base')toast(NAMES[id])}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// ----- the base: hats, colours, arm feel, friends, mirror -----
function furnish(){const btn=(x,y,z,ax,lab,press,w=.7,col='#f4f3ee')=>{const s=sign([{t:lab,s:.15,c:'#141416'}],w,.28,{bg:col,border:'#141416',k:260,bright:1});s.position.set(x,y,z);s.rotation.y=ax==='x'?PI/2:PI;if(ax==='x-')s.rotation.y=-PI/2;own(s);L.button(x,y,z,w,.28,ax==='x-'?'x':ax,press,{label:lab});return s};
  const ids=Object.keys(HATS);L.box(-6.6,6.6,0,.12,8.5,9.9,'dark');ids.forEach((k,i)=>{const x=5.4-i*1.8,H=HATS[k];L.drum(x,9.15,.36,.12,.95,0xe9e9ec,{seg:18});const g=own(new THREE.Group());g.position.set(x,1.1,9.15);const h=H.make();h.scale.setScalar(1.5);g.add(h);L.tick.push(dt=>g.rotation.y+=dt*.6);
      const lab=()=>S.hat===k?'ON':S.owned.includes(k)?'WEAR':H.cost+' GEMS';const b=btn(x,.62,8.72,'z',lab(),()=>{if(S.hat===k){S.hat=''}else if(S.owned.includes(k))S.hat=k;else if(S.gems>=H.cost){S.gems-=H.cost;S.owned.push(k);S.hat=k;SFX.fuse();burst([x,1.3,9],[0xffd84a,0x35d7cf,0xe0421a],20)}else{SFX.no();toast(`${H.name}: you need ${H.cost-S.gems} more gems`);return}me.setHat(S.hat);if(twin)twin.setHat(S.hat);SFX.press();save();hud();L.hatL.forEach(f=>f())},1.05);
      (L.hatL=L.hatL||[]).push(()=>b.userData.draw([{t:lab(),s:.15,c:'#141416'}]))});
  L.light([0,3,7.9],7,[1,.96,.88],{sh:false,R:8});const t=sign([{t:'HATS',s:.3,c:'#141416'}],1.7,.44,{bg:'#f4f3ee',border:'#141416',bright:1});t.position.set(0,2.6,9.97);t.rotation.y=PI;own(t);
  const c=sign([{t:'FUR',s:.24,c:'#141416'}],1,.36,{bg:'#f4f3ee',border:'#141416',bright:1});c.position.set(-14.97,2.45,.8);c.rotation.y=PI/2;own(c);L.box(-15,-14.93,.75,2.15,-.75,2.35,'dark',{ghost:1});
  FURS.forEach((f,i)=>{const z=1.94-(i%4)*.76,y=1.78-(i>>2)*.66;L.box(-14.95,-14.84,y-.26,y+.26,z-.3,z+.3,'plain',{ghost:1,glow:.95,c:f});L.button(-14.87,y,z,.6,.52,'x',()=>{S.fur=f;me.setFur(f);twin&&twin.setFur(f);SFX.press();burst([-14.6,y,z],f,10);save()},{label:'fur'})});
  const q=sign([{t:'ARM FEEL',s:.2,c:'#141416'}],1.7,.36,{bg:'#f4f3ee',border:'#141416',bright:1});q.position.set(14.97,2.2,-.45);q.rotation.y=-PI/2;own(q);const fb={};for(const [k,y] of [['mine',1.65],['gtag',1.2]])fb[k]=btn(14.9,y,-.45,'x-',FEELS[k].name,()=>{S.feel=k;Object.assign(P.prm,feel());SFX.press();save();up();toast(FEELS[k].name)},1.6);const up=()=>{for(const k in fb)fb[k].userData.draw([{t:FEELS[k].name,s:.13,c:S.feel===k?'#d9361a':'#141416'}])};up()}
function baseLife(){twin=makeMonkey({fur:S.fur});twin.setHat(S.hat);own(twin.root);for(const [x,z,yaw,fur,hat] of [[-5.4,4.6,.6,0xe0421a,'beanie'],[5.6,3.4,-.8,0x2f6fe0,'straw'],[9.4,-5.6,2.2,0xe5b321,'']]){const M=makeMonkey({fur,open:random()<.4?1:0});M.setHat(hat);own(M.root);const b=blob(.4);stuff.push(b);npcs.push({M,b,st:{x,y:0,z,yaw,speed:0,t:random()*9},home:[x,z],goal:[x,z],wait:2+random()*5,hi:0})}}
function stepBase(dt,H){for(const n of npcs){const s=n.st,d=hypot(H[0]-s.x,H[2]-s.z);n.wait-=dt;n.hi=max(0,n.hi-dt);if(d<2.6){s.speed=lerp(s.speed,0,.2);const y=Math.atan2(-(H[0]-s.x),-(H[2]-s.z));s.yaw+=angle(y-s.yaw)*min(1,dt*5);s.wave=n.hi>2;if(n.hi<=0){n.hi=7;SFX.ook(.8+random()*.5);n.M.setOpen(1);setTimeout(()=>n.M.setOpen(0),500)}}
    else{s.wave=0;const gx=n.goal[0]-s.x,gz=n.goal[1]-s.z,gd=hypot(gx,gz);if(gd<.3||n.stuck>1){s.speed=lerp(s.speed,0,.15);n.stuck=0;if(n.wait<0){n.wait=3+random()*6;n.goal=[n.home[0]+(random()-.5)*4,n.home[1]+(random()-.5)*3]}}else if(n.wait<3||s.speed>.2){s.speed=lerp(s.speed,1.6,.08);const y=Math.atan2(-gx,-gz);s.yaw+=angle(y-s.yaw)*min(1,dt*6);const nx=s.x-sin(s.yaw)*s.speed*dt,nz=s.z-cos(s.yaw)*s.speed*dt;if(!overlap(L.world,[nx,.6,nz],.32)){s.x=nx;s.z=nz}else n.stuck=(n.stuck||0)+dt*4}}
    gait(n.M,s,dt);n.b.position.set(s.x,.015,s.z)}
  if(run.fuse&&hypot(H[0],H[2]+.6)<2.6){const k=run.fuse;run.fuse='';S.fuses[k]=true;const i=Object.keys(S.fuses).indexOf(k),[m,d]=L.fuse[i];const f=own(fuseMesh());f.position.copy(m.position);m.visible=false;d.material.color.set(0x3dff8a);SFX.fuse();burst([m.position.x,2.1,-.5],[0xffe07a,0xffffff],26);const n=Object.values(S.fuses).filter(Boolean).length;if(n===4)powerOn();else toast(`Fuse ${n} of 4 is in`);save();hud(OBJ.base())}}
function powerOn(){S.power=true;if(!S.owned.includes('crown'))S.owned.push('crown');S.hat='crown';me.setHat('crown');save();fadeTo=1;busy=true;setTimeout(()=>{const p=headWorld(P);build('base');spawn({p:[0,.9,4.2],yaw:0});fadeTo=0;busy=false;SFX.win();toast('Power on! The gold crown is yours',6);hud(OBJ.base());for(let i=0;i<6;i++)setTimeout(()=>L.id==='base'&&burst([(random()-.5)*6,2.6,1-random()*3],[0xffd84a,0xe0421a,0x2f6fe0,0x4a9c1e],26,3),i*350)},420)}
const angle=a=>{a=(a+PI)%(2*PI);return a<0?a+PI:a-PI};

// ----- crystals -----
function crystals(){const prism=(h,r,x,z,ax,az)=>{const g=new THREE.CylinderGeometry(r,r*.92,h,6,1),t=new THREE.ConeGeometry(r,r*1.7,6);t.translate(0,h/2+r*.85,0);for(const q of [g,t]){q.translate(0,h/2,0);q.rotateX(ax);q.rotateZ(az);q.translate(x,0,z)}return [[g,0xffffff],[t,0xffffff]]};
  const geo=mergeColored([...prism(.36,.075,0,0,0,0),...prism(.22,.055,.1,.03,.1,-.5),...prism(.2,.05,-.09,.04,.15,.45),...prism(.15,.045,.0,-.1,-.6,0)]).toNonIndexed();geo.computeVertexNormals();
  const by=new Map();for(const c of L.crystals){if(!by.has(c.col))by.set(c.col,[]);by.get(c.col).push(c)}for(const [col,list] of by){const m=own(new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:col,emissive:col,emissiveIntensity:.5}),list.length));m.frustumCulled=false;list.forEach((c,i)=>{c.im=m;c.i=i;c.q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v3(c.n));c.wob=0;c.mid=add(c.p,mul(c.n,.2*c.s));place(c);crys.push(c)})}
  const g=new THREE.BufferGeometry(),p=[],k=[];for(const c of crys){p.push(...add(c.p,mul(c.n,.25)));_c.set(c.col);k.push(_c.r,_c.g,_c.b)}g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(k,3));glowP=own(new THREE.Points(g,new THREE.PointsMaterial({size:1.7,map:glowTex(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.55})))}
const place=(c,s=c.s)=>{_m.compose(v3(add(c.p,mul(c.n,-.05))),c.q,new THREE.Vector3(s,s,s));c.im.setMatrixAt(c.i,_m);c.im.instanceMatrix.needsUpdate=true};
function hitCrystal(c,i){if(c.hp<=0||now-(c.last||-1)<.22)return;c.last=now;c.hp--;haptic(i,.8,50);SFX.crack();burst(c.mid,c.col,c.hp?8:22,2.2,.04);if(c.hp){c.wob=.25}else{place(c,0);const a=glowP.geometry.attributes.color,k=crys.indexOf(c);a.setXYZ(k,0,0,0);a.needsUpdate=true;gain(c.val);toast(`+${c.val} gems`,1)}}
function gain(n){run.gems+=n;SFX.gem();hud()}

// ----- the Grinner -----
function sees(a,b){if(L.air){const n=Math.ceil(dist(a,b)/.7);for(let i=1;i<n;i++){const t=i/n;if(L.air(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t))>.1)return false}return true}return !L.blocked(a,b)}
function stepMon(dt,H){const N=L.nav(),s=mon.st,hd=[s.x,s.y+1.2,s.z],d=dist(hd,H);mon.grace-=dt;mon.t-=dt;mon.see-=dt;
  if(mon.grace<0&&d<15&&(mon.lt=(mon.lt||0)-dt)<0){mon.lt=.15;if(sees(hd,H)){if(mon.mode!=='chase'){mon.mode='chase';SFX.growl(1);haptic(0,.6,200);haptic(1,.6,200);toast('Run!',1.2)}mon.see=5}}
  if(mon.mode==='chase'&&mon.see<0){mon.mode='roam';mon.t=0}
  if(mon.t<0){if(mon.mode==='chase'){mon.t=.4;const k=N.near(H[0],H[2]);if(k>=0)mon.D=L.field([k])}else if(!mon.D||mon.D[mon.k]<=1||mon.D[mon.k]<0||mon.t<-14){let g=-1;for(let q=0;q<60&&g<0;q++){const k=random()*N.Y.length|0;if(!Number.isNaN(N.Y[k])&&dist(N.pos(k),H)<26&&dist(N.pos(k),L.spawn.p)>7)g=k}if(g>=0){mon.D=L.field([g]);if(mon.D[mon.k]<0)mon.D=null}mon.t=.5}}
  const want=mon.mode==='chase'?3.35:1.5;let tp=null;if(mon.D){const c=N.at(s.x,s.z);if(c>=0&&mon.D[c]>=0)mon.k=c;const nx=L.step(mon.k,mon.D,q=>-q);tp=mon.mode==='chase'&&d<2.2?H:N.pos(nx)}
  if(tp){const dx=tp[0]-s.x,dz=tp[2]-s.z,l=hypot(dx,dz);if(l>.15){s.speed=lerp(s.speed,want,min(1,dt*3));s.yaw+=angle(Math.atan2(-dx,-dz)-s.yaw)*min(1,dt*7);const m=min(l,s.speed*dt);s.x+=dx/l*m;s.z+=dz/l*m}else s.speed=lerp(s.speed,0,min(1,dt*3))}
  const c=N.at(s.x,s.z);if(c>=0&&!Number.isNaN(N.Y[c]))s.y=lerp(s.y,N.Y[c],min(1,dt*7));
  s.look=mon.mode==='chase'?Math.atan2(-(H[0]-s.x),-(H[2]-s.z)):s.yaw+sin(now*.9)*.7;s.pitch=mon.mode==='chase'?clamp(Math.atan2(H[1]-hd[1],hypot(H[0]-s.x,H[2]-s.z)),-.8,.6):0;s.reach=clamp((2.6-d)/1.4,0,1)*(mon.mode==='chase'?1:0);s.up=mon.mode==='chase'&&d<3?clamp(H[1]-hd[1],0,.9):lerp(s.up||0,0,min(1,dt*4));
  gait(mon.M,s,dt);mon.b.position.set(s.x,s.y+.03,s.z);const st=floor(s.ph/PI);if(st!==mon.step){mon.step=st;const g=clamp(1-d/18,0,1);if(g>0)SFX.thud(g*g)}if(random()<dt*.12&&d<20)SFX.growl(.25*(1-d/20));
  if(d<1.15&&mon.grace<0&&!busy)caught()}
function caught(){SFX.scream();haptic(0,1,300);haptic(1,1,300);mon.grace=99;go('base',{lost:true})}

// ----- infection tag -----
function tagSetup(){T={on:false,t:0,bots:[],me:false,cd:0,F:null,ft:0};const N=L.nav();[[0x2f6fe0,'beanie'],[0xe5b321,''],[0xc42a90,'party'],[0x18a08c,'straw'],[0x7a3fd0,'wizard']].forEach(([fur,hat],i)=>{const M=makeMonkey({fur});M.setHat(hat);own(M.root);const b=blob(.4);stuff.push(b);T.bots.push({M,b,fur,it:false,st:{x:-5+i*2.2,y:0,z:-2-(i%2)*.6,yaw:PI,speed:0},hop:0,skill:.9+i*.05})});
  L.button(...L.startAt,.6,.34,'z',startTag,{label:'start'});L.world.boxes&&0}
const LAVA=0xff4d0a;
function startTag(){if(!T||T.on)return;T.on=true;T.t=63;T.me=false;T.cd=3;T.last=4;T.bots.forEach((b,i)=>{b.it=false;b.M.setFur(b.fur);b.M.mat.userData.glow.value=0;Object.assign(b.st,{x:-8+i*3.4,z:-2.5,y:0})});SFX.press();me.setFur(S.fur);toast('Get ready');infect(T.bots[random()*5|0],true)}
function infect(b,q){b.it=true;b.M.setFur(LAVA);b.M.mat.userData.glow.value=.5;if(!q){SFX.tag();burst([b.st.x,.7,b.st.z],LAVA,16)}}
function endTag(win,msg){T.on=false;T.over=1;me.setFur(S.fur);me.mat.userData.glow.value=0;if(win){SFX.win();const H=headWorld(P);burst([H[0],H[1]+.5,H[2]],[0xffd84a,0xe0421a,0x2f6fe0],30);if(!S.fuses.school&&!run.fuse){run.fuse='school';toast(msg+' You won the fuse!',4)}else toast(msg,4)}else{SFX.no();toast(msg,4)}hud(run.fuse?'Take the fuse back to the base.':OBJ.school());L.board.userData.draw([{t:win?'YOU WIN':'TIME UP',s:.3,c:win?'#3dff8a':'#ff6a5c'},{t:'SLAP GREEN TO GO AGAIN',s:.13}])}
function stepTag(dt,H){const N=L.nav(),bs=T.bots;if(T.on){if(T.cd>0){T.cd-=dt;const c=Math.ceil(T.cd);if(c!==T.last){T.last=c;c>0?SFX.beep():SFX.win();toast(c>0?''+c:'Go!',.8)}}else T.t-=dt;const left=Math.ceil(T.t);if(left!==T.sh){T.sh=left;const free=bs.filter(b=>!b.it).length;hud(T.me?`You are it! Tag the last ${free}. ${left}s`:`Don't get tagged. ${min(60,left)}s`);L.board.userData.draw([{t:''+min(60,left),s:.5,c:T.me?'#ff6a2a':'#ffffff'},{t:T.me?`TAG ${free} MORE`:`${free+1} STILL FREE`,s:.17}])}
    if(T.t<=0)return endTag(!T.me,T.me?'Time ran out.':'You stayed clean!');if(T.me&&bs.every(b=>b.it))return endTag(true,'You got everyone!')}
  const go1=T.on&&T.cd<=0,fl=H[1]<1.9;T.ft-=dt;if(go1&&T.ft<0){T.ft=.33;const near=(x,z)=>N.near(x,z);const it=bs.filter(b=>b.it).map(b=>near(b.st.x,b.st.z)),fr=bs.filter(b=>!b.it).map(b=>near(b.st.x,b.st.z)),mk=near(H[0],H[2]);if(T.me)it.push(mk);else fr.push(mk);T.Fi=L.field(it);T.Ff=L.field(fr)}
  bs.forEach((b,i)=>{const s=b.st;let tp=null,v=0;b.cl=false;b.freeze=max(0,(b.freeze||0)-dt);
    if(go1&&T.Fi&&!b.freeze){const k=N.near(s.x,s.z);if(b.it){const dm=hypot(H[0]-s.x,H[2]-s.z);if(!T.me&&dm<3){tp=[H[0],0,H[2]];b.cl=H[1]>1.15&&dm<2.4;if(!b.cl&&dm<1.3&&H[1]>1&&!b.hop)b.hop=.7}else tp=N.pos(L.step(k,T.Ff,d=>-d));v=3.75*b.skill}else{const d=T.Fi[k];if(d<11||d<0){const q=L.step(k,T.Fi,(d,c)=>d+sin(c*12.9+floor(now/2)+i*3)*.45);tp=N.pos(q);v=(d<5?2.95:2.4)*b.skill}}}
    else if(!T.on){const h=hypot(H[0]-s.x,H[2]-s.z);if(h<3)s.look=Math.atan2(-(H[0]-s.x),-(H[2]-s.z));else s.look=undefined}else s.look=undefined;
    if(tp){const dx=tp[0]-s.x,dz=tp[2]-s.z,l=hypot(dx,dz);if(l>.1){s.yaw+=angle(Math.atan2(-dx,-dz)-s.yaw)*min(1,dt*9);const m=min(l,s.speed*dt),nx=s.x+dx/l*m,nz=s.z+dz/l*m;if(b.cl||s.y>.1||!overlap(L.world,[nx,.55,nz],.28)){s.x=nx;s.z=nz}else{const c=N.pos(N.near(s.x,s.z));s.x=lerp(s.x,c[0],.1);s.z=lerp(s.z,c[2],.1)}}}
    {const ty=b.cl&&ground!==null?max(0,H[1]-.66):0;s.y+=clamp(ty-s.y,-5*dt,2.2*dt)}s.speed=lerp(s.speed,b.cl&&abs(H[1]-.66-s.y)>.3?v*.35:v,min(1,dt*6));if(b.hop>0){b.hop=max(0,b.hop-dt);s.up=sin((1-b.hop/.7)*PI)*1.3}else s.up=0;gait(b.M,s,dt);b.b.position.set(s.x,s.y+.015,s.z);
    if(go1){const hy=s.y+s.up+.63,near=(p,r)=>hypot(p[0]-s.x,p[2]-s.z)<r&&abs(p[1]-hy)<.75;if(b.it&&!T.me&&!b.freeze&&near(H,.72)){T.me=true;me.setFur(LAVA);me.mat.userData.glow.value=.5;SFX.tag();haptic(0,1,150);haptic(1,1,150);T.sh=0;T.t=max(T.t,40);bs.forEach(q=>q.freeze=q.it?1.5:0);toast('Tagged! Now tag everyone',2.4)}else if(T.me&&!b.it&&(near(H,.75)||near(P.hands[0].last,.5)||near(P.hands[1].last,.5))){infect(b);T.sh=0}
      else if(b.it&&!b.freeze)for(const o of bs)if(!o.it&&hypot(o.st.x-s.x,o.st.z-s.z)<.6&&T.t<57){infect(o);o.freeze=1.2;T.sh=0;break}}})}

// ---------- pointing at things on a screen ----------
function aim(){const p=headWorld(P),cp=cos(look.pitch),d=[-sin(look.yaw)*cp,sin(look.pitch),-cos(look.yaw)*cp];let best=null,bt=2.3;for(const b of L.buttons){let t0=0,t1=bt,ok=true;for(let a=0;a<3;a++){const l=b.c[a]-b.h[a]-.05-p[a],h=b.c[a]+b.h[a]+.05-p[a];if(abs(d[a])<1e-6){if(l>0||h<0)ok=false;continue}const u=min(l/d[a],h/d[a]),v=max(l/d[a],h/d[a]);t0=max(t0,u);t1=min(t1,v)}if(ok&&t0<t1&&t0<bt){bt=t0;best={btn:b}}}
  for(const c of crys){if(c.hp<=0)continue;const q=sub(c.mid,p),t=q[0]*d[0]+q[1]*d[1]+q[2]*d[2];if(t<.05||t>bt)continue;if(dist(c.mid,add(p,mul(d,t)))<.32*c.s+.06){bt=t;best={cry:c}}}return best}
function act(i){inp.hand[i]=max(inp.hand[i],1);pulse[i]=.2;const a=aim();if(!a)return;if(a.btn)setTimeout(()=>state==='play'&&press(a.btn,i),90);else setTimeout(()=>hitCrystal(a.cry,i),90)}
const pulse=[0,0],heldB=[false,false];let pressT=0;function press(b,i){if(now-pressT<.35)return;pressT=now;haptic(i,.8,40);b.press()}

// ---------- every frame ----------
let last=0,acc=0;
function step(dt,fr){now+=dt;WATER.value=now;const h0=headWorld(P);
  if(xr){if(!xrInput(fr))return}else{for(const i of [0,1]){pulse[i]=max(0,pulse[i]-dt);inp.hand[i]=heldB[i]||pulse[i]>0?1:0}drive(dt)}
  {const g=sweep(L.world,h0,[0,-6,0],[{o:[0,0,0],r:.05}],.12);ground=g?g.pos[1]-.05:null}
  for(let i=0;i<2;i++)prevHand[i]=P.hands[i].last.slice();
  stepPlayer(P,hl,hands,dt);water(dt,prevHW);const H=headWorld(P);prevHW=H.slice();
  for(const e of P.events){tapT[e.hand]=tapT[e.hand]||0;if(now-tapT[e.hand]>.09){tapT[e.hand]=now;const sp=xr?e.speed:min(e.speed,2.2);tapSound(sp,e.box&&e.box.kind);haptic(e.hand,min(1,.12+sp*.15),min(60,20+sp*10))}if(e.box&&e.box.btn)press({press:e.box.btn},e.hand)}
  for(const c of crys){if(c.hp<=0)continue;if(c.wob>0){c.wob-=dt;place(c,c.s*(1+sin(c.wob*60)*.12*max(0,c.wob)*4))}for(let i=0;i<2;i++){const h=P.hands[i].last;if(dist(h,c.mid)<.17+.15*c.s&&prevHand[i]&&(dist(h,prevHand[i])/dt>1.3||P.hands[i].speed>1.8))hitCrystal(c,i)}}
  if(fuse&&fuse.m.visible){fuse.m.position.set(fuse.p[0],fuse.p[1]+sin(now*2)*.05,fuse.p[2]);fuse.m.rotation.set(.4,now*1.4,0);fuse.g.position.copy(fuse.m.position);fuse.g.quaternion.copy(cam.getWorldQuaternion(_q));if(dist(fuse.p,H)<.95||dist(fuse.p,P.hands[0].last)<.45||dist(fuse.p,P.hands[1].last)<.45){fuse.m.visible=fuse.g.visible=false;run.fuse=L.id;SFX.fuse();burst(fuse.p,0xffe07a,24);toast('Got the fuse!');hud(OBJ[L.id]());if(mon){mon.grace=min(mon.grace,2)}}}
  for(const f of L.tick)f(dt);if(L.id==='base')stepBase(dt,H);if(mon&&!busy)stepMon(dt,H);if(T)stepTag(dt,H);
  if(!busy){if(H[1]<L.kill)spawn();for(const d of L.doors)if(H[0]>d.a[0]&&H[0]<d.b[0]&&H[1]>d.a[1]&&H[1]<d.b[1]&&H[2]>d.a[2]&&H[2]<d.b[2]){go(d.to);break}}
  if(L.drip&&random()<dt*.35)tone(1400+random()*900,700,.12,.05);
}
const pose={head:new THREE.Vector3(),headQ:new THREE.Quaternion(),hands:[0,1].map(()=>({pos:new THREE.Vector3(),q:new THREE.Quaternion(),grip:0}))},yQ=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),mir={head:new THREE.Vector3(),headQ:new THREE.Quaternion(),hands:[0,1].map(()=>({pos:new THREE.Vector3(),q:new THREE.Quaternion(),grip:0}))};
function draw(dt){const H=headWorld(P);yQ.setFromAxisAngle(Y,P.yaw);pose.head.set(...H);pose.headQ.copy(yQ).multiply(hq);for(let i=0;i<2;i++){const h=pose.hands[i];h.pos.set(...P.hands[i].last);h.q.copy(yQ).multiply(hQ[i]);h.grip=grip[i]}
  if(xr){dolly.position.set(...P.P);dolly.rotation.y=P.yaw}else{dolly.position.set(0,0,0);dolly.rotation.y=0;camY=abs(H[1]-camY)>.8?H[1]:lerp(camY,H[1],1-exp(-(calm?12:26)*dt));if(state==='menu'){const a=.55+(calm?0:sin(now*.13)*.3),wide=innerWidth>760;cam.position.set(H[0]+sin(a+PI)*2.1,H[1]+.12,H[2]+cos(a+PI)*2.1);cam.lookAt(H[0]+(wide?.75:0),H[1]-(wide?.12:.75),H[2]+(wide?-.45:0));}
    else if(third){const cp=cos(look.pitch-.12),b=[sin(look.yaw)*cp,-sin(look.pitch-.12),cos(look.yaw)*cp],h=sweep(L.world,H,mul(b,2),[{o:[0,0,0],r:.12}],.1),l=h?dist(h.pos,H):2;cam.position.set(H[0]+b[0]*l,camY+.12+b[1]*l,H[2]+b[2]*l);cam.rotation.set(look.pitch-.12,look.yaw,0,'YXZ')}
    else{cam.position.set(H[0],camY,H[2]);cam.rotation.set(look.pitch,look.yaw,0,'YXZ')}}
  me.show(xr||state==='play'&&!third);me.root.visible=true;poseMonkey(me,pose,dt);
  if(twin){const on=H[0]<-9;twin.root.visible=on;if(on){const mx=L.mirror*2,fl=(a,b)=>{b.pos?0:0};mir.head.set(mx-pose.head.x,pose.head.y,pose.head.z);mir.headQ.set(pose.headQ.x,-pose.headQ.y,-pose.headQ.z,pose.headQ.w);for(let i=0;i<2;i++){const a=pose.hands[1-i],b=mir.hands[i];b.pos.set(mx-a.pos.x,a.pos.y,a.pos.z);b.q.set(a.q.x,-a.q.y,-a.q.z,a.q.w);b.grip=a.grip}poseMonkey(twin,mir,dt)}}
  if(ground!==null){myBlob.visible=true;myBlob.position.set(H[0],ground+.02,H[2]);myBlob.material.opacity=clamp(1.3-(H[1]-ground)*.4,.1,1)}else myBlob.visible=false;
  const g=L.glowAt(H[0],H[1],H[2]),m=max(...g,.001),lv=clamp(m,.34,1.15);hemi.color.setRGB(...g.map(v=>lerp(1,v/m,.55)));hemi.groundColor.copy(hemi.color).multiplyScalar(.45);hemi.intensity=lerp(hemi.intensity,2.5*lv,.1);sun.intensity=hemi.intensity*.45;sun.position.set(H[0]+.4,H[1]+1,H[2]+.5);sun.target.position.set(...H);
  const u=swim.under&&L.under;scene.fog.color.set(u?L.under[0]:L.fog[0]);scene.fog.near=u?L.under[1]:L.fog[1];scene.fog.far=u?L.under[2]:L.fog[2];scene.background.copy(scene.fog.color);
  wrist.visible=xr;if(xr){const h=pose.hands[0];wrist.position.set(-.075,.0,.1).applyQuaternion(h.q).add(h.pos);wrist.quaternion.copy(h.q).multiply(_q.setFromEuler(_e.set(0,-PI/2,-PI/2,'YXZ')))}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}toM.visible=xr&&toastT>0;stepParts(dt);
  fadeV+=clamp(fadeTo-fadeV,-dt*3.2,dt*3.2);$('fade').style.opacity=fadeV;fq.visible=xr&&fadeV>.01;fq.material.opacity=fadeV;
  if(!xr&&state==='play'){const a=aim();$('dot').className=a?'hot':''}}
const fq=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial({color:0x08080a,transparent:true,depthTest:false,fog:false}));fq.position.z=-.3;fq.renderOrder=30;fq.visible=false;cam.add(fq);
function frame(t,fr){const dt=min((t-last)/1000||0,1/30);last=t;if(!L)return;if(dt>0){if(state!=='pause')step(max(dt,1/240),fr);draw(dt)}R.render(scene,cam)}

// ---------- mouse, keys, touch ----------
const touchy=matchMedia('(pointer:coarse)').matches;let locked=false,noLock=false,drag=null;
const readKeys=()=>{const k=(...a)=>a.some(c=>keys.has(c))?1:0;inp.x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft');inp.y=k('KeyW','ArrowUp')-k('KeyS','ArrowDown');inp.run=!!k('ShiftLeft','ShiftRight');inp.jump=!!k('Space');heldB[0]=!!k('KeyQ')||mb[0];heldB[1]=!!k('KeyE')||mb[1]};const mb=[false,false];
addEventListener('keydown',e=>{if(state!=='play'||e.metaKey||e.ctrlKey)return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat)return;keys.add(e.code);if(e.code==='KeyQ')act(0);if(e.code==='KeyE')act(1);if(e.code==='KeyV')third=!third;if(e.code==='Escape'||e.code==='KeyP')pause();readKeys()});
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
function touchUp(e){if(js&&e.pointerId===js.id){js=null;inp.x=inp.y=0;inp.run=false;knob.style.transform=''}if(lk&&e.pointerId===lk.id){if(lk.m<8&&performance.now()-lk.t<260)act(1);lk=null}}
const hold=(id,f)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId)}catch(_){}f(true)});for(const k of ['pointerup','pointercancel'])b.addEventListener(k,e=>{e.stopPropagation();f(false)})};hold('bj',v=>inp.jump=v);hold('bg',v=>{heldB[1]=v;if(v)act(1)});
if(touchy){$('keys').hidden=true;$('keysT').hidden=false}
function play(){audio();state='play';$('menu').hidden=true;$('hud').hidden=false;$('tc').hidden=!touchy;canvas.focus();if(!started){started=true;spawn();toast('Go through a door',3)}hud(OBJ[L.id]());lock()}
let started=false;function pause(){if(state!=='play'||xr)return;state='pause';keys.clear();mb[0]=mb[1]=false;readKeys();inp.x=inp.y=0;$('play').textContent='Keep playing';$('menu').hidden=false;if(document.pointerLockElement)document.exitPointerLock();$('play').focus()}
$('play').onclick=play;$('pause').onclick=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('snd').checked=S.sound;$('snd').onchange=e=>{S.sound=e.target.checked;if(out)out.gain.value=S.sound?.9:0;save()};$('sens').value=S.sens;$('sens').oninput=e=>{S.sens=+e.target.value;save()};
// headset
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(!ok)return;$('vr').hidden=false;$('vr').className='main';$('play').className='';$('play').textContent='Play on screen';$('vrnote').textContent='Push off floors and walls with your hands. Right stick turns you, X takes you back to the base.'}).catch(()=>{});
$('vr').onclick=async()=>{audio();try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});R.xr.setReferenceSpaceType('local-floor');await R.xr.setSession(s);xr=true;started=true;state='play';third=false;$('menu').hidden=true;$('hud').hidden=true;let n=0;const w=()=>{if(++n<12&&hq.lengthSq()===1&&hl[1]===1.6)return setTimeout(w,60);spawn();hud(OBJ[L.id]());toast('Go through a door',4)};setTimeout(w,200);
  s.addEventListener('end',()=>{xr=false;pads=[null,null];cam.position.set(0,0,0);state='play';spawn({p:headWorld(P),yaw:look.yaw});pause();size()})}catch(e){$('vrnote').textContent='The headset said no to VR. Allow VR for this page and try again.'}};

// ---------- start ----------
try{await Promise.race([Promise.all([document.fonts.load('20px Silkscreen'),document.fonts.load('20px Rubik')]),wait(2500)])}catch(e){}
build('base');spawn();hud(OBJ.base());$('fade').textContent='';$('menu').hidden=false;fadeTo=0;R.setAnimationLoop(frame);
window.DM={scene,cam,xr(v){xr=v},get s(){return {state,L,P,look,inp,run,S,D,mon,T,crys,fuse,swim,ground,busy,npcs,heldB}},go,spawn,play,act,aim,R,step,draw,turn,hitCrystal,view(k){third=k}};
