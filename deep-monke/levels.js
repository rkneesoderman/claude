// The five places, their textures and their lighting. Light is worked out once per level, corner by corner with real shadow rays,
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
  concrete:()=>tex('concrete',512,3,(g,s,r)=>{fill(g,s,'#b4b5b8');blots(g,s,r,26,'rgba(90,92,100,.16)',90);blots(g,s,r,20,'rgba(235,236,240,.2)',70);specks(g,s,r,5000,['rgba(80,80,86,.22)','rgba(255,255,255,.18)'],2);crack(g,s,r,'rgba(70,70,76,.42)',5)}),
  slab:()=>tex('slab',512,2.4,(g,s,r)=>{fill(g,s,'#4e5056');grid(g,s,3,1.6,()=>{const v=118+r()*16|0;return `rgb(${v},${v},${v+5})`});specks(g,s,r,9000,['rgba(50,50,56,.3)','rgba(210,210,215,.16)'],2);blots(g,s,r,12,'rgba(30,30,36,.2)',80)}),
  dark:()=>tex('dark',256,2,(g,s,r)=>{fill(g,s,'#3a3b41');specks(g,s,r,2600,['#2c2d32','#4a4b52'],2);blots(g,s,r,8,'rgba(110,70,44,.2)',40)}),
  metal:()=>tex('metal',256,1.6,(g,s,r)=>{fill(g,s,'#6d747c');specks(g,s,r,1800,['#5a6068','#828a92'],3);g.fillStyle='rgba(20,22,26,.6)';for(let i=0;i<4;i++)g.fillRect(0,i*s/4,s,2);g.fillStyle='#3c4148';for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.beginPath();g.arc(i*s/4+10,j*s/4+10,3,0,7);g.fill()}}),
  crate:()=>tex('crate',256,1,(g,s,r)=>{fill(g,s,'#7c5733');for(let i=0;i<6;i++){g.fillStyle=`rgb(${122+r()*26|0},${84+r()*20|0},${48+r()*14|0})`;g.fillRect(0,i*s/6+1,s,s/6-2);g.fillStyle='rgba(50,30,14,.25)';for(let k=0;k<8;k++)g.fillRect(r()*s,i*s/6+r()*s/6,40+r()*80,1.4)}g.strokeStyle='#5a3c20';g.lineWidth=20;g.strokeRect(8,8,s-16,s-16);g.strokeStyle='rgba(30,16,6,.5)';g.lineWidth=2;g.strokeRect(19,19,s-38,s-38)}),
  hazard:()=>tex('hazard',128,.7,(g,s)=>{fill(g,s,'#f0c21c');g.fillStyle='#17171a';for(let i=-1;i<3;i++){g.beginPath();g.moveTo(i*64,s);g.lineTo(i*64+32,s);g.lineTo(i*64+32+s,0);g.lineTo(i*64+s,0);g.fill()}}),
  paper:()=>tex('paper',512,1.6,(g,s,r)=>{fill(g,s,'#c9bd6e');g.strokeStyle='rgba(150,136,62,.34)';g.lineWidth=5;for(let y=-40;y<s+40;y+=32)for(let x=0;x<s;x+=64){g.beginPath();g.moveTo(x,y+16);g.lineTo(x+32,y);g.lineTo(x+64,y+16);g.stroke()}g.fillStyle='rgba(236,226,158,.18)';for(let x=0;x<s;x+=128)g.fillRect(x,0,64,s);specks(g,s,r,3000,['rgba(110,98,40,.18)','rgba(255,250,200,.16)'],2);blots(g,s,r,7,'rgba(120,100,30,.15)',80)}),
  carpet:()=>tex('carpet',256,1.6,(g,s,r)=>{fill(g,s,'#b3a670');specks(g,s,r,16000,['#988b58','#cabd87','#a79a64','#8a7d4d'],1.6)}),
  ceil:()=>tex('ceil',256,1.33,(g,s,r)=>{fill(g,s,'#d8d5c2');specks(g,s,r,1800,['#c1bda7','#e6e3d2'],2);g.strokeStyle='#8f8b76';g.lineWidth=4;g.strokeRect(0,0,s,s);g.beginPath();g.moveTo(0,s/2);g.lineTo(s,s/2);g.stroke()}),
  tileW:()=>tex('tileW',512,1.6,(g,s,r)=>{fill(g,s,'#7fa3b8');grid(g,s,14,1.6,()=>{const v=r()*16|0;return `rgb(${212+v},${228+v*.8|0},${236+v*.8|0})`})}),
  tileT:()=>tex('tileT',512,2.6,(g,s,r)=>{fill(g,s,'#124940');grid(g,s,4,3.5,()=>{const v=r()*18|0;return `rgb(${84+v},${180+v},${156+v})`});specks(g,s,r,2500,['rgba(255,255,255,.12)','rgba(10,70,60,.14)'],2)}),
  tileP:()=>tex('tileP',512,1.6,(g,s,r)=>{fill(g,s,'#2a7fb8');grid(g,s,10,2,()=>{const v=r()*22|0;return `rgb(${92+v},${182+v},${226+v*.6|0})`})}),
  wood:()=>tex('wood',512,2.4,(g,s,r)=>{for(let j=0;j<16;j++){let x=-r()*160;while(x<s){const w=110+r()*150,v=r()*32|0;g.fillStyle=`rgb(${178+v},${128+v*.8|0},${78+v*.6|0})`;g.fillRect(x,j*32,w-1.5,30.5);g.fillStyle='rgba(110,66,30,.16)';for(let k=0;k<5;k++)g.fillRect(x+r()*w*.5,j*32+r()*30,w*.4,1);x+=w}}}),
  brick:()=>tex('brick',512,1.8,(g,s,r)=>{fill(g,s,'#d9d4c8');for(let j=0;j<16;j++)for(let i=-1;i<8;i++){const v=r()*14|0;g.fillStyle=`rgb(${226+v},${221+v},${208+v})`;g.fillRect(i*64+(j%2)*32+1.5,j*32+1.5,61,29)}specks(g,s,r,2000,['rgba(120,110,90,.13)'],3)}),
  blue:()=>tex('blue',128,1.2,(g,s,r)=>{fill(g,s,'#274f8f');specks(g,s,r,900,['#214581','#325da1'],3)}),
  locker:()=>tex('locker',256,1.2,(g,s)=>{for(let i=0;i<3;i++){const x=i*s/3;g.fillStyle='#2c5290';g.fillRect(x,0,s/3,s);g.fillStyle='#1a3360';g.fillRect(x,0,3,s);g.fillStyle='#16294d';for(let k=0;k<4;k++)g.fillRect(x+20,24+k*9,s/3-40,4);g.fillStyle='#c6cbd2';g.fillRect(x+s/3-20,s*.5,6,20)}}),
  rock:()=>tex('rock',512,5,(g,s,r)=>{fill(g,s,'#8f8c88');blots(g,s,r,60,'rgba(40,38,40,.28)',60);blots(g,s,r,50,'rgba(230,228,224,.22)',44);specks(g,s,r,9000,['rgba(40,38,40,.3)','rgba(240,238,234,.2)'],3);crack(g,s,r,'rgba(30,28,30,.5)',26)}),
  cloth:()=>tex('cloth',128,.8,(g,s)=>{for(let x=0;x<s;x++){const v=Math.sin(x/s*PI*4)*.5+.5;g.fillStyle=`rgb(${96+v*92|0},${14+v*16|0},${22+v*18|0})`;g.fillRect(x,0,1,s)}}),
  plain:()=>tex('plain',64,2,(g,s,r)=>{fill(g,s,'#e9e9ea');specks(g,s,r,200,['#dcdcde','#f2f2f3'],2)}),
};
export const PIXEL='"Silkscreen","Courier New",monospace';
export function sign(lines,w,h,o={}){const c=document.createElement('canvas'),k=o.k||220;c.width=w*k;c.height=h*k;const g=c.getContext('2d');const draw=(L=lines)=>{g.fillStyle=o.bg||'#101114';g.fillRect(0,0,c.width,c.height);if(o.border){g.strokeStyle=o.border;g.lineWidth=7;g.strokeRect(9,9,c.width-18,c.height-18)}
    g.textAlign='center';g.textBaseline='middle';let H=0;for(const l of L)H+=(l.s||.12)*1.28;let y=(h-H)/2;for(const l of L){const s=(l.s||.12);g.font=`${s*k|0}px ${PIXEL}`;g.fillStyle=l.c||'#fff';g.fillText(l.t,c.width/2,(y+s*.66)*k,c.width-30);y+=s*1.28}t.needsUpdate=true};
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;draw();const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,fog:!o.bright,transparent:!!o.clear}));m.userData.draw=draw;return m}

