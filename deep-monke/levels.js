// The places, their textures and their lighting. Light is worked out once per level, corner by corner with real shadow rays,
// and stored in the walls, so a headset only has to draw plain textures.
import * as THREE from 'three';
import {createWorld,addBox,addTris,overlap,sweep} from './locomotion.js';
import {surfaceNets,smin,smax,mergeColored} from './models.js';
const {abs,min,max,hypot,floor,ceil,PI}=Math;
export const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;

// ---------- textures ----------
const TX={};
function tex(id,size,m,draw){if(TX[id])return TX[id];const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d'),r=rng(id.length*977+id.charCodeAt(0)*31);draw(g,size,r);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.userData={m};return TX[id]=t}
const fill=(g,s,c)=>{g.fillStyle=c;g.fillRect(0,0,s,s)};
const specks=(g,s,r,n,cols,z=2)=>{for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.fillRect(r()*s,r()*s,1+r()*z,1+r()*z)}};
const blots=(g,s,r,n,col,R)=>{for(let i=0;i<n;i++){const x=r()*s,y=r()*s,q=R*(.4+r());for(const dx of [-s,0,s])for(const dy of [-s,0,s]){if(x+dx<-q||x+dx>s+q||y+dy<-q||y+dy>s+q)continue;const gr=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,q);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x+dx-q,y+dy-q,2*q,2*q)}}};
const crack=(g,s,r,col,n)=>{g.strokeStyle=col;g.lineWidth=1.2;for(let i=0;i<n;i++){let x=r()*s,y=r()*s,a=r()*6.28;g.beginPath();g.moveTo(x,y);for(let k=0;k<9;k++){a+=(r()-.5)*1.3;x+=Math.cos(a)*s*.03;y+=Math.sin(a)*s*.03;g.lineTo(x,y)}g.stroke()}};
const grid=(g,s,n,gap,f)=>{const q=s/n;for(let j=0;j<n;j++)for(let i=0;i<n;i++){g.fillStyle=f(i,j);g.fillRect(i*q+gap,j*q+gap,q-2*gap,q-2*gap)}};
const T={
  concrete:()=>tex('concrete',512,3.6,(g,s,r)=>{fill(g,s,'#c9cbd0');blots(g,s,r,12,'rgba(110,114,124,.09)',110);blots(g,s,r,14,'rgba(255,255,255,.2)',80);specks(g,s,r,3200,['rgba(90,92,100,.16)','rgba(255,255,255,.2)'],1.6);specks(g,s,r,26,['rgba(50,50,56,.5)'],5);crack(g,s,r,'rgba(80,82,90,.38)',3)}),
  slab:()=>tex('slab',512,2.4,(g,s,r)=>{fill(g,s,'#63666e');grid(g,s,3,1.3,()=>{const v=140+r()*12|0;return `rgb(${v},${v},${v+5})`});specks(g,s,r,9000,['rgba(50,50,56,.3)','rgba(210,210,215,.16)'],2);blots(g,s,r,6,'rgba(40,42,50,.12)',90)}),
  dark:()=>tex('dark',256,2,(g,s,r)=>{fill(g,s,'#3a3b41');specks(g,s,r,2600,['#2c2d32','#4a4b52'],2);blots(g,s,r,8,'rgba(110,70,44,.2)',40)}),
  metal:()=>tex('metal',256,1.6,(g,s,r)=>{fill(g,s,'#6d747c');specks(g,s,r,1800,['#5a6068','#828a92'],3);g.fillStyle='rgba(20,22,26,.6)';for(let i=0;i<4;i++)g.fillRect(0,i*s/4,s,2);g.fillStyle='#3c4148';for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.beginPath();g.arc(i*s/4+10,j*s/4+10,3,0,7);g.fill()}}),
  crate:()=>tex('crate',256,1,(g,s,r)=>{fill(g,s,'#7c5733');for(let i=0;i<6;i++){g.fillStyle=`rgb(${122+r()*26|0},${84+r()*20|0},${48+r()*14|0})`;g.fillRect(0,i*s/6+1,s,s/6-2);g.fillStyle='rgba(50,30,14,.25)';for(let k=0;k<8;k++)g.fillRect(r()*s,i*s/6+r()*s/6,40+r()*80,1.4)}g.strokeStyle='#5a3c20';g.lineWidth=20;g.strokeRect(8,8,s-16,s-16);g.strokeStyle='rgba(30,16,6,.5)';g.lineWidth=2;g.strokeRect(19,19,s-38,s-38)}),
  plank:()=>tex('plank',256,1.2,(g,s,r)=>{fill(g,s,'#8a5e38');for(let i=0;i<70;i++){g.fillStyle=`rgba(${i%2?50:190},${i%2?28:130},${i%2?12:80},${.06+r()*.13})`;g.fillRect(r()*s,0,1+r()*4,s)}specks(g,s,r,500,['rgba(50,28,12,.2)'],2)}),
  garage:()=>tex('garage',256,1.6,(g,s,r)=>{for(let i=0;i<16;i++){g.fillStyle=i%2?'#c8681c':'#b85c16';g.fillRect(0,i*16,s,16);g.fillStyle='rgba(60,24,4,.55)';g.fillRect(0,i*16,s,2)}specks(g,s,r,500,['rgba(60,30,10,.25)'],3)}),
  hazard:()=>tex('hazard',128,.7,(g,s)=>{fill(g,s,'#f0c21c');g.fillStyle='#17171a';for(let i=-1;i<3;i++){g.beginPath();g.moveTo(i*64,s);g.lineTo(i*64+32,s);g.lineTo(i*64+32+s,0);g.lineTo(i*64+s,0);g.fill()}}),
  paper:()=>tex('paper',512,1.6,(g,s,r)=>{fill(g,s,'#cdc58c');g.strokeStyle='rgba(158,146,86,.2)';g.lineWidth=3.5;for(let y=-40;y<s+40;y+=32)for(let x=0;x<s;x+=64){g.beginPath();g.moveTo(x,y+16);g.lineTo(x+32,y);g.lineTo(x+64,y+16);g.stroke()}g.fillStyle='rgba(236,226,158,.18)';for(let x=0;x<s;x+=128)g.fillRect(x,0,64,s);specks(g,s,r,3000,['rgba(110,98,40,.18)','rgba(255,250,200,.16)'],2);blots(g,s,r,7,'rgba(120,100,30,.15)',80)}),
  carpet:()=>tex('carpet',256,1.6,(g,s,r)=>{fill(g,s,'#cabd8c');specks(g,s,r,16000,['#b8aa78','#dacf9f','#c2b584','#aa9c6b'],1.6)}),
  ceil:()=>tex('ceil',256,1.33,(g,s,r)=>{fill(g,s,'#d8d5c2');specks(g,s,r,1800,['#c1bda7','#e6e3d2'],2);g.strokeStyle='#8f8b76';g.lineWidth=4;g.strokeRect(0,0,s,s);g.beginPath();g.moveTo(0,s/2);g.lineTo(s,s/2);g.stroke()}),
  tileW:()=>tex('tileW',512,1.6,(g,s,r)=>{fill(g,s,'#7fa3b8');grid(g,s,14,1.6,()=>{const v=r()*16|0;return `rgb(${212+v},${228+v*.8|0},${236+v*.8|0})`})}),
  tileT:()=>tex('tileT',512,2.6,(g,s,r)=>{fill(g,s,'#124940');grid(g,s,4,3.5,()=>{const v=r()*18|0;return `rgb(${84+v},${180+v},${156+v})`});specks(g,s,r,2500,['rgba(255,255,255,.12)','rgba(10,70,60,.14)'],2)}),
  tileP:()=>tex('tileP',512,1.6,(g,s,r)=>{fill(g,s,'#2a7fb8');grid(g,s,10,2,()=>{const v=r()*22|0;return `rgb(${92+v},${182+v},${226+v*.6|0})`})}),
  wood:()=>tex('wood',512,2.4,(g,s,r)=>{for(let j=0;j<16;j++){let x=-r()*160;while(x<s){const w=110+r()*150,v=r()*32|0;g.fillStyle=`rgb(${178+v},${128+v*.8|0},${78+v*.6|0})`;g.fillRect(x,j*32,w-1.5,30.5);g.fillStyle='rgba(110,66,30,.16)';for(let k=0;k<5;k++)g.fillRect(x+r()*w*.5,j*32+r()*30,w*.4,1);x+=w}}}),
  brick:()=>tex('brick',512,1.8,(g,s,r)=>{fill(g,s,'#d9d4c8');for(let j=0;j<16;j++)for(let i=-1;i<8;i++){const v=r()*14|0;g.fillStyle=`rgb(${226+v},${221+v},${208+v})`;g.fillRect(i*64+(j%2)*32+1.5,j*32+1.5,61,29)}specks(g,s,r,2000,['rgba(120,110,90,.13)'],3)}),
  red:()=>tex('red',128,1.2,(g,s,r)=>{fill(g,s,'#8e2230');specks(g,s,r,900,['#7b1b28','#a02c3a'],3)}),
  board:()=>tex('board',256,2,(g,s,r)=>{fill(g,s,'#23493a');blots(g,s,r,9,'rgba(220,235,225,.1)',60);g.strokeStyle='rgba(240,245,240,.5)';g.lineWidth=2;for(let i=0;i<5;i++){g.beginPath();g.moveTo(20,40+i*42);for(let x=20;x<200;x+=9)g.lineTo(x,40+i*42+r()*10);g.stroke()}}),
  blue:()=>tex('blue',128,1.2,(g,s,r)=>{fill(g,s,'#274f8f');specks(g,s,r,900,['#214581','#325da1'],3)}),
  locker:()=>tex('locker',256,1.2,(g,s)=>{for(let i=0;i<3;i++){const x=i*s/3;g.fillStyle='#2c5290';g.fillRect(x,0,s/3,s);g.fillStyle='#1a3360';g.fillRect(x,0,3,s);g.fillStyle='#16294d';for(let k=0;k<4;k++)g.fillRect(x+20,24+k*9,s/3-40,4);g.fillStyle='#c6cbd2';g.fillRect(x+s/3-20,s*.5,6,20)}}),
  lockerR:()=>tex('lockerR',256,1.2,(g,s)=>{for(let i=0;i<3;i++){const x=i*s/3;g.fillStyle='#a8433a';g.fillRect(x,0,s/3,s);g.fillStyle='#6e2822';g.fillRect(x,0,3,s);g.fillStyle='#5a1f1a';for(let k=0;k<4;k++)g.fillRect(x+20,24+k*9,s/3-40,4);g.fillStyle='#c6cbd2';g.fillRect(x+s/3-20,s*.5,6,20)}}),
  rock:()=>tex('rock',512,5,(g,s,r)=>{fill(g,s,'#8f8c88');blots(g,s,r,60,'rgba(40,38,40,.28)',60);blots(g,s,r,50,'rgba(230,228,224,.22)',44);specks(g,s,r,9000,['rgba(40,38,40,.3)','rgba(240,238,234,.2)'],3);crack(g,s,r,'rgba(30,28,30,.5)',26)}),
  cloth:()=>tex('cloth',128,.8,(g,s)=>{for(let x=0;x<s;x++){const v=Math.sin(x/s*PI*4)*.5+.5;g.fillStyle=`rgb(${96+v*92|0},${14+v*16|0},${22+v*18|0})`;g.fillRect(x,0,1,s)}}),
  lino:()=>tex('lino',512,2.4,(g,s,r)=>{fill(g,s,'#b9b3a2');grid(g,s,4,1.2,(i,j)=>{const v=r()*8|0;return (i+j)%4===0?`rgb(${150+v},${152+v},${156+v})`:`rgb(${222+v},${216+v},${200+v})`});specks(g,s,r,5000,['rgba(90,84,70,.16)','rgba(255,255,255,.2)'],2);blots(g,s,r,5,'rgba(90,80,50,.1)',90)}),
  books:()=>tex('books',512,2.2,(g,s,r)=>{fill(g,s,'#2a1a10');const C=['#8a2f28','#2f4f7c','#3c6b45','#b08a3a','#5a3a68','#c9bda0','#30363f','#a3562c'];for(let j=0;j<5;j++){const y=j*s/5;let x=2;while(x<s-8){const w=9+r()*15,h=s/5*(.62+r()*.22);if(r()<.08){x+=w*1.6;continue}g.fillStyle=C[r()*8|0];g.fillRect(x,y+s/5-12-h,w-1.5,h);g.fillStyle='rgba(255,240,200,.45)';g.fillRect(x+2,y+s/5-12-h*.8,w-5.5,3);x+=w}g.fillStyle='#6d4526';g.fillRect(0,y+s/5-12,s,12)}}),
  plain:()=>tex('plain',64,2,(g,s,r)=>{fill(g,s,'#e9e9ea');specks(g,s,r,200,['#dcdcde','#f2f2f3'],2)}),
};
export const PIXEL='"Silkscreen","Courier New",monospace';
export function sign(lines,w,h,o={}){const c=document.createElement('canvas'),k=o.k||220;c.width=w*k;c.height=h*k;const g=c.getContext('2d');const draw=(L=lines)=>{g.fillStyle=o.bg||'#101114';g.fillRect(0,0,c.width,c.height);if(o.border){g.strokeStyle=o.border;g.lineWidth=7;g.strokeRect(9,9,c.width-18,c.height-18)}
    g.textAlign='center';g.textBaseline='middle';let H=0;for(const l of L)H+=(l.s||.12)*1.28;let y=(h-H)/2;for(const l of L){const s=(l.s||.12);g.font=`${s*k|0}px ${PIXEL}`;g.fillStyle=l.c||'#fff';g.fillText(l.t,c.width/2,(y+s*.66)*k,c.width-30);y+=s*1.28}t.needsUpdate=true};
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;draw();const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,fog:!o.bright,transparent:!!o.clear}));m.userData.draw=draw;return m}

