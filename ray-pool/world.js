'use strict';
// Ball physics and the path of the light beam. Sizes match bake/bake.c.
const ROOM={x0:-4.5,x1:4.5,y1:3.8,z0:-7,z1:3.6,px0:-2.1,px1:2.1,pz0:-5,pz1:-.5,pd:1,w:-.1,
  cols:[[-2.8,-5.35],[2.8,-5.35]],cr:.26,b0:[-2.9,0,.25],b1:[-1.15,.7,.8]};
const V={add:(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  reflect:(d,n)=>V.add(d,n,-2*V.dot(d,n)),
  refract:(d,n,e)=>{const c=V.dot(n,d),k=1-e*e*(1-c*c);return k<0?null:V.norm(V.add(V.mul(d,e),n,-(e*c+Math.sqrt(k))))}};
const inPool=(x,z)=>x>ROOM.px0&&x<ROOM.px1&&z>ROOM.pz0&&z<ROOM.pz1;

// kind: 0 painted, 1 metal, 2 glass, 3 lamp, 4 beach ball. rho: density next to water (under 1 floats)
const BALLS=[
  {r:.26,c:[.95,.96,.97],k:1,rho:.55,at:[1.35,.26,.35]},
  {r:.2, c:[.97,1,.99],  k:2,rho:2.4,at:[-1.42,.9,.5]},
  {r:.11,c:[1,.62,.25],  k:3,rho:.45,at:[.62,.11,.3]},
  {r:.15,c:[1,.74,.30],  k:1,rho:3,  at:[-2.05,.85,.5]},
  {r:.14,c:[1,.45,.62],  k:2,rho:.5, at:[-2.55,.84,.5]},
  {r:.24,c:[1,1,1],      k:4,rho:.12,at:[-.75,.1,-1.7]},
  {r:.13,c:[.95,.96,.97],k:1,rho:.5, at:[.9,0,-2.5]},
  {r:.17,c:[.35,.85,.95],k:2,rho:.6, at:[-.2,0,-3.4]}];
let balls=[],hands=[],zeroG=false,onHit=()=>{};
function resetBalls(){balls=BALLS.map(b=>({...b,p:[...b.at],v:[0,0,0],w:[0,0,0],on:[],met:new Map(),wetAt:-9,q:[.35,.2,.1,.9],m:b.rho*b.r**3*1000,held:null}))}
resetBalls();

// ---- ripples: the water itself is a baked loop; splashes only add rings on top (x, z, age, strength) ----
const rings=[];let bob=0;
function ring(x,z,a){const l=rings[rings.length-1];if(l&&l[2]<.12&&Math.hypot(l[0]-x,l[1]-z)<.3)return;rings.push([x,z,0,Math.min(a,1.2)]);if(rings.length>6)rings.shift()}
function stepRings(dt){const beat=Math.floor(bob*1.3);bob+=dt;
  if(Math.floor(bob*1.3)!==beat){const b=balls[beat%balls.length];if(b.wet&&b.p[1]+b.r>ROOM.w)ring(b.p[0],b.p[2],b.r*.9)}
  for(const r of rings)r[2]+=dt;while(rings[0]&&rings[0][2]>4)rings.shift()}

// ---- balls ----
let clock=0;
function fresh(b,n){ // true when the ball has just arrived at this surface, not while it rests, rolls or is pressed on it
  let c=b.on.find(c=>V.dot(c.n,n)>.8);if(!c){b.on.push(c={t:-9});if(b.on.length>6)b.on.shift()}
  const first=clock-c.t>.12;c.t=clock;c.n=n;return first}
function contact(b,n,depth,e=.62){
  b.p=V.add(b.p,n,depth);const vn=V.dot(b.v,n),first=fresh(b,n);if(b.held)e=0;
  if(vn<0){if(first&&vn<-.35)onHit(b,-vn,'tile');b.v=V.add(b.v,n,-vn*(1+(vn<-.35?e:0)))}
  b.v=V.mul(b.v,.9985);b.w=V.mul(V.cross(n,b.v),1/b.r)}
function stepBalls(dt){
  clock+=dt;
  for(const b of balls){
    if(b.held){let v=V.mul(V.sub(b.held.target,b.p),22);const l=V.len(v);if(l>11)v=V.mul(v,11/l);b.v=V.add(V.mul(b.v,.35),v,.65)}
    else if(!zeroG)b.v[1]-=9.8*dt;
    const over=inPool(b.p[0],b.p[2]),dep=(ROOM.w+Math.sin(bob*1.7+b.at[0]*3)*.012-(b.p[1]-b.r))/(2*b.r),f=over?Math.max(0,Math.min(1,dep)):0;
    if(f>0){
      if(!b.held&&!zeroG)b.v[1]+=9.8*(f*f*(3-2*f))/b.rho*dt;
      const drag=Math.exp(-dt*f*(1.6+.7/b.rho));
      if(f<1){const s=V.len(b.v);if(s>.3)ring(b.p[0],b.p[2],s*b.r*2);
        if(clock-b.wetAt>.25&&b.v[1]<-.5)onHit(b,-b.v[1],'water')}
      b.v=V.mul(b.v,drag)}
    b.wet=f>0;if(b.wet)b.wetAt=clock;
    b.p=V.add(b.p,b.v,dt);
    const p=b.p,r=b.r,R=ROOM;
    if(p[0]<R.x0+r)contact(b,[1,0,0],R.x0+r-p[0]);if(b.p[0]>R.x1-r)contact(b,[-1,0,0],b.p[0]-R.x1+r);
    if(b.p[2]<R.z0+r)contact(b,[0,0,1],R.z0+r-b.p[2]);if(b.p[2]>R.z1-r)contact(b,[0,0,-1],b.p[2]-R.z1+r);
    if(b.p[1]>R.y1-r)contact(b,[0,-1,0],b.p[1]-R.y1+r);
    if(!inPool(b.p[0],b.p[2])){if(b.p[1]<r)contact(b,[0,1,0],Math.min(r-b.p[1],.1))}
    else{
      if(b.p[1]<r-R.pd)contact(b,[0,1,0],r-R.pd-b.p[1],.4);
      for(const[a,s,e]of[[0,1,R.px0],[0,-1,R.px1],[2,1,R.pz0],[2,-1,R.pz1]]){
        const g=(b.p[a]-e)*s,y=Math.max(b.p[1],0),l=Math.hypot(g,y);
        if(l<r){const n=[0,y/(l||1),0];n[a]=g/(l||1)*s;contact(b,l?n:[0,1,0],r-l)}}}
    for(const[cx,cz]of R.cols){const x=b.p[0]-cx,z=b.p[2]-cz,l=Math.hypot(x,z)||1;if(l<r+R.cr&&b.p[1]>0)contact(b,[x/l,0,z/l],r+R.cr-l)}
    {const c=b.p.map((q,i)=>Math.max(R.b0[i],Math.min(R.b1[i],q))),d=V.sub(b.p,c),l=V.len(d);
      if(l<1e-6)contact(b,[0,1,0],R.b1[1]+r-b.p[1]);else if(l<r)contact(b,V.mul(d,1/l),r-l)}
    for(const h of hands)if(h&&!(b.held&&b.held.hand===h)){const d=V.sub(b.p,h.p),l=V.len(d)||1,s=r+.045;
      if(l<s&&h.free){const n=V.mul(d,1/l),vn=V.dot(V.sub(b.v,h.v),n);b.p=V.add(b.p,n,s-l);if(vn<0)b.v=V.add(b.v,n,-vn*1.5)}}
    if(!b.p.every(Number.isFinite)||b.p[1]<-2){b.p=[...b.at];b.v=[0,0,0]}
    b.w=V.mul(b.w,Math.exp(-dt*(.12+2.2*f))); // air, and much more so water, slows the spin
    const w=b.w,q=b.q,h=dt/2;
    const nq=[q[0]+h*(w[0]*q[3]+w[1]*q[2]-w[2]*q[1]),q[1]+h*(w[1]*q[3]+w[2]*q[0]-w[0]*q[2]),q[2]+h*(w[2]*q[3]+w[0]*q[1]-w[1]*q[0]),q[3]-h*(w[0]*q[0]+w[1]*q[1]+w[2]*q[2])],l=Math.hypot(...nq);b.q=nq.map(x=>x/l)}
  for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
    const a=balls[i],b=balls[j],d=V.sub(b.p,a.p),l=V.len(d)||1,s=a.r+b.r;if(l>=s)continue;
    const n=V.mul(d,1/l),ia=1/a.m,ib=1/b.m,k=(s-l)/(ia+ib);a.p=V.add(a.p,n,-k*ia);b.p=V.add(b.p,n,k*ib);
    const vn=V.dot(V.sub(b.v,a.v),n);const first=clock-(a.met.get(b)??-9)>.12;a.met.set(b,clock);
    if(vn<0){const J=-vn*(first||!a.held&&!b.held?1.75:1)/(ia+ib);a.v=V.add(a.v,n,-J*ia);b.v=V.add(b.v,n,J*ib);if(first&&vn<-.3)onHit(a,-vn,'ball',b)}}
  // swishing a hand through the water
  for(const h of hands)if(h&&inPool(h.p[0],h.p[2])&&Math.abs(h.p[1]-ROOM.w)<.1&&V.len(h.v)>.25)ring(h.p[0],h.p[2],V.len(h.v)*.25)}

