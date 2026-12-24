// Copied unchanged from Gorillooms 3.
// ===== Gorilla-style locomotion core (port of Another-Axiom/GorillaLocomotion Player.cs, MIT) =====
// Pure math, no three.js. Vectors are [x,y,z] arrays.
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=a=>Math.hypot(a[0],a[1],a[2]);
const norm=a=>{const l=len(a);return l>1e-9?mul(a,1/l):[0,0,0]};
const projPlane=(v,n)=>sub(v,mul(n,dot(v,n)));
const rotY=(v,a)=>{const c=Math.cos(a),s=Math.sin(a);return [c*v[0]+s*v[2],v[1],-s*v[0]+c*v[2]]};
const V={add,sub,mul,dot,len,norm,projPlane,rotY};

// ---------- world: oriented boxes ----------
function eulerAxes(rx,ry,rz){ // three.js 'XYZ' order: R = Rx*Ry*Rz; returns columns
  const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
  const ae=a*e,af=a*f,be=b*e,bf=b*f;
  // three.js Matrix4.makeRotationFromEuler XYZ
  const m=[[c*e,-c*f,d],[af+be*d,ae-bf*d,-b*c],[bf-ae*d,be+af*d,a*c]]; // rows
  return [[m[0][0],m[1][0],m[2][0]],[m[0][1],m[1][1],m[2][1]],[m[0][2],m[1][2],m[2][2]]];
}
function createWorld(){return {boxes:[],grid:new Map(),cs:4,q:0}}
function addBox(w,c,size,rot=[0,0,0],opt={}){
  const h=[size[0]/2,size[1]/2,size[2]/2];
  const b={c:c.slice(),h,u:opt.axes||eulerAxes(rot[0],rot[1],rot[2]),rot:rot.slice(),size:size.slice(),
    br:Math.hypot(h[0],h[1],h[2]),slip:opt.slip,kind:opt.kind||'tile',fric:opt.fric??8,id:w.boxes.length,...opt};
  w.boxes.push(b);
  // spatial grid (xz cells) so big levels stay fast
  const e=b.br,cs=w.cs;
  for(let gx=Math.floor((c[0]-e)/cs);gx<=Math.floor((c[0]+e)/cs);gx++)for(let gz=Math.floor((c[2]-e)/cs);gz<=Math.floor((c[2]+e)/cs);gz++){
    const k=gx*73856093^gz*19349663;let L=w.grid.get(k);if(!L)w.grid.set(k,L=[]);L.push(b)}
  return b;
}
// real triangles, for shapes that boxes can't follow: filed in half-metre cells
const triBox=()=>({c:[0,-99,0],h:[0.1,0.1,0.1],u:[[1,0,0],[0,1,0],[0,0,1]],rot:[0,0,0],size:[0.2,0.2,0.2],br:0.2,kind:'tile',fric:8,id:-1});
const TCS=0.5,triKey=(x,y,z)=>x*73856093^y*19349663^z*83492791;
function addTris(w,v){if(!w.tg){w.tg=new Map();w.tv=[];w.tq=0}for(let i=0;i<v.length;i+=9){const T=v.subarray(i,i+9),mn=[0,0,0],mx=[0,0,0];for(let a=0;a<3;a++){mn[a]=Math.floor((Math.min(T[a],T[a+3],T[a+6])-0.01)/TCS);mx[a]=Math.floor((Math.max(T[a],T[a+3],T[a+6])+0.01)/TCS)}
    const nx=(T[4]-T[1])*(T[8]-T[2])-(T[5]-T[2])*(T[7]-T[1]),ny=(T[5]-T[2])*(T[6]-T[0])-(T[3]-T[0])*(T[8]-T[2]),nz=(T[3]-T[0])*(T[7]-T[1])-(T[4]-T[1])*(T[6]-T[0]),l=Math.hypot(nx,ny,nz);if(l<1e-9)continue;const t={T,n:[nx/l,ny/l,nz/l],q:0};
    for(let x=mn[0];x<=mx[0];x++)for(let y=mn[1];y<=mx[1];y++)for(let z=mn[2];z<=mx[2];z++){/* skip cells the triangle's plane never touches */const cx=(x+0.5)*TCS-T[0],cy=(y+0.5)*TCS-T[1],cz=(z+0.5)*TCS-T[2];if(Math.abs(cx*t.n[0]+cy*t.n[1]+cz*t.n[2])>TCS*0.5*(Math.abs(t.n[0])+Math.abs(t.n[1])+Math.abs(t.n[2]))+0.01)continue;const k=triKey(x,y,z);let L=w.tg.get(k);if(!L)w.tg.set(k,L=[]);L.push(t)}}}
