'use strict';
{
const $=i=>document.getElementById(i),canvas=$('c'),fail=t=>{$('msg').textContent=t;$('msg').hidden=false};
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance',xrCompatible:!!navigator.xr});
const touchy=matchMedia('(pointer:coarse)').matches;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
if(!gl)fail('This page needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.');else start();

function start(){
// ---------- GPU setup ----------
function program(vs,fs){const p=gl.createProgram(),sh=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].map(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);return h});
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(sh.map(h=>gl.getShaderInfoLog(h)).join('\n')||gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}return{p,u}}
let R,K,A,Y,L,G;try{R=program(VS_ROOM,FS_ROOM);K=program(VS_BALL,FS_BALL);A=program(VS_WATER,FS_WATER);Y=program(VS_SKY,FS_SKY);L=program(VS_BEAM,FS_BEAM);G=program(VS_SIGN,FS_SIGN)}catch(e){console.error(e);return fail('This graphics chip could not draw the pool.')}
const empty=gl.createVertexArray(),beamVAO=gl.createVertexArray(),beamBuf=gl.createBuffer(),MAXV=6*400,beamData=new Float32Array(MAXV*12);let beamN=0;
gl.bindVertexArray(beamVAO);gl.bindBuffer(gl.ARRAY_BUFFER,beamBuf);gl.bufferData(gl.ARRAY_BUFFER,beamData.byteLength,gl.DYNAMIC_DRAW);
for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12)}
const tex=(f)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,f],[gl.TEXTURE_MAG_FILTER,f],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};

// ---------- baked files ----------
const aniso=gl.getExtension('EXT_texture_filter_anisotropic');let got=0,want=12;
const note=()=>{got++;if(!ready)$('msg').textContent='Filling the pool… '+Math.min(99,Math.round(got/want*100))+'%'};
const img=async n=>{const i=new Image();i.src='baked/'+n;await i.decode();note();return i},json=async n=>{const q=await fetch('baked/'+n);if(!q.ok)throw Error(n);const d=await q.json();note();return d};
const pixels=(i,x,y,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,-x,-y);return g.getImageData(0,0,w,h)};
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
const par=(t,k,v)=>gl.texParameteri(t,gl['TEXTURE_'+k],gl[v]);
function flat(i,mip,wrap){const t=tex(gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,i);if(wrap)par(gl.TEXTURE_2D,'WRAP_S','REPEAT');if(mip){par(gl.TEXTURE_2D,'WRAP_T','REPEAT');gl.generateMipmap(gl.TEXTURE_2D);par(gl.TEXTURE_2D,'MIN_FILTER','LINEAR_MIPMAP_LINEAR');if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8)}return t}
function loopTex(i,n){const t=gl.createTexture(),T=gl.TEXTURE_2D_ARRAY;gl.bindTexture(T,t);gl.texStorage3D(T,Math.log2(n)+1,gl.RGBA8,n,n,64);for(let f=0;f<64;f++)gl.texSubImage3D(T,0,0,0,f,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels(i,(f&7)*(n+16)+8,(f>>3)*(n+16)+8,n,n));gl.generateMipmap(T);par(T,'MIN_FILTER','LINEAR_MIPMAP_LINEAR');par(T,'MAG_FILTER','LINEAR');par(T,'WRAP_S','REPEAT');par(T,'WRAP_T','REPEAT');return t}
function cubeTex(i){const t=gl.createTexture(),T=gl.TEXTURE_CUBE_MAP;gl.bindTexture(T,t);for(let f=0;f<6;f++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,pixels(i,(f%3)*1024,(f/3|0)*1024,1024,1024));gl.generateMipmap(T);par(T,'MIN_FILTER','LINEAR_MIPMAP_LINEAR');par(T,'MAG_FILTER','LINEAR');return t}
const TIMES=[ // must match lights() in bake/bake.c
  {n:'day',el:37,az:.72,range:8,sky8:8,exp:1.15,pool:.45,lamp:.35,glit:[5.4,4.64,3.67],deep:[.010,.070,.095],haze:520,fog:[.012,.09,.114]},
  {n:'sunset',el:9,az:.72,range:6,sky8:8,exp:1.28,pool:.3,lamp:.5,glit:[3,1.83,1.2],deep:[.018,.042,.056],haze:340,fog:[.01,.05,.052]},
  {n:'night',el:28,az:.5,range:3,sky8:2.5,exp:1.9,pool:3,lamp:.55,glit:[.05,.06,.08],deep:[.0012,.0035,.007],haze:380,fog:[.01,.12,.15]}];
