'use strict';
{
const $=i=>document.getElementById(i),canvas=$('c'),fail=t=>{$('msg').textContent=t;$('msg').hidden=false};
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance',xrCompatible:!!navigator.xr});
let TIP=$('tip').textContent;const touchy=matchMedia('(pointer:coarse)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),Q=new URLSearchParams(location.search);
if(touchy)$('tip').textContent=TIP='Drag to look around. Tap the floor, the snow path or the water to walk there. The binoculars on the stool work too. Once you are in, drag across the water near you to stir it.';
if(!gl)fail('This page needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.');else start();
function start(){
// ---------- GPU ----------
function program(vs,fs){const p=gl.createProgram(),sh=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].map(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);return h});
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(sh.map(h=>gl.getShaderInfoLog(h)).join('\n')||gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}return{p,u}}
const small=touchy||/Quest|OculusBrowser|Pico|Wolvic|Mobile VR|Android/i.test(navigator.userAgent)||Q.has('lite'); // headsets and phones only ever load the light version
let X;try{X={statL:program(VS_LITE,FS_LSTAT),firL:program(VS_LITE,FS_LFIR),skyL:program(VS_LSKY,FS_LSKY),waterL:program(VS_LWATER,FS_LWATER),steamL:program(VS_LSTEAM,FS_LSTEAM),glow:program(VS_MESH,FS_GLOW),flake:program(VS_FLAKE,FS_FLAKE),monkey:program(VS_MONKEY,FS_MONKEY),shade:program(VS_SHADE,FS_SHADE),ball:program(VS_BALL,FS_BALL),spray:program(VS_SPRAY,FS_SPRAY),pour:program(VS_POUR,FS_POUR),hand:program(VS_HAND,FS_HAND),bino:program(VS_BINO,FS_BINO),scope:program(VS_SCOPE,FS_SCOPE),sim:program(VS_SIM,FS_SIM)};
  if(!small)Object.assign(X,{stat:program(VS_MESH,FS_STATIC),fir:program(VS_MESH,FS_FIR),sky:program(VS_FULL,FS_SKY),
  statM:program(VS_MESH,FS_LINEAR(FS_STATIC)),firM:program(VS_MESH,FS_LINEAR(FS_FIR)),glowM:program(VS_MESH,FS_LINEAR(FS_GLOW)),skyM:program(VS_FULL,FS_LINEAR(FS_SKY)),
  water:program(VS_MESH,FS_WATER),handM:program(VS_HAND,FS_LINEAR(FS_HAND)),monkeyM:program(VS_MONKEY,FS_LINEAR(FS_MONKEY)),steam:program(VS_STEAM,FS_STEAM)})}catch(e){console.error(e);return fail('This graphics chip could not draw the hot spring.')}
const empty=gl.createVertexArray(),aniso=gl.getExtension('EXT_texture_filter_anisotropic');
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
const par=(t,k,v)=>gl.texParameteri(t,gl['TEXTURE_'+k],gl[v]);
function flat(i,o={}){const T=gl.TEXTURE_2D,t=gl.createTexture();gl.bindTexture(T,t);gl.texImage2D(T,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,i);par(T,'WRAP_S',o.wrap?'REPEAT':'CLAMP_TO_EDGE');par(T,'WRAP_T',o.tile?'REPEAT':'CLAMP_TO_EDGE');par(T,'MAG_FILTER','LINEAR');if(o.mip){gl.generateMipmap(T);par(T,'MIN_FILTER','LINEAR_MIPMAP_LINEAR');if(aniso&&!o.env)gl.texParameterf(T,aniso.TEXTURE_MAX_ANISOTROPY_EXT,small?2:8)}else par(T,'MIN_FILTER','LINEAR');return t}
const pixels=(i,x,y,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,-x,-y);return g.getImageData(0,0,w,h)};
function stack(n,l,f){const T=gl.TEXTURE_2D_ARRAY,t=gl.createTexture();gl.bindTexture(T,t);gl.texStorage3D(T,Math.log2(n)+1,gl.RGBA8,n,n,l);for(let i=0;i<l;i++)gl.texSubImage3D(T,0,0,0,i,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,f(i));gl.generateMipmap(T);par(T,'MIN_FILTER','LINEAR_MIPMAP_LINEAR');par(T,'MAG_FILTER','LINEAR');par(T,'WRAP_S','REPEAT');par(T,'WRAP_T','REPEAT');return t}
function smoke(){ // seamless curls of vapour, made once
  const n=256,d=new Uint8Array(n*n*4);let s=5;const r=()=>(s=s*16807%2147483647)/2147483647,o=[4,8,16,32,64].map(k=>({k,g:Float32Array.from({length:k*k},r)}));
  const at=(g,k,x,y)=>{x*=k;y*=k;const i=x|0,j=y|0,a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b),q=(p,z)=>g[(z%k)*k+p%k];return(q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v};
  const f=(x,y)=>{let a=.5,t=0;x=(x%1+1)%1;y=(y%1+1)%1;for(const{k,g}of o){t+=a*at(g,k,x,y);a*=.52}return t};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n,w=f(u+f(u,v+.3)*.16,v+f(u+.5,v)*.16);d.set([w*255,0,0,255],(y*n+x)*4)}
  const c=new ImageData(new Uint8ClampedArray(d),n,n);return flat(c,{mip:1,wrap:1,tile:1})}

// ---------- baked files ----------
let ready=false,D,far=0;const Tx={},Me={};let got=0;const want=14,note=()=>{got++;if(!ready)$('msg').textContent='Heating the water… '+Math.min(99,Math.round(got/want*100))+'%'};
const img=async n=>{const i=new Image();i.src='baked/'+n+'.webp';await i.decode();note();return i};
async function mesh(n){
  const q=await fetch('baked/'+n+'.json');if(!q.ok)throw Error(n);const t=atob(await q.json()),z=new Uint8Array(t.length);for(let i=0;i<t.length;i++)z[i]=t.charCodeAt(i);
  const b=await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();note();return b}
// sort the triangles into 2.5 m tiles so that tiles out of view can be skipped
function tiles(m,b){
  const p=new Uint16Array(b,0,m.v*10),ix=new Uint32Array(b.slice(m.v*20,m.v*20+m.i*4)),t=m.i/3,s=m.hi.map((x,i)=>(x-m.lo[i])/65535),X=Math.ceil((m.hi[0]-m.lo[0])/2.5)||1,Y=Math.ceil((m.hi[1]-m.lo[1])/2.5)||1,c=new Uint32Array(X*Y+1),k=new Uint16Array(t);
  for(let i=0;i<t;i++){const v=ix[i*3]*10,q=Math.min(X-1,p[v]*s[0]/2.5|0)+X*Math.min(Y-1,p[v+1]*s[1]/2.5|0);k[i]=q;c[q+1]++}
  for(let i=0;i<X*Y;i++)c[i+1]+=c[i];const o=new Uint32Array(m.i),at=c.slice(),B=Array.from({length:X*Y},()=>[1e9,1e9,1e9,-1e9,-1e9,-1e9]);
  for(let i=0;i<t;i++){const j=at[k[i]]++,q=B[k[i]];for(let e=0;e<3;e++){const v=ix[i*3+e];o[j*3+e]=v;for(let a=0;a<3;a++){const w=p[v*10+a];if(w<q[a])q[a]=w;if(w>q[a+3])q[a+3]=w}}}
  m.t=B.map((q,i)=>{const a=q.map((w,j)=>w*s[j%3]+m.lo[j%3]);return{b:[a[0],a[2],-a[4],a[3],a[5],-a[1]],s:c[i]*3,n:(c[i+1]-c[i])*3}}).filter(q=>q.n);return o}
const seen=(b,M)=>{let out=31;for(let i=0;i<8&&out;i++){const x=b[i&1?3:0]+(i&1?.1:-.1),y=b[i&2?4:1]+(i&2?.1:-.1),z=b[i&4?5:2]+(i&4?.1:-.1),X=M[0]*x+M[4]*y+M[8]*z+M[12],Y=M[1]*x+M[5]*y+M[9]*z+M[13],W=M[3]*x+M[7]*y+M[11]*z+M[15];out&=(X<-W?1:0)|(X>W?2:0)|(Y<-W?4:0)|(Y>W?8:0)|(W<0?16:0)}return!out};
// what walls hide: from inside the changing house the bath is seen only through its doorway, and the other way round
const span=(b,e,z)=>{let lo=1e9,hi=-1e9;for(const X of[b[0],b[3]])for(const Z of[b[2],b[5]]){const x=e[0]+(X-e[0])*(z-e[2])/(Z-e[2]);if(x<lo)lo=x;if(x>hi)hi=x}return[lo,hi]};
function walled(b,e){const inside=e[2]>6.75&&e[2]<11&&Math.abs(e[0])<3.2;
  if(inside&&b[5]<6.3||e[2]<6.3&&b[2]>6.8&&b[5]<11.1&&b[0]>-3.2&&b[3]<3.2&&b[4]<2.4){const[l,h]=span(b,e,6.55);return h<-.7||l>.7}
  if(inside&&b[2]>11.4){const[l,h]=span(b,e,11.2);return h<-2.5||l>-1.2}
  if(e[2]>11.5&&e[1]<2.6&&b[5]<6.3&&b[4]<2.6){const[l,h]=span(b,e,11.2);return l>-3.2&&h<-2.5||l>-1.2&&h<3.2}
  return false}