function triOverlap(w,p,r,best){const q=++w.tq,g=w.tg;let bd=r,bt=null,bx=0,by=0,bz=0;const px=p[0],py=p[1],pz=p[2];
  for(let x=Math.floor((px-r)/TCS);x<=Math.floor((px+r)/TCS);x++)for(let y=Math.floor((py-r)/TCS);y<=Math.floor((py+r)/TCS);y++)for(let z=Math.floor((pz-r)/TCS);z<=Math.floor((pz+r)/TCS);z++){const L=g.get(triKey(x,y,z));if(!L)continue;
    for(const t of L){if(t.q===q)continue;t.q=q;const T=t.T,h=(px-T[0])*t.n[0]+(py-T[1])*t.n[1]+(pz-T[2])*t.n[2];if(h>=bd||h<=-bd)continue;
      // closest point on the triangle
      const ax=T[3]-T[0],ay=T[4]-T[1],az=T[5]-T[2],cx=T[6]-T[0],cy=T[7]-T[1],cz=T[8]-T[2],ex=px-T[0],ey=py-T[1],ez=pz-T[2],d1=ax*ex+ay*ey+az*ez,d2=cx*ex+cy*ey+cz*ez;let u,v;
      if(d1<=0&&d2<=0){u=0;v=0}else{const aa=ax*ax+ay*ay+az*az,ac=ax*cx+ay*cy+az*cz,cc=cx*cx+cy*cy+cz*cz,d3=d1-aa,d4=d2-ac,d5=d1-ac,d6=d2-cc;if(d3>=0&&d4<=d3){u=1;v=0}else{const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){u=d1/(d1-d3);v=0}else if(d6>=0&&d5<=d6){u=0;v=1}else{const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){u=0;v=d2/(d2-d6)}else{const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){v=(d4-d3)/((d4-d3)+(d5-d6));u=1-v}else{const k=1/(va+vb+vc);u=vb*k;v=vc*k}}}}}
      const dx=ex-ax*u-cx*v,dy=ey-ay*u-cy*v,dz=ez-az*u-cz*v,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<bd){bd=d;bt=t;bx=dx;by=dy;bz=dz}}}
  if(!bt)return null;const pen=r-bd;if(best&&best.pen>=pen)return null;return {pen,n:bd>1e-6?[bx/bd,by/bd,bz/bd]:bt.n,box:w.tb||(w.tb=triBox())}}
