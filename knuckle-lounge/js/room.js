// The lounge: one room made of boxes, and the three lighting moods it can be baked in.
import * as THREE from 'three';
const X0=-8,X1=8,Z0=-6,Z1=6,H=4.6,WT=0.4;
export const MIRROR={x0:-2.2,x1:2.2,y0:0.12,y1:2.6,z:Z0};
export const WINDOWS=[-3.7,0,3.7].map(z=>({z0:z-1.05,z1:z+1.05,y0:0.7,y1:3.7}));
export const SWITCH={p:[3.1,1.05,Z0+0.05],s:[0.34,0.34,0.1]};
const boxes=[];
const box=(x0,x1,y0,y1,z0,z1,kind)=>boxes.push({min:[x0,y0,z0],max:[x1,y1,z1],kind});
const WAIN=1.3;                                            // height of the coral boards
const wall=(x0,x1,z0,z1,y0=0,y1=H)=>{if(y0<WAIN)box(x0,x1,y0,Math.min(y1,WAIN),z0,z1,'boards');if(y1>WAIN)box(x0,x1,Math.max(y0,WAIN),y1,z0,z1,'plaster')};
box(X0-1,X1+1,-1,0,Z0-1,Z1+1,'floor');box(X0-1,X1+1,H,H+1,Z0-1,Z1+1,'ceiling');
wall(X0-1,X0,Z0-1,Z1+1);wall(X0,X1+1,Z1,Z1+1);
// north wall, with the mirror set into it (the mirror blocks light like a wall, but its face is not drawn)
wall(X0,MIRROR.x0,Z0-1,Z0);wall(MIRROR.x1,X1+1,Z0-1,Z0);wall(MIRROR.x0,MIRROR.x1,Z0-1,Z0,0,MIRROR.y0);wall(MIRROR.x0,MIRROR.x1,Z0-1,Z0,MIRROR.y1,H);
box(MIRROR.x0,MIRROR.x1,MIRROR.y0,MIRROR.y1,Z0-1,Z0,'mirror');
{const f=0.12,d=0.09,m=MIRROR;box(m.x0-f,m.x1+f,m.y1,m.y1+f,Z0,Z0+d,'wood');box(m.x0-f,m.x1+f,m.y0-f,m.y0,Z0,Z0+d,'wood');box(m.x0-f,m.x0,m.y0,m.y1,Z0,Z0+d,'wood');box(m.x1,m.x1+f,m.y0,m.y1,Z0,Z0+d,'wood')}
// east wall with three tall windows
{let z=Z0;for(const w of WINDOWS){wall(X1,X1+WT,z,w.z0);wall(X1,X1+WT,w.z0,w.z1,0,w.y0);wall(X1,X1+WT,w.z0,w.z1,w.y1,H);z=w.z1;
  const m=(w.z0+w.z1)/2;box(X1+0.16,X1+0.24,w.y0,w.y1,m-0.04,m+0.04,'wood');box(X1+0.16,X1+0.24,2.5,2.58,w.z0,w.z1,'wood');box(X1-0.12,X1+0.1,w.y0-0.08,w.y0,w.z0-0.1,w.z1+0.1,'wood')}
  wall(X1,X1+WT,z,Z1)}
// loft along the west wall, held up by two posts, with a rail
box(X0,-5.2,2.1,2.35,Z0,2.4,'wood');for(const z of [-2.6,2.0])box(-5.6,-5.2,0,2.1,z,z+0.4,'tiles');
box(-5.3,-5.2,2.35,2.95,-5.99,-0.6,'wood');
// steps up to it, soft blocks to climb and hop between
box(-7.9,-5.6,0,0.55,4.3,5.9,'mustard');box(-7.9,-6.3,0.55,1.1,4.5,5.9,'coral');box(-7.9,-6.6,0,1.65,2.4,3.7,'mustard');
box(-3.4,-2.2,0,0.8,3.2,4.4,'coral');box(-1.2,0.2,0,1.5,3.6,5.0,'mustard');box(1.6,2.8,0,0.6,3.4,4.6,'teal');box(4.6,6.2,0,0.45,-1.0,1.0,'coral');
// two pillars and a beam to swing over
for(const x of [-2.9,2.9])box(x-0.3,x+0.3,0,3.3,0.5,1.1,'tiles');box(-3.2,3.2,3.3,3.6,0.55,1.05,'wood');

