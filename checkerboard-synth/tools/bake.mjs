// Works out the lighting once (sun, soft sky light, bounced colour) and writes it into index.html.
// node tools/bake.mjs   (needs: npm i three, and python3 with Pillow to pack the floor pictures)
import * as T from 'three';
import {Worker,isMainThread,parentPort,workerData} from 'worker_threads';
import fs from 'fs'; import {execFileSync} from 'child_process'; import os from 'os'; import path from 'path';
const here=path.dirname(new URL(import.meta.url).pathname), page=(process.env.PAGE||here+'/../index.html');
const SUN=[-.52,.62,.59].map((v,i,a)=>v/Math.hypot(...a)), SUNC=[1.02,.9,.7], FLOOR=[.42,.43,.42];
// s: sphere, b: box (size), c: cylinder (r,h), k: cone (r,h). Positions are the middle of the object.
const O=[
 {t:'s',a:[2.2],p:[-7,2.2,-11],c:0,m:1},{t:'s',a:[1.1],p:[4.6,1.1,-7.2],c:0xe8412f},{t:'s',a:[3.4],p:[13,3.4,-19],c:0xf2b21c},
 {t:'b',a:[2.4,2.4,2.4],p:[8.2,1.2,-10.5],c:0x2a9d8f},{t:'b',a:[1.5,1.5,1.5],p:[-3.9,.75,-7.4],c:0xf4f0e6},
 {t:'c',a:[.9,7],p:[-13,3.5,-17],c:0xe9e3d3},{t:'c',a:[.9,9],p:[-2.5,4.5,-20],c:0xe9e3d3},{t:'c',a:[.9,7],p:[4.5,3.5,-22],c:0xe9e3d3},
 {t:'k',a:[1.6,3.8],p:[-8.6,1.9,-5.2],c:0xf26b8a},{t:'k',a:[2.6,6],p:[20,3,-9],c:0x3c6fd1},
 {t:'s',a:[1.5],p:[7,1.5,5.5],c:0,m:1},{t:'b',a:[3,3,3],p:[-8,1.5,7],c:0xe8412f},{t:'s',a:[2.4],p:[1,2.4,13],c:0x3c6fd1},{t:'c',a:[1.4,2.4],p:[11,1.2,-1],c:0x8f5bd0},{t:'s',a:[.6],p:[2.9,.6,-4.1],c:0,m:1},
];
// the instrument: its shadow is kept apart, as a darkening, so it can change width with the keyboard
const KEYS=[{t:'b',a:[1.02,.12,.42],p:[0,.92,-.52],c:0x555555},...[[-.44,-.38],[.44,-.38],[-.44,-.66],[.44,-.66]].map(([x,z])=>({t:'c',a:[.022,.88],p:[x,.44,z],c:0x555555}))];
const lin=h=>{const c=new T.Color(h||0xcccccc);return[c.r,c.g,c.b]}, prep=l=>l.map(o=>({...o,C:lin(o.c),R2:(o.t=='s'?o.a[0]:o.t=='b'?Math.hypot(...o.a)/2:Math.hypot(o.a[0],o.a[1]/2))**2}));
let all=prep(isMainThread||!workerData.body?O:KEYS);const N=[0,0,0]; let H=null;
function hit(ox,oy,oz,dx,dy,dz,any){let best=1e9;H=null;
 for(const o of all){const [px,py,pz]=o.p,X=ox-px,Y=oy-py,Z=oz-pz,a=o.a,bb=X*dx+Y*dy+Z*dz,cc=X*X+Y*Y+Z*Z-o.R2;if(cc>0&&(bb>0||bb*bb<cc))continue;let t=-1,nx=0,ny=0,nz=0;
  if(o.t=='s'){const b=X*dx+Y*dy+Z*dz,d=b*b-(X*X+Y*Y+Z*Z-a[0]*a[0]);if(d<0)continue;t=-b-Math.sqrt(d);if(t>1e-3){nx=(X+t*dx)/a[0];ny=(Y+t*dy)/a[0];nz=(Z+t*dz)/a[0]}}
  else if(o.t=='b'){let t0=-1e9,t1=1e9,ax=0,A=[X,Y,Z],D=[dx,dy,dz],ok=true;for(let i=0;i<3;i++){const h=a[i]/2,iv=1/(D[i]||1e-9);let u=(-h-A[i])*iv,v=(h-A[i])*iv;if(u>v)[u,v]=[v,u];if(u>t0){t0=u;ax=i}if(v<t1)t1=v;if(t0>t1){ok=false;break}}if(!ok)continue;t=t0;const s=-Math.sign(D[ax]);nx=ax==0?s:0;ny=ax==1?s:0;nz=ax==2?s:0}
  else{const h=a[1]/2,cone=o.t=='k',k=cone?a[0]/a[1]:0,w=h-Y; // radius at y: cylinder r, cone k*(h-y)
   const A=dx*dx+dz*dz-k*k*dy*dy,B=X*dx+Z*dz+k*k*w*dy,C=X*X+Z*Z-(cone?k*k*w*w:a[0]*a[0]),d=B*B-A*C;if(d>=0&&Math.abs(A)>1e-9){let r=Math.sqrt(d),u=(-B-r)/A,v=(-B+r)/A;if(u>v)[u,v]=[v,u];for(const q of[u,v]){const y=Y+q*dy;if(q>1e-3&&Math.abs(y)<=h){t=q;const qx=X+q*dx,qz=Z+q*dz,l=Math.hypot(qx,qz)||1,e=1/Math.hypot(1,k);nx=qx/l*e;ny=k*e;nz=qz/l*e;break}}}
   if(!cone&&dy<0){const q=(h-Y)/dy;if(q>1e-3&&(t<0||q<t)&&Math.hypot(X+q*dx,Z+q*dz)<a[0]){t=q;nx=nz=0;ny=1}}}
  if(t>1e-3&&t<best){if(any)return true;best=t;H=o;N[0]=nx;N[1]=ny;N[2]=nz}}
 return any?false:best}