// deepest overlap of sphere (p,r) with world, or null
function overlap(w,p,r){
  let best=null;const cs=w.cs,qid=++w.q;
  for(let gx=Math.floor((p[0]-r)/cs);gx<=Math.floor((p[0]+r)/cs);gx++)for(let gz=Math.floor((p[2]-r)/cs);gz<=Math.floor((p[2]+r)/cs);gz++){
  const list=w.grid.get(gx*73856093^gz*19349663);if(!list)continue;
  for(const b of list){if(b._q===qid)continue;b._q=qid;
    const dx=p[0]-b.c[0],dy=p[1]-b.c[1],dz=p[2]-b.c[2];
    if(dx*dx+dy*dy+dz*dz>(b.br+r)*(b.br+r))continue;
    const d=[dx,dy,dz];let inside=true;const s=[0,0,0],q=[0,0,0];
    for(let i=0;i<3;i++){s[i]=dot(d,b.u[i]);q[i]=Math.max(-b.h[i],Math.min(b.h[i],s[i]));if(Math.abs(s[i])>b.h[i])inside=false}
    let pen,n;
    if(!inside){
      const cp=add(b.c,add(mul(b.u[0],q[0]),add(mul(b.u[1],q[1]),mul(b.u[2],q[2]))));
      const v=sub(p,cp),dl=len(v);if(dl>=r)continue;
      pen=r-dl;n=dl>1e-9?mul(v,1/dl):b.u[1];
    }else{
      let k=0,m=1e9;for(let i=0;i<3;i++){const g=b.h[i]-Math.abs(s[i]);if(g<m){m=g;k=i}}
      pen=r+m;n=mul(b.u[k],s[k]<0?-1:1);
    }
    if(!best||pen>best.pen)best={pen,n,box:b};
  }}
  if(w.hf){const h=w.hf(p[0],p[2]);if(p[1]-h<r){const e=0.05,nx=w.hf(p[0]-e,p[2])-w.hf(p[0]+e,p[2]),nz=w.hf(p[0],p[2]-e)-w.hf(p[0],p[2]+e),l=Math.hypot(nx,2*e,nz),pen=r-(p[1]-h)*2*e/l;if(pen>0&&(!best||pen>best.pen))best={pen,n:[nx/l,2*e/l,nz/l],box:w.tb||(w.tb=triBox())}}}
  if(w.tg){const o=triOverlap(w,p,r,best);if(o)best=o}
  return best;
}
// shape = list of {o:[offset], r}; tested at base position P
function overlapShape(w,P,shape){
  let best=null;
  for(const s of shape){const o=overlap(w,add(P,s.o),s.r);if(o&&(!best||o.pen>best.pen))best=o}
  return best;
}
function depen(w,P,shape,it=4){
  let p=P.slice(),hit=null;
  for(let i=0;i<it;i++){const o=overlapShape(w,p,shape);if(!o)break;hit=o;p=add(p,mul(o.n,o.pen+1e-4))}
  return {p,hit};
}
// swept test by substeps + bisection. returns {pos,n,box} or null
function sweep(w,start,move,shape,step){
  const L=len(move);if(L<1e-8)return null;
  const N=Math.max(1,Math.ceil(L/step));let tp=0;
  for(let i=1;i<=N;i++){
    const t=i/N;const o=overlapShape(w,add(start,mul(move,t)),shape);
    if(o){let lo=tp,hi=t,oh=o;
      for(let k=0;k<9;k++){const m=(lo+hi)/2;const om=overlapShape(w,add(start,mul(move,m)),shape);if(om){hi=m;oh=om}else lo=m}
      return {pos:add(start,mul(move,lo)),n:oh.n,box:oh.box,t:lo};
    }
    tp=t;
  }
  return null;
}
// GT IterativeCollisionSphereCast: hit, then a small slide along the surface plane
function castSlide(w,start,move,shape,step,slipFn){
  const h=sweep(w,start,move,shape,step);if(!h)return null;
  const target=add(start,move),first=h.pos;
  const slip=slipFn(h);
  const sv=mul(projPlane(sub(target,first),h.n),slip);
  if(len(sv)<1e-7)return h;
  const h2=sweep(w,first,sv,shape,step);if(h2)return h2;
  const p2=add(first,sv);const h3=sweep(w,p2,sub(target,p2),shape,step);
  if(h3)return h3;
  return h;
}

// ---------- player ----------
const DEFAULTS={velocityHistorySize:8,velocityLimit:0.4,maxJumpSpeed:6.5,jumpMultiplier:1.1,
  maxArmLength:1.5,unStickDistance:1,handRadius:0.05,headRadius:0.15,bodyRadius:0.15,bodyDrop:0.55,
  gravity:9.81,grip:0,defaultSlide:0.03,singleSlide:0.001};
