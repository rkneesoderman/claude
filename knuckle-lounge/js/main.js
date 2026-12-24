import * as THREE from 'three';
import {createWorld,addBox,sweep,depen,add,mul,len,projPlane,createPlayer,resetPlayer,turnPlayer,stepPlayer,headWorld} from './locomotion.js';
import {initLighting,lightMapIntensity,buildFaces,shade,getBake,runBake,roomGeo} from './lighting.js';
import {initSurfaces,roomMaterial} from './surfaces.js';
import {setAniso,makeDoor,DOOR,sign} from './kit.js';
import lounge from './lounge.js';import trail from './trail.js';import school from './school.js';import backrooms from './backrooms.js';
import {makeMonke,poseMonke,showSelf} from './monke.js';

const $=id=>document.getElementById(id);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.xr.setFoveation(1);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
document.body.prepend(renderer.domElement);const cv=renderer.domElement;
initLighting(renderer);initSurfaces(renderer);
const scene=new THREE.Scene(),dolly=new THREE.Group(),camera=new THREE.PerspectiveCamera(78,innerWidth/innerHeight,0.03,200);dolly.add(camera);scene.add(dolly);

await Promise.race([Promise.all([document.fonts.load('600 40px "Barlow Condensed"'),document.fonts.load('40px Caveat')]).catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);
setAniso(renderer.capabilities.getMaxAnisotropy());
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;   // the trail's shadows are drawn once per mood

// ---------- places: built the first time you go there, then kept ----------
const PLACES={lounge,trail,school,backrooms},SW=[0.34,0.34,0.1];let place=null,world=null;
const swMat=new THREE.MeshBasicMaterial({color:0xa3937a});
function buildPlace(P){if(P.group)return;const G=P.group=new THREE.Group(),w=P.world=createWorld(),solid=(a,b,kind,o={})=>addBox(w,a.map((v,i)=>(v+b[i])/2),a.map((v,i)=>b[i]-v),[0,0,0],{kind,...o});
  scene.add(G);let MR=null;if(P.mirror){MR=P.mirrored=new THREE.Group();MR.scale.z=-1;MR.position.z=2*P.mirror.z;G.add(MR)}
  const both=o=>{G.add(o);if(MR)MR.add(o.clone())};P.mats=[];P.decals=[];P.lamps=[];
  for(const b of P.boxes)solid(b.min,b.max,b.kind);for(const [a,b] of P.glass)solid(a,b,'glass');for(const q of P.ramps||[])addBox(w,q.c,q.size,q.rot,{kind:'wood'});
  if(P.outdoor){w.hf=P.hf;P.build(G,w)}
  else{const TEX=P.textures(),L=P.moods[0],F=buildFaces(L);P.faces=F.faces;P.used=F.used;const geos=roomGeo(L,F.faces,F.used,f=>f.kind!=='mirror');
    for(const m in geos){const mat=roomMaterial(TEX[m],P.trims?.[m]);mat.userData.kind=m;P.mats.push(mat);both(new THREE.Mesh(geos[m],mat))}
    L.light.areas.filter(a=>a.lamp).forEach(a=>{const mat=new THREE.MeshBasicMaterial(),o=new THREE.Mesh(a.n?new THREE.BoxGeometry(a.w,a.d,0.1):new THREE.BoxGeometry(a.w,0.08,a.d),mat);o.position.set(a.x,a.y+(a.n?0:0.03),a.z+(a.n?0.03:0));P.lamps.push(mat);both(o)});
    P.extras?.((o,decal)=>{both(o);if(decal)P.decals.push(o.material)})}
  if(MR){const m=P.mirror,g=new THREE.Mesh(new THREE.PlaneGeometry(m.x1-m.x0,m.y1-m.y0),new THREE.MeshBasicMaterial({color:0xcfd8d6,transparent:true,opacity:0.045}));g.position.set((m.x0+m.x1)/2,(m.y0+m.y1)/2,m.z+0.002);G.add(g);P.twin=makeMonke();P.twin.root.traverse(o=>o.frustumCulled=false);MR.add(P.twin.root)}
  if(P.switch){const p=P.switch.p;solid(p.map((v,i)=>v-SW[i]/2),p.map((v,i)=>v+SW[i]/2),'switch',{btn:true});const b=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.17,SW[2],32),swMat);b.rotation.x=Math.PI/2;b.position.set(...p);both(b);const s=sign('Lights',0.6,0.17,'#1f2224','#e6e1d4');s.position.set(p[0],p[1]+0.34,p[2]-0.04*P.switch.n);s.rotation.y=P.switch.n<0?Math.PI:0;both(s)}
  for(const d of P.doors){G.add(makeDoor(d));if(d.slab){const o=new THREE.Mesh(new THREE.BoxGeometry(1.7,2.7,0.16),P.slabMat);o.position.set(d.x,d.y+1.3,d.z+0.1);o.castShadow=true;G.add(o);addBox(w,[d.x,d.y+1.3,d.z+0.1],[1.7,2.7,0.16],[0,0,0],{kind:'wood'})}}}