function upload(n,b){const m=D.mesh[n],a=gl.createVertexArray(),A=gl.ARRAY_BUFFER;gl.bindVertexArray(a);gl.bindBuffer(A,gl.createBuffer());gl.bufferData(A,new Uint8Array(b,0,m.v*20),gl.STATIC_DRAW);
  [[3,gl.UNSIGNED_SHORT,1,0],[2,gl.UNSIGNED_BYTE,0,6],[2,gl.UNSIGNED_SHORT,1,8],[3,gl.BYTE,1,12],[4,gl.UNSIGNED_BYTE,1,16]].forEach(([k,t,z,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,t,!!z,20,o)});
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,tiles(m,b),gl.STATIC_DRAW);gl.bindVertexArray(null);Me[n]={a,...m,sz:m.hi.map((x,i)=>x-m.lo[i])}}
const LITE=['lite-a','lite-b','lite-c','lite-fir'];let liteReady=null;
const loadLite=()=>liteReady||=(async()=>{const m=await(await fetch('baked/lite.json')).json(),b=await Promise.all(LITE.map(mesh));Object.assign(D.mesh,m);LITE.forEach((n,i)=>upload(n,b[i]))})();
async function load(){
  const q=await fetch('baked/scene.json');if(!q.ok)throw Error('scene');D=await q.json();note();const names=small?['mesh-glow','mesh-water']:Object.keys(D.mesh),k=small?'lite-':'';
  const[ms,hd,sn,md,la,a,b,c,f,e,w,fi]=await Promise.all([Promise.all(names.map(mesh)),fetch('hands.json').then(q=>{if(!q.ok)throw Error('hands');return q.json()}),fetch('baked/walk.json').then(q=>q.ok?q.json():null),...['monkey.json','baked/land.json'].map(f=>fetch(f).then(q=>q.ok?q.json():null)),...[k+'atlas-a',k+'atlas-b',k+'atlas-c',k+'far','env','waterlight',k+'fir'].map(img),small&&loadLite()]);
  names.forEach((n,i)=>upload(n,ms[i]));setHands(hd);if(sn)setSnow(sn);if(md&&la)setMonkeys(md,la);if(la)WAY.push(...la.limbs.way.map(p=>[p[0],-p[1],p[2]]));Tx.a=flat(a,{mip:1});Tx.b=flat(b,{mip:1});Tx.c=flat(c,{mip:1});Tx.far=flat(f,{wrap:1});Tx.env=flat(e,{mip:1,wrap:1,env:1});Tx.wl=flat(w);
  const n=fi.width;Tx.fir=stack(n,3,i=>pixels(fi,0,i*n,n,n));Tx.smoke=smoke();
  lamps(0);ready=true;$('msg').hidden=true}
const L=new Float32Array(16),LC=new Float32Array(12);let lit=-1;
function lamps(w){if(w===lit)return;lit=w;const l=w?D.lights.slice(4).map(q=>({q,d:(w===1?Math.hypot(q.p[0],q.p[1]+9.5):Math.hypot(q.p[0],q.p[1]+16))})).sort((a,b)=>a.d-b.d).slice(0,4).map(x=>x.q):D.lights;L.set(l.flatMap(q=>[q.p[0],q.p[2],-q.p[1],0]).slice(0,16));LC.set(l.flatMap(q=>q.c.map(c=>c*q.e*.25)).slice(0,12))} // the four lamps that matter: at the bath, in the changing house, on the way to the inn

// ---------- matrices ----------
const V={add:(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len:a=>Math.hypot(...a),norm:a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)}};
const mmul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const rigidInv=m=>{const o=new Float32Array(16);for(let i=0;i<3;i++){for(let j=0;j<3;j++)o[i*4+j]=m[j*4+i];o[12+i]=-(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14])}o[15]=1;return o};
const pose=(yaw,pitch,p)=>{const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);return new Float32Array([a,0,-b,0,b*d,c,a*d,0,b*c,-d,a*c,0,p[0],p[1],p[2],1])};
const pos=m=>[m[12],m[13],m[14]],fwd=m=>V.norm([-m[8],-m[9],-m[10]]);

// ---------- where feet can go. Same outline of the bath as bake/scene.py ----------
const EYE=1.40,DECK=.24,WADE=-.62,TUB=[5.25,4.35],TUBY=.83,inTub=(x,z)=>Math.hypot(x-TUB[0],z-TUB[1])<.5,overTub=(x,z)=>Math.hypot(x-TUB[0],z-TUB[1])<.66,WAY=[];
function rim(x,z){const y=-z,a=Math.atan2((y-.15)/2.75,x/3.75),r=1+.10*Math.sin(2*a+.6)+.07*Math.sin(3*a+2.1)+.035*Math.sin(5*a+.4);return Math.hypot(x/3.75,(y-.15)/2.75)/r} // under 1 is in the bath
const PATH=[[3.2,3.9],[4.1,3.1],[4.35,2.2],[4.95,1.35],[5.35,.4],[5.6,-.65]],SEAT=[1.35,1.05];
function onPath(x,z){for(let i=1;i<PATH.length;i++){const[a,b]=PATH[i-1],[c,d]=PATH[i],t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);if(Math.hypot(x-a-t*(c-a),z-b-t*(d-b))<.5)return true}return false}
const room=(x,z)=>Math.abs(x)<2.95&&z>6.75&&z<10.25&&!(x<-2.5&&z>7)&&!(x>2.5&&z>7.2&&z<9.2)&&Math.hypot(x-2.62,z-10.45)>.75&&!(Math.abs(x-.72)<1.05&&Math.abs(z-10.15)<.4); // between shelves, washstand, stove and bench
const porch=(x,z)=>x>-2.5&&x<-1.2&&z>=10.1&&z<11||x>-2.2&&x<-1.5&&z>=10.9&&z<11.75;
function way(x,z){let b=null,d=.5;for(let i=1;i<WAY.length;i++){const[a,c,h]=WAY[i-1],[e,f,g]=WAY[i],t=clamp(((x-a)*(e-a)+(z-c)*(f-c))/((e-a)**2+(f-c)**2),0,1),l=Math.hypot(x-a-t*(e-a),z-c-t*(f-c));if(l<d){d=l;b=h+(g-h)*t}}return b} // height of the trodden snow, or null beside it
const onDeck=(x,z)=>Math.abs(x)<3.3&&z>2.55&&z<6.35||x>3.2&&x<4.2&&z>3.85&&z<4.85||inTub(x,z)||x>4.1&&x<5.2&&Math.abs(z-TUB[1])<.42||Math.abs(x)<.4&&z>6.3&&z<6.8||room(x,z),inBath=(x,z)=>rim(x,z)<.86,entry=(x,z)=>Math.abs(x)<2.1&&z>1.2&&z<2.8;
const free=(x,z)=>onDeck(x,z)||inBath(x,z)||entry(x,z)||onPath(x,z)||porch(x,z)||z>11&&way(x,z)!==null||snowAt(x,z)!==null;
const floor=(x,z)=>onDeck(x,z)?DECK:z>11&&way(x,z)!==null?way(x,z):porch(x,z)?.09:onPath(x,z)?.36:rim(x,z)<.97?WADE:(snowAt(x,z)??.18)-.06; // a foot sinks in a little
// the deep snow beyond the trodden ways: where it can be walked and how high it lies, measured from the model by bake/scene.py
let SN=null;const setSnow=q=>{SN={...q,h:new Uint16Array(raw(q.h).buffer)}};
function snowAt(x,z){if(!SN)return null;const u=(x-SN.x0)/SN.step,v=(-z-SN.y0)/SN.step,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>SN.nx-2||j>SN.ny-2)return null;const k=j*SN.nx+i,a=SN.h[k],b=SN.h[k+1],c=SN.h[k+SN.nx],d=SN.h[k+SN.nx+1];if(!a||!b||!c||!d)return null;const s=u-i,t=v-j;return((a*(1-s)+b*s)*(1-t)+(c*(1-s)+d*s)*t)/4000-1}
const onSnow=(x,z)=>snowAt(x,z)!==null&&!onDeck(x,z)&&!inBath(x,z)&&!onPath(x,z)&&!porch(x,z);
function step(p,x,z){if(free(x,z)){p[0]=x;p[2]=z}else if(free(x,p[2]))p[0]=x;else if(free(p[0],z))p[2]=z;else return false;return true}

// the way there on foot, through doors and round corners: a search over a coarse floor plan, then the corners cut
let plan=null;const PW=107,PH=210,PS=.15,PX=-8,PZ=-7.2;
function route(p,q){
  if(!plan){plan=new Uint8Array(PW*PH);for(let i=0;i<PW*PH;i++)plan[i]=free(PX+(i%PW)*PS,PZ+(i/PW|0)*PS)?1:0}
  const near=(x,z)=>{let b=-1,d=1.1;for(let i=0;i<PW*PH;i++)if(plan[i]){const l=Math.hypot(PX+(i%PW)*PS-x,PZ+(i/PW|0)*PS-z);if(l<d){d=l;b=i}}return b},a=near(p[0],p[2]),b=near(q[0],q[1]);if(a<0||b<0)return[];
  const from=new Int32Array(PW*PH).fill(-1),l=[b];from[b]=b;for(let h=0;h<l.length&&from[a]<0;h++){const i=l[h],x=i%PW,z=i/PW|0;for(const[u,v]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){if(x+u<0||x+u>=PW||z+v<0||z+v>=PH)continue;const j=i+u+v*PW;if(plan[j]&&from[j]<0&&plan[i+u]&&plan[i+v*PW]){from[j]=i;l.push(j)}}}
  if(from[a]<0)return[];const at=i=>[PX+(i%PW)*PS,PZ+(i/PW|0)*PS],w=[];for(let i=a;i!==b;i=from[i])w.push(at(i));w.push(free(...q)?q:at(b));
  const clear=(m,n)=>{const k=Math.ceil(Math.hypot(n[0]-m[0],n[1]-m[1])/.07);for(let i=0;i<=k;i++)if(!free(m[0]+(n[0]-m[0])*i/k,m[1]+(n[1]-m[1])*i/k))return false;return true};
  const o=[];let c=[p[0],p[2]];for(let i=0;i<w.length;){let j=w.length-1;while(j>i&&!clear(c,w[j]))j--;o.push(c=w[j]);i=j+1}return o}

// ---------- state ----------
const me={p:[0,DECK+EYE,8.1],yaw:0,pitch:-.06,goal:null,sit:false},keys=new Set(),rig={p:[0,DECK,7.5],yaw:0,tall:0,sit:0,top:0};
let session=null,refSpace=null,last=0,time=0,hands=[],ptr=null,mirrorOn=Q.has('mirror')?Q.get('mirror')!=='0':!/Android|Quest|iPhone|iPad/i.test(navigator.userAgent),slow=0;
const rings=new Float32Array(48);let ringAt=0;
function ring(x,z,a,r=.09){if(overTub(x,z)&&tubSim){if(tubSim.drops.length<6)tubSim.drops.push([x,z,a*.07,r*.7]);tubSim.busy=time;return true}if(rim(x,z)>1)return false;if(sim){if(drops.length<6)drops.push([x,z,a*.10,r]);return true}
  for(let i=0;i<12;i++)if(rings[i*4+3]&&rings[i*4+2]<.16&&Math.hypot(rings[i*4]-x,rings[i*4+1]-z)<.12)return false;rings.set([x,z,0,Math.min(a,.3)],ringAt*4);ringAt=(ringAt+1)%12;return true}

