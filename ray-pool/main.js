'use strict';
{
const $=i=>document.getElementById(i),canvas=$('c'),fail=t=>{$('msg').textContent=t;$('msg').hidden=false};
const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,powerPreference:'high-performance',xrCompatible:!!navigator.xr});
const touchy=matchMedia('(pointer:coarse)').matches,opt=new URLSearchParams(location.search);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
if(!gl)fail('This page needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.');else start();

function start(){
// ---------- GPU setup ----------
function program(vs,fs){const p=gl.createProgram(),sh=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].map(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);return h});
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(sh.map(h=>gl.getShaderInfoLog(h)).join('\n')||gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}return{p,u}}
let T,B,L,G;try{T=program(VS_FULL,FS_TRACE);B=program(VS_FULL,FS_BLIT);L=program(VS_BEAM,FS_BEAM);G=program(VS_SIGN,FS_SIGN)}catch(e){console.error(e);return fail('This graphics chip could not run the ray tracer.')}
const empty=gl.createVertexArray(),beamVAO=gl.createVertexArray(),beamBuf=gl.createBuffer(),MAXV=6*400,beamData=new Float32Array(MAXV*12);let beamN=0;
gl.bindVertexArray(beamVAO);gl.bindBuffer(gl.ARRAY_BUFFER,beamBuf);gl.bufferData(gl.ARRAY_BUFFER,beamData.byteLength,gl.DYNAMIC_DRAW);
for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12)}
const tex=(f)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,f],[gl.TEXTURE_MAG_FILTER,f],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
const waterT=tex(gl.LINEAR);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,N,N);
const fbo=gl.createFramebuffer();let target=null,depth=null,tw=0,th=0;
function ensure(w,h){if(w<=tw&&h<=th)return;tw=Math.max(w,tw);th=Math.max(h,th);if(target){gl.deleteTexture(target);gl.deleteRenderbuffer(depth)}
  target=tex(gl.LINEAR);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,tw,th);depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,tw,th);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)}

// ---------- matrices ----------
const mmul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const rigidInv=m=>{const o=new Float32Array(16);for(let i=0;i<3;i++){for(let j=0;j<3;j++)o[i*4+j]=m[j*4+i];o[12+i]=-(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14])}o[15]=1;return o};
const pose=(yaw,pitch,p)=>{const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);return new Float32Array([a,0,-b,0,b*d,c,a*d,0,b*c,-d,a*c,0,p[0],p[1],p[2],1])};
const pos=m=>[m[12],m[13],m[14]],fwd=m=>V.norm([-m[8],-m[9],-m[10]]);

// ---------- state ----------
const me={p:[.15,1.6,3.05],yaw:.0,pitch:-.25,goal:null},keys=new Set();
const rig={p:[0,0,2],yaw:0};
let dim=0,sunEl=37,rays=touchy?5:7,beamOn=false,session=null,refSpace=null,T0=performance.now(),last=0,time=0,wAcc=0,pAcc=0;
let scale=+opt.get('scale')||(touchy?.5:.75);const fixed=opt.has('scale');
$('rays').value=rays;$('raysO').value=rays;
if(touchy)$('tip').textContent='Drag a ball to throw it. Drag anywhere else to look. Tap the floor to walk.';

// ---------- light for the time of day ----------
let sunState;
function setSun(){
  const e=sunEl*Math.PI/180,az=.72,c=Math.cos(e),hi=clamp((sunEl-2)/28,0,1),day=clamp((sunEl+8)/20,0,1),up=clamp((sunEl+1)/5,0,1);
  const sunC=V.mul(mix([1,.36,.12],[1,.86,.68],Math.sqrt(hi)),up*(2.2+3.2*hi));
  const zen=mix([.006,.012,.04],mix([.16,.22,.42],[.2,.46,.92],hi),day),hor=mix([.02,.03,.07],mix([1,.45,.25],[.72,.86,.98],hi),day);
  sunState={dir:[Math.sin(az)*c,Math.sin(Math.max(e,.02)),-Math.cos(az)*c],sunC,zen,hor,base:V.add(V.add(V.mul(zen,.1),V.mul(hor,.13)),sunC,.022),night:1-day,exp:1.15+(1-day)*.9,lamp:V.mul([1,.55,.2],.35+(1-day)*.75+(1-hi)*.25)};
  sunState.dir=V.norm(sunState.dir)}
setSun();