let skyMesh;const skyU={top:{value:new THREE.Color()},low:{value:new THREE.Color()},hill:{value:new THREE.Color()},night:{value:0},sunD:{value:new THREE.Vector3(0,1,0)},sunK:{value:1}};
{const m=new THREE.Mesh(new THREE.SphereGeometry(120,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:skyU,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`varying vec3 d;uniform vec3 top,low,hill,sunD;uniform float night,sunK;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
  void main(){vec3 n=normalize(d);float mu=max(dot(n,sunD),0.),y=max(n.y,0.);vec3 c=mix(low,top,1.-exp(-y*3.2));vec3 sc=mix(vec3(1.),low*1.15,.45);c+=sc*sunK*(.10*pow(mu,8.)+.35*pow(mu,90.));c=mix(c,vec3(1.,.95,.86)*(night>.5?1.1:4.),smoothstep(.99955,.9998,mu)*(night>.5?.9:1.));
  vec2 g=n.xz/max(n.y,.02)*220.*.2,gi=floor(g);float s=h(gi);c+=night*step(.988,s)*smoothstep(.2,0.,length(fract(g)-.5))*fract(s*91.)*smoothstep(.08,.35,n.y);
  if(n.y>0.){vec2 p=n.xz/(n.y+.12)*1.35;float q=fb(p+3.),q2=fb(p+3.+sunD.xz*.12),m=smoothstep(.47,.74,q)*smoothstep(.02,.22,n.y);vec3 cl=mix(low*.62,mix(vec3(1.),low,.35)*1.12,clamp(.62+(q-q2)*4.5,0.,1.));cl*=mix(1.,.22,night);c=mix(c,cl,m*.88);}
  float a=atan(n.z,n.x),r1=.075+.05*(fb(vec2(a*3.+9.,1.))-.4)+.004*vn(vec2(a*220.,2.)),r2=.02+.06*(fb(vec2(a*4.,4.))-.4)+.008*vn(vec2(a*170.,7.));c=mix(c,mix(hill,low,.72),smoothstep(r1+.002,r1-.002,n.y));vec3 near=mix(hill*(.75+.5*fb(vec2(a*70.,n.y*150.))),low,.4);c=mix(c,near,smoothstep(r2+.002,r2-.002,n.y));gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`}));m.renderOrder=-1;scene.add(m);skyMesh=m}

// ---------- lighting moods: each is baked once, then switching is instant ----------
let mood=0,job=null,ready=false,trip=0,cool=0;const saved=(()=>{try{return JSON.parse(localStorage.getItem('knuckle-lounge')||'{}')}catch(e){return {}}})();
const press=(k,v)=>document.querySelectorAll(`[data-${k}]`).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]===String(v)));
function setMood(i){if(job||!place)return;mood=(i+3)%3;const L=place.moods[mood];if(place.outdoor)showMood();else{job=getBake(L.id,L,place.faces,L.atlas[0],place.used).job;if(!job)showMood();else if(!ready)$('load').hidden=false}
  try{localStorage.setItem('knuckle-lounge',JSON.stringify({mood,place:place.id}))}catch(e){}}
