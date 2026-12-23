// The game: input (headset, mouse and keys, touch), the rules of each place, the monster, tag, the hat shop and sound.
// Everything moves through the same arm engine in locomotion.js. On a screen, the game swings the two hands for you.
import * as THREE from 'three';
import {add,sub,mul,len,rotY,sweep,overlap,createPlayer,resetPlayer,turnPlayer,stepPlayer,headWorld} from './locomotion.js';
import {makeMonkey,poseMonkey,gait,HATS,HAND_TILT,makeGrinner,fingerTip,mergeColored} from './models.js';
import {LEVELS,WATER,FLASH,sign,fuseMesh,PIXEL} from './levels.js';
const $=id=>document.getElementById(id),{min,max,abs,hypot,sin,cos,PI,random,exp,floor}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),v3=a=>new THREE.Vector3(...a),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- save ----------
const FEELS={mine:{name:'My feel',p:{maxJumpSpeed:0,jumpMultiplier:1.3,bodyDrop:.25,grip:0}},gtag:{name:'Gorilla Tag feel',p:{maxJumpSpeed:6.5,jumpMultiplier:1.1,bodyDrop:.55,grip:0}}};
const S={gems:0,fuses:{backrooms:false,pools:false,mines:false,school:false},slots:{vend:false,garage:false},card:false,open:false,pick:0,pack:false,tablet:false,lvl:1,xp:0,splash:0,map:'backrooms',role:'monster',rv:1,day:'',quests:[],fur:0x4a9c1e,hat:'',owned:['party'],feel:'mine',sound:true,sens:1};
try{const j=JSON.parse(localStorage.getItem('deep-monke')||'{}');if(!j.rv)delete j.role;Object.assign(S,j)}catch(e){}   // older saves had the side picked by a button that could skip past your choice
const save=()=>{try{localStorage.setItem('deep-monke',JSON.stringify(S))}catch(e){}};
const NAMES={base:'The lobby',plant:'The base',backrooms:'The Backrooms',pools:'The Pools',splash:"Don't Splash",mines:'The caves',school:'The school'};
const PICKS=[null,{name:'Wooden pickaxe',cost:40,hits:4,col:0x9a6a3a},{name:'Metal pickaxe',cost:400,hits:2,col:0xaab4c0},{name:'Obsidian pickaxe',cost:800,hits:1,col:0x4a2a6a}],PACK=180,TABLET=60,cap=()=>S.pack?20:6;
// three quests a day
const QUESTS={sell:['Sell 10 things',10,150],ore:['Break 8 crystals',8,200],hunt:['Play Be the Monster',1,150],splash:["Clear 2 Don't Splash rounds",2,150],tag:['Win a round of tag',1,150],gold:['Sell 3 gold bars',3,200]};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
function daily(){if(S.day===today()&&S.quests.length===3)return;S.day=today();const k=Object.keys(QUESTS);let n=0;for(const c of S.day)n=(n*31+c.charCodeAt(0))%9973;S.quests=[0,1,2].map(()=>{const id=k.splice(n%k.length,1)[0];n=(n*7+3)%9973;return {id,n:0,done:false}})}
function quest(id,n=1){daily();for(const q of S.quests)if(q.id===id&&!q.done&&q.n<QUESTS[id][1]){q.n=min(QUESTS[id][1],q.n+n);if(q.n===QUESTS[id][1])setTimeout(()=>toast('Quest ready to claim in the lobby',2.4),1500)}save()}
function addXP(n){S.xp+=n;let up=false;while(S.xp>=S.lvl*100){S.xp-=S.lvl*100;S.lvl++;up=true}save();hud();if(up){SFX.win();setTimeout(()=>toast(`Level ${S.lvl}!`+(S.lvl===3?' Cyanite and emerald are open':S.lvl===6?' The ruby hall is open':''),3),700)}}
daily();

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
  near:()=>{tone(196,165,.5,.1);tone(147,131,.7,.08,'sine',.12)},lost:()=>{tone(330,247,.35,.12);tone(247,165,.6,.12,'sine',.22)},thud:g=>{tone(70,34,.16,.8*g);hiss(180,1,.12,.5*g)},ook:p=>{tone(300*p,520*p,.09,.16,'triangle');tone(330*p,600*p,.1,.16,'triangle',.13)}};
function ambience(){if(hum){try{hum.forEach(n=>n.stop())}catch(e){}hum=null}if(!AC||!L)return;const A={base:[58,.022,180,.03],backrooms:[120,.03,400,.022],pools:[90,.012,700,.045],splash:[90,.012,700,.045],plant:[44,.04,140,.07],mines:[44,.04,140,.07],school:[60,.012,240,.025]}[L.id],n=[];for(const [f,g] of [[A[0],A[1]],[A[0]*2.01,A[1]*.5]]){const o=AC.createOscillator(),a=AC.createGain();o.type=L.id==='backrooms'?'sawtooth':'sine';a.gain.value=g*(L.id==='backrooms'?.3:1);o.frequency.value=f;o.connect(a).connect(out);o.start();n.push(o)}const s=AC.createBufferSource(),b=AC.createBiquadFilter(),a=AC.createGain();s.buffer=noise;s.loop=true;b.type='lowpass';b.frequency.value=A[2];a.gain.value=A[3];s.connect(b).connect(a).connect(out);s.start();n.push(s);hum=n}

// ---------- messages, on the page and in the headset ----------
const hudC=document.createElement('canvas');hudC.width=512;hudC.height=256;const hudT=new THREE.CanvasTexture(hudC);hudT.colorSpace=THREE.SRGBColorSpace;const wrist=new THREE.Mesh(new THREE.PlaneGeometry(.17,.085),new THREE.MeshBasicMaterial({map:hudT,fog:false,side:THREE.DoubleSide}));wrist.visible=false;scene.add(wrist);
const toC=document.createElement('canvas');toC.width=1024;toC.height=160;const toT=new THREE.CanvasTexture(toC);toT.colorSpace=THREE.SRGBColorSpace;const toM=new THREE.Mesh(new THREE.PlaneGeometry(.86,.134),new THREE.MeshBasicMaterial({map:toT,fog:false,depthTest:false,transparent:true}));toM.position.set(0,.13,-1);toM.renderOrder=20;toM.visible=false;cam.add(toM);
let toastT=0,obj='';
function toast(t,s=2.6){toastT=s;$('toast').textContent=t;$('toast').classList.add('on');const g=toC.getContext('2d');g.fillStyle='#141416';g.fillRect(0,0,1024,160);g.fillStyle='#f4f3ee';g.fillRect(10,10,1004,140);g.fillStyle='#141416';g.textAlign='center';g.textBaseline='middle';g.font=`44px ${PIXEL}`;g.fillText(t,512,80,970);toT.needsUpdate=true}
function hud(o=obj){obj=o;const g=hudC.getContext('2d'),tot=S.gems;$('gem').textContent=S.gems;$('bag').textContent=`Bag ${run.n}/${cap()}`+(run.gems?`, worth ${run.gems}`:'');$('lvl').textContent=`Level ${S.lvl}`;$('noise').hidden=!mon;$('fuses').hidden=!L||L.id!=='plant';$('bag').hidden=!!HN||!!SP;$('obj').textContent=o;const ks=Object.keys(S.slots);[...$('fuses').children].forEach((e,i)=>e.className=S.slots[ks[i]]?'on':run.fuse[ks[i]]?'car':'');
  g.fillStyle='#141416';g.fillRect(0,0,512,256);g.fillStyle='#f4f3ee';g.fillRect(8,8,496,240);g.fillStyle='#141416';g.textBaseline='middle';g.textAlign='left';g.font=`52px ${PIXEL}`;g.fillText(`${tot} bolts`,28,48);g.font=`26px ${PIXEL}`;g.fillText(`BAG ${run.n}/${cap()}  LV ${S.lvl}`,28,92);ks.forEach((k,i)=>{g.fillStyle=S.slots[k]?'#d99a22':run.fuse[k]?'#d9361a':'#c4c3bd';g.fillRect(430+i*26,26,16,44)});g.fillStyle='#141416';g.font='30px Rubik,sans-serif';let y=134,l='';for(const w of o.split(' ')){if(g.measureText(l+w).width>450){g.fillText(l,28,y);y+=38;l=''}l+=w+' '}g.fillText(l,28,y);hudT.needsUpdate=true}