// ---- the same scene for one ray at a time ----
function boxExit(o,d,lo,hi){let t=1e9,n;for(let i=0;i<3;i++){const s=((d[i]>0?hi[i]:lo[i])-o[i])/(d[i]||1e-9);if(s<t){t=s;n=[0,0,0];n[i]=-Math.sign(d[i])}}return{t,n}}
function cast(o,d){
  const R=ROOM,plo=[R.px0,-R.pd,R.pz0],phi=[R.px1,0,R.pz1];let t=0,h,id='wall';
  const pool=o[1]<-1e-4&&inPool(o[0],o[2]);
  if(pool)h=boxExit(o,d,plo,phi);
  if(!pool||h.n[1]<0){
    t=pool?h.t:0;h=boxExit(V.add(o,d,t),d,[R.x0,0,R.z0],[R.x1,R.y1,R.z1]);h.t+=t;const q=V.add(o,d,h.t);
    if(h.n[1]>0){id='floor';if(inPool(q[0],q[2])){const g=boxExit(q,d,plo,[R.px1,1,R.pz1]);h={t:h.t+g.t,n:g.n};id='pool'}}
    else if(h.n[1]<0&&Math.hypot(q[0],q[2]+2.7)<1.5||h.n[2]>0&&Math.hypot(q[0],q[1]-1.95)<1.5||h.n[0]<0&&Math.hypot(q[1]-1.9,q[2]+1.7-2.7*Math.max(-1,Math.min(1,Math.round((q[2]+1.7)/2.7))))<.95){id='sky';h.t+=25}
  }else id='pool';
  let best={t:h.t,n:h.n,id};
  for(const[cx,cz]of R.cols){const x=o[0]-cx,z=o[2]-cz,a=d[0]**2+d[2]**2,b=x*d[0]+z*d[2],q=b*b-a*(x*x+z*z-R.cr**2);if(q>0){const s=(-b-Math.sqrt(q))/a;if(s>1e-4&&s<best.t&&o[1]+d[1]*s>0)best={t:s,n:[(x+d[0]*s)/R.cr,0,(z+d[2]*s)/R.cr],id:'wall'}}}
  {let s=-1e9,e=1e9,ax=0;for(let i=0;i<3;i++){const v=d[i]||1e-9,a=(R.b0[i]-o[i])/v,b=(R.b1[i]-o[i])/v,m=Math.min(a,b);if(m>s){s=m;ax=i}e=Math.min(e,Math.max(a,b))}
    if(s>1e-4&&s<e&&s<best.t){const n=[0,0,0];n[ax]=-Math.sign(d[ax]);best={t:s,n,id:'bench'}}}
  for(const b of balls){const c=V.sub(o,b.p),q=V.dot(c,d),g=q*q-V.dot(c,c)+b.r*b.r;if(g>0){const s=-q-Math.sqrt(g);if(s>1e-4&&s<best.t)best={t:s,n:V.mul(V.add(c,d,s),1/b.r),id:'ball',ball:b}}}
  const w=(R.w-o[1])/d[1];if(w>1e-4&&w<best.t&&inPool(o[0]+d[0]*w,o[2]+d[2]*w))best={t:w,n:[0,1,0],id:'water'};
  best.p=V.add(o,d,best.t);return best}