// ---------- footprints: how far the snow is pressed down, 80 points to the metre, kept for as long as you stay ----------
const foots=(()=>{const W=1280,H=2560,w=64,h=128,T=gl.TEXTURE_2D,mk=(f,F,w,h)=>{const t=gl.createTexture();gl.bindTexture(T,t);gl.texStorage2D(T,1,f,w,h);for(const k of['MIN_FILTER','MAG_FILTER'])par(T,k,f===gl.R8?'LINEAR':'NEAREST');par(T,'WRAP_S','CLAMP_TO_EDGE');par(T,'WRAP_T','CLAMP_TO_EDGE');return t},d=new Uint8Array(W*H).fill(128),e=new Uint8Array(w*h*2),t=mk(gl.R8,0,W,H),c=mk(gl.RG8,0,w,h);
  const put=(t,F,d,W,x,y,a,b)=>{gl.activeTexture(gl.TEXTURE0+10);gl.bindTexture(T,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,W);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y);gl.texSubImage2D(T,0,x,y,a,b,F,gl.UNSIGNED_BYTE,d);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)};
  put(t,gl.RED,d,W,0,0,W,H);put(c,gl.RG,e,w,0,0,w,h);return{W,H,w,h,d,e,t,c,put,n:0}})();
const lump=(x,y)=>{const f=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;return(f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v};
// presses a shape into the snow at x, z, pointing along (fx, fz). len and wide in metres, deep how far it goes in; kind: 'boot', or anything else for a plain oval
function stamp(x,z,y,fx,fz,len,wide,deep,kind){
  const F=foots,S=80,R=len/2+.07,a=Math.max(1,Math.floor((x-R+8)*S)),b=Math.min(F.W-2,Math.ceil((x+R+8)*S)),c=Math.max(1,Math.floor((z-R+7.5)*S)),e=Math.min(F.H-2,Math.ceil((z+R+7.5)*S));if(a>=b||c>=e)return;
  for(let j=c;j<=e;j++)for(let i=a;i<=b;i++){const X=(i+.5)/S-8-x,Z=(j+.5)/S-7.5-z,u=(X*fx+Z*fz)/(len/2),v=-X*fz+Z*fx;let w=wide/2;
    if(kind==='boot'){const t=u;w*=t<-.1?.80-.10*Math.max(0,(t+.45)/.35):.72+.30*Math.sin(Math.min(1,(t+.1)/.75)*1.5708)}// heel, waist, ball
    const q=Math.abs(u)<1?Math.sqrt(1-Math.pow(Math.abs(u),kind==='boot'?4.5:2)):0,o=q>0?Math.abs(v)-w*q:Math.hypot(Math.max(0,Math.abs(v)-w*.3),(Math.abs(u)-1)*len/2+.004),n=lump(i*.30+7,j*.30)*.6+lump(i*.71,j*.71+3)*.4,d=o+(n-.5)*.017; // d: distance outside the outline
    const k=j*F.W+i,was=(F.d[k]-128)/255*.24;let h=was;
    if(d<.006){const t=Math.min(1,Math.max(0,(.006-d)/.017));let f=deep*(.90+.16*(kind==='boot'?(u<-.3?1:u>.35?.8:-.5):0)+(n-.5)*.10);if(kind==='boot'&&t>=1)f-=((Math.floor(u*len/2/.022)&1)&&Math.abs(v)>.008?.006:0);h=Math.min(was,-f*t*t*(3-2*t))}
    else if(was>-.012)h=Math.max(was,(deep*.24)*Math.exp(-(((d-.016)/.020)**2))*(.1+1.7*n*n*1.3));
    F.d[k]=Math.max(0,Math.min(255,Math.round(128+h/.24*255)))}
  F.put(F.t,gl.RED,F.d,F.W,a,c,b-a+1,e-c+1);const g=i=>Math.floor(i/F.W*F.w),A=Math.max(0,g(a)),B=Math.min(F.w-1,g(b)),C=Math.max(0,g(c)),E=Math.min(F.h-1,g(e)),Y=clamp(Math.round((y+.5)/4*255),0,255);
  for(let j=C;j<=E;j++)for(let i=A;i<=B;i++){const k=(j*F.w+i)*2;F.e[k]=255;F.e[k+1]=Y}F.put(F.c,gl.RG,F.e,F.w,A,C,B-A+1,E-C+1);F.n++}
// a hand laid on the snow leaves its mark too
function press(h,a,b){const m=V.add(a,V.sub(b,a),.6),y=snowAt(m[0],m[2]);if(y===null||m[1]-.022>y||m[1]<y-.25){h.in=null;return}if(h.in&&Math.hypot(h.in[0]-m[0],h.in[1]-m[2])<.02&&m[1]>h.in[2]-.008)return;h.in=[m[0],m[2],m[1]];const f=V.norm([b[0]-a[0],0,b[2]-a[2]]);stamp(m[0],m[2],y,f[0],f[2],.16,.10,clamp(y-m[1]+.024,.01,.10),'oval');h.buzz?.(.15,20)}
// the paws of the monkeys: light, close together
function paws(o,m){if(!o.snow||o.inWater||o.fade<.9){m.paw=null;return}const p=o.p,q=m.paw;if(!q){m.paw={x:p[0],z:p[2],k:1};return}const dx=p[0]-q.x,dz=p[2]-q.z,l=Math.hypot(dx,dz);if(l>.5){m.paw=null;return}if(l<.15*o.size)return;q.x=p[0];q.z=p[2];q.k*=-1;const fx=dx/l,fz=dz/l,w=q.k*.05*o.size,g=troop.ground(p[0],p[2]);stamp(p[0]-fz*w,p[2]+fx*w,g,fx,fz,.10*o.size,.052*o.size,.030,'oval')}

// ---------- water that moves ----------
const SW=small?320:512,SH=small?240:384,drops=[],movers=new Map();let sim=null,tubSim=null,owed=0;
(()=>{if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return; // without it the simpler rings stay
  const mk=(SW,SH)=>{const T=gl.TEXTURE_2D,t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(T,t);gl.texStorage2D(T,1,gl.RGBA16F,SW,SH);for(const k of['MIN_FILTER','MAG_FILTER'])par(T,k,'LINEAR');par(T,'WRAP_S','CLAMP_TO_EDGE');par(T,'WRAP_T','CLAMP_TO_EDGE');gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,t,0);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return ok&&{t,f}};
  const a=mk(SW,SH),b=mk(SW,SH),c=mk(96,96),d=mk(96,96);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clearColor(0,0,0,1);if(a&&b)sim=[a,b];if(c&&d)tubSim={t:[c,d],movers:new Map(),drops:[],busy:-9}})();
// tell the water where something is: a ball of radius r at height y
function move(key,x,y,z,r,depth=.03){const tub=y>.3&&tubSim;if(tub){y-=TUBY;tub.busy=time}const movers_=tub?tub.movers:movers;const under=clamp((r-y)/(2*r),0,1)*Math.exp(-Math.max(0,-y-.12)*5),c=[x,z,under,Math.max(r,.042)];let m=movers_.get(key);
  if(!m||Math.hypot(m.b[0]-x,m.b[1]-z)>.4)movers_.set(key,m={a:c,b:c});m.b=c;m.depth=depth;m.seen=time;return under}
function flow(dt){
  if(!sim)return;owed=Math.min(owed+dt*60,light()?2:4);const n=owed|0;if(!n)return;owed-=n;stepWater(n,sim,movers,drops,SW,SH,.56*(SW/512)**2,0);if(tubSim&&time-tubSim.busy<9)stepWater(n,tubSim.t,tubSim.movers,tubSim.drops,96,96,.5,1)}
function stepWater(n,sim,movers,drops,SW,SH,K,tub){
  for(const[k,m]of movers)if(m.seen<time-.2)movers.delete(k);
  const{p,u}=X.sim,l=[...movers.values()].sort((a,b)=>b.depth-a.depth).slice(0,10),A=new Float32Array(40),B=new Float32Array(40),D=new Float32Array(10),E=new Float32Array(24);l.forEach((m,i)=>D[i]=m.depth);
  gl.useProgram(p);gl.bindVertexArray(empty);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.viewport(0,0,SW,SH);gl.uniform1i(u.uN,l.length);gl.uniform1f(u.uK,K);gl.uniform1f(u.uTub,tub);gl.uniform1fv(u.uDepth,D);
  for(let s=0;s<n;s++){l.forEach((m,i)=>{for(let k=0;k<4;k++){A[i*4+k]=m.a[k]+(m.b[k]-m.a[k])*s/n;B[i*4+k]=m.a[k]+(m.b[k]-m.a[k])*(s+1)/n}});E.fill(0);if(!s)drops.splice(0).forEach((d,i)=>E.set(d,i*4));
    gl.uniform4fv(u.uA,A);gl.uniform4fv(u.uB,B);gl.uniform4fv(u.uDrop,E);bind(u,'uSim',8,sim[0].t);gl.bindFramebuffer(gl.FRAMEBUFFER,sim[1].f);gl.drawArrays(gl.TRIANGLES,0,3);sim.reverse()}
  for(const m of l)m.a=m.b;gl.enable(gl.DEPTH_TEST)}