function showMood(){const P=place,L=P.moods[mood];
  if(P.outdoor){P.setMood(L);hemi.color.set(L.hemi[0]);hemi.groundColor.set(L.hemi[1]);hemi.intensity=L.hemi[2];sunL.color.set(L.sun[1]);sunL.intensity=L.sun[2];const d=P.sunDir(L);sunL.target.position.set(0,0,0);sunL.position.set(...d.map(v=>-v*130));renderer.shadowMap.needsUpdate=true}
  else{const t=getBake(L.id,L,P.faces,L.atlas[0],P.used).tex;for(const m of P.mats){m.lightMap=t;m.lightMapIntensity=lightMapIntensity();m.needsUpdate=true}
    const ar=L.light.areas.filter(a=>a.lamp);P.lamps.forEach((m,i)=>{const a=ar[i],k=a.I?Math.min(1.6,0.75+a.I*0.12):0.025;m.color.setRGB(...a.c.map(v=>v*k))});for(const m of P.decals)m.color.setScalar(L.decal);hemi.intensity=Math.PI;probeT=0}
  sunL.castShadow=!!P.outdoor;scene.fog=L.fog?new THREE.Fog(...L.fog):null;skyU.top.value.set(L.sky[0]);skyU.low.value.set(L.sky[1]);skyU.hill.value.set(L.sky[2]);skyU.night.value=L.night?1:0;{const s=L.sun||L.light?.sun,d=P.outdoor?P.sunDir(L):s?.d;skyU.sunD.value.set(...(d||[0.4,-0.5,0.5]).map(v=>-v)).normalize();skyU.sunK.value=L.night?0.25:1}
  document.querySelectorAll('[data-mood]').forEach((b,i)=>b.textContent=P.moods[i].name);press('mood',mood);press('place',P.id);if(!P.outdoor)photographRooms(P);hum();ready=true;$('load').hidden=true}
// take a small panorama in each room: floors and shiny things reflect it
function photographRooms(P){P.cubes??=P.probes.map(()=>{const t=new THREE.WebGLCubeRenderTarget(P.probes.length>1?128:256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});return {t,c:new THREE.CubeCamera(0.05,150,t)}});
  const seen=self.root.visible,b=blob.visible;self.root.visible=blob.visible=false;for(const m of P.mats){m.userData.u.envK.value=0;m.userData.u.env.value=null}
  P.probes.forEach((p,i)=>{const c=P.cubes[i].c;c.position.set(...p.min.map((v,k)=>k===1?v+1.5:(v+p.max[k])/2));skyMesh.position.copy(c.position);scene.add(c);c.update(renderer,scene);scene.remove(c)});self.root.visible=seen;blob.visible=b;
  for(const m of P.mats){let i=P.probes.findIndex(p=>p.kind===m.userData.kind);const own=i>=0||P.probes.length===1;if(i<0)i=0;const u=m.userData.u,p=P.probes[i];u.env.value=P.cubes[i].t.texture;u.bMin.value.set(...p.min);u.bMax.value.set(...p.max);u.pC.value.copy(P.cubes[i].c.position);u.envK.value=own?1:0.35}}
// go somewhere: cover the view, build it, bake it, then uncover
function travel(id){if(trip||job||!PLACES[id])return;trip=1;ready=false;$('loadName').textContent=PLACES[id].name;$('bar').style.width='0';$('load').hidden=false;
  setTimeout(()=>{if(place?.group)place.group.visible=false;place=PLACES[id];buildPlace(place);place.group.visible=true;world=player.w=place.world;skyMesh.visible=id!=='backrooms';if(place.mirrored)place.group.add(place.mirrored);respawn();trip=0;cool=0.8;setMood(mood)},60)}
function checkDoors(hw,dt){cool-=dt;if(cool>0||!place)return;for(const d of place.doors){const x=hw[0]-d.x,z=hw[2]-d.z,a=x*d.n[0]+z*d.n[1],b=x*d.n[1]-z*d.n[0];if(a>-0.05&&a<0.5&&Math.abs(b)<DOOR.w/2&&hw[1]<(d.y||0)+DOOR.h+0.4){click();travel(d.to);return}}}