function createPlayer(world,params={}){
  const p={w:world,prm:{...DEFAULTS,...params},P:[0,0,0],yaw:0,vel:[0,0,0],hist:[],hi:0,avg:[0,0,0],lastP:[0,0,0],
    hands:[{last:null,was:false,prevCur:null,box:null},{last:null,was:false,prevCur:null,box:null}],
    grounded:false,groundBox:null,headLocal:[0,1.6,0],speed:0,events:[]};
  p.hist=new Array(p.prm.velocityHistorySize).fill(0).map(()=>[0,0,0]);
  p.lastP=p.P.slice();
  return p;
}
const toWorld=(p,local)=>add(p.P,rotY(local,p.yaw));
function bodyShape(p,headLocal){
  const hw=rotY(headLocal,p.yaw),pr=p.prm,s=[{o:hw,r:pr.headRadius}];
  const n=Math.max(1,Math.ceil(pr.bodyDrop/0.15));
  for(let i=1;i<=n;i++)s.push({o:add(hw,[0,-pr.bodyDrop*i/n,0]),r:pr.bodyRadius});
  return s;
}
function curHand(p,head,local){
  const h=toWorld(p,local),d=sub(h,head),l=len(d),m=p.prm.maxArmLength;
  return l<m?h:add(head,mul(d,m/l));
}
function resetPlayer(p,spawnHeadWorld,headLocal,handsLocal){
  p.headLocal=headLocal.slice();
  p.P=sub(spawnHeadWorld,rotY(headLocal,p.yaw));p.vel=[0,0,0];
  p.hist.forEach(v=>{v[0]=v[1]=v[2]=0});p.avg=[0,0,0];p.lastP=p.P.slice();
  const head=toWorld(p,headLocal);
  p.hands.forEach((H,i)=>{H.last=safeHand(p,head,curHand(p,head,handsLocal[i]));H.was=false;H.prevCur=H.last.slice()});
}
function handShape(p){return [{o:[0,0,0],r:p.prm.handRadius}]}
function safeHand(p,head,cur){ // first free point from head toward hand
  const hs=handShape(p);
  const d=depen(p.w,head,hs);const h=sweep(p.w,d.p,sub(cur,d.p),hs,p.prm.handRadius*0.5);
  return h?h.pos:cur;
}
function turnPlayer(p,deg,handsLocal,smooth=false){
  const a=deg*Math.PI/180,head=toWorld(p,p.headLocal);
  p.P=add(head,rotY(sub(p.P,head),a));p.yaw+=a;
  p.vel=rotY(p.vel,a);p.avg=rotY(p.avg,a);p.hist=p.hist.map(v=>rotY(v,a));p.lastP=p.P.slice();
  p.hands.forEach((H,i)=>{
    if(smooth&&H.was&&H.last){H.last=add(head,rotY(sub(H.last,head),a));H.prevCur=H.last.slice();return}
    H.last=safeHand(p,head,curHand(p,head,handsLocal[i]));H.was=false;H.prevCur=H.last.slice()});
}