// ---------- level builder ----------
export class Level{
  constructor(id,name,o){Object.assign(this,{id,name,sky:0x101114,fog:[0x101114,10,60],amb:[.1,.1,.12],world:createWorld(),G:new THREE.Group(),bx:[],lights:[],waters:[],doors:[],buttons:[],touch:[],tick:[],spawn:{p:[0,1,0],yaw:0},spawns:{},res:.85,hemi:1,kill:-12,kind:'tile',...o})}
  // a solid block, also what you see. mat: texture name; o.c tint; o.skip faces; o.ghost: seen but not touched; o.hid: touched but not seen
  box(x0,x1,y0,y1,z0,z1,mat='concrete',o={}){const b={a:[x0,y0,z0],b:[x1,y1,z1],mat,c:o.c||0xffffff,o};if(!o.ghost)addBox(this.world,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],[0,0,0],{kind:o.kind||this.kind,fric:8,...(o.hit||{})});if(!o.hid)this.bx.push(b);return b}
  hit(c,s,rot=[0,0,0],o={}){return addBox(this.world,c,s,rot,{kind:this.kind,fric:8,...o})}
  // a wall with doorways: along x (z fixed) or along z (x fixed); gaps [[from,to,height]...]
  wall(ax,at,t,from,to,y0,y1,gaps,mat,o={}){const p=(a,b,c,d)=>{if(b-a<.01||d-c<.01)return;ax==='x'?this.box(a,b,c,d,at-t/2,at+t/2,mat,o):this.box(at-t/2,at+t/2,c,d,a,b,mat,o)};let q=from;for(const [a,b,h] of [...gaps].sort((u,v)=>u[0]-v[0])){p(q,a,y0,y1);p(a,b,y0+h,y1);q=b}p(q,to,y0,y1)}
  light(p,I,c=[1,.97,.9],o={}){this.lights.push({p,I,c,down:o.down??0,R:o.R||Math.sqrt(I*30),sh:o.sh!==false})}
  panel(x,y,z,w,d,I,c=[1,.97,.9],on=true){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({color:on?new THREE.Color(...c).lerp(new THREE.Color(1,1,1),.5):0x55544c,fog:false}));m.rotation.x=PI/2;m.position.set(x,y-.012,z);this.G.add(m);const f=new THREE.Mesh(new THREE.PlaneGeometry(w+.12,d+.12),new THREE.MeshBasicMaterial({color:0x26272b}));f.rotation.x=PI/2;f.position.set(x,y-.006,z);this.G.add(f);if(on)this.light([x,y-.15,z],I,c,{down:.75})}
  mesh(geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);this.G.add(m);return m}
  drum(x,z,r,y0,y1,col,o={}){const h=y1-y0,g=new THREE.CylinderGeometry(r,r,h,o.seg||22,max(1,ceil(h/.8)),!!o.open);this.lit(g,x,(y0+y1)/2,z,col,o);if(!o.ghost){const k=r*.93;for(const a of [0,PI/4])this.hit([x,(y0+y1)/2,z],[k*1.76,h,k*1.0],[0,a,0]);for(const a of [PI/2,PI*.75])this.hit([x,(y0+y1)/2,z],[k*1.76,h,k*1.0],[0,a,0])}if(o.occ!==false)this.occ.push({a:[x-r*.72,y0,z-r*.72],b:[x+r*.72,y1,z+r*.72]})}
  occ=[];late=[];
  // any curved shape: gets its light corner by corner like the walls do
  lit(g,x,y,z,col=0xffffff,o={}){g.translate(x,y,z);this.late.push({g,col:new THREE.Color(col),mat:o.mat,o});}
  door(d){this.doors.push(d)}
  button(x,y,z,w,h,ax,press,o={}){const s=ax==='x'?[.12,h,w]:[w,h,.12];const box=addBox(this.world,[x,y,z],s,[0,0,0],{kind:'btn',btn:press});this.buttons.push({c:[x,y,z],h:s.map(v=>v/2),press,label:o.label});return box}
  shade(p,n){const A=this.amb,up=.8+.2*n[1];let r=A[0]*up,g=A[1]*up,b=A[2]*up;for(const L of this.lights){const dx=L.p[0]-p[0],dy=L.p[1]-p[1],dz=L.p[2]-p[2],d2=dx*dx+dy*dy+dz*dz;if(d2>L.R*L.R)continue;const d=Math.sqrt(d2)||1e-3,nl=(dx*n[0]+dy*n[1]+dz*n[2])/d;if(nl<=0)continue;
      let k=L.I*nl/(d2+.6)*(1-d2/(L.R*L.R));if(L.down)k*=(1-L.down)+L.down*max(0,dy/d);if(k<.004)continue;if(L.sh&&this.blocked(p,L.p))continue;r+=k*L.c[0];g+=k*L.c[1];b+=k*L.c[2]}return [r,g,b]}
  glowAt(x,y,z){let r=this.amb[0],g=this.amb[1],b=this.amb[2];for(const L of this.lights){const d2=(L.p[0]-x)**2+(L.p[1]-y)**2+(L.p[2]-z)**2;if(d2>L.R*L.R)continue;const k=L.I*.55/(d2+1)*(1-d2/(L.R*L.R));r+=k*L.c[0];g+=k*L.c[1];b+=k*L.c[2]}return [r,g,b]}
  blocked(p,q){const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]];for(const b of this.occ){let t0=.001,t1=.97,ok=true;for(let a=0;a<3;a++){if(abs(d[a])<1e-6){if(p[a]<b.a[a]||p[a]>b.b[a]){ok=false;break}continue}let u=(b.a[a]-p[a])/d[a],v=(b.b[a]-p[a])/d[a];if(u>v){const s=u;u=v;v=s}if(u>t0)t0=u;if(v<t1)t1=v;if(t0>t1){ok=false;break}}if(ok)return true}return false}
  ao(p,n){let h=0;for(const b of this.occ){let d2=0,f=0;for(let a=0;a<3;a++){const q=max(b.a[a],min(b.b[a],p[a]+n[a]*.3))-(p[a]+n[a]*.3);d2+=q*q;f+=q*n[a]}if(d2<.09)h=max(h,1-Math.sqrt(d2)/.3)}return 1-.42*h}
  finish(){for(const b of this.bx)if(!b.o.ghost&&b.o.occ!==false)this.occ.push(b);
    const by=new Map(),inside=(p)=>{for(const b of this.occ)if(p[0]>b.a[0]&&p[0]<b.b[0]&&p[1]>b.a[1]&&p[1]<b.b[1]&&p[2]>b.a[2]&&p[2]<b.b[2])return true;return false};
    const get=k=>{let B=by.get(k);if(!B)by.set(k,B={P:[],U:[],C:[],I:[]});return B};
    for(const b of this.bx){const B=get(b.mat),tm=T[b.mat]().userData.m*(b.o.ts||1),col=new THREE.Color(b.c);for(let a=0;a<3;a++)for(const s of [-1,1]){const u=(a+1)%3,v=(a+2)%3,U0=b.a[u],U1=b.b[u],W0=b.a[v],W1=b.b[v],pl=s>0?b.b[a]:b.a[a],nu=max(1,min(60,Math.round((U1-U0)/this.res))),nv=max(1,min(60,Math.round((W1-W0)/this.res))),n=[0,0,0];n[a]=s;
        const at=(i,j,off)=>{const p=[0,0,0];p[a]=pl+s*off;p[u]=U0+(U1-U0)*i/nu;p[v]=W0+(W1-W0)*j/nv;return p};
        const vis=[];let any=false;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=!(inside(at(i+.5,j+.5,.03))&&inside(at(i+.04,j+.04,.03))&&inside(at(i+.96,j+.04,.03))&&inside(at(i+.04,j+.96,.03))&&inside(at(i+.96,j+.96,.03)));vis.push(q);any=any||q}if(!any)continue;
        const base=B.P.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=at(i,j,0),e=.05,l=at(i===0?e:i===nu?nu-e:i,j===0?e:j===nv?nv-e:j,.04);B.P.push(...p);const c=b.o.glow?[b.o.glow,b.o.glow,b.o.glow]:this.shade(l,n).map((x,k)=>x),o=b.o.glow?1:this.ao(l,n);B.C.push(c[0]*o*col.r,c[1]*o*col.g,c[2]*o*col.b);
          const [tu,tv]=a===1?[p[0],p[2]]:a===0?[p[2],p[1]]:[p[0],p[1]];B.U.push(tu/tm,tv/tm)}
        for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){if(!vis[i+j*nu])continue;const q=base+j*(nu+1)+i,r=q+nu+1;if(s>0)B.I.push(q,q+1,r+1,q,r+1,r);else B.I.push(q,r+1,q+1,q,r,r+1)}}}
    for(const {g,col,mat,o} of this.late){const B=get(mat||'plain'),g2=g.index?g:g,p=g2.attributes.position,n=g2.attributes.normal,base=B.P.length/3,tm=T[mat||'plain']().userData.m,uv=g2.attributes.uv;for(let i=0;i<p.count;i++){const P=[p.getX(i),p.getY(i),p.getZ(i)],N=[n.getX(i),n.getY(i),n.getZ(i)],c=o.glow?[o.glow,o.glow,o.glow]:this.shade([P[0]+N[0]*.25,P[1]+N[1]*.1,P[2]+N[2]*.25],N);B.P.push(...P);B.C.push(c[0]*col.r,c[1]*col.g,c[2]*col.b);o.uv?B.U.push(uv.getX(i)*o.uv[0]/tm,P[1]/tm):B.U.push((P[0]+P[2])/tm,P[1]/tm)}
      if(g2.index)for(const i of g2.index.array)B.I.push(base+i);else for(let i=0;i<p.count;i++)B.I.push(base+i)}
    for(const [k,B] of by){if(!B.I.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(B.P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(B.U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(B.C,3));g.setIndex(B.I);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:T[k](),vertexColors:true}));this.G.add(m)}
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