for(const t of TIMES){const e=t.el*Math.PI/180;t.sun=[Math.sin(t.az)*Math.cos(e),Math.sin(e),-Math.cos(t.az)*Math.cos(e)]}
const loadTime=t=>t.load||(t.load=Promise.all(['light','share','mirror','sky','soft'].map(k=>img(k+'-'+t.n+'.webp'))).then(([l,s,m,k,q])=>{t.light=flat(l);t.share=flat(s);t.cube=cubeTex(m);t.soft=flat(q,false,true);t.sky=flat(k,false,true)}).catch(e=>{t.load=null;throw e}));
let ready=false,probes,roomN=0,wavesT,causT,seaT,tileT;const roomVAO=gl.createVertexArray(),ballVAO=gl.createVertexArray();let ballN=0;
{const v=[],ix=[],a=48,b=28;for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){const t=j/b*Math.PI,f=i/a*2*Math.PI;v.push(Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f))}
  for(let j=0;j<b;j++)for(let i=0;i<a;i++){const o=j*(a+1)+i;ix.push(o,o+1,o+a+1,o+1,o+a+2,o+a+1)}ballN=ix.length;
  gl.bindVertexArray(ballVAO);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW)}
async function load(){
  const[room,pr,tile,wa,ca,se]=await Promise.all([json('room.json'),json('probes.json'),img('tile.png'),img('waves.webp'),img('caustics.webp'),img('sea.webp'),loadTime(TIMES[0])]);
  gl.bindVertexArray(roomVAO);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(room),gl.STATIC_DRAW);roomN=room.length/16;
  [[3,0],[3,3],[4,6],[3,10],[3,13]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,64,o*4)});
  probes=pr;tileT=flat(tile,true,true);wavesT=loopTex(wa,128);causT=loopTex(ca,256);seaT=loopTex(se,256);if(aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);ready=true;$('msg').hidden=true;
  loadTime(TIMES[1]).then(()=>loadTime(TIMES[2])).catch(e=>console.warn(e))}

// ---------- matrices ----------
const mmul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const rigidInv=m=>{const o=new Float32Array(16);for(let i=0;i<3;i++){for(let j=0;j<3;j++)o[i*4+j]=m[j*4+i];o[12+i]=-(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14])}o[15]=1;return o};
const pose=(yaw,pitch,p)=>{const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);return new Float32Array([a,0,-b,0,b*d,c,a*d,0,b*c,-d,a*c,0,p[0],p[1],p[2],1])};
const pos=m=>[m[12],m[13],m[14]],fwd=m=>V.norm([-m[8],-m[9],-m[10]]);

// ---------- state ----------
const me={p:[.15,1.6,3.05],yaw:.0,pitch:-.25,goal:null},keys=new Set();
const rig={p:[0,0,2],yaw:0};
let dim=0,now3=0,next3=0,fade=1,beamOn=false,session=null,refSpace=null,T0=performance.now(),last=0,time=0,pAcc=0;
if(touchy)$('tip').textContent='Drag a ball to throw it. Drag anywhere else to look. Tap the floor to walk.';

// ---------- time of day ----------
async function setTime(i){next3=i;[0,1,2].forEach(k=>$('t'+k).setAttribute('aria-pressed',k===i));
  try{await loadTime(TIMES[i])}catch(e){console.error(e);if(next3===i){next3=now3;[0,1,2].forEach(k=>$('t'+k).setAttribute('aria-pressed',k===now3));$('tip').textContent='That time of day did not load. Check your connection and try again.'}}}