const sky=y=>{const k=Math.pow(Math.max(0,y),.45);return[.86-.62*k,.82-.37*k,.76+.06*k]};
const basis=n=>{const u=Math.abs(n[1])>.9?[1,0,0]:[0,1,0];let a=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];const l=Math.hypot(...a);a=a.map(v=>v/l);return[a,[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]]]};
const SB=basis(SUN);
function light(x,y,z,n,ns,nh){const out=[0,0,0],e=.004;x+=n[0]*e;y+=n[1]*e;z+=n[2]*e;
 const nl=n[0]*SUN[0]+n[1]*SUN[1]+n[2]*SUN[2];
 if(nl>0){let v=0;for(let i=0;i<ns;i++){const r=.055*Math.sqrt((i+Math.random())/ns),a=i*2.39996+Math.random();const c=Math.cos(a)*r,s=Math.sin(a)*r;if(!hit(x,y,z,SUN[0]+SB[0][0]*c+SB[1][0]*s,SUN[1]+SB[0][1]*c+SB[1][1]*s,SUN[2]+SB[0][2]*c+SB[1][2]*s,true))v++}for(let k=0;k<3;k++)out[k]+=SUNC[k]*nl*v/ns}
 const B=basis(n),off=Math.random()*6.28;
 for(let i=0;i<nh;i++){const r2=(i+Math.random())/nh,r=Math.sqrt(r2),a=i*2.39996+off,c=Math.cos(a)*r,s=Math.sin(a)*r,w=Math.sqrt(1-r2);
  const dx=B[0][0]*c+B[1][0]*s+n[0]*w,dy=B[0][1]*c+B[1][1]*s+n[1]*w,dz=B[0][2]*c+B[1][2]*s+n[2]*w;
  let t=hit(x,y,z,dx,dy,dz),o=H,L;
  if(dy<0&&-y/dy<t){t=-y/dy;const sh=hit(x+t*dx,.004,z+t*dz,...SUN,true)?0:SUN[1];L=FLOOR.map((f,k)=>f*(SUNC[k]*sh+.45))}
  else if(o){const q=Math.max(0,N[0]*SUN[0]+N[1]*SUN[1]+N[2]*SUN[2]);L=o.C.map((f,k)=>f*(SUNC[k]*q+.3))}
  else L=sky(dy);
  for(let k=0;k<3;k++)out[k]+=L[k]*.75/nh}
 return out}