// ================= THE BASE =================
export function base(S){const L=new Level('base','The base',{sky:0x15161b,fog:[0x15161b,16,60],amb:S.power?[.2,.2,.21]:[.13,.135,.16],spawn:{p:[0,.9,6.6],yaw:0},area:[-15,-10,15,10]}),X=15,Z=10,H=4.6,r=rng(5);
  L.box(-X-2.5,X+2.5,-1,0,-Z-2.5,Z+2.5,'slab');L.box(-X-1,X+1,H,H+1,-Z-1,Z+1,'concrete',{c:0xc8c9cc});
  const g=2.3;L.wall('x',-Z-.25,.5,-X-.5,X+.5,0,H,[[-7-g/2,-7+g/2,2.55],[7-g/2,7+g/2,2.55]],'concrete');L.wall('x',Z+.25,.5,-X-.5,X+.5,0,H,[],'concrete');
  L.wall('z',-X-.25,.5,-Z,Z,0,H,[[-3-g/2,-3+g/2,2.55],[3.4,7.4,2.6]],'concrete');L.wall('z',X+.25,.5,-Z,Z,0,H,[[-3-g/2,-3+g/2,2.55]],'concrete');
  gate(L,{ax:'x',at:-Z,s:1,c:-7,to:'backrooms',col:0xd8c65a,label:[{t:'BACKROOMS',s:.2,c:'#f3dc6a'},{t:S.fuses.backrooms?'FUSE FOUND':'KEEP MOVING',s:.1}]});
  gate(L,{ax:'x',at:-Z,s:1,c:7,to:'mines',col:0x1fd6c4,label:[{t:'DEEP MINES',s:.2,c:'#48f0dc'},{t:S.fuses.mines?'FUSE FOUND':'GEMS LIVE HERE',s:.1}]});
  gate(L,{ax:'z',at:-X,s:1,c:-3,to:'pools',col:0x52b8ff,label:[{t:'THE POOLS',s:.2,c:'#7cc9ff'},{t:S.fuses.pools?'FUSE FOUND':'CLIMB TO THE TOP',s:.1}]});
  gate(L,{ax:'z',at:X,s:-1,c:-3,to:'school',col:0xff7a4a,label:[{t:'SCHOOL',s:.2,c:'#ff9a6e'},{t:S.fuses.school?'FUSE FOUND':'PLAY TAG',s:.1}]});
  for(const z of [-5,0,5])L.box(-X,X,H-.32,H,z-.16,z+.16,'dark');
  lampRow(L,[-10.5,-3.5,3.5,10.5],[-7.4,-2.4,2.6,7.4],H,1.3,.5,S.power?13:8,S.power?[1,.96,.88]:[.86,.92,1],(x,z)=>!S.power&&(x*3+z*7|0)%5===0);
  for(const x of [-4.9,4.9])L.drum(x,-.6,.52,0,H,0x9a9ca4,{mat:'dark',seg:20});for(const x of [-4.9,4.9]){L.drum(x,-.6,.62,0,.22,0xb0b2ba,{mat:'dark',ghost:1});L.drum(x,-.6,.62,H-.22,H,0xb0b2ba,{mat:'dark',ghost:1})}
  // the generator and its fuse box, between the columns
  L.box(-1.5,1.5,0,1.25,-1.25,-.1,'metal');L.box(-1.2,1.2,1.25,1.55,-1.05,-.3,'metal',{c:0xaab0b8});for(const x of [-1,1])L.box(x-.28,x+.28,.42,.92,-.12,-.07,'plain',{glow:S.power?1:.3,c:S.power?0x3dff8a:0x9c2a24,ghost:1});
  L.box(-.62,.62,1.55,2.5,-.95,-.72,'dark');L.fuse=[];['backrooms','pools','mines','school'].forEach((k,i)=>{const x=-.42+i*.28,on=S.fuses[k];const m=on?fuseMesh():L.mesh(new THREE.CylinderGeometry(.055,.055,.3,12),M(0x1d1e22));m.position.set(x,2.08,-.68);L.G.add(m);const d=L.mesh(new THREE.CircleGeometry(.032,14),MB(on?0x3dff8a:0xff3b30,{fog:false}),x,2.36,-.715);L.fuse.push([m,d])});
  const n=Object.values(S.fuses).filter(Boolean).length,fs=sign([{t:S.power?'POWER ON':`FUSES ${n}/4`,s:.15,c:S.power?'#3dff8a':'#ff6a5c'}],1.1,.24);fs.position.set(0,1.76,-.71);L.G.add(fs);if(!S.power){L.light([-1,.8,.4],1.6,[1,.18,.14],{sh:false,R:5});L.light([-X+1,3.6,-7.5],9,[1,.12,.1],{R:10});L.box(-X,-X+.06,3.1,3.7,-8,-7.1,'plain',{glow:1,c:0xff3d22,ghost:1})}else{L.light([0,1.2,.8],4,[.4,1,.6],{sh:false,R:6})}
  // pipe along the wall
  {const pg=new THREE.CylinderGeometry(.17,.17,2*X,14,30);pg.rotateZ(PI/2);L.lit(pg,0,3.85,9.62,0x8d7a6c,{mat:'dark'});L.hit([0,3.85,9.62],[2*X,.3,.3]);for(let x=-14;x<15;x+=4){const f=new THREE.CylinderGeometry(.23,.23,.1,14);f.rotateZ(PI/2);L.lit(f,x,3.85,9.62,0x9d8a7c,{mat:'dark'})}}
  // shelves full of crates: good climbing
  const shelf=(x0,x1,z0,z1,seed)=>{for(const [x,z] of [[x0,z0],[x1,z0],[x0,z1],[x1,z1]])L.box(x-.05,x+.05,0,3.3,z-.05,z+.05,'metal');for(const y of [.5,1.7,2.9])L.box(x0-.05,x1+.05,y,y+.09,z0-.05,z1+.05,'metal');const q=rng(seed);for(const y of [.59,1.79]){let z=z0+.1;while(z<z1-.5){const s=.5+q()*.4;if(q()<.72&&z+s<z1){const w=min(x1-x0-.1,s+.1);L.box(x0+.05+q()*.1,x0+w,y,y+s*.95,z,z+s,q()<.75?'crate':'blue')}z+=s+.12}}};
  shelf(13.7,14.8,1.6,7.8,31);shelf(-14.8,-13.7,-9.4,-5.4,47);
  for(const [x,z,s] of [[11.8,-8.8,1.1],[12.9,-8.9,.9],[12.2,-8.8,.0],[-1.2,-9.3,.95],[.1,-9.2,1.2],[1.2,-9.4,.8]])if(s)L.box(x-s/2,x+s/2,0,s,z-s/2,z+s/2,'crate',{ts:s});L.box(11.75,12.55,1.1,1.85,-9.2,-8.4,'crate',{ts:.75});L.box(-.3,.5,1.2,1.95,-9.5,-8.7,'crate',{ts:.8});
  for(const [x,z,c] of [[-13.6,8.7,0xc78a24],[-12.7,9.1,0x2c5fc4],[-11.9,8.6,0xc78a24],[10.4,8.9,0x2c5fc4],[11.4,9.1,0x8f2f26]]){L.drum(x,z,.38,0,1.05,c,{mat:'plain'});for(const y of [.35,.7])L.drum(x,z,.4,y-.025,y+.025,c,{mat:'plain',ghost:1,occ:false})}
  for(const [x,z] of [[-10,9],[9,-9.1]]){const b=new THREE.CapsuleGeometry(.6,1.1,6,18);L.lit(b,x,1.35,z,0xb9c2cc,{mat:'metal'});L.hit([x,1.2,z],[1,2.3,1]);L.occ.push({a:[x-.45,0,z-.45],b:[x+.45,2.2,z+.45]})}
  // mirror room: the other side of the glass is a copy of this one, and so is the monkey in it
  L.box(-X-5.5,-X-.5,-1,0,2.6,8.2,'slab');L.box(-X-5.5,-X-.5,2.6,3.2,2.6,8.2,'concrete');L.box(-X-5.5,-X-.5,0,2.6,2.6,3.4,'concrete');L.box(-X-5.5,-X-.5,0,2.6,7.4,8.2,'concrete');L.box(-X-6,-X-5.5,0,2.6,2.6,8.2,'concrete',{c:0x9fb4c8});
  L.light([-X-2.4,2.2,5.4],7,[1,.97,.92],{sh:false,R:8});L.light([-X+2,2.6,5.4],7,[1,.97,.92],{R:8});L.hit([-X-.3,1.3,5.4],[.3,2.6,4]);L.mirror=-X-.15;{const gl=new THREE.Mesh(new THREE.PlaneGeometry(4,2.6),new THREE.MeshBasicMaterial({color:0xbfe4ff,transparent:true,opacity:.07,depthWrite:false}));gl.position.set(-X-.15,1.3,5.4);gl.rotation.y=PI/2;L.G.add(gl)}
  for(const [a,b,c,d] of [[3.3,7.5,2.55,2.7],[3.3,7.5,0,.08],[3.3,3.42,0,2.6],[7.38,7.5,0,2.6]])L.box(-X-.02,-X+.07,c,d,a,b,'metal',{ghost:1});
  return L}