// ---------- sound ----------
let ac=null,sound=true,lastS=0;
function audio(){if(!ac)try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch{}ac?.resume?.()}
onHit=(b,v,what)=>{
  if(!ac||!sound)return;const t=ac.currentTime;if(t-lastS<.03)return;lastS=t;
  const g=ac.createGain(),o=ac.createOscillator(),pan=ac.createStereoPanner(),vol=clamp(v*.05,.01,.25);pan.pan.value=clamp(b.p[0]/4,-.8,.8);
  o.connect(g).connect(pan).connect(ac.destination);
  if(what==='water'){o.frequency.setValueAtTime(180+30/b.r,t);o.frequency.exponentialRampToValueAtTime(700,t+.14);g.gain.setValueAtTime(vol*1.4,t);g.gain.exponentialRampToValueAtTime(1e-4,t+.25);o.start(t);o.stop(t+.26)}
  else{const f=b.k===4?110:(b.k===2?330:240)/b.r;o.type=b.k===4?'sine':'triangle';o.frequency.value=f;const d=b.k===4?.12:b.k===1?.7:.3;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(1e-4,t+d);o.start(t);o.stop(t+d)}};

// ---------- drawing ----------
const bS=new Float32Array(40),bM=new Float32Array(40);
function uploadScene(){
  let n=0;for(const b of balls){bS.set([...b.p,b.r],n*4);bM.set([...b.c,b.k],n*4);n++}
  if(session)for(const h of hands)if(h&&n<10){bS.set([...h.p,.032],n*4);bM.set([.95,.3,.2,0],n*4);n++}
  const u=T.u,q=balls[5].q,[x,y,z,w]=q;gl.useProgram(T.p);
  gl.uniform4fv(u.S,bS);gl.uniform4fv(u.M,bM);gl.uniform1i(u.uN,n);
  gl.uniformMatrix3fv(u.uBeach,false,[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]);
  gl.uniform3fv(u.uSun,sunState.dir);gl.uniform3fv(u.uSunC,sunState.sunC);gl.uniform3fv(u.uZen,sunState.zen);gl.uniform3fv(u.uHor,sunState.hor);gl.uniform3fv(u.uBase,sunState.base);
  gl.uniform3fv(u.uLamp,balls[2].p);gl.uniform3fv(u.uLampC,sunState.lamp);gl.uniform1f(u.uExp,sunState.exp*(1-.55*dim));gl.uniform1f(u.uNight,sunState.night);gl.uniform1f(u.uT,time);
  gl.uniform1i(u.uSteps,session?Math.min(rays,5):rays);gl.uniform1i(u.uGloss,session||touchy?0:1);gl.uniform1i(u.uWater,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,waterT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,N,gl.RGBA,gl.FLOAT,WTEX);
  gl.bindBuffer(gl.ARRAY_BUFFER,beamBuf);if(beamN)gl.bufferSubData(gl.ARRAY_BUFFER,0,beamData,0,beamN*12)}
function drawView(cam,P,out,vx,vy,vw,vh){
  const w=Math.max(8,Math.round(vw*scale)),h=Math.max(8,Math.round(vh*scale));
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.ALWAYS);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.useProgram(T.p);gl.bindTexture(gl.TEXTURE_2D,waterT);gl.uniformMatrix4fv(T.u.uCam,false,cam);gl.uniform4f(T.u.uProj,P[0],P[5],P[8],P[9]);gl.uniform2f(T.u.uZ,P[10],P[14]);gl.uniform1f(T.u.uPix,1/(P[5]*h));
  gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3);
  const VP=mmul(P,rigidInv(cam));gl.depthFunc(gl.LEQUAL);gl.depthMask(false);
  if(session&&sign.show){gl.useProgram(G.p);gl.depthMask(true);gl.bindTexture(gl.TEXTURE_2D,sign.tex);gl.uniformMatrix4fv(G.u.uVP,false,VP);gl.uniformMatrix4fv(G.u.uM,false,sign.m);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthMask(false)}
  if(beamN){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(L.p);gl.uniformMatrix4fv(L.u.uVP,false,VP);gl.uniform3fv(L.u.uEye,pos(cam));gl.bindVertexArray(beamVAO);gl.drawArrays(gl.TRIANGLES,0,beamN);gl.disable(gl.BLEND)}
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,out);gl.viewport(vx,vy,vw,vh);
  gl.useProgram(B.p);gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform4f(B.u.uR,0,0,w/tw,h/th);gl.uniform2f(B.u.uPx,1/tw,1/th);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3)}