// The monke is lit by the same lamps: measure the light where it stands, a few times a second.
const hemi=new THREE.HemisphereLight(0xffffff,0x888888,Math.PI),sunL=new THREE.DirectionalLight(0xffffff,0);scene.add(hemi,sunL,sunL.target);let probeT=0;
sunL.shadow.mapSize.set(4096,4096);Object.assign(sunL.shadow.camera,{left:-82,right:82,top:82,bottom:-82,near:10,far:260});sunL.shadow.bias=-0.0006;sunL.shadow.normalBias=0.06;
const want={up:new THREE.Color(1,1,1),dn:new THREE.Color(.5,.5,.5),sun:0};
function probe(p,dt){if(place.outdoor)return;probeT-=dt;const lt=place.moods[mood].light;if(probeT<=0){probeT=0.12;const near=place.moods[mood].boxes.filter(b=>b.max[0]>p[0]-13&&b.min[0]<p[0]+13&&b.max[2]>p[2]-13&&b.min[2]<p[2]+13),LN={...place.moods[mood],boxes:near,light:{...lt,sun:null}},q={ls:4,ao:10};
    const s=n=>shade(LN,p,n,q),u=s([0,1,0]),d=s([0,-1,0]),w=[s([1,0,0]),s([-1,0,0]),s([0,0,1]),s([0,0,-1])],av=[0,1,2].map(k=>w.reduce((t,c)=>t+c[k],0)/4);
    want.up.setRGB(...[0,1,2].map(k=>0.06+u[k]*0.6+av[k]*0.7));want.dn.setRGB(...[0,1,2].map(k=>0.05+d[k]*0.4+av[k]*0.65));
    if(lt.sun){want.sun=shade({...LN,light:{...lt,areas:[]}},p,lt.sun.d.map(v=>-v),{direct:true})[0]/lt.sun.c[0];sunL.color.setRGB(...lt.sun.c)}else want.sun=0}
  const k=Math.min(1,dt*7);hemi.color.lerp(want.up,k);hemi.groundColor.lerp(want.dn,k);sunL.intensity+=(want.sun*2-sunL.intensity)*k;if(lt.sun){sunL.target.position.set(...p);sunL.position.set(...p.map((v,i)=>v-lt.sun.d[i]*10))}}

// ---------- monke: you, and the you in the mirror ----------
const self=makeMonke();scene.add(self.root);self.root.traverse(o=>o.frustumCulled=false);
const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(0,0,0,.6)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);return m})();

// ---------- sound and rumble ----------
let ac=null;const pads=[null,null],tapCD=[0,0];
const sound=()=>{try{ac??=new AudioContext();ac.resume()}catch(e){}};
function tap(speed,i,kind){haptic(i,Math.min(1,0.15+speed*0.15),35);if(!ac)return;const t=ac.currentTime,v=Math.min(1,0.12+speed*0.2),o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=i?0.4:-0.4;
  const f={floor:360,tiles:520,wood:230,plaster:170,boards:250,glass:700,mirror:700}[kind]||120;o.type='triangle';o.frequency.setValueAtTime(f*(0.92+Math.random()*0.16),t);o.frequency.exponentialRampToValueAtTime(f*0.45,t+0.07);g.gain.setValueAtTime(v*0.4,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.1);o.connect(g).connect(p).connect(ac.destination);o.start(t);o.stop(t+0.11)}