export function fuseMesh(){const g=new THREE.Group();const a=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.2,14),MB(0xe9f7ff,{fog:false})),c=M(0xd99a22,{emissive:0x5a3a06});for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.07,14),c);e.position.y=s*.12;g.add(e)}const b=new THREE.Mesh(new THREE.CylinderGeometry(.054,.054,.03,14),M(0x222222));g.add(a,b);return g}

// ================= THE BACKROOMS =================
export function backrooms(S){const N=11,C=4,h=2.75,t=.2,half=N*C/2,r=rng(4127),X=i=>-half+i*C;
  const L=new Level('backrooms','The Backrooms',{sky:0xa39a57,fog:[0xa39a57,5,33],amb:[.34,.32,.2],spawn:{p:[0,.9,-half+3.2],yaw:PI},area:[-half,-half,half,half],kind:'carpet',res:.9,hum:.03});
  L.box(-half-2.5,half+2.5,-1,0,-half-2.5,half+.5,'carpet');L.box(-half-.5,half+.5,h,h+1,-half-.5,half+.5,'ceil');
  L.wall('x',-half-.25,.5,-half,half,0,h,[[-1.15,1.15,2.35]],'paper');L.wall('x',half+.25,.5,-half,half,0,h,[],'paper');for(const s of [-1,1])L.wall('z',s*(half+.25),.5,-half-.5,half+.5,0,h,[],'paper');
  back(L,{ax:'x',at:-half,s:1,c:0,h:2.35});
  // a maze that always connects, then opened up
  const E=[],id=(i,j)=>i+j*N,par=[...Array(N*N).keys()],F=a=>par[a]===a?a:par[a]=F(par[a]);for(let j=0;j<N;j++)for(let i=0;i<N;i++){if(i<N-1)E.push([id(i,j),id(i+1,j),'z',X(i+1),X(j)]);if(j<N-1)E.push([id(i,j),id(i,j+1),'x',X(j+1),X(i)])}for(let i=E.length-1;i>0;i--){const k=floor(r()*(i+1));[E[i],E[k]]=[E[k],E[i]]}
  const touch=new Set();for(const [a,b,ax,at,f] of E){const tree=F(a)!==F(b);if(tree)par[F(a)]=F(b);const u=r(),hall=Math.sin(a%N*.9)+Math.cos(floor(a/N)*.8)>.95;if(hall&&u<.9||tree&&u<.55)continue;const gap=tree||u>.72?[[f+C/2-.75,f+C/2+.75,2.2]]:[];L.wall(ax,at,t,f-(ax==='x'?t/2:0),f+C+(ax==='x'?t/2:0),0,h,gap,'paper');for(const e of [f,f+C])touch.add(ax==='x'?`${e},${at}`:`${at},${e}`)}
  for(let i=1;i<N;i++)for(let j=1;j<N;j++)if(!touch.has(`${X(i)},${X(j)}`)&&r()<.6)L.box(X(i)-.38,X(i)+.38,0,h,X(j)-.38,X(j)+.38,'paper');
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const x=X(i)+C/2,z=X(j)+C/2,dark=hypot(x-10,z-12)<7;L.panel(x,h,z,1.25,.62,5.2,[1,.95,.72],!dark&&(j===0||r()>.13))}
  // bits of furniture that wandered in
  const chair=(x,z,k)=>{const w=.23;L.box(x-w,x+w,.43,.5,z-w,z+w,'crate');for(const a of [-1,1])for(const b of [-1,1])L.box(x+a*w-.03,x+a*w+.03,0,.43,z+b*w-.03,z+b*w+.03,'crate',{ghost:1});const s=k%2?1:-1;k<2?L.box(x-w,x+w,.5,1,z+s*w-.03,z+s*w+.03,'crate'):L.box(x+s*w-.03,x+s*w+.03,.5,1,z-w,z+w,'crate')};
  for(let k=0;k<18;k++){const i=floor(r()*N),j=1+floor(r()*(N-1)),x=X(i)+1+r()*2,z=X(j)+1+r()*2;if(k%5===4){L.box(X(i)+.12,X(i)+.72,0,1.95,z-.6,z+.6,'crate',{ts:2})}else if(k%7===3){L.box(x-.7,x+.7,.18,.55,z-1,z+1,'blue');L.box(x-.7,x+.7,.55,.68,z-.95,z-.5,'plain')}else chair(x,z,k%4)}
  L.monster='grinner';L.hides=[[8,8],[2,9],[9,4],[1,6]].map(([i,j])=>[X(i)+C/2,.55,X(j)+C/2]);return L}