// ---------- beams ----------
function quad(a,b,w,c){if(beamN+6>MAXV)return;for(const[s,e]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){beamData.set([...a,...b,s,e,w,...c],beamN*12);beamN++}}
const seg=(a,b,c)=>quad(a,b,Math.min(...c)<.3?.011:.016,c);
const spot=(p,n,c)=>{const u=V.norm(V.cross(n,Math.abs(n[1])>.5?[1,0,0]:[0,1,0])),q=V.add(p,n,.004);quad(V.add(q,u,-.05),V.add(q,u,.05),-.05,c)};

// ---------- screen controls ----------
let ptr=null,aim=[0,-.1],grab=null;
const proj=()=>{const a=innerWidth/innerHeight,f=1/Math.tan((a<1?78:62)*Math.PI/360),n=.05,r=60;return new Float32Array([f/a,0,0,0,0,f,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0])};
const ndc=e=>[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2];
function ray(q){const m=pose(me.yaw,me.pitch,me.p),P=proj(),x=q[0]/P[0],y=q[1]/P[5];return{o:me.p,d:V.norm([m[0]*x+m[4]*y-m[8],m[1]*x+m[5]*y-m[9],m[2]*x+m[6]*y-m[10]])}}
function solidBall(o,d){let r=cast(o,d);if(r.id==='water'){const s=cast(V.add(r.p,d,.003),d);if(s.id==='ball')return s}return r}
canvas.onpointerdown=e=>{if(ptr)return;audio();canvas.focus();canvas.setPointerCapture(e.pointerId);aim=ndc(e);const r=ray(aim),h=solidBall(r.o,r.d);ptr={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0,hit:h};
  if(h.id==='ball'){const b=h.ball;grab={ball:b,dist:clamp(V.dot(V.sub(b.p,r.o),r.d),.5,3.2)};b.held={target:[...b.p]}}};
canvas.onpointermove=e=>{if(!ptr||e.pointerId===ptr.id)aim=ndc(e);if(!ptr||e.pointerId!==ptr.id)return;const dx=e.clientX-ptr.x,dy=e.clientY-ptr.y;ptr.x=e.clientX;ptr.y=e.clientY;ptr.moved+=Math.abs(dx)+Math.abs(dy);
  if(!grab&&ptr.moved>6){me.yaw+=dx*.0035;me.pitch=clamp(me.pitch+dy*.0035,-1.45,1.45)}};
function drop(){if(grab){if(grab.ball.held)grab.ball.held=null;grab=null}}
canvas.onpointerup=canvas.onpointercancel=e=>{if(!ptr||e.pointerId!==ptr.id)return;if(!grab&&ptr.moved<=6&&e.type==='pointerup'&&['floor','pool','water','bench'].includes(ptr.hit.id))me.goal=[ptr.hit.p[0],ptr.hit.p[2]];ptr=null;drop()};
canvas.addEventListener('wheel',e=>{e.preventDefault();if(grab)grab.dist=clamp(grab.dist-e.deltaY*.002,.5,6)},{passive:false});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.ctrlKey||e.metaKey||e.altKey)return;keys.add(e.code);if(e.code==='KeyB')$('beam').click();if(e.code==='KeyR')$('reset').click();if(e.code==='KeyG')$('grav').click()});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
const press=(b,v)=>$(b).setAttribute('aria-pressed',v);
$('beam').onclick=()=>{beamOn=!beamOn;press('beam',beamOn);if(beamOn)$('tip').textContent='Aim the beam at a glass ball, off centre, to split it. Mirrors bounce it.'};
$('grav').onclick=()=>{zeroG=!zeroG;press('grav',zeroG);if(zeroG)for(const b of balls)b.v=V.add(b.v,[(Math.random()-.5)*.3,.25+Math.random()*.4,(Math.random()-.5)*.3])};
const doReset=()=>{drop();for(const h of hands)if(h)h.ball=null;resetBalls()};
$('reset').onclick=doReset;$('snd').onclick=()=>{sound=!sound;press('snd',sound);audio()};
$('sun').oninput=e=>{sunEl=+e.target.value;setSun()};$('rays').oninput=e=>{rays=+e.target.value;$('raysO').value=rays};