// your flashlight: a cone from the camera, added to the baked light
export const FLASH={value:0};
const torch=s=>{s.uniforms.fl=FLASH;s.vertexShader='varying vec3 vV;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvV=mvPosition.xyz;');s.fragmentShader='varying vec3 vV;uniform float fl;\n'+s.fragmentShader.replace('#include <color_fragment>','float fc=smoothstep(.78,.97,-normalize(vV).z)*fl*1.15/(1.+dot(vV,vV)*.02);diffuseColor.rgb*=vColor+vec3(1.,.96,.86)*fc;')};
// ---------- level builder ----------
export class Level{
  constructor(id,name,o){Object.assign(this,{id,name,sky:0x101114,fog:[0x101114,10,60],amb:[.1,.1,.12],world:createWorld(),G:new THREE.Group(),bx:[],lights:[],waters:[],doors:[],buttons:[],touch:[],tick:[],spawn:{p:[0,1,0],yaw:0},spawns:{},res:.85,hemi:1,kill:-12,kind:'tile',...o})}
  // a solid block, also what you see. mat: texture name; o.c tint; o.skip faces; o.ghost: seen but not touched; o.hid: touched but not seen
  box(x0,x1,y0,y1,z0,z1,mat='concrete',o={}){const b={a:[x0,y0,z0],b:[x1,y1,z1],mat,c:o.c||0xffffff,o};if(!o.ghost)addBox(this.world,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],[0,0,0],{kind:o.kind||this.kind,fric:8,...(o.hit||{})});if(!o.hid)this.bx.push(b);return b}
  hit(c,s,rot=[0,0,0],o={}){return addBox(this.world,c,s,rot,{kind:this.kind,fric:8,...o})}
  // a wall with doorways: along x (z fixed) or along z (x fixed); gaps [[from,to,height]...]
  wall(ax,at,t,from,to,y0,y1,gaps,mat,o={}){const p=(a,b,c,d)=>{if(b-a<.01||d-c<.01)return;ax==='x'?this.box(a,b,c,d,at-t/2,at+t/2,mat,o):this.box(at-t/2,at+t/2,c,d,a,b,mat,o)};let q=from;for(const [a,b,h] of [...gaps].sort((u,v)=>u[0]-v[0])){p(q,a,y0,y1);p(a,b,y0+h,y1);q=b}p(q,to,y0,y1)}
  light(p,I,c=[1,.97,.9],o={}){this.lights.push({p,I,c,down:o.down??0,R:o.R||Math.sqrt(I*30),sh:o.sh!==false})}
  panel(x,y,z,w,d,I,c=[1,.97,.9],on=true){const q=(a,k)=>{const g=new THREE.PlaneGeometry(w+a,d+a);g.rotateX(PI/2);g.translate(x,y-k,z);return g};(this.pl||=[]).push([q(0,.012),on?new THREE.Color(...c).lerp(new THREE.Color(1,1,1),.5).getHex():0x55544c]);(this.pf||=[]).push([q(.12,.006),0x26272b]);if(on)this.light([x,y-.15,z],I,c,{down:.75})}
  mesh(geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);this.G.add(m);return m}
  drum(x,z,r,y0,y1,col,o={}){const h=y1-y0,g=new THREE.CylinderGeometry(r,r,h,o.seg||22,max(1,ceil(h/.8)),!!o.open);this.lit(g,x,(y0+y1)/2,z,col,o);if(!o.ghost){const k=r*.93;for(const a of [0,PI/4])this.hit([x,(y0+y1)/2,z],[k*1.76,h,k*1.0],[0,a,0]);for(const a of [PI/2,PI*.75])this.hit([x,(y0+y1)/2,z],[k*1.76,h,k*1.0],[0,a,0])}if(o.occ!==false)this.occ.push({a:[x-r*.72,y0,z-r*.72],b:[x+r*.72,y1,z+r*.72]})}
  occ=[];late=[];
  // any curved shape: gets its light corner by corner like the walls do
  lit(g,x,y,z,col=0xffffff,o={}){g.translate(x,y,z);this.late.push({g,col:new THREE.Color(col),mat:o.mat,o});}
  // a tilted block you can touch
  slab(c,s,rot,mat,col=0xffffff,o={}){const n=v=>max(1,min(14,Math.round(v/.7))),g=new THREE.BoxGeometry(...s,n(s[0]),n(s[1]),n(s[2]));g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));this.lit(g,...c,col,{mat,...o});if(!o.ghost)this.hit(c,s,rot,o.hit||{})}
  // a sculpted shape: seen and touched exactly as it looks
  sculpt(f,a,b,cell,at,col,mat){const g=surfaceNets(f,a,b,cell),p=g.attributes.position,ix=g.index.array,V=new Float32Array(ix.length*3);for(let i=0;i<ix.length;i++){V[i*3]=p.getX(ix[i])+at[0];V[i*3+1]=p.getY(ix[i])+at[1];V[i*3+2]=p.getZ(ix[i])+at[2]}addTris(this.world,V);this.lit(g,...at,col,{mat})}
  glow(x,y,z,sx,sy,sz,c){return this.mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshBasicMaterial({color:c,fog:false}),x,y,z)}
  bulbs(a,b,sag=.35,n=12){const C=[0xff4a3a,0x4aa8ff,0xffd23a,0x4ad86a,0xe05aff],q=[];for(let i=0;i<=n;i++){const t=i/n,g=new THREE.SphereGeometry(.045,8,6);g.translate(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(t*PI)*sag,a[2]+(b[2]-a[2])*t);q.push([g,C[i%5]])}this.G.add(new THREE.Mesh(mergeColored(q),new THREE.MeshBasicMaterial({vertexColors:true,fog:false})))}
  door(d){this.doors.push(d)}
  button(x,y,z,w,h,ax,press,o={}){const s=ax==='x'?[.12,h,w]:[w,h,.12];const box=addBox(this.world,[x,y,z],s,[0,0,0],{kind:'btn',btn:press});this.buttons.push({c:[x,y,z],h:s.map(v=>v/2),press,label:o.label});return box}
  shade(p,n){const A=this.amb,up=.8+.2*n[1];let r=A[0]*up,g=A[1]*up,b=A[2]*up;for(const L of this.lights){const dx=L.p[0]-p[0],dy=L.p[1]-p[1],dz=L.p[2]-p[2],d2=dx*dx+dy*dy+dz*dz;if(d2>L.R*L.R)continue;const d=Math.sqrt(d2)||1e-3,nl=(dx*n[0]+dy*n[1]+dz*n[2])/d;if(nl<=0)continue;
      let k=L.I*nl/(d2+.6)*(1-d2/(L.R*L.R));if(L.down)k*=(1-L.down)+L.down*max(0,dy/d);if(k<.004)continue;if(L.sh&&this.blocked(p,L.p,L.occ||(L.occ=this.occ.filter(b=>{let d=0;for(let a=0;a<3;a++){const q=max(b.a[a]-L.p[a],0,L.p[a]-b.b[a]);d+=q*q}return d<L.R*L.R&&b.b[1]>.02}))))continue;r+=k*L.c[0];g+=k*L.c[1];b+=k*L.c[2]}return [r,g,b]}
  glowAt(x,y,z){let r=this.amb[0],g=this.amb[1],b=this.amb[2];for(const L of this.lights){const d2=(L.p[0]-x)**2+(L.p[1]-y)**2+(L.p[2]-z)**2;if(d2>L.R*L.R)continue;const k=L.I*.55/(d2+1)*(1-d2/(L.R*L.R));r+=k*L.c[0];g+=k*L.c[1];b+=k*L.c[2]}return [r,g,b]}
  around(x,z){const k=floor(x/2)+floor(z/2)*4096;let c=(this.hash||(this.hash=new Map())).get(k);if(!c){const u=floor(x/2)*2-.7,v=floor(z/2)*2-.7;this.hash.set(k,c=this.occ.filter(b=>b.a[0]<u+3.4&&b.b[0]>u&&b.a[2]<v+3.4&&b.b[2]>v))}return c}
  blocked(p,q,list=this.occ){const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]];for(const b of list){let t0=.001,t1=.97,ok=true;for(let a=0;a<3;a++){if(abs(d[a])<1e-6){if(p[a]<b.a[a]||p[a]>b.b[a]){ok=false;break}continue}let u=(b.a[a]-p[a])/d[a],v=(b.b[a]-p[a])/d[a];if(u>v){const s=u;u=v;v=s}if(u>t0)t0=u;if(v<t1)t1=v;if(t0>t1){ok=false;break}}if(ok)return true}return false}
  ao(p,n){let h=0;for(const b of this.around(p[0],p[2])){let d2=0,f=0;for(let a=0;a<3;a++){const q=max(b.a[a],min(b.b[a],p[a]+n[a]*.3))-(p[a]+n[a]*.3);d2+=q*q;f+=q*n[a]}if(d2<.09)h=max(h,1-Math.sqrt(d2)/.3)}return 1-.42*h}
  finish(){for(const [l,fog] of [[this.pl,false],[this.pf,true]])if(l)this.mesh(mergeColored(l),new THREE.MeshBasicMaterial({vertexColors:true,fog}));for(const b of this.bx)if(!b.o.ghost&&b.o.occ!==false)this.occ.push(b);
    const by=new Map(),inside=(p)=>{for(const b of this.around(p[0],p[2]))if(p[0]>b.a[0]&&p[0]<b.b[0]&&p[1]>b.a[1]&&p[1]<b.b[1]&&p[2]>b.a[2]&&p[2]<b.b[2])return true;return false};
    const get=k=>{let B=by.get(k);if(!B)by.set(k,B={P:[],U:[],C:[],I:[]});return B};
    for(const b of this.bx){const B=get(b.mat),tm=T[b.mat]().userData.m*(b.o.ts||1),col=new THREE.Color(b.c);for(let a=0;a<3;a++)for(const s of [-1,1]){const u=(a+1)%3,v=(a+2)%3,U0=b.a[u],U1=b.b[u],W0=b.a[v],W1=b.b[v],pl=s>0?b.b[a]:b.a[a],nu=max(1,min(60,Math.round((U1-U0)/this.res))),nv=max(1,min(60,Math.round((W1-W0)/this.res))),n=[0,0,0];n[a]=s;
        const at=(i,j,off)=>{const p=[0,0,0];p[a]=pl+s*off;p[u]=U0+(U1-U0)*i/nu;p[v]=W0+(W1-W0)*j/nv;return p};
        const vis=[];let any=false;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=!(inside(at(i+.5,j+.5,.03))&&inside(at(i+.04,j+.04,.03))&&inside(at(i+.96,j+.04,.03))&&inside(at(i+.04,j+.96,.03))&&inside(at(i+.96,j+.96,.03)));vis.push(q);any=any||q}if(!any)continue;
        const base=B.P.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=at(i,j,0),e=.05,l=at(i===0?e:i===nu?nu-e:i,j===0?e:j===nv?nv-e:j,.04);B.P.push(...p);const c=b.o.glow?[b.o.glow,b.o.glow,b.o.glow]:this.shade(l,n).map((x,k)=>x),o=b.o.glow?1:this.ao(l,n);B.C.push(c[0]*o*col.r,c[1]*o*col.g,c[2]*o*col.b);
          const [tu,tv]=a===1?[p[0],p[2]]:a===0?[p[2],p[1]]:[p[0],p[1]];B.U.push(tu/tm,tv/tm)}
        for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){if(!vis[i+j*nu])continue;const q=base+j*(nu+1)+i,r=q+nu+1;if(s>0)B.I.push(q,q+1,r+1,q,r+1,r);else B.I.push(q,r+1,q+1,q,r,r+1)}}}
    for(const {g,col,mat,o} of this.late){const B=get(mat||'plain'),g2=g.index?g:g,p=g2.attributes.position,n=g2.attributes.normal,base=B.P.length/3,tm=T[mat||'plain']().userData.m,uv=g2.attributes.uv;for(let i=0;i<p.count;i++){const P=[p.getX(i),p.getY(i),p.getZ(i)],N=[n.getX(i),n.getY(i),n.getZ(i)],c=o.glow?[o.glow,o.glow,o.glow]:this.shade([P[0]+N[0]*.25,P[1]+N[1]*.1,P[2]+N[2]*.25],N);B.P.push(...P);B.C.push(c[0]*col.r,c[1]*col.g,c[2]*col.b);o.uv?B.U.push(uv.getX(i)*o.uv[0]/tm,P[1]/tm):B.U.push((P[0]+P[2])/tm,P[1]/tm)}
      if(g2.index)for(const i of g2.index.array)B.I.push(base+i);else for(let i=0;i<p.count;i++)B.I.push(base+i)}
    for(const [k,B] of by){if(!B.I.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(B.P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(B.U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(B.C,3));g.setIndex(B.I);const q=new THREE.MeshBasicMaterial({map:T[k](),vertexColors:true});q.onBeforeCompile=torch;this.G.add(new THREE.Mesh(g,q))}
    this.bx.length=this.late.length=0;return this}
  waterAt(x,z){for(const w of this.waters)if(x>w.x0&&x<w.x1&&z>w.z0&&z<w.z1&&!(w.not&&w.not(x,z)))return w;return null}
  // ---- where things can walk: a grid of open floor, for monsters, taggers and hiding places ----
  nav(cell=.8){if(this.N)return this.N;const [x0,z0,x1,z1]=this.area,nx=ceil((x1-x0)/cell),nz=ceil((z1-z0)/cell),Y=new Float32Array(nx*nz).fill(NaN);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+(i+.5)*cell,z=z0+(j+.5)*cell;let y=this.floorAt?this.floorAt(x,z):0;if(y===null||Number.isNaN(y))continue;if(overlap(this.world,[x,y+.55,z],.36))continue;Y[i+j*nx]=y}
    return this.N={cell,x0,z0,nx,nz,Y,at:(x,z)=>{const i=floor((x-x0)/cell),j=floor((z-z0)/cell);return i<0||j<0||i>=nx||j>=nz?-1:i+j*nx},pos:k=>[x0+(k%nx+.5)*cell,Y[k],z0+(floor(k/nx)+.5)*cell],near(x,z){const k=this.at(x,z);if(k>=0&&!Number.isNaN(Y[k]))return k;let b=-1,bd=9;for(let q=0;q<Y.length;q++){if(Number.isNaN(Y[q]))continue;const p=this.pos(q),d=hypot(p[0]-x,p[2]-z);if(d<bd){bd=d;b=q}}return b}}}
  field(src){const N=this.nav(),D=new Int16Array(N.Y.length).fill(-1),Q=[];for(const s of src)if(s>=0&&D[s]<0){D[s]=0;Q.push(s)}for(let h=0;h<Q.length;h++){const k=Q[h],i=k%N.nx,j=floor(k/N.nx);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b;if(u<0||v<0||u>=N.nx||v>=N.nz)continue;const q=u+v*N.nx;if(D[q]>=0||Number.isNaN(N.Y[q])||abs(N.Y[q]-N.Y[k])>.8)continue;D[q]=D[k]+1;Q.push(q)}}return D}
  step(k,D,best){const N=this.N,i=k%N.nx,j=floor(k/N.nx);let r=k,rv=best(D[k],k);const ok=(u,v)=>u>=0&&v>=0&&u<N.nx&&v<N.nz&&D[u+v*N.nx]>=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b||!ok(i+a,j+b))continue;if(a&&b&&(!ok(i+a,j)||!ok(i,j+b)))continue;const q=i+a+(j+b)*N.nx,w=best(D[q],q);if(w>rv){rv=w;r=q}}return r}
}
const M=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o}),MB=(c,o={})=>new THREE.MeshBasicMaterial({color:c,...o});

// a doorway: dark recess, hazard lintel, lit square above, and the name of the place
function gate(L,o){const {ax,at,s,c,w=2.3,h=2.55,label,to,col}=o;const place=(u,y,d)=>ax==='x'?[c+u,y,at+s*d]:[at+s*d,y,c+u],ry=ax==='x'?(s>0?0:PI):(s>0?PI/2:-PI/2),D=1.7;
  const B=(u0,u1,y0,y1,d0,d1,m,q)=>{const a=place(u0,y0,d0),b=place(u1,y1,d1);L.box(min(a[0],b[0]),max(a[0],b[0]),y0,y1,min(a[2],b[2]),max(a[2],b[2]),m,q)};
  B(-w/2-.3,-w/2,0,h+.3,-D,0,'concrete');B(w/2,w/2+.3,0,h+.3,-D,0,'concrete');B(-w/2,w/2,h,h+.3,-D,0,'concrete');B(-w/2,w/2,-1,0,-D,0,'slab');B(-w/2-.3,w/2+.3,-1,h+.3,-D-.3,-D,'dark');
  B(-w/2-.2,w/2+.2,h,h+.26,0,.1,'hazard',{glow:.9,occ:false});
  const c0=document.createElement('canvas');c0.width=c0.height=64;const g=c0.getContext('2d'),gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(255,255,255,.25)');gr.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=gr;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c0);
  const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:col,map:t,fog:false}));p.position.set(...place(0,h/2,-D+.02));p.rotation.y=ry;L.G.add(p);
  for(let k=1;k<4;k++){const q=new THREE.Mesh(p.geometry,new THREE.MeshBasicMaterial({color:col,map:t,transparent:true,opacity:.16,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));q.position.set(...place(0,h/2,-D+.02+k*.38));q.rotation.y=ry;L.G.add(q)}
  const sg=sign(label,2.1,.62,{border:'#f0c21c'});sg.position.set(...place(0,h+.66,.03));sg.rotation.y=ry;L.G.add(sg);
  const C=new THREE.Color(col);L.light(place(0,1.3,-.5),5,[C.r+.1,C.g+.1,C.b+.1],{sh:false,R:7});L.light(place(0,h+1.1,.7),2.6,[1,1,.95],{sh:false,R:5});
  const a=place(-w/2,0,-D),b=place(w/2,h,-.75);L.door({a:[min(a[0],b[0]),-.5,min(a[2],b[2])],b:[max(a[0],b[0]),h,max(a[2],b[2])],to})}
const lampRow=(L,xs,zs,y,w,d,I,c,off=()=>false)=>{for(const x of xs)for(const z of zs)L.panel(x,y,z,w,d,I,c,!off(x,z))};

// ---------- things more than one place uses ----------
const pipe=(L,a,b,rad,col)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d),g=new THREE.CylinderGeometry(rad,rad,l,14,max(1,ceil(l)));const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...d).divideScalar(l));g.applyQuaternion(q);const m=[0,1,2].map(k=>(a[k]+b[k])/2);L.lit(g,...m,col,{mat:'dark'});L.hit(m,[0,1,2].map(k=>max(rad*1.75,abs(d[k]))));for(const t of [0,.25,.5,.75,1]){const f=new THREE.CylinderGeometry(rad*1.35,rad*1.35,.11,14);f.applyQuaternion(q);L.lit(f,a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t,col,{mat:'dark'})}};
const tank=(L,x,z)=>{const pts=[[0,2.12],[.16,2.12],[.18,2.02],[.45,1.96],[.62,1.76],[.62,.18],[.68,.16],[.68,0]].reverse().map(q=>new THREE.Vector2(...q));L.lit(new THREE.LatheGeometry(pts,24),x,0,z,0x9a9da6,{mat:'dark'});for(const y of [.55,1.0,1.45])L.drum(x,z,.65,y,y+.05,0xc0c3cc,{mat:'dark',ghost:1,occ:false,open:true});L.hit([x,.98,z],[1.05,1.96,1.05]);L.occ.push({a:[x-.45,0,z-.45],b:[x+.45,1.8,z+.45]})};
const shelf=(L,x0,x1,z0,z1,seed,top=2)=>{const W={occ:false};for(let z=z0;z<=z1+.01;z+=(z1-z0)/2)for(const x of [x0,x1])L.box(x-.06,x+.06,0,.8+1.2*top,z-.06,z+.06,'metal',W);const q=rng(seed);for(let k=0;k<=top;k++){const y=.45+1.2*k;L.box(x0-.05,x1+.05,y,y+.09,z0-.05,z1+.05,'metal',{occ:k%2===0});let z=z0+.1;while(z<z1-.5){const s=.5+q()*.38;if(q()<(k===top?.25:.72)&&z+s<z1){const w=min(x1-x0-.1,s+.1);L.box(x0+.05+q()*.1,x0+w,y+.09,y+.09+s*.95,z,z+s,q()<.8?'crate':'blue',W)}z+=s+.12}}};
const NO={occ:false},GH={ghost:1,occ:false};
const seatAt=(L,x,z,s,c='blue')=>{L.box(x-.2,x+.2,.42,.47,z-.2,z+.2,c,NO);L.box(x+s*.2-.02,x+s*.2+.02,.47,.88,z-.2,z+.2,c,NO);for(const a of [-1,1])for(const b of [-1,1])L.box(x+a*.17-.015,x+a*.17+.015,0,.42,z+b*.17-.015,z+b*.17+.015,'metal',GH)};
// a computer: k is which way the screen looks along x
const screen=(L,x,y,z,k,c=0x54d8ff)=>{L.box(x-.06,x+.06,y,y+.06,z-.14,z+.14,'dark',GH);L.box(x-.04,x+.04,y+.08,y+.46,z-.3,z+.3,'dark',NO);L.box(min(x+k*.04,x+k*.046),max(x+k*.04,x+k*.046),y+.12,y+.42,z-.26,z+.26,'plain',{...GH,glow:.95,c})};
// the machine that turns loot into bolts
function recycler(L,x,z){L.box(x-1.5,x+1.5,0,1.25,z-.65,z+.5,'metal');L.box(x-1.2,x+1.2,1.25,1.42,z-.45,z+.3,'metal',{c:0xaab0b8});L.box(x-.8,x+.8,1.42,1.95,z-.4,z+.2,'dark');L.box(x-.62,x+.62,1.95,1.97,z-.3,z+.1,'hazard',{glow:.9,ghost:1,occ:false});
  for(const u of [-1,1])L.box(x+u-.3,x+u+.3,.42,.92,z+.5,z+.55,'plain',{glow:1,c:0x3dff8a,ghost:1,occ:false});L.light([x,1.1,z+1.3],3,[.4,1,.6],{sh:false,R:5});const s=sign([{t:'RECYCLER',s:.17,c:'#3dff8a'}],1.4,.3);s.position.set(x,1.7,z+.22);L.G.add(s);L.recSign=s;L.rec=[x,z]}