function click(){if(!ac)return;[440,660].forEach((f,k)=>{const t=ac.currentTime+k*0.06,o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.15);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+0.16)})}
function haptic(i,s,ms){try{pads[i]?.hapticActuators?.[0]?.pulse(s,ms)?.catch?.(()=>{})}catch(e){}}
let buzz=null;function hum(){if(!ac)return;if(!buzz){const o=ac.createOscillator(),p=ac.createOscillator(),f=ac.createBiquadFilter();buzz=ac.createGain();o.type='sawtooth';o.frequency.value=120;p.frequency.value=60;f.type='lowpass';f.frequency.value=420;buzz.gain.value=0;o.connect(f);p.connect(f);f.connect(buzz).connect(ac.destination);o.start();p.start()}buzz.gain.setTargetAtTime(place?.hum?[0.022,0.014,0.006][mood]:0,ac.currentTime,0.3)}
// falling water gets louder as you come closer
let rush=null;function roar(hw){if(!ac)return;const f=place?.falls,v=f&&ready?Math.min(0.32,3.2/(8+Math.hypot(hw[0]-f[0],hw[1]-f[1],hw[2]-f[2])**2)*2.2):0;if(!rush){if(!v)return;const n=ac.sampleRate*3,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=l*0.86+(Math.random()*2-1)*0.14;d[i]=l*2.4}const s=ac.createBufferSource(),q=ac.createBiquadFilter();s.buffer=b;s.loop=true;q.type='lowpass';q.frequency.value=2600;rush=ac.createGain();rush.gain.value=0;s.connect(q).connect(rush).connect(ac.destination);s.start()}rush.gain.setTargetAtTime(v,ac.currentTime,0.25)}
let swCD=0;function pressSwitch(){const n=performance.now();if(n-swCD<500)return;swCD=n;click();setMood(mood+1)}

// ---------- player ----------
const player=createPlayer(createWorld(),{maxJumpSpeed:6.5,jumpMultiplier:1.25,bodyDrop:0.38});
let headL=[0,1.2,0],handsL=[[-0.25,0.8,-0.25],[0.25,0.8,-0.25]];const headQ=new THREE.Quaternion(),handQ=[new THREE.Quaternion(),new THREE.Quaternion()],fingers=[0,1].map(()=>({i:0.2,g:0.2,t:0}));
function respawn(){const s=place.spawn;player.yaw=s.yaw;resetPlayer(player,s.p,headL,handsL);W.yaw=s.yaw;W.pitch=0;W.v=[0,0,0];W.p=[s.p[0],s.p[1]-0.65,s.p[2]]}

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
  if(headWorld(player)[1]<-20)respawn()}

