// Shared building tools: boxes and walls, code-drawn textures, signs and the painted doors between places.
import * as THREE from 'three';
export const norm=d=>{const l=Math.hypot(...d);return d.map(v=>v/l)};
export const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;
// walls: `low` boards up to `wain`, `high` above. Holes are {a,b,y0,y1} along the wall.
export function builder(H,wain,low,high){const boxes=[],box=(x0,x1,y0,y1,z0,z1,kind)=>boxes.push({min:[x0,y0,z0],max:[x1,y1,z1],kind});
  const wall=(x0,x1,z0,z1,y0=0,y1=H,l=low,h=high)=>{if(y0<wain)box(x0,x1,y0,Math.min(y1,wain),z0,z1,l);if(y1>wain)box(x0,x1,Math.max(y0,wain),y1,z0,z1,h)};
  const run=(axis,c0,c1,a0,a1,holes=[])=>{const w=(p,q,y0,y1)=>{if(q-p>1e-6&&y1-y0>1e-6)axis==='x'?wall(p,q,c0,c1,y0,y1):wall(c0,c1,p,q,y0,y1)};let a=a0;
    for(const h of [...holes].sort((p,q)=>p.a-q.a)){w(a,h.a,0,H);w(h.a,h.b,0,h.y0||0);w(h.a,h.b,h.y1,H);a=h.b}w(a,a1,0,H)};
  return {boxes,box,wall,run}}
// one lighting mood of a baked place
export const bakeMood=(place,o)=>({id:place.id+'-'+o.id,name:o.name,sky:o.sky||[0,0,0],fog:o.fog,decal:o.decal??1,night:o.night,bounds:place.bounds,boxes:place.boxes,texelsPerM:place.texels,atlas:place.atlas||[1024,2048],range:place.range,tile:place.tile,mats:b=>b.kind,
  light:{areas:o.areas,amb:o.amb,ambC:o.ambC,ceilBoost:0.03,aoD:0.9,bounce:1.5,sun:o.sun?{d:norm(o.sun[0]),I:o.sun[1],c:o.sun[2],spread:0.012}:null,albedo:f=>place.albedo[f.mat]||[0.6,0.6,0.6]}});
export const lamp=(A,I,c)=>({...A,I,c,lamp:true});

let aniso=4;const r=rng(11);export const setAniso=n=>aniso=n;
export const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c};
export const tex=(s,draw)=>{const t=new THREE.CanvasTexture(canvas(s,s,g=>draw(g,s,r)));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t};
export const pic=(w,h,draw)=>{const t=new THREE.CanvasTexture(canvas(w,h,draw));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t};
export const grain=(g,s,n,cols,a)=>{for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.globalAlpha=a*r();g.fillRect(r()*s,r()*s,1+r()*2,1+r()*2)}g.globalAlpha=1};
export const fabric=(base,lo,hi)=>tex(512,(g,s)=>{g.fillStyle=base;g.fillRect(0,0,s,s);for(let y=0;y<s;y+=8)for(let x=0;x<s;x+=8){g.fillStyle=(x+y)/8%2?lo:hi;g.globalAlpha=0.18+0.14*r();g.fillRect(x,y,8,8)}g.globalAlpha=1;grain(g,s,9000,[lo,hi],0.4);
  g.strokeStyle=lo;g.globalAlpha=0.6;g.lineWidth=5;g.strokeRect(5,5,s-10,s-10);g.setLineDash([14,9]);g.lineWidth=3;g.globalAlpha=0.9;g.strokeStyle=hi;g.strokeRect(20,20,s-40,s-40)});
export const plaster=(a,b,c)=>tex(512,(g,s)=>{g.fillStyle=a;g.fillRect(0,0,s,s);g.lineWidth=9;for(let i=0;i<260;i++){g.strokeStyle=i%2?b:c;g.globalAlpha=0.35;const x=r()*s,y=r()*s;g.beginPath();g.arc(x,y,20+r()*50,r()*6,r()*6+1.2);g.stroke()}g.globalAlpha=1});
export const woodTex=(a='#b07a45',b='#8d5b2e',c='#cc9a60')=>tex(512,(g,s)=>{g.fillStyle=a;g.fillRect(0,0,s,s);for(let i=0;i<110;i++){g.strokeStyle=i%3?b:c;g.globalAlpha=0.35;g.lineWidth=1+r()*3;const y=r()*s,k=r()*14;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(s/3,y+k,s*2/3,y-k,s,y);g.stroke()}g.globalAlpha=1});
export const planks=(n,h,sat,l)=>tex(1024,(g,s)=>{const w=s/n;for(let i=0;i<n;i++){g.fillStyle=`hsl(${h+r()*4} ${sat+r()*8}% ${l+r()*8}%)`;g.fillRect(i*w,0,w,s);g.strokeStyle='#5a3a1c';g.globalAlpha=0.2;for(let k=0;k<9;k++){const x=i*w+r()*w,b=r()*8;g.lineWidth=1+r()*2;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+b,s/3,x-b,s*2/3,x,s);g.stroke()}g.globalAlpha=1;g.fillStyle='#4a2d18';g.fillRect(i*w,0,4,s)}});

const FONT='"Barlow Condensed",system-ui,sans-serif';
export function sign(text,w,h,bg,ink){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:pic(Math.round(w*300),Math.round(h*300),(g,W,H)=>{if(bg){g.fillStyle=bg;g.beginPath();g.roundRect(0,0,W,H,H*0.06);g.fill()}g.fillStyle=ink;let s=H*0.62;g.textAlign='center';g.textBaseline='middle';do g.font=`600 ${s}px ${FONT}`;while(g.measureText(text).width>W*0.9&&(s-=2));g.fillText(text,W/2,H*0.53)}),transparent:!bg||true}));return m}
const NAMES={lounge:'Lounge',trail:'Trail',school:'School',backrooms:'Back rooms'},shots={};
export const DOOR={w:1.3,h:2.1};
// a doorway on a wall (or a slab), facing n=[x,z]. Through it you see a photo of the place it leads to.
export function makeDoor(d){const G=new THREE.Group();G.position.set(d.x,d.y||0,d.z);G.rotation.y=Math.atan2(d.n[0],d.n[1]);
  if(!shots[d.to]){const m=shots[d.to]=new THREE.MeshBasicMaterial({color:0x222222,fog:false,toneMapped:false});new THREE.TextureLoader().load('img/'+d.to+'.jpg',t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;m.map=t;m.color.set(0xffffff);m.needsUpdate=true})}
  const p=new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w,DOOR.h),shots[d.to]);p.position.set(0,DOOR.h/2,0.03);G.add(p);
  const fm=new THREE.MeshBasicMaterial({color:0x1b1a19}),lm=new THREE.MeshBasicMaterial({color:0x34322f});for(const [x,y,w,h,z,m] of [[-DOOR.w/2-.05,DOOR.h/2,.1,DOOR.h,.09,fm],[DOOR.w/2+.05,DOOR.h/2,.1,DOOR.h,.09,fm],[0,DOOR.h+.05,DOOR.w+.2,.1,.09,fm],[-DOOR.w/2-.005,DOOR.h/2,.012,DOOR.h,.14,lm],[DOOR.w/2+.005,DOOR.h/2,.012,DOOR.h,.14,lm],[0,DOOR.h+.005,DOOR.w,.012,.14,lm]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,z),m);b.position.set(x,y,z/2);G.add(b)}
  const s=sign(NAMES[d.to],.9,.2,'#1f2224','#e6e1d4');s.position.set(0,DOOR.h+.25,.04);G.add(s);return G}