// ---------- the player ----------
const HL=[0,1.6,0];   // on a screen, the "headset" sits still and the arms do the work
let L=null,P=null,state='menu',xr=false,third=false,now=0,run={gems:0,n:0,gold:0,fuse:{}},loud=0,torchOn=true,fadeV=1,fadeTo=0,busy=false;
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
  let mode=wall?'climb':wet&&D.climb<=0?'swim':'run';if(D.mode==='jump'&&D.jt>0)mode='jump';else if((inp.jump||hop)&&mode==='run'&&near&&D.ready<=0){mode='jump';D.stuck=0;D.jt=.34;D.push=0;D.aim=SP&&mv?hopTo(H,dir):null}
  if(mode!==D.mode){D.mode=mode;D.ph=['swing','swing'];if(mode==='climb')D.act=random()<.5?0:1}
  if(!(P.hands[0].was||P.hands[1].was)){D.v[0]=P.vel[0];D.v[1]=P.vel[1];D.v[2]=P.vel[2]}
  if(D.aim&&D.ready>0&&!P.hands[0].was&&!P.hands[1].was)D.fly=D.aim[2];else if(P.hands[0].was||P.hands[1].was)D.fly=null;
  if(D.fly&&SP){const v=P.vel[1],t=(v+Math.sqrt(max(0,v*v+19.6*(H[1]-1.05))))/9.8;if(t>.12){P.vel[0]=(D.fly.x-H[0])/t;P.vel[2]=(D.fly.z-H[2])/t}}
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
  if(mode==='jump'){if(hold[0]||hold[1]){D.push+=dt;want[1]=4.5;want[0]=mv?dir[0]*max(sp,3):0;want[2]=mv?dir[2]*max(sp,3):0;if(D.aim){want[0]=D.aim[0];want[2]=D.aim[1]}if(D.push>=.13){hold=[false,false];D.jt=.12;D.ready=.3;for(const i of [0,1])goal[i]=add(side(i,.3),add(mul(dir,.25),[0,-.1,0]))}}}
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
// a screen has no arms to judge a leap with, so on the platforms a jump aims at the one you are heading for
const HOP=1.5;function hopTo(H,dir){let b=null,bs=.72;for(const p of L.plats){if(!p.on)continue;const x=p.x-H[0],z=p.z-H[2],l=hypot(x,z);if(l<1.5||l>4.7)continue;const s=(x*dir[0]+z*dir[2])/l-l*.03;if(s>bs){bs=s;b=[x/HOP,z/HOP,p]}}return b}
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
  for(const s of R.xr.getSession().inputSources){const i=s.handedness==='left'?0:s.handedness==='right'?1:-1;if(i<0||!s.gripSpace)continue;const g=fr.getPose(s.gripSpace,rs);if(!g)continue;const a=g.transform.position,q=g.transform.orientation;hQ[i].set(q.x,q.y,q.z,q.w);_t.set(0,0,-.035).applyQuaternion(hQ[i]);hands[i]=[a.x+_t.x,a.y+_t.y,a.z+_t.z];hQ[i].multiply(HAND_TILT).multiply(ROLL[i]);if(s.hand)readHand(i,s.hand,fr,rs);else track[i]=null;const pad=s.gamepad;pads[i]=pad||null;if(pad){grip[i]=max(pad.buttons[1]?pad.buttons[1].value:0,pad.buttons[0]?pad.buttons[0].value:0);if(i===1){tx=pad.axes[2]||0;const b=!!(pad.buttons[5]&&pad.buttons[5].pressed);if(b&&!lightHeld)torch();lightHeld=b}if(i===0&&pad.buttons[4]&&pad.buttons[4].pressed&&!busy&&L.id!=='base'&&!leaveHeld){leaveHeld=true;go('base')}if(i===0&&!(pad.buttons[4]&&pad.buttons[4].pressed))leaveHeld=false}}
  if(abs(tx)>.6&&snap){snap=false;turnPlayer(P,tx>0?-45:45,hands)}else if(abs(tx)<.3)snap=true;return true}
let leaveHeld=false;const ROLL=[0,0].map(()=>new THREE.Quaternion());

// ---------- places ----------
let stuff=[],fuses=[],card=null,loot=[],mon=null,npcs=[],T=null,HN=null,SP=null,crys=[],twin=null,glowP=null,boards=[],av=me;
const own=o=>{scene.add(o);stuff.push(o);return o};
const FURS=[0x4a9c1e,0x2f6fe0,0xe0421a,0xe5b321,0xc42a90,0x7a3fd0,0x18a08c,0x2b2b30];
function clear(){for(const o of stuff){scene.remove(o);o.traverse&&o.traverse(m=>{if(m.isInstancedMesh)m.dispose()})}stuff=[];fuses=[];card=null;loot=[];mon=null;npcs=[];T=null;HN=null;SP=null;crys=[];boards=[];av=me;twin=null;if(L)L.G.traverse(m=>{if(m.isMesh){m.geometry.dispose();const t=m.material.map;if(t&&t.isCanvasTexture&&!t.userData.m)t.dispose();m.material.dispose()}})}
function build(id,o={}){clear();L=LEVELS[id](S);if(id==='base')furnish();if(id==='plant')shop();L.finish();own(L.G);scene.background=new THREE.Color(L.sky);scene.fog=new THREE.Fog(L.fog[0],L.fog[1],L.fog[2]);swim.sub=0;D.sdir=null;D.mode='';loud=0;
  const back={backrooms:'plant',mines:'plant',pools:'splash'}[id];if(back&&!o.hunt)for(const d of L.doors)if(d.to==='base')d.to=back;
  for(const g of L.gates||[])if(o.hunt||S.lvl>=g.lv){g.G.visible=false;g.b.c[1]=-99}
  if(id==='plant'){for(const k in L.slots)slotShow(k);if(S.slots.vend&&S.slots.garage)openDoor(L.cave);if(S.open)openVault();for(const k in L.fusesAt)if(!S.slots[k]&&!run.fuse[k]){const m=own(fuseMesh());m.scale.setScalar(1.5);fuses.push({k,p:L.fusesAt[k],m,g:halo(0xffd98a)})}
    if(!S.card){const m=own(new THREE.Mesh(new THREE.BoxGeometry(.2,.014,.13),new THREE.MeshLambertMaterial({color:0xffc52a,emissive:0x7a5200})));card={p:L.cardAt,m,g:halo(0xffc52a)};m.position.set(...card.p);card.g.position.set(card.p[0],card.p[1]+.05,card.p[2]);card.g.scale.setScalar(.6)}}
  if(!o.hunt){scatter();if(L.monster)addMon();if(L.tag)tagSetup();if(id==='splash')splashSetup()}
  if(L.crystals)crystals();if(id==='base')baseLife();if(o.hunt)huntSetup();ambience()}
function addMon(){const N=L.nav(),F=L.field([N.near(L.spawn.p[0],L.spawn.p[2])]),far=[],need=max(...F)*.45;for(let k=0;k<N.Y.length;k+=3)if(F[k]>need&&dist(N.pos(k),L.spawn.p)>13)far.push(k);const M=makeGrinner();own(M.root);mon={M,k:far[random()*far.length|0],st:{speed:0,yaw:0},mode:'roam',D:null,t:0,see:0,grace:6,step:0,b:blob(.8)};stuff.push(mon.b);const p=N.pos(mon.k);Object.assign(mon.st,{x:p[0],y:p[1],z:p[2]});gait(M,mon.st,.01)}
const halo=c=>own(new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.5),new THREE.MeshBasicMaterial({map:glowTex(),color:c,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})));
const openDoor=d=>{d.m.visible=false;d.b.c[1]=-99};
function openVault(){openDoor(L.vault);L.readL.material.color.set(0x3dff8a)}
function slotShow(k){const q=L.slots[k],on=S.slots[k];q.m.visible=on;q.d.material.color.set(on?0x3dff8a:0xff3b30)}
let gTex=null;const glowTex=()=>gTex||(gTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,.7)');q.addColorStop(.35,'rgba(255,255,255,.2)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.userData.m=1;return t})());
const OBJ={base:()=>S.lvl<2&&!S.gems?'Go through the door marked The base.':'Spend bolts on hats and levels, or pick a door.',
  plant:()=>run.n>=cap()?'Bag full. Take it to the recycler.':!S.pick?run.gems+S.gems>=PICKS[1].cost?S.gems>=PICKS[1].cost?'Buy a wooden pickaxe from the board by the recycler.':'Sell your loot at the recycler.':'Grab loot and sell it at the recycler. Walk to stay quiet.':!S.slots.vend||!S.slots.garage?run.fuse.vend||run.fuse.garage?'Put the fuse in the box by the caves door, in the locker room.':S.slots.garage||!S.slots.vend?'Find two fuses: one on the snack machine, one on a garage roof.':'One more fuse. Try the garage roofs.':!S.open?S.card?'Use the keycard at the end of the red hall.':'The caves are open. A keycard is on a desk in the office.':'Loot, mine and sell. Stay quiet.',
  backrooms:()=>'Gold is up on the ledge in the tall hall. Walk softly.',pools:()=>'Swim, climb and slide. There is gold up high.',mines:()=>S.pick?S.lvl<3?'Mine crystals and carry them to the recycler. Level 3 opens the side halls.':S.lvl<6?'Cyanite and emerald pay well. Level 6 opens the ruby hall.':'Rubies are at the bottom. Bring them back alive.':'You need a pickaxe. Buy one at the recycler.',
  splash:()=>'Cross the platforms. They sink once you stand on them.',school:()=>'Go to the gym and slap the green button to play tag.'};
async function go(to,o={}){if(busy)return;const hunt=to==='hunt',id=hunt?S.map:to;busy=true;fadeTo=1;SFX.door();$('fade').textContent=hunt?'Be the Monster':NAMES[id];await wait(380);const from=HN?'hunt':L&&L.id;
  if(o.lost){run={gems:0,n:0,gold:0,fuse:{}}}
  await wait(30);build(id,{hunt});let at=null;if(id==='base'&&from)at={plant:{p:[-7,.9,-7.6],yaw:PI},backrooms:{p:[-7,.9,-7.6],yaw:PI},mines:{p:[-7,.9,-7.6],yaw:PI},hunt:{p:[7,.9,-7.6],yaw:PI},splash:{p:[-12.6,.9,-3],yaw:-PI/2},pools:{p:[-12.6,.9,-3],yaw:-PI/2},school:{p:[12.6,.9,-3],yaw:PI/2}}[from];
  if(id==='plant')at={backrooms:{p:[0,.9,-24.8],yaw:PI},mines:{p:[-11,.9,-14.4],yaw:PI}}[from];if(HN)at=HN.at;
  spawn(at);hud(HN?undefined:OBJ[id]());save();fadeTo=0;await wait(120);busy=false;if(o.lost)toast(o.msg||'It heard you. Your loot is gone.',3);else if(HN)toast(HN.me?'You are the monster':'Hide!',2.6);else if(id!=='base')toast(NAMES[id])}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// ----- the base: hats, colours, arm feel, friends, mirror -----
