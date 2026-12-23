import * as THREE from 'three';
import {createWorld,addBox,sweep,depen,add,mul,len,projPlane,createPlayer,resetPlayer,turnPlayer,stepPlayer,headWorld} from './locomotion.js';
import {initLighting,lightMapIntensity,buildFaces,shade,getBake,runBake,roomGeo} from './lighting.js';
import {MOODS,MIRROR,WINDOWS,SWITCH,SPAWN,makeTextures} from './room.js';
import {makeMonke,poseMonke,showSelf} from './monke.js';

const $=id=>document.getElementById(id);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
document.body.prepend(renderer.domElement);const cv=renderer.domElement;
initLighting(renderer);
const scene=new THREE.Scene(),dolly=new THREE.Group(),camera=new THREE.PerspectiveCamera(78,innerWidth/innerHeight,0.03,200);dolly.add(camera);scene.add(dolly);

// ---------- physics world: the same boxes you see, plus window glass and the light switch ----------
const world=createWorld();
const solid=(mn,mx,kind,o={})=>addBox(world,[0,1,2].map(i=>(mn[i]+mx[i])/2),[0,1,2].map(i=>mx[i]-mn[i]),[0,0,0],{kind,...o});
for(const b of MOODS[0].boxes)solid(b.min,b.max,b.kind);
for(const w of WINDOWS)solid([8.12,w.y0,w.z0],[9,w.y1,w.z1],'glass');
solid(SWITCH.p.map((v,i)=>v-SWITCH.s[i]/2),SWITCH.p.map((v,i)=>v+SWITCH.s[i]/2),'switch',{btn:true});

// ---------- the room, and its mirror image behind the mirror wall ----------
const TEX=makeTextures(renderer),room=new THREE.Group(),mirrored=new THREE.Group();scene.add(room,mirrored);
mirrored.scale.z=-1;mirrored.position.z=2*MIRROR.z;
const {faces,used}=buildFaces(MOODS[0]),geos=roomGeo(MOODS[0],faces,used,f=>f.kind!=='mirror'),mats=[];
const both=o=>{room.add(o);mirrored.add(o.clone())};
for(const m in geos){const mat=new THREE.MeshBasicMaterial({map:TEX[m]});mats.push(mat);both(new THREE.Mesh(geos[m],mat))}
const lamps=MOODS[0].light.areas.filter(a=>a.lamp).map((a,i)=>{const mat=new THREE.MeshBasicMaterial(),up=a.n;both(Object.assign(new THREE.Mesh(up?new THREE.BoxGeometry(a.w,a.d,0.1):new THREE.BoxGeometry(a.w,0.08,a.d),mat),{}));for(const g of [room,mirrored])g.children.at(-1).position.set(a.x,a.y+(up?0:0.03),a.z+(up?0.03:0));return {mat,i}});
const glass=new THREE.Mesh(new THREE.PlaneGeometry(MIRROR.x1-MIRROR.x0,MIRROR.y1-MIRROR.y0),new THREE.MeshBasicMaterial({color:0xbfe6e0,transparent:true,opacity:0.07}));glass.position.set((MIRROR.x0+MIRROR.x1)/2,(MIRROR.y0+MIRROR.y1)/2,MIRROR.z+0.002);room.add(glass);
const swMat=new THREE.MeshBasicMaterial({color:0xffa630});{const b=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.17,SWITCH.s[2],32),swMat);b.rotation.x=Math.PI/2;b.position.set(...SWITCH.p);both(b);
  const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');g.fillStyle='#5b3a78';g.font='44px "Bagel Fat One",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Lights',128,34);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Mesh(new THREE.PlaneGeometry(0.6,0.15),new THREE.MeshBasicMaterial({map:t,transparent:true}));s.position.set(SWITCH.p[0],1.42,MIRROR.z+0.01);both(s)}