// Keep feet out of walls, columns and the bench; step down into the pool. Returns the floor height there.
function solid(p,r=.25){p[0]=clamp(p[0],ROOM.x0+r,ROOM.x1-r);p[2]=clamp(p[2],ROOM.z0+r,ROOM.z1-r);
  for(const[x,z]of ROOM.cols){const a=p[0]-x,b=p[2]-z,l=Math.hypot(a,b)||1,s=ROOM.cr+r;if(l<s){p[0]=x+a/l*s;p[2]=z+b/l*s}}
  const x0=ROOM.b0[0]-r,x1=ROOM.b1[0]+r,z0=ROOM.b0[2]-r,z1=ROOM.b1[2]+r;if(p[0]>x0&&p[0]<x1&&p[2]>z0&&p[2]<z1){const d=[p[0]-x0,x1-p[0],p[2]-z0,z1-p[2]],k=d.indexOf(Math.min(...d));if(k===0)p[0]=x0;else if(k===1)p[0]=x1;else if(k===2)p[2]=z0;else p[2]=z1}}
const ground=(x,z)=>inPool(x,z)?-ROOM.pd:0;
function walk(dt){
  const k=(a,b)=>keys.has(a)||keys.has(b)?1:0;let f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'),s=k('KeyD','')-k('KeyA','');me.yaw+=(k('ArrowLeft','KeyQ')-k('ArrowRight','KeyE'))*dt*1.6;
  if(f||s){me.goal=null;const l=Math.hypot(f,s),v=2.1*dt/l,c=Math.cos(me.yaw),n=Math.sin(me.yaw);me.p[0]+=(-n*f+c*s)*v;me.p[2]+=(-c*f-n*s)*v}
  if(me.goal){const x=me.goal[0]-me.p[0],z=me.goal[1]-me.p[2],l=Math.hypot(x,z),v=Math.min(l,2.1*dt),ox=me.p[0],oz=me.p[2];if(l<.08)me.goal=null;else{me.p[0]+=x/l*v;me.p[2]+=z/l*v;solid(me.p);if(Math.hypot(me.p[0]-ox,me.p[2]-oz)<v*.2)me.goal=null}}
  solid(me.p);me.p[1]+=(ground(me.p[0],me.p[2])+1.6-me.p[1])*(1-Math.exp(-dt*7))}

// ---------- headset ----------
const sign={show:true,tex:null,m:pose(-.5,0,[1.5,1.45,.2])};
{const c=document.createElement('canvas');c.width=1100;c.height=800;const x=c.getContext('2d');
  const paint=()=>{x.fillStyle='#0a7d8c';x.fillRect(0,0,1100,800);x.fillStyle='#f7f5ee';x.fillRect(16,16,1068,768);x.fillStyle='#073f49';x.font='400 104px Limelight,serif';x.fillText('Ray Pool',64,138);
    [['Grip','grab a ball, near or far. Let go to throw.'],['Trigger','shine a light beam'],['Left stick','walk, even into the pool'],['Right stick','turn. Up and down moves the sun.'],['A or X','put the balls back'],['B or Y','zero gravity'],['Bare hands','pinch to grab, or to shine']].forEach(([a,b],i)=>{const y=226+i*80;x.fillStyle='#c93320';x.font='700 42px Figtree,sans-serif';x.fillText(a,64,y);x.fillStyle='#073f49';x.font='500 38px Figtree,sans-serif';x.fillText(b,310,y)});
    if(!sign.tex)sign.tex=tex(gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,sign.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)};
  paint();document.fonts?.load?.('400 40px Limelight').then(()=>document.fonts.load('700 40px Figtree')).then(paint).catch(()=>{})}
const rigM=()=>pose(rig.yaw,0,rig.p);
const buzz=(s,a,t)=>{try{s.gamepad?.hapticActuators?.[0]?.pulse?.(a,t)}catch{}};
function tryGrab(h){ // nearest ball in reach, or the one pointed at
  let best=null,bd=.12;for(const b of balls){const d=V.len(V.sub(b.p,h.p))-b.r;if(d<bd&&!b.held){bd=d;best=b}}
  if(!best){let ba=.16;for(const b of balls){if(b.held)continue;const v=V.sub(b.p,h.o),l=V.len(v),a=Math.acos(clamp(V.dot(v,h.d)/l,-1,1))-b.r/l;if(a<ba){ba=a;best=b}}}
  if(!best)return false;h.ball=best;best.held={target:[...h.p],hand:h};buzz(h.src,.6,40);return true}