[0,1,2].forEach(i=>$('t'+i).onclick=()=>setTime(i));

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
const bS=new Float32Array(40),bM=new Float32Array(40),ringU=new Float32Array(24);let list=[],beach;
function ambient(p){ // light in the air here, from the baked grid of points
  const PY=[-.6,.2,1,2,3.2],x=clamp((p[0]+4.2)/8.4*9,0,8.999),z=clamp((p[2]+6.7)/10*11,0,10.999);let j=0;while(j<3&&p[1]>PY[j+1])j++;
  const y=clamp((p[1]-PY[j])/(PY[j+1]-PY[j]),0,1),i=x|0,k=z|0,a=x-i,c=z-k,o=new Float32Array(18),P=probes[now3];
  for(let q=0;q<8;q++){const w=(q&1?a:1-a)*(q&2?y:1-y)*(q&4?c:1-c),n=((k+(q>>2))*50+(j+(q>>1&1))*10+i+(q&1))*18;for(let e=0;e<18;e++)o[e]+=P[n+e]*w}return o}
function uploadScene(){
  list=balls.map(b=>({p:b.p,r:b.r,c:[...b.c,b.k]}));if(session)for(const h of hands)if(h&&list.length<10)list.push({p:h.p,r:.032,c:[.95,.3,.2,0]});
  bS.fill(0);bM.fill(0);list.forEach((b,n)=>{bS.set([...b.p,b.r],n*4);bM.set(b.c,n*4);if(b.c[3]===0||b.c[3]===4)b.amb=ambient(b.p)});
  const[x,y,z,w]=balls[5].q;beach=[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];
  ringU.fill(0);rings.forEach((g,i)=>ringU.set(g,i*4));
  gl.bindBuffer(gl.ARRAY_BUFFER,beamBuf);if(beamN)gl.bufferSubData(gl.ARRAY_BUFFER,0,beamData,0,beamN*12)}