const sky={top:{value:new THREE.Color()},low:{value:new THREE.Color()},hill:{value:new THREE.Color()},night:{value:0}};
{const m=new THREE.Mesh(new THREE.SphereGeometry(120,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:sky,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`varying vec3 d;uniform vec3 top,low,hill;uniform float night;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
  void main(){vec3 n=normalize(d);float a=atan(n.z,n.x);vec3 c=mix(low,top,smoothstep(0.0,0.6,n.y));vec2 g=vec2(a*60.0,n.y*60.0),i=floor(g);float s=h(i);c+=night*step(0.975,s)*smoothstep(0.16,0.0,length(fract(g)-0.5))*smoothstep(0.05,0.3,n.y);
  float r1=0.09+0.035*sin(a*5.0)+0.02*sin(a*11.0+1.0),r2=0.03+0.03*sin(a*7.0+2.0)+0.012*sin(a*19.0);float e=0.002;c=mix(c,mix(hill,low,0.45),smoothstep(r1+e,r1-e,n.y));c=mix(c,hill,smoothstep(r2+e,r2-e,n.y));gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
  }`}));m.renderOrder=-1;scene.add(m)}

// ---------- lighting moods: each is baked once, then switching is instant ----------
let mood=0,job=null,ready=false;const saved=(()=>{try{return JSON.parse(localStorage.getItem('knuckle-lounge')||'{}')}catch(e){return {}}})();
function setMood(i){if(job)return;mood=(i+MOODS.length)%MOODS.length;const L=MOODS[mood],b=getBake(L.id,L,faces,L.atlas[0],used);job=b.job;if(!job)showMood();
  try{localStorage.setItem('knuckle-lounge',JSON.stringify({mood}))}catch(e){}}
function showMood(){const L=MOODS[mood],t=getBake(L.id,L,faces,L.atlas[0],used).tex;
  for(const m of mats){m.lightMap=t;m.lightMapIntensity=lightMapIntensity();m.needsUpdate=true}
  const ar=L.light.areas.filter(a=>a.lamp);for(const l of lamps){const a=ar[l.i],k=a.I?Math.min(1.6,0.75+a.I*0.12):0.025;l.mat.color.setRGB(a.c[0]*k,a.c[1]*k,a.c[2]*k)}
  sky.top.value.set(L.sky[0]);sky.low.value.set(L.sky[1]);sky.hill.value.set(L.sky[2]);sky.night.value=L.id==='night'?1:0;
  document.querySelectorAll('[data-mood]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mood===mood));probeT=0;ready=true;$('load').hidden=true;document.body.classList.add('ready')}

// The monke is lit by the same lamps: measure the light where it stands, a few times a second.
const hemi=new THREE.HemisphereLight(0xffffff,0x888888,Math.PI),sunL=new THREE.DirectionalLight(0xffffff,0);scene.add(hemi,sunL,sunL.target);let probeT=0;
const want={up:new THREE.Color(1,1,1),dn:new THREE.Color(.5,.5,.5),sun:0};
function probe(p,dt){probeT-=dt;const lt=MOODS[mood].light;if(probeT<=0){probeT=0.12;const LN={...MOODS[mood],light:{...lt,sun:null}},q={ls:4,ao:10};
    const s=n=>shade(LN,p,n,q),u=s([0,1,0]),d=s([0,-1,0]),w=[s([1,0,0]),s([-1,0,0]),s([0,0,1]),s([0,0,-1])],av=[0,1,2].map(k=>w.reduce((t,c)=>t+c[k],0)/4);
    want.up.setRGB(...[0,1,2].map(k=>0.06+u[k]*0.6+av[k]*0.7));want.dn.setRGB(...[0,1,2].map(k=>0.05+d[k]*0.4+av[k]*0.65));
    if(lt.sun){want.sun=shade({...LN,light:{...lt,areas:[]}},p,lt.sun.d.map(v=>-v),{direct:true})[0]/lt.sun.c[0];sunL.color.setRGB(...lt.sun.c)}else want.sun=0}
  const k=Math.min(1,dt*7);hemi.color.lerp(want.up,k);hemi.groundColor.lerp(want.dn,k);sunL.intensity+=(want.sun*2-sunL.intensity)*k;if(lt.sun){sunL.target.position.set(...p);sunL.position.set(...p.map((v,i)=>v-lt.sun.d[i]*10))}}

// ---------- monke: you, and the you in the mirror ----------
const self=makeMonke(),twin=makeMonke();scene.add(self.root);mirrored.add(twin.root);self.root.traverse(o=>o.frustumCulled=false);twin.root.traverse(o=>o.frustumCulled=false);
const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(0,0,0,.6)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;room.add(m);const n=m.clone();mirrored.add(n);return [m,n]})();