function letGo(h){if(h.ball){if(h.ball.held?.hand===h){h.ball.held=null;h.ball.v=V.mul(h.v,1.25)}h.ball=null;h.free=false;setTimeout(()=>h.free=true,250)}}
function readHands(frame,dt,head){
  const src=[...session.inputSources].filter(s=>s.targetRayMode==='tracked-pointer').slice(0,2),M=rigM();
  for(const h of hands)if(h&&!src.includes(h.src))letGo(h);
  hands=src.map(s=>{
    let h=hands.find(x=>x&&x.src===s);const fresh=!h;if(!h)h={src:s,v:[0,0,0],p:[0,-9,0],o:[0,-9,0],d:[0,0,-1],free:true,b:[],pinch:false};
    const rp=frame.getPose(s.targetRaySpace,refSpace);if(rp){const m=mmul(M,rp.transform.matrix);h.o=pos(m);h.d=fwd(m)}
    const gs=s.hand?s.hand.get('index-finger-tip'):s.gripSpace,gp=gs&&(s.hand?frame.getJointPose?.(gs,refSpace):frame.getPose(gs,refSpace)),np=gp?pos(mmul(M,gp.transform.matrix)):h.o;
    if(!fresh&&dt>0)h.v=V.add(V.mul(h.v,.6),V.sub(np,h.p),.4/dt);h.p=np;
    const b=s.gamepad?.buttons||[],now=[0,1,4,5].map(i=>!!b[i]?.pressed),was=h.b;h.b=now;
    if(s.hand){h.shine=h.pinch&&!h.ball}
    else{h.shine=now[0];if(now[1]&&!was[1])tryGrab(h);if(!now[1]&&was[1])letGo(h);if(now[2]&&!was[2]){doReset();buzz(s,.4,30)}if(now[3]&&!was[3]){$('grav').click();buzz(s,.4,30)}}
    const ax=s.gamepad?.axes||[],x=ax[2]||0,y=ax[3]||0;
    if(!s.hand){
      if(s.handedness==='left'){if(Math.hypot(x,y)>.15){const f=fwd(head),l=Math.hypot(f[0],f[2])||1,fx=f[0]/l,fz=f[2]/l,v=1.8*dt;const p=pos(head),q=[p[0]+(-fx*y-fz*x)*v,0,p[2]+(-fz*y+fx*x)*v];solid(q);rig.p[0]+=q[0]-p[0];rig.p[2]+=q[2]-p[2]}}
      else{if(Math.abs(x)>.7&&!h.turned){h.turned=true;const a=-Math.sign(x)*Math.PI/6,p=pos(head),c=Math.cos(a),n=Math.sin(a),dx=rig.p[0]-p[0],dz=rig.p[2]-p[2];rig.p[0]=p[0]+c*dx+n*dz;rig.p[2]=p[2]-n*dx+c*dz;rig.yaw+=a}
        if(Math.abs(x)<.4)h.turned=false;if(Math.abs(y)>.3&&Math.abs(x)<.5){sunEl=clamp(sunEl-y*dt*25,-10,70);$('sun').value=sunEl;setSun()}}}
    if(h.ball?.held)h.ball.held.target=V.add(h.p,h.d,h.ball.r*.75+.03);
    return h});
  if(hands.some(h=>h.ball))sign.used=(sign.used||0)|1;if(hands.some(h=>h.shine))sign.used=(sign.used||0)|2;
  if(sign.used===3&&sign.show){sign.show=false}}
async function enterVR(){
  audio();
  try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']});
    await gl.makeXRCompatible?.();s.updateRenderState({baseLayer:new XRWebGLLayer(s,gl,{antialias:false,depth:false,alpha:false}),depthNear:.05,depthFar:60});
    let tall=0;try{refSpace=await s.requestReferenceSpace('local-floor')}catch{refSpace=await s.requestReferenceSpace('local');tall=1.6}
    drop();session=s;rig.tall=tall;rig.p=[0,tall,2];rig.yaw=0;sign.show=true;sign.used=0;hands=[];desk={scale,cap};if(!fixed){scale=.55;cap=1}slow=0;fast=0;last=0;
    s.addEventListener('selectstart',e=>{const h=hands.find(h=>h.src===e.inputSource);if(h?.src.hand){h.pinch=true;tryGrab(h)}});
    s.addEventListener('selectend',e=>{const h=hands.find(h=>h.src===e.inputSource);if(h?.src.hand){h.pinch=false;letGo(h)}});
    s.addEventListener('end',()=>{hands.forEach(letGo);hands=[];session=null;({scale,cap}=desk);last=0;requestAnimationFrame(loop)});
    s.requestAnimationFrame(xrLoop)
  }catch(e){console.error(e);$('tip').textContent='VR did not start. Allow VR for this page and try again.'}}