// Keyboard, mouse and touch: Fig gallops on his knuckles, and can kick off walls.
const EYE=0.42,shape=[{o:[0,0,0],r:0.22},{o:[0,0.27,0],r:0.2}],W={p:[0,0.3,0],v:[0,0,0],yaw:0,pitch:0,ground:false,wall:null,wallT:0,phase:0,amp:0,third:false,jump:false,side:0};
const keys={},stick={x:0,y:0};let playing=false;
function walkStep(dt){const f=Math.max(-1,Math.min(1,(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y)),s=Math.max(-1,Math.min(1,(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x));
  const c=Math.cos(W.yaw),n=Math.sin(W.yaw),l=Math.max(1,Math.hypot(f,s)),sp=(keys.ShiftLeft||keys.ShiftRight||Math.hypot(stick.x,stick.y)>0.95?5.6:3.2)/l,go=playing?1:0,tx=(-n*f+c*s)*sp*go,tz=(-c*f-n*s)*sp*go;
  const k=1-Math.exp(-(W.ground?12:2.6)*dt);W.v[0]+=(tx-W.v[0])*k;W.v[2]+=(tz-W.v[2])*k;W.v[1]-=11*dt;W.wallT-=dt;
  W.air0=W.ground?0:(W.air0||0)+dt;if(W.jump){W.jump=false;W.want=0.14}W.want=(W.want||0)-dt;   // a press just before landing, or just after leaving a ledge, still counts
  if(W.want>0&&playing){if(W.air0<0.1){W.want=0;W.air0=1;W.v[1]=5;tap(2,0,'floor')}else if(W.wallT>0){W.want=0;W.v=[W.wall[0]*4.6+W.v[0]*0.3,5.2,W.wall[2]*4.6+W.v[2]*0.3];W.wallT=0;tap(3,1,'tiles')}}
  const was=W.ground,vy=W.v[1];let p=depen(world,W.p,shape).p,mv=mul(W.v,dt);W.ground=false;
  for(let i=0;i<4&&len(mv)>1e-6;i++){const h=sweep(world,p,mv,shape,0.06);if(!h){p=add(p,mv);break}
    // small ledges are stepped over
    if(was&&Math.abs(h.n[1])<0.4&&vy<1){const up=[0,0.24,0];if(!sweep(world,h.pos,up,shape,0.05)){const q=add(h.pos,up),fw=mul([mv[0],0,mv[2]],1-h.t);if(!sweep(world,q,fw,shape,0.05)&&len(fw)>1e-5){p=add(q,fw);break}}}
    p=add(h.pos,mul(h.n,0.002));const d=W.v[0]*h.n[0]+W.v[1]*h.n[1]+W.v[2]*h.n[2];if(d<0)W.v=add(W.v,mul(h.n,-d));if(h.n[1]>0.6)W.ground=true;else if(Math.abs(h.n[1])<0.4){W.wall=h.n;W.wallT=0.22}mv=projPlane(mul(mv,1-h.t),h.n)}
  if(W.ground&&!was&&vy<-3)tap(-vy*0.5,0,'floor');
  if(was&&!W.ground&&W.v[1]<1){const d=sweep(world,p,[0,-0.3,0],shape,0.04);if(d&&d.n[1]>0.6){p=d.pos;W.ground=true;W.v[1]=0}}   // stay planted going downhill
  if(W.ground&&!tx&&!tz&&Math.hypot(W.v[0],W.v[2])<0.4)W.v=[0,0,0];                                                       // and do not creep on slopes
  W.p=p;if(p[1]<-20)respawn();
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
addEventListener('keydown',e=>{if(!playing)return;if(!typing(e)||e.code!=='Enter'){keys[e.code]=true;if(e.code==='Space'&&!e.repeat)W.jump=true;if(e.repeat)return e.code==='Space'&&e.preventDefault();if(e.code==='KeyV')W.third=!W.third;if(e.code==='KeyL')pressSwitch();if(e.code==='KeyR')respawn();const dg=/^Digit([1-4])$/.exec(e.code);if(dg)travel(Object.keys(PLACES)[dg[1]-1]);if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()}});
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
document.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{sound();click();travel(b.dataset.place)});
function play(on){playing=on;document.body.classList.toggle('playing',on);if(on){sound();hum();document.activeElement?.blur();if(matchMedia('(pointer:fine)').matches)lock()}else{document.exitPointerLock?.();for(const k in keys)keys[k]=false}}
$('play').onclick=()=>{respawn();play(true)};
(async()=>{const b=$('vr');if(!navigator.xr||!(await navigator.xr.isSessionSupported('immersive-vr').catch(()=>false)))return;b.hidden=false;
  b.onclick=async()=>{sound();try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});renderer.xr.setFoveation(1);await renderer.xr.setSession(s);playing=false;fresh=true;document.body.classList.add('playing');hum();s.addEventListener('end',()=>{document.body.classList.remove('playing');headL=[0,EYE,0];respawn()})}catch(e){$('note').textContent='VR did not start: '+e.message}}})();

// ---------- loop ----------
let last=performance.now(),fresh=false,shown=null;const Y=new THREE.Vector3(0,1,0),ZZ=new THREE.Vector3(0,0,1),ZV=new THREE.Vector3();
// while a place loads in VR you see a calm purple room with its name
const veilScene=new THREE.Scene(),veil=new THREE.Group();veilScene.background=new THREE.Color(0x15171a);veilScene.add(veil);{const s=sign('Loading',1.4,0.4,'','#e6e1d4');s.name='s';veil.add(s)}
function vrView(frame){const vp=frame.getViewerPose(renderer.xr.getReferenceSpace());if(!vp)return;const {position:p,orientation:o}=vp.transform;headL=[p.x,p.y,p.z];headQ.set(o.x,o.y,o.z,o.w);const q=new THREE.Quaternion().setFromAxisAngle(Y,player.yaw).multiply(headQ);veil.children[0].quaternion.copy(q);veil.children[0].position.set(0,0,-1.8).applyQuaternion(q).add(ZV.set(...headWorld({...player,headLocal:headL})))}
function placeCamera(hw,hq,t){dolly.position.set(...player.P);dolly.rotation.y=player.yaw;
  if(renderer.xr.isPresenting)return;
  if(!playing){ // title view: Fig on the left block of the picture, room behind
    const a=player.yaw+0.5+Math.sin(t*0.25)*0.12,wide=innerWidth>820;dolly.position.set(0,0,0);dolly.rotation.y=0;camera.position.set(hw[0]-Math.sin(a)*1.3,hw[1]+0.1,hw[2]-Math.cos(a)*1.3);camera.lookAt(hw[0],hw[1]-0.14,hw[2]);camera.translateX(wide?0.5:0);camera.translateY(wide?0:-0.3);return}
  if(!W.third){camera.position.set(...headL);camera.quaternion.copy(headQ);return}
  const back=new THREE.Vector3(0.18,0.22,1.9).applyQuaternion(hq),h=sweep(world,hw,back.toArray(),[{o:[0,0,0],r:0.12}],0.08),p=h?h.pos:add(hw,back.toArray());dolly.position.set(0,0,0);dolly.rotation.y=0;camera.position.set(...p);camera.quaternion.copy(hq)}