// ================= THE LOBBY =================
export function base(S){const on=true,L=new Level('base','The lobby',{sky:0x15161b,fog:[0x191b21,20,75],amb:on?[.24,.24,.25]:[.15,.157,.185],spawn:{p:[0,.9,6.6],yaw:0},area:[-15,-12.2,27.4,10]}),X=15,Z=10,H=5.4,r=rng(5),X2=27.5;
  L.box(-X-2.5,X2+.5,-1,0,-Z-3.2,Z+.5,'slab');L.box(-X-.5,X+.5,H,H+1,-Z-.5,Z+.5,'concrete');
  const g=2.3;L.wall('x',-Z-.25,.5,-X-.5,X+.5,0,H,[[-7-g/2,-7+g/2,2.55],[7-g/2,7+g/2,2.55]],'concrete');L.wall('x',Z+.25,.5,-X-.5,X+.5,0,H,[],'concrete');
  L.wall('z',-X-.25,.5,-Z,Z,0,H,[[-3-g/2,-3+g/2,2.55],[3.4,7.4,2.6]],'concrete');L.wall('z',X+.25,.5,-Z,Z,0,H,[[-3-g/2,-3+g/2,2.55],[4.4,7.2,2.7]],'concrete');
  gate(L,{ax:'x',at:-Z,s:1,c:-7,to:'plant',col:0xe5e9f2,label:[{t:'THE BASE',s:.2,c:'#ffffff'},{t:'LOOT, SELL, STAY QUIET',s:.1}]});
  gate(L,{ax:'z',at:-X,s:1,c:-3,to:'splash',col:0x52b8ff,label:[{t:'DON\'T SPLASH',s:.2,c:'#7cc9ff'},{t:S.splash?'BEST ROUND '+S.splash:'SEVEN ROUNDS',s:.1}]});
  gate(L,{ax:'z',at:X,s:-1,c:-3,to:'school',col:0xff7a4a,label:[{t:'SCHOOL',s:.2,c:'#ff9a6e'},{t:'INFECTION TAG',s:.1}]});
  gate(L,{ax:'x',at:-Z,s:1,c:7,to:'hunt',col:0xff2a1c,label:[{t:'BE THE MONSTER',s:.18,c:'#ff6a5c'},{t:'TWO MINUTES',s:.1}]});
  // beams, skirting, wall pillars
  for(const z of [-5,0,5])L.box(-X,X,H-.36,H,z-.17,z+.17,'dark');for(const x of [-7.5,7.5])L.box(x-.1,x+.1,H-.2,H,-Z,Z,'dark',{occ:false});
  for(const [a,b] of [[-15,-8.45],[-5.55,4.6],[9.4,15]])L.box(a,b,0,.12,-Z,-Z+.05,'dark',{ghost:1,occ:false});L.box(-X,X,0,.12,Z-.05,Z,'dark',{ghost:1,occ:false});
  for(const x of [-10.9,-5.3])L.box(x-.28,x+.28,0,H,-Z,-Z+.22,'concrete',{occ:false});for(const x of [-9.4,9.4])L.box(x-.3,x+.3,0,H,Z-.24,Z,'concrete',{occ:false});
  lampRow(L,[-10.5,-3.5,3.5,10.5],[-7.4,-2.4,2.6,7.4],H,1.3,.5,on?17:11.5,on?[1,.96,.88]:[.86,.92,1],(x,z)=>!on&&(x*3+z*7|0)%5===0);
  for(const x of [-4.9,4.9]){L.drum(x,-.6,.52,0,H,0xb4b7c0,{mat:'dark',seg:20});for(const [a,b] of [[0,.24],[H-.24,H],[2.5,2.62]])L.drum(x,-.6,.6,a,b,0xc6c9d2,{mat:'dark',ghost:1,occ:false})}
  recycler(L,0,-.6);
  for(const x of [-1.9,1.9]){const c=new THREE.CylinderGeometry(.07,.07,H,8);L.lit(c,x,H/2,-1,0x9a9ca4,{mat:'dark'})}
  // a walkway up high, with ladders at both ends
  L.kind='metal';L.box(-11.4,11.4,3.0,3.09,.55,1.75,'metal',{occ:false,c:0xd6dbe2});for(const z of [.55,1.75])L.box(-11.4,11.4,2.86,3.0,z-.05,z+.05,'dark',{occ:false,c:0xc0c4cc});
  for(let x=-11.4;x<11.5;x+=2.28)if(abs(x)>1)L.box(x-.035,x+.035,3.09,3.75,1.7,1.77,'metal',{occ:false});for(const [a,b] of [[-11.4,-1.2],[1.2,11.4]])for(const y of [3.4,3.72])L.box(a,b,y,y+.05,1.71,1.76,'metal',{occ:false});
  for(const x of [-8.6,0,8.6])for(const z of [.6,1.7])L.box(x-.03,x+.03,3.09,H,z-.03,z+.03,'dark',{occ:false,ghost:1});
  for(const s of [-1,1]){L.hit([s*11.55,1.55,1.15],[.08,3.08,1.2]);for(const z of [.6,1.7])L.box(s*11.55-.05,s*11.55+.05,0,3.5,z-.05,z+.05,'metal',{occ:false,c:0xf0c21c});for(let y=.4;y<3;y+=.42)L.box(s*11.55-.05,s*11.55+.05,y,y+.09,.6,1.7,'metal',{occ:false,c:0xf0c21c})}L.kind='tile';
  // pipes
  pipe(L,[-14.5,4.5,9.6],[14.8,4.5,9.6],.18,0xb08a72);pipe(L,[-14.55,4.5,9.55],[-14.55,4.5,8.2],.18,0xb08a72);pipe(L,[-14.55,0,8.2],[-14.55,4.5,8.2],.18,0xb08a72);pipe(L,[-14.8,4.7,-9.6],[14.8,4.7,-9.6],.15,0x7f9a86);
tank(L,-10.1,-9.15);tank(L,13.9,8.9);
  // shelves full of crates: good climbing
  shelf(L,-14.8,-13.7,-9.4,-5.4,47,2);
  // the storeroom: tall aisles to climb
  L.box(X+.5,X2,4.4,5.4,-.5,Z,'concrete');L.wall('x',-.25,.5,X+.5,X2+.5,0,4.4,[[19.45,21.55,2.6]],'concrete');L.wall('x',Z+.25,.5,X+.5,X2+.5,0,4.4,[],'concrete');L.wall('z',X2+.25,.5,-.5,Z+.5,0,4.4,[],'concrete');
  L.box(X-.1,X,2.7,2.96,4.2,7.4,'hazard',{glow:.9,occ:false,ghost:1});{const t=sign([{t:'STOREROOM',s:.2,c:'#141416'}],1.8,.36,{bg:'#f4f3ee',border:'#141416',bright:1});t.position.set(X-.03,3.22,5.8);t.rotation.y=-PI/2;L.G.add(t)}
  shelf(L,18.2,19.4,.7,7.6,31,2);shelf(L,21.6,22.8,2.2,9.3,63,2);shelf(L,25.6,26.9,.7,8.6,81,2);for(const x of [17,20.4,24.2])for(const z of [2.5,7.2])L.panel(x,4.4,z,.5,1.3,on?8:5.6,[.9,.95,1]);L.box(19.4,21.6,2.86,2.95,4.2,5,'crate');L.box(22.8,25.6,2.86,2.95,3,3.8,'crate');
  L.box(16,17.2,0,.8,.3,1.2,'crate');L.box(16.1,16.9,.8,1.45,.3,1,'crate');
  for(const [x,z,s] of [])L.box(x-s/2,x+s/2,0,s,z-s/2,z+s/2,'crate',{ts:s});L.box(13.7,14.9,0,1.2,1.5,2.7,'crate',{ts:1.2});L.box(13.9,14.7,1.2,2,1.7,2.5,'crate',{ts:.8});
  for(const [x,z,c] of [[-13.5,6.9,0xc78a24],[-12.6,8.9,0x2c5fc4],[-11.7,8.7,0xc78a24],[10.4,8.9,0x2c5fc4],[11.4,9.1,0x8f2f26],[9.6,-1.7,0xc78a24]]){L.drum(x,z,.38,0,1.05,c,{mat:'plain'});for(const y of [.35,.7])L.drum(x,z,.4,y-.025,y+.025,c,{mat:'plain',ghost:1,occ:false})}
  for(const [x,z,q] of [[-15,-1.4,1],[15,-1.45,-1],[15,7.7,-1]]){L.box(min(x,x+q*.1),max(x,x+q*.1),1.35,1.85,z-.13,z+.13,'dark',{ghost:1,occ:false});for(const y of [1.48,1.72])L.glow(x+q*.11,y,z,.02,.17,.17,on?0x3dff8a:0xff2a1c)}
  // the command room: a round table that glows, screens, and two rows of seats
  {const a=17.8,b=X2,c=-12.2,h=4.2,cx=22.8,cz=-7.2;L.box(a-.5,b+.5,h,h+.6,c-.5,-.5,'concrete');L.wall('z',a-.25,.5,c-.5,-.5,0,h,[],'concrete');L.wall('z',b+.25,.5,c-.5,-.5,0,h,[],'concrete');L.wall('x',c-.25,.5,a,b,0,h,[],'concrete');
    for(const [u,v] of [[19.35,19.45],[21.55,21.65]])for(const z of [0,-.54])L.box(u,v,0,2.7,z,z+.04,'hazard',{...GH,glow:.9});for(const [z,ry] of [[.03,0],[-.53,PI]]){const t=sign([{t:ry?'STOREROOM':'COMMAND ROOM',s:.2,c:'#141416'}],2.4,.36,{bg:'#f4f3ee',border:'#141416',bright:1});t.position.set(20.5,2.95,z);t.rotation.y=ry;L.G.add(t)}
    for(const w of [[a,a+.03,c,-.5],[b-.03,b,c,-.5]])L.box(w[0],w[1],0,1.1,w[2],w[3],'dark',GH);L.box(a,b,0,1.1,c,c+.03,'dark',GH);
    L.drum(cx,cz,.75,0,.8,0x5a5d66,{mat:'dark'});L.drum(cx,cz,1.75,.8,.94,0x767a84,{mat:'dark',seg:36});L.drum(cx,cz,1.5,.94,.95,0xff9a2a,{mat:'plain',glow:.95,ghost:1,occ:false,seg:36});L.drum(cx,cz,1.1,.95,.957,0x5a2c08,{mat:'plain',glow:.9,ghost:1,occ:false,seg:36});L.drum(cx,cz,1.02,.957,.962,0xffb04a,{mat:'plain',glow:.95,ghost:1,occ:false,seg:36});for(const [x,z,w,d] of [[0,-.3,1.3,.05],[0,.35,1.1,.05],[-.4,0,.05,.9],[.35,.05,.05,1]])L.box(cx+x-w/2,cx+x+w/2,.962,.985,cz+z-d/2,cz+z+d/2,'plain',{...GH,glow:.9,c:0x5a2c08});
    L.light([cx,1.6,cz],7,[1,.58,.2],{sh:false,R:7});for(const [x,z] of [[19.6,-9.6],[26,-9.6],[19.6,-3.6],[26,-3.6]])L.panel(x,h,z,1.2,.5,9,[.95,.97,1]);
    L.box(20.3,25.3,1.5,3.5,c,c+.08,'dark',NO);[0xff9a2a,0x54d8ff,0x3dff8a].forEach((q,i)=>{L.box(20.5+i*1.6,21.95+i*1.6,1.7,3.3,c+.08,c+.09,'plain',{...GH,glow:.32,c:q});for(let k=0;k<5;k++)L.box(20.65+i*1.6,21+i*1.6+((k*37+i*11)%9)*.09,2+k*.22,2.08+k*.22,c+.09,c+.095,'plain',{...GH,glow:.95,c:q})});
    for(const z of [-10.4,-8.6,-5.8,-4]){L.box(26.3,27.2,.7,.78,z-.7,z+.7,'metal',NO);for(const q of [-.6,.6])L.box(26.35,27.15,0,.7,z+q-.04,z+q+.04,'metal',NO);screen(L,26.95,.78,z,-1,z<-7?0xff9a2a:0x54d8ff);seatAt(L,25.7,z,-1)}
    for(const x of [18.6,19.6])for(const z of [-10.6,-9.4,-8.2,-6.6,-5.4,-4.2])seatAt(L,x,z,-1,x<19?'red':'blue');
    pipe(L,[a+.2,3.7,c+.3],[b-.2,3.7,c+.3],.14,0x5f8a5a);L.box(23.6,24.8,0,1.1,-1.9,-.7,'crate');L.box(24.9,25.9,0,.9,-1.7,-.7,'crate');L.box(23.8,24.7,1.1,1.9,-1.7,-.8,'crate',NO)}
  // the hat stage: coloured spotlights and a carpet
  [0xff3a2a,0x3ad860,0x3a8bff,0xffc52a,0xff3a2a,0x3ad860,0x3a8bff].forEach((c,i)=>{const x=5.4-i*1.8;L.drum(x,8.75,.5,3.55,3.72,0x9a9ca4,{mat:'dark',ghost:1,occ:false,seg:8});L.mesh(new THREE.CircleGeometry(.43,8),MB(c,{fog:false}),x,3.54,8.75).rotation.x=PI/2;const C=new THREE.Color(c);L.light([x,3.3,8.6],2.6,[C.r+.12,C.g+.12,C.b+.12],{sh:false,R:4});const w=new THREE.CylinderGeometry(.02,.02,1.7,6);L.lit(w,x,4.55,8.75,0x777777,{mat:'dark'})});
  L.box(-6.8,6.8,0,.012,6.9,8.4,'red',{ghost:1,occ:false});for(const z of [7.02,8.2])L.box(-6.8,6.8,.012,.016,z,z+.08,'plain',{ghost:1,occ:false});
  // mirror room: the other side of the glass is a copy of this one, and so is the monkey in it
  L.box(-X-5.5,-X-.5,-1,0,2.6,8.2,'slab');L.box(-X-5.5,-X-.5,2.6,3.2,2.6,8.2,'concrete');L.box(-X-5.5,-X-.5,0,2.6,2.6,3.4,'concrete');L.box(-X-5.5,-X-.5,0,2.6,7.4,8.2,'concrete');L.box(-X-6,-X-5.5,0,2.6,2.6,8.2,'concrete',{c:0x9fb4c8});
  L.light([-X-2.4,2.2,5.4],7,[1,.97,.92],{sh:false,R:8});L.light([-X+2,2.6,5.4],7,[1,.97,.92],{R:8});L.hit([-X-.3,1.3,5.4],[.3,2.6,4]);L.mirror=-X-.15;{const gl=new THREE.Mesh(new THREE.PlaneGeometry(4,2.6),new THREE.MeshBasicMaterial({color:0xbfe4ff,transparent:true,opacity:.07,depthWrite:false}));gl.position.set(-X-.15,1.3,5.4);gl.rotation.y=PI/2;L.G.add(gl)}
  for(const [a,b,c,d] of [[3.3,7.5,2.55,2.7],[3.3,7.5,0,.08],[3.3,3.42,0,2.6],[7.38,7.5,0,2.6]])L.box(-X-.02,-X+.07,c,d,a,b,'metal',{ghost:1});
  return L}
// where somebody dug through the wall into the mines
function mineArch(L,cx,z,S){const h=(a,b)=>{const q=Math.sin(a*127.1+b*311.7)*43758.5453;return q-floor(q)};
  const hole=(x,y,k)=>{const a=Math.atan2(y-.9,x),n=floor(a*4.2),e=hypot(x/1.62,(y-.75)/1.95)-1;return min(e,max(abs(x)/1.62-1,(y-1)))*1.6-(h(n,k)-.35)*.42};
  L.sculpt((x,y,d)=>smax(max(abs(x)-2.12,y-3.55,abs(d)-.26),-hole(x,y,floor((d+.3)*3.4)),.03),[-2.25,-.1,-.45],[2.25,3.7,.45],.075,[cx,0,z-.25],0xffffff,'concrete');
  const n3=(x,y,q)=>Math.sin(x*3.1+q*1.7)*Math.sin(y*2.7+q)*.13+Math.sin(x*7+y*5+q*6)*.04;
  L.sculpt((x,y,d)=>-(smax(hypot(x/1.75,(y-.7)/2.1)-1,-y-.02,.1)*1.6+n3(x,y,d)*(y>.15?1:.25)),[-2.4,-.4,-3],[2.4,3.3,-.2],.15,[cx,0,z],0x9a6a3c,'rock');
  const p=L.mesh(new THREE.PlaneGeometry(4.6,3.5),MB(0x0a3a3c,{fog:false}),cx,1.6,z-2.75);p.renderOrder=0;for(let k=0;k<3;k++){const q=L.mesh(new THREE.PlaneGeometry(4.4,3.4),MB(0x1fd6c4,{transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}),cx,1.6,z-2.7+k*.4)}
  L.light([cx,1.6,z-2],6,[.15,1,.9],{sh:false,R:5});L.light([cx,2,z+.9],3.4,[1,.72,.36],{sh:false,R:5});
  for(const [x,y,w,hh] of [[-1.28,1.2,.24,2.4],[1.28,1.2,.24,2.4],[0,2.5,3,.26]])L.slab([cx+x,y,z-.95],[w,hh,.26],[0,0,x*.03],'crate');L.glow(cx,2.25,z-.8,.13,.2,.13,0xffc46a);
  // rails, rubble, cracks
  for(const x of [-.42,.42])L.box(cx+x-.03,cx+x+.03,.05,.12,z-2.8,z+3.2,'metal',{ghost:1,occ:false,c:0xb08a72});for(let k=0;k<9;k++)L.box(cx-.68,cx+.68,0,.05,z-2.5+k*.66,z-2.3+k*.66,'crate',{ghost:1,occ:false});
  [[-1.9,.5,.4,.3],[-2.4,.75,.26,.9],[1.95,.55,.45,.5],[2.6,.4,.24,1.3],[-1.5,1.2,.2,.2],[1.5,1.4,.18,.8],[2.2,1.3,.2,2]].forEach(([x,d,q,a])=>L.slab([cx+x,q*.38,z+d],[q*1.5,q*.8,q*1.1],[a*.2,a*2.3,.18],'concrete',0xe2e4e8));
  L.box(cx+2.5,cx+3.5,.35,.95,z+2.4,z+4,'metal',{c:0xb9a08c});L.box(cx+2.62,cx+3.38,.95,1.12,z+2.52,z+3.88,'rock',{c:0x7de8df,glow:.55,ghost:1});for(const a of [2.62,3.38])for(const b of [2.75,3.65]){const w=new THREE.CylinderGeometry(.2,.2,.09,14);w.rotateZ(PI/2);L.lit(w,cx+a,.2,z+b,0x9a9ca4,{mat:'dark'})}
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),R=rng(91);g.strokeStyle='rgba(30,30,36,.75)';for(let i=0;i<22;i++){let a=PI+R()*PI,x=256+Math.cos(a)*150,y=330+Math.sin(a)*195;g.lineWidth=1+R()*2.4;g.beginPath();g.moveTo(x,y);const n=5+R()*8|0;for(let k=0;k<n;k++){a+=(R()-.5)*1.1;x+=Math.cos(a)*15;y+=Math.sin(a)*15;g.lineTo(x,y)}g.stroke()}
  const t=new THREE.CanvasTexture(c);const m=L.mesh(new THREE.PlaneGeometry(5.6,5.2),MB(0xffffff,{map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}),cx,1.85,z+.012);
  const sg=sign([{t:'THE CAVES',s:.2,c:'#d9a0ff'},{t:'NEEDS TWO FUSES',s:.1}],2.1,.62,{border:'#f0c21c'});sg.position.set(cx,3.98,z+.05);L.G.add(sg);L.light([cx,4.3,z+.9],2.6,[1,1,.95],{sh:false,R:5});L.door({a:[cx-1.8,-.5,z-2.8],b:[cx+1.8,3,z-1.5],to:'mines'})}