const btn=(x,y,z,ax,lab,press,w=.7,col='#f4f3ee')=>{const s=sign([{t:lab,s:.15,c:'#141416'}],w,.28,{bg:col,border:'#141416',k:260,bright:1});s.position.set(x,y,z);s.rotation.y=ax==='x'?PI/2:ax==='z+'?0:PI;if(ax==='x-')s.rotation.y=-PI/2;own(s);L.button(x,y,z,w,.28,ax[0],press,{label:lab});return s};
function furnish(){lobbyBoards();
  const ids=Object.keys(HATS);L.box(-6.6,6.6,0,.12,8.5,9.9,'dark');ids.forEach((k,i)=>{const x=5.4-i*1.8,H=HATS[k];L.drum(x,9.15,.36,.12,.95,0xe9e9ec,{seg:18});const g=own(new THREE.Group());g.position.set(x,1.1,9.15);const h=H.make();h.scale.setScalar(1.5);g.add(h);L.tick.push(dt=>g.rotation.y+=dt*.6);
      const lab=()=>S.hat===k?'ON':S.owned.includes(k)?'WEAR':H.cost+' BOLTS';const b=btn(x,.62,8.72,'z',lab(),()=>{if(S.hat===k){S.hat=''}else if(S.owned.includes(k))S.hat=k;else if(S.gems>=H.cost){S.gems-=H.cost;S.owned.push(k);S.hat=k;SFX.fuse();burst([x,1.3,9],[0xffd84a,0x35d7cf,0xe0421a],20)}else{SFX.no();toast(`${H.name}: you need ${H.cost-S.gems} more bolts`);return}me.setHat(S.hat);if(twin)twin.setHat(S.hat);SFX.press();save();hud();L.hatL.forEach(f=>f())},1.05);
      (L.hatL=L.hatL||[]).push(()=>b.userData.draw([{t:lab(),s:.15,c:'#141416'}]))});
  L.light([0,3,7.9],7,[1,.96,.88],{sh:false,R:8});const t=sign([{t:'HATS',s:.3,c:'#141416'}],1.7,.44,{bg:'#f4f3ee',border:'#141416',bright:1});t.position.set(0,2.6,9.97);t.rotation.y=PI;own(t);
  const c=sign([{t:'FUR',s:.24,c:'#141416'}],1,.36,{bg:'#f4f3ee',border:'#141416',bright:1});c.position.set(-14.97,2.45,.8);c.rotation.y=PI/2;own(c);L.box(-15,-14.93,.75,2.15,-.75,2.35,'dark',{ghost:1});
  FURS.forEach((f,i)=>{const z=1.94-(i%4)*.76,y=1.78-(i>>2)*.66;L.box(-14.95,-14.84,y-.26,y+.26,z-.3,z+.3,'plain',{ghost:1,glow:.95,c:f});L.button(-14.87,y,z,.6,.52,'x',()=>{S.fur=f;me.setFur(f);twin&&twin.setFur(f);SFX.press();burst([-14.6,y,z],f,10);save()},{label:'fur'})});
  const q=sign([{t:'ARM FEEL',s:.2,c:'#141416'}],1.7,.36,{bg:'#f4f3ee',border:'#141416',bright:1});q.position.set(14.97,2.2,-.45);q.rotation.y=-PI/2;own(q);const fb={};for(const [k,y] of [['mine',1.65],['gtag',1.2]])fb[k]=btn(14.9,y,-.45,'x-',FEELS[k].name,()=>{S.feel=k;Object.assign(P.prm,feel());SFX.press();save();up();toast(FEELS[k].name)},1.6);const up=()=>{for(const k in fb)fb[k].userData.draw([{t:FEELS[k].name,s:.13,c:S.feel===k?'#d9361a':'#141416'}])};up()}
function baseLife(){twin=makeMonkey({fur:S.fur});twin.setHat(S.hat);own(twin.root);for(const [x,z,yaw,fur,hat] of [[-5.4,4.6,.6,0xe0421a,'beanie'],[5.6,3.4,-.8,0x2f6fe0,'straw'],[9.4,-5.6,2.2,0xe5b321,'']]){const M=makeMonkey({fur});M.setHat(hat);own(M.root);const b=blob(.4);stuff.push(b);npcs.push({M,b,st:{x,y:0,z,yaw,speed:0,t:random()*9},home:[x,z],goal:[x,z],wait:2+random()*5,hi:0})}}
function stepBase(dt,H){for(const n of npcs){const s=n.st,d=hypot(H[0]-s.x,H[2]-s.z);n.wait-=dt;n.cool=(n.cool??random()*4)-dt;n.hi=max(0,n.hi-dt);if(d<3&&n.cool<0){n.cool=75+random()*60;n.hi=1.5;SFX.ook(.8+random()*.5)}s.wave=n.hi>.2;const to=Math.atan2(-(H[0]-s.x),-(H[2]-s.z));s.look=n.hi>0?to:undefined;
    if(n.hi>0||d<1.1){s.speed=lerp(s.speed,0,min(1,dt*8));if(n.hi>0)s.yaw+=clamp(angle(to-s.yaw)*min(1,dt*3),-4.5*dt,4.5*dt)}
    else{const gx=n.goal[0]-s.x,gz=n.goal[1]-s.z,gd=hypot(gx,gz);if(gd<.3||n.stuck>1){s.speed=lerp(s.speed,0,.15);n.stuck=0;if(n.wait<0){n.wait=3+random()*6;n.goal=[n.home[0]+(random()-.5)*4,n.home[1]+(random()-.5)*3]}}else if(n.wait<3||s.speed>.2){s.speed=lerp(s.speed,1.6,.08);const y=Math.atan2(-gx,-gz);s.yaw+=clamp(angle(y-s.yaw)*min(1,dt*6),-4.5*dt,4.5*dt);const nx=s.x-sin(s.yaw)*s.speed*dt,nz=s.z-cos(s.yaw)*s.speed*dt;if(!overlap(L.world,[nx,.6,nz],.32)){s.x=nx;s.z=nz}else n.stuck=(n.stuck||0)+dt*4}}
    gait(n.M,s,dt);n.b.position.set(s.x,.015,s.z)}}
function lobbyBoards(){const B=(x,y,w,h,lines,c)=>{const m=sign(lines(),w,h,{border:c,k:190,bright:1});m.position.set(x,y,-9.97);own(m);const f=()=>m.userData.draw(lines());boards.push(f);return f},all=()=>{boards.forEach(f=>f());hud()};
  B(-2.7,2.35,3.6,1.5,()=>[{t:'DAILY QUESTS',s:.22,c:'#ffd23a'},...S.quests.map(q=>({t:QUESTS[q.id][0].toUpperCase()+(q.done?'  DONE':`  ${q.n}/${QUESTS[q.id][1]}`),s:.14,c:q.done?'#7a7d85':q.n>=QUESTS[q.id][1]?'#3dff8a':'#ffffff'})),{t:'CLAIM XP BELOW',s:.1,c:'#9aa0aa'}],'#f0c21c');
  S.quests.forEach((q,i)=>btn(-3.8+i*1.1,1.3,-9.94,'z+','CLAIM '+(i+1),()=>{const Q=QUESTS[q.id];if(q.done||q.n<Q[1]){SFX.no();toast(q.done?'Already claimed':`${Q[0]}: ${q.n} of ${Q[1]}`);return}q.done=true;SFX.fuse();toast(`+${Q[2]} XP`);addXP(Q[2]);all()},1));
  B(1.7,2.35,3.2,1.5,()=>[{t:'LEVEL '+S.lvl,s:.34,c:'#3dff8a'},{t:`${S.xp}/${S.lvl*100} XP`,s:.16},{t:'3: CYANITE AND EMERALD',s:.12,c:S.lvl>=3?'#7a7d85':'#ffffff'},{t:'6: THE RUBY HALL',s:.12,c:S.lvl>=6?'#7a7d85':'#ffffff'}],'#3dff8a');
  btn(1.7,1.3,-9.94,'z+','BUY XP WITH BOLTS',()=>{const n=min(S.gems,S.lvl*100-S.xp);if(n<=0){SFX.no();toast('You have no bolts');return}S.gems-=n;SFX.press();toast(`+${n} XP`);addXP(n);all()},2.6);
  const maps=[['backrooms','BACKROOMS'],['mines','CAVES'],['school','SCHOOL'],['plant','BASE']],RN={monster:'MONSTER',gilla:'MONKE',random:'RANDOM'},pick=()=>{const u=[];return {add(k,cur,b,t){u.push(()=>{const on=cur()===k;b.userData.draw([{t:(on?'> ':'')+t,s:.14,c:on?'#ff3b30':'#141416'}])})},up(){u.forEach(f=>f())}}},ch=pick();
  B(11.9,1.86,4.2,1.1,()=>[{t:'BE THE MONSTER',s:.24,c:'#ff6a5c'},{t:`YOU: ${RN[S.role]}   MAP: ${maps.find(m=>m[0]===S.map)[1]}`,s:.16},{t:'PICK, THEN PRESS START',s:.12,c:'#9aa0aa'}],'#ff3b30');
  maps.forEach(([k,n],i)=>ch.add(k,()=>S.map,btn(10.13+i*1.18,1.1,-9.94,'z+',n,()=>{S.map=k;SFX.press();save();all();ch.up()},1.12),n));
  ['monster','gilla','random'].forEach((k,i)=>ch.add(k,()=>S.role,btn(10.17+i*1.3,.74,-9.94,'z+',RN[k],()=>{S.role=k;SFX.press();save();all();ch.up();toast(k==='random'?'Random side':`You will be the ${RN[k].toLowerCase()}`)},1.2),RN[k]));ch.up();
  btn(14.12,.74,-9.94,'z+','START',()=>go('hunt'),1,'#ff6a5c');
  L.light([-.5,3.6,-8.4],6,[1,.96,.88],{sh:false,R:8});L.light([11.9,3.6,-8.6],5,[1,.7,.62],{sh:false,R:7})}