function bind(u,name,unit,type,t){if(!u[name])return;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(type,t);gl.uniform1i(u[name],unit)}
function drawView(cam,P,out,vx,vy,vw,vh){
  const t=TIMES[now3],VP=mmul(P,rigidInv(cam)),eye=pos(cam),under=eye[1]<ROOM.w&&inPool(eye[0],eye[2])?1:0;
  gl.bindFramebuffer(gl.FRAMEBUFFER,out);gl.viewport(vx,vy,vw,vh);
  const use=p=>{const u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uEye,eye);gl.uniform1f(u.uUnder,under);gl.uniform1f(u.uExp,t.exp*(1-.55*dim)*fade);gl.uniform1f(u.uFrame,time/6*64%64);gl.uniform1f(u.uSkyR,t.sky8);gl.uniform3fv(u.uFog,t.fog);gl.uniform3fv(u.uSun,t.sun);
    bind(u,'uCube',0,gl.TEXTURE_CUBE_MAP,t.cube);bind(u,'uWaves',1,gl.TEXTURE_2D_ARRAY,wavesT);bind(u,'uLight',2,gl.TEXTURE_2D,t.light);bind(u,'uShare',3,gl.TEXTURE_2D,t.share);bind(u,'uTile',4,gl.TEXTURE_2D,tileT);bind(u,'uCaus',5,gl.TEXTURE_2D_ARRAY,causT);bind(u,'uSky',6,gl.TEXTURE_2D,t.sky);
    if(u.S){gl.uniform4fv(u.S,bS);gl.uniform4fv(u.M,bM);gl.uniform1i(u.uN,list.length);gl.uniform3fv(u.uLamp,balls[2].p);gl.uniform3fv(u.uLampC,[t.lamp,t.lamp*.55,t.lamp*.2])}return u};
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  let u=use(R);gl.uniform1f(u.uRange,t.range);gl.uniform1f(u.uPool,t.pool);gl.bindVertexArray(roomVAO);gl.drawArrays(gl.TRIANGLES,0,roomN);
  const ball=(b,i)=>{gl.uniform4f(u.uB,...b.p,b.r);gl.uniform4fv(u.uK,b.c);gl.uniform1i(u.uMe,i);if(b.amb)gl.uniform3fv(u.uAmb,b.amb);gl.drawElements(gl.TRIANGLES,ballN,gl.UNSIGNED_SHORT,0)};
  const some=f=>{u=use(K);gl.uniformMatrix3fv(u.uBeach,false,beach);gl.bindVertexArray(ballVAO);gl.enable(gl.CULL_FACE);list.forEach((b,i)=>f(b)&&ball(b,i));gl.disable(gl.CULL_FACE)};
  const dry=b=>b.c[3]===2&&b.p[1]-b.r>ROOM.w; // glass clear of the water is drawn last so beams show inside it
  some(b=>!dry(b));
  gl.bindVertexArray(empty);u=use(Y);bind(u,'uSoft',9,gl.TEXTURE_2D,t.soft);bind(u,'uSea',8,gl.TEXTURE_2D_ARRAY,seaT);gl.uniform1f(u.uSeaF,time/8*64%64);gl.uniform1f(u.uT,time);gl.uniform1f(u.uHaze,t.haze);gl.uniform3fv(u.uGlit,t.glit);gl.uniform3fv(u.uDeep,t.deep);gl.uniformMatrix4fv(u.uCam,false,cam);gl.uniform4f(u.uProj,P[0],P[5],P[8],P[9]);gl.drawArrays(gl.TRIANGLES,0,3);
  if(session&&sign.show){gl.useProgram(G.p);bind(G.u,'uTex',7,gl.TEXTURE_2D,sign.tex);gl.uniformMatrix4fv(G.u.uVP,false,VP);gl.uniformMatrix4fv(G.u.uM,false,sign.m);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  u=use(A);gl.uniform4fv(u.uRing,ringU);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.disable(gl.BLEND);some(dry);
  if(beamN){gl.enable(gl.BLEND);use(L);gl.bindVertexArray(beamVAO);gl.drawArrays(gl.TRIANGLES,0,beamN);gl.disable(gl.BLEND)}
  gl.depthMask(true)}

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
    [['Grip','grab a ball, near or far. Let go to throw.'],['Trigger','shine a light beam'],['Left stick','walk, even into the pool'],['Right stick','turn. Up and down changes the time.'],['A or X','put the balls back'],['B or Y','zero gravity'],['Bare hands','pinch to grab, or to shine']].forEach(([a,b],i)=>{const y=226+i*80;x.fillStyle='#c93320';x.font='700 42px Figtree,sans-serif';x.fillText(a,64,y);x.fillStyle='#073f49';x.font='500 38px Figtree,sans-serif';x.fillText(b,310,y)});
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
        if(Math.abs(x)<.4)h.turned=false;if(Math.abs(y)>.7&&!h.flick){h.flick=true;setTime((next3+(y>0?1:2))%3)}if(Math.abs(y)<.4)h.flick=false;}}
    if(h.ball?.held)h.ball.held.target=V.add(h.p,h.d,h.ball.r*.75+.03);
    return h});
  if(hands.some(h=>h.ball))sign.used=(sign.used||0)|1;if(hands.some(h=>h.shine))sign.used=(sign.used||0)|2;
  if(sign.used===3&&sign.show){sign.show=false}}