// ---------- hands ----------
let HD=null;const shown=[],raw=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
function setHands(h){HD={names:h.names};for(const k of['left','right']){const q=h[k],a=gl.createVertexArray(),A=gl.ARRAY_BUFFER;gl.bindVertexArray(a);gl.bindBuffer(A,gl.createBuffer());gl.bufferData(A,raw(q.v),gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(1,3,gl.BYTE,true,28,12);gl.vertexAttribIPointer(2,4,gl.UNSIGNED_BYTE,28,16);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,28,20);gl.vertexAttribPointer(4,1,gl.FLOAT,false,28,24);for(let i=0;i<5;i++)gl.enableVertexAttribArray(i);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,raw(q.i),gl.STATIC_DRAW);gl.bindVertexArray(null);
    const inv=h.names.map((_,i)=>new Float32Array(q.bind.slice(i*16,i*16+16))),bnd=inv.map(rigidInv);
    // a relaxed hand: every finger curls a little more than the one before it
    const to=bnd.map((b,i)=>mmul(inv[i?(i<5?i>1:(i-5)%5)?i-1:0:0],b));HD[k]={a,n:q.t,inv,bend:c=>{ // c: how far thumb, index, middle, ring and little finger are closed, 0 to 1
      const J=[to[0]];for(let i=1;i<25;i++){const f=i<5?0:(i-5)/5|0,s=i<5?i-1:(i-5)%5,up=s?i-1:0,k=i<5?c[0]:c[f+1],r=i<5?-[.10,.12,.10,0][s]-k*[.28,.50,.75,0][s]+(s?0:.10):s&&s<4?-(.13+f*.045)-k*[0,1.22,1.50,.85][s]:0,m=new Float32Array([1,0,0,0,0,Math.cos(r),Math.sin(r),0,0,-Math.sin(r),Math.cos(r),0,0,0,0,1]);J[i]=mmul(mmul(J[up],to[i]),m)}return J}}}}
// fingers ease towards how far they are asked to close
const ease=(h,c,dt)=>{h.c5||=[...c];return h.c5=h.c5.map((x,i)=>x+(c[i]-x)*(1-Math.exp(-dt*(16-i))))};
// joints: 25 places in the world. Draws the hand there and lets it push the water
function putHand(key,side,joints,dt,h){
  const H=HD[side],J=new Float32Array(400);joints.forEach((m,i)=>J.set(mmul(m,H.inv[i]),i*16));shown.push({H,J,tub:overTub(joints[10][12],joints[10][14])||overTub(joints[0][12],joints[0][14])});press(h,pos(joints[10]),pos(joints[11]));
  const at=i=>pos(joints[i]),mid=V.add(V.add([0,0,0],at(10),.5),at(11),.5),pts=[[at(9),.034,.030],[at(14),.034,.030],[at(24),.032,.028],[mid,.052,.042]];let wet=0,q=null;
  pts.forEach(([p,r,d],i)=>{const w=overTub(p[0],p[2])&&p[1]>.35&&p[1]<1.1?move(key+i,p[0],p[1],p[2],r*.85,d*.8):rim(p[0],p[2])<1.02&&p[1]<.3?move(key+i,p[0],p[1],p[2],r,d):0;if(w>wet){wet=w;q=p}});
  const c=mid,v=h.c?Math.min(V.len(V.sub(c,h.c))/Math.max(dt,.001),4):0;h.c=c;h.v=(h.v||0)+(v-(h.v||0))*Math.min(1,dt*14);
  if(wet>.15&&!(h.wet>.15)){snd?.dip([q[0],q[2]],clamp(h.v*.6,.12,1),q[1]);h.buzz?.(.3,30)}if(wet>.2&&h.v>.9)troop?.startle(q,h.v*.3);h.wet=wet;if(wet)snd?.swish(key,q,clamp(h.v*.8,0,1)*Math.min(1,wet*2));else snd?.swish(key,null,0);return wet}
const frameOf=(x,y,z,p)=>new Float32Array([...x,0,...y,0,...z,0,...p,1]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// a wrist from where the fingers point and where the back of the hand faces
const wrist=(f,back,p)=>{const z=V.norm(f).map(a=>-a),x=V.norm(cross(back,z)),y=cross(z,x);return frameOf(x,y,z,p)};
const GRIP={};for(const[k,s]of[['left',-1],['right',1]]){const f=V.norm([0,-.55,-.83]);GRIP[k]=wrist(f,[s,0,0],V.add([s*.028,0,0],f,-.085))}

// ---------- binoculars. They lie on the stool; in a headset they hang from your neck ----------
const REST=(()=>{const m=pose(.55,0,[1.24,.549,4.30]);return m})(),bino={m:REST,by:null,on:false,k:0,z:4,zs:4,neck:null,yaw:null},binoMesh=(()=>{const f=binoShape(),mk=(d,n)=>{const a=gl.createVertexArray(),b=gl.createBuffer(),A=gl.ARRAY_BUFFER;gl.bindVertexArray(a);gl.bindBuffer(A,b);gl.bufferData(A,d,n?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);[[3,0],[3,12],[1,24]].forEach(([k,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,gl.FLOAT,false,28,o)});gl.bindVertexArray(null);return{a,b}};return{...mk(f),n:f.length/7,strap:mk(new Float32Array(2*8*6*7),1)}})();
const zoomed=()=>bino.k>0?bino.zs:1,ID=pose(0,0,[0,0,0]);
function lookThrough(dt){const b=bino;b.zs*=Math.exp(Math.log(b.z/b.zs)*(1-Math.exp(-dt*9)));b.k=b.on?Math.min(1,b.k+dt*(calm?99:5)):session?0:Math.max(0,b.k-dt*(calm?99:8))}
function setBino(v){bino.on=v;$('bino').setAttribute('aria-pressed',v);$('zoom').hidden=!v;document.querySelector('header').hidden=v;setZoom(4);if(v)stir.to=null}
function setZoom(z){bino.z=z;$('zoom').textContent=z<6?'Zoom 8×':'Zoom 4×'}
// one hand's part: a squeeze (or a pinch) near them takes hold, letting go leaves them on the strap. The trigger changes how much they magnify
function holdBino(s,h,J,frame,M){const b=s.gamepad?.buttons||[],shut=s.hand?!!h.pinch:(b[1]?.value||0)>.6||!!b[1]?.pressed,mid=J&&V.add(pos(J[10]),V.sub(pos(J[11]),pos(J[10])),.5),near=mid&&V.len(V.sub(mid,pos(bino.m)))<.22;
  if(shut&&!h.shut&&near&&!bino.by){bino.by=s;h.buzz(.4,40)}else if(!shut&&bino.by===s){bino.by=null}h.shut=shut;h.near=near;
  if(bino.by!==s||!mid)return;const q=!s.hand&&s.targetRaySpace&&frame.getPose(s.targetRaySpace,refSpace),aim=q?mmul(M,q.transform.matrix):null;bino.hand={mid,aim,side:s.handedness==='left'?1:-1};
  const t=!s.hand&&(b[0]?.value||0)>.6;if(t&&!h.trig){setZoom(bino.z<6?8:4);h.buzz(.25,25)}h.trig=t}
function carryBino(head,dt){const b=bino,p=pos(head),f=fwd(head),X=[head[0],head[1],head[2]],Y=[head[4],head[5],head[6]];if(b.by&&!hands.some(h=>h.src===b.by))b.by=null;
  const fy=Math.atan2(-f[0],-f[2]);if(b.yaw===null||Math.abs(f[1])<.85){const d=b.yaw===null?0:Math.atan2(Math.sin(fy-b.yaw),Math.cos(fy-b.yaw));b.yaw=b.yaw===null?fy:b.yaw+d*(1-Math.exp(-dt*4))}
  const F=[-Math.sin(b.yaw),0,-Math.cos(b.yaw)],R=[-F[2],0,F[0]],chest=V.add(V.add(p,F,.17),[0,1,0],-.40);b.neck=[V.add(V.add(p,R,-.085),[0,1,0],-.19),V.add(V.add(p,R,.085),[0,1,0],-.19)];
  if(b.by&&b.hand){const{mid,aim,side}=b.hand,E=V.add(p,f,.05),d=V.len(V.sub(mid,E)),w=1-clamp((d-.16)/.25,0,1),mix=(a,c,t)=>a.map((x,i)=>x+(c[i]-x)*t),x0=aim?[aim[0],aim[1],aim[2]]:X,y0=aim?[aim[4],aim[5],aim[6]]:Y;
    const was=b.on;b.on=d<(b.on?.29:.22);if(b.on!==was)hands.find(h=>h.src===b.by)?.buzz(.2,20);
    const y=V.norm(mix(y0,Y,w)),z=V.norm(cross(mix(x0,X,w),y)),x=cross(y,z);b.m=frameOf(x,y,z,mix(V.add(V.add(mid,x,side*.045),y,.012),V.add(p,f,.10),w*w))}
  else{b.on=false;const z=[0,1,0].map((v,i)=>v*.97-F[i]*.24),y=V.norm(cross(z,R)),m=frameOf(R,y,V.norm(z),chest);b.m=m}}
function paintBino(use,eye,VP){if(bino.k>0)return;const p=pos(bino.m),b=[p[0]-.1,p[1]-.1,p[2]-.1,p[0]+.1,p[1]+.1,p[2]+.1];if(!session&&(!seen(b,VP)||walled(b,eye)))return;const u=use('bino');gl.uniformMatrix4fv(u.uM,false,bino.m);gl.bindVertexArray(binoMesh.a);gl.drawArrays(gl.TRIANGLES,0,binoMesh.n);
  if(!session||!bino.neck)return;const o=[],m=bino.m,at=s=>[m[12]+m[0]*s*.0555+m[4]*.004+m[8]*.012,m[13]+m[1]*s*.0555+m[5]*.004+m[9]*.012,m[14]+m[2]*s*.0555+m[6]*.004+m[10]*.012]; // the strap: slack hangs, a stretch pulls it straight
  bino.neck.forEach((n,i)=>{const a=at(i?1:-1),l=V.len(V.sub(n,a)),sag=Math.sqrt(Math.max(0,.36*.36-l*l))*.42,P=t=>{const q=V.add(a,V.sub(n,a),t);q[1]-=sag*4*t*(1-t);return q};let q=null;for(let k=0;k<=8;k++){const c=P(k/8),d=V.sub(P(k/8+.05),P(k/8-.05)),s=V.norm(cross(d,V.sub(eye,c))),nn=V.norm(cross(s,d)),r=[V.add(c,s,.005),V.add(c,s,-.005),nn];if(q)for(const[v,w]of[[q[0],q[2]],[q[1],q[2]],[r[1],nn],[q[0],q[2]],[r[1],nn],[r[0],nn]])o.push(...v,...w,0);q=r}});
  gl.uniformMatrix4fv(u.uM,false,ID);gl.bindVertexArray(binoMesh.strap.a);gl.bindBuffer(gl.ARRAY_BUFFER,binoMesh.strap.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(o));gl.drawArrays(gl.TRIANGLES,0,o.length/7)}
// the black round the picture goes down first, so nothing is worked out behind it; its soft edge comes last
function rounds(P,x,y,w,h,last){const{p,u}=X.scope,wide=!session&&w>h*1.25,r=(session?.56*P[5]/bino.zs*h/2:Math.min(h*.46,w*(wide?.30:.47)))*(1-(1-bino.k)**2);gl.useProgram(p);gl.uniform2f(u.uC,x+w/2*(1-P[8]),y+h/2*(1-P[9]));gl.uniform1f(u.uR,r);gl.uniform1f(u.uTwo,wide?r*.62:0);gl.uniform1f(u.uLast,last);gl.bindVertexArray(empty);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);if(last){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}else gl.disable(gl.BLEND);gl.depthMask(!last);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);gl.disable(gl.BLEND)}