// ----- the base: loot, the recycler and what bolts buy -----
const LOOT={gold:[25,'gold bar',()=>{const g=new THREE.CylinderGeometry(.075,.11,.3,4,1);g.rotateY(PI/4);g.scale(1,1,.62);g.rotateZ(PI/2);return [[g,0xffc02a]]}],radio:[14,'radio',()=>{const a=new THREE.BoxGeometry(.3,.2,.12),b=new THREE.CylinderGeometry(.06,.06,.13,14),c=new THREE.CylinderGeometry(.006,.006,.2,5);b.rotateX(PI/2);b.translate(-.07,0,0);c.translate(.12,.2,0);return [[a,0x9a3a2a],[b,0x22242a],[c,0xc0c4cc]]}],gear:[10,'gear',()=>{const q=[[new THREE.CylinderGeometry(.1,.1,.05,16),0x9aa4b0],[new THREE.CylinderGeometry(.035,.035,.056,10),0x22242a]];for(let k=0;k<8;k++){const t=new THREE.BoxGeometry(.05,.05,.045);t.translate(.115,0,0);t.rotateY(k*PI/4);q.push([t,0x9aa4b0])}return q}],can:[6,'can',()=>[[new THREE.CylinderGeometry(.055,.055,.17,14),0x3a8f5a],[new THREE.CylinderGeometry(.05,.05,.176,14),0xc8ccd4]]]},KINDS=['gold','radio','gear','can','gear','can','radio'];
function scatter(){const at=(p,k)=>{const m=own(new THREE.Mesh(mergeColored(LOOT[k][2]()),new THREE.MeshLambertMaterial({vertexColors:true,emissive:k==='gold'?0x6a4200:0x2a2c30})));m.position.set(...p);m.rotation.y=random()*6;const g=halo(k==='gold'?0xffc02a:0xbfe0ff);g.scale.setScalar(.55);g.material.opacity=k==='gold'?.7:.3;g.position.set(p[0],p[1]+.04,p[2]);loot.push({k,p,m,g})};
  const q=(L.loot||[]).slice();for(let n=0;n<(L.lootN||0)&&q.length;n++)at(q.splice(random()*q.length|0,1)[0],KINDS[random()*KINDS.length|0]);for(const p of L.gold||[])at(p,'gold')}
function gain(v,n=1,gold=0){if(run.n+n>cap()){if(now-(run.full||-9)>2){run.full=now;SFX.no();toast(S.pack?'Backpack full. Sell it at the recycler.':'Your hands are full. Sell it, or buy a backpack.',2.6)}return false}run.gems+=v;run.n+=n;run.gold+=gold;SFX.gem();hud(HN?obj:OBJ[L.id]());return true}
function sell(){const v=run.gems,n=run.n;if(!n)return;quest('sell',n);if(run.gold)quest('gold',run.gold);run.gems=run.n=run.gold=0;S.gems+=v;loud=max(loud,.7);SFX.crack();SFX.fuse();const c=[L.rec[0],1.9,L.rec[1]];burst(c,[0xffc02a,0xc8ccd4,0x3dff8a],26,2);for(let k=1;k<4;k++)setTimeout(()=>{hiss(900+k*300,3,.12,.3);burst(c,0xc8ccd4,8,1.6)},k*140);toast(`+${v} bolts`,2);L.recSign.userData.draw([{t:'+'+v,s:.2,c:'#ffd23a'}]);save();hud(OBJ[L.id]());boards.forEach(f=>f())}
function shop(){const items=[...[1,2,3].map(k=>({n:PICKS[k].name.toUpperCase(),c:PICKS[k].cost,own:()=>S.pick>=k,get:()=>{S.pick=k;holdPick()}})),{n:'BACKPACK, HOLDS 20',c:PACK,own:()=>S.pack,get:()=>S.pack=true},{n:'TABLET, SHOWS A MAP',c:TABLET,own:()=>S.tablet,get:()=>{S.tablet=true}}];
  const h=sign([{t:'SPEND BOLTS',s:.24,c:'#ffd23a'}],3.2,.42,{border:'#f0c21c',bright:1});h.position.set(-7.97,2.75,5);h.rotation.y=PI/2;own(h);
  items.forEach((it,i)=>{const lab=()=>it.own()?it.n.split(',')[0]+': YOURS':`${it.n}: ${it.c}`;const b=btn(-7.94,2.32-i*.37,5,'x',lab(),()=>{if(it.own()){SFX.no();toast('You have that already');return}if(S.gems<it.c){SFX.no();toast(`You need ${it.c-S.gems} more bolts`);return}S.gems-=it.c;it.get();SFX.fuse();burst([-7.6,2.3-i*.37,5],[0xffd84a,0xffffff],18);save();boards.forEach(f=>f());hud(OBJ.plant());toast(it.n.split(',')[0][0]+it.n.split(',')[0].slice(1).toLowerCase()+' is yours')},3.2);boards.push(()=>b.userData.draw([{t:lab(),s:.15,c:it.own()?'#2f7a46':S.gems>=it.c?'#d9361a':'#55555a'}]))});boards.forEach(f=>f());L.light([-6.4,2.8,5],3.4,[1,.95,.85],{sh:false,R:5})}
// the pickaxe in your right hand
const pickG=new THREE.Group();scene.add(pickG);
function holdPick(){pickG.clear();if(!S.pick)return;const h=new THREE.CylinderGeometry(.016,.019,.62,8),q=[[h,0x7a5230]];for(const s of [-1,1]){const c=new THREE.ConeGeometry(.034,.26,5);c.rotateZ(-s*PI/2-s*.16);c.translate(s*.15,.275,0);q.push([c,PICKS[S.pick].col])}const b=new THREE.BoxGeometry(.09,.075,.07);b.translate(0,.29,0);q.push([b,PICKS[S.pick].col]);const m=new THREE.Mesh(mergeColored(q),new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x15161a}));m.position.y=.14;const g=new THREE.Group();g.add(m);g.rotation.set(-1.0,0,-.1);pickG.add(g)}
holdPick();
const pickOn=()=>S.pick>0&&(L.id==='mines'&&!HN);
const touchAt=(p,H,a=1,b=.45)=>dist(p,H)<a||dist(p,P.hands[0].last)<b||dist(p,P.hands[1].last)<b;
function stepLoot(H){for(const q of loot){if(q.got)continue;q.g.quaternion.copy(cam.getWorldQuaternion(_q));if(touchAt(q.p,H,.95,.42)&&gain(LOOT[q.k][0],1,q.k==='gold'?1:0)){q.got=true;q.m.visible=q.g.visible=false;burst(q.p,q.k==='gold'?0xffc02a:0xd0d6e0,8,1.2);if(run.n<cap())toast(`${LOOT[q.k][1][0].toUpperCase()}${LOOT[q.k][1].slice(1)}, ${LOOT[q.k][0]} bolts`,1.1)}}
  for(const f of fuses){if(f.got)continue;f.m.position.set(f.p[0],f.p[1]+sin(now*2)*.05,f.p[2]);f.m.rotation.set(.4,now*1.4,0);f.g.position.copy(f.m.position);f.g.quaternion.copy(cam.getWorldQuaternion(_q));if(touchAt(f.p,H)){f.got=true;f.m.visible=f.g.visible=false;run.fuse[f.k]=true;SFX.fuse();burst(f.p,0xffe07a,24);toast('Got a fuse!');hud(OBJ.plant())}}
  if(card&&!card.got){card.m.rotation.y=now;card.g.quaternion.copy(cam.getWorldQuaternion(_q));if(touchAt(card.p,H,.85)){card.got=true;card.m.visible=card.g.visible=false;S.card=true;save();SFX.fuse();burst(card.p,0xffc52a,20);toast('Got the keycard!');hud(OBJ.plant())}}
  if(L.rec&&run.n&&hypot(H[0]-L.rec[0],H[2]-L.rec[1])<2.3&&H[1]<3)sell();
  if(L.id==='plant'){for(const k in run.fuse)if(run.fuse[k]&&dist(L.slotAt,H)<2.1){delete run.fuse[k];S.slots[k]=true;slotShow(k);SFX.fuse();burst(L.slotAt,[0xffe07a,0xffffff],20);if(S.slots.vend&&S.slots.garage){openDoor(L.cave);loud=1;SFX.door();toast('The caves are open!',3);burst([-11,1.5,-17.4],[0xaab0ba,0xffd23a],30,3)}else toast('One more fuse');save();hud(OBJ.plant())}
    if(!S.open&&dist(L.readAt,H)<1.7){if(S.card){S.open=true;openVault();SFX.fuse();SFX.door();loud=1;toast('Access granted',2);save();hud(OBJ.plant())}else if(now-(run.nag||-9)>4){run.nag=now;SFX.no();toast('You need the keycard')}}}}
const angle=a=>{a=(a+PI)%(2*PI);return a<0?a+PI:a-PI};