function back(L,o){gate(L,{w:2.3,h:2.35,...o,to:'base',col:0xdfe8f5,label:[{t:'BASE',s:.24}]});if(o.lowSign){}}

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
  {const p=new THREE.Mesh(new THREE.PlaneGeometry(2.3,2.35),MB(0xf4fbff,{fog:false}));p.position.set(0,1.17,21.9);p.rotation.y=PI;L.G.add(p);const s=sign([{t:'BASE',s:.24}],2.1,.5,{border:'#f0c21c'});s.position.set(0,2.66,20.68);s.rotation.y=PI;L.G.add(s);L.door({a:[-1.15,-.5,21.15],b:[1.15,2.4,21.95],to:'base'})}
  for(const [x,z,r] of [[8,10.6,1.25],[-3.8,8,1.25],[-11.5,-.4,1.1],[15,1.4,1.25],[-14.6,-10.6,1.25],[-9,12,1.25],[10.4,-14,1.25],[-7.5,-14,1.25],[0,-1.4-12.2,1.25]])L.drum(x,z,r,D,H,0xffffff,{mat:'tileW',seg:34,uv:[2*PI*r,1],open:true});
  // the climb at the far end, with the fuse on top
  L.box(-5.4,-3.2,0,1,-20.4,-18.4,'tileT');L.box(-3.0,-.8,0,2.0,-21,-18.8,'tileT');L.box(-.6,1.6,0,3.0,-21.2,-19,'tileT');L.box(1.9,5.4,3.55,3.85,-21.9,-18.6,'tileT');L.box(3.3,4,0,3.55,-20.7,-20,'tileW');
  for(const x of [-14,-7,0,7,14])for(const z of [-18,-11,-4,3,10,18])L.panel(x,H,z,1.7,.8,17,[.86,.96,1]);
  L.hides=[[4,4.4,-20.2]];L.gemOK=(x,z)=>L.deckL.some(([a,b,c,d])=>x>a+.4&&x<b-.4&&z>c+.4&&z<d-.4);return L}