async function enterVR(){
  audio();
  try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']});
    await gl.makeXRCompatible?.();s.updateRenderState({baseLayer:new XRWebGLLayer(s,gl,{antialias:true,depth:true,alpha:false}),depthNear:.05,depthFar:60});
    let tall=0;try{refSpace=await s.requestReferenceSpace('local-floor')}catch{refSpace=await s.requestReferenceSpace('local');tall=1.6}
    drop();session=s;rig.tall=tall;rig.p=[0,tall,2];rig.yaw=0;sign.show=true;sign.used=0;hands=[];last=0;
    s.addEventListener('selectstart',e=>{const h=hands.find(h=>h.src===e.inputSource);if(h?.src.hand){h.pinch=true;tryGrab(h)}});
    s.addEventListener('selectend',e=>{const h=hands.find(h=>h.src===e.inputSource);if(h?.src.hand){h.pinch=false;letGo(h)}});
    s.addEventListener('end',()=>{hands.forEach(letGo);hands=[];session=null;last=0;requestAnimationFrame(loop)});
    s.requestAnimationFrame(xrLoop)
  }catch(e){console.error(e);$('tip').textContent='VR did not start. Allow VR for this page and try again.'}}
$('vr').onclick=enterVR;
navigator.xr?.isSessionSupported?.('immersive-vr').then(ok=>{$('vr').hidden=!ok}).catch(()=>{});

// ---------- frame ----------
function simulate(dt){
  time+=dt;dim+=((beamOn&&!session||hands.some(h=>h.shine)?1:0)-dim)*(1-Math.exp(-dt*5));pAcc+=dt;while(pAcc>=1/120){stepBalls(1/120);pAcc-=1/120}
  stepRings(dt);if(next3!==now3&&TIMES[next3].sky){fade-=dt*5;if(fade<=0){now3=next3;fade=0}}else fade=Math.min(1,fade+dt*4)}
function tick(now){const ms=last?now-last:16;last=now;return{ms,dt:Math.min(ms/1000,.05)}}
function loop(now){
  if(session)return;requestAnimationFrame(loop);if(document.hidden){last=0;return}
  const{dt}=tick(now);if(!ready)return;walk(dt);
  if(grab){const r=ray(aim);grab.ball.held&&(grab.ball.held.target=V.add(r.o,r.d,grab.dist))}
  simulate(dt);beamN=0;
  const cam=pose(me.yaw,me.pitch,me.p);
  if(beamOn){const r=ray(aim),h=solidBall(r.o,r.d),o=V.add(V.add(V.add(me.p,[cam[0],cam[1],cam[2]],.28),[cam[4],cam[5],cam[6]],-.3),fwd(cam),.35);traceBeam(o,V.norm(V.sub(h.p,o)),seg,spot)}
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  uploadScene();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.DEPTH_BUFFER_BIT);drawView(cam,proj(),null,0,0,w,h)}
function xrLoop(now,frame){
  const s=frame.session;if(s!==session)return;s.requestAnimationFrame(xrLoop);const{dt}=tick(now);if(!ready)return;
  const vp=frame.getViewerPose(refSpace);if(!vp)return;
  const head=mmul(rigM(),vp.transform.matrix),hp=pos(head);readHands(frame,dt,head);
  rig.p[1]+=(ground(hp[0],hp[2])+rig.tall-rig.p[1])*(1-Math.exp(-dt*5));
  simulate(dt);beamN=0;
  for(const h of hands)if(h.shine)traceBeam(V.add(h.o,h.d,.05),h.d,seg,spot);else if(!h.ball)quad(V.add(h.o,h.d,.04),V.add(h.o,h.d,.35),.004,[.5,.12,.08]);
  const layer=s.renderState.baseLayer,M=rigM(),vs=vp.views.map(v=>({v,r:layer.getViewport(v)}));
  uploadScene();gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(const{v,r}of vs)if(r.width)drawView(mmul(M,v.transform.matrix),v.projectionMatrix,layer.framebuffer,r.x,r.y,r.width,r.height)}
canvas.addEventListener('webglcontextlost',()=>fail('The graphics chip reset. Reload the page to carry on.'));
load().catch(e=>{console.error(e);fail('The pool did not load. Check your connection and reload.')});
requestAnimationFrame(loop)}
}