// ----- crystals -----
function crystals(){const prism=(h,r,x,z,ax,az)=>{const g=new THREE.CylinderGeometry(r,r*.92,h,6,1),t=new THREE.ConeGeometry(r,r*1.7,6);t.translate(0,h/2+r*.85,0);for(const q of [g,t]){q.translate(0,h/2,0);q.rotateX(ax);q.rotateZ(az);q.translate(x,0,z)}return [[g,0xffffff],[t,0xffffff]]};
  const geo=mergeColored([...prism(.36,.075,0,0,0,0),...prism(.22,.055,.1,.03,.1,-.5),...prism(.2,.05,-.09,.04,.15,.45),...prism(.15,.045,.0,-.1,-.6,0)]).toNonIndexed();geo.computeVertexNormals();
  const by=new Map();for(const c of L.crystals){if(!by.has(c.col))by.set(c.col,[]);by.get(c.col).push(c)}for(const [col,list] of by){const m=own(new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:col,emissive:col,emissiveIntensity:.5}),list.length));m.frustumCulled=false;list.forEach((c,i)=>{c.im=m;c.i=i;c.q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v3(c.n));c.wob=0;c.mid=add(c.p,mul(c.n,.2*c.s));place(c);crys.push(c)})}
  const g=new THREE.BufferGeometry(),p=[],k=[];for(const c of crys){p.push(...add(c.p,mul(c.n,.25)));_c.set(c.col);k.push(_c.r,_c.g,_c.b)}g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(k,3));glowP=own(new THREE.Points(g,new THREE.PointsMaterial({size:1.7,map:glowTex(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.55})))}
const place=(c,s=c.s)=>{_m.compose(v3(add(c.p,mul(c.n,-.05))),c.q,new THREE.Vector3(s,s,s));c.im.setMatrixAt(c.i,_m);c.im.instanceMatrix.needsUpdate=true};
function hitCrystal(c,i){if(HN||c.hp<=0||now-(c.last||-1)<.22)return;c.last=now;if(!S.pick){SFX.no();toast('You need a pickaxe from the recycler');return}if(run.n>=cap()){gain(0);return}c.hp-=1/PICKS[S.pick].hits;if(c.hp<.01)c.hp=0;loud=max(loud,.9);swing=1;haptic(i,.8,50);SFX.crack();burst(c.mid,c.col,c.hp?8:22,2.2,.04);if(c.hp){c.wob=.25}else{place(c,0);const a=glowP.geometry.attributes.color,k=crys.indexOf(c);a.setXYZ(k,0,0,0);a.needsUpdate=true;quest('ore');if(gain(c.val)&&run.n<cap())toast(`${c.name[0].toUpperCase()}${c.name.slice(1)}, ${c.val} bolts`,1.1)}}
let swing=0;

// ----- the Grinner -----
function sees(a,b){if(L.air){const n=Math.ceil(dist(a,b)/.7);for(let i=1;i<n;i++){const t=i/n;if(L.air(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t))>.1)return false}return true}return !L.blocked(a,b)}
function stepMon(dt,H){const N=L.nav(),s=mon.st,hd=[s.x,s.y+1.2,s.z],d=dist(hd,H);mon.grace-=dt;mon.t-=dt;mon.see-=dt;
  if(mon.grace<0&&d<18&&(mon.lt=(mon.lt||0)-dt)<0){mon.lt=.15;const fx=-sin(s.yaw)*(H[0]-s.x)-cos(s.yaw)*(H[2]-s.z),smell=d<2.4&&fx>0&&sees(hd,H);if(loud*17>d||smell){if(mon.mode!=='chase'){mon.mode='chase';SFX.near();haptic(0,.2,80);haptic(1,.2,80);toast('It heard you. Move away',2)}mon.heard=H.slice();mon.see=smell?2:4;mon.t=min(mon.t,.1)}}
  if(mon.mode==='chase'&&mon.see<0){mon.mode='roam';mon.t=0}
  if(mon.t<0){if(mon.mode==='chase'){mon.t=.4;const k=N.near(mon.heard[0],mon.heard[2]);if(k>=0)mon.D=L.field([k])}else if(!mon.D||mon.D[mon.k]<=1||mon.D[mon.k]<0||mon.t<-14){let g=-1;for(let q=0;q<60&&g<0;q++){const k=random()*N.Y.length|0;if(!Number.isNaN(N.Y[k])&&dist(N.pos(k),H)<26&&dist(N.pos(k),L.spawn.p)>7)g=k}if(g>=0){mon.D=L.field([g]);if(mon.D[mon.k]<0)mon.D=null}mon.t=.5}}
  const want=mon.mode==='chase'?3.35:1.5;let tp=null;if(mon.D){const c=N.at(s.x,s.z);if(c>=0&&mon.D[c]>=0)mon.k=c;const nx=L.step(mon.k,mon.D,q=>-q);tp=mon.mode==='chase'&&d<2.2?mon.heard:N.pos(nx)}
  if(tp){const dx=tp[0]-s.x,dz=tp[2]-s.z,l=hypot(dx,dz);if(l>.15){s.speed=lerp(s.speed,want,min(1,dt*3));s.yaw+=clamp(angle(Math.atan2(-dx,-dz)-s.yaw)*min(1,dt*7),-4.5*dt,4.5*dt);const m=min(l,s.speed*dt);s.x+=dx/l*m;s.z+=dz/l*m}else s.speed=lerp(s.speed,0,min(1,dt*3))}
  const c=N.at(s.x,s.z);if(c>=0&&!Number.isNaN(N.Y[c]))s.y=lerp(s.y,N.Y[c],min(1,dt*7));
  s.look=mon.mode==='chase'?Math.atan2(-(H[0]-s.x),-(H[2]-s.z)):s.yaw+sin(now*.9)*.7;s.pitch=mon.mode==='chase'?clamp(Math.atan2(H[1]-hd[1],hypot(H[0]-s.x,H[2]-s.z)),-.8,.6):0;s.reach=0;s.up=0;
  gait(mon.M,s,dt);mon.b.position.set(s.x,s.y+.03,s.z);const st=floor(s.ph/PI);if(st!==mon.step){mon.step=st;const g=clamp(1-d/18,0,1);if(g>0)SFX.thud(g*g*.7)}
  if(d<1.75&&mon.grace<0&&!busy)caught()}
// no jumpscares: it never gets in your face. The picture fades and you're back in the lobby
function caught(){SFX.lost();mon.grace=99;go('base',{lost:true})}
// drawn from wherever the arm engine heard a hand land
let fallV=0;function hear(dt){loud=max(0,loud-dt*1.4);if(!xr&&state!=='menu'){const mv=min(1,hypot(inp.x,inp.y)),on=P.hands[0].was||P.hands[1].was;if(mv>.2&&D.mode==='run')loud=max(loud,inp.run||mv>.98&&false?.95:.28);if(D.mode==='jump')loud=max(loud,.7);if(on&&fallV<-4)loud=1;fallV=on?0:P.vel[1]}$('nz').style.transform=`scaleX(${clamp(loud,0,1)})`}

// ----- infection tag -----
function tagSetup(){T={on:false,t:0,bots:[],me:false,cd:0,F:null,ft:0};const N=L.nav();[[0x2f6fe0,'beanie'],[0xe5b321,''],[0xc42a90,'party'],[0x18a08c,'straw'],[0x7a3fd0,'wizard']].forEach(([fur,hat],i)=>{const M=makeMonkey({fur});M.setHat(hat);own(M.root);const b=blob(.4);stuff.push(b);T.bots.push({M,b,fur,it:false,st:{x:-5+i*2.2,y:0,z:-2-(i%2)*.6,yaw:PI,speed:0},hop:0,skill:.9+i*.05})});
  L.button(...L.startAt,.6,.34,'z',startTag,{label:'start'});L.world.boxes&&0}