// ---------- the monkey ----------
let troop=null,apeMesh=null;const pad=new Float32Array(49*4);
function skinned(q){const a=gl.createVertexArray(),A=gl.ARRAY_BUFFER;gl.bindVertexArray(a);gl.bindBuffer(A,gl.createBuffer());gl.bufferData(A,raw(q.v),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(1,3,gl.BYTE,true,28,12);gl.vertexAttribIPointer(2,4,gl.UNSIGNED_BYTE,28,16);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,28,20);gl.vertexAttribPointer(4,1,gl.FLOAT,false,28,24);for(let i=0;i<5;i++)gl.enableVertexAttribArray(i);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,raw(q.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return a}
function setMonkeys(q,land){troop=makeTroop(q,land);const mesh=skinned(q);apeMesh=troop.list.map(()=>({a:mesh,n:q.t,...padOf()}))}
function padOf(){const a=gl.createVertexArray(),b=gl.createBuffer(),I=[];for(let y=0;y<6;y++)for(let x=0;x<6;x++){const k=y*7+x;I.push(k,k+1,k+8,k,k+8,k+7)}
  gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,pad,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);gl.bindVertexArray(null);return{pad:a,buf:b}}
// bits in the air: water from a shaken coat (kind 0) and snow (kind 1). A fixed ring of 80, so it costs the same however wild it gets
const SPRAY=80,sprayD=new Float32Array(SPRAY*4),sprayV=new Float32Array(SPRAY*4);let sprayAt=0,sprayOn=0;
function fling(p,v,r,kind){const k=sprayAt*4;sprayAt=(sprayAt+1)%SPRAY;sprayD.set([...p,r],k);sprayV.set([...v,kind],k);sprayOn=1.6}
function flySpray(dt){if((sprayOn-=dt)<0)return;for(let k=0;k<SPRAY*4;k+=4)if(sprayD[k+3]>0){sprayV[k+1]-=(sprayV[k+3]?5:9.8)*dt;const d=Math.exp(-dt*(sprayV[k+3]?2.5:.7));for(let a=0;a<3;a++)sprayD[k+a]+=(sprayV[k+a]*=d)*dt;if(sprayD[k+1]<Math.max(troop.ground(sprayD[k],sprayD[k+2]),0))sprayD[k+3]=0}}
function shed(o,ape,dt){const a=o.hip,b=o.chest,q=Math.random,z=o.size;
  if(o.shaking>.25){if(!ape.shook){ape.shook=1;snd?.shake(b,z)}ape.due=(ape.due||0)+dt*o.shaking*(light()?75:130)*Math.max(.25,o.wet);const f=V.norm(V.sub(b,a)),s=V.norm([f[2],0,-f[0]]),u=[s[1]*f[2]-s[2]*f[1],s[2]*f[0]-s[0]*f[2],s[0]*f[1]-s[1]*f[0]],up=u[1]<0?-1:1;
    while(ape.due>1){ape.due--;const t=q()*1.7-.25,w=(q()-.5)*3.6,c=Math.cos(w)*up,n=Math.sin(w),r=.10*z,d=[0,1,2].map(i=>u[i]*c+s[i]*n),v=(1+q()*1.7)*(.6+.4*z);fling([0,1,2].map(i=>a[i]+(b[i]-a[i])*t+d[i]*r),[0,1,2].map(i=>d[i]*v+(i===1?.5:0)+(q()-.5)*.5),.0028+q()*.0042,0)}}else ape.shook=0;
  if(o.wet>.75&&!o.inWater&&q()<dt*7){const t=q();fling([0,1,2].map(i=>a[i]+(b[i]-a[i])*t-(i===1?.09*z:0)),[0,-.1,0],.003,0)}
  if(o.sound==='land'&&!o.inWater){const n=5+q()*5|0,y=Math.min(a[1],b[1])-.22*z;snd?.thump(o.p,.16+.2*z,troop.boards(o.p)||o.p[1]>1.2);for(let i=0;i<n;i++){const w=q()*6.3;if(troop.boards(o.p)&&o.p[1]<1)break;fling([o.p[0]+Math.cos(w)*.08,y+.03,o.p[2]+Math.sin(w)*.08],[Math.cos(w)*(.4+q()*.7),.5+q()*.9,Math.sin(w)*(.4+q()*.7)],.004+q()*.007,1)}}}
function monkeys(dt,eye){if(!troop)return;troop.update(dt,eye);troop.list.forEach((m,i)=>{if(m.out.on){monkey(m,i);shed(m.out,m,dt);paws(m.out,m)}});flySpray(dt);slumps(dt)}
// now and then a branch lets go of its snow
let slumpIn=20;
function slumps(dt){const L=troop.list,q=Math.random;
  if((slumpIn-=dt)<0){slumpIn=30+q()*60;const b=L[0].nodes.filter(n=>n.n.startsWith('maple')),n=b[q()*b.length|0];if(n){const p=n.p.map(x=>x*L[0].out.size);snd?.slump(p);for(let i=0;i<26;i++)fling([p[0]+(q()-.5)*.5,p[1]-.02-q()*.1,p[2]+(q()-.5)*.35],[(q()-.5)*.3,-q()*.5,(q()-.5)*.3],.006+q()*.014,1)}}}
function monkey(ape,i){const o=ape.out,k_=o.size;
  if(o.inWater){const c=o.chest,h=o.hip;move('ape0'+i,h[0],-.06,h[2],.12*k_,.035*k_);move('ape1'+i,c[0],Math.min(c[1],.02)-.03,c[2],.10*k_,.035*k_);if(o.dip)o.hands.forEach((q,j)=>{if(rim(q[0],q[2])<1)move('aph'+j+i,q[0],q[1],q[2],.034,.022)});if(!ape.was){snd?.dip([c[0],c[2]],.7);if(!sim)ring(c[0],c[2],.2)}}ape.was=o.inWater;
  if(o.snow&&!o.inWater){const p=o.p,f=V.norm([o.chest[0]-o.hip[0],0,o.chest[2]-o.hip[2]]),l=Math.hypot(o.chest[0]-o.hip[0],o.chest[2]-o.hip[2])+.16*k_;for(let y=0;y<7;y++)for(let x=0;x<7;x++){const u=x/3-1,v=y/3-1,k=(y*7+x)*4,X=p[0]+(-f[2]*u*.24*k_+f[0]*v*l),Z=p[2]+(f[0]*u*.24*k_+f[2]*v*l);pad[k]=X;pad[k+1]=troop.ground(X,Z)+.012;pad[k+2]=Z;pad[k+3]=Math.max(0,1-Math.hypot(u,v))}
    gl.bindBuffer(gl.ARRAY_BUFFER,apeMesh[i].buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,pad)}}
function paintMonkeys(use,mirrored,eye,VP){troop.list.forEach((m,i)=>{const p=m.out.p,b=[p[0]-.45,p[1]-.45,p[2]-.45,p[0]+.45,p[1]+.45,p[2]+.45];if(m.out.on&&seen(b,VP)&&!walled(b,eye))paintMonkey(use,mirrored,m.out,apeMesh[i],Math.hypot(...V.sub(m.out.p,eye))/zoomed())})}
function paintMonkey(use,mirrored,o,apeMesh,far){if(o.ball){const u=use('ball');gl.uniform4f(u.uBall,...o.ball.p,o.ball.r);gl.uniform1f(u.uSpin,o.ball.q);gl.uniform1f(u.uFade,o.fade);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,14*8*6)}
  if(!mirrored&&o.snow&&!o.inWater){const u=use('shade');gl.uniform1f(u.uA,.62*o.fade);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.bindVertexArray(apeMesh.pad);gl.drawElements(gl.TRIANGLES,216,gl.UNSIGNED_SHORT,0);gl.depthMask(true);gl.disable(gl.BLEND)}
  const u=use('monkey'),n=mirrored?2:light()?(session&&level>0?far>3?1:2:far>6?2:far>3?3:4):far>7?6:9;gl.uniform1f(u.uSize,o.size);gl.uniformMatrix4fv(u.uJ,false,o.J);gl.uniform1f(u.uCoat,n-1);gl.uniform1f(u.uWet,o.wet);gl.uniform1f(u.uSway,o.sway||0);gl.uniform1f(u.uBlink,o.blink);gl.uniform1f(u.uFade,o.fade);gl.bindVertexArray(apeMesh.a);gl.drawElementsInstanced(gl.TRIANGLES,apeMesh.n,gl.UNSIGNED_SHORT,0,n)}