// ================= THE BASE =================
export function plant(S){const H=5,L=new Level('plant','The base',{sky:0x0b0c10,fog:[0x0d0e13,12,52],amb:[.05,.055,.072],spawn:{p:[0,.9,5.6],yaw:0},area:[-22.5,-28.5,20.5,8.5]}),W={occ:false},G={ghost:1,occ:false},P0=-17.4,P1=-14.2,R0=3,R1=5.8;
  for(const [a,b,c,d] of [[-23,21,-30.6,R0],[-23,21,R1,10.4],[-23,P0,R0,R1],[P1,21,R0,R1]])L.box(a,b,-1,0,c,d,'slab');L.box(-23,21,H,H+.6,-30.6,10.4,'concrete');
  const w=(ax,at,a,b,gaps=[])=>L.wall(ax,at,.4,a,b,0,H,gaps,'concrete');
  w('x',8.2,-22.4,20.4,[[-1.15,1.15,2.55]]);w('z',-22.2,-6.2,8.4);w('z',20.2,-22.4,8.4);w('z',-8.2,-6,8,[[-1,2,2.8]]);w('z',8.2,-6,8,[[-1,1.8,2.7]]);
  w('x',-6.2,-22.4,20.4,[[-16,-13.4,2.7],[-7.2,-4.6,2.7],[-1.7,1.7,3.1],[4.6,7.6,2.9],[13,15.6,2.7]]);w('z',-3.2,-28.4,-6.4,[[-13,-10.4,2.7]]);w('z',3.2,-28.4,-6.4,[[-18,-15,2.8]]);
  w('x',-18.2,-18.4,-3.4,[[-13.1,-8.9,3.5]]);w('z',-18.2,-18.4,-6.4);w('x',-22.2,3.4,20.4);w('x',-28.2,-3.4,3.4,[[-1.15,1.15,2.55]]);
  for(const [a,b,z,q] of [[-8,-1.3,8,-1],[1.3,8,8,-1],[-3,-1.2,-28,1],[1.2,3,-28,1]])L.box(a,b,0,.12,min(z,z+q*.05),max(z,z+q*.05),'dark',G);
  for(const z of [-3,3])L.box(-22,20,H-.34,H,z-.16,z+.16,'dark',W);for(const z of [-10,-14.5,-19,-24])L.box(z>-18?-18:-3,z>-22?20:3,H-.34,H,z-.16,z+.16,'dark',W);
  gate(L,{ax:'x',at:8,s:-1,c:0,to:'base',col:0xdfe8f5,label:[{t:'LOBBY',s:.24}]});gate(L,{ax:'x',at:-28,s:1,c:0,to:'backrooms',col:0xd8c65a,label:[{t:'BACKROOMS',s:.2,c:'#f3dc6a'},{t:'KEYCARD ONLY',s:.1}]});mineArch(L,-11,-18,S);
  // middle: the recycler between two columns
  recycler(L,0,-1.6);for(const x of [-3.6,3.6]){L.drum(x,-1.6,.48,0,H,0xb4b7c0,{mat:'dark',seg:20});for(const [a,b] of [[0,.24],[H-.24,H],[2.5,2.62]])L.drum(x,-1.6,.56,a,b,0xc6c9d2,{mat:'dark',...G})}
  tank(L,-7.2,-5.2);tank(L,7.2,7.1);for(const [x,z,s] of [[5.9,7.3,1.1],[4.7,7.4,.9],[-7.4,-3.6,.9]])L.box(x-s/2,x+s/2,0,s,z-s/2,z+s/2,'crate',{ts:s});L.box(5.5,6.3,1.1,1.85,6.9,7.7,'crate',{ts:.8});
  pipe(L,[-7.8,4.3,7.7],[7.8,4.3,7.7],.17,0xb08a72);pipe(L,[7.75,4.3,7.6],[7.75,4.3,-5.8],.17,0xb08a72);pipe(L,[-2.75,4.2,-6.6],[-2.75,4.2,-27.8],.2,0xb08a72);pipe(L,[2.8,3.6,-6.6],[2.8,3.6,-14.6],.13,0x7f9a86);
  for(const x of [-5,0,5])for(const z of [1.4,5.6])L.panel(x,H,z,1.3,.45,x?4.6:6,[.88,.94,1]);
  // the red hall
  for(const [z,q] of [[-10,1],[-16.5,-1],[-22.5,1]]){const x=q*2.98;L.box(min(x,x-q*.06),max(x,x-q*.06),3,3.7,z-.35,z+.35,'plain',{glow:1,c:0xff3d22,...G});L.light([q*2.2,3.2,z],11,[1,.11,.08],{R:11})}L.panel(0,H,-26.4,1.2,.45,6,[1,.95,.85]);for(const [x,z] of [[2.3,-20.6],[-2.3,-24.6]])L.box(x-.45,x+.45,0,.9,z-.45,z+.45,'crate',{ts:.9});
  // the door that wants a keycard
  const shut=(x,y,z,a,b,col)=>{const m=L.mesh(new THREE.BoxGeometry(a,b,.14),M(col,{map:T.metal(),emissive:0x1a1a1c}),x,y,z);for(const u of [-.32,.32]){const q=new THREE.Mesh(new THREE.BoxGeometry(a*.96,.26,.17),new THREE.MeshBasicMaterial({map:T.hazard()}));q.position.y=b*u;m.add(q)}return {m,b:L.hit([x,y,z],[a,b,.2])}};L.vault=shut(0,1.28,-28.0,2.3,2.55,0xaab0ba);
  L.box(1.62,2.06,1.05,1.75,-28,-27.9,'dark',G);L.readAt=[1.84,1.4,-27.7];L.readL=L.glow(1.84,1.58,-27.88,.24,.12,.03,0xff3b30);{const t=sign([{t:'CARD',s:.12}],.4,.17);t.position.set(1.84,1.25,-27.88);L.G.add(t)}
  // locker room: the caves door, its fuse box, and a vending machine
  L.cave=shut(-11,1.7,-17.62,4.4,3.4,0x8f959f);L.slotAt=[-8,1.5,-17.8];L.box(-8.4,-7.6,1,2.05,-18,-17.86,'dark',G);L.slots={};['vend','garage'].forEach((k,i)=>{const y=1.75-i*.42,m=fuseMesh();m.rotation.z=PI/2;m.scale.setScalar(1.35);m.position.set(-7.94,y,-17.8);L.G.add(m);const e=L.mesh(new THREE.BoxGeometry(.34,.14,.03),MB(0x050506),-7.94,y,-17.85),d=L.mesh(new THREE.CircleGeometry(.035,14),MB(0xff3b30,{fog:false}),-8.27,y,-17.85);L.slots[k]={m,d,e}});
  for(const [a,b] of [[-17.9,-14.6],[-7,-3.5]])L.box(a,b,0,1.95,a<-10?-17.9:-17.9,-17.35,'locker');L.box(-17.95,-17.4,0,1.95,-15.6,-8.6,'locker');L.box(-12.6,-9.4,.42,.5,-11.4,-10.9,'plank');for(const x of [-12.3,-9.7])L.box(x-.06,x+.06,0,.42,-11.35,-10.95,'metal',W);
  L.box(-4.5,-3.42,0,2.1,-9.4,-8,'plain',{c:0x2f6fd0});L.box(-4.54,-4.5,.75,1.9,-9.25,-8.45,'plain',{glow:.9,c:0x9fdcff,...G});for(let k=0;k<12;k++)L.box(-4.57,-4.54,.82+(k>>2)*.36,1.02+(k>>2)*.36,-9.18+(k%4)*.18,-9.06+(k%4)*.18,'plain',{glow:1,c:[0xe0421a,0xffc52a,0x3ad860][(k*7)%3],...G});{const t=sign([{t:'SNACKS',s:.17,c:'#ffffff'}],1,.24,{bg:'#1d4f9e',bright:1});t.rotation.y=-PI/2;t.position.set(-4.53,2.0,-8.7);L.G.add(t);L.light([-5.4,1.4,-8.7],2.6,[.45,.75,1],{sh:false,R:5})}
  for(const [x,z] of [[-13.4,-9],[-7.4,-13.6]])L.panel(x,H,z,1.2,.45,4,[.88,.94,1]);
  // storage garages
  for(let k=0;k<3;k++){const z=-21.7+k*4.5;L.box(14.6,20,0,2.7,z,z+4.1,'concrete',{c:0xb9bbc2});L.box(14.55,14.6,.05,2.4,z+.4,z+3.7,'garage',{...G,ts:1});L.box(14.5,14.62,2.4,2.6,z+.2,z+3.9,'dark',W);const t=sign([{t:''+(k+1),s:.3,c:'#ffd23a'}],.5,.4,{clear:1,bg:'rgba(0,0,0,0)'});t.rotation.y=-PI/2;t.position.set(14.5,1.9,z+.8);L.G.add(t)}
  L.box(12.9,14.2,0,1.2,-8.8,-7.6,'crate',{ts:1.2});L.box(4,5.2,0,1.15,-21.8,-20.6,'crate',{ts:1.2});L.box(5.4,6.4,0,.95,-21.9,-20.9,'crate');L.box(4.1,5,1.15,1.95,-21.7,-20.8,'crate',{ts:.8});for(const [x,z,c] of [[3.95,-8,0xc78a24],[4.8,-7.4,0x2c5fc4],[9.4,-21.4,0x8f2f26]])L.drum(x,z,.38,0,1.05,c,{mat:'plain'});L.box(7.4,9.6,0,.12,-15.4,-13.2,'plank',W);L.box(7.6,8.6,.12,1,-15.2,-14.2,'crate');
  for(const [x,z] of [[8,-9.6],[11.6,-16],[7,-20]])L.panel(x,H,z,1.2,.45,4,[1,.93,.82]);L.box(20-.06,20,3.2,3.9,-15.4,-14.7,'plain',{glow:1,c:0xff3d22,...G});L.light([19,3.6,-15],8,[1,.13,.09],{R:9});
  // office: the keycard is on one of these desks
  const desk=(x,z,q)=>{L.box(x-.9,x+.9,.72,.8,z-.45,z+.45,'plank',W);for(const u of [-.84,.84])L.box(x+u-.04,x+u+.04,0,.72,z-.4,z+.4,'metal',W);L.box(x+.1,x+.75,.95,1.4,z-.1,z-.05,'dark',W);L.box(x+.4,x+.46,.8,.95,z-.1,z-.05,'dark',G);L.glow(x+.425,1.175,z-.045,.58,.37,.01,q?0x2f8f5a:0x2a5fae);L.box(x-.25,x+.25,.44,.5,z+.65,z+1.15,'blue',W);L.box(x-.25,x+.25,.5,1.05,z+1.1,z+1.15,'blue',W);L.box(x-.04,x+.04,0,.44,z+.86,z+.94,'metal',W)};
  desk(11,3.2,1);desk(14.2,3.2,0);desk(17.4,3.2,1);desk(11,-1.8,0);desk(17.4,-1.8,1);L.cardAt=[16.95,.88,3.25];shelf(L,18.9,19.9,-5.6,-3.2,12,1);shelf(L,9.6,14.4,6.9,7.8,29,1);L.box(18.6,19.8,0,2.0,6.8,7.8,'locker');for(const [x,z] of [[11,1],[16.6,1],[14,-4.4]])L.panel(x,H,z,1.2,.45,x>16?4.6:2.8,[.88,.94,1]);
  // storeroom, and the hole somebody fell through
  shelf(L,-21.9,-20.8,-5.4,2.2,31,2);shelf(L,-12.2,-11.1,-5.2,.8,63,2);shelf(L,-18.8,-14.8,-5.9,-5,77,1);L.box(-21.9,-19.2,0,1.95,7.4,7.95,'locker');L.box(-13.4,-9.4,.8,.88,7.1,7.95,'dark',W);for(const x of [-13.2,-9.6])L.box(x-.05,x+.05,0,.8,7.2,7.9,'metal',W);L.box(-9.6,-8.5,0,1.1,4.4,5.5,'crate',{ts:1.1});L.box(-9.5,-8.7,1.1,1.8,4.5,5.3,'crate',{ts:.8});
  for(const [x,z] of [[-15.8,.6],[-19.6,5.2],[-10,3.6]])L.panel(x,H,z,1.2,.45,x<-19?2.4:4.4,[.88,.94,1]);
  for(const [a,b,c,d] of [[P0-.6,P0,R0-.6,R1+.6],[P1,P1+.6,R0-.6,R1+.6],[P0,P1,R0-.6,R0],[P0,P1,R1,R1+.6]])L.box(a,b,-4.5,-1,c,d,'rock',{c:0x6b5138});L.box(P0,P1,-5,-4.5,R0,R1,'rock',{c:0x2a2015});L.light([-15.8,-3,4.4],2,[1,.8,.35],{sh:false,R:4});
  [[-17.7,3.6,.3,.2],[-13.9,4.9,.35,1.1],[-15.2,2.7,.3,2],[-16.6,6.1,.34,.6],[-13.4,3.2,.22,2.6]].forEach(([x,z,q,a])=>L.slab([x,.05,z],[q*2.4,.09,q*1.8],[.06,a,.05],'slab',0xdfe2e8));L.door({a:[P0,-4.4,R0],b:[P1,-1.3,R1],to:'backrooms'});
  L.floorAt=(x,z)=>x>P0-.5&&x<P1+.5&&z>R0-.5&&z<R1+.5?null:0;L.monster='grinner';
  L.fusesAt={vend:[-3.95,2.36,-8.7],garage:[17.6,3.0,-20]};
  // things worth carrying: [where, what]
  L.loot=[[-21.3,1.9,-3],[-21.3,3.1,.6],[-11.6,.7,-4.2],[-11.6,3.1,-1.6],[-10.8,1,7.5],[-12.4,1,7.5],[-20.6,2.1,7.6],[-9.1,1.95,4.9],[11.4,.95,3.4],[14.6,.95,3.2],[10.6,.95,-1.7],[17,.95,-1.6],[19.2,2.15,7.2],[12,1.85,7.3],[-16,2.1,-17.6],[-17.7,2.1,-12],[-11,.65,-11.1],[-5.2,2.1,-17.6],[17.4,2.85,-10],[16.4,2.85,-15],[18.8,2.85,-18],[4.6,2.1,-21.2],[8.1,1.15,-14.7],[2.3,1.05,-20.6],[-2.3,1.05,-24.6],[5.9,2,7.3],[-7.4,1.05,-3.6],[-19,.15,-1],[6,.15,-12],[-1.8,.15,-14]];L.lootN=15;return L}
export function fuseMesh(){const g=new THREE.Group();const a=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.2,14),MB(0xe9f7ff,{fog:false})),c=M(0xd99a22,{emissive:0x5a3a06});for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.07,14),c);e.position.y=s*.12;g.add(e)}const b=new THREE.Mesh(new THREE.CylinderGeometry(.054,.054,.03,14),M(0x222222));g.add(a,b);return g}