const LAVA=0xff4d0a;
function startTag(){if(!T||T.on)return;T.on=true;T.t=63;T.me=false;T.cd=3;T.last=4;T.bots.forEach((b,i)=>{b.it=false;b.M.setFur(b.fur);b.M.mat.userData.glow.value=0;Object.assign(b.st,{x:-8+i*3.4,z:-2.5,y:0})});SFX.press();me.setFur(S.fur);toast('Get ready');infect(T.bots[random()*5|0],true)}
function infect(b,q){b.it=true;b.M.setFur(LAVA);b.M.mat.userData.glow.value=.5;if(!q){SFX.tag();burst([b.st.x,.7,b.st.z],LAVA,16)}}
function endTag(win,msg){T.on=false;T.over=1;me.setFur(S.fur);me.mat.userData.glow.value=0;if(win){SFX.win();const H=headWorld(P);burst([H[0],H[1]+.5,H[2]],[0xffd84a,0xe0421a,0x2f6fe0],30);S.gems+=150;quest('tag');addXP(100);toast(msg+' +150 bolts',4)}else{SFX.no();toast(msg,4)}hud(OBJ.school());L.board.userData.draw([{t:win?'YOU WIN':'TIME UP',s:.3,c:win?'#3dff8a':'#ff6a5c'},{t:'SLAP GREEN TO GO AGAIN',s:.13}])}
function stepTag(dt,H){const N=L.nav(),bs=T.bots;if(T.on){if(T.cd>0){T.cd-=dt;const c=Math.ceil(T.cd);if(c!==T.last){T.last=c;c>0?SFX.beep():SFX.win();toast(c>0?''+c:'Go!',.8)}}else T.t-=dt;const left=Math.ceil(T.t);if(left!==T.sh){T.sh=left;const free=bs.filter(b=>!b.it).length;hud(T.me?`You are it! Tag the last ${free}. ${left}s`:`Don't get tagged. ${min(60,left)}s`);L.board.userData.draw([{t:''+min(60,left),s:.5,c:T.me?'#ff6a2a':'#ffffff'},{t:T.me?`TAG ${free} MORE`:`${free+1} STILL FREE`,s:.17}])}
    if(T.t<=0)return endTag(!T.me,T.me?'Time ran out.':'You stayed clean!');if(T.me&&bs.every(b=>b.it))return endTag(true,'You got everyone!')}
  const go1=T.on&&T.cd<=0,fl=H[1]<1.9;T.ft-=dt;if(go1&&T.ft<0){T.ft=.33;const near=(x,z)=>N.near(x,z);const it=bs.filter(b=>b.it).map(b=>near(b.st.x,b.st.z)),fr=bs.filter(b=>!b.it).map(b=>near(b.st.x,b.st.z)),mk=near(H[0],H[2]);if(T.me)it.push(mk);else fr.push(mk);T.Fi=L.field(it);T.Ff=L.field(fr)}
  bs.forEach((b,i)=>{const s=b.st;let tp=null,v=0;b.cl=false;b.freeze=max(0,(b.freeze||0)-dt);
    if(go1&&T.Fi&&!b.freeze){const k=N.near(s.x,s.z);if(b.it){const dm=hypot(H[0]-s.x,H[2]-s.z);if(!T.me&&dm<3){tp=[H[0],0,H[2]];b.cl=H[1]>1.15&&dm<2.4;if(!b.cl&&dm<1.3&&H[1]>1&&!b.hop)b.hop=.7}else tp=N.pos(L.step(k,T.Ff,d=>-d));v=3.75*b.skill}else{const d=T.Fi[k];if(d<11||d<0){const q=L.step(k,T.Fi,(d,c)=>d+sin(c*12.9+floor(now/2)+i*3)*.45);tp=N.pos(q);v=(d<5?2.95:2.4)*b.skill}}}
    else if(!T.on){const h=hypot(H[0]-s.x,H[2]-s.z);if(h<3)s.look=Math.atan2(-(H[0]-s.x),-(H[2]-s.z));else s.look=undefined}else s.look=undefined;
    if(tp){const dx=tp[0]-s.x,dz=tp[2]-s.z,l=hypot(dx,dz);if(l>.1){s.yaw+=clamp(angle(Math.atan2(-dx,-dz)-s.yaw)*min(1,dt*9),-4.5*dt,4.5*dt);const m=min(l,s.speed*dt),nx=s.x+dx/l*m,nz=s.z+dz/l*m;if(b.cl||s.y>.1||!overlap(L.world,[nx,.55,nz],.28)){s.x=nx;s.z=nz}else{const c=N.pos(N.near(s.x,s.z));s.x=lerp(s.x,c[0],.1);s.z=lerp(s.z,c[2],.1)}}}
    {const ty=b.cl&&ground!==null?max(0,H[1]-.66):0;s.y+=clamp(ty-s.y,-5*dt,2.2*dt)}s.speed=lerp(s.speed,b.cl&&abs(H[1]-.66-s.y)>.3?v*.35:v,min(1,dt*6));if(b.hop>0){b.hop=max(0,b.hop-dt);s.up=sin((1-b.hop/.7)*PI)*1.3}else s.up=0;gait(b.M,s,dt);b.b.position.set(s.x,s.y+.015,s.z);
    if(go1){const hy=s.y+s.up+.63,near=(p,r)=>hypot(p[0]-s.x,p[2]-s.z)<r&&abs(p[1]-hy)<.75;if(b.it&&!T.me&&!b.freeze&&near(H,.72)){T.me=true;me.setFur(LAVA);me.mat.userData.glow.value=.5;SFX.tag();haptic(0,1,150);haptic(1,1,150);T.sh=0;T.t=max(T.t,40);bs.forEach(q=>q.freeze=q.it?1.5:0);toast('Tagged! Now tag everyone',2.4)}else if(T.me&&!b.it&&(near(H,.75)||near(P.hands[0].last,.5)||near(P.hands[1].last,.5))){infect(b);T.sh=0}
      else if(b.it&&!b.freeze)for(const o of bs)if(!o.it&&hypot(o.st.x-s.x,o.st.z-s.z)<.6&&T.t<57){infect(o);o.freeze=1.2;T.sh=0;break}}})}

// ----- be the monster: two minutes, one hunter, a sonar ping every 45 seconds -----
function huntSetup(){const N=L.nav(),me0=S.role==='random'?random()<.35:S.role==='monster',F=L.field([N.near(L.spawn.p[0],L.spawn.p[2])]),ok=[];for(let k=0;k<F.length;k++)if(F[k]>=0)ok.push(k);const far=max(...F),pick=(a,b)=>{let k=ok[0];for(let i=0;i<80;i++){k=ok[random()*ok.length|0];if(F[k]>=far*a&&F[k]<=far*b)break}return k};
  HN={me:me0,t:120,cd:6,ping:45,show:0,bots:[],marks:[],got:0,last:9,at:null,over:0};if(T)T=null;
  if(me0){const g=makeGrinner();own(g.root);av=g;me.root.visible=false}
  [[0x2f6fe0,'beanie'],[0xe5b321,''],[0xc42a90,'party'],[0x18a08c,'straw'],[0x7a3fd0,'wizard']].forEach(([fur,hat],i)=>{if(!me0&&i===4)return;const M=makeMonkey({fur});M.setHat(hat);own(M.root);const b=blob(.4);stuff.push(b);const p=N.pos(pick(me0?.25:.05,me0?1:.5));HN.bots.push({M,b,fur,st:{x:p[0],y:p[1],z:p[2],yaw:random()*6,speed:0},skill:.88+i*.05})});
  if(!me0){const M=makeGrinner();own(M.root);const b=blob(.8);stuff.push(b);const p=N.pos(pick(.8,1));HN.mon={M,b,st:{x:p[0],y:p[1],z:p[2],yaw:0,speed:0},rest:0}}
  const mk=c=>{const m=own(new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:c,depthTest:false,transparent:true,fog:false,opacity:0})));m.renderOrder=20;m.scale.set(1.5,1.5,1);return m};HN.bots.forEach(b=>b.mk=mk(0x35e8ff));if(HN.mon)HN.mon.mk=mk(0xff2a1c);huntHud()}
function huntHud(){const n=HN.bots.filter(b=>!b.out).length,s=Math.ceil(max(0,HN.t));hud(HN.cd>0?(HN.me?'Get ready to hunt.':'Get away from the monster.'):HN.me?`Catch them all. ${n} left, ${s}s`:`Stay alive. ${s}s`)}
const walkTo=(s,tp,dt,k=9)=>{const dx=tp[0]-s.x,dz=tp[2]-s.z,l=hypot(dx,dz);if(l>.1){s.yaw+=clamp(angle(Math.atan2(-dx,-dz)-s.yaw)*min(1,dt*k),-4.5*dt,4.5*dt);const m=min(l,s.speed*dt);s.x+=dx/l*m;s.z+=dz/l*m}return l};
function stepHunt(dt,H){const h=HN,N=L.nav(),flo=s=>{const c=N.at(s.x,s.z);return c>=0&&!Number.isNaN(N.Y[c])?N.Y[c]:s.y};if(h.over){h.over-=dt;if(h.over<=0&&!busy)go('base');}
  const live=h.bots.filter(b=>!b.out);if(h.cd>0){h.cd-=dt;const c=Math.ceil(h.cd);if(c!==h.last){h.last=c;if(c<=3)SFX.beep();huntHud();if(c===0)toast(h.me?'Hunt!':'It is loose!',1.4)}}
  else if(!h.over){h.t-=dt;h.ping-=dt;const c=Math.ceil(h.t);if(c!==h.last){h.last=c;huntHud()}if(h.ping<=0){h.ping=45;h.show=5;tone(1400,1300,.7,.25);tone(700,650,.9,.2);toast('Sonar!',1.4)}
    if(h.t<=0)return endHunt(!h.me,h.me?'Time ran out.':'You survived!');if(h.me&&!live.length)return endHunt(true,'You caught everyone!')}
  h.show=max(0,h.show-dt);for(const q of [...h.bots,h.mon])if(q){q.mk.material.opacity=q.out?0:min(1,h.show)*(.75+.25*sin(now*9));q.mk.position.set(q.st.x,q.st.y+.8,q.st.z)}
  const run1=h.cd<=0&&!h.over,m=h.mon;h.ft=(h.ft||0)-dt;if(h.ft<0){h.ft=.33;h.F=L.field([m?N.near(m.st.x,m.st.z):N.near(H[0],H[2])]);if(m)h.G=L.field([...live.map(b=>N.near(b.st.x,b.st.z)),N.near(H[0],H[2])])}
  h.bots.forEach((b,i)=>{const s=b.st;if(b.out){return}let v=0;const k=N.near(s.x,s.z),d=h.F[k];if((run1||h.cd<4)&&(d<(m?13:10)||d<0)){const nx=L.step(k,h.F,(d,c)=>d+sin(c*12.9+floor(now/2)+i*3)*.45);v=(d<5?4.2:3.2)*b.skill;walkTo(s,N.pos(nx),dt)}s.speed=lerp(s.speed,v,min(1,dt*6));s.y=lerp(s.y,flo(s),min(1,dt*8));gait(b.M,s,dt);b.b.position.set(s.x,s.y+.03,s.z);
    const hy=s.y+.63,hit=(p,r)=>hypot(p[0]-s.x,p[2]-s.z)<r&&abs(p[1]-hy)<1;if(h.me&&run1&&(hit(H,.85)||hit(P.hands[0].last,.55)||hit(P.hands[1].last,.55))){gotcha(b);h.got++;haptic(0,1,120);haptic(1,1,120);toast(`${h.bots.filter(b=>!b.out).length} left`,1.2)}});
  if(m){const s=m.st,dp=hypot(H[0]-s.x,H[2]-s.z);let v=0;m.rest=max(0,m.rest-dt);if(run1&&!m.rest){let near=null,nd=2.4;for(const b of live){const d=hypot(b.st.x-s.x,b.st.z-s.z);if(d<nd&&abs(b.st.y-s.y)<1.5){nd=d;near=b}}const mine=dp<nd;v=h.t>75?3.2:h.t>30?3.6:4.1;const up=mine&&H[1]-s.y>1.9;if(mine)walkTo(s,H,dt);else if(near)walkTo(s,[near.st.x,0,near.st.z],dt);else walkTo(s,N.pos(L.step(N.near(s.x,s.z),h.G,d=>-d)),dt);
      m.lift=clamp((m.lift||0)+(up?1.1:-3)*dt,0,max(0,H[1]-flo(s)-1.2));if(near&&!mine&&nd<.8){gotcha(near);m.rest=2.6}else if(dist([s.x,s.y+1.2,s.z],H)<1.7&&!busy){SFX.lost();fadeTo=1;endHunt(false,'It got you.');m.rest=9}}
    else m.lift=max(0,(m.lift||0)-3*dt);
    s.speed=lerp(s.speed,v,min(1,dt*4));s.y=lerp(s.y,flo(s)+(m.lift||0),min(1,dt*8));s.reach=0;s.look=dp<8?Math.atan2(-(H[0]-s.x),-(H[2]-s.z)):undefined;gait(m.M,s,dt);m.b.position.set(s.x,flo(s)+.03,s.z);const st=floor(s.ph/PI);if(st!==m.step){m.step=st;const g=clamp(1-dp/18,0,1);if(g>0)SFX.thud(g*g)}}}