function stepPlayer(p,headLocal,handsLocal,dt){
  dt=Math.min(1/30,Math.max(1/240,dt));
  const pr=p.prm,w=p.w;p.headLocal=headLocal.slice();p.events.length=0;
  const hs=handShape(p),hstep=pr.handRadius*0.5;
  let shape=bodyShape(p,headLocal);
  // ---- physics (rigidbody FixedUpdate equivalent) ----
  {const d=depen(w,p.P,shape);p.P=d.p;}
  p.vel[1]-=pr.gravity*dt;
  p.grounded=false;p.groundBox=null;
  let mv=mul(p.vel,dt);
  for(let it=0;it<3&&len(mv)>1e-7;it++){
    const h=sweep(w,p.P,mv,shape,0.07);
    if(!h){p.P=add(p.P,mv);break}
    p.P=h.pos;
    const vn=dot(p.vel,h.n);if(vn<0)p.vel=sub(p.vel,mul(h.n,vn));
    if(h.n[1]>0.6){p.grounded=true;p.groundBox=h.box}
    mv=projPlane(mul(mv,1-h.t),h.n);
  }
  if(!p.grounded){const g=overlapShape(w,add(p.P,[0,-0.01,0]),shape);if(g&&g.n[1]>0.6){p.grounded=true;p.groundBox=g.box}}
  if(p.grounded){ // ground friction on the body
    const f=Math.exp(-(p.groundBox.fric)*dt);p.vel[0]*=f;p.vel[2]*=f;
  }
  // ---- hands (Update) ----
  const head=toWorld(p,headLocal);
  const grav=[0,-2*pr.gravity*dt*dt,0];
  const coll=[false,false],first=[[0,0,0],[0,0,0]];
  const slipSingle=h=>h.box.slip!=null?h.box.slip:pr.singleSlide;
  const slipDouble=h=>h.box.slip!=null?h.box.slip:pr.defaultSlide;
  const curs=[];
  for(let i=0;i<2;i++){
    const H=p.hands[i];const cur=curHand(p,head,handsLocal[i]);curs[i]=cur;
    if(!H.last){H.last=cur;H.prevCur=cur}
    const h=castSlide(w,H.last,add(sub(cur,H.last),grav),hs,hstep,H.slipO!=null?()=>H.slipO:slipSingle);
    if(h&&h.box.slideSurf){H.last=h.pos;H.slid=true}
    else if(h){first[i]=H.was?sub(H.last,cur):sub(h.pos,cur);p.vel=[0,0,0];coll[i]=true;H.box=h.box;H.n=h.n}
    else if(H.was&&H.stick&&len(sub(cur,H.last))<0.7){first[i]=sub(H.last,cur);p.vel=[0,0,0];coll[i]=true}
    else if(H.was&&pr.grip>0){ // grip assist: a held hand stays held while it stays within `grip` of the surface
      const g=overlap(w,H.last,pr.handRadius+pr.grip);
      const away=H.n?dot(sub(cur,H.last),H.n):0;
      if(g&&away<pr.grip*0.5&&(g.box.slip==null||g.box.slip<0.5)){first[i]=sub(H.last,cur);p.vel=[0,0,0];coll[i]=true;H.box=g.box;H.n=g.n}
    }
  }
  const both=(coll[0]||p.hands[0].was)&&(coll[1]||p.hands[1].was);
  let move=both?mul(add(first[0],first[1]),0.5):add(first[0],first[1]);
  if(len(move)>1e-7){ // check valid body/head movement
    const h=castSlide(w,p.P,move,shape,0.05,h=>h.n[1]>0.5?1:pr.defaultSlide);
    if(h)move=sub(h.pos,p.P);
    p.P=add(p.P,move);
  }
  const head2=toWorld(p,headLocal);
  for(let i=0;i<2;i++){
    const H=p.hands[i];const cur=curHand(p,head2,handsLocal[i]);
    const h=castSlide(w,H.last,sub(cur,H.last),hs,hstep,H.slipO!=null?()=>H.slipO:(both?slipDouble:slipSingle));
    if(h&&h.box.slideSurf){H.last=h.pos}else if(h){H.last=h.pos;coll[i]=true;H.box=h.box;H.n=h.n}else H.last=cur;
  }
  // velocity history (StoreVelocities)
  const n=pr.velocityHistorySize;
  if(p.hist.length!==n){p.hist=new Array(n).fill(0).map(()=>[0,0,0]);p.avg=[0,0,0];p.hi=0}
  p.hi=(p.hi+1)%n;const old=p.hist[p.hi];
  const cv=mul(sub(p.P,p.lastP),1/dt);
  p.avg=add(p.avg,mul(sub(cv,old),1/n));p.hist[p.hi]=cv;p.lastP=p.P.slice();
  // launch
  p.launched=false;
  if(coll[0]||coll[1]){
    const m=len(p.avg),jm=pr.jumpMultiplier*Math.max(coll[0]?(p.hands[0].mul||1):0,coll[1]?(p.hands[1].mul||1):0);
    if(m>pr.velocityLimit){
      p.vel=pr.maxJumpSpeed>0&&m*jm>pr.maxJumpSpeed?mul(p.avg,pr.maxJumpSpeed/m):mul(p.avg,jm);
      p.launched=true;
    }
  }
  // unstick
  for(let i=0;i<2;i++){
    const H=p.hands[i];const cur=curHand(p,head2,handsLocal[i]);
    if(coll[i]&&len(sub(cur,H.last))>pr.unStickDistance&&!sweep(w,head2,sub(cur,head2),[{o:[0,0,0],r:pr.handRadius*0.995}],hstep)){
      H.last=cur;coll[i]=false;
    }
  }
  // taps
  for(let i=0;i<2;i++){
    const H=p.hands[i];const cur=curs[i];
    const hv=H.prevCur?len(sub(cur,H.prevCur))/dt:0;H.prevCur=cur;H.speed=hv;
    if(coll[i]&&!H.was)p.events.push({type:'tap',hand:i,speed:hv,box:H.box,pos:H.last.slice()});
    H.was=coll[i];
  }
  p.speed=len(cv);
  return p;
}
function handVisualPos(p,i){return p.hands[i].last}
function headWorld(p){return toWorld(p,p.headLocal)}
export {V,add,sub,mul,dot,len,norm,projPlane,rotY,createWorld,addBox,addTris,overlap,sweep,depen,createPlayer,toWorld,curHand,resetPlayer,safeHand,turnPlayer,stepPlayer,headWorld};