// ---------- sound and rumble ----------
let ac=null;const pads=[null,null],tapCD=[0,0];
const sound=()=>{try{ac??=new AudioContext();ac.resume()}catch(e){}};
function tap(speed,i,kind){haptic(i,Math.min(1,0.15+speed*0.15),35);if(!ac)return;const t=ac.currentTime,v=Math.min(1,0.12+speed*0.2),o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=i?0.4:-0.4;
  const f={floor:360,tiles:520,wood:230,plaster:170,boards:250,glass:700,mirror:700}[kind]||120;o.type='triangle';o.frequency.setValueAtTime(f*(0.92+Math.random()*0.16),t);o.frequency.exponentialRampToValueAtTime(f*0.45,t+0.07);g.gain.setValueAtTime(v*0.4,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.1);o.connect(g).connect(p).connect(ac.destination);o.start(t);o.stop(t+0.11)}
function click(){if(!ac)return;[440,660].forEach((f,k)=>{const t=ac.currentTime+k*0.06,o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.15);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+0.16)})}
function haptic(i,s,ms){try{pads[i]?.hapticActuators?.[0]?.pulse(s,ms)?.catch?.(()=>{})}catch(e){}}
let swCD=0;function pressSwitch(){const n=performance.now();if(n-swCD<500)return;swCD=n;click();setMood(mood+1)}

// ---------- player ----------
const player=createPlayer(world,{maxJumpSpeed:6.5,jumpMultiplier:1.25,bodyDrop:0.38});
let headL=[0,1.2,0],handsL=[[-0.25,0.8,-0.25],[0.25,0.8,-0.25]];const headQ=new THREE.Quaternion(),handQ=[new THREE.Quaternion(),new THREE.Quaternion()],fingers=[0,1].map(()=>({i:0.2,g:0.2,t:0}));
function respawn(){player.yaw=SPAWN.yaw;resetPlayer(player,SPAWN.p,headL,handsL);W.yaw=SPAWN.yaw;W.pitch=0;W.v=[0,0,0];W.p=[SPAWN.p[0],0.3,SPAWN.p[2]]}

// VR: hands only. Right stick turns, A or X changes the lights.
let turned=false,btn=false;
function vrStep(frame,dt){const ref=renderer.xr.getReferenceSpace(),vp=frame.getViewerPose(ref);if(vp){const {position:p,orientation:o}=vp.transform;headL=[p.x,p.y,p.z];headQ.set(o.x,o.y,o.z,o.w)}
  let turn=0,b=false;const off=new THREE.Vector3();
  for(const s of frame.session.inputSources){const i=s.handedness==='left'?0:s.handedness==='right'?1:-1;if(i<0||!s.gripSpace)continue;const pose=frame.getPose(s.gripSpace,ref);
    if(pose){const {position:p,orientation:o}=pose.transform;handQ[i].set(o.x,o.y,o.z,o.w);off.set(0,0,-0.035).applyQuaternion(handQ[i]);handsL[i]=[p.x+off.x,p.y+off.y,p.z+off.z]}
    const g=s.gamepad;pads[i]=g||null;if(g){fingers[i].i=g.buttons[0]?.value||0;fingers[i].g=g.buttons[1]?.value||0;fingers[i].t=g.buttons[3]?.touched||g.buttons[4]?.touched?0.8:0;b||=!!g.buttons[4]?.pressed;if(i)turn=g.axes[2]||0}}
  if(Math.abs(turn)>0.6){if(!turned){turnPlayer(player,turn>0?-30:30,handsL);turned=true}}else if(Math.abs(turn)<0.3)turned=false;
  if(b&&!btn)pressSwitch();btn=b;
  stepPlayer(player,headL,handsL,dt);const now=performance.now();
  for(const e of player.events){if(now-tapCD[e.hand]<90)continue;tapCD[e.hand]=now;if(e.box.btn)pressSwitch();else tap(e.speed,e.hand,e.box.kind)}
  if(headWorld(player)[1]<-5)respawn()}