// ---------- drawing ----------
const light=()=>small||!!session;let level=0; // level: how much has been given up to keep a headset smooth
const MIRROR=new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1]);
const mir=()=>{const t=gl.createTexture(),f=gl.createFramebuffer(),d=gl.createRenderbuffer();return{t,f,d,w:0,h:0}},mirrors=[mir(),mir()];
function sizeMirror(m,w,h){if(m.w===w&&m.h===h)return;m.w=w;m.h=h;const T=gl.TEXTURE_2D;gl.bindTexture(T,m.t);gl.texImage2D(T,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const k of['MIN_FILTER','MAG_FILTER'])par(T,k,'LINEAR');par(T,'WRAP_S','CLAMP_TO_EDGE');par(T,'WRAP_T','CLAMP_TO_EDGE');gl.bindRenderbuffer(gl.RENDERBUFFER,m.d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,m.t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,m.d)}
function bind(u,name,unit,t,T=gl.TEXTURE_2D){if(u[name]===undefined)return;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(T,t);gl.uniform1i(u[name],unit)}
function scene(cam,P,eye,clip,mirrored){
  lamps(eye[2]>11.2?2:eye[2]>6.6?1:0);
  const VP=mmul(P,mirrored?mmul(rigidInv(cam),MIRROR):rigidInv(cam)),use=k=>{const{p,u}=X[mirrored?k+'M':light()?k+'L':k]||X[k];gl.useProgram(p);bind(u,'uEnv',0,Tx.env);gl.uniform1f(u.uEnvR,D.range.env);gl.uniform1f(u.uT,time);gl.uniform1f(u.uExp,4.4);gl.uniform3fv(u.uEye,eye);gl.uniform4fv(u.uL,L);gl.uniform3fv(u.uLC,LC);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uCam,false,cam);gl.uniform1f(u.uClip,clip);return u};
  const draw=(u,n)=>{const m=light()&&Me[n.replace('mesh','lite')]||Me[n];gl.uniform3fv(u.uLo,m.lo);gl.uniform3fv(u.uSz,m.sz);gl.uniform1f(u.uUs,m.us);gl.bindVertexArray(m.a);let a=-1,e=-1;const go=()=>{if(a>=0)gl.drawElements(gl.TRIANGLES,e-a,gl.UNSIGNED_INT,a*4)};for(const t of m.t)if(seen(t.b,VP)&&!walled(t.b,eye)){if(t.s!==e){go();a=t.s}e=t.s+t.n}go()};
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  let u=use('stat');bind(u,'uFoot',10,foots.t);bind(u,'uFootC',11,foots.c);gl.uniform1f(u.uHasSim,sim?1:0);bind(u,'uSim',8,sim?sim[0].t:Tx.wl);for(const k of['a','b','c']){if(!Tx[k])continue;bind(u,'uTex',1,Tx[k]);gl.uniform1f(u.uR,D.range['atlas-'+k]);draw(u,'mesh-'+k)}
  u=use('glow');gl.uniform1f(u.uHasTub,tubSim?1:0);bind(u,'uTubSim',9,tubSim?tubSim.t[0].t:Tx.wl);draw(u,'mesh-glow');
  u=use('fir');bind(u,'uFir',2,Tx.fir,gl.TEXTURE_2D_ARRAY);gl.uniform1f(u.uR,D.range.fir);if(!mirrored&&!light())gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);if(level<2||!session)draw(u,'mesh-fir');gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  if(troop)paintMonkeys(use,mirrored,eye,VP);
  if(sprayOn>0&&!mirrored){const u=use('spray');gl.uniform4fv(u.uD,sprayD);gl.uniform4fv(u.uV,sprayV);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,SPRAY*6);gl.depthMask(true);gl.disable(gl.BLEND)}
  if(!mirrored)paintBino(use,eye,VP);
  if(shown.length&&HD){if(!mirrored)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);paintHands(use,0);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}
  return{use,draw}}
function paintHands(use,under){const u=use('hand');gl.uniform1f(u.uUnder,under);for(const{H,J}of shown){gl.uniformMatrix4fv(u.uJ,false,J);gl.bindVertexArray(H.a);gl.drawElements(gl.TRIANGLES,H.n,gl.UNSIGNED_SHORT,0)}}
function sky(use,cam,P,flip){const u=use('sky');bind(u,'uFar',3,Tx.far);gl.uniform1f(u.uFarR,D.range.far);gl.uniform1f(u.uFlip,flip);gl.uniform4f(u.uPr,P[0],P[5],P[8],P[9]);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,light()?32*18*6:3)}
function drawView(cam,P,fb,x,y,w,h,slot=0){
  const eye=pos(cam),m=mirrors[slot];let has=0;
  if(mirrorOn&&!light()&&eye[1]>.02){ // the world upside down under the water
    has=1;sizeMirror(m,Math.max(2,w>>1),Math.max(2,h>>1));gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);gl.viewport(0,0,m.w,m.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const s=scene(cam,P,[eye[0],-eye[1],eye[2]],0,true);sky(s.use,cam,P,-1)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(x,y,w,h);if(bino.k>0)rounds(P,x,y,w,h,0);
  const{use,draw}=scene(cam,P,eye,-9,false);sky(use,cam,P,1);
  let u=use('water');bind(u,'uLit',4,Tx.wl);bind(u,'uMir',6,m.t);gl.uniform1f(u.uHasMir,has);gl.uniform1f(u.uLitR,D.range.waterlight);gl.uniform2f(u.uRes,w,h);gl.uniform2f(u.uOrg,x,y);gl.uniform4fv(u.uRing,rings);gl.uniform1f(u.uHasSim,sim?1:0);bind(u,'uSim',8,sim?sim[0].t:Tx.wl);gl.uniform3f(u.uSpout,...SPLASH);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);draw(u,'mesh-water');gl.depthMask(true);
  if(HD&&shown.some(h=>h.tub)){gl.disable(gl.BLEND);paintHands(use,1);gl.enable(gl.BLEND)}gl.bindVertexArray(empty);u=use('pour');gl.uniform3f(u.uA,...SPOUT);gl.uniform3f(u.uDir,...FLOW);gl.uniform2f(u.uS,.40,1);gl.drawArrays(gl.TRIANGLES,0,14*22*6);gl.uniform3f(u.uA,5.70,1.158,4.66);gl.uniform3f(u.uDir,-.856,0,-.517);gl.uniform2f(u.uS,.248,.42);gl.drawArrays(gl.TRIANGLES,0,14*22*6);
  gl.depthMask(false);if(!session||level<3){u=use('steam');bind(u,'uSmoke',7,Tx.smoke);const n=session&&level?[0,26,14][level]:light()?42:150;gl.uniform1f(u.uCount,n);gl.uniform1f(u.uThin,bino.k>0?.28:1);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n)}
  if(!calm){u=use('flake');gl.uniform1f(u.uH,h*P[5]/Math.sqrt(zoomed()));gl.drawArrays(gl.POINTS,0,session&&level?[0,5000,3200,1800][level]:light()?8000:22000)}
  gl.depthMask(true);gl.disable(gl.BLEND);if(bino.k>0)rounds(P,x,y,w,h,1)}
const SPOUT=[-2.63,.632,-1.285],FLOW=V.norm([1.73,0,.72]),SPLASH=[-2.63+FLOW[0]*.205,0,-1.285+FLOW[2]*.205];