// ================= THE BACKROOMS =================
export function backrooms(S){const N=11,C=4,h=3.05,t=.2,half=N*C/2,r=rng(4127),X=i=>-half+i*C,TOP=5.9;
  const L=new Level('backrooms','The Backrooms',{sky:0xb5ab72,fog:[0xb5ab72,7,42],amb:[.4,.385,.27],spawn:{p:[0,.9,-half+3.2],yaw:PI},area:[-half,-half,half,half],kind:'carpet',res:1,hum:.03});
  // open rooms: [first cell, last cell]; everything else is maze
  const HALL=[3,5,7,8],BED=[0,5,1,7],PARTY=[8,0,10,1],DINER=[8,6,10,7],PILES=[0,0,2,1],LONG=[2,2,2,10],OFFICE=[8,3,10,4],SUNK=[4,9,7,10],rooms=[HALL,BED,PARTY,DINER,PILES,LONG,OFFICE,SUNK],inR=(q,i,j)=>i>=q[0]&&j>=q[1]&&i<=q[2]&&j<=q[3],room=(i,j)=>rooms.findIndex(q=>inR(q,i,j)),mid=q=>[X(q[0])+(q[2]-q[0]+1)*C/2,X(q[1])+(q[3]-q[1]+1)*C/2];
  const hx0=X(3),hx1=X(8),hz0=X(5),hz1=X(9);
  const pit={x0:X(4)+2.2,x1:X(8)-1.4,z0:X(9)+1.7,z1:X(11)-1.5,y:-.3};L.box(-half-2.5,half+2.5,-1,0,-half-2.5,pit.z0,'carpet');L.box(-half-2.5,half+2.5,-1,0,pit.z1,half+.5,'carpet');L.box(-half-2.5,pit.x0,-1,0,pit.z0,pit.z1,'carpet');L.box(pit.x1,half+2.5,-1,0,pit.z0,pit.z1,'carpet');L.floorAt=(x,z)=>x>pit.x0-.3&&x<pit.x1+.3&&z>pit.z0-.3&&z<pit.z1+.3?null:0;for(const [a,b,c,d] of [[-half-.5,half+.5,-half-.5,hz0],[-half-.5,half+.5,hz1,half+.5],[-half-.5,hx0,hz0,hz1],[hx1,half+.5,hz0,hz1]])L.box(a,b,h,h+.3,c,d,'ceil');
  L.box(hx0-.5,hx1+.5,TOP,TOP+.5,hz0-.5,hz1+.5,'ceil');L.wall('x',hz0-.1,.2,hx0-.2,hx1+.2,h,TOP,[],'paper');L.wall('x',hz1+.1,.2,hx0-.2,hx1+.2,h,TOP,[],'paper');L.wall('z',hx0-.1,.2,hz0,hz1,h,TOP,[],'paper');L.wall('z',hx1+.1,.2,hz0,hz1,h,TOP,[],'paper');
  L.wall('x',-half-.25,.5,-half,half,0,h,[[-1.15,1.15,2.35]],'paper');L.wall('x',half+.25,.5,-half,half,0,h,[],'paper');for(const s of [-1,1])L.wall('z',s*(half+.25),.5,-half-.5,half+.5,0,h,[],'paper');
  back(L,{ax:'x',at:-half,s:1,c:0,h:2.35});
  // a maze that always connects, then opened up
  const E=[],id=(i,j)=>i+j*N,par=[...Array(N*N).keys()],F=a=>par[a]===a?a:par[a]=F(par[a]);for(let j=0;j<N;j++)for(let i=0;i<N;i++){if(i<N-1)E.push([id(i,j),id(i+1,j),'z',X(i+1),X(j),room(i,j),room(i+1,j)]);if(j<N-1)E.push([id(i,j),id(i,j+1),'x',X(j+1),X(i),room(i,j),room(i,j+1)])}for(let i=E.length-1;i>0;i--){const k=floor(r()*(i+1));[E[i],E[k]]=[E[k],E[i]]}
  const touch=new Set(),free=E.filter(e=>e[5]>=0&&e[5]===e[6]);for(const e of free)par[F(e[0])]=F(e[1]);
  for(const [a,b,ax,at,f,ra,rb] of E){if(ra>=0&&ra===rb)continue;const tree=F(a)!==F(b);if(tree)par[F(a)]=F(b);const u=r(),edge=ra>=0||rb>=0,corr=Math.sin(a%N*.9)+Math.cos(floor(a/N)*.8)>1.05;if(corr&&!edge&&u<.85||tree&&u<(edge?.45:.6))continue;const wide=u>.86,gap=tree||u>.68?[[f+C/2-(wide?1.3:.8),f+C/2+(wide?1.3:.8),wide?2.6:2.25]]:[];L.wall(ax,at,t,f-(ax==='x'?t/2:0),f+C+(ax==='x'?t/2:0),0,h,gap,'paper');for(const e of [f,f+C])touch.add(ax==='x'?`${e},${at}`:`${at},${e}`)}
  for(let i=1;i<N;i++)for(let j=1;j<N;j++){const c=[i-1,i].flatMap(a=>[j-1,j].map(b=>room(a,b))),big=c.every(q=>q===0);if(big?(i+j)%2===0:!touch.has(`${X(i)},${X(j)}`)&&c.every(q=>q<0)&&r()<.65){const w=big?.55:.42;L.box(X(i)-w,X(i)+w,0,big?TOP:h,X(j)-w,X(j)+w,'paper')}}
  // lamps, and ceiling tiles that fell out
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const x=X(i)+C/2,z=X(j)+C/2,q=room(i,j),dark=hypot(x-14,z-17)<7;if(q===0){L.panel(x,TOP,z,1.5,.75,17,[1,.96,.78],!(i===4&&j===7));continue}if(q===7){L.panel(x,h,z,1.5,.5,6.5,[1,.16,.09]);continue}if(q===5){for(const k of [-1.33,0,1.33])L.panel(x,h,z+k,.62,.5,k?2.1:3.4,[1,.98,.86]);continue}const lit=!dark&&(j===0||q===6||r()>.12);L.panel(x,h,z,1.25,.62,q>0?5:6,q===2?[1,.8,.62]:q===6?[1,.9,.74]:[1,.96,.78],lit&&q!==1);
    if(!lit||r()<.1){for(let k=0;k<4;k++){const a=x+(floor(r()*4)-1.5)*.665,b=z+(floor(r()*4)-1.5)*.665;{const g=new THREE.PlaneGeometry(.64,.64);g.rotateX(PI/2);g.translate(a,h-.004,b);(L.pf||=[]).push([g,0x14130f])}if(k<2)L.slab([a+.12,h-.3,b],[.62,.03,.62],[.2,0,.95],'ceil',0xf0ecd8,{ghost:1});if(k===2)L.slab([a,.03,b],[.6,.03,.6],[0,a,.03],'ceil',0xf0ecd8,{ghost:1})}}}
  // furniture
  const W={occ:false},wood=(a,b,c,d,e,f,o)=>L.box(a,b,c,d,e,f,'plank',{...W,...o});
  const chair=(x,z,k,y=0)=>{const w=.23;wood(x-w,x+w,y+.43,y+.49,z-w,z+w);for(const a of [-1,1])for(const b of [-1,1])wood(x+a*w-.03,x+a*w+.03,y,y+.43,z+b*w-.03,z+b*w+.03,{ghost:1});const s=k%2?1:-1;for(const y0 of [.62,.8,.98])k<2?wood(x-w,x+w,y+y0,y+y0+.09,z+s*w-.02,z+s*w+.02,{ghost:1}):wood(x+s*w-.02,x+s*w+.02,y+y0,y+y0+.09,z-w,z+w,{ghost:1});for(const a of [-1,1])k<2?wood(x+a*w-.03,x+a*w+.03,y+.49,y+1.08,z+s*w-.03,z+s*w+.03):wood(x+s*w-.03,x+s*w+.03,y+.49,y+1.08,z+a*w-.03,z+a*w+.03)};
  const table=(x,z,w=.6,d=.6)=>{wood(x-w,x+w,.7,.77,z-d,z+d);for(const a of [-1,1])for(const b of [-1,1])wood(x+a*(w-.07)-.04,x+a*(w-.07)+.04,0,.7,z+b*(d-.07)-.04,z+b*(d-.07)+.04)};
  const lamp=(x,y,z)=>{const s=new THREE.CylinderGeometry(.1,.2,.24,14,1,true);L.mesh(s,MB(0xffdf9a,{side:THREE.DoubleSide,fog:false}),x,y+.42,z);const b=new THREE.CylinderGeometry(.04,.09,.3,10);L.lit(b,x,y+.15,z,0x8a5a34,{mat:'plain'});L.light([x,y+.55,z],3.4,[1,.7,.34],{sh:false,R:6})};
  const wardrobe=(x,z,ax,s)=>{const a=ax==='x'?[x-.75,x+.75,z-.32,z+.32]:[x-.32,x+.32,z-.75,z+.75];L.box(a[0],a[1],.08,2.15,a[2],a[3],'plank');L.box(a[0]-.04,a[1]+.04,2.15,2.23,a[2]-.04,a[3]+.04,'plank',W);if(ax==='x'){L.box(x-.012,x+.012,.14,2.1,z+s*.32,z+s*.33,'dark',{ghost:1,occ:false});for(const q of [-.08,.08])L.box(x+q-.02,x+q+.02,1,1.22,z+s*.33-.01,z+s*.36,'metal',{ghost:1,occ:false})}else{L.box(x+s*.32,x+s*.33,.14,2.1,z-.012,z+.012,'dark',{ghost:1,occ:false});for(const q of [-.08,.08])L.box(x+s*.33-.01,x+s*.36,1,1.22,z+q-.02,z+q+.02,'metal',{ghost:1,occ:false})}};
  const bed=(x,z)=>{wood(x-.95,x+.95,.12,.4,z-1.15,z+1.15);wood(x-.95,x+.95,.4,1.1,z-1.2,z-1.1);L.box(x-.88,x+.88,.4,.62,z-1.08,z+1.1,'plain',{...W,c:0x3f8f86});for(const a of [-.44,.44])L.box(x+a-.34,x+a+.34,.62,.75,z-1,z-.55,'plain',{...W,c:0xf4efe2})};
  {const [x,z]=mid(BED);for(const k of [-1,1]){bed(x-2.6,z+k*3);wood(x-1.3,x-.75,0,.6,z+k*3-1.1,z+k*3-.6);lamp(x-1.02,.6,z+k*3-.85)}wardrobe(x-3.5,z,'z',1);wardrobe(x+1.6,z-5.45,'x',1);wardrobe(x+2.4,z+5.45,'x',-1);table(x+1.6,z+.4);chair(x+1.6,z+1.4,1);chair(x+2.6,z+.4,3)}
  {const [x,z]=mid(DINER);for(const a of [-3.8,0,3.8])for(const b of [-1.9,1.9]){table(x+a,z+b);chair(x+a-.95,z+b,2);chair(x+a+.95,z+b,3);if(b>0)chair(x+a,z+b+.95,1)}lamp(x,.77,z-1.9)}
  {const [x,z]=mid(PARTY);for(const b of [-1.2,0,1.2])table(x+b*1.02,z,.6,.7);for(const a of [-1.4,0,1.4]){chair(x+a,z-1.2,0);chair(x+a,z+1.2,1)}for(const [a,b] of [[[-5.6,-3.6],[5.6,3.6]],[[-5.6,3.6],[5.6,-3.6]],[[-5.8,-3.8],[5.8,-3.8]],[[-5.8,3.8],[5.8,3.8]]])L.bulbs([x+a[0],h-.12,z+a[1]],[x+b[0],h-.12,z+b[1]],.45,18);for(const [a,c] of [[-1.4,0xe0421a],[.1,0x2f6fe0],[1.3,0xe5b321]]){const g=new THREE.ConeGeometry(.12,.3,14);L.lit(g,x+a,.92,z+.1,c,{mat:'plain'})}for(const [a,b,c] of [[-5,-3,0xe0421a],[-4.7,-2.7,0xe5b321],[5,3,0x2f6fe0],[4.7,2.6,0x4a9c1e],[5.1,-2.9,0xc42a90]]){const g=new THREE.SphereGeometry(.2,16,12);g.scale(1,1.2,1);L.lit(g,x+a,2.2+abs(b)*.1,z+b,c,{mat:'plain'});L.lit(new THREE.CylinderGeometry(.004,.004,.9,4),x+a,1.55+abs(b)*.1,z+b,0xffffff,{mat:'plain'})}}
  {const [x,z]=mid(PILES);let k=0;for(const [a,b] of [[-4.6,-2.4],[-3.6,-2.7],[-4.2,-1.4],[-3,-1.7]]){wood(x+a-.45,x+a+.45,0,.9,z+b-.45,z+b+.45);if(k++%2)chair(x+a,z+b,k%4,.9)}wood(x-4.3,x-3.5,.9,1.7,z-2.5,z-1.7);wardrobe(x+3,z-3.4,'x',1);wardrobe(x+5.4,z+1,'z',-1);lamp(x-3.9,1.7,z-2.1)}
  // the sunken pool: red lamps, still water, and the monster can't swim
  {const {x0,x1,z0,z1}=pit,o={c:0xffd2b8};L.box(x0-.5,x1+.5,-2.5,-1.9,z0-.5,z1+.5,'tileP');for(const [a,b,c,d] of [[x0-.4,x0,z0-.4,z1+.4],[x1,x1+.4,z0-.4,z1+.4],[x0,x1,z0-.4,z0],[x0,x1,z1,z1+.4]])L.box(a,b,-2,-.03,c,d,'tileW',o);
    for(const [a,b,c,d] of [[x0-.5,x0,z0-.5,z1+.5],[x1,x1+.5,z0-.5,z1+.5],[x0,x1,z0-.5,z0],[x0,x1,z1,z1+.5]])L.box(a,b,0,.05,c,d,'tileW',{...NO,...o});for(let k=0;k<4;k++)L.box(x0+k*.55,x0+(k+1)*.55,-1.95,-.35-k*.4,z0+.8,z1-.8,'tileW',o);
    const w={...pit};L.waters.push(w);L.G.add(waterMesh(w,0x6cb8d8,0x1c5a86));for(const [a,z] of [[1.2,X(9)+.7],[4.6,X(9)+.7],[8.4,X(9)+.7]])chair(x0+a,z,0);wood(x1-3,x1-1.4,0,.5,X(9)+.35,X(9)+1.1);L.light([(x0+x1)/2,-.9,(z0+z1)/2],3,[.4,.7,1],{sh:false,R:7})}
  // the office: desks behind low walls, screens still on
  {const [x,z]=mid(OFFICE);for(const a of [-3.6,0,3.6]){L.box(x+a-1.5,x+a+1.5,0,1.35,z-.05,z+.05,'carpet',{c:0xa88a6a});L.box(x+a-1.5,x+a-1.42,0,1.35,z-1.7,z+1.7,'carpet',{c:0xa88a6a,occ:false});for(const s of [-1,1]){wood(x+a-1.35,x+a+1.2,.7,.77,z+s*.75-.62,z+s*.75+.62);wood(x+a+1.1,x+a+1.18,0,.7,z+s*.75-.55,z+s*.75+.55);screen(L,x+a-.95,.77,z+s*.75,1,(a+s*2)%3<1?0x9fe8b0:0x54a8ff);seatAt(L,x+a+.2,z+s*1.85,1)}}
    for(const s of [-1,1]){L.box(x+s*5.55-.3,x+s*5.55+.3,0,1.4,z-3.5,z-2.4,'metal');L.box(x+s*5.55-.3,x+s*5.55+.3,0,1.4,z+2.4,z+3.5,'metal')}}
  // the tall hall: climb the stack to the ledge, out of its reach
  {const lx=hx0+1.5;L.box(hx0,hx1,3.2,3.42,hz0,hz0+1.7,'paper');L.box(hx0,lx,3.2,3.42,hz0,hz1-4,'paper');for(const x of [hx0+4,hx0+9,hx0+14])L.box(x-.14,x+.14,0,3.2,hz0+1.35,hz0+1.63,'crate',W);
    L.box(hx1-1.5,hx1-.2,0,1.1,hz0+2,hz0+3.3,'crate');L.box(hx1-1.4,hx1-.3,1.1,2.1,hz0+1.9,hz0+2.9,'crate',W);wardrobe(hx1-3,hz0+2.2,'x',1);wood(hx1-6,hx1-4.4,0,1.2,hz0+2,hz0+3.4);L.box(hx0+.2,hx0+1.4,0,1.1,hz1-3.8,hz1-2.6,'crate');L.box(hx0+.2,hx0+1.3,1.1,2.5,hz1-3.9,hz1-2.9,'crate',W);bed(hx0+9.8,hz1-3);chair(hx0+13,hz1-2,2);chair(hx0+6,hz0+8,0);
    for(let k=0;k<5;k++){const x=hx0+3.5+k*3.2;L.box(x-.6,x+.6,4.2,5.2,hz0,hz0+.05,'dark',{ghost:1,occ:false})}}
  for(let k=0;k<20;k++){const i=floor(r()*N),j=1+floor(r()*(N-1));if(room(i,j)>=0)continue;if(k%4===3)wardrobe(X(i)+.5,X(j)+2,'z',1);else if(k%4===2){table(X(i)+1.1,X(j)+1.1,.5,.5);if(k%8===2)lamp(X(i)+1.1,.77,X(j)+1.1)}else chair(X(i)+1+r()*2,X(j)+1+r()*2,k%4)}
  L.monster='grinner';L.gold=[[hx0+.8,3.62,hz0+2.6],[hx0+3,3.62,hz0+.8],[hx0+3.5,3.62,hz0+.7],[hx1-9,3.62,hz0+.8],[hx1-8.4,3.62,hz0+.9]];
  L.loot=[];for(let k=0;k<400&&L.loot.length<16;k++){const x=X(0)+1+r()*(half*2-2),z=X(1)+r()*(half*2-6);if(L.floorAt(x,z)===0&&!overlap(L.world,[x,.5,z],.42)&&L.loot.every(q=>hypot(q[0]-x,q[2]-z)>4))L.loot.push([x,.14,z])}L.lootN=11;return L}
function back(L,o){gate(L,{w:2.3,h:2.35,...o,to:'base',col:0xdfe8f5,label:[{t:'WAY OUT',s:.24}]})}