// Follow a white beam; at its first glass or water it splits by colour, because each colour bends differently.
const HUES=[[1,.08,.05],[1,.4,.02],[.95,.85,.05],[.1,.95,.2],[.05,.75,.95],[.1,.25,1],[.55,.1,1]];
function traceBeam(o,d,seg,spot,col=[1,.97,.88],hue=-1,left=16){
  while(left-->0){
    const h=cast(o,d);seg(o,h.p,col);
    if(h.id==='sky')return;
    if(h.id==='water'||h.id==='ball'&&h.ball.k===2){
      if(hue<0){for(let i=0;i<7;i++)traceBeam(o=V.add(h.p,d,-2e-3),d,(a,b,c)=>{if(V.len(V.sub(b,a))>.004)seg(a,b,c)},spot,HUES[i],i,left);return}
      const under=o[1]<ROOM.w&&inPool(o[0],o[2]),wi=1.29+.015*hue;
      if(h.id==='water'){const n=[0,under?-1:1,0],f=V.refract(d,n,under?wi:1/wi);d=f||V.reflect(d,n);o=V.add(h.p,d,2e-3)}
      else{const gi=1.38+.05*hue,f=V.refract(d,h.n,(under?wi:1)/gi);if(!f){d=V.reflect(d,h.n);o=V.add(h.p,d,2e-3);continue}
        const p=V.add(h.p,f,-2*V.dot(h.n,f)*h.ball.r),n=V.norm(V.sub(p,h.ball.p));seg(h.p,p,col);
        d=V.refract(f,V.mul(n,-1),gi/(p[1]<ROOM.w&&inPool(p[0],p[2])?wi:1))||V.reflect(f,n);o=V.add(p,n,2e-3)}
      continue}
    if(h.id==='ball'&&h.ball.k===1){col=col.map((c,i)=>c*h.ball.c[i]);d=V.reflect(d,h.n);o=V.add(h.p,h.n,2e-3);continue}
    spot(h.p,h.n,col);return}}