// ---------- screen controls ----------
const proj=()=>{const a=innerWidth/innerHeight,f=(session?1:zoomed())/Math.tan((a<1?76:58)*Math.PI/360),n=.05,r=90;return new Float32Array([f/a,0,0,0,0,f,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0])};
function ray(e){const m=pose(me.yaw,me.pitch,me.p),P=proj(),x=(e.clientX/innerWidth*2-1)/P[0],y=(1-e.clientY/innerHeight*2)/P[5];return V.norm([m[0]*x+m[4]*y-m[8],m[1]*x+m[5]*y-m[9],m[2]*x+m[6]*y-m[10]])}
const hitY=(d,y)=>{const t=(y-me.p[1])/d[1];return t>0&&t<14?[me.p[0]+d[0]*t,me.p[2]+d[2]*t]:null};
const hitSnow=d=>{for(let t=.6;t<16;t+=.08){const x=me.p[0]+d[0]*t,y=me.p[1]+d[1]*t,z=me.p[2]+d[2]*t,h=snowAt(x,z);if(h!==null&&onSnow(x,z)&&y<h)return y>h-.35?[x,z]:null;if(y<0)return null}return null};
canvas.onpointerdown=e=>{if(ptr)return;audio();canvas.focus();canvas.setPointerCapture(e.pointerId);ptr={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};if(bino.on)return;const T=me.sit==='tub',w=hitY(ray(e),T?TUBY:0);ptr.stir=!!w&&(T?overTub(...w)&&me.p[1]<TUBY+.5:rim(me.p[0],me.p[2])<1&&rim(...w)<1&&reach(w)<REACH);stir.y=T?TUBY:0;if(ptr.stir)stir.to=w};
const REACH=1.7,reach=w=>Math.hypot(w[0]-me.p[0],w[1]-me.p[2]),stir={to:null,p:null,up:0,yaw:0};
canvas.onpointermove=e=>{if(!ptr||e.pointerId!==ptr.id)return;const dx=e.clientX-ptr.x,dy=e.clientY-ptr.y;ptr.x=e.clientX;ptr.y=e.clientY;ptr.moved+=Math.abs(dx)+Math.abs(dy);if(ptr.stir&&stir.y){const w=hitY(ray(e),TUBY);if(!w)return;const x=w[0]-TUB[0],z=w[1]-TUB[1],k=Math.min(1,.56/Math.hypot(x,z));stir.to=[TUB[0]+x*k,TUB[1]+z*k]}else if(ptr.stir){let w=hitY(ray(e),0);if(!w)return;const l=reach(w);if(l>REACH){const k=REACH/l;w=[me.p[0]+(w[0]-me.p[0])*k,me.p[2]+(w[1]-me.p[2])*k]}if(rim(...w)<.97)stir.to=w}else if(ptr.moved>6){const g=.0032/Math.pow(zoomed(),.9);me.yaw+=dx*g;me.pitch=clamp(me.pitch+dy*g,-1.4,1.4)}};
canvas.onpointerup=canvas.onpointercancel=e=>{if(!ptr||e.pointerId!==ptr.id)return;if(ptr.moved<=6&&e.type==='pointerup'&&!bino.on){const d=ray(e),o=V.sub(pos(REST),me.p),t=o[0]*d[0]+o[1]*d[1]+o[2]*d[2];if(t>0&&t<5&&!walled([1.1,.5,4.2,1.4,.6,4.4],me.p)&&V.len(V.sub(o,d.map(v=>v*t)))<.13){setBino(true);ptr=null;return}const w=hitY(d,0),k=hitY(d,DECK),b=hitY(d,TUBY),n=hitSnow(d);if(n){if(me.sit){sit(false);me.after=n}else go(n)}else if(b&&Math.hypot(b[0]-TUB[0],b[1]-TUB[1])<.72&&me.p[2]<6.6){if(me.sit!=='tub')sit('tub');else if(ring(b[0],b[1],.25))snd?.dip(b,.5,TUBY)}else if(w&&rim(...w)<.97&&me.p[2]<6.6){if(ring(w[0],w[1],.2))snd?.dip(w,.5);troop?.startle([w[0],0,w[1]],.3);if(!me.sit)go(w)}else if(k){if(me.sit){sit(false);me.after=k}else go(k)}}ptr=null;stir.to=null};
const go=w=>{const l=route(me.p,w);me.goal=l.shift()||null;me.route=l};
// on a screen, dragging across water within arm's reach puts a hand in it
function stirWater(dt){const s=stir;s.up+=((s.to&&ptr?.moved>2?0:1)-s.up)*(1-Math.exp(-dt*(s.to?16:7)));if(s.to){if(!s.p||s.up>.97)s.p=[...s.to];const k=1-Math.exp(-dt*20),dx=(s.to[0]-s.p[0])*k,dz=(s.to[1]-s.p[1])*k;s.p[0]+=dx;s.p[1]+=dz;
    const c=Math.cos(me.yaw),n=Math.sin(me.yaw);s.yaw+=(clamp((dx*c-dz*n)/Math.max(dt,.001)*.35,-.5,.5)-s.yaw)*(1-Math.exp(-dt*6))}
  if(!s.p||s.up>.97){if(s.h){snd?.swish('m',null,0);s.h=null}return}
  const y=me.yaw-s.yaw*.6,f=V.norm([-Math.sin(y),-.27,-Math.cos(y)]),W=wrist(f,[-Math.sin(y)*.4,1,-Math.cos(y)*.4],V.add([s.p[0],(s.y||0)+s.up*.20-.055,s.p[1]],f,-.135));s.h||={};const v=Math.min(1,(s.h.v||0)*.5),t=time*1.3,c=[.12,.10,.12,.15,.2].map((b,i)=>clamp(b+v*.16+.05*Math.sin(t-i*.55)+s.up*.35,0,1));putHand('m','right',HD.right.bend(ease(s.h,c,dt)).map(m=>mmul(W,m)),dt,s.h)}
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;keys.add(e.code);if(e.code==='KeyB')$('sit').click();if(e.code==='KeyF'&&!e.repeat)$('bino').click();if(e.code==='Escape'&&bino.on)setBino(false)});
$('bino').onclick=()=>{audio();setBino(!bino.on)};$('zoom').onclick=()=>setZoom(bino.z<6?8:4);
addEventListener('wheel',e=>{if(!bino.on||session||e.ctrlKey)return;e.preventDefault();setZoom(clamp(bino.z*Math.exp(-clamp(e.deltaY,-120,120)*.002),2.5,10))},{passive:false});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
function sit(v){const was=me.sit;me.sit=v;$('tip').textContent=v==='tub'?'The wooden bath. Drag across the water to stir it. Drag higher up to look around.':v?'Drag across the water near you to run your hand through it. Drag higher up to look around.':TIP;$('sit').setAttribute('aria-pressed',v===true);$('tub').setAttribute('aria-pressed',v==='tub');me.route=[];me.after=null;if(v){me.goal=null;me.lead=me.p[2]>6.2?route(me.p,v==='tub'?[3.1,TUB[1]]:[.6,3.2]):[]}else{me.goal=was==='tub'?[2.7,TUB[1]]:[.6,3.6];me.lead=[]}}
$('sit').onclick=()=>{audio();sit(me.sit!==true)};$('tub').onclick=()=>{audio();sit(me.sit==='tub'?false:'tub')};
// footfalls: one each stride, by what lies underfoot
let foot=null;function strides(p){if(!foot){foot={x:p[0],z:p[2],d:.5,k:1,fx:0,fz:-1};return}const dx=p[0]-foot.x,dz=p[2]-foot.z,l=Math.hypot(dx,dz);foot.x=p[0];foot.z=p[2];if(l>.4||inBath(p[0],p[2])||me.sit||rig.inTub){foot.d=0;return}
  if(l>1e-4){const k=Math.min(1,l*9);foot.fx+=(dx/l-foot.fx)*k;foot.fz+=(dz/l-foot.fz)*k}foot.d+=l;const y=floor(p[0],p[2]),soft=onSnow(p[0],p[2])||p[2]>11.6&&way(p[0],p[2])!==null;if(foot.d<(soft?.52:.64))return;foot.d=0;foot.k*=-1;
  const n=Math.hypot(foot.fx,foot.fz)||1,fx=foot.fx/n,fz=foot.fz/n,w=foot.k*.095,x=p[0]-fz*w+fx*.10,z=p[2]+fx*w+fz*.10,wood=Math.abs(p[0])<3.8&&p[2]>1.7&&p[2]<11.6&&!onSnow(p[0],p[2]);
  if(!wood&&!(onDeck(x,z)||porch(x,z))){const t=foot.k*.14+(Math.random()-.5)*.08,c=Math.cos(t),s=Math.sin(t),h=onSnow(p[0],p[2]);stamp(x,z,h?snowAt(p[0],p[2]):y,fx*c-fz*s,fz*c+fx*s,.30,.112,h?.088+Math.random()*.02:.042,'boot')}
  snd?.step([x,y,z],wood?'wood':'snow')}
function walk(dt){
  const k=(a,b)=>keys.has(a)||keys.has(b)?1:0;let f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'),s=k('KeyD','')-k('KeyA','');me.yaw+=(k('ArrowLeft','KeyQ')-k('ArrowRight','KeyE'))*dt*1.5/zoomed();
  if((f||s)&&me.sit)sit(false);const wet=inBath(me.p[0],me.p[2]),sp=(wet?.8:onSnow(me.p[0],me.p[2])?1.05:1.5)*dt;
  if(me.sit&&me.lead?.length){const q=me.lead[0],x=q[0]-me.p[0],z=q[1]-me.p[2],l=Math.hypot(x,z),v=Math.min(l,1.5*dt);if(l<.05)me.lead.shift();else{me.p[0]+=x/l*v;me.p[2]+=z/l*v}me.p[1]+=(floor(me.p[0],me.p[2])+EYE-me.p[1])*(1-Math.exp(-dt*5));return}
  if(me.sit==='tub'){const p=me.p,q=p[0]<3&&(Math.abs(p[2]-TUB[1])>.25)?[2.9,TUB[1]]:TUB,x=q[0]-p[0],z=q[1]-p[2],l=Math.hypot(x,z),d=Math.hypot(p[0]-TUB[0],p[2]-TUB[1]);if(l>.02){const v=Math.min(l,1.3*dt);p[0]+=x/l*v;p[2]+=z/l*v}p[1]+=((d>1.25?floor(p[0],p[2])+EYE:d>.35?1.84:TUBY+.40)-p[1])*(1-Math.exp(-dt*(d<.35?2.2:4)));if(d<.6&&p[1]<TUBY+.9){if(!me.wetTub){me.wetTub=true;snd?.dip(TUB,.9,TUBY);ring(TUB[0],TUB[1],.9,.2)}move('body',p[0]+.10,TUBY-.09+.018*Math.sin(time*1.5),p[2]+.05,.17,.05)}return}me.wetTub=false;
  if(me.sit){const x=SEAT[0]-me.p[0],z=SEAT[1]-me.p[2],l=Math.hypot(x,z);if(l>.02){const v=Math.min(l,1.3*dt);me.p[0]+=x/l*v;me.p[2]+=z/l*v;if(wet&&!sim)ring(me.p[0],me.p[2],.12)}if(wet)move('body',me.p[0],-.1,me.p[2],.15,.05);me.p[1]+=(.50-me.p[1])*(1-Math.exp(-dt*(l<1.2?2.2:.6)));return}
  let moved=0;if(f||s){me.goal=me.after=null;const l=Math.hypot(f,s),v=sp/l,c=Math.cos(me.yaw),n=Math.sin(me.yaw);if(step(me.p,me.p[0]+(-n*f+c*s)*v,me.p[2]+(-c*f-n*s)*v))moved=1}
  else if(me.goal){const x=me.goal[0]-me.p[0],z=me.goal[1]-me.p[2],l=Math.hypot(x,z),v=Math.min(l,sp);if(l<.06||!step(me.p,me.p[0]+x/l*v,me.p[2]+z/l*v)){me.goal=l<.3&&me.route?.shift()||null;if(!me.goal&&me.after){const w=me.after;me.after=null;go(w)}}else moved=1}
  if(wet)move('body',me.p[0],-.1,me.p[2],.15,.05);if(moved&&wet){me.wake=(me.wake||0)+sp;if(me.wake>.28){me.wake=0;if(!sim)ring(me.p[0],me.p[2],.14);snd?.dip([me.p[0],me.p[2]],.35)}}
  me.p[1]+=(floor(me.p[0],me.p[2])+EYE-me.p[1])*(1-Math.exp(-dt*5))}

// ---------- sound ----------
let ac=null,snd=null,sound=true;
function audio(){if(!ac)try{ac=new(window.AudioContext||window.webkitAudioContext)();snd=makeSpring(ac,SPLASH);snd.mute(!sound)}catch(e){console.error(e)}ac?.resume?.()}
$('snd').onclick=()=>{sound=!sound;$('snd').setAttribute('aria-pressed',sound);audio();snd?.mute(!sound)};