// ================= THE SCHOOL =================
export function school(){const X=14,Z=9.5,H=7.4,L=new Level('school','The school gym',{sky:0x23252c,fog:[0x23252c,24,70],amb:[.3,.29,.28],spawn:{p:[0,.9,15],yaw:0},area:[-X,-Z,X,17],res:1});
  L.box(-X-2.5,X+2.5,-1,0,-Z-2.5,Z+.25,'wood');L.box(-X-2.5,X+2.5,-1,0,Z+.25,19.5,'slab');L.box(-X-.5,X+.5,H,H+1,-Z-.5,Z+.5,'concrete',{c:0x9c9a98});
  L.wall('x',-Z-.25,.5,-X,X,0,H,[],'brick');for(const s of [-1,1])L.wall('z',s*(X+.25),.5,-Z-.5,17.3,0,H,[],'brick');L.wall('x',Z+.25,.5,-X,X,0,H,[[-8.8,-6.4,2.5],[-1.3,1.3,2.5],[6.4,8.8,2.5]],'brick');
  for(const [a,b,c,d] of [[-X,X,-Z,-Z+.03],[-X,-X+.03,-Z,Z],[X-.03,X,-Z,Z]])L.box(a,b,0,1.5,c,d,'blue',{ghost:1});for(const [a,b] of [[-X,-8.8],[-6.4,-1.3],[1.3,6.4],[8.8,X]])L.box(a,b,0,1.5,Z-.03,Z,'blue',{ghost:1});
  // hallway
  L.box(-X,X,3.1,4.1,Z+.5,17.3,'ceil');L.wall('x',17.05,.5,-X,X,0,3.1,[[-1.15,1.15,2.35]],'brick');L.box(-X,-1.7,0,1.95,16.25,16.8,'locker');L.box(1.7,X,0,1.95,16.25,16.8,'locker');for(const [a,b] of [[-X,-9.2],[9.2,X]])L.box(a,b,0,1.95,Z+.5,Z+1.05,'locker',{c:0xffb0a0});
  back(L,{ax:'x',at:16.8,s:-1,c:0});for(const x of [-10.5,-3.5,3.5,10.5])L.panel(x,3.1,13.4,1.6,.6,6,[1,.96,.88]);
  // bleachers, stage, crash mats, a vaulting block, climbing frame and hoops
  for(let k=0;k<5;k++)L.box(-X,-X+3.4-k*.68,k*.5,(k+1)*.5,-6.6,5.6,'wood',{c:k%2?0xdfe6ff:0x9db4e8});
  L.box(9.6,X,0,1,-6.5,5.5,'wood',{c:0xc9a27e});for(const [a,b] of [[-6.5,-5],[4,5.5]])L.box(13.2,13.6,1,6.4,a,b,'cloth');L.box(13.2,13.6,5.2,6.4,-5,4,'cloth');
  L.box(-4.5,-2.3,0,.35,-8.6,-6.2,'blue');L.box(-1.6,.2,0,1.3,-1.2,.6,'blue');L.box(3.2,4.6,0,.8,4.4,5.8,'blue');L.box(4.6,6,0,1.6,4.4,5.8,'blue');L.box(3.4,6.6,0,.6,-5.4,-3.4,'blue');
  for(let k=0;k<7;k++)L.box(-1.5,5.5,.55+k*.72,.64+k*.72,-9.42,-9.32,'crate');for(const x of [-1.5,2,5.45])L.box(x,x+.08,0,5.2,-9.5,-9.3,'crate');
  for(const s of [-1,1]){const x=s>0?-7:-10;const z=s*-9.2;if(s>0){L.box(x-.9,x+.9,3,4.2,z-.06,z,'plain');const t=new THREE.TorusGeometry(.24,.022,8,24);t.rotateX(PI/2);L.G.add(Object.assign(new THREE.Mesh(t,MB(0xff5a1f)),{}));L.G.children.at(-1).position.set(x,3.3,z+.32)}}
  const line=(x,z,w,d,c=0xf4f4f4)=>{const m=L.mesh(new THREE.PlaneGeometry(w,d),MB(c,{transparent:true,opacity:.75,polygonOffset:true,polygonOffsetFactor:-2}),x,.006,z);m.rotation.x=-PI/2};line(-1,-7.4,16,.07);line(-1,7.4,16,.07);line(-9,0,.07,14.8);line(7,0,.07,14.8);line(-1,0,.07,14.8);{const m=L.mesh(new THREE.RingGeometry(1.75,1.82,40),MB(0xf4f4f4,{transparent:true,opacity:.75,polygonOffset:true,polygonOffsetFactor:-2}),-1,.007,0);m.rotation.x=-PI/2}
  for(let k=0;k<5;k++){const s=new THREE.Shape([[-.45,.6],[.45,.6],[.45,-.35],[0,-.65],[-.45,-.35]].map(p=>new THREE.Vector2(...p)));const m=L.mesh(new THREE.ShapeGeometry(s),MB([0x274f8f,0xb98a1e][k%2]),-10+k*4.8,5.8,-Z+.05);}
  lampRow(L,[-9,-3,3,9],[-6,0,6],H,1.8,.7,23,[1,.93,.8]);
  L.tag=true;L.board=sign([{t:'INFECTION TAG',s:.26,c:'#ff9a4a'},{t:'SLAP THE GREEN BUTTON',s:.13},{t:'STAY UNTAGGED FOR 60 SECONDS',s:.1},{t:'IF YOU GET TAGGED, TAG EVERYONE',s:.1}],3.4,1.2,{border:'#ff7a2a',k:200});L.board.position.set(0,3.35,Z-.02);L.board.rotation.y=PI;L.G.add(L.board);
  L.box(-.22,.22,2.54,2.74,Z-.1,Z,'metal',{ghost:1});L.box(2.0,2.5,0,1.05,8.2,8.7,'metal');L.btn=L.mesh(new THREE.CylinderGeometry(.17,.18,.09,24),M(0x2fe06a,{emissive:0x0f7a33}),2.25,1.1,8.45);L.startAt=[2.25,1.12,8.45];return L}