function gotcha(b){b.out=true;b.M.root.visible=b.b.visible=false;SFX.tag();burst([b.st.x,b.st.y+.7,b.st.z],[b.fur,0xe8e8ec],34,3)}
function endHunt(win,msg){const h=HN,v=h.me?h.got*30+(win?100:0):Math.round(120-max(0,h.t))+(win?100:0);h.over=4;S.gems+=v;quest('hunt');win?SFX.win():SFX.no();toast(`${msg} +${v} bolts`,4);addXP(100);hud(msg)}

// ----- don't splash: seven rounds, sinking platforms, less time every round -----
const CLOCK=[34,30,27,24,21,18,16],STAND=[1.6,1.4,1.25,1.1,1,.9,.8];
function splashSetup(){SP={n:1,dir:-1,on:false,t:CLOCK[0]};layPlats();board()}
function layPlats(){let c=1+(random()*2|0);const keep=new Set();for(let j=0;j<9;j++){keep.add(j*4+c);const d=random()*3|0;c=clamp(c+(d-1),0,3)}const extra=[.85,.7,.55,.42,.3,.2,.1][SP.n-1];L.plats.forEach(p=>{const on=keep.has(p.j*4+p.i)||random()<extra;Object.assign(p,{on,t:0,y:on?0:-3,v:0})})}
const board=()=>L.board.userData.draw([{t:`ROUND ${SP.n} OF 7`,s:.3,c:'#7cc9ff'},{t:''+Math.ceil(max(0,SP.t)),s:.5,c:SP.t<6?'#ff6a5c':'#ffffff'}]);
function stepSplash(dt,H){const q=SP,z=H[2]*q.dir;
  if(!q.on&&!busy&&!q.won&&z>-12.8&&z<12.9){q.on=true;SFX.beep()}
  if(q.on){q.t-=dt;const c=Math.ceil(q.t);if(c!==q.last){q.last=c;board();hud(`Round ${q.n} of 7. ${max(0,c)}s`);if(c<=5&&c>0)SFX.beep()}if(z>13.1&&H[1]>.6&&ground!==null&&H[1]-ground<1.2)clearRound()}
  for(const p of L.plats){if(!p.on&&p.y<=-3){p.m.visible=false}else p.m.visible=true;const top=H[1]>.4&&H[1]<2.2&&abs(H[0]-p.x)<1.05&&abs(H[2]-p.z)<1.05&&(P.hands[0].was||P.hands[1].was);if(p.on&&top&&!p.t)p.t=.001;if(p.t){p.t+=dt;if(p.t>STAND[q.n-1])p.on=false}if(q.on&&q.t<=0)p.on=false;p.y=p.on?min(0,p.y+dt*3):max(-3,p.y-dt*(p.y<-.35?2.4:.9));p.m.material=p.mats[p.t?1:0];p.m.position.set(p.x+(p.t&&p.on?sin(now*50+p.i)*.012:0),.17+p.y,p.z);p.b.c[1]=.17+p.y}
  if(H[1]<.34&&!busy)splashed(H)}
function clearRound(){const q=SP;q.on=false;S.splash=max(S.splash,q.n);S.gems+=20*q.n;quest('splash');SFX.fuse();const H=headWorld(P);burst([H[0],H[1]+.4,H[2]],[0x7cc9ff,0xffd84a,0xffffff],26);if(q.n===7){q.won=true;S.gems+=500;SFX.win();toast('All seven rounds! +640 bolts',5);addXP(300);hud('You beat all seven rounds.');save();return}toast(`Round ${q.n} clear, +${20*q.n} bolts`,2);addXP(20*q.n);q.n++;q.dir*=-1;q.t=CLOCK[q.n-1];q.last=-1;layPlats();board();hud('Turn round and cross back.');save()}
async function splashed(H){const q=SP,L0=L;busy=true;SFX.splash(.6);burst([H[0],.05,H[2]],0xd9f3ff,30,3,.05,2);await wait(250);fadeTo=1;await wait(420);if(L!==L0)return;const n=q.n;q.on=false;q.won=false;q.n=1;q.dir=-1;q.t=CLOCK[0];q.last=-1;layPlats();board();spawn();fadeTo=0;busy=false;toast(`You fell in on round ${n}`,3);hud(OBJ.splash())}

// ----- the tablet: a map of open floor, you in green and the monster in red -----
const mapC=$('map'),mapT=new THREE.CanvasTexture(mapC),mapM=new THREE.Mesh(new THREE.PlaneGeometry(.17,.17),new THREE.MeshBasicMaterial({map:mapT,fog:false,side:THREE.DoubleSide}));mapM.position.y=.14;wrist.add(mapM);let mapAt=0;
function drawMap(H){const on=S.tablet&&!HN&&['plant','backrooms','mines'].includes(L.id);mapC.hidden=!on;mapM.visible=on;if(!on||now<mapAt)return;mapAt=now+.25;const N=L.nav(),g=mapC.getContext('2d'),w=mapC.width,q=w/max(N.nx,N.nz),ox=(w-N.nx*q)/2,oz=(w-N.nz*q)/2;g.fillStyle='#101114';g.fillRect(0,0,w,w);g.fillStyle='#5a6270';for(let k=0;k<N.Y.length;k++)if(!Number.isNaN(N.Y[k]))g.fillRect(ox+(k%N.nx)*q,oz+floor(k/N.nx)*q,q+.6,q+.6);
  const dot=(x,z,c,r)=>{g.fillStyle=c;g.beginPath();g.arc(ox+(x-N.x0)/N.cell*q,oz+(z-N.z0)/N.cell*q,r,0,7);g.fill()};if(mon)dot(mon.st.x,mon.st.z,'#ff3b30',7);dot(H[0],H[2],'#3dff8a',6);mapT.needsUpdate=true}

// ---------- pointing at things on a screen ----------
function aim(){const p=headWorld(P),cp=cos(look.pitch),d=[-sin(look.yaw)*cp,sin(look.pitch),-cos(look.yaw)*cp];let best=null,bt=2.5;for(const b of L.buttons){let t0=0,t1=bt,ok=true;for(let a=0;a<3;a++){const l=b.c[a]-b.h[a]-.05-p[a],h=b.c[a]+b.h[a]+.05-p[a];if(abs(d[a])<1e-6){if(l>0||h<0)ok=false;continue}const u=min(l/d[a],h/d[a]),v=max(l/d[a],h/d[a]);t0=max(t0,u);t1=min(t1,v)}if(ok&&t0<t1&&t0<bt){bt=t0;best={btn:b}}}
  for(const c of crys){if(c.hp<=0)continue;const q=sub(c.mid,p),t=q[0]*d[0]+q[1]*d[1]+q[2]*d[2];if(t<.05||t>bt)continue;if(dist(c.mid,add(p,mul(d,t)))<.32*c.s+.06){bt=t;best={cry:c}}}return best}
function act(i){inp.hand[i]=max(inp.hand[i],1);pulse[i]=.2;const a=aim();if(!a)return;if(a.btn)setTimeout(()=>state==='play'&&press(a.btn,i),90);else setTimeout(()=>hitCrystal(a.cry,i),90)}
// a hand sliding across a button on its way somewhere else does not count, only one that pushes it or rests on it
function pushed(i,f,dt){const b=L.buttons.find(b=>b.press===f),a=prevHand[i];if(!b||!a)return true;const d=sub(P.hands[i].last,a),n=b.h[0]<b.h[2]?0:2,into=abs(d[n])/dt,along=hypot(d[1],d[2-n])/dt;return along<.9||into>along}
const pulse=[0,0],heldB=[false,false];let pressT=0;function press(b,i){if(now-pressT<.2)return false;pressT=now;haptic(i,.8,40);b.press();return true}