const enc=v=>Math.max(0,Math.min(255,Math.round(Math.sqrt(v/2)*255)));
const tmp=isMainThread&&fs.mkdtempSync(os.tmpdir()+'/bake-');
// floor rows are shared out between the processor's cores
function rows({size,cx,cz,px,ns,nh,w,W,body}){const open=light(40,0,40,[0,1,0],64,4096)[1];const b=[];for(let j=w;j<px;j+=W){const row=Buffer.alloc(px*3);for(let i=0;i<px;i++){const L=light(cx+((i+.5)/px-.5)*size,0,cz+((j+.5)/px-.5)*size,[0,1,0],ns,nh);for(let k=0;k<3;k++)row[i*3+k]=body?Math.min(255,L[1]/open*255):enc(L[k])}b.push([j,row])}return b}
async function floor(name,size,cx,cz,px,ns,nh,body){const b=Buffer.alloc(px*px*3),W=os.cpus().length;
 await Promise.all([...Array(W).keys()].map(w=>new Promise((ok,no)=>new Worker(new URL(import.meta.url),{workerData:{size,cx,cz,px,ns,nh,w,W,body}}).on('message',m=>{for(const[j,r]of m)b.set(r,j*px*3);ok()}).on('error',no))));
 fs.writeFileSync(`${tmp}/${name}.ppm`,Buffer.concat([Buffer.from(`P6 ${px} ${px} 255\n`),b]));
 execFileSync('python3',['-c','import sys;from PIL import Image,ImageFilter as F;Image.open(sys.argv[1]).filter(F.GaussianBlur(1.1)).save(sys.argv[2],quality=90,subsampling=0)',`${tmp}/${name}.ppm`,`${tmp}/${name}.jpg`]);
 return'data:image/jpeg;base64,'+fs.readFileSync(`${tmp}/${name}.jpg`).toString('base64')}
const geo=o=>({s:()=>new T.SphereGeometry(o.a[0],40,26),b:()=>new T.BoxGeometry(...o.a,10,10,10),c:()=>new T.CylinderGeometry(o.a[0],o.a[0],o.a[1],36,18),k:()=>new T.ConeGeometry(o.a[0],o.a[1],40,18)})[o.t]();
if(!isMainThread)parentPort.postMessage(rows(workerData));else{
console.time('bake');
const objs=O.map(o=>{const r={t:o.t,a:o.a,p:o.p,c:o.c};if(o.m){r.m=1;return r}
 const g=geo(o),P=g.attributes.position,Q=g.attributes.normal,b=Buffer.alloc(P.count*3);
 for(let i=0;i<P.count;i++){const L=light(P.getX(i)+o.p[0],Math.max(.01,P.getY(i)+o.p[1]),P.getZ(i)+o.p[2],[Q.getX(i),Q.getY(i),Q.getZ(i)],32,384);for(let k=0;k<3;k++)b[i*3+k]=enc(L[k])}
 r.v=b.toString('base64');return r});
const data={sun:SUN,farSize:64,nearSize:5,near:await floor('near',5,0,-.5,512,48,128),shade:await floor('shade',2.5,0,-.52,384,64,160,true),far:await floor('far',64,0,-4,1024,24,96),objs};
console.timeEnd('bake');
const s=fs.readFileSync(page,'utf8');
fs.writeFileSync(page,s.replace(/(<script id="baked" type="application\/json">)[^]*?(<\/script>)/,(_,a,b)=>a+JSON.stringify(data)+b));
console.log('baked',(JSON.stringify(data).length/1024|0)+' KB');
}