const TILE={floor:2,ceiling:2,boards:0.8,plaster:3,wood:1.2,tiles:0.8,mustard:1,coral:1,teal:1};
const ALB={floor:[0.2,0.4,0.38],ceiling:[0.62,0.45,0.3],boards:[0.78,0.34,0.26],plaster:[0.85,0.8,0.7],wood:[0.5,0.32,0.18],tiles:[0.16,0.36,0.38],mustard:[0.85,0.6,0.2],coral:[0.85,0.4,0.32],teal:[0.2,0.5,0.5],mirror:[0.6,0.6,0.6]};
// ---------- lamps ----------
const PANELS=[-4,0,4].map(x=>({x,y:H-0.06,z:-1.6,w:0.5,d:3.4}));
const LOFT={x:-6.6,y:2.08,z:-2,w:0.18,d:5.5};
const SCONCES=[-4.6,0,4.6].map(x=>({x,y:2.5,z:Z1-0.08,n:[0,0,-1],u:[1,0,0],v:[0,1,0],w:0.5,d:0.8}));
const norm=d=>{const l=Math.hypot(...d);return d.map(v=>v/l)};
const mood=(id,name,o)=>{
  const lamp=(A,I,c)=>({...A,I,c,lamp:true});
  const areas=[...PANELS.map(A=>lamp(A,...o.panel)),lamp(LOFT,...o.loft),...SCONCES.map((A,i)=>lamp(A,...o.sconce[i%o.sconce.length])),
    ...WINDOWS.map(w=>({x:X1+0.02,y:(w.y0+w.y1)/2,z:(w.z0+w.z1)/2,n:[-1,0,0],u:[0,0,1],v:[0,1,0],w:2.1,d:3,I:o.win[0],c:o.win[1]}))];
  return {id,name,sky:o.sky,range:900,bounds:{x0:X0,x1:X1+WT,y0:0,y1:H,z0:Z0,z1:Z1},boxes,texelsPerM:24,atlas:[1024,2048],tile:TILE,mats:b=>b.kind,
    light:{areas,amb:o.amb,ambC:o.ambC,ceilBoost:0.03,aoD:0.9,bounce:1.5,sun:o.sun?{d:norm(o.sun[0]),I:o.sun[1],c:o.sun[2],spread:0.012}:null,albedo:f=>ALB[f.mat]}};
};
export const MOODS=[
  mood('noon','Noon',{panel:[0.8,[1,0.95,0.85]],loft:[2.5,[1,0.85,0.65]],sconce:[[0,[1,1,1]]],win:[5,[0.8,0.92,1]],amb:0.1,ambC:[0.9,0.96,1],
    sun:[[-0.72,-0.6,-0.22],6,[1,0.94,0.82]],sky:[0x3f8fd8,0xd5ecf5,0x5d9a63]}),
  mood('dusk','Golden hour',{panel:[0.6,[1,0.8,0.55]],loft:[10,[1,0.7,0.42]],sconce:[[9,[1,0.7,0.42]]],win:[2.6,[1,0.66,0.58]],amb:0.06,ambC:[1,0.8,0.85],
    sun:[[-0.92,-0.27,-0.16],7,[1,0.52,0.22]],sky:[0x5a5aa6,0xffa566,0x54415f]}),
  mood('night','Night lamps',{panel:[0,[1,1,1]],loft:[16,[1,0.3,0.42]],sconce:[[26,[1,0.66,0.32]],[24,[0.25,0.85,0.85]],[26,[1,0.66,0.32]]],win:[2.2,[0.35,0.5,1]],amb:0.05,ambC:[0.55,0.6,1],
    sun:null,sky:[0x070d26,0x27386e,0x0c1428]}),
];
export const SPAWN={p:[0,0.95,-1.7],yaw:0};