// ---------- headset ----------
const rigM=()=>pose(rig.yaw,0,[rig.p[0],rig.p[1]+rig.tall-rig.sit,rig.p[2]]);
function readHands(frame,dt,head){
  const M=rigM();hands=[...session.inputSources].filter(s=>s.targetRayMode==='tracked-pointer').slice(0,2).map(s=>{
    const h=hands.find(x=>x.src===s)||{src:s,b:[],buzz:(a,t)=>{try{s.gamepad?.hapticActuators?.[0]?.pulse?.(a,t)}catch{}}},side=s.handedness==='left'?'left':'right';let J=null;
    if(s.hand){J=HD.names.map(n=>{const q=frame.getJointPose?.(s.hand.get(n),refSpace);return q&&mmul(M,q.transform.matrix)});if(J.some(q=>!q))J=null}
    else{const q=s.gripSpace&&frame.getPose(s.gripSpace,refSpace);if(q){const W=mmul(mmul(M,q.transform.matrix),GRIP[side]);const g=s.gamepad?.buttons||[],on=i=>g[i]?.touched?1:0,tr=Math.max((g[0]?.value||0),on(0)*.18),gr=g[1]?.value||0,th=on(3)||on(4)||on(5)||on(0)&&tr>.5?.75:.08;J=HD[side].bend(ease(h,bino.by===s?[.45,.30,.40,.44,.50]:[Math.max(th,gr*.6),.06+tr*.94,.08+gr*.92,.10+gr*.90,.14+gr*.86],dt)).map(m=>mmul(W,m))}}
    if(J){if(putHand(side,side,J,dt,h)&&h.v>.25&&time>(h.next||0)){h.next=time+.07;h.buzz(clamp(h.v*.12,.03,.25),25)}}else snd?.swish(side,null,0);
    holdBino(s,h,J,frame,M);const b=s.gamepad?.buttons||[],a=!!(b[4]?.pressed||s.hand&&h.pinch&&!h.near&&bino.by!==s);if(a&&!h.b[0]){const p=pos(head),d=Math.hypot(p[0]-TUB[0],p[2]-TUB[1]);if(rig.to)rig.to=null;else if(inTub(p[0],p[2])){rig.to=[3.75,TUB[1]]}else if(d<1.9){rig.to=[...TUB]}else rig.down=!rig.down}h.b=[a];h.out=b[5]?.pressed?(h.out||0)+dt:0;if(h.out>.8){const z=session;h.out=-99;setTimeout(()=>z.end())}
    const ax=s.gamepad?.axes||[],x=ax[2]||0,y=ax[3]||0;
    if(!s.hand&&s.handedness==='left'&&Math.hypot(x,y)>.15){rig.to=null;const f=fwd(head),l=Math.hypot(f[0],f[2])||1,fx=f[0]/l,fz=f[2]/l,p=pos(head),v=(inBath(p[0],p[2])?.8:onSnow(p[0],p[2])?1.05:1.5)*dt,r=[...p];step(r,p[0]+(-fx*y-fz*x)*v,p[2]+(-fz*y+fx*x)*v);rig.p[0]+=r[0]-p[0];rig.p[2]+=r[2]-p[2]}
    if(!s.hand&&s.handedness==='right'){if(Math.abs(x)>.7&&!h.turned){h.turned=true;const a=-Math.sign(x)*Math.PI/6,p=pos(head),c=Math.cos(a),n=Math.sin(a),dx=rig.p[0]-p[0],dz=rig.p[2]-p[2];rig.p[0]=p[0]+c*dx+n*dz;rig.p[2]=p[2]-n*dx+c*dz;rig.yaw+=a}if(Math.abs(x)<.4)h.turned=false}
    return h})}
const layer=(s,k)=>{const l=new XRWebGLLayer(s,gl,{antialias:true,depth:true,alpha:false,framebufferScaleFactor:k});try{l.fixedFoveation=1}catch{}s.updateRenderState({baseLayer:l,depthNear:.05,depthFar:90})};
$('vr').onclick=async()=>{audio();try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']});
    await gl.makeXRCompatible?.();layer(s,SHARP[0]);level=0;watch.t=0;watch.n=0;watch.skip=1500;try{const f=[...(s.supportedFrameRates||[])].filter(x=>x>=72).sort((a,b)=>a-b)[0];if(f)s.updateTargetFrameRate(f)?.catch?.(()=>{})}catch{}
    rig.tall=0;try{refSpace=await s.requestReferenceSpace('local-floor')}catch{refSpace=await s.requestReferenceSpace('local');rig.tall=EYE}rig.top=-9
    session=s;rig.p=[0,DECK,7.5];rig.to=null;rig.inTub=false;rig.yaw=0;rig.sit=0;rig.down=false;hands=[];setBino(false);bino.k=0;bino.yaw=null;bino.by=null;last=0;slow=0;
    s.addEventListener('selectstart',e=>{const h=hands.find(h=>h.src===e.inputSource);if(h)h.pinch=true});s.addEventListener('selectend',e=>{const h=hands.find(h=>h.src===e.inputSource);if(h)h.pinch=false});
    s.addEventListener('end',()=>{session=null;hands=[];bino.m=REST;bino.by=null;setBino(false);bino.k=0;shown.length=0;for(const k of['left','right'])snd?.swish(k,null,0);last=0;requestAnimationFrame(loop)});s.requestAnimationFrame(xrLoop)}catch(e){console.error(e);$('tip').textContent='VR did not start. Allow VR for this page and try again.'}};
navigator.xr?.isSessionSupported?.('immersive-vr').then(async ok=>{if(ok){while(!ready)await new Promise(r=>setTimeout(r,200));await loadLite();$('vr').hidden=false;TIP+=' In VR, the left stick walks, the right stick turns, and A or X sits you down in the bath, or carries you into the wooden one when you stand beside it. The trigger and grip close your fingers. Hold B or Y to leave. Drag your hands through the water. Binoculars hang on your chest: squeeze the grip to take them, lift them to your eyes, and pull the trigger to zoom.';if(!me.sit)$('tip').textContent=TIP}}).catch(()=>{});

// ---------- keep a headset smooth, or let go of it ----------
const headset=/Quest|OculusBrowser|Pico|Wolvic|Mobile VR/i.test(navigator.userAgent),SHARP=/Quest 2/.test(navigator.userAgent)?[.7,.6,,.45]:[small?.8:.9,.7,,.5]; // picture size at each level; a Quest 2 starts lower
const watch={t:0,n:0,skip:0};
function guard(s,ms){
  if(watch.skip>0){watch.skip-=Math.min(ms,400);return}watch.t+=ms;watch.n++;if(watch.t<1000)return;const f=watch.n*1000/watch.t;watch.t=watch.n=0;
  if(f<20&&level>0||f<9){Promise.resolve(s.end()).catch(()=>{});$('tip').textContent='VR was closed because this headset could not keep up. You can still look around here.';return}
  if(f<50&&level<3){level++;watch.skip=700;if(level!==2)layer(s,SHARP[level])}}

// ---------- frame ----------
function tick(now){const ms=last?now-last:16;last=now;const dt=Math.min(ms/1000,.05);time+=dt;for(let i=0;i<12;i++)if(rings[i*4+3]){rings[i*4+2]+=dt;if(rings[i*4+2]>4)rings[i*4+3]=0}
  // a machine that cannot keep up gives up the mirrored view first and keeps the baked reflection
  if(ready&&mirrorOn&&!Q.has('mirror')){slow=clamp(slow+(ms>(session?19:38)?1:-1.5),0,90);if(slow>=90)mirrorOn=false}return dt}
let awake=0;
function loop(now){
  if(session)return;requestAnimationFrame(loop);if(document.hidden){last=0;return}if(small){ // on a phone or headset the flat page rests when nobody touches it
    if(ptr||keys.size||bino.on||bino.k>0||me.goal||me.sit&&me.lead?.length||me.sit===true&&me.p[1]>.52||me.sit==='tub'&&me.p[1]>TUBY+.42)awake=now;if(now-(loop.at||0)<(now-awake<4000?30:troop?.list.some(m=>m.out.on)&&!headset?60:240))return;loop.at=now}const dt=tick(now);if(!ready)return;walk(dt);monkeys(dt,me.p);shown.length=0;lookThrough(dt);stirWater(dt);flow(dt);
  const cam=pose(me.yaw,me.pitch,me.p),dpr=Math.min(devicePixelRatio||1,small?1.25:2),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  strides(pos(cam));snd?.listen(cam);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawView(cam,proj(),null,0,0,w,h)}
function xrLoop(now,frame){
  const s=frame.session;if(s!==session)return;s.requestAnimationFrame(xrLoop);const ms=last?now-last:16,dt=tick(now);if(s.visibilityState==='hidden'){last=0;return}guard(s,ms);if(!ready||s!==session)return;const vp=frame.getViewerPose(refSpace);if(!vp)return;
  // you are 5 ft tall here, whatever your own height: the tallest you have stood so far counts as standing straight. Bending and reaching stay your own
  const hy=vp.transform.matrix[13];if(rig.top<-5){rig.top=hy;rig.tall=EYE-hy}else{rig.top=Math.max(rig.top,hy);rig.tall+=(EYE-rig.top-rig.tall)*(1-Math.exp(-dt*3))}
  const head=mmul(rigM(),vp.transform.matrix),p=pos(head);shown.length=0;readHands(frame,dt,head);carryBino(head,dt);lookThrough(dt);if(bino.k>0)shown.length=0;if(rim(p[0],p[2])<.95)move('body',p[0],-.1,p[2],.15,.05);
  if(rig.to){const x=rig.to[0]-p[0],z=rig.to[1]-p[2],l=Math.hypot(x,z),v=Math.min(l,1.1*dt);if(l<.04)rig.to=null;else{rig.p[0]+=x/l*v;rig.p[2]+=z/l*v}} // A or X beside the wooden bath carries you in or out of it
  const tub=inTub(p[0],p[2]);if(tub!==rig.inTub){rig.inTub=tub;rig.down=tub;if(tub){snd?.dip(TUB,.9,TUBY);ring(TUB[0],TUB[1],.9,.2);hands.forEach(h=>h.buzz(.35,60))}}if(tub)move('body',p[0],TUBY-.09+.018*Math.sin(time*1.5),p[2],.17,.05);monkeys(dt,p);flow(dt);strides(p);snd?.listen(head);
  rig.p[1]+=(floor(p[0],p[2])-rig.p[1])*(1-Math.exp(-dt*4));rig.sit+=((rig.down&&(inBath(p[0],p[2])||inTub(p[0],p[2]))?clamp(vp.transform.matrix[13]+rig.tall+(inTub(p[0],p[2])?DECK-TUBY-.40:WADE-.45),0,1.3):0)-rig.sit)*(1-Math.exp(-dt*2));
  const l=s.renderState.baseLayer,M=rigM();gl.bindFramebuffer(gl.FRAMEBUFFER,l.framebuffer);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  vp.views.forEach((v,i)=>{const r=l.getViewport(v);if(!r.width)return;let c=mmul(M,v.transform.matrix),P=v.projectionMatrix;if(bino.k>0){const z=bino.zs,e=V.add(p,V.sub(pos(c),p),Math.min(1,1.6/z));P=new Float32Array(P);P[0]*=z;P[5]*=z;c=new Float32Array(c);c.set(e,12)}drawView(c,P,l.framebuffer,r.x,r.y,r.width,r.height,Math.min(i,1))})}
canvas.addEventListener('webglcontextlost',()=>fail('The graphics chip reset. Reload the page to carry on.'));

load().catch(e=>{console.error(e);fail('The hot spring did not load. Check your connection and reload.')});requestAnimationFrame(loop)}
}