// ================= THE POOLS =================
export const WATER={value:0};
function waterMesh(w,col,deep){const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{c:{value:new THREE.Color(col)},d:{value:new THREE.Color(deep)}}]),
  vertexShader:`#include <fog_pars_vertex>
varying vec3 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vec4 mvPosition=viewMatrix*p;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,fragmentShader:`#include <fog_pars_fragment>
uniform vec3 c,d;uniform float t;varying vec3 vW;
float w(vec2 p){float a=0.;mat2 m=mat2(.8,.6,-.6,.8);vec2 q=p;for(int i=0;i<4;i++){q=m*q+t*.32;p+=sin(q.yx*1.7+float(i))*.35;a+=abs(sin(p.x+p.y));}return a/4.;}
void main(){float k=w(vW.xz*1.15),n=pow(1.-abs(k-.55)*1.5,9.);vec3 v=normalize(cameraPosition-vW);float f=pow(1.-abs(v.y),3.);vec3 o=mix(d,c,.35+.5*f)+vec3(.55,.75,.8)*clamp(n,0.,1.)*.5;gl_FragColor=vec4(o,mix(.62,.93,f));
#include <colorspace_fragment>
#include <fog_fragment>
}`});m.uniforms.t=WATER;const g=new THREE.PlaneGeometry(w.x1-w.x0,w.z1-w.z0);g.rotateX(-PI/2);const M0=new THREE.Mesh(g,m);M0.position.set((w.x0+w.x1)/2,w.y,(w.z0+w.z1)/2);M0.renderOrder=3;return M0}
export function pools(){const X=20,Z=22,H=6.4,D=-1.9,WY=-.16,L=new Level('pools','The Pools',{sky:0xbfe3f2,fog:[0xb4dff0,8,48],amb:[.42,.5,.55],spawn:{p:[0,.9,19.4],yaw:0},area:[-X,-Z,X,Z],res:1.05,under:[0x2b8fd0,.4,13],echo:1});
  const w0={x0:-X,x1:X,z0:-Z,z1:Z,y:WY};L.waters.push(w0);L.G.add(waterMesh(w0,0x86d6ff,0x1f7fd4));L.floorAt=(x,z)=>L.gemOK(x,z)?0:null;
  L.box(-X-.5,X+.5,D-1,D,-Z-.5,Z+.5,'tileP');L.box(-X-.5,X+.5,H,H+1,-Z-.5,Z+.5,'tileW');
  L.wall('x',Z+.25,.5,-X,X,D,H,[],'tileW');L.wall('x',-Z-.25,.5,-X,X,D,H,[],'tileW');L.wall('z',-X-.25,.5,-Z-.5,Z+.5,D,H,[],'tileW');L.wall('z',X+.25,.5,-Z-.5,Z+.5,D,H,[],'tileW');
  const deck=(x0,x1,z0,z1,y=0)=>{L.box(x0,x1,D,y,z0,z1,'tileT');L.box(x0-.05,x1+.05,y-.13,y+.02,z0-.05,z1+.05,'tileT',{c:0xd6fff4,ghost:1,occ:false});L.deckL=(L.deckL||[]);L.deckL.push([x0,x1,z0,z1])};
  deck(-X,X,16.4,Z);deck(-X,-15.5,6,16.4);deck(4.5,11,7.2,12.2);deck(-6.5,-1,4.4,9.6);deck(-13.4,-9.6,-2,2.6);deck(1.8,6.4,-3,1.6);deck(12.6,17.4,-1.6,3.6);deck(-4.4,-.8,-9.6,-5.8);deck(8.4,12.2,-10.4,-7);deck(-X,X,-Z,-16.6);deck(-17,-12.4,-12.4,-8.6);
  // the way out, in the near wall
  L.wall('x',20.9,.4,-1.45,1.45,0,2.95,[[-1.15,1.15,2.35]],'tileW',{c:0xbfe6f5});L.box(-1.45,-1.15,0,2.95,20.7,Z,'tileW');L.box(1.15,1.45,0,2.95,20.7,Z,'tileW');L.box(-1.45,1.45,2.7,2.95,20.7,Z,'tileW');
  {const p=new THREE.Mesh(new THREE.PlaneGeometry(2.3,2.35),MB(0xf4fbff,{fog:false}));p.position.set(0,1.17,21.9);p.rotation.y=PI;L.G.add(p);const s=sign([{t:'WAY OUT',s:.24}],2.1,.5,{border:'#f0c21c'});s.position.set(0,2.66,20.68);s.rotation.y=PI;L.G.add(s);L.door({a:[-1.15,-.5,21.15],b:[1.15,2.4,21.95],to:'base'})}
  for(const [x,z,r] of [[8,10.6,1.25],[-3.8,8,1.25],[-11.5,-.4,1.1],[15,1.4,1.25],[-14.6,-10.6,1.25],[-9,12,1.25],[10.4,-14,1.25],[-7.5,-14,1.25],[0,-1.4-12.2,1.25]])L.drum(x,z,r,D,H,0xffffff,{mat:'tileW',seg:34,uv:[2*PI*r,1],open:true});
  // the climb at the far end, with the fuse on top
  L.box(-5.4,-3.2,0,1,-20.4,-18.4,'tileT');L.box(-3.0,-.8,0,2.0,-21,-18.8,'tileT');L.box(-.6,1.6,0,3.0,-21.2,-19,'tileT');L.box(1.9,5.4,3.55,3.85,-21.9,-18.6,'tileT');L.box(3.3,4,0,3.55,-20.7,-20,'tileW');L.box(-7.2,-5.8,0,1.9,-21.9,-20.5,'tileT');
  // the gallery: a long way round, up high
  const post=(x,z)=>L.box(x-.3,x+.3,D,2.55,z-.3,z+.3,'tileW');L.box(-X,-17.4,2.55,2.8,-Z,9.2,'tileT');L.box(-X,-7.4,2.55,2.8,-Z,-19.4,'tileT');for(const z of [7.6,2.6,-2.4,-7.4])post(-17.8,z);for(const x of [-13,-8])post(x,-19.8);
  for(const [a,b,c,d] of [[-17.52,-17.4,-19.4,9.2],[-17.4,-7.4,-19.52,-19.4]])L.box(a,b,2.8,3.05,c,d,'tileW');for(let k=0;k<4;k++)L.box(-X+.2,-17.6,0,.66*(k+1),13.4-k*1.4,14.8-k*1.4,'tileW');
  for(let z=7;z>-17;z-=4.8){L.box(-X,-19.4,2.8,H,z-.4,z+.4,'tileW');L.box(-X,-17.4,4.9,5.3,z-.4,z+.4,'tileW')}
  // stepping posts of different heights, and a high block to dive from
  for(const [x,z,y] of [[-3.6,-1.6,.5],[-1.4,-3.4,1.0],[1,-5.6,1.5],[3.6,-7.4,2.0],[4.2,-10,2.6],[13.4,8.4,.6],[15.4,10.6,1.3],[17.4,8.6,2.0]])L.box(x-.55,x+.55,D,y,z-.55,z+.55,'tileW',{c:0xd8fff6});deck(15.8,19.9,4.2,6.6,2.7);
  // the slide
  L.box(5.4,8,3.55,3.85,-21.9,-18.7,'tileT');const sl={slideSurf:true,fric:0};{const a=.4,l=9.6,cz=-18.7+Math.cos(a)*l/2,cy=3.8-Math.sin(a)*l/2;L.slab([6.75,cy-.06,cz],[1.5,.14,l],[a,0,0],'plain',0xffb32a,{hit:sl});for(const q of [-1,1])L.slab([6.75+q*.8,cy+.16,cz],[.12,.5,l],[a,0,0],'plain',0xff7a1f,{hit:sl});for(const [z,y] of [[-15.6,2.3],[-12.4,.9]])L.box(6.6,6.9,D,y,z-.12,z+.12,'tileW')}
  // floats
  [[0,1.5,0xff4a3a],[-7,-5,0xffd23a],[10,3.4,0x4ad86a],[-9.6,8,0xff7ac8]].forEach(([x,z,c],i)=>{const g=new THREE.Group(),q=[];for(let k=0;k<8;k++){const t=new THREE.TorusGeometry(.62,.2,10,8,PI/4);t.rotateZ(k*PI/4);q.push([t,k%2?0xffffff:c])}const m=new THREE.Mesh(mergeColored(q),new THREE.MeshLambertMaterial({vertexColors:true}));m.rotation.x=PI/2;g.add(m);L.G.add(g);let t=i*2;L.tick.push(dt=>{t+=dt;g.position.set(x+Math.sin(t*.3)*.7,WY+.06+Math.sin(t*1.3)*.03,z+Math.cos(t*.23)*.7);g.rotation.set(Math.sin(t*1.1)*.05,t*.1,Math.cos(t*.9)*.05)})});
  // light falling in
  for(const [x,z] of [[-7,3],[7,-4],[0,-11],[14,10]]){const c=document.createElement('canvas');c.width=4;c.height=64;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,64);q.addColorStop(0,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,4,64);const b=new THREE.CylinderGeometry(.9,2.2,H,16,1,true),m=L.mesh(b,MB(0xe6fbff,{map:new THREE.CanvasTexture(c),transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,fog:false}),x,H/2,z);m.renderOrder=4}
  for(const x of [-14,-7,0,7,14])for(const z of [-18,-11,-4,3,10,18])L.panel(x,H,z,1.7,.8,17,[.86,.96,1]);
  L.gold=[[4,4.0,-20.2],[3.4,4.0,-20.8],[4.6,4.0,-20.9],[-18.4,2.95,-20.4],[-8.4,2.95,-20.6]];L.gemOK=(x,z)=>L.deckL.some(([a,b,c,d])=>x>a+.4&&x<b-.4&&z>c+.4&&z<d-.4);return L}

// ================= THE SCHOOL =================
// everything south of the gym: a ring of hallways, a library and a cafeteria in the middle, four classrooms along the windows
function schoolHouse(L){const E=24,C=3.2,T=4.8,box=(...a)=>L.box(...a),band={...GH,c:0x79828f};
  // a painted wall with a grey lower half, frames round its doors, and windows you can climb through: gaps are [from,to,height,sill]
  const wall=(ax,at,t,a,b,h,gaps=[],sides=[-1,1])=>{L.wall(ax,at,t,a,b,0,h,gaps,'brick',{c:0xf6f3ea});const put=(u0,u1,y0,y1,d0,d1,m,o)=>{const p=min(at+d0,at+d1),q=max(at+d0,at+d1);ax==='x'?box(u0,u1,y0,y1,p,q,m,o):box(p,q,y0,y1,u0,u1,m,o)};let q=a;const G=[...gaps].sort((u,v)=>u[0]-v[0]);
    for(const g of [...G,[b,b,9]]){if(g[0]-q>.05)for(const s of sides)put(q,g[0],0,1.05,s*t/2,s*(t/2+.015),'plain',band);q=g[1]}
    for(const [u,v,H,sill] of G){if(sill){put(u,v,0,sill,-t/2,t/2,'brick',{c:0xf6f3ea});put(u-.05,v+.05,sill,sill+.06,-t/2-.08,t/2+.08,'plank',NO);for(const s of sides)put(u,v,0,1.05,s*t/2,s*(t/2+.015),'plain',band)}if(H>3)continue;for(const [m,n,y0,y1] of [[u-.1,u,sill||0,H+.1],[v,v+.1,sill||0,H+.1],[u,v,H,H+.1]])for(const s of sides)put(m,n,y0,y1,s*t/2,s*(t/2+.03),'plank',GH)}};
  const name=(t,x,y,z,ry,w=1.9)=>{const q=sign([{t,s:.19,c:'#f4f1e4'}],w,.34,{bg:'#2b3a55',border:'#f4f1e4',bright:1});q.position.set(x,y,z);q.rotation.y=ry;L.G.add(q)};
  // shell
  for(const s of [-1,1]){wall('x',9.75,.5,s>0?14.5:-E,s>0?E:-14.5,C,[],[1]);L.wall('z',s*(E+.25),.5,9.5,39,0,C,[],'brick',{c:0xf6f3ea});box(min(s*E,s*(E-.015)),max(s*E,s*(E-.015)),0,1.05,10,38.5,'plain',band)}
  for(const [a,b,c,d] of [[-E-.5,E+.5,10,13.3],[-E-.5,E+.5,27,39],[-E-.5,-20.5,13.3,27],[20.5,E+.5,13.3,27],[-2.3,2.3,13.3,27]])box(a,b,C,C+.3,c,d,'ceil');for(const [a,b] of [[-20.8,-2],[2,20.8]])box(a,b,T,T+.3,13,27.3,'ceil');
  const ring=[[-E,-20.8,9],[-2,2,9],[20.8,E,9]],doors=[[-12.6,-10.2,2.35],[10.2,12.6,2.35]];wall('x',13.15,.3,-20.8,-2,T,[doors[0]]);wall('x',13.15,.3,2,20.8,T,[doors[1]]);wall('x',27.15,.3,-20.8,-2,T,[doors[0]]);wall('x',27.15,.3,2,20.8,T,[doors[1]]);
  for(const s of [-1,1]){wall('z',s*2.15,.3,13.3,27,T,[[14.4,17,2.5,1.1],[19,21.2,2.35],[23.2,25.8,2.5,1.1]]);wall('z',s*20.65,.3,13.3,27,T,[[19,21.2,2.35]])}
  const RM=[-18.7,-8.05,8.05,18.7],W0=c=>abs(c)>13?5.3:5.35;wall('x',30.65,.3,-E,-2.4,C,RM.slice(0,2).flatMap(c=>[[c-4.2,c-2,2.35],[c+2,c+4.2,2.35]]));wall('x',30.65,.3,2.4,E,C,RM.slice(2).flatMap(c=>[[c-4.2,c-2,2.35],[c+2,c+4.2,2.35]]));
  for(const x of [-13.4,13.4])wall('z',x,.3,30.8,38.5,C,[]);for(const x of [-2.55,2.55])wall('z',x,.3,30.5,38.5,C,[]);
  // the way in, and out
  L.wall('x',34.25,.5,-2.4,2.4,0,C,[[-1.15,1.15,2.35]],'brick');gate(L,{ax:'x',at:34,s:-1,c:0,w:2.3,h:2.35,to:'base',col:0xdfe8f5,label:[{t:'WAY OUT',s:.24}]});name('GYM STRAIGHT ON',0,2.95,30.47,0,2.6);
  // windows to a pale evening
  L.wall('x',38.75,.5,-E,E,0,C,[],'brick',{c:0xf6f3ea});for(const c of RM){box(c-W0(c)+.1,c+W0(c)-.1,0,1.05,38.485,38.5,'plain',band);for(const u of [-3.2,0,3.2]){box(c+u-1.2,c+u+1.2,1.2,2.7,38.47,38.5,'plain',{...GH,glow:.95,c:0xbcd8ee});for(const k of [-1.2,-.4,.4,1.2])box(c+u+k-.035,c+u+k+.035,1.15,2.75,38.42,38.5,'plain',GH);for(const y of [1.15,1.92,2.7])box(c+u-1.24,c+u+1.24,y,y+.06,38.42,38.5,'plain',GH)}L.light([c,1.9,37.9],6,[.72,.86,1],{sh:false,R:7})}
  // lamps
  for(const x of [-22.4,-15,-7.5,0,7.5,15,22.4])for(const z of [11.6,28.9])L.panel(x,C,z,1.5,.5,5.6,[1,.97,.9]);for(const z of [16.4,20.1,23.8])for(const x of [-22.4,0,22.4])L.panel(x,C,z,.5,1.4,4.6,[1,.97,.9]);L.panel(0,C,32.4,1.4,.5,5,[1,.97,.9]);
  for(const c of RM)for(const u of [-2.6,2.6])L.panel(c+u,C,34.4,1.5,.6,6.5,[1,.96,.87]);for(const x of [-17,-11.4,-5.8,5.8,11.4,17])for(const z of [16.8,23.5])L.panel(x,T,z,1.7,.6,11,x<0?[1,.88,.7]:[1,.97,.9]);
  // lockers
  for(const [a,b] of [[-20,-13.2],[-9.6,-2.8],[2.8,9.6],[13.2,20]])for(const z of [12.55,27.3])box(a,b,0,1.95,z,z+.45,a>0?'lockerR':'locker');for(const s of [-1,1])for(const [a,b] of [[17.25,18.75],[21.45,22.95]])box(min(s*2,s*1.55),max(s*2,s*1.55),0,1.95,a,b,s>0?'lockerR':'locker');
  for(const [a,b] of [[14.6,18],[22.2,26]])for(const s of [-1,1])box(min(s*E,s*(E-.4)),max(s*E,s*(E-.4)),0,.45,a,b,'plank',NO);
  // library: bookcases tall enough to hop along, reading tables, a front desk
  box(-20.5,-2.3,.0,.014,13.3,27,'wood',{...GH,c:0xb48a66});const kase=(x0,x1,z0,z1,h=2.2)=>{box(x0,x1,0,h,z0,z1,'plank');if(x1-x0<z1-z0)for(const [a,b] of [[x0-.012,x0],[x1,x1+.012]])box(a,b,.1,h-.08,z0+.08,z1-.08,'books',GH);else for(const [a,b] of [[z0-.012,z0],[z1,z1+.012]])box(x0+.08,x1-.08,.1,h-.08,a,b,'books',GH);box(x0-.04,x1+.04,h,h+.06,z0-.04,z1+.04,'plank',NO)};
  for(const x of [-18.3,-16.1,-13.9]){kase(x-.3,x+.3,14.6,18.9);kase(x-.3,x+.3,21.4,25.7)}kase(-9.4,-4.4,13.32,13.75,2.9);kase(-9.4,-4.4,26.55,26.98,2.9);kase(-20.48,-20.05,22,26.4,3.1);kase(-20.48,-20.05,13.8,18.2,3.1);
  const table=(x,z,w,d,h=.74)=>{box(x-w,x+w,h-.06,h,z-d,z+d,'plank',NO);for(const a of [-1,1])for(const b of [-1,1])box(x+a*(w-.1)-.04,x+a*(w-.1)+.04,0,h-.06,z+b*(d-.1)-.04,z+b*(d-.1)+.04,'plank',NO)};
  for(const z of [16.4,23.6]){table(-6.9,z,1.5,.6);for(const u of [-8,-6.9,-5.8]){seatAt(L,u,z-.95,-1,'red');seatAt(L,u,z+.95,1,'red')}const g=new THREE.CylinderGeometry(.09,.17,.18,14);L.lit(g,-6.9,1.12,z,0x2f8a5a,{mat:'plain',glow:.9});L.lit(new THREE.CylinderGeometry(.02,.05,.34,8),-6.9,.9,z,0xb08a3a,{mat:'plain'});L.light([-6.9,1,z+.3],2.4,[1,.8,.5],{sh:false,R:4})}
  box(-6.4,-5.8,0,1.05,18.7,21.5,'plank');box(-8,-5.8,0,1.05,18.7,19.2,'plank');box(-8.1,-5.7,1.05,1.1,18.6,19.3,'wood',NO);box(-6.5,-5.7,1.05,1.1,18.6,21.6,'wood',NO);screen(L,-6.1,1.1,20.6,-1,0x9fe8b0);for(const [x,y,z,c] of [[-6.1,1.1,19.6,0x8a2f28],[-6.1,1.17,19.62,0x2f4f7c],[-7.4,.74,23.6,0xb08a3a],[-6.3,.74,16.3,0x3c6b45]])box(x-.16,x+.16,y,y+.07,z-.11,z+.11,'plain',{...GH,c});
  // cafeteria: long tables, a serving counter with a kitchen hood, drinks machines
  for(const x of [6.4,11.4,16.4])for(const z of [19.4,23.6]){box(x-1.9,x+1.9,.7,.77,z-.42,z+.42,'plain',{...NO,c:0xf3d9a2});for(const u of [-1.5,1.5])box(x+u-.05,x+u+.05,0,.7,z-.35,z+.35,'metal',NO);for(const d of [-.88,.88]){box(x-1.9,x+1.9,.4,.46,z+d-.17,z+d+.17,'blue',NO);for(const u of [-1.6,1.6])box(x+u-.03,x+u+.03,0,.4,z+d-.1,z+d+.1,'metal',GH)}for(const [u,d] of [[-1.2,.2],[.3,-.2],[1.3,.15]])box(x+u-.2,x+u+.2,.77,.79,z+d-.14,z+d+.14,'plain',{...GH,c:0xd86a3a})}
  box(13.6,19.6,0,.95,15.2,15.9,'metal');box(13.5,19.7,.95,1.02,15.1,16.05,'metal',{...NO,c:0xffffff});box(3.6,9.2,0,.95,15.2,15.9,'metal');box(3.5,9.3,.95,1.02,15.1,16.05,'metal',{...NO,c:0xffffff});for(const [a,b] of [[14,19.2],[4,8.8]]){box(a,b,2.5,3.2,13.3,15.3,'metal');for(let k=0;k<4;k++){const x=a+.7+k*(b-a-1.4)/3;box(x-.45,x+.45,1.02,1.05,15.35,15.8,'plain',{...GH,c:[0xd98a2a,0x6aa83a,0xc84a2a,0xe8d9a0][k]})}}
  {const q=sign([{t:'LUNCH TODAY',s:.2,c:'#ffd84a'},{t:'BANANAS',s:.17},{t:'MORE BANANAS',s:.17}],2.4,1,{bg:'#23302a',border:'#c9b27a'});q.position.set(11.4,3.6,13.32);L.G.add(q)}
  for(const [z,c] of [[14.4,0xc8322a],[25.4,0x2a62c8]]){box(19.7,20.48,0,1.95,z-.55,z+.55,'plain',{c});box(19.68,19.7,.7,1.75,z-.42,z+.28,'plain',{...GH,glow:.95,c:0xdff2ff});for(let k=0;k<3;k++)for(let m=0;m<4;m++)box(19.66,19.68,.76+k*.34,.98+k*.34,z-.36+m*.16,z-.26+m*.16,'plain',{...GH,glow:.9,c:[0xe0421a,0x2fae5a,0xf0b81c,0x7a3fd0][(k+m)%4]});L.light([19.2,1.3,z],1.8,[.8,.93,1],{sh:false,R:4})}
  // classrooms
  const board=(x,s,m='board')=>{box(min(x,x+s*.05),max(x,x+s*.05),.95,2.35,32.6,36.8,m,GH);box(min(x,x+s*.13),max(x,x+s*.13),.86,.94,32.5,36.9,'plank',NO)},desk=(x,z)=>{box(x-.3,x+.3,.68,.74,z-.42,z+.42,'plank',NO);for(const b of [-1,1])box(x-.25,x+.25,0,.68,z+b*.38-.02,z+b*.38+.02,'metal',NO)};
  // science
  board(-24,1);for(const x of [-20.6,-16.4])for(const z of [33.5,36.4]){box(x-1.1,x+1.1,0,.88,z-.4,z+.4,'plain',{c:0xb8c0c8});box(x-1.2,x+1.2,.88,.95,z-.5,z+.5,'dark',NO);[[-.8,0x3dff8a],[-.45,0xff5ac0],[.5,0x4ac8ff]].forEach(([u,c],i)=>{const g=new THREE.ConeGeometry(.1,.24,14);L.lit(g,x+u,1.07,z+(i-1)*.12,c,{mat:'plain',glow:.85});L.lit(new THREE.CylinderGeometry(.03,.03,.12,10),x+u,1.2,z+(i-1)*.12,0xe8f4ff,{mat:'plain'})});seatAt(L,x-.6,z+.85,1);seatAt(L,x+.6,z+.85,1)}
  box(-14.1,-13.56,0,2.1,33,36.6,'metal');for(let k=0;k<3;k++)box(-14.12,-14.1,.2+k*.62,.7+k*.62,33.15,36.45,'plain',{...GH,c:0x9fc0cc});
  // an ordinary classroom
  board(-13.25,1);box(-12,-11.2,0,.8,33.8,35.4,'crate');for(const x of [-9.6,-7.7,-5.8,-3.9])for(const z of [32.9,34.6,36.3]){desk(x,z);seatAt(L,x+.6,z,1)}
  // art
  board(13.25,-1,'plain');table(8.2,34.6,1.7,.8,.8);for(const [u,c] of [[-1.3,0xe0421a],[-.7,0xe5b321],[-.1,0x2f6fe0],[.5,0x4a9c1e],[1.1,0xc42a90]])L.lit(new THREE.CylinderGeometry(.07,.06,.15,12),8.2+u,.88,34.5+u*.12,c,{mat:'plain'});
  [[4,33],[4,36.4],[6.3,37.4],[10.2,37.4],[12,32.4]].forEach(([x,z],i)=>{const c=[0x2f6fe0,0xe0421a,0x4a9c1e,0xe5b321,0xc42a90],k=x<5?1:x>11?-1:0;for(const y of [0,1])if(k){box(x-.03,x+.03,0,1.9,z+(y?.4:-.44),z+(y?.44:-.4),'plank',GH)}else box(x+(y?.4:-.44),x+(y?.44:-.4),0,1.9,z-.03,z+.03,'plank',GH);const P=(u0,u1,y0,y1,e,q)=>k?box(min(x+k*(.04+e),x+k*(.02+e)),max(x+k*(.04+e),x+k*(.02+e)),y0,y1,z+u0,z+u1,'plain',{...GH,c:q}):box(x+u0,x+u1,y0,y1,z-.04-e,z-.02-e,'plain',{...GH,c:q});L.hit([x,1.1,z],k?[.1,1.6,1]:[1,1.6,.1]);P(-.5,.5,.8,1.75,.02,0xfaf6ea);P(-.38,.1,.95,1.35,.03,c[i]);P(-.05,.36,1.2,1.6,.035,c[(i+2)%5]);P(-.3,-.05,1.42,1.62,.04,c[(i+3)%5])});
  // computers
  board(24,-1,'plain');for(const x of [15.6,18.4,21.2]){box(x-.4,x+.4,.7,.77,32.2,37.6,'plank',NO);for(const z of [32.3,34.9,37.5])box(x-.35,x+.35,0,.7,z-.04,z+.04,'metal',NO);for(const z of [33,34.3,35.6,36.9]){screen(L,x+.2,.77,z,-1,(x*3+z|0)%3?0x54a8ff:0x3dff8a);seatAt(L,x-.85,z,-1)}L.light([x-.5,1.2,34.9],1.8,[.4,.7,1],{sh:false,R:4})}
  // names over the doors
  for(const [z,ry] of [[12.98,PI],[27.32,0]]){name('LIBRARY',-11.4,2.75,z,ry);name('CAFETERIA',11.4,2.75,z,ry,2.2)}name('GYM',0,2.8,10.03,0,1.1);['SCIENCE','CLASS 1','ART','COMPUTERS'].forEach((t,i)=>name(t,RM[i],2.6,30.48,PI,i>2?2.2:1.8))}
export function school(){const X=14,Z=9.5,H=7.4,L=new Level('school','The school',{sky:0x23252c,fog:[0x23252c,26,80],amb:[.31,.3,.29],spawn:{p:[0,.9,32.4],yaw:0},area:[-24,-Z,24,38.5],res:1.1}),W={occ:false};
  L.box(-X-2.5,X+2.5,-1,0,-Z-2.5,Z+.25,'wood');L.box(-24.5,24.5,-1,0,Z+.25,39,'lino');L.floorAt=(x,z)=>z<Z+.3&&abs(x)>X-.1?null:0;L.box(-X-.5,X+.5,H,H+1,-Z-.5,Z+.5,'concrete',{c:0xa9a7a4});
  L.wall('x',-Z-.25,.5,-X,X,0,H,[],'brick');for(const s of [-1,1])L.wall('z',s*(X+.25),.5,-Z-.5,Z+.5,0,H,[],'brick');L.wall('x',Z+.25,.5,-X,X,0,H,[[-8.8,-6.4,2.5],[-1.3,1.3,2.5],[6.4,8.8,2.5]],'brick');
  L.box(-X,X,0,1.5,-Z,-Z+.03,'blue',{ghost:1});L.box(-X,-X+.03,0,1.5,-Z,Z,'blue',{ghost:1});L.box(X-.03,X,0,1.5,-Z,Z,'red',{ghost:1});for(const [a,b] of [[-X,-8.8],[-6.4,-1.3],[1.3,6.4],[8.8,X]])L.box(a,b,0,1.5,Z-.03,Z,'red',{ghost:1});
  // the balcony: up the climbing frame or the corner steps
  L.box(-X,X,3.15,3.4,-Z,-6.7,'concrete');for(const [a,b] of [[-X,-3.2],[1.2,X]]){L.box(a,b,3.4,4.05,-6.82,-6.7,'plain');L.box(a,b,3.4,3.62,-6.7,-6.67,'blue',{ghost:1,occ:false});L.box(a,b,4.05,4.12,-6.86,-6.66,'plank',W)}for(const x of [-9.4,-3.6,1.6,7.2,12.6])L.box(x-.16,x+.16,0,3.15,-7.1,-6.78,'blue');
  for(let k=0;k<5;k++)L.box(-3.1,1.1,.5+k*.58,.58+k*.58,-6.72,-6.63,'plank',W);L.hit([-1,1.7,-6.67],[4.2,3.4,.06]);for(const x of [-3.15,-1.05,1.05])L.box(x,x+.09,0,3.5,-6.75,-6.61,'plank',W);
  for(let k=0;k<4;k++){const x=-10.4+k*6.2;L.glow(x+.9,5.55,-Z+.03,3.6,1.1,.03,0x9fc4e6);for(const u of [-.95,.85,2.75])L.box(x+u-.04,x+u+.04,4.95,6.15,-Z,-Z+.09,'plain',{ghost:1,occ:false});L.light([x+.9,5.4,-Z+1],5,[.6,.8,1],{sh:false,R:6})}
  for(const x of [-11.5,-6.4,4.4,10])L.panel(x,3.15,-8.1,1.2,.5,3.4,[1,.9,.72]);for(const x of [-8,3,9]){L.box(x-.7,x+.7,3.4,4.15,-9.3,-8.7,'plank',W)}
  schoolHouse(L);
  // bleachers, stage, crash mats, vaulting blocks
  for(let k=0;k<5;k++)L.box(-X,-X+3.4-k*.68,k*.5,(k+1)*.5,-5.6,5.6,'wood',{c:k%2?0xdfe6ff:0x9db4e8});for(let k=0;k<5;k++)L.box(-X+3.4-k*.68,-X+3.4-k*.68+.36,k*.5,k*.5+.25,-.9,.9,'wood',{occ:false,c:0xf3d58a});
  L.box(9.6,X,0,1,-6,5.5,'wood',{c:0xc9a27e});L.box(9.5,9.6,.78,1.0,-6,5.5,'plank',W);for(const z of [-3,2.5])for(let k=0;k<2;k++)L.box(8.8+k*.4,9.6,0,.33*(k+1),z-.8,z+.8,'wood',{c:0xc9a27e});for(const [a,b] of [[-6,-4.6],[4.1,5.5]])L.box(13.2,13.6,1,6.6,a,b,'cloth');L.box(13.1,13.6,5.3,6.6,-4.6,4.1,'cloth');L.box(12.9,13.7,6.6,6.75,-6.1,5.6,'plank',W);for(const z of [-3.9,3.4]){L.box(12.2,12.9,1,2.3,z-.35,z+.35,'dark');for(const y of [1.35,1.85]){const c=new THREE.CylinderGeometry(.22,.22,.03,18);c.rotateZ(PI/2);L.lit(c,12.19,y,z,0xcfd2da,{mat:'metal'})}}L.box(11.2,11.7,1,2.1,-.4,.2,'crate');
  L.box(-7.4,-5.2,0,.35,-6.2,-3.8,'blue');L.box(-1.6,.2,0,1.3,-1.2,.6,'blue');L.box(3.2,4.6,0,.8,4.4,5.8,'red');L.box(4.6,6,0,1.6,4.4,5.8,'red');L.box(6,7.2,0,2.3,4.4,5.8,'red');L.box(3.4,6.6,0,.6,-5.4,-3.4,'blue');L.box(-8.2,-6.9,0,.9,3.2,4.5,'blue');
  // ropes and roof beams for the brave
  for(const z of [-4,0,4])L.box(-X,X,6.1,6.3,z-.12,z+.12,'metal',{...W,c:0xc9ced6});for(const x of [-9,0,9])L.box(x-.09,x+.09,6.3,6.45,-Z,Z,'metal',{...W,c:0xc9ced6});for(const [x,z] of [[-4.4,0],[2.6,0],[7.8,-4]]){L.hit([x,3.5,z],[.26,5.2,.26]);L.box(x-.05,x+.05,.9,6.1,z-.05,z+.05,'plank',{occ:false,c:0xf2d9ae});L.lit(new THREE.SphereGeometry(.11,10,8),x,.9,z,0xe8c998,{mat:'plank'})}
  // hoops, court and banners
  for(const s of [-1,1]){const x=s>0?-4.2:0,z=s>0?Z:-6.62,q=-s;if(s<0)continue;L.box(x-.95,x+.95,3,4.25,z+q*.42,z+q*.34,'plain');L.box(x-.95,x+.95,3,4.25,min(z+q*.42,z+q*.36),max(z+q*.42,z+q*.36),'plain',W);L.box(x-.06,x+.06,3.5,3.7,z-.36,z,'metal',W);for(const [a,b,c,d] of [[-.34,.34,3.38,3.42],[-.34,.34,3.88,3.92],[-.34,-.3,3.38,3.92],[.3,.34,3.38,3.92]])L.glow(x+(a+b)/2,(c+d)/2,z+q*.43,b-a,d-c,.01,0xd9361a);const t=new THREE.TorusGeometry(.26,.022,8,24);t.rotateX(PI/2);L.mesh(t,MB(0xff5a1f),x,3.35,z+q*.74);const n=new THREE.CylinderGeometry(.26,.17,.42,12,3,true);L.mesh(n,MB(0xffffff,{wireframe:true,transparent:true,opacity:.7}),x,3.13,z+q*.74)}
  const line=(x,z,w,d,c=0xf4f4f4,o=.8,y=.006)=>{const m=L.mesh(new THREE.PlaneGeometry(w,d),MB(c,{transparent:true,opacity:o,polygonOffset:true,polygonOffsetFactor:-2}),x,y,z);m.rotation.x=-PI/2};line(-1,-6,17,.07);line(-1,8.2,17,.07);line(-9.5,1.1,.07,14.2);line(7.5,1.1,.07,14.2);line(-1,1.1,17,.07);line(-4.2,6.4,3.4,3.6,0x274f8f,.45,.004);line(-4.2,4.6,3.4,.07);line(-5.9,6.4,.07,3.6);line(-2.5,6.4,.07,3.6);{const m=L.mesh(new THREE.RingGeometry(1.75,1.82,40),MB(0xf4f4f4,{transparent:true,opacity:.8,polygonOffset:true,polygonOffsetFactor:-2}),-1,.007,1.1);m.rotation.x=-PI/2}
  for(let k=0;k<6;k++){const s=new THREE.Shape([[-.45,.6],[.45,.6],[.45,-.35],[0,-.65],[-.45,-.35]].map(p=>new THREE.Vector2(...p)));const w=k<3?-1:1,m=L.mesh(new THREE.ShapeGeometry(s),MB([0x274f8f,0xb98a1e,0x8e2230][k%3]),w*(X-.04),5.6,-3+(k%3)*3.4+(w>0?0:.2));m.rotation.y=-w*PI/2;const q=sign([{t:['1','2','3'][k%3],s:.5}],.6,.6,{clear:1,bg:'rgba(0,0,0,0)'});q.position.set(w*(X-.06),5.65,-3+(k%3)*3.4+(w>0?0:.2));q.rotation.y=-w*PI/2;L.G.add(q)}
  lampRow(L,[-9,-3,3,9],[-4.6,2,7],H,1.8,.7,24,[1,.93,.8]);
  L.tag=true;L.board=sign([{t:'INFECTION TAG',s:.26,c:'#ff9a4a'},{t:'SLAP THE GREEN BUTTON',s:.13},{t:'STAY UNTAGGED FOR 60 SECONDS',s:.1},{t:'IF YOU GET TAGGED, TAG EVERYONE',s:.1}],3.4,1.2,{border:'#ff7a2a',k:200});L.board.position.set(0,3.35,Z-.02);L.board.rotation.y=PI;L.G.add(L.board);
  L.box(2.0,2.5,0,1.05,8.2,8.7,'metal');L.btn=L.mesh(new THREE.CylinderGeometry(.17,.18,.09,24),M(0x2fe06a,{emissive:0x0f7a33}),2.25,1.1,8.45);L.startAt=[2.25,1.12,8.45];return L}

// ================= THE DEEP MINES =================
export function mines(){const L=new Level('mines','The deep mines',{sky:0x03080e,fog:[0x030a11,10,58],amb:[.03,.04,.062],spawn:{p:[0,.7,-3.2],yaw:0},area:[-40,-74,38,2],kind:'rock',res:.8,kill:-26,drip:1}),r=rng(77);
  // tunnels and halls: from, to, radius at each end
  const Q=[[[0,1.2,-1],[0,.6,-9],2.1,2.1],[[0,.6,-9],[0,-1,-17],2.1,3],[[0,.4,-24],[1,.4,-28],8.6,8],[[-6,-1.5,-28],[-18,-3,-33],2.6,2.6],[[-26,-2.6,-35],[-28,-2.6,-38],7.6,7.4],[[7,-1.6,-28],[17,-4.5,-32],2.5,2.6],[[25,-3.6,-34],[26,-3.6,-39],7.2,7],[[23,-6,-44],[12,-9.6,-53],2.6,2.7],[[3,-8.2,-60],[0,-8.2,-62],9,8.6],[[-24,-5,-44],[-9,-9.6,-56],2.4,2.8],[[1,4,-26],[1,6.6,-26],4,3]];
  const h2=(a,b,c)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-floor(s)},ns=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const l=(a,b,t)=>a+(b-a)*t;return l(l(l(h2(i,j,k),h2(i+1,j,k),u),l(h2(i,j+1,k),h2(i+1,j+1,k),u),v),l(l(h2(i,j,k+1),h2(i+1,j,k+1),u),l(h2(i,j+1,k+1),h2(i+1,j+1,k+1),u),v),w)-.5};
  for(const q of Q)q.push(Math.min(q[0][0],q[1][0])-max(q[2],q[3])-5,Math.max(q[0][0],q[1][0])+max(q[2],q[3])+5,Math.min(q[0][2],q[1][2])-max(q[2],q[3])-5,Math.max(q[0][2],q[1][2])+max(q[2],q[3])+5);
  const near=(x,y,z)=>{let d=99,c=null;for(const [a,b,r0,r1,xa,xb,za,zb] of Q){if(x<xa||x>xb||z<za||z>zb)continue;const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=max(0,min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1))),R=r0+(r1-r0)*t,cy=a[1]+dy*t,e=hypot(x-a[0]-dx*t,(y-cy)*1.12,z-a[2]-dz*t)-R,fl=cy-min(R*.62,3.6+R*.08)-y,q=smax(e,fl,.9);if(e<(c?c.e:1e9))c={e,cy,R};d=d>90?q:smin(d,q,2)}return [d,c]};
  // rock pillars [x,z,r] and boulders you can climb [x,y,z,rx,ry,rz]
  const PIL=[[-3.9,-22.2,.85],[4.6,-29.6,.95],[-24.2,-38.4,.8],[-31,-34.2,.8],[27.8,-39,.95],[22.4,-34.6,.7],[-3,-64,1.1],[5.6,-58.4,.95]],ROCK=[[6.3,-3.3,-23,2.1,1.7,2],[7.4,-1.4,-26.4,2.4,1.2,2.2],[-5.8,-3.5,-27.6,1.7,1.5,1.6],[-1.2,-4,-29.8,1.5,1.1,1.3],[-31,-6.6,-39.4,2.3,2.1,2],[-28,-7.2,-42.4,2,1.7,1.7],[-23.2,-7,-34,1.4,1.2,1.4],[29.4,-7.5,-34,2.1,2,2],[30.4,-5.4,-37.4,2,1.1,2.2],[24,-8,-40.6,1.4,1,1.4],[8,-12,-62.4,2.3,2,2.1],[7.6,-10,-65.6,2.2,1.2,2],[-6.6,-12.4,-59,1.9,1.6,1.8],[1,-12.8,-60.2,1.5,1,1.4]];
  const solid=(d,x,y,z)=>{for(const [a,b,q] of PIL){const e=hypot(x-a,z-b);if(e<q+2.6)d=smax(d,q+.25*Math.sin(y*1.7+a)+.12*Math.sin(Math.atan2(z-b,x-a)*3+y)-e,1.3)}for(const [a,b,c,u,v,w] of ROCK){if(abs(x-a)>u+1.6||abs(y-b)>v+1.6||abs(z-c)>w+1.6)continue;const e=(hypot((x-a)/u,(y-b)/v,(z-c)/w)-1)*min(u,v,w);if(e<1.5)d=smax(d,-e,.45)}return d};
  const air=(x,y,z)=>{let [d,c]=near(x,y,z);if(d>3||!c)return d;d=solid(d,x,y,z);if(d>2.4||d<-3)return d;const low=max(0,min(1,(y-(c.cy-c.R*.5))/1.6)),k=.35+.9*low;let v=d+ns(x*.42,y*.42,z*.42)*2.2*k+ns(x*1.1,y*1.1,z*1.1)*.7*k;return z>-3.2?smax(v,z+.6,.2):v};L.air=air;
  const g=surfaceNets((x,y,z)=>-air(x,y,z),[-40,-17,-74],[38,13,1.5],.72);
  // lights: glowing crystal veins in each hall
  const teal=[.1,.95,.9],green=[.2,1,.35],purple=[.85,.25,1],red=[1,.24,.08],amber=[1,.62,.25];
  const glow=[[[0,2,-4],3,amber],[[0,1.6,-13],3.4,amber],[[-13,-3,-31],3,teal],[[13,-4,-31],3,green],[[17,-8,-49],4,red],[[-17,-7,-50],4,red],[[0,4,-26],7,[.4,.2,1]],[[-27,1,-37],8,[.1,.45,1]],[[26,0,-37],7,[.1,.6,.35]],[[1.5,-4,-61],9,[1,.2,.05]]];for(const [p,I,c] of glow)L.light(p,I*1.5,c,{sh:false,R:17});
  // crystals come first: the big ones light the rock around them
  const P=g.attributes.position,NN=g.attributes.normal,ix=g.index.array;L.crystals=[];const kinds=[['purple crystal',0xc04dff,[30,30,30]],['gold',0xffb020,[30,60,100]],['cyanite',0x2fdcf5,[140,280,450]],['emerald',0x35e85a,[195,390,670]],['ruby',0xff3a1c,[230,470,800]]],pick=(x,z)=>z<-51?4:x<-13?2:x>12?3:r()<.62?0:1;
  L.floorAt=(x,z)=>{const [d,c]=near(x,-3,z);if(!c||c.e>1.5&&air(x,c.cy,z)>-.5)return null;let y=c.cy;if(air(x,y,z)>-.4)return null;for(let k=0;k<60&&air(x,y,z)<-.05;k++)y+=min(-.08,air(x,y,z)*.7);return y};
  for(let k=0,tr=0;k<104&&tr<9000;tr++){const i=floor(r()*P.count),x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(z>-18||air(x+NN.getX(i),y+NN.getY(i),z+NN.getZ(i))>-.5)continue;const f=L.floorAt(x,z),big=k<30;if(f===null&&NN.getY(i)>.8)continue;if(!big&&f!==null&&y-f>3.4&&r()<.8)continue;const s=big?2.8+r()*2.2:.8+r()*.6;if(L.crystals.some(c=>hypot(c.p[0]-x,c.p[1]-y,c.p[2]-z)<(big?4.2:1.4)))continue;const q=pick(x,z),n=[NN.getX(i),NN.getY(i),NN.getZ(i)];L.crystals.push({p:[x,y,z],n,name:kinds[q][0],col:kinds[q][1],val:kinds[q][2][big?2:s>1.05?1:0],hp:1,s});if(big)L.light([x+n[0]*.9,y+n[1]*.9,z+n[2]*.9],2.2*s,[purple,[1,.62,.15],teal,green,red][q],{sh:false,R:9});k++}
  // collision and look
  const C=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const n=[NN.getX(i),NN.getY(i),NN.getZ(i)],c=L.shade([P.getX(i)+n[0]*.2,P.getY(i)+n[1]*.2,P.getZ(i)+n[2]*.2],n);C.set(c,i*3)}g.setAttribute('color',new THREE.BufferAttribute(C,3));
  const V=new Float32Array(ix.length*3);for(let i=0;i<ix.length;i++){V[i*3]=P.getX(ix[i]);V[i*3+1]=P.getY(ix[i]);V[i*3+2]=P.getZ(ix[i])}addTris(L.world,V);
  const m=new THREE.MeshBasicMaterial({vertexColors:true});m.onBeforeCompile=s=>{s.uniforms.rk={value:T.rock()};s.vertexShader='varying vec3 vP,vQ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vQ=normal;');s.fragmentShader='varying vec3 vP,vQ;uniform sampler2D rk;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec3 w=pow(abs(normalize(vQ)),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vP*.21;float hl=length(vP-cameraPosition);diffuseColor.rgb=(diffuseColor.rgb*1.6+vec3(.15,.17,.2)*exp(-hl*.3))*(texture2D(rk,q.zy).rgb*w.x+texture2D(rk,q.xz).rgb*w.y+texture2D(rk,q.xy).rgb*w.z);')};L.G.add(new THREE.Mesh(g,m));
  // timber frames, and the way out
  for(const [x,y,z,ry] of [[0,-.65,-6,0],[0,-.9,-11,0],[-10,-3.7,-29.7,1.2],[11,-4.6,-29.6,-1.2]]){const G=new THREE.Group();G.position.set(x,y,z);G.rotation.y=ry;const w=M(0x6e4a2a);for(const [sx,sy,sz,px,py] of [[.26,2.9,.26,-1.25,1.3],[.26,2.9,.26,1.25,1.3],[3,.28,.3,0,2.8]]){const b=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),w);b.position.set(px,py,0);G.add(b);const c=new THREE.Vector3(px,py,0).applyAxisAngle(new THREE.Vector3(0,1,0),ry);L.hit([x+c.x,y+c.y,z+c.z],[sx,sy,sz],[0,ry,0])}const l=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),MB(0xffc46a,{fog:false}));l.position.set(.0,2.5,.2);G.add(l);L.G.add(G)}
  {const p=L.mesh(new THREE.PlaneGeometry(3.4,3),MB(0xdfe8f5,{fog:false}),0,.7,-.72);p.rotation.y=PI;const s=sign([{t:'WAY OUT',s:.2}],1.4,.42,{border:'#f0c21c'});s.position.set(0,1.75,-1.35);s.rotation.y=PI;L.G.add(s);L.door({a:[-2,-2,-1.7],b:[2,3,.5],to:'base'})}
  L.monster='grinner';
  // rails, a mine cart, signs, a waterfall and dust in the air
  const bar=(a,b,w,c)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d),g=new THREE.BoxGeometry(w,w,l);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(...d).divideScalar(l)));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return [g,c]},Q2=[],fy=(x,z)=>{const f=L.floorAt(x,z);return f===null?-1:f};
  for(let z=-3;z>-21;z-=1){for(const x of [-.42,.42])Q2.push(bar([x,fy(x,z)+.13,z],[x,fy(x,z-1)+.13,z-1],.07,0x9a7a62));const y=fy(0,z-.5)+.05,t=new THREE.BoxGeometry(1.4,.08,.2);t.translate(0,y,z-.5);Q2.push([t,0x6b4526])}
  {const X0=3.4,z=-21,y=fy(X0,z)+.35;for(const [w,h,d,a,b,c] of [[1.1,.08,1.6,0,0,0],[.08,.7,1.6,-.55,.35,0],[.08,.7,1.6,.55,.35,0],[1.1,.7,.08,0,.35,-.8],[1.1,.7,.08,0,.35,.8]]){const g=new THREE.BoxGeometry(w,h,d);g.translate(X0+a,y+b,z+c);Q2.push([g,0x6d7680]);L.hit([X0+a,y+b,z+c],[w,h,d])}for(const a of [-.5,.5])for(const b of [-.5,.5]){const g=new THREE.CylinderGeometry(.2,.2,.08,14);g.rotateZ(PI/2);g.translate(X0+a,y-.12,z+b);Q2.push([g,0x33363c])}}
  const post=(x,z,ry,t,c)=>{const y=fy(x,z),g=new THREE.BoxGeometry(.12,1.5,.12);g.translate(x,y+.7,z);Q2.push([g,0x6e4a2a]);const s=sign([{t,s:.17,c}],1.7,.4,{bg:'#4a2f1a',border:'#7a5230',bright:1});s.position.set(x+Math.sin(ry)*.09,y+1.3,z+Math.cos(ry)*.09);s.rotation.y=ry;L.G.add(s);L.hit([x,y+.7,z],[.14,1.5,.14])};post(-4.4,-25.2,.9,'CYANITE','#7be9ff');post(5.2,-26.2,-.9,'EMERALD','#7dff94');post(-1.8,-20.6,.2,'RUBIES BELOW','#ff8a5c');
  L.G.add(new THREE.Mesh(mergeColored(Q2),new THREE.MeshLambertMaterial({vertexColors:true})));
  {const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d'),q=rng(9);for(let i=0;i<150;i++){g.fillStyle=`rgba(${190+q()*60|0},240,255,${.05+q()*.16})`;const a=q()*128,b=q()*256,w=1+q()*4,h=60+q()*160;g.fillRect(a,b,w,h);g.fillRect(a,b-256,w,h)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;const x=-1.4,z=-32.6,y=fy(x,z);for(const [w,o] of [[2.6,.75],[1.7,.6]]){const m=L.mesh(new THREE.PlaneGeometry(w,9),MB(0x9fe8ff,{map:t,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}),x,y+4.4,z+(w>2?0:.35));m.renderOrder=2}L.tick.push(dt=>{t.offset.y=(t.offset.y+dt*1.1)%1})}
  {const p=[],q=rng(33);for(const [x,y,z,R] of [[0,0,-26,8],[-27,-3,-37,7],[25.5,-4,-36.5,7],[1.5,-8,-61,8]])for(let i=0;i<70;i++)p.push(x+(q()-.5)*2*R,y+(q()-.5)*R*1.2,z+(q()-.5)*2*R);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));const m=new THREE.Points(g,new THREE.PointsMaterial({color:0xcfeaff,size:.045,transparent:true,opacity:.7,depthWrite:false}));L.G.add(m);let t=0;L.tick.push(dt=>{t+=dt;m.position.set(Math.sin(t*.13)*.5,Math.sin(t*.21)*.35,Math.cos(t*.11)*.5)})}
  // boarded up until your level is high enough
  L.gates=[];for(const [x,y,z,dx,dz,lv] of [[-11.4,-2.2,-30.2,-12,-5,3],[11.4,-2.9,-29.8,10,-4,3],[19.6,-7.1,-46.8,-11,-9,6],[-19.4,-6.4,-47.7,15,-12,6]]){const ry=Math.atan2(dx,dz),G=new THREE.Group();G.position.set(x,y,z);G.rotation.y=ry;for(let k=0;k<8;k++){const b=new THREE.Mesh(new THREE.BoxGeometry(6.4,.5,.12),M(k%2?0x7a5230:0x684526));b.position.set(0,-2.6+k*.68,(k%2)*.1);b.rotation.z=(h2(k,x,z)-.5)*.16;G.add(b)}for(const q of [0,PI]){const t=sign([{t:'LEVEL '+lv,s:.3,c:'#ffd23a'}],1.9,.5,{bg:'#4a2f1a',border:'#d9a441',bright:1});t.position.set(0,-.3,q?-.12:.24);t.rotation.y=q;G.add(t)}L.G.add(G);L.gates.push({lv,G,b:L.hit([x,y,z],[7,7,.35],[0,ry,0])})}return L}

// ================= DON'T SPLASH =================
export function splash(){const X=8,Z=17,H=7,L=new Level('splash',"Don't Splash",{sky:0xa9dcec,fog:[0xa3d8ea,7,40],amb:[.42,.5,.55],spawn:{p:[0,1.4,15.2],yaw:0},area:[-X,-Z,X,Z],res:1.1,echo:1,kill:-9});
  L.G.add(waterMesh({x0:-X,x1:X,z0:-Z,z1:Z,y:0},0x6cc6f2,0x0f4f9a));L.box(-X-.5,X+.5,-5,-4,-Z-.5,Z+.5,'tileP');L.box(-X-.5,X+.5,H,H+.6,-Z-.5,Z+.5,'tileW');for(const q of [-1,1]){L.wall('x',q*(Z+.25),.5,-X-.5,X+.5,-4,H,q>0?[[-1.15,1.15,7.05]]:[],'tileW')}L.wall('z',-X-.25,.5,-Z,Z,-4,H,[],'tileW');L.wall('z',X+.25,.5,-Z,Z,-4,H,[[13.85,16.15,7.05]],'tileW');
  for(const [a,b] of [[13,Z],[-Z,-13]]){L.box(-X,X,-4,.5,a,b,'tileT');L.box(-X,X,.4,.53,a>0?a-.04:b-.1,a>0?a+.1:b+.04,'hazard',{glow:.95,ghost:1,occ:false})}
  for(const q of [-1,1])for(const z of [-9,0,9])L.drum(q*7.6,z,1,-4,H,0xffffff,{mat:'tileW',seg:30,uv:[6.3,1],open:true});for(const x of [-4.5,0,4.5])for(const z of [-15,-9,-3,3,9,15])L.panel(x,H,z,1.5,.7,11,[.86,.96,1]);
  // both doors stand on the deck
  const door=(ax,at,s,c,to,t)=>{const pl=(u,y,d)=>ax==='x'?[c+u,y,at+s*d]:[at+s*d,y,c+u],ry=ax==='x'?PI:-PI/2,B=(u0,u1,y0,y1,d0,d1,m,q)=>{const a=pl(u0,y0,d0),b=pl(u1,y1,d1);L.box(min(a[0],b[0]),max(a[0],b[0]),y0,y1,min(a[2],b[2]),max(a[2],b[2]),m,q)};B(-1.45,-1.15,-1,3.4,-1.7,0,'tileW');B(1.15,1.45,-1,3.4,-1.7,0,'tileW');B(-1.15,1.15,3.05,H,-1.7,0,'tileW');B(-1.45,1.45,-1,.5,-1.7,0,'tileT');B(-1.45,1.45,.5,3.4,-2,-1.7,'dark');const p=L.mesh(new THREE.PlaneGeometry(2.3,2.55),MB(0xf4fbff,{fog:false}),...pl(0,1.78,-1.66));p.rotation.y=ry;const g=sign([{t,s:.22}],2.1,.48,{border:'#f0c21c'});g.position.set(...pl(0,3.4,.03));g.rotation.y=ry;L.G.add(g);const a=pl(-1.15,0,-1.7),b=pl(1.15,0,-.7);L.door({a:[min(a[0],b[0]),0,min(a[2],b[2])],b:[max(a[0],b[0]),3,max(a[2],b[2])],to})};
  door('x',Z,-1,0,'base','WAY OUT');door('z',X,-1,15,'pools','FREE SWIM');
  L.board=sign([{t:"DON'T SPLASH",s:.34,c:'#7cc9ff'},{t:'CROSS BEFORE THE CLOCK RUNS OUT',s:.14},{t:'PLATFORMS SINK. STAY DRY.',s:.14}],7.4,2.2,{border:'#7cc9ff',k:120,bright:1});L.board.position.set(0,4.5,-Z+.03);L.G.add(L.board);{const b=L.board.clone();b.position.set(0,5.6,Z-.03);b.rotation.y=PI;b.scale.setScalar(.8);L.G.add(b)}
  // the platforms: nine rows of four, each one a solid block that can go down
  L.plats=[];const g=new THREE.BoxGeometry(2,.36,1.9),m=new THREE.MeshLambertMaterial({map:T.tileT(),emissive:0x2a6a5a}),wm=new THREE.MeshLambertMaterial({color:0xff9a7a,map:T.tileT(),emissive:0x7a2a1a});for(let j=0;j<9;j++)for(let i=0;i<4;i++){const x=-4.8+i*3.2,z=10.8-j*2.7,q=L.mesh(g,m,x,.17,z);L.plats.push({i,j,x,z,m:q,b:L.hit([x,.17,z],[2,.36,1.9]),t:0,y:0,on:true,mats:[m,wm]})}
  return L}
export const LEVELS={base,plant,backrooms,pools,splash,school,mines};
export {mergeColored};