// Keyboard, mouse and touch: Fig gallops on his knuckles, and can kick off walls.
const EYE=0.42,shape=[{o:[0,0,0],r:0.22},{o:[0,0.27,0],r:0.2}],W={p:[0,0.3,0],v:[0,0,0],yaw:0,pitch:0,ground:false,wall:null,wallT:0,phase:0,amp:0,third:false,jump:false,side:0};
const keys={},stick={x:0,y:0};let playing=false;
function walkStep(dt){const f=Math.max(-1,Math.min(1,(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y)),s=Math.max(-1,Math.min(1,(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x));
  const c=Math.cos(W.yaw),n=Math.sin(W.yaw),l=Math.max(1,Math.hypot(f,s)),sp=(keys.ShiftLeft||keys.ShiftRight||Math.hypot(stick.x,stick.y)>0.95?5.6:3.2)/l,go=playing?1:0,tx=(-n*f+c*s)*sp*go,tz=(-c*f-n*s)*sp*go;
  const k=1-Math.exp(-(W.ground?12:2.6)*dt);W.v[0]+=(tx-W.v[0])*k;W.v[2]+=(tz-W.v[2])*k;W.v[1]-=11*dt;W.wallT-=dt;
  if(W.jump&&playing){if(W.ground){W.v[1]=5;tap(2,0,'floor')}else if(W.wallT>0){W.v=[W.wall[0]*4.6+W.v[0]*0.3,5.2,W.wall[2]*4.6+W.v[2]*0.3];W.wallT=0;tap(3,1,'tiles')}}W.jump=false;
  const was=W.ground,vy=W.v[1];let p=depen(world,W.p,shape).p,mv=mul(W.v,dt);W.ground=false;
  for(let i=0;i<4&&len(mv)>1e-6;i++){const h=sweep(world,p,mv,shape,0.06);if(!h){p=add(p,mv);break}
    // small ledges are stepped over
    if(was&&Math.abs(h.n[1])<0.4&&vy<1){const up=[0,0.18,0];if(!sweep(world,h.pos,up,shape,0.05)){const q=add(h.pos,up),fw=mul([mv[0],0,mv[2]],1-h.t);if(!sweep(world,q,fw,shape,0.05)&&len(fw)>1e-5){p=add(q,fw);break}}}
    p=h.pos;const d=W.v[0]*h.n[0]+W.v[1]*h.n[1]+W.v[2]*h.n[2];if(d<0)W.v=add(W.v,mul(h.n,-d));if(h.n[1]>0.6)W.ground=true;else if(Math.abs(h.n[1])<0.4){W.wall=h.n;W.wallT=0.22}mv=projPlane(mul(mv,1-h.t),h.n)}
  if(W.ground&&!was&&vy<-3)tap(-vy*0.5,0,'floor');W.p=p;if(p[1]<-5)respawn();
  const hs=Math.hypot(W.v[0],W.v[2]),old=W.phase;W.amp+=((W.ground?Math.min(1,hs/3):0)-W.amp)*Math.min(1,dt*9);W.phase+=dt*(hs*2.1);
  if(W.ground&&hs>0.5&&Math.floor(old/Math.PI)!==Math.floor(W.phase/Math.PI)){W.side^=1;tap(0.6+hs*0.15,W.side,'floor')}
  headL=[0,EYE+0.03*W.amp*Math.abs(Math.sin(W.phase)),0];headQ.setFromEuler(new THREE.Euler(W.pitch,0,0));
  player.yaw=W.yaw;player.P=p.slice();player.headLocal=headL;
  // hand placement: planted on the floor going back, lifted coming forward; thrown up in the air
  const vf=-(W.v[0]*n+W.v[2]*c),vs=W.v[0]*c-W.v[2]*n,m=Math.max(0.01,hs);
  W.air=(W.air||0)+((W.ground?0:1)-(W.air||0))*Math.min(1,dt*10);
  handsL=[0,1].map(i=>{const a=W.phase+(i?Math.PI:0),sw=Math.cos(a)*0.27*W.amp,lift=Math.max(0,-Math.sin(a))*0.16*W.amp,sd=i?1:-1,g=[sd*0.25+sw*vs/m,-0.22+0.075+lift,-0.2-sw*vf/m],u=[sd*0.36,0.34,-0.34];return g.map((v,j)=>v+(u[j]-v)*W.air)});
  handQ.forEach((q,i)=>{const sd=i?1:-1;q.setFromEuler(new THREE.Euler(0.25+W.air*2.1,sd*(1.2-W.air*0.8),0,'YXZ'))});fingers.forEach(x=>{x.i=x.g=0.75-W.air*0.65;x.t=0.4})}

// ---------- input ----------
const typing=e=>e.target.closest?.('button');
addEventListener('keydown',e=>{if(!playing)return;if(!typing(e)||e.code!=='Enter'){keys[e.code]=true;if(e.code==='Space'&&!e.repeat)W.jump=true;if(e.repeat)return e.code==='Space'&&e.preventDefault();if(e.code==='KeyV')W.third=!W.third;if(e.code==='KeyL')pressSwitch();if(e.code==='KeyR')respawn();if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Space'&&playing)e.preventDefault()});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
const look=(dx,dy,s)=>{W.yaw-=dx*s;W.pitch=Math.max(-1.45,Math.min(1.45,W.pitch-dy*s))};
const locked=()=>document.pointerLockElement===cv,lock=()=>{try{cv.requestPointerLock?.()?.catch?.(()=>{})}catch(e){}};
addEventListener('mousemove',e=>{if(playing&&(locked()||e.buttons&1))look(e.movementX,e.movementY,locked()?0.0023:0.005)});
function aimSwitch(){const o=headWorld(player),d=new THREE.Vector3(0,0,-1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())),h=sweep(world,o,[d.x*3,d.y*3,d.z*3],[{o:[0,0,0],r:0.06}],0.05);return !!h?.box.btn}
cv.addEventListener('click',()=>{if(!playing)return;if(aimSwitch())pressSwitch();else if(!locked()&&matchMedia('(pointer:fine)').matches)lock()});
let tMove=null,tLook=null;
cv.addEventListener('touchstart',e=>{if(!playing)return;e.preventDefault();for(const t of e.changedTouches){if(t.clientX<innerWidth*0.45&&!tMove)tMove={id:t.identifier,x:t.clientX,y:t.clientY};else if(!tLook)tLook={id:t.identifier,x:t.clientX,y:t.clientY}}},{passive:false});
cv.addEventListener('touchmove',e=>{if(!playing)return;e.preventDefault();for(const t of e.changedTouches){if(t.identifier===tMove?.id){const x=(t.clientX-tMove.x)/60,y=(t.clientY-tMove.y)/60,l=Math.max(1,Math.hypot(x,y));stick.x=x/l;stick.y=y/l}else if(t.identifier===tLook?.id){look(t.clientX-tLook.x,t.clientY-tLook.y,0.006);tLook.x=t.clientX;tLook.y=t.clientY}}},{passive:false});
for(const n of ['touchend','touchcancel'])cv.addEventListener(n,e=>{for(const t of e.changedTouches){if(t.identifier===tMove?.id){tMove=null;stick.x=stick.y=0}if(t.identifier===tLook?.id)tLook=null}});
$('jump').addEventListener('pointerdown',e=>{e.preventDefault();W.jump=true});$('view').onclick=()=>{W.third=!W.third;$('view').blur()};$('menu').onclick=()=>play(false);$('light').onclick=()=>{pressSwitch();$('light').blur()};
document.querySelectorAll('[data-mood]').forEach(b=>b.onclick=()=>{sound();click();setMood(+b.dataset.mood)});
function play(on){playing=on;document.body.classList.toggle('playing',on);if(on){sound();document.activeElement?.blur();if(matchMedia('(pointer:fine)').matches)lock()}else{document.exitPointerLock?.();for(const k in keys)keys[k]=false}}
$('play').onclick=()=>{respawn();play(true)};
(async()=>{const b=$('vr');if(!navigator.xr||!(await navigator.xr.isSessionSupported('immersive-vr').catch(()=>false)))return;b.hidden=false;
  b.onclick=async()=>{sound();try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});renderer.xr.setFoveation(1);await renderer.xr.setSession(s);playing=false;fresh=true;document.body.classList.add('playing');s.addEventListener('end',()=>{document.body.classList.remove('playing');headL=[0,EYE,0];respawn()})}catch(e){$('note').textContent='VR did not start: '+e.message}}})();

// ---------- loop ----------
let last=performance.now(),fresh=false,shown=null;const Y=new THREE.Vector3(0,1,0);
function placeCamera(hw,hq,t){dolly.position.set(...player.P);dolly.rotation.y=player.yaw;
  if(renderer.xr.isPresenting)return;
  if(!playing){ // title view: Fig on the left block of the picture, room behind
    const a=0.55+Math.sin(t*0.25)*0.12,wide=innerWidth>820;dolly.position.set(0,0,0);dolly.rotation.y=0;camera.position.set(hw[0]-Math.sin(a)*1.25,hw[1]+0.12,hw[2]-Math.cos(a)*1.25);camera.lookAt(hw[0],hw[1]-0.14,hw[2]);camera.translateX(wide?0.5:0);camera.translateY(wide?0:-0.3);return}
  if(!W.third){camera.position.set(...headL);camera.quaternion.copy(headQ);return}
  const back=new THREE.Vector3(0.18,0.22,1.9).applyQuaternion(hq),h=sweep(world,hw,back.toArray(),[{o:[0,0,0],r:0.12}],0.08),p=h?h.pos:add(hw,back.toArray());dolly.position.set(0,0,0);dolly.rotation.y=0;camera.position.set(...p);camera.quaternion.copy(hq)}
renderer.setAnimationLoop((_,frame)=>{const now=performance.now(),dt=Math.min(1/30,(now-last)/1000),t=now/1000;last=now;
  if(job){runBake(job);$('bar').style.width=job.progress*100+'%';if(job.done){job=null;showMood()}}
  if(!ready)return;
  if(frame&&renderer.xr.isPresenting){if(fresh){const vp=frame.getViewerPose(renderer.xr.getReferenceSpace());if(vp){const p=vp.transform.position;headL=[p.x,p.y,p.z];fresh=false;respawn()}}vrStep(frame,dt)}else walkStep(dt);
  const vr=renderer.xr.isPresenting,rig=new THREE.Quaternion().setFromAxisAngle(Y,player.yaw),hq=rig.clone().multiply(headQ),hw=headWorld(player);
  if(!vr&&!playing)hq.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.sin(t*0.6)*0.18+0.3,Math.sin(t*0.9)*0.05)));
  const e=new THREE.Euler().setFromQuaternion(hq,'YXZ'),hands=[0,1].map(i=>{const q=rig.clone().multiply(handQ[i]),p=vr?new THREE.Vector3(...player.hands[i].last):new THREE.Vector3(...handsL[i]).applyQuaternion(rig).add(new THREE.Vector3(...player.P));return {q,pos:p}});
  const pose={head:new THREE.Vector3(...hw),headQ:hq,yaw:vr?e.y:player.yaw,hands,fingers,speed:vr?0:Math.hypot(W.v[0],W.v[2]),time:t};poseMonke(self,pose,dt);poseMonke(twin,pose,dt);
  const first=vr||(playing&&!W.third);if(first!==shown){shown=first;showSelf(self,first)}
  probe(hw,dt);const g=sweep(world,hw,[0,-6,0],[{o:[0,0,0],r:0.05}],0.1),gy=(g?g.pos[1]:0.05)-0.05,hgt=hw[1]-gy;for(const b of blob){b.position.set(hw[0],gy+0.006,hw[2]);b.scale.setScalar(0.75+hgt*0.3);b.material.opacity=Math.max(0,1.15-hgt*0.45)}
  placeCamera(hw,hq,t);renderer.render(scene,camera)});
addEventListener('resize',()=>{if(renderer.xr.isPresenting)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
// keep your place when the page updates itself
const start=d=>{respawn();if(d?.p){W.p=d.p;W.yaw=d.yaw}setMood(d?.mood??saved.mood??1)};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({p:W.p,yaw:W.yaw,mood}));if(hot?.ready)hot.ready(start);else start(hot?.data);
window.__game={W,player,setMood,get ready(){return ready},play,keys,pressSwitch,world,renderer,scene,camera};