// ================= THE DEEP MINES =================
export function mines(){const L=new Level('mines','The deep mines',{sky:0x03080e,fog:[0x04121b,8,46],amb:[.07,.085,.12],spawn:{p:[0,.7,-3.2],yaw:0},area:[-40,-74,38,2],kind:'rock',res:.8,kill:-26,drip:1}),r=rng(77);
  // tunnels and halls: from, to, radius at each end
  const Q=[[[0,1.2,-1],[0,.6,-9],2.1,2.1],[[0,.6,-9],[0,-1,-17],2.1,3],[[0,.4,-24],[1,.4,-28],8.6,8],[[-6,-1.5,-28],[-18,-3,-33],2.6,2.6],[[-26,-2.6,-35],[-28,-2.6,-38],7.6,7.4],[[7,-1.6,-28],[17,-4.5,-32],2.5,2.6],[[25,-3.6,-34],[26,-3.6,-39],7.2,7],[[23,-6,-44],[12,-9.6,-53],2.6,2.7],[[3,-8.2,-60],[0,-8.2,-62],9,8.6],[[-24,-5,-44],[-9,-9.6,-56],2.4,2.8],[[1,4,-26],[1,6.6,-26],4,3]];
  const h2=(a,b,c)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-floor(s)},ns=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const l=(a,b,t)=>a+(b-a)*t;return l(l(l(h2(i,j,k),h2(i+1,j,k),u),l(h2(i,j+1,k),h2(i+1,j+1,k),u),v),l(l(h2(i,j,k+1),h2(i+1,j,k+1),u),l(h2(i,j+1,k+1),h2(i+1,j+1,k+1),u),v),w)-.5};
  const near=(x,y,z)=>{let d=99,c=null;for(const [a,b,r0,r1] of Q){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=max(0,min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1))),R=r0+(r1-r0)*t,cy=a[1]+dy*t,e=hypot(x-a[0]-dx*t,(y-cy)*1.12,z-a[2]-dz*t)-R,fl=cy-min(R*.62,3.6+R*.08)-y,q=smax(e,fl,.9);if(e<(c?c.e:1e9))c={e,cy,R};d=d>90?q:smin(d,q,2)}return [d,c]};
  const air=(x,y,z)=>{const [d,c]=near(x,y,z);if(d>3)return d;const low=max(0,min(1,(y-(c.cy-c.R*.5))/1.6)),k=.35+.9*low;let v=d+ns(x*.42,y*.42,z*.42)*2.2*k+ns(x*1.1,y*1.1,z*1.1)*.7*k;return z>-3.2?smax(v,z+.6,.2):v};L.air=air;
  const g=surfaceNets((x,y,z)=>-air(x,y,z),[-40,-17,-74],[38,13,1.5],.72);
  // lights: glowing crystal veins in each hall
  const teal=[.1,.95,.9],green=[.2,1,.35],purple=[.85,.25,1],red=[1,.24,.08],amber=[1,.62,.25];
  const glow=[[[0,2,-4],3,amber],[[0,1.6,-13],3.4,amber],[[-5,-2,-21],15,teal],[[5,-2,-30],15,green],[[2,3,-24],11,[.15,.5,1]],[[-6,1.5,-30],9,teal],[[-13,-3,-31],4,purple],[[-29,-4,-33],17,purple],[[-24,-1,-40],12,[.6,.3,1]],[[13,-4,-31],4,teal],[[28,-5,-32],15,teal],[[23,-3,-41],13,green],[[17,-8,-49],4,red],[[6,-10,-57],17,red],[[-4,-9,-65],17,[1,.4,.1]],[[1,-4,-61],10,red],[[-17,-7,-50],4,red]];for(const [p,I,c] of glow)L.light(p,I*1.5,c,{sh:false,R:17});
  // collision and look
  const P=g.attributes.position,NN=g.attributes.normal,ix=g.index.array,C=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const n=[NN.getX(i),NN.getY(i),NN.getZ(i)],c=L.shade([P.getX(i)+n[0]*.2,P.getY(i)+n[1]*.2,P.getZ(i)+n[2]*.2],n);C.set(c,i*3)}g.setAttribute('color',new THREE.BufferAttribute(C,3));
  const V=new Float32Array(ix.length*3);for(let i=0;i<ix.length;i++){V[i*3]=P.getX(ix[i]);V[i*3+1]=P.getY(ix[i]);V[i*3+2]=P.getZ(ix[i])}addTris(L.world,V);
  const m=new THREE.MeshBasicMaterial({vertexColors:true});m.onBeforeCompile=s=>{s.uniforms.rk={value:T.rock()};s.vertexShader='varying vec3 vP,vQ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vQ=normal;');s.fragmentShader='varying vec3 vP,vQ;uniform sampler2D rk;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec3 w=pow(abs(normalize(vQ)),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vP*.21;diffuseColor.rgb*=1.5*(texture2D(rk,q.zy).rgb*w.x+texture2D(rk,q.xz).rgb*w.y+texture2D(rk,q.xy).rgb*w.z);')};L.G.add(new THREE.Mesh(g,m));
  L.floorAt=(x,z)=>{const [d,c]=near(x,-3,z);if(!c||c.e>1.5&&hypot(1)&&air(x,c.cy,z)>-.5)return null;let y=c.cy;if(air(x,y,z)>-.4)return null;for(let k=0;k<60&&air(x,y,z)<-.05;k++)y+=min(-.08,air(x,y,z)*.7);return y};
  // timber frames, and the way out
  for(const [x,y,z,ry] of [[0,-.65,-6,0],[0,-.9,-11,0],[-10,-3.7,-29.7,1.2],[11,-4.6,-29.6,-1.2]]){const G=new THREE.Group();G.position.set(x,y,z);G.rotation.y=ry;const w=M(0x6e4a2a);for(const [sx,sy,sz,px,py] of [[.26,2.9,.26,-1.25,1.3],[.26,2.9,.26,1.25,1.3],[3,.28,.3,0,2.8]]){const b=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),w);b.position.set(px,py,0);G.add(b);const c=new THREE.Vector3(px,py,0).applyAxisAngle(new THREE.Vector3(0,1,0),ry);L.hit([x+c.x,y+c.y,z+c.z],[sx,sy,sz],[0,ry,0])}const l=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),MB(0xffc46a,{fog:false}));l.position.set(.0,2.5,.2);G.add(l);L.G.add(G)}
  {const p=L.mesh(new THREE.PlaneGeometry(3.4,3),MB(0xdfe8f5,{fog:false}),0,.7,-.72);p.rotation.y=PI;const s=sign([{t:'BASE',s:.24}],1.4,.42,{border:'#f0c21c'});s.position.set(0,1.75,-1.35);s.rotation.y=PI;L.G.add(s);L.door({a:[-2,-2,-1.7],b:[2,3,.5],to:'base'})}
  L.monster='grinner';L.crystals=[];const kinds=[[0x35f2e6,2,'teal'],[0x4dff6a,3,'green'],[0xd457ff,6,'purple'],[0xff5a24,12,'ruby']],pick=(x,z)=>z<-51?3:x<-13?2:x>12?(r()<.5?1:0):(r()<.65?0:1);
  for(let k=0,tr=0;k<74&&tr<6000;tr++){const i=floor(r()*P.count),x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(z>-18||air(x+NN.getX(i),y+NN.getY(i),z+NN.getZ(i))>-.5)continue;const f=L.floorAt(x,z);if(f===null&&NN.getY(i)>.8)continue;if(f!==null&&y-f>3.4&&r()<.75)continue;if(L.crystals.some(c=>hypot(c.p[0]-x,c.p[1]-y,c.p[2]-z)<1.5))continue;const q=pick(x,z);L.crystals.push({p:[x,y,z],n:[NN.getX(i),NN.getY(i),NN.getZ(i)],col:kinds[q][0],val:kinds[q][1],hp:2,s:.75+r()*.6});k++}
  L.hides=[[1.5,-10.8,-64]];const f=L.floorAt(1.5,-64);if(f!==null)L.hides[0][1]=f+.55;return L}
export const LEVELS={base,backrooms,pools,school,mines};
export {mergeColored};