// ---------- every frame ----------
let last=0,acc=0;
function step(dt,fr){now+=dt;WATER.value=now;const h0=headWorld(P);
  if(xr){if(!xrInput(fr))return}else{for(const i of [0,1]){pulse[i]=max(0,pulse[i]-dt);inp.hand[i]=heldB[i]||pulse[i]>0?1:0}drive(dt)}
  {const g=sweep(L.world,h0,[0,-6,0],[{o:[0,0,0],r:.05}],.12);ground=g?g.pos[1]-.05:null}
  for(let i=0;i<2;i++)prevHand[i]=P.hands[i].last.slice();
  stepPlayer(P,hl,hands,dt);water(dt,prevHW);const H=headWorld(P);prevHW=H.slice();
  for(const e of P.events){tapT[e.hand]=tapT[e.hand]||0;if(now-tapT[e.hand]>.09){tapT[e.hand]=now;const sp=xr?e.speed:min(e.speed,2.2);tapSound(sp,e.box&&e.box.kind);haptic(e.hand,min(1,.12+sp*.15),min(60,20+sp*10));if(xr)loud=max(loud,clamp((e.speed-1)/4,.1,1))}if(e.box&&e.box.btn){const f=e.box.btn,held=now-(f.t??-9)<.3;if(held||pushed(e.hand,f,dt)&&press({press:f},e.hand))f.t=now}}
  for(const c of crys){if(c.hp<=0)continue;if(c.wob>0){c.wob-=dt;place(c,c.s*(1+sin(c.wob*60)*.12*max(0,c.wob)*4))}for(let i=0;i<2;i++){const h=P.hands[i].last;if(dist(h,c.mid)<.17+.15*c.s+(i&&S.pick?.3:0)&&prevHand[i]&&(xr?dist(h,prevHand[i])/dt>1.3||P.hands[i].speed>1.8:inp.hand[i]>0))hitCrystal(c,i)}}
  hear(dt);swing=max(0,swing-dt*4);if(!busy&&!HN)stepLoot(H);drawMap(H);if(HN&&L)stepHunt(dt,H);if(SP)stepSplash(dt,H);
  for(const f of L.tick)f(dt);if(L.id==='base')stepBase(dt,H);if(mon&&!busy)stepMon(dt,H);if(T)stepTag(dt,H);
  if(!busy){if(H[1]<L.kill)spawn();if(!HN||HN.t<119||HN.over)for(const d of L.doors)if(H[0]>d.a[0]&&H[0]<d.b[0]&&H[1]>d.a[1]&&H[1]<d.b[1]&&H[2]>d.a[2]&&H[2]<d.b[2]){go(d.to);break}}
  if(L.drip&&random()<dt*.35)tone(1400+random()*900,700,.12,.05);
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
    if(i&&pickOn()&&!xr)w=[.95,.92,.96];
    if(!(xr&&track[i])&&!(i&&pickOn())&&overlap(L.world,h.last,.2)){const q=pose.hands[i].q,s=G.g.scale.x,o=pose.hands[i].pos;for(let j=0;j<3;j++){if(!xr&&FK[j]>.3)continue;let c=w[j];for(let n=0;n<12&&c>-.3;n++){fingerTip(G,j,c,tipV).multiplyScalar(s).applyQuaternion(q).add(o);if(!overlap(L.world,[tipV.x,tipV.y,tipV.z],.013))break;c-=.12}w[j]=c}}
    for(let j=0;j<3;j++)F[j]=w[j];pose.hands[i].f=F}}
const pose={head:new THREE.Vector3(),headQ:new THREE.Quaternion(),hands:[0,1].map(()=>({pos:new THREE.Vector3(),q:new THREE.Quaternion(),grip:0}))},yQ=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),mir={head:new THREE.Vector3(),headQ:new THREE.Quaternion(),hands:[0,1].map(()=>({pos:new THREE.Vector3(),q:new THREE.Quaternion(),grip:0}))};
const dropV=[0,0]; // on a screen the engine swings its hands high to catch ledges; they're drawn lower so the walk looks natural
function draw(dt){const H=headWorld(P);yQ.setFromAxisAngle(Y,P.yaw);pose.head.set(...H);pose.headQ.copy(yQ).multiply(hq);for(let i=0;i<2;i++){const h=pose.hands[i];h.pos.set(...P.hands[i].last);const lo=!xr&&D.mode==='run'&&!P.hands[i].was&&D.ph[i]!=='reach'&&ground!==null?clamp(P.hands[i].last[1]-ground-.15,0,.22):0;dropV[i]=lerp(dropV[i],lo,1-exp(-16*dt));h.pos.y-=dropV[i];h.q.copy(yQ).multiply(hQ[i]);h.grip=grip[i]}
  if(xr){dolly.position.set(...P.P);dolly.rotation.y=P.yaw}else{dolly.position.set(0,0,0);dolly.rotation.y=0;camY=abs(H[1]-camY)>.8?H[1]:lerp(camY,H[1],1-exp(-(calm?12:26)*dt));if(state==='menu'){const a=.55+(calm?0:sin(now*.13)*.3),wide=innerWidth>760;cam.position.set(H[0]+sin(a+PI)*2.1,H[1]+.12,H[2]+cos(a+PI)*2.1);cam.lookAt(H[0]+(wide?.75:0),H[1]-(wide?.12:.75),H[2]+(wide?-.45:0));}
    else if(third){const cp=cos(look.pitch-.12),b=[sin(look.yaw)*cp,-sin(look.pitch-.12),cos(look.yaw)*cp],h=sweep(L.world,H,mul(b,2),[{o:[0,0,0],r:.12}],.1),l=h?dist(h.pos,H):2;cam.position.set(H[0]+b[0]*l,camY+.12+b[1]*l,H[2]+b[2]*l);cam.rotation.set(look.pitch-.12,look.yaw,0,'YXZ')}
    else{cam.position.set(H[0],camY,H[2]);cam.rotation.set(look.pitch,look.yaw,0,'YXZ')}}
  fingers(dt);av.show(xr||state==='play'&&!third);me.root.visible=av===me;poseMonkey(av,pose,dt);{const h=pose.hands[1];pickG.visible=pickOn()&&state!=='menu';if(pickG.visible){pickG.position.copy(h.pos);pickG.quaternion.setFromEuler(_e.set((xr?0:look.pitch)-(swing>0?sin(swing*PI)*1.1:0),xr?0:look.yaw,0,'YXZ'));if(xr)pickG.quaternion.copy(h.q)}}
  {const lit=torchOn&&(L.id==='plant'||L.id==='backrooms'&&HN);FLASH.value=lerp(FLASH.value,lit?L.id==='plant'?.35:1:0,.2)}
  if(twin){const on=H[0]<-9;twin.root.visible=on;if(on){const mx=L.mirror*2,fl=(a,b)=>{b.pos?0:0};mir.head.set(mx-pose.head.x,pose.head.y,pose.head.z);mir.headQ.set(pose.headQ.x,-pose.headQ.y,-pose.headQ.z,pose.headQ.w);for(let i=0;i<2;i++){const a=pose.hands[1-i],b=mir.hands[i];b.pos.set(mx-a.pos.x,a.pos.y,a.pos.z);b.q.set(a.q.x,-a.q.y,-a.q.z,a.q.w);b.f=a.f}poseMonkey(twin,mir,dt)}}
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
function touchUp(e){if(js&&e.pointerId===js.id){js=null;inp.x=inp.y=0;inp.run=false;knob.style.transform=''}if(lk&&e.pointerId===lk.id){if(lk.m<8&&performance.now()-lk.t<260)act(1);lk=null}}
const hold=(id,f)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId)}catch(_){}f(true)});for(const k of ['pointerup','pointercancel'])b.addEventListener(k,e=>{e.stopPropagation();f(false)})};hold('bl',v=>{if(v)torch()});hold('bj',v=>inp.jump=v);hold('bg',v=>{heldB[1]=v;if(v)act(1)});
if(touchy){$('keys').hidden=true;$('keysT').hidden=false}
function play(){audio();state='play';$('menu').hidden=true;$('hud').hidden=false;$('tc').hidden=!touchy;canvas.focus();if(!started){started=true;spawn();toast('Pick a door',3)}hud(OBJ[L.id]());lock()}
let started=false;function pause(){if(state!=='play'||xr)return;state='pause';keys.clear();mb[0]=mb[1]=false;readKeys();inp.x=inp.y=0;$('play').textContent='Keep playing';$('menu').hidden=false;if(document.pointerLockElement)document.exitPointerLock();$('play').focus()}
$('play').onclick=play;$('pause').onclick=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('snd').checked=S.sound;$('snd').onchange=e=>{S.sound=e.target.checked;if(out)out.gain.value=S.sound?.9:0;save()};$('sens').value=S.sens;$('sens').oninput=e=>{S.sens=+e.target.value;save()};
// headset
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(!ok)return;$('vr').hidden=false;$('vr').className='main';$('play').className='';$('play').textContent='Play on screen';$('vrnote').textContent='Push off floors and walls with your hands. Right stick turns you, B is your light, X takes you back to the lobby.'}).catch(()=>{});
$('vr').onclick=async()=>{audio();try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor','hand-tracking']});R.xr.setReferenceSpaceType('local-floor');await R.xr.setSession(s);xr=true;started=true;state='play';third=false;$('menu').hidden=true;$('hud').hidden=true;let n=0;const w=()=>{if(++n<12&&hq.lengthSq()===1&&hl[1]===1.6)return setTimeout(w,60);spawn();hud(OBJ[L.id]());toast('Pick a door',4)};setTimeout(w,200);
  s.addEventListener('end',()=>{xr=false;pads=[null,null];cam.position.set(0,0,0);state='play';spawn({p:headWorld(P),yaw:look.yaw});pause();size()})}catch(e){$('vrnote').textContent='The headset said no to VR. Allow VR for this page and try again.'}};

// ---------- start ----------
try{await Promise.race([Promise.all([document.fonts.load('20px Silkscreen'),document.fonts.load('20px Rubik')]),wait(2500)])}catch(e){}
build('base');spawn();hud(OBJ.base());$('fade').textContent='';$('menu').hidden=false;fadeTo=0;R.setAnimationLoop(frame);
window.DM={scene,cam,xr(v){xr=v},av:()=>av,get s(){return {state,L,P,look,inp,run,S,D,mon,T,HN,SP,crys,fuses,card,loot,swim,ground,busy,npcs,heldB,loud}},sell,addXP,quest,go,spawn,play,act,aim,R,step,draw,turn,hitCrystal,view(k){third=k}};