// ---------- textures, all drawn in code ----------
export function makeTextures(renderer){
  let sd=11;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const tex=(s,draw)=>{const c=document.createElement('canvas');c.width=c.height=s;draw(c.getContext('2d'),s);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t};
  const grain=(g,s,n,cols,a)=>{for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.globalAlpha=a*r();g.fillRect(r()*s,r()*s,1+r()*2,1+r()*2)}g.globalAlpha=1};
  const fabric=(base,lo,hi)=>tex(512,(g,s)=>{g.fillStyle=base;g.fillRect(0,0,s,s);for(let y=0;y<s;y+=8)for(let x=0;x<s;x+=8){g.fillStyle=(x+y)/8%2?lo:hi;g.globalAlpha=0.18+0.14*r();g.fillRect(x,y,8,8)}g.globalAlpha=1;grain(g,s,9000,[lo,hi],0.4);
    g.strokeStyle=lo;g.globalAlpha=0.6;g.lineWidth=5;g.strokeRect(5,5,s-10,s-10);g.setLineDash([14,9]);g.lineWidth=3;g.globalAlpha=0.9;g.strokeStyle=hi;g.strokeRect(20,20,s-40,s-40)});
  return {
    floor:tex(1024,(g,s)=>{g.fillStyle='#3a7d78';g.fillRect(0,0,s,s);
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){g.fillStyle=(i+j)%2?'#357571':'#418881';g.fillRect(i*s/2,j*s/2,s/2,s/2)}
      const c=['#efe3cc','#e2806a','#e9b34d','#1f5450','#9fc9bd'];for(let i=0;i<1500;i++){const x=r()*s,y=r()*s,q=2+r()*r()*11,a=r()*6.3;g.fillStyle=c[Math.floor(r()*5)];g.beginPath();for(let k=0;k<5;k++){const t=a+k*1.257,m=q*(0.6+r()*0.5);g.lineTo(x+Math.cos(t)*m,y+Math.sin(t)*m)}g.fill()}
      g.strokeStyle='#c79a55';g.lineWidth=5;for(const k of [0,s/2,s]){g.beginPath();g.moveTo(k,0);g.lineTo(k,s);g.moveTo(0,k);g.lineTo(s,k);g.stroke()}}),
    ceiling:tex(1024,(g,s)=>{const n=10,w=s/n;for(let i=0;i<n;i++){g.fillStyle=`hsl(${27+r()*4} ${44+r()*8}% ${55+r()*8}%)`;g.fillRect(i*w,0,w,s);g.strokeStyle='#8a5a30';g.globalAlpha=0.22;for(let k=0;k<9;k++){const x=i*w+r()*w,b=r()*8;g.lineWidth=1+r()*2;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+b,s/3,x-b,s*2/3,x,s);g.stroke()}g.globalAlpha=1;g.fillStyle='#4a2d18';g.fillRect(i*w,0,6,s)}}),
    boards:tex(512,(g,s)=>{g.fillStyle='#dd7a66';g.fillRect(0,0,s,s);for(let i=0;i<6;i++){const x=i*s/6;g.fillStyle=i%2?'#e07f6b':'#d87460';g.fillRect(x,0,s/6,s);g.fillStyle='#a34d3d';g.fillRect(x,0,4,s);g.fillStyle='#f0a08e';g.fillRect(x+5,0,3,s)}grain(g,s,5000,['#c9654f','#ec9582'],0.4)}),
    plaster:tex(512,(g,s)=>{g.fillStyle='#f0e6d2';g.fillRect(0,0,s,s);g.lineWidth=9;for(let i=0;i<260;i++){g.strokeStyle=i%2?'#e6dac2':'#f8f0e0';g.globalAlpha=0.35;const x=r()*s,y=r()*s;g.beginPath();g.arc(x,y,20+r()*50,r()*6,r()*6+1.2);g.stroke()}g.globalAlpha=1}),
    wood:tex(512,(g,s)=>{g.fillStyle='#b07a45';g.fillRect(0,0,s,s);for(let i=0;i<110;i++){g.strokeStyle=i%3?'#8d5b2e':'#cc9a60';g.globalAlpha=0.35;g.lineWidth=1+r()*3;const y=r()*s,b=r()*14;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(s/3,y+b,s*2/3,y-b,s,y);g.stroke()}g.globalAlpha=1}),
    tiles:tex(512,(g,s)=>{g.fillStyle='#d9cdb4';g.fillRect(0,0,s,s);const n=8,c=s/n;for(let j=0;j<n*2;j++)for(let i=-1;i<n/2+1;i++){const x=i*c*2+(j%2)*c,y=j*c/2;g.fillStyle=`hsl(${182+r()*8} ${42+r()*10}% ${30+r()*9}%)`;g.beginPath();g.roundRect(x+3,y+3,c*2-6,c/2-6,5);g.fill();g.fillStyle='rgba(255,255,255,.14)';g.fillRect(x+8,y+5,c*2-16,4)}}),
    mustard:fabric('#e3a63a','#b97f22','#f4c566'),coral:fabric('#e07563','#b6513f','#f39c8b'),teal:fabric('#3f9591','#286a68','#6bbab3')};
}