renderer.setAnimationLoop((_,frame)=>{const now=performance.now(),dt=Math.min(1/30,(now-last)/1000),t=now/1000;last=now;
  if(job){runBake(job);$('bar').style.width=job.progress*100+'%';if(job.done){job=null;showMood()}}
  const cover=!ready;veil.visible=cover&&renderer.xr.isPresenting;
  if(!ready){if(veil.visible){if(frame)vrView(frame);dolly.position.set(...player.P);dolly.rotation.y=player.yaw;renderer.render(veilScene,camera)}return}
  if(frame&&renderer.xr.isPresenting){if(fresh){const vp=frame.getViewerPose(renderer.xr.getReferenceSpace());if(vp){const p=vp.transform.position;headL=[p.x,p.y,p.z];fresh=false;respawn()}}vrStep(frame,dt)}else walkStep(dt);
  const vr=renderer.xr.isPresenting,rig=new THREE.Quaternion().setFromAxisAngle(Y,player.yaw),hq=rig.clone().multiply(headQ),hw=headWorld(player);
  if(!vr&&!playing)hq.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.sin(t*0.6)*0.18+0.3,Math.sin(t*0.9)*0.05)));
  const e=new THREE.Euler().setFromQuaternion(hq,'YXZ'),hands=[0,1].map(i=>{const q=rig.clone().multiply(handQ[i]),p=vr?new THREE.Vector3(...player.hands[i].last):new THREE.Vector3(...handsL[i]).applyQuaternion(rig).add(new THREE.Vector3(...player.P));return {q,pos:p}});
  const pose={head:new THREE.Vector3(...hw),headQ:hq,yaw:vr?e.y:player.yaw,hands,fingers,speed:vr?0:Math.hypot(W.v[0],W.v[2]),time:t};poseMonke(self,pose,dt);if(place.twin)poseMonke(place.twin,pose,dt);if(playing||vr)checkDoors(hw,dt);
  const first=vr||(playing&&!W.third);if(first!==shown){shown=first;showSelf(self,first)}
  probe(hw,dt);const g=sweep(world,hw,[0,-6,0],[{o:[0,0,0],r:0.05}],0.1),gy=(g?g.pos[1]:0.05)-0.05,hgt=hw[1]-gy;blob.position.set(hw[0],gy+0.02,hw[2]);blob.scale.setScalar(0.85+hgt*0.3);blob.material.opacity=Math.max(0,1.15-hgt*0.45);blob.visible=!!g;if(g)blob.quaternion.setFromUnitVectors(ZZ,ZV.set(...g.n));skyMesh.position.set(...hw);
  if(!ready)return;
  place.tick?.(t,vr);roar(hw);placeCamera(hw,hq,t);renderer.render(scene,camera)});
addEventListener('resize',()=>{if(renderer.xr.isPresenting)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
// keep your place when the page updates itself
const start=d=>{mood=d?.mood??saved.mood??1;travel(PLACES[d?.place]?d.place:PLACES[saved.place]?saved.place:'lounge')};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({mood,place:place?.id}));if(hot?.ready)hot.ready(start);else start(hot?.data);
window.__game={W,player,setMood,travel,get ready(){return ready},get place(){return place},play,keys,pressSwitch,renderer,scene,camera};