$('vr').onclick=enterVR;
navigator.xr?.isSessionSupported?.('immersive-vr').then(ok=>{$('vr').hidden=!ok}).catch(()=>{});

// ---------- keep the frame rate up by changing how many pixels are traced ----------
let cap=touchy?1:1.25,slow=0,fast=0,desk=null;
function adapt(ms,budget){if(fixed||ms>400)return;
  if(ms>budget*1.25){slow+=ms>budget*1.8?2:1;fast=0}else{fast++;slow=Math.max(0,slow-.25)}
  if(slow>8){cap=Math.max(.3,scale*.98);scale=Math.max(.25,scale*.86);slow=0;fast=0}
  else if(fast>90&&scale<cap*.97){scale=Math.min(cap,scale*1.07);fast=0}
  else if(fast>1200){cap=Math.min(session?1:1.25,cap*1.1);fast=0}}

// ---------- frame ----------
function simulate(dt){
  time+=dt;dim+=((beamOn&&!session||hands.some(h=>h.shine)?1:0)-dim)*(1-Math.exp(-dt*5));pAcc+=dt;while(pAcc>=1/120){stepBalls(1/120);pAcc-=1/120}
  wAcc+=dt;while(wAcc>=1/60){if(Math.random()<.02)splash(ROOM.px0+Math.random()*4.2,ROOM.pz0+Math.random()*4.5,.05,-.004);stepWater();wAcc-=1/60}
  buildWater(time)}
function tick(now){const ms=last?now-last:16;last=now;return{ms,dt:Math.min(ms/1000,.05)}}
function loop(now){
  if(session)return;requestAnimationFrame(loop);if(document.hidden){last=0;return}
  const{ms,dt}=tick(now);adapt(ms,1000/60);walk(dt);
  if(grab){const r=ray(aim);grab.ball.held&&(grab.ball.held.target=V.add(r.o,r.d,grab.dist))}
  simulate(dt);beamN=0;
  const cam=pose(me.yaw,me.pitch,me.p);
  if(beamOn){const r=ray(aim),h=solidBall(r.o,r.d),o=V.add(V.add(V.add(me.p,[cam[0],cam[1],cam[2]],.28),[cam[4],cam[5],cam[6]],-.3),fwd(cam),.35);traceBeam(o,V.norm(V.sub(h.p,o)),seg,spot)}
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ensure(Math.ceil(w*Math.max(scale,cap)),Math.ceil(h*Math.max(scale,cap)));uploadScene();drawView(cam,proj(),null,0,0,w,h);$('msg').hidden=true}
function xrLoop(now,frame){
  const s=frame.session;if(s!==session)return;s.requestAnimationFrame(xrLoop);const{ms,dt}=tick(now);adapt(ms,1000/(s.frameRate||72));
  const vp=frame.getViewerPose(refSpace);if(!vp)return;
  const head=mmul(rigM(),vp.transform.matrix),hp=pos(head);readHands(frame,dt,head);
  rig.p[1]+=(ground(hp[0],hp[2])+rig.tall-rig.p[1])*(1-Math.exp(-dt*5));
  simulate(dt);beamN=0;
  for(const h of hands)if(h.shine)traceBeam(V.add(h.o,h.d,.05),h.d,seg,spot);else if(!h.ball)quad(V.add(h.o,h.d,.04),V.add(h.o,h.d,.35),.004,[.5,.12,.08]);
  const layer=s.renderState.baseLayer,M=rigM(),vs=vp.views.map(v=>({v,r:layer.getViewport(v)}));
  let mw=0,mh=0;for(const{r}of vs){mw=Math.max(mw,r.width);mh=Math.max(mh,r.height)}ensure(mw,mh);uploadScene();
  for(const{v,r}of vs)if(r.width)drawView(mmul(M,v.transform.matrix),v.projectionMatrix,layer.framebuffer,r.x,r.y,r.width,r.height)}
canvas.addEventListener('webglcontextlost',()=>fail('The graphics chip reset. Reload the page to carry on.'));
for(let i=0;i<120;i++)stepWater();buildWater(0);
requestAnimationFrame(loop)}
}
